'use strict';
/*
 * تجميع شرائح النواة في وحدة ES واحدة: app/src/core.bundle.js
 *
 * لماذا التجميع؟ شرائح النواة (app/src/core-slices/**) مقسمة حسب المجال
 * للتحرير والمراجعة، لكنها تاريخياً تتشارك نطاقاً معجمياً واحداً: 977 إعلاناً
 * (دوال وحالة let/const) تُستدعى عبر حدود الشرائح، ودوال تُرفع عبرها،
 * ووحدات لاحقة ترقّع دوال نواة عبر window. عزل كل شريحة في وحدة مستقلة
 * كان سيتطلب إعادة تسمية آلاف المراجع بمخاطرة ارتداد عالية، فالحل الآمن:
 * الشرائح مصدر التحرير، وتُجمَّع بترتيب تنفيذها الأصلي نفسه في وحدة واحدة،
 * ثم تُعرَّض أسماؤها عبر جسر محدود (shared/bridge.js) لمعالجات onclick
 * والوحدات الأخرى. الوحدات المنفصلة أصلاً (دمج/ملف مشترك/توريد/سندات)
 * وحدات ES حقيقية مستقلة لا تمرّ من هنا.
 *
 * الاستخدام: node tools/assemble-renderer.js [--check]
 * --check يتحقق أن core.bundle.js الحالي مطابق للشرائح دون كتابة.
 * بعد أي تحرير لشريحة: شغّل الأداة ثم الفحص العميق قبل البناء.
 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SLICES_DIR = path.join(ROOT, 'app/src/core-slices');
const OUT = path.join(ROOT, 'app/src/core.bundle.js');
// كل الدوال وحالة let تُعرَّض بـgetter/setter حيّين على ربط النواة نفسه،
// فترقيع window.navigateTo من وحدة لاحقة يبدّل استدعاءات النواة الداخلية
// كما كان في النطاق العام (اكتُشف باختبار توصيف علّق على uiConfirm مرقّعة).

function sliceFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...sliceFiles(p));
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out.sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
}

// استخراج إعلانات المستوى الأعلى من نص النواة المجمّع (دوال + let/const/var
// بما فيها متعددة المعرّفات) لبناء جسر التعريض. الإعلانات في الشرائح على
// إزاحة 0-4 مسافات؛ المتداخلة أعمق من ذلك فلا تلتقطها هذه القاعدة.
function topLevelDecls(code) {
  const decls = [];
  const lines = code.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let m = line.match(/^ {0,4}(?:async )?function ([A-Za-z_$][\w$]*)\s*\(/);
    if (m) { decls.push(['function', m[1]]); continue; }
    m = line.match(/^ {4}(let|const|var) (.*)$/);
    if (!m) continue;
    // مسح المعرّفات حتى فاصلة منقوطة على عمق صفر (قد تمتد أسطراً)
    let rest = m[2], depth = 0, inStr = null, esc = false, tplDepth = [];
    const names = [];
    let expectName = true, done = false;
    for (let j = i; !done; j++) {
      const text = j === i ? rest : lines[j];
      if (text === undefined) break;
      for (let k = 0; k < text.length && !done; k++) {
        const ch = text[k], next = text[k + 1] || '';
        if (inStr) {
          if (esc) esc = false;
          else if (ch === '\\') esc = true;
          else if (inStr === '`' && ch === '$' && next === '{') { tplDepth.push(depth); depth++; inStr = null; k++; }
          else if (ch === inStr) inStr = null;
          continue;
        }
        if (ch === "'" || ch === '"' || ch === '`') { inStr = ch; continue; }
        if (ch === '/' && next === '/') break;
        if ('([{'.includes(ch)) depth++;
        else if (')]}'.includes(ch)) {
          depth--;
          if (tplDepth.length && depth === tplDepth[tplDepth.length - 1]) { tplDepth.pop(); inStr = '`'; }
        } else if (depth === 0 && ch === ';') done = true;
        else if (depth === 0 && ch === ',') expectName = true;
        else if (depth === 0 && expectName && /[A-Za-z_$]/.test(ch)) {
          const id = text.slice(k).match(/^[A-Za-z_$][\w$]*/)[0];
          names.push(id); k += id.length - 1; expectName = false;
        } else if (depth === 0 && expectName && (ch === '{' || ch === '[')) {
          // تفكيك: التقط المعرفات حتى إغلاقه (لا يوجد حالياً، احتياط)
          depth++; expectName = false;
        }
      }
    }
    for (const n of names) decls.push([m[1], n]);
  }
  return decls;
}

function build() {
  const files = sliceFiles(SLICES_DIR);
  const parts = files.map(f => fs.readFileSync(f, 'utf8').replace(/\n$/, ''));
  const code = parts.join('\n');
  const decls = topLevelDecls(code);
  const fns = decls.filter(d => d[0] === 'function').map(d => d[1]);
  const lets = decls.filter(d => d[0] === 'let' || d[0] === 'var').map(d => d[1]);
  const consts = decls.filter(d => d[0] === 'const').map(d => d[1]);
  const dup = decls.map(d => d[1]).filter((n, i, a) => a.indexOf(n) !== i);
  if (dup.length) throw new Error('duplicate top-level names: ' + [...new Set(dup)].join(','));
  const header = `// ملف مولّد — لا تحرّره يدوياً. المصدر: app/src/core-slices/** حسب المجال،\n` +
    `// والتجميع بأداة tools/assemble-renderer.js بترتيب التنفيذ الأصلي نفسه.\n` +
    `import { excelRepository } from './data/excel-repository.js';\n` +
    `import { exposeCore } from './shared/bridge.js';\n`;
  const stateEntries = [
    ...[...fns, ...lets].map(n => `  get ${n}() { return ${n}; }, set ${n}(v) { ${n} = v; },`),
    ...consts.map(n => `  get ${n}() { return ${n}; },`),
  ].join('\n');
  const footer = `\n// ===== جسر محدود: تعريض أسماء النواة بربط حيّ لمعالجات onclick والوحدات الأخرى =====\n` +
    `exposeCore({\n${stateEntries}\n});\n`;
  return { text: header + code + '\n' + footer, files, decls };
}

const { text, files, decls } = build();
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur !== text) { console.error('core.bundle.js لا يطابق الشرائح — شغّل: node tools/assemble-renderer.js'); process.exit(1); }
  console.log(`bundle مطابق: ${files.length} شريحة، ${decls.length} إعلاناً`);
} else {
  fs.writeFileSync(OUT, text);
  console.log(`كُتب app/src/core.bundle.js من ${files.length} شريحة، ${decls.length} إعلاناً ` +
    `(${decls.filter(d => d[0] === 'function').length} دالة، ${decls.filter(d => d[0] !== 'function').length} حالة)`);
}
