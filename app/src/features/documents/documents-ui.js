// السندات: شاشات البيع والإتلاف والتوريد والمرتجعات والتبديل والدفع والجرد والأرصدة (الجولة 23).
// وحدة ES منقولة حرفياً من كتلة IIFE مستقلة في index.html الأصلي؛
// معالجات onclick المولّدة تصل إلى دوالها عبر window.r23* كما كانت، وحالة النواة عبر الجسر المحدود.
(function(){
'use strict';
var prevScreen='mainScreen';
var origNavigate=window.navigateTo;
function esc(s){return (typeof escHtml==='function')?escHtml(s):String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function num(v){if(typeof strictNumValue==='function'){var n=strictNumValue(v);return n===null?0:n}var n2=parseFloat(String(v==null?'':v).replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d)}));return isFinite(n2)?n2:0}
function money(v){return (typeof money2==='function')?money2(v):(Math.round(num(v)*1000)/1000).toFixed(3)}
function toast(m){if(typeof showToast==='function')showToast(m);else alert(m)}
function save(){return saveAllToLocalStorage()}
function xw(inner){return '<span class="r23-xwrap">'+inner+'<button type="button" class="r23-x" tabindex="-1" title="تفريغ" onclick="r23Clear(this)">×</button></span>'}
window.r23Clear=function(b){var i=b.parentElement.querySelector('input,select,textarea');if(i){i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));i.focus()}};
function match(h,q){return (typeof advancedWildcardMatch==='function')?advancedWildcardMatch(h,q):String(h).toLowerCase().includes(String(q).toLowerCase())}
function items(){return getMergedItemsList()}
function supOf(it){return (it.suppliers&&it.suppliers.length)?it.suppliers:[{code:it.supplierCode||'',name:it.supplierName||''}]}
function rowsForItems(list){
 // طلب محمد: الصنف الواحد المكرر لكل مورد صف واحد، أرقام الموردين بينها شرطة وأسماؤهم شرطة
 return list.map(function(it){var sups=supOf(it);return{it:it,sups:sups,
  sup:{code:sups.map(function(x){return x.code}).filter(Boolean).join(' - '),name:sups.map(function(x){return x.name}).filter(Boolean).join(' - ')}}})
  .sort(function(a,b){return a.it.itemNo-b.it.itemNo});
}
function unitLabel(k){return (typeof getUnitLabel==='function')?getUnitLabel(k):k}
function marginOf(it){var recs=unitRecords.filter(function(x){return x.groupKey===it.groupKey});
 var locked=recs.some(function(r){return r.marginLocked===true});
 if(!locked)return '';
 for(var i=0;i<recs.length;i++){var v=recs[i].lastMarginPct!=null?recs[i].lastMarginPct:recs[i].marginPct;
  if(v!=null&&isFinite(parseFloat(v)))return Math.round(parseFloat(v)*100)/100}
 return ''}
// الخروج من أي شاشة يلغي كل تحديد فيها
// مربعات التحديد فقط؛ مربعات الإعدادات (هامش الربح، الصلاحيات...) بيانات لا تُمس
var ML_SEL_BOXES='.doc-chk,.df-chk,.inq-chk,.inv-chk,.r23-chk,.rep-chk,.pay-chk,.ud-pick-chk,#udPickAll,.r23-selall,.ml-selall-filter,.sup-sel,#supSelAll,.sup-list-sel,#supListSelAll,.unit-sel,.bulk-chk,.bulk-all';
window.mlClearSelections=function(){
 try{Object.keys(docCtx||{}).forEach(function(k){if(docCtx[k]&&docCtx[k].selIds)docCtx[k].selIds.clear()});
  if(repCtx&&repCtx.selIds)repCtx.selIds.clear()}catch(e){}
 document.querySelectorAll('.screen-card input[type=checkbox]').forEach(function(c){
  if(!c.matches(ML_SEL_BOXES))return;
  var was=c.checked;c.checked=false;c.indeterminate=false;
  if(was)c.dispatchEvent(new Event('change',{bubbles:true}));
 });
 if(typeof bulkUpdateCount==='function')document.querySelectorAll('.bulk-bar[data-for]').forEach(function(b){bulkUpdateCount(b.getAttribute('data-for'))});
};
function show(html){window.mlClearSelections();document.getElementById('r23Root').innerHTML=html;
 document.querySelectorAll('.screen-card').forEach(function(s){s.classList.remove('active')});
 var host=document.getElementById('r23Screen');host.classList.add('active');
 if(typeof hideSidebarDrawer==='function')hideSidebarDrawer();
 window.scrollTo(0,0);fitHeight();requestAnimationFrame(fitHeight);decorateSupplierArrows();
}
function backBtn(){return '<button class="r23-btn" onclick="r23Back()">رجوع</button>'}
// تلوين صفوف السندات الملغية في الجداول القديمة أيضاً
function decorateCancelledRows(root){
 try{
  var _trs=(root||document).querySelectorAll('tr:not([data-canc-done])');if(_trs.length>600){_trs.forEach(function(tr){tr.dataset.cancDone='1'});return}_trs.forEach(function(tr){
   if(tr.dataset.cancDone)return;
   if(!tr.querySelector('[onclick*="delete"]')){tr.dataset.cancDone='1';return}
   var html=tr.innerHTML;var rec=null;var m;
   if(m=html.match(/deleteSavedInvoice\((\d+)\)/))rec=savedInvoices.find(function(x){return String(x.invoiceNo)===m[1]});
   else if(m=html.match(/deleteReturn\((\d+)\)/))rec=salesReturns.find(function(x){return String(x.returnNo)===m[1]});
   else if(m=html.match(/deleteSupplierReturn\((\d+)\)/))rec=supplierReturns.find(function(x){return String(x.returnNo)===m[1]});
   else if(m=html.match(/deleteExchangeDoc\((\d+)\)/))rec=exchangeDocs.find(function(x){return String(x.exchangeNo)===m[1]});
   else if(m=html.match(/deleteSupplyInvoice\('([^']+)'\)/))rec=supplyInvoices.find(function(x){return String(x.id)===decodeURIComponent(m[1])||String(x.id)===m[1]});
   else if(m=html.match(/deleteSupplierPayment\('([^']+)'\)/))rec=supplierPayments.find(function(x){return String(x.id)===decodeURIComponent(m[1])||String(x.id)===m[1]});
   if(rec&&rec.cancelled){tr.classList.add('doc-cancelled')} // qa60: اللون الأحمر يبقى، وكلمة «ملغي» لا تُكتب بجوار الرقم
   tr.dataset.cancDone='1';
  });
 }catch(e){}
}
try{var _decT=null;new MutationObserver(function(){if(_decT)return;_decT=setTimeout(function(){_decT=null;decorateCancelledRows(document)},300)}).observe(document.body,{childList:true,subtree:true})}catch(e){}
function cancBadge(d){return d&&d.cancelled?' <span class="cancelled-badge">ملغي</span>':''}
function cancCls(d){return d&&d.cancelled?' class="doc-cancelled"':''}
function statusFilter(id,fn){return '<select id="'+id+'" onchange="'+fn+'" title="الحالة"><option value="">الكل ▼</option><option value="active">فعال</option><option value="cancelled">ملغي</option></select>'}
function statusMatch(d,v){return !v||(v==='cancelled'?!!(d&&d.cancelled):!(d&&d.cancelled))}
function statusCell(d){return '<td class="doc-status '+(d&&d.cancelled?'is-cancelled':'is-active')+'">'+(d&&d.cancelled?'ملغي':'فعال')+'</td>'}
function docNo(v){var m=String(v==null?'':v).match(/(\d+)\s*$/);return m?String(mlSeq(m[1])):String(v==null?'':v)}
// qa47: عنوان الشاشة الديناميكية يتبع مسمى الشاشات، والافتراضي كما هو بلا مسمى
function dynTitleSpan(key,fallback){
 var custom='';try{custom=String(getScreenNames()[key]||'').trim()}catch(e){}
 return '<span data-screen-title="'+key+'" data-fallback-title="'+esc(fallback)+'">'+esc(custom||fallback)+'</span>';
}
var DOC_TITLE_KEY={sale:'sale',disposal:'disposal',supply:'supply',supRet:'supRet',saleRet:'returns',exchange:'exchange'};

// qa64: عرض افتراضي — لا تُرسم آلاف الصفوف؛ نافذة 200 صف مع تمرير يجلب التالي،
// والمجاميع من SQL، والتحديد محفوظ بمعرّفاته عبر الصفحات.
var VIRT_PAGE=200;
function dbOn(){return typeof _dbMode!=='undefined'&&_dbMode}
var DOC_COLLECTION={sale:'savedInvoices',supply:'supplyInvoices',supRet:'supplierReturns',saleRet:'salesReturns',exchange:'exchangeDocs',disposal:'disposalDocs'};
function virtAttach(tbodyId,renderMore){
 var tb=document.getElementById(tbodyId);if(!tb)return;
 var sc=tb.closest('.r23-scroll');if(!sc)return;
 sc.onscroll=function(){
  if(sc.scrollTop+sc.clientHeight>=sc.scrollHeight-120)renderMore();
 };
}

function emptyRows(cols,n){return ''} /* الجولة 26: لا صفوف فارغة في الجداول، فقط الصفوف التي فيها بيانات */
function fitHeight(){var el=document.querySelector('#r23Root .r25-fit');if(!el)return;var top=el.getBoundingClientRect().top;el.style.height=Math.max(430,window.innerHeight-top-14)+'px'}
window.addEventListener('resize',fitHeight);
window.r23Back=function(){
 // مرحلة 3: رجوع أي شاشة مفتوحة يخرج إلى الشاشة الرئيسية؛ تعديل الصنف
 // شاشة داخلية من التخزين فرجوعه للتخزين كما هو مقصود
 var host=document.getElementById('r23Screen');
 if(host&&host.dataset.usScreen==='edit'){r23Storage();return}
 if(typeof backToHome==='function'){backToHome();return}
 if(typeof window.__openFirstAllowedScreen==='function')window.__openFirstAllowedScreen()};
function side(btns){return '<div class="r23-side">'+btns+'</div>'}
// الجولة 27 (طلب محمد): مربع تحديد الكل في صف خلايا بحث كل عمود، فوق عنوان عمود التحديد، في كل البرنامج
function selAllBox(cls,after){return '<input type="checkbox" class="r23-selall" data-cls="'+cls+'" title="تحديد الكل" onclick="r23SelAll(this,\''+cls+'\',\''+(after||'')+'\')">'}
window.r23SelAll=function(box,cls,after){
 document.querySelectorAll('.'+cls).forEach(function(c){var tr=c.closest('tr');if(!tr||getComputedStyle(tr).display!=='none')c.checked=box.checked});
 box.indeterminate=false;
 if(after&&typeof window[after]==='function')window[after]();
};
// الجولة 27 (طلب محمد): نافذة صغيرة بكل الموردين (الاسم ورقم المورد فقط) أعلاها
// خلية بحث بالطريقة المعتمدة (كلمات بينها % والرقم)، واختيار مورد يضع رقمه واسمه فوراً
var SUP_PAIRS={dfSupNo:'dfSupName',dfSupName:'dfSupNo',payFormSupNo:'payFormSupName',payFormSupName:'payFormSupNo',
 repSupNo:'repSupName',repSupName:'repSupNo',rqSupNo:'rqSupName',rqSupName:'rqSupNo',dqSupNo:'dqSupName',dqSupName:'dqSupNo',
 pqSupNo:'pqSupName',pqSupName:'pqSupNo',stSupNo:'stSupName',stSupName:'stSupNo',
 inqSupNo:'inqSupName',inqSupName:'inqSupNo',
 entrySupplierCode:'entrySupplierName',entrySupplierName:'entrySupplierCode',
 exSupplierCode:'exSupplierName',exSupplierName:'exSupplierCode',
 editSupplierCode:'editSupplierName',editSupplierName:'editSupplierCode',
 movSupplierCode:'movSupplierName',movSupplierName:'movSupplierCode',balSupNo:'balSupName',balSupName:'balSupNo',
 invSupNo:'invSupName',invSupName:'invSupNo',jrSupNo:'jrSupName',jrSupName:'jrSupNo',
 udSupNo:'udSupName',udSupName:'udSupNo',
 supSearchCode:'supSearchName',supSearchName:'supSearchCode'};
// كتابة رقم المورد تُظهر اسمه، وكتابة الاسم تُظهر رقمه، في شاشات البحث والتقارير
var SUP_AUTO=/^(jr|bal|st|inq|inv|ud|rep|rq|dq|pq)Sup(No|Name)$/;
document.addEventListener('input',function(e){
 var el=e.target;if(!el||!el.id||!SUP_AUTO.test(el.id))return;
 var other=document.getElementById(SUP_PAIRS[el.id]);if(!other)return;
 delete el.dataset.mlAuto;
 var isNo=/No$/.test(el.id),v=el.value.trim(),list=typeof suppliers!=='undefined'?suppliers:[],hit=null;
 if(v&&isNo){
  var n=(typeof toEnglishDigits==='function')?toEnglishDigits(v):v;
  hit=list.filter(function(x){return String(x.code)===n})[0];
 }else if(v){
  var exact=list.filter(function(x){return String(x.name||'').trim()===v});
  var starts=exact.length?exact:list.filter(function(x){return String(x.name||'').trim().indexOf(v)===0});
  if(starts.length===1)hit=starts[0];
 }
 // رقم كتبه المستخدم بيده لا يمسحه البحث بالاسم
 if(!isNo&&other.value&&!other.dataset.mlAuto)return;
 other.value=hit?String(isNo?hit.name:hit.code):'';
 if(hit)other.dataset.mlAuto='1';else delete other.dataset.mlAuto;
},true);
// خلايا بيانات بشكل خلايا طباعة حركة الأصناف
function mlMetaBoxes(pairs,cols,small){
 return '<div class="mov-meta-boxes" style="display:grid;grid-template-columns:repeat('+cols+',minmax(0,1fr));gap:'+(small?'4px':'8px')+';direction:rtl;width:100%;box-sizing:border-box;margin:8px 0">'
  +pairs.map(function(p){return '<div class="mov-meta-box" style="border:1.5px solid #000;border-radius:6px;padding:'+(small?'4px 2px':'6px 4px')+';text-align:center;box-sizing:border-box;overflow-wrap:anywhere">'
   +'<div style="font-size:.85em;font-weight:bold;background:#eee;border-radius:4px;padding:2px;margin-bottom:3px">'+esc(p[0])+'</div><div style="font-weight:900">'+esc(p[1])+'</div></div>'}).join('')+'</div>';
}
function jrMetaPairs(r,dateTxt){
 return [['في تاريخ',dateTxt],['الرصيد',r.zero==='nonzero'?'بدون صفر':'الكل'],
  ['رقم المورد',r.chosen?(r.supNo||'—'):'الكل'],['اسم المورد',r.chosen?(r.supName||'—'):'كل الموردين']];
}
function supPairIds(id){
 var pair=SUP_PAIRS[id];if(!pair)return null;
 var isCode=/No$|Code$/.test(id);
 return isCode?{code:id,name:pair}:{code:pair,name:id};
}
window.r27SupPick=function(codeId,nameId){
 var pop=document.getElementById('r23Pop'),box=document.getElementById('r23PopBox');
 if(!pop||!box)return;
 box.innerHTML='<div class="r23-title">اختيار مورد</div>'
  +'<input class="r27-sup-pop-search" id="r27SupSearch" placeholder="بحث بالاسم (كلمات بينها %) أو برقم المورد...">'
  +'<div class="r23-scroll" style="max-height:46vh"><table class="r27-sup-pop-table" data-tbl="supPick"><thead><tr><th>اسم المورد</th><th>رقم المورد</th></tr></thead><tbody id="r27SupBody"></tbody></table></div>'
  +'<div class="r23-bar"><button class="r23-btn" onclick="document.getElementById(\'r23Pop\').classList.remove(\'open\')">إلغاء</button></div>';
 pop.classList.add('open');
 var render=function(){
  var q=document.getElementById('r27SupSearch').value.trim();
  var list=(typeof suppliers!=='undefined'?suppliers:[]).filter(function(su){
   return !q||match(su.name||'',q)||match(String(su.code||''),q)});
  var shown=list.slice(0,300);
  document.getElementById('r27SupBody').innerHTML=(shown.map(function(su){
   return '<tr data-code="'+esc(su.code)+'" data-name="'+esc(su.name)+'"><td>'+esc(su.name)+'</td><td>'+esc(su.code)+'</td></tr>'}).join('')
   ||'<tr><td colspan="2">لا يوجد مورد مطابق</td></tr>')
   +(list.length>shown.length?'<tr><td colspan="2">يظهر أول '+shown.length+' من '+list.length+' — ابحث للتصفية</td></tr>':'');
  document.querySelectorAll('#r27SupBody tr[data-code]').forEach(function(tr){
   tr.onclick=function(){
    var c=document.getElementById(codeId),n=document.getElementById(nameId);
    if(c)c.value=tr.dataset.code;if(n)n.value=tr.dataset.name;
    pop.classList.remove('open');
    [c,n].forEach(function(el){if(el){el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}});
    if(c&&!c.readOnly)c.focus();
   }});
 };
 var search=document.getElementById('r27SupSearch');
 search.addEventListener('input',render);
 search.addEventListener('keydown',function(e){
  if(e.key==='Enter'){var first=document.querySelector('#r27SupBody tr[data-code]');if(first)first.click()}});
 render();search.focus();
};
function decorateSupplierArrows(){
 Object.keys(SUP_PAIRS).forEach(function(id){
  var input=document.getElementById(id);if(!input||input.dataset.r27SupArrow)return;
  var ids=supPairIds(id);if(!ids)return;
  var pair=document.getElementById(SUP_PAIRS[id]);
  if(input.readOnly&&pair&&pair.readOnly)return; // عرض فقط: لا اختيار
  input.dataset.r27SupArrow='1';input.classList.add('r27-sup-input');
  var host=input.parentElement;
  var existing=host?host.querySelector('.ml-arrow'):null;
  if(existing){existing.title='اختيار مورد';existing.onclick=function(e){e.stopPropagation();r27SupPick(ids.code,ids.name)};return}
  if(!host||!(host.classList.contains('r23-xwrap')||host.classList.contains('r27-sup-wrap'))){
   var wrap=document.createElement('span');wrap.className='r27-sup-wrap';
   input.parentNode.insertBefore(wrap,input);wrap.appendChild(input);host=wrap;
  }
  var arrow=document.createElement('button');
  arrow.type='button';arrow.className='r27-sup-arrow';arrow.textContent='▼';arrow.title='اختيار مورد';arrow.tabIndex=-1;
  arrow.onclick=function(e){e.stopPropagation();e.preventDefault();r27SupPick(ids.code,ids.name)};
  host.appendChild(arrow);
 });
}
window.r23SyncSelAll=function(cls){
 var boxes=Array.from(document.querySelectorAll('.'+cls)).filter(function(c){var tr=c.closest('tr');return !tr||getComputedStyle(tr).display!=='none'});
 var all=document.querySelector('.r23-selall[data-cls="'+cls+'"]');if(!all)return;
 var n=boxes.filter(function(c){return c.checked}).length;
 all.checked=boxes.length>0&&n===boxes.length;
 all.indeterminate=n>0&&n<boxes.length;
};
function itemSearchHead(pfx,extra){
 return '<tr class="r23-searchrow"><td>'+(pfx==='st'?selAllBox('r23-chk','r23StorageSel'):pfx==='inv'?selAllBox('inv-chk','r23SyncSelAllInv'):selAllBox('inq-chk',''))+'</td><td>'+xw('<input id="'+pfx+'No" oninput="r23FilterItems(\''+pfx+'\')">')+'</td><td>'+xw('<input id="'+pfx+'Name" oninput="r23FilterItems(\''+pfx+'\')">')+'</td><td>'+xw('<input id="'+pfx+'SupNo" oninput="r23FilterItems(\''+pfx+'\')">')+'</td><td>'+xw('<input id="'+pfx+'SupName" oninput="r23FilterItems(\''+pfx+'\')">')+'</td>'+(extra?'<td>'+xw('<input id="'+pfx+'Qty" oninput="r23FilterItems(\''+pfx+'\')">')+'</td>':'')+'</tr>'+
 '<tr><th>تحديد</th><th>رقم الصنف</th><th>اسم الصنف</th><th>رقم المورد</th><th>اسم المورد</th>'+(extra?'<th>الكمية</th>':'')+'</tr>';
}
var itemCtx={};
// qa55 (طلب محمد 15:18): الموردون أعمدة للجانب في صفين ثابتين (رقم/اسم)
function linkedSupsHtml(it){
 var sups=it?supOf(it).filter(function(x){return x&&(x.code||x.name)}):[];
 return '<table class="r23-table r33-sups" data-tbl="linkedSuppliers"><colgroup><col><col></colgroup><thead><tr><th colspan="2">موردو الصنف</th></tr><tr><th>رقم المورد</th><th>اسم المورد</th></tr></thead><tbody>'
  +sups.map(function(x){return '<tr><td>'+esc(x.code)+'</td><td>'+esc(x.name)+'</td></tr>'}).join('')+'</tbody></table>';
}
// يعرض موردي صنف السطر الذي يقف عليه المستخدم فقط
var _linkRow=-1;
function showLinkedSups(){
 var box=document.getElementById('dfLinkMsg');if(!box||!draft)return;
 var l=draft.lines[_linkRow],gk=l&&l.groupKey;
 var html=linkedSupsHtml(gk?items().find(function(x){return x.groupKey===gk}):null);
 if(box._mlHtml!==html){box._mlHtml=html;box.innerHTML=html}
}
function trackLinkRow(e){
 var tr=e.target&&e.target.closest&&e.target.closest('#dfBody tr');
 if(!tr)return;
 _linkRow=Array.prototype.indexOf.call(tr.parentElement.children,tr);showLinkedSups();
}
document.addEventListener('focusin',trackLinkRow);
document.addEventListener('click',trackLinkRow);
// qa55: إن تجاوز عرض الجدول مكانه صغُر خطه وحده بنفس النسبة (زووم للجدول)
// حتى يظهر كاملاً بلا تمرير أفقي وبلا قص وبلا سطرين، وارتفاعه ثابت بالبكسل
window.mlFitLinked=function(){
 document.querySelectorAll('table.ml-linked-sups').forEach(function(t){
  var host=t.parentElement;if(!host)return;
  t.classList.remove('ml-linked-fit');t.style.fontSize='';
  var avail=host.getBoundingClientRect().width;
  if(!(avail>0)||t.getBoundingClientRect().width<=avail+1)return;
  // ضرورة قصوى (موردون كثيرون بأسماء طويلة): الجدول بعرض مكانه كاملاً
  // والأسماء تلتف داخل ارتفاعها الثابت، والخط يصغر بالقدر اللازم فقط
  // ولا يقل عن 8px، فلا قص ولا تمرير أفقي ولا طول رأسي زائد
  t.classList.add('ml-linked-fit');
  var nameCells=Array.from(t.querySelectorAll('tr.ml-linked-name td'));
  var codeCells=Array.from(t.querySelectorAll('tr.ml-linked-code td'));
  for(var fs=16;fs>=8;fs-=0.5){
   t.style.fontSize=fs+'px';
   // ضد الارتفاع الثابت المقصود (49/32) لا clientHeight الذي يتمدد مع الصف
   var ok=nameCells.every(function(c){
     return c.scrollHeight<=51&&c.scrollWidth<=c.clientWidth+1})
    &&codeCells.every(function(c){
     return c.scrollHeight<=33&&c.scrollWidth<=c.clientWidth+1});
   if(ok)break;
  }
 });
};
function renderItemRows(pfx){
 var q=function(id){var e=document.getElementById(pfx+id);return e?e.value.trim():''};
 var bc=q('Barcode'),no=q('No'),name=q('Name'),supNo=q('SupNo'),supName=q('SupName');
 var all=items();
 var filtered=all.filter(function(it){
   if(no&&String(it.itemNo)!==no)return false;
   if(name&&!match(it.name,name))return false;
   if(bc&&!it.units.some(function(u){return (u.barcodes&&u.barcodes.length?u.barcodes:[u.barcode]).some(function(c){return String(c)===bc||match(c,bc)})}))return false;
   return true;
 });
 var rows=rowsForItems(filtered).filter(function(r){
   if(supNo&&!r.sups.some(function(x){return String(x.code)===supNo})&&!match(r.sup.code,supNo))return false;
   if(supName&&!r.sups.some(function(x){return match(x.name||'',supName)}))return false;
   var qtyQ=q('Qty');
   if(qtyQ&&String(r.it.units.reduce(function(a,u){return a+(num(u.qty)*num(u.factor||1))},0))!==qtyQ)return false;
   return true;
 });
 itemCtx[pfx]={rows:rows,sel:null};
 var tb=document.getElementById(pfx+'Body');if(!tb)return;
 tb.innerHTML=(rows.slice(0,VIRT_PAGE).map(function(r,i){
   var qty=r.it.units.reduce(function(a,u){return a+(num(u.qty)*num(u.factor||1))},0);
   return '<tr data-i="'+i+'" onclick="r23PickItem(\''+pfx+'\','+i+',this)"><td>'+(pfx==='st'?'<input type="checkbox" class="r23-chk" onclick="event.stopPropagation();r23StorageSel()">':pfx==='inv'?'<input type="checkbox" class="inv-chk" onclick="event.stopPropagation();r23SyncSelAll(\'inv-chk\')">':'<input type="checkbox" class="inq-chk" onclick="event.stopPropagation();r23SyncSelAll(\'inq-chk\')">')+'</td><td>'+esc(r.it.itemNo)+'</td><td>'+esc(r.it.name)+'</td><td>'+esc(r.sup.code)+'</td><td>'+esc(r.sup.name)+'</td>'+(pfx!=='inq'?'<td>'+esc(round3(qty))+'</td>':'')+'</tr>';
 }).join('')||'<tr><td colspan="6">لا توجد أصناف</td></tr>')+emptyRows(pfx==='inq'?5:6,3);
 // qa55 (طلب محمد 15:18): لا جدول موردين أعلى الاستعلام/التخزين نهائياً،
 // وعرض الموردين داخل بيانات الصنف أسفل (رقم/اسم المورد في الصف) يبقى كما هو
 if(pfx==='inq'){if(rows.length)r23PickItem('inq',0);else{var db=document.getElementById('inqDetail');if(db)db.innerHTML=''}}
 if(pfx==='st')r23StorageSel();else r23SyncSelAll(pfx==='inv'?'inv-chk':'inq-chk');
}
window.r23SyncSelAllInv=function(){r23SyncSelAll('inv-chk')};
window.r23FilterItems=function(pfx){if(!canDo(pfx==='st'?'screen.storage':pfx==='inv'?'screen.inventory':'screen.main'))return;renderItemRows(pfx)};
window.r23PickItem=function(pfx,i,tr){
 var ctx=itemCtx[pfx];if(!ctx||!ctx.rows[i])return;ctx.sel=ctx.rows[i];
 var tb=document.getElementById(pfx+'Body');
 if(tb)tb.querySelectorAll('tr').forEach(function(x){x.classList.toggle('r23-sel',+x.dataset.i===i)});
 var it=ctx.sel.it;
 var box=document.getElementById(pfx+'Detail');if(!box)return;
 var units=it.units;
 if(pfx==='inq'){
  box.innerHTML='<div class="r25-detail"><div><div class="r23-title">بيانات الصنف '+esc(it.itemNo)+' — '+esc(it.name)+'</div><div class="r23-scroll"><table class="r23-table" data-tbl="inqItemUnits"><colgroup><col style="width:20%"><col style="width:12%"><col style="width:18%"><col style="width:18%"><col style="width:17%"><col style="width:15%"></colgroup><thead><tr><th>الوحدة</th><th>الشد</th><th>سعر التكلفة</th><th>سعر البيع</th><th>هامش الربح %</th><th>الكمية</th></tr></thead><tbody>'+
   units.map(function(u){return '<tr><td>'+esc(u.label||unitLabel(u.key))+'</td><td>'+esc(u.factor)+'</td><td>'+money(u.cost)+'</td><td>'+money(u.sell)+'</td><td>'+esc(marginOf(it)===''?'':Math.round(num(marginOf(it))*100)/100)+'</td><td>'+esc(u.qty)+'</td></tr>'}).join('')+emptyRows(6,3)+
   '</tbody></table></div></div><div><div class="r23-title">الباركود</div><div class="r23-scroll"><table class="r23-table" data-tbl="inqItemBarcodes"><colgroup><col style="width:22%"><col style="width:14%"><col style="width:64%"></colgroup><thead><tr><th>الوحدة</th><th>الشد</th><th>الباركود</th></tr></thead><tbody>'+
   units.map(function(u){return '<tr><td>'+esc(u.label||unitLabel(u.key))+'</td><td>'+esc(u.factor)+'</td><td>'+esc((u.barcodes&&u.barcodes.length?u.barcodes:[u.barcode]).join(' , '))+'</td></tr>'}).join('')+emptyRows(3,3)+
   '</tbody></table></div></div></div>';
 }else{
  box.innerHTML='<div class="r23-title">بيانات الصنف '+esc(it.itemNo)+' — '+esc(it.name)+'</div><div class="r23-scroll"><table class="r23-table" data-tbl="'+(pfx==='inv'?'invItemUnits':'stItemUnits')+'"><colgroup><col style="width:13%"><col style="width:9%"><col style="width:25%"><col style="width:15%"><col style="width:15%"><col style="width:13%"><col style="width:10%"></colgroup><thead><tr><th>الوحدة</th><th>الشد</th><th>الباركود</th><th>سعر التكلفة</th><th>سعر البيع</th><th>هامش الربح %</th><th>الكمية</th></tr></thead><tbody>'+
   units.map(function(u){return '<tr><td>'+esc(u.label||unitLabel(u.key))+'</td><td>'+esc(u.factor)+'</td><td>'+esc((u.barcodes&&u.barcodes.length?u.barcodes:[u.barcode]).join(' , '))+'</td><td>'+money(u.cost)+'</td><td>'+money(u.sell)+'</td><td>'+esc(marginOf(it)===''?'':Math.round(num(marginOf(it))*100)/100)+'</td><td>'+esc(u.qty)+'</td></tr>'}).join('')+emptyRows(7,3)+
   '</tbody></table></div>';
 }
 if(pfx==='st')r23StorageSel();
};
function itemScreen(pfx,title,sideHtml,extra,topHtml){
 var inq=pfx==='inq';
 var titleKey=inq?'main':pfx==='inv'?'inventory':'storage';
 var tblKey=inq?'inqItems':pfx==='inv'?'invItems':'stItems';
 show('<div class="r23-wrap'+(inq?' r26-compact r26-inquiry':' r26-compact r26-storage')+'">'+(inq?'':side(sideHtml))+'<div class="r23-main"><div class="r23-title">'+dynTitleSpan(titleKey,title)+'</div>'+
 (topHtml?'<div class="r25-btnbar" style="justify-content:flex-start">'+topHtml+'</div>':'')+
 '<div class="r23-bar"><label>الباركود</label>'+xw('<input id="'+pfx+'Barcode" oninput="r23FilterItems(\''+pfx+'\')">')+'</div>'+
 '<div class="r23-scroll'+(inq?' r25-inq-scroll':'')+'"><table class="r23-table" data-tbl="'+tblKey+'">'+(inq?'<colgroup><col style="width:5%"><col style="width:8.5%"><col style="width:40%"><col style="width:8.5%"><col style="width:38%"></colgroup>':'<colgroup><col style="width:4.5%"><col style="width:8%"><col style="width:37%"><col style="width:8%"><col style="width:35.5%"><col style="width:7%"></colgroup>')+'<thead>'+itemSearchHead(pfx,extra)+'</thead><tbody id="'+pfx+'Body"></tbody></table></div>'+
 '<div id="'+pfx+'Detail"></div>'+(inq?'<div class="r25-btnbar">'+backBtn()+'</div>':'')+'</div>'+(inq?'':'')+'</div>');
 renderItemRows(pfx);
}
window.r23Inventory=function(){r23InventoryReport()};
window.r23Inquiry=function(){if(!requirePerm('screen.main'))return;window.__r23ScreenPerm='screen.main';document.getElementById('r23Screen').dataset.usScreen='query';if(currentScreenId()!=='r23Screen')prevScreen=currentScreenId();itemScreen('inq','شاشة الاستعلام','','');};
function currentScreenId(){var a=document.querySelector('.screen-card.active');return a?a.id:'loginScreen'}
window.r23Storage=function(){if(!requirePerm('screen.storage'))return;window.__r23ScreenPerm='screen.storage';document.getElementById('r23Screen').dataset.usScreen='storage';if(currentScreenId()!=='r23Screen')prevScreen=currentScreenId();
 itemScreen('st','شاشة التخزين','<button onclick="navigateTo(\'entryScreen\')">إضافة</button><button id="stEditBtn" disabled onclick="r23EditItem()">تعديل</button><button id="stDelBtn" disabled onclick="r23DeleteItem()">حذف</button><button onclick="r29BalancePrint()">طباعة الأرصدة</button>'+backBtn(),'x');};
window.r23StorageSel=function(){
 if(document.querySelectorAll('#stBody .r23-chk:checked').length&&!canDo('storage.select')){document.querySelectorAll('#stBody .r23-chk:checked').forEach(function(c){c.checked=false});requirePerm('storage.select')}
 r23SyncSelAll('r23-chk');
 var any=document.querySelectorAll('#stBody .r23-chk:checked').length>0;
 var sel=itemCtx.st&&itemCtx.st.sel;
 var e=document.getElementById('stEditBtn'),d=document.getElementById('stDelBtn');
 if(e)e.disabled=!(any||sel);if(d)d.disabled=!(any||sel);
};
function selectedItem(){
 var ctx=itemCtx.st;if(!ctx)return null;
 var chk=document.querySelector('#stBody .r23-chk:checked');
 if(chk){var tr=chk.closest('tr');return ctx.rows[+tr.dataset.i]}
 return ctx.sel;
}
window.r23DeleteItem=function(){
 var ctx=itemCtx.st;
 var checked=ctx?Array.from(document.querySelectorAll('#stBody .r23-chk:checked')).map(function(c){return ctx.rows[+c.closest('tr').dataset.i]}).filter(Boolean):[];
 var list=checked.length?checked:(selectedItem()?[selectedItem()]:[]);
 if(!list.length)return;
 if(!requirePermAny(['storage.bulkDelete','storage.deleteItem']))return;
 var usedList=list.map(function(r){return{r:r,hits:(typeof activeDocsUsingItem==='function'?activeDocsUsingItem(r.it.groupKey,r.it.itemNo):[])}}).filter(function(x){return x.hits.length});
 if(usedList.length){toast('⚠️ لا يمكن حذف '+(usedList.length===1?('الصنف '+usedList[0].r.it.itemNo+' — '+usedList[0].r.it.name):usedList.length+' أصناف محددة')+' لأنها مستخدمة في سندات فعالة ('+usedList.map(function(x){return x.hits.length}).join('، ')+' سند). ألغِ تلك السندات أولاً حتى يبقى عكس أثرها ممكناً.');return}
 var msg=list.length===1?('حذف الصنف '+list[0].it.itemNo+' — '+list[0].it.name+' تماماً؟')
  :('حذف '+list.length+' أصناف محددة تماماً؟\n'+list.map(function(r){return r.it.itemNo+' — '+r.it.name}).join('\n'));
 if(!confirm(msg))return;
 var gks=list.map(function(r){return r.it.groupKey});
 unitRecords=unitRecords.filter(function(x){return !gks.includes(x.groupKey)});
 list.forEach(function(r){if(typeof deletedItemNumbers!=='undefined'&&!deletedItemNumbers.includes(r.it.itemNo))deletedItemNumbers.push(r.it.itemNo)});
 save();toast(list.length===1?'🗑️ تم حذف الصنف':'🗑️ تم حذف '+list.length+' أصناف محددة');r23Storage();
};
var editState=null;
window.r23EditItem=function(){
 if(!requirePerm('storage.editItem'))return;
 var r=selectedItem();if(!r)return;
 var it=r.it;
 editState={groupKey:it.groupKey,itemNo:it.itemNo,units:it.units.slice().sort(function(a,b){return num(a.factor)-num(b.factor)}).map(function(u){return{key:u.key,label:u.label||unitLabel(u.key),factor:u.factor,barcode:(u.barcodes&&u.barcodes[0])||u.barcode||'',barcodes:(u.barcodes||[u.barcode]).filter(Boolean),cost:u.cost,sell:u.sell,qty:u.qty}})};
 renderEditItem(it,r);
};
function renderEditItem(it,r){document.getElementById('r23Screen').dataset.usScreen='edit';
 show('<div class="r23-wrap r26-compact r26-edit">'+side('<button onclick="r23SaveEditItem()">حفظ</button><button onclick="r23AddUnitRow()">إضافة وحدة</button>'+backBtn())+
 '<div class="r23-main"><div class="r23-title">تعديل صنف</div>'+
 '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap"><div><div class="r23-bar"><label>رقم الصنف</label><input value="'+esc(it.itemNo)+'" readonly><label>اسم الصنف</label>'+xw('<input id="edName" value="'+esc(it.name)+'">')+'</div><div class="r23-bar"><label>هامش الربح %</label>'+xw('<input id="edMargin" value="'+esc(marginOf(it))+'" oninput="r23MarginChanged()">')+'</div></div></div>'+
 '<div class="r23-scroll"><table class="r23-table" data-tbl="editItemUnits"><colgroup><col style="width:15%"><col style="width:25%"><col style="width:9%"><col style="width:15%"><col style="width:15%"><col style="width:11%"><col style="width:10%"></colgroup><thead><tr><th>الوحدة</th><th>الباركود</th><th>الشد</th><th>سعر التكلفة</th><th>سعر البيع</th><th>الكمية</th><th></th></tr></thead><tbody id="edBody"></tbody></table></div></div></div>');
 renderEditRows();
}
function unitOptions(sel){
 var keys=[];
 try{Object.keys(UNIT_CATALOG||{}).forEach(function(k){keys.push(k)})}catch(e){}
 if(!keys.length)keys=['unit','carton','box','pack','dozen','kg','gram','liter'];
 if(sel&&!keys.includes(sel))keys.push(sel);
 return keys.map(function(k){return '<option value="'+esc(k)+'"'+(k===sel?' selected':'')+'>'+esc(unitLabel(k))+'</option>'}).join('')+'<option value="__new__">➕ وحدة جديدة</option>';
}
function renderEditRows(){
 var tb=document.getElementById('edBody');if(!tb)return;
 tb.innerHTML=editState.units.map(function(u,i){
  return '<tr><td><select onchange="r23UnitPick('+i+',this)">'+unitOptions(u.key)+'</select></td>'+
  '<td>'+xw('<input value="'+esc(u.barcode)+'" oninput="editState.units['+i+'].barcode=this.value">')+'</td>'+
  '<td>'+xw('<input value="'+esc(u.factor)+'" oninput="r23EditFactorChanged('+i+',this.value)">')+'</td>'+
  '<td>'+xw('<input value="'+esc(u.cost)+'" oninput="r23PriceChanged('+i+',\'cost\',this.value)">')+'</td>'+
  '<td>'+xw('<input value="'+esc(u.sell)+'" oninput="r23PriceChanged('+i+',\'sell\',this.value)">')+'</td>'+
  '<td>'+xw('<input value="'+esc(u.qty)+'" oninput="editState.units['+i+'].qty=num(this.value)">')+'</td>'+
  '<td><button class="r23-btn" onclick="editState.units.splice('+i+',1);r23RenderEditRows()">حذف</button></td></tr>';
 }).join('')+emptyRows(7,3);
}
window.r23RenderEditRows=renderEditRows;window.editState=null;
Object.defineProperty(window,'editState',{get:function(){return editState},set:function(v){editState=v}});
window.r23UnitPick=function(i,sel){
 if(sel.value==='__new__'){
   var name=prompt('اسم الوحدة الجديدة:');if(!name){renderEditRows();return}
   if(typeof addCustomUnit==='function'){try{addCustomUnit(name)}catch(e){}}
   editState.units[i].key=name;editState.units[i].label=name;
 }else{editState.units[i].key=sel.value;editState.units[i].label=unitLabel(sel.value)}
 renderEditRows();
};
window.r23AddUnitRow=function(){if(!requirePerm('storage.editAddUnit'))return;
 var mEl=document.getElementById('edMargin');var mRaw=mEl?mEl.value.trim():'';
 var piece=(typeof autoNewUnitPiece==='function')?autoNewUnitPiece(
   editState.units.map(function(u){return{cost:num(u.cost),sell:num(u.sell),factor:num(u.factor)}}),
   mRaw===''?null:num(mRaw)):null;
 editState.units.push({key:'unit',label:unitLabel('unit'),factor:1,barcode:'',
   cost:piece?Math.round(piece.pieceCost*1000)/1000:0,
   sell:piece?Math.round(piece.pieceSell*1000)/1000:0,qty:0,_autoPiece:piece||undefined});
 renderEditRows()};
window.r23EditFactorChanged=function(i,val){var u=editState.units[i];u.factor=num(val);
 if(!(num(val)>0))return;
 var piece=u._autoPiece;
 if(!piece){
  // تعديل الشد يعيد حساب تكلفة وبيع هذه الوحدة من أصغر وحدة أخرى مسعّرة
  var ref=editState.units.filter(function(x,j){return j!==i&&num(x.factor)>0&&(num(x.cost)>0||num(x.sell)>0)}).sort(function(a,b){return num(a.factor)-num(b.factor)})[0];
  if(ref)piece={pieceCost:num(ref.cost)/num(ref.factor),pieceSell:num(ref.sell)/num(ref.factor)};
 }
 if(!piece)return;
 if(piece.pieceCost>0)u.cost=Math.round(piece.pieceCost*num(val)*1000)/1000;
 if(piece.pieceSell>0)u.sell=Math.round(piece.pieceSell*num(val)*1000)/1000;
 var row=document.querySelectorAll('#edBody tr')[i];
 if(row){var inps=row.querySelectorAll('input');if(inps[2])inps[2].value=u.cost;if(inps[3])inps[3].value=u.sell}
};
function propagatePrice(i,field){
 var u=editState.units[i];var base=num(u[field])/ (num(u.factor)||1);
 editState.units.forEach(function(x,j){if(j!==i)x[field]=Math.round(base*(num(x.factor)||1)*1000)/1000});
}
window.r23PriceChanged=function(i,field,val){delete editState.units[i]._autoPiece;editState.units[i][field]=val;
 var raw=String(val).trim();
 if(raw===''||raw==='-'||raw==='.'||raw.endsWith('.'))return; // قيمة وسيطة أثناء الكتابة: لا نشر ولا إعادة رسم
 propagatePrice(i,field);
 var rows=document.querySelectorAll('#edBody tr'),idx=field==='cost'?2:3;
 editState.units.forEach(function(u,j){if(j!==i&&rows[j]){var inp=rows[j].querySelectorAll('input')[idx];if(inp)inp.value=u[field]}})};
window.r23MarginChanged=function(){
 var m=num(document.getElementById('edMargin').value);
 if(m<0){toast('⚠️ هامش الربح لا يكون سالباً');return}
 editState.units.forEach(function(u){u.sell=Math.round(u.cost*(1+m/100)*1000)/1000});
 renderEditRows();
};
window.r23SaveEditItem=function(){if(!requirePerm('storage.editSave'))return;
 var name=document.getElementById('edName').value.trim();if(!name){toast('⚠️ اكتب اسم الصنف');return}
 var nk=name.toLowerCase().replace(/\s+/g,' ');
 var twin=unitRecords.find(function(r){return r.groupKey!==editState.groupKey&&String(r.name||'').trim().toLowerCase().replace(/\s+/g,' ')===nk});
 if(twin){toast('⚠️ الاسم مستخدم للصنف رقم '+twin.itemNo+'، اختر اسماً مختلفاً');return}
 if(editState.units.some(function(u){return !u.key})){toast('⚠️ اختر الوحدة لكل سطر');return}
 if(!editState.units.length){toast('⚠️ يجب أن يحتوي الصنف على وحدة واحدة على الأقل');return}
 var seenUnit={},dupUnit='';
 editState.units.forEach(function(u){if(seenUnit[u.key])dupUnit=u.key;seenUnit[u.key]=1});
 if(dupUnit){toast('⚠️ الوحدة ('+unitLabel(dupUnit)+') مكررة في الصنف، احذف إحداهما أو غيّر نوعها');return}
 for(var vi=0;vi<editState.units.length;vi++){var vu=editState.units[vi];
  if(!(num(vu.factor)>0)){toast('⚠️ شد الوحدة ('+unitLabel(vu.key)+') يجب أن يكون أكبر من صفر');return}
  if(num(vu.cost)<0||num(vu.sell)<0||num(vu.qty)<0){toast('⚠️ لا يمكن إدخال قيم سالبة في التكلفة أو البيع أو الكمية');return}}
 var mv0=document.getElementById('edMargin').value.trim();
 if(mv0!==''&&num(mv0)<0){toast('⚠️ هامش الربح لا يكون سالباً');return}
 var low=editState.units.filter(function(u){return num(u.cost)>0&&num(u.sell)>0&&num(u.sell)<num(u.cost)-0.0005});
 if(low.length&&!confirm('⚠️ سعر البيع أقل من التكلفة في: '+low.map(function(u){return unitLabel(u.key)}).join('، ')+'\nهل تريد الحفظ رغم ذلك؟'))return;
 var finalMap={};
 editState.units.forEach(function(u){
   var codes=(u.barcodes&&u.barcodes.length?u.barcodes.slice():[]);
   if(u.barcode&&codes[0]!==u.barcode)codes=[u.barcode].concat(codes.filter(function(c){return c!==u.barcode}));
   if(!codes.length&&u.barcode)codes=[u.barcode];
   u._finalBarcodes=codes;finalMap[u.key]=codes;});
 if(typeof findBarcodeConflict==='function'){
   var clash=findBarcodeConflict(editState.itemNo,finalMap);
   if(clash){toast('⚠️ '+clash);return}}
 // qa43: باركود فارغ في التعديل مرفوض كما في التعريف
 for(var bi=0;bi<editState.units.length;bi++){var bu=editState.units[bi];
  if(!String(bu.barcode||'').trim()&&!(bu._finalBarcodes&&bu._finalBarcodes.length)){
   toast('⚠️ باركود الوحدة ('+unitLabel(bu.key)+') فارغ — اكتب باركوداً كما في تعريف الصنف');return}}
 // qa43: حذف وحدة مستخدمة في سندات فعالة يمنع إلغاء سندها للأبد — يُرفض
 var removedUnits=unitRecords.filter(function(x){return x.groupKey===editState.groupKey&&!editState.units.some(function(u){return u.key===x.unitType})});
 if(removedUnits.length){
  var docLists=[['فاتورة توريد',supplyInvoices],['فاتورة بيع',savedInvoices],['مرتجع مورد',supplierReturns],['مرتجع بيع',salesReturns],['سند تبديل',exchangeDocs],['سند إتلاف',disposalDocs]];
  for(var ri=0;ri<removedUnits.length;ri++){
   var ru=removedUnits[ri],usedIn=[];
   docLists.forEach(function(pair){(pair[1]||[]).forEach(function(d){
    if(d&&!d.cancelled&&(d.items||[]).some(function(l){return (l.groupKey===ru.groupKey||String(l.itemNo)===String(ru.itemNo))&&l.unitType===ru.unitType}))usedIn.push(pair[0])})});
   if(usedIn.length){toast('⚠️ لا يمكن حذف وحدة ('+unitLabel(ru.unitType)+') لأنها مستخدمة في سندات فعالة ('+[...new Set(usedIn)].join('، ')+') — حذفها يجعل إلغاء تلك السندات مستحيلاً. ألغِ السندات أولاً إن قصدت حذف الوحدة.');return}}}
 var removedWithQty=unitRecords.filter(function(x){return x.groupKey===editState.groupKey&&num(x.qty)!==0&&!editState.units.some(function(u){return u.key===x.unitType})});
 if(removedWithQty.length&&!confirm('⚠️ ستُحذف وحدة لها رصيد: '+removedWithQty.map(function(x){return unitLabel(x.unitType)+' ('+x.qty+')'}).join('، ')+'\nهل تريد حذفها برصيدها فعلاً؟'))return;
 var recs=unitRecords.filter(function(x){return x.groupKey===editState.groupKey});
 var first=recs[0]||{};
 var kept=[];
 editState.units.forEach(function(u){
   var rec=recs.find(function(x){return x.unitType===u.key});
   if(!rec){rec={id:editState.itemNo+'-'+u.key+'-'+Date.now(),itemNo:editState.itemNo,groupKey:editState.groupKey,unitType:u.key,lastSale:'-',lastIn:first.lastIn||'-',supCosts:first.supCosts||[],supplierCode:first.supplierCode||'',supplierName:first.supplierName||''};unitRecords.push(rec)}
   rec.name=name;rec.packFactor=num(u.factor)||1;rec.cost=num(u.cost);rec.sell=num(u.sell);rec.qty=num(u.qty);
   if(typeof setRecBarcodes==='function')setRecBarcodes(rec,u._finalBarcodes||(u.barcode?[u.barcode]:[]));else{rec.barcode=u.barcode;rec.barcodes=u._finalBarcodes||(u.barcode?[u.barcode]:[])}
   kept.push(rec);
 });
 unitRecords=unitRecords.filter(function(x){return x.groupKey!==editState.groupKey||kept.includes(x)});
 var mv=document.getElementById('edMargin').value.trim();
 stampMargin({groupKey:editState.groupKey},mv!=='',mv===''?null:num(mv));
 save();toast('✅ تم حفظ تعديل الصنف');r23Storage();
};

// طباعة الأرصدة (طلب محمد): نافذة بخلايا حركة الأصناف دون رقم/اسم الصنف
window.r29BalancePrint=function(){
 if(!requirePerm('storage.balancePrint'))return;
 var box=document.getElementById('r23PopBox');
 box.innerHTML='<div class="r23-title">طباعة الأرصدة</div>'
 +'<div class="r23-bar"><label>باركود الصنف</label>'+xw('<input id="balBarcode">')+'</div>'
 +'<div class="r23-bar"><label>رقم المورد</label>'+xw('<input id="balSupNo">')+'<label>اسم المورد</label>'+xw('<input id="balSupName">')+'</div>'
 +'<div class="r23-bar"><label>من تاريخ</label><input type="date" id="balFrom"><label>إلى تاريخ</label><input type="date" id="balTo"></div>'
 +'<div class="r23-bar"><label>الرصيد</label><select id="balType"><option value="all">الكل</option><option value="zero">رصيد صفر فقط</option><option value="nonzero">رصيد بدون صفر</option></select></div>'
 +'<div class="r25-btnbar"><button class="r23-btn" onclick="r29DoBalancePrint()">طباعة</button></div><button class="r23-btn print-cancel-btn" onclick="document.getElementById(\'r23Pop\').classList.remove(\'open\')">✖ إلغاء الطباعة</button>';
 document.getElementById('r23Pop').classList.add('open');
 if(typeof decorateSupplierArrows==='function')decorateSupplierArrows();
};
function balInRange(it,from,to){
 if(!from&&!to)return true;
 var dates=[];
 [typeof supplyInvoices!=='undefined'?supplyInvoices:[],typeof savedInvoices!=='undefined'?savedInvoices:[],typeof supplierReturns!=='undefined'?supplierReturns:[],typeof salesReturns!=='undefined'?salesReturns:[],typeof exchangeDocs!=='undefined'?exchangeDocs:[],typeof disposalDocs!=='undefined'?disposalDocs:[]].forEach(function(list){
  list.forEach(function(d){if(d.cancelled)return;var hit=(d.items||[]).some(function(l){return String(l.itemNo)===String(it.itemNo)||l.groupKey===it.groupKey});if(hit)dates.push(String(d.date||d.createdAt||'').slice(0,10))})});
 // qa38: فلتر التاريخ لحركات السندات فقط — تعريف صنف اليوم بلا سند ليس حركة
 return dates.some(function(dt){return dt&&(!from||dt>=from)&&(!to||dt<=to)});
}
window.r29DoBalancePrint=function(){
 if(!requirePerm('storage.balancePrint'))return;
 var bc=document.getElementById('balBarcode').value.trim();
 var supNo=document.getElementById('balSupNo').value.trim(),supName=document.getElementById('balSupName').value.trim();
 var from=document.getElementById('balFrom').value,to=document.getElementById('balTo').value;
 var type=document.getElementById('balType').value;
 var rows=[];
 items().forEach(function(it){
  var sups=supOf(it);
  if(supNo&&!sups.some(function(x){return String(x.code)===supNo}))return;
  if(supName&&!sups.some(function(x){return match(x.name||'',supName)}))return;
  if(!balInRange(it,from,to))return;
  if(bc&&!it.units.some(function(u){return (u.barcodes||[u.barcode]).some(function(x){return String(x)===bc})}))return;
  // مثل الجرد: رصيد الصنف يُجمع بالحبة ثم يُركّب من الوحدة الأكبر إلى الأصغر.
  // الصنف الذي لا رصيد له في كل وحداته يظهر بأصغر وحدة فقط ورصيدها صفر
  var pieces=Math.round(it.units.reduce(function(a,u){return a+num(u.qty)*(num(u.factor)||1)},0)*1000)/1000;
  if(type==='zero'&&pieces!==0)return;
  if(type==='nonzero'&&pieces===0)return;
  var sup={code:sups.map(function(x){return x.code}).filter(Boolean).join(' - '),name:sups.map(function(x){return x.name}).filter(Boolean).join(' - ')};
  jrComposeUnits(it,pieces).forEach(function(line){rows.push({it:it,u:line,sup:sup})});
 });
 // qa51: مجموع تكلفة الصنف ومجموع بيع كميته قبل رقم/اسم المورد، وصف مجاميع
 // أسفل الجدول تحت كل عمود قابل للجمع — للمعروض بعد الفلترة فقط، والمعاينة
 // والطباعة A4 من نفس HTML فتتطابقان.
 var groups=[];
 rows.forEach(function(r){var g=groups[groups.length-1];if(g&&g.it===r.it)g.rows.push(r);else groups.push({it:r.it,rows:[r]})});
 rows.forEach(function(r){r.costTotal=num(r.u.qty)*num(r.u.cost);r.sellTotal=num(r.u.qty)*num(r.u.sell)});
 var totalQty=rows.reduce(function(a,r){return a+num(r.u.qty)*(num(r.u.factor)||1)},0);
 var totalCost=rows.reduce(function(a,r){return a+r.costTotal},0);
 var totalSell=rows.reduce(function(a,r){return a+r.sellTotal},0);
 var _bth='border:1px solid #000;padding:4px 3px;background:#d9f99d';
 var _btd='border:1px solid #000;padding:4px 3px';
 var _bnum=_btd+';white-space:nowrap';
 var html='<div style="direction:rtl;font-family:inherit;color:#000"><h2 style="text-align:center">طباعة الأرصدة</h2>'
 +(supNo||supName?'<div>المورد: '+esc(supNo)+' '+esc(supName)+'</div>':'<div>المورد: الكل</div>')
 +(from||to?'<div>من تاريخ: '+esc(from||'—')+' إلى تاريخ: '+esc(to||'—')+'</div>':'')
 +'<table class="inv-print-table" style="width:100%;border-collapse:collapse;text-align:center;table-layout:fixed;font-size:13px"><colgroup><col style="width:21%"><col style="width:11%"><col style="width:7%"><col style="width:5%"><col style="width:8%"><col style="width:8%"><col style="width:8%"><col style="width:10%"><col style="width:10%"><col style="width:5%"><col style="width:7%"></colgroup><thead><tr>'
 +['رقم واسم الصنف','الباركود','الوحدة','الشد','الرصيد','سعر التكلفة','سعر البيع','مجموع التكلفة','مجموع البيع','رقم المورد','اسم المورد'].map(function(h){return '<th style="'+_bth+'">'+h+'</th>'}).join('')
 +'</tr></thead>'
 +(groups.map(function(g){return '<tbody style="break-inside:avoid">'+g.rows.map(function(r,i){return '<tr>'+(i?'':'<td rowspan="'+g.rows.length+'" style="'+_btd+';font-weight:900;vertical-align:middle">'+esc(g.it.itemNo)+' — '+esc(g.it.name)+'</td>')+'<td style="'+_bnum+'">'+esc((r.u.barcodes&&r.u.barcodes[0])||r.u.barcode||'')+'</td><td style="'+_btd+'">'+esc(r.u.label)+'</td><td style="'+_bnum+'">'+esc(r.u.factor)+'</td><td style="'+_bnum+'">'+esc(r.u.qty)+'</td><td style="'+_bnum+'">'+money(r.u.cost)+'</td><td style="'+_bnum+'">'+money(r.u.sell)+'</td><td style="'+_bnum+'">'+money(r.costTotal)+'</td><td style="'+_bnum+'">'+money(r.sellTotal)+'</td><td style="'+_bnum+'">'+esc(r.sup.code||'')+'</td><td style="'+_btd+'">'+esc(r.sup.name||'')+'</td></tr>'}).join('')+'</tbody>'}).join('')
  ||'<tbody><tr><td colspan="11" style="'+_btd+'">لا توجد أرصدة مطابقة</td></tr></tbody>')
 +'</table>';
 var sumPairs=[['عدد الأصناف',groups.length],['مجموع الكميات',(Math.round(totalQty*1000)/1000)+' حبة'],['مجموع التكلفة',money(totalCost)],['مجموع البيع',money(totalSell)]];
 html+=mlMetaBoxes(sumPairs,4)+'</div>';
 document.getElementById('r23Pop').classList.remove('open');
 // 12 عموداً لا تُقرأ على ورق 58/80: للكاشير بطاقة لكل صنف
 function pair(k,v){return '<tr><td style="text-align:right">'+k+'</td><td>'+v+'</td></tr>'}
 function card(title,body){return '<table class="tr-table"><colgroup><col style="width:55%"><col style="width:45%"></colgroup><thead><tr><th colspan="2">'+title+'</th></tr></thead><tbody>'+body+'</tbody></table>'}
 var thermal='<div class="tr-header"><p class="tr-title">طباعة الأرصدة</p><p class="tr-subtitle">المورد: '+(supNo||supName?esc(supNo)+' '+esc(supName):'الكل')+'</p>'+(from||to?'<p class="tr-subtitle">من '+esc(from||'—')+' إلى '+esc(to||'—')+'</p>':'')+'</div>'
 +(groups.map(function(g){return card(esc(g.it.itemNo)+' — '+esc(g.it.name),g.rows.map(function(r){
   return pair('الباركود',esc((r.u.barcodes&&r.u.barcodes[0])||r.u.barcode||'-'))+pair('الوحدة × الشد',esc(r.u.label)+' × '+esc(r.u.factor))+pair('الرصيد',esc(r.u.qty))
   +pair('سعر التكلفة / البيع',money(r.u.cost)+' / '+money(r.u.sell))+pair('مجموع التكلفة',money(r.costTotal))+pair('مجموع البيع',money(r.sellTotal))}).join('')
   +pair('المورد',esc(g.rows[0].sup.code||'')+' '+esc(g.rows[0].sup.name||'')))}).join('')||'<p>لا توجد أرصدة مطابقة</p>')
 +mlMetaBoxes(sumPairs,2,true);
 if(typeof printHtmlMulti==='function')printHtmlMulti(html,thermal);else if(typeof openPrintChoiceModal==='function')openPrintChoiceModal(html,thermal,true);
};


// qa51: طباعة سند الإتلاف مثل البيع (A4 وكاشير 80/58 من أعلى الصفحة بمقاس
// الرول عبر نفس مسار الطباعة)، بأسعار التكلفة والبيع لقيمة الإتلاف فقط.
window.buildDisposalPrint=function(doc){
 var items=Array.isArray(doc.items)?doc.items:[];
 var hasBarcode=items.some(function(it){return String(it.barcode||'').trim()});
 var bcA=hasBarcode?[{header:'الباركود',get:function(it){return it.barcode},min:7,max:16}]:[];
 var bcT=hasBarcode?[{header:'الباركود',get:function(it){return it.barcode},min:10,max:24}]:[];
 var costOf=function(it){return it.unitCost!=null?it.unitCost:it.cost};
 var sellOf=function(it){return it.unitSell!=null?it.unitSell:(it.unitPrice!=null?it.unitPrice:it.sell)};
 var tc=doc.totalCost!=null?doc.totalCost:items.reduce(function(a,it){return a+(num(it.totalCost)||0)},0);
 var ts=doc.totalSell!=null?doc.totalSell:items.reduce(function(a,it){return a+(num(it.totalSell)||0)},0);
 var tq=doc.totalQty!=null?doc.totalQty:items.reduce(function(a,it){return a+Math.abs(num(it.qty))},0);
 var th='border:1px solid #000; padding:5px;';
 var html='<div class="inv-watermark-wrap" style="'+invoiceA4Style(720)+'">'
  +cancelledPrintBanner(doc)+invoiceWatermarkHtml(null,false)
  +'<div class="inv-watermark-content">'+invoiceHeadingHtml('سند إتلاف',6)
  +'<div style="display:flex; justify-content:space-between; margin-bottom:10px; font-weight:bold; border-bottom:1px solid #000; padding-bottom:6px;">'
  +'<span>رقم السند: '+esc(mlSeq(doc.disposalNo))+'</span><span>التاريخ: '+esc(mlShowDate(doc.date)||'')+' '+esc(formatTime12h(doc.time))+'</span><span>المستخدم: '+esc(doc.user||doc.cashier||'')+'</span></div>'
  +'<table class="inv-print-table" style="width:100%; border-collapse:collapse; text-align:center; margin-bottom:12px;">'
  +colgroupHtml(items,bcA.concat([
    {header:'اسم الصنف',name:true},
    {header:'الوحدة',get:function(it){return getUnitLabel(it.unitType)},min:7,max:15},
    {header:'الكمية',get:function(it){return it.qty},min:6,max:11},
    {header:'التكلفة',get:function(it){return safeMoney(costOf(it))},min:7,max:14},
    {header:'مجموع التكلفة',get:function(it){return safeMoney(it.totalCost)},min:9,max:18},
    {header:'سعر البيع',get:function(it){return safeMoney(sellOf(it))},min:7,max:14},
    {header:'مجموع البيع',get:function(it){return safeMoney(it.totalSell)},min:9,max:18}
   ]),{tableEm:52,nameMin:26,nameMax:32})
  +'<thead><tr style="background:#eee;">'+(hasBarcode?'<th style="'+th+'">الباركود</th>':'')
  +'<th style="'+th+' text-align:right;">اسم الصنف</th><th style="'+th+'">الوحدة</th><th style="'+th+'">الكمية</th><th style="'+th+'">التكلفة</th><th style="'+th+'">مجموع التكلفة</th><th style="'+th+'">سعر البيع</th><th style="'+th+'">مجموع البيع</th></tr></thead><tbody>'
  +items.map(function(it){return '<tr>'+(hasBarcode?'<td class="inv-barcode" style="'+th+'">'+esc(it.barcode)+'</td>':'')
    +'<td style="'+th+' text-align:right;">'+itemNameHtml(it.name)+'</td><td style="'+th+'">'+esc(getUnitLabel(it.unitType))+'</td><td style="'+th+'">'+esc(safeQty(it.qty))+'</td><td style="'+th+'">'+safeMoney(costOf(it))+'</td><td style="'+th+'">'+safeMoney(it.totalCost)+'</td><td style="'+th+'">'+safeMoney(sellOf(it))+'</td><td style="'+th+'">'+safeMoney(it.totalSell)+'</td></tr>'}).join('')
  +'</tbody></table>'
  +'<div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:1.05rem; font-weight:900; border-top:2px solid #000; padding-top:6px;">'
  +'<span>مجموع الكميات: '+esc(safeQty(tq))+'</span><span>إجمالي تكلفة الإتلاف: '+safeMoney(tc)+'</span><span>إجمالي بيع الإتلاف: '+safeMoney(ts)+'</span></div>'
  +'</div></div>';
 var thermal=function(typeKey){
  // qa53: رول 58 بأرقام ضخمة — ثمانية أعمدة تصغّر الرقم حتى لا يُقرأ؛
  // عندها فقط يُعرض كل صنف مكدّساً (اسم/باركود ثم تسمية وقيمة) بخط كامل
  // بلا قص ولا كسر رقم. الأرقام العادية تبقى جدولاً كما كانت تماماً.
  var _huge58=typeKey==='cashier58'&&items.some(function(it){
   return [safeMoney(costOf(it)),safeMoney(it.totalCost),safeMoney(sellOf(it)),safeMoney(it.totalSell),String(it.barcode||'')]
    .some(function(v){return String(v).length>10})});
  if(_huge58){
   var _row=function(k,v){return '<div class="tr-meta-row"><span>'+k+':</span><span>'+esc(v)+'</span></div>'};
   return wrapInvoiceWatermark(
    invoiceThermalHeaderHtml('سند إتلاف',getInvoiceTypeDesign(typeKey))
   +(doc.cancelled?'<div style="text-align:center;color:#dc2626;font-weight:900;font-size:20px;border:2px solid #dc2626;border-radius:6px;padding:2px;margin:4px 0">ملغي</div>':'')
   +'<div class="tr-meta"><div class="tr-meta-row"><span>رقم السند:</span><span>'+esc(mlSeq(doc.disposalNo))+'</span></div>'
   +'<div class="tr-meta-row"><span>التاريخ:</span><span>'+esc(mlShowDate(doc.date)||'')+' '+esc(formatTime12h(doc.time))+'</span></div>'
   +'<div class="tr-meta-row"><span>المستخدم:</span><span>'+esc(doc.user||doc.cashier||'')+'</span></div></div>'
   +items.map(function(it){
     return '<div style="border:1px solid #000;padding:4px;margin:4px 0">'
      +'<div style="font-weight:900;text-align:right">'+itemNameHtml(it.name)+'</div>'
      +(hasBarcode&&String(it.barcode||'').trim()?_row('الباركود',it.barcode):'')
      +_row('الوحدة',getUnitLabel(it.unitType))+_row('كمية',safeQty(it.qty))
      +_row('تكلفة',safeMoney(costOf(it)))+_row('إجمالي التكلفة',safeMoney(it.totalCost))
      +_row('بيع',safeMoney(sellOf(it)))+_row('إجمالي البيع',safeMoney(it.totalSell))
      +'</div>'}).join('')
   +'<div class="tr-totals"><div class="tr-total-row"><span>عدد الأصناف:</span><span>'+items.length+'</span></div>'
   +'<div class="tr-total-row"><span>مجموع الكميات:</span><span>'+esc(safeQty(tq))+'</span></div>'
   +'<div class="tr-total-row"><span>إجمالي تكلفة الإتلاف:</span><span>'+safeMoney(tc)+'</span></div>'
   +'<div class="tr-total-row tr-grand"><span>إجمالي بيع الإتلاف:</span><span>'+safeMoney(ts)+'</span></div></div>'
   +'<div class="tr-footer">***</div>',true,getInvoiceTypeDesign(typeKey));
  }
  return wrapInvoiceWatermark(
   invoiceThermalHeaderHtml('سند إتلاف',getInvoiceTypeDesign(typeKey))
  +(doc.cancelled?'<div style="text-align:center;color:#dc2626;font-weight:900;font-size:20px;border:2px solid #dc2626;border-radius:6px;padding:2px;margin:4px 0">ملغي</div>':'')
  +'<div class="tr-meta"><div class="tr-meta-row"><span>رقم السند:</span><span>'+esc(mlSeq(doc.disposalNo))+'</span></div>'
  +'<div class="tr-meta-row"><span>التاريخ:</span><span>'+esc(mlShowDate(doc.date)||'')+' '+esc(formatTime12h(doc.time))+'</span></div>'
  +'<div class="tr-meta-row"><span>المستخدم:</span><span>'+esc(doc.user||doc.cashier||'')+'</span></div></div>'
  +'<table class="tr-table">'
  +colgroupHtml(items,bcT.concat([
    {header:'الصنف',name:true},
    {header:'الوحدة',get:function(it){return getUnitLabel(it.unitType)},min:11,max:20},
    {header:'كمية',get:function(it){return it.qty},min:9,max:15},
    {header:'تكلفة',get:function(it){return safeMoney(costOf(it))},min:10,max:18},
    {header:'إجمالي التكلفة',get:function(it){return safeMoney(it.totalCost)},min:13,max:24},
    {header:'بيع',get:function(it){return safeMoney(sellOf(it))},min:10,max:18},
    {header:'إجمالي البيع',get:function(it){return safeMoney(it.totalSell)},min:13,max:24}
   ]),{tableEm:typeKey==='cashier58'?18.5:24,nameMin:typeKey==='cashier58'?24:28,nameMax:36})
  +'<thead><tr>'+(hasBarcode?'<th>الباركود</th>':'')+'<th style="text-align:right;">الصنف</th><th>الوحدة</th><th>كمية</th><th>تكلفة</th><th>إجمالي التكلفة</th><th>بيع</th><th>إجمالي البيع</th></tr></thead><tbody>'
  +items.map(function(it){return '<tr>'+(hasBarcode?'<td class="tr-barcode">'+esc(it.barcode)+'</td>':'')
    +'<td class="tr-name">'+itemNameHtml(it.name)+'</td><td class="tr-unit">'+esc(getUnitLabel(it.unitType))+'</td><td>'+esc(safeQty(it.qty))+'</td><td>'+safeMoney(costOf(it))+'</td><td>'+safeMoney(it.totalCost)+'</td><td>'+safeMoney(sellOf(it))+'</td><td>'+safeMoney(it.totalSell)+'</td></tr>'}).join('')
  +'</tbody></table>'
  +'<div class="tr-totals"><div class="tr-total-row"><span>عدد الأصناف:</span><span>'+items.length+'</span></div>'
  +'<div class="tr-total-row"><span>مجموع الكميات:</span><span>'+esc(safeQty(tq))+'</span></div>'
  +'<div class="tr-total-row"><span>إجمالي تكلفة الإتلاف:</span><span>'+safeMoney(tc)+'</span></div>'
  +'<div class="tr-total-row tr-grand"><span>إجمالي بيع الإتلاف:</span><span>'+safeMoney(ts)+'</span></div></div>'
  +'<div class="tr-footer">***</div>',true,getInvoiceTypeDesign(typeKey))};
 return {html:html,thermal:thermal};
};
window.printDisposalByNo=function(no){
 if(!requirePerm('disposal.print'))return;
 var doc=disposalDocs.find(function(x){return String(x.disposalNo)===String(no)});
 if(!doc)return;
 var parts=buildDisposalPrint(doc);
 triggerSinglePrint(parts.html,parts.thermal);
};
window.resetDisposalCounter=async function(){
 if(!requirePerm('disposal.resetCounter'))return;
 if(typeof counterResetBlocked==='function'&&counterResetBlocked(disposalDocs,'سندات الإتلاف'))return;
 var c=await uiConfirm('تصفير عداد سندات الإتلاف؟ يبدأ السند التالي من رقم 1.'+((typeof counterResetDuplicateWarning==='function')?counterResetDuplicateWarning(disposalDocs,'سندات الإتلاف'):''),{yesLabel:'نعم، تصفير'});
 if(!c.ok)return;
 disposalSeqCounter=1;save();toast('🔄 تم تصفير عداد سندات الإتلاف، والرقم التالي 1.');
};


// qa60 (طلب محمد): شاشة الجرد بشكل عرض طباعة الأرصدة وبنفس أزرارها:
// خلية «الكل / بدون صفر» بدل نوع السند، بلا تفصيلي/مختصر، وخلية «في تاريخ»
// بدل من/إلى، والأرصدة في ذلك التاريخ كما كانت في التخزين (الرصيد الحالي
// ناقص أثر السندات الفعالة بعد التاريخ، فيبقى رصيد التعريف/التعديل اليدوي
// كما هو في التخزين)، والأصناف مرتبة برقم الصنف، والمورد المختار في الأعلى،
// وبدون اختيار أصناف كل مورد تحت رقم واسم مورده بخط كبير ولون مختلف.
// وشاشة «إرجاع الحذف» مثل شاشة الجرد السابقة: نوع سند واختيار رقم السند
// من نافذة صغيرة بأرقام الملغية ومربع تحديد بجانب كل رقم، ونفس الأزرار،
// وفي الجهة اليسرى من الأزرار خلية النوع وخلية الرقم وزر «إرجاع من الحذف».
var JR_TYPES={
 sale:{label:'فواتير بيع',list:function(){return savedInvoices},no:function(d){return d.invoiceNo},build:function(d){return buildSalesInvoicePrint(d)}},
 disposal:{label:'سندات إتلاف',list:function(){return disposalDocs},no:function(d){return d.disposalNo},build:function(d){return buildDisposalPrint(d)}},
 supply:{label:'فواتير توريد',list:function(){return supplyInvoices},no:function(d){return d.invoiceNo},build:function(d){return buildSupplyInvoicePrint(d)}},
 saleRet:{label:'مرتجعات بيع',list:function(){return salesReturns},no:function(d){return d.returnNo},build:function(d){return buildReturnPrint(d)}},
 supRet:{label:'مرتجعات مورد',list:function(){return supplierReturns},no:function(d){return d.returnNo},build:function(d){return buildSupplierReturnPrint(d)}},
 exchange:{label:'تبديل سلع',list:function(){return exchangeDocs},no:function(d){return d.exchangeNo},build:function(d){return buildExchangePrint(d)}},
 payment:{label:'دفع مستحقات',list:function(){return supplierPayments},no:function(d){return d.proofNo},build:function(d){return buildSupplierPaymentPrint(d)}}
};
function jrSupplierOf(type,d){
 if(type==='payment'){var s=suppliers.find(function(x){return String(x.id)===String(d.supplierId)});return{code:s?s.code:'',name:s?s.name:''}}
 return{code:d.supplierCode||'',name:d.supplierName||''};
}
function linesOfDoc(type,d){
 if(d&&Array.isArray(d.items)&&d.items.length)return d.items;
 if(type==='supply'&&d&&typeof getSupplyInvoiceLines==='function'){
  return getSupplyInvoiceLines(d).map(function(l){
   return Object.assign({},l,{name:l.name||l.itemName||'',unitType:l.unitType||(typeof unitTypeFromLabel==='function'?unitTypeFromLabel(l.unitsText):'unit')});
  });
 }
 return (d&&d.items)||[];
}
function recForDocLine(l){
 if(!l)return null;
 return unitRecords.find(function(r){return l.recordId&&r.id===l.recordId})
  ||unitRecords.find(function(r){return l.groupKey&&r.groupKey===l.groupKey&&r.unitType===l.unitType})
  ||unitRecords.find(function(r){return l.itemNo!=null&&String(r.itemNo)===String(l.itemNo)&&r.unitType===l.unitType})
  ||unitRecords.find(function(r){return l.barcode&&String(r.barcode)===String(l.barcode)&&r.unitType===l.unitType})
  ||null;
}
// ===== شاشة الجرد الجديدة =====
// رصيد الصنف يُجمع بالحبة ثم يُركّب من الوحدة الأكبر إلى الأصغر؛ الوحدة التي
// لا يكتمل منها شيء لا تُعرض
function jrComposeUnits(it,pieces){
 var seen={},units=[];
 it.units.slice().sort(function(a,b){return (num(b.factor)||1)-(num(a.factor)||1)}).forEach(function(u){
  var k=(num(u.factor)||1)+'|'+u.key;if(!seen[k]){seen[k]=1;units.push(u)}
 });
 var base=units[units.length-1];
 if(!base)return [];
 var bf=num(base.factor)||1;
 // سعر وحدة بلا سعر يُشتق من وحدة مسعّرة بنسبة الشد
 var price=function(u,k){
  if(num(u[k]))return num(u[k]);
  var o=units.filter(function(x){return num(x[k])})[0];
  return o?Math.round(num(o[k])/(num(o.factor)||1)*(num(u.factor)||1)*1000)/1000:0;
 };
 var line=function(u,qty,label,factor){
  return {label:label||u.label,factor:factor||num(u.factor)||1,qty:Math.round(qty*1000)/1000,
   barcode:label?'':((u.barcodes&&u.barcodes[0])||u.barcode||''),
   cost:label?price(u,'cost')/(num(u.factor)||1):price(u,'cost'),
   sell:label?price(u,'sell')/(num(u.factor)||1):price(u,'sell')};
 };
 if(pieces<=0)return [line(base,pieces/bf)];
 var left=pieces,out=[];
 units.forEach(function(u){
  var f=num(u.factor)||1,n=Math.floor(left/f+1e-6);
  if(n>0){out.push(line(u,n));left=Math.max(0,left-n*f)}
 });
 // ما لا يكمل أصغر وحدة معرّفة يظهر بالحبة حتى لا يضيع من الرصيد
 if(left>1e-6)out.push(line(base,left,bf>1?'حبة':'',bf>1?1:0));
 return out;
}
function jrCell(x,fn){return x.lines.map(function(l){return '<div class="jr-ln" style="white-space:nowrap;min-height:1.4em">'+fn(l)+'</div>'}).join('')}
function jrBalancesCollect(){
 var zeroEl=document.getElementById('jrZero');
 var zero=zeroEl?zeroEl.value:'all';
 var date=((document.getElementById('jrDate')||{}).value||'').slice(0,10)
  ||(typeof localDateStr==='function'?localDateStr():new Date().toISOString().slice(0,10));
 var supNo=((document.getElementById('jrSupNo')||{}).value||'').trim();
 var supName=((document.getElementById('jrSupName')||{}).value||'').trim();
 // أثر السندات الفعالة بعد التاريخ يُخصم من الرصيد الحالي فيعود رصيد
 // نهاية ذلك التاريخ؛ الملغي أثره معكوس أصلاً فلا يدخل، وبلا تاريخ يبقى
 // داخل الرصيد كما هو في التخزين اليوم
 var later={};
 if(dbOn()){
  var bal=dbQuerySync('balancesAt',{date:date});
  var qtyAt={};bal.units.forEach(function(u){qtyAt[String(u.id)]=num(u.qty)});
  window.__jrQtyAt=qtyAt;
 }else{
 Object.keys(DOCS).forEach(function(type){
  DOCS[type].list().forEach(function(d){
   if(!d||d.cancelled)return;
   var dt=String(d.date||'').slice(0,10);
   if(!dt||dt<=date)return;
   linesOfDoc(type,d).forEach(function(l){
    var rec=recForDocLine(l);if(!rec)return;
    later[rec.id]=(later[rec.id]||0)+lineDelta(type,l);
   });
  });
 });
 }
 var rows=[];
 items().forEach(function(it){
  var sups=supOf(it).filter(function(x){return x&&(x.code||x.name)});
  if(supNo&&!sups.some(function(x){return String(x.code)===supNo}))return;
  if(supName&&!sups.some(function(x){return match(x.name||'',supName)}))return;
  var pieces=0;
  it.units.forEach(function(u){
   var recId=u.rec?u.rec.id:'';
   var qty=(dbOn()&&window.__jrQtyAt&&recId in window.__jrQtyAt)
    ? window.__jrQtyAt[recId]
    : num(u.qty)-(later[recId]||0);
   pieces+=qty*(num(u.factor)||1);
  });
  pieces=Math.round(pieces*1000)/1000;
  if(zero==='nonzero'&&!(pieces>0))return;
  var lines=jrComposeUnits(it,pieces);
  rows.push({it:it,pieces:pieces,lines:lines,sups:sups,
   sup:{code:sups.map(function(x){return x.code}).filter(Boolean).join(' - '),
        name:sups.map(function(x){return x.name}).filter(Boolean).join(' - ')},
   costTotal:lines.reduce(function(a,l){return a+l.qty*l.cost},0),
   sellTotal:lines.reduce(function(a,l){return a+l.qty*l.sell},0)});
 });
 rows.sort(function(a,b){return a.it.itemNo-b.it.itemNo});
 var chosen=!!(supNo||supName);
 // كل صنف يُعد مرة واحدة مهما تعددت وحداته
 var tot={count:rows.length,
  qty:Math.round(rows.reduce(function(a,r){return a+r.pieces},0)*1000)/1000,
  cost:rows.reduce(function(a,r){return a+r.costTotal},0),
  sell:rows.reduce(function(a,r){return a+r.sellTotal},0)};
 var multi=rows.some(function(r){return r.sups.length>1});
 return{zero:zero,date:date,supNo:supNo,supName:supName,chosen:chosen,rows:rows,tot:tot,multi:multi};
}
function jrBalancesHtml(r,forPrint,limit){
 var th='border:1px solid #000;padding:6px 5px;background:#d9f99d;overflow-wrap:anywhere;line-height:1.35';
 var td='border:1px solid #000;padding:5px 5px;overflow-wrap:anywhere;line-height:1.3';
 var tdn=td+';white-space:nowrap';
 var dateTxt=(typeof formatAppDate==='function')?formatAppDate(r.date):r.date;
 var head='<div style="direction:rtl;font-family:inherit;color:#000;background:#fff;padding:8px">'
  +(forPrint?'<h2 style="text-align:center">تقرير الجرد</h2>':'')
  +mlMetaBoxes(jrMetaPairs(r,dateTxt),4);
 var cols=['رقم الصنف','اسم الصنف','الباركود','الوحدة','الشد','الرصيد','سعر التكلفة','سعر البيع','مجموع التكلفة','مجموع البيع','رقم المورد','اسم المورد'];
 var rowHtml=function(x){
  return '<tr><td style="'+tdn+'">'+esc(x.it.itemNo)+'</td><td style="'+td+'">'+esc(x.it.name)+'</td>'
   +'<td style="'+td+'">'+jrCell(x,function(l){return esc(l.barcode)})+'</td>'
   +'<td style="'+td+'">'+jrCell(x,function(l){return esc(l.label)})+'</td><td style="'+td+'">'+jrCell(x,function(l){return esc(l.factor)})+'</td>'
   +'<td style="'+td+'">'+jrCell(x,function(l){return esc(l.qty)})+'</td><td style="'+td+'">'+jrCell(x,function(l){return money(l.cost)})+'</td>'
   +'<td style="'+td+'">'+jrCell(x,function(l){return money(l.sell)})+'</td><td style="'+td+'">'+jrCell(x,function(l){return money(l.qty*l.cost)})+'</td>'
   +'<td style="'+td+'">'+jrCell(x,function(l){return money(l.qty*l.sell)})+'</td><td style="'+tdn+'">'+esc(x.sup.code||'')+'</td>'
   +'<td style="'+td+'">'+esc(x.sup.name||'')+'</td></tr>';
 };
 // qa62 (طلب محمد): لا ترويسات موردين كبيرة ولا تكرار للصنف — كل وحدة مرة
 // واحدة، والمورد (أو الموردون مدمجين بشرطة) في خلية الصنف فقط كما الاستعلام
 window.__jrRowHtml=rowHtml;
 var shownRows=limit?r.rows.slice(0,limit):r.rows;
 var body=r.rows.length?shownRows.map(rowHtml).join('')
  :'<tr><td colspan="12" style="'+td+'">لا توجد أرصدة مطابقة</td></tr>';
 return head
  +'<table class="inv-print-table jr-print-table"'+(forPrint?'':' data-tbl="invBalances"')
  +' style="width:100%;border-collapse:collapse;text-align:center;table-layout:fixed;font-size:12.5px">'
  +'<colgroup><col style="width:7.5%"><col style="width:13%"><col style="width:9.5%"><col style="width:6%"><col style="width:5%"><col style="width:7.5%"><col style="width:8%"><col style="width:8%"><col style="width:8.5%"><col style="width:8.5%"><col style="width:7.5%"><col style="width:11%"></colgroup>'
  +'<thead><tr>'+cols.map(function(h){return '<th style="'+th+'">'+h+'</th>'}).join('')+'</tr></thead>'
  +'<tbody'+(forPrint?'':' id="jrBody"')+'>'+body+'</tbody>'
  // qa62 (طلب محمد): توتال كل عمود أسفله في خلايا مثل الجدول (كمية×سعر ثم
  // جمع للتكلفة والبيع)، لا جملة واحدة مجمعة — عرضاً وطباعة
  +'<tfoot><tr style="font-weight:900;background:#d9f99d"><td colspan="5" style="'+td+'">المجاميع — عدد الأصناف: '+r.tot.count+'</td>'
  +'<td style="'+td+'">'+r.tot.qty+' حبة</td><td style="'+td+'"></td><td style="'+td+'"></td>'
  +'<td style="'+tdn+'">'+money(r.tot.cost)+'</td><td style="'+tdn+'">'+money(r.tot.sell)+'</td>'
  +'<td style="'+td+'"></td><td style="'+td+'"></td></tr></tfoot></table>'
  +'</div>';
}
window.r23InventoryReportRender=function(){
 if(!requirePerm('screen.inventory'))return;
 var r=jrBalancesCollect();window.__jrReport=r;
 var box=document.getElementById('jrResult');if(!box)return;
 // qa65: عرض أول ٥٠٠ صف والباقي بالتمرير — رسم ٥٧ ألف صف دفعة واحدة
 // كان يجمد الشاشة دقائق عند الحجم الكامل؛ الطباعة والمجاميع كاملة كما هي
 var shown=Math.min(500,r.rows.length);
 box.innerHTML=jrBalancesHtml(r,false,shown);
 box.onscroll=function(){
  if(shown>=r.rows.length)return;
  if(box.scrollTop+box.clientHeight<box.scrollHeight-160)return;
  var tb=document.getElementById('jrBody');if(!tb)return;
  var next=r.rows.slice(shown,shown+500);
  tb.insertAdjacentHTML('beforeend',next.map(window.__jrRowHtml).join(''));
  shown+=next.length;
 };
};
function jrBalancesThermal(r,typeKey){
 // qa62 (طلب محمد): كاشير 80/58 يعرض كل بيانات الجرد (الأعمدة الاثنا عشر
 // نفسها) مصغّرة كزووم لتناسب الرول، بلا ترويسات موردين ولا تكرار صنف.
 var is58=typeKey==='cashier58';
 var fs=is58?'6.5px':'8px';
 var td='border:1px solid #000;padding:3px 2px;overflow-wrap:anywhere;line-height:1.2';
 var th=td+';background:#d9f99d;font-weight:900';
 var dateTxt=(typeof formatAppDate==='function')?formatAppDate(r.date):r.date;
 var cols=['رقم الصنف','اسم الصنف','الباركود','الوحدة','الشد','الرصيد','سعر التكلفة','سعر البيع','مجموع التكلفة','مجموع البيع','رقم المورد','اسم المورد'];
 var rowHtml=function(x){
  return '<tr><td style="'+td+'">'+esc(x.it.itemNo)+'</td><td style="'+td+'">'+esc(x.it.name)+'</td>'
   +'<td style="'+td+'">'+jrCell(x,function(l){return esc(l.barcode)})+'</td>'
   +'<td style="'+td+'">'+jrCell(x,function(l){return esc(l.label)})+'</td><td style="'+td+'">'+jrCell(x,function(l){return esc(l.factor)})+'</td>'
   +'<td style="'+td+'">'+jrCell(x,function(l){return esc(l.qty)})+'</td><td style="'+td+'">'+jrCell(x,function(l){return money(l.cost)})+'</td>'
   +'<td style="'+td+'">'+jrCell(x,function(l){return money(l.sell)})+'</td><td style="'+td+'">'+jrCell(x,function(l){return money(l.qty*l.cost)})+'</td>'
   +'<td style="'+td+'">'+jrCell(x,function(l){return money(l.qty*l.sell)})+'</td><td style="'+td+'">'+esc(x.sup.code||'')+'</td>'
   +'<td style="'+td+'">'+esc(x.sup.name||'')+'</td></tr>';};
 var body=r.rows.length?r.rows.map(rowHtml).join('')
  :'<tr><td colspan="12" style="'+td+'">لا توجد أرصدة مطابقة</td></tr>';
 return '<div style="direction:rtl;color:#000"><div style="text-align:center;font-weight:900;font-size:1.3em">تقرير الجرد</div>'
  +mlMetaBoxes(jrMetaPairs(r,dateTxt),2,true)
  +'<table class="inv-print-table jr-print-table" style="width:100%;border-collapse:collapse;text-align:center;table-layout:fixed;font-size:'+fs+'">'
  +'<colgroup><col style="width:7.5%"><col style="width:13%"><col style="width:9.5%"><col style="width:6%"><col style="width:5%"><col style="width:7.5%"><col style="width:8%"><col style="width:8%"><col style="width:8.5%"><col style="width:8.5%"><col style="width:7.5%"><col style="width:11%"></colgroup>'
  +'<thead><tr>'+cols.map(function(h){return '<th style="'+th+'">'+h+'</th>'}).join('')+'</tr></thead>'
  +'<tbody>'+body+'</tbody>'
  +'<tfoot><tr style="font-weight:900;background:#d9f99d"><td colspan="5" style="'+td+'">المجاميع — عدد الأصناف: '+r.tot.count+'</td>'
  +'<td style="'+td+'">'+r.tot.qty+' حبة</td><td style="'+td+'"></td><td style="'+td+'"></td>'
  +'<td style="'+td+'">'+money(r.tot.cost)+'</td><td style="'+td+'">'+money(r.tot.sell)+'</td>'
  +'<td style="'+td+'"></td><td style="'+td+'"></td></tr></tfoot></table></div>';
}
window.r23InventoryReportPrint=function(){
 if(!requirePerm('inventory.reportPrint'))return;
 var r=jrBalancesCollect();window.__jrReport=r;
 openPrintChoiceModal(jrBalancesHtml(r,true),function(typeKey){return jrBalancesThermal(r,typeKey)},true);
};
window.r23InventoryReport=function(){
 if(!requirePerm('screen.inventory'))return;
 window.__r23ScreenPerm='screen.inventory';
 document.getElementById('r23Screen').dataset.usScreen='inventory';
 if(currentScreenId()!=='r23Screen')prevScreen=currentScreenId();
 var today=(typeof localDateStr==='function')?localDateStr():new Date().toISOString().slice(0,10);
 show('<div class="r23-wrap r26-compact r26-rep"><div class="r23-main">'
  +'<div class="r23-title">'+dynTitleSpan('inventory','شاشة الجرد')+'</div>'
  +'<div class="r23-bar"><label>الرصيد</label><select id="jrZero"><option value="all">الكل</option><option value="nonzero">بدون صفر</option></select>'
  +'<label>في تاريخ</label>'+xw('<input type="date" id="jrDate" value="'+esc(today)+'">')
  +'<label>رقم المورد</label>'+xw('<input id="jrSupNo">')+'<label>اسم المورد</label>'+xw('<input id="jrSupName">')+'</div>'
  +'<div class="r25-btnbar"><button class="r23-btn" onclick="r23InventoryReportRender()">🔎 بحث وعرض</button>'
  +'<button class="r23-btn" onclick="r23InventoryReportPrint()">🖨️ طباعة</button>'
  +backBtn()+'</div>'
  +'<div id="jrResult" style="overflow:auto;max-height:calc(100vh - 330px);padding:2px"></div>'
  +'</div></div>');
 if(typeof decorateSupplierArrows==='function')decorateSupplierArrows();
 r23InventoryReportRender();
};
window.r23Inventory=function(){r23InventoryReport()};
// ===== شاشة إرجاع الحذف =====
var undelSel=[]; // [{type,doc}] السندات الملغية المحددة بمربع التحديد
function undelTypeOptions(sel){
 return '<option value="all"'+(sel==='all'?' selected':'')+'>الكل</option>'
  +Object.keys(JR_TYPES).map(function(k){
   return '<option value="'+k+'"'+(sel===k?' selected':'')+'>'+JR_TYPES[k].label+'</option>'}).join('');
}
function undelCurrentType(){
 var el=document.getElementById('udType')||document.getElementById('udType2');
 return el?el.value:'all';
}
function undelCollect(){
 var type=undelCurrentType();
 var from=((document.getElementById('udFrom')||{}).value||'').slice(0,10);
 var to=((document.getElementById('udTo')||{}).value||'').slice(0,10);
 if(from&&to&&from>to){var t=from;from=to;to=t}
 var supNo=((document.getElementById('udSupNo')||{}).value||'').trim();
 var supName=((document.getElementById('udSupName')||{}).value||'').trim();
 var keys=type==='all'?Object.keys(JR_TYPES):[type];
 var docs=[];
 if(dbOn()){
  // qa65: الملغي فقط من القاعدة بفلاتره، لا جوب كل سندات الأعوام
  var collOf={sale:'savedInvoices',disposal:'disposalDocs',supply:'supplyInvoices',
   saleRet:'salesReturns',supRet:'supplierReturns',exchange:'exchangeDocs',
   payment:'supplierPayments'};
  keys.forEach(function(k){
   var coll=collOf[k];var page=0;
   while(true){
    var opts={collection:coll,cancelled:true,page:page,pageSize:500};
    if(from)opts.dateFrom=from;
    if(to)opts.dateTo=to;
    if(supNo&&k!=='payment')opts.supplierCode=supNo;
    if(supName&&k!=='payment')opts.supplierNameContains=supName;
    var res=dbQuerySync('queryDocs',opts);
    res.docs.forEach(function(raw){
     var d=dbWrap(coll,raw);
     var sup=jrSupplierOf(k,d);
     if(supNo&&String(sup.code)!==supNo)return;
     if(supName&&!match(sup.name||'',supName))return;
     docs.push({type:k,label:JR_TYPES[k].label,doc:d,no:JR_TYPES[k].no(d),
      date:String(d.date||'').slice(0,10),sup:sup});
    });
    if((page+1)*500>=res.total||!res.docs.length)break;
    page++;
   }
  });
  docs.sort(function(a,b){
   return String(a.date).localeCompare(String(b.date))
    ||String(a.label).localeCompare(String(b.label),'ar')||(num(a.no)-num(b.no))});
  return{type:type,from:from,to:to,supNo:supNo,supName:supName,docs:docs};
 }
 keys.forEach(function(k){JR_TYPES[k].list().forEach(function(d){
  if(!d||!d.cancelled)return;
  var dt=String(d.date||'').slice(0,10);
  if((from||to)&&!dt)return;
  if(from&&dt<from)return;if(to&&dt>to)return;
  var sup=jrSupplierOf(k,d);
  if(supNo&&String(sup.code)!==supNo)return;
  if(supName&&!match(sup.name||'',supName))return;
  docs.push({type:k,label:JR_TYPES[k].label,doc:d,no:JR_TYPES[k].no(d),date:dt,sup:sup});
 })});
 docs.sort(function(a,b){
  return String(a.date).localeCompare(String(b.date))
   ||String(a.label).localeCompare(String(b.label),'ar')||(num(a.no)-num(b.no))});
 return{type:type,from:from,to:to,supNo:supNo,supName:supName,docs:docs};
}
function undelSelected(type){
 return undelSel.filter(function(x){
  return x.doc&&x.doc.cancelled&&(!type||type==='all'||x.type===type)});
}
function undelSelSummary(){
 var sel=undelSelected(undelCurrentType());
 if(!sel.length)return 'اختيار رقم السند';
 var nos=sel.map(function(x){return docNo(JR_TYPES[x.type].no(x.doc))});
 return 'المحدد: '+nos.slice(0,6).join('، ')+(nos.length>6?' … ('+nos.length+')':'');
}
function undelSyncCells(){
 var s=undelSelSummary();
 ['udNo','udNo2'].forEach(function(id){
  var el=document.getElementById(id);if(el)el.value=s});
 var type=undelCurrentType();
 ['udType','udType2'].forEach(function(id){
  var el=document.getElementById(id);if(el&&el.value!==type)el.value=type});
}
function undelTotals(docs){
 var tot={docs:docs.length,qty:0,cost:0,sell:0};
 docs.forEach(function(x){linesOfDoc(x.type,x.doc).forEach(function(l){
  var q=Math.abs(num(l.qty));tot.qty+=q;
  tot.cost+=l.totalCost!=null?Math.abs(num(l.totalCost)):q*Math.abs(num(l.unitCost!=null?l.unitCost:l.cost));
  tot.sell+=l.totalSell!=null?Math.abs(num(l.totalSell)):(l.total!=null?Math.abs(num(l.total)):q*Math.abs(num(l.unitSell!=null?l.unitSell:(l.unitPrice!=null?l.unitPrice:l.sell))));
 })});
 tot.qty=Math.round(tot.qty*1000)/1000;
 return tot;
}
function undelTotalsHtml(tot,forPrint){
 var th='border:1px solid #000;padding:6px;background:#d9f99d;color:#0f172a;overflow-wrap:anywhere';
 var td='border:1px solid #000;padding:6px;font-weight:900;white-space:nowrap;color:#0f172a;background:#ffffff';
 return '<table class="inv-print-table"'+(forPrint?'':' data-tbl="undelReport"')
  +' style="width:100%;border-collapse:collapse;text-align:center;table-layout:fixed;margin-top:10px"><thead><tr>'
  +['مجموع عدد السندات','مجموع عدد الأصناف','مجموع تكلفة كل الأصناف','مجموع بيع كل الأصناف']
   .map(function(h){return '<th style="'+th+'">'+h+'</th>'}).join('')
  +'</tr></thead><tbody><tr><td style="'+td+'">'+tot.docs+'</td><td style="'+td+'">'+tot.qty+'</td>'
  +'<td style="'+td+'">'+money(tot.cost)+'</td><td style="'+td+'">'+money(tot.sell)+'</td></tr></tbody></table>';
}
function undelMetaText(r,selCount){
 return 'نوع السند: '+(r.type==='all'?'الكل':JR_TYPES[r.type].label)
  +((r.supNo||r.supName)?' — المورد: '+r.supNo+' '+r.supName:' — المورد: الكل')
  +((r.from||r.to)?' — من تاريخ: '+(r.from||'—')+' إلى تاريخ: '+(r.to||'—'):'')
  +(selCount?' — السندات المحددة: '+selCount:'');
}
function undelShownDocs(r){
 var sel=undelSelected(r.type);
 if(!sel.length)return r.docs;
 return r.docs.filter(function(x){
  return sel.some(function(s){return s.type===x.type&&s.doc.id===x.doc.id})});
}
window.r23UndelRender=function(){
 if(!requirePerm('screen.undel'))return;
 undelSyncCells();
 var r=undelCollect();window.__undelReport=r;
 var box=document.getElementById('udResult');if(!box)return;
 var shown=undelShownDocs(r);
 var html='<div style="font-weight:900;margin:8px 0">'+esc(undelMetaText(r,undelSelected(r.type).length))+'</div>';
 var docHtml=function(x){
  var part=JR_TYPES[x.type].build(x.doc);
  return '<div style="margin-bottom:12px"><div style="font-weight:900">'
   +esc(x.label)+' رقم '+esc(docNo(x.no))+'</div>'+part.html+'</div>';
 };
 // qa65: أول ٥٠ سنداً والباقي بالتمرير؛ المجاميع والطباعة على الكل كما هي
 var shownCount=Math.min(50,shown.length);
 html+='<div id="udDocs">'+(shown.length?shown.slice(0,shownCount).map(docHtml).join('')
  :'<div style="text-align:center;font-weight:900">لا توجد سندات ملغية مطابقة</div>')+'</div>';
 html+=undelTotalsHtml(undelTotals(shown),false);
 box.innerHTML=html;
 box.onscroll=function(){
  if(shownCount>=shown.length)return;
  if(box.scrollTop+box.clientHeight<box.scrollHeight-200)return;
  var host=document.getElementById('udDocs');if(!host)return;
  var next=shown.slice(shownCount,shownCount+50);
  host.insertAdjacentHTML('beforeend',next.map(docHtml).join(''));
  shownCount+=next.length;
 };
};
window.r23UndelPrint=function(){
 if(!requirePerm('undel.print'))return;
 var r=undelCollect();window.__undelReport=r;
 var shown=undelShownDocs(r);
 var head='<div style="direction:rtl;font-family:inherit;color:#000"><h2 style="text-align:center">إرجاع الحذف — السندات الملغية</h2>'
  +'<div style="font-weight:bold;margin-bottom:10px">'+esc(undelMetaText(r,undelSelected(r.type).length))+'</div>';
 var tail=undelTotalsHtml(undelTotals(shown),true)+'</div>';
 var a4,thermal;
 if(shown.length){
  var parts=shown.map(function(x){return JR_TYPES[x.type].build(x.doc)});
  a4=head+joinMultiA4Docs(parts)+tail;
  thermal=function(typeKey){return head
   +parts.map(function(x){return typeof x.thermal==='function'?x.thermal(typeKey):x.thermal})
    .join('<div class="tr-doc-gap"></div>')+tail};
 }else{
  a4=head+'<div style="text-align:center;font-weight:900">لا توجد سندات ملغية مطابقة</div>'+tail;
  thermal=a4;
 }
 openPrintChoiceModal(a4,thermal,true);
};
window.r23UndelTypeChanged=function(fromId){
 var el=document.getElementById(fromId);
 var other=document.getElementById(fromId==='udType'?'udType2':'udType');
 if(el&&other)other.value=el.value;
 r23UndelRender();
};
window.r23UndelPick=function(){
 if(!requirePerm('screen.undel'))return;
 var r=undelCollect();window.__undelPickList=r.docs;
 var pop=document.getElementById('r23Pop'),box=document.getElementById('r23PopBox');
 if(!pop||!box)return;
 box.style.width='min(460px,94vw)';
 box.innerHTML='<div class="r23-title">اختيار رقم السند</div>'
  +'<input class="r27-sup-pop-search" id="udPickSearch" placeholder="بحث برقم السند...">'
  +'<div class="r23-scroll" style="max-height:46vh"><table class="r27-sup-pop-table" data-tbl="undelPick">'
  +'<thead><tr><th><input type="checkbox" id="udPickAll" title="تحديد الكل" onclick="r23UndelToggleAll(this)"></th>'
  +'<th>رقم السند</th><th>النوع</th><th>التاريخ</th><th>المورد</th></tr></thead>'
  +'<tbody id="udPickBody"></tbody></table></div>'
  +'<div class="r23-bar" style="justify-content:center"><button class="r23-btn" onclick="r23UndelPickClose()">تم</button></div>';
 pop.classList.add('open');
 var render=function(){
  var q=document.getElementById('udPickSearch').value.trim();
  var list=r.docs.map(function(x,i){return{x:x,i:i}}).filter(function(o){
   return !q||String(docNo(o.x.no))===q||match(String(docNo(o.x.no)),q)});
  document.getElementById('udPickBody').innerHTML=list.map(function(o){
   var checked=undelSel.some(function(s){return s.type===o.x.type&&s.doc.id===o.x.doc.id});
   return '<tr><td><input type="checkbox" class="ud-pick-chk" data-i="'+o.i+'"'
    +(checked?' checked':'')+' onchange="r23UndelToggle('+o.i+',this)"></td>'
    +'<td>'+esc(docNo(o.x.no))+'</td><td>'+esc(o.x.label)+'</td>'
    +'<td>'+esc(o.x.date||'')+'</td><td>'+esc((o.x.sup.code||'')+' '+(o.x.sup.name||''))+'</td></tr>';
  }).join('')||'<tr><td colspan="5">لا توجد سندات ملغية</td></tr>';
  var boxes=Array.from(document.querySelectorAll('.ud-pick-chk'));
  var all=document.getElementById('udPickAll');
  if(all){var n=boxes.filter(function(c){return c.checked}).length;
   all.checked=boxes.length>0&&n===boxes.length;
   all.indeterminate=n>0&&n<boxes.length}
 };
 window.__undelPickRender=render;
 document.getElementById('udPickSearch').addEventListener('input',render);
 render();
 var s=document.getElementById('udPickSearch');if(s)s.focus();
};
window.r23UndelPickClose=function(){
 var pop=document.getElementById('r23Pop'),box=document.getElementById('r23PopBox');
 if(pop)pop.classList.remove('open');
 if(box)box.style.width='';
 undelSyncCells();
 r23UndelRender();
};
window.r23UndelToggle=function(i,boxEl){
 if(!requirePerm('undel.select')){boxEl.checked=!boxEl.checked;return}
 var x=(window.__undelPickList||[])[i];if(!x)return;
 if(boxEl.checked){
  if(!undelSel.some(function(s){return s.type===x.type&&s.doc.id===x.doc.id}))
   undelSel.push({type:x.type,doc:x.doc});
 }else{
  undelSel=undelSel.filter(function(s){return !(s.type===x.type&&s.doc.id===x.doc.id)});
 }
 undelSyncCells();
 if(typeof window.__undelPickRender==='function')window.__undelPickRender();
};
window.r23UndelToggleAll=function(boxEl){
 if(!requirePerm('undel.select')){boxEl.checked=!boxEl.checked;return}
 var target=boxEl.checked;
 document.querySelectorAll('.ud-pick-chk').forEach(function(c){
  if(c.checked!==target){c.checked=target;r23UndelToggle(+c.dataset.i,c)}});
};
function undelDocLabel(x){return JR_TYPES[x.type].label+' رقم '+docNo(JR_TYPES[x.type].no(x.doc))}
window.r23UndelRestore=function(){
 if(!requirePerm('undel.restore'))return;
 var type=undelCurrentType();
 var sel=undelSelected(type);
 if(!sel.length){toast('⚠️ حدد سنداً ملغياً واحداً على الأقل من خلية اختيار رقم السند');return}
 if(!confirm('إرجاع '+sel.length+' سند من الحذف إلى فعال؟\n'
  +sel.map(undelDocLabel).join('، ')
  +'\nسيُحتسب ما فيها على الرصيد وحسابات الموردين عكس الإلغاء تماماً.'))return;
 // مرتجع بيع يرجع بلا بيع فعال كافٍ: تحذير وتأكيد كما عند إنشائه أصلاً
 var saleRets=sel.filter(function(x){return x.type==='saleRet'});
 if(saleRets.length){
  var sold={},ret={},names={};
  var addTo=function(bucket,lines){lines.forEach(function(l){
   var k=l.groupKey||('no:'+l.itemNo);
   bucket[k]=(bucket[k]||0)+Math.abs(num(l.qty))*(num(l.packFactor||l.factor)||1);
   names[k]=l.name||l.itemName||k})};
  savedInvoices.forEach(function(d){if(d&&!d.cancelled)addTo(sold,d.items||[])});
  sel.filter(function(x){return x.type==='sale'}).forEach(function(x){addTo(sold,linesOfDoc('sale',x.doc))});
  salesReturns.forEach(function(d){if(d&&!d.cancelled)addTo(ret,d.items||[])});
  saleRets.forEach(function(x){addTo(ret,linesOfDoc('saleRet',x.doc))});
  var bad=Object.keys(ret).filter(function(k){return ret[k]>(sold[k]||0)+1e-9})
   .map(function(k){return names[k]+' (مرتجع فعال '+Math.round(ret[k]*1000)/1000
    +' والبيع الفعال '+Math.round((sold[k]||0)*1000)/1000+')'});
  if(bad.length&&!confirm('⚠️ مرتجعات البيع المحددة ستتجاوز البيع الفعال في: '+bad.join('، ')
   +'\nهل تريد إرجاعها من الحذف رغم ذلك؟'))return;
 }
 // الرصيد والحسابات عكس الإلغاء تماماً وبعملية واحدة: لا إرجاع جزئي
 var changes=[];
 sel.forEach(function(x){
  if(x.type==='payment')return;
  linesOfDoc(x.type,x.doc).forEach(function(l){
   var rec=recForDocLine(l);
   var line=Object.assign({},l,{name:l.name||l.itemName||''});
   if(rec)line.recordId=rec.id;
   changes.push({line:line,delta:lineDelta(x.type,l)});
  });
 });
 var plan=planStockChange(changes);
 if(plan.missing.length){
  toast('⛔ لا يمكن إرجاع الحذف: الصنف ('+(plan.missing[0].line.name||'')+') لم يعد موجوداً في المخزن — أعد تعريفه أولاً ثم أرجع السند. لم يتغير شيء.');
  return;
 }
 if(plan.short.length){
  toast('⛔ لا يمكن إرجاع الحذف: رصيد ('+plan.short[0].rec.name+') المتاح '
   +plan.short[0].avail+' لا يكفي، يحتاج '+plan.short[0].need
   +' — أرجع سند التوريد/المرتجع الذي يرفع الرصيد أولاً أو عدّل الرصيد. لم يتغير شيء.');
  return;
 }
 commitStockChange(plan.per);
 sel.forEach(function(x){x.doc.cancelled=false;delete x.doc.cancelledAt});
 var supplySel=sel.filter(function(x){return x.type==='supply'})
  .sort(function(a,b){return num(a.doc.invoiceNo)-num(b.doc.invoiceNo)});
 if(supplySel.length)reapplySupplyPrices(supplySel.map(function(x){return x.doc}));
 recomputeDocDates(sel);
 undelSel=undelSel.filter(function(s){
  return !sel.some(function(x){return x.type===s.type&&x.doc===s.doc})});
 if(!save())toast('⚠️ تعذّر الحفظ');
 toast('✅ تم إرجاع '+sel.length+' سند من الحذف إلى فعال واحتساب ما فيها');
 if(document.getElementById('udResult'))r23UndelRender();
};
// qa65: تواريخ آخر دخول/بيع وتوريد من SQL للأصناف المتأثرة فقط —
// مسح كل السندات عند الحجم الكامل كان يجمّد الإلغاء أكثر من ١٠٠ ثانية
function dbApplyDocDates(gkList,codes,exclude,include){
 if(!dbOn()||typeof dbQuerySync!=='function')return false;
 try{
  var r=dbQuerySync('docDates',{groupKeys:gkList,supplierCodes:codes,
   exclude:exclude||[],include:include||[]});
  var gks={};gkList.forEach(function(g){gks[g]=1});
  unitRecords.forEach(function(u){
   if(!gks[u.groupKey])return;
   if(r.lastIn[u.groupKey])u.lastIn=r.lastIn[u.groupKey];
   if(r.lastSale[u.groupKey])u.lastSale=r.lastSale[u.groupKey];
  });
  var codeSet={};codes.forEach(function(c){codeSet[String(c)]=1});
  suppliers.forEach(function(s){
   if(codeSet[String(s.code)]&&r.supplierLast[String(s.code)]!==undefined)
    s.lastSupplyDate=r.supplierLast[String(s.code)];
  });
  return true;
 }catch(e){return false}
}
function recomputeDocDates(sel){
 var gks={};
 sel.forEach(function(x){linesOfDoc(x.type,x.doc).forEach(function(l){if(l.groupKey)gks[l.groupKey]=1})});
 var supplyCodes=[];
 sel.forEach(function(x){if(x.type==='supply'&&x.doc.supplierCode!=null&&
  !supplyCodes.includes(String(x.doc.supplierCode)))supplyCodes.push(String(x.doc.supplierCode))});
 // إرجاع الحذف: السندات صارت فعالة في الذاكرة ولم تُحفظ بعد
 if(dbApplyDocDates(Object.keys(gks),supplyCodes,[],
   sel.map(function(x){return{collection:DOC_COLLECTION[x.type],id:x.doc.id}})))return;
 var lastIn={},lastSale={};
 var scan=function(list,bucket,onlyAdd){(list||[]).forEach(function(d){
  if(!d||d.cancelled)return;
  (d.items||[]).forEach(function(l){
   if(onlyAdd&&l.mode==='deduct')return;
   var dt=String(d.date||'').slice(0,10);
   if(dt&&(!bucket[l.groupKey]||dt>bucket[l.groupKey]))bucket[l.groupKey]=dt})})};
 scan(supplyInvoices,lastIn);scan(salesReturns,lastIn);
 scan(exchangeDocs,lastIn,true);scan(savedInvoices,lastSale);
 unitRecords.forEach(function(u){
  if(!gks[u.groupKey])return;
  if(lastIn[u.groupKey])u.lastIn=lastIn[u.groupKey];
  if(lastSale[u.groupKey])u.lastSale=lastSale[u.groupKey];
 });
 var codes={};
 sel.forEach(function(x){if(x.type==='supply')codes[String(x.doc.supplierCode||'')]=1});
 suppliers.forEach(function(s){
  if(!codes[String(s.code)])return;
  var best='-';
  supplyInvoices.forEach(function(d){
   if(!d.cancelled&&String(d.supplierCode)===String(s.code)&&String(d.date||'')>best)
    best=String(d.date).slice(0,10)});
  s.lastSupplyDate=best;
 });
}
function supplyPriceSnapshotOf(doc){
 var gks=[];
 linesOfDoc('supply',doc).forEach(function(l){if(l.groupKey&&!gks.includes(l.groupKey))gks.push(l.groupKey)});
 return gks.map(function(gk){
  return{groupKey:gk,units:unitRecords.filter(function(u){return u.groupKey===gk}).map(function(u){
   return{id:u.id,unitType:u.unitType,cost:u.cost,sell:u.sell,
    costPrice:u.costPrice,sellPrice:u.sellPrice,marginLocked:u.marginLocked,
    marginPct:u.marginPct,lastMarginPct:u.lastMarginPct,
    supCosts:JSON.parse(JSON.stringify(u.supCosts||[]))};
  })};
 });
}
function reapplySupplyPrices(docs){
 var skipped=[];
 docs.forEach(function(d){
  var lines=linesOfDoc('supply',d);
  var gks=[];lines.forEach(function(l){if(l.groupKey&&!gks.includes(l.groupKey))gks.push(l.groupKey)});
  var later=supplyInvoices.some(function(x){
   return x!==d&&!x.cancelled&&num(x.invoiceNo)>num(d.invoiceNo)
    &&linesOfDoc('supply',x).some(function(l){return gks.includes(l.groupKey)})});
  if(later){skipped.push(d.invoiceNo);return}
  var snap=d._cancelPriceSnapshot;
  if(snap&&snap.length){
   snap.forEach(function(g){(g.units||[]).forEach(function(u){
    var rec=unitRecords.find(function(r){return r.id===u.id})
     ||unitRecords.find(function(r){return r.groupKey===g.groupKey&&r.unitType===u.unitType});
    if(!rec)return;
    rec.cost=u.cost;rec.sell=u.sell;
    if('costPrice' in rec||u.costPrice!=null)rec.costPrice=u.costPrice;
    if('sellPrice' in rec||u.sellPrice!=null)rec.sellPrice=u.sellPrice;
    if(u.marginLocked===undefined)delete rec.marginLocked;else rec.marginLocked=u.marginLocked;
    if(u.marginPct==null)delete rec.marginPct;else rec.marginPct=u.marginPct;
    if(u.lastMarginPct==null)delete rec.lastMarginPct;else rec.lastMarginPct=u.lastMarginPct;
    rec.supCosts=JSON.parse(JSON.stringify(u.supCosts||[]));
   })});
   return;
  }
  // سند أُلغي قبل هذه النسخة بلا لقطة أسعار: أسعار سطوره كما حُفظت
  lines.forEach(function(l){
   if(!l.groupKey)return;
   var cost=num(l.unitCost!=null?l.unitCost:l.cost);
   var sell=num(l.unitSell!=null?l.unitSell:l.sell);
   var margin=(cost>0&&sell>0)?Math.round((sell-cost)/cost*10000)/100:null;
   unitRecords.forEach(function(u){
    if(u.groupKey!==l.groupKey)return;
    var f=(num(u.packFactor)||1)/(num(l.packFactor||l.factor)||1);
    u.cost=Math.round(cost*f*1000)/1000;u.sell=Math.round(sell*f*1000)/1000;
    if('sellPrice' in u)u.sellPrice=u.sell;
    if('costPrice' in u)u.costPrice=u.cost;
    if(u.marginLocked&&margin!=null){u.marginPct=margin;u.lastMarginPct=margin}
    if(typeof upsertSupCost==='function')
     upsertSupCost(u,{code:d.supplierCode,name:d.supplierName},u.cost,d.date,u.sell,margin);
   });
  });
 });
 if(skipped.length)
  toast('ℹ️ لم تُستعد أسعار فاتورة التوريد '+skipped.join('، ')+' لأن فاتورة توريد أحدث غيّرت أسعار الصنف بعدها');
}
window.r23Undel=function(){
 if(!requirePerm('screen.undel'))return;
 undelSel=[];
 window.__r23ScreenPerm='screen.undel';
 document.getElementById('r23Screen').dataset.usScreen='undel';
 if(currentScreenId()!=='r23Screen')prevScreen=currentScreenId();
 show('<div class="r23-wrap r26-compact r26-rep"><div class="r23-main">'
  +'<div class="r23-title">'+dynTitleSpan('undel','إرجاع الحذف')+'</div>'
  +'<div class="r23-bar"><label>نوع السند</label><select id="udType" onchange="r23UndelTypeChanged(\'udType\')">'+undelTypeOptions('all')+'</select>'
  +'<label>رقم السند</label><input id="udNo" readonly value="اختيار رقم السند" title="اختيار رقم السند" style="width:230px;cursor:pointer" onclick="r23UndelPick()"></div>'
  +'<div class="r23-bar"><label>من تاريخ</label>'+xw('<input type="date" id="udFrom">')
  +'<label>إلى تاريخ</label>'+xw('<input type="date" id="udTo">')
  +'<label>رقم المورد</label>'+xw('<input id="udSupNo">')+'<label>اسم المورد</label>'+xw('<input id="udSupName">')+'</div>'
  +'<div class="r25-btnbar"><button class="r23-btn" onclick="r23UndelRender()">🔎 بحث وعرض</button>'
  +'<button class="r23-btn" onclick="r23UndelPrint()">🖨️ طباعة</button>'
  +backBtn()
  +'<span style="flex:1"></span>'
  +'<label style="font-weight:800">نوع السند</label><select id="udType2" onchange="r23UndelTypeChanged(\'udType2\')" style="padding:8px;border:1px solid #94a3b8;border-radius:6px;background:#fef9c3;font-size:1rem;min-height:38px">'+undelTypeOptions('all')+'</select>'
  +'<label style="font-weight:800">رقم السند</label><input id="udNo2" readonly value="اختيار رقم السند" title="اختيار رقم السند" style="width:230px;cursor:pointer;padding:8px;border:1px solid #94a3b8;border-radius:6px;background:#fef9c3;font-size:1rem;min-height:38px;box-sizing:border-box" onclick="r23UndelPick()">'
  +'<button class="r23-btn" onclick="r23UndelRestore()">إرجاع من الحذف</button></div>'
  +'<div id="udResult" style="overflow:auto;max-height:calc(100vh - 330px);padding:2px"></div>'
  +'</div></div>');
 if(typeof decorateSupplierArrows==='function')decorateSupplierArrows();
 undelSyncCells();
 r23UndelRender();
};
// ===== محرك السندات الموحد =====
var DOCS={
 sale:{title:'شاشة البيع',list:function(){return savedInvoices},no:function(d){return d.invoiceNo},supplier:false,sign:-1,total:function(d){return d.totalAmount},print:function(d){printInvoiceByNo(d.invoiceNo)}},
 supply:{title:'شاشة فاتورة التوريد',list:function(){return supplyInvoices},no:function(d){return d.invoiceNo},supplier:true,sign:1,total:function(d){return d.totalCost},print:function(d){printSingleSupplyInvoice(d.id||d.invoiceNo)}},
 supRet:{title:'شاشة مرتجعات الموردين',list:function(){return supplierReturns},no:function(d){return d.returnNo},supplier:true,sign:-1,total:function(d){return d.totalCost},print:function(d){printSupplierReturnByNo(d.returnNo)}},
 saleRet:{title:'شاشة مرتجعات البيع',list:function(){return salesReturns},no:function(d){return d.returnNo},supplier:false,sign:1,total:function(d){return d.totalSell!=null?d.totalSell:d.totalCost},print:function(d){printReturnByNo(d.returnNo)}},
 exchange:{title:'شاشة تبديل السلع',list:function(){return exchangeDocs},no:function(d){return d.exchangeNo},supplier:true,sign:0,total:function(d){return d.totalCost},print:function(d){printExchangeByNo(d.exchangeNo)}},
 disposal:{title:'شاشة الإتلاف',list:function(){return disposalDocs},no:function(d){return d.disposalNo},supplier:false,sign:-1,total:function(d){return d.totalCost},print:function(d){printDisposalByNo(d.disposalNo)}}
};
var docCtx={};
// صلاحيات كل نوع سند: عرض الشاشة / إضافة / تعديل / حذف / عرض / طباعة / تحديد / حذف سطر
var DOC_PERM={
 sale:{screen:'screen.sale',add:'sale.saveInvoice',edit:'sale.edit',del:'sale.delete',view:'sale.viewInvoice',print:'sale.bulkPrint',printCur:'sale.print',select:'sale.select',delLine:'sale.deleteLine'},
 supply:{screen:'screen.supply',add:'supply.add',edit:'supply.edit',del:'supply.delete',view:'supply.view',print:'supply.print',printCur:'supply.print',select:'supply.select',delLine:'supply.deleteLine'},
 supRet:{screen:'screen.supRet',add:'supRet.save',edit:'supRet.edit',del:'supRet.delete',view:'supRet.view',print:'supRet.bulkPrint',printCur:'supRet.print',select:'supRet.select',delLine:'supRet.deleteLine'},
 saleRet:{screen:'screen.returns',add:'returns.save',edit:'returns.edit',del:'returns.delete',view:'returns.view',print:'returns.bulkPrint',printCur:'returns.print',select:'returns.select',delLine:'returns.deleteLine'},
 exchange:{screen:'screen.exchange',add:'exchange.save',edit:'exchange.edit',del:'exchange.delete',view:'exchange.view',print:'exchange.bulkPrint',printCur:'exchange.print',select:'exchange.select',delLine:'exchange.deleteLine'},
 disposal:{screen:'screen.disposal',add:'disposal.save',edit:'disposal.edit',del:'disposal.delete',view:'disposal.view',print:'disposal.bulkPrint',printCur:'disposal.print',select:'disposal.select',delLine:'disposal.deleteLine'}
};
window.DOC_PERM=DOC_PERM;
function docPerm(type,act){var m=DOC_PERM[type];return m?m[act]:null}
function requireDocPerm(type,act){var k=docPerm(type,act);return !k||requirePerm(k)}
function docTotal(d,t){return num(DOCS[t].total(d))}
window.r23Docs=function(type){
 if(!requireDocPerm(type,'screen'))return;
 window.__r23ScreenPerm=docPerm(type,'screen');document.getElementById('r23Screen').dataset.usScreen=(type==='saleRet'?'returns':type);
 if(currentScreenId()!=='r23Screen')prevScreen=currentScreenId();var C=DOCS[type];
 var supCols=C.supplier;
 show('<div class="r23-wrap r26-compact r26-doc"><div class="r23-main"><div class="r23-title">'+dynTitleSpan(DOC_TITLE_KEY[type],C.title)+'</div><div class="r23-scroll"><table class="r23-table r25-list-table" data-tbl="docList_'+type+'">'+(supCols?'<colgroup><col style="width:5%"><col style="width:7%"><col style="width:9%"><col style="width:13%"><col style="width:7%"><col style="width:43%"><col style="width:16%"></colgroup>':'<colgroup><col style="width:8%"><col style="width:9%"><col style="width:20%"><col style="width:29%"><col style="width:34%"></colgroup>')+'<thead>'+
 '<tr class="r23-searchrow"><td>'+selAllBox('doc-chk','r23DocSel')+'</td><td>'+statusFilter('dqStatus',"r23DocFilter('"+type+"')")+'</td><td>'+xw('<input id="dqNo" oninput="r23DocFilter(\''+type+'\')">')+'</td><td>'+xw('<input id="dqDate" oninput="r23DocFilter(\''+type+'\')">')+'</td>'+(supCols?'<td>'+xw('<input id="dqSupNo" oninput="r23DocFilter(\''+type+'\')">')+'</td><td>'+xw('<input id="dqSupName" oninput="r23DocFilter(\''+type+'\')">')+'</td>':'')+'<td>'+xw('<input id="dqTotal" oninput="r23DocFilter(\''+type+'\')">')+'</td></tr>'+
 '<tr><th>تحديد</th><th>الحالة</th><th>رقم السند</th><th>تاريخ السند</th>'+(supCols?'<th>رقم المورد</th><th>اسم المورد</th>':'')+'<th>إجمالي السند</th></tr></thead><tbody id="docBody"></tbody></table></div>'+
 '<div class="r23-tot" id="docTot"></div>'+
 '<div class="r25-btnbar"><button class="r23-btn" onclick="r23DocNew(\''+type+'\')">إضافة</button>'+(type==='disposal'?'<button class="r23-btn" onclick="openRangeAction(\'disposal\',\'delete\')">مسح من / الى</button><button class="r23-btn" onclick="openRangeAction(\'disposal\',\'print\')">طباعة من / الى</button><button class="r23-btn" onclick="resetDisposalCounter()">تصفير العداد</button>':'')+'<button class="r23-btn" id="docEditBtn" disabled onclick="r23DocOpen(\''+type+'\',\'edit\')">تعديل</button><button class="r23-btn" id="docDelBtn" disabled onclick="r23DocDelete(\''+type+'\')">حذف</button><button class="r23-btn" id="docViewBtn" disabled onclick="r23DocOpen(\''+type+'\',\'view\')">عرض</button><button class="r23-btn" onclick="r23DocPrintSel(\''+type+'\')">طباعة المحدد</button>'+backBtn()+'</div></div></div>');
 r23DocFilter(type);
};
window.r23DocFilter=function(type){if(!canDo(docPerm(type,'screen'))){var b=document.getElementById('docBody');if(b)b.innerHTML='';return}
 var C=DOCS[type];var q=function(id){var e=document.getElementById(id);return e?e.value.trim():''};
 if(dbOn()){
  var coll=DOC_COLLECTION[type];
  var opts={collection:coll,page:0,pageSize:VIRT_PAGE};
  if(q('dqStatus'))opts.cancelled=q('dqStatus')==='cancelled';
  if(q('dqNo'))opts.docNo=q('dqNo');
  if(q('dqDate'))opts.dateContains=q('dqDate');
  if(q('dqSupNo'))opts.supplierCode=q('dqSupNo');
  if(q('dqSupName'))opts.supplierNameContains=q('dqSupName');
  if(q('dqTotal'))opts.totalContains=q('dqTotal');
  var res=dbQuerySync('queryDocs',opts);
  var list=res.docs.map(function(d){return dbWrap(coll,d)});
  docCtx[type]={list:list,total:res.total,opts:opts,page:0,selIds:docCtx[type]&&docCtx[type].selIds||new Set()};
  window.docCtx=docCtx;window.__docType=type;
  var rowHtml=function(d,i){
   var checked=docCtx[type].selIds.has(String(d.id))?' checked':'';
   return '<tr'+cancCls(d)+' onclick="r23DocPick(this)"><td><input type="checkbox" class="doc-chk" data-i="'+i+'"'+checked+' onclick="event.stopPropagation();r23DocSel()"></td>'+statusCell(d)+'<td>'+esc(docNo(C.no(d)))+'</td><td>'+esc(mlShowDate(d.date)||'')+'</td>'+(C.supplier?'<td>'+esc(d.supplierCode||'')+'</td><td>'+esc(d.supplierName||'')+'</td>':'')+'<td>'+money(docTotal(d,type))+'</td></tr>';
  };
  docCtx[type].rowHtml=rowHtml;
  document.getElementById('docBody').innerHTML=(list.map(rowHtml).join('')||'<tr><td colspan="'+(C.supplier?7:5)+'">لا توجد سندات</td></tr>');
  var sums=res.sumsActive;
  var totVal=type==='sale'?sums.totalAmount:(type==='saleRet'?sums.totalSell:sums.totalCost);
  var tot=document.getElementById('docTot');
  if(tot)tot.innerHTML='<table class="r25-list-table" data-tbl="docList_'+type+'">'+(C.supplier?'<colgroup><col style="width:5%"><col style="width:7%"><col style="width:9%"><col style="width:13%"><col style="width:7%"><col style="width:43%"><col style="width:16%"></colgroup><tr><td colspan="6">':'<colgroup><col style="width:8%"><col style="width:9%"><col style="width:20%"><col style="width:29%"><col style="width:34%"></colgroup><tr><td colspan="4">')+'عدد السندات: '+sums.count+'</td><td>المجموع: '+money(totVal)+'</td></tr></table>';
  virtAttach('docBody',function(){
   var ctx=docCtx[type];if(!ctx||ctx.loading||ctx.list.length>=ctx.total)return;
   ctx.loading=true;
   try{
    var o=Object.assign({},ctx.opts,{page:ctx.page+1});
    var r2=dbQuerySync('queryDocs',o);
    if(r2.docs.length){
     ctx.page++;
     var start=ctx.list.length;
     var more=r2.docs.map(function(d){return dbWrap(coll,d)});
     ctx.list=ctx.list.concat(more);
     document.getElementById('docBody').insertAdjacentHTML('beforeend',
       more.map(function(d,j){return ctx.rowHtml(d,start+j)}).join(''));
    }else ctx.total=ctx.list.length;
   }finally{ctx.loading=false}
  });
  r23DocSel();
  return;
 }
 var list=C.list().filter(function(d){
  if(!statusMatch(d,q('dqStatus')))return false;
  if(q('dqTotal')&&!match(money(docTotal(d,type)),q('dqTotal')))return false;
  if(q('dqNo')&&docNo(C.no(d))!==q('dqNo'))return false;
  if(q('dqDate')&&!match(d.date||'',q('dqDate')))return false;
  if(q('dqSupNo')&&String(d.supplierCode||'')!==q('dqSupNo'))return false;
  if(q('dqSupName')&&!match(d.supplierName||'',q('dqSupName')))return false;
  return true;
 });
 docCtx[type]={list:list};window.docCtx=docCtx;window.__docType=type;
 document.getElementById('docBody').innerHTML=(list.slice(0,VIRT_PAGE).map(function(d,i){
  return '<tr'+cancCls(d)+' onclick="r23DocPick(this)"><td><input type="checkbox" class="doc-chk" data-i="'+i+'" onclick="event.stopPropagation();r23DocSel()"></td>'+statusCell(d)+'<td>'+esc(docNo(C.no(d)))+'</td><td>'+esc(mlShowDate(d.date)||'')+'</td>'+(C.supplier?'<td>'+esc(d.supplierCode||'')+'</td><td>'+esc(d.supplierName||'')+'</td>':'')+'<td>'+money(docTotal(d,type))+'</td></tr>';
 }).join('')||'<tr><td colspan="'+(C.supplier?7:5)+'">لا توجد سندات</td></tr>')+emptyRows(6,3);
 var tot=document.getElementById('docTot');
 if(tot)tot.innerHTML='<table class="r25-list-table" data-tbl="docList_'+type+'">'+(C.supplier?'<colgroup><col style="width:5%"><col style="width:7%"><col style="width:9%"><col style="width:13%"><col style="width:7%"><col style="width:43%"><col style="width:16%"></colgroup><tr><td colspan="6">':'<colgroup><col style="width:8%"><col style="width:9%"><col style="width:20%"><col style="width:29%"><col style="width:34%"></colgroup><tr><td colspan="4">')+'عدد السندات: '+activeDocs(list).length+'</td><td>المجموع: '+money(activeDocs(list).reduce(function(a,d){return a+docTotal(d,type)},0))+'</td></tr></table>';
 r23DocSel();
};
window.r23DocPick=function(tr){var c=tr.querySelector('.doc-chk');if(c){c.checked=!c.checked;r23DocSel()}};
function docSelected(type){
 if(dbOn()&&docCtx[type]&&docCtx[type].selIds){
  var byId={};docCtx[type].list.forEach(function(d){byId[String(d.id)]=d});
  return Array.from(docCtx[type].selIds).map(function(id){
   return byId[id]||dbWrap(DOC_COLLECTION[type],dbQuerySync('getRecord',{collection:DOC_COLLECTION[type],id:id}));
  }).filter(Boolean);
 }
 return Array.from(document.querySelectorAll('.doc-chk:checked')).map(function(c){return docCtx[type].list[+c.dataset.i]});
}
window.r23DocSel=function(){
 if(window.__docType&&document.querySelectorAll('.doc-chk:checked').length&&!canDo(docPerm(window.__docType,'select'))){document.querySelectorAll('.doc-chk:checked').forEach(function(c){c.checked=false});requireDocPerm(window.__docType,'select')}
 r23SyncSelAll('doc-chk');
 var boxes=Array.from(document.querySelectorAll('.doc-chk:checked'));
 var type=window.__docType;
 if(dbOn()&&type&&docCtx[type]&&docCtx[type].selIds){
  document.querySelectorAll('.doc-chk').forEach(function(c){
   var d=docCtx[type].list[+c.dataset.i];if(!d)return;
   if(c.checked)docCtx[type].selIds.add(String(d.id));else docCtx[type].selIds.delete(String(d.id));
  });
 }
 var sel=(type&&docCtx[type])?docSelected(type):[];
 var n=sel.length;
 var oneCancelled=n===1&&sel[0]&&sel[0].cancelled;
 var allCancelled=n>0&&sel.every(function(d){return d&&d.cancelled});
 var eb=document.getElementById('docEditBtn');if(eb)eb.disabled=n!==1||oneCancelled;
 var vb=document.getElementById('docViewBtn');if(vb)vb.disabled=n!==1;
 var db=document.getElementById('docDelBtn');if(db)db.disabled=n<1||allCancelled;
};
function lineDelta(type,l){
 if(type==='exchange')return l.mode==='deduct'?-Math.abs(num(l.qty)):(l.mode==='add'?Math.abs(num(l.qty)):num(l.qty));
 return DOCS[type].sign*Math.abs(num(l.qty));
}
function applyStock(type,lines,dir){
 var plan=planStockChange(lines.map(function(l){return{line:l,delta:dir*lineDelta(type,l)}}));
 if(plan.missing.length){toast('⚠️ الصنف ('+plan.missing[0].line.name+') لم يعد موجوداً في المخزن');return false}
 if(plan.short.length){toast('⚠️ رصيد ('+plan.short[0].rec.name+') المتاح '+plan.short[0].avail+' '+unitLabel(plan.short[0].rec.unitType)+' لا يكفي، يحتاج '+plan.short[0].need+' — لا يمكن أن تتجاوز الكمية الرصيد المتاح');return false}
 commitStockChange(plan.per);return true;
}
// تعديل سند: صافي الفرق فقط، فالتعديل دون تغيير لا يحرّك الرصيد ولا يُرفض بعد بيع الرصيد
function applyStockNet(type,oldLines,newLines){
 var agg={},order=[];
 function add(l,delta){
   var k=(l.recordId||'')+'|'+(l.groupKey||'')+'|'+(l.unitType||'')+'|'+(l.barcode||'');
   if(!agg[k]){agg[k]={line:l,delta:0};order.push(k)}
   agg[k].delta+=delta;agg[k].line=l;
 }
 (oldLines||[]).forEach(function(l){add(l,-lineDelta(type,l))});
 (newLines||[]).forEach(function(l){add(l,lineDelta(type,l))});
 var changes=order.map(function(k){return agg[k]}).filter(function(x){return Math.abs(x.delta)>1e-9});
 var plan=planStockChange(changes);
 if(plan.missing.length){toast('⚠️ الصنف ('+plan.missing[0].line.name+') لم يعد موجوداً في المخزن');return false}
 if(plan.short.length){toast('⚠️ رصيد ('+plan.short[0].rec.name+') لا يكفي لهذا التعديل، يحتاج '+plan.short[0].need);return false}
 commitStockChange(plan.per);return true;
}
function restoreSupplyPrices(sel){
 var skipped=[];
 sel.forEach(function(d){
   var snap=d._priceSnapshot;if(!snap||!snap.length)return;
   var later=supplyInvoices.some(function(x){return x!==d&&!x.cancelled&&num(x.invoiceNo)>num(d.invoiceNo)&&(x.items||[]).some(function(l){return snap.some(function(g){return g.groupKey===l.groupKey})})});
   if(later){skipped.push(d.invoiceNo);return}
   snap.forEach(function(g){(g.units||[]).forEach(function(u){
     var rec=unitRecords.find(function(r){return r.id===u.id})||unitRecords.find(function(r){return r.groupKey===g.groupKey&&r.unitType===u.unitType});
     if(!rec)return;
     rec.cost=u.cost;rec.sell=u.sell;
     if('costPrice' in rec||u.costPrice!=null)rec.costPrice=u.costPrice;
     if('sellPrice' in rec||u.sellPrice!=null)rec.sellPrice=u.sellPrice;
     if(u.marginLocked===undefined)delete rec.marginLocked;else rec.marginLocked=u.marginLocked;
     if(u.marginPct==null)delete rec.marginPct;else rec.marginPct=u.marginPct;
     if(u.lastMarginPct==null)delete rec.lastMarginPct;else rec.lastMarginPct=u.lastMarginPct;
     rec.supCosts=JSON.parse(JSON.stringify(u.supCosts||[]));
   })});
 });
 if(skipped.length)toast('ℹ️ لم تُستعد أسعار فاتورة التوريد '+skipped.join('، ')+' لأن فاتورة توريد أحدث غيّرت أسعار الصنف بعدها');
}
var DEL_PERM={sale:'sale.bulkDelete',disposal:'disposal.bulkDelete',supply:'supply.bulkDelete',supRet:'supRet.bulkDelete',saleRet:'returns.bulkDelete',exchange:'exchange.bulkDelete',pay:'supplier.bulkDelete'};
// إلغاء سندات مع عكس أثرها كاملاً تلقائياً: تبقى ظاهرة بالأحمر «ملغي»،
// ويعود المخزون وحساب المورد كما لو لم تُعمل، ولا تدخل في المجاميع.
function saleReturnExcess(excludeDocs,newLines){
 if(dbOn()&&typeof dbQuerySync==='function'){
  try{
   var keys={};
   (excludeDocs||[]).forEach(function(d){(d&&d.items||[]).forEach(function(l){
    keys[l.groupKey||('no:'+l.itemNo)]=1})});
   (newLines||[]).forEach(function(l){keys[l.groupKey||('no:'+l.itemNo)]=1});
   var r=dbQuerySync('saleReturnExcess',{
    excludeIds:(excludeDocs||[]).map(function(d){return d&&d.id}).filter(Boolean),
    keys:Object.keys(keys),newLines:newLines||[]});
   return r.bad.map(function(b){return b.name+' (مرتجع فعال '
    +Math.round(b.returned*1000)/1000+' والبيع الفعال بعد العملية '
    +Math.round(b.sold*1000)/1000+')'});
  }catch(e){/* يسقط للمسح المحلي عند تعذر القاعدة */}
 }
 var excl=new Set(excludeDocs||[]);
 var sold={},ret={},names={};
 savedInvoices.forEach(function(d){if(!d||d.cancelled||excl.has(d))return;
  (d.items||[]).forEach(function(l){var k=l.groupKey||('no:'+l.itemNo);sold[k]=(sold[k]||0)+Math.abs(num(l.qty))*(num(l.packFactor||l.factor)||1);names[k]=l.name||l.itemName||k})});
 (newLines||[]).forEach(function(l){var k=l.groupKey||('no:'+l.itemNo);sold[k]=(sold[k]||0)+Math.abs(num(l.qty))*(num(l.packFactor||l.factor)||1);names[k]=l.name||l.itemName||k});
 salesReturns.forEach(function(d){if(!d||d.cancelled)return;
  (d.items||[]).forEach(function(l){var k=l.groupKey||('no:'+l.itemNo);ret[k]=(ret[k]||0)+Math.abs(num(l.qty))*(num(l.packFactor||l.factor)||1);names[k]=l.name||l.itemName||k})});
 var bad=[];
 Object.keys(ret).forEach(function(k){if(ret[k]>(sold[k]||0)+1e-9)bad.push(names[k]+' (مرتجع فعال '+Math.round(ret[k]*1000)/1000+' والبيع الفعال بعد العملية '+Math.round((sold[k]||0)*1000)/1000+')')});
 return bad;
}
function cancelDocsR23(type,sel,bulk){
 sel=sel.filter(function(d){return d&&!d.cancelled});
 if(!sel.length){toast('⚠️ السندات المحددة ملغية أصلاً');return false}
 if(!requirePermAny([DEL_PERM[type],docPerm(type,'del')].filter(Boolean)))return false;
 if(type==='sale'){var _ex=saleReturnExcess(sel,null);
  if(_ex.length){toast('⛔ لا يمكن إلغاء فاتورة البيع: مرتجعات بيع فعالة ستتجاوز البيع الفعال وتخلق مخزوناً وهمياً في: '+_ex.join('، ')+' — ألغِ مرتجع البيع أولاً');return false}}
 if(!confirm('إلغاء '+sel.length+' سند؟ سيبقى ظاهراً بالأحمر مكتوباً عليه «ملغي»، ويُعكس أثره على المخزون وحساب المورد تلقائياً ليعود كل شيء كما لو لم يُعمل السند.'))return false;
 var lines=[];sel.forEach(function(d){lines=lines.concat(d.items||[])});
 if(lines.length&&!applyStock(type,lines,-1))return false;
 if(type==='supply'){sel.forEach(function(d){try{d._cancelPriceSnapshot=supplyPriceSnapshotOf(d)}catch(e){}});restoreSupplyPrices(sel)}
 sel.forEach(function(d){d.cancelled=true;d.cancelledAt=new Date().toISOString()});
 // qa38: التواريخ تُعاد من السندات الفعالة الباقية بعد الإلغاء
 (function(){
   var gks={};sel.forEach(function(d){(d.items||[]).forEach(function(l){if(l.groupKey)gks[l.groupKey]=1})});
   var codes=[];
   if(type==='supply')sel.forEach(function(d){if(d.supplierCode!=null&&
     !codes.includes(String(d.supplierCode)))codes.push(String(d.supplierCode))});
   // السندات صارت ملغية في الذاكرة ولم تُحفظ بعد: تُستبعد من التواريخ
   if(dbApplyDocDates(Object.keys(gks),codes,
     sel.map(function(d){return{collection:DOC_COLLECTION[type],id:d.id}}),[]))return;
   var lastIn={},lastSale={};
   var scan=function(list,bucket,onlyAdd){(list||[]).forEach(function(d){if(d.cancelled)return;
     (d.items||[]).forEach(function(l){if(onlyAdd&&l.mode==='deduct')return;
       var dt=String(d.date||'').slice(0,10);if(dt&&(!bucket[l.groupKey]||dt>bucket[l.groupKey]))bucket[l.groupKey]=dt})})};
   scan(supplyInvoices,lastIn);scan(salesReturns,lastIn);scan(exchangeDocs,lastIn,true);scan(savedInvoices,lastSale);
   unitRecords.forEach(function(u){if(!gks[u.groupKey])return;
     if(lastIn[u.groupKey])u.lastIn=lastIn[u.groupKey];
     if(lastSale[u.groupKey])u.lastSale=lastSale[u.groupKey]});
   if(type==='supply'){
     var codeSet={};codes.forEach(function(c){codeSet[c]=1});
     suppliers.forEach(function(s){if(!codeSet[String(s.code)])return;
       var best='-';supplyInvoices.forEach(function(d){if(!d.cancelled&&String(d.supplierCode)===String(s.code)&&String(d.date||'')>best)best=String(d.date).slice(0,10)});
       s.lastSupplyDate=best});
   }
 })();
 save();return true;
}
function cancelPaymentsR23(sel,bulk){
 sel=sel.filter(function(x){return x&&!x.cancelled});
 if(!sel.length){toast('⚠️ سندات الدفع المحددة ملغية أصلاً');return false}
 if(!requirePermAny(['supplier.bulkDelete','supplier.paymentDelete']))return false;
 if(!confirm('إلغاء '+sel.length+' سند دفع؟ سيبقى ظاهراً بالأحمر مكتوباً عليه «ملغي»، ويعود حساب المورد كما لو لم يُعمل السند.'))return false;
 sel.forEach(function(x){x.cancelled=true;x.cancelledAt=new Date().toISOString()});
 save();return true;
}
window.cancelDocsR23=cancelDocsR23;window.cancelPaymentsR23=cancelPaymentsR23;window.applyStock=applyStock;
window.r23DocDelete=function(type){
 var sel=docSelected(type);if(!sel.length)return;
 if(cancelDocsR23(type,sel)){toast('🚫 تم إلغاء السندات المحددة وعكس أثرها');r23Docs(type)}
};
window.r23DocPrintSel=function(type){
 // qa47: صلاحية واحدة تكفي كالحذف — طباعة المحدد أو طباعة النوع
 if(!requirePermAny([docPerm(type,'print'),docPerm(type,'printCur')].filter(Boolean)))return;
 var sel=docSelected(type);if(!sel.length){toast('⚠️ حدد سنداً واحداً على الأقل للطباعة');return}
 var map={sale:[typeof buildSalesInvoicePrint==='function'?buildSalesInvoicePrint:null,'sales','sale.print'],
  saleRet:[typeof buildReturnPrint==='function'?buildReturnPrint:null,'returns','returns.print'],
  supply:[typeof buildSupplyInvoicePrint==='function'?buildSupplyInvoicePrint:null,'supply','supply.print'],
  supRet:[typeof buildSupplierReturnPrint==='function'?buildSupplierReturnPrint:null,'supplierReturns','supRet.print'],
  exchange:[typeof buildExchangePrint==='function'?buildExchangePrint:null,'exchange','exchange.print'],
  disposal:[typeof buildDisposalPrint==='function'?buildDisposalPrint:null,'disposal','disposal.print']};
 var m=map[type];
 if(m&&m[0]&&typeof printDocsStacked==='function'){printDocsStacked(sel.map(function(d){return m[0](d)}),m[1],sel,null);return}
 sel.forEach(function(d){DOCS[type].print(d)});
};
// ---- سند جديد / تعديل / عرض ----
var draft=null;
var _guardPass=false;
document.addEventListener('click',function(e){
 var btn=e.target.closest&&e.target.closest('#fixedSidebar button');
 if(!btn||_guardPass)return;
 var scr=document.getElementById('r23Screen');if(!scr||!scr.classList.contains('active'))return;
 var pay=document.getElementById('payFormSupNo'),doc=document.getElementById('dfBody');
 var dirty=doc?docDirty():(pay?payDirty():false);
 if(!dirty)return;
 e.preventDefault();e.stopImmediatePropagation();
 r28UnsavedGuard(function(){return doc?r23DocSave():r23PaySave()},function(){
  if(doc)draft._snap=null,draft.mode='view';else payDraft._snap=null;
  _guardPass=true;try{btn.click()}finally{_guardPass=false}});
},true);
function docSnapshot(){return JSON.stringify({s:draft.supplierCode,n:draft.supplierName,l:draft.lines})}
function docDirty(){return draft&&draft.mode!=='view'&&draft._snap!=null&&docSnapshot()!==draft._snap}
window.r28UnsavedGuard=function(saveFn,leaveFn){
 var box=document.getElementById('r23PopBox');
 box.innerHTML='<div class="r23-title">تعديلات لم تُحفظ</div><p style="font-weight:800;text-align:center">عدّلت في السند ولم تحفظ بعد. هل تريد الخروج وعدم تعديل البيانات، أم الحفظ قبل الخروج؟</p><div class="r25-btnbar" style="justify-content:center"><button class="r23-btn" id="r28Leave">الخروج وعدم تعديل البيانات</button><button class="r23-btn" id="r28SaveLeave">الحفظ قبل الخروج</button><button class="r23-btn" id="r28Stay">إلغاء والبقاء في السند</button></div>';
 document.getElementById('r23Pop').classList.add('open');
 var close=function(){document.getElementById('r23Pop').classList.remove('open')};
 document.getElementById('r28Stay').onclick=close;
 document.getElementById('r28Leave').onclick=function(){close();leaveFn()};
 document.getElementById('r28SaveLeave').onclick=function(){close();if(saveFn()===true)leaveFn()};
};
window.r23DocBack=function(){if(docDirty()){r28UnsavedGuard(function(){r23DocSave()},function(){r23Docs(draft.type)});return}r23Docs(draft.type)};
function emptyLine(){return{barcode:'',itemNo:'',name:'',unitType:'',factor:1,cost:0,sell:0,qty:'',groupKey:'',recordId:''}}
window.r23DocNew=function(type){if(!requireDocPerm(type,'add'))return;draft={type:type,mode:'new',doc:null,supplierCode:'',supplierName:'',supplierId:'',lines:[emptyLine()],saved:false};renderDocForm()};
window.r23DocOpen=function(type,mode){
 if(!requireDocPerm(type,mode==='edit'?'edit':'view'))return;
 var sel=docSelected(type);if(sel.length!==1)return;var d=sel[0];
 if(mode==='edit'&&d.cancelled){toast('⚠️ هذا السند ملغي، لا يمكن تعديله');return}
 draft={type:type,mode:mode,doc:d,fromList:mode==='edit',supplierCode:d.supplierCode||'',supplierName:d.supplierName||'',supplierId:d.supplierId||'',
  lines:(d.items||[]).map(function(l){
   // سطور قديمة/مستوردة قد تفتقد groupKey: اربطها بسجل الصنف حتى لا تضيع عند حفظ التعديل
   var rec=null;
   if(!l.groupKey){rec=unitRecords.find(function(u){return (l.barcode&&String(u.barcode)===String(l.barcode))||(String(u.itemNo)===String(l.itemNo)&&u.unitType===(l.unitType||'unit'))})||null}
   var cost=num(l.unitCost!=null?l.unitCost:l.cost);
   if(!cost&&num(l.qty)&&num(l.totalCost))cost=num(l.totalCost)/Math.abs(num(l.qty));
   var sell=num(l.unitSell!=null?l.unitSell:(l.sell!=null?l.sell:l.unitPrice));
   if(!sell&&num(l.qty)&&num(l.totalSell))sell=num(l.totalSell)/Math.abs(num(l.qty));
   return{barcode:l.barcode||(rec?rec.barcode:''),itemNo:l.itemNo||(rec?rec.itemNo:''),name:l.name||l.itemName||(rec?rec.name:''),unitType:l.unitType||(rec?rec.unitType:'unit'),factor:num(l.packFactor||l.factor)||(rec?num(rec.packFactor):1)||1,cost:cost,sell:sell,_origCost:cost,_origSell:sell,_origQty:type==='exchange'?(l.mode==='deduct'?-Math.abs(num(l.qty)):num(l.qty)):num(l.qty),qty:type==='exchange'?(l.mode==='deduct'?-Math.abs(num(l.qty)):num(l.qty)):num(l.qty),groupKey:l.groupKey||(rec?rec.groupKey:''),recordId:l.recordId||(rec?rec.id:'')}}),saved:true};
 if(!draft.lines.length)draft.lines=[emptyLine()];
 renderDocForm();
};
function renderDocForm(){window.draft=draft;document.getElementById('r23Screen').dataset.usScreen=(draft.type==='saleRet'?'returns':draft.type);
 if(draft.type==='supply')draft.lines.forEach(function(l){if(l.groupKey&&l.marginOn===undefined){
  var st=storedMarginState(l);l.storageSell=st.storageSell;l.storageCost=st.storageCost;
  l.marginOn=!!st.locked&&st.pct!=null;l.marginPctStored=st.pct;l.margin=l.marginOn?st.pct:''}});
 var C=DOCS[draft.type];var ro=draft.mode==='view';
 var no=draft.doc?docNo(C.no(draft.doc)):'يظهر بعد الحفظ';
 show('<div class="r23-wrap r26-compact r26-doc"><div class="r23-main"><div class="r23-title">'+dynTitleSpan(DOC_TITLE_KEY[draft.type],C.title)+cancBadge(draft.doc)+'</div>'+(draft.doc&&draft.doc.cancelled?'<div style="text-align:center;color:#fff;background:#dc2626;font-weight:900;font-size:20px;border-radius:8px;padding:4px;margin:6px 0">ملغي — هذا السند ملغي وأثره معكوس، للعرض والطباعة فقط</div>':'')+
 '<div class="r23-bar">'+
 (C.supplier?'<label>رقم المورد</label>'+xw('<input id="dfSupNo" value="'+esc(draft.supplierCode)+'" '+(ro?'readonly':'')+' oninput="r23SupLookup()">')+'<label>اسم المورد</label><span class="r23-xwrap wide"><input id="dfSupName" value="'+esc(draft.supplierName)+'" '+(ro?'readonly':'')+' oninput="r23SupLookup(true)">'+(ro?'':'<button type="button" class="r23-x" tabindex="-1" title="تفريغ" onclick="r23Clear(this)">×</button>')+'</span>':'')
 +'</div><div class="r33-split"><div class="r33-col">'+
 '<div class="r23-bar r33-docno"><label>رقم السند</label><input id="dfDocNo" value="'+esc(no)+'" readonly tabindex="-1"></div>'+
 '<div class="r23-scroll"><table class="r23-table r25-doc-table" data-tbl="docForm_'+draft.type+(draft.type==='sale'?'_v2':'')+'">'+(draft.type==='sale'
   ?SALE_COLS+'<thead><tr><th>الباركود</th><th>رقم الصنف</th><th>اسم الصنف</th><th>الوحدة</th><th>الشد</th><th>سعر البيع</th><th>الكمية</th><th>رصيد الوحدة</th><th>إجمالي بيع الصنف</th><th>'+selAllBox('df-chk','')+' تحديد</th></tr></thead>'
   :(draft.type==='supply'?'<colgroup><col style="width:15%"><col style="width:8%"><col style="width:18.5%"><col style="width:6.5%"><col style="width:4%"><col style="width:7.5%"><col style="width:7.5%"><col style="width:7%"><col style="width:5.5%"><col style="width:7%"><col style="width:7%"><col style="width:5.5%"></colgroup><thead><tr><th>الباركود</th><th>رقم الصنف</th><th>اسم الصنف</th><th>الوحدة</th><th>الشد</th><th>تكلفة الوحدة</th><th>بيع الوحدة</th><th>هامش الربح %</th><th>الكمية</th><th>مجموع التكلفة</th><th>مجموع البيع</th><th>':(draft.type==='disposal'?'<colgroup><col style="width:15%"><col style="width:8.5%"><col style="width:11%"><col style="width:7.5%"><col style="width:6%"><col style="width:11.5%"><col style="width:11.5%"><col style="width:5.5%"><col style="width:9%"><col style="width:9%"><col style="width:5.5%"></colgroup>':'<colgroup><col style="width:16.5%"><col style="width:8.5%"><col style="width:21%"><col style="width:7%"><col style="width:4.5%"><col style="width:8%"><col style="width:8%"><col style="width:6%"><col style="width:7.5%"><col style="width:7.5%"><col style="width:5.5%"></colgroup>')+'<thead><tr><th>الباركود</th><th>رقم الصنف</th><th>اسم الصنف</th><th>الوحدة</th><th>الشد</th><th>تكلفة الوحدة</th><th>بيع الوحدة</th><th>الكمية</th><th>مجموع التكلفة</th><th>مجموع البيع</th><th>')+selAllBox('df-chk','')+' تحديد</th></tr></thead>')
 +'<tbody id="dfBody"></tbody></table></div>'+
 '<div class="r23-tot" id="dfTot"></div></div>'+
 ((draft.type==='sale'||draft.type==='disposal')?'<div class="r33-side" id="dfLinkMsg"></div>':'')+'</div>'+
 '<div class="r25-btnbar">'+(ro?'':'<button class="r23-btn" onclick="r23DocSave()">حفظ</button>'+(draft.fromList?'':'<button class="r23-btn" onclick="r23DocNewBtn()">سند جديد</button>')+'<button class="r23-btn" onclick="draft.lines.push(emptyLine());r23RenderLines()">إضافة</button><button class="r23-btn" onclick="r23DelLines()">حذف</button>')+
 '<button class="r23-btn" onclick="r23DocPrintCurrent()">طباعة</button><button class="r23-btn" onclick="r23DocBack()">رجوع</button></div></div></div>');
 _linkRow=-1;r23RenderLines();if(draft._snap==null||draft.saved)draft._snap=docSnapshot();
 if((draft.type==='sale'||draft.type==='disposal')&&!ro){var fb=document.querySelector('#dfBody input[data-field="barcode"]');if(fb)fb.focus()}
}
var SALE_COLS='<colgroup><col style="width:13%"><col style="width:8%"><col style="width:23.5%"><col style="width:10%"><col style="width:5%"><col style="width:9.5%"><col style="width:8%"><col style="width:8%"><col style="width:8.5%"><col style="width:6.5%"></colgroup>';
function round3(n){return Math.round(n*1000)/1000}
function piecesInStock(gk){return round3(unitRecords.reduce(function(a,r){return r.groupKey===gk?a+num(r.qty)*(num(r.packFactor)||1):a},0))}
// مجموع حبات صنف في سندات فعالة منذ تاريخ
function piecesSince(collection,list,from,gk,skipId){
 var total=0;
 function add(d){if(!d||d.cancelled||(skipId&&d.id===skipId)||String(d.date||'').slice(0,10)<from)return;
  (d.items||[]).forEach(function(x){if(x.groupKey===gk)total+=Math.abs(num(x.qty))*(num(x.packFactor||x.factor)||1)})}
 if(dbOn()){var page=0;while(true){var res=dbQuerySync('queryDocs',{collection:collection,dateFrom:from,page:page,pageSize:500});res.docs.forEach(add);if((page+1)*500>=res.total||!res.docs.length)break;page++}}
 else list.forEach(add);
 return total;
}
// طلب محمد: مرتجع البيع لا يتجاوز المباع خلال 30 يوماً، وخصم التبديل لا يتجاوز الرصيد
function lineLimit(i){
 var l=draft&&draft.lines[i];if(!l||draft.mode==='view'||!l.groupKey||!l.unitType)return'';
 var q=num(l.qty),f=num(l.factor)||1;
 // سطر لم تتغير كميته في سند محفوظ لا يُعاد الحكم عليه
 if(draft.doc&&l._origQty!=null&&q===num(l._origQty))return'';
 if(draft.type==='saleRet'&&q>0){
  var base=new Date((draft.doc&&draft.doc.date?draft.doc.date:(typeof localDateStr==='function'?localDateStr():new Date().toISOString().slice(0,10)))+'T12:00:00');
  base.setDate(base.getDate()-30);var from=base.toISOString().slice(0,10);
  var key=l.groupKey+'|'+from;draft._sold=draft._sold||{};
  if(draft._sold[key]==null)draft._sold[key]=piecesSince('savedInvoices',savedInvoices,from,l.groupKey,null)-piecesSince('salesReturns',salesReturns,from,l.groupKey,draft.doc&&draft.doc.id);
  var others=draft.lines.reduce(function(a,x,j){return j!==i&&x.groupKey===l.groupKey?a+Math.max(0,num(x.qty))*(num(x.factor)||1):a},0);
  var left=Math.max(0,draft._sold[key]-others);
  if(q*f>left+1e-9)return'⛔ كمية ('+l.name+') أكبر من المباع خلال 30 يوماً: المسموح '+round3(left/f)+' '+unitLabel(l.unitType)+' — عدّل الكمية أو احذف الصنف';
 }
 if(draft.type==='exchange'&&q<0){
  var have=piecesInStock(l.groupKey)/f;
  if(draft.doc)(draft.doc.items||[]).forEach(function(x){if(x.mode==='deduct'&&x.groupKey===l.groupKey&&x.unitType===l.unitType)have+=Math.abs(num(x.qty));else if(x.mode!=='deduct'&&x.groupKey===l.groupKey&&x.unitType===l.unitType)have-=Math.abs(num(x.qty))});
  if(-q>have+1e-9)return'⛔ كمية ('+l.name+') أكبر من رصيد المخزون: المتاح '+round3(Math.max(0,have))+' '+unitLabel(l.unitType)+' — عدّل الكمية أو احذف الصنف';
 }
 return'';
}
var _lastDown=null;
document.addEventListener('mousedown',function(e){_lastDown=e.target},true);
document.addEventListener('keydown',function(e){
 _lastDown=null;
 var el=e.target;
 if((e.key!=='Enter'&&e.key!=='Tab')||!el||!el.matches||!el.matches('#dfBody input[data-field="qty"]'))return;
 var msg=lineLimit(+el.dataset.row);
 if(msg){e.preventDefault();e.stopImmediatePropagation();if(el.select)el.select();toast(msg)}
},true);
document.addEventListener('focusout',function(e){
 var el=e.target;
 if(!el||!el.matches||!el.matches('#dfBody input[data-field="qty"]'))return;
 var i=+el.dataset.row,down=_lastDown;
 _lastDown=null;
 setTimeout(function(){
  if(!el.isConnected||!draft||!document.getElementById('dfBody'))return;
  var msg=lineLimit(i);if(!msg)return;
  // المسموح: حذف الصنف أو تفريغ الخلية أو الخروج من السند
  // الاستثناء للنقر بالفأرة/اللمس فقط: مفتاح Tab لا يُخرج المؤشر من الخلية
  var t=down,b=t&&t.closest?t.closest('button,input[type=checkbox],#fixedSidebar'):null;
  if(b&&(b.type==='checkbox'||b.id==='fixedSidebar'||/^(×|حذف|رجوع|سند جديد)$/.test((b.textContent||'').trim())))return;
  if(document.activeElement===el)return;
  el.focus();if(el.select)el.select();toast(msg);
 },0);
},true);
function totalsHtml(){
 var tc=draft.lines.reduce(function(a,l){return a+lineTotals(l).cost},0);
 var ts=draft.lines.reduce(function(a,l){return a+lineTotals(l).sell},0);
 var tq=draft.lines.reduce(function(a,l){return a+num(l.qty)},0);
 if(draft.type==='sale')return '<table class="r25-doc-table" data-tbl="docForm_sale_v2">' + SALE_COLS + '<tr><td colspan="6">المجموع</td><td>'+esc(Math.round(tq*1000)/1000)+'</td><td></td><td>'+money(ts)+'</td><td></td></tr></table>';
 if(draft.type==='supply')return '<table class="r25-doc-table" data-tbl="docForm_'+draft.type+'">' + '<tr><td colspan="8">المجموع</td><td>'+esc(Math.round(tq*1000)/1000)+'</td><td>'+money(tc)+'</td><td>'+money(ts)+'</td><td></td></tr></table>';
 return '<table class="r25-doc-table" data-tbl="docForm_'+draft.type+'">' + (draft.type==='disposal'?'<colgroup><col style="width:15%"><col style="width:8.5%"><col style="width:11%"><col style="width:7.5%"><col style="width:6%"><col style="width:11.5%"><col style="width:11.5%"><col style="width:5.5%"><col style="width:9%"><col style="width:9%"><col style="width:5.5%"></colgroup>':'<colgroup><col style="width:16.5%"><col style="width:8.5%"><col style="width:21%"><col style="width:7%"><col style="width:4.5%"><col style="width:8%"><col style="width:8%"><col style="width:6%"><col style="width:7.5%"><col style="width:7.5%"><col style="width:5.5%"></colgroup>')+'<tr><td colspan="7">المجموع</td><td>'+esc(Math.round(tq*1000)/1000)+'</td><td>'+money(tc)+'</td><td>'+money(ts)+'</td><td></td></tr></table>';
}
window.draft=null;Object.defineProperty(window,'draft',{get:function(){return draft},set:function(v){draft=v}});
window.emptyLine=emptyLine;
window.r23SupLookup=function(byName){
 var noEl=document.getElementById('dfSupNo'),nameEl=document.getElementById('dfSupName');
 var prevCode=draft.supplierCode;
 var s=suppliers.find(function(x){return byName?match(x.name,nameEl.value.trim())&&nameEl.value.trim():String(x.code)===noEl.value.trim()});
 if(s){draft.supplierId=s.id;draft.supplierCode=s.code;draft.supplierName=s.name;noEl.value=s.code;nameEl.value=s.name}
 else{draft.supplierId='';draft.supplierCode=noEl.value.trim();draft.supplierName=nameEl.value.trim()}
 // qa45: تغيير المورد بعد اختيار الصنف يحدّث الأسعار من سجل المورد الجديد
 // (توريد ومرتجع مورد)، فلا يبقى سعر مورد آخر في المسودة
 if(s&&(draft.type==='supRet'||draft.type==='supply')&&String(prevCode)!==String(draft.supplierCode)){
  if(applySupplierPricesToLines()&&document.getElementById('dfBody'))r23RenderLines();
 }
};
function lineTotals(l){return{cost:num(l.cost)*num(l.qty),sell:num(l.sell)*num(l.qty)}}
var _renderLinesToken=0;
window.r23RenderLines=function(){
 var ro=draft.mode==='view';
 _unitsByGroup=unitsByGroup();
 var _token=++_renderLinesToken;
 var pick=function(i,field,val){
  return '<td><span class="r23-xwrap'+(ro?'':' has-arrow')+'"><input data-field="'+field+'" data-row="'+i+'" value="'+esc(val)+'" '+(ro?'readonly':'')+' oninput="r23LineInput('+i+',\''+field+'\',this.value);'+(field==='barcode'?'r23BarcodeTyped('+i+',this)':'')+'" onchange="r23LineResolve('+i+',this)">'+
   (ro?'':'<button type="button" class="r23-arrow" tabindex="-1" title="اختيار صنف" onclick="r23ItemPicker('+i+')">▾</button><button type="button" class="r23-x" tabindex="-1" title="تفريغ" onclick="r23Clear(this)">×</button>')+'</span></td>';
 };
 var _rowHtml=draft.lines.map(function(l,i){
  var t=lineTotals(l);
  var cell=function(field,val){return '<td>'+(ro?'<input data-field="'+field+'" data-row="'+i+'" value="'+esc(val)+'" readonly>':xw('<input data-field="'+field+'" data-row="'+i+'" value="'+esc(val)+'" oninput="r23LineInput('+i+',\''+field+'\',this.value)"'+((field==='cost'||field==='sell')?' onchange="r23PriceChange('+i+',\''+field+'\',this)"':'')+'>'))+'</td>'};
  var nameCell='<td><span class="r23-xwrap'+(ro?'':' has-arrow')+'"><textarea rows="1" '+(ro?'readonly':'')+' oninput="r23LineInput('+i+',\'name\',this.value)" onchange="r23LineResolve('+i+',this)">'+esc(l.name)+'</textarea>'+
   (ro?'':'<button type="button" class="r23-arrow" tabindex="-1" title="اختيار صنف" onclick="r23ItemPicker('+i+')">▾</button><button type="button" class="r23-x" tabindex="-1" title="تفريغ" onclick="r23Clear(this)">×</button>')+'</span></td>';
  if(draft.type==='sale'){
   var _lx=ro?'':'<button type="button" class="r23-x" tabindex="-1" title="تفريغ السطر" onclick="r23ClearLine('+i+')">×</button>';
   var saleName='<td><span class="r23-xwrap"><textarea rows="1" readonly tabindex="-1">'+esc(l.name)+'</textarea>'+_lx+'</span></td>';
   return '<tr>'+pick(i,'barcode',l.barcode)+pick(i,'itemNo',l.itemNo)+saleName+
   '<td><span class="r23-xwrap"><select '+(ro?'disabled':'')+' onchange="r23UnitChange('+i+',this.value)">'+unitOptionsForLine(l)+'</select>'+_lx+'</span></td>'+
   '<td><input class="r33-mini" value="'+esc(l.groupKey?l.factor:'')+'" readonly tabindex="-1" title="شد الوحدة"></td>'+
   '<td><span class="r23-xwrap"><input data-field="sell" data-row="'+i+'" value="'+esc(l.groupKey?money(l.sell):'')+'" readonly tabindex="-1" title="سعر البيع من التخزين" onclick="toast(\'ℹ️ سعر البيع يأتي من التخزين ولا يُعدَّل من فاتورة البيع؛ غيّره من شاشة التخزين أو تعريف الأصناف\')">'+_lx+'</span></td>'+
   cell('qty',l.qty)+
   '<td><input class="r33-mini" value="'+esc(l.groupKey?Math.floor(piecesInStock(l.groupKey)/(num(l.factor)||1)+1e-6):'')+'" readonly tabindex="-1" title="رصيد الصنف كاملاً محسوباً بالوحدة المختارة"></td>'+
   '<td>'+money(t.sell)+'</td>'+
   '<td><input type="checkbox" class="df-chk" data-i="'+i+'" onclick="r23SyncSelAll(\'df-chk\')"></td></tr>';
  }
  var _lx2=ro?'':'<button type="button" class="r23-x" tabindex="-1" title="تفريغ السطر" onclick="r23ClearLine('+i+')">×</button>';
  var _dispPrice=function(field,val){return '<td><span class="r23-xwrap"><input data-field="'+field+'" data-row="'+i+'" value="'+esc(l.groupKey?money(val):'')+'" readonly tabindex="-1" title="السعر من التخزين لقيمة الإتلاف فقط ولا يدخل أي حساب">'+_lx2+'</span></td>'};
  return '<tr>'+pick(i,'barcode',l.barcode)+pick(i,'itemNo',l.itemNo)+nameCell+
  '<td><span class="r23-xwrap"><select '+(ro?'disabled':'')+' onchange="r23UnitChange('+i+',this.value)">'+unitOptionsForLine(l)+'</select>'+_lx2+'</span></td>'+
  '<td><span class="r23-xwrap"><input value="'+esc(l.factor)+'" readonly tabindex="-1">'+_lx2+'</span></td>'+
  (draft.type==='disposal'?_dispPrice('cost',l.cost):cell('cost',l.cost))+(draft.type==='supply'
   ?'<td>'+xw('<input data-field="sell" data-row="'+i+'" value="'+esc(l.sell)+'" '+(ro||l.marginOn?'readonly':'')+' oninput="r23LineInput('+i+',\'sell\',this.value)" onchange="r23PriceChange('+i+',\'sell\',this)">')+'</td>'
    +'<td><span class="df-margin-wrap"><input type="checkbox" class="df-margin-chk" data-row="'+i+'" '+(l.marginOn?'checked':'')+' '+(ro?'disabled':'')+' title="هامش الربح" onchange="r32MarginToggle('+i+',this)">'+xw('<input data-field="margin" data-row="'+i+'" value="'+esc(l.marginOn?l.marginPctStored:'')+'" readonly tabindex="-1" title="النسبة تُغيّر من تعريف الأصناف وشاشة التخزين فقط">')+'</span></td>'
   :(draft.type==='disposal'?_dispPrice('sell',l.sell):cell('sell',l.sell)))+cell('qty',l.qty)+
  '<td>'+money(t.cost)+'</td><td>'+money(t.sell)+'</td>'+
  '<td><input type="checkbox" class="df-chk" data-i="'+i+'" onclick="r23SyncSelAll(\'df-chk\')"></td></tr>';
 });
 // qa38: سند كبير (300 سطر) يُرسم على دفعات بين الإطارات فلا تتجمد الواجهة
 var _body=document.getElementById('dfBody');
 if(_rowHtml.length<=80){_body.innerHTML=_rowHtml.join('')}
 else{
  var _idx=60;
  _body.innerHTML=_rowHtml.slice(0,_idx).join('');
  var _step=function(){
   if(_token!==_renderLinesToken||!document.getElementById('dfBody'))return;
   var b=document.getElementById('dfBody');
   b.insertAdjacentHTML('beforeend',_rowHtml.slice(_idx,_idx+60).join(''));
   _idx+=60;
   if(_idx<_rowHtml.length)requestAnimationFrame(_step);
   else{r23SyncSelAll('df-chk');if(typeof fitSixRows==='function')fitSixRows()}
  };
  requestAnimationFrame(_step);
 }
 document.getElementById('dfTot').innerHTML=totalsHtml();r23SyncSelAll('df-chk');
 // qa55 (طلب محمد 15:18): جدول الموردين المرتبطين في البيع والإتلاف فقط،
 // يظهر عند اختيار صنف له مورد مربوط واحد على الأقل، وبلا صنف لا مساحة له
 showLinkedSups();
 if(typeof fitSixRows==='function')requestAnimationFrame(fitSixRows);
};
var _unitsByGroup=null;
function unitsByGroup(){
 // qa38: خريطة وحدات تُبنى مرة واحدة لكل رسم بدل items() الكاملة لكل سطر
 var m={};unitRecords.forEach(function(r){(m[r.groupKey]=m[r.groupKey]||[]).push({key:r.unitType,label:unitLabel(r.unitType)})});
 return m;
}
function unitOptionsForLine(l){
 var units=(_unitsByGroup&&_unitsByGroup[l.groupKey])||[];
 if(!units.length)return '<option value="'+esc(l.unitType)+'">'+esc(unitLabel(l.unitType)||'اختر الوحدة')+'</option>';
 return units.map(function(u){return '<option value="'+esc(u.key)+'"'+(u.key===l.unitType?' selected':'')+'>'+esc(u.label||unitLabel(u.key))+'</option>'}).join('');
}

// طلب محمد: نفس الصنف في نفس السند بوحدات مختلفة — عند تغيير سعر تكلفة
// أو بيع أي وحدة يُحذَّر المستخدم ويؤخذ رأيه: تعديل باقي الوحدات حسب شدها،
// أو بقاء السعر كما كتبه في هذه الوحدة فقط دون انتقال منها حتى يعيد سعرها
// الصحيح أو يوافق على التعديل، أو حذف الوحدة من السند.
var _priceWarn=null;
function sameItemOtherLines(l){
 return draft.lines.map(function(x,j){return{x:x,j:j}}).filter(function(o){
  return o.x!==l&&num(o.x.factor)>0&&((l.groupKey&&o.x.groupKey===l.groupKey)||
   (!l.groupKey&&l.itemNo!==''&&String(o.x.itemNo)===String(l.itemNo)))});
}
function correctPriceFor(i,field){
 var l=draft.lines[i];if(!l||!(num(l.factor)>0))return null;
 var others=sameItemOtherLines(l).filter(function(o){return o.x[field]!==''&&o.x[field]!=null});
 if(!others.length)return null;
 var o=others[0];
 return Math.round(num(o.x[field])*num(l.factor)/num(o.x.factor)*1000)/1000;
}
function priceConflictAt(i,field){
 var l=draft.lines[i];if(!l||draft.mode==='view')return null;
 if(l[field]===''||l[field]==null)return null;
 var correct=correctPriceFor(i,field);
 if(correct==null||Math.abs(num(l[field])-correct)<=0.0015)return null;
 return correct;
}
function propagatePriceToOthers(i,field){
 var l=draft.lines[i];
 sameItemOtherLines(l).forEach(function(o){
  var x=o.x,j=o.j,ratio=num(x.factor)/num(l.factor);
  var fields=[field];
  if(draft.type==='supply'&&field==='cost'&&l.marginOn)fields.push('sell');
  fields.forEach(function(f){
   if(f==='sell'&&draft.type==='supply'&&x.marginOn&&field==='sell')return;
   x[f]=Math.round(num(l[f])*ratio*1000)/1000;
   var inp=document.querySelector('#dfBody input[data-field="'+f+'"][data-row="'+j+'"]');
   if(inp)inp.value=x[f];
  });
  if(draft.type==='supply'&&field==='cost'&&x.marginOn&&x.marginPctStored!=null){
   x.sell=Math.round(num(x.cost)*(1+x.marginPctStored/100)*1000)/1000;
   var si=document.querySelector('#dfBody input[data-field="sell"][data-row="'+j+'"]');
   if(si)si.value=x.sell;
  }
  var trx=document.querySelectorAll('#dfBody tr')[j];
  if(trx&&draft.type!=='sale'){var tx=lineTotals(x);var ox=draft.type==='supply'?1:0;
   if(trx.children[8+ox])trx.children[8+ox].textContent=money(tx.cost);
   if(trx.children[9+ox])trx.children[9+ox].textContent=money(tx.sell);}
 });
 var tot=document.getElementById('dfTot');if(tot)tot.innerHTML=totalsHtml();
}
function focusPriceCell(i,field){
 var el=document.querySelector('#dfBody input[data-field="'+field+'"][data-row="'+i+'"]');
 if(el){el.focus();if(el.select)el.select()}
}
function showPriceWarn(i,field){
 var l=draft.lines[i],correct=priceConflictAt(i,field);
 if(correct==null)return false;
 _priceWarn={i:i,field:field};
 var pop=document.getElementById('r23Pop'),box=document.getElementById('r23PopBox');
 box.style.width='min(640px,94vw)';
 var label=field==='cost'?'سعر التكلفة':'سعر البيع';
 var others=sameItemOtherLines(l).map(function(o){
  return esc(unitLabel(o.x.unitType)||o.x.unitType)+' (شد '+esc(o.x.factor)+')'}).join('، ');
 box.innerHTML='<div class="r23-title">⚠️ تنبيه تغيير سعر</div>'
  +'<div style="white-space:pre-line;margin-bottom:12px">الصنف «'+esc(l.name)+'» موجود في نفس السند بوحدة أخرى: '+others+'.\n'
  +'كتبت '+label+' لوحدة «'+esc(unitLabel(l.unitType)||l.unitType)+'» = '+esc(money(l[field]))
  +'، والسعر الصحيح حسب شد باقي الوحدات = '+esc(money(correct))+'.\n'
  +'هل يتم تعديل باقي وحدات الصنف في السند حسب شدها؟\n'
  +'إذا اخترت بقاء السعر كما كتبته في هذه الوحدة فقط، فلن تنتقل من هذه الخلية حتى تعيد سعرها الصحيح أو توافق على تعديل باقي الوحدات أو تحذف الوحدة.</div>'
  +'<div class="r23-bar" style="flex-wrap:wrap">'
  +'<button class="r23-btn" id="pwApprove" onclick="r23PriceWarnChoice(\'approve\')">نعم، عدّل باقي الوحدات حسب الشد</button>'
  +'<button class="r23-btn" id="pwKeep" onclick="r23PriceWarnChoice(\'keep\')">لا، يبقى السعر كما كتبته في هذه الوحدة فقط</button>'
  +'<button class="r23-btn" id="pwDelete" onclick="r23PriceWarnChoice(\'delete\')">حذف الوحدة من السند</button>'
  +'</div>';
 pop.classList.add('open');
 var b=document.getElementById('pwKeep');if(b)b.focus();
 return true;
}
window.r23PriceWarnChoice=function(choice){
 if(!_priceWarn)return;
 var i=_priceWarn.i,field=_priceWarn.field,l=draft.lines[i];
 _priceWarn=null;
 document.getElementById('r23Pop').classList.remove('open');
 document.getElementById('r23PopBox').style.width='';
 if(!l)return;
 if(choice==='approve'){
  delete l._priceConflict;draft.saved=false;
  propagatePriceToOthers(i,field);
  toast('✅ تم تعديل باقي وحدات الصنف في السند حسب شدها');
  focusPriceCell(i,field);
 }else if(choice==='delete'){
  draft.lines.splice(i,1);
  if(!draft.lines.length)draft.lines=[emptyLine()];
  draft.saved=false;r23RenderLines();
  toast('🗑️ حُذفت الوحدة من السند');
 }else{ // keep: يبقى السعر كما كتبه ولا ينتقل من الخلية
  l._priceConflict={field:field};
  focusPriceCell(i,field);
 }
};
window.r23PriceChange=function(i,field,el){
 if(!draft||draft.mode==='view')return;
 var l=draft.lines[i];if(!l)return;
 if(priceConflictAt(i,field)==null){if(l._priceConflict&&l._priceConflict.field===field)delete l._priceConflict;return}
 showPriceWarn(i,field);
};
// حارس الانتقال (Enter/Tab/نقر): لا انتقال من خلية سعر متعارض قبل الحسم
window.r23PriceLeaveGuard=function(el){
 if(!draft||draft.mode==='view'||!el||!el.dataset)return false;
 var field=el.dataset.field;
 if(field!=='cost'&&field!=='sell')return false;
 var i=+el.dataset.row,l=draft.lines[i];if(!l)return false;
 if(priceConflictAt(i,field)==null){
  if(l._priceConflict&&l._priceConflict.field===field)delete l._priceConflict;
  return false;
 }
 if(!_priceWarn)showPriceWarn(i,field);
 return true;
};
document.addEventListener('focusout',function(e){
 var t=e.target;
 if(!t||!t.dataset||(t.dataset.field!=='cost'&&t.dataset.field!=='sell'))return;
 if(!t.closest||!t.closest('#dfBody'))return;
 if(_priceWarn)return;
 var i=+t.dataset.row,field=t.dataset.field;
 if(!draft||!draft.lines[i]||!draft.lines[i]._priceConflict)return;
 if(priceConflictAt(i,field)==null)return;
 // حاول الانتقال وسعره ما زال متعارضاً: يعود للخلية ويظهر التحذير من جديد
 setTimeout(function(){if(!_priceWarn&&priceConflictAt(i,field)!=null){focusPriceCell(i,field);showPriceWarn(i,field)}},0);
},true);
function docSupplierOk(){
 if(!DOCS[draft.type].supplier||draft.mode==='view')return true;
 var code=String(draft.supplierCode||'').trim();
 return !!code&&suppliers.some(function(x){return String(x.code)===code});
}
function warnNoSupplier(){toast('⚠️ لم تحدد رقم المورد ولا اسمه — حدد المورد أولاً ثم أدخل الأصناف')}
window.r23LineInput=function(i,field,val){
 var l=draft.lines[i];
 if((field==='barcode'||field==='itemNo'||field==='name')&&String(val||'')!==''&&!docSupplierOk()){
  warnNoSupplier();l[field]='';
  var _x=document.querySelector('#dfBody [data-field="'+field+'"][data-row="'+i+'"]');
  if(!_x&&field==='name'){var _tr=document.querySelectorAll('#dfBody tr')[i];_x=_tr&&_tr.querySelector('textarea')}
  if(_x)_x.value='';
  return;
 }
 // qa63 (قاعدة محمد 05:39): إذا مُسح رقم الصنف في أي نوع سندات تُمسح
 // بيانات الصنف كاملة بالباركود (الاسم والوحدة والأسعار والكمية والربط)،
 // وعلى المستخدم إدخال الصنف من جديد — لا يبقى باركود/اسم يعيد ملء السطر
 // عند مغادرة الخلية. كل الأنواع الستة تشترك في هذا النموذج.
 if(field==='itemNo'&&String(val==null?'':val).trim()===''&&draft.mode!=='view'&&
    (l.groupKey||l.barcode||l.name||l.recordId||l.unitType)){
  draft.lines[i]=emptyLine();draft.saved=false;r23RenderLines();
  var _noEl=document.querySelector('#dfBody input[data-field="itemNo"][data-row="'+i+'"]');
  if(_noEl)_noEl.focus();
  return;
 }
 if(draft.type==='supply'&&field==='margin'){toast('⚠️ نسبة هامش الربح لا تُغيّر من فاتورة التوريد؛ تُغيّر من تعريف الأصناف أو شاشة التخزين فقط');return}
 if(draft.type==='supply'&&field==='sell'&&l.marginOn){toast('⚠️ سعر البيع مقفل بمربع هامش الربح ولم يتغير؛ أزل تحديد المربع أولاً إن أردت تعديله');var _se=document.querySelector('#dfBody input[data-field="sell"][data-row="'+i+'"]');if(_se)_se.value=l.sell;return}
 if((field==='cost'||field==='sell')&&val!==''&&num(val)<0)toast('⚠️ '+(field==='cost'?'سعر التكلفة':'سعر البيع')+' لا يكون سالباً، ولن يُحفظ السند بهذه القيمة');
 if(field==='cost'||field==='sell'||field==='qty'||field==='margin'){
  if(val!==''&&typeof strictNumValue==='function'&&strictNumValue(val)===null){
   l[field]=val;l._badNum=l._badNum||{};l._badNum[field]=val;
   toast('⚠️ قيمة غير صالحة في الخلية ('+val+') — اكتب رقماً فقط، والفاصلة العشرية مسموحة مثل 12,5');
  }else{l[field]=val===''?'' :num(val);if(l._badNum)delete l._badNum[field]}
  if(field==='qty'){var _lm2=lineLimit(i);var _qe=document.querySelector('#dfBody input[data-field="qty"][data-row="'+i+'"]');if(_qe)_qe.classList.toggle('r33-bad',!!_lm2);if(_lm2)toast(_lm2)}
 }else l[field]=val;
 draft.saved=false;
 if(draft.type==='supply'&&field==='cost'&&l.marginOn&&l.marginPctStored!=null){
  l.sell=Math.round(num(l.cost)*(1+l.marginPctStored/100)*1000)/1000;
  var se2=document.querySelector('#dfBody input[data-field="sell"][data-row="'+i+'"]');if(se2)se2.value=l.sell;
  if(marginLow(l)&&!l._lowWarned){l._lowWarned=true;warnMarginLow(l)}
  if(!marginLow(l))l._lowWarned=false;
 }
 if(field==='cost'||field==='sell'||field==='qty'||field==='margin'){var t=lineTotals(draft.lines[i]);
  var tr=document.querySelectorAll('#dfBody tr')[i];if(tr){if(draft.type==='sale')tr.children[8].textContent=money(t.sell);else{var o=draft.type==='supply'?1:0;tr.children[8+o].textContent=money(t.cost);tr.children[9+o].textContent=money(t.sell)}}
  var tc=draft.lines.reduce(function(a,l){return a+lineTotals(l).cost},0),ts=draft.lines.reduce(function(a,l){return a+lineTotals(l).sell},0),tq=draft.lines.reduce(function(a,l){return a+num(l.qty)},0);
  document.getElementById('dfTot').innerHTML=totalsHtml();}
};
function supplierItems(){
 var all=items();
 if(!DOCS[draft.type].supplier||!draft.supplierCode)return all;
 return all.filter(function(it){return supOf(it).some(function(s){return String(s.code)===String(draft.supplierCode)})});
}
function focusNextAfterBarcode(i){
 var field=(draft.type==='sale'||draft.type==='disposal')?'qty':'itemNo';
 var el=document.querySelector('#dfBody input[data-field="'+field+'"][data-row="'+i+'"]');
 if(el){el.focus();if(el.select)el.select()}
}
function exactBarcodeItem(code){
 var pool=supplierItems();
 for(var a=0;a<pool.length;a++){var it=pool[a];
  for(var b=0;b<it.units.length;b++){var u=it.units[b];
   var codes=(u.barcodes&&u.barcodes.length?u.barcodes:[u.barcode]).map(String);
   if(codes.includes(String(code).trim()))return{it:it,unitKey:u.key};
  }}
 return null;
}
window.r23BarcodeTyped=function(i,el){
 var now=Date.now();
 el._scanTimes=(el._scanTimes||[]).filter(function(t){return now-t<600});
 el._scanTimes.push(now);
 var code=el.value.trim();if(!code)return;
 var hit=exactBarcodeItem(code);if(!hit)return;
 var times=el._scanTimes;
 var rapid=times.length>=4&&(times[times.length-1]-times[0])<450;
 if(fillLine(i,hit.it,hit.unitKey)===false)return;
 if(rapid){focusNextAfterBarcode(i)}
 else{var bc=document.querySelector('#dfBody input[data-field="barcode"][data-row="'+i+'"]');
  if(bc){bc.focus();try{bc.setSelectionRange(bc.value.length,bc.value.length)}catch(e){}}}
};
window.r23BarcodeEnter=function(i,el){
 // qa49: باركود فارغ بعد أسطر مكتوبة = Enter أخير يحفظ السند؛ وإن لا أسطر
 // أو بيانات ناقصة فحفظ السند نفسه يعطي الرسالة الواضحة ويركز موضع النقص
 if(!el.value.trim()){r23DocSave();return true}
 var hit=exactBarcodeItem(el.value.trim());
 if(!hit){el.dataset.mlEnterHandled=String(el.value);toast('⚠️ الباركود غير صحيح أو الصنف غير موجود');el.focus();return false}
 if(fillLine(i,hit.it,hit.unitKey)===false)return false;
 focusNextAfterBarcode(i);return true;
};
window.r23ItemNoEnter=function(i,el){
 // qa53 (طلب محمد): إدخال رقم صنف في البيع/الإتلاف وEnter يختار الصنف
 // كالباركود تماماً ثم ينتقل للكمية الفارغة؛ الفارغ/الخاطئ لا يغيّر شيئاً
 var v=String(el.value||'').trim();
 if(!v){var q0=document.querySelector('#dfBody input[data-field="qty"][data-row="'+i+'"]');if(q0)q0.focus();return false}
 var it=supplierItems().find(function(x){return String(x.itemNo)===v});
 if(!it){el.dataset.mlEnterHandled=String(el.value);toast('⚠️ رقم الصنف غير صحيح أو الصنف غير موجود');el.focus();if(el.select)el.select();return false}
 if(fillLine(i,it)===false)return false;
 focusNextAfterBarcode(i);return true;
};
window.r23LineResolve=function(i,el){
 // qa53: change متأخر من حقل غادر الشاشة (قيمة خاطئة في سند سابق) لا
 // يُعالج في السند الحالي ولا يطلق رسالته فيه
 if(el&&!el.isConnected)return;
 if(el&&el.dataset&&el.dataset.mlEnterHandled===String(el.value))return;
 var l=draft.lines[i];if(!l)return;var pool=supplierItems();
 var it=pool.find(function(x){return (l.itemNo&&String(x.itemNo)===String(l.itemNo).trim())||(l.barcode&&x.units.some(function(u){return (u.barcodes||[u.barcode]).map(String).includes(String(l.barcode).trim())}))||(l.name&&match(x.name,l.name))});
 if(!it){if(l.itemNo||l.barcode||l.name)toast('⚠️ الصنف غير موجود عند هذا المورد');return}
 fillLine(i,it);
};
function recsOf(gk){return unitRecords.filter(function(x){return x.groupKey===gk})}
function storedMarginState(l){
 var recs=recsOf(l.groupKey);
 var locked=false,pct=null;
 for(var i=0;i<recs.length;i++){if(typeof recs[i].marginLocked==='boolean'){locked=recs[i].marginLocked;break}}
 for(var j=0;j<recs.length;j++){var v=recs[j].lastMarginPct!=null?recs[j].lastMarginPct:recs[j].marginPct;
  if(v!=null&&isFinite(parseFloat(v))){pct=parseFloat(v);if(!recs.some(function(r){return typeof r.marginLocked==='boolean'}))locked=true;break}}
 var rec=recs.find(function(x){return x.unitType===l.unitType})||recs[0]||{};
 var out={locked:locked,pct:pct,storageSell:num(rec.sellPrice!=null?rec.sellPrice:rec.sell),storageCost:num(rec.costPrice!=null?rec.costPrice:rec.cost)};
 // qa47: في سند توريد بمورد مختار، الهامش وسعرا التخزين من سجل ذلك المورد
 if(draft&&draft.type==='supply'&&draft.supplierCode){
  var sp=supPriceForLine(l,draft.supplierCode);
  if(sp&&(sp.cost>0||sp.sell>0)){
   if(sp.marginPct!=null)out.pct=sp.marginPct;
   if(sp.sell>0)out.storageSell=sp.sell;
   if(sp.cost>0)out.storageCost=sp.cost;
  }
 }
 return out;
}
function stampMargin(l,on,pct,supplierCode){
 // qa43: إلغاء التعليم يفتح سعر البيع فقط ولا يمحو النسبة من البيانات —
 // تبقى lastMarginPct (ونسبة المورد) حتى يستعيدها إعادة التعليم كما هي.
 recsOf(l.groupKey).forEach(function(r){
  r.marginLocked=!!on;
  if(pct!=null&&isFinite(pct)){r.marginPct=Math.round(pct*100)/100;r.lastMarginPct=Math.round(pct*100)/100}
  else if(r.lastMarginPct==null&&r.marginPct!=null&&isFinite(parseFloat(r.marginPct)))r.lastMarginPct=Math.round(parseFloat(r.marginPct)*100)/100;
  (r.supCosts||[]).forEach(function(e){
    if(supplierCode&&String(e.code)!==String(supplierCode))return;
    if(pct!=null&&isFinite(pct))e.marginPct=Math.round(pct*100)/100});
 });
}
function marginLow(l){return draft&&draft.type==='supply'&&l&&l.marginOn&&l.storageSell>0&&num(l.sell)<num(l.storageSell)-0.0005}
function warnMarginLow(l){toast('⚠️ سعر بيع ('+(l.name||'')+') '+money(l.sell)+' أقل من سعر البيع المسجل في التخزين '+money(l.storageSell)+' — أزل تحديد مربع هامش الربح ليُوضع سعر التخزين ويتاح تعديله')}
window.r32MarginToggle=function(i,box){
 var l=draft.lines[i];if(!l||!l.groupKey){box.checked=false;toast('⚠️ اختر الصنف أولاً');return}
 if(box.checked){
  var _spT=supPriceForLine(l,draft.supplierCode);
  var pct=(_spT&&_spT.marginPct!=null)?_spT.marginPct:(l.marginPctStored!=null?l.marginPctStored:storedMarginState(l).pct);
  if(pct==null||!isFinite(pct)){box.checked=false;toast('⚠️ لا توجد نسبة هامش ربح لهذا الصنف في تعريف الأصناف أو التخزين — النسبة تُكتب وتُغيّر من هناك فقط');return}
  l.marginOn=true;l.marginPctStored=pct;l.margin=pct;
  l.sell=Math.round(num(l.cost)*(1+pct/100)*1000)/1000;
  // مسودة فقط: لا تعديل ولا حفظ في البيانات قبل حفظ السند (الحفظ يختم الهامش في r23DocSave)
  if(marginLow(l))warnMarginLow(l);
 }else{
  l.marginOn=false;l.margin='';
  var st=storedMarginState(l);l.storageSell=st.storageSell;
  l.sell=st.storageSell; // سعر البيع المسجل في التخزين بغض النظر عن التكلفة
  // مسودة فقط: إزالة النسبة من كل البيانات تتم عند حفظ السند فقط، والخروج دون حفظ يبقي كل شيء كما كان
 }
 draft.saved=false;r23RenderLines();
 var se=document.querySelector('#dfBody input[data-field="sell"][data-row="'+i+'"]');if(se)se.focus();
};
function lastDocUnitPrice(list,l,fields,supplierCode){
 var docs=(list||[]).filter(function(d){return d&&!d.cancelled&&(!supplierCode||String(d.supplierCode||'')===String(supplierCode))})
  .slice().sort(function(a,b){var ka=String(a.date||'')+' '+String(a.time||''),kb=String(b.date||'')+' '+String(b.time||'');
   if(ka!==kb)return ka<kb?1:-1;return num(b.invoiceNo||b.returnNo)-num(a.invoiceNo||a.returnNo)});
 for(var a=0;a<docs.length;a++){var lines=docs[a].items||[];
  for(var b=0;b<lines.length;b++){var x=lines[b];
   var same=(l.groupKey&&x.groupKey===l.groupKey)||String(x.itemNo)===String(l.itemNo);
   if(!same)continue;
   var v=0;for(var f=0;f<fields.length;f++){if(num(x[fields[f]])>0){v=num(x[fields[f]]);break}}
   if(!(v>0))continue;
   var xf=num(x.packFactor||x.factor)||1,lf=num(l.factor)||1;
   return Math.round(v/xf*lf*1000)/1000;
  }}
 return null;
}
function supPriceForLine(l,supplierCode){
 var rec=unitRecords.find(function(x){return x.groupKey===l.groupKey&&x.unitType===l.unitType});
 if(!rec||!supplierCode)return null;
 var e=(rec.supCosts||[]).find(function(x){return String(x.code)===String(supplierCode)});
 if(!e)return null;
 // qa47: نسبة هامش هذا المورد من سجله، وإن غابت (بيانات قديمة فقدتها)
 // تُشتق من تكلفته وبيعه هو لا من آخر تعريف للصنف عند مورد آخر
 var mp=(e.marginPct!=null&&isFinite(parseFloat(e.marginPct)))?parseFloat(e.marginPct)
  :(num(e.cost)>0&&num(e.sell)>0?Math.round((num(e.sell)-num(e.cost))/num(e.cost)*10000)/100:null);
 return{cost:num(e.cost),sell:num(e.sell),marginPct:mp};
}
function applySupplierPricesToLines(){
 if(!draft||(draft.type!=='supply'&&draft.type!=='supRet'))return false;
 var changed=false;
 draft.lines.forEach(function(l){
  if(!l.groupKey)return;
  var sp=supPriceForLine(l,draft.supplierCode);
  if(sp&&sp.cost>0){l.cost=Math.round(sp.cost*1000)/1000;changed=true;
   if(draft.type==='supply'&&sp.sell>0){l.sell=Math.round(sp.sell*1000)/1000;l.storageSell=l.sell}
   if(draft.type==='supply'){l.marginPctStored=sp.marginPct;
    if(l.marginOn&&sp.marginPct!=null)l.sell=Math.round(num(l.cost)*(1+sp.marginPct/100)*1000)/1000;
    else if(l.marginOn){l.marginOn=false;l.margin=''}}
   return;
  }
  if(draft.type==='supRet'){var lc=lastDocUnitPrice(supplyInvoices,l,['unitCost','cost'],draft.supplierCode);
   if(lc!=null){l.cost=lc;changed=true}}
 });
 return changed;
}
function fillLine(i,it,unitKey){
 var l=draft.lines[i];
 // نفس الصنف ونفس الوحدة: لا إعادة ملء حتى لا تضيع تكلفة/سعر عدّله المستخدم
 if(l.groupKey===it.groupKey&&(!unitKey||unitKey===l.unitType)&&l.unitType)return true;
 var sorted=it.units.slice().sort(function(a,b){return num(a.factor)-num(b.factor)});var u=sorted.find(function(x){return x.key===(unitKey||l.unitType)})||sorted[0];
 if(!u){toast('⚠️ الصنف بلا وحدة، عرّفه أولاً');return}
 // منع نفس الصنف بنفس الوحدة مرتين
 var dup=draft.lines.some(function(x,j){return j!==i&&x.groupKey===it.groupKey&&x.unitType===u.key});
 if(dup){delete l._duplicateLine;l.itemNo=it.itemNo;l.name=it.name;l.groupKey=it.groupKey;l.unitType=u.key;l.factor=u.factor;l._duplicateLine=true;toast('⚠️ نفس الصنف بنفس الوحدة موجود في السند، غيّر الوحدة أو احذف الصف');r23RenderLines();return false}
 delete l._duplicateLine;l.itemNo=it.itemNo;l.name=it.name;l.groupKey=it.groupKey;l.unitType=u.key;l.factor=u.factor;
 l.barcode=(u.barcodes&&u.barcodes[0])||u.barcode||'';l.cost=Math.round(num(u.cost)*1000)/1000;l.sell=Math.round(num(u.sell)*1000)/1000;l.recordId=u.rec?u.rec.id:'';
 if(draft.type==='supRet'){var _sp0=supPriceForLine(l,draft.supplierCode);
  if(_sp0&&_sp0.cost>0)l.cost=Math.round(_sp0.cost*1000)/1000;
  else{var lc=lastDocUnitPrice(supplyInvoices,l,['unitCost','cost'],draft.supplierCode);if(lc!=null)l.cost=lc}}
 if(draft.type==='saleRet'){var ls=lastDocUnitPrice(savedInvoices,l,['unitSell','sell','unitPrice','price'],null);if(ls!=null)l.sell=ls;var lc2=lastDocUnitPrice(savedInvoices,l,['unitCost','cost'],null);if(lc2!=null)l.cost=lc2}
 if(draft.type==='supply'){
  var st=storedMarginState(l);l.storageSell=st.storageSell;l.storageCost=st.storageCost;
  l.marginOn=!!st.locked&&st.pct!=null;l.marginPctStored=st.pct;
  l.margin=l.marginOn?st.pct:'';l._origMarginOn=!!l.marginOn;
  // qa45: أسعار المورد المختار المسجلة أولاً لا أسعار آخر مورد في التخزين
  var _sp=supPriceForLine(l,draft.supplierCode);
  if(_sp&&_sp.cost>0){l.cost=Math.round(_sp.cost*1000)/1000;l.storageCost=l.cost;
   if(_sp.sell>0){l.sell=Math.round(_sp.sell*1000)/1000;l.storageSell=l.sell}
   l.marginPctStored=_sp.marginPct;}
  if(l.marginOn&&l.marginPctStored!=null)l.sell=Math.round(num(l.cost)*(1+l.marginPctStored/100)*1000)/1000;
 }
 r23RenderLines();return true;
}
window.r23UnitChange=function(i,key){
 var l=draft.lines[i];var it=items().find(function(x){return x.groupKey===l.groupKey});
 if(it)fillLine(i,it,key);
};
window.r23ItemPicker=function(i){
 if(!docSupplierOk()){warnNoSupplier();var _se0=document.getElementById('dfSupNo');if(_se0)_se0.focus();return}
 var pool=supplierItems();
 var box=document.getElementById('r23PopBox');
 box.innerHTML='<div class="r23-title">أصناف المورد</div><div class="r23-bar"><label>بحث برقم الصنف أو اسمه</label>'+xw('<input id="pickQ" oninput="r23PickFilter('+i+')">')+'</div><div class="r23-scroll"><table class="r23-table" data-tbl="pickItems"><colgroup><col style="width:10%"><col style="width:44%"><col style="width:10%"><col style="width:36%"></colgroup><thead><tr><th>رقم الصنف</th><th>اسم الصنف</th><th>رقم المورد</th><th>اسم المورد</th></tr></thead><tbody id="pickBody"></tbody></table></div><div class="r23-bar"><button class="r23-btn" onclick="document.getElementById(\'r23Pop\').classList.remove(\'open\')">إلغاء</button></div>';
 document.getElementById('r23Pop').classList.add('open');
 window._pickPool=pool;r23PickFilter(i);
};
window.r23PickFilter=function(i){
 var q=document.getElementById('pickQ').value.trim();
 var list=window._pickPool.filter(function(it){return !q||String(it.itemNo)===q||match(it.name,q)});
 document.getElementById('pickBody').innerHTML=list.map(function(it){
  var s=supOf(it)[0]||{};
  return '<tr onclick="r23PickChoose('+i+','+it.itemNo+')"><td>'+esc(it.itemNo)+'</td><td>'+esc(it.name)+'</td><td>'+esc(s.code||'')+'</td><td>'+esc(s.name||'')+'</td></tr>';
 }).join('')+emptyRows(4,3);
};
window.r23PickChoose=function(i,itemNo){
 var it=window._pickPool.find(function(x){return x.itemNo===itemNo});
 document.getElementById('r23Pop').classList.remove('open');
 if(it)fillLine(i,it);
};
window.r23ClearLine=function(i){if(!draft||draft.mode==='view')return;draft.lines[i]=emptyLine();draft.saved=false;r23RenderLines()};
window.r23DelLines=function(){
 if(draft&&draft.mode==='view')return;
 if(draft&&!requireDocPerm(draft.type,'delLine'))return;
 var idx=Array.from(document.querySelectorAll('.df-chk:checked')).map(function(c){return +c.dataset.i}).sort(function(a,b){return b-a});
 if(!idx.length){toast('⚠️ حدد صنفاً لحذفه');return}
 idx.forEach(function(i){draft.lines.splice(i,1)});
 if(!draft.lines.length)draft.lines=[emptyLine()];
 draft.saved=false;r23RenderLines();
};
window.r23DocNewBtn=function(){
 if(draft.fromList){toast('⚠️ ارجع أولاً ثم أنشئ سنداً جديداً');return}
 if(docDirty()){r28UnsavedGuard(function(){r23DocSave()},function(){r23DocNew(draft.type)});return}
 r23DocNew(draft.type);
};
function buildDocLines(){
 return draft.lines.filter(function(l){return l.groupKey&&l.unitType}).map(function(l){
  var t=lineTotals(l);
  return{lineId:Date.now().toString(36)+Math.random().toString(36).slice(2,6),recordId:l.recordId,groupKey:l.groupKey,itemNo:l.itemNo,name:l.name,itemName:l.name,barcode:l.barcode,unitType:l.unitType,unitsText:unitLabel(l.unitType),packFactor:num(l.factor)||1,qty:draft.type==='exchange'?Math.abs(num(l.qty)):num(l.qty),mode:draft.type==='exchange'?(num(l.qty)<0?'deduct':'add'):undefined,unitCost:num(l.cost),cost:num(l.cost),unitSell:num(l.sell),sell:num(l.sell),unitPrice:num(l.sell),price:num(l.sell),totalCost:Math.round(Math.abs(t.cost)*1000)/1000,totalSell:Math.round(Math.abs(t.sell)*1000)/1000,total:Math.round(Math.abs(t.sell)*1000)/1000,supplierId:draft.supplierId||'',supplierCode:draft.supplierCode,supplierName:draft.supplierName};
 });
}
window.r23DocSave=function(){
 if(!draft||draft.mode==='view')return;
 for(var _pi=0;_pi<draft.lines.length;_pi++){var _pl=draft.lines[_pi];
  if(_pl._priceConflict&&priceConflictAt(_pi,_pl._priceConflict.field)!=null){
   focusPriceCell(_pi,_pl._priceConflict.field);showPriceWarn(_pi,_pl._priceConflict.field);return}}
 if(!requireDocPerm(draft.type,draft.mode==='edit'?'edit':'add'))return;
 var type=draft.type,C=DOCS[type];
 function focusLine(i,field){var el=document.querySelector('#dfBody input[data-field="'+field+'"][data-row="'+i+'"]');if(el){el.focus();if(el.select)el.select()}}
 // مورد السند يجب أن يكون مسجلاً فعلاً (لا مستحق يتيم)
 draft._sold={};
 for(var _li=0;_li<draft.lines.length;_li++){var _msg=lineLimit(_li);if(_msg){toast(_msg);var _q=document.querySelector('#dfBody input[data-field="qty"][data-row="'+_li+'"]');if(_q){_q.focus();_q.select()}return}}
 if(C.supplier){
   var sup=suppliers.find(function(x){return String(x.code)===String(draft.supplierCode||'').trim()});
   if(!sup){toast('⚠️ أدخل رقم مورد مسجل صحيح أولاً');var se=document.getElementById('dfSupNo');if(se)se.focus();return}
   draft.supplierId=sup.id;draft.supplierCode=sup.code;draft.supplierName=sup.name;
   var noEl=document.getElementById('dfSupNo'),nameEl=document.getElementById('dfSupName');
   if(noEl)noEl.value=sup.code;if(nameEl)nameEl.value=sup.name;
 }
 // تحقق كل سطر مكتوب قبل أي تغيير: لا حذف صامت ولا قيم سالبة/صفر
 var _itemsByGroup={};items().forEach(function(x){_itemsByGroup[x.groupKey]=x});
 var seenLine={};
 for(var i=0;i<draft.lines.length;i++){var l=draft.lines[i];
   var typed=l.barcode||l.itemNo||l.name||(l.qty!==''&&l.qty!=null&&num(l.qty)!==0);
   if(!typed)continue;
   if(l._duplicateLine){toast('⚠️ السطر '+(i+1)+': الصنف ('+(l.name||'')+') بنفس الوحدة مكرر في السند، غيّر الوحدة أو احذف السطر المكرر');focusLine(i,'barcode');return}
   for(var _bf of ['qty','cost','sell']){if(l._badNum&&l._badNum[_bf]!=null){toast('⚠️ السطر '+(i+1)+': قيمة غير صالحة ('+l._badNum[_bf]+') — صحّحها لرقم قبل الحفظ');focusLine(i,_bf);return}}
   if(!l.groupKey||!l.unitType){toast('⚠️ السطر '+(i+1)+' غير مكتمل أو الصنف غير موجود عند هذا المورد، صحّحه أو احذف السطر قبل الحفظ');focusLine(i,'barcode');return}
   var lk=l.groupKey+'|'+l.unitType;
   if(seenLine[lk]){toast('⚠️ الصنف ('+l.name+') بنفس الوحدة مكرر في السند، غيّر الوحدة أو احذف السطر المكرر');focusLine(i,'barcode');return}
   seenLine[lk]=1;
   if(C.supplier){
     var it0=_itemsByGroup[l.groupKey];
     if(it0&&!supOf(it0).some(function(x){return String(x.code)===String(draft.supplierCode)})){
       toast('⚠️ الصنف ('+l.name+') ليس من أصناف المورد المختار');focusLine(i,'barcode');return}
   }
   if(type==='exchange'){if(!num(l.qty)){toast('⚠️ أدخل كمية غير صفر في سطر ('+l.name+') — السالب للخصم والموجب للإضافة');focusLine(i,'qty');return}}
   else if(!(num(l.qty)>0)){toast('⚠️ كمية ('+l.name+') يجب أن تكون أكبر من صفر');focusLine(i,'qty');return}
   var _measureUnits={kg:1,g:1,ton:1,lb:1,oz:1,liter:1,ml:1,meter:1,cm:1,mm:1,sqm:1,cbm:1,foot:1,yard:1,inch:1};
   if(!_measureUnits[l.unitType]&&Math.abs(num(l.qty)-Math.round(num(l.qty)))>0.000001){
     var _origLine=draft.doc?(draft.doc.items||[]).find(function(x){return x.groupKey===l.groupKey&&x.unitType===l.unitType}):null;
     if(!_origLine||Math.abs(Math.abs(num(_origLine.qty))-Math.abs(num(l.qty)))>0.000001){
       toast('⚠️ كمية ('+l.name+') بوحدة عدّ ('+unitLabel(l.unitType)+') يجب أن تكون عدداً صحيحاً؛ الكسر مسموح لوحدات الوزن والقياس فقط');focusLine(i,'qty');return}}
   if(type==='supply'||type==='supRet'||type==='exchange'){
     if(!(num(l.cost)>0)){toast('⚠️ تكلفة ('+l.name+') يجب أن تكون أكبر من صفر');focusLine(i,'cost');return}
     if(!(num(l.sell)>0)){toast('⚠️ سعر بيع ('+l.name+') يجب أن يكون أكبر من صفر');focusLine(i,'sell');return}
   }else if(type==='disposal'){
     // qa53: الإتلاف خصم رصيد فقط ولا حساب فيه — بيع صفر وتكلفة صفر وبيع
     // أقل من التكلفة كلها ممكنة بلا تأكيد بيعي؛ السالب وحده مرفوض
     if(num(l.cost)<0){toast('⚠️ تكلفة ('+l.name+') لا تكون سالبة');focusLine(i,'cost');return}
     if(num(l.sell)<0){toast('⚠️ سعر بيع ('+l.name+') لا يكون سالباً');focusLine(i,'sell');return}
   }else{
     if(num(l.cost)<0){toast('⚠️ تكلفة ('+l.name+') لا تكون سالبة');focusLine(i,'cost');return}
     if(!(num(l.sell)>0)){toast('⚠️ سعر بيع ('+l.name+') يجب أن يكون أكبر من صفر');focusLine(i,'sell');return}
   }
 }
 // qa41: سعر بيع أقل من التكلفة أو من سعر التخزين لا يمر بصمت
 var _lowSell=type==='disposal'?[]:draft.lines.filter(function(l){return l.groupKey&&l.unitType&&num(l.sell)>0&&(
   (type==='supply'&&!l.marginOn&&num(l.storageSell)>0&&num(l.sell)<num(l.storageSell)-0.0005)||
   (num(l.cost)>0&&num(l.sell)<num(l.cost)-0.0005))});
 if(_lowSell.length&&!confirm('⚠️ سعر بيع أقل من سعر التخزين أو التكلفة في: '+_lowSell.map(function(l){return l.name+' (بيع '+money(l.sell)+'، تكلفة '+money(l.cost)+(num(l.storageSell)>0?'، بيع التخزين '+money(l.storageSell):'')+')'}).join('، ')+'\nهل تريد الحفظ بهذا السعر رغم ذلك؟ إلغاء = البقاء في السند دون تغيير شيء.'))return;
 if(type==='supply'){
  // حارس البيع الأقل يسري على سطر تغيّرت أسعاره أو سند جديد، لا على تعديل دون تغيير
  var lowLine=draft.lines.find(function(l){return marginLow(l)&&(!draft.doc||l._origCost==null||num(l.cost)!==num(l._origCost)||num(l.sell)!==num(l._origSell))});
  if(lowLine){warnMarginLow(lowLine);focusLine(draft.lines.indexOf(lowLine),'sell');return}
 }
 var lines=buildDocLines();
 if(!lines.length){toast('⚠️ السند فارغ، أضف صنفاً واحداً على الأقل');return}
 if(type==='sale'&&draft.doc){var _ex2=saleReturnExcess([draft.doc],lines);
  if(_ex2.length){toast('⛔ لا يمكن تعديل فاتورة البيع بهذا الشكل: مرتجعات بيع فعالة ستتجاوز البيع الفعال وتخلق مخزوناً وهمياً في: '+_ex2.join('، ')+' — ألغِ مرتجع البيع أولاً أو كبّر كمية البيع');return}}
 // مرتجع بلا سند سابق كافٍ: تأكيد تحذيري لا منع (قد يُدخل المرتجع قبل سنده)
 if(type==='supRet'){
   var srcList=supplyInvoices;
   var retList=supplierReturns;
   var over=[];
   lines.forEach(function(l){
     function sumIn(list,skipDoc){var t=0;list.forEach(function(d){if(!d||d.cancelled||d===skipDoc)return;
       if(type==='supRet'&&String(d.supplierCode||'')!==String(draft.supplierCode))return;
       (d.items||[]).forEach(function(x){if((x.groupKey&&x.groupKey===l.groupKey)||String(x.itemNo)===String(l.itemNo)){
         var xf=num(x.packFactor||x.factor)||1;t+=Math.abs(num(x.qty))*xf/(num(l.packFactor)||1)}})});return t}
     var avail=sumIn(srcList,null),already=sumIn(retList,draft.doc);
     if(already+num(l.qty)>avail+1e-9)over.push(l.name+' (المتاح من السندات السابقة '+Math.round(Math.max(0,avail-already)*1000)/1000+' والمرتجع '+l.qty+')');
   });
   if(over.length&&!confirm('⚠️ مرتجع أكبر مما في السندات السابقة: '+over.join('، ')+'\nسيُحفظ كما هو وقد يخلق رصيداً أو باقياً سالباً. هل تريد الحفظ رغم ذلك؟'))return;
 }
 var tc=lines.reduce(function(a,l){return a+(type==='exchange'?(l.mode==='deduct'?-l.totalCost:l.totalCost):l.totalCost)},0);
 if(type==='exchange'){
   if(tc<-0.0005){toast('⚠️ توتال سند التبديل بالسالب ('+money(tc)+'): الخصم '+money(lines.filter(function(l){return l.mode==='deduct'}).reduce(function(a,l){return a+l.totalCost},0))+' أكبر من الإضافة '+money(lines.filter(function(l){return l.mode!=='deduct'}).reduce(function(a,l){return a+l.totalCost},0))+'، ولا يمكن حفظه. أضف أصناف إضافة أو قلّل الخصم.');return}
   tc=Math.round(tc*1000)/1000;
 }
 var ts=lines.reduce(function(a,l){return a+(type==='exchange'?(l.mode==='deduct'?-l.totalSell:l.totalSell):l.totalSell)},0);
 var tq=lines.reduce(function(a,l){return a+(type==='exchange'?(l.mode==='deduct'?-l.qty:l.qty):l.qty)},0);
 // زائد التبديل: سؤال كما كان، إلا تعديلاً لم يتغير صافيه فيبقى اختياره السابق
 var excessToSupplier=true;
 if(type==='exchange'&&tc>0){
   var origNet=draft.doc?num(draft.doc.totalCost):null;
   if(draft.doc&&Math.abs(origNet-tc)<0.0005)excessToSupplier=draft.doc.excessToSupplier!==false;
   else excessToSupplier=confirm('⚠️ مبلغ الأصناف المضافة أكبر من مبلغ الأصناف المخصومة بقيمة '+money(tc)+'\nهل تريد إضافة المبلغ الزائد لحساب المورد؟\nموافق = إضافة لحساب المورد، إلغاء = لا يُضاف');
 }
 // لقطة أسعار قبل الكتابة لعكسها عند إلغاء التوريد لاحقاً
 var priceSnapshot=null;
 if(type==='supply'){
   // qa38: اللقطة تتسع عند التعديل — صنف أُضيف أو غُيّر إليه السطر تُحفظ
   // أسعاره قبل هذا الحفظ، فيستعيدها الإلغاء لاحقاً كأصناف الإنشاء تماماً
   priceSnapshot=(draft.doc&&Array.isArray(draft.doc._priceSnapshot))
     ? JSON.parse(JSON.stringify(draft.doc._priceSnapshot)) : [];
   var snapOf=function(u){return{id:u.id,unitType:u.unitType,cost:u.cost,sell:u.sell,costPrice:u.costPrice,sellPrice:u.sellPrice,
     marginLocked:u.marginLocked,marginPct:u.marginPct,lastMarginPct:u.lastMarginPct,
     supCosts:JSON.parse(JSON.stringify(u.supCosts||[]))}};
   var gks=[];lines.forEach(function(l){if(!gks.includes(l.groupKey))gks.push(l.groupKey)});
   gks.forEach(function(gk){
     var entry=priceSnapshot.find(function(g){return g.groupKey===gk});
     if(!entry){entry={groupKey:gk,units:[]};priceSnapshot.push(entry)}
     unitRecords.filter(function(u){return u.groupKey===gk}).forEach(function(u){
       if(!entry.units.some(function(x){return x.id===u.id||x.unitType===u.unitType}))entry.units.push(snapOf(u));
     });
   });
 }
 // تعديل: صافي الفرق على الرصيد فقط
 var oldLines=draft.doc?(draft.doc.items||[]):null;
 if(oldLines){if(!applyStockNet(type,oldLines,lines))return}
 else if(!applyStock(type,lines,1))return;
 var now=new Date();
 if(draft.doc){
   var d=draft.doc;d.items=lines;d.totalCost=Math.round(tc*1000)/1000;d.totalSell=Math.round(ts*1000)/1000;d.totalAmount=Math.round(ts*1000)/1000;d.totalQty=tq;
   if(C.supplier){d.supplierId=draft.supplierId;d.supplierCode=draft.supplierCode;d.supplierName=draft.supplierName}
   if(type==='exchange'){d.totalAdd=lines.filter(function(l){return l.mode!=='deduct'}).reduce(function(a,l){return a+l.totalCost},0);d.totalDeduct=lines.filter(function(l){return l.mode==='deduct'}).reduce(function(a,l){return a+l.totalCost},0);d.excessToSupplier=excessToSupplier;d.excessAmount=tc>0?tc:0}
   if(type==='supply')d._priceSnapshot=priceSnapshot;
 }else{
   var doc={id:type.toUpperCase()+'-'+Date.now(),uid:Date.now().toString(36)+Math.random().toString(36).slice(2,8),date:(typeof localDateStr==='function'?localDateStr(now):now.toISOString().slice(0,10)),time:(typeof localTimeStr==='function'?localTimeStr(now):''),user:currentUser?currentUser.username:'master',cashier:currentUser?currentUser.username:'master',items:lines,totalCost:Math.round(tc*1000)/1000,totalSell:Math.round(ts*1000)/1000,totalAmount:Math.round(ts*1000)/1000,totalQty:tq};
   if(C.supplier){doc.supplierId=draft.supplierId;doc.supplierCode=draft.supplierCode;doc.supplierName=draft.supplierName}
   if(type==='sale'){invoiceSeqCounter=mlNextNo(invoiceSeqCounter,savedInvoices,'invoiceNo');doc.invoiceNo=invoiceSeqCounter++}
   if(type==='disposal'){disposalSeqCounter=mlNextNo(disposalSeqCounter,disposalDocs,'disposalNo');doc.disposalNo=disposalSeqCounter++}
   if(type==='supply'){supplySeqCounter=mlNextNo(supplySeqCounter,supplyInvoices,'invoiceNo');doc.invoiceNo=supplySeqCounter++;doc.qty=tq;doc._priceSnapshot=priceSnapshot}
   if(type==='supRet'){supplierReturnSeqCounter=mlNextNo(supplierReturnSeqCounter,supplierReturns,'returnNo');doc.returnNo=supplierReturnSeqCounter++}
   if(type==='saleRet'){returnSeqCounter=mlNextNo(returnSeqCounter,salesReturns,'returnNo');doc.returnNo=returnSeqCounter++}
   if(type==='exchange'){exchangeSeqCounter=mlNextNo(exchangeSeqCounter,exchangeDocs,'exchangeNo');doc.exchangeNo=exchangeSeqCounter++;doc.totalAdd=lines.filter(function(l){return l.mode!=='deduct'}).reduce(function(a,l){return a+l.totalCost},0);doc.totalDeduct=lines.filter(function(l){return l.mode==='deduct'}).reduce(function(a,l){return a+l.totalCost},0);doc.excessToSupplier=excessToSupplier;doc.excessAmount=tc>0?tc:0}
   C.list().unshift(doc);draft.doc=doc;
 }
 if(type==='supply'){
   var draftLines=draft.lines.filter(function(x){return x.groupKey&&x.unitType});
   lines.forEach(function(l,li){var dl=draftLines[li];
     var changed=!oldLines||!dl||dl._origCost==null||num(l.unitCost)!==num(dl._origCost)||num(l.unitSell)!==num(dl._origSell)
       ||(dl._origMarginOn!==undefined&&!!dl.marginOn!==!!dl._origMarginOn);
     if(!changed)return;
     unitRecords.forEach(function(u){if(u.groupKey===l.groupKey){var f=(num(u.packFactor)||1)/(num(l.packFactor)||1);
       u.cost=Math.round(num(l.unitCost)*f*1000)/1000;u.sell=Math.round(num(l.unitSell)*f*1000)/1000;
       if('sellPrice' in u)u.sellPrice=u.sell;if('costPrice' in u)u.costPrice=u.cost;
       if(typeof upsertSupCost==='function')upsertSupCost(u,{code:draft.supplierCode,name:draft.supplierName},u.cost,draft.doc.date,u.sell,
       dl&&dl.marginOn&&dl.marginPctStored!=null?dl.marginPctStored
       :(num(l.unitCost)>0&&num(l.unitSell)>0?Math.round((num(l.unitSell)-num(l.unitCost))/num(l.unitCost)*10000)/100:null))}});
     if(dl)stampMargin(dl,!!dl.marginOn,dl.marginOn?dl.marginPctStored:null,draft.supplierCode)});
   // تحديث الأصل بعد الحفظ حتى لا يعيد الحفظ التالي كتابة الأسعار
   draftLines.forEach(function(dl){dl._origCost=num(dl.cost);dl._origSell=num(dl.sell);dl._origMarginOn=!!dl.marginOn});
 }
 // qa38: تواريخ آخر إدخال/بيع/توريد تُحدّث من السندات الجديدة فعلاً
 (function(){
   var docDate=(draft.doc&&draft.doc.date)||(typeof localDateStr==='function'?localDateStr():new Date().toISOString().slice(0,10));
   var gks={};lines.forEach(function(l){gks[l.groupKey]=1});
   unitRecords.forEach(function(u){
     if(!gks[u.groupKey])return;
     if(type==='supply'||type==='saleRet'||(type==='exchange'&&lines.some(function(l){return l.groupKey===u.groupKey&&l.mode!=='deduct'}))){
       if(!u.lastIn||u.lastIn==='-'||docDate>u.lastIn)u.lastIn=docDate;
     }
     if(type==='sale'&&(!u.lastSale||u.lastSale==='-'||docDate>u.lastSale))u.lastSale=docDate;
   });
   if(type==='supply'){
     var sup=suppliers.find(function(s){return String(s.code)===String(draft.supplierCode)});
     if(sup&&(!sup.lastSupplyDate||sup.lastSupplyDate==='-'||docDate>sup.lastSupplyDate))sup.lastSupplyDate=docDate;
   }
 })();
 draft._priceWarned=false;draft._updatePrices=undefined;
 draft.saved=true;draft.mode='edit';draft._sold={};
 draft.lines.forEach(function(l){l._origQty=num(l.qty)});
 if(!save()){toast('⚠️ تعذّر الحفظ');return}
 toast('✅ تم حفظ السند رقم '+docNo(C.no(draft.doc)));
 renderDocForm();
 return true;
};
window.r23DocPrintCurrent=function(){
 if(draft&&!requireDocPerm(draft.type,'printCur'))return;
 if(draft.doc)DOCS[draft.type].print(draft.doc);
 else toast('⚠️ احفظ السند أولاً للطباعة');
};

// ===== دفع مستحقات الموردين: سندات الدفع كلها أولاً، وإضافة تفتح سنداً =====
window.r23Payments=function(){
 if(!requirePerm('screen.payments'))return;
 window.__r23ScreenPerm='screen.payments';document.getElementById('r23Screen').dataset.usScreen='payments';
 if(currentScreenId()!=='r23Screen')prevScreen=currentScreenId();
 show('<div class="r23-wrap r26-compact r26-pay"><div class="r23-main"><div class="r23-title">'+dynTitleSpan('payments','شاشة دفع مستحقات الموردين')+'</div>'+
 '<div class="r23-scroll"><table class="r23-table" data-tbl="payList"><colgroup><col style="width:5%"><col style="width:7%"><col style="width:12%"><col style="width:14%"><col style="width:8%"><col style="width:38%"><col style="width:16%"></colgroup><thead><tr class="r23-searchrow"><td>'+selAllBox('pay-chk','r23PaySel')+'</td><td>'+statusFilter('pqStatus','r23PayFilter()')+'</td><td>'+xw('<input id="pqNo" oninput="r23PayFilter()">')+'</td><td>'+xw('<input id="pqDate" oninput="r23PayFilter()">')+'</td><td>'+xw('<input id="pqSupNo" oninput="r23PayFilter()">')+'</td><td>'+xw('<input id="pqSupName" oninput="r23PayFilter()">')+'</td><td>'+xw('<input id="pqTotal" oninput="r23PayFilter()">')+'</td></tr>'+
 '<tr><th>تحديد</th><th>الحالة</th><th>رقم إثبات الدفع</th><th>تاريخ الدفع</th><th>رقم المورد</th><th>اسم المورد</th><th>المبلغ</th></tr></thead><tbody id="payBody"></tbody></table></div>'+
 '<div class="r23-tot" id="payTot"></div>'+
 '<div class="r25-btnbar"><button class="r23-btn" onclick="r23PayNew()">إضافة</button><button class="r23-btn" id="payEditBtn" disabled onclick="r23PayEdit()">تعديل</button><button class="r23-btn" id="payDelBtn" disabled onclick="r23PayDelete()">حذف</button><button class="r23-btn" id="payViewBtn" disabled onclick="r23PayView()">عرض</button><button class="r23-btn" onclick="r23PayPrintSel()">طباعة المحدد</button>'+backBtn()+'</div></div></div>');
 r23PayFilter();
};
var payList=[];var payDraft=null;
function paySupplier(p){return suppliers.find(function(s){return String(s.id)===String(p.supplierId)})||{code:'',name:''}}
window.r23PayFilter=function(){if(!canDo('screen.payments')){var b=document.getElementById('payBody');if(b)b.innerHTML='';return}
 var q=function(id){var e=document.getElementById(id);return e?e.value.trim():''};
 if(dbOn()){
  var opts={collection:'supplierPayments',page:0,pageSize:VIRT_PAGE};
  if(q('pqStatus'))opts.cancelled=q('pqStatus')==='cancelled';
  if(q('pqNo'))opts.docNo=q('pqNo');
  if(q('pqDate'))opts.dateContains=q('pqDate');
  if(q('pqSupNo'))opts.supplierCode=q('pqSupNo');
  if(q('pqSupName'))opts.supplierNameContains=q('pqSupName');
  if(q('pqTotal'))opts.totalContains=q('pqTotal');
  var res=dbQuerySync('queryDocs',opts);
  payList=res.docs.map(function(d){return dbWrap('supplierPayments',d)});
  window.payList=payList;window.__payCtx={total:res.total,opts:opts,page:0};
  var rowHtml=function(p,i){
   var s=paySupplier(p);
   return '<tr'+cancCls(p)+' onclick="var c=this.querySelector(\'.pay-chk\');c.checked=!c.checked;r23PaySel()"><td><input type="checkbox" class="pay-chk" data-i="'+i+'" onclick="event.stopPropagation();r23PaySel()"></td>'+statusCell(p)+'<td>'+esc(docNo(p.proofNo))+'</td><td>'+esc(mlShowDate(p.date)||'')+'</td><td>'+esc(s.code)+'</td><td>'+esc(s.name)+'</td><td>'+money(p.amount)+'</td></tr>';
  };
  window.__payRowHtml=rowHtml;
  document.getElementById('payBody').innerHTML=(payList.map(rowHtml).join('')||'<tr><td colspan="7">لا توجد دفعات</td></tr>');
  var pt=document.getElementById('payTot');if(pt)pt.innerHTML='<table data-tbl="payList"><tr><td>عدد الدفعات: '+res.sumsActive.count+'</td><td>المجموع: '+money(res.sumsActive.paid)+'</td></tr></table>';
  virtAttach('payBody',function(){
   var ctx=window.__payCtx;if(!ctx||ctx.loading||payList.length>=ctx.total)return;
   ctx.loading=true;
   try{
    var r2=dbQuerySync('queryDocs',Object.assign({},ctx.opts,{page:ctx.page+1}));
    if(r2.docs.length){ctx.page++;var start=payList.length;
     var more=r2.docs.map(function(d){return dbWrap('supplierPayments',d)});
     payList=payList.concat(more);window.payList=payList;
     document.getElementById('payBody').insertAdjacentHTML('beforeend',
      more.map(function(p,j){return window.__payRowHtml(p,start+j)}).join(''));
    }else ctx.total=payList.length;
   }finally{ctx.loading=false}
  });
  r23PaySel();
  return;
 }
 payList=supplierPayments.filter(function(p){
  var s=paySupplier(p);
  if(!statusMatch(p,q('pqStatus')))return false;
  if(q('pqTotal')&&!match(money(p.amount),q('pqTotal')))return false;
  if(q('pqNo')&&docNo(p.proofNo)!==q('pqNo'))return false;
  if(q('pqDate')&&!match(p.date||'',q('pqDate')))return false;
  if(q('pqSupNo')&&String(s.code)!==q('pqSupNo'))return false;
  if(q('pqSupName')&&!match(s.name,q('pqSupName')))return false;
  return true;
 });
 window.payList=payList;
 document.getElementById('payBody').innerHTML=(payList.slice(0,VIRT_PAGE).map(function(p,i){
  var s=paySupplier(p);
  return '<tr'+cancCls(p)+' onclick="var c=this.querySelector(\'.pay-chk\');c.checked=!c.checked;r23PaySel()"><td><input type="checkbox" class="pay-chk" data-i="'+i+'" onclick="event.stopPropagation();r23PaySel()"></td>'+statusCell(p)+'<td>'+esc(docNo(p.proofNo))+'</td><td>'+esc(mlShowDate(p.date)||'')+'</td><td>'+esc(s.code)+'</td><td>'+esc(s.name)+'</td><td>'+money(p.amount)+'</td></tr>';
 }).join('')||'<tr><td colspan="7">لا توجد دفعات</td></tr>')+emptyRows(6,3);
 var pt=document.getElementById('payTot');if(pt)pt.innerHTML='<table data-tbl="payList"><tr><td>عدد الدفعات: '+activeDocs(payList).length+'</td><td>المجموع: '+money(activeDocs(payList).reduce(function(a,p){return a+num(p.amount)},0))+'</td></tr></table>';
 r23PaySel();
};
window.r23PaySel=function(){if(document.querySelectorAll('.pay-chk:checked').length&&!canDo('supplier.select')){document.querySelectorAll('.pay-chk:checked').forEach(function(c){c.checked=false});requirePerm('supplier.select')}r23SyncSelAll('pay-chk');var boxes=Array.from(document.querySelectorAll('.pay-chk:checked'));var n=boxes.length;var sel=boxes.map(function(c){return payList[+c.dataset.i]});var oneCancelled=n===1&&sel[0]&&sel[0].cancelled;var allCancelled=n>0&&sel.every(function(x){return x&&x.cancelled});var eb=document.getElementById('payEditBtn');if(eb)eb.disabled=n!==1||oneCancelled;var vb=document.getElementById('payViewBtn');if(vb)vb.disabled=n!==1;var db=document.getElementById('payDelBtn');if(db)db.disabled=n<1||allCancelled};
function paySelected(){var c=document.querySelector('.pay-chk:checked');return c?payList[+c.dataset.i]:null}
function renderPayForm(){document.getElementById('r23Screen').dataset.usScreen='payments';
 var ro=payDraft.mode==='view';var p=payDraft.doc;
 var sup=p?paySupplier(p):{code:'',name:''};
 show('<div class="r23-wrap r26-compact r26-pay"><div class="r23-main"><div class="r23-title">سند دفع مستحقات مورد'+cancBadge(p)+'</div>'+(p&&p.cancelled?'<div style="text-align:center;color:#fff;background:#dc2626;font-weight:900;font-size:20px;border-radius:8px;padding:4px;margin:6px 0">ملغي — هذا السند ملغي وأثره معكوس، للعرض والطباعة فقط</div>':'')+
 '<div class="r23-bar"><label>رقم إثبات الدفع</label>'+(ro?'<input value="'+esc(p?docNo(p.proofNo):'يظهر بعد الحفظ')+'" readonly>':xw('<input value="'+esc(p?docNo(p.proofNo):'يظهر بعد الحفظ')+'" readonly>'))+
 '<label>رقم المورد</label>'+(ro?'<input id="payFormSupNo" value="'+esc(sup.code)+'" readonly>':xw('<input id="payFormSupNo" value="'+esc(sup.code)+'" oninput="r23PaySupLookup()">'))+
 '<label>اسم المورد</label><span class="r23-xwrap wide"><input id="payFormSupName" value="'+esc(sup.name)+'" readonly tabindex="-1">'+(ro?'':'<button type="button" class="r23-x" tabindex="-1" title="تفريغ" onclick="r23PayClearSupplier()">×</button>')+'</span></div>'+
 '<div class="r23-bar"><label>تاريخ الدفع</label>'+(ro?'<input type="date" id="payFormDate" value="'+esc(p?p.date:'')+'" readonly>':xw('<input type="date" id="payFormDate" style="width:175px" value="'+esc(p?p.date:((typeof getTodayDate==='function')?getTodayDate():new Date().toISOString().slice(0,10)))+'">'))+
 '<label>المبلغ</label>'+(ro?'<input id="payFormAmount" value="'+esc(p?p.amount:'')+'" readonly>':xw('<input id="payFormAmount" value="'+esc(p?p.amount:'')+'" placeholder="أدخل المبلغ">'))+
 '<span id="payFormBalance"></span></div>'+
 '<div class="r25-btnbar">'+(ro?'':'<button class="r23-btn" onclick="r23PaySave()">حفظ</button>'+(payDraft.fromList?'':'<button class="r23-btn" onclick="r23PayNewBtn()">سند جديد</button>')+'')+
 '<button class="r23-btn" onclick="r23PayPrintCurrent()">طباعة</button><button class="r23-btn" onclick="r23PayBack()">رجوع</button></div></div></div>');
 r23PaySupLookup(true);payDraft._snap=paySnapshot();
 var f=document.getElementById(ro?'payFormAmount':'payFormSupNo');if(f&&!ro)f.focus();
}
window.r23PayClearSupplier=function(){
 var noEl=document.getElementById('payFormSupNo'),nameEl=document.getElementById('payFormSupName');
 if(noEl)noEl.value='';if(nameEl)nameEl.value='';
 if(payDraft)payDraft.supplierId='';
 r23PaySupLookup(true);if(noEl)noEl.focus();
};
window.r23PaySupLookup=function(keep){
 var noEl=document.getElementById('payFormSupNo'),nameEl=document.getElementById('payFormSupName');
 if(!noEl||!nameEl)return;
 var sup=suppliers.find(function(s){return String(s.code)===noEl.value.trim()});
 payDraft.supplierId=sup?sup.id:'';
 nameEl.value=sup?sup.name:'';
 var bal=document.getElementById('payFormBalance');
 if(bal&&sup&&typeof getSupplierFinancials==='function'){var f=getSupplierFinancials(sup.id);
  bal.innerHTML='<span class="r27-pay-totals">'
   +'<span class="r27-pay-cell r27-pay-due"><span class="r27-pay-label">توتال المستحق</span><span class="r27-pay-value">'+money(f.due)+'</span></span>'
   +'<span class="r27-pay-cell r27-pay-paid"><span class="r27-pay-label">المدفوع</span><span class="r27-pay-value">'+money(f.paid)+'</span></span>'
   +'<span class="r27-pay-cell r27-pay-rem"><span class="r27-pay-label">الباقي</span><span class="r27-pay-value">'+money(f.remaining)+'</span></span></span>'}
 else if(bal)bal.innerHTML=noEl.value.trim()?'<span class="r23-msg">رقم مورد غير موجود</span>':'';
};
function paySnapshot(){var g=function(id){var e=document.getElementById(id);return e?e.value:''};return JSON.stringify([g('payFormSupNo'),g('payFormDate'),g('payFormAmount')])}
function payDirty(){return payDraft&&payDraft.mode!=='view'&&payDraft._snap!=null&&paySnapshot()!==payDraft._snap}
window.r23PayBack=function(){if(payDirty()){r28UnsavedGuard(function(){r23PaySave()},function(){r23Payments()});return}r23Payments()};
window.r23PayNew=function(){if(!requirePerm('supplier.paySave'))return;window._lastSavedPaymentId=null;payDraft={mode:'new',doc:null,supplierId:''};renderPayForm()};
window.r23PayEdit=function(){if(!requirePerm('supplier.paymentEdit'))return;var p=paySelected();if(!p)return;if(p.cancelled){toast('⚠️ سند الدفع ملغي، لا يمكن تعديله');return}payDraft={mode:'edit',fromList:true,doc:p,supplierId:p.supplierId};renderPayForm()};
window.r23PayView=function(){if(!requirePerm('supplier.paymentView'))return;var p=paySelected();if(!p)return;payDraft={mode:'view',doc:p,supplierId:p.supplierId};renderPayForm()};
window.r23PaySave=function(){
 if(!payDraft||payDraft.mode==='view')return;
 if(!requirePerm(payDraft.mode==='edit'?'supplier.paymentEdit':'supplier.paySave'))return;
 var sup=suppliers.find(function(s){return String(s.id)===String(payDraft.supplierId)});
 if(!sup){toast('⚠️ اكتب رقم مورد صحيح أولاً');var e=document.getElementById('payFormSupNo');if(e)e.focus();return}
 var _amtRaw=document.getElementById('payFormAmount').value;
 var amt=(typeof strictNumValue==='function')?strictNumValue(_amtRaw):num(_amtRaw);
 if(amt===null||amt<=0){toast('⚠️ أدخل مبلغاً صحيحاً (رقم فقط، والفاصلة العشرية مسموحة مثل 100,5)');var a=document.getElementById('payFormAmount');if(a){a.focus();if(a.select)a.select()}return}
 var date=document.getElementById('payFormDate').value||((typeof getTodayDate==='function')?getTodayDate():new Date().toISOString().slice(0,10));
 if(typeof getSupplierFinancials==='function'){
   var fin=getSupplierFinancials(sup.id);
   var remaining=fin.remaining+((payDraft.doc&&String(payDraft.doc.supplierId)===String(sup.id)&&!payDraft.doc.cancelled)?num(payDraft.doc.amount):0);
   if(amt>remaining+0.0005&&!confirm('⚠️ المبلغ أكبر من الباقي المستحق لهذا المورد ('+money(remaining)+') وسيصبح الباقي سالباً. هل تريد الحفظ رغم ذلك؟'))return;
 }
 if(payDraft.doc){payDraft.doc.supplierId=sup.id;payDraft.doc.amount=Math.round(amt*1000)/1000;payDraft.doc.date=date}
 else{
  receiptSeqCounter=mlNextNo(receiptSeqCounter,supplierPayments,'proofNo');
  var proof=(typeof formatNextReceiptSerial==='function')?formatNextReceiptSerial():receiptSeqCounter;
  receiptSeqCounter++;
  payDraft.doc={id:'PAY-'+Date.now()+'-'+Math.random().toString(36).slice(2,5),supplierId:sup.id,date:date,
   time:(typeof localTimeStr==='function'?localTimeStr():''),amount:Math.round(amt*1000)/1000,proofNo:proof};
  supplierPayments.unshift(payDraft.doc);
 }
 if(!save()){toast('⚠️ تعذّر الحفظ');return}
 toast('✅ تم حفظ سند الدفع رقم '+docNo(payDraft.doc.proofNo));
 window._lastSavedPaymentId=payDraft.doc.id;
 // الجولة 27 (طلب محمد): بعد حفظ سند دفع المستحق تُفرّغ جميع الخلايا لسند جديد
 payDraft={mode:'new',doc:null,supplierId:''};
 renderPayForm();
 return true;
};
window.r23PayNewBtn=function(){
 if(payDirty()){r28UnsavedGuard(function(){r23PaySave()},function(){r23PayNew()});return}
 r23PayNew();
};
window.r23PayPrintCurrent=function(){
 if(!requirePerm('supplier.paymentPrint'))return;
 var doc=(payDraft&&payDraft.doc)||supplierPayments.find(function(x){return x.id===window._lastSavedPaymentId});
 if(doc&&typeof printSupplierPaymentReceipt==='function')printSupplierPaymentReceipt(doc.id);
 else toast('⚠️ احفظ سند الدفع أولاً للطباعة');
};
window.r23PayDelete=function(){
 var sel=Array.from(document.querySelectorAll('.pay-chk:checked')).map(function(c){return payList[+c.dataset.i]});
 if(!sel.length)return;
 if(cancelPaymentsR23(sel)){toast('🚫 تم إلغاء سندات الدفع المحددة وعكس أثرها');r23PayFilter()}
};
window.r23PayPrintSel=function(){
 if(!requirePerm('supplier.paymentPrint'))return;
 var sel=Array.from(document.querySelectorAll('.pay-chk:checked')).map(function(c){return payList[+c.dataset.i]});
 if(!sel.length){toast('⚠️ حدد سند دفع للطباعة');return}
 if(typeof buildSupplierPaymentPrint==='function'&&typeof printDocsStacked==='function'){
  printDocsStacked(sel.map(function(p){return buildSupplierPaymentPrint(p)}),'payments',sel,'supplier.paymentPrint');return}
 sel.forEach(function(p){if(typeof printSupplierPaymentReceipt==='function')printSupplierPaymentReceipt(p.id)});
};
// ===== التقارير بنوع السند =====
window.r23Reports=function(){if(!requirePerm('screen.reports'))return;window.__r23ScreenPerm='screen.reports';document.getElementById('r23Screen').dataset.usScreen='reports';
 if(currentScreenId()!=='r23Screen')prevScreen=currentScreenId();
 show('<div class="r23-wrap r26-compact r26-rep"><div class="r23-main"><div class="r23-title">'+dynTitleSpan('reports','شاشة التقارير')+'</div>'+
 '<div class="r23-bar"><label>نوع السند</label><select id="repType" onchange="r23RepFilter()">'+
 '<option value="sale">بيع</option><option value="disposal">إتلاف</option><option value="supply">توريد</option><option value="supRet">مرتجع مورد</option><option value="saleRet">مرتجع بيع</option><option value="exchange">تبديل سلع</option><option value="payment">دفع مستحقات</option></select>'+
 '<label>من تاريخ</label><input type="date" id="repFrom" onchange="r23RepFilter()"><label>إلى تاريخ</label><input type="date" id="repTo" onchange="r23RepFilter()"></div>'+
 '<div class="r23-scroll"><table class="r23-table" data-tbl="repList"><colgroup><col style="width:5%"><col style="width:7%"><col style="width:10%"><col style="width:13%"><col style="width:8%"><col style="width:41%"><col style="width:16%"></colgroup><thead>'+
 '<tr class="r23-searchrow"><td>'+selAllBox('rep-chk','r23RepSel')+'</td><td>'+statusFilter('rqStatus','r23RepFilter()')+'</td><td>'+xw('<input id="rqNo" oninput="r23RepFilter()">')+'</td><td>'+xw('<input id="rqDate" oninput="r23RepFilter()">')+'</td><td>'+xw('<input id="rqSupNo" oninput="r23RepFilter()">')+'</td><td>'+xw('<input id="rqSupName" oninput="r23RepFilter()">')+'</td><td>'+xw('<input id="rqTotal" oninput="r23RepFilter()">')+'</td></tr>'+
 '<tr><th>تحديد</th><th>الحالة</th><th>رقم السند</th><th>تاريخ السند</th><th>رقم المورد</th><th>اسم المورد</th><th>إجمالي السند</th></tr></thead><tbody id="repBody"></tbody></table></div>'+
 '<div class="r23-tot" id="repTot"></div>'+
 '<div class="r25-btnbar"><button class="r23-btn" onclick="r23RepPrint()">طباعة</button><button class="r23-btn" onclick="r23RepDelete()">حذف</button>'+backBtn()+'</div></div></div>');
 r23RepFilter();
};
var repCtx={type:'sale',list:[]};
function repSelected(){
 if(dbOn()&&repCtx.selIds){
  var coll=repCtx.type==='payment'?'supplierPayments':DOC_COLLECTION[repCtx.type];
  var byId={};repCtx.list.forEach(function(r){byId[String(r.rec.id)]=r.rec});
  return Array.from(repCtx.selIds).map(function(id){
   return byId[id]||dbWrap(coll,dbQuerySync('getRecord',{collection:coll,id:id}));
  }).filter(Boolean);
 }
 return Array.from(document.querySelectorAll('.rep-chk:checked')).map(function(c){return repCtx.list[+c.dataset.i].rec});
}
window.r23RepSel=function(){if(document.querySelectorAll('.rep-chk:checked').length&&!canDo('reports.select')){document.querySelectorAll('.rep-chk:checked').forEach(function(c){c.checked=false});requirePerm('reports.select')}
 if(dbOn()&&repCtx.selIds){
  document.querySelectorAll('.rep-chk').forEach(function(c){
   var r=repCtx.list[+c.dataset.i];if(!r)return;
   if(c.checked)repCtx.selIds.add(String(r.rec.id));else repCtx.selIds.delete(String(r.rec.id));
  });
 }
 r23SyncSelAll('rep-chk')};
window.r23RepFilter=function(){if(!canDo('screen.reports')){var b=document.getElementById('repBody');if(b)b.innerHTML='';return}
 var type=document.getElementById('repType').value;
 var from=document.getElementById('repFrom').value,to=document.getElementById('repTo').value;
 var q=function(id){var e=document.getElementById(id);return e?e.value.trim():''};
 if(dbOn()){
  // qa65: التقارير بصفحات من القاعدة كقوائم السندات — لا جوب كل السندات
  // ولا رسم كل الصفوف (كان ١١٢ ثانية عند ١٦٥ ألف فاتورة)
  var coll=type==='payment'?'supplierPayments':DOC_COLLECTION[type];
  var opts={collection:coll,page:0,pageSize:VIRT_PAGE};
  if(q('rqStatus'))opts.cancelled=q('rqStatus')==='cancelled';
  if(q('rqNo'))opts.docNo=q('rqNo');
  if(q('rqDate'))opts.dateContains=q('rqDate');
  if(q('rqSupNo'))opts.supplierCode=q('rqSupNo');
  if(q('rqSupName'))opts.supplierNameContains=q('rqSupName');
  if(q('rqTotal'))opts.totalContains=q('rqTotal');
  if(from)opts.dateFrom=from;
  if(to)opts.dateTo=to;
  var res=dbQuerySync('queryDocs',opts);
  var toRow=function(d){
   var rec=dbWrap(coll,d);
   if(type==='payment'){var sp=paySupplier(rec);
    return{rec:rec,no:rec.proofNo,date:rec.date,code:sp.code,name:sp.name,total:rec.amount};}
   return{rec:rec,no:DOCS[type].no(rec),date:rec.date,code:rec.supplierCode||'',
    name:rec.supplierName||'',total:docTotal(rec,type)};
  };
  var rows=res.docs.map(toRow);
  repCtx={type:type,list:rows,total:res.total,opts:opts,page:0,
   selIds:(repCtx.type===type&&repCtx.selIds)||new Set()};
  window.repCtx=repCtx;
  var rowHtml=function(r,i){
   var checked=repCtx.selIds.has(String(r.rec.id))?' checked':'';
   return '<tr'+cancCls(r.rec)+' onclick="var c=this.querySelector(\'.rep-chk\');c.checked=!c.checked;r23RepSel()"><td><input type="checkbox" class="rep-chk" data-i="'+i+'"'+checked+' onclick="event.stopPropagation();r23RepSel()"></td>'+statusCell(r.rec)+'<td>'+esc(docNo(r.no))+'</td><td>'+esc(mlShowDate(r.date)||'')+'</td><td>'+esc(r.code)+'</td><td>'+esc(r.name)+'</td><td>'+money(r.total)+'</td></tr>';
  };
  repCtx.rowHtml=rowHtml;
  document.getElementById('repBody').innerHTML=(rows.map(rowHtml).join('')||'<tr><td colspan="7">لا توجد سندات</td></tr>');
  var sums=res.sumsActive;
  var totVal=type==='sale'?sums.totalAmount:(type==='saleRet'?sums.totalSell:
   (type==='payment'?sums.paid:sums.totalCost));
  document.getElementById('repTot').innerHTML='<table data-tbl="repList"><tr><td>عدد السندات: '+sums.count+'</td><td>المجموع: '+money(totVal)+'</td></tr></table>';
  virtAttach('repBody',function(){
   var ctx=repCtx;if(!ctx||ctx.loading||ctx.list.length>=ctx.total)return;
   ctx.loading=true;
   try{
    var o=Object.assign({},ctx.opts,{page:ctx.page+1});
    var r2=dbQuerySync('queryDocs',o);
    if(r2.docs.length){
     ctx.page++;
     var start=ctx.list.length;
     var more=r2.docs.map(toRow);
     ctx.list=ctx.list.concat(more);
     document.getElementById('repBody').insertAdjacentHTML('beforeend',
       more.map(function(r,j){return ctx.rowHtml(r,start+j)}).join(''));
    }else ctx.total=ctx.list.length;
   }finally{ctx.loading=false}
  });
  r23RepSel();
  return;
 }
 var rows=[];
 if(type==='payment'){
  rows=supplierPayments.map(function(p){var s=paySupplier(p);return{rec:p,no:p.proofNo,date:p.date,code:s.code,name:s.name,total:p.amount}});
 }else{
  rows=DOCS[type].list().map(function(d){return{rec:d,no:DOCS[type].no(d),date:d.date,code:d.supplierCode||'',name:d.supplierName||'',total:docTotal(d,type)}});
 }
 // التاريخ له الأولوية كما في البرنامج السابق: عند وجود مدى تاريخ يُطبَّق وحده على التاريخ
 rows=rows.filter(function(r){
  if(!statusMatch(r.rec,q('rqStatus')))return false;
  if(q('rqTotal')&&!match(money(r.total),q('rqTotal')))return false;
  if(from&&String(r.date)<from)return false;
  if(to&&String(r.date)>to)return false;
  if(q('rqNo')&&docNo(r.no)!==q('rqNo'))return false;
  if(q('rqDate')&&!match(r.date||'',q('rqDate')))return false;
  if(q('rqSupNo')&&String(r.code)!==q('rqSupNo'))return false;
  if(q('rqSupName')&&!match(r.name,q('rqSupName')))return false;
  return true;
 });
 repCtx={type:type,list:rows};window.repCtx=repCtx;
 document.getElementById('repBody').innerHTML=(rows.map(function(r,i){return '<tr'+cancCls(r.rec)+' onclick="var c=this.querySelector(\'.rep-chk\');c.checked=!c.checked;r23RepSel()"><td><input type="checkbox" class="rep-chk" data-i="'+i+'" onclick="event.stopPropagation();r23RepSel()"></td>'+statusCell(r.rec)+'<td>'+esc(docNo(r.no))+'</td><td>'+esc(mlShowDate(r.date)||'')+'</td><td>'+esc(r.code)+'</td><td>'+esc(r.name)+'</td><td>'+money(r.total)+'</td></tr>'}).join('')||'<tr><td colspan="7">لا توجد سندات</td></tr>')+emptyRows(7,3);
 document.getElementById('repTot').innerHTML='<table data-tbl="repList"><tr><td>عدد السندات: '+rows.filter(function(r){return !r.rec.cancelled}).length+'</td><td>المجموع: '+money(rows.filter(function(r){return !r.rec.cancelled}).reduce(function(a,r){return a+num(r.total)},0))+'</td></tr></table>';
 r23RepSel();
};
window.r23RepDelete=function(){
 if(!requirePerm('reports.bulkDelete'))return;
 if(repCtx.type!=='payment'&&!requirePermAny([DEL_PERM[repCtx.type],docPerm(repCtx.type,'del')].filter(Boolean)))return;
 if(repCtx.type==='payment'&&!requirePermAny(['supplier.bulkDelete','supplier.paymentDelete']))return;
 var sel=repSelected();
 if(!sel.length){toast('⚠️ حدد سنداً واحداً على الأقل للحذف');return}
 var done=repCtx.type==='payment'?cancelPaymentsR23(sel,true):cancelDocsR23(repCtx.type,sel,true);
 if(done){toast('🚫 تم إلغاء السندات المحددة وعكس أثرها');r23RepFilter()}
};
window.r23RepPrint=function(){
 var repPrintKey={sale:'sale.print',disposal:'disposal.print',saleRet:'returns.print',supply:'supply.print',supRet:'supRet.print',exchange:'exchange.print',payment:'supplier.paymentPrint'}[repCtx.type];
 var repBulkKey={sale:'sale.bulkPrint',disposal:'disposal.bulkPrint',saleRet:'returns.bulkPrint',supRet:'supRet.bulkPrint',exchange:'exchange.bulkPrint'}[repCtx.type];
 // qa47: طباعة محدد التقارير بصلاحية واحدة: تقارير أو نوع (محدد/طباعة)
 if(!requirePermAny(['reports.bulkPrint',repBulkKey,repPrintKey].filter(Boolean)))return;
 var sel=repSelected();
 if(!sel.length){toast('⚠️ حدد سنداً واحداً على الأقل للطباعة');return}
 var map={sale:[typeof buildSalesInvoicePrint==='function'?buildSalesInvoicePrint:null,'sales','sale.print'],
  saleRet:[typeof buildReturnPrint==='function'?buildReturnPrint:null,'returns','returns.print'],
  supply:[typeof buildSupplyInvoicePrint==='function'?buildSupplyInvoicePrint:null,'supply','supply.print'],
  supRet:[typeof buildSupplierReturnPrint==='function'?buildSupplierReturnPrint:null,'supplierReturns','supRet.print'],
  exchange:[typeof buildExchangePrint==='function'?buildExchangePrint:null,'exchange','exchange.print'],
  disposal:[typeof buildDisposalPrint==='function'?buildDisposalPrint:null,'disposal','disposal.print'],
  payment:[typeof buildSupplierPaymentPrint==='function'?buildSupplierPaymentPrint:null,'payments','supplier.paymentPrint']};
 var m=map[repCtx.type];
 if(m&&m[0]&&typeof printDocsStacked==='function')printDocsStacked(sel.map(function(d){return m[0](d)}),m[1],sel,null);
};
// طلب محمد: الخلية فوق عنوان أي عمود في جداول البرنامج خلية بحث وفلترة عرض
function syncMlSelAll(table){
 var box=table.querySelector('.ml-selall-filter');if(!box)return;
 var boxes=Array.from(table.querySelectorAll('tbody tr')).filter(function(tr){
   return getComputedStyle(tr).display!=='none';
 }).map(function(tr){return tr.querySelector('input[type=checkbox]')}).filter(Boolean);
 var n=boxes.filter(function(c){return c.checked}).length;
 box.checked=boxes.length>0&&n===boxes.length;
 box.indeterminate=n>0&&n<boxes.length;
}
window.syncMlSelAll=syncMlSelAll;
function applyTableFilters(table){
 var row=table.querySelector('tr.ml-filter-row');if(!row)return;
 var vals=Array.from(row.cells).map(function(td){var i=td.querySelector('input:not([type=checkbox]),select');return i?i.value.trim():''});
 if(!vals.some(Boolean)){table.querySelectorAll('tbody tr').forEach(function(tr){tr.style.display=''});syncMlSelAll(table);return}
 table.querySelectorAll('tbody tr').forEach(function(tr){
  if(tr.cells.length===1&&tr.cells[0].colSpan>1){tr.style.display='';return}
  var show=true;
  vals.forEach(function(v,ci){if(!v||!show)return;var td=tr.cells[ci];var txt=td?td.textContent.trim():'';
   if(v==='__active__'){if(txt!=='فعال')show=false}
   else if(v==='__cancelled__'){if(txt!=='ملغي')show=false}
   else if(!match(txt,v))show=false});
  tr.style.display=show?'':'none';
 });
 syncMlSelAll(table);
}
function decorateTableFilters(root){
 (root||document).querySelectorAll('table').forEach(function(table){
  if(table.dataset.mlFilterReady)return;
  if(table.classList.contains('r23-table')||table.classList.contains('r27-sup-pop-table')||
     table.classList.contains('inv-print-table')||table.classList.contains('tr-table'))return;
  if(table.closest('#printInvoiceArea,#printChoiceModal,#printPreviewBox,#invDesignPreviewWrap,.thermal-receipt,#r23Pop'))return;
  var thead=table.tHead,tbody=table.tBodies&&table.tBodies[0];
  if(!thead||!tbody||!thead.rows.length)return;
  if(thead.querySelector('tr.ml-filter-row,tr.r23-searchrow')){table.dataset.mlFilterReady='1';return}
  var head=thead.rows[thead.rows.length-1];
  var tr=document.createElement('tr');tr.className='ml-filter-row';
  Array.from(head.cells).forEach(function(th){
   var td=document.createElement('td');
   if(th.colSpan>1)td.colSpan=th.colSpan;
   var label=(th.textContent||'').trim();
   if(th.classList.contains('bulk-th')||label==='تحديد'){
    td.innerHTML='<input type="checkbox" class="ml-selall-filter" title="تحديد الكل">';
    var _cb=td.querySelector('input');
    _cb.addEventListener('click',function(){
     // qa49: الهدف يُلتقط قبل الحلقة؛ مزامنة المربع عند كل change كانت
     // تقلب حالته (1 من 3 = جزئي) فتتوقف الحلقة عند أول صف
     var _target=_cb.checked;
     table.querySelectorAll('tbody tr').forEach(function(tr){
      if(getComputedStyle(tr).display==='none')return;
      var c=tr.querySelector('input[type=checkbox]');
      if(c&&c.checked!==_target){c.checked=_target;c.dispatchEvent(new Event('change',{bubbles:true}))}
     });
     syncMlSelAll(table);
    });
   }
   else if(/^(حذف|تعديل|Edit|Delete)/.test(label)||['عرض','إجراءات','طباعة'].includes(label)){td.innerHTML=''}
   else if(label==='الحالة'||label==='حالة'){
    td.innerHTML='<select title="الحالة"><option value="">الكل ▼</option><option value="__active__">فعال</option><option value="__cancelled__">ملغي</option></select>';
   }else{
    td.innerHTML='<input type="text" title="بحث وفلترة" autocomplete="off">';
   }
   var inp=td.querySelector('input:not([type=checkbox]),select');
   if(inp){inp.addEventListener('input',function(){applyTableFilters(table)});
    inp.addEventListener('change',function(){applyTableFilters(table)})}
   tr.appendChild(td);
  });
  thead.insertBefore(tr,head);
  table.dataset.mlFilterReady='1';
  try{new MutationObserver(function(){applyTableFilters(table)}).observe(tbody,{childList:true})}catch(e){}
 });
}
window.decorateTableFilters=decorateTableFilters;
// طلب محمد: البرنامج كاملاً يتناسب مع أي شاشة كزووم إن/أوت، لا يتحرك شيء من مكانه
function applyAppZoom(){
 // qa55 (طلب محمد 15:18): المشهد نفسه على كل مقاس كزووم إن/أوت — الكل يكبر
 // ويصغر بنفس التناسق وأماكن كل زر وخلية ثابتة، وبلا شريط تمرير يمين/يسار
 // في أي شاشة مهما ضاقت؛ لا أرضية توقف التصغير ولا تمرير أفقي أبداً
 var w=window.innerWidth||1360,h=window.innerHeight||860;
 var z=Math.min(2.5,Math.min(w/1360,h/860));
 document.documentElement.style.zoom=String(Math.round(z*10000)/10000);
 document.documentElement.style.overflowX='hidden';
 document.body.style.overflowX='hidden';
 if(typeof fitSixRows==='function')requestAnimationFrame(fitSixRows);
 if(typeof mlFitLinked==='function')requestAnimationFrame(mlFitLinked);
}
window.fitSixRows=function(){
 // qa38: 6 صفوف بيانات كاملة ظاهرة كحد أقصى في كل جدول، والباقي بالتمرير
 document.querySelectorAll('.r23-scroll,.table-container').forEach(function(box){
  if(box.closest('#r23Pop'))return;
  var table=box.querySelector('table');if(!table)return;
  var rows=Array.from(table.querySelectorAll('tbody tr')).filter(function(tr){
   return tr.offsetHeight>0&&getComputedStyle(tr).display!=='none'&&!tr.classList.contains('r25-empty')});
  if(rows.length<=6){box.style.maxHeight='';box.style.height='';return}
  var head=table.tHead?table.tHead.offsetHeight:0;
  var sum=head;for(var i=0;i<6;i++)sum+=rows[i].offsetHeight;
  box.style.maxHeight=(sum+6)+'px';
  if(getComputedStyle(box).height&&box.classList.contains('r25-inq-scroll'))box.style.height=(sum+6)+'px';
  // qa47: تحقق فعلي أن الصف السادس كامل داخل الحاوية (التفاف اسم مورد طويل
  // أو شريط تمرير قد يأكل جزءاً) ووسّع بالقدر الناقص فقط
  for(var k=0;k<3;k++){
   var br=box.getBoundingClientRect(),rr=rows[5].getBoundingClientRect();
   var deficit=rr.bottom-(br.bottom-2);
   if(!(deficit>0.5))break;
   var cur=parseFloat(box.style.maxHeight)||sum+6;
   box.style.maxHeight=(cur+deficit+2)+'px';
   if(box.classList.contains('r25-inq-scroll'))box.style.height=box.style.maxHeight;
  }
 });
};
window.applyAppZoom=applyAppZoom;
window.addEventListener('resize',applyAppZoom);
// ===== التهيئة وربط القائمة =====
function init(){
 // ترميم سندات تبديل قديمة محفوظة محلياً (خصم سالب/بلا معرّف مورد)
 try{(exchangeDocs||[]).forEach(function(d){var changed=false;
   var sup=suppliers.find(function(x){return String(x.code)===String(d.supplierCode||'')});
   if(sup&&!d.supplierId){d.supplierId=sup.id;changed=true}
   (d.items||[]).forEach(function(l){if(sup&&!l.supplierId)l.supplierId=sup.id;
     ['totalCost','totalSell','total'].forEach(function(k){if(num(l[k])<0){l[k]=Math.abs(num(l[k]));changed=true}});
     if(!l.mode)l.mode='add'});
   if(changed){var add=(d.items||[]).filter(function(l){return l.mode!=='deduct'}).reduce(function(a,l){return a+num(l.totalCost)},0);
     var ded=(d.items||[]).filter(function(l){return l.mode==='deduct'}).reduce(function(a,l){return a+num(l.totalCost)},0);
     d.totalAdd=Math.round(add*1000)/1000;d.totalDeduct=Math.round(ded*1000)/1000;d.totalCost=Math.round((add-ded)*1000)/1000;
     d.excessAmount=d.totalCost>0?d.totalCost:0}
 })}catch(e){}
 applyAppZoom();
 var moveSupBulk=function(){
  var slot=document.getElementById('supBulkSlot');
  var bar=document.querySelector('.bulk-bar[data-for="suppliersTableBody"]');
  if(slot&&bar&&bar.parentElement!==slot)slot.appendChild(bar);
  decorateTableFilters(document);
 };
 document.addEventListener('DOMContentLoaded',function(){moveSupBulk();setTimeout(moveSupBulk,300);setTimeout(moveSupBulk,1200)});
 setTimeout(moveSupBulk,300);setTimeout(moveSupBulk,1200);
 var _fitT=null;
 try{new MutationObserver(function(){decorateTableFilters(document);
   clearTimeout(_fitT);_fitT=setTimeout(function(){if(typeof fitSixRows==='function')fitSixRows()},60);
 }).observe(document.body,{childList:true,subtree:true})}catch(e){}
 // الجولة 27: حذف «الشاشة الرئيسية والاستعلام» القديمة نهائياً، وأي طلب لها
 // (تسجيل الدخول، زر رئيسية/رجوع، تنقل داخلي) يفتح شاشة الاستعلام الجديدة مباشرة
 var oldMain=document.getElementById('mainScreen');if(oldMain)oldMain.remove();
 decorateSupplierArrows();
 function clearScreenFilters(root){
   if(!root)return;
   root.querySelectorAll('tr.ml-filter-row input,tr.ml-filter-row select').forEach(function(i){i.value=''});
   root.querySelectorAll('table').forEach(function(t){if(t.querySelector('tr.ml-filter-row'))applyTableFilters(t)});
   if(root.id==='storageScreen'){
     ['storageSearchItemNo','storageSearchBarcode','storageSearchName'].forEach(function(x){var e=document.getElementById(x);if(e)e.value=''});
     if(typeof renderStorageTable==='function')try{renderStorageTable()}catch(e){}
     root.querySelectorAll('table').forEach(function(t){if(t.querySelector('tr.ml-filter-row'))applyTableFilters(t)});
   }
 }
 window.clearScreenFilters=clearScreenFilters;
 if(typeof window.openSupplierAccountView==='function'){
   var origOpenAcc=window.openSupplierAccountView;
   window.openSupplierAccountView=function(){var r=origOpenAcc.apply(this,arguments);clearScreenFilters(document.getElementById('supplierAccountView'));return r};
 }
 // qa38: كل طريق لشاشة قديمة مكررة يفتح الجديدة المقابلة (دخول/رجوع/استدعاء مباشر)
 var OLD_TO_NEW={mainScreen:function(){r23Inquiry()},saleScreen:function(){r23Docs('sale')},
  returnsScreen:function(){r23Docs('saleRet')},storageScreen:function(){r23Storage()},
  reportsScreen:function(){r23Reports()},exchangeScreen:function(){r23Docs('exchange')}};
 var OLD_NAV={mainScreen:'navMainBtn',saleScreen:'navSaleBtn',returnsScreen:'navReturnsBtn',
  storageScreen:'navStorageBtn',reportsScreen:'navReportsBtn',exchangeScreen:'navExchangeBtn'};
 function resetLeftScreen(id){
  var cur=document.querySelector('.screen-card.active');
  if(!cur||cur.id===id||cur.id==='r23Screen'||cur.id==='settingsScreen'||cur.id==='loginScreen'||cur.id==='homeScreen')return;
  if(cur.id==='entryScreen'&&!cur.classList.contains('mode-invoice'))try{clearEntryForm(true,'__internal')}catch(e){}
  cur.querySelectorAll('input[type=checkbox]:checked').forEach(function(c){if(c.matches(ML_SEL_BOXES)){c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}))}});
  cur.querySelectorAll('input[type=text],input:not([type])').forEach(function(i){
   if(i.readOnly||i.disabled||!i.value||cur.id==='entryScreen')return;
   i.value='';i.dispatchEvent(new Event('input',{bubbles:true}))});
 }
 window.navigateTo=function(id){
  resetLeftScreen(id);
  if(OLD_TO_NEW[id]){
   if(typeof currentUser==='undefined'||!currentUser)return origNavigate.call(this,'loginScreen');
   document.querySelectorAll('.sidebar .btn-yellow').forEach(function(b){b.classList.remove('active-nav')});
   var nb=document.getElementById(OLD_NAV[id]);if(nb)nb.classList.add('active-nav');
   return OLD_TO_NEW[id]();
  }
  if(id==='r23Screen'){
   // حاوية الشاشات الجديدة: لا تُفعَّل إلا بصلاحية محتواها الحالي
   if(window.__r23ScreenPerm&&typeof canDo==='function'&&canDo(window.__r23ScreenPerm)){
    document.querySelectorAll('.screen-card').forEach(function(s){s.classList.remove('active')});
    document.getElementById('r23Screen').classList.add('active');
 if(typeof fitSixRows==='function')requestAnimationFrame(fitSixRows);
    if(typeof hideSidebarDrawer==='function')hideSidebarDrawer();
    return;
   }
   return window.__openFirstAllowedScreen();
  }
  var r=origNavigate.apply(this,arguments);
  var scr=document.getElementById(id);
  if(scr&&scr.classList.contains('active'))clearScreenFilters(scr);
  return r;
 };
 // qa38: أول شاشة مصرّحة (جديدة دائماً) — للدخول ولإخراج من سُحبت صلاحيته
 window.__openFirstAllowedScreen=function(){
  if(typeof currentUser==='undefined'||!currentUser)return origNavigate.call(this,'loginScreen');
  var routes=[
   ['screen.home',function(){openHomeScreen()}],
   ['screen.main',function(){r23Inquiry()}],
   ['screen.sale',function(){r23Docs('sale')}],
   ['screen.disposal',function(){r23Docs('disposal')}],
   ['screen.settings',function(){origNavigate.call(this,'settingsScreen')}],
   ['screen.returns',function(){r23Docs('saleRet')}],
   ['screen.storage',function(){r23Storage()}],
   ['screen.inventory',function(){r23Inventory()}],
   ['screen.undel',function(){r23Undel()}],
   ['screen.suppliers',function(){origNavigate.call(this,'suppliersScreen')}],
   ['screen.movements',function(){origNavigate.call(this,'movementsScreen')}],
   ['screen.entry',function(){origNavigate.call(this,'entryScreen')}],
   ['screen.reports',function(){r23Reports()}],
   ['screen.exchange',function(){r23Docs('exchange')}],
   ['screen.supply',function(){r23Docs('supply')}],
   ['screen.payments',function(){r23Payments()}],
   ['screen.supRet',function(){r23Docs('supRet')}]
  ];
  for(var i=0;i<routes.length;i++){
   if(typeof canDo==='function'&&canDo(routes[i][0]))return routes[i][1].call(this);
  }
  // بلا أي شاشة: ابقَ على الدخول وفرّغ محتوى الشاشات
  window.__r23ScreenPerm=null;
  var root=document.getElementById('r23Root');if(root)root.innerHTML='';
  origNavigate.call(this,'loginScreen');
  if(typeof showPermDenied==='function')showPermDenied('screen.main');
 };
 var host=document.createElement('section');
 host.id='r23Screen';host.className='screen-card';
 host.innerHTML='<div id="r23Host"></div>';
 var main=document.querySelector('main')||document.body;
 main.appendChild(host);
 document.getElementById('r23Root').remove();
 host.querySelector('#r23Host').id='r23Root';
 // حذف زر دفع مستحق والأزرار بجانبه من حساب كل مورد
 ['openPayDueBtn','openSupplyInvoicesBtn','supplierReturnOpenBtn'].forEach(function(id){var e=document.getElementById(id);if(e)e.remove()});
 document.querySelectorAll('#supplierAccountView button').forEach(function(b){if(/تقرير مرتجعات المورد/.test(b.textContent))b.remove()});
 // أزرار القائمة الجانبية بالشكل الجديد
 var nav=document.getElementById('fixedSidebar');
 function addBtn(id,label,fn,afterId,navKey){
   if(document.getElementById(id))return;
   var b=document.createElement('button');b.className='btn-yellow';b.id=id;b.textContent=label;b.onclick=fn;
   if(navKey)b.setAttribute('data-nav-key',navKey);
   var after=afterId&&document.getElementById(afterId);
   if(after&&after.parentNode)after.parentNode.insertBefore(b,after.nextSibling);else nav.appendChild(b);
 }
 var oldSup=document.getElementById('navSupplyInvoiceBtn');if(oldSup)oldSup.remove();
 window.openSupplyEntry=function(){r23Docs('supply')};
 var map={navMainBtn:function(){r23Inquiry()},navStorageBtn:function(){r23Storage()},
  navSaleBtn:function(){r23Docs('sale')},navReturnsBtn:function(){r23Docs('saleRet')},
  navExchangeBtn:function(){r23Docs('exchange')},navReportsBtn:function(){r23Reports()}};
 Object.keys(map).forEach(function(id){var e=document.getElementById(id);if(e)e.onclick=map[id]});
 var supBtn=document.getElementById('navSuppliersBtn');
 if(supBtn){supBtn.textContent='شاشة الموردين'}
 addBtn('navSupplyBtn','شاشة فاتورة التوريد',function(){r23Docs('supply')},'navEntryBtn','supply');
 addBtn('navSupRetBtn','شاشة مرتجعات الموردين',function(){r23Docs('supRet')},'navSupplyBtn','supRet');
 addBtn('navPaymentsBtn','شاشة دفع مستحقات الموردين',function(){r23Payments()},'navSuppliersBtn','payments');
 addBtn('navDisposalBtn','شاشة الإتلاف',function(){r23Docs('disposal')},'navSaleBtn','disposal');
 addBtn('navInventoryBtn','شاشة الجرد',function(){r23Inventory()},'navStorageBtn','inventory');
 addBtn('navUndelBtn','إرجاع الحذف',function(){r23Undel()},'navInventoryBtn','undel');
 if(typeof applySidebarOrder==='function')applySidebarOrder();
 if(typeof applyScreenNames==='function')applyScreenNames();
 var ret=document.getElementById('navReturnsBtn');if(ret&&!ret.getAttribute('data-nav-key'))ret.textContent='شاشة مرتجعات البيع';
 var main2=document.getElementById('navMainBtn');if(main2)main2.textContent='شاشة الاستعلام';
 var stor=document.getElementById('navStorageBtn');if(stor)stor.textContent='شاشة التخزين';
 // القائمة فوق كل شيء دائماً
 var st=document.createElement('style');
 st.textContent='#fixedSidebar{z-index:9000 !important;top:auto !important;bottom:8px !important}body:has(.modal-backdrop.open) #fixedSidebar,body:has(.r23-pop.open) #fixedSidebar{z-index:400 !important}';
 document.head.appendChild(st);
 // Enter: ينقل للخلية التالية متخطياً العرض والأزرار (الأزرار بالماوس فقط)
 document.addEventListener('keydown',function(e){
   if(e.key!=='Enter')return;
   var t=e.target;
   if(!t||!t.tagName)return;
   // qa49: Ctrl+Enter من أي حقل في نموذج سند الأصناف يحفظ كزر الحفظ تماماً
   var _inDocForm=draft&&draft.mode!=='view'&&document.getElementById('dfBody')&&
     t.closest&&t.closest('#r23Screen')&&!t.closest('#r23Pop')&&
     !document.querySelector('.modal-backdrop.open')&&
     !(document.getElementById('r23Pop')&&document.getElementById('r23Pop').classList.contains('open'));
   if((e.ctrlKey||e.metaKey)&&_inDocForm){e.preventDefault();e.stopPropagation();r23DocSave();return}
   // qa49: Enter على زر مركّز يفعّله مرة واحدة؛ Shift+Enter تنقل للخلف كما كان،
   // وزر له معالج Enter خاص يبقى على معالجه
   if(t.tagName==='BUTTON'){
     if(e.shiftKey)return;
     if(t.hasAttribute&&t.hasAttribute('onkeydown'))return;
     e.preventDefault();e.stopPropagation();if(!t.disabled)t.click();return;
   }
   if(!document.getElementById('r23Screen').classList.contains('active'))return;
   if(t.tagName!=='INPUT'&&t.tagName!=='SELECT'&&t.tagName!=='TEXTAREA')return;
   e.preventDefault();e.stopPropagation();
   if(t.id==='payFormAmount'){if(typeof r23PaySave==='function')r23PaySave();return}
   if(t.closest&&t.closest('#dfBody')&&window.r23PriceLeaveGuard&&r23PriceLeaveGuard(t))return;
   if(t.dataset&&t.dataset.field==='sell'&&draft&&draft.type==='supply'&&draft.mode!=='view'){
     var sl=draft.lines[+t.dataset.row];
     if(marginLow(sl)){warnMarginLow(sl);t.focus();return}
     var qe=document.querySelector('#dfBody input[data-field="qty"][data-row="'+t.dataset.row+'"]');
     if(qe){qe.focus();if(qe.select)qe.select()}return;
   }
   // باركود صحيح + Enter (سكانر أو يدوي): انتقل فوراً للخلية التالية
   if(t.dataset&&t.dataset.field==='barcode'&&draft&&draft.mode!=='view'&&!e.shiftKey){r23BarcodeEnter(+t.dataset.row,t);return}
   if(t.dataset&&t.dataset.field==='itemNo'&&draft&&(draft.type==='sale'||draft.type==='disposal')&&draft.mode!=='view'&&!e.shiftKey){r23ItemNoEnter(+t.dataset.row,t);return}
   // بيع: Enter بعد الكمية يذهب للصف التالي في خلية الباركود مباشرة
   if(t.dataset&&t.dataset.field==='qty'&&draft&&(draft.type==='sale'||draft.type==='disposal')&&draft.mode!=='view'&&!e.shiftKey){
     var r=+t.dataset.row;
     if(r>=draft.lines.length-1){draft.lines.push(emptyLine());r23RenderLines()}
     var nb=document.querySelector('#dfBody input[data-field="barcode"][data-row="'+(r+1)+'"]');
     if(nb)nb.focus();
     return;
   }
   var cells=Array.from(document.querySelectorAll('#r23Screen input:not([readonly]):not([type=checkbox]),#r23Screen input[data-field="sell"],#r23Screen select:not([disabled]),#r23Screen textarea:not([readonly])')).filter(function(x){return x.offsetParent!==null});
   var i=cells.indexOf(t);
   var next=e.shiftKey?cells[i-1]:cells[i+1];
   if(next){next.focus();if(next.select)next.select()}
   else if(!e.shiftKey&&draft&&draft.mode!=='view'&&document.getElementById('dfBody')){draft.lines.push(emptyLine());r23RenderLines();
     var rows=document.querySelectorAll('#dfBody tr');var last=rows[rows.length-1];if(last){var f=last.querySelector('input');if(f)f.focus()}}
 },true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
