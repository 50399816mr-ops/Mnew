// أي خلية لا تتسع لما كُتب فيها تكبر تلقائياً (وأولها الكمية).
(function(){
 var ctx=document.createElement('canvas').getContext('2d');
 var SKIP='#printInvoiceArea,#printPreviewBox,#invDesignPreviewWrap';
 function need(el){
  var cs=getComputedStyle(el),v=el.tagName==='SELECT'?((el.options[el.selectedIndex]||{}).text||''):el.value;
  ctx.font=cs.fontStyle+' '+cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
  return Math.ceil(ctx.measureText(v).width+parseFloat(cs.paddingLeft)+parseFloat(cs.paddingRight)+parseFloat(cs.borderLeftWidth)+parseFloat(cs.borderRightWidth)+4);
 }
 // العرض بوحدة CSS نفسها التي يُقاس بها النص (offsetWidth يتأثر بالتكبير zoom)
 function own(el){var cs=getComputedStyle(el);return el.clientWidth+parseFloat(cs.borderLeftWidth)+parseFloat(cs.borderRightWidth)}
 function colIndex(cell){var n=0,c=cell;while((c=c.previousElementSibling))n+=c.colSpan||1;return n}
 // توزيع أعمدة الجدول من عرضها الأصلي في كل مرة (لا تتراكم التغييرات):
 // العمود الضيق يأخذ من فائض الأعمدة الأخرى، ولا يخسر أي عمود أكثر من ثلث عرضه
 function fitTable(table){
  var cols=table.querySelectorAll('colgroup col');
  if(!cols.length||!table.clientWidth)return;
  var row=table.tHead&&Array.prototype.slice.call(table.tHead.rows).reverse().find(function(r){return r.cells.length===cols.length});
  if(!row&&table.tBodies[0])row=Array.prototype.find.call(table.tBodies[0].rows,function(r){return r.cells.length===cols.length});
  if(!row)return;
  cols.forEach(function(c){if(c.dataset.mlSet!==undefined&&c.style.width===c.dataset.mlSet)c.style.width=c.dataset.mlOrig;delete c.dataset.mlSet});
  var w=Array.prototype.map.call(row.cells,function(c){return c.clientWidth});
  var sum=w.reduce(function(a,b){return a+b},0);if(!(sum>0))return;
  var req=w.map(function(){return 0});
  // يُقاس بحجم الخط الأصلي لا المصغَّر من مرة سابقة
  table.querySelectorAll('[data-ml-font]').forEach(function(el){el.style.removeProperty('font-size');delete el.dataset.mlFont});
  table.querySelectorAll('tbody input,tbody select').forEach(function(el){
   if(!plain(el)||!el.value)return;
   var cell=el.closest('td'),i=cell?colIndex(cell):-1,have=own(el);
   if(i<0||i>=w.length||cell.colSpan>1||!(have>4))return;
   var r=need(el)+(cell.clientWidth-have);if(r>req[i])req[i]=r;
  });
  // الأرقام والمجاميع وكلمات العناوين لا تنكسر في وسطها
  function wordNeed(cell){
   var cs=getComputedStyle(cell),max=0;
   ctx.font=cs.fontStyle+' '+cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
   cell.textContent.split(/\s+/).forEach(function(t){if(t)max=Math.max(max,ctx.measureText(t).width)});
   return max?Math.ceil(max+parseFloat(cs.paddingLeft)+parseFloat(cs.paddingRight)+3+(cell.querySelector('input[type=checkbox]')?22:0)):0;
  }
  function textCells(t){
   Array.prototype.forEach.call(t.rows,function(r){
    var i=0;Array.prototype.forEach.call(r.cells,function(c){
     if(c.colSpan===1&&i<w.length&&!c.querySelector('input:not([type=checkbox]),select,textarea')){var n=wordNeed(c);if(n>req[i])req[i]=n}
     i+=c.colSpan||1})});
  }
  if(table.rows.length<300){
   textCells(table);
   if(table.dataset.tbl)document.querySelectorAll('table[data-tbl="'+table.dataset.tbl+'"]').forEach(function(t){if(t!==table)textCells(t)});
  }
  var lack=w.map(function(x,i){return Math.max(0,req[i]-x)});
  var spare=w.map(function(x,i){return lack[i]?0:Math.max(0,x-Math.max(req[i],x*0.55))});
  var L=lack.reduce(function(a,b){return a+b},0),S=spare.reduce(function(a,b){return a+b},0);
  if(L<1||S<1)return;
  var move=Math.min(L,S);
  var out=w.map(function(x,i){return x+move*(lack[i]/L)-move*(spare[i]/S)});
  var same=[table];
  if(table.dataset.tbl)document.querySelectorAll('table[data-tbl="'+table.dataset.tbl+'"]').forEach(function(t){if(t!==table)same.push(t)});
  same.forEach(function(t){var cs=t.querySelectorAll('colgroup col');if(cs.length!==out.length)return;
   cs.forEach(function(c,i){if(c.dataset.mlSet===undefined)c.dataset.mlOrig=c.style.width;c.style.width=(out[i]*100/sum).toFixed(2)+'%';c.dataset.mlSet=c.style.width})});
 }
 function plain(el){
  return el.matches('input,select')&&!/^(checkbox|radio|button|submit|range|color|file|hidden|date|password)$/.test(el.type);
 }
 // لم يبقَ متسع: يصغر خط الخلية حتى تظهر البيانات كاملة
 function shrink(el){
  if(el.dataset.mlFont){el.style.removeProperty('font-size');delete el.dataset.mlFont}
  if(!el.value||!(own(el)>4))return;
  var size=parseFloat(getComputedStyle(el).fontSize),guard=20;
  while(guard--&&size>9&&el.value.length>2&&need(el)-6>own(el)){size-=0.5;el.style.setProperty('font-size',size+'px','important');el.dataset.mlFont='1'}
 }
 function skip(el){return !el||!el.matches||!plain(el)||el.closest(SKIP)||!el.offsetParent}
 function fit(el){
  if(skip(el))return;
  if(el.dataset.mlFont){el.style.removeProperty('font-size');delete el.dataset.mlFont}
  var table=el.closest('td')&&el.closest('table');
  if(table){fitTable(table);table.querySelectorAll('tbody input,tbody select').forEach(function(x){if(!skip(x))shrink(x)});return}
  if(el.value&&own(el)>4&&need(el)>own(el)+1){
   var max=(el.parentElement.closest('.field-group,.r23-bar,div')||document.body).clientWidth;
   el.style.minWidth=Math.min(need(el),max)+'px';
   shrink(el);
  }
 }
 document.addEventListener('input',function(e){fit(e.target)});
 document.addEventListener('change',function(e){fit(e.target)});
 document.addEventListener('focusin',function(e){fit(e.target)});
 var t=null;
 new MutationObserver(function(){clearTimeout(t);t=setTimeout(function(){
  var done=[];
  document.querySelectorAll('.screen-card.active input,.screen-card.active select,.modal-backdrop.open input').forEach(function(el){
   if(skip(el))return;
   var tb=el.closest('td')&&el.closest('table');
   if(!tb){fit(el);return}
   if(done.indexOf(tb)<0){done.push(tb);fitTable(tb);tb.querySelectorAll('tbody input,tbody select').forEach(function(x){if(!skip(x))shrink(x)})}
  })},60)})
  .observe(document.documentElement,{subtree:true,childList:true});
 window.mlFitCell=fit;
})();
