'use strict';
/*
 * qa64 — سجل تغييرات الملف المشترك.
 * بدل إعادة بناء مصنف Excel كامل عند كل حفظ: كل جهاز يكتب ملف تغيير صغيراً
 * غير قابل للتعديل في مجلد بجانب ملف Excel المشترك، والأجهزة الأخرى
 * تستطلعه وتطبّقه بمعاملة على قاعدتها المحلية (لا SQLite على الشبكة).
 * ملف Excel المشترك يبقى لقطة دورية (مرآة) للإقلاع والاطلاع والرجوع.
 * الكتابة ذرّية: tmp حصري + fsync + rename، والاسم يحمل وقتاً ومعرّف جهاز
 * ورقماً تسلسلياً حتى لا يتصادم جهازان، وسلسلة بصمات تربط المداخل.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function logDirForExcel(excelPath) {
  const dir = path.dirname(excelPath);
  const base = path.basename(excelPath).replace(/\.xlsx$/i, '');
  return path.join(dir, base + ' - سجل تغييرات Master-Leader');
}
function entryFileName(entry) {
  const at = String(entry.at || new Date().toISOString()).replace(/[:.]/g, '-');
  return at + '_' + String(entry.deviceId || 'dev').replace(/[^\w-]/g, '') +
    '_' + String(entry.seq || 0).padStart(8, '0') + '_' + entry.id + '.json';
}
function hashEntry(entry) {
  const copy = { ...entry };
  delete copy.hash;
  return crypto.createHash('sha256').update(JSON.stringify(copy), 'utf8').digest('hex');
}
function appendEntry(logDir, entry) {
  fs.mkdirSync(logDir, { recursive: true });
  entry.hash = hashEntry(entry);
  const name = entryFileName(entry);
  const target = path.join(logDir, name);
  if (fs.existsSync(target)) return { ok: true, skipped: true, path: target, name };
  const tmp = path.join(logDir, '.tmp-' + process.pid + '-' +
    crypto.randomBytes(8).toString('hex') + '.tmp');
  const fd = fs.openSync(tmp, 'wx');
  try {
    fs.writeSync(fd, JSON.stringify(entry), null, 'utf8');
    fs.fsyncSync(fd);
  } finally { fs.closeSync(fd); }
  try { fs.renameSync(tmp, target); }
  catch (e) { try { fs.unlinkSync(tmp); } catch (e2) {} throw e; }
  try {
    const dfd = fs.openSync(logDir, 'r');
    fs.fsyncSync(dfd); fs.closeSync(dfd);
  } catch (e) { /* بعض أنظمة الشبكة لا تدعم fsync للمجلد */ }
  return { ok: true, path: target, name };
}
function listEntries(logDir) {
  let names;
  try { names = fs.readdirSync(logDir); } catch (e) { return []; }
  // علامة اللقطة ليست مدخل تغيير؛ قراءتها كمدخل كانت توقف الاستطلاع كله
  return names.filter(n => n.endsWith('.json') && !n.startsWith('.') &&
    n !== 'لقطة-Excel.json')
    .sort().map(name => ({ name, path: path.join(logDir, name) }));
}
function readEntry(filePath) {
  const entry = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!entry || typeof entry !== 'object' || !entry.id) {
    throw new Error('مدخل سجل تغييرات غير صالح: ' + path.basename(filePath));
  }
  if (entry.hash && entry.hash !== hashEntry(entry)) {
    throw new Error('بصمة مدخل سجل التغييرات لا تطابق محتواه: ' + path.basename(filePath));
  }
  return entry;
}
// مداخل لم تُطبَّق بعد (بمعرّفاتها)، بترتيب أسماء الملفات الزمني
function pendingEntries(logDir, appliedIds) {
  const applied = new Set(appliedIds || []);
  const out = [];
  for (const f of listEntries(logDir)) {
    // المعرّف في آخر اسم الملف: تجنّب قراءة المطبَّق كله عند كل استطلاع
    const m = f.name.match(/_([^_]+)\.json$/);
    if (m && applied.has(m[1])) continue;
    const entry = readEntry(f.path);
    if (!applied.has(String(entry.id))) out.push({ ...f, entry });
  }
  return out;
}
function writeSnapshotMarker(logDir, marker) {
  fs.mkdirSync(logDir, { recursive: true });
  const target = path.join(logDir, 'لقطة-Excel.json');
  const tmp = path.join(logDir, '.tmp-snap-' + process.pid + '-' +
    crypto.randomBytes(6).toString('hex') + '.tmp');
  fs.writeFileSync(tmp, JSON.stringify(marker, null, 1), 'utf8');
  fs.renameSync(tmp, target);
  return target;
}
function readSnapshotMarker(logDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(logDir, 'لقطة-Excel.json'), 'utf8'));
  } catch (e) { return null; }
}

module.exports = {
  logDirForExcel, appendEntry, listEntries, readEntry, pendingEntries,
  writeSnapshotMarker, readSnapshotMarker, hashEntry, entryFileName
};
