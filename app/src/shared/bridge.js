// @ts-check
// جسر محدود بين وحدة النواة وباقي الوحدات ومعالجات onclick داخل HTML.
//
// لماذا يوجد؟ شرائح النواة تتشارك حالة معجمية واحدة (977 إعلاناً: دوال وحالة)
// وترقيعات لاحقة من وحدات الموردين/السندات/الملف المشترك، فجُمعت في وحدة
// نواة واحدة (انظر tools/assemble-renderer.js). الوحدات الأخرى وonclick
// تحتاج أسماء النواة على window كما كانت في النطاق العام قبل التقسيم،
// وبنفس دلالة الربط الحيّ:
// - الدوال وحالة let: getter/setter على ربط النواة نفسه، فترقيع
//   window.navigateTo = ... من وحدة لاحقة يبدّل ما تستدعيه النواة داخلياً
//   كما كان يحدث في النطاق العام، وتعيين users = [...] يحدّث الربط لا نسخة.
// - ثوابت const: getter فقط، فالتعيين من خارجها يفشل كما كان يفشل أصلاً.
// لا يُعرَّض أي شيء آخر، ولا وصول إلى Node من الواجهة.

/**
 * @param {Record<string, unknown>} bindings كائن بخصائص getter/setter لكل إعلان نواة
 * @returns {string[]} أسماء تعذّر تعريضها (خصائص window غير قابلة للتعريف)
 */
export function exposeCore(bindings) {
  const failed = [];
  for (const name of Object.keys(bindings)) {
    const desc = Object.getOwnPropertyDescriptor(bindings, name);
    if (!desc) continue;
    try {
      Object.defineProperty(window, name, {
        get: desc.get, set: desc.set, configurable: true, enumerable: true,
      });
    } catch (e) { failed.push(name); }
  }
  if (failed.length) console.error('bridge: could not expose', failed);
  return failed;
}
