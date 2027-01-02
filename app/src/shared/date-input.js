// خلايا التاريخ في البرنامج كله: كتابة بأي شكل (28122026 ← 28/12/2026) وزر تقويم.
// خلية type=date الأصلية تبقى حاملة القيمة (ISO) فلا يتغير أي كود يقرأها.
(function(){
 var proto=HTMLInputElement.prototype,nat=Object.getOwnPropertyDescriptor(proto,'value');
 function latin(s){return String(s||'').replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632}).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776})}
 function pad(n){return ('0'+n).slice(-2)}
 function build(d,m,y){d=+d;m=+m;y=+y;if(y<100)y+=2000;var t=new Date(y,m-1,d);
  return (y>=1900&&y<=2999&&t.getMonth()===m-1&&t.getDate()===d)?y+'-'+pad(m)+'-'+pad(d):''}
 function parse(raw){var s=latin(raw).trim(),m;
  if((m=s.match(/^(\d{2})(\d{2})(\d{4})$/)))return build(m[1],m[2],m[3]);
  if((m=s.match(/^(\d{2})(\d{2})(\d{2})$/)))return build(m[1],m[2],m[3]);
  if((m=s.match(/^(\d{4})[-\/.\s](\d{1,2})[-\/.\s](\d{1,2})$/)))return build(m[3],m[2],m[1]);
  if((m=s.match(/^(\d{1,2})[-\/.\s](\d{1,2})[-\/.\s](\d{2}|\d{4})$/)))return build(m[1],m[2],m[3]);
  return ''}
 function show(iso){var m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[3]+'/'+m[2]+'/'+m[1]:''}
 window.mlParseDate=parse;window.mlShowDate=show;

 function calendarButton(picker){
  var b=document.createElement('button');b.type='button';b.className='ml-cal';b.tabIndex=-1;b.title='اختيار التاريخ من التقويم';b.textContent='📅';
  b.addEventListener('click',function(e){e.preventDefault();try{picker.showPicker()}catch(x){picker.focus();picker.click()}});
  return b}
 function fire(el){el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}

 // خلية تاريخ أصلية: تُستبدل ظاهرياً بخلية نصية + تقويم
 function enhanceDate(el){
  if(el.dataset.mlDate||el.style.opacity==='0')return;el.dataset.mlDate='1';
  var wrap=document.createElement('span');wrap.className='ml-date';
  var txt=document.createElement('input');txt.type='text';txt.className='ml-date-text '+el.className;txt.inputMode='numeric';
  txt.placeholder='يوم/شهر/سنة';txt.autocomplete='off';txt.readOnly=el.readOnly;txt.disabled=el.disabled;
  var xw=el.parentNode.classList.contains('r23-xwrap')?el.parentNode:null;
  if(xw){xw.insertBefore(txt,el);xw.parentNode.insertBefore(wrap,xw);wrap.appendChild(xw)}
  else{el.parentNode.insertBefore(wrap,el);wrap.appendChild(txt);wrap.appendChild(el)}
  el.classList.add('ml-date-native');el.tabIndex=-1;
  if(!el.readOnly&&!el.disabled)wrap.appendChild(calendarButton(el));
  Object.defineProperty(el,'value',{configurable:true,
   get:function(){return nat.get.call(el)},
   set:function(v){nat.set.call(el,v);txt.value=show(nat.get.call(el));txt.classList.remove('ml-date-bad')}});
  txt.value=show(nat.get.call(el));
  el.addEventListener('change',function(){if(!el._mlTyping)txt.value=show(nat.get.call(el))});
  function commit(final){
   var raw=latin(txt.value).trim(),iso=parse(raw);
   // أثناء الكتابة لا يُحوَّل إلا الشكل المكتمل (8 أرقام أو سنة بأربع خانات)
   if(!final&&!/^\d{8}$/.test(raw)&&!/\D\d{4}$/.test(raw)&&!/^\d{4}\D\d\d\D\d\d$/.test(raw)&&raw!=='')return;
   txt.classList.toggle('ml-date-bad',!!raw&&!iso&&(final||raw.length>=8));
   if(iso)txt.value=show(iso);
   if(nat.get.call(el)!==iso){nat.set.call(el,iso);el._mlTyping=true;try{fire(el)}finally{el._mlTyping=false}}
  }
  txt.addEventListener('input',function(e){e.stopPropagation();commit(false)});
  txt.addEventListener('change',function(e){e.stopPropagation();commit(true)});
  txt.addEventListener('blur',function(){commit(true)});
 }

 // خلايا البحث بالتاريخ النصية: تعرض 28/12/2026 ويقرأها البحث بصيغة التخزين
 function enhanceSearch(el,iso){
  if(el.dataset.mlDate)return;el.dataset.mlDate='1';
  var picker=document.createElement('input');picker.type='date';picker.className='ml-date-native';picker.dataset.mlDate='1';picker.tabIndex=-1;
  var wrap=document.createElement('span');wrap.className='ml-date';
  // إن كانت الخلية داخل غلاف علامة × يُلف الغلاف كله حتى لا تغطي × زر التقويم
  var box=el.parentNode.classList.contains('r23-xwrap')?el.parentNode:el;
  box.parentNode.insertBefore(wrap,box);wrap.appendChild(box);wrap.appendChild(picker);wrap.appendChild(calendarButton(picker));
  el.placeholder=el.placeholder||'يوم/شهر/سنة';
  if(iso)Object.defineProperty(el,'value',{configurable:true,
   get:function(){var s=latin(nat.get.call(el)).trim(),m=s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
    return m?(m[3]?m[3]+'-':'-')+pad(m[2])+'-'+pad(m[1]):nat.get.call(el)},
   set:function(v){nat.set.call(el,v)}});
  function format(){var raw=latin(nat.get.call(el)).trim(),d=/^\d{8}$/.test(raw)?parse(raw):'';if(d)nat.set.call(el,show(d))}
  el.addEventListener('input',format,true);
  picker.addEventListener('change',function(){nat.set.call(el,show(nat.get.call(picker)));fire(el)});
  picker.addEventListener('input',function(e){e.stopPropagation()});
 }
 // خلايا التاريخ النصية ذات الحقل المخفي (تاريخ الإدخال، تاريخ الاستحقاق)
 document.addEventListener('input',function(e){
  var t=e.target;if(!t||!t.id||!/DateDisplay$/.test(t.id))return;
  var raw=latin(t.value).trim();if(/^\d{8}$/.test(raw)){var d=parse(raw);if(d){t.value=show(d);fire2(t)}}
 });
 function fire2(t){t.dispatchEvent(new Event('change',{bubbles:true}))}

 function scan(){
  document.querySelectorAll('input[type=date]:not([data-ml-date])').forEach(enhanceDate);
  document.querySelectorAll('input#dqDate,input#pqDate,input#rqDate').forEach(function(i){enhanceSearch(i,true)});
  document.querySelectorAll('tr.ml-filter-row').forEach(function(tr){
   var head=tr.parentElement.rows[tr.parentElement.rows.length-1];
   if(!head||head.cells.length!==tr.cells.length)return;
   Array.prototype.forEach.call(tr.cells,function(td,i){
    var th=head&&head.cells[i],inp=td.querySelector('input[type=text],input:not([type])');
    if(th&&inp&&/تاريخ|Date/i.test(th.textContent))enhanceSearch(inp,false)})});
 }
 var queued=false;
 new MutationObserver(function(){if(queued)return;queued=true;setTimeout(function(){queued=false;scan()},0)})
  .observe(document.documentElement,{subtree:true,childList:true});
 document.addEventListener('DOMContentLoaded',scan);scan();
})();
