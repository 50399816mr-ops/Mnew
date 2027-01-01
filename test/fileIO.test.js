'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  DEFAULT_EXCEL_NAME, resolveDefaultExcelPath, resolveExcelPathDetailed,
  validateConfiguredPath, validateXlsxBuffer, loadConfig, saveConfig,
  readFileInfo, readFileBase64, readFileBytes, bufferFromIpc, cleanupOrphanTmp,
  atomicWriteFile, hashBuffer
} = require('../fileIO');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ml-exe-test-'));
let passed = 0;
function check(name, fn) { fn(); passed++; console.log('ok -', name); }

check('default path beside portable exe', () => {
  assert.strictEqual(
    resolveDefaultExcelPath({ portableDir: 'C:\\App', isPackaged: true, exePath: 'C:\\Temp\\x.exe' }),
    path.join('C:\\App', DEFAULT_EXCEL_NAME));
});
check('default path beside installed exe', () => {
  assert.strictEqual(
    resolveDefaultExcelPath({ isPackaged: true, exePath: '/opt/app/Master-Leader.exe' }),
    path.join('/opt/app', DEFAULT_EXCEL_NAME));
});
const cfgDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ml-exe-cfg-'));
check('valid configured path wins', () => {
  const configured = path.join(cfgDir, 'my.xlsx');
  assert.strictEqual(resolveDefaultExcelPath({ configuredPath: configured, portableDir: '/x' }), configured);
  const d = resolveExcelPathDetailed({ configuredPath: configured, portableDir: '/x' });
  assert.strictEqual(d.source, 'configured');
  assert.strictEqual(d.configuredRejected, false);
});
check('stale configured path is rejected, beside-exe used (QA A3)', () => {
  const stale = path.join(cfgDir, 'moved-away', 'my.xlsx'); // parent missing
  const d = resolveExcelPathDetailed({ configuredPath: stale, portableDir: cfgDir });
  assert.strictEqual(d.configuredRejected, true);
  assert.strictEqual(d.configuredRejectReason, 'parent-missing');
  assert.strictEqual(d.path, path.join(cfgDir, DEFAULT_EXCEL_NAME));
  assert.strictEqual(fs.existsSync(path.join(cfgDir, 'moved-away')), false); // never recreated
});
check('configured path validation: extension / not-a-file / unwritable', () => {
  assert.strictEqual(validateConfiguredPath(path.join(cfgDir, 'my.xls')).reason, 'not-xlsx');
  assert.strictEqual(validateConfiguredPath(cfgDir).reason, 'not-xlsx');
  const dirAsFile = path.join(cfgDir, 'dir.xlsx');
  fs.mkdirSync(dirAsFile);
  assert.strictEqual(validateConfiguredPath(dirAsFile).reason, 'not-a-file');
  assert.strictEqual(
    validateConfiguredPath(path.join(cfgDir, 'my.xlsx'), { isWritableDir: () => false }).reason,
    'parent-not-writable');
  assert.strictEqual(validateConfiguredPath('').reason, 'empty');
});
check('read-only beside-exe: stale Documents fallback warns (QA A4)', () => {
  const besideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ml-exe-beside-'));
  const fbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ml-exe-fallback-'));
  const beside = path.join(besideDir, DEFAULT_EXCEL_NAME);
  const fallback = path.join(fbDir, DEFAULT_EXCEL_NAME);
  // qa60: ملفات XLSX صالحة فعلاً — النص العادي صار يُعامل تالفاً منذ qa45
  // فيُستبدل بالإنقاذ، وهو سلوك مقصود لا يختبره هذا الفحص.
  const XLSX = require('../app/xlsx.full.min.js');
  const mk = (t) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[t]]), 'S'); return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })); };
  const olderBuf = mk('older'); const newerBuf = mk('newer');
  fs.writeFileSync(fallback, olderBuf);
  fs.writeFileSync(beside, newerBuf);
  const past = new Date(Date.now() - 60000);
  fs.utimesSync(fallback, past, past);
  const writable = (d) => d === fbDir; // beside dir read-only
  const d = resolveExcelPathDetailed({ portableDir: besideDir, fallbackDir: fbDir, isWritableDir: writable });
  assert.strictEqual(d.path, fallback);
  assert.strictEqual(d.source, 'documents-fallback');
  assert.strictEqual(d.staleFallbackWarning, true);
  assert.ok(fs.readFileSync(fallback).equals(olderBuf)); // neither copy overwritten
  assert.ok(fs.readFileSync(beside).equals(newerBuf));
  fs.rmSync(besideDir, { recursive: true, force: true });
  fs.rmSync(fbDir, { recursive: true, force: true });
});
check('read-only beside-exe: stranded file rescued to Documents', () => {
  const besideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ml-exe-beside-'));
  const fbDir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ml-exe-fb-')), 'Master-Leader');
  fs.writeFileSync(path.join(besideDir, DEFAULT_EXCEL_NAME), 'stranded');
  const writable = (d) => d !== besideDir;
  const d = resolveExcelPathDetailed({ portableDir: besideDir, fallbackDir: fbDir, isWritableDir: writable });
  assert.strictEqual(d.rescuedFromBesideExe, true);
  assert.strictEqual(d.staleFallbackWarning, false);
  assert.strictEqual(fs.readFileSync(d.path, 'utf8'), 'stranded');
  fs.rmSync(besideDir, { recursive: true, force: true });
});
check('xlsx buffer validation: empty and non-PK rejected (QA C1)', () => {
  assert.strictEqual(validateXlsxBuffer(Buffer.alloc(0)).ok, false);
  assert.strictEqual(validateXlsxBuffer(null).ok, false);
  assert.strictEqual(validateXlsxBuffer(Buffer.from('hello-excel')).ok, false);
  assert.strictEqual(validateXlsxBuffer(Buffer.from([0x50, 0x4b, 0x03])).ok, false);
  // qa45+: توقيع PK وحده لا يكفي؛ يلزم مصنّف XLSX مكتمل البنية
  assert.strictEqual(validateXlsxBuffer(Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2])).ok, false);
});
check('dev path is project folder', () => {
  assert.strictEqual(resolveDefaultExcelPath({ devDir: '/proj' }), path.join('/proj', DEFAULT_EXCEL_NAME));
});

const cfgPath = path.join(dir, 'userData', 'config.json');
check('config roundtrip + missing config', () => {
  assert.deepStrictEqual(loadConfig(cfgPath), {});
  saveConfig(cfgPath, { excelPath: '/data/a.xlsx' });
  assert.strictEqual(loadConfig(cfgPath).excelPath, '/data/a.xlsx');
});

const xl = path.join(dir, 'sub', DEFAULT_EXCEL_NAME);
check('read missing file', () => {
  const r = readFileBase64(xl);
  assert.strictEqual(r.exists, false);
  assert.strictEqual(r.base64, '');
});
check('atomic write creates file, no tmp left', () => {
  const res = atomicWriteFile(xl, Buffer.from('hello-excel'));
  assert.strictEqual(fs.readFileSync(xl, 'utf8'), 'hello-excel');
  assert.strictEqual(res.hash, hashBuffer(Buffer.from('hello-excel')));
  assert.strictEqual(res.backupMade, false);
  assert.ok(!fs.readdirSync(path.dirname(xl)).some(f => f.includes('.tmp-')));
});
check('overwrite keeps .bak of previous content', () => {
  const res = atomicWriteFile(xl, Buffer.from('version-2'));
  assert.strictEqual(res.backupMade, true);
  assert.strictEqual(fs.readFileSync(xl, 'utf8'), 'version-2');
  assert.strictEqual(fs.readFileSync(xl + '.bak', 'utf8'), 'hello-excel');
});
check('identical rewrite makes no new backup churn', () => {
  const res = atomicWriteFile(xl, Buffer.from('version-2'));
  assert.strictEqual(res.backupMade, false);
  assert.strictEqual(fs.readFileSync(xl + '.bak', 'utf8'), 'hello-excel');
});
check('read base64 roundtrip + info', () => {
  const r = readFileBase64(xl);
  assert.strictEqual(Buffer.from(r.base64, 'base64').toString(), 'version-2');
  assert.ok(r.mtimeMs > 0 && r.size === 9);
  assert.strictEqual(readFileInfo(xl).exists, true);
});

check('read bytes roundtrip (qa62 binary IPC)', () => {
  const r = readFileBytes(xl);
  assert.strictEqual(Buffer.from(r.bytes).toString(), 'version-2');
  assert.strictEqual(r.hash, hashBuffer(Buffer.from('version-2')));
  const missing = readFileBytes(path.join(dir, 'nope.xlsx'));
  assert.strictEqual(missing.exists, false);
  assert.strictEqual(missing.bytes.length, 0);
});
check('bufferFromIpc: Uint8Array/ArrayBuffer/base64/empty', () => {
  assert.strictEqual(bufferFromIpc(new Uint8Array([65, 66])).toString(), 'AB');
  assert.strictEqual(bufferFromIpc(new Uint8Array([65, 66]).buffer).toString(), 'AB');
  const view = new Uint8Array([0, 65, 66, 0]).subarray(1, 3);
  assert.strictEqual(bufferFromIpc(view).toString(), 'AB');
  assert.strictEqual(bufferFromIpc(Buffer.from('AB').toString('base64')).toString(), 'AB');
  assert.strictEqual(bufferFromIpc(''), null);
  assert.strictEqual(bufferFromIpc(new Uint8Array(0)), null);
  assert.strictEqual(bufferFromIpc(null), null);
  assert.strictEqual(bufferFromIpc(42), null);
});
check('cleanupOrphanTmp: old ours removed, fresh/foreign kept (qa62)', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ml-orphan-'));
  const old = new Date(Date.now() - 48 * 3600e3);
  const mk = (name, when) => {
    const p = path.join(d, name); fs.writeFileSync(p, 'x');
    if (when) fs.utimesSync(p, when, when); return p;
  };
  mk('.shared-0123456789abcdef01234567.tmp', old);
  mk('.bak-rot-0123456789abcdef01234567.tmp', old);
  mk('Master-Leader_0123456789abcdef01234567.pdf', old);
  mk('data.xlsx.lock.dead-1-abc', old);
  mk('.shared-89abcdef0123456701234567.tmp', null); // fresh
  mk('user-file.txt', old);
  mk('.shared-nothex.tmp', old);
  const removed = cleanupOrphanTmp(d);
  assert.strictEqual(removed.length, 4);
  assert.ok(fs.existsSync(path.join(d, '.shared-89abcdef0123456701234567.tmp')));
  assert.ok(fs.existsSync(path.join(d, 'user-file.txt')));
  assert.ok(fs.existsSync(path.join(d, '.shared-nothex.tmp')));
  assert.deepStrictEqual(cleanupOrphanTmp(path.join(d, 'missing')), []);
  fs.rmSync(d, { recursive: true, force: true });
});

fs.rmSync(dir, { recursive: true, force: true });
fs.rmSync(cfgDir, { recursive: true, force: true });
console.log('\n' + passed + ' fileIO tests passed');
