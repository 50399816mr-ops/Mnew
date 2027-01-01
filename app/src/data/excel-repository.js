// @ts-check
// طبقة repository للبيانات: الواجهة الوحيدة التي تعرف جسر Electron الأصلي
// (window.electronExcel / window.electronExport من preload).
//
// حدودها مقصودة وضيقة: لا تغيّر صيغة البيانات ولا سلوك الحفظ الفوري ولا
// الملف المشترك إطلاقاً؛ هي تمرير مباشر بنفس التوقيعات والنتائج، حتى يمكن
// غداً استبدال مخزن Excel خلفها دون لمس منطق الأعمال. كل مستدعٍ في النواة
// ووحدة الملف المشترك يمرّ من هنا بدل الاسم العام.

/** @returns {any} جسر Excel الأصلي أو null خارج Electron (متصفح/file) */
function excelBridge() {
  return (typeof window !== 'undefined' && window.electronExcel) ? window.electronExcel : null;
}

/** @returns {any} جسر التصدير/الطباعة الأصلي أو null خارج Electron */
function dbBridge() {
  return (typeof window !== 'undefined' && window.electronDb) ? window.electronDb : null;
}
function exportBridge() {
  return (typeof window !== 'undefined' && window.electronExport) ? window.electronExport : null;
}

export const excelRepository = {
  /** الجسر الخام نفسه لمن يحتاج توقيعاته كما هي (حفظ/استحضار/ربط/مشترك). */
  bridge: excelBridge,
  /** جسر التصدير (Access/PDF) كما هو. */
  exportBridge,
  dbBridge,
  /** @returns {boolean} هل نعمل داخل Electron بجسر Excel متاح؟ */
  isAvailable() { return !!excelBridge(); },
};
