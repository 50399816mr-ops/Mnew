'use strict';
// Pure file-IO helpers for the EXE shell — no Electron imports, unit-testable in Node.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const DEFAULT_EXCEL_NAME = 'بيانات_المخزون_والمبيعات.xlsx';

function hashBuffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

// qa45: ملف مؤقت باسم عشوائي وفتح حصري wx — لا اتباع symlink مزروع
function writeTmpExclusive(dir, prefix, buffer) {
  fs.mkdirSync(dir, { recursive: true });
  for (let attempt = 0; attempt < 20; attempt++) {
    const tmp = path.join(dir, prefix + crypto.randomBytes(12).toString('hex') + '.tmp');
    let fd;
    try { fd = fs.openSync(tmp, 'wx'); }
    catch (e) { if (e.code === 'EEXIST') continue; throw e; }
    try {
      fs.writeFileSync(fd, buffer);
      fs.fsyncSync(fd);
      fs.closeSync(fd);
      return tmp;
    } catch (e) {
      try { fs.closeSync(fd); } catch (e2) {}
      try { fs.unlinkSync(tmp); } catch (e2) {}
      throw e;
    }
  }
  throw new Error('تعذّر إنشاء ملف مؤقت آمن.');
}

// qa45: نسخة .bak سليمة من الأصل الحالي قبل لمسه أبداً (مع تدوير الأجيال)
function backupBeforeReplace(filePath, previous) {
  if (!previous || !previous.length) return false;
  rotateBackups(filePath);
  const tmpBak = writeTmpExclusive(path.dirname(filePath), '.bak-', previous);
  try { fs.renameSync(tmpBak, filePath + '.bak'); }
  catch (e) { try { fs.unlinkSync(tmpBak); } catch (e2) {} throw e; }
  return true;
}

// Is a directory actually writable? Probe with a temp file (Windows ACLs can
// make accessSync lie, e.g. Program Files for a standard user).
function isWritableDir(dir) {
  try {
    const probe = writeTmpExclusive(dir, '.ml-write-probe-', Buffer.from('x'));
    fs.unlinkSync(probe);
    return true;
  } catch (e) { return false; }
}

// Validate a user-configured Excel path before trusting it (QA A3).
// A stale path (moved folder, removed drive, other install) must NOT silently
// override the beside-EXE file, and must NOT be recreated at the old location.
// Rules: .xlsx extension; if the file exists it must be a regular file; the
// parent directory must already exist (we never invent a missing tree for a
// configured path) and must be writable. A missing file inside an existing
// writable folder is fine — it will be created on first save.
function validateConfiguredPath(configuredPath, opts) {
  const o = opts || {};
  const writable = typeof o.isWritableDir === 'function' ? o.isWritableDir : isWritableDir;
  if (typeof configuredPath !== 'string' || !configuredPath.trim()) {
    return { ok: false, reason: 'empty' };
  }
  if (path.extname(configuredPath).toLowerCase() !== '.xlsx') {
    return { ok: false, reason: 'not-xlsx' };
  }
  const dir = path.dirname(path.resolve(configuredPath));
  let dirStat = null;
  try { dirStat = fs.statSync(dir); } catch (e) { /* missing */ }
  if (!dirStat || !dirStat.isDirectory()) {
    return { ok: false, reason: 'parent-missing' };
  }
  try {
    const st = fs.statSync(configuredPath);
    if (!st.isFile()) return { ok: false, reason: 'not-a-file' };
  } catch (e) { /* file does not exist yet — acceptable */ }
  if (!writable(dir)) return { ok: false, reason: 'parent-not-writable' };
  return { ok: true, reason: null };
}

// Detailed resolution so the main process can warn the renderer instead of
// switching data files silently (QA A3/A4). Returns:
// {
//   path, source: 'configured'|'beside-exe'|'documents-fallback'|'dev',
//   configuredPath, configuredRejected, configuredRejectReason,
//   fallbackUsed, fallbackWritable, rescuedFromBesideExe,
//   staleFallbackWarning, besideExePath, fallbackPath
// }
// staleFallbackWarning: beside-EXE folder is read-only, BOTH a beside-EXE
// file and a Documents fallback exist, and the beside-EXE copy is newer —
// the fallback is used but may be older than the stranded copy. We never
// overwrite either copy automatically; the renderer should warn the user.
function resolveExcelPathDetailed(opts) {
  const o = opts || {};
  const writable = typeof o.isWritableDir === 'function' ? o.isWritableDir : isWritableDir;
  const result = {
    path: null,
    source: null,
    configuredPath: o.configuredPath || null,
    configuredRejected: false,
    configuredRejectReason: null,
    fallbackUsed: false,
    fallbackWritable: null,
    rescuedFromBesideExe: false,
    staleFallbackWarning: false,
    besideExePath: null,
    fallbackPath: o.fallbackDir ? path.join(o.fallbackDir, DEFAULT_EXCEL_NAME) : null
  };

  if (o.configuredPath) {
    const v = validateConfiguredPath(o.configuredPath, o);
    if (v.ok) {
      result.path = o.configuredPath;
      result.source = 'configured';
      return result;
    }
    result.configuredRejected = true;
    result.configuredRejectReason = v.reason;
    // fall through to the default beside-EXE / fallback logic below
  }

  let dir;
  let dev = false;
  if (o.portableDir) dir = o.portableDir;
  else if (o.isPackaged && o.exePath) dir = path.dirname(o.exePath);
  else { dir = o.devDir || process.cwd(); dev = true; }
  const beside = path.join(dir, DEFAULT_EXCEL_NAME);
  result.besideExePath = beside;

  if (o.fallbackDir && !writable(dir)) {
    const fallback = result.fallbackPath;
    result.fallbackUsed = true;
    result.source = 'documents-fallback';
    result.path = fallback;
    result.fallbackWritable = writable(o.fallbackDir);
    try {
      const besideExists = fs.existsSync(beside);
      const fallbackExists = fs.existsSync(fallback);
      if (besideExists && !fallbackExists) {
        // Rescue an existing data file stranded in the read-only folder.
        fs.mkdirSync(o.fallbackDir, { recursive: true });
        fs.copyFileSync(beside, fallback);
        result.rescuedFromBesideExe = true;
      } else if (fallbackExists) {
        // qa45: fallback جزئي/تالف لا يُستخدم صامتاً ما دام الأصل بجانب EXE موجوداً
        // qa47: وعلم التلف/التحذير يقوم حتى بلا أصل بجانب EXE
        let fallbackValid = true;
        try { fallbackValid = validateXlsxBuffer(fs.readFileSync(fallback)).ok; }
        catch (e) { fallbackValid = false; }
        if (!fallbackValid) {
          result.fallbackInvalid = true;
          result.staleFallbackWarning = true;
          if (besideExists) {
            // إعادة إنقاذ من الأصل الكامل فوق الجزئي التالف
            fs.copyFileSync(beside, fallback);
            result.rescuedFromBesideExe = true;
          }
        } else if (besideExists) {
          const besideMtime = fs.statSync(beside).mtimeMs;
          const fallbackMtime = fs.statSync(fallback).mtimeMs;
          if (besideMtime > fallbackMtime) result.staleFallbackWarning = true;
        }
      }
    } catch (e) { /* renderer will surface read/write errors */ }
    return result;
  }

  result.path = beside;
  result.source = dev ? 'dev' : 'beside-exe';
  return result;
}

// Default data file: beside the EXE (portable dir wins), project folder in dev.
// Installed into a non-writable folder (e.g. Program Files): fall back to
// Documents/Master-Leader so saving never silently fails.
// Kept as a string-returning wrapper for compatibility; prefer the detailed
// variant when warnings need to reach the user.
function resolveDefaultExcelPath(opts) {
  return resolveExcelPathDetailed(opts).path;
}

let configCorruptFlag = false;
let lastCorruptConfigHash = null;
function loadConfig(configPath) {
  let raw;
  try {
    raw = fs.readFileSync(configPath, 'utf8');
  } catch (e) {
    return {}; // لا ملف بعد: أول تشغيل
  }
  try {
    const cfg = JSON.parse(raw);
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) throw new Error('not-object');
    configCorruptFlag = false; // qa45: config سليم يصفّر علم التلف
    return cfg;
  } catch (e) {
    // qa43: تلف config.json لا يُنسى بصمت — نسخة محفوظة وعلم يصل الواجهة
    configCorruptFlag = true;
    // qa45: نسخة واحدة لكل محتوى تالف، لا نسخة جديدة عند كل قراءة
    const hash = hashBuffer(Buffer.from(raw, 'utf8'));
    if (hash !== lastCorruptConfigHash) {
      lastCorruptConfigHash = hash;
      try {
        const bak = configPath + '.corrupt-' + hash.slice(0, 8);
        // qa47: كتابة عبر tmp حصري+rename فلا تُتبع symlink مزروعة،
        // وعدد النسخ محدود بثلاث حتى مع محتوى تالف متغير كل مرة
        let bakExists = false;
        try { bakExists = fs.lstatSync(bak).isFile(); } catch (e3) {}
        if (!bakExists) {
          const tmp = writeTmpExclusive(path.dirname(configPath), '.config-corrupt-',
            Buffer.from(raw, 'utf8'));
          try { fs.renameSync(tmp, bak); }
          catch (e3) { try { fs.unlinkSync(tmp); } catch (e4) {} throw e3; }
        }
        const dir = path.dirname(configPath);
        const prefix = path.basename(configPath) + '.corrupt-';
        const copies = fs.readdirSync(dir)
          .filter(n => n.startsWith(prefix))
          .map(n => {
            const fp = path.join(dir, n);
            try {
              const st = fs.lstatSync(fp);
              return st.isFile() ? { fp, mtimeMs: st.mtimeMs } : null;
            } catch (e3) { return null; }
          }).filter(Boolean)
          .sort((a, b) => b.mtimeMs - a.mtimeMs);
        copies.slice(3).forEach(c => { try { fs.unlinkSync(c.fp); } catch (e3) {} });
      } catch (e2) {}
    }
    return {};
  }
}
function configWasCorrupt() { return configCorruptFlag; }

function saveConfig(configPath, cfg) {
  const tmp = writeTmpExclusive(path.dirname(configPath), '.config-',
    Buffer.from(JSON.stringify(cfg, null, 2), 'utf8'));
  try { fs.renameSync(tmp, configPath); }
  catch (e) { try { fs.unlinkSync(tmp); } catch (e2) {} throw e; }
  configCorruptFlag = false;
  lastCorruptConfigHash = null;
}

function readFileInfo(filePath) {
  try {
    const st = fs.statSync(filePath);
    return { exists: true, size: st.size, mtimeMs: st.mtimeMs, path: filePath, name: path.basename(filePath) };
  } catch (e) {
    return { exists: false, size: 0, mtimeMs: null, path: filePath, name: path.basename(filePath) };
  }
}

function readFileBase64(filePath) {
  const info = readFileInfo(filePath);
  if (!info.exists) return { ...info, base64: '', hash: null };
  const buf = fs.readFileSync(filePath);
  return { ...info, size: buf.length, base64: buf.toString('base64'), hash: hashBuffer(buf) };
}

// qa62 مرحلة ٠: بايتات خام عبر IPC (structured clone) بدل base64 (+33% حجماً
// ونسخ ترميز/فك). readFileBase64 باقية للاختبارات/التوافق فقط.
function readFileBytes(filePath) {
  const info = readFileInfo(filePath);
  if (!info.exists) return { ...info, bytes: new Uint8Array(0), hash: null };
  const buf = fs.readFileSync(filePath);
  return { ...info, size: buf.length, bytes: new Uint8Array(buf), hash: hashBuffer(buf) };
}

// حمولة كتابة IPC: Uint8Array/ArrayBuffer حالياً، وسلسلة base64 توافقاً رجعياً
// (واجهة أقدم من العملية الرئيسية أثناء ترقية). يعيد Buffer أو null إن فارغة/غريبة.
function bufferFromIpc(data) {
  if (typeof data === 'string') return data ? Buffer.from(data, 'base64') : null;
  if (data instanceof ArrayBuffer) return data.byteLength ? Buffer.from(data) : null;
  if (ArrayBuffer.isView(data)) {
    return data.byteLength
      ? Buffer.from(data.buffer, data.byteOffset, data.byteLength)
      : null;
  }
  return null;
}

// qa62 مرحلة ٠: تنظيف ملفاتنا المؤقتة اليتيمة (قتل مفاجئ أثناء كتابة ذرية/
// تدوير نسخ/تصدير). أنماط أسمائنا الحصرية فقط (بادئة معروفة + 24 حرف hex من
// writeTmpExclusive)، وأقدم من 24 ساعة افتراضياً حتى لا يُلمس عمل جهاز آخر
// جارٍ في مجلد مشترك ولا PDF طباعة ما يزال مفتوحاً. لا يتبع روابط رمزية،
// ولا يحذف مجلدات، وكل فشل يُبتلع (التنظيف لا يعطّل الإقلاع أبداً).
const ORPHAN_TMP_PATTERNS = [
  /^\.(ml-durable-state|ml-write-probe|bak|bak-rot|config|config-corrupt|shared)-[0-9a-f]{24}\.tmp$/,
  /^\..+\.xlsx-[0-9a-f]{24}\.tmp$/, // كتابة Excel الذرية: .<اسم الملف>-<hex>.tmp
  /^ml-accessExport-[0-9a-f]{24}\.(tmp|ps1)$/,
  /^Master-Leader_[0-9a-f]{24}\.(tmp|pdf)$/,
  /\.xlsx\.lock\.(dead|rel)-[\w-]+$/ // قبور قفل الملف المشترك
];
function cleanupOrphanTmp(dir, opts) {
  const removed = [];
  if (!dir) return removed;
  const maxAgeMs = (opts && opts.maxAgeMs != null) ? opts.maxAgeMs : 24 * 60 * 60 * 1000;
  const now = (opts && opts.now != null) ? opts.now : Date.now();
  let names;
  try { names = fs.readdirSync(dir); } catch (e) { return removed; }
  for (const name of names) {
    if (!ORPHAN_TMP_PATTERNS.some(re => re.test(name))) continue;
    const p = path.join(dir, name);
    try {
      const st = fs.lstatSync(p);
      if (!st.isFile() || st.isSymbolicLink()) continue;
      if (now - st.mtimeMs < maxAgeMs) continue;
      fs.unlinkSync(p);
      removed.push(name);
    } catch (e) { /* ملف اختفى/مقفل: يُترك للمرة القادمة */ }
  }
  return removed;
}

// An .xlsx is a ZIP archive: it must start with the local-file-header
// signature PK\x03\x04. Reject empty/garbage payloads BEFORE touching the
// data file (QA C1 support: an empty base64 string must fail loudly here,
// never truncate or replace the workbook).

// qa49: محلّل سلامة XML فعلي (إغلاق/تداخل/جذر واحد/كيانات/سمات) بلا مكتبات،
// حتى لا يقبل تحقق XLSX قمامة بجذر صحيح ثم قمامة بعده. collect للبنية الصغيرة
// فقط ([Content_Types]/rels/workbook)؛ الأوراق الكبيرة تُفحص سلامتها دون تخزين.
function decodeXmlBuffer(raw) {
  if (raw.length >= 2 && raw[0] === 0xFF && raw[1] === 0xFE) return raw.toString('utf16le').replace(/^\uFEFF/, '');
  if (raw.length >= 2 && raw[0] === 0xFE && raw[1] === 0xFF) {
    const swapped = Buffer.alloc(raw.length - (raw.length % 2));
    for (let i = 0; i + 1 < raw.length; i += 2) { swapped[i] = raw[i + 1]; swapped[i + 1] = raw[i]; }
    return swapped.toString('utf16le').replace(/^\uFEFF/, '');
  }
  return raw.toString('utf8').replace(/^\uFEFF/, '');
}
function xmlLocalName(name) {
  const i = String(name).lastIndexOf(':');
  return i >= 0 ? String(name).slice(i + 1) : String(name);
}
function xmlCharOk(cp) {
  return cp === 0x9 || cp === 0xA || cp === 0xD ||
    (cp >= 0x20 && cp <= 0xD7FF) || (cp >= 0xE000 && cp <= 0xFFFD) ||
    (cp >= 0x10000 && cp <= 0x10FFFF);
}
// qa51: كيانات ضمن مدى [start,end) دون قصّ نصوص كبيرة؛ المرجع الرقمي
// لحرف محظور (&#0; أو بديل منفرد &#xD800;) مرفوض لا مقبول
function xmlEntitiesOk(text, start, end) {
  let i = text.indexOf('&', start || 0);
  const limit = end === undefined ? text.length : end;
  while (i >= 0 && i < limit) {
    const m = /^&(amp|lt|gt|quot|apos|#([0-9]+)|#x([0-9a-fA-F]+));/.exec(text.slice(i, Math.min(limit, i + 16)));
    if (!m) return false;
    if (m[2] !== undefined || m[3] !== undefined) {
      const cp = m[2] !== undefined ? parseInt(m[2], 10) : parseInt(m[3], 16);
      if (!xmlCharOk(cp)) return false;
    }
    i = text.indexOf('&', i + m[0].length);
  }
  return true;
}
function decodeXmlEntities(text) {
  return String(text).replace(/&(amp|lt|gt|quot|apos|#[0-9]+|#x[0-9a-fA-F]+);/g, (m, e) => {
    if (e === 'amp') return '&';
    if (e === 'lt') return '<';
    if (e === 'gt') return '>';
    if (e === 'quot') return '"';
    if (e === 'apos') return "'";
    const cp = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return xmlCharOk(cp) ? String.fromCodePoint(cp) : m;
  });
}
const _xmlNameCache = new Map();
// qa53: اسم XML صارم — حرف بداية/حرف اسم فعلياً في كل جزء من البادئة
// والمحلي، فتُرفض أسماء فيها & أو ; أو [ أو غيرها مما يرفضه قارئ صارم
function xmlNameStartOk(cp) {
  return (cp >= 0x41 && cp <= 0x5A) || (cp >= 0x61 && cp <= 0x7A) || cp === 0x5F ||
    (cp >= 0xC0 && cp <= 0xD6) || (cp >= 0xD8 && cp <= 0xF6) ||
    (cp >= 0xF8 && cp <= 0x2FF) || (cp >= 0x370 && cp <= 0x37D) ||
    (cp >= 0x37F && cp <= 0x1FFF) || (cp >= 0x200C && cp <= 0x200D) ||
    (cp >= 0x2070 && cp <= 0x218F) || (cp >= 0x2C00 && cp <= 0x2FEF) ||
    (cp >= 0x3001 && cp <= 0xD7FF) || (cp >= 0xF900 && cp <= 0xFDCF) ||
    (cp >= 0xFDF0 && cp <= 0xFFFD) || (cp >= 0x10000 && cp <= 0xEFFFF);
}
function xmlNameCharOk(cp) {
  return xmlNameStartOk(cp) || cp === 0x2D || cp === 0x2E ||
    (cp >= 0x30 && cp <= 0x39) || cp === 0xB7 ||
    (cp >= 0x300 && cp <= 0x36F) || (cp >= 0x203F && cp <= 0x2040);
}
function xmlNameOk(n) {
  let v = _xmlNameCache.get(n);
  if (v === undefined) {
    v = false;
    if (n && typeof n === 'string') {
      const parts = n.split(':');
      v = parts.length >= 1 && parts.length <= 2 && parts.every(part => {
        if (!part) return false;
        let first = true;
        for (const ch of part) {
          const cp = ch.codePointAt(0);
          if (first ? !xmlNameStartOk(cp) : !xmlNameCharOk(cp)) return false;
          first = false;
        }
        return true;
      });
    }
    if (_xmlNameCache.size < 4096) _xmlNameCache.set(n, v);
  }
  return v;
}
// qa51: نحو السمات وتكرارها وكياناتها يُفحص في كل جزء XML (الأوراق أيضاً)
// لا البنيوي فقط، بمسح موضعي سريع: مصنّف 50 ألف صف لا يجمّد الحفظ.
function parseXmlWellFormed(text, collect) {
  if (typeof text !== 'string' || !text.length) return null;
  if (/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/.test(text)) return null;
  const stack = [];
  const elements = collect ? [] : null;
  let root = null;
  let rootClosed = false;
  let i = 0;
  const isWs = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\r';
  // سمات ضمن [pos,end): يعيد كائن السمات (collect) أو true، وnull عند فساد
  const parseAttrs = (pos, end) => {
    const attrs = collect ? {} : null;
    const seen = collect ? null : [];
    while (pos < end) {
      while (pos < end && isWs(text[pos])) pos++;
      if (pos >= end) break;
      const nameStart = pos;
      while (pos < end && !isWs(text[pos]) && text[pos] !== '=') pos++;
      const aname = text.slice(nameStart, pos);
      if (!xmlNameOk(aname)) return null;
      if (collect) {
        if (Object.prototype.hasOwnProperty.call(attrs, aname)) return null; // سمة مكررة
      } else {
        if (seen.includes(aname)) return null;
        seen.push(aname);
      }
      while (pos < end && isWs(text[pos])) pos++;
      if (text[pos] !== '=') return null; // سمة بلا قيمة
      pos++;
      while (pos < end && isWs(text[pos])) pos++;
      const quote = text[pos];
      if (quote !== '"' && quote !== "'") return null; // قيمة بلا اقتباس
      const valStart = ++pos;
      const valEnd = text.indexOf(quote, pos);
      if (valEnd < 0 || valEnd > end) return null; // اقتباس غير مغلق داخل الوسم
      const ltInVal = text.indexOf('<', valStart);
      if (ltInVal >= 0 && ltInVal < valEnd) return null;
      if (text.slice(valStart, valEnd).includes('&') && !xmlEntitiesOk(text, valStart, valEnd)) return null;
      if (collect) attrs[aname] = decodeXmlEntities(text.slice(valStart, valEnd));
      pos = valEnd + 1;
      if (pos < end && !isWs(text[pos])) return null;
    }
    return collect ? attrs : true;
  };
  while (i < text.length) {
    const lt = text.indexOf('<', i);
    if (lt < 0) {
      const chunk = text.slice(i);
      if (!stack.length && chunk.trim()) return null;
      if (chunk.includes(']]>') || !xmlEntitiesOk(text, i, text.length)) return null;
      break;
    }
    if (lt > i) {
      if (!stack.length) { if (text.slice(i, lt).trim()) return null; } // نص خارج الجذر
      else {
        const chunk = text.slice(i, lt);
        if (chunk.includes(']]>')) return null;
        if (chunk.includes('&') && !xmlEntitiesOk(text, i, lt)) return null;
      }
    }
    if (text.startsWith('<!--', lt)) {
      const e2 = text.indexOf('-->', lt + 4);
      if (e2 < 0) return null;
      const body = text.slice(lt + 4, e2);
      if (body.includes('--') || body.endsWith('-')) return null;
      i = e2 + 3;
      continue;
    }
    if (text.startsWith('<![CDATA[', lt)) {
      if (!stack.length) return null;
      const e2 = text.indexOf(']]>', lt + 9);
      if (e2 < 0) return null;
      i = e2 + 3;
      continue;
    }
    if (text.startsWith('<?', lt)) {
      const e2 = text.indexOf('?>', lt + 2);
      if (e2 < 0) return null;
      const target = text.slice(lt + 2, e2).trim().split(/\s+/)[0];
      if (!xmlNameOk(target)) return null;
      if (target.toLowerCase() === 'xml' && lt !== 0) return null;
      i = e2 + 2;
      continue;
    }
    if (text.startsWith('<!DOCTYPE', lt)) {
      if (root || stack.length) return null;
      let j = lt + 9, depth = 0, quote = '';
      for (; j < text.length; j++) {
        const ch = text[j];
        if (quote) { if (ch === quote) quote = ''; continue; }
        if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '[') depth++;
        else if (ch === ']') depth--;
        else if (ch === '>' && depth <= 0) break;
      }
      if (j >= text.length || quote) return null;
      if (/<!ENTITY/i.test(text.slice(lt, j))) return null;
      i = j + 1;
      continue;
    }
    if (text.startsWith('<!', lt)) return null;
    if (text.startsWith('</', lt)) {
      const gt = text.indexOf('>', lt + 2);
      if (gt < 0) return null;
      // qa53: لا مسافة بعد </ أبداً (</ sheetData> غير سليم)؛ الاسم ثم
      // مسافات اختيارية ثم > فقط
      let nameEnd = lt + 2;
      while (nameEnd < gt && !isWs(text[nameEnd])) nameEnd++;
      const name = text.slice(lt + 2, nameEnd);
      if (!xmlNameOk(name)) return null;
      for (let q = nameEnd; q < gt; q++) if (!isWs(text[q])) return null;
      if (!stack.length || stack[stack.length - 1] !== name) return null;
      stack.pop();
      if (!stack.length) rootClosed = true;
      i = gt + 1;
      continue;
    }
    // وسم فتح: نهاية سريعة بأول '>'، وإن كان داخل قيمة مقتبسة (اقتباس
    // غير مغلق في المقطع) مسح بطيء للنهاية الحقيقية ثم إعادة الفحص
    let gt = text.indexOf('>', lt + 1);
    if (gt < 0) return null;
    let nameEnd = lt + 1;
    while (nameEnd < gt && !isWs(text[nameEnd]) && text[nameEnd] !== '/') nameEnd++;
    const name = text.slice(lt + 1, nameEnd);
    if (!xmlNameOk(name)) return null;
    if (rootClosed) return null; // جذر ثانٍ
    let attrEnd = gt;
    while (attrEnd > nameEnd && isWs(text[attrEnd - 1])) attrEnd--;
    let selfClose = attrEnd > nameEnd && text[attrEnd - 1] === '/';
    let attrs = parseAttrs(nameEnd, selfClose ? attrEnd - 1 : gt);
    if (attrs === null) {
      // احتمال '>' داخل قيمة سمة: ابحث عن نهاية الوسم خارج الاقتباس
      let j = lt + 1, quote = '', lastOutside = -1, found = -1;
      for (; j < text.length; j++) {
        const ch = text[j];
        if (quote) { if (ch === '<') return null; if (ch === quote) { quote = ''; lastOutside = j; } continue; }
        if (ch === '"' || ch === "'") { quote = ch; continue; }
        if (ch === '>') { found = j; break; }
        if (ch === '<') return null;
        if (!isWs(ch)) lastOutside = j;
      }
      if (found < 0 || quote || found === gt) return null;
      gt = found;
      selfClose = lastOutside > lt && text[lastOutside] === '/';
      attrs = parseAttrs(nameEnd, selfClose ? lastOutside : gt);
      if (attrs === null) return null;
    }
    if (!stack.length) {
      if (root) return null;
      root = name;
    }
    if (stack.length > 512) return null;
    if (collect) {
      elements.push({
        name, local: xmlLocalName(name), attrs,
        parent: stack.length ? stack[stack.length - 1] : null,
        parentLocal: stack.length ? xmlLocalName(stack[stack.length - 1]) : null
      });
    }
    if (selfClose) {
      if (!stack.length) rootClosed = true;
    } else stack.push(name);
    i = gt + 1;
  }
  if (!root || stack.length || !rootClosed) return null;
  return { root, rootLocal: xmlLocalName(root), elements };
}
function resolveOpcTarget(baseDir, target) {
  if (typeof target !== 'string' || !target.trim()) return null;
  let t = target.trim();
  if (/^[a-z][a-z0-9+.\-]*:/i.test(t) || t.startsWith('//')) return null; // خارجي
  if (t.includes('#')) return null; // qa51: هدف بـfragment لا يشير لجزء فعلي
  try { t = decodeURIComponent(t); } catch (e) { return null; }
  if (t.includes('\\')) return null;
  const joined = t.startsWith('/') ? t.slice(1) : (baseDir || '') + t;
  const parts = [];
  for (const seg of joined.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') { if (!parts.length) return null; parts.pop(); continue; }
    parts.push(seg);
  }
  return parts.join('/');
}

const _validatedXlsxHashes = new Set();
function validateXlsxBuffer(buf) {
  if (buf && buf.length) {
    const h = hashBuffer(buf);
    if (_validatedXlsxHashes.has(h)) return { ok: true, error: null };
    const r = validateXlsxBufferInner(buf);
    if (r.ok) {
      if (_validatedXlsxHashes.size >= 8) _validatedXlsxHashes.clear();
      _validatedXlsxHashes.add(h);
    }
    return r;
  }
  return validateXlsxBufferInner(buf);
}
function validateXlsxBufferInner(buf) {
  if (!buf || !buf.length) {
    return { ok: false, error: 'بيانات فارغة: لم تصل أي بيانات Excel — لم يُكتب شيء في ملف Excel' };
  }
  // qa45: فحص ZIP/XLSX حقيقي لا توقيع PK فقط: سجل نهاية الأرشيف وفهرس
  // مركزي سليم ومداخل XLSX الأساسية، فيُرفض المقتطع/المزيّف قبل لمس الأصل
  const bad = { ok: false, error: 'بيانات Excel غير صالحة: ليست مصنّف XLSX مكتملاً — لم يُكتب شيء في ملف Excel' };
  if (buf.length < 22 || buf[0] !== 0x50 || buf[1] !== 0x4b || buf[2] !== 0x03 || buf[3] !== 0x04) return bad;
  let eocd = -1;
  const minPos = Math.max(0, buf.length - 22 - 65536);
  for (let i = buf.length - 22; i >= minPos; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return bad;
  const count = buf.readUInt16LE(eocd + 10);
  const cdSize = buf.readUInt32LE(eocd + 12);
  const cdOff = buf.readUInt32LE(eocd + 16);
  const commentLen = buf.readUInt16LE(eocd + 20);
  // qa51: قمامة بعد EOCD مرفوضة، ولا تعدد أقراص، وفجوة قبل EOCD لا تكون
  // إلا سجلات ZIP64 نفسها
  if (eocd + 22 + commentLen !== buf.length) return bad;
  if (buf.readUInt16LE(eocd + 4) || buf.readUInt16LE(eocd + 6)) return bad;
  if (buf.readUInt16LE(eocd + 8) !== count) return bad;
  if (!count || cdOff + cdSize > eocd) return bad;
  if (cdOff + cdSize < eocd && buf.readUInt32LE(cdOff + cdSize) !== 0x06064b50) return bad;
  // qa47: تحقق بنية/محتوى فعلي لا أسماء مداخل فقط — ZIP بمداخل مطلوبة
  // ومحتوى قمامة يُرفض قبل استبدال أي مصنّف حقيقي
  const entries = [];
  let pos = cdOff;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== 0x02014b50) return bad;
    const flags = buf.readUInt16LE(pos + 8);
    const method = buf.readUInt16LE(pos + 10);
    const crc = buf.readUInt32LE(pos + 16);
    let compSize = buf.readUInt32LE(pos + 20);
    let rawSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    let localOff = buf.readUInt32LE(pos + 42);
    if (pos + 46 + nameLen + extraLen + commentLen > buf.length) return bad;
    const name = buf.toString('utf8', pos + 46, pos + 46 + nameLen);
    // ZIP64: الأحجام/الإزاحة الحقيقية في الحقل الإضافي 0x0001
    if (compSize === 0xFFFFFFFF || rawSize === 0xFFFFFFFF || localOff === 0xFFFFFFFF) {
      let xp = pos + 46 + nameLen;
      const xEnd = xp + extraLen;
      let found = false;
      while (xp + 4 <= xEnd) {
        const tag = buf.readUInt16LE(xp);
        const len = buf.readUInt16LE(xp + 2);
        if (tag === 0x0001) {
          let q = xp + 4;
          const read64 = () => { const v = Number(buf.readBigUInt64LE(q)); q += 8; return v; };
          if (rawSize === 0xFFFFFFFF) rawSize = read64();
          if (compSize === 0xFFFFFFFF) compSize = read64();
          if (localOff === 0xFFFFFFFF) localOff = read64();
          found = true;
          break;
        }
        xp += 4 + len;
      }
      if (!found) return bad;
    }
    if (flags & 0x0001) return bad; // مشفّر
    if (method !== 0 && method !== 8) return bad;
    entries.push({ name, flags, method, crc, compSize, rawSize, localOff });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  const names = entries.map(e => e.name);
  // qa51: مصنّف ماكرو مرفوض (لا vbaProject ولا نوع macroEnabled لاحقاً)
  if (names.some(n => /(^|\/)vbaProject\.bin$/i.test(n))) return bad;
  // qa49: بنية OPC كاملة — أنواع المحتوى وعلاقات الجذر والمصنّف وعلاقاته
  const STRUCTURAL = ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels'];
  for (const req of STRUCTURAL) if (!names.includes(req)) return bad;
  if (new Set(names).size !== names.length) return bad;
  // qa53: مكرر بحالة أحرف فقط (XL/WORKBOOK.XML بجانب الأصلي) مرفوض أيضاً
  if (new Set(names.map(n => n.toLowerCase())).size !== names.length) return bad;
  for (const n of names) {
    if (n.startsWith('/') || n.includes('\\') || n.split('/').includes('..') || n.includes('//')) return bad;
  }
  const crcTable = validateXlsxBuffer._crcTable || (validateXlsxBuffer._crcTable = (() => {
    const t = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })());
  const crc32 = typeof zlib.crc32 === 'function'
    ? (b) => zlib.crc32(b) >>> 0
    : (b) => {
        let c = 0xFFFFFFFF;
        for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
        return (c ^ 0xFFFFFFFF) >>> 0;
      };
  let totalRaw = 0;
  const contents = {}; // أجزاء البنية المحللة
  const sheetRoots = {}; // مسار ورقة -> اسم جذرها المحلي
  for (const e of entries) {
    totalRaw += e.rawSize;
    if (totalRaw > 512 * 1024 * 1024) return bad;
    const lo = e.localOff;
    if (lo + 30 > buf.length || buf.readUInt32LE(lo) !== 0x04034b50) return bad;
    // qa51: اختلاف local/central (flags/method/CRC/حجم/اسم) مرفوض فلا
    // يعلّق قارئ التطبيق على ملف مصنوع؛ مع بت data-descriptor قد تكون
    // قيم local صفراً فتُقبل صفراً أو مطابقة فقط، والواصف بعد البيانات
    // إن وُجد بتوقيعه يجب أن يطابق المركزي
    if (buf.readUInt16LE(lo + 6) !== e.flags) return bad;
    if (buf.readUInt16LE(lo + 8) !== e.method) return bad;
    const lCrc = buf.readUInt32LE(lo + 14);
    let lComp = buf.readUInt32LE(lo + 18);
    let lRaw = buf.readUInt32LE(lo + 22);
    const lNameLen = buf.readUInt16LE(lo + 26);
    const lExtraLen = buf.readUInt16LE(lo + 28);
    if (lComp === 0xFFFFFFFF || lRaw === 0xFFFFFFFF) {
      let xp = lo + 30 + lNameLen;
      const xEnd = xp + lExtraLen;
      let found64 = false;
      while (xp + 4 <= xEnd && xp + 4 <= buf.length) {
        const tag = buf.readUInt16LE(xp);
        const len = buf.readUInt16LE(xp + 2);
        if (tag === 0x0001) {
          let q = xp + 4;
          if (lRaw === 0xFFFFFFFF) { lRaw = Number(buf.readBigUInt64LE(q)); q += 8; }
          if (lComp === 0xFFFFFFFF) { lComp = Number(buf.readBigUInt64LE(q)); q += 8; }
          found64 = true;
          break;
        }
        xp += 4 + len;
      }
      if (!found64) return bad;
    }
    const hasDescriptor = !!(e.flags & 0x0008);
    const localValOk = (lv, cv) => lv === cv || (hasDescriptor && lv === 0);
    if (!localValOk(lCrc, e.crc) || !localValOk(lComp, e.compSize) || !localValOk(lRaw, e.rawSize)) return bad;
    const dataStart = lo + 30 + lNameLen + lExtraLen;
    if (dataStart + e.compSize > cdOff) return bad;
    if (buf.toString('utf8', lo + 30, lo + 30 + lNameLen) !== e.name) return bad;
    if (hasDescriptor) {
      const dp = dataStart + e.compSize;
      if (dp + 4 <= buf.length && buf.readUInt32LE(dp) === 0x08074b50) {
        const is64 = e.compSize >= 0xFFFFFFFF || e.rawSize >= 0xFFFFFFFF;
        const need = is64 ? 28 : 16;
        if (dp + need > cdOff) return bad;
        const dCrc = buf.readUInt32LE(dp + 4);
        const dComp = is64 ? Number(buf.readBigUInt64LE(dp + 8)) : buf.readUInt32LE(dp + 8);
        const dRaw = is64 ? Number(buf.readBigUInt64LE(dp + 16)) : buf.readUInt32LE(dp + 12);
        if (dCrc !== e.crc || dComp !== e.compSize || dRaw !== e.rawSize) return bad;
      }
    }
    // qa53: نهاية المدخل الفعلية لحساب الاتصال حتى الدليل المركزي
    e._end = dataStart + e.compSize;
    if (hasDescriptor) {
      const dp = e._end;
      if (dp + 4 <= buf.length && buf.readUInt32LE(dp) === 0x08074b50) {
        e._end = dp + ((e.compSize >= 0xFFFFFFFF || e.rawSize >= 0xFFFFFFFF) ? 28 : 16);
      } else if (dp + 12 <= buf.length && buf.readUInt32LE(dp) === e.crc &&
                 buf.readUInt32LE(dp + 4) === e.compSize && buf.readUInt32LE(dp + 8) === e.rawSize) {
        e._end = dp + 12; // واصف بلا توقيع
      } else if (dp + 24 <= buf.length && buf.readUInt32LE(dp) === e.crc &&
                 Number(buf.readBigUInt64LE(dp + 4)) === e.compSize &&
                 Number(buf.readBigUInt64LE(dp + 12)) === e.rawSize) {
        e._end = dp + 24;
      }
    }
    const comp = buf.subarray(dataStart, dataStart + e.compSize);
    let raw;
    try {
      raw = e.method === 0 ? comp
        : zlib.inflateRawSync(comp, { maxOutputLength: Math.max(1024, e.rawSize + 1024) });
    } catch (err) { return bad; }
    if (raw.length !== e.rawSize || crc32(raw) !== e.crc) return bad;
    // qa49: سلامة XML كاملة لكل جزء XML/rels (إغلاق سليم لا جذر فقط)،
    // فالقمامة بعد جذر صحيح تُرفض قبل أي استبدال في كل مسارات الكتابة
    if (/\.(xml|rels)$/i.test(e.name) && !e.name.endsWith('/')) {
      const parsed = parseXmlWellFormed(decodeXmlBuffer(raw), STRUCTURAL.includes(e.name));
      if (!parsed) return bad;
      if (STRUCTURAL.includes(e.name)) contents[e.name] = parsed;
      if (/^xl\/worksheets\/[^/]+\.xml$/i.test(e.name)) sheetRoots[e.name] = parsed.rootLocal;
    }
  }
  // qa53: لا قمامة ولا فجوات ولا تداخل بين المداخل المحلية والدليل
  // المركزي — المداخل متصلة من أول بايت حتى بداية الدليل تماماً
  {
    const byLocal = entries.slice().sort((a, b) => a.localOff - b.localOff);
    let expect = 0;
    for (const e of byLocal) {
      if (e.localOff !== expect || !(e._end > e.localOff)) return bad;
      expect = e._end;
    }
    if (expect !== cdOff) return bad;
  }
  // qa49: بنية المصنّف الفعلية — [Content_Types] يعلن المصنّف والأوراق،
  // علاقات الجذر تشير للمصنّف، والمصنّف فيه ورقة فعلية واحدة على الأقل
  // تصل عبر علاقاته إلى جزء ورقة موجود جذره worksheet
  const ctDoc = contents['[Content_Types].xml'];
  const rootRels = contents['_rels/.rels'];
  const wbDoc = contents['xl/workbook.xml'];
  const wbRels = contents['xl/_rels/workbook.xml.rels'];
  if (!ctDoc || ctDoc.rootLocal !== 'Types') return bad;
  if (!rootRels || rootRels.rootLocal !== 'Relationships') return bad;
  if (!wbDoc || wbDoc.rootLocal !== 'workbook') return bad;
  if (!wbRels || wbRels.rootLocal !== 'Relationships') return bad;
  const overrides = new Map();
  const defaults = new Map();
  for (const el of ctDoc.elements) {
    if (el.local === 'Override') {
      // qa53: Override مدفون داخل عنصر آخر لا يُحسب ويُرفض الملف
      if (el.parentLocal !== 'Types') return bad;
      const part = resolveOpcTarget('', el.attrs.PartName || '');
      // qa53: مكرر بحالة أحرف مرفوض (المفتاح بحالة صغيرة)
      if (!part || overrides.has(part.toLowerCase())) return bad;
      overrides.set(part.toLowerCase(), el.attrs.ContentType || '');
    } else if (el.local === 'Default') {
      if (el.parentLocal !== 'Types') return bad;
      const ext = String(el.attrs.Extension || '').toLowerCase();
      if (!ext || defaults.has(ext)) return bad;
      defaults.set(ext, el.attrs.ContentType || '');
    }
  }
  // qa51: أنواع دقيقة لا خدعة substring، وDefault لامتدادي rels/xml لازم
  if (defaults.get('rels') !== 'application/vnd.openxmlformats-package.relationships+xml') return bad;
  if (defaults.get('xml') !== 'application/xml') return bad;
  const wbType = overrides.get('xl/workbook.xml'.toLowerCase()) || '';
  if (wbType !== 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml' &&
      wbType !== 'application/vnd.openxmlformats-officedocument.spreadsheetml.template.main+xml') return bad;
  const relMapOf = (doc) => {
    const map = new Map();
    for (const el of doc.elements) {
      if (el.local !== 'Relationship') continue;
      if (el.parentLocal !== 'Relationships') return null; // مدفون مرفوض
      const id = el.attrs.Id;
      if (!id || map.has(id)) return null; // معرف مفقود/مكرر
      map.set(id, el.attrs);
    }
    return map;
  };
  const rootRelMap = relMapOf(rootRels);
  const wbRelMap = relMapOf(wbRels);
  if (!rootRelMap || !wbRelMap) return bad;
  let officeDocOk = false;
  for (const rel of rootRelMap.values()) {
    if (/\/officeDocument$/.test(rel.Type || '') &&
        resolveOpcTarget('', rel.Target || '') === 'xl/workbook.xml') officeDocOk = true;
  }
  if (!officeDocOk) return bad;
  // qa51: <sheets> واحدة ابنة مباشرة لجذر workbook (المدفونة لا تُحسب)
  const sheetsEls = wbDoc.elements.filter(el => el.local === 'sheets');
  if (sheetsEls.length !== 1 || sheetsEls[0].parentLocal !== 'workbook') return bad;
  if (wbDoc.elements.some(el => el.local === 'sheet' && el.parentLocal !== 'sheets')) return bad;
  const sheetEls = wbDoc.elements.filter(el => el.local === 'sheet' && el.parentLocal === 'sheets');
  if (!sheetEls.length) return bad; // بلا أي ورقة فعلية
  const seenSheetNames = new Set();
  const seenSheetIds = new Set();
  const seenRids = new Set();
  const seenParts = new Set();
  let visibleSheets = 0;
  for (const sh of sheetEls) {
    const sheetName = String(sh.attrs.name || '');
    // اسم ورقة Excel: 1-31 حرفاً (بالحروف لا بوحدات UTF-16 فلا رفض
    // زائف لاسم إيموجي شرعي)، بلا []:*?/\ ولا tab/سطر ولا مسافة طرفية
    // ولا '.' وحدها ولا History ولا ' طرفية
    if (!sheetName.trim() || [...sheetName].length > 31 || /[\[\]:*?\/\\\t\n\r]/.test(sheetName) ||
        sheetName !== sheetName.trim() || sheetName === '.' ||
        sheetName.startsWith("'") || sheetName.endsWith("'") ||
        sheetName.toLowerCase() === 'history' ||
        seenSheetNames.has(sheetName.toLowerCase())) return bad;
    seenSheetNames.add(sheetName.toLowerCase());
    // qa53: sheetId لازم، عدد صحيح موجب غير مكرر
    const sheetIdRaw = String(sh.attrs.sheetId == null ? '' : sh.attrs.sheetId);
    if (!/^[0-9]+$/.test(sheetIdRaw)) return bad;
    const sheetId = Number(sheetIdRaw);
    if (!Number.isSafeInteger(sheetId) || sheetId <= 0 || seenSheetIds.has(sheetId)) return bad;
    seenSheetIds.add(sheetId);
    const state = String(sh.attrs.state || 'visible');
    if (state !== 'visible' && state !== 'hidden' && state !== 'veryHidden') return bad;
    if (state === 'visible') visibleSheets++;
    const ridKey = Object.keys(sh.attrs).find(k => k === 'r:id' || xmlLocalName(k) === 'id');
    const rid = ridKey ? sh.attrs[ridKey] : null;
    if (!rid || seenRids.has(rid)) return bad; // ورقتان بنفس r:id
    seenRids.add(rid);
    const rel = wbRelMap.get(rid);
    if (!rel || !/\/worksheet$/.test(rel.Type || '')) return bad;
    if (/external/i.test(rel.TargetMode || '')) return bad;
    // هدف ورقة بلا fragment وبلا .. (ولو مشفرة %2e%2e) وبلا مسار مطلق
    const rawTarget0 = String(rel.Target || '');
    let rawTarget = rawTarget0.trim();
    // qa53: مسافة طرفية في الهدف أو // (مقطع فارغ) مرفوضة بلا تجميل
    if (!rawTarget || rawTarget !== rawTarget0 || rawTarget.includes('#') || rawTarget.startsWith('/')) return bad;
    let decodedTarget;
    try { decodedTarget = decodeURIComponent(rawTarget); } catch (e) { return bad; }
    if (decodedTarget.split('/').some(seg => seg === '..' || seg === '.' || seg === '')) return bad;
    const part = resolveOpcTarget('xl/', rawTarget);
    if (!part || !/^xl\/worksheets\/[^/]+\.xml$/i.test(part)) return bad;
    if (seenParts.has(part)) return bad; // ورقتان على نفس الجزء
    seenParts.add(part);
    if (!names.includes(part) || sheetRoots[part] !== 'worksheet') return bad;
    if (overrides.get(part.toLowerCase()) !== 'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml') return bad;
  }
  if (!visibleSheets) return bad; // كل الأوراق مخفية/veryHidden
  return { ok: true, error: null };
}

// Keep three backup generations: .bak (newest), .bak2, .bak3
// qa47: التدوير عبر tmp حصري+rename — symlink مزروعة باسم .bak2/.bak3
// تُستبدل هي نفسها ولا يُكتب فوق هدفها خارج المجلد، ومصدر symlink لا يُقرأ
function rotateOneBackup(src, dst) {
  let st;
  try { st = fs.lstatSync(src); } catch (e) { return; }
  if (!st.isFile()) return; // symlink/مجلد: لا قراءة عبره
  const data = fs.readFileSync(src);
  const tmp = writeTmpExclusive(path.dirname(dst), '.bak-rot-', data);
  try { fs.renameSync(tmp, dst); }
  catch (e) { try { fs.unlinkSync(tmp); } catch (e2) {} throw e; }
}
function rotateBackups(filePath) {
  try { rotateOneBackup(filePath + '.bak2', filePath + '.bak3'); } catch (e) {}
  try { rotateOneBackup(filePath + '.bak', filePath + '.bak2'); } catch (e) {}
}

// Atomic write: temp file in same directory + fsync + rename.
// Keeps a .bak copy of the previous file before overwriting (only if content differs).
function atomicWriteFile(filePath, buf) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const newHash = hashBuffer(buf);
  let old = null;
  if (fs.existsSync(filePath)) old = fs.readFileSync(filePath);
  // qa38: محتوى مطابق = لا كتابة ولا تدوير .bak (الفتح بلا تغيير لا يستهلك الأجيال)
  if (old && hashBuffer(old) === newHash) {
    const info = readFileInfo(filePath);
    return { ...info, hash: newHash, backupMade: false, unchanged: true };
  }
  // qa45: .bak سليم من الأصل قبل الاستبدال، ففشل rename لا يدمّر الأصل
  // ولا يترك نسخة جزئية فوقه (لا copy فوق الأصل مباشرة أبداً)
  let backupMade = false;
  if (old && old.length) backupMade = backupBeforeReplace(filePath, old);
  const tmp = writeTmpExclusive(dir, '.' + path.basename(filePath) + '-', buf);
  try {
    fs.renameSync(tmp, filePath);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch (e2) {}
    throw e;
  }
  const info = readFileInfo(filePath);
  return { ...info, hash: newHash, backupMade };
}

module.exports = {
  DEFAULT_EXCEL_NAME,
  hashBuffer,
  resolveDefaultExcelPath,
  resolveExcelPathDetailed,
  validateConfiguredPath,
  validateXlsxBuffer,
  loadConfig,
  configWasCorrupt,
  saveConfig,
  readFileInfo,
  readFileBase64,
  readFileBytes,
  bufferFromIpc,
  cleanupOrphanTmp,
  atomicWriteFile,
  rotateBackups,
  writeTmpExclusive,
  backupBeforeReplace,
  isWritableDir
};
