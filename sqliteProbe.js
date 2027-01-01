'use strict';
/*
 * qa62 مرحلة ١ — بوابة محرك SQLite فقط، لا هجرة ولا تغيير مسار حفظ.
 *
 * لا يعمل هذا الملف في التشغيل العادي إطلاقاً: العملية الرئيسية تستدعيه فقط
 * إن وُجد متغير البيئة ML_ENGINE_PROBE=<مسار ملف نتيجة JSON>، فيفتح قاعدة
 * SQLite مؤقتة عبر node:sqlite المدمجة في Node داخل Electron، يكتب ويقرأ
 * ويتحقق من السلامة، يحذف القاعدة المؤقتة، يكتب النتيجة JSON ويخرج البرنامج
 * قبل أي نافذة/خادم/بيانات. الغرض إثبات أن المحرك يعمل داخل الحزمة المبنية
 * نفسها (Portable/Setup المستخرجتان) قبل بناء أي تخزين عليه في مرحلة ٢.
 * عند وصول خدمة قاعدة البيانات الحقيقية يُحذف هذا المسبار.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

function runEngineProbe(outPath) {
  const result = {
    ok: false,
    probe: 'ml-engine-probe',
    versions: {
      electron: process.versions.electron || null,
      node: process.versions.node || null,
      chrome: process.versions.chrome || null,
      v8: process.versions.v8 || null
    },
    platform: process.platform,
    arch: process.arch
  };
  const dbPath = path.join(os.tmpdir(), 'ml-engine-probe-' + process.pid + '.db');
  let db = null;
  try {
    const { DatabaseSync } = require('node:sqlite');
    db = new DatabaseSync(dbPath);
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
    result.journalMode = db.prepare('PRAGMA journal_mode').get().journal_mode;
    result.sqliteVersion = db.prepare('SELECT sqlite_version() AS v').get().v;
    db.exec('CREATE TABLE probe (id INTEGER PRIMARY KEY, name TEXT, amount REAL)');
    const ins = db.prepare('INSERT INTO probe (name, amount) VALUES (?, ?)');
    db.exec('BEGIN');
    ins.run('مورد النور', 1234.5);
    ins.run('عنب', 100);
    db.exec('COMMIT');
    const rows = db.prepare('SELECT id, name, amount FROM probe ORDER BY id').all()
      .map(r => ({ id: Number(r.id), name: r.name, amount: Number(r.amount) }));
    result.rows = rows;
    result.integrity = db.prepare('PRAGMA integrity_check').get().integrity_check;
    db.close();
    db = null;
    // إعادة فتح: البيانات باقية على القرص لا في الذاكرة فقط
    const db2 = new DatabaseSync(dbPath, { readOnly: true });
    result.reopenCount = Number(db2.prepare('SELECT COUNT(*) AS c FROM probe').get().c);
    db2.close();
    result.ok = rows.length === 2 && rows[0].name === 'مورد النور' &&
      rows[0].amount === 1234.5 && result.integrity === 'ok' &&
      result.reopenCount === 2;
  } catch (e) {
    result.error = String((e && e.message) || e);
  } finally {
    if (db) { try { db.close(); } catch (e) {} }
    for (const suffix of ['', '-wal', '-shm', '-journal']) {
      try { fs.unlinkSync(dbPath + suffix); } catch (e) {}
    }
  }
  try { fs.writeFileSync(outPath, JSON.stringify(result, null, 2), 'utf8'); } catch (e) {}
  return result;
}

module.exports = { runEngineProbe };
