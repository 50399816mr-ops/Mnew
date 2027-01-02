// ترجمة نصوص شاشات السندات والتخزين المكتوبة بالعربية مباشرة (بلا data-i18n).
// تطابق تام للنص، ولا تمسّ خلايا البيانات ولا المطبوعات.
(function(){
 var D={
 'القوائم':'Menus','مصمم البرنامج: Master-Leader':'Designer: Master-Leader',
 'شاشة البيع':'Sales','شاشة التوريد':'Supply','شاشة مرتجع البيع':'Sales return','شاشة مرتجع المبيعات':'Sales return','شاشة مرتجع الموردين':'Supplier return','شاشة تبديل السلع':'Exchange','شاشة الإتلاف':'Disposal','شاشة إتلاف السلع':'Disposal','شاشة التخزين':'Storage','شاشة الموردين':'Suppliers','شاشة التقارير':'Reports','شاشة الإعدادات':'Settings','شاشة المدفوعات':'Payments','شاشة الاستعلام':'Inquiry','شاشة استرجاع المحذوفات':'Restore deleted','سلة المحذوفات':'Recycle bin','حركات الأصناف':'Item movements','تعريف الأصناف':'Item definition','طباعة الأرصدة':'Print balances',
 'البيع':'Sales','التوريد':'Supply','مرتجع البيع':'Sales return','مرتجع الموردين':'Supplier return','تبديل السلع':'Exchange','الإتلاف':'Disposal','التخزين':'Storage','الموردين':'Suppliers','التقارير':'Reports','الإعدادات':'Settings','المدفوعات':'Payments','استعلام':'Inquiry',
 'حفظ':'Save','سند جديد':'New document','إضافة':'Add','تعديل':'Edit','حذف':'Delete','عرض':'View','طباعة':'Print','طباعة المحدد':'Print selected','رجوع':'Back','إلغاء':'Cancel','موافق':'OK','تأكيد':'Confirm','بحث':'Search','استرجاع':'Restore','حذف نهائي':'Delete permanently','الحفظ قبل الخروج':'Save and exit','الخروج وعدم تعديل البيانات':'Exit without saving',
 'الكل':'All','الكل ▼':'All ▼','فعال':'Active','ملغي':'Cancelled','تحديد':'Select','الحالة':'Status','رقم السند':'Doc no.','تاريخ السند':'Date','إجمالي السند':'Total','مسلسل':'No.','مسلسل السند':'Doc serial','التاريخ':'Date','من':'From','إلى':'To','من تاريخ':'From date','إلى تاريخ':'To date',
 'الباركود':'Barcode','رقم الصنف':'Item no.','اسم الصنف':'Item name','الوحدة':'Unit','الشد':'Pack','سعر البيع':'Sell price','سعر التكلفة':'Cost','تكلفة الوحدة':'Unit cost','الكمية':'Quantity','الرصيد':'Stock','الرصيد بالحبة':'Stock (pcs)','رصيد الوحدة':'Unit stock','إجمالي بيع الصنف':'Line total','إجمالي تكلفة الصنف':'Line cost','إجمالي الصنف':'Line total','هامش الربح':'Margin','نسبة الربح':'Margin %','تاريخ الانتهاء':'Expiry date','رقم المورد':'Supplier no.','اسم المورد':'Supplier name','المورد':'Supplier','المجموع':'Total','المبلغ':'Amount','البيان':'Description','ملاحظات':'Notes','بدون وحدة':'No unit','العملية':'Operation','المستخدم':'User','نوع السند':'Type'
 };
 var store=new WeakMap(),busy=false;
 function skip(el){return !el||el.closest('script,style,#printInvoiceArea,[class*="toast"]')||(el.closest('td')&&!el.closest('button'))&&!el.closest('tfoot')}
 function node(n,en){
  if(!en){if(store.has(n)){n.nodeValue=store.get(n);store.delete(n)}return}
  var raw=n.nodeValue,key=raw.replace(/\s+/g,' ').trim();
  if(!key||!Object.prototype.hasOwnProperty.call(D,key)||skip(n.parentElement))return;
  store.set(n,raw);n.nodeValue=raw.replace(raw.trim(),D[key]);
 }
 function walk(root,en){
  if(root.nodeType===3)return node(root,en);
  if(root.nodeType!==1)return;
  var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),n;while((n=w.nextNode()))node(n,en);
 }
 function isEn(){return document.documentElement.lang==='en'}
 new MutationObserver(function(list){
  list.forEach(function(m){
   if(m.type==='attributes'){walk(document.body,isEn());return}
   if(isEn())m.addedNodes.forEach(function(x){walk(x,true)});
  });
 }).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['lang']});
})();
