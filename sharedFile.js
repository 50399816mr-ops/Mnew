'use strict';
/*
 * ملف Excel مشترك على مجلد شبكة (بلا خادم): قفل يسمح لجهاز واحد بالكتابة،
 * ولا يُكتب إلا إن كان الملف كما قرأه هذا الجهاز آخر مرة (بصمته). وإلا
 * يُعاد «تعارض» فتدمج الواجهة ثم تعيد المحاولة. لا يُنشأ ملف مفقود أبداً،
 * حتى لا يتحول انقطاع الشبكة إلى ملف فارغ أو ملف آخر.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { hashBuffer, validateXlsxBuffer, writeTmpExclusive, backupBeforeReplace } = require('./fileIO');

const STALE_MS = 30000; // قفل بلا نبض طوال هذه المدة = جهاز انطفأ
const WAIT_MS = 45000; // qa43: الانتظار أطول من مهلة السرقة حتى لا يفشل أولاً
const HEARTBEAT_MS = 5000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lockPath = (p) => p + '.lock';
const readCache = new Map();
const seenLocks = new Map(); // مسار القفل -> {owner, since} بساعة هذا الجهاز فقط

function readOwner(p) { try { return fs.readFileSync(p, 'utf8'); } catch (e) { return null; } }

async function acquire(filePath, opts) {
  const lock = lockPath(filePath);
  const me = process.pid + '-' + crypto.randomBytes(8).toString('hex');
  const start = Date.now();
  for (;;) {
    try {
      fs.writeFileSync(lock, me, { flag: 'wx' });
      seenLocks.delete(lock);
      return me;
    } catch (e) {
      // EPERM/EACCES/EBUSY يظهر على ويندوز أثناء حذف القفل من جهاز آخر
      if (!['EEXIST', 'EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
    }
    // qa45: قفل على شكل مجلد يُشخَّص فوراً لا بعد مهلة الانتظار كاملة
    try {
      if (fs.statSync(lock).isDirectory())
        throw new Error('مسار قفل الملف المشترك مجلد لا ملف (' + lock + ') — احذف هذا المجلد ثم أعد المحاولة.');
    } catch (e) { if (/مجلد لا ملف/.test(e.message)) throw e; }
    const ownerRaw = readOwner(lock);
    const owner = ownerRaw === null ? null : ownerRaw.split('|')[0];
    const seen = seenLocks.get(lock);
    if (owner !== null) {
      // qa49: الحكم برصد تغيّر mtime كما يُشاهَد بساعة هذا الجهاز عبر الزمن،
      // لا بمقارنته المطلق بساعة القارئ: مالك حي نبضته تلمس mtime فيتغير
      // المشاهَد ولو تأخرت ساعة جهازه 120 ثانية فلا يُسرق، وقفل ميت mtime
      // في المستقبل يثبت المشاهَد فيُسترد بعد المهلة بلا تغيّر
      let mtimeMs = null;
      try { mtimeMs = fs.statSync(lock).mtimeMs; } catch (e) {}
      if (!seen || seen.owner !== owner || seen.raw !== ownerRaw || seen.mtimeMs !== mtimeMs)
        seenLocks.set(lock, { owner, raw: ownerRaw, mtimeMs, since: Date.now() });
      else if (Date.now() - seen.since > ((opts && opts.staleMs) || STALE_MS)) {
        // إعادة التسمية تنجح لجهاز واحد فقط
        const dead = lock + '.dead-' + me;
        try {
          fs.renameSync(lock, dead);
          const moved = readOwner(dead);
          if (moved !== null && moved.split('|')[0] === owner) fs.unlinkSync(dead);
          else {
            // qa47: المنقول قفل مالك جديد ظهر في السباق — يُعاد مكانه لا يُحذف
            try { fs.linkSync(dead, lock); fs.unlinkSync(dead); }
            catch (e2) {
              if (!fs.existsSync(lock)) { try { fs.renameSync(dead, lock); } catch (e3) {} }
              else { try { fs.unlinkSync(dead); } catch (e3) {} }
            }
          }
        } catch (e) {}
        seenLocks.delete(lock);
        continue;
      }
    }
    if (Date.now() - start > ((opts && opts.waitMs) || WAIT_MS)) {
      throw new Error('ملف البيانات مشغول من جهاز آخر — ستُعاد المحاولة تلقائياً');
    }
    await sleep(40 + Math.random() * 120);
  }
}

function ownerOf(filePath) {
  const raw = readOwner(lockPath(filePath));
  return raw === null ? null : raw.split('|')[0];
}
function release(filePath, me) {
  const lock = lockPath(filePath);
  if (ownerOf(filePath) !== me) return;
  try {
    // qa45: نقل ذري لاسم خاص ثم فحص ثم حذف — سباق فحص-ثم-حذف لا يحذف قفل مالك جديد
    const grave = lock + '.rel-' + crypto.randomBytes(8).toString('hex');
    fs.renameSync(lock, grave);
    const moved = readOwner(grave);
    if (moved !== null && moved.split('|')[0] === me) fs.unlinkSync(grave);
    else {
      // qa47: إعادة القفل المنقول برابط صلب يفشل إن وُجد قفل جديد،
      // فلا يُستبدل قفل مالك جديد أبداً
      try { fs.linkSync(grave, lock); fs.unlinkSync(grave); }
      catch (e2) {
        if (!fs.existsSync(lock)) { try { fs.renameSync(grave, lock); } catch (e3) {} }
        else { try { fs.unlinkSync(grave); } catch (e3) {} }
      }
    }
  } catch (e) {}
}
// qa43: نبض دوري أثناء الكتابة حتى لا يُسرق قفل كتابة طويلة على شبكة بطيئة
// qa47: النبضة لمس mtime القفل فقط — لا rename يستبدل قفل مالك جديد ظهر
// في سباق ضيق، ولا ملف tmp يتسرب عند فشل الاستبدال على SMB
function startHeartbeat(filePath, me, opts) {
  const ms = (opts && opts.heartbeatMs) || HEARTBEAT_MS;
  const timer = setInterval(() => {
    try {
      if (ownerOf(filePath) !== me) return;
      const now = new Date();
      fs.utimesSync(lockPath(filePath), now, now);
    } catch (e) {}
  }, ms);
  if (timer.unref) timer.unref();
  return () => clearInterval(timer);
}

// القراءة: يرمي إن تعذّر الوصول. محاولات قصيرة لتجاوز لحظة الاستبدال.
async function readShared(filePath) {
  let last;
  // لا نعيد قراءة الملف كاملاً عبر الشبكة كل ثانيتين إن لم يتغير
  try {
    const st = fs.statSync(filePath);
    const c = readCache.get(filePath);
    // qa38: نفس الحجم وmtime لا يكفيان (دقة زمن خشنة على الشبكة) — ino/ctime
    // يتغيران عند الاستبدال، والكاش ينتهي بعد 15 ثانية على أي حال
    if (c && c.mtimeMs === st.mtimeMs && c.size === st.size &&
        c.ino === st.ino && c.ctimeMs === st.ctimeMs && Date.now() - c.at < 15000) return c.result;
  } catch (e) { /* تعالجه الحلقة التالية */ }
  let corrupt = false;
  for (let i = 0; i < 10; i++) {
    try {
      const st = fs.statSync(filePath);
      const buf = fs.readFileSync(filePath);
      if (buf.length && !validateXlsxBuffer(buf).ok) {
        // qa47: الملف مقروء لكنه ليس XLSX صالحاً — تلف لا انقطاع شبكة؛
        // محاولات قصيرة لتجاوز لحظة استبدال، ثم إيقاف معلن بلا دوران
        corrupt = true;
        last = new Error('الملف المشترك تالف أو ليس مصنّف Excel صالحاً؛ لم يُكتب فوقه ولم يُمسح شيء');
        await sleep(100);
        continue;
      }
      const result = { bytes: new Uint8Array(buf), hash: hashBuffer(buf), name: path.basename(filePath) };
      readCache.set(filePath, { mtimeMs: st.mtimeMs, size: st.size, ino: st.ino, ctimeMs: st.ctimeMs, at: Date.now(), result });
      return result;
    } catch (e) { corrupt = false; last = e; await sleep(100); }
  }
  if (corrupt) {
    const err = new Error(last.message);
    err.code = 'SHARED_CORRUPT';
    err.corrupt = true;
    err.noRetry = true;
    throw err;
  }
  throw new Error('تعذّر الوصول إلى الملف المشترك (' + (last.code || last.message) + ')');
}

async function writeShared(filePath, buf, expectedHash, opts) {
  const valid = validateXlsxBuffer(buf);
  if (!valid.ok) throw new Error(valid.error);
  fs.statSync(filePath); // ملف مفقود = الشبكة مقطوعة أو نُقل الملف: لا ننشئه
  const me = await acquire(filePath, opts);
  const stopHeartbeat = startHeartbeat(filePath, me, opts);
  try {
    const old = fs.readFileSync(filePath);
    const oldHash = hashBuffer(old);
    // qa45: ملف فارغ وexpectedHash=null تعني «لا محتوى متوقع» لا تعارضاً أبدياً
    const expected = (old.length === 0 && (expectedHash || null) === null) ? oldHash : expectedHash;
    if (oldHash !== expected) { readCache.delete(filePath); return { conflict: true, hash: oldHash }; }
    if (oldHash === hashBuffer(buf)) { readCache.delete(filePath); return { conflict: false, hash: oldHash, unchanged: true, name: path.basename(filePath) }; }
    backupBeforeReplace(filePath, old); // qa45: .bak سليم قبل الاستبدال
    const tmpFile = writeTmpExclusive(path.dirname(filePath), '.shared-', buf);
    try {
      // ويندوز يرفض الاستبدال ما دام جهاز آخر يقرأ الملف: نعيد المحاولة
      for (let i = 0; ; i++) {
        // qa45: إعادة فحص الملكية والمحتوى داخل الحلقة قبل كل محاولة
        if (ownerOf(filePath) !== me) { readCache.delete(filePath); return { conflict: true, hash: oldHash }; }
        let nowHash = null;
        try { nowHash = hashBuffer(fs.readFileSync(filePath)); } catch (e) {}
        if (nowHash !== expected) { readCache.delete(filePath); return { conflict: true, hash: nowHash }; }
        try { fs.renameSync(tmpFile, filePath); break; }
        catch (e) {
          if (i >= 40) throw new Error('تعذّر استبدال الملف المشترك — هل هو مفتوح في Excel؟');
          await sleep(100);
        }
      }
    } finally { try { fs.unlinkSync(tmpFile); } catch (e) {} }
    readCache.delete(filePath);
    return { conflict: false, hash: hashBuffer(buf), name: path.basename(filePath) };
  } finally {
    stopHeartbeat();
    release(filePath, me);
  }
}

module.exports = { readShared, writeShared, acquire, release, startHeartbeat, ownerOf };

// qa64: كتابة لقطة Excel المشتركة من ملف مؤقت بثّياً تحت القفل نفسه،
// بلا تحميل المصنف في الذاكرة. expectedHash بصمة ما قرأناه آخر مرة.
async function writeSharedFile(filePath, tmpPath, expectedHash, opts) {
  const { hashFileStreaming } = require('./dbService');
  fs.statSync(filePath);
  const me = await acquire(filePath, opts);
  const stopHeartbeat = startHeartbeat(filePath, me, opts);
  try {
    const oldHash = await hashFileStreaming(filePath);
    const st = fs.statSync(filePath);
    const expected = (st.size === 0 && (expectedHash || null) === null) ? oldHash : expectedHash;
    if (oldHash !== expected) { readCache.delete(filePath); return { conflict: true, hash: oldHash }; }
    const newHash = await hashFileStreaming(tmpPath);
    if (oldHash === newHash) {
      readCache.delete(filePath);
      return { conflict: false, hash: oldHash, unchanged: true, name: path.basename(filePath) };
    }
    // .bak بثّياً قبل الاستبدال
    try {
      const bakTmp = writeTmpExclusive(path.dirname(filePath), '.bak-', Buffer.alloc(0));
      fs.copyFileSync(filePath, bakTmp);
      fs.renameSync(bakTmp, filePath + '.bak');
    } catch (e) { /* النسخة الاحتياطية لا توقف اللقطة */ }
    for (let i = 0; ; i++) {
      if (ownerOf(filePath) !== me) { readCache.delete(filePath); return { conflict: true, hash: oldHash }; }
      let nowHash = null;
      try { nowHash = await hashFileStreaming(filePath); } catch (e) {}
      if (nowHash !== expected) { readCache.delete(filePath); return { conflict: true, hash: nowHash }; }
      try { fs.renameSync(tmpPath, filePath); break; }
      catch (e) {
        if (i >= 40) throw new Error('تعذّر استبدال الملف المشترك — هل هو مفتوح في Excel؟');
        await sleep(100);
      }
    }
    readCache.delete(filePath);
    return { conflict: false, hash: newHash, name: path.basename(filePath) };
  } finally {
    stopHeartbeat();
    release(filePath, me);
  }
}
module.exports.writeSharedFile = writeSharedFile;
