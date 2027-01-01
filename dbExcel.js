'use strict';
/*
 * qa63 مرحلة ٢أ — قراءة حمولة Excel وبناء مصنف كامل الصيغة من حمولة.
 *
 * هذا الملف مرآة حرفية لمنطق الواجهة الحالي (buildExcelWorkbookBinary /
 * buildSystemDataRows / readSystemDataSheet / plainRows / chunkTextSafe في
 * app/src/core-slices) لكنه يعمل على حمولة مُمرَّرة لا على حالة الواجهة،
 * ليعمل في العملية الرئيسية/عامل قاعدة البيانات. أي تغيير في صيغة
 * المصنف في الواجهة يجب أن ينعكس هنا، وفحص qa63 يقارن الناتجين.
 * لا يغيّر شكلاً ولا سلوكاً: Excel يبقى مصدر الحقيقة في هذه المرحلة.
 */
const fs = require('fs');
const path = require('path');

const SYS_SHEET = 'بيانات_النظام';
const SYS_CHUNK = 30000; // حد الخلية في Excel ‏32767 حرفاً — كما في الواجهة
const SHEET_NAMES = ['المخزون', 'سجل_البيع', 'المرتجعات', 'الموردين',
  'مدفوعات_الموردين', 'فواتير_التوريد', 'مرتجع_الموردين', 'تبديل_السلع',
  'سندات_الإتلاف', SYS_SHEET];

let XLSX = null;
function loadXlsx() {
  if (!XLSX) XLSX = require(path.join(__dirname, 'app', 'xlsx.full.min.js'));
  return XLSX;
}

// أسماء الوحدات العربية كما في كتالوج الواجهة (02-units-catalog.js) وبنفس
// الترتيب، لأن ترتيب وحدات الصنف في ورقة المخزون يعتمد على موضعها فيه.
const UNIT_LABELS_AR = { unit: 'حبة', piece: 'قطعة', pair: 'زوج', dozen: 'دزينة / دستة', half_dozen: 'نصف دزينة', gross: 'جروس (12 دزينة)', packet: 'باكت', carton: 'كرتون', bundle: 'شدة', roll: 'لفة', reel: 'بكرة', coil: 'ملف / كويل', sack: 'خيشة', big_sack: 'شوال', jowal: 'جوال', bag: 'كيس', pouch: 'ظرف', sachet: 'ساشيه', envelope: 'مغلف', pack: 'عبوة', box: 'علبة', tin: 'علبة صفيح', can: 'معلبة', bucket: 'سطل', pail: 'جردل', crate: 'صندوق', cage: 'قفص', tray: 'صينية', plate: 'طبق', basket: 'سلة', pallet: 'باليت', container: 'حاوية', drum: 'برميل', tank: 'خزان', carboy: 'دبة', gallon: 'جالون', bottle: 'زجاجة', flask: 'قارورة', jar: 'برطمان', pot: 'جرة', tube: 'أنبوب', cup: 'كوب', bowl: 'وعاء', tie: 'ربطة', bunch: 'حزمة', ream: 'رزمة', sheet: 'ورقة', slab: 'لوح', pad: 'دفتر', set: 'طقم', kit: 'مجموعة', bouquet: 'باقة', strip: 'شريط', blister: 'بليستر', ampoule: 'أمبولة', vial: 'فيال', tablet: 'قرص', capsule: 'كبسولة', block: 'قالب', loaf: 'رغيف', slice: 'شريحة', stick: 'عود', head: 'رأس', kg: 'كيلوجرام', g: 'جرام', ton: 'طن', lb: 'رطل', oz: 'أونصة', liter: 'لتر', ml: 'مللتر', meter: 'متر', cm: 'سنتيمتر', mm: 'مليمتر', sqm: 'متر مربع', cbm: 'متر مكعب', foot: 'قدم', yard: 'ياردة', inch: 'بوصة' };
const UNIT_ORDER = Object.keys(UNIT_LABELS_AR);

function toEnglishDigits(str) {
  if (str === null || str === undefined) return '';
  const arabicIndic = '٠١٢٣٤٥٦٧٨٩';
  const persian = '۰۱۲۳۴۵۶۷۸۹';
  return String(str)
    .replace(/[٠-٩]/g, d => String(arabicIndic.indexOf(d)))
    .replace(/[۰-۹]/g, d => String(persian.indexOf(d)));
}

function makeUnitLabel(customUnits) {
  const custom = {};
  (Array.isArray(customUnits) ? customUnits : []).forEach(cu => {
    if (cu && cu.k) custom[cu.k] = cu.ar || cu.name || cu.k;
  });
  return function getUnitLabel(unitType) {
    if (!unitType) return 'بدون وحدة';
    if (custom[unitType]) return custom[unitType];
    return UNIT_LABELS_AR[unitType] || String(unitType);
  };
}

// تقسيم لا يكسر زوج surrogate عند الحد — حرفياً كما في الواجهة (qa45)
function chunkTextSafe(txt, size) {
  const out = [];
  let i = 0;
  while (i < txt.length) {
    let end = Math.min(txt.length, i + size);
    if (end < txt.length) {
      const c = txt.charCodeAt(end - 1);
      if (c >= 0xD800 && c <= 0xDBFF) end -= 1;
    }
    out.push(txt.slice(i, end));
    i = end;
  }
  return out.length ? out : [''];
}

function plainRows(arr) {
  return (Array.isArray(arr) ? arr : []).filter(o => o && typeof o === 'object').map(o => {
    const r = {};
    Object.keys(o).forEach(k => {
      let v = (o[k] !== null && typeof o[k] === 'object') ? JSON.stringify(o[k]) : o[k];
      if (typeof v === 'string' && v.length > SYS_CHUNK) {
        const parts = chunkTextSafe(v, SYS_CHUNK);
        r[k] = parts[0];
        parts.slice(1).forEach((part, idx) => { r[k + '__part' + (idx + 2)] = part; });
      } else r[k] = v;
    });
    if ('cancelled' in o) r['الحالة'] = o.cancelled ? 'ملغي' : 'فعال';
    return r;
  });
}

function buildSystemDataRows(payload, includeUsers, exportedAt) {
  const p = { ...payload };
  p.exportedAt = exportedAt || p.exportedAt || new Date().toISOString();
  if (!includeUsers) { delete p.users; delete p.__mergeNotices; }
  const rows = [];
  Object.keys(p).forEach(key => {
    const txt = JSON.stringify(p[key]);
    chunkTextSafe(txt, SYS_CHUNK).forEach((text, part) => rows.push({ key, part, text }));
  });
  return rows;
}

// قراءة ورقة بيانات_النظام فقط (لا تُحلَّل الأوراق الظاهرة الضخمة)، مع
// قائمة أسماء الأوراق كلها من بيانات المصنف الوصفية.
function readPayloadFromExcelBuffer(buf) {
  const xlsx = loadXlsx();
  let sheetNames = [];
  try {
    const meta = xlsx.read(buf, { type: 'buffer', bookSheets: true });
    sheetNames = meta.SheetNames || [];
  } catch (e) { /* تُكشف الحقيقة في القراءة الكاملة أسفل */ }
  const wb = xlsx.read(buf, { type: 'buffer', sheets: [SYS_SHEET] });
  if (!sheetNames.length) sheetNames = wb.SheetNames || [];
  const ws = wb.Sheets[SYS_SHEET];
  if (!ws) throw new Error('لا توجد ورقة ' + SYS_SHEET + ' في ملف Excel — لا يمكن الهجرة منه');
  const rows = xlsx.utils.sheet_to_json(ws);
  const buckets = {};
  rows.forEach(r => {
    if (!r.key) return;
    let txt = String(r.text ?? '');
    Object.keys(r).filter(k => /^text__part\d+$/.test(k))
      .sort((a, b) => (+a.match(/\d+$/)[0]) - (+b.match(/\d+$/)[0]))
      .forEach(k => { txt += String(r[k] ?? ''); });
    (buckets[r.key] = buckets[r.key] || []).push({ part: +r.part, text: txt });
  });
  const out = {};
  Object.keys(buckets).forEach(k => {
    const parts = buckets[k].sort((a, b) => a.part - b.part);
    parts.forEach((part, i) => {
      if (!Number.isInteger(part.part) || part.part !== i) {
        throw new Error('بيانات النظام في الملف ناقصة أو مكررة الأجزاء: ' + k);
      }
    });
    out[k] = JSON.parse(parts.map(x => x.text).join(''));
  });
  return { payload: out, sheetNames };
}

function readPayloadFromExcelFile(filePath) {
  return readPayloadFromExcelBuffer(fs.readFileSync(filePath));
}

// ---- ورقة المخزون: تجميع الأصناف كما في getMergedItemsList بالواجهة ----
function unitSortFn(a, b) {
  const fa = parseFloat(a.packFactor) || 1, fb = parseFloat(b.packFactor) || 1;
  if (fb !== fa) return fb - fa;
  const ia = UNIT_ORDER.indexOf(a.unitType), ib = UNIT_ORDER.indexOf(b.unitType);
  return (ib < 0 ? 999 : ib) - (ia < 0 ? 999 : ia);
}
function cleanBarcodeList(list) {
  const out = []; const seen = new Set();
  (Array.isArray(list) ? list : [list]).forEach(v => {
    const c = toEnglishDigits(String(v === null || v === undefined ? '' : v)).trim();
    if (!c) return;
    const k = c.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k); out.push(c);
  });
  return out;
}
function recBarcodes(rec) {
  if (!rec) return [];
  return cleanBarcodeList([rec.barcode].concat(Array.isArray(rec.barcodes) ? rec.barcodes : []));
}
function supKey(s) {
  const c = String(s.code || '').trim().toLowerCase();
  return c ? c : 'n:' + String(s.name || '').trim().toLowerCase();
}
function getItemAllSuppliers(recs) {
  const map = new Map();
  const add = (code, name, date) => {
    code = String(code || '').trim(); name = String(name || '').trim();
    if (!code && !name) return;
    const k = supKey({ code, name });
    if (!map.has(k)) map.set(k, { code, name, date: date || '' });
    const e = map.get(k);
    if (code && !e.code) e.code = code;
    if (name && !e.name) e.name = name;
    if (String(date || '') > String(e.date || '')) e.date = date || '';
  };
  recs.forEach(r => {
    (Array.isArray(r.supCosts) ? r.supCosts : []).forEach(e => add(e.code, e.name, e.date));
    add(r.supplierCode, r.supplierName, r.lastIn && r.lastIn !== '-' ? r.lastIn : '');
  });
  return Array.from(map.values()).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}
function safeQty(v) { const n = parseFloat(toEnglishDigits(v)) || 0; return String(+n.toFixed(4)); }

function mergedItemsList(unitRecords, getUnitLabel) {
  const gm = new Map();
  (unitRecords || []).forEach(r => {
    const k = String(r.groupKey || ('ITEM-' + safeQty(r.itemNo)));
    if (!gm.has(k)) gm.set(k, []);
    gm.get(k).push(r);
  });
  const out = [];
  gm.forEach((recs, gKey) => {
    recs.sort(unitSortFn);
    const first = recs[0];
    const allSuppliers = getItemAllSuppliers(recs);
    const entry = {
      groupKey: gKey,
      itemNo: parseInt(first.itemNo, 10) || 0,
      name: first.name,
      suppliers: allSuppliers,
      supplierCode: allSuppliers.length ? allSuppliers[0].code : '',
      supplierName: allSuppliers.length ? allSuppliers[0].name : '',
      lastIn: '-', lastSale: '-', units: []
    };
    recs.forEach(r => {
      entry.name = r.name || entry.name;
      if (r.lastIn && r.lastIn !== '-' && (entry.lastIn === '-' || r.lastIn > entry.lastIn)) entry.lastIn = r.lastIn;
      if (r.lastSale && r.lastSale !== '-' && (entry.lastSale === '-' || r.lastSale > entry.lastSale)) entry.lastSale = r.lastSale;
      entry.units.push({
        key: r.unitType,
        label: getUnitLabel(r.unitType),
        barcode: r.barcode || '',
        barcodes: recBarcodes(r),
        factor: parseFloat(r.packFactor) || 1,
        qty: +(parseFloat(r.qty) || 0).toFixed(4),
        rawCost: parseFloat(r.cost) || 0,
        rawSell: parseFloat(r.sell) || 0
      });
    });
    out.push(entry);
  });
  return out.sort((a, b) => a.itemNo - b.itemNo);
}

// بناء المصنف كاملاً من حمولة — نفس الأوراق والترتيب والحقول والضغط
// كما تبنيه الواجهة اليوم (buildExcelWorkbookBinary).
function buildWorkbookBinary(payload, opts) {
  opts = opts || {};
  const xlsx = loadXlsx();
  const getUnitLabel = makeUnitLabel(payload.customUnits);
  const decimalPlaces = Math.min(4, Math.max(0, parseInt(payload.decimalPlaces, 10) || 0));
  const moneyPattern = decimalPlaces === 0 ? '0' : '0.' + '0'.repeat(decimalPlaces);
  function formatMoneyColumns(ws, headers) {
    if (!ws || !ws['!ref']) return;
    const range = xlsx.utils.decode_range(ws['!ref']);
    for (let c = range.s.c; c <= range.e.c; c++) {
      const head = ws[xlsx.utils.encode_cell({ r: range.s.r, c })];
      if (!head || !headers.includes(String(head.v))) continue;
      for (let r = range.s.r + 1; r <= range.e.r; r++) {
        const cell = ws[xlsx.utils.encode_cell({ r, c })];
        if (cell && typeof cell.v === 'number') cell.z = moneyPattern;
      }
    }
  }
  const wb = xlsx.utils.book_new();
  const invRows = [];
  mergedItemsList(payload.unitRecords || [], getUnitLabel).forEach(m => {
    m.units.forEach(u => {
      invRows.push({
        'رقم الصنف': m.itemNo,
        'اسم الصنف': m.name,
        'رقم المورد': (m.suppliers || []).map(x => x.code).filter(Boolean).join(' / ') || m.supplierCode || '',
        'اسم المورد': (m.suppliers || []).map(x => x.name).filter(Boolean).join(' / ') || m.supplierName || '',
        'مفتاح الوحدة': u.key,
        'الوحدة': u.label,
        'الباركود': u.barcode || '',
        'كل الباركودات': (u.barcodes || []).join(' / '),
        'الشد': u.factor,
        'الكمية': u.qty,
        'آخر إدخال': m.lastIn,
        'آخر بيع': m.lastSale,
        'التكلفة': u.rawCost,
        'البيع': u.rawSell
      });
    });
  });
  const invWs = xlsx.utils.json_to_sheet(plainRows(invRows));
  formatMoneyColumns(invWs, ['التكلفة', 'البيع']); xlsx.utils.book_append_sheet(wb, invWs, 'المخزون');

  const salesFlat = [];
  (payload.savedInvoices || []).forEach(inv => {
    (inv.items || []).forEach(it => {
      salesFlat.push({
        'رقم الفاتورة': inv.invoiceNo, 'التاريخ': inv.date, 'الوقت': inv.time || '',
        'المستخدم': inv.cashier || '', 'باركود الوحدة': it.barcode, 'اسم الصنف': it.name,
        'الوحدة': getUnitLabel(it.unitType), 'سعر البيع': it.unitPrice,
        'الكمية المباعة': it.qty, 'مجموع الصنف': it.total,
        'إجمالي الفاتورة': inv.totalAmount, 'الحالة': inv.cancelled ? 'ملغي' : 'فعال'
      });
    });
  });
  const salesWs = xlsx.utils.json_to_sheet(plainRows(salesFlat));
  formatMoneyColumns(salesWs, ['سعر البيع', 'مجموع الصنف', 'إجمالي الفاتورة']);
  xlsx.utils.book_append_sheet(wb, salesWs, 'سجل_البيع');

  const retFlat = [];
  (payload.salesReturns || []).forEach(r => {
    (r.items || []).forEach(it => {
      retFlat.push({
        'رقم المرتجع': r.returnNo, 'التاريخ': r.date, 'الوقت': r.time || '', 'المستخدم': r.user || '',
        'باركود الوحدة': it.barcode, 'اسم الصنف': it.name, 'الوحدة': getUnitLabel(it.unitType),
        'التكلفة': it.unitCost, 'سعر البيع': it.unitPrice, 'الكمية': it.qty,
        'توتال التكلفة': it.totalCost, 'توتال البيع': it.totalSell,
        'الحالة': r.cancelled ? 'ملغي' : 'فعال'
      });
    });
  });
  const retWs = xlsx.utils.json_to_sheet(plainRows(retFlat));
  formatMoneyColumns(retWs, ['التكلفة', 'سعر البيع', 'توتال التكلفة', 'توتال البيع']);
  xlsx.utils.book_append_sheet(wb, retWs, 'المرتجعات');

  xlsx.utils.book_append_sheet(wb, xlsx.utils.json_to_sheet(plainRows(payload.suppliers || [])), 'الموردين');
  const payWs = xlsx.utils.json_to_sheet(plainRows(payload.supplierPayments || []));
  formatMoneyColumns(payWs, ['amount']); xlsx.utils.book_append_sheet(wb, payWs, 'مدفوعات_الموردين');
  const supInvWs = xlsx.utils.json_to_sheet(plainRows(payload.supplyInvoices || []));
  formatMoneyColumns(supInvWs, ['unitCost', 'totalCost']); xlsx.utils.book_append_sheet(wb, supInvWs, 'فواتير_التوريد');

  const supRetFlat = [];
  (payload.supplierReturns || []).forEach(r => {
    (r.items || []).forEach(it => {
      supRetFlat.push({
        'رقم السند': r.returnNo, 'التاريخ': r.date, 'الوقت': r.time || '', 'المورد': r.supplierName || '',
        'رقم المورد': r.supplierCode || '', 'المستخدم': r.user || '',
        'باركود الوحدة': it.barcode, 'اسم الصنف': it.name, 'الوحدة': getUnitLabel(it.unitType),
        'التكلفة': it.unitCost, 'الكمية': it.qty, 'توتال التكلفة': it.totalCost,
        'الحالة': r.cancelled ? 'ملغي' : 'فعال'
      });
    });
  });
  const supRetWs = xlsx.utils.json_to_sheet(plainRows(supRetFlat));
  formatMoneyColumns(supRetWs, ['التكلفة', 'توتال التكلفة']); xlsx.utils.book_append_sheet(wb, supRetWs, 'مرتجع_الموردين');

  const exchFlat = [];
  (payload.exchangeDocs || []).forEach(doc => {
    (doc.items || []).forEach(it => {
      exchFlat.push({
        'رقم السند': doc.exchangeNo, 'التاريخ': doc.date, 'الوقت': doc.time || '', 'المستخدم': doc.user || '',
        'باركود الوحدة': it.barcode, 'اسم الصنف': it.name, 'المورد': it.supplierName || '',
        'رقم المورد': it.supplierCode || '', 'الوحدة': getUnitLabel(it.unitType),
        'خصم / إضافة': it.mode === 'deduct' ? 'خصم' : 'إضافة',
        'التكلفة': it.unitCost, 'الكمية': it.qty, 'توتال التكلفة': it.totalCost,
        'توتال السند': doc.totalCost, 'الحالة': doc.cancelled ? 'ملغي' : 'فعال'
      });
    });
  });
  const exchWs = xlsx.utils.json_to_sheet(plainRows(exchFlat));
  formatMoneyColumns(exchWs, ['التكلفة', 'توتال التكلفة', 'توتال السند']); xlsx.utils.book_append_sheet(wb, exchWs, 'تبديل_السلع');

  const dispFlat = [];
  (payload.disposalDocs || []).forEach(doc => {
    (doc.items || []).forEach(it => {
      dispFlat.push({
        'رقم السند': doc.disposalNo, 'التاريخ': doc.date, 'الوقت': doc.time || '', 'المستخدم': doc.user || '',
        'باركود الوحدة': it.barcode, 'اسم الصنف': it.name, 'الوحدة': getUnitLabel(it.unitType),
        'التكلفة': it.unitCost, 'سعر البيع': it.unitSell != null ? it.unitSell : it.unitPrice, 'الكمية': it.qty,
        'توتال التكلفة': it.totalCost, 'توتال البيع': it.totalSell,
        'الحالة': doc.cancelled ? 'ملغي' : 'فعال'
      });
    });
  });
  const dispWs = xlsx.utils.json_to_sheet(plainRows(dispFlat));
  formatMoneyColumns(dispWs, ['التكلفة', 'سعر البيع', 'توتال التكلفة', 'توتال البيع']);
  xlsx.utils.book_append_sheet(wb, dispWs, 'سندات_الإتلاف');

  xlsx.utils.book_append_sheet(wb,
    xlsx.utils.json_to_sheet(buildSystemDataRows(payload, !!opts.includeUsers, opts.exportedAt)), SYS_SHEET);
  return xlsx.write(wb, { bookType: 'xlsx', type: 'buffer', compression: true });
}

module.exports = {
  SYS_SHEET, SYS_CHUNK, SHEET_NAMES, UNIT_LABELS_AR,
  toEnglishDigits, chunkTextSafe, plainRows, buildSystemDataRows,
  readPayloadFromExcelBuffer, readPayloadFromExcelFile,
  buildWorkbookBinary, mergedItemsList, makeUnitLabel, cleanBarcodeList
};

// ---------- qa64: كاتب XLSX بثّي (مرآة/تصدير عند الأحجام الكبيرة) ----------
// يكتب ZIP+XML تدريجياً من مولّدات صفوف، فلا تُبنى الحمولة ولا المصنف في
// الذاكرة. الصيغة نفسها: الأوراق العشر بالترتيب، inlineStr للنصوص،
// وأرقام حقيقية، وبيانات_النظام key/part/text مقسمة 30000 حرفاً.
const zlib = require('zlib');
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();
function crc32Update(crc, buf) {
  let c = crc ^ 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function xmlEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}
function colName(n) { // 0-based
  let s = '';
  n += 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
// sheets: [{name, headers:[..], rows: () => iterable of arrays aligned to headers,
//           moneyCols: Set of header names formatted as money}]
// يعيد Promise<{size, sheets:[{name, rows}]}>
function writeWorkbookStreaming(outPath, sheets, opts) {
  opts = opts || {};
  const decimalPlaces = Math.min(4, Math.max(0, parseInt(opts.decimalPlaces, 10) || 0));
  const moneyPattern = decimalPlaces === 0 ? '0' : '0.' + '0'.repeat(decimalPlaces);
  return new Promise((resolve, reject) => {
    const out = fs.createWriteStream(outPath);
    let offset = 0, failed = null;
    const central = [];
    let outError = null;
    out.once('error', e => { outError = e; });
    const writeBuf = buf => new Promise((res, rej) => {
      if (outError) { rej(outError); return; }
      offset += buf.length;
      if (out.write(buf)) res(); else out.once('drain', () => outError ? rej(outError) : res());
    });
    async function addEntry(name, chunks) {
      const nameBuf = Buffer.from(name, 'utf8');
      const localOffset = offset;
      const head = Buffer.alloc(30);
      head.writeUInt32LE(0x04034b50, 0);
      head.writeUInt16LE(20, 4);           // version needed
      head.writeUInt16LE(0x0808, 6);       // UTF-8 + data descriptor
      head.writeUInt16LE(8, 8);            // deflate
      head.writeUInt16LE(0, 10); head.writeUInt16LE(0x21, 12); // وقت/تاريخ ثابت
      head.writeUInt32LE(0, 14); head.writeUInt32LE(0, 18); head.writeUInt32LE(0, 22);
      head.writeUInt16LE(nameBuf.length, 26); head.writeUInt16LE(0, 28);
      await writeBuf(Buffer.concat([head, nameBuf]));
      const def = zlib.createDeflateRaw({ level: 6 });
      let crc = 0, rawSize = 0, compSize = 0;
      const pump = (async () => {
        for await (const chunk of def) { compSize += chunk.length; await writeBuf(chunk); }
      })();
      for await (const chunk of chunks) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
        crc = crc32Update(crc, buf); rawSize += buf.length;
        if (!def.write(buf)) await new Promise(r => def.once('drain', r));
      }
      def.end();
      await pump;
      const desc = Buffer.alloc(16);
      desc.writeUInt32LE(0x08074b50, 0);
      desc.writeUInt32LE(crc >>> 0, 4);
      desc.writeUInt32LE(compSize, 8);
      desc.writeUInt32LE(rawSize, 12);
      await writeBuf(desc);
      central.push({ nameBuf, crc: crc >>> 0, compSize, rawSize, localOffset });
    }
    (async () => {
      try {
        const sheetXml = sheets.map((s, i) =>
          `<sheet name="${xmlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('');
        await addEntry('[Content_Types].xml', [`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`]);
        await addEntry('_rels/.rels', [`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`]);
        await addEntry('xl/workbook.xml', [`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetXml}</sheets></workbook>`]);
        await addEntry('xl/_rels/workbook.xml.rels', [`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`]);
        await addEntry('xl/styles.xml', [`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="${xmlEsc(moneyPattern)}"/></numFmts><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`]);
        const sheetStats = [];
        for (let si = 0; si < sheets.length; si++) {
          const s = sheets[si];
          let rowCount = 0;
          const moneyIdx = new Set((s.moneyCols || []).map(h => s.headers.indexOf(h)).filter(i => i >= 0));
          async function* gen() {
            yield `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>`;
            let r = 0;
            const emitRow = cells => {
              r++;
              let xml = `<row r="${r}">`;
              for (let c = 0; c < cells.length; c++) {
                const v = cells[c];
                if (v === null || v === undefined || v === '') continue;
                const ref = colName(c) + r;
                if (typeof v === 'number' && Number.isFinite(v)) {
                  xml += `<c r="${ref}"${moneyIdx.has(c) && r > 1 ? ' s="1"' : ''}><v>${v}</v></c>`;
                } else if (typeof v === 'boolean') {
                  xml += `<c r="${ref}" t="b"><v>${v ? 1 : 0}</v></c>`;
                } else {
                  xml += `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
                }
              }
              return xml + '</row>';
            };
            let buf = emitRow(s.headers);
            for (const row of s.rows()) {
              rowCount++;
              buf += emitRow(row);
              if (buf.length > 262144) { yield buf; buf = ''; }
            }
            if (buf) yield buf;
            yield `</sheetData></worksheet>`;
          }
          await addEntry(`xl/worksheets/sheet${si + 1}.xml`, gen());
          sheetStats.push({ name: s.name, rows: rowCount });
        }
        const cdStart = offset;
        for (const e of central) {
          const h = Buffer.alloc(46);
          h.writeUInt32LE(0x02014b50, 0);
          h.writeUInt16LE(20, 4); h.writeUInt16LE(20, 6);
          h.writeUInt16LE(0x0808, 8); h.writeUInt16LE(8, 10);
          h.writeUInt16LE(0, 12); h.writeUInt16LE(0x21, 14);
          h.writeUInt32LE(e.crc, 16); h.writeUInt32LE(e.compSize, 20); h.writeUInt32LE(e.rawSize, 24);
          h.writeUInt16LE(e.nameBuf.length, 28);
          h.writeUInt32LE(e.localOffset, 42);
          await writeBuf(Buffer.concat([h, e.nameBuf]));
        }
        const end = Buffer.alloc(22);
        end.writeUInt32LE(0x06054b50, 0);
        end.writeUInt16LE(central.length, 8); end.writeUInt16LE(central.length, 10);
        end.writeUInt32LE(offset - cdStart, 12); end.writeUInt32LE(cdStart, 16);
        await writeBuf(end);
        out.end();
        await new Promise((res, rej) => { out.once('finish', res); out.once('error', rej); });
        resolve({ size: offset, sheets: sheetStats });
      } catch (e) {
        failed = e;
        try { out.destroy(); } catch (e2) {}
        reject(e);
      }
    })();
  });
}

module.exports.writeWorkbookStreaming = writeWorkbookStreaming;
module.exports.crc32Update = crc32Update;

// ---------- qa64: قارئ XLSX بثّي (هجرة/استيراد عند الأحجام الكبيرة) ----------
// يقرأ ZIP وXML تدريجياً: لا مصنف كامل ولا حمولة كاملة في الذاكرة.
// يدعم inlineStr وsharedStrings (بمرحلتين: جمع الفهارس المطلوبة فقط ثم
// التقاطها) وأرقاماً ومنطقياً ونصوص صيغ مخزنة.
function zipEntries(filePath) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const tailLen = Math.min(size, 65557 + 22);
    const tail = Buffer.alloc(tailLen);
    fs.readSync(fd, tail, 0, tailLen, size - tailLen);
    let eocd = -1;
    for (let i = tailLen - 22; i >= 0; i--) {
      if (tail.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('ملف Excel غير صالح: لا دليل ZIP');
    const count = tail.readUInt16LE(eocd + 10);
    const cdSize = tail.readUInt32LE(eocd + 12);
    const cdOffset = tail.readUInt32LE(eocd + 16);
    if (count === 0xFFFF || cdOffset === 0xFFFFFFFF) throw new Error('ملف Excel بصيغة ZIP64 غير مدعوم في القارئ البثّي');
    const cd = Buffer.alloc(cdSize);
    fs.readSync(fd, cd, 0, cdSize, cdOffset);
    const entries = new Map();
    let p = 0;
    for (let i = 0; i < count && p + 46 <= cd.length; i++) {
      if (cd.readUInt32LE(p) !== 0x02014b50) break;
      const method = cd.readUInt16LE(p + 10);
      const compSize = cd.readUInt32LE(p + 20);
      const rawSize = cd.readUInt32LE(p + 24);
      const nameLen = cd.readUInt16LE(p + 28);
      const extraLen = cd.readUInt16LE(p + 30);
      const commentLen = cd.readUInt16LE(p + 32);
      const localOffset = cd.readUInt32LE(p + 42);
      const name = cd.toString('utf8', p + 46, p + 46 + nameLen);
      entries.set(name, { method, compSize, rawSize, localOffset });
      p += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  } finally { fs.closeSync(fd); }
}
function entryDataOffset(fd, entry) {
  const head = Buffer.alloc(30);
  fs.readSync(fd, head, 0, 30, entry.localOffset);
  if (head.readUInt32LE(0) !== 0x04034b50) throw new Error('ملف Excel غير صالح: ترويسة محلية مفقودة');
  return entry.localOffset + 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
}
// بثّ نص XML لمدخل ZIP على دفعات
async function streamEntryText(filePath, entries, name, onChunk) {
  const entry = entries.get(name);
  if (!entry) return false;
  const fd = fs.openSync(filePath, 'r');
  let start;
  try { start = entryDataOffset(fd, entry); } finally { fs.closeSync(fd); }
  const src = fs.createReadStream(filePath, { start, end: start + entry.compSize - 1, highWaterMark: 1 << 20 });
  const stream = entry.method === 8 ? src.pipe(zlib.createInflateRaw()) : src;
  stream.setEncoding('utf8');
  for await (const chunk of stream) await onChunk(chunk);
  return true;
}
async function readEntryText(filePath, entries, name) {
  let out = '';
  const ok = await streamEntryText(filePath, entries, name, c => { out += c; });
  return ok ? out : null;
}
function xmlUnesc(s) {
  return String(s)
    .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}
function xmlAttr(tag, name) {
  const m = tag.match(new RegExp('(?:^|\\s)' + name.replace(':', '\\:') + '="([^"]*)"'));
  return m ? xmlUnesc(m[1]) : null;
}
// استخراج عناصر كاملة <tag ...>...</tag> من بثّ نصي دون تحميل الكل
function makeElementScanner(tag, onElement) {
  let buf = '';
  const open = '<' + tag;
  const close = '</' + tag + '>';
  return {
    async push(chunk) {
      buf += chunk;
      for (;;) {
        const start = buf.indexOf(open);
        if (start < 0) { buf = buf.slice(-open.length); return; }
        const after = buf[start + open.length];
        if (after !== undefined && !/[\s>/]/.test(after)) { buf = buf.slice(start + open.length); continue; }
        const headEnd = buf.indexOf('>', start);
        if (headEnd < 0) { buf = buf.slice(start); return; }
        if (buf[headEnd - 1] === '/') { // عنصر فارغ <tag/>
          await onElement(buf.slice(start, headEnd + 1));
          buf = buf.slice(headEnd + 1);
          continue;
        }
        const end = buf.indexOf(close, headEnd);
        if (end < 0) { buf = buf.slice(start); return; }
        await onElement(buf.slice(start, end + close.length));
        buf = buf.slice(end + close.length);
      }
    },
    async finish() { buf = ''; }
  };
}
function parseSheetRow(rowXml, shared) {
  const cells = [];
  const re = /<c\b([^>]*)>([\s\S]*?)<\/c>|<c\b([^>]*)\/>/g;
  let m;
  while ((m = re.exec(rowXml))) {
    const attrs = m[1] !== undefined ? m[1] : (m[3] || '');
    const inner = m[2] || '';
    const ref = xmlAttr(attrs, 'r') || '';
    const colLetters = (ref.match(/^[A-Z]+/) || [''])[0];
    let col = 0;
    for (const ch of colLetters) col = col * 26 + (ch.charCodeAt(0) - 64);
    col -= 1;
    if (col < 0) col = cells.length;
    const t = xmlAttr(attrs, 't');
    let v = '';
    if (t === 'inlineStr') {
      const parts = [...inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(x => xmlUnesc(x[1]));
      v = parts.join('');
    } else {
      const vm = inner.match(/<v>([\s\S]*?)<\/v>/);
      const raw = vm ? xmlUnesc(vm[1]) : '';
      if (t === 's') v = shared && shared.has(+raw) ? shared.get(+raw) : '';
      else if (t === 'b') v = raw === '1' || raw === 'true';
      else if (t === 'str' || t === 'e') v = raw;
      else if (raw === '') v = '';
      else { const n = Number(raw); v = Number.isFinite(n) ? n : raw; }
    }
    cells[col] = v;
  }
  return cells;
}
async function workbookSheets(filePath, entries) {
  const wbXml = await readEntryText(filePath, entries, 'xl/workbook.xml');
  if (!wbXml) throw new Error('ملف Excel غير صالح: لا xl/workbook.xml');
  const relsXml = await readEntryText(filePath, entries, 'xl/_rels/workbook.xml.rels') || '';
  const rels = new Map();
  for (const m of relsXml.matchAll(/<Relationship\b([^>]*)\/>/g)) {
    rels.set(xmlAttr(m[1], 'Id'), xmlAttr(m[1], 'Target'));
  }
  const sheets = [];
  for (const m of wbXml.matchAll(/<sheet\b([^>]*)\/>/g)) {
    const name = xmlAttr(m[1], 'name');
    const rid = xmlAttr(m[1], 'r:id');
    let target = rels.get(rid) || '';
    if (target.startsWith('/')) target = target.slice(1);
    else if (!target.startsWith('xl/')) target = 'xl/' + target.replace(/^\.\//, '');
    sheets.push({ name, path: target });
  }
  return sheets;
}
// قراءة أوراق مطلوبة بثّياً: onRow(sheetName, cellsArray, rowIndex)
// sharedStrings تُقرأ بمرحلتين وبفهارس الأوراق المطلوبة فقط.
async function streamSheets(filePath, sheetNames, onRow) {
  const entries = zipEntries(filePath);
  const sheets = await workbookSheets(filePath, entries);
  const wanted = sheets.filter(s => sheetNames.includes(s.name));
  const shared = new Map();
  if (entries.has('xl/sharedStrings.xml')) {
    const needed = new Set();
    for (const s of wanted) {
      const scanner = makeElementScanner('c', xml => {
        if (xmlAttr(xml.slice(0, xml.indexOf('>')), 't') === 's') {
          const vm = xml.match(/<v>(\d+)<\/v>/);
          if (vm) needed.add(+vm[1]);
        }
      });
      await streamEntryText(filePath, entries, s.path, c => scanner.push(c));
      await scanner.finish();
    }
    if (needed.size) {
      // qa64: السلاسل المشتركة تُسكب لملف مؤقت بفهرس إزاحات — لا تُحمل كلها
      // في الذاكرة (ورقة نظام 300 ألف سند سلاسلها مئات الميغابايت)
      const os = require('os');
      const tmpShared = path.join(os.tmpdir(),
        'ml-shared-' + process.pid + '-' + Date.now() + '.bin');
      const fd = fs.openSync(tmpShared, 'w+');
      const offsets = new Map();
      let pos = 0, idx = 0;
      try {
        const scanner = makeElementScanner('si', xml => {
          if (needed.has(idx)) {
            const parts = [...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(x => xmlUnesc(x[1]));
            const buf = Buffer.from(parts.join(''), 'utf8');
            fs.writeSync(fd, buf, 0, buf.length, pos);
            offsets.set(idx, [pos, buf.length]);
            pos += buf.length;
          }
          idx++;
        });
        await streamEntryText(filePath, entries, 'xl/sharedStrings.xml', c => scanner.push(c));
        await scanner.finish();
      } catch (e) {
        try { fs.closeSync(fd); fs.unlinkSync(tmpShared); } catch (e2) {}
        throw e;
      }
      shared.has = i => offsets.has(i);
      shared.get = i => {
        const o = offsets.get(i);
        if (!o) return '';
        const buf = Buffer.alloc(o[1]);
        fs.readSync(fd, buf, 0, o[1], o[0]);
        return buf.toString('utf8');
      };
      shared.__cleanup = () => {
        try { fs.closeSync(fd); } catch (e) {}
        try { fs.unlinkSync(tmpShared); } catch (e) {}
      };
    }
  }
  try {
  for (const s of wanted) {
    let rowIndex = 0;
    const scanner = makeElementScanner('row', async xml => {
      const cells = parseSheetRow(xml, shared);
      await onRow(s.name, cells, rowIndex++);
    });
    await streamEntryText(filePath, entries, s.path, c => scanner.push(c));
    await scanner.finish();
  }
  } finally { if (shared.__cleanup) shared.__cleanup(); }
  return { sheetNames: sheets.map(s => s.name), found: wanted.map(s => s.name) };
}
// حمولة النظام بثّياً مفتاحاً مفتاحاً: onKey(key, parsedValue) ثم تُحرَّر الذاكرة
async function streamSystemPayload(filePath, onKey) {
  let headers = null;
  let curKey = null, parts = [], seenKeys = new Set();
  const flush = async () => {
    if (curKey === null) return;
    parts.sort((a, b) => a.part - b.part);
    parts.forEach((p, i) => {
      if (p.part !== i) throw new Error('بيانات النظام في الملف ناقصة أو مكررة الأجزاء: ' + curKey);
    });
    const value = JSON.parse(parts.map(p => p.text).join(''));
    const key = curKey;
    curKey = null; parts = [];
    await onKey(key, value);
  };
  const info = await streamSheets(filePath, [SYS_SHEET], async (sheet, cells, rowIndex) => {
    if (rowIndex === 0) { headers = cells.map(c => String(c || '')); return; }
    const obj = {};
    headers.forEach((h, i) => { if (h) obj[h] = cells[i]; });
    const key = obj.key ? String(obj.key) : '';
    if (!key) return;
    let text = String(obj.text ?? '');
    Object.keys(obj).filter(k => /^text__part\d+$/.test(k))
      .sort((a, b) => (+a.match(/\d+$/)[0]) - (+b.match(/\d+$/)[0]))
      .forEach(k => { text += String(obj[k] ?? ''); });
    if (key !== curKey) {
      await flush();
      if (seenKeys.has(key)) throw new Error('أجزاء مفتاح نظام غير متجاورة في الملف: ' + key);
      seenKeys.add(key);
      curKey = key;
    }
    parts.push({ part: +obj.part, text });
  });
  await flush();
  if (!info.found.includes(SYS_SHEET)) throw new Error('لا توجد ورقة ' + SYS_SHEET + ' في ملف Excel');
  return info;
}

// بثّ عناصر مصفوفة JSON عنصراً عنصراً بلا تحميلها كاملة (هجرة 300 ألف سند)
function makeJsonArrayStreamer(onItem) {
  let started = false, depth = 0, inStr = false, esc = false;
  let buf = '', seq = 0, done = false, sawAny = false;
  return {
    get isArray() { return started; },
    get done() { return done; },
    feed(text) {
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (!started) {
          if (ch === '[') { started = true; depth = 1; continue; }
          if (/\s/.test(ch)) continue;
          return false; // ليست مصفوفة
        }
        if (done) continue;
        if (inStr) {
          buf += ch;
          if (esc) esc = false;
          else if (ch === '\\') esc = true;
          else if (ch === '"') inStr = false;
          continue;
        }
        if (ch === '"') { inStr = true; buf += ch; continue; }
        if (ch === '{' || ch === '[') { depth++; buf += ch; continue; }
        if (ch === '}' || ch === ']') {
          depth--;
          if (depth === 1 && ch === '}') { buf += ch; continue; }
          if (depth === 0) {
            const t = buf.trim();
            if (t) onItem(JSON.parse(t), seq++);
            buf = ''; done = true; continue;
          }
          buf += ch; continue;
        }
        if (ch === ',' && depth === 1) {
          const t = buf.trim();
          if (t) onItem(JSON.parse(t), seq++);
          buf = ''; continue;
        }
        buf += ch;
      }
      return true;
    },
    finish() {
      if (started && !done) throw new Error('مصفوفة JSON غير مكتملة في بيانات النظام');
      return seq;
    }
  };
}
// كـ streamSystemPayload لكن المصفوفات تُسلَّم عنصراً عنصراً:
// onValue(key,value) لغير المصفوفات، onArray(key, item, seq) للعناصر،
// onArrayEnd(key,count) عند اكتمال مصفوفة.
async function streamSystemPayloadItems(filePath, handlers) {
  let headers = null;
  let curKey = null, seenKeys = new Set();
  let streamer = null, bufferedTexts = [], nextPart = 0, isArray = null;
  const startKey = key => {
    curKey = key; nextPart = 0; bufferedTexts = []; isArray = null;
    streamer = makeJsonArrayStreamer((item, seq) => handlers.onArrayItem(key, item, seq));
  };
  const feedPart = text => {
    if (isArray === false) { bufferedTexts.push(text); return; }
    if (!streamer.feed(text)) {
      // ليست مصفوفة: اجمع النص كاملاً (قيم صغيرة عادة: إعدادات/عدادات)
      isArray = false;
      bufferedTexts.push(text);
      return;
    }
    if (streamer.isArray) isArray = true;
    else bufferedTexts.push(text); // مساحات قبل [
  };
  const flush = async () => {
    if (curKey === null) return;
    const key = curKey;
    curKey = null;
    if (isArray) {
      const count = streamer.finish();
      if (handlers.onArrayEnd) handlers.onArrayEnd(key, count);
    } else {
      const value = JSON.parse(bufferedTexts.join(''));
      await handlers.onValue(key, value);
    }
    bufferedTexts = []; streamer = null;
  };
  const info = await streamSheets(filePath, [SYS_SHEET], async (sheet, cells, rowIndex) => {
    if (rowIndex === 0) { headers = cells.map(c => String(c || '')); return; }
    const obj = {};
    headers.forEach((h, i) => { if (h) obj[h] = cells[i]; });
    const key = obj.key ? String(obj.key) : '';
    if (!key) return;
    let text = String(obj.text ?? '');
    Object.keys(obj).filter(k => /^text__part\d+$/.test(k))
      .sort((a, b) => (+a.match(/\d+$/)[0]) - (+b.match(/\d+$/)[0]))
      .forEach(k => { text += String(obj[k] ?? ''); });
    if (key !== curKey) {
      await flush();
      if (seenKeys.has(key)) throw new Error('أجزاء مفتاح نظام غير متجاورة في الملف: ' + key);
      seenKeys.add(key);
      startKey(key);
    }
    if (+obj.part !== nextPart) {
      throw new Error('بيانات النظام في الملف ناقصة أو غير مرتبة الأجزاء: ' + key);
    }
    nextPart++;
    feedPart(text);
  });
  await flush();
  if (!info.found.includes(SYS_SHEET)) throw new Error('لا توجد ورقة ' + SYS_SHEET + ' في ملف Excel');
  return info;
}
// ورقة ظاهرة ككائنات بثّياً (ترويسات الصف الأول)
async function streamSheetObjects(filePath, sheetName, onObj) {
  let headers = null, count = 0;
  const info = await streamSheets(filePath, [sheetName], async (sheet, cells, rowIndex) => {
    if (rowIndex === 0) { headers = cells.map(c => String(c || '')); return; }
    const obj = {};
    let any = false;
    headers.forEach((h, i) => {
      if (!h) return;
      obj[h] = cells[i] === undefined ? '' : cells[i];
      if (String(obj[h]) !== '') any = true;
    });
    if (any) { count++; await onObj(obj, count - 1); }
  });
  return { ...info, count, headers };
}

module.exports.zipEntries = zipEntries;
module.exports.streamSheets = streamSheets;
module.exports.streamSystemPayload = streamSystemPayload;
module.exports.streamSystemPayloadItems = streamSystemPayloadItems;
module.exports.streamSheetObjects = streamSheetObjects;
module.exports.xmlUnesc = xmlUnesc;
