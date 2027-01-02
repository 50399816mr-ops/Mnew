'use strict';
/*
 * Master-Leader — EXE shell (Electron)
 * - Local HTTP server on 127.0.0.1 (stable origin for localStorage/print/PWA bits)
 * - Native Excel bridge: the .xlsx file beside the EXE is the source of truth.
 *   Every save in the app writes it immediately (atomic + .bak).
 *   On startup the renderer reads it back; external edits are watched.
 */
const { app, BrowserWindow, ipcMain, dialog, shell, utilityProcess } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const os = require('os');
const {
  resolveExcelPathDetailed, validateConfiguredPath, validateXlsxBuffer,
  loadConfig, configWasCorrupt, saveConfig,
  readFileInfo, readFileBytes, bufferFromIpc, cleanupOrphanTmp,
  atomicWriteFile, hashBuffer, writeTmpExclusive
} = require('./fileIO');
const crypto = require('crypto');
const { readShared, writeShared } = require('./sharedFile');
const { buildAccessFile } = require('./accessExport');
const { dbPathForExcel } = require('./dbService');

// qa62 مرحلة ١: بوابة محرك node:sqlite — خاملة تماماً بلا متغير البيئة،
// وبوجوده تُثبت المحرك داخل الحزمة ثم يخرج البرنامج قبل أي نافذة/بيانات.
if (process.env.ML_ENGINE_PROBE) {
  const { runEngineProbe } = require('./sqliteProbe');
  const probeResult = runEngineProbe(process.env.ML_ENGINE_PROBE);
  app.exit(probeResult && probeResult.ok ? 0 : 1);
}

const APP_DIR = path.join(__dirname, 'app');
const BASE_PORT = 17321;

let mainWindow = null;
let server = null;
let excelPath = null;        // CONFIRMED data file (persisted in config.json)
let excelPathInfo = null;    // resolution details/warnings for the renderer
let pendingExcelPath = null; // chosen in the dialog, NOT yet confirmed (QA M1)
let pendingSharedPath = null; // qa43: مرشّح ملف مشترك بانتظار تأكيد الواجهة
let lastOwnHash = null;      // hash of our last write/read — suppresses watcher echo
let lastKnownMtimeMs = null;
let watchTimer = null;
let pollTimer = null;
let notifyTimer = null;

function configPath() {
  return path.join(app.getPath('userData'), 'config.json');
}

// qa38: حالة محلية دائمة في userData (مستقلة عن منفذ/أصل الخادم المحلي).
// localStorage مرتبط بالأصل: إن كان المنفذ 17321 مشغولاً تغيّر الأصل فاختفى
// المستخدمون وعاد المسؤول الأصلي، وقتل مفاجئ قد لا يُفرّغ localStorage.
// هذه النسخة تُكتب ذرّياً مع fsync عند كل حفظ، وتُبذر منها الواجهة عند الفتح.
function durableStatePath() {
  return path.join(app.getPath('userData'), 'ml-durable-state.json');
}
function loadDurableState() {
  try {
    const o = JSON.parse(fs.readFileSync(durableStatePath(), 'utf8'));
    if (!o || typeof o !== 'object') return null;
    // qa64: في وضع القاعدة لا تُحمَّل الحمولات الضخمة للواجهة أبداً
    if (process.env.ML_DB_PRIMARY !== '0') {
      const light = { savedAt: o.savedAt, unsynced: o.unsynced,
        deviceId: o.deviceId, mergeSeen: o.mergeSeen, entries: {} };
      const keep = ['ml_pos_users_v9','ml_pos_custom_units_v1','ml_pos_deleted_item_nos_v9',
        'ml_pos_user_prefs_v9','ml_pos_invoice_design_v1','ml_pos_last_save_v1',
        'ml_pos_branding_v1','ml_pos_decimal_places_v1'];
      if (o.entries) keep.forEach(k => { if (typeof o.entries[k]==='string') light.entries[k]=o.entries[k]; });
      return light;
    }
    return o;
  } catch (e) { return null; }
}
function saveDurableState(patch) {
  const cur = loadDurableState() || {};
  ['entries', 'savedAt', 'unsynced', 'sharedBase', 'mergeSeen', 'deviceId'].forEach(k => {
    if (patch && Object.prototype.hasOwnProperty.call(patch, k)) cur[k] = patch[k];
  });
  if (process.env.ML_DB_PRIMARY !== '0') {
    delete cur.sharedBase;
    if (cur.entries) {
      const keep = ['ml_pos_users_v9','ml_pos_custom_units_v1','ml_pos_deleted_item_nos_v9',
        'ml_pos_user_prefs_v9','ml_pos_invoice_design_v1','ml_pos_last_save_v1',
        'ml_pos_branding_v1','ml_pos_decimal_places_v1'];
      const light = {};
      keep.forEach(k => { if (typeof cur.entries[k]==='string') light[k]=cur.entries[k]; });
      cur.entries = light;
    }
  }
  cur.updatedAt = Date.now();
  const target = durableStatePath();
  const tmp = writeTmpExclusive(path.dirname(target), '.ml-durable-state-',
    Buffer.from(JSON.stringify(cur), 'utf8'));
  try { fs.renameSync(tmp, target); }
  catch (e) { try { fs.unlinkSync(tmp); } catch (e2) {} throw e; }
  try { const dfd = fs.openSync(path.dirname(target), 'r'); fs.fsyncSync(dfd); fs.closeSync(dfd); } catch (e) {}
  return cur;
}
function registerStateIpc() {
  // بعد alert/confirm على ويندوز تُفقد لوحة المفاتيح: أعد تركيز النافذة
  ipcMain.on('win:refocus', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return;
    if (process.platform === 'win32') { win.blur(); win.focus(); }
    win.webContents.focus();
  });
  ipcMain.on('state:load-sync', (event) => { event.returnValue = loadDurableState(); });
  ipcMain.on('state:save-sync', (event, patch) => {
    try { saveDurableState(patch || {}); event.returnValue = { ok: true }; }
    catch (e) { event.returnValue = { ok: false, error: String(e && e.message || e) }; }
  });
}

function computeExcelPath() {
  const cfg = loadConfig(configPath());
  if (cfg.shared && cfg.sharedPath) { excelPathInfo = { source: 'shared' }; return cfg.sharedPath; }
  const detailed = resolveExcelPathDetailed({
    configuredPath: cfg.excelPath || null,
    portableDir: process.env.PORTABLE_EXECUTABLE_DIR || null,
    isPackaged: app.isPackaged,
    exePath: app.getPath('exe'),
    devDir: __dirname,
    fallbackDir: path.join(app.getPath('documents'), 'Master-Leader')
  });
  excelPathInfo = detailed;
  if (detailed.configuredRejected) {
    console.warn('[Master-Leader] Ignoring stale configured Excel path (' +
      detailed.configuredRejectReason + '): ' + detailed.configuredPath +
      ' — using ' + detailed.path + ' instead. The stale config entry is left ' +
      'untouched until the user links a file again.');
  }
  if (detailed.staleFallbackWarning) {
    console.warn('[Master-Leader] Beside-EXE folder is read-only and its Excel copy (' +
      detailed.besideExePath + ') is NEWER than the Documents fallback (' +
      detailed.fallbackPath + '). Using the fallback; neither copy was overwritten.');
  }
  if (detailed.fallbackUsed && detailed.fallbackWritable === false) {
    console.warn('[Master-Leader] Documents fallback folder is not writable: ' + detailed.fallbackPath);
  }
  return detailed.path;
}

// Warning/flag fields attached to info/read/write replies so the renderer can
// surface them instead of switching data files silently (QA A3/A4).
function pathFlags() {
  const d = excelPathInfo || {};
  return {
    source: d.source || null,
    configuredRejected: !!d.configuredRejected,
    configuredRejectReason: d.configuredRejectReason || null,
    configuredPath: d.configuredPath || null,
    fallbackUsed: !!d.fallbackUsed,
    fallbackWritable: d.fallbackWritable === undefined ? null : d.fallbackWritable,
    rescuedFromBesideExe: !!d.rescuedFromBesideExe,
    staleFallbackWarning: !!d.staleFallbackWarning,
    fallbackInvalid: !!d.fallbackInvalid,
    besideExePath: d.besideExePath || null,
    fallbackPath: d.fallbackPath || null,
    configCorrupt: configWasCorrupt(),
    pendingPath: pendingExcelPath
  };
}

function rememberState(filePath) {
  const info = readFileInfo(filePath);
  lastKnownMtimeMs = info.mtimeMs;
  if (info.exists && info.size > 0) {
    try { lastOwnHash = hashBuffer(fs.readFileSync(filePath)); } catch (e) { /* keep old */ }
  } else {
    lastOwnHash = null;
  }
  return info;
}

// ---- external-edit watcher: fs.watch on the directory + mtime poll fallback ----
function scheduleExternalNotify() {
  if (notifyTimer) return;
  notifyTimer = setTimeout(() => {
    notifyTimer = null;
    if (!excelPath) return;
    // While a link decision is pending, do not fire (and do not update the
    // remembered hash/mtime): the poll will re-detect the change afterwards.
    if (pendingExcelPath) return;
    const info = readFileInfo(excelPath);
    if (!info.exists) return;
    let h = null;
    try { h = hashBuffer(fs.readFileSync(excelPath)); } catch (e) { return; }
    if (h && h !== lastOwnHash) {
      lastOwnHash = h;
      lastKnownMtimeMs = info.mtimeMs;
      if (dbPrimary && !dbPrimary.shared && h !== dbPrimary.mirrorHash) {
        // qa64: تعديل Excel خارجي أثناء العمل — الواجهة تسأل/تدمج، لا كتابة فوقه
        dbEvent({ type: 'external-excel', path: excelPath, hash: h });
      } else if (!dbPrimary && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('excel:external-change', { path: excelPath, mtimeMs: info.mtimeMs });
      }
    }
  }, 600);
}

function startWatcher() {
  stopWatcher();
  if (!excelPath) return;
  const dir = path.dirname(excelPath);
  const base = path.basename(excelPath);
  try {
    fs.mkdirSync(dir, { recursive: true });
    watchTimer = fs.watch(dir, (event, filename) => {
      if (!filename || filename === base) scheduleExternalNotify();
    });
    watchTimer.on('error', () => {});
  } catch (e) { /* poll still covers it */ }
  pollTimer = setInterval(() => {
    const info = readFileInfo(excelPath);
    if (info.exists && info.mtimeMs && lastKnownMtimeMs && info.mtimeMs !== lastKnownMtimeMs) {
      scheduleExternalNotify();
    }
  }, 1500);
}

function stopWatcher() {
  if (watchTimer) { try { watchTimer.close(); } catch (e) {} watchTimer = null; }
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
}

// ---- local static server (stable origin) ----
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function startServer() {
  return new Promise((resolve, reject) => {
    let port = BASE_PORT;
    let attempts = 0;
    const srv = http.createServer((req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
        const filePath = path.normalize(path.join(APP_DIR, rel));
        if (filePath !== APP_DIR && !filePath.startsWith(APP_DIR + path.sep)) { res.writeHead(403); res.end(); return; }
        fs.readFile(filePath, (err, data) => {
          if (err) { res.writeHead(404); res.end('Not found'); return; }
          res.writeHead(200, {
            'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
            'Cache-Control': 'no-cache'
          });
          res.end(data);
        });
      } catch (e) {
        res.writeHead(500); res.end();
      }
    });
    srv.on('error', (err) => {
      if (err.code === 'EADDRINUSE' && attempts < 20) {
        attempts++;
        port++;
        srv.listen(port, '127.0.0.1');
      } else {
        reject(err);
      }
    });
    srv.listen(port, '127.0.0.1', () => {
      server = srv;
      resolve(port);
    });
  });
}

// qa62 بوابة المحرك: Electron 35+ لا يحمّل preload إن احتوى مساره أحرفاً
// غير ASCII (اسم مستخدم ويندوز عربي مثلاً) فيختفي جسر Excel بصمت — ثبت
// بتجربة معزولة (33 يعمل، 35-38 لا). الحل: إن كان المسار غير ASCII نُسخ
// preload باسم عشوائي إلى مجلد ASCII قابل للكتابة (المؤقت، ثم Public، ثم
// ProgramData) ويُستخدم من هناك. المسار العادي ASCII لا يتغير إطلاقاً.
let resolvedPreloadPath = null;
function resolvePreloadPath() {
  if (resolvedPreloadPath) return resolvedPreloadPath;
  const def = path.join(__dirname, 'preload.js');
  resolvedPreloadPath = def;
  if (/^[\x00-\x7F]*$/.test(def)) return def;
  let content;
  try { content = fs.readFileSync(def); } catch (e) { return def; }
  const candidates = [os.tmpdir(), process.env.PUBLIC, process.env.ProgramData,
    process.env.SystemDrive ? process.env.SystemDrive + '\\' : null];
  for (const dir of candidates) {
    if (!dir || !/^[\x00-\x7F]*$/.test(dir)) continue;
    try {
      const tmp = writeTmpExclusive(dir, 'ml-preload-', content);
      const dest = tmp.replace(/\.tmp$/, '.js');
      fs.renameSync(tmp, dest);
      resolvedPreloadPath = dest;
      console.warn('[Master-Leader] preload path is non-ASCII; using ASCII copy: ' + dest);
      return dest;
    } catch (e) { /* جرّب المجلد التالي */ }
  }
  console.warn('[Master-Leader] preload path is non-ASCII and no ASCII folder is writable: ' + def);
  return def;
}

function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    autoHideMenuBar: true,
    title: 'Master-Leader — نظام إدارة المخازن والمبيعات والموردين',
    icon: path.join(__dirname, 'app', 'icon.png'), // packaged via app/**/* (build/ is not in the asar)
    webPreferences: {
      preload: resolvePreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // qa43: الحفظ الفوري يعمل والنافذة مخفية/مصغّرة (لا خنق مؤقتات الخلفية)
      backgroundThrottling: false
    }
  });
  const appOrigin = 'http://127.0.0.1:' + port;
  // qa45: تنقّل خارجي لا يرث جسر Electron أبداً
  const guardNav = (event, url) => {
    if (!url.startsWith(appOrigin + '/') && url !== appOrigin) {
      event.preventDefault();
      if (/^https?:\/\//.test(url)) shell.openExternal(url);
    }
  };
  mainWindow.webContents.on('will-navigate', guardNav);
  mainWindow.webContents.on('will-redirect', guardNav);
  mainWindow.loadURL(appOrigin + '/index.html');
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url) && !url.startsWith('http://127.0.0.1')) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}


// ---- qa63 مرحلة ٢أ: قاعدة SQLite ظلّ (Excel يبقى مصدر الحقيقة) ----
// الخدمة في عامل utilityProcess منفصل خلف IPC ضيق؛ إن تعذّر تشغيل العامل
// (مسار غير ASCII مثلاً) تعمل الخدمة نفسها داخل العملية الرئيسية احتياطاً،
// فلا يتعطل البرنامج ولا يتغير مسار الحفظ الحالي إطلاقاً في هذه المرحلة.
let dbWorker = null;
let dbWorkerSeq = 0;
const dbPending = new Map();
let dbFallbackService = null;
let dbTarget = null; // { dbPath, excelPath, shared }

function resolveDbTarget() {
  const cfg = loadConfig(configPath());
  if (cfg.shared && cfg.sharedPath) {
    // قاعدة SQLite على مجلد شبكي مرفوضة (WAL لا تعمل على SMB): الظلّ محلي
    // في userData باسم مشتق من مسار الملف المشترك حتى لا يختلط بغيره.
    const h = crypto.createHash('sha256').update(String(cfg.sharedPath)).digest('hex').slice(0, 10);
    return { dbPath: path.join(app.getPath('userData'),
      'قاعدة بيانات Master-Leader المشتركة-' + h + '.db'),
      excelPath: cfg.sharedPath, shared: true };
  }
  return { dbPath: dbPathForExcel(excelPath), excelPath, shared: false };
}
function dbCallFallback(method, args) {
  if (!dbFallbackService) {
    const { DbService } = require('./dbService');
    dbFallbackService = new DbService({});
  }
  const svc = dbFallbackService;
  const table = {
    status: () => svc.status(),
    setPaths: a => { svc.setPaths(a.dbPath, a.excelPath); return svc.status(); },
    migrateShadow: a => svc.migrateFromExcel(a.excelPath, { force: !!a.force }),
    migrateStreaming: a => svc.migrateFromExcelStreaming(a.excelPath,
      { force: !!a.force, preserve: !!a.preserve }),
    exportStreaming: a => svc.exportExcelStreaming(a.outPath, a),
    lightPayload: () => svc.lightPayload(),
    reportsSummary: a => svc.reportsSummary(a),
    balancesAt: a => svc.balancesAt(a),
    verify: a => svc.verifyAgainstExcel(a.excelPath),
    integrity: () => svc.integrityCheck(),
    checkpoint: () => svc.checkpoint(),
    queryDocs: a => svc.queryDocs(a),
    getDoc: a => svc.getDoc(a.collection, a.idOrSeq),
    movements: a => svc.queryMovements(a),
    supplierAccounts: a => svc.supplierAccounts(a),
    queryItems: a => svc.queryItems(a),
    findByBarcode: a => svc.findByBarcode(a.code),
    listSuppliers: () => svc.listSuppliers(),
    counters: () => svc.getCounters(),
    settings: () => svc.getSettings(),
    saveChangeSet: a => svc.saveChangeSet(a),
    exportExcel: a => svc.exportExcel(a.outPath, a),
    backup: a => svc.backup(a.outPath),
    restore: a => svc.restore(a.fromPath),
    close: () => { svc.close(); return { ok: true }; }
  };
  if (!table[method]) throw new Error('طريقة قاعدة بيانات غير معروفة: ' + method);
  return table[method](args || {});
}
function ensureDbWorker() {
  if (dbWorker) return dbWorker;
  const worker = utilityProcess.fork(path.join(__dirname, 'dbWorker.js'), [], {
    serviceName: 'Master-Leader DB', stdio: 'pipe'
  });
  dbWorker = worker;
  if (worker.stdout) worker.stdout.on('data', d => process.stdout.write('[db] ' + d));
  if (worker.stderr) worker.stderr.on('data', d => process.stderr.write('[db] ' + d));
  worker.on('message', msg => {
    const pending = dbPending.get(msg && msg.id);
    if (!pending) return;
    dbPending.delete(msg.id);
    clearTimeout(pending.timer);
    if (msg.ok) pending.resolve(msg.result);
    else pending.reject(new Error(msg.error || 'خطأ في خدمة قاعدة البيانات'));
  });
  worker.on('exit', code => {
    if (dbWorker === worker) dbWorker = null;
    const err = new Error('توقف عامل قاعدة البيانات (رمز ' + code + ') — الحفظ الفوري في القاعدة المحلية ما يزال يعمل');
    dbPending.forEach(p => { clearTimeout(p.timer); p.reject(err); });
    dbPending.clear();
  });
  return worker;
}
function dbCall(method, args) {
  // الطرق الطويلة (هجرة/تصدير/تحقق عند أحجام كبيرة) مهلتها واسعة
  const long = ['migrateShadow', 'migrateStreaming', 'exportExcel', 'exportStreaming', 'verify', 'backup', 'restore'].includes(method);
  return new Promise((resolve, reject) => {
    let worker;
    try { worker = ensureDbWorker(); }
    catch (e) {
      try { resolve(dbCallFallback(method, args)); } catch (e2) { reject(e2); }
      return;
    }
    const id = ++dbWorkerSeq;
    const timer = setTimeout(() => {
      dbPending.delete(id);
      reject(new Error('انتهت مهلة خدمة قاعدة البيانات: ' + method));
    }, long ? 30 * 60 * 1000 : 60 * 1000);
    dbPending.set(id, { resolve, reject, timer });
    try { worker.postMessage({ id, method, args: args || {} }); }
    catch (e) {
      dbPending.delete(id); clearTimeout(timer);
      try { resolve(dbCallFallback(method, args)); } catch (e2) { reject(e2); }
    }
  });
}
// ---- qa64: قاعدة SQLite مصدر الحقيقة + مرآة Excel + سجل المشترك ----
// Excel يبقى مرآة كاملة الصيغة (تصدير/استيراد/رجوع)، والحفظ الفوري الحقيقي
// معاملة SQLite. إيقاف القلب للرجوع الفوري: ML_DB_PRIMARY=0 (سلوك qa63).
let dbPrimary = null;
let dbSync = null;
let dbBootstrapPromise = null;
let mirrorTimer = null, mirrorRunning = false, mirrorAgain = false;
let sharedPollTimer = null;
let logSeq = 0;
let lastDbPath = null;
const STANDARD_PAYLOAD_KEYS = ['unitRecords', 'customUnits', 'savedInvoices', 'suppliers',
  'supplierPayments', 'supplyInvoices', 'deletedItemNumbers', 'invoiceSeqCounter',
  'receiptSeqCounter', 'salesReturns', 'returnSeqCounter', 'supplySeqCounter',
  'supplierReturns', 'supplierReturnSeqCounter', 'exchangeDocs', 'exchangeSeqCounter',
  'disposalDocs', 'disposalSeqCounter', 'invoiceDesign', 'decimalPlaces', 'appBranding',
  'exportedAt'];
function dbPrimaryEnabled() { return process.env.ML_DB_PRIMARY !== '0'; }
function deviceId() {
  const d = loadDurableState() || {};
  if (d.deviceId) return d.deviceId;
  const id = 'dev-' + Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
  try { saveDurableState({ deviceId: id }); } catch (e) {}
  return id;
}
function dbEvent(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('db:event', payload);
  }
}
function openDbSync(target) {
  const { DbService } = require('./dbService');
  if (dbSync && dbSync.dbPath === target.dbPath) { dbSync.setPaths(target.dbPath, target.excelPath); return dbSync; }
  if (dbSync) { try { dbSync.close(); } catch (e) {} }
  dbSync = new DbService({ dbPath: target.dbPath, excelPath: target.excelPath });
  dbSync.ensureOpen();
  return dbSync;
}
function closeDbSync() {
  if (dbSync) { try { dbSync.close(); } catch (e) {} dbSync = null; }
}
async function migrateDbFromExcel(target, opts) {
  opts = opts || {};
  closeDbSync();
  dbTarget = target;
  await dbCall('setPaths', target);
  const report = await dbCall('migrateStreaming', {
    excelPath: opts.fromPath || target.excelPath, force: true, preserve: !!opts.preserve
  });
  openDbSync(target);
  return report;
}
function createEmptyDb(target) {
  const svc = openDbSync(target);
  if (!svc.getMeta('payload_keys')) {
    svc.setMeta('payload_keys', JSON.stringify(STANDARD_PAYLOAD_KEYS));
    svc.setMeta('present_lists', JSON.stringify(['savedInvoices', 'supplyInvoices',
      'salesReturns', 'supplierReturns', 'exchangeDocs', 'disposalDocs',
      'supplierPayments', 'suppliers', 'unitRecords', 'customUnits', 'users']));
    svc.setMeta('schema_version', '1');
    svc.setMeta('revision', '0');
  }
  svc.setMeta('db_primary', '1');
  return svc;
}
function mirrorInfo() {
  if (!dbPrimary) return null;
  return { state: dbPrimary.mirrorState, at: dbPrimary.mirrorAt,
    revision: dbPrimary.mirrorRevision, error: dbPrimary.mirrorError || null,
    excelPath: dbPrimary.excelPath };
}
function bootstrapResult(extra) {
  lastDbPath = dbPrimary.dbPath;
  const svc = openDbSync(dbPrimary);
  const light = svc.lightPayload();
  return {
    ok: true, enabled: true, shared: !!dbPrimary.shared,
    excelPath: dbPrimary.excelPath, dbPath: dbPrimary.dbPath,
    revision: svc.revision(), light, counts: light.counts,
    mirror: mirrorInfo(), ...(extra || {})
  };
}
async function ensureDbPrimary(opts) {
  opts = opts || {};
  if (!dbPrimaryEnabled()) return { ok: true, enabled: false };
  if (dbBootstrapPromise && !opts.choice && !opts.force) return dbBootstrapPromise;
  dbBootstrapPromise = (async () => {
    const target = resolveDbTarget();
    const sameTarget = dbPrimary && dbPrimary.dbPath === target.dbPath &&
      dbPrimary.excelPath === target.excelPath;
    if (sameTarget && dbSync && !opts.choice && !opts.force) {
      if (target.shared) await pollSharedLog();
      return bootstrapResult();
    }
    if (!sameTarget) {
      stopSharedPoll();
      closeDbSync();
      dbPrimary = null;
    }
    const excelInfo = readFileInfo(target.excelPath);
    const excelExists = excelInfo.exists && excelInfo.size > 0;
    let dbExists = fs.existsSync(target.dbPath);
    // بذر قاعدة الهدف من قاعدة حالية (ربط ملف فارغ ببيانات الجهاز)
    if (opts.seedIfEmpty && !opts.seedFromDbPath && lastDbPath &&
        lastDbPath !== target.dbPath && fs.existsSync(lastDbPath) &&
        (!excelExists || target.shared)) {
      // ملف هدف فارغ/مشترك جديد: بيانات الجهاز تُبذر ولا تُمسح
      let targetHasData = false;
      if (dbExists) {
        try { const t = openDbSync(target); targetHasData = t.counts().total > 0; closeDbSync(); }
        catch (e) { closeDbSync(); }
      }
      if (!targetHasData) opts.seedFromDbPath = lastDbPath;
    }
    if (opts.seedFromDbPath && opts.seedFromDbPath !== target.dbPath &&
        fs.existsSync(opts.seedFromDbPath)) {
      closeDbSync();
      fs.mkdirSync(path.dirname(target.dbPath), { recursive: true });
      if (dbExists) {
        try { fs.renameSync(target.dbPath, target.dbPath + '.bak'); } catch (e) {}
      }
      fs.copyFileSync(opts.seedFromDbPath, target.dbPath);
      dbExists = true;
    }
    let migrated = null;
    if (target.shared) {
      const { logDirForExcel } = require('./sharedLog');
      target.logDir = logDirForExcel(target.excelPath);
      if (!dbExists) {
        if (excelExists) migrated = await migrateDbFromExcel(target, {});
        else createEmptyDb(target);
      } else openDbSync(target);
      dbPrimary = { ...target, mirrorState: 'idle', mirrorAt: null,
        mirrorHash: null, mirrorRevision: -1, mirrorError: null };
      const svc = openDbSync(target);
      dbPrimary.mirrorHash = svc.getMeta('mirror_excel_hash') || null;
      dbPrimary.mirrorRevision = Number(svc.getMeta('mirror_revision')) || -1;
      dbPrimary.mirrorAt = svc.getMeta('mirror_at') || null;
      svc.markPrimary({});
      await pollSharedLog();
      startSharedPoll();
      if (excelExists && !dbPrimary.mirrorHash) {
        const { hashFileStreaming } = require('./dbService');
        dbPrimary.mirrorHash = await hashFileStreaming(target.excelPath).catch(() => null);
        dbPrimary.mirrorRevision = svc.revision();
      }
      return bootstrapResult({ migrated: !!migrated });
    }
    // محلي
    if (dbExists && !opts.seedFromDbPath) {
      const svc = openDbSync(target);
      const mirrorHash = svc.getMeta('mirror_excel_hash') || null;
      const sourceHash = svc.getMeta('source_excel_hash') || null;
      const mirrorRevision = Number(svc.getMeta('mirror_revision')) || -1;
      const revision = svc.revision();
      if (excelExists) {
        const { hashFileStreaming } = require('./dbService');
        const excelHash = await hashFileStreaming(target.excelPath);
        if (excelHash !== mirrorHash && excelHash !== sourceHash) {
          const dbChanged = revision > mirrorRevision && mirrorRevision >= 0;
          if (opts.choice === 'excel' || !dbChanged) {
            migrated = await migrateDbFromExcel(target, { preserve: true });
          } else if (opts.choice === 'db') {
            const keep = target.excelPath.replace(/\.xlsx$/i, '') +
              ' - نسخة خارجية ' + new Date().toISOString().replace(/[:.]/g, '-') + '.xlsx';
            try { fs.copyFileSync(target.excelPath, keep); } catch (e) {}
            dbPrimary = { ...target, mirrorState: 'pending', mirrorAt: null,
              mirrorHash, mirrorRevision, mirrorError: null };
            openDbSync(target).markPrimary({});
            scheduleMirror(100);
            return bootstrapResult({ externalKept: keep });
          } else {
            dbPrimary = { ...target, mirrorState: 'conflict', mirrorAt: null,
              mirrorHash, mirrorRevision, mirrorError: null, conflict: true };
            return { ok: true, enabled: true, conflict: true, shared: false,
              excelPath: target.excelPath, dbPath: target.dbPath,
              counts: svc.counts(), revision, mirror: mirrorInfo() };
          }
        }
      }
    } else if (excelExists && opts.choice !== 'db') {
      migrated = await migrateDbFromExcel(target, { preserve: true });
    } else {
      createEmptyDb(target);
    }
    const svc = openDbSync(target);
    dbPrimary = { ...target, mirrorState: 'idle',
      mirrorAt: svc.getMeta('mirror_at') || null,
      mirrorHash: svc.getMeta('mirror_excel_hash') || svc.getMeta('source_excel_hash') || null,
      mirrorRevision: Number(svc.getMeta('mirror_revision')) || svc.revision(),
      mirrorError: null };
    if (migrated) {
      dbPrimary.mirrorHash = migrated.source && migrated.source.hash;
      dbPrimary.mirrorRevision = svc.revision();
      dbPrimary.mirrorAt = new Date().toISOString();
    }
    svc.markPrimary({ mirrorHash: dbPrimary.mirrorHash,
      mirrorRevision: dbPrimary.mirrorRevision, mirrorAt: dbPrimary.mirrorAt });
    if (!excelExists) scheduleMirror(100);
    else if (svc.revision() > dbPrimary.mirrorRevision) scheduleMirror(1500);
    return bootstrapResult({ migrated: !!migrated,
      visibleEdits: migrated ? migrated.visibleEdits : [] });
  })();
  try { return await dbBootstrapPromise; }
  finally { dbBootstrapPromise = null; }
}
function scheduleMirror(delayMs) {
  if (!dbPrimary) return;
  dbPrimary.mirrorState = 'pending';
  clearTimeout(mirrorTimer);
  mirrorTimer = setTimeout(() => { runMirror().catch(() => {}); },
    delayMs === undefined ? (dbPrimary.shared ? 15000 : 1500) : delayMs);
}
async function rotateExcelBackupsStreaming(filePath) {
  const copyTo = async (src, dst) => {
    if (!fs.existsSync(src)) return;
    const tmp = dst + '.tmp-' + process.pid + '-' + crypto.randomBytes(4).toString('hex');
    await fs.promises.copyFile(src, tmp);
    fs.renameSync(tmp, dst);
  };
  try { await copyTo(filePath + '.bak2', filePath + '.bak3'); } catch (e) {}
  try { await copyTo(filePath + '.bak', filePath + '.bak2'); } catch (e) {}
  try { await copyTo(filePath, filePath + '.bak'); } catch (e) {}
}
async function runMirror() {
  if (!dbPrimary) return { ok: false, error: 'لا قاعدة مفعّلة' };
  if (mirrorRunning) { mirrorAgain = true; return { ok: true, queued: true }; }
  mirrorRunning = true;
  const target = dbPrimary;
  try {
    target.mirrorState = 'running';
    dbEvent({ type: 'mirror', mirror: mirrorInfo() });
    const svc = openDbSync(target);
    const revisionAtStart = svc.revision();
    const dir = path.dirname(target.excelPath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = path.join(dir, '.ml-mirror-' + process.pid + '-' +
      crypto.randomBytes(6).toString('hex') + '.xlsx');
    dbTarget = target;
    await dbCall('setPaths', target);
    const exp = await dbCall('exportStreaming', {
      outPath: tmpPath, noRename: true, includeUsers: !!target.shared,
      exportedAt: new Date().toISOString()
    });
    const tmpFile = exp.path;
    let hash;
    if (target.shared) {
      const { writeSharedFile } = require('./sharedFile');
      const w = await writeSharedFile(target.excelPath, tmpFile, target.mirrorHash);
      if (w.conflict) {
        try { fs.unlinkSync(tmpFile); } catch (e) {}
        target.mirrorState = 'conflict';
        target.mirrorError = 'تغيّر ملف Excel المشترك خارجياً — لم تُكتب اللقطة فوقه';
        dbEvent({ type: 'mirror-conflict', hash: w.hash, mirror: mirrorInfo() });
        return { ok: false, conflict: true, hash: w.hash };
      }
      hash = w.hash;
      try {
        const { writeSnapshotMarker } = require('./sharedLog');
        writeSnapshotMarker(target.logDir, {
          at: new Date().toISOString(), deviceId: deviceId(),
          excelHash: hash, revision: revisionAtStart
        });
      } catch (e) {}
    } else {
      await rotateExcelBackupsStreaming(target.excelPath);
      fs.renameSync(tmpFile, target.excelPath);
      const { hashFileStreaming } = require('./dbService');
      hash = await hashFileStreaming(target.excelPath);
      lastOwnHash = hash;
      rememberState(target.excelPath);
    }
    target.mirrorHash = hash;
    target.mirrorRevision = revisionAtStart;
    target.mirrorAt = new Date().toISOString();
    target.mirrorState = svc.revision() > revisionAtStart ? 'pending' : 'idle';
    target.mirrorError = null;
    svc.markPrimary({ mirrorHash: hash, mirrorRevision: revisionAtStart,
      mirrorAt: target.mirrorAt });
    dbEvent({ type: 'mirror', mirror: mirrorInfo() });
    return { ok: true, hash, revision: revisionAtStart, at: target.mirrorAt };
  } catch (e) {
    target.mirrorState = 'error';
    target.mirrorError = String(e && e.message || e);
    dbEvent({ type: 'mirror', mirror: mirrorInfo() });
    return { ok: false, error: target.mirrorError };
  } finally {
    mirrorRunning = false;
    if (mirrorAgain) { mirrorAgain = false; scheduleMirror(500); }
    else if (dbPrimary && dbPrimary.mirrorState === 'pending') scheduleMirror(1500);
  }
}
// ---- سجل المشترك ----
function pendingEntriesPath() {
  return path.join(app.getPath('userData'), 'ml-pending-shared-entries.json');
}
function queueSharedEntry(entry) {
  let list = [];
  try { list = JSON.parse(fs.readFileSync(pendingEntriesPath(), 'utf8')); } catch (e) {}
  list.push(entry);
  fs.writeFileSync(pendingEntriesPath(), JSON.stringify(list), 'utf8');
}
async function flushQueuedEntries() {
  if (!dbPrimary || !dbPrimary.shared) return;
  let list = [];
  try { list = JSON.parse(fs.readFileSync(pendingEntriesPath(), 'utf8')); } catch (e) { return; }
  if (!list.length) return;
  const { appendEntry } = require('./sharedLog');
  const rest = [];
  for (const entry of list) {
    try { appendEntry(dbPrimary.logDir, entry); }
    catch (e) { rest.push(entry); }
  }
  try { fs.writeFileSync(pendingEntriesPath(), JSON.stringify(rest), 'utf8'); } catch (e) {}
}
async function pollSharedLog() {
  if (!dbPrimary || !dbPrimary.shared) return { applied: 0 };
  await flushQueuedEntries();
  const svc = openDbSync(dbPrimary);
  const { pendingEntries } = require('./sharedLog');
  let pending;
  try { pending = pendingEntries(dbPrimary.logDir, svc.appliedEntryIds()); }
  catch (e) {
    dbEvent({ type: 'shared-error', error: String(e && e.message || e) });
    return { applied: 0, error: String(e && e.message || e) };
  }
  const notices = [];
  let applied = 0;
  for (const item of pending) {
    if (item.entry.deviceId === deviceId()) { svc.markEntryApplied(item.entry.id); continue; }
    const res = svc.applySharedEntry(item.entry);
    if (!res.skipped) applied++;
    (res.notices || []).forEach(n => notices.push(n));
  }
  if (applied) {
    scheduleMirror(15000);
    dbEvent({ type: 'shared-applied', applied, notices, revision: svc.revision() });
  }
  return { applied, notices };
}
function startSharedPoll() {
  stopSharedPoll();
  sharedPollTimer = setInterval(() => { pollSharedLog().catch(() => {}); }, 1500);
  if (sharedPollTimer.unref) sharedPollTimer.unref();
}
function stopSharedPoll() {
  if (sharedPollTimer) { clearInterval(sharedPollTimer); sharedPollTimer = null; }
}
// حفظ مجموعة تغييرات من الواجهة: معاملة فورية + سجل مشترك + جدولة مرآة
function dbSaveChangeSet(change) {
  if (!dbPrimary) throw new Error('قاعدة البيانات غير مفعّلة بعد');
  const svc = openDbSync(dbPrimary);
  // استبدال كامل لمجموعة سندات (استيراد): ما في القاعدة وليس في القائمة
  // الجديدة يُحذف صراحة، فيصل الحذف لسجل المشترك بأساسه كأي حذف
  if (Array.isArray(change.replace) && change.replace.length) {
    change.deletes = change.deletes || {};
    change.replace.forEach(collection => {
      const keep = new Set((change.upserts[collection] || [])
        .map(rec => rec && rec.id !== undefined && rec.id !== null ? String(rec.id) : null)
        .filter(Boolean));
      const gone = svc.listDocIds(collection).filter(id => !keep.has(id));
      if (gone.length) {
        change.deletes[collection] = [...new Set([...(change.deletes[collection] || []), ...gone])];
      }
    });
    delete change.replace;
  }
  let entry = null;
  if (dbPrimary.shared) {
    const upserts = {}, deletes = {};
    Object.keys(change.upserts || {}).forEach(collection => {
      upserts[collection] = (change.upserts[collection] || []).map(rec => {
        const idKey = collection === 'users' ? rec.username
          : collection === 'customUnits' ? rec.k : rec.id;
        return { base: idKey !== undefined && idKey !== null && idKey !== ''
          ? svc.getRecord(collection, idKey) : null, new: rec };
      });
    });
    Object.keys(change.deletes || {}).forEach(collection => {
      deletes[collection] = (change.deletes[collection] || []).map(id =>
        ({ id, base: svc.getRecord(collection, id) }));
    });
    entry = {
      id: deviceId() + '-' + Date.now().toString(36) + '-' +
        crypto.randomBytes(4).toString('hex'),
      deviceId: deviceId(), seq: ++logSeq, at: new Date().toISOString(),
      baseRevision: svc.revision(), upserts, deletes,
      counters: change.counters || {}, baseCounters: svc.getCounters(),
      settings: change.settings || {}
    };
  }
  const res = svc.saveChangeSet(change);
  if (entry) {
    try {
      const { appendEntry } = require('./sharedLog');
      appendEntry(dbPrimary.logDir, entry);
      svc.markEntryApplied(entry.id);
    } catch (e) {
      queueSharedEntry(entry);
      svc.markEntryApplied(entry.id);
      dbEvent({ type: 'shared-error',
        error: 'حُفظ في قاعدة هذا الجهاز وتعذّر كتابة سجل المشترك الآن — ستُعاد المحاولة: ' +
          String(e && e.message || e) });
    }
  }
  scheduleMirror();
  return { ...res, mirror: mirrorInfo() };
}
function handleDbSync(req) {
  try {
    if (!dbPrimary) return { ok: false, error: 'قاعدة البيانات غير مفعّلة بعد' };
    const svc = openDbSync(dbPrimary);
    const a = (req && req.args) || {};
    const table = {
      getDocsRange: () => svc.getDocsRange(a.collection, a.offset, a.limit),
      getDoc: () => svc.getDoc(a.collection, a.idOrSeq),
      getRecord: () => svc.getRecord(a.collection, a.id),
      queryDocs: () => svc.queryDocs(a),
      saleReturnExcess: () => svc.saleReturnExcess(a),
      docDates: () => svc.docDates(a),
      supplierAccounts: () => svc.supplierAccounts(a),
      movements: () => svc.queryMovements(a),
      queryItems: () => svc.queryItems(a),
      findByBarcode: () => svc.findByBarcode(a.code),
      reportsSummary: () => svc.reportsSummary(a),
      balancesAt: () => svc.balancesAt(a),
      counts: () => svc.counts(),
      status: () => ({ ...svc.status(), primary: true, shared: !!dbPrimary.shared,
        mirror: mirrorInfo() }),
      saveChangeSet: () => dbSaveChangeSet(a)
    };
    if (!table[req.method]) return { ok: false, error: 'طريقة غير معروفة: ' + req.method };
    return { ok: true, result: table[req.method]() };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
}
function resetDbPrimaryForNewTarget() {
  const target = resolveDbTarget();
  if (dbPrimary && (dbPrimary.dbPath !== target.dbPath ||
      dbPrimary.excelPath !== target.excelPath)) {
    stopSharedPoll();
    closeDbSync();
    dbPrimary = null;
    dbTarget = target;
  }
}
function scheduleShadowMigration(reason) {
  resetDbPrimaryForNewTarget();
  // qa64: القلب مفعّل — الإقلاع/الربط يجهّز القاعدة مصدرَ حقيقة في الخلفية،
  // والواجهة تنتظر db:bootstrap نفسه فلا سباق بينهما.
  if (!dbPrimaryEnabled()) return;
  ensureDbPrimary({}).then(r => {
    if (r && r.enabled) console.log('[Master-Leader] قاعدة SQLite مصدر الحقيقة (' +
      reason + '): ' + r.dbPath);
  }).catch(e => console.warn('[Master-Leader] تعذّر تفعيل قاعدة SQLite (' + reason +
    '): ' + String(e && e.message || e) + ' — الواجهة ستُعلم وتعمل على Excel'));
}
function registerDbIpc() {
  const senderOk = event => mainWindow && event.sender === mainWindow.webContents;
  ipcMain.on('db:query-sync', (event, req) => {
    event.returnValue = senderOk(event) ? handleDbSync(req || {})
      : { ok: false, error: 'طلب قاعدة بيانات من مصدر غير معروف' };
  });
  ipcMain.handle('db:bootstrap', async (event, args) => {
    if (!senderOk(event)) return { ok: false, error: 'طلب من مصدر غير معروف' };
    try { return await ensureDbPrimary(args || {}); }
    catch (e) {
      return { ok: false, enabled: false, error: String(e && e.message || e) };
    }
  });
  ipcMain.handle('db:mirror-now', async event => {
    if (!senderOk(event)) return { ok: false, error: 'طلب من مصدر غير معروف' };
    clearTimeout(mirrorTimer);
    return runMirror();
  });
  ipcMain.handle('db:export-dialog', async (event, args) => {
    if (!senderOk(event)) return { ok: false, error: 'طلب من مصدر غير معروف' };
    try {
      if (!dbPrimary) await ensureDbPrimary({});
      const filename = String((args && args.filename) || 'بيانات_المخزون_والمبيعات.xlsx')
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_');
      const picked = await dialog.showSaveDialog(mainWindow, {
        title: 'تصدير ملف Excel', defaultPath: filename,
        filters: [{ name: 'Excel Workbook', extensions: ['xlsx'] }]
      });
      if (picked.canceled || !picked.filePath) return { ok: true, canceled: true };
      dbTarget = dbPrimary;
      await dbCall('setPaths', dbPrimary);
      const res = await dbCall('exportStreaming', {
        outPath: picked.filePath, includeUsers: false,
        exportedAt: new Date().toISOString()
      });
      return { ok: true, canceled: false, path: picked.filePath, size: res.size,
        filename: path.basename(picked.filePath) };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });
  ipcMain.handle('db:import-inspect', async (event, bytes) => {
    if (!senderOk(event)) return { ok: false, error: 'طلب من مصدر غير معروف' };
    try {
      const buf = bufferFromIpc(bytes);
      if (!buf) throw new Error('بيانات فارغة');
      const tmp = path.join(app.getPath('userData'),
        'ml-import-' + crypto.randomBytes(6).toString('hex') + '.xlsx');
      fs.writeFileSync(tmp, buf);
      const dbExcel = require('./dbExcel');
      const counts = {};
      let total = 0;
      const info = await dbExcel.streamSystemPayload(tmp, (key, value) => {
        if (Array.isArray(value)) { counts[key] = value.length; total += value.length; }
        else counts[key] = typeof value;
      });
      return { ok: true, tempPath: tmp, counts, total, sheetNames: info.sheetNames,
        missingSheets: dbExcel.SHEET_NAMES.filter(s => !info.sheetNames.includes(s)) };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });
  ipcMain.handle('db:import-apply', async (event, args) => {
    if (!senderOk(event)) return { ok: false, error: 'طلب من مصدر غير معروف' };
    try {
      if (!dbPrimary) await ensureDbPrimary({});
      const target = { dbPath: dbPrimary.dbPath, excelPath: dbPrimary.excelPath,
        shared: dbPrimary.shared, logDir: dbPrimary.logDir };
      const report = await migrateDbFromExcel(target,
        { fromPath: args.tempPath, preserve: true });
      dbPrimary = { ...target, mirrorState: 'pending', mirrorAt: null,
        mirrorHash: dbPrimary.mirrorHash, mirrorRevision: -1, mirrorError: null };
      openDbSync(target).markPrimary({});
      try { fs.unlinkSync(args.tempPath); } catch (e) {}
      scheduleMirror(100);
      return bootstrapResult({ imported: true, visibleEdits: report.visibleEdits });
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });
  // توافق qa63: استعلامات/أوامر عبر العامل تبقى متاحة
  const wrap = method => async (event, args) => {
    if (!senderOk(event)) return { ok: false, error: 'طلب قاعدة بيانات من مصدر غير معروف' };
    try {
      if (!dbTarget) dbTarget = resolveDbTarget();
      await dbCall('setPaths', dbTarget);
      const result = await dbCall(method, args || {});
      return { ok: true, result };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  };
  ipcMain.handle('db:status', wrap('status'));
  ipcMain.handle('db:migrate-shadow', async (event, args) => {
    if (!senderOk(event)) return { ok: false, error: 'طلب قاعدة بيانات من مصدر غير معروف' };
    try {
      dbTarget = resolveDbTarget();
      await dbCall('setPaths', dbTarget);
      const result = await dbCall('migrateStreaming',
        { excelPath: dbTarget.excelPath, force: !!(args && args.force) });
      return { ok: true, result };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });
  ipcMain.handle('db:verify', wrap('verify'));
  ipcMain.handle('db:integrity', wrap('integrity'));
  ipcMain.handle('db:query-docs', wrap('queryDocs'));
  ipcMain.handle('db:get-doc', wrap('getDoc'));
  ipcMain.handle('db:movements', wrap('movements'));
  ipcMain.handle('db:supplier-accounts', wrap('supplierAccounts'));
  ipcMain.handle('db:query-items', wrap('queryItems'));
  ipcMain.handle('db:find-barcode', wrap('findByBarcode'));
  ipcMain.handle('db:save-changeset', wrap('saveChangeSet'));
  ipcMain.handle('db:export-excel', wrap('exportExcel'));
  ipcMain.handle('db:backup', wrap('backup'));
  ipcMain.handle('db:restore', wrap('restore'));
}


// ---- IPC: Excel bridge ----
// Link flow (QA M1 — cancel must really cancel):
//   1. excel:choose      dialog only. Returns the candidate path + its info
//                        with pending:true. NOTHING is persisted, excelPath
//                        and the watcher stay on the previously confirmed
//                        file. The candidate is remembered as pending.
//   2. excel:read        while a candidate is pending, reads the CANDIDATE
//                        (so the renderer can inspect it before deciding);
//                        otherwise reads the confirmed file. Reply carries
//                        pending:true/false so the renderer can tell.
//   3a. excel:confirm-link  renderer accepted: NOW persist config.json,
//                        switch excelPath + watcher to the candidate.
//   3b. excel:cancel-link   renderer cancelled: drop the candidate; config,
//                        excelPath and watcher are untouched, so reopening
//                        loads the old file and no save writes to the
//                        cancelled one.
//   excel:write ALWAYS writes to the confirmed file only. A write that
//   arrives while a candidate is still pending (renderer saved without
//   confirming, or saved after cancelling without calling cancel-link)
//   discards the pending candidate and writes to the confirmed file —
//   an unconfirmed/cancelled file is never written.
function registerSharedIpc() {
  ipcMain.handle('shared:info', async () => ({ ok: true, shared: !!loadConfig(configPath()).shared, path: excelPath }));
  // qa43: الاختيار مرشّح معلّق فقط — لا حفظ في config ولا تبديل للمشاركة
  // الحالية قبل تأكيد الواجهة (shared:confirm)، والإلغاء يبقي كل شيء كما هو.
  ipcMain.handle('shared:choose', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'اختر ملف Excel المشترك على الشبكة',
      properties: ['openFile'],
      filters: [{ name: 'Excel Workbook', extensions: ['xlsx'] }]
    });
    if (result.canceled || !result.filePaths[0]) return { ok: false, canceled: true };
    pendingSharedPath = result.filePaths[0];
    return { ok: true, pending: true, path: pendingSharedPath, previousPath: excelPath };
  });
  ipcMain.handle('shared:confirm', async (_event, requestedPath) => {
    // qa45: لا تأكيد إلا لمسار جاء من حوار اختيار فعلي
    const target = pendingSharedPath || null;
    if (!target) return { ok: false, error: 'لا يوجد ملف مشترك مختار بانتظار التأكيد' };
    if (requestedPath && requestedPath !== pendingSharedPath)
      return { ok: false, error: 'مسار التأكيد لا يطابق الملف المختار' };
    if (path.extname(target).toLowerCase() !== '.xlsx')
      return { ok: false, error: 'الملف المشترك يجب أن يكون Excel (.xlsx)' };
    const cfg = loadConfig(configPath());
    cfg.shared = true;
    cfg.sharedPath = target;
    saveConfig(configPath(), cfg);
    excelPath = target;
    pendingSharedPath = null;
    pendingExcelPath = null;
    excelPathInfo = { source: 'shared' };
    rememberState(excelPath);
    startWatcher();
    scheduleShadowMigration('تأكيد ملف مشترك');
    return { ok: true, path: excelPath };
  });
  ipcMain.handle('shared:cancel', async () => {
    const cancelledPath = pendingSharedPath;
    pendingSharedPath = null;
    return { ok: true, canceled: true, cancelledPath, path: excelPath,
      shared: !!loadConfig(configPath()).shared };
  });
  ipcMain.handle('shared:off', async () => {
    pendingSharedPath = null;
    const cfg = loadConfig(configPath());
    cfg.shared = false;
    saveConfig(configPath(), cfg);
    excelPath = computeExcelPath();
    rememberState(excelPath);
    startWatcher();
    scheduleShadowMigration('إيقاف الملف المشترك');
    return { ok: true, path: excelPath };
  });
  ipcMain.handle('shared:read', async () => {
    try {
      // أثناء انتظار التأكيد تُقرأ نسخة المرشّح للفحص فقط، بلا تبديل
      const target = pendingSharedPath || excelPath;
      const r = await readShared(target);
      if (!pendingSharedPath) {
        lastOwnHash = r.hash;
        lastKnownMtimeMs = readFileInfo(excelPath).mtimeMs;
      }
      return { ok: true, path: target, pending: !!pendingSharedPath, ...r };
    } catch (e) {
      // qa47: تلف الملف نفسه يُميَّز عن انقطاع الشبكة فتقف الواجهة ببانر مخرج
      return { ok: false, error: String(e && e.message || e),
        corrupt: !!(e && (e.corrupt || e.code === 'SHARED_CORRUPT')),
        noRetry: !!(e && (e.noRetry || e.corrupt || e.code === 'SHARED_CORRUPT')) };
    }
  });
  ipcMain.handle('shared:write', async (_event, bytes, expectedHash) => {
    try {
      if (pendingSharedPath) throw new Error('اختيار الملف المشترك بانتظار التأكيد — لم يُكتب شيء');
      if (dbPrimary && dbPrimary.shared) throw new Error('المزامنة بسجل التغييرات واللقطة تُكتب تلقائياً');
      const buf = bufferFromIpc(bytes); // qa62: بايتات خام (base64 توافقاً فقط)
      if (!buf) throw new Error('بيانات فارغة: لم تصل أي بيانات Excel — لم يُكتب شيء في الملف المشترك');
      const r = await writeShared(excelPath, buf, expectedHash);
      if (!r.conflict) { lastOwnHash = r.hash; lastKnownMtimeMs = readFileInfo(excelPath).mtimeMs; }
      return { ok: true, ...r };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });
}

function registerIpc() {
  registerStateIpc();
  registerSharedIpc();
  
// تصدير Access حقيقي عبر محرك ACE على ويندوز + تحقق بقراءة راجعة قبل النجاح.
ipcMain.handle('export:save-access', async (event, payload) => {
  try {
    if (!mainWindow || event.sender !== mainWindow.webContents) {
      return { ok: false, canceled: false, error: 'طلب حفظ من مصدر غير معروف' };
    }
    const filename = String((payload && payload.filename) || 'بيانات_التطبيق.accdb')
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_');
    const picked = await dialog.showSaveDialog(mainWindow, {
      title: 'حفظ ملف Access', defaultPath: filename,
      filters: [{ name: 'Microsoft Access', extensions: ['accdb'] }]
    });
    if (picked.canceled || !picked.filePath) return { ok: true, canceled: true, filename };
    const tmpDir = app.getPath('temp');
    // qa45: سكربت مؤقت باسم عشوائي حصري لا متوقع يُستبدل سباقاً
    const scriptSeed = writeTmpExclusive(tmpDir, 'ml-accessExport-',
      fs.readFileSync(path.join(__dirname, 'accessExport.ps1')));
    const scriptPath = scriptSeed.replace(/\.tmp$/, '.ps1');
    fs.renameSync(scriptSeed, scriptPath);
    let res;
    try {
      res = await buildAccessFile({ payload, targetPath: picked.filePath, scriptPath, tmpDir });
    } finally { try { fs.unlinkSync(scriptPath); } catch (e) {} }
    return { ok: true, canceled: false, filename: path.basename(picked.filePath), path: picked.filePath, size: res.size };
  } catch (e) {
    return { ok: false, canceled: false, error: String(e && e.message || e) };
  }
});

// الطباعة كما في تطبيق المواعيد: PDF مؤقت يُفتح في عارض PDF الافتراضي/المتصفح
ipcMain.handle('print:open-pdf', async (event, payload) => {
  try {
    if (!mainWindow || event.sender !== mainWindow.webContents) return { ok: false, error: 'طلب من مصدر غير معروف' };
    // qa43: كاشير بمقاس الرول نفسه (80/58 × طول الفاتورة) ومن أعلى الصفحة
    const rollW = payload && Number(payload.rollWidthMm);
    const rollH = payload && Number(payload.rollHeightMm);
    const isRoll = (rollW === 80 || rollW === 58) && rollH > 0;
    const buf = await mainWindow.webContents.printToPDF(isRoll ? {
      printBackground: true, preferCSSPageSize: false,
      pageSize: { width: rollW / 25.4, height: Math.min(5000, Math.max(40, rollH)) / 25.4 }, // qa64: printToPDF يقيس بالبوصة لا الميكرون
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      landscape: false
    } : {
      printBackground: true, preferCSSPageSize: true,
      pageSize: 'A4', landscape: !!(payload && payload.landscape)
    });
    const pdfSeed = writeTmpExclusive(app.getPath('temp'), 'Master-Leader_', buf);
    const file = pdfSeed.replace(/\.tmp$/, '.pdf');
    fs.renameSync(pdfSeed, file);
    const err = await shell.openPath(file);
    return err ? { ok: false, error: err } : { ok: true, path: file };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
});

ipcMain.handle('excel:info', async () => {
    try {
      const info = readFileInfo(excelPath);
      return { ok: true, ...info, ...pathFlags() };
    } catch (e) {
      return { ok: false, error: String(e && e.message || e), path: excelPath, ...pathFlags() };
    }
  });

  ipcMain.handle('excel:read', async () => {
    try {
      const target = pendingExcelPath || excelPath;
      const res = readFileBytes(target);
      if (!pendingExcelPath && res.hash) { lastOwnHash = res.hash; lastKnownMtimeMs = res.mtimeMs; }
      return { ok: true, ...res, pending: !!pendingExcelPath, confirmedPath: excelPath, ...pathFlags() };
    } catch (e) {
      return { ok: false, error: String(e && e.message || e), path: pendingExcelPath || excelPath, pending: !!pendingExcelPath, confirmedPath: excelPath, ...pathFlags() };
    }
  });

  ipcMain.handle('excel:write', async (_event, bytes, expectedHash) => {
    try {
      // الملف المشترك لا يُكتب إلا عبر القفل وفحص البصمة
      if (loadConfig(configPath()).shared) throw new Error('الملف مشترك: الكتابة عبر المزامنة فقط');
      if (dbPrimary && !dbPrimary.shared) throw new Error('الحفظ في قاعدة البيانات والمرآة تُكتب تلقائياً');
      const buf = bufferFromIpc(bytes); // qa62: بايتات خام (base64 توافقاً فقط)
      if (!buf) {
        throw new Error('بيانات فارغة: لم تصل أي بيانات Excel — لم يُكتب شيء في ملف Excel');
      }
      const valid = validateXlsxBuffer(buf);
      if (!valid.ok) throw new Error(valid.error);
      if (pendingExcelPath) {
        console.warn('[Master-Leader] Discarding unconfirmed Excel link candidate on write: ' + pendingExcelPath);
        pendingExcelPath = null;
      }
      // qa38: تعديل خارجي وصل بعد قراءتنا الأخيرة لا يُكتب فوقه بصمت
      if (expectedHash) {
        let curHash = null;
        try { const cur = fs.readFileSync(excelPath); curHash = cur.length ? hashBuffer(cur) : null; } catch (e) { curHash = null; }
        if (curHash !== (expectedHash || null)) {
          return { ok: false, conflict: true, hash: curHash,
            error: 'تغيّر ملف Excel خارجياً بعد آخر قراءة — لم يُكتب فوقه', path: excelPath, ...pathFlags() };
        }
      }
      const res = atomicWriteFile(excelPath, buf);
      lastOwnHash = res.hash;
      lastKnownMtimeMs = res.mtimeMs;
      return { ok: true, ...res, ...pathFlags() };
    } catch (e) {
      return { ok: false, error: String(e && e.message || e), path: excelPath, ...pathFlags() };
    }
  });

  ipcMain.handle('excel:choose', async () => {
    try {
      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'اختيار / إنشاء ملف Excel للبيانات',
        defaultPath: excelPath,
        filters: [{ name: 'Excel Workbook', extensions: ['xlsx'] }]
      });
      if (result.canceled || !result.filePath) {
        pendingExcelPath = null;
        return { ok: true, canceled: true, path: excelPath, ...pathFlags() };
      }
      // Do NOT persist or switch yet — wait for excel:confirm-link.
      pendingExcelPath = result.filePath;
      const info = readFileInfo(pendingExcelPath);
      return {
        ok: true, canceled: false, pending: true,
        previousPath: excelPath, confirmedPath: excelPath,
        ...info, ...pathFlags()
      };
    } catch (e) {
      return { ok: false, error: String(e && e.message || e) };
    }
  });

  ipcMain.handle('excel:confirm-link', async (_event, requestedPath) => {
    try {
      const target = pendingExcelPath || null;
      if (!target) return { ok: false, error: 'لا يوجد ملف Excel مختار بانتظار التأكيد', path: excelPath, ...pathFlags() };
      if (requestedPath && requestedPath !== pendingExcelPath) {
        return { ok: false, error: 'مسار التأكيد لا يطابق الملف المختار', path: excelPath, ...pathFlags() };
      }
      const v = validateConfiguredPath(target);
      if (!v.ok) {
        pendingExcelPath = null;
        return { ok: false, error: 'مسار ملف Excel غير صالح (' + v.reason + '): ' + target, path: excelPath, ...pathFlags() };
      }
      excelPath = target;
      pendingExcelPath = null;
      const cfg = loadConfig(configPath());
      cfg.excelPath = excelPath;
      cfg.shared = false;
      saveConfig(configPath(), cfg);
      excelPathInfo = {
        source: 'configured', configuredPath: excelPath,
        configuredRejected: false, configuredRejectReason: null,
        fallbackUsed: false, fallbackWritable: null,
        rescuedFromBesideExe: false, staleFallbackWarning: false,
        besideExePath: null, fallbackPath: null
      };
      rememberState(excelPath);
      startWatcher();
      scheduleShadowMigration('ربط ملف Excel');
      const info = readFileInfo(excelPath);
      return { ok: true, canceled: false, pending: false, confirmedPath: excelPath, ...info, ...pathFlags() };
    } catch (e) {
      return { ok: false, error: String(e && e.message || e), path: excelPath, ...pathFlags() };
    }
  });

  ipcMain.handle('excel:cancel-link', async () => {
    const cancelledPath = pendingExcelPath;
    pendingExcelPath = null;
    const info = readFileInfo(excelPath);
    return { ok: true, canceled: true, pending: false, cancelledPath, confirmedPath: excelPath, ...info, ...pathFlags() };
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    excelPath = computeExcelPath();
    // qa62 مرحلة ٠: تنظيف مؤقتاتنا اليتيمة الأقدم من 24 ساعة (لا يعطّل الإقلاع)
    try {
      cleanupOrphanTmp(app.getPath('userData'));
      cleanupOrphanTmp(path.dirname(excelPath));
      cleanupOrphanTmp(app.getPath('temp'));
    } catch (e) { /* التنظيف تجميلي */ }
    rememberState(excelPath);
    registerIpc();
    registerDbIpc();
    startWatcher();
    scheduleShadowMigration('إقلاع');
    const port = await startServer();
    createWindow(port);
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow(port);
    });
  }).catch((err) => {
    dialog.showErrorBox('Master-Leader', 'تعذّر بدء التطبيق: ' + String(err && err.message || err));
    app.quit();
  });

  let quittingAfterMirror = false;
  app.on('before-quit', event => {
    if (quittingAfterMirror || !dbPrimary) return;
    const svc = dbSync;
    const needsMirror = dbPrimary.mirrorState === 'pending' ||
      dbPrimary.mirrorState === 'error' ||
      (svc && svc.revision() > dbPrimary.mirrorRevision);
    if (!needsMirror && !mirrorRunning) {
      try { if (svc) svc.checkpoint(); } catch (e) {}
      return;
    }
    event.preventDefault();
    clearTimeout(mirrorTimer);
    Promise.race([
      (async () => { while (mirrorRunning) await new Promise(r => setTimeout(r, 200));
        await runMirror(); })(),
      new Promise(r => setTimeout(r, 180000))
    ]).catch(() => {}).finally(() => {
      try { if (dbSync) dbSync.checkpoint(); } catch (e) {}
      quittingAfterMirror = true;
      app.quit();
    });
  });
  app.on('window-all-closed', () => {
    stopSharedPoll();
    try { dbCall('close', {}).catch(() => {}); } catch (e) {}
    if (dbWorker) { try { dbWorker.kill(); } catch (e) {} dbWorker = null; }
    stopWatcher();
    if (server) server.close();
    if (process.platform !== 'darwin') app.quit();
  });
}
