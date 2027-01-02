// الصلاحيات: نظام الصلاحيات الشامل ونوافذه
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 6365-7216) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ===== الجولة الأخيرة: نظام صلاحيات شامل لكل مستخدم =====
    // كل عنصر: [المفتاح، الاسم المعروض، مسموح افتراضياً للمستخدم العادي كما كان قبل هذه الجولة]
    // المسؤول الافتراضي كامل الصلاحيات دائماً ولا يمكن قفله. أي مسؤول آخر:
    // كل صلاحياته محددة تلقائياً، والمسؤول الافتراضي وحده يستطيع تغيير اختياراتها.
    // من لم تُحدَّد صلاحياته بعد يحتفظ بسلوكه الحالي تماماً (الافتراضي أدناه) حتى يغيّره المسؤول.
    // الصلاحيات تُحفظ داخل سجل المستخدم نفسه (users في ذاكرة التطبيق المحلية) ولا تدخل ملف Excel.
    const PERM_CATALOG = [
      ['screens', 'صلاحيات عرض الشاشات (ما يظهر لكل مستخدم)', [
        ['screen.home', 'عرض الشاشة الرئيسية', 1],
        ['screen.settings', 'عرض شاشة الضبط', 1], ['screen.main', 'عرض شاشة الاستعلام', 1],
        ['screen.entry', 'عرض شاشة تعريف الأصناف', 0], ['screen.supply', 'عرض شاشة فاتورة التوريد', 1],
        ['screen.sale', 'عرض شاشة البيع', 1], ['screen.disposal', 'عرض شاشة الإتلاف', 1], ['screen.returns', 'عرض شاشة مرتجعات البيع', 1],
        ['screen.supRet', 'عرض شاشة مرتجعات الموردين', 0], ['screen.storage', 'عرض شاشة التخزين', 1], ['screen.inventory', 'عرض شاشة الجرد', 1], ['screen.undel', 'عرض شاشة إرجاع الحذف', 0],
        ['screen.suppliers', 'عرض شاشة الموردين', 1], ['screen.payments', 'عرض شاشة دفع مستحقات الموردين', 1],
        ['screen.reports', 'عرض شاشة التقارير', 0], ['screen.exchange', 'عرض شاشة تبديل السلع', 0],
        ['screen.movements', 'عرض شاشة حركات الأصناف', 1]
      ]],
      ['home', 'الشاشة الرئيسية', [
        ['home.openScreens', 'فتح الشاشات بالضغط على أسمائها في الشاشة الرئيسية', 1]
      ]],
      ['settings', 'شاشة الضبط والتفضيلات الشخصية', [
        ['settings.lang', 'اختيار اللغة', 1], ['settings.theme', 'اختيار الوضع (نهاري/ليلي)', 1],
        ['settings.font', 'اختيار نوع الخط', 1], ['settings.menuHide', 'مدة اختفاء القائمة الجانبية', 1],
        ['settings.colors', 'تخصيص ألوان الخلايا', 1], ['settings.dateFormat', 'صيغة التاريخ', 1],
        ['settings.decimals', 'عدد الأصفار العشرية', 1], ['settings.background', 'خلفية الشاشات المتحركة', 1],
        ['settings.deviceBg', 'اختيار خلفية من الجهاز / إزالتها', 1], ['settings.unitScale', 'حجم خلايا الوحدات', 1],
        ['settings.screenNames', 'تعديل مسمى الشاشات', 1], ['settings.sidebarOrder', 'تعديل ترتيب القائمة الجانبية', 1],
        ['settings.homeCards', 'تعديل ترتيب الشاشات في الشاشة الرئيسية وحجم كارت كل شاشة ونوع خطه وحجمه ولونه ولون خلفية زره', 1],
        ['settings.branding', 'تعديل اسم التطبيق وخطوطه وألوانه', 1], ['settings.designerName', 'تعديل اسم المصمم', 0],
        ['settings.editOwnData', 'تعديل بيانات المستخدم (اسمه وباسوورده)', 1]
      ]],
      ['users', 'المستخدمون والصلاحيات', [
        ['users.open', 'فتح نافذة المستخدمين', 1], ['users.add', 'إضافة مستخدم جديد', 0],
        ['users.editOthers', 'تعديل بيانات مستخدم آخر', 0], ['users.delete', 'حذف مستخدم', 0],
        ['users.permissions', 'الصلاحيات للمستخدمين (تحديد الصلاحيات)', 0],
        ['users.changeRole', 'تعيين دور مسؤول لمستخدم جديد', 0],
        ['users.select', 'تحديد المستخدمين بمربع التحديد', 0], ['users.bulkDelete', 'حذف المحدد من المستخدمين', 0]
      ]],
      ['invoiceDesign', 'تصميم الفواتير', [
        ['invoiceDesign.open', 'فتح تعديل شكل الفواتير', 0], ['invoiceDesign.a4', 'تصميم فواتير A4', 0],
        ['invoiceDesign.cashier80', 'تصميم كاشير 80', 0], ['invoiceDesign.cashier58', 'تصميم كاشير 58', 0],
        ['invoiceDesign.save', 'حفظ الاسم واللوجو والتصميم', 0], ['invoiceDesign.logo', 'تغيير / حذف اللوجو', 0],
        ['invoiceDesign.watermark', 'تغيير / حذف العلامة المائية', 0], ['invoiceDesign.reset', 'استعادة التصميم الافتراضي', 0]
      ]],
      ['excel', 'Excel والبيانات', [
        ['excel.bind', 'ربط ملف Excel بجانب التطبيق', 0], ['excel.exportTop', 'تصدير كامل البيانات (PDF / Excel) من الأعلى', 0],
        ['excel.importTop', 'استيراد كامل البيانات من الأعلى', 0], ['excel.exportMain', 'تصدير التخزين كملف Excel', 0],
        ['excel.importMain', 'استيراد التخزين من ملف Excel', 0],
        ['excel.shareChoose', 'تنفيذ زر اختيار الملف المشترك', 0],
        ['excel.shareOff', 'تنفيذ زر إيقاف المشاركة والتحول إلى ملف الحفظ الجانبي', 0],
        ['excel.shareChooseView', 'عرض زر اختيار الملف المشترك', 0],
        ['excel.shareOffView', 'عرض زر إيقاف المشاركة والتحول إلى ملف الحفظ الجانبي', 0]
      ]],
      ['entry', 'شاشة تعريف الأصناف', [
        ['entry.search', 'البحث بالباركود / رقم الصنف في الإدخال', 0], ['entry.save', 'حفظ تعريف الأصناف / التوريد', 0],
        ['entry.addUnit', 'إضافة وحدة (سطر) في الإدخال', 0], ['entry.deleteUnit', 'حذف وحدة محددة في الإدخال', 0],
        ['entry.selectUnit', 'تحديد الوحدات بمربع التحديد في الإدخال', 0], ['entry.addBarcode', 'إضافة باركود إضافي للوحدة', 0],
        ['entry.margin', 'هامش الربح ومربع قفل سعر البيع', 0], ['entry.prices', 'تعديل التكلفة وسعر البيع في الإدخال', 0],
        ['entry.clear', 'تفريغ حقول الإدخال', 0], ['entry.chooseSupplier', 'اختيار المورد في الإدخال', 0],
        ['entry.unitPicker', 'اختيار الوحدة من المنتقي', 0], ['entry.addCustomUnit', 'إضافة وحدة جديدة إلى قائمة الوحدات', 0],
        ['entry.clearUnitLine', 'إفراغ سطر الوحدة من المنتقي', 0]
      ]],
      ['sale', 'سندات البيع — إضافة وتعديل وحذف', [
        ['sale.search', 'البحث بالباركود في البيع', 1], ['sale.addLine', 'إضافة صنف للفاتورة', 1],
        ['sale.saveInvoice', 'حفظ الفاتورة', 1], ['sale.print', 'طباعة الفاتورة', 1],
        ['sale.salesLog', 'فتح سجل البيع', 1], ['sale.viewInvoice', 'فتح / عرض فاتورة بيع', 1],
        ['sale.rangePrint', 'طباعة من / الى (فواتير البيع)', 1], ['sale.rangeDelete', 'مسح من / الى (فواتير البيع)', 0],
        ['sale.resetCounter', 'تصفير عداد الفواتير', 0], ['sale.select', 'تحديد الفواتير / السطور بمربع التحديد', 1],
        ['sale.bulkDelete', 'حذف المحدد (بيع)', 0], ['sale.bulkPrint', 'طباعة المحدد (بيع)', 1],
        ['sale.edit', 'تعديل فاتورة بيع محفوظة', 1], ['sale.delete', 'حذف / إلغاء فاتورة بيع', 0],
        ['sale.deleteLine', 'حذف سطر من الفاتورة الحالية', 1], ['sale.clear', 'تفريغ حقول البيع', 1],
        ['sale.unitChoice', 'اختيار وحدة الصنف في البيع', 1]
      ]],
      ['disposal', 'سندات الإتلاف — إضافة وتعديل وحذف', [
        ['disposal.save', 'حفظ سند الإتلاف', 1], ['disposal.print', 'طباعة سند الإتلاف', 1],
        ['disposal.view', 'فتح / عرض سند إتلاف', 1],
        ['disposal.rangePrint', 'طباعة من / الى (سندات الإتلاف)', 1], ['disposal.rangeDelete', 'مسح من / الى (سندات الإتلاف)', 0],
        ['disposal.resetCounter', 'تصفير عداد سندات الإتلاف', 0], ['disposal.select', 'تحديد سندات الإتلاف / السطور بمربع التحديد', 1],
        ['disposal.bulkDelete', 'حذف المحدد (إتلاف)', 0], ['disposal.bulkPrint', 'طباعة المحدد (إتلاف)', 1],
        ['disposal.edit', 'تعديل سند إتلاف محفوظ', 1], ['disposal.delete', 'حذف / إلغاء سند إتلاف', 0],
        ['disposal.deleteLine', 'حذف سطر من سند الإتلاف الحالي', 1]
      ]],
      ['inventory', 'شاشة الجرد وتقرير الجرد', [
        ['inventory.reportPrint', 'طباعة تقرير الجرد', 1]
      ]],
      ['undel', 'شاشة إرجاع الحذف', [
        ['undel.restore', 'إرجاع السندات المحذوفة إلى فعال', 0],
        ['undel.print', 'طباعة سندات إرجاع الحذف', 1],
        ['undel.select', 'تحديد سندات إرجاع الحذف بمربع التحديد', 1]
      ]],
      ['returns', 'سندات مرتجع البيع — إضافة وتعديل وحذف', [
        ['returns.addLine', 'إضافة صنف للمرتجع', 1], ['returns.save', 'حفظ المرتجع', 1],
        ['returns.print', 'طباعة المرتجع', 1], ['returns.report', 'فتح تقرير مرتجعات البيع', 1],
        ['returns.view', 'عرض مرتجع بيع', 1], ['returns.rangePrint', 'طباعة من / الى (مرتجعات)', 1],
        ['returns.rangeDelete', 'مسح من / الى (مرتجعات)', 0], ['returns.counter', 'فتح عداد المرتجعات', 0],
        ['returns.clearCounter', 'مسح المرتجعات من العداد (المحدد / الكل)', 0],
        ['returns.select', 'تحديد المرتجعات بمربع التحديد', 1], ['returns.bulkDelete', 'حذف المحدد (مرتجعات)', 0],
        ['returns.bulkPrint', 'طباعة المحدد (مرتجعات)', 1], ['returns.edit', 'تعديل مرتجع بيع محفوظ', 0], ['returns.delete', 'حذف / إلغاء مرتجع بيع', 0],
        ['returns.deleteLine', 'حذف سطر من المرتجع الحالي', 1], ['returns.clear', 'تفريغ حقول المرتجعات', 1]
      ]],
      ['main', 'الشاشة الرئيسية والاستعلام', [
        ['main.query', 'الاستعلام عن صنف (باركود / رقم / اسم)', 1], ['main.clear', 'رجوع / مسح البحث في الاستعلام', 1],
        ['main.lowStock', 'تقرير ما قارب على الانتهاء', 1]
      ]],
      ['storage', 'شاشة التخزين والتعديل', [
        ['storage.search', 'البحث في التخزين', 1], ['storage.editItem', 'تعديل صنف من التخزين', 0],
        ['storage.deleteItem', 'حذف صنف من التخزين', 0], ['storage.select', 'تحديد الأصناف بمربع التحديد', 0],
        ['storage.bulkDelete', 'حذف المحدد من التخزين', 0], ['storage.barcodeList', 'عرض كل باركودات الوحدة', 1],
        ['storage.editSave', 'حفظ تعديلات الصنف', 0], ['storage.editAddUnit', 'إضافة وحدة أثناء تعديل الصنف', 0],
        ['storage.editDeleteUnit', 'حذف وحدة أثناء تعديل الصنف', 0], ['storage.editAddBarcode', 'إضافة باركود أثناء تعديل الصنف', 0],
        ['storage.editMargin', 'هامش الربح أثناء تعديل الصنف', 0],
        ['storage.lowStockSelect', 'تحديد أصناف تقرير ما قارب على الانتهاء', 0],
        ['storage.lowStockBulkDelete', 'حذف المحدد من تقرير ما قارب على الانتهاء', 0],
        ['storage.balancePrint', 'طباعة الأرصدة من التخزين', 1]
      ]],
      ['suppliers', 'شاشة الموردين', [
        ['suppliers.search', 'البحث عن مورد', 1], ['suppliers.add', 'إضافة مورد جديد', 0],
        ['suppliers.edit', 'تعديل مورد', 0], ['suppliers.delete', 'حذف مورد', 0],
        ['suppliers.select', 'تحديد الموردين بمربع التحديد', 0], ['suppliers.bulkDelete', 'حذف المحدد من الموردين', 0],
        ['suppliers.list', 'عرض قائمة الموردين', 1], ['suppliers.openAccount', 'فتح حساب المورد', 1],
        ['suppliers.viewSupplierReturnsReport', 'تقرير مرتجعات المورد من حسابه', 1]
      ]],
      ['supplierPay', 'سندات دفع المستحقات وحساب المورد — إضافة وتعديل وحذف', [
        ['supplier.payOpen', 'فتح نافذة دفع مستحق', 1], ['supplier.paySave', 'حفظ دفع مستحق', 0],
        ['supplier.paymentEdit', 'تعديل سند دفع مستحق', 0], ['supplier.paymentDelete', 'حذف / إلغاء سند دفع مستحق', 0],
        ['supplier.paymentView', 'عرض سند دفع مستحق', 1],
        ['supplier.paymentPrint', 'طباعة إثبات دفع', 1], ['supplier.payRangePrint', 'طباعة من / الى (مدفوعات المورد)', 1],
        ['supplier.payRangeDelete', 'مسح من / الى (مدفوعات المورد)', 0],
        ['supplier.resetReceiptCounter', 'تصفير عداد أرقام إثبات الدفع', 0],
        ['supplier.accountPrint', 'طباعة كامل حساب المورد', 1],
        ['supplier.select', 'تحديد المدفوعات بمربع التحديد', 0], ['supplier.bulkDelete', 'حذف المحدد من المدفوعات', 0]
      ]],
      ['supply', 'سندات فواتير التوريد — إضافة وتعديل وحذف', [
        ['supply.open', 'فتح نافذة فواتير التوريد', 1], ['supply.view', 'عرض فاتورة توريد', 1],
        ['supply.add', 'إضافة وحفظ فاتورة توريد جديدة', 1], ['supply.edit', 'تعديل فاتورة توريد محفوظة', 1],
        ['supply.print', 'طباعة فاتورة توريد', 1], ['supply.delete', 'حذف / إلغاء فاتورة توريد', 0],
        ['supply.deleteLine', 'حذف سطر من فاتورة التوريد الحالية', 1],
        ['supply.rangePrint', 'طباعة من / الى (توريد)', 1], ['supply.rangeDelete', 'مسح من / الى (توريد)', 0],
        ['supply.select', 'تحديد فواتير التوريد بمربع التحديد', 0], ['supply.bulkDelete', 'حذف المحدد من فواتير التوريد', 0]
      ]],
      ['supRet', 'سندات مرتجع المورد — إضافة وتعديل وحذف', [
        ['supRet.open', 'فتح مرتجع للمورد', 0], ['supRet.addLine', 'إضافة صنف إلى مرتجع المورد', 0],
        ['supRet.save', 'حفظ مرتجع المورد', 0], ['supRet.print', 'طباعة مرتجع المورد', 0],
        ['supRet.report', 'فتح تقرير مرتجعات الموردين', 0], ['supRet.view', 'عرض مرتجع مورد', 0],
        ['supRet.rangePrint', 'طباعة من / الى (مرتجع مورد)', 0], ['supRet.rangeDelete', 'مسح من / الى (مرتجع مورد)', 0],
        ['supRet.clearCounter', 'مسح مرتجعات المورد من العداد', 0], ['supRet.resetCounter', 'تصفير عداد مرتجعات الموردين', 0],
        ['supRet.edit', 'تعديل مرتجع مورد محفوظ / سطر منه', 0], ['supRet.delete', 'حذف / إلغاء مرتجع مورد', 0], ['supRet.deleteLine', 'حذف سطر من مرتجع المورد الحالي', 0],
        ['supRet.select', 'تحديد مرتجعات المورد بمربع التحديد', 0], ['supRet.bulkDelete', 'حذف المحدد (مرتجع مورد)', 0],
        ['supRet.bulkPrint', 'طباعة المحدد (مرتجع مورد)', 0], ['supRet.clear', 'تفريغ حقول مرتجع المورد', 0]
      ]],
      ['exchange', 'سندات تبديل السلع — إضافة وتعديل وحذف', [
        ['exchange.search', 'البحث في تبديل السلع', 0], ['exchange.addLine', 'إضافة إلى سند التبديل', 0],
        ['exchange.save', 'حفظ سند التبديل', 0], ['exchange.print', 'طباعة سند التبديل', 0],
        ['exchange.report', 'فتح تقرير سندات التبديل', 0], ['exchange.view', 'عرض سند تبديل', 0],
        ['exchange.rangePrint', 'طباعة من / الى (تبديل)', 0], ['exchange.rangeDelete', 'مسح من / الى (تبديل)', 0],
        ['exchange.counter', 'فتح عداد سندات التبديل', 0], ['exchange.clearCounter', 'مسح سندات التبديل من العداد', 0],
        ['exchange.edit', 'تعديل سند تبديل محفوظ / سطر منه', 0], ['exchange.delete', 'حذف / إلغاء سند تبديل', 0], ['exchange.addUnit', 'إضافة وحدة في التبديل', 0],
        ['exchange.deleteUnit', 'حذف وحدة محددة في التبديل', 0], ['exchange.selectUnit', 'تحديد الوحدات بمربع التحديد في التبديل', 0],
        ['exchange.deleteLine', 'حذف سطر من سند التبديل الحالي', 0],
        ['exchange.select', 'تحديد سندات التبديل بمربع التحديد', 0], ['exchange.bulkDelete', 'حذف المحدد (تبديل)', 0],
        ['exchange.bulkPrint', 'طباعة المحدد (تبديل)', 0], ['exchange.clear', 'تفريغ حقول التبديل', 0],
        ['exchange.chooseSupplier', 'اختيار المورد في التبديل', 0], ['exchange.margin', 'هامش الربح في التبديل', 0],
        ['exchange.unitPicker', 'اختيار الوحدة في التبديل', 0]
      ]],
      ['movements', 'حركات الأصناف', [
        ['movements.search', 'بحث وعرض حركات الأصناف', 1], ['movements.print', 'طباعة حركات الأصناف', 1],
        ['movements.clear', 'تفريغ حقول حركات الأصناف', 1]
      ]],
      ['reports', 'التقارير', [
        ['reports.tabSales', 'تبويب عرض المبيعات', 0], ['reports.tabPayments', 'تبويب عرض المدفوعات', 0],
        ['reports.tabSaleReturns', 'تبويب عرض مرتجعات البيع', 0], ['reports.tabSupplierReturns', 'تبويب عرض مرتجعات الموردين', 0],
        ['reports.tabExtra', 'تبويب مجاميع إضافية', 0], ['reports.printSummary', 'طباعة ملخص التقرير', 0],
        ['reports.exportExcel', 'تصدير التقرير Excel', 0],
        ['reports.periodSales', 'عرض مبيعات الفترة', 0], ['reports.periodSalesPrint', 'طباعة فواتير الفترة', 0],
        ['reports.periodReturns', 'عرض مرتجعات الفترة', 0], ['reports.periodReturnsPrint', 'طباعة مرتجعات الفترة', 0],
        ['reports.periodPayments', 'عرض مدفوعات الفترة', 0], ['reports.periodPaymentsPrint', 'طباعة مدفوعات الفترة', 0],
        ['reports.periodSupplierReturns', 'عرض مرتجع الموردين للفترة', 0], ['reports.periodSupplierReturnsPrint', 'طباعة مرتجع الموردين للفترة', 0],
        ['reports.openSalesLog', 'فتح فواتير البيع من التقارير', 0], ['reports.openReturns', 'فتح المرتجعات من التقارير', 0],
        ['reports.openPayments', 'فتح المدفوعات من التقارير', 0], ['reports.openSupplierReturns', 'فتح مرتجع الموردين من التقارير', 0],
        ['reports.select', 'تحديد سجلات التقارير بمربع التحديد', 0], ['reports.bulkDelete', 'حذف المحدد من التقارير', 0],
        ['reports.bulkPrint', 'طباعة المحدد من التقارير', 0]
      ]],
      ['printTypes', 'أنواع الطباعة', [
        ['print.a4', 'الطباعة على طابعة عادية A4', 1], ['print.roll80', 'الطباعة كاشير / رول 80mm', 1],
        ['print.roll58', 'الطباعة كاشير / رول 58mm', 1]
      ]]
    ];
    const PERM_LABELS = {};
    const PERM_LEGACY_DEFAULT = {};
    PERM_CATALOG.forEach(sec => sec[2].forEach(it => {
      PERM_LABELS[it[0]] = it[1];
      PERM_LEGACY_DEFAULT[it[0]] = !!it[2];
    }));
    const SCREEN_PERM = {
      homeScreen: 'screen.home',
      settingsScreen: 'screen.settings', mainScreen: 'screen.main', entryScreen: 'screen.entry',
      saleScreen: 'screen.sale', returnsScreen: 'screen.returns', storageScreen: 'screen.storage',
      suppliersScreen: 'screen.suppliers', reportsScreen: 'screen.reports',
      exchangeScreen: 'screen.exchange', movementsScreen: 'screen.movements'
    };
    // مفاتيح جديدة ترث اختيار المستخدم المحفوظ لمفتاحها القديم المقابل إن وُجد،
    // حتى لا يفقد مستخدم حالي صلاحية كان يملكها ولا يكتسب ما كان ممنوعاً عنه
    const PERM_ALIAS = {
      'screen.supply': 'supply.open', 'screen.supRet': 'supRet.report',
      'screen.payments': 'supplier.payOpen', 'supplier.paymentView': 'supplier.paymentPrint',
      // qa51: صلاحيات الإتلاف/الجرد الجديدة ترث اختيار البيع/التخزين المحفوظ
      // فلا يفقد مستخدم قائم (ومدير بصلاحيات محفوظة) ما كان يملكه ولا يكتسب ممنوعاً
      'screen.disposal': 'screen.sale', 'disposal.save': 'sale.saveInvoice',
      'disposal.print': 'sale.print', 'disposal.view': 'sale.viewInvoice',
      'disposal.rangePrint': 'sale.rangePrint', 'disposal.rangeDelete': 'sale.rangeDelete',
      'disposal.resetCounter': 'sale.resetCounter', 'disposal.select': 'sale.select',
      'disposal.bulkDelete': 'sale.bulkDelete', 'disposal.bulkPrint': 'sale.bulkPrint',
      'disposal.edit': 'sale.edit', 'disposal.delete': 'sale.delete',
      'disposal.deleteLine': 'sale.deleteLine',
      'screen.inventory': 'screen.storage', 'inventory.reportPrint': 'storage.balancePrint',
      // qa60: عرض إرجاع الحذف وطباعته يرثان الجرد، وإجراء الإرجاع نفسه بلا وراثة
      'screen.undel': 'screen.inventory', 'undel.print': 'inventory.reportPrint'
    };
    function allPermsTrue() {
      const p = {};
      Object.keys(PERM_LEGACY_DEFAULT).forEach(k => { p[k] = true; });
      return p;
    }
    function canDoFor(user, key) {
      if (!user || !key) return false;
      if (isDefaultMaster(user)) return true; // المسؤول الافتراضي كامل دائماً ولا يمكن قفله
      const p = user.permissions;
      const hasP = p && typeof p === 'object' && !Array.isArray(p);
      const pCount = hasP ? Object.keys(p).length : 0;
      // مسؤول غير افتراضي بلا تحديد محفوظ أصلاً: كل صلاحياته محددة تلقائياً
      if (user.role === 'admin' && !pCount) return true;
      if (hasP && Object.prototype.hasOwnProperty.call(p, key)) return !!p[key];
      const alias = PERM_ALIAS[key];
      if (alias && hasP && Object.prototype.hasOwnProperty.call(p, alias)) return !!p[alias];
      // qa45: كائن صلاحيات موجود (ولو جزئي/فارغ لمستخدم عادي) لا يمنح
      // افتراضيات قديمة؛ الافتراضي فقط لمن لا كائن له، أو كائن كامل قديم
      // (واجهة الحفظ تكتب كل المفاتيح) ينقصه مفتاح أُضيف لاحقاً
      if (user.role === 'admin') return false;
      if (hasP && pCount < 20) return false;
      return !!PERM_LEGACY_DEFAULT[key];
    }
    function canDo(key) { return canDoFor(currentUser, key); }
    function showPermDenied(key) {
      const label = key && PERM_LABELS[key] ? PERM_LABELS[key] : '';
      showToast('⛔ ليس لديك صلاحية للوصول' + (label ? ' إلى «' + label + '»' : '') + '. ارجع إلى مسؤول النظام.');
      try { SoundFX.warn(); } catch (e) {}
    }
    function closePermDeniedModal() {
      const modal = document.getElementById('permDeniedModal');
      if (modal) modal.classList.remove('open');
    }
    function requirePerm(key) {
      if (!key) return true;
      if (!currentUser) return false;
      if (canDo(key)) return true;
      showPermDenied(key);
      return false;
    }
    // qa38: صلاحيات مجتمعة برسالة تسمّي كل الناقص بدل فشل صامت نسبياً
    function requirePermsAll(keys) {
      if (!currentUser) return false;
      const missing = (keys || []).filter(k => !canDo(k));
      if (!missing.length) return true;
      showToast('⛔ هذه الطباعة تحتاج الصلاحيات معاً: ' +
        (keys || []).map(k => '«' + (PERM_LABELS[k] || k) + '»').join(' + ') +
        ' — الناقص عندك: ' + missing.map(k => '«' + (PERM_LABELS[k] || k) + '»').join('، ') +
        ' (إضافة إلى صلاحية نوع الورق عند اختيار الطابعة). ارجع إلى مسؤول النظام.');
      try { SoundFX.warn(); } catch (e) {}
      return false;
    }
    function requirePermAny(keys) {
      if (!currentUser) return false;
      if ((keys || []).some(k => canDo(k))) return true;
      showPermDenied((keys || [])[0]);
      return false;
    }
    function rangePermKey(section, mode) {
      const map = {
        sales: ['sale.rangePrint', 'sale.rangeDelete'], disposal: ['disposal.rangePrint', 'disposal.rangeDelete'], returns: ['returns.rangePrint', 'returns.rangeDelete'],
        payments: ['supplier.payRangePrint', 'supplier.payRangeDelete'],
        allPayments: ['supplier.paymentPrint', 'supplier.payRangeDelete'],
        supply: ['supply.rangePrint', 'supply.rangeDelete'],
        supplierReturns: ['supRet.rangePrint', 'supRet.rangeDelete'],
        exchange: ['exchange.rangePrint', 'exchange.rangeDelete']
      };
      const pair = map[section];
      return pair ? (mode === 'delete' ? pair[1] : pair[0]) : null;
    }
    const BULK_PERM = {
      currentInvoiceTableBody: ['sale.select', 'sale.bulkDelete', null],
      currentReturnTableBody: ['returns.select', 'returns.bulkDelete', null],
      storageTableBody: ['storage.select', 'storage.bulkDelete', null],
      lowStockTableBody: ['storage.lowStockSelect', 'storage.lowStockBulkDelete', null],
      suppliersTableBody: ['suppliers.select', 'suppliers.bulkDelete', null],
      supplierPaymentsTableBody: ['supplier.select', 'supplier.bulkDelete', 'supplier.paymentPrint'],
      supplierInvoicesTableBody: ['supply.select', 'supply.bulkDelete', 'supply.print'],
      usersTableBody: ['users.select', 'users.bulkDelete', null],
      salesLogTableBody: ['sale.select', 'sale.bulkDelete', 'sale.bulkPrint'],
      reportSalesPeriodBody: ['reports.select', 'reports.bulkDelete', 'reports.bulkPrint'],
      reportReturnsPeriodBody: ['reports.select', 'reports.bulkDelete', 'reports.bulkPrint'],
      reportPaymentsPeriodBody: ['reports.select', 'reports.bulkDelete', 'reports.bulkPrint'],
      returnsReportBody: ['returns.select', 'returns.bulkDelete', 'returns.bulkPrint'],
      paymentsReportBody: ['reports.select', 'reports.bulkDelete', 'reports.bulkPrint'],
      returnEditBody: ['returns.select', 'returns.bulkDelete', null],
      currentSupplierReturnTableBody: ['supRet.select', 'supRet.bulkDelete', 'supRet.print'],
      supplierReturnsReportBody: ['supRet.select', 'supRet.bulkDelete', 'supRet.bulkPrint'],
      reportSupplierReturnsPeriodBody: ['reports.select', 'reports.bulkDelete', 'reports.bulkPrint'],
      supplierReturnEditBody: ['supRet.select', 'supRet.bulkDelete', null],
      currentExchangeTableBody: ['exchange.select', 'exchange.bulkDelete', 'exchange.print'],
      exchangeReportBody: ['exchange.select', 'exchange.bulkDelete', 'exchange.bulkPrint'],
      exchangeEditBody: ['exchange.select', 'exchange.bulkDelete', null]
    };
    function bulkPermKey(tbodyId, kind) {
      const row = BULK_PERM[tbodyId];
      if (!row) return null;
      return kind === 'select' ? row[0] : (kind === 'print' ? row[2] : row[1]);
    }
    // ===== نافذة الصلاحيات للمستخدمين =====
    let permEditTargetName = null;
    function openPermissionsUsersModal() {
      if (!requirePerm('users.permissions')) return;
      SoundFX.view();
      renderPermissionsUsersTable();
      document.getElementById('permissionsUsersModal').classList.add('open');
    }
    function closePermissionsUsersModal() {
      document.getElementById('permissionsUsersModal').classList.remove('open');
    }
    function renderPermissionsUsersTable() {
      const tbody = document.getElementById('permissionsUsersTableBody');
      if (!tbody) return;
      tbody.innerHTML = users.filter(canSeeUser).map(u => `
        <tr>
          <td>${escHtml(u.username)}</td>
          <td>${isDefaultMaster(u) ? 'مسؤول افتراضي (كامل الصلاحيات دائماً)' : (u.role === 'admin' ? 'مسؤول (كل الصلاحيات محددة، ويغيّرها المسؤول الافتراضي)' : (u.permissions ? 'مستخدم عادي (صلاحيات محددة)' : 'مستخدم عادي (الافتراضي كما كان)'))}</td>
          <td>${isDefaultMaster(u) ? '—' : `<button type="button" class="btn-yellow mini-btn natural-btn" onclick="openPermissionsEditModal('${encArg(u.username)}')">تحديد الصلاحيات</button>`}</td>
        </tr>`).join('');
    }
    function showPermTab(sectionId) {
      document.querySelectorAll('#permissionsEditTabs .perm-tab-btn').forEach(b =>
        b.classList.toggle('active-tab', b.getAttribute('data-perm-tab') === sectionId));
      document.querySelectorAll('#permissionsEditList .perm-section').forEach(sec =>
        sec.classList.toggle('active-panel', sec.getAttribute('data-perm-section') === sectionId));
    }
    function openPermissionsEditModal(encodedUsername) {
      if (!requirePerm('users.permissions')) return;
      const username = decodeURIComponent(encodedUsername);
      const target = users.find(u => u.username.toLowerCase() === username.toLowerCase());
      if (!target) return;
      if (isDefaultMaster(target)) { SoundFX.warn(); showToast('⛔ المسؤول الافتراضي كامل الصلاحيات دائماً ولا تُحدَّد صلاحياته.'); return; }
      if (target.role === 'admin' && !isDefaultMaster(currentUser)) {
        SoundFX.warn(); showToast('⛔ صلاحيات المسؤول لا يغيّرها إلا المسؤول الافتراضي.'); return;
      }
      if (!isDefaultMaster(currentUser) && currentUser && currentUser.username.toLowerCase() === target.username.toLowerCase()) {
        SoundFX.warn(); showToast('⛔ لا يمكنك تعديل صلاحيات نفسك. ارجع إلى مسؤول النظام.'); return;
      }
      permEditTargetName = target.username;
      const isAdminTarget = target.role === 'admin';
      document.getElementById('permissionsEditTitle').textContent = 'تحديد الصلاحيات — ' + target.username;
      document.getElementById('permissionsEditNote').textContent = isAdminTarget
        ? 'هذا المستخدم مسؤول: كل صلاحياته محددة تلقائياً، والمسؤول الافتراضي يستطيع تغيير اختياراتها من هنا. كل قسم في تبويب بالأعلى.'
        : 'علّم مربع التحديد بجانب كل عنصر لتفعيل صلاحية الوصول إليه، وأزل التعليم لمنع الوصول. كل قسم في تبويب بالأعلى. الشاشة غير المصرّحة لا تظهر في القائمة أصلاً، وأي فعل غير مصرّح (تعديل أو حذف أو حفظ سند) لا يُنفَّذ وتظهر رسالة أنه ليس لديه صلاحية ويجب الرجوع لمسؤول النظام أولاً.';
      document.getElementById('permissionsEditTabs').innerHTML = PERM_CATALOG.map(sec =>
        `<button type="button" class="btn-yellow mini-btn natural-btn perm-tab-btn" data-perm-tab="${sec[0]}" onclick="showPermTab('${sec[0]}')">${escHtml(sec[1])}</button>`).join('');
      const box = document.getElementById('permissionsEditList');
      box.innerHTML = PERM_CATALOG.map(sec => `
        <div class="perm-section" data-perm-section="${sec[0]}">
          <div class="perm-section-head">
            <span class="perm-section-title">${escHtml(sec[1])}</span>
            <button type="button" class="btn-yellow mini-btn natural-btn" onclick="togglePermSection('${sec[0]}', true)">تحديد الكل</button>
            <button type="button" class="btn-yellow mini-btn natural-btn" onclick="togglePermSection('${sec[0]}', false)">إلغاء الكل</button>
          </div>
          <div class="perm-items">
            ${sec[2].map(it => `
              <label class="perm-item">
                <input type="checkbox" class="perm-chk" data-perm-key="${it[0]}" ${canDoFor(target, it[0]) ? 'checked' : ''} />
                <span>${escHtml(it[1])}</span>
              </label>`).join('')}
          </div>
        </div>`).join('');
      showPermTab(PERM_CATALOG[0][0]);
      SoundFX.view();
      document.getElementById('permissionsEditModal').classList.add('open');
    }
    function closePermissionsEditModal() {
      document.getElementById('permissionsEditModal').classList.remove('open');
      permEditTargetName = null;
    }
    function togglePermSection(sectionId, val) {
      document.querySelectorAll(`[data-perm-section="${sectionId}"] .perm-chk:not(:disabled)`).forEach(c => { c.checked = !!val; });
    }
    function toggleAllPerms(val) {
      document.querySelectorAll('#permissionsEditList .perm-chk:not(:disabled)').forEach(c => { c.checked = !!val; });
    }
    // qa43: سقف صلاحيات المانح — غير المسؤول الافتراضي لا يمنح ما لا يملكه،
    // ولا يعدّل صلاحيات نفسه أبداً (تصعيد صلاحيات)
    function permGrantCapExceeded(target, perms) {
      if (isDefaultMaster(currentUser)) return null;
      if (currentUser && target && currentUser.username.toLowerCase() === target.username.toLowerCase())
        return 'self';
      const over = Object.keys(perms || {}).filter(k => perms[k] && !canDo(k));
      return over.length ? over : null;
    }
    function savePermissionsEdit() {
      if (!requirePerm('users.permissions')) return;
      const target = users.find(u => permEditTargetName && u.username.toLowerCase() === permEditTargetName.toLowerCase());
      if (!target) return;
      if (isDefaultMaster(target)) { SoundFX.warn(); showToast('⛔ المسؤول الافتراضي كامل الصلاحيات دائماً ولا تُحدَّد صلاحياته.'); return; }
      if (target.role === 'admin' && !isDefaultMaster(currentUser)) {
        SoundFX.warn(); showToast('⛔ صلاحيات المسؤول لا يغيّرها إلا المسؤول الافتراضي.'); return;
      }
      const perms = {};
      document.querySelectorAll('#permissionsEditList .perm-chk').forEach(c => {
        perms[c.getAttribute('data-perm-key')] = !!c.checked;
      });
      if (!Object.keys(perms).length) return; // qa43: لا حفظ من قائمة فارغة
      const cap = permGrantCapExceeded(target, perms);
      if (cap === 'self') { SoundFX.warn(); showToast('⛔ لا يمكنك تعديل صلاحيات نفسك. ارجع إلى مسؤول النظام.'); return; }
      if (cap) { SoundFX.warn(); showToast('⛔ لا يمكنك منح صلاحيات لا تملكها أنت: ' + cap.map(k => '«' + (PERM_LABELS[k] || k) + '»').join('، ') + '. ارجع إلى مسؤول النظام.'); return; }
      target.permissions = perms;
      saveAllToLocalStorage();
      closePermissionsEditModal();
      renderPermissionsUsersTable();
      if (currentUser && currentUser.username.toLowerCase() === target.username.toLowerCase()) applyPermissions();
      SoundFX.save();
      showToast('✅ تم حفظ صلاحيات المستخدم: ' + target.username);
    }
    function resetPermissionsToLegacy() {
      if (!requirePerm('users.permissions')) return;
      const target = users.find(u => permEditTargetName && u.username.toLowerCase() === permEditTargetName.toLowerCase());
      if (!target || isDefaultMaster(target)) return;
      if (!isDefaultMaster(currentUser)) {
        // qa43: العودة للافتراضي القديم قد تمنح أوسع من المانح أو للنفس
        const legacy = {};
        Object.keys(PERM_LEGACY_DEFAULT).forEach(k => { legacy[k] = !!PERM_LEGACY_DEFAULT[k]; });
        const cap = permGrantCapExceeded(target, target.role === 'admin' ? allPermsTrue() : legacy);
        if (cap) { SoundFX.warn(); showToast('⛔ لا يمكنك إعادة صلاحيات أوسع مما تملكه أنت أو تعديل صلاحيات نفسك. ارجع إلى مسؤول النظام.'); return; }
      }
      if (target.role === 'admin') {
        if (!isDefaultMaster(currentUser)) { SoundFX.warn(); showToast('⛔ صلاحيات المسؤول لا يغيّرها إلا المسؤول الافتراضي.'); return; }
        target.permissions = allPermsTrue(); // افتراضي المسؤول: كل الصلاحيات محددة
      } else {
        delete target.permissions;
      }
      saveAllToLocalStorage();
      closePermissionsEditModal();
      renderPermissionsUsersTable();
      showToast('↺ عاد المستخدم إلى صلاحياته الافتراضية كما كانت: ' + target.username);
    }
    // ===== تعديل بيانات المستخدم (لنفسه، بعد فحص القديم) =====
    let editOwnDataVerified = false;
    function openEditOwnDataModal() {
      if (!currentUser || currentUser.role === 'admin') { SoundFX.warn(); showToast('⛔ «تعديل بيانات المستخدم» للمستخدم العادي فقط ليعدّل بياناته هو.'); return; }
      if (!requirePerm('settings.editOwnData')) return;
      editOwnDataVerified = false;
      ['editOwnOldUser', 'editOwnOldPass', 'editOwnNewUser', 'editOwnNewPass', 'editOwnNewPassConfirm'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
      });
      document.getElementById('editOwnDataError').style.display = 'none';
      document.getElementById('editOwnDataSecondHalf').style.display = 'none';
      SoundFX.view();
      document.getElementById('editOwnDataModal').classList.add('open');
      document.getElementById('editOwnOldUser').focus();
    }
    function closeEditOwnDataModal() {
      document.getElementById('editOwnDataModal').classList.remove('open');
      editOwnDataVerified = false;
    }
    function verifyEditOwnData() {
      if (!currentUser || currentUser.role === 'admin') { SoundFX.warn(); showToast('⛔ «تعديل بيانات المستخدم» للمستخدم العادي فقط ليعدّل بياناته هو.'); return; }
      if (!requirePerm('settings.editOwnData')) return;
      const oldU = toEnglishDigits(document.getElementById('editOwnOldUser').value).trim();
      const oldP = toEnglishDigits(document.getElementById('editOwnOldPass').value).trim();
      const err = document.getElementById('editOwnDataError');
      const ok = currentUser && oldU.toLowerCase() === currentUser.username.toLowerCase() &&
        verifyUserPassword(currentUser, oldP);
      if (!ok) {
        editOwnDataVerified = false;
        document.getElementById('editOwnDataSecondHalf').style.display = 'none';
        err.textContent = '⚠️ اسم المستخدم أو الباسوورد القديم غير صحيح، لن يظهر النصف الثاني حتى تُدخل البيانات الصحيحة.';
        err.style.display = 'block';
        SoundFX.warn();
        return;
      }
      editOwnDataVerified = true;
      err.style.display = 'none';
      document.getElementById('editOwnNewUser').value = currentUser.username;
      document.getElementById('editOwnDataSecondHalf').style.display = 'block';
      SoundFX.view();
      document.getElementById('editOwnNewUser').focus();
    }
    function saveEditOwnData() {
      if (!currentUser || currentUser.role === 'admin') { SoundFX.warn(); showToast('⛔ «تعديل بيانات المستخدم» للمستخدم العادي فقط ليعدّل بياناته هو.'); return; }
      if (!requirePerm('settings.editOwnData')) return;
      const err = document.getElementById('editOwnDataError');
      const fail = msg => { err.textContent = msg; err.style.display = 'block'; SoundFX.warn(); };
      if (!editOwnDataVerified || !currentUser) { fail('⚠️ أدخل اسم المستخدم والباسوورد القديم واضغط «استمرار» للفحص أولاً.'); return; }
      const newU = toEnglishDigits(document.getElementById('editOwnNewUser').value).trim();
      const newP = toEnglishDigits(document.getElementById('editOwnNewPass').value).trim();
      const newP2 = toEnglishDigits(document.getElementById('editOwnNewPassConfirm').value).trim();
      if (!newU || !newP) { fail('⚠️ أدخل اسم المستخدم الجديد والباسوورد الجديد.'); return; }
      if (newP !== newP2) { fail('⚠️ الباسوورد الجديد وتأكيده غير متطابقين.'); return; }
      if (newP.length < 4) { fail('⚠️ الباسوورد يجب ألا يقل عن 4 خانات.'); return; }
      if (users.some(u => u !== currentUser && u.username.toLowerCase() === newU.toLowerCase())) {
        fail('⚠️ اسم المستخدم الجديد مستخدم من قبل، اختر اسماً آخر.'); return;
      }
      const oldName = currentUser.username;
      if (oldName.toLowerCase() !== newU.toLowerCase() && userPrefsMap[oldName.toLowerCase()]) {
        userPrefsMap[newU.toLowerCase()] = userPrefsMap[oldName.toLowerCase()];
        delete userPrefsMap[oldName.toLowerCase()];
      }
      currentUser.username = newU;
      setUserPassword(currentUser, newP);
      saveAllToLocalStorage();
      closeEditOwnDataModal();
      updateUserBadgeText();
      renderUsersTable();
      SoundFX.save();
      showToast('✅ تم تعديل بيانات المستخدم وحفظها، وجلستك ما زالت مفتوحة.');
    }
    // ===== اعتراض الضغط على غير المصرّح: يظهر عادياً والضغط يُظهر الرسالة الكبيرة =====
    const PERM_BY_HANDLER = {
      openPermissionsUsersModal: 'users.permissions', openEditOwnDataModal: 'settings.editOwnData',
      openUsersModal: 'users.open', saveNewUser: 'users.add', deleteUserAccount: 'users.delete',
      openInvoiceDesignModal: 'invoiceDesign.open', saveInvoiceDesign: 'invoiceDesign.save',
      saveInvoiceDesignType: 'invoiceDesign.save', removeInvoiceLogo: 'invoiceDesign.logo',
      removeInvoiceWatermarkImage: 'invoiceDesign.watermark', resetInvoiceDesignTypeForm: 'invoiceDesign.reset',
      bindExcelFileSideBySide: 'excel.bind', mlShareChoose: 'excel.shareChoose', mlShareOff: 'excel.shareOff', openViewPermissionsModal: 'users.permissions', toggleExportMenu: 'excel.exportTop', exportAllData: 'excel.exportTop',
      triggerImportData: 'excel.importTop', exportToExcelFile: 'excel.exportMain', triggerImportExcel: 'excel.importMain',
      openCustomColorsModal: 'settings.colors', resetUserCustomColors: 'settings.colors',
      openUnitScaleModal: 'settings.unitScale', resetUnitScales: 'settings.unitScale',
      openScreenNamesModal: 'settings.screenNames', resetScreenNames: 'settings.screenNames',
      openSidebarOrderModal: 'settings.sidebarOrder', resetSidebarOrder: 'settings.sidebarOrder',
      openHomeCardsModal: 'settings.homeCards', resetHomeCards: 'settings.homeCards',
      openBrandingModal: 'settings.branding',
      saveNewItem: 'entry.save', addEntryUnitRow: 'entry.addUnit', removeSelectedEntryUnits: 'entry.deleteUnit',
      addEntryExtraBarcode: 'entry.addBarcode', clearEntryForm: 'entry.clear', openSupplierChooser: 'entry.chooseSupplier',
      addItemToCurrentInvoice: 'sale.addLine', saveCompleteInvoice: 'sale.saveInvoice',
      printLastSavedInvoice: 'sale.print', openSalesLogModal: 'sale.salesLog', resetInvoiceCounter: 'sale.resetCounter',
      clearSaleScreen: 'sale.clear',
      addItemToReturn: 'returns.addLine', saveReturnInvoice: 'returns.save', printLastSavedReturn: 'returns.print',
      openReturnsReport: 'returns.report', openReturnsCounter: 'returns.counter', clearReturnScreen: 'returns.clear',
      clearReturnsRun: 'returns.clearCounter',
      clearQueryFields: 'main.clear', openLowStockModal: 'main.lowStock',
      openAddSupplierModal: 'suppliers.add', addSupplierRecord: 'suppliers.add', saveSupplierEdit: 'suppliers.edit', triggerSuppliersImport: 'suppliers.add', handleSuppliersImportFile: 'suppliers.add',
      openSuppliersListModal: 'suppliers.list', openSelectedSupplierAccount: 'suppliers.openAccount',
      printSupplierAccount: 'supplier.accountPrint', r29BalancePrint: 'storage.balancePrint', r29DoBalancePrint: 'storage.balancePrint',
      r23Payments: 'supplier.payOpen',
      deleteSelectedSuppliersFromList: 'suppliers.bulkDelete',
      openPayDueModal: 'supplier.payOpen', addSupplierPayment: 'supplier.paySave',
      resetReceiptCounter: 'supplier.resetReceiptCounter',
      openSupplyInvoicesModal: 'supply.open',
      openSupplierReturnModal: 'supRet.open', addItemToSupplierReturn: 'supRet.addLine',
      saveSupplierReturnInvoice: 'supRet.save', printLastSavedSupplierReturn: 'supRet.print',
      clearSupplierReturnScreen: 'supRet.clear',
      clearSupplierReturnsRun: 'supRet.clearCounter', resetSupplierReturnCounter: 'supRet.resetCounter',
      addExchangeItemToInvoice: 'exchange.addLine', saveExchangeInvoice: 'exchange.save',
      printLastSavedExchange: 'exchange.print', openExchangeReport: 'exchange.report',
      openExchangeCounter: 'exchange.counter', addExchangeUnitRow: 'exchange.addUnit',
      removeSelectedExchangeUnits: 'exchange.deleteUnit', clearExchangeForm: 'exchange.clear',
      clearExchangeRun: 'exchange.clearCounter', openExchangeSupplierChooser: 'exchange.chooseSupplier',
      searchItemMovements: 'movements.search', printItemMovements: 'movements.print', clearMovementsForm: 'movements.clear',
      printReportsSummary: 'reports.printSummary', exportReportsExcel: 'reports.exportExcel',
      showReportSalesPeriod: 'reports.periodSales', printReportSalesPeriod: 'reports.periodSalesPrint',
      showReportReturnsPeriod: 'reports.periodReturns', printReportReturnsPeriod: 'reports.periodReturnsPrint',
      showReportPaymentsPeriod: 'reports.periodPayments', printReportPaymentsPeriod: 'reports.periodPaymentsPrint',
      showReportSupplierReturnsPeriod: 'reports.periodSupplierReturns',
      printReportSupplierReturnsPeriod: 'reports.periodSupplierReturnsPrint',
      openPaymentsReport: 'reports.openPayments',
      editAddUnitRow: 'storage.editAddUnit', editRemoveSelected: 'storage.editDeleteUnit', saveEditedItem: 'storage.editSave'
    };
    const PERM_BY_ID = {
      navSettingsBtn: 'screen.settings', navMainBtn: 'screen.main', navEntryBtn: 'screen.entry',
      navSaleBtn: 'screen.sale', navReturnsBtn: 'screen.returns', navStorageBtn: 'screen.storage',
      navSuppliersBtn: 'screen.suppliers', navReportsBtn: 'screen.reports',
      navExchangeBtn: 'screen.exchange', navMovementsBtn: 'screen.movements',
      langSelect: 'settings.lang', themeSelect: 'settings.theme', fontSelect: 'settings.font',
      menuHideDurationSelect: 'settings.menuHide', dateFormatSelect: 'settings.dateFormat',
      decimalPlacesSelect: 'settings.decimals', bgSelect: 'settings.background',
      chooseDeviceBgBtn: 'settings.deviceBg', clearDeviceBgBtn: 'settings.deviceBg', openToastSettingsBtn: 'settings.colors',
      newUserRole: 'users.changeRole',
      entryBarcodeSearch: 'entry.search', entryItemNo: 'entry.search', entryMarginLock: 'entry.margin',
      entryMarginPct: 'entry.margin',
      queryBarcode: 'main.query', queryItemNo: 'main.query', queryName: 'main.query',
      storageSearchItemNo: 'storage.search', storageSearchBarcode: 'storage.search', storageSearchName: 'storage.search',
      supSearchCode: 'suppliers.search', supSearchName: 'suppliers.search'
    };
    function assignPermAttributes() {
      document.querySelectorAll('[onclick],[onchange]').forEach(el => {
        if (el.hasAttribute('data-perm')) return;
        const code = (el.getAttribute('onclick') || '') + ';' + (el.getAttribute('onchange') || '');
        const m = code.match(/([A-Za-z_$][\w$]*)\s*\(/);
        if (m && PERM_BY_HANDLER[m[1]]) {
          let key = PERM_BY_HANDLER[m[1]];
          if (el.closest('#reportsScreen')) {
            if (m[1] === 'openSalesLogModal') key = 'reports.openSalesLog';
            if (m[1] === 'openReturnsReport') key = 'reports.openReturns';
            if (m[1] === 'openSupplierReturnsReport') key = 'reports.openSupplierReturns';
          } else if (m[1] === 'openSupplierReturnsReport') {
            key = el.closest('#supplierReturnModal') ? 'supRet.report' : 'suppliers.viewSupplierReturnsReport';
          }
          el.setAttribute('data-perm', key);
        }
      });
      Object.keys(PERM_BY_ID).forEach(id => {
        const el = document.getElementById(id);
        if (el) el.setAttribute('data-perm', PERM_BY_ID[id]);
      });
      // أزرار مسح/طباعة من-الى وتبويبات التقارير وأنواع تصميم الفواتير وأنواع الطباعة
      document.querySelectorAll('[onclick]').forEach(el => {
        const code = el.getAttribute('onclick') || '';
        let m = code.match(/openRangeAction\('(\w+)',\s*'(\w+)'\)/);
        if (m) { const k = rangePermKey(m[1], m[2]); if (k) el.setAttribute('data-perm', k); return; }
        m = code.match(/showReportTab\('(\w+)'\)/);
        if (m) {
          const tabs = { sales: 'reports.tabSales', payments: 'reports.tabPayments', saleReturns: 'reports.tabSaleReturns', supplierReturns: 'reports.tabSupplierReturns', extra: 'reports.tabExtra' };
          if (tabs[m[1]]) el.setAttribute('data-perm', tabs[m[1]]);
          return;
        }
        m = code.match(/openInvoiceDesignTypeModal\('(\w+)'\)/);
        if (m) { el.setAttribute('data-perm', 'invoiceDesign.' + m[1]); return; }
        m = code.match(/executeChosenPrint\('(\w+)'\)/);
        if (m) {
          const modes = { normal: 'print.a4', roll80: 'print.roll80', roll58: 'print.roll58' };
          if (modes[m[1]]) el.setAttribute('data-perm', modes[m[1]]);
        }
      });
    }
    document.addEventListener('click', function (e) {
      if (!currentUser) return;
      const el = e.target && e.target.closest ? e.target.closest('[data-perm]') : null;
      if (!el) return;
      const key = el.getAttribute('data-perm');
      if (canDo(key)) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (/executeChosenPrint\s*\(/.test(el.getAttribute('onclick') || '') && typeof closePrintChoiceModal === 'function') closePrintChoiceModal();
      showPermDenied(key);
    }, true);
    document.addEventListener('focusin', function (e) {
      const el = e.target;
      if (el && el.hasAttribute && el.hasAttribute('data-perm') && 'value' in el) el.dataset.permPrevValue = el.value;
    }, true);
    document.addEventListener('change', function (e) {
      if (!currentUser) return;
      const el = e.target;
      if (!el || !el.closest) return;
      // مربعات التحديد الجماعية ووحدات الإدخال/التبديل وقائمة الموردين
      let selKey = null;
      if (el.classList && (el.classList.contains('bulk-chk') || el.classList.contains('bulk-all'))) {
        const tb = el.closest('table') ? el.closest('table').querySelector('tbody') : null;
        selKey = tb ? bulkPermKey(tb.id, 'select') : null;
      } else if (el.classList && el.classList.contains('sup-list-sel')) selKey = 'suppliers.select';
      else if (el.id === 'supListSelAll') selKey = 'suppliers.select';
      else if (el.classList && el.classList.contains('unit-sel')) {
        selKey = (el.id || '').startsWith('ex') ? 'exchange.selectUnit' : 'entry.selectUnit';
      }
      if (selKey && !canDo(selKey)) {
        el.checked = !el.checked;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        showPermDenied(selKey);
        return;
      }
      const holder = el.closest('[data-perm]');
      if (holder && !canDo(holder.getAttribute('data-perm'))) {
        if ('value' in el && el.dataset.permPrevValue !== undefined) el.value = el.dataset.permPrevValue;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        showPermDenied(holder.getAttribute('data-perm'));
      }
    }, true);
    assignPermAttributes();

    function handleLogin() {
      const uname = toEnglishDigits(document.getElementById('loginUsername').value).trim();
      const pass = toEnglishDigits(document.getElementById('loginPassword').value).trim();
      const errorBox = document.getElementById('loginErrorAlert');

      const candidate = users.find(u => u.username.toLowerCase() === uname.toLowerCase());
      const matched = (candidate && verifyUserPassword(candidate, pass)) ? candidate : null;

      if (!matched) {
        errorBox.style.display = 'block';
        document.getElementById('loginPassword').value = '';
        document.getElementById('loginUsername').focus();
        SoundFX.warn();
        showToast(t('toastLoginError'));
        return;
      }

      errorBox.style.display = 'none';
      if (migrateUsersPasswords(users)) saveAllToLocalStorage();
      currentUser = matched;
      document.getElementById('loginUsername').value = '';
      document.getElementById('loginPassword').value = '';

      applyUserPreferences();
      applyPermissions();
      updateUserBadgeText();
      updateNextInvoiceBadge();
      SoundFX.login();
      showToast(`${t('toastWelcome')} ${currentUser.username}`);
      // qa38: أول شاشة مصرّحة هي الجديدة دائماً، لا القديمة المكررة أبداً
      if (typeof window.__openFirstAllowedScreen === 'function') window.__openFirstAllowedScreen();
      else showPermDenied('screen.main');
    }

    function updateUserBadgeText() {
      const badge = document.getElementById('currentUserBadge');
      if (typeof updateTopIoVisibility === 'function') updateTopIoVisibility();
      updateShareButtonsVisibility();
      if (!currentUser) { badge.style.display = 'inline-block'; badge.textContent = `👤 ${t('userBadgeLabel')}: —`; return; }
      badge.style.display = 'inline-block';
      badge.textContent = `👤 ${t('userBadgeLabel')}: ${currentUser.username} (${isMasterAdmin() ? t('roleAdmin') : t('roleUser')})`;
    }


    const VIEW_PERM_KEYS = [
      ['excel.shareChooseView', 'عرض زر اختيار الملف المشترك'],
      ['excel.shareOffView', 'عرض زر إيقاف المشاركة والتحول إلى ملف الحفظ الجانبي']
    ];
    function updateShareButtonsVisibility() {
      if (typeof refreshTopOrderBtn === 'function') refreshTopOrderBtn();
      const row = document.getElementById('shareBtnRow');
      const choose = document.getElementById('shareChooseBtn');
      const off = document.getElementById('shareOffBtn');
      const loggedIn = !!currentUser;
      const showChoose = loggedIn && canDo('excel.shareChooseView');
      const showOff = loggedIn && canDo('excel.shareOffView');
      if (choose) choose.style.display = showChoose ? '' : 'none';
      if (off) off.style.display = showOff ? '' : 'none';
      if (row) row.style.display = ''; // الغلاف display:contents ليعمل ترتيب الجزء العلوي، والإخفاء على الزرين نفسهما
    }
    function openViewPermissionsModal() {
      if (!requirePerm('users.permissions')) return;
      const sel = document.getElementById('viewPermUserSelect');
      sel.innerHTML = users.filter(canSeeUser).map(u =>
        `<option value="${escHtml(u.username)}">${escHtml(u.username)}${u.role === 'admin' ? ' (مسؤول)' : ''}</option>`).join('');
      renderViewPermissionsList();
      SoundFX.view();
      document.getElementById('viewPermissionsModal').classList.add('open');
    }
    function closeViewPermissionsModal() {
      document.getElementById('viewPermissionsModal').classList.remove('open');
    }
    function renderViewPermissionsList() {
      const sel = document.getElementById('viewPermUserSelect');
      const target = users.find(u => sel && u.username.toLowerCase() === String(sel.value).toLowerCase());
      const box = document.getElementById('viewPermissionsList');
      if (!target || !box) return;
      const isMasterTarget = isDefaultMaster(target);
      box.innerHTML = VIEW_PERM_KEYS.map(it => `
        <label class="perm-item">
          <input type="checkbox" class="view-perm-chk" data-perm-key="${it[0]}" ${canDoFor(target, it[0]) ? 'checked' : ''} ${isMasterTarget ? 'disabled' : ''} />
          <span>${escHtml(it[1])}</span>
        </label>`).join('') +
        (isMasterTarget ? '<div style="font-weight:700; opacity:.9;">المسؤول الافتراضي تظهر له كل الأزرار دائماً.</div>' : '');
    }
    function saveViewPermissions() {
      if (!requirePerm('users.permissions')) return;
      const sel = document.getElementById('viewPermUserSelect');
      const target = users.find(u => sel && u.username.toLowerCase() === String(sel.value).toLowerCase());
      if (!target) return;
      if (target.role === 'admin' && !isDefaultMaster(currentUser) && !isDefaultMaster(target)) {
        SoundFX.warn(); showToast('⛔ صلاحيات المسؤول لا يغيّرها إلا المسؤول الافتراضي.'); return;
      }
      if (!isDefaultMaster(target)) {
        if (!isDefaultMaster(currentUser) && currentUser && currentUser.username.toLowerCase() === target.username.toLowerCase()) {
          SoundFX.warn(); showToast('⛔ لا يمكنك تعديل صلاحيات نفسك. ارجع إلى مسؤول النظام.'); return;
        }
        const viewPerms = {};
        document.querySelectorAll('#viewPermissionsList .view-perm-chk').forEach(c => {
          viewPerms[c.getAttribute('data-perm-key')] = !!c.checked;
        });
        const viewCap = permGrantCapExceeded(target, viewPerms);
        if (viewCap) { SoundFX.warn(); showToast('⛔ لا يمكنك منح صلاحية عرض لا تملكها أنت. ارجع إلى مسؤول النظام.'); return; }
        if (!target.permissions || typeof target.permissions !== 'object') {
          target.permissions = target.role === 'admin' ? allPermsTrue() : {};
          if (target.role !== 'admin') Object.keys(PERM_LEGACY_DEFAULT).forEach(k => { target.permissions[k] = !!PERM_LEGACY_DEFAULT[k]; });
        }
        document.querySelectorAll('#viewPermissionsList .view-perm-chk').forEach(c => {
          target.permissions[c.getAttribute('data-perm-key')] = !!c.checked;
        });
      }
      saveAllToLocalStorage();
      closeViewPermissionsModal();
      if (currentUser && currentUser.username.toLowerCase() === target.username.toLowerCase()) applyPermissions();
      updateShareButtonsVisibility();
      SoundFX.save();
      showToast('✅ تم حفظ صلاحية عرض الأزرار للمستخدم: ' + target.username);
    }

    const NAV_SCREEN_PERM = {
      navHomeBtn: 'screen.home',
      navSettingsBtn: 'screen.settings', navMainBtn: 'screen.main', navEntryBtn: 'screen.entry',
      navSupplyBtn: 'screen.supply', navSaleBtn: 'screen.sale', navDisposalBtn: 'screen.disposal', navReturnsBtn: 'screen.returns',
      navSupRetBtn: 'screen.supRet', navStorageBtn: 'screen.storage', navInventoryBtn: 'screen.inventory', navUndelBtn: 'screen.undel', navSuppliersBtn: 'screen.suppliers',
      navPaymentsBtn: 'screen.payments', navReportsBtn: 'screen.reports',
      navExchangeBtn: 'screen.exchange', navMovementsBtn: 'screen.movements'
    };
    function applyScreenNavVisibility() {
      Object.keys(NAV_SCREEN_PERM).forEach(id => {
        const b = document.getElementById(id);
        if (b) b.style.display = (currentUser && canDo(NAV_SCREEN_PERM[id])) ? '' : 'none';
      });
    }
    // مرحلة 2: «تعديل بيانات المستخدم» يظهر فقط لمن بصلاحية مستخدم (غير مسؤول)،
    // وزر «المستخدمين» لا يراه غير المسؤول أبداً في شاشة الضبط
    function applySettingsRoleButtons() {
      const isAdmin = !!(currentUser && currentUser.role === 'admin');
      const editBtn = document.getElementById('editOwnDataBtn');
      if (editBtn) editBtn.style.display = (currentUser && !isAdmin) ? '' : 'none';
      const usersBtn = document.getElementById('openUsersModalBtn');
      if (usersBtn) usersBtn.style.display = isAdmin ? '' : 'none';
    }
    function applyPermissions() {
      applySettingsRoleButtons();
      applyScreenNavVisibility();
      // الجولة الأخيرة: غير المصرّح يظهر عادياً (لا إخفاء ولا تعطيل صامت)،
      // والضغط عليه يُظهر الرسالة الكبيرة ولا ينفّذ الفعل (اعتراض ضغط + منع داخل الدوال).
      document.querySelectorAll('[data-admin-only]').forEach(b => {
        b.disabled = false;
        b.classList.remove('locked-btn');
      });
      ['navEntryBtn', 'navExchangeBtn', 'navReportsBtn', 'exportExcelBtn', 'importExcelBtn',
       'addNewSupplierOpenBtn', 'addSupplierSubmitBtn', 'saveSupplierEditBtn', 'savePaymentBtn',
       'bindExcelBtn', 'openInvoiceDesignBtn', 'resetInvoiceCounterBtn', 'exportMenuBtn', 'importDataBtn']
        .forEach(id => {
          const b = document.getElementById(id);
          if (b) { b.disabled = false; b.classList.remove('locked-btn'); b.style.display = ''; }
        });
      document.querySelectorAll('.bulk-bar .bulk-del-btn, .bulk-bar .bulk-print-btn').forEach(b => {
        b.disabled = false;
        b.classList.remove('locked-btn');
      });
      if (typeof updateTopIoVisibility === 'function') updateTopIoVisibility();
      updateShareButtonsVisibility();
      applySidebarOrder();
      // qa38: سحب الصلاحية يُخرج من الشاشة المفتوحة فوراً — بما فيها حاوية
      // الشاشات الجديدة r23Screen (صلاحيتها في __r23ScreenPerm) — إلى أول
      // شاشة مصرّحة جديدة، فلا تبقى بيانات مكشوفة لمن سُحبت صلاحيته
      if (currentUser) {
        const active = document.querySelector('.screen-card.active');
        const activePerm = active
          ? (active.id === 'r23Screen' ? window.__r23ScreenPerm : SCREEN_PERM[active.id])
          : null;
        if (active && active.id !== 'loginScreen' && (!activePerm || !canDo(activePerm))) {
          if (typeof window.__openFirstAllowedScreen === 'function') window.__openFirstAllowedScreen();
        }
      }
      if (typeof renderHomeGrid === 'function' &&
          document.getElementById('homeScreen') &&
          document.getElementById('homeScreen').classList.contains('active')) renderHomeGrid();
      renderUsersTable();
      renderStorageTable();
      renderSuppliersTable();
      if (canDo('screen.reports') && document.getElementById('reportsScreen').classList.contains('active')) renderReports();
      applyScreenNavVisibility();
    }
