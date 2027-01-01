'use strict';
/* تصدير Access (.accdb) حقيقي على ويندوز عبر محرك Microsoft ACE
   (ADODB/ADOX من PowerShell)، ثم قراءة الملف راجعاً بمكتبة محلية
   للتحقق من الجداول وعدد الصفوف قبل إعلان النجاح.
   إن لم يوجد محرك ACE على الجهاز يفشل التصدير برسالة واضحة ولا
   يُدّعى نجاح، وملف الحفظ الأساسي (Excel) لا يتأثر إطلاقاً. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { writeTmpExclusive, backupBeforeReplace } = require('./fileIO');

const MAX_ROWS = 2000000;
// qa49: لا سطر جديد/حرف تحكم في اسم جدول أو عمود
const NAME_RE = /^[^\[\];'"\u0000-\u001f\u007f]{1,64}$/;

function validateAccessPayload(payload) {
  const tables = payload && payload.tables;
  if (!Array.isArray(tables) || !tables.length || tables.length > 40) {
    throw new Error('بيانات تصدير Access غير صالحة');
  }
  let total = 0;
  const seenTables = new Set();
  tables.forEach(t => {
    if (!t || !NAME_RE.test(String(t.name || ''))) throw new Error('اسم جدول غير صالح في تصدير Access');
    if (String(t.name) !== String(t.name).trim())
      throw new Error('اسم جدول بمسافة في أوله أو آخره في تصدير Access: ' + t.name);
    const tk = String(t.name).trim().toLowerCase();
    if (seenTables.has(tk)) throw new Error('اسم جدول مكرر في تصدير Access: ' + t.name);
    seenTables.add(tk);
    if (!Array.isArray(t.columns) || !t.columns.length || t.columns.length > 200) {
      throw new Error('أعمدة جدول غير صالحة في تصدير Access');
    }
    const seenCols = new Set();
    t.columns.forEach(c => {
      if (!c || !NAME_RE.test(String(c.name || '')) || !['text', 'memo', 'double'].includes(c.type)) {
        throw new Error('عمود غير صالح في تصدير Access');
      }
      // qa47: عمودان يختلفان بمسافة أخيرة يصطدمان في Access — يُرفضان
      if (String(c.name) !== String(c.name).trim())
        throw new Error('اسم عمود بمسافة في أوله أو آخره في تصدير Access: ' + c.name);
      const ck = String(c.name).trim().toLowerCase();
      if (seenCols.has(ck)) throw new Error('اسم عمود مكرر في تصدير Access: ' + c.name);
      seenCols.add(ck);
    });
    if (!Array.isArray(t.rows)) throw new Error('صفوف جدول غير صالحة في تصدير Access');
    total += t.rows.length;
    t.rows.forEach(r => {
      if (!Array.isArray(r) || r.length !== t.columns.length) {
        throw new Error('صف غير مطابق لأعمدة جدوله في تصدير Access');
      }
      // qa45: لا قص صامت 255 ولا قيمة رقمية باطلة تصل PowerShell
      t.columns.forEach((c, i) => {
        const v = r[i];
        if (v === null || v === undefined) return;
        // qa49: boolean/كائن/مصفوفة في text/memo تُرفض لا تصير اسم نوعها
        if ((c.type === 'text' || c.type === 'memo') &&
            typeof v !== 'string' && !(typeof v === 'number' && Number.isFinite(v)))
          throw new Error('قيمة نصية غير صالحة في عمود ' + c.name + ' في تصدير Access');
        if (c.type === 'text' && String(v).length > 255)
          throw new Error('نص أطول من 255 في عمود ' + c.name + ' — يجب أن يكون memo لا text');
        // qa47+qa49: ' '/true/كائن و'0x10' وأشباهها في double تُرفض؛
        // النص الرقمي المقبول عشري صارم فقط كما يقبله PowerShell [double]
        if (c.type === 'double' && (typeof v === 'boolean' ||
            (typeof v !== 'number' && typeof v !== 'string') ||
            (typeof v === 'string' &&
              !/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(v.trim())) ||
            !Number.isFinite(Number(v))))
          throw new Error('قيمة غير رقمية في عمود ' + c.name + ' في تصدير Access');
      });
    });
  });
  if (total > MAX_ROWS) throw new Error('بيانات تصدير Access أكبر من الحد المسموح');
  return tables;
}

function verifyAccessFile(filePath, tables) {
  const MDBReader = require('./accessReader.cjs').default;
  const reader = new MDBReader(fs.readFileSync(filePath));
  const names = reader.getTableNames();
  const counts = {};
  tables.forEach(t => {
    if (!names.includes(t.name)) throw new Error('جدول مفقود في ملف Access المصدَّر: ' + t.name);
    const table = reader.getTable(t.name);
    const got = table.rowCount;
    counts[t.name] = got;
    if (got !== t.rows.length) {
      throw new Error(`عدد صفوف جدول ${t.name} في ملف Access (${got}) لا يطابق البيانات (${t.rows.length})`);
    }
    // qa45: مقارنة محتوى لا عدد صفوف فقط
    const data = table.getData();
    t.rows.forEach((row, ri) => {
      t.columns.forEach((c, ci) => {
        const want = row[ci];
        const cell = data[ri] ? data[ri][c.name] : undefined;
        if (c.type === 'double') {
          const w = want === null || want === undefined ? 0 : Number(want);
          const g = cell === null || cell === undefined ? 0 : Number(cell);
          if (!(Math.abs(w - g) <= Math.max(1e-9, Math.abs(w) * 1e-9)))
            throw new Error('محتوى Access لا يطابق المطلوب في ' + t.name + '/' + c.name);
        } else {
          const w = want === null || want === undefined ? '' : String(want);
          const g = cell === null || cell === undefined ? '' : String(cell);
          if (w !== g) throw new Error('محتوى Access لا يطابق المطلوب في ' + t.name + '/' + c.name);
        }
      });
    });
  });
  return counts;
}

function runPowerShell(scriptPath, payloadPath, outPath, timeoutMs, exe) {
  return new Promise((resolve, reject) => {
    const proc = spawn(exe || 'powershell.exe', [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
      '-File', scriptPath, '-PayloadPath', payloadPath, '-OutPath', outPath
    ], { windowsHide: true });
    let out = '', err = '';
    const timer = setTimeout(() => {
      try { proc.kill(); } catch (e) {}
      reject(new Error('انتهت مهلة إنشاء ملف Access'));
    }, timeoutMs || 10 * 60 * 1000);
    proc.stdout.on('data', d => { out += d; });
    proc.stderr.on('data', d => { err += d; });
    proc.on('error', e => { clearTimeout(timer); reject(e); });
    proc.on('close', code => {
      clearTimeout(timer);
      if (code === 0 && /ACCESS_EXPORT_OK/.test(out)) resolve(out);
      else reject(new Error((err || out || ('رمز خروج ' + code)).trim().slice(0, 800)));
    });
  });
}

/* يبني ملف Access في مسار مؤقت بجانب الهدف، يتحقق منه قراءةً راجعة،
   ثم ينقله إلى الهدف. أي فشل يزيل المؤقت ويبقي الهدف السابق كما هو. */
async function buildAccessFile({ payload, targetPath, scriptPath, tmpDir }) {
  const tables = validateAccessPayload(payload);
  if (process.platform !== 'win32') {
    throw new Error('تصدير Access يعمل على ويندوز فقط (يحتاج محرك Microsoft Access ACE)');
  }
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  // qa45: أسماء مؤقتة عشوائية حصرية لا متوقعة تتبع symlink
  const tmpSeed = writeTmpExclusive(dir, '.access-export-', Buffer.alloc(0));
  const tmpAccdb = tmpSeed.replace(/\.tmp$/, '.accdb');
  fs.renameSync(tmpSeed, tmpAccdb);
  fs.unlinkSync(tmpAccdb); // ADOX ينشئ الملف نفسه؛ الاسم محجوز عشوائياً
  const payloadPath = writeTmpExclusive(tmpDir || dir, 'access-export-',
    Buffer.from(JSON.stringify({ tables }), 'utf8'));
  try {
    try {
      try {
        await runPowerShell(scriptPath, payloadPath, tmpAccdb);
      } catch (first) {
        // أوفيس 32 بت على ويندوز 64: محرك ACE لا يراه إلا PowerShell 32 بت
        const ps32 = path.join(process.env.SystemRoot || 'C:\\Windows', 'SysWOW64', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
        if (!/not registered/i.test(String(first && first.message)) || !fs.existsSync(ps32)) throw first;
        await runPowerShell(scriptPath, payloadPath, tmpAccdb, 0, ps32);
      }
    } catch (e) {
      const msg = String(e && e.message || e);
      if (/provider|ACE|OLEDB|not registered|غير مسجل/i.test(msg)) {
        throw new Error('محرك Microsoft Access (ACE) غير مثبت على هذا الجهاز، فتعذّر إنشاء ملف Access. ثبّت Microsoft Access أو مكوّن Access Database Engine ثم حاول مجدداً، أو صدّر Excel.');
      }
      throw new Error('تعذّر إنشاء ملف Access: ' + msg);
    }
    if (!fs.existsSync(tmpAccdb) || !fs.statSync(tmpAccdb).size) {
      throw new Error('لم يُنشأ ملف Access على القرص');
    }
    const counts = verifyAccessFile(tmpAccdb, tables);
    // qa45: .bak قبل الاستبدال ولا copy فوق الهدف مباشرة
    let previous = null;
    try { previous = fs.readFileSync(targetPath); } catch (e) {}
    backupBeforeReplace(targetPath, previous);
    fs.renameSync(tmpAccdb, targetPath);
    return { size: fs.statSync(targetPath).size, counts };
  } finally {
    try { fs.unlinkSync(payloadPath); } catch (e) {}
    try { if (fs.existsSync(tmpAccdb)) fs.unlinkSync(tmpAccdb); } catch (e) {}
  }
}

module.exports = { validateAccessPayload, verifyAccessFile, buildAccessFile };
