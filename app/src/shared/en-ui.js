// الواجهة الإنجليزية للنصوص المكتوبة بالعربية مباشرة (بلا data-i18n): الشاشات والنوافذ
// والأزرار والرسائل. لا تمسّ أسماء الأصناف والموردين والمحل ولا المطبوعات.
(function(){
 var D=window.ML_EN||{},AR=/[\u0621-\u064a]/,store=new WeakMap(),attrStore=new WeakMap();
 var ATTRS=['placeholder','title','aria-label'];
 // كلمات ثابتة تُترجم حتى داخل خلايا الجداول (الحالة والوحدة)
 var CELL={};['فعال','ملغي','حبة','باكت','كرتون','كيس','علبة','صندوق','شدة','درزن','كيلو','كيلوغرام','غرام','لتر','متر','بدون وحدة','كل الموردين','الكل'].forEach(function(k){CELL[k]=1});
 var keys=Object.keys(D).filter(function(k){return k.replace(/[^\u0621-\u064a]/g,'').length>1}).sort(function(a,b){return b.length-a.length});
 var re=keys.length?new RegExp('(^|[^\\u0621-\\u064a])('+keys.map(function(k){return k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}).join('|')+')(?![\\u0621-\\u064a])','g'):null;
 function isEn(){return document.documentElement.lang==='en'}
 function has(k){return Object.prototype.hasOwnProperty.call(D,k)}
 // أسماء المستخدم تُحجب قبل ترجمة العبارات المركبة ثم تُعاد كما هي
 function userNames(){
  var out={};function add(v){v=String(v||'').trim();if(v.length>1&&AR.test(v))out[v]=1}
  try{unitRecords.forEach(function(r){add(r.name);add(r.itemName)})}catch(e){}
  try{suppliers.forEach(function(s){add(s.name)})}catch(e){}
  try{users.forEach(function(u){add(u.username)})}catch(e){}
  return Object.keys(out).sort(function(a,b){return b.length-a.length});
 }
 // وقت مكتوب بالأرقام العربية (مرآة Excel)
 function digits(s){return s.replace(/[\u0660-\u0669]/g,function(c){return c.charCodeAt(0)-0x660}).replace(/(\d:\d\d(?::\d\d)?)\s*([صم])(?![\u0621-\u064a])/g,function(m,t,p){return t+(p==='ص'?' AM':' PM')})}
 function line(s){
  s=digits(s);
  var key=s.replace(/\s+/g,' ').trim();if(!key||!AR.test(key))return s;
  var lead=s.match(/^\s*/)[0],tail=s.match(/\s*$/)[0];
  if(has(key))return lead+D[key]+tail;
  if(!re)return s;
  var kept=[];
  userNames().forEach(function(n){if(key.indexOf(n)>=0){key=key.split(n).join('\u0001'+kept.length+'\u0001');kept.push(n)}});
  key=key.replace(re,function(m,p,k){return p+D[k]});
  key=key.replace(/\u0001(\d+)\u0001/g,function(m,i){return kept[+i]});
  return lead+key+tail;
 }
 function tr(s){return String(s).split('\n').map(line).join('\n')}
 window.mlTranslate=tr;
 function blocked(el){return !el||!!el.closest('script,style,textarea,#printInvoiceArea,#printArea,[data-no-tr]')}
 function text(n){
  var raw=n.nodeValue;if(!raw||!AR.test(raw))return;
  var el=n.parentElement;if(blocked(el))return;
  var td=el.closest('td');
  // خلايا البيانات تبقى كما أدخلها المستخدم
  if(td&&td.colSpan<2&&!el.closest('button,select,tfoot,label,th,.r23-tot,[class*="total"]')&&!CELL[raw.replace(/\s+/g,' ').trim()])return;
  var out=tr(raw);if(out===raw)return;
  store.set(n,{ar:raw,en:out});n.nodeValue=out;
 }
 function attrs(el){
  if(el.closest('#printInvoiceArea,[data-no-tr]'))return;
  ATTRS.concat(el.tagName==='INPUT'&&/^(button|submit)$/.test(el.type)?['value']:[]).forEach(function(a){
   var v=el.getAttribute(a);if(!v||!AR.test(v))return;
   var out=tr(v);if(out===v)return;
   var m=attrStore.get(el)||{};m[a]={ar:v,en:out};attrStore.set(el,m);el.setAttribute(a,out);
  });
 }
 function restore(n){
  if(n.nodeType===3){var s=store.get(n);if(s){if(n.nodeValue===s.en)n.nodeValue=s.ar;store.delete(n)}return}
  var m=attrStore.get(n);if(m){Object.keys(m).forEach(function(a){if(n.getAttribute(a)===m[a].en)n.setAttribute(a,m[a].ar)});attrStore.delete(n)}
 }
 function walk(root,en){
  if(!root)return;
  if(root.nodeType===3){if(en)text(root);else restore(root);return}
  if(root.nodeType!==1)return;
  var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT),n=root;
  do{if(!en)restore(n);else if(n.nodeType===3)text(n);else attrs(n)}while((n=w.nextNode()));
 }
 new MutationObserver(function(list){
  var en=isEn();
  list.forEach(function(m){
   if(m.type==='attributes'){
    if(m.attributeName==='lang'){walk(document.body,en)}
    else if(en)attrs(m.target);
    return;
   }
   if(!en)return;
   if(m.type==='characterData'){text(m.target);return}
   m.addedNodes.forEach(function(x){walk(x,true)});
  });
 }).observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['lang'].concat(ATTRS)});
 ['confirm','alert','prompt'].forEach(function(name){
  var orig=window[name];if(!orig)return;
  window[name]=function(msg,def){var m=isEn()&&msg!=null?tr(msg):msg;return name==='prompt'?orig.call(window,m,def):orig.call(window,m)};
 });
})();
