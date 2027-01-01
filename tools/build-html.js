// نسخة HTML أحادية الملف لتجربة البرنامج على الجوال: node tools/build-html.js
const fs = require('fs'), path = require('path');
const app = path.join(__dirname, '..', 'app');
const read = p => fs.readFileSync(path.join(app, p), 'utf8');
const safe = js => js.replace(/<\/script/gi, '<\\/script');
function wrap(file, imports) {
  const names = [];
  const code = read(file)
    .replace(/^import\s+[^;]*?from\s+'[^']+';\s*$/gm, '')
    .replace(/^import\s+'[^']+';\s*$/gm, '')
    .replace(/^export\s*\{([^}]*)\};?/gm, (_, list) => { names.push(...list.split(',').map(s => s.trim()).filter(Boolean)); return ''; })
    .replace(/^export\s+(const|let|var|function|async function|class)\s+([\w$]+)/gm, (_, kind, name) => { names.push(name); return kind + ' ' + name; });
  if (/^\s*(import|export)\b[\s{]/m.test(code)) throw new Error('import/export غير معالج في ' + file);
  const uniq = [...new Set(names)];
  return (uniq.length ? `const {${uniq.join(',')}} = ` : '') + `(()=>{${imports || ''}\n${code}\nreturn {${uniq.join(',')}};\n})();\n`;
}
const bundle = [
  wrap('src/data/excel-repository.js'), wrap('src/data/merge.js'), wrap('src/shared/bridge.js'),
  wrap('src/core.bundle.js'), wrap('src/shared/clear-x.js'), wrap('src/features/suppliers/supply-lock.js'),
  wrap('src/data/shared-file.js', 'const mergeThreeWay = merge, mergeEq = eq;'),
  wrap('src/features/documents/documents-ui.js')
].join('');
let html = read('index.html')
  .replace(/^\s*<link rel="(manifest|icon)"[^>]*>\r?\n/gm, '')
  .replace(/<link rel="stylesheet" href="([^"]+)" \/>/g, (_, f) => `<style>\n${read(f)}\n</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${safe(read(f))}\n</script>`)
  .replace('<script type="module" src="src/main.js"></script>', () => `<script type="module">\n${safe(bundle)}\n</script>`);
fs.mkdirSync(path.join(__dirname, '..', 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'dist', 'Master-Leader-Mobile.html'), html);
console.log('dist/Master-Leader-Mobile.html', Math.round(html.length / 1024), 'KB');
