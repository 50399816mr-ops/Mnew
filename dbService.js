'use strict';
/*
 * qa63 مرحلة ٢أ — خدمة قاعدة بيانات SQLite (ظلّ قراءة/تحقق، Excel مصدر الحقيقة).
 *
 * خدمة واحدة معزولة: كل الوصول إلى SQLite يمر من هنا، والمحرك (node:sqlite
 * المدمج في Electron 35) محصور في openEngine() فيمكن تبديله لاحقاً دون لمس
 * الواجهة أو IPC. تعمل في عامل utilityProcess (dbWorker.js) حتى لا تحجب
 * العملية الرئيسية ولا الواجهة، وتعمل أيضاً في Node العادي للفحوص.
 *
 * المخطط هجين حافظ للصيغة حرفياً (قرار qa61):
 *  - records: payload السند JSON كما هو بلا items + أعمدة مفهرسة
 *    (مجموعة/ترتيب/معرّف/رقم/تاريخ/وقت/مورد/حالة/مجاميع) + موضع items
 *    الأصلي بين المفاتيح، فإعادة التركيب تعيد السند دلالياً وحرفي الترتيب.
 *  - lines: سطر السند payload حرفياً بكل حقوله المعروفة وغير المعروفة
 *    وبترتيبه line_no + أعمدة مفهرسة (صنف/باركود/مورد/تاريخ/حالة/كمية/مجاميع).
 *  - suppliers/unit_records/custom_units/users: payload حرفي + أعمدة بحث.
 *  - unit_barcodes: كل باركودات الوحدة للبحث الفوري.
 *  - counters/settings/meta: العدادات والإعدادات وأي مفتاح حمولة آخر
 *    (معروف أو غير معروف) بقيمته JSON حرفياً، وترتيب مفاتيح الحمولة محفوظ.
 * لا تغيير في صيغة بيانات محمد ولا أسماء الحقول ولا أوراق Excel.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dbExcel = require('./dbExcel');

const SCHEMA_VERSION = 1;
const DB_FILE_SUFFIX = ' - قاعدة بيانات Master-Leader.db';

// مجموعات السندات: حقل الرقم لكل مجموعة، وهل تحمل items أصلاً
const DOC_COLLECTIONS = {
  savedInvoices: { noField: 'invoiceNo', hasItems: true, label: 'فاتورة بيع' },
  supplyInvoices: { noField: 'invoiceNo', hasItems: true, label: 'فاتورة توريد' },
  salesReturns: { noField: 'returnNo', hasItems: true, label: 'مرتجع بيع' },
  supplierReturns: { noField: 'returnNo', hasItems: true, label: 'مرتجع مورد' },
  exchangeDocs: { noField: 'exchangeNo', hasItems: true, label: 'تبديل سلع' },
  disposalDocs: { noField: 'disposalNo', hasItems: true, label: 'سند إتلاف' },
  supplierPayments: { noField: 'proofNo', hasItems: false, label: 'دفعة مورد' }
};
const COUNTER_KEYS = ['invoiceSeqCounter', 'receiptSeqCounter', 'returnSeqCounter',
  'supplySeqCounter', 'supplierReturnSeqCounter', 'exchangeSeqCounter', 'disposalSeqCounter'];
const RECORD_LIST_KEYS = ['suppliers', 'unitRecords', 'customUnits', 'users'];
// المجموعة تُخزن رقماً صغيراً لا نصاً مكرراً في كل سطر وفهرس (حجم القاعدة)
const COLLECTION_CODE = {};
Object.keys(DOC_COLLECTIONS).forEach((c, i) => { COLLECTION_CODE[c] = i + 1; });
const CODE_COLLECTION = {};
Object.keys(COLLECTION_CODE).forEach(c => { CODE_COLLECTION[COLLECTION_CODE[c]] = c; });
function hashBlob(v) { return Buffer.from(hashOf(v), 'hex'); }
function blobHex(b) { return Buffer.from(b).toString('hex'); }
const MOVEMENT_LABELS = {
  sale: 'فاتورة بيع', disposal: 'سند إتلاف', saleReturn: 'مرتجع بيع', supply: 'فاتورة توريد',
  supplierReturn: 'مرتجع مورد', exchangeDeduct: 'تبديل سلع بالخصم', exchangeAdd: 'تبديل سلع بالإضافة'
};

// ملف القاعدة بجانب ملف Excel وباسم واضح لا يتعارض مع ملف Excel آخر في
// المجلد نفسه: «<اسم ملف Excel> - قاعدة بيانات Master-Leader.db»
function dbPathForExcel(excelPath) {
  const dir = path.dirname(excelPath);
  const base = path.basename(excelPath).replace(/\.xlsx$/i, '');
  return path.join(dir, base + DB_FILE_SUFFIX);
}

// ---------- أدوات قيم ----------
function numOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = parseFloat(dbExcel.toEnglishDigits(v));
  return Number.isFinite(n) ? n : null;
}
function num0(v) { const n = numOrNull(v); return n === null ? 0 : n; }
function strOrNull(v) {
  if (v === null || v === undefined) return null;
  const s = String(v);
  return s === '' ? null : s;
}
function normText(v) {
  return dbExcel.toEnglishDigits(String(v === null || v === undefined ? '' : v))
    .trim().toLowerCase().replace(/\s+/g, ' ');
}
// الرقم الرقمي من قيمة قد تحمل بادئة (كما يفعل تطبيع فواتير التوريد)
function docNoNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const m = dbExcel.toEnglishDigits(String(v === null || v === undefined ? '' : v)).match(/(\d+(?:\.\d+)?)\s*$/);
  return m ? parseFloat(m[1]) : null;
}
// بصمة دلالية: JSON بمفاتيح مرتبة، فترتيب المفاتيح لا يغيّر البصمة
function canonical(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
}
function hashOf(v) {
  return crypto.createHash('sha256').update(canonical(v), 'utf8').digest('hex');
}
function hashBuffer(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function rMoney(v) { return Math.round((parseFloat(v) || 0) * 1000) / 1000; }

// ---------- المخطط ----------
const SCHEMA_SQL = `
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE counters (name TEXT PRIMARY KEY, value_num REAL, value_json TEXT NOT NULL);
CREATE TABLE settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL);
CREATE TABLE suppliers (
  seq INTEGER PRIMARY KEY, id TEXT, code TEXT, code_num REAL,
  name TEXT, phone TEXT, payload TEXT NOT NULL, payload_hash BLOB NOT NULL);
CREATE TABLE unit_records (
  seq INTEGER PRIMARY KEY, id TEXT, item_no REAL, group_key TEXT,
  name TEXT, unit_type TEXT, barcode TEXT, supplier_code TEXT,
  qty REAL, pack_factor REAL, cost REAL, sell REAL,
  payload TEXT NOT NULL, payload_hash BLOB NOT NULL);
CREATE TABLE unit_barcodes (
  barcode TEXT NOT NULL, barcode_norm TEXT NOT NULL, unit_seq INTEGER NOT NULL
    REFERENCES unit_records(seq) ON DELETE CASCADE,
  ord INTEGER NOT NULL, PRIMARY KEY (barcode_norm, unit_seq)) WITHOUT ROWID;
CREATE TABLE custom_units (
  seq INTEGER PRIMARY KEY, unit_key TEXT, name_ar TEXT, name_en TEXT,
  payload TEXT NOT NULL, payload_hash BLOB NOT NULL);
CREATE TABLE users (
  seq INTEGER PRIMARY KEY, username TEXT, role TEXT, is_master INTEGER NOT NULL DEFAULT 0,
  payload TEXT NOT NULL, payload_hash BLOB NOT NULL);
CREATE TABLE records (
  collection INTEGER NOT NULL, seq INTEGER NOT NULL, id TEXT,
  doc_no REAL, doc_no_text TEXT, date TEXT, time TEXT,
  supplier_id TEXT, supplier_code TEXT, supplier_name TEXT,
  cancelled INTEGER NOT NULL DEFAULT 0,
  total_cost REAL, total_sell REAL, total_amount REAL, amount REAL, total_qty REAL,
  user_name TEXT, customer_name TEXT, excess_to_supplier INTEGER,
  items_key_index INTEGER NOT NULL DEFAULT -1,
  payload TEXT NOT NULL, payload_hash BLOB NOT NULL,
  PRIMARY KEY (collection, seq)) WITHOUT ROWID;
CREATE TABLE lines (
  collection INTEGER NOT NULL, doc_seq INTEGER NOT NULL, line_no INTEGER NOT NULL,
  doc_no REAL, date TEXT, time TEXT,
  cancelled INTEGER NOT NULL DEFAULT 0,
  record_id TEXT, group_key TEXT, item_no REAL,
  name TEXT, barcode TEXT,
  supplier_id TEXT, mode TEXT,
  qty REAL, pack_factor REAL, unit_cost REAL, unit_sell REAL,
  total_cost REAL, total_sell REAL, total REAL,
  payload TEXT NOT NULL,
  PRIMARY KEY (collection, doc_seq, line_no),
  FOREIGN KEY (collection, doc_seq) REFERENCES records(collection, seq) ON DELETE CASCADE)
  WITHOUT ROWID;
`;
const INDEX_SQL = `
CREATE INDEX idx_records_docno ON records(collection, doc_no);
CREATE INDEX idx_records_date ON records(collection, cancelled, date, doc_no,
  total_cost, total_sell, total_amount, amount);
CREATE INDEX idx_records_supplier ON records(collection, supplier_id, cancelled,
  total_cost, total_amount, amount, date);
CREATE INDEX idx_records_id ON records(collection, id);
CREATE INDEX idx_lines_group ON lines(group_key, date, time);
CREATE INDEX idx_lines_itemno ON lines(item_no, date, time);
CREATE INDEX idx_lines_barcode ON lines(barcode);
CREATE INDEX idx_lines_record ON lines(record_id);
CREATE INDEX idx_lines_supplier ON lines(supplier_id, collection, cancelled);
CREATE INDEX idx_lines_agg ON lines(collection, cancelled, date,
  qty, total_cost, total_sell, total);
CREATE INDEX idx_suppliers_code ON suppliers(code);
CREATE INDEX idx_suppliers_id ON suppliers(id);
CREATE INDEX idx_units_group ON unit_records(group_key);
CREATE INDEX idx_units_itemno ON unit_records(item_no);
CREATE INDEX idx_units_barcode ON unit_records(barcode);
CREATE INDEX idx_units_supplier ON unit_records(supplier_code);
CREATE INDEX idx_units_id ON unit_records(id);
CREATE INDEX idx_units_name ON unit_records(name, item_no, seq);
CREATE INDEX idx_users_username ON users(username);
`;

// المحرك الوحيد المعروف هنا؛ تبديله لاحقاً يمس هذه الدالة فقط.
function openEngine(dbPath, opts) {
  opts = opts || {};
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(dbPath, opts.readOnly ? { readOnly: true } : {});
  return db;
}
function applyPragmas(db, opts) {
  opts = opts || {};
  if (opts.build) {
    // قاعدة مؤقتة تُبنى من Excel: إن انقطع البناء تُحذف ولا يُمس المصدر،
    // فالسرعة هنا لا تخاطر بأي بيانات.
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=OFF;' +
      ' PRAGMA temp_store=FILE; PRAGMA cache_size=-8000; PRAGMA mmap_size=0;');
  } else {
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
  }
  db.exec('PRAGMA busy_timeout=5000; PRAGMA cache_size=-32000;' +
    ' PRAGMA temp_store=MEMORY; PRAGMA wal_autocheckpoint=1000;' +
    ' PRAGMA journal_size_limit=67108864;');
  db.exec('PRAGMA foreign_keys=' + (opts.foreignKeys === false ? 'OFF' : 'ON') + ';');
}

// ---------- تحويل سجل إلى صفوف ----------
function splitDoc(collection, doc) {
  const meta = DOC_COLLECTIONS[collection];
  const keys = Object.keys(doc);
  const itemsIdx = keys.indexOf('items');
  const head = {};
  keys.forEach(k => { if (k !== 'items') head[k] = doc[k]; });
  const items = (meta.hasItems && Array.isArray(doc.items)) ? doc.items : null;
  return { head, items, itemsKeyIndex: items ? itemsIdx : -1 };
}
function recordRow(collection, seq, doc) {
  const meta = DOC_COLLECTIONS[collection];
  const { head, items, itemsKeyIndex } = splitDoc(collection, doc);
  return {
    collection, seq, id: strOrNull(doc.id),
    doc_no: docNoNum(doc[meta.noField]),
    doc_no_text: (doc[meta.noField] === null || doc[meta.noField] === undefined) ? null : String(doc[meta.noField]),
    date: strOrNull(doc.date), time: strOrNull(doc.time),
    supplier_id: strOrNull(doc.supplierId), supplier_code: strOrNull(doc.supplierCode),
    supplier_name: strOrNull(doc.supplierName),
    cancelled: doc.cancelled ? 1 : 0,
    total_cost: numOrNull(doc.totalCost), total_sell: numOrNull(doc.totalSell),
    total_amount: numOrNull(doc.totalAmount), amount: numOrNull(doc.amount),
    total_qty: numOrNull(doc.totalQty),
    user_name: strOrNull(doc.user || doc.cashier), customer_name: strOrNull(doc.customerName),
    excess_to_supplier: doc.excessToSupplier === undefined ? null : (doc.excessToSupplier ? 1 : 0),
    items_key_index: itemsKeyIndex,
    payload: JSON.stringify(head), payload_hash: hashBlob(doc), _items: items
  };
}
function lineRow(collection, docSeq, lineNo, doc, line) {
  const meta = DOC_COLLECTIONS[collection];
  return {
    collection, doc_seq: docSeq, line_no: lineNo,
    doc_no: docNoNum(doc[meta.noField]),
    date: strOrNull(doc.date), time: strOrNull(doc.time), cancelled: doc.cancelled ? 1 : 0,
    record_id: strOrNull(line.recordId),
    group_key: strOrNull(line.groupKey), item_no: numOrNull(line.itemNo),
    name: strOrNull(line.name || line.itemName),
    barcode: strOrNull(line.barcode),
    supplier_id: strOrNull(line.supplierId), mode: strOrNull(line.mode),
    qty: numOrNull(line.qty), pack_factor: numOrNull(line.packFactor),
    unit_cost: numOrNull(line.unitCost !== undefined ? line.unitCost : line.cost),
    unit_sell: numOrNull(line.unitSell !== undefined ? line.unitSell : (line.unitPrice !== undefined ? line.unitPrice : line.sell)),
    total_cost: numOrNull(line.totalCost), total_sell: numOrNull(line.totalSell),
    total: numOrNull(line.total), payload: JSON.stringify(line)
  };
}
function reconstructDoc(row, linePayloads) {
  const head = JSON.parse(row.payload);
  if (row.items_key_index < 0) return head;
  const items = linePayloads.map(p => JSON.parse(p));
  const out = {};
  const keys = Object.keys(head);
  let inserted = false;
  keys.forEach((k, i) => {
    if (!inserted && i === row.items_key_index) { out.items = items; inserted = true; }
    out[k] = head[k];
  });
  if (!inserted) out.items = items;
  return out;
}

const INSERT_SQL = {
  records: `INSERT INTO records (collection,seq,id,doc_no,doc_no_text,date,time,supplier_id,
    supplier_code,supplier_name,cancelled,total_cost,total_sell,total_amount,amount,total_qty,
    user_name,customer_name,excess_to_supplier,items_key_index,payload,payload_hash)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  lines: `INSERT INTO lines (collection,doc_seq,line_no,doc_no,date,time,
    cancelled,record_id,group_key,item_no,name,barcode,supplier_id,
    mode,qty,pack_factor,unit_cost,unit_sell,total_cost,total_sell,total,payload)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  suppliers: `INSERT INTO suppliers (seq,id,code,code_num,name,phone,payload,payload_hash)
    VALUES (?,?,?,?,?,?,?,?)`,
  unit_records: `INSERT INTO unit_records (seq,id,item_no,group_key,name,unit_type,
    barcode,supplier_code,qty,pack_factor,cost,sell,payload,payload_hash)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  unit_barcodes: `INSERT OR IGNORE INTO unit_barcodes (barcode,barcode_norm,unit_seq,ord) VALUES (?,?,?,?)`,
  custom_units: `INSERT INTO custom_units (seq,unit_key,name_ar,name_en,payload,payload_hash) VALUES (?,?,?,?,?,?)`,
  users: `INSERT INTO users (seq,username,role,is_master,payload,payload_hash) VALUES (?,?,?,?,?,?)`
};
function runRecordInsert(stmt, r) {
  stmt.run(COLLECTION_CODE[r.collection], r.seq, r.id, r.doc_no, r.doc_no_text, r.date, r.time, r.supplier_id,
    r.supplier_code, r.supplier_name, r.cancelled, r.total_cost, r.total_sell, r.total_amount,
    r.amount, r.total_qty, r.user_name, r.customer_name, r.excess_to_supplier,
    r.items_key_index, r.payload, r.payload_hash);
}
function runLineInsert(stmt, r) {
  stmt.run(COLLECTION_CODE[r.collection], r.doc_seq, r.line_no, r.doc_no, r.date, r.time,
    r.cancelled, r.record_id, r.group_key, r.item_no, r.name, r.barcode,
    r.supplier_id, r.mode, r.qty, r.pack_factor,
    r.unit_cost, r.unit_sell, r.total_cost, r.total_sell, r.total, r.payload);
}
function insertSupplier(stmt, seq, s) {
  stmt.run(seq, strOrNull(s.id), strOrNull(s.code), docNoNum(s.code), strOrNull(s.name),
    strOrNull(s.phone), JSON.stringify(s), hashBlob(s));
}
function insertUnitRecord(db, stmts, seq, r) {
  stmts.unit_records.run(seq, strOrNull(r.id), numOrNull(r.itemNo), strOrNull(r.groupKey),
    strOrNull(r.name), strOrNull(r.unitType), strOrNull(r.barcode),
    strOrNull(r.supplierCode), numOrNull(r.qty),
    numOrNull(r.packFactor), numOrNull(r.cost), numOrNull(r.sell),
    JSON.stringify(r), hashBlob(r));
  const codes = [];
  const seen = new Set();
  [r.barcode].concat(Array.isArray(r.barcodes) ? r.barcodes : []).forEach(c => {
    const code = dbExcel.toEnglishDigits(String(c === null || c === undefined ? '' : c)).trim();
    if (!code || seen.has(code.toLowerCase())) return;
    seen.add(code.toLowerCase()); codes.push(code);
  });
  codes.forEach((code, i) => stmts.unit_barcodes.run(code, code.toLowerCase(), seq, i));
}
function insertCustomUnit(stmt, seq, cu) {
  const o = (cu && typeof cu === 'object') ? cu : { ar: String(cu) };
  stmt.run(seq, strOrNull(o.k), strOrNull(o.ar || o.name), strOrNull(o.en),
    JSON.stringify(cu), hashBlob(cu));
}
function insertUser(stmt, seq, u) {
  stmt.run(seq, strOrNull(u.username), strOrNull(u.role), u.master ? 1 : 0,
    JSON.stringify(u), hashBlob(u));
}
function prepareInserts(db) {
  const out = {};
  Object.keys(INSERT_SQL).forEach(k => { out[k] = db.prepare(INSERT_SQL[k]); });
  return out;
}

// تقسيم الحمولة إلى أقسام التخزين دون فقد أي مفتاح
function splitPayload(payload) {
  const parts = { docs: {}, lists: {}, counters: {}, settings: {}, keys: Object.keys(payload) };
  Object.keys(DOC_COLLECTIONS).forEach(c => { parts.docs[c] = Array.isArray(payload[c]) ? payload[c] : null; });
  RECORD_LIST_KEYS.forEach(k => { parts.lists[k] = Array.isArray(payload[k]) ? payload[k] : null; });
  parts.keys.forEach(k => {
    if (DOC_COLLECTIONS[k] || RECORD_LIST_KEYS.includes(k)) return;
    if (COUNTER_KEYS.includes(k)) parts.counters[k] = payload[k];
    else parts.settings[k] = payload[k];
  });
  return parts;
}
function validatePayloadShape(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('حمولة غير صالحة');
  if (!Array.isArray(payload.unitRecords)) throw new Error('حقل مفقود أو غير صالح: unitRecords');
  const checkList = (key, needItems) => {
    if (payload[key] === undefined) return;
    if (!Array.isArray(payload[key])) throw new Error('حقل ليس قائمة: ' + key);
    payload[key].forEach((rec, i) => {
      if (!rec || typeof rec !== 'object' || Array.isArray(rec)) throw new Error('سجل غير صالح في ' + key + ' رقم ' + (i + 1));
      if (needItems && !Array.isArray(rec.items)) throw new Error('سجل بلا أصناف صالحة في ' + key + ' رقم ' + (i + 1));
      if (Array.isArray(rec.items)) rec.items.forEach(it => {
        if (!it || typeof it !== 'object' || Array.isArray(it)) throw new Error('صنف غير صالح في ' + key + ' رقم ' + (i + 1));
      });
    });
  };
  ['savedInvoices', 'salesReturns', 'supplierReturns', 'exchangeDocs', 'disposalDocs']
    .forEach(k => checkList(k, true));
  ['supplyInvoices', 'supplierPayments', 'suppliers', 'users'].forEach(k => checkList(k, false));
}

// ---------- الخدمة ----------
class DbService {
  constructor(opts) {
    opts = opts || {};
    this.dbPath = opts.dbPath || null;
    this.excelPath = opts.excelPath || null;
    this.db = null;
    this.lastMigration = null;
    this.lastError = null;
  }
  setPaths(dbPath, excelPath) {
    if (dbPath && dbPath !== this.dbPath) this.close();
    if (dbPath) this.dbPath = dbPath;
    if (excelPath) this.excelPath = excelPath;
  }
  ensureOpen() {
    if (this.db) return this.db;
    if (!this.dbPath) throw new Error('لم يُحدَّد مسار قاعدة البيانات');
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.db = openEngine(this.dbPath);
    applyPragmas(this.db);
    const has = this.db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='meta'").get();
    if (!has) {
      this.db.exec(SCHEMA_SQL + INDEX_SQL);
      this.setMeta('schema_version', String(SCHEMA_VERSION));
      this.setMeta('created_at', new Date().toISOString());
      this.setMeta('revision', '0');
    }
    return this.db;
  }
  close() {
    if (!this.db) return;
    try { this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch (e) {}
    try { this.db.close(); } catch (e) {}
    this.db = null;
  }
  checkpoint() {
    const db = this.ensureOpen();
    const r = db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get();
    return { busy: Number(r.busy), log: Number(r.log), checkpointed: Number(r.checkpointed) };
  }
  getMeta(key) {
    const db = this.ensureOpen();
    const r = db.prepare('SELECT value FROM meta WHERE key=?').get(key);
    return r ? r.value : null;
  }
  setMeta(key, value) {
    const db = this.ensureOpen();
    db.prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
      .run(key, value === null || value === undefined ? null : String(value));
  }
  integrityCheck() {
    const db = this.ensureOpen();
    const rows = db.prepare('PRAGMA integrity_check').all().map(r => r.integrity_check);
    const fk = db.prepare('PRAGMA foreign_key_check').all();
    return { ok: rows.length === 1 && rows[0] === 'ok' && fk.length === 0,
      integrity: rows, foreignKeyViolations: fk.length };
  }
  counts() {
    const db = this.ensureOpen();
    const one = sql => Number(db.prepare(sql).get().c);
    const out = {
      suppliers: one('SELECT COUNT(*) c FROM suppliers'),
      unitRecords: one('SELECT COUNT(*) c FROM unit_records'),
      customUnits: one('SELECT COUNT(*) c FROM custom_units'),
      users: one('SELECT COUNT(*) c FROM users'),
      lines: one('SELECT COUNT(*) c FROM lines'),
      docs: {}, docsTotal: 0
    };
    db.prepare('SELECT collection, COUNT(*) c, SUM(cancelled) x FROM records GROUP BY collection')
      .all().forEach(r => {
        out.docs[CODE_COLLECTION[r.collection]] = { count: Number(r.c), cancelled: Number(r.x || 0) };
        out.docsTotal += Number(r.c);
      });
    Object.keys(DOC_COLLECTIONS).forEach(c => { if (!out.docs[c]) out.docs[c] = { count: 0, cancelled: 0 }; });
    return out;
  }
  listDocIds(collection) {
    if (!DOC_COLLECTIONS[collection]) throw new Error('مجموعة غير معروفة: ' + collection);
    return this.ensureOpen()
      .prepare('SELECT id FROM records WHERE collection=? AND id IS NOT NULL')
      .all(COLLECTION_CODE[collection]).map(r => String(r.id));
  }
  status() {
    const st = {
      ok: true, phase: 'shadow', sourceOfTruth: 'excel',
      dbPath: this.dbPath, excelPath: this.excelPath,
      dbExists: !!(this.dbPath && fs.existsSync(this.dbPath)),
      dbSize: 0, schemaVersion: null, revision: null,
      sourceHash: null, sourceExcelName: null, migratedAt: null,
      stale: null, counts: null, lastMigration: this.lastMigration, lastError: this.lastError
    };
    try {
      if (st.dbExists) st.dbSize = fs.statSync(this.dbPath).size;
      if (st.dbExists || this.db) {
        st.schemaVersion = Number(this.getMeta('schema_version')) || null;
        st.revision = Number(this.getMeta('revision')) || 0;
        st.sourceHash = this.getMeta('source_excel_hash');
        st.sourceExcelName = this.getMeta('source_excel_name');
        st.migratedAt = this.getMeta('migrated_at');
        st.counts = this.counts();
      }
      if (this.excelPath && fs.existsSync(this.excelPath) && st.sourceHash) {
        st.stale = hashBuffer(fs.readFileSync(this.excelPath)) !== st.sourceHash;
      }
    } catch (e) { st.ok = false; st.error = String(e && e.message || e); }
    return st;
  }

  // بناء قاعدة ظلّ كاملة من حمولة في ملف مؤقت ثم استبدال ذري بعد التحقق.
  // Excel لا يُمس أبداً هنا؛ أي فشل يترك القاعدة السابقة كما هي.
  migrateFromPayload(payload, sourceInfo) {
    validatePayloadShape(payload);
    if (!this.dbPath) throw new Error('لم يُحدَّد مسار قاعدة البيانات');
    const t0 = Date.now();
    const timings = {};
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    const tmpPath = this.dbPath + '.tmp-' + process.pid + '-' + Date.now();
    const parts = splitPayload(payload);
    let db = null;
    try {
      db = openEngine(tmpPath);
      applyPragmas(db, { build: true, foreignKeys: false });
      db.exec(SCHEMA_SQL);
      const stmts = prepareInserts(db);
      const tInsert = Date.now();
      db.exec('BEGIN');
      try {
        Object.keys(DOC_COLLECTIONS).forEach(collection => {
          const list = parts.docs[collection] || [];
          list.forEach((doc, seq) => runRecordInsert(stmts.records, recordRow(collection, seq, doc)));
          list.forEach((doc, seq) => {
            const items = Array.isArray(doc.items) ? doc.items : [];
            items.forEach((line, lineNo) =>
              runLineInsert(stmts.lines, lineRow(collection, seq, lineNo, doc, line)));
          });
        });
        (parts.lists.suppliers || []).forEach((s, seq) => insertSupplier(stmts.suppliers, seq, s));
        (parts.lists.unitRecords || []).forEach((r, seq) => insertUnitRecord(db, stmts, seq, r));
        (parts.lists.customUnits || []).forEach((cu, seq) => insertCustomUnit(stmts.custom_units, seq, cu));
        (parts.lists.users || []).forEach((u, seq) => insertUser(stmts.users, seq, u));
        const insCounter = db.prepare('INSERT INTO counters(name,value_num,value_json) VALUES(?,?,?)');
        Object.keys(parts.counters).forEach(k =>
          insCounter.run(k, numOrNull(parts.counters[k]), JSON.stringify(parts.counters[k])));
        const insSetting = db.prepare('INSERT INTO settings(key,value_json) VALUES(?,?)');
        Object.keys(parts.settings).forEach(k =>
          insSetting.run(k, JSON.stringify(parts.settings[k])));
        const insMeta = db.prepare('INSERT INTO meta(key,value) VALUES(?,?)');
        const meta = {
          schema_version: String(SCHEMA_VERSION),
          created_at: new Date().toISOString(),
          migrated_at: new Date().toISOString(),
          revision: '1',
          payload_keys: JSON.stringify(parts.keys),
          present_lists: JSON.stringify(Object.keys(parts.docs).filter(c => parts.docs[c])
            .concat(RECORD_LIST_KEYS.filter(k => parts.lists[k]))),
          source_excel_name: (sourceInfo && sourceInfo.name) || '',
          source_excel_hash: (sourceInfo && sourceInfo.hash) || '',
          source_excel_size: String((sourceInfo && sourceInfo.size) || ''),
          source_sheet_names: JSON.stringify((sourceInfo && sourceInfo.sheetNames) || [])
        };
        Object.keys(meta).forEach(k => insMeta.run(k, meta[k]));
        db.exec('COMMIT');
      } catch (e) { try { db.exec('ROLLBACK'); } catch (e2) {} throw e; }
      timings.insertMs = Date.now() - tInsert;
      const tIdx = Date.now();
      db.exec(INDEX_SQL);
      db.exec('ANALYZE');
      timings.indexMs = Date.now() - tIdx;
      const fk = db.prepare('PRAGMA foreign_key_check').all();
      if (fk.length) throw new Error('انتهاك مفاتيح خارجية بعد البناء: ' + fk.length);
      const integrity = db.prepare('PRAGMA integrity_check').get().integrity_check;
      if (integrity !== 'ok') throw new Error('فحص سلامة القاعدة المبنية فشل: ' + integrity);
      // تحقق كامل قبل الاستبدال: عدّادات/مجاميع/بصمات/عينات مقابل الحمولة
      const tVer = Date.now();
      const verify = verifyDbAgainstPayload(db, payload);
      timings.verifyMs = Date.now() - tVer;
      if (!verify.ok) {
        throw new Error('تحقق الهجرة فشل ولم تُستبدل القاعدة: ' + verify.problems.join('؛ '));
      }
      // إغلاق آخر اتصال يفرّغ WAL في الملف نفسه؛ synchronous=FULL تُضبط
      // عند كل فتح تشغيلي في applyPragmas.
      db.close(); db = null;
      // استبدال ذري مع نسخة رجوع واحدة من القاعدة السابقة إن وجدت
      this.close();
      if (fs.existsSync(this.dbPath)) {
        try { fs.renameSync(this.dbPath, this.dbPath + '.bak'); } catch (e) {}
        for (const suf of ['-wal', '-shm']) {
          try { fs.unlinkSync(this.dbPath + suf); } catch (e) {}
        }
      }
      fs.renameSync(tmpPath, this.dbPath);
      for (const suf of ['-wal', '-shm', '-journal']) {
        try { fs.unlinkSync(tmpPath + suf); } catch (e) {}
      }
      const st = this.status();
      const report = {
        ok: true, dbPath: this.dbPath, dbSize: fs.statSync(this.dbPath).size,
        counts: st.counts, verify, timings, totalMs: Date.now() - t0,
        source: sourceInfo || null
      };
      this.lastMigration = { at: new Date().toISOString(), ok: true, totalMs: report.totalMs,
        dbSize: report.dbSize, docsTotal: st.counts.docsTotal, lines: st.counts.lines };
      this.lastError = null;
      return report;
    } catch (e) {
      if (db) { try { db.close(); } catch (e2) {} }
      for (const suf of ['', '-wal', '-shm', '-journal']) {
        try { fs.unlinkSync(tmpPath + suf); } catch (e2) {}
      }
      this.lastError = String(e && e.message || e);
      this.lastMigration = { at: new Date().toISOString(), ok: false, error: this.lastError };
      throw e;
    }
  }

  migrateFromExcel(excelPath, opts) {
    opts = opts || {};
    const target = excelPath || this.excelPath;
    if (!target) throw new Error('لم يُحدَّد ملف Excel');
    const t0 = Date.now();
    const buf = fs.readFileSync(target);
    const sourceHash = hashBuffer(buf);
    if (!opts.force && this.dbPath && fs.existsSync(this.dbPath)) {
      try {
        if (this.getMeta('source_excel_hash') === sourceHash) {
          return { ok: true, skipped: true, reason: 'القاعدة الظلّ مطابقة لملف Excel الحالي',
            dbPath: this.dbPath, totalMs: Date.now() - t0, status: this.status() };
        }
      } catch (e) { /* قاعدة تالفة/قديمة: تُبنى من جديد من Excel */ this.close(); }
    }
    const tRead = Date.now();
    const { payload, sheetNames } = dbExcel.readPayloadFromExcelBuffer(buf);
    const readMs = Date.now() - tRead;
    const missingSheets = dbExcel.SHEET_NAMES.filter(s => !sheetNames.includes(s));
    const report = this.migrateFromPayload(payload, {
      name: path.basename(target), hash: sourceHash, size: buf.length, sheetNames
    });
    report.timings.excelReadMs = readMs;
    report.totalMs = Date.now() - t0;
    report.sheetNames = sheetNames;
    report.missingSheets = missingSheets;
    return report;
  }

  // إعادة تركيب الحمولة كاملة من القاعدة بترتيب المفاتيح والسجلات الأصلي
  reconstructPayload() {
    const db = this.ensureOpen();
    return reconstructPayloadFromDb(db);
  }
  verifyAgainstPayload(payload) {
    return verifyDbAgainstPayload(this.ensureOpen(), payload);
  }
  verifyAgainstExcel(excelPath) {
    const target = excelPath || this.excelPath;
    const { payload, sheetNames } = dbExcel.readPayloadFromExcelFile(target);
    const v = this.verifyAgainstPayload(payload);
    v.sheetNames = sheetNames;
    v.missingSheets = dbExcel.SHEET_NAMES.filter(s => !sheetNames.includes(s));
    return v;
  }
  exportExcel(outPath, opts) {
    opts = opts || {};
    const t0 = Date.now();
    const payload = this.reconstructPayload();
    const tPayload = Date.now();
    const buf = dbExcel.buildWorkbookBinary(payload, {
      includeUsers: !!opts.includeUsers,
      exportedAt: opts.freshExportedAt ? new Date().toISOString() : undefined
    });
    const tmp = outPath + '.tmp-' + process.pid;
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(tmp, buf);
    fs.renameSync(tmp, outPath);
    return { ok: true, path: outPath, size: buf.length,
      sheetNames: dbExcel.SHEET_NAMES.slice(),
      payloadMs: tPayload - t0, totalMs: Date.now() - t0 };
  }

  // ---------- استعلامات جاهزة لقلب القراءة في المرحلة التالية ----------
  queryDocs(opts) {
    opts = opts || {};
    const db = this.ensureOpen();
    const collection = opts.collection;
    if (!DOC_COLLECTIONS[collection]) throw new Error('مجموعة غير معروفة: ' + collection);
    const page = Math.max(0, parseInt(opts.page, 10) || 0);
    const pageSize = Math.min(500, Math.max(1, parseInt(opts.pageSize, 10) || 100));
    const where = ['collection=?'], args = [COLLECTION_CODE[collection]];
    if (opts.cancelled === true || opts.cancelled === false) {
      where.push('cancelled=?'); args.push(opts.cancelled ? 1 : 0);
    }
    if (opts.dateFrom) { where.push('date>=?'); args.push(String(opts.dateFrom)); }
    if (opts.dateTo) { where.push('date<=?'); args.push(String(opts.dateTo)); }
    if (opts.supplierId) { where.push('supplier_id=?'); args.push(String(opts.supplierId)); }
    if (opts.supplierCode) { where.push('supplier_code=?'); args.push(String(opts.supplierCode)); }
    if (opts.supplierNameContains) {
      where.push("LOWER(COALESCE(supplier_name,'')) LIKE ?");
      args.push('%' + normText(opts.supplierNameContains) + '%');
    }
    if (opts.dateContains) { where.push('date LIKE ?'); args.push('%' + String(opts.dateContains) + '%'); }
    if (opts.totalContains) {
      const col = { savedInvoices: 'total_amount', supplyInvoices: 'total_cost',
        salesReturns: 'COALESCE(total_sell,total_cost)', supplierReturns: 'total_cost',
        exchangeDocs: 'total_cost', disposalDocs: 'total_cost',
        supplierPayments: 'amount' }[collection];
      where.push("CAST(COALESCE(" + col + ",0) AS TEXT) LIKE ?");
      args.push('%' + String(opts.totalContains).replace(/\.0+$/, '') + '%');
    }
    if (opts.docNo !== undefined && opts.docNo !== null && opts.docNo !== '') {
      const n = docNoNum(opts.docNo);
      if (n !== null && String(opts.docNo).trim() === String(n)) {
        // المسلسل المعروض يطابق أيضاً سندات السنوات المرقمة (السنة × 1000000 + المسلسل)
        where.push('(doc_no=? OR (doc_no>=2000000000 AND doc_no % 1000000=?))'); args.push(n, n);
      } else {
        where.push('(doc_no=? OR doc_no_text=?)');
        args.push(n, String(opts.docNo));
      }
    }
    if (opts.search) {
      const q = '%' + normText(opts.search) + '%';
      where.push(`(LOWER(COALESCE(customer_name,'')) LIKE ? OR LOWER(COALESCE(supplier_name,'')) LIKE ?
        OR LOWER(COALESCE(user_name,'')) LIKE ? OR doc_no_text LIKE ? OR id LIKE ?
        OR EXISTS (SELECT 1 FROM lines l WHERE l.collection=records.collection
          AND l.doc_seq=records.seq AND (LOWER(COALESCE(l.name,'')) LIKE ? OR l.barcode LIKE ?)))`);
      args.push(q, q, q, '%' + String(opts.search) + '%', '%' + String(opts.search) + '%', q,
        '%' + String(opts.search) + '%');
    }
    const order = opts.order === 'dateDesc' ? 'date DESC, time DESC, seq ASC'
      : opts.order === 'docNoDesc' ? 'doc_no DESC, seq ASC' : 'seq ASC';
    const rows = db.prepare('SELECT * FROM records WHERE ' + where.join(' AND ') +
      ' ORDER BY ' + order + ' LIMIT ? OFFSET ?').all(...args, pageSize, page * pageSize);
    // أسطر الصفحة كلها باستعلام واحد لا استعلام لكل سند
    const linesByDoc = new Map();
    if (rows.length) {
      const seqs = rows.map(r => Number(r.seq));
      db.prepare('SELECT doc_seq,payload FROM lines WHERE collection=? AND doc_seq IN (' +
        seqs.map(() => '?').join(',') + ') ORDER BY doc_seq,line_no')
        .all(COLLECTION_CODE[collection], ...seqs).forEach(r => {
          if (!linesByDoc.has(r.doc_seq)) linesByDoc.set(r.doc_seq, []);
          linesByDoc.get(r.doc_seq).push(r.payload);
        });
    }
    const docs = rows.map(r => reconstructDoc(r, linesByDoc.get(r.seq) || []));
    const sums = db.prepare(`SELECT COUNT(*) c,
      SUM(CASE WHEN cancelled=0 THEN 1 ELSE 0 END) active_c,
      SUM(CASE WHEN cancelled=0 THEN COALESCE(total_cost,0) ELSE 0 END) cost,
      SUM(CASE WHEN cancelled=0 THEN COALESCE(total_sell,0) ELSE 0 END) sell,
      SUM(CASE WHEN cancelled=0 THEN COALESCE(total_amount,0) ELSE 0 END) amount,
      SUM(CASE WHEN cancelled=0 THEN COALESCE(amount,0) ELSE 0 END) paid
      FROM records WHERE ` + where.join(' AND ')).get(...args);
    return { collection, total: Number(sums.c), page, pageSize, docs,
      sumsActive: { count: Number(sums.active_c || 0), totalCost: rMoney(sums.cost || 0),
        totalSell: rMoney(sums.sell || 0), totalAmount: rMoney(sums.amount || 0),
        paid: rMoney(sums.paid || 0) } };
  }
  linePayloads(collection, seq) {
    return this.ensureOpen().prepare(
      'SELECT payload FROM lines WHERE collection=? AND doc_seq=? ORDER BY line_no')
      .all(COLLECTION_CODE[collection], seq).map(r => r.payload);
  }
  getDoc(collection, idOrSeq) {
    const db = this.ensureOpen();
    if (!DOC_COLLECTIONS[collection]) throw new Error('مجموعة غير معروفة: ' + collection);
    let row = null;
    if (typeof idOrSeq === 'number') {
      row = db.prepare('SELECT * FROM records WHERE collection=? AND seq=?').get(COLLECTION_CODE[collection], idOrSeq);
    }
    if (!row) {
      row = db.prepare('SELECT * FROM records WHERE collection=? AND id=? ORDER BY seq LIMIT 1')
        .get(COLLECTION_CODE[collection], String(idOrSeq));
    }
    if (!row) return null;
    return { seq: Number(row.seq), doc: reconstructDoc(row, this.linePayloads(collection, row.seq)) };
  }
  // حركات صنف بنفس دلالة collectItemMovements في الواجهة (كمية موقعة)
  queryMovements(opts) {
    opts = opts || {};
    const db = this.ensureOpen();
    const where = [], args = [];
    if (opts.groupKey) { where.push('l.group_key=?'); args.push(String(opts.groupKey)); }
    if (opts.itemNo !== undefined && opts.itemNo !== null && opts.itemNo !== '') {
      where.push('l.item_no=?'); args.push(numOrNull(opts.itemNo));
    }
    if (opts.barcode) { where.push('l.barcode=?'); args.push(String(opts.barcode)); }
    if (opts.recordId) { where.push('l.record_id=?'); args.push(String(opts.recordId)); }
    if (opts.dateFrom) { where.push('l.date>=?'); args.push(String(opts.dateFrom)); }
    if (opts.dateTo) { where.push('l.date<=?'); args.push(String(opts.dateTo)); }
    if (!opts.includeCancelled) where.push('l.cancelled=0');
    if (!where.length) throw new Error('حدد صنفاً للحركات (groupKey أو itemNo أو barcode)');
    const rows = db.prepare(`SELECT l.*, r.id AS doc_id, r.doc_no_text, r.excess_to_supplier FROM lines l
      JOIN records r ON r.collection=l.collection AND r.seq=l.doc_seq
      WHERE ` + where.join(' AND ') + ' ORDER BY l.date, l.time, l.doc_no, l.collection, l.doc_seq, l.line_no')
      .all(...args);
    const sign = { savedInvoices: -1, salesReturns: 1, disposalDocs: -1,
      supplyInvoices: 1, supplierReturns: -1 };
    const typeOf = c => c === 'savedInvoices' ? 'sale'
      : c === 'salesReturns' ? 'saleReturn'
      : c === 'disposalDocs' ? 'disposal'
      : c === 'supplyInvoices' ? 'supply'
      : c === 'supplierReturns' ? 'supplierReturn'
      : null;
    let netQty = 0;
    const movements = rows.map(r => {
      const collection = CODE_COLLECTION[r.collection];
      const type = typeOf(collection) || (r.mode === 'deduct' ? 'exchangeDeduct' : 'exchangeAdd');
      const s = collection === 'exchangeDocs' ? (r.mode === 'deduct' ? -1 : 1) : sign[collection];
      const qty = +(s * (r.qty || 0)).toFixed(4);
      if (!r.cancelled) netQty += qty;
      const line = JSON.parse(r.payload);
      return {
        type, typeLabel: MOVEMENT_LABELS[type] || type, collection,
        docSeq: Number(r.doc_seq), docId: r.doc_id, docNo: r.doc_no_text,
        date: r.date, time: r.time, itemNo: r.item_no, name: r.name,
        unitType: line.unitType || null, unitsText: line.unitsText || null, qty,
        unitCost: r.unit_cost, unitSell: r.unit_sell,
        totalCost: r.total_cost, totalSell: r.total_sell,
        supplierId: r.supplier_id, supplierCode: line.supplierCode || null,
        supplierName: line.supplierName || null, cancelled: !!r.cancelled
      };
    });
    return { count: movements.length, netQty: +netQty.toFixed(4), movements };
  }
  // qa65: فحص تجاوز مرتجع البيع بتجميع SQL للأصناف المتأثرة فقط —
  // مسح الواجهة لكل البيع والمرتجعات عند ٣٠٠ ألف سند كان يستغرق أكثر
  // من ١٠٠ ثانية ويجمّد الإلغاء. keys: مفاتيح أصناف السندات المستبعدة
  // والسطور الجديدة؛ تجاوز قديم لصنف آخر لا يمنع إلغاء سند لا يمسّه.
  saleReturnExcess(opts) {
    opts = opts || {};
    const db = this.ensureOpen();
    const saleCode = COLLECTION_CODE.savedInvoices;
    const retCode = COLLECTION_CODE.salesReturns;
    const keys = [...new Set((opts.keys || []).map(String).filter(Boolean))];
    if (!keys.length) return { bad: [] };
    const gks = keys.filter(k => !k.startsWith('no:'));
    const nos = keys.filter(k => k.startsWith('no:'))
      .map(k => numOrNull(k.slice(3))).filter(v => v !== null);
    const keyCond = [];
    const keyArgs = [];
    if (gks.length) {
      keyCond.push('l.group_key IN (' + gks.map(() => '?').join(',') + ')');
      keyArgs.push(...gks);
    }
    if (nos.length) {
      keyCond.push("(COALESCE(l.group_key,'')='' AND l.item_no IN (" +
        nos.map(() => '?').join(',') + '))');
      keyArgs.push(...nos);
    }
    const excl = (opts.excludeIds || []).map(String).filter(Boolean);
    const exclSeqs = excl.length ? db.prepare(
      'SELECT seq FROM records WHERE collection=? AND id IN (' +
      excl.map(() => '?').join(',') + ')').all(saleCode, ...excl)
      .map(r => r.seq) : [];
    const exclSql = exclSeqs.length
      ? ' AND l.doc_seq NOT IN (' + exclSeqs.map(() => '?').join(',') + ')' : '';
    const keyExpr = "COALESCE(NULLIF(l.group_key,''), 'no:' || CAST(l.item_no AS TEXT))";
    const qtyExpr = 'ABS(COALESCE(l.qty,0)) * COALESCE(NULLIF(l.pack_factor,0),1)';
    const sold = new Map();
    db.prepare('SELECT ' + keyExpr + ' k, SUM(' + qtyExpr + ') q, MAX(l.name) name' +
      ' FROM lines l WHERE l.collection=? AND l.cancelled=0 AND (' +
      keyCond.join(' OR ') + ')' + exclSql + ' GROUP BY k')
      .all(saleCode, ...keyArgs, ...exclSeqs)
      .forEach(r => sold.set(r.k, { q: r.q || 0, name: r.name }));
    (opts.newLines || []).forEach(l => {
      if (!l) return;
      const k = l.groupKey || ('no:' + l.itemNo);
      const cur = sold.get(k) || { q: 0, name: null };
      cur.q += Math.abs(num0(l.qty)) * (num0(l.packFactor || l.factor) || 1);
      if (!cur.name) cur.name = l.name || l.itemName || null;
      sold.set(k, cur);
    });
    const bad = [];
    db.prepare('SELECT ' + keyExpr + ' k, SUM(' + qtyExpr + ') q, MAX(l.name) name' +
      ' FROM lines l WHERE l.collection=? AND l.cancelled=0 AND (' +
      keyCond.join(' OR ') + ') GROUP BY k')
      .all(retCode, ...keyArgs).forEach(r => {
        const s2 = sold.get(r.k);
        const soldQ = s2 ? s2.q : 0;
        if ((r.q || 0) > soldQ + 1e-9) {
          bad.push({ key: r.k, name: r.name || (s2 && s2.name) || r.k,
            returned: r.q || 0, sold: soldQ });
        }
      });
    return { bad };
  }
  // qa65: آخر تواريخ دخول/بيع للأصناف المتأثرة وآخر توريد لموردين محددين،
  // بـSQL مفهرس بدل مسح كل السندات. exclude/include: سندات تغيّرت حالتها
  // في الذاكرة ولم تُحفظ بعد (إلغاء/إرجاع حذف) فتُعامل بحالتها الجديدة.
  docDates(opts) {
    opts = opts || {};
    const db = this.ensureOpen();
    // فهرس برقم المورد وحده كان يخطف مخطط الاستعلام فيبطئ قوائم السندات
    // عشرات الثواني؛ يُحذف إن وُجد من بناء تجريبي، وآخر توريد يُجلب
    // بمعرّف المورد عبر فهرسه القائم
    try { db.exec('DROP INDEX IF EXISTS idx_records_supplier_code'); } catch (e) {}
    const resolveSeqs = list => (list || [])
      .filter(x => x && x.collection && x.id != null && COLLECTION_CODE[x.collection])
      .map(x => {
        const row = db.prepare(
          'SELECT seq FROM records WHERE collection=? AND id=? LIMIT 1')
          .get(COLLECTION_CODE[x.collection], String(x.id));
        return row ? { code: COLLECTION_CODE[x.collection], seq: row.seq } : null;
      }).filter(Boolean);
    const excl = resolveSeqs(opts.exclude);
    const incl = resolveSeqs(opts.include);
    const pairCond = list => list.map(() => '(l.collection=? AND l.doc_seq=?)').join(' OR ');
    const pairArgs = list => list.flatMap(x => [x.code, x.seq]);
    let stateSql = 'l.cancelled=0';
    const stateArgs = [];
    if (incl.length) {
      stateSql = '(l.cancelled=0 OR (' + pairCond(incl) + '))';
      stateArgs.push(...pairArgs(incl));
    }
    if (excl.length) {
      stateSql += ' AND NOT (' + pairCond(excl) + ')';
      stateArgs.push(...pairArgs(excl));
    }
    const gks = (opts.groupKeys || []).map(String).filter(Boolean);
    const lastIn = {}, lastSale = {};
    if (gks.length) {
      const inSql = gks.map(() => '?').join(',');
      const inCodes = [COLLECTION_CODE.supplyInvoices, COLLECTION_CODE.salesReturns,
        COLLECTION_CODE.exchangeDocs];
      db.prepare('SELECT l.group_key gk, MAX(substr(l.date,1,10)) d FROM lines l' +
        ' WHERE l.collection IN (' + inCodes.map(() => '?').join(',') + ')' +
        ' AND NOT (l.collection=? AND l.mode=?) AND ' + stateSql +
        ' AND l.group_key IN (' + inSql + ') GROUP BY l.group_key')
        .all(...inCodes, COLLECTION_CODE.exchangeDocs, 'deduct', ...stateArgs, ...gks)
        .forEach(r => { if (r.d) lastIn[r.gk] = r.d; });
      db.prepare('SELECT l.group_key gk, MAX(substr(l.date,1,10)) d FROM lines l' +
        ' WHERE l.collection=? AND ' + stateSql +
        ' AND l.group_key IN (' + inSql + ') GROUP BY l.group_key')
        .all(COLLECTION_CODE.savedInvoices, ...stateArgs, ...gks)
        .forEach(r => { if (r.d) lastSale[r.gk] = r.d; });
    }
    const supplierLast = {};
    (opts.supplierCodes || []).map(String).filter(Boolean).forEach(code => {
      const supIds = db.prepare('SELECT id FROM suppliers WHERE code=? AND id IS NOT NULL')
        .all(code).map(r => String(r.id));
      let sql = 'SELECT MAX(substr(date,1,10)) d FROM records' +
        ' WHERE collection=? AND ' + (supIds.length
          ? 'supplier_id IN (' + supIds.map(() => '?').join(',') + ')'
          : 'supplier_code=?');
      const args = [COLLECTION_CODE.supplyInvoices,
        ...(supIds.length ? supIds : [code])];
      const inclSeqs = incl.filter(x => x.code === COLLECTION_CODE.supplyInvoices)
        .map(x => x.seq);
      const exclSeqs = excl.filter(x => x.code === COLLECTION_CODE.supplyInvoices)
        .map(x => x.seq);
      sql += ' AND (cancelled=0' +
        (inclSeqs.length ? ' OR seq IN (' + inclSeqs.map(() => '?').join(',') + ')' : '') + ')';
      args.push(...inclSeqs);
      if (exclSeqs.length) {
        sql += ' AND seq NOT IN (' + exclSeqs.map(() => '?').join(',') + ')';
        args.push(...exclSeqs);
      }
      const row = db.prepare(sql).get(...args);
      supplierLast[code] = (row && row.d) || '-';
    });
    return { lastIn, lastSale, supplierLast };
  }
  // حسابات الموردين بنفس دلالة getSupplierFinancials (توريد + تبديل صافٍ
  // مع قاعدة «لا للزائد» − مرتجع − مدفوعات)، تجميع واحد لا مسح لكل مورد.
  supplierAccounts(opts) {
    opts = opts || {};
    const db = this.ensureOpen();
    const agg = (collection, col) => {
      const m = new Map();
      db.prepare(`SELECT supplier_id, SUM(COALESCE(${col},0)) s FROM records
        INDEXED BY idx_records_supplier
        WHERE collection=? AND cancelled=0 AND supplier_id IS NOT NULL GROUP BY supplier_id`)
        .all(COLLECTION_CODE[collection]).forEach(r => m.set(String(r.supplier_id), Number(r.s) || 0));
      return m;
    };
    const supply = agg('supplyInvoices', 'total_cost');
    const returns = agg('supplierReturns', 'total_cost');
    const paid = agg('supplierPayments', 'amount');
    // صافي التبديل لكل سند×مورد ثم قاعدة الزائد كما في exchangeDocSupplierNet
    const exchange = new Map();
    const exRows = db.prepare(`SELECT l.doc_seq, l.supplier_id,
        SUM(CASE WHEN l.mode='deduct' THEN -COALESCE(l.total_cost,0)
                 ELSE COALESCE(l.total_cost,0) END) net,
        r.excess_to_supplier
      FROM lines l JOIN records r ON r.collection=l.collection AND r.seq=l.doc_seq
      WHERE l.collection=? AND l.cancelled=0
      GROUP BY l.doc_seq, l.supplier_id`).all(COLLECTION_CODE.exchangeDocs);
    const byDoc = new Map();
    exRows.forEach(r => {
      if (!byDoc.has(r.doc_seq)) byDoc.set(r.doc_seq, { excess: r.excess_to_supplier, nets: [] });
      byDoc.get(r.doc_seq).nets.push([String(r.supplier_id || ''), Number(r.net) || 0]);
    });
    byDoc.forEach(({ excess, nets }) => {
      const total = nets.reduce((a, [, n]) => a + n, 0);
      const posSum = nets.filter(([, n]) => n > 0).reduce((a, [, n]) => a + n, 0);
      const negSum = nets.filter(([, n]) => n < 0).reduce((a, [, n]) => a + n, 0);
      nets.forEach(([sid, mine]) => {
        let v = mine;
        if (excess === 0 && total > 0 && mine > 0) v = mine * ((-negSum) / posSum);
        exchange.set(sid, (exchange.get(sid) || 0) + v);
      });
    });
    let suppliers = db.prepare('SELECT seq,id,code,name FROM suppliers ORDER BY seq').all();
    if (opts.supplierId) suppliers = suppliers.filter(s => String(s.id) === String(opts.supplierId));
    const accounts = suppliers.map(s => {
      const sid = String(s.id);
      const supplyDue = supply.get(sid) || 0;
      const exchangeDue = exchange.get(sid) || 0;
      const due = supplyDue + exchangeDue;
      const paidSum = paid.get(sid) || 0;
      const returnsTotal = returns.get(sid) || 0;
      return {
        supplierId: s.id, code: s.code, name: s.name,
        supplyDue: rMoney(supplyDue), exchangeDue: rMoney(exchangeDue), due: rMoney(due),
        paid: rMoney(paidSum), returnsTotal: rMoney(returnsTotal),
        remaining: rMoney(due - returnsTotal - paidSum)
      };
    });
    return { count: accounts.length, accounts,
      totalRemaining: rMoney(accounts.reduce((a, x) => a + x.remaining, 0)) };
  }
  queryItems(opts) {
    opts = opts || {};
    const db = this.ensureOpen();
    const page = Math.max(0, parseInt(opts.page, 10) || 0);
    const pageSize = Math.min(500, Math.max(1, parseInt(opts.pageSize, 10) || 100));
    const where = [], args = [];
    if (opts.search) {
      const q = '%' + normText(opts.search) + '%';
      where.push(`(instr(LOWER(COALESCE(name,'')), ?) > 0 OR barcode LIKE ? OR CAST(item_no AS TEXT) LIKE ?
        OR seq IN (SELECT unit_seq FROM unit_barcodes WHERE barcode_norm LIKE ?))`);
      args.push(normText(opts.search), '%' + String(opts.search) + '%', '%' + String(opts.search) + '%',
        '%' + normText(opts.search) + '%');
    }
    if (opts.supplierCode) { where.push('supplier_code=?'); args.push(String(opts.supplierCode)); }
    const w = where.length ? ' WHERE ' + where.join(' AND ') : '';
    const total = Number(db.prepare('SELECT COUNT(*) c FROM unit_records' + w).get(...args).c);
    const rows = db.prepare('SELECT payload FROM unit_records' + w +
      ' ORDER BY item_no, seq LIMIT ? OFFSET ?').all(...args, pageSize, page * pageSize);
    const stock = db.prepare(`SELECT COUNT(*) units, COUNT(DISTINCT group_key) items,
      SUM(COALESCE(qty,0)*COALESCE(pack_factor,1)) pieces,
      SUM(COALESCE(qty,0)*COALESCE(cost,0)) cost_value,
      SUM(COALESCE(qty,0)*COALESCE(sell,0)) sell_value FROM unit_records`).get();
    return { total, page, pageSize, items: rows.map(r => JSON.parse(r.payload)),
      stock: { units: Number(stock.units), items: Number(stock.items),
        pieces: +(Number(stock.pieces) || 0).toFixed(4),
        costValue: rMoney(stock.cost_value || 0), sellValue: rMoney(stock.sell_value || 0) } };
  }
  findByBarcode(code) {
    const db = this.ensureOpen();
    const norm = dbExcel.toEnglishDigits(String(code || '')).trim().toLowerCase();
    if (!norm) return null;
    const r = db.prepare(`SELECT u.payload FROM unit_barcodes b
      JOIN unit_records u ON u.seq=b.unit_seq WHERE b.barcode_norm=? ORDER BY b.ord LIMIT 1`).get(norm);
    return r ? JSON.parse(r.payload) : null;
  }
  listSuppliers() {
    return this.ensureOpen().prepare('SELECT payload FROM suppliers ORDER BY seq')
      .all().map(r => JSON.parse(r.payload));
  }
  getCounters() {
    const out = {};
    this.ensureOpen().prepare('SELECT name,value_json FROM counters').all()
      .forEach(r => { out[r.name] = JSON.parse(r.value_json); });
    return out;
  }
  getSettings() {
    const out = {};
    this.ensureOpen().prepare('SELECT key,value_json FROM settings').all()
      .forEach(r => { out[r.key] = JSON.parse(r.value_json); });
    return out;
  }

  // ---------- أوامر جاهزة لقلب الكتابة في المرحلة التالية ----------
  // مجموعة تغييرات واحدة = معاملة ذرية واحدة (سندات+أسطرها+عدادات+إعدادات).
  // في مرحلة ٢أ لا تستدعيها الواجهة؛ تُفحص هنا على بيانات معزولة فقط.
  saveChangeSet(change) {
    change = change || {};
    const db = this.ensureOpen();
    const upserts = change.upserts || {};
    const deletes = change.deletes || {};
    // تحقق كامل قبل لمس القاعدة
    Object.keys(upserts).forEach(collection => {
      if (!DOC_COLLECTIONS[collection] && !RECORD_LIST_KEYS.includes(collection)) {
        throw new Error('مجموعة غير معروفة في مجموعة التغييرات: ' + collection);
      }
      if (!Array.isArray(upserts[collection])) throw new Error('upserts.' + collection + ' ليست قائمة');
      upserts[collection].forEach((rec, i) => {
        if (!rec || typeof rec !== 'object' || Array.isArray(rec)) {
          throw new Error('سجل غير صالح في ' + collection + ' رقم ' + (i + 1));
        }
        if (DOC_COLLECTIONS[collection] && DOC_COLLECTIONS[collection].hasItems &&
            rec.items !== undefined && !Array.isArray(rec.items)) {
          throw new Error('items غير صالحة في ' + collection + ' رقم ' + (i + 1));
        }
      });
    });
    const applied = { upserted: {}, deleted: {} };
    const stmts = prepareInserts(db);
    db.exec('BEGIN IMMEDIATE');
    try {
      Object.keys(upserts).forEach(collection => {
        applied.upserted[collection] = 0;
        upserts[collection].forEach(doc => {
          if (DOC_COLLECTIONS[collection]) {
            let seq = null;
            if (doc.id !== undefined && doc.id !== null && doc.id !== '') {
              const ex = db.prepare('SELECT seq FROM records WHERE collection=? AND id=? ORDER BY seq LIMIT 1')
                .get(COLLECTION_CODE[collection], String(doc.id));
              if (ex) seq = Number(ex.seq);
            }
            if (seq === null) {
              seq = Number(db.prepare('SELECT COALESCE(MAX(seq),-1)+1 n FROM records WHERE collection=?')
                .get(COLLECTION_CODE[collection]).n);
            } else {
              db.prepare('DELETE FROM records WHERE collection=? AND seq=?').run(COLLECTION_CODE[collection], seq);
            }
            const row = recordRow(collection, seq, doc);
            runRecordInsert(stmts.records, row);
            (row._items || []).forEach((line, lineNo) =>
              runLineInsert(stmts.lines, lineRow(collection, seq, lineNo, doc, line)));
          } else if (collection === 'suppliers') {
            const seq = this.upsertSeq('suppliers', 'id', doc.id);
            db.prepare('DELETE FROM suppliers WHERE seq=?').run(seq);
            insertSupplier(stmts.suppliers, seq, doc);
          } else if (collection === 'unitRecords') {
            const seq = this.upsertSeq('unit_records', 'id', doc.id);
            db.prepare('DELETE FROM unit_records WHERE seq=?').run(seq);
            insertUnitRecord(db, stmts, seq, doc);
          } else if (collection === 'customUnits') {
            const seq = this.upsertSeq('custom_units', 'unit_key', doc.k);
            db.prepare('DELETE FROM custom_units WHERE seq=?').run(seq);
            insertCustomUnit(stmts.custom_units, seq, doc);
          } else if (collection === 'users') {
            const seq = this.upsertSeq('users', 'username', doc.username);
            db.prepare('DELETE FROM users WHERE seq=?').run(seq);
            insertUser(stmts.users, seq, doc);
          }
          applied.upserted[collection]++;
        });
      });
      Object.keys(deletes).forEach(collection => {
        const ids = Array.isArray(deletes[collection]) ? deletes[collection] : [];
        applied.deleted[collection] = 0;
        ids.forEach(id => {
          let r;
          if (DOC_COLLECTIONS[collection]) {
            r = db.prepare('DELETE FROM records WHERE collection=? AND id=?').run(COLLECTION_CODE[collection], String(id));
          } else if (collection === 'suppliers') {
            r = db.prepare('DELETE FROM suppliers WHERE id=?').run(String(id));
          } else if (collection === 'unitRecords') {
            r = db.prepare('DELETE FROM unit_records WHERE id=?').run(String(id));
          } else if (collection === 'users') {
            r = db.prepare('DELETE FROM users WHERE username=?').run(String(id));
          } else if (collection === 'customUnits') {
            r = db.prepare('DELETE FROM custom_units WHERE unit_key=?').run(String(id));
          } else throw new Error('مجموعة حذف غير معروفة: ' + collection);
          applied.deleted[collection] += Number(r.changes);
        });
      });
      if (change.counters) {
        const st = db.prepare(`INSERT INTO counters(name,value_num,value_json) VALUES(?,?,?)
          ON CONFLICT(name) DO UPDATE SET value_num=excluded.value_num, value_json=excluded.value_json`);
        Object.keys(change.counters).forEach(k =>
          st.run(k, numOrNull(change.counters[k]), JSON.stringify(change.counters[k])));
      }
      if (change.settings) {
        const st = db.prepare(`INSERT INTO settings(key,value_json) VALUES(?,?)
          ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json`);
        Object.keys(change.settings).forEach(k => st.run(k, JSON.stringify(change.settings[k])));
      }
      const rev = (Number(this.getMeta('revision')) || 0) + 1;
      this.setMeta('revision', String(rev));
      this.setMeta('updated_at', new Date().toISOString());
      db.exec('COMMIT');
      return { ok: true, revision: rev, applied };
    } catch (e) {
      try { db.exec('ROLLBACK'); } catch (e2) {}
      throw e;
    }
  }
  upsertSeq(table, keyCol, keyVal) {
    const db = this.ensureOpen();
    if (keyVal !== undefined && keyVal !== null && keyVal !== '') {
      const ex = db.prepare('SELECT seq FROM ' + table + ' WHERE ' + keyCol + '=? ORDER BY seq LIMIT 1')
        .get(String(keyVal));
      if (ex) return Number(ex.seq);
    }
    return Number(db.prepare('SELECT COALESCE(MAX(seq),-1)+1 n FROM ' + table).get().n);
  }
  // ---------- qa64: قلب القراءة/الكتابة (القاعدة مصدر الحقيقة) ----------
  revision() { return Number(this.getMeta('revision')) || 0; }
  markPrimary(info) {
    this.setMeta('db_primary', '1');
    if (info && info.mirrorHash !== undefined) this.setMeta('mirror_excel_hash', info.mirrorHash || '');
    if (info && info.mirrorRevision !== undefined) this.setMeta('mirror_revision', String(info.mirrorRevision));
    if (info && info.mirrorAt) this.setMeta('mirror_at', info.mirrorAt);
  }
  // حمولة خفيفة للإقلاع: كل شيء عدا السندات (تُقرأ كسولاً بصفحات/نطاقات)
  lightPayload() {
    const db = this.ensureOpen();
    const list = table => db.prepare('SELECT payload FROM ' + table + ' ORDER BY seq')
      .all().map(r => JSON.parse(r.payload));
    return {
      suppliers: list('suppliers'),
      unitRecords: list('unit_records'),
      customUnits: list('custom_units'),
      users: list('users'),
      counters: this.getCounters(),
      settings: this.getSettings(),
      counts: this.counts(),
      revision: this.revision(),
      presentLists: JSON.parse(this.getMeta('present_lists') || '[]'),
      payloadKeys: JSON.parse(this.getMeta('payload_keys') || '[]')
    };
  }
  getDocsRange(collection, offset, limit) {
    const db = this.ensureOpen();
    if (!DOC_COLLECTIONS[collection]) throw new Error('مجموعة غير معروفة: ' + collection);
    offset = Math.max(0, parseInt(offset, 10) || 0);
    limit = Math.min(2000, Math.max(1, parseInt(limit, 10) || 500));
    const rows = db.prepare('SELECT * FROM records WHERE collection=? ORDER BY seq LIMIT ? OFFSET ?')
      .all(COLLECTION_CODE[collection], limit, offset);
    const linesByDoc = new Map();
    if (rows.length) {
      const seqs = rows.map(r => Number(r.seq));
      db.prepare('SELECT doc_seq,payload FROM lines WHERE collection=? AND doc_seq IN (' +
        seqs.map(() => '?').join(',') + ') ORDER BY doc_seq,line_no')
        .all(COLLECTION_CODE[collection], ...seqs).forEach(r => {
          if (!linesByDoc.has(r.doc_seq)) linesByDoc.set(r.doc_seq, []);
          linesByDoc.get(r.doc_seq).push(r.payload);
        });
    }
    return rows.map(r => reconstructDoc(r, linesByDoc.get(r.seq) || []));
  }
  getRecord(collection, id) {
    const db = this.ensureOpen();
    if (DOC_COLLECTIONS[collection]) {
      const g = this.getDoc(collection, id);
      return g ? g.doc : null;
    }
    const table = { suppliers: 'suppliers', unitRecords: 'unit_records',
      customUnits: 'custom_units', users: 'users' }[collection];
    if (!table) return null;
    const keyCol = collection === 'customUnits' ? 'unit_key'
      : collection === 'users' ? 'username' : 'id';
    const r = db.prepare('SELECT payload FROM ' + table + ' WHERE ' + keyCol + '=? ORDER BY seq LIMIT 1')
      .get(String(id));
    return r ? JSON.parse(r.payload) : null;
  }
  // مجاميع تقارير بلا تحميل سندات (نفس دلالة computeReports للمجاميع الأساسية)
  reportsSummary(opts) {
    opts = opts || {};
    const db = this.ensureOpen();
    const from = opts.from || '', to = opts.to || '';
    const agg = (collection, col) => {
      const where = ['collection=?', 'cancelled=0'], args = [COLLECTION_CODE[collection]];
      if (from) { where.push('date>=?'); args.push(from); }
      if (to) { where.push('date<=?'); args.push(to); }
      const r = db.prepare('SELECT COUNT(*) c, SUM(COALESCE(' + col + ',0)) s FROM records WHERE ' +
        where.join(' AND ')).get(...args);
      return { count: Number(r.c), sum: Number(r.s) || 0 };
    };
    const sales = agg('savedInvoices', 'total_amount');
    const salesSell = agg('savedInvoices', 'total_sell');
    const returns = agg('salesReturns', 'total_sell');
    const returnsCost = agg('salesReturns', 'total_cost');
    const supply = agg('supplyInvoices', 'total_cost');
    const paid = agg('supplierPayments', 'amount');
    const supRet = agg('supplierReturns', 'total_cost');
    const exch = agg('exchangeDocs', 'total_cost');
    const disp = agg('disposalDocs', 'total_cost');
    // تكلفة المبيعات من أسطرها (total_cost للسطر) كما في computeReports تقريباً
    const lineAgg = collection => {
      const where = ['collection=?', 'cancelled=0'], args = [COLLECTION_CODE[collection]];
      if (from) { where.push('date>=?'); args.push(from); }
      if (to) { where.push('date<=?'); args.push(to); }
      const r = db.prepare('SELECT SUM(COALESCE(total_cost,0)) s FROM lines WHERE ' +
        where.join(' AND ')).get(...args);
      return Number(r.s) || 0;
    };
    const stock = db.prepare(`SELECT SUM(COALESCE(qty,0)*COALESCE(cost,0)) cv,
      SUM(COALESCE(qty,0)*COALESCE(sell,0)) sv FROM unit_records`).get();
    const accounts = this.supplierAccounts({});
    return {
      salesTotal: rMoney(sales.sum), salesCount: sales.count,
      returnsTotal: rMoney(returns.sum), returnsCount: returns.count,
      netTotal: rMoney(sales.sum - returns.sum),
      salesCost: rMoney(lineAgg('savedInvoices')),
      returnsCost: rMoney(returnsCost.sum),
      salesProfit: rMoney((sales.sum - returns.sum) - (lineAgg('savedInvoices') - returnsCost.sum)),
      inventoryCost: rMoney(stock.cv || 0), inventorySell: rMoney(stock.sv || 0),
      inventoryProfit: rMoney((stock.sv || 0) - (stock.cv || 0)),
      supplyTotal: rMoney(supply.sum), supplyCount: supply.count,
      paidTotal: rMoney(paid.sum), remainingDue: accounts.totalRemaining,
      supplierReturnsTotal: rMoney(supRet.sum), supplierReturnsCount: supRet.count,
      exchangeTotal: rMoney(exch.sum), exchangeCount: exch.count,
      disposalTotal: rMoney(disp.sum), disposalCount: disp.count
    };
  }
  // أرصدة في تاريخ: الحالي ناقص أثر السندات الفعالة بعده (لكل سجل وحدة)
  balancesAt(opts) {
    opts = opts || {};
    const db = this.ensureOpen();
    const date = opts.date || '';
    const units = db.prepare('SELECT payload FROM unit_records ORDER BY seq').all()
      .map(r => JSON.parse(r.payload));
    if (!date) return { date: '', units };
    // أثر ما بعد التاريخ لكل recordId بكمية موقعة كما في الحركات
    const rows = db.prepare(`SELECT collection, record_id, mode, SUM(COALESCE(qty,0)) q
      FROM lines WHERE cancelled=0 AND date>? AND record_id IS NOT NULL
      GROUP BY collection, record_id, mode`).all(date);
    const sign = { savedInvoices: -1, salesReturns: 1, disposalDocs: -1,
      supplyInvoices: 1, supplierReturns: -1 };
    const delta = new Map();
    rows.forEach(r => {
      const c = CODE_COLLECTION[r.collection];
      const s = c === 'exchangeDocs' ? (r.mode === 'deduct' ? -1 : 1) : (sign[c] || 0);
      delta.set(String(r.record_id), (delta.get(String(r.record_id)) || 0) + s * (Number(r.q) || 0));
    });
    units.forEach(u => {
      const d = delta.get(String(u.id)) || 0;
      if (d) u.qty = +(((parseFloat(u.qty) || 0) - d)).toFixed(4);
    });
    return { date, units };
  }
  // هجرة بثّية من Excel: مفتاحاً مفتاحاً، تحقق كامل، استبدال ذري،
  // ومصالحة أوراق ظاهرة (مخزون/موردين/مدفوعات/توريد) كما في الواجهة.
  async migrateFromExcelStreaming(excelPath, opts) {
    opts = opts || {};
    const target = excelPath || this.excelPath;
    if (!target) throw new Error('لم يُحدَّد ملف Excel');
    const t0 = Date.now();
    const bufHash = await hashFileStreaming(target);
    if (!opts.force && this.dbPath && fs.existsSync(this.dbPath)) {
      try {
        const known = this.getMeta('source_excel_hash');
        const mirror = this.getMeta('mirror_excel_hash');
        if (known === bufHash || mirror === bufHash) {
          return { ok: true, skipped: true, reason: 'القاعدة مطابقة لملف Excel الحالي',
            dbPath: this.dbPath, totalMs: Date.now() - t0, status: this.status() };
        }
      } catch (e) { this.close(); }
    }
    if (!this.dbPath) throw new Error('لم يُحدَّد مسار قاعدة البيانات');
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    const tmpPath = this.dbPath + '.tmp-' + process.pid + '-' + Date.now();
    const stats = { keys: [], present: [], docs: {}, lists: {}, counters: {}, settings: {} };
    let db = null;
    try {
      db = openEngine(tmpPath);
      applyPragmas(db, { build: true, foreignKeys: false });
      db.exec(SCHEMA_SQL);
      const stmts = prepareInserts(db);
      const insCounter = db.prepare('INSERT INTO counters(name,value_num,value_json) VALUES(?,?,?)');
      const insSetting = db.prepare('INSERT INTO settings(key,value_json) VALUES(?,?)');
      const tInsert = Date.now();
      let sheetNames = [];
      db.exec('BEGIN');
      try {
        const info = await dbExcel.streamSystemPayloadItems(target, {
          onArrayItem: (key, doc, seq) => {
            if (seq === 0) {
              stats.keys.push(key);
              if (DOC_COLLECTIONS[key] || RECORD_LIST_KEYS.includes(key)) stats.present.push(key);
            }
            if (DOC_COLLECTIONS[key]) {
              if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
                throw new Error('سجل غير صالح في ' + key + ' رقم ' + (seq + 1));
              }
              runRecordInsert(stmts.records, recordRow(key, seq, doc));
              (Array.isArray(doc.items) ? doc.items : []).forEach((line, lineNo) =>
                runLineInsert(stmts.lines, lineRow(key, seq, lineNo, doc, line)));
            } else if (RECORD_LIST_KEYS.includes(key)) {
              if (key === 'suppliers') insertSupplier(stmts.suppliers, seq, doc);
              else if (key === 'unitRecords') insertUnitRecord(db, stmts, seq, doc);
              else if (key === 'customUnits') insertCustomUnit(stmts.custom_units, seq, doc);
              else insertUser(stmts.users, seq, doc);
            } else {
              // مصفوفة إعدادات (deletedItemNumbers): تُجمع صغيرة
              if (!stats.settings[key]) stats.settings[key] = [];
              stats.settings[key].push(doc);
            }
          },
          onArrayEnd: (key, count) => {
            if (count === 0) {
              stats.keys.push(key);
              if (DOC_COLLECTIONS[key] || RECORD_LIST_KEYS.includes(key)) stats.present.push(key);
              else if (!COUNTER_KEYS.includes(key)) {
                stats.settings[key] = [];
                insSetting.run(key, '[]');
              }
            } else if (!DOC_COLLECTIONS[key] && !RECORD_LIST_KEYS.includes(key) &&
                !COUNTER_KEYS.includes(key)) {
              insSetting.run(key, JSON.stringify(stats.settings[key] || []));
            }
          },
          onValue: (key, value) => {
            stats.keys.push(key);
            if (DOC_COLLECTIONS[key] || RECORD_LIST_KEYS.includes(key)) {
              throw new Error('حقل ليس قائمة: ' + key);
            }
            if (COUNTER_KEYS.includes(key)) {
              stats.counters[key] = value;
              insCounter.run(key, numOrNull(value), JSON.stringify(value));
            } else {
              stats.settings[key] = value;
              insSetting.run(key, JSON.stringify(value));
            }
          }
        });
        sheetNames = info.sheetNames;
        if (!stats.present.includes('unitRecords')) throw new Error('حقل مفقود أو غير صالح: unitRecords');
        // حفظ مستخدمين/تفضيلات حاليين عند الاستيراد (لا يمسّهما ملف خارجي)
        if (opts.preserve && this.dbPath && fs.existsSync(this.dbPath)) {
          try {
            const cur = new DbService({ dbPath: this.dbPath });
            if (!stats.present.includes('users')) {
              const users = cur.ensureOpen().prepare('SELECT payload FROM users ORDER BY seq')
                .all().map(r => JSON.parse(r.payload));
              users.forEach((u, seq) => insertUser(stmts.users, seq, u));
              if (users.length) stats.present.push('users');
            }
            const curSettings = cur.getSettings();
            ['userPrefsMap'].forEach(k => {
              if (!(k in stats.settings) && k in curSettings) {
                stats.settings[k] = curSettings[k];
                insSetting.run(k, JSON.stringify(curSettings[k]));
                if (!stats.keys.includes(k)) stats.keys.push(k);
              }
            });
            cur.close();
          } catch (e) { /* لا قاعدة سابقة صالحة: لا حفظ */ }
        }
        const insMeta = db.prepare('INSERT INTO meta(key,value) VALUES(?,?)');
        const meta = {
          schema_version: String(SCHEMA_VERSION),
          created_at: new Date().toISOString(),
          migrated_at: new Date().toISOString(),
          revision: '1',
          payload_keys: JSON.stringify(stats.keys),
          present_lists: JSON.stringify(stats.present),
          source_excel_name: path.basename(target),
          source_excel_hash: bufHash,
          source_excel_size: String(fs.statSync(target).size),
          source_sheet_names: JSON.stringify(sheetNames),
          db_primary: '1'
        };
        Object.keys(meta).forEach(k => insMeta.run(k, meta[k]));
        db.exec('COMMIT');
      } catch (e) { try { db.exec('ROLLBACK'); } catch (e2) {} throw e; }
      const insertMs = Date.now() - tInsert;
      // مصالحة الأوراق الظاهرة قبل الفهارس (تعديلات Excel الخارجية تنعكس)
      const visibleEdits = await reconcileVisibleStreaming(db, target);
      const tIdx = Date.now();
      db.exec(INDEX_SQL);
      db.exec('ANALYZE');
      const indexMs = Date.now() - tIdx;
      const fk = db.prepare('PRAGMA foreign_key_check').all();
      if (fk.length) throw new Error('انتهاك مفاتيح خارجية بعد البناء: ' + fk.length);
      const integrity = db.prepare('PRAGMA integrity_check').get().integrity_check;
      if (integrity !== 'ok') throw new Error('فحص سلامة القاعدة المبنية فشل: ' + integrity);
      const tVer = Date.now();
      const verify = verifyDbSelfConsistent(db);
      const verifyMs = Date.now() - tVer;
      if (!verify.ok) throw new Error('تحقق الهجرة فشل ولم تُستبدل القاعدة: ' + verify.problems.join('؛ '));
      db.close(); db = null;
      this.close();
      if (fs.existsSync(this.dbPath)) {
        try { fs.renameSync(this.dbPath, this.dbPath + '.bak'); } catch (e) {}
        for (const suf of ['-wal', '-shm']) { try { fs.unlinkSync(this.dbPath + suf); } catch (e) {} }
      }
      fs.renameSync(tmpPath, this.dbPath);
      for (const suf of ['-wal', '-shm', '-journal']) {
        try { fs.unlinkSync(tmpPath + suf); } catch (e) {}
      }
      const st = this.status();
      const report = { ok: true, streaming: true, dbPath: this.dbPath,
        dbSize: fs.statSync(this.dbPath).size, counts: st.counts, verify,
        visibleEdits, sheetNames,
        missingSheets: dbExcel.SHEET_NAMES.filter(s => !sheetNames.includes(s)),
        timings: { insertMs, indexMs, verifyMs }, totalMs: Date.now() - t0,
        source: { name: path.basename(target), hash: bufHash } };
      this.lastMigration = { at: new Date().toISOString(), ok: true,
        totalMs: report.totalMs, dbSize: report.dbSize,
        docsTotal: st.counts.docsTotal, lines: st.counts.lines };
      this.lastError = null;
      return report;
    } catch (e) {
      if (db) { try { db.close(); } catch (e2) {} }
      for (const suf of ['', '-wal', '-shm', '-journal']) {
        try { fs.unlinkSync(tmpPath + suf); } catch (e2) {}
      }
      this.lastError = String(e && e.message || e);
      this.lastMigration = { at: new Date().toISOString(), ok: false, error: this.lastError };
      throw e;
    }
  }
  // مرآة/تصدير Excel بثّي من القاعدة (نفس الصيغة والأوراق والترتيب)
  async exportExcelStreaming(outPath, opts) {
    opts = opts || {};
    const db = this.ensureOpen();
    const t0 = Date.now();
    const self = this;
    const settings = this.getSettings();
    const counters = this.getCounters();
    const customUnits = db.prepare('SELECT payload FROM custom_units ORDER BY seq')
      .all().map(r => JSON.parse(r.payload));
    const getUnitLabel = dbExcel.makeUnitLabel(customUnits);
    const unitRecords = db.prepare('SELECT payload FROM unit_records ORDER BY seq')
      .all().map(r => JSON.parse(r.payload));
    const flatSheet = (collection, headers, rowFn, moneyCols) => ({
      name: null, headers, moneyCols,
      rows: function* () {
        const stmt = db.prepare(`SELECT r.payload AS head, r.items_key_index, r.cancelled,
            l.payload AS line FROM records r
            LEFT JOIN lines l ON l.collection=r.collection AND l.doc_seq=r.seq
            WHERE r.collection=? ORDER BY r.seq, l.line_no`);
        let curHead = null;
        for (const row of stmt.iterate(COLLECTION_CODE[collection])) {
          if (!row.line) continue;
          const head = JSON.parse(row.head);
          const line = JSON.parse(row.line);
          yield rowFn(head, line);
        }
      }
    });
    const plainSheet = (table, moneyCols) => {
      // ترويسات: اتحاد المفاتيح بترتيب ظهورها + أجزاء الخلية الطويلة + الحالة
      const headers = [];
      const partCount = {};
      let hasCancelled = false;
      const scan = db.prepare('SELECT payload FROM ' + table + ' ORDER BY seq');
      for (const row of scan.iterate()) {
        const o = JSON.parse(row.payload);
        Object.keys(o).forEach(k => {
          if (!headers.includes(k)) headers.push(k);
          const v = o[k];
          const txt = (v !== null && typeof v === 'object') ? JSON.stringify(v)
            : (typeof v === 'string' ? v : '');
          if (txt.length > dbExcel.SYS_CHUNK) {
            partCount[k] = Math.max(partCount[k] || 1,
              dbExcel.chunkTextSafe(txt, dbExcel.SYS_CHUNK).length);
          }
        });
        if ('cancelled' in o) hasCancelled = true;
      }
      const fullHeaders = [];
      headers.forEach(k => {
        fullHeaders.push(k);
        for (let i = 2; i <= (partCount[k] || 1); i++) fullHeaders.push(k + '__part' + i);
      });
      if (hasCancelled) fullHeaders.push('الحالة');
      return {
        headers: fullHeaders, moneyCols,
        rows: function* () {
          const stmt = db.prepare('SELECT payload FROM ' + table + ' ORDER BY seq');
          for (const row of stmt.iterate()) {
            const o = JSON.parse(row.payload);
            const plain = dbExcel.plainRows([o])[0] || {};
            yield fullHeaders.map(h => plain[h] === undefined ? '' : plain[h]);
          }
        }
      };
    };
    const plainSheetDocs = (collection, moneyCols) => {
      const headers = [];
      const partCount = {};
      let hasCancelled = false;
      const scanDocs = function* () {
        let offset = 0;
        for (;;) {
          const docs = self.getDocsRange(collection, offset, 500);
          if (!docs.length) break;
          yield* docs;
          offset += docs.length;
          if (docs.length < 500) break;
        }
      };
      for (const o of scanDocs()) {
        Object.keys(o).forEach(k => {
          if (!headers.includes(k)) headers.push(k);
          const v = o[k];
          const txt = (v !== null && typeof v === 'object') ? JSON.stringify(v)
            : (typeof v === 'string' ? v : '');
          if (txt.length > dbExcel.SYS_CHUNK) {
            partCount[k] = Math.max(partCount[k] || 1,
              dbExcel.chunkTextSafe(txt, dbExcel.SYS_CHUNK).length);
          }
        });
        if ('cancelled' in o) hasCancelled = true;
      }
      const fullHeaders = [];
      headers.forEach(k => {
        fullHeaders.push(k);
        for (let i = 2; i <= (partCount[k] || 1); i++) fullHeaders.push(k + '__part' + i);
      });
      if (hasCancelled) fullHeaders.push('الحالة');
      return {
        headers: fullHeaders, moneyCols,
        rows: function* () {
          for (const o of scanDocs()) {
            const plain = dbExcel.plainRows([o])[0] || {};
            yield fullHeaders.map(h => plain[h] === undefined ? '' : plain[h]);
          }
        }
      };
    };
    const invRows = [];
    dbExcel.mergedItemsList(unitRecords, getUnitLabel).forEach(m => {
      m.units.forEach(u => invRows.push([
        m.itemNo, m.name,
        (m.suppliers || []).map(x => x.code).filter(Boolean).join(' / ') || m.supplierCode || '',
        (m.suppliers || []).map(x => x.name).filter(Boolean).join(' / ') || m.supplierName || '',
        u.key, u.label, u.barcode || '', (u.barcodes || []).join(' / '),
        u.factor, u.qty, m.lastIn, m.lastSale, u.rawCost, u.rawSell]));
    });
    const sheets = [
      { name: 'المخزون', headers: ['رقم الصنف', 'اسم الصنف', 'رقم المورد', 'اسم المورد',
          'مفتاح الوحدة', 'الوحدة', 'الباركود', 'كل الباركودات', 'الشد', 'الكمية',
          'آخر إدخال', 'آخر بيع', 'التكلفة', 'البيع'],
        moneyCols: ['التكلفة', 'البيع'], rows: function* () { yield* invRows; } },
      Object.assign(flatSheet('savedInvoices', null, (inv, it) => [
        inv.invoiceNo, inv.date, inv.time || '', inv.cashier || '', it.barcode, it.name,
        getUnitLabel(it.unitType), it.unitPrice, it.qty, it.total, inv.totalAmount,
        inv.cancelled ? 'ملغي' : 'فعال'],
        ['سعر البيع', 'مجموع الصنف', 'إجمالي الفاتورة']),
        { name: 'سجل_البيع', headers: ['رقم الفاتورة', 'التاريخ', 'الوقت', 'المستخدم',
          'باركود الوحدة', 'اسم الصنف', 'الوحدة', 'سعر البيع', 'الكمية المباعة',
          'مجموع الصنف', 'إجمالي الفاتورة', 'الحالة'] }),
      Object.assign(flatSheet('salesReturns', null, (r, it) => [
        r.returnNo, r.date, r.time || '', r.user || '', it.barcode, it.name,
        getUnitLabel(it.unitType), it.unitCost, it.unitPrice, it.qty,
        it.totalCost, it.totalSell, r.cancelled ? 'ملغي' : 'فعال'],
        ['التكلفة', 'سعر البيع', 'توتال التكلفة', 'توتال البيع']),
        { name: 'المرتجعات', headers: ['رقم المرتجع', 'التاريخ', 'الوقت', 'المستخدم',
          'باركود الوحدة', 'اسم الصنف', 'الوحدة', 'التكلفة', 'سعر البيع', 'الكمية',
          'توتال التكلفة', 'توتال البيع', 'الحالة'] }),
      Object.assign(plainSheet('suppliers', []), { name: 'الموردين' }),
      Object.assign(plainSheetDocs('supplierPayments', ['amount']), { name: 'مدفوعات_الموردين' }),
      Object.assign(plainSheetDocs('supplyInvoices', ['unitCost', 'totalCost']),
        { name: 'فواتير_التوريد' }),
      Object.assign(flatSheet('supplierReturns', null, (r, it) => [
        r.returnNo, r.date, r.time || '', r.supplierName || '', r.supplierCode || '',
        r.user || '', it.barcode, it.name, getUnitLabel(it.unitType), it.unitCost,
        it.qty, it.totalCost, r.cancelled ? 'ملغي' : 'فعال'],
        ['التكلفة', 'توتال التكلفة']),
        { name: 'مرتجع_الموردين', headers: ['رقم السند', 'التاريخ', 'الوقت', 'المورد',
          'رقم المورد', 'المستخدم', 'باركود الوحدة', 'اسم الصنف', 'الوحدة',
          'التكلفة', 'الكمية', 'توتال التكلفة', 'الحالة'] }),
      Object.assign(flatSheet('exchangeDocs', null, (doc, it) => [
        doc.exchangeNo, doc.date, doc.time || '', doc.user || '', it.barcode, it.name,
        it.supplierName || '', it.supplierCode || '', getUnitLabel(it.unitType),
        it.mode === 'deduct' ? 'خصم' : 'إضافة', it.unitCost, it.qty, it.totalCost,
        doc.totalCost, doc.cancelled ? 'ملغي' : 'فعال'],
        ['التكلفة', 'توتال التكلفة', 'توتال السند']),
        { name: 'تبديل_السلع', headers: ['رقم السند', 'التاريخ', 'الوقت', 'المستخدم',
          'باركود الوحدة', 'اسم الصنف', 'المورد', 'رقم المورد', 'الوحدة',
          'خصم / إضافة', 'التكلفة', 'الكمية', 'توتال التكلفة', 'توتال السند', 'الحالة'] }),
      Object.assign(flatSheet('disposalDocs', null, (doc, it) => [
        doc.disposalNo, doc.date, doc.time || '', doc.user || '', it.barcode, it.name,
        getUnitLabel(it.unitType), it.unitCost,
        it.unitSell != null ? it.unitSell : it.unitPrice, it.qty,
        it.totalCost, it.totalSell, doc.cancelled ? 'ملغي' : 'فعال'],
        ['التكلفة', 'سعر البيع', 'توتال التكلفة', 'توتال البيع']),
        { name: 'سندات_الإتلاف', headers: ['رقم السند', 'التاريخ', 'الوقت', 'المستخدم',
          'باركود الوحدة', 'اسم الصنف', 'الوحدة', 'التكلفة', 'سعر البيع', 'الكمية',
          'توتال التكلفة', 'توتال البيع', 'الحالة'] })
    ];
    // ورقة النظام: JSON كل مفتاح بثّياً مقسماً 30000 حرفاً
    const payloadKeys = JSON.parse(this.getMeta('payload_keys') || '[]');
    const present = new Set(JSON.parse(this.getMeta('present_lists') || '[]'));
    sheets.push({
      name: dbExcel.SYS_SHEET, headers: ['key', 'part', 'text'], moneyCols: [],
      rows: function* () {
        const keys = payloadKeys.slice();
        Object.keys(counters).forEach(k => { if (!keys.includes(k)) keys.push(k); });
        Object.keys(settings).forEach(k => {
          if (k === 'userPrefsMap') return; // تفضيلات محلية لا تسافر في Excel
          if (!keys.includes(k)) keys.push(k);
        });
        if (opts.includeUsers && !keys.includes('users')) keys.push('users');
        if (!keys.includes('exportedAt')) keys.push('exportedAt');
        for (const key of keys) {
          if (key === 'users' && !opts.includeUsers) continue;
          if (key === '__mergeNotices' && !opts.includeUsers) continue;
          if (key === 'userPrefsMap') continue;
          let textParts;
          if (DOC_COLLECTIONS[key]) {
            if (!present.has(key) && !payloadKeys.length) continue;
            textParts = jsonTextPartsFromDocs(self, key);
          } else if (RECORD_LIST_KEYS.includes(key)) {
            if (key !== 'unitRecords' && !present.has(key) && payloadKeys.length) continue;
            const table = { suppliers: 'suppliers', unitRecords: 'unit_records',
              customUnits: 'custom_units', users: 'users' }[key];
            textParts = jsonTextPartsFromList(db, table);
          } else if (COUNTER_KEYS.includes(key)) {
            if (!(key in counters)) continue;
            textParts = [JSON.stringify(counters[key])];
          } else if (key === 'exportedAt') {
            textParts = [JSON.stringify(opts.exportedAt || settings.exportedAt ||
              new Date().toISOString())];
          } else {
            if (!(key in settings)) continue;
            textParts = [JSON.stringify(settings[key])];
          }
          let part = 0, acc = '';
          for (const piece of textParts) {
            acc += piece;
            while (acc.length > dbExcel.SYS_CHUNK) {
              let end = dbExcel.SYS_CHUNK;
              const c = acc.charCodeAt(end - 1);
              if (c >= 0xD800 && c <= 0xDBFF) end -= 1;
              yield [key, part++, acc.slice(0, end)];
              acc = acc.slice(end);
            }
          }
          yield [key, part, acc];
        }
      }
    });
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    const tmp = outPath + '.tmp-' + process.pid + '-' + Date.now();
    try {
      const res = await dbExcel.writeWorkbookStreaming(tmp, sheets,
        { decimalPlaces: settings.decimalPlaces });
      // ويندوز يرفض fsync على مقبض للقراءة فقط (EPERM) فكانت مرآة Excel
      // تفشل دائماً ولا يظهر ملف Excel بجانب البرنامج
      const fd = fs.openSync(tmp, 'r+');
      try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
      if (!opts.noRename) fs.renameSync(tmp, outPath);
      return { ok: true, path: opts.noRename ? tmp : outPath, size: res.size,
        sheets: res.sheets, sheetNames: dbExcel.SHEET_NAMES.slice(),
        revision: this.revision(), totalMs: Date.now() - t0 };
    } catch (e) {
      try { fs.unlinkSync(tmp); } catch (e2) {}
      throw e;
    }
  }
  // تطبيق مدخل سجل تغييرات مشترك بقواعد دمج اليوم على السجلات المتعارضة فقط
  applySharedEntry(entry) {
    const db = this.ensureOpen();
    const appliedTable = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='applied_entries'").get();
    if (!appliedTable) {
      db.exec('CREATE TABLE applied_entries (entry_id TEXT PRIMARY KEY, applied_at TEXT)');
    }
    const seen = db.prepare('SELECT entry_id FROM applied_entries WHERE entry_id=?')
      .get(String(entry.id));
    if (seen) return { ok: true, skipped: true, revision: this.revision(), notices: [] };
    const notices = [];
    const change = { upserts: {}, deletes: {}, counters: entry.counters || {},
      settings: entry.settings || {} };
    const mergeFields = (base, local, remote) => {
      const out = {};
      new Set([...Object.keys(remote || {}), ...Object.keys(local || {})]).forEach(f => {
        const bv = base ? base[f] : undefined;
        const lv = local ? local[f] : undefined;
        const rv = remote ? remote[f] : undefined;
        const v = (canonical(lv) === canonical(rv) || (base && canonical(lv) === canonical(bv)))
          ? rv : lv;
        if (v !== undefined) out[f] = v;
      });
      return out;
    };
    Object.keys(entry.upserts || {}).forEach(collection => {
      change.upserts[collection] = [];
      (entry.upserts[collection] || []).forEach(item => {
        const remote = item.new;
        const base = item.base || null;
        const idKey = collection === 'users' ? remote.username
          : collection === 'customUnits' ? remote.k : remote.id;
        const local = idKey !== undefined && idKey !== null && idKey !== ''
          ? this.getRecord(collection, idKey) : null;
        if (!local) {
          // رقم سند مكرر من جهازين: إعادة ترقيم الوارد وإعلانها
          if (DOC_COLLECTIONS[collection]) {
            const noField = DOC_COLLECTIONS[collection].noField;
            const noNum = docNoNum(remote[noField]);
            if (noNum !== null) {
              const clash = db.prepare(
                'SELECT seq FROM records WHERE collection=? AND doc_no=? LIMIT 1')
                .get(COLLECTION_CODE[collection], noNum);
              if (clash) {
                const mx = db.prepare(
                  'SELECT COALESCE(MAX(doc_no),0) m FROM records WHERE collection=?')
                  .get(COLLECTION_CODE[collection]);
                const newNo = Number(mx.m) + 1;
                notices.push({ kind: 'renumber', collection, from: remote[noField], to: newNo });
                remote[noField] = typeof remote[noField] === 'number' ? newNo
                  : String(remote[noField]).replace(/\d+$/, String(newNo));
              }
            }
          }
          // رقم مورد مكرر من جهازين: ربط بالموجود لا إنشاء ثانٍ
          if (collection === 'suppliers' && remote.code !== undefined) {
            const clash = db.prepare('SELECT payload FROM suppliers WHERE code=? ORDER BY seq LIMIT 1')
              .get(String(remote.code));
            if (clash) {
              const existing = JSON.parse(clash.payload);
              if (String(existing.id) !== String(remote.id)) {
                notices.push({ kind: 'dup-supplier-code', code: remote.code, name: remote.name });
                return; // سندات الوارد تُعاد كتابتها في مداخلها بمعرّف الموجود عند التطبيق التالي
              }
            }
          }
          change.upserts[collection].push(remote);
          return;
        }
        if (canonical(local) === canonical(remote)) return;
        if (base && canonical(local) === canonical(base)) {
          change.upserts[collection].push(remote);
          return;
        }
        // تعارض حقيقي: دمج حقول، وكمية الوحدات بفروقها حتى لا يضيع بيع جهاز
        const merged = mergeFields(base, local, remote);
        if (collection === 'unitRecords') {
          if (!base && (parseFloat(local.qty) || 0) !== (parseFloat(remote.qty) || 0)) {
            notices.push({ kind: 'new-item-qty', name: local.name || remote.name,
              unitType: local.unitType });
            merged.qty = Math.max(parseFloat(local.qty) || 0, parseFloat(remote.qty) || 0);
          } else {
            merged.qty = +(((parseFloat(remote.qty) || 0) + (parseFloat(local.qty) || 0) -
              (base ? parseFloat(base.qty) || 0 : 0))).toFixed(4);
          }
          if ((parseFloat(merged.qty) || 0) < 0) {
            notices.push({ kind: 'negative-qty', name: merged.name, qty: merged.qty });
          }
        } else {
          notices.push({ kind: 'field', collection, id: idKey });
        }
        change.upserts[collection].push(merged);
      });
      if (!change.upserts[collection].length) delete change.upserts[collection];
    });
    Object.keys(entry.deletes || {}).forEach(collection => {
      change.deletes[collection] = [];
      (entry.deletes[collection] || []).forEach(item => {
        const local = this.getRecord(collection, item.id);
        if (!local) return;
        if (item.base && canonical(local) !== canonical(item.base)) {
          notices.push({ kind: 'delete-edit', collection, id: item.id });
          return; // حذف مقابل تعديل: يبقى التعديل ويُعلن
        }
        change.deletes[collection].push(item.id);
      });
      if (!change.deletes[collection].length) delete change.deletes[collection];
    });
    // العدادات: الأكبر يفوز إلا تصفيراً مقصوداً من الأساس نفسه
    if (entry.counters) {
      const cur = this.getCounters();
      Object.keys(change.counters).forEach(k => {
        const remote = numOrNull(change.counters[k]);
        const local = numOrNull(cur[k]);
        if (remote !== null && local !== null && remote < local) {
          const baseC = entry.baseCounters ? numOrNull(entry.baseCounters[k]) : null;
          if (!(baseC !== null && local === baseC)) change.counters[k] = cur[k];
        }
      });
    }
    const res = this.saveChangeSet(change);
    db.prepare('INSERT OR IGNORE INTO applied_entries(entry_id, applied_at) VALUES(?,?)')
      .run(String(entry.id), new Date().toISOString());
    return { ok: true, revision: res.revision, notices, applied: res.applied };
  }
  markEntryApplied(entryId) {
    const db = this.ensureOpen();
    db.exec('CREATE TABLE IF NOT EXISTS applied_entries (entry_id TEXT PRIMARY KEY, applied_at TEXT)');
    db.prepare('INSERT OR IGNORE INTO applied_entries(entry_id, applied_at) VALUES(?,?)')
      .run(String(entryId), new Date().toISOString());
  }
  appliedEntryIds() {
    const db = this.ensureOpen();
    const has = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='applied_entries'").get();
    if (!has) return [];
    return db.prepare('SELECT entry_id FROM applied_entries').all().map(r => r.entry_id);
  }

  // نسخة احتياطية متسقة (VACUUM INTO) لا نسخ ملف حي
  backup(outPath) {
    const db = this.ensureOpen();
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
    db.prepare('VACUUM INTO ?').run(outPath);
    return { ok: true, path: outPath, size: fs.statSync(outPath).size };
  }
  // استعادة: تحقق سلامة ومخطط النسخة أولاً، الحالية تُحفظ .bak قبل الاستبدال
  restore(fromPath) {
    if (!fs.existsSync(fromPath)) throw new Error('ملف النسخة الاحتياطية غير موجود: ' + fromPath);
    const probe = openEngine(fromPath, { readOnly: true });
    try {
      const integrity = probe.prepare('PRAGMA integrity_check').get().integrity_check;
      if (integrity !== 'ok') throw new Error('النسخة الاحتياطية تالفة: ' + integrity);
      const v = probe.prepare("SELECT value FROM meta WHERE key='schema_version'").get();
      if (!v || Number(v.value) !== SCHEMA_VERSION) {
        throw new Error('إصدار مخطط النسخة غير مطابق: ' + (v && v.value));
      }
    } finally { probe.close(); }
    this.close();
    if (fs.existsSync(this.dbPath)) fs.renameSync(this.dbPath, this.dbPath + '.bak');
    for (const suf of ['-wal', '-shm']) { try { fs.unlinkSync(this.dbPath + suf); } catch (e) {} }
    fs.copyFileSync(fromPath, this.dbPath);
    return { ok: true, restoredFrom: fromPath, status: this.status() };
  }
}

// ---------- إعادة التركيب والتحقق (على اتصال مباشر) ----------
function reconstructPayloadFromDb(db) {
  const meta = {};
  db.prepare('SELECT key,value FROM meta').all().forEach(r => { meta[r.key] = r.value; });
  const keys = meta.payload_keys ? JSON.parse(meta.payload_keys) : [];
  const present = new Set(meta.present_lists ? JSON.parse(meta.present_lists) : []);
  const out = {};
  const counters = {}, settings = {};
  db.prepare('SELECT name,value_json FROM counters').all()
    .forEach(r => { counters[r.name] = JSON.parse(r.value_json); });
  db.prepare('SELECT key,value_json FROM settings').all()
    .forEach(r => { settings[r.key] = JSON.parse(r.value_json); });
  const docsCache = {};
  const loadDocs = collection => {
    if (docsCache[collection]) return docsCache[collection];
    const rows = db.prepare('SELECT * FROM records WHERE collection=? ORDER BY seq').all(COLLECTION_CODE[collection]);
    const linesByDoc = new Map();
    db.prepare('SELECT doc_seq,payload FROM lines WHERE collection=? ORDER BY doc_seq,line_no')
      .all(COLLECTION_CODE[collection]).forEach(r => {
        if (!linesByDoc.has(r.doc_seq)) linesByDoc.set(r.doc_seq, []);
        linesByDoc.get(r.doc_seq).push(r.payload);
      });
    docsCache[collection] = rows.map(r => reconstructDoc(r, linesByDoc.get(r.seq) || []));
    return docsCache[collection];
  };
  const listPayloads = table => db.prepare('SELECT payload FROM ' + table + ' ORDER BY seq')
    .all().map(r => JSON.parse(r.payload));
  const allKeys = keys.length ? keys
    : Object.keys(DOC_COLLECTIONS).concat(RECORD_LIST_KEYS, Object.keys(counters), Object.keys(settings));
  allKeys.forEach(k => {
    if (DOC_COLLECTIONS[k]) { if (present.has(k) || !keys.length) out[k] = loadDocs(k); }
    else if (k === 'suppliers') { if (present.has(k) || !keys.length) out[k] = listPayloads('suppliers'); }
    else if (k === 'unitRecords') out[k] = listPayloads('unit_records');
    else if (k === 'customUnits') { if (present.has(k) || !keys.length) out[k] = listPayloads('custom_units'); }
    else if (k === 'users') { if (present.has(k) || !keys.length) out[k] = listPayloads('users'); }
    else if (COUNTER_KEYS.includes(k)) { if (k in counters) out[k] = counters[k]; }
    else if (k in settings) out[k] = settings[k];
  });
  // مفاتيح ظهرت بعد الهجرة (مجموعات تغييرات) ولم تكن في ترتيب الحمولة الأصلي
  Object.keys(counters).forEach(k => { if (!(k in out)) out[k] = counters[k]; });
  Object.keys(settings).forEach(k => { if (!(k in out)) out[k] = settings[k]; });
  return out;
}

function payloadSums(payload) {
  const sums = { docs: {}, lists: {} };
  Object.keys(DOC_COLLECTIONS).forEach(c => {
    const list = Array.isArray(payload[c]) ? payload[c] : [];
    const s = { count: list.length, cancelled: 0, lines: 0,
      totalCostActive: 0, totalSellActive: 0, totalAmountActive: 0, amountActive: 0,
      lineQtyActive: 0, lineCostActive: 0, lineSellActive: 0 };
    list.forEach(d => {
      if (d.cancelled) s.cancelled++;
      const items = Array.isArray(d.items) ? d.items : [];
      s.lines += items.length;
      if (!d.cancelled) {
        s.totalCostActive += num0(d.totalCost); s.totalSellActive += num0(d.totalSell);
        s.totalAmountActive += num0(d.totalAmount); s.amountActive += num0(d.amount);
        items.forEach(l => {
          s.lineQtyActive += num0(l.qty); s.lineCostActive += num0(l.totalCost);
          s.lineSellActive += num0(l.totalSell);
        });
      }
    });
    sums.docs[c] = s;
  });
  sums.lists.suppliers = (payload.suppliers || []).length;
  sums.lists.unitRecords = (payload.unitRecords || []).length;
  sums.lists.customUnits = (payload.customUnits || []).length;
  sums.lists.users = (payload.users || []).length;
  sums.stock = { pieces: 0, costValue: 0, sellValue: 0 };
  (payload.unitRecords || []).forEach(r => {
    sums.stock.pieces += num0(r.qty) * (numOrNull(r.packFactor) || 1);
    sums.stock.costValue += num0(r.qty) * num0(r.cost);
    sums.stock.sellValue += num0(r.qty) * num0(r.sell);
  });
  return sums;
}
function dbSums(db) {
  const sums = { docs: {}, lists: {} };
  Object.keys(DOC_COLLECTIONS).forEach(c => {
    const r = db.prepare(`SELECT COUNT(*) count, SUM(cancelled) cancelled,
      SUM(CASE WHEN cancelled=0 THEN COALESCE(total_cost,0) ELSE 0 END) tc,
      SUM(CASE WHEN cancelled=0 THEN COALESCE(total_sell,0) ELSE 0 END) ts,
      SUM(CASE WHEN cancelled=0 THEN COALESCE(total_amount,0) ELSE 0 END) ta,
      SUM(CASE WHEN cancelled=0 THEN COALESCE(amount,0) ELSE 0 END) am
      FROM records WHERE collection=?`).get(COLLECTION_CODE[c]);
    const l = db.prepare(`SELECT COUNT(*) lines,
      SUM(CASE WHEN cancelled=0 THEN COALESCE(qty,0) ELSE 0 END) q,
      SUM(CASE WHEN cancelled=0 THEN COALESCE(total_cost,0) ELSE 0 END) tc,
      SUM(CASE WHEN cancelled=0 THEN COALESCE(total_sell,0) ELSE 0 END) ts
      FROM lines WHERE collection=?`).get(COLLECTION_CODE[c]);
    sums.docs[c] = { count: Number(r.count), cancelled: Number(r.cancelled || 0),
      lines: Number(l.lines), totalCostActive: Number(r.tc) || 0,
      totalSellActive: Number(r.ts) || 0, totalAmountActive: Number(r.ta) || 0,
      amountActive: Number(r.am) || 0, lineQtyActive: Number(l.q) || 0,
      lineCostActive: Number(l.tc) || 0, lineSellActive: Number(l.ts) || 0 };
  });
  const one = sql => Number(db.prepare(sql).get().c);
  sums.lists.suppliers = one('SELECT COUNT(*) c FROM suppliers');
  sums.lists.unitRecords = one('SELECT COUNT(*) c FROM unit_records');
  sums.lists.customUnits = one('SELECT COUNT(*) c FROM custom_units');
  sums.lists.users = one('SELECT COUNT(*) c FROM users');
  const st = db.prepare(`SELECT SUM(COALESCE(qty,0)*COALESCE(pack_factor,1)) pieces,
    SUM(COALESCE(qty,0)*COALESCE(cost,0)) cv, SUM(COALESCE(qty,0)*COALESCE(sell,0)) sv
    FROM unit_records`).get();
  sums.stock = { pieces: Number(st.pieces) || 0, costValue: Number(st.cv) || 0,
    sellValue: Number(st.sv) || 0 };
  return sums;
}
function closeEnough(a, b) { return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b)); }

// تحقق شامل: عدّادات + مجاميع + بصمة كل سجل (إعادة تركيب) + عينات عميقة
function verifyDbAgainstPayload(db, payload) {
  const problems = [];
  const src = payloadSums(payload);
  const dst = dbSums(db);
  Object.keys(DOC_COLLECTIONS).forEach(c => {
    ['count', 'cancelled', 'lines'].forEach(k => {
      if (src.docs[c][k] !== dst.docs[c][k]) {
        problems.push(c + '.' + k + ': مصدر=' + src.docs[c][k] + ' قاعدة=' + dst.docs[c][k]);
      }
    });
    ['totalCostActive', 'totalSellActive', 'totalAmountActive', 'amountActive',
     'lineQtyActive', 'lineCostActive', 'lineSellActive'].forEach(k => {
      if (!closeEnough(src.docs[c][k], dst.docs[c][k])) {
        problems.push(c + '.' + k + ': مصدر=' + src.docs[c][k] + ' قاعدة=' + dst.docs[c][k]);
      }
    });
  });
  Object.keys(src.lists).forEach(k => {
    if (src.lists[k] !== dst.lists[k]) problems.push(k + ': مصدر=' + src.lists[k] + ' قاعدة=' + dst.lists[k]);
  });
  ['pieces', 'costValue', 'sellValue'].forEach(k => {
    if (!closeEnough(src.stock[k], dst.stock[k])) {
      problems.push('stock.' + k + ': مصدر=' + src.stock[k] + ' قاعدة=' + dst.stock[k]);
    }
  });
  // بصمات سجلية: بصمة كل سند مُعاد تركيبه من القاعدة مقابل بصمة مصدره،
  // وبصمة مجموعة مرتبة لكل مجموعة؛ والعينات مقارنة عميقة حرفية.
  const fingerprints = {};
  let sampled = 0;
  Object.keys(DOC_COLLECTIONS).forEach(collection => {
    const list = Array.isArray(payload[collection]) ? payload[collection] : [];
    const rows = db.prepare('SELECT seq,payload,items_key_index,payload_hash FROM records WHERE collection=? ORDER BY seq')
      .all(COLLECTION_CODE[collection]);
    const linesByDoc = new Map();
    db.prepare('SELECT doc_seq,payload FROM lines WHERE collection=? ORDER BY doc_seq,line_no')
      .all(COLLECTION_CODE[collection]).forEach(r => {
        if (!linesByDoc.has(r.doc_seq)) linesByDoc.set(r.doc_seq, []);
        linesByDoc.get(r.doc_seq).push(r.payload);
      });
    const srcHash = crypto.createHash('sha256');
    const dstHash = crypto.createHash('sha256');
    const step = Math.max(1, Math.floor(list.length / 25));
    list.forEach((doc, seq) => {
      srcHash.update(hashOf(doc));
      const row = rows[seq];
      if (!row || Number(row.seq) !== seq) { problems.push(collection + ' seq ' + seq + ' مفقود'); return; }
      const rebuilt = reconstructDoc(row, linesByDoc.get(row.seq) || []);
      const h = hashOf(rebuilt);
      dstHash.update(h);
      if (h !== blobHex(row.payload_hash)) problems.push(collection + ' seq ' + seq + ' بصمة مخزنة لا تطابق إعادة التركيب');
      if (seq % step === 0 || seq === list.length - 1) {
        sampled++;
        if (canonical(rebuilt) !== canonical(doc)) {
          problems.push(collection + ' seq ' + seq + ' عينة لا تطابق المصدر');
        }
      }
    });
    fingerprints[collection] = { source: srcHash.digest('hex'), db: dstHash.digest('hex') };
    if (fingerprints[collection].source !== fingerprints[collection].db) {
      problems.push(collection + ': بصمة المجموعة لا تطابق');
    }
  });
  [['suppliers', 'suppliers'], ['unitRecords', 'unit_records'],
   ['customUnits', 'custom_units'], ['users', 'users']].forEach(([key, table]) => {
    const list = Array.isArray(payload[key]) ? payload[key] : [];
    const rows = db.prepare('SELECT payload,payload_hash FROM ' + table + ' ORDER BY seq').all();
    const srcHash = crypto.createHash('sha256');
    const dstHash = crypto.createHash('sha256');
    list.forEach((rec, i) => {
      srcHash.update(hashOf(rec));
      if (!rows[i]) { problems.push(key + ' seq ' + i + ' مفقود'); return; }
      dstHash.update(hashOf(JSON.parse(rows[i].payload)));
    });
    fingerprints[key] = { source: srcHash.digest('hex'), db: dstHash.digest('hex') };
    if (fingerprints[key].source !== fingerprints[key].db) problems.push(key + ': بصمة المجموعة لا تطابق');
  });
  // عدادات/إعدادات/مفاتيح — قراءة خفيفة لا إعادة تركيب الحمولة كاملة
  // (عند ١٠٠ ألف سند إعادة التركيب داخل التحقق تستهلك ذاكرة مضاعفة)
  const metaRow = db.prepare("SELECT value FROM meta WHERE key='payload_keys'").get();
  const dstKeysList = metaRow ? JSON.parse(metaRow.value) : [];
  const stored = {};
  db.prepare('SELECT name,value_json FROM counters').all()
    .forEach(r => { stored[r.name] = JSON.parse(r.value_json); });
  db.prepare('SELECT key,value_json FROM settings').all()
    .forEach(r => { stored[r.key] = JSON.parse(r.value_json); });
  Object.keys(stored).forEach(k => { if (!dstKeysList.includes(k)) dstKeysList.push(k); });
  const srcKeys = Object.keys(payload).sort().join(',');
  const dstKeys = dstKeysList.slice().sort().join(',');
  if (srcKeys !== dstKeys) problems.push('مفاتيح الحمولة: مصدر=[' + srcKeys + '] قاعدة=[' + dstKeys + ']');
  COUNTER_KEYS.concat(Object.keys(payload).filter(k =>
    !DOC_COLLECTIONS[k] && !RECORD_LIST_KEYS.includes(k) && !COUNTER_KEYS.includes(k)))
    .forEach(k => {
      if (canonical(payload[k]) !== canonical(stored[k])) problems.push('قيمة ' + k + ' لا تطابق');
    });
  const integrity = db.prepare('PRAGMA integrity_check').get().integrity_check;
  if (integrity !== 'ok') problems.push('integrity_check: ' + integrity);
  return { ok: problems.length === 0, problems, sums: { source: src, db: dst },
    fingerprints, sampledRecords: sampled, integrity };
}


// ---------- qa64: مساعدات الهجرة البثّية والمرآة ----------
function hashFileStreaming(filePath) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    const s = fs.createReadStream(filePath, { highWaterMark: 1 << 20 });
    s.on('data', c => h.update(c));
    s.on('end', () => resolve(h.digest('hex')));
    s.on('error', reject);
  });
}
function* jsonTextPartsFromDocs(svc, collection) {
  yield '[';
  let offset = 0, first = true;
  for (;;) {
    const docs = svc.getDocsRange(collection, offset, 500);
    if (!docs.length) break;
    for (const doc of docs) {
      yield (first ? '' : ',') + JSON.stringify(doc);
      first = false;
    }
    offset += docs.length;
    if (docs.length < 500) break;
  }
  yield ']';
}
function* jsonTextPartsFromList(db, table) {
  yield '[';
  let first = true;
  const stmt = db.prepare('SELECT payload FROM ' + table + ' ORDER BY seq');
  for (const row of stmt.iterate()) {
    yield (first ? '' : ',') + row.payload;
    first = false;
  }
  yield ']';
}
// تحقق ذاتي كامل بلا حمولة مصدر في الذاكرة: إعادة تركيب كل سند من القاعدة
// ومطابقة بصمته المخزنة + سلامة + مفاتيح خارجية (يُستخدم بعد الهجرة البثّية
// حيث قورنت المجاميع أثناء الإدخال من المصدر نفسه).
function verifyDbSelfConsistent(db) {
  const problems = [];
  let sampled = 0, docsChecked = 0;
  Object.keys(DOC_COLLECTIONS).forEach(collection => {
    // بثّ سنداً سنداً مع أسطره: لا تحميل مجموعة كاملة في الذاكرة
    const stmt = db.prepare(`SELECT r.seq, r.payload, r.items_key_index, r.payload_hash,
        l.payload AS line_payload FROM records r
      LEFT JOIN lines l ON l.collection=r.collection AND l.doc_seq=r.seq
      WHERE r.collection=? ORDER BY r.seq, l.line_no`);
    let cur = null, curLines = [];
    const flushDoc = () => {
      if (!cur) return;
      docsChecked++; sampled++;
      const rebuilt = reconstructDoc(cur, curLines);
      if (hashOf(rebuilt) !== blobHex(cur.payload_hash)) {
        problems.push(collection + ' seq ' + cur.seq + ' بصمة لا تطابق إعادة التركيب');
      }
      cur = null; curLines = [];
    };
    for (const row of stmt.iterate(COLLECTION_CODE[collection])) {
      if (!cur || cur.seq !== row.seq) {
        flushDoc();
        cur = row; curLines = [];
      }
      if (row.line_payload) curLines.push(row.line_payload);
    }
    flushDoc();
  });
  [['suppliers'], ['unit_records'], ['custom_units'], ['users']].forEach(([table]) => {
    let i = 0;
    for (const row of db.prepare('SELECT payload,payload_hash FROM ' + table + ' ORDER BY seq').iterate()) {
      if (hashOf(JSON.parse(row.payload)) !== blobHex(row.payload_hash)) {
        problems.push(table + ' seq ' + i + ' بصمة لا تطابق');
      }
      i++;
    }
  });
  const integrity = db.prepare('PRAGMA integrity_check').get().integrity_check;
  if (integrity !== 'ok') problems.push('integrity_check: ' + integrity);
  const fk = db.prepare('PRAGMA foreign_key_check').all();
  if (fk.length) problems.push('foreign_key_check: ' + fk.length);
  return { ok: problems.length === 0, problems, docsChecked, sampledRecords: sampled, integrity };
}
function xlText(v) {
  if (v === null || v === undefined) return '';
  return dbExcel.toEnglishDigits(String(v)).trim();
}
function xlNum(v, dflt) {
  const n = parseFloat(dbExcel.toEnglishDigits(v));
  return Number.isFinite(n) ? n : (dflt || 0);
}
function canonVal(v) {
  if (typeof v === 'number') return Math.round(v * 10000) / 10000;
  return xlText(v);
}
// مصالحة الأوراق الظاهرة بثّياً داخل قاعدة تُبنى (قبل الفهارس):
// المخزون حقولاً وإضافة وحذفاً، والموردين/المدفوعات/التوريد استبدالاً عند
// اختلافها عن بيانات النظام — بنفس دلالة reconcileVisibleSheets في الواجهة
// عدا توحيد هامش المجموعة عند تعديل سعر ظاهر (يبقى للواجهة عند أول حفظ).
async function reconcileVisibleStreaming(db, excelPath) {
  const changed = [];
  const stmts = prepareInserts(db);
  // --- المخزون ---
  try {
    const units = db.prepare('SELECT seq,payload FROM unit_records ORDER BY seq').all()
      .map(r => ({ seq: Number(r.seq), rec: JSON.parse(r.payload) }));
    const byKey = new Map();
    units.forEach(u => byKey.set((parseInt(u.rec.itemNo, 10) || 0) + '|' + u.rec.unitType, u));
    const customUnits = db.prepare('SELECT payload FROM custom_units ORDER BY seq').all()
      .map(r => JSON.parse(r.payload));
    const labelToKey = {};
    Object.keys(dbExcel.UNIT_LABELS_AR).forEach(k => {
      labelToKey[dbExcel.UNIT_LABELS_AR[k].toLowerCase()] = k;
    });
    customUnits.forEach(cu => { if (cu && cu.k) labelToKey[String(cu.ar || '').toLowerCase()] = cu.k; });
    const seen = new Set();
    const next = [];
    let invChanged = false, rowIdx = 0, headersOk = true;
    const info = await dbExcel.streamSheetObjects(excelPath, 'المخزون', row0 => {
      const row = { ...row0 };
      Object.keys(row).forEach(k => {
        const m = k.match(/^(.*)__part(\d+)$/);
        if (m) { row[m[1]] = String(row[m[1]] ?? '') + String(row[k] ?? ''); delete row[k]; }
      });
      if (row['اسم الصنف'] === undefined && row['رقم الصنف'] === undefined) { headersOk = false; return; }
      const itemNo = parseInt(dbExcel.toEnglishDigits(row['رقم الصنف'] || ''), 10) || (rowIdx + 1);
      rowIdx++;
      let unitType = xlText(row['مفتاح الوحدة']);
      if (!dbExcel.UNIT_LABELS_AR[unitType] && !customUnits.some(cu => cu.k === unitType)) {
        unitType = labelToKey[xlText(row['الوحدة']).toLowerCase()] || 'unit';
      }
      const k = itemNo + '|' + unitType;
      if (seen.has(k)) return;
      seen.add(k);
      const old = byKey.get(k);
      const rec = old ? JSON.parse(JSON.stringify(old.rec)) : {
        id: itemNo + '-' + unitType + '-xl', itemNo, groupKey: 'ITEM-' + itemNo,
        unitType, supCosts: []
      };
      const setF = (field, val) => {
        if (JSON.stringify(canonVal(rec[field])) !== JSON.stringify(canonVal(val))) {
          rec[field] = val; invChanged = true;
        }
      };
      setF('itemNo', itemNo);
      rec.groupKey = 'ITEM-' + itemNo;
      rec.unitType = unitType;
      if (xlText(row['اسم الصنف'])) setF('name', xlText(row['اسم الصنف']));
      else if (!rec.name) { rec.name = 'صنف ' + itemNo; invChanged = true; }
      setF('supplierCode', (xlText(row['رقم المورد']).split('/')[0] || '').trim());
      setF('supplierName', (xlText(row['اسم المورد']).split('/')[0] || '').trim());
      const xlBarcodes = dbExcel.cleanBarcodeList(
        (xlText(row['كل الباركودات']) || '').split('/').map(x => x.trim()).filter(Boolean));
      const mainBarcode = xlText(row['الباركود']) || rec.barcode || (itemNo + '-' + unitType);
      setF('barcode', mainBarcode);
      const finalBarcodes = dbExcel.cleanBarcodeList([mainBarcode].concat(xlBarcodes));
      const curBarcodes = dbExcel.cleanBarcodeList(
        [rec.barcode].concat(Array.isArray(rec.barcodes) ? rec.barcodes : []));
      if (JSON.stringify(curBarcodes) !== JSON.stringify(finalBarcodes)) {
        rec.barcodes = finalBarcodes; invChanged = true;
      }
      setF('packFactor', unitType === 'unit' ? 1 : (xlNum(row['الشد'], rec.packFactor || 1) || 1));
      setF('qty', xlNum(row['الكمية'], 0));
      setF('cost', xlNum(row['التكلفة'], 0));
      setF('sell', xlNum(row['البيع'], 0));
      if (xlText(row['آخر إدخال'])) setF('lastIn', xlText(row['آخر إدخال']));
      if (xlText(row['آخر بيع'])) setF('lastSale', xlText(row['آخر بيع']));
      if (!old) invChanged = true;
      next.push(rec);
    });
    if (info.found.includes('المخزون') && headersOk) {
      if (next.length !== units.length) invChanged = true;
      if (invChanged) {
        db.exec('BEGIN');
        try {
          db.exec('DELETE FROM unit_barcodes; DELETE FROM unit_records;');
          next.forEach((rec, seq) => insertUnitRecord(db, stmts, seq, rec));
          db.exec('COMMIT');
        } catch (e) { try { db.exec('ROLLBACK'); } catch (e2) {} throw e; }
        changed.push('المخزون');
      }
    }
  } catch (e) { if (!/لا توجد ورقة/.test(String(e.message))) throw e; }
  // --- أوراق plainRows: مقارنة بصمة بثّية سنداً سنداً، واستبدال بإعادة بثّ ---
  const plainMap = [['الموردين', 'suppliers', 'suppliers'],
    ['مدفوعات_الموردين', 'supplierPayments', null],
    ['فواتير_التوريد', 'supplyInvoices', null]];
  const parsePlainRow = row0 => {
    const r = { ...row0 };
    Object.keys(r).forEach(k => {
      const m = k.match(/^(.*)__part(\d+)$/);
      if (m) { r[m[1]] = String(r[m[1]] ?? '') + String(r[k] ?? ''); delete r[k]; }
    });
    delete r['الحالة'];
    const o = {};
    Object.keys(r).forEach(k => {
      let v = r[k];
      if (typeof v === 'string') {
        const t = v.trim();
        if ((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))) {
          try { v = JSON.parse(t); } catch (e) { v = t; }
        } else v = dbExcel.toEnglishDigits(t);
      }
      o[k] = v;
    });
    return o;
  };
  const canonOne = o => {
    const c = {};
    Object.keys(o).sort().forEach(k => {
      c[k] = (o[k] !== null && typeof o[k] === 'object') ? o[k] : canonVal(o[k]);
    });
    return JSON.stringify(c);
  };
  const crypto = require('crypto');
  for (const [sheet, key, table] of plainMap) {
    const hSheet = crypto.createHash('sha256');
    let sheetCount = 0;
    const info = await dbExcel.streamSheetObjects(excelPath, sheet, row0 => {
      hSheet.update(canonOne(parsePlainRow(row0))); hSheet.update('\n');
      sheetCount++;
    });
    if (!info.found.includes(sheet)) continue;
    const hCur = crypto.createHash('sha256');
    let curCount = 0;
    if (table) {
      for (const r of db.prepare('SELECT payload FROM ' + table + ' ORDER BY seq').iterate()) {
        hCur.update(canonOne(JSON.parse(r.payload))); hCur.update('\n'); curCount++;
      }
    } else {
      const stmt = db.prepare(`SELECT r.*, l.payload AS line_payload FROM records r
        LEFT JOIN lines l ON l.collection=r.collection AND l.doc_seq=r.seq
        WHERE r.collection=? ORDER BY r.seq, l.line_no`);
      let cur = null, curLines = [];
      const flushCur = () => {
        if (!cur) return;
        hCur.update(canonOne(reconstructDoc(cur, curLines))); hCur.update('\n');
        curCount++; cur = null; curLines = [];
      };
      for (const row of stmt.iterate(COLLECTION_CODE[key])) {
        if (!cur || cur.seq !== row.seq) { flushCur(); cur = row; curLines = []; }
        if (row.line_payload) curLines.push(row.line_payload);
      }
      flushCur();
    }
    if (sheetCount === curCount && hSheet.digest('hex') === hCur.digest('hex')) continue;
    // اختلاف: استبدال بإعادة بثّ الورقة داخل معاملة
    db.exec('BEGIN');
    try {
      if (table === 'suppliers') db.exec('DELETE FROM suppliers;');
      else db.prepare('DELETE FROM records WHERE collection=?').run(COLLECTION_CODE[key]);
      let seq = 0;
      await dbExcel.streamSheetObjects(excelPath, sheet, row0 => {
        const doc = parsePlainRow(row0);
        if (table === 'suppliers') insertSupplier(stmts.suppliers, seq, doc);
        else {
          runRecordInsert(stmts.records, recordRow(key, seq, doc));
          (Array.isArray(doc.items) ? doc.items : []).forEach((line, lineNo) =>
            runLineInsert(stmts.lines, lineRow(key, seq, lineNo, doc, line)));
        }
        seq++;
      });
      db.exec('COMMIT');
    } catch (e) { try { db.exec('ROLLBACK'); } catch (e2) {} throw e; }
    changed.push(sheet);
  }
  return changed;
}


module.exports = {
  DbService, SCHEMA_VERSION, DOC_COLLECTIONS, COUNTER_KEYS, RECORD_LIST_KEYS,
  dbPathForExcel, canonical, hashOf, hashBuffer, splitPayload, validatePayloadShape,
  payloadSums, dbSums, verifyDbAgainstPayload, reconstructPayloadFromDb,
  hashFileStreaming, verifyDbSelfConsistent, reconcileVisibleStreaming
};
