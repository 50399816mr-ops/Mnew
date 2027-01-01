'use strict';
/* qa63 مرحلة ٢أ — فحص وحدة خدمة SQLite الظلّ ببيانات معزولة مصنوعة هنا. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { DbService, dbPathForExcel, canonical } = require('../dbService');
const dbExcel = require('../dbExcel');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ml-db-test-'));
let passed = 0;
function check(name, fn) { fn(); passed++; console.log('ok -', name); }

const longName = 'صنف ' + 'طويل'.repeat(9000); // > 30000 حرف: تقسيم خلايا Excel
const payload = {
  unitRecords: [
    { id: 'rec-1-unit', itemNo: 1, groupKey: 'ITEM-1', name: 'أرز', unitType: 'unit',
      packFactor: 1, qty: 10, cost: 5, sell: 8, barcode: '111', barcodes: ['111', '222'],
      supplierCode: '1', supplierName: 'مورد أول', supCosts: [{ code: '1', name: 'مورد أول', cost: 5, date: '2026-01-01' }],
      lastIn: '2026-01-01', lastSale: '-' },
    { id: 'rec-1-carton', itemNo: 1, groupKey: 'ITEM-1', name: 'أرز', unitType: 'carton',
      packFactor: 12, qty: 2, cost: 60, sell: 96, barcode: '333', barcodes: ['333'],
      supplierCode: '1', supplierName: 'مورد أول', supCosts: [], lastIn: '2026-01-01', lastSale: '-' },
    { id: 'rec-2-unit', itemNo: 2, groupKey: 'ITEM-2', name: longName, unitType: 'custom_x',
      packFactor: 3, qty: 4, cost: 2, sell: 3, barcode: '444', barcodes: ['444'],
      supplierCode: '2', supplierName: 'مورد ثانٍ', supCosts: [], lastIn: '-', lastSale: '-' }
  ],
  customUnits: [{ k: 'custom_x', ar: 'وحدة خاصة', en: 'Special', custom: true }],
  savedInvoices: [
    { id: 'SALE-2', date: '2026-02-02', time: '10:00', cashier: 'master',
      items: [{ lineId: 'l3', recordId: 'rec-1-unit', groupKey: 'ITEM-1', itemNo: 1, name: 'أرز',
        barcode: '111', unitType: 'unit', qty: 1, unitCost: 5, unitPrice: 8, totalCost: 5, totalSell: 8, total: 8, extraField: 'يبقى' }],
      totalCost: 5, totalSell: 8, totalAmount: 8, totalQty: 1, invoiceNo: 2, cancelled: true },
    { id: 'SALE-1', date: '2026-02-01', time: '09:00', cashier: 'master',
      items: [{ lineId: 'l1', recordId: 'rec-1-unit', groupKey: 'ITEM-1', itemNo: 1, name: 'أرز',
        barcode: '111', unitType: 'unit', qty: 3, unitCost: 5, unitPrice: 8, totalCost: 15, totalSell: 24, total: 24 }],
      totalCost: 15, totalSell: 24, totalAmount: 24, totalQty: 3, customerName: 'زبون', invoiceNo: 1, cancelled: false }
  ],
  suppliers: [
    { id: 'S1', code: '1', name: 'مورد أول', phone: '0500' },
    { id: 'S2', code: '2', name: 'مورد ثانٍ', phone: '0501' }
  ],
  supplierPayments: [
    { id: 'PAY-1', supplierId: 'S1', date: '2026-02-03', time: '11:00', amount: 100, proofNo: '١', cancelled: false }
  ],
  supplyInvoices: [
    { id: 'SUP-1', date: '2026-01-01', time: '08:00', user: 'master',
      items: [{ lineId: 's1', recordId: 'rec-1-carton', groupKey: 'ITEM-1', itemNo: 1, name: 'أرز',
        barcode: '333', unitType: 'carton', qty: 2, unitCost: 60, unitSell: 96, totalCost: 120, totalSell: 192, total: 192,
        supplierId: 'S1', supplierCode: '1', supplierName: 'مورد أول' }],
      totalCost: 120, totalSell: 192, totalAmount: 192, totalQty: 2,
      supplierId: 'S1', supplierCode: '1', supplierName: 'مورد أول', invoiceNo: 'SUP-7', cancelled: false },
    // فاتورة توريد قديمة بلا items (شكل يقرأه getSupplyInvoiceLines)
    { id: 'SUP-0', date: '2025-12-01', time: '08:00', user: 'master', itemNo: 1, itemName: 'أرز',
      qty: 5, unitCost: 5, totalCost: 25, supplierId: 'S1', supplierCode: '1',
      supplierName: 'مورد أول', invoiceNo: 6, cancelled: false }
  ],
  deletedItemNumbers: [9, 10],
  invoiceSeqCounter: 3, receiptSeqCounter: 2,
  salesReturns: [], returnSeqCounter: 1, supplySeqCounter: 8,
  supplierReturns: [
    { id: 'SR-1', date: '2026-02-04', time: '12:00', user: 'master',
      items: [{ lineId: 'r1', recordId: 'rec-1-unit', groupKey: 'ITEM-1', itemNo: 1, name: 'أرز',
        barcode: '111', unitType: 'unit', qty: 1, unitCost: 5, totalCost: 5, totalSell: 8, total: 8, supplierId: 'S1' }],
      totalCost: 5, totalSell: 8, totalAmount: 8, totalQty: 1,
      supplierId: 'S1', supplierCode: '1', supplierName: 'مورد أول', returnNo: 1, cancelled: false }
  ],
  supplierReturnSeqCounter: 2,
  exchangeDocs: [
    // تبديل بزائد واختيار «لا» (excessToSupplier:false): أثره الصافي على
    // الحسابات صفر بتناسب، كما في exchangeDocSupplierNet
    { id: 'EX-1', date: '2026-02-05', time: '13:00', user: 'master',
      items: [
        { lineId: 'e1', recordId: 'rec-1-unit', groupKey: 'ITEM-1', itemNo: 1, name: 'أرز',
          barcode: '111', unitType: 'unit', qty: 10, unitCost: 5, totalCost: 50, totalSell: 80,
          mode: 'add', supplierId: 'S1', supplierCode: '1', supplierName: 'مورد أول' },
        { lineId: 'e2', recordId: 'rec-2-unit', groupKey: 'ITEM-2', itemNo: 2, name: 'سكر',
          barcode: '444', unitType: 'unit', qty: 5, unitCost: 2, totalCost: 10, totalSell: 15,
          mode: 'deduct', supplierId: 'S2', supplierCode: '2', supplierName: 'مورد ثانٍ' }
      ],
      totalCost: 40, totalSell: 65, totalAmount: 65, totalQty: 15,
      excessToSupplier: false, exchangeNo: 1, cancelled: false }
  ],
  exchangeSeqCounter: 2,
  disposalDocs: [
    { id: 'D-1', date: '2026-02-06', time: '14:00', user: 'master',
      items: [{ lineId: 'd1', recordId: 'rec-1-unit', groupKey: 'ITEM-1', itemNo: 1, name: 'أرز',
        barcode: '111', unitType: 'unit', qty: 2, unitCost: 5, unitSell: 8, totalCost: 10, totalSell: 16, total: 16 }],
      totalCost: 10, totalSell: 16, totalAmount: 16, totalQty: 2, disposalNo: 1, cancelled: false }
  ],
  disposalSeqCounter: 2,
  invoiceDesign: { title: 'متجر' }, decimalPlaces: 3,
  appBranding: { appName: 'Master-Leader' },
  users: [{ username: 'master', role: 'admin', master: true, passwordHash: 'x', passwordSalt: 'y' }],
  futureUnknownKey: { nested: [1, 'اثنان', null] },
  exportedAt: '2026-02-06T00:00:00.000Z'
};

const dbPath = path.join(dir, 'ظل.db');
const svc = new DbService({ dbPath });

check('اسم ملف القاعدة بجانب Excel واضح ولا يتعارض', () => {
  assert.strictEqual(dbPathForExcel('/a/b/بيانات_المخزون_والمبيعات.xlsx'),
    path.join('/a/b', 'بيانات_المخزون_والمبيعات - قاعدة بيانات Master-Leader.db'));
});

let report;
check('هجرة حمولة بحالات حدّية + تحقق كامل', () => {
  report = svc.migrateFromPayload(payload, { name: 'اختبار.xlsx', hash: 'abc', size: 1, sheetNames: dbExcel.SHEET_NAMES });
  assert.strictEqual(report.verify.ok, true, report.verify.problems.join('؛ '));
  assert.strictEqual(report.counts.docsTotal, 8);
  assert.strictEqual(report.counts.users, 1);
});

check('إعادة التركيب مطابقة دلالياً وترتيب المفاتيح محفوظ', () => {
  const rebuilt = svc.reconstructPayload();
  assert.strictEqual(canonical(rebuilt), canonical(payload));
  assert.deepStrictEqual(Object.keys(rebuilt), Object.keys(payload));
  assert.deepStrictEqual(Object.keys(rebuilt.savedInvoices[0]), Object.keys(payload.savedInvoices[0]));
  assert.strictEqual(rebuilt.savedInvoices[0].items[0].extraField, 'يبقى');
  assert.strictEqual(rebuilt.futureUnknownKey.nested[1], 'اثنان');
});

check('استعلام صفحة + بحث + مجاميع فعالة فقط', () => {
  const page = svc.queryDocs({ collection: 'savedInvoices', pageSize: 10 });
  assert.strictEqual(page.total, 2);
  assert.strictEqual(page.sumsActive.totalAmount, 24); // الملغي خارج المجاميع
  const byNo = svc.queryDocs({ collection: 'supplyInvoices', docNo: 7 });
  assert.strictEqual(byNo.total, 1);
  assert.strictEqual(byNo.docs[0].id, 'SUP-1');
  const bySearch = svc.queryDocs({ collection: 'savedInvoices', search: 'زبون' });
  assert.strictEqual(bySearch.total, 1);
  const legacy = svc.getDoc('supplyInvoices', 'SUP-0');
  assert.strictEqual('items' in legacy.doc, false);
});

check('حركات صنف موقعة وتشمل الملغي عند الطلب', () => {
  const mv = svc.queryMovements({ groupKey: 'ITEM-1', includeCancelled: true });
  const types = mv.movements.map(m => m.type).sort();
  assert.deepStrictEqual(types, ['disposal', 'exchangeAdd', 'sale', 'sale', 'supplierReturn', 'supply']);
  const active = svc.queryMovements({ groupKey: 'ITEM-1' });
  assert.strictEqual(active.count, 5);
  // توريد 2 كرتون + تبديل +10 − بيع 3 − مرتجع مورد 1 − إتلاف 2 = 6 (بوحدات الأسطر)
  assert.strictEqual(active.netQty, 6);
});

check('حسابات موردين بقاعدة زائد التبديل', () => {
  const acc = svc.supplierAccounts();
  const s1 = acc.accounts.find(a => a.supplierId === 'S1');
  const s2 = acc.accounts.find(a => a.supplierId === 'S2');
  // S1: توريد 145 + تبديل (50×(10/50)=10) − مرتجع 5 − دفع 100 = 50
  assert.strictEqual(s1.supplyDue, 145);
  assert.strictEqual(s1.exchangeDue, 10);
  assert.strictEqual(s1.remaining, 50);
  assert.strictEqual(s2.exchangeDue, -10);
  assert.strictEqual(s2.remaining, -10);
});

check('بحث باركود متعدد + مخزون', () => {
  assert.strictEqual(svc.findByBarcode('222').id, 'rec-1-unit');
  const items = svc.queryItems({ search: 'أرز' });
  assert.strictEqual(items.total, 2);
  assert.strictEqual(items.stock.pieces, 10 + 24 + 12);
});

check('مجموعة تغييرات ذرية: حفظ سند + عداد، وتراجع كامل عند خطأ', () => {
  const before = svc.counts();
  const r = svc.saveChangeSet({
    upserts: { savedInvoices: [{ id: 'SALE-3', date: '2026-02-07', time: '09:00', cashier: 'master',
      items: [{ lineId: 'l9', recordId: 'rec-1-unit', groupKey: 'ITEM-1', itemNo: 1, name: 'أرز',
        barcode: '111', unitType: 'unit', qty: 1, unitCost: 5, unitPrice: 8, totalCost: 5, totalSell: 8, total: 8 }],
      totalCost: 5, totalSell: 8, totalAmount: 8, totalQty: 1, invoiceNo: 3, cancelled: false }] },
    counters: { invoiceSeqCounter: 4 }
  });
  assert.strictEqual(r.applied.upserted.savedInvoices, 1);
  assert.strictEqual(svc.getCounters().invoiceSeqCounter, 4);
  assert.strictEqual(svc.queryDocs({ collection: 'savedInvoices' }).total, 3);
  assert.throws(() => svc.saveChangeSet({
    upserts: { savedInvoices: [{ id: 'SALE-BAD', items: 'ليست قائمة' }] }
  }));
  assert.strictEqual(svc.queryDocs({ collection: 'savedInvoices' }).total, 3);
  const del = svc.saveChangeSet({ deletes: { savedInvoices: ['SALE-3'] },
    counters: { invoiceSeqCounter: 3 } });
  assert.strictEqual(del.applied.deleted.savedInvoices, 1);
  assert.deepStrictEqual(svc.counts(), before);
  assert.strictEqual(svc.integrityCheck().ok, true);
});

check('تصدير Excel كامل الصيغة يُقرأ راجعاً بمطابقة (بلا مستخدمين افتراضياً)', () => {
  const out = path.join(dir, 'مصدّر.xlsx');
  const ex = svc.exportExcel(out);
  assert.ok(ex.size > 0);
  const { payload: back, sheetNames } = dbExcel.readPayloadFromExcelFile(out);
  assert.deepStrictEqual(sheetNames, dbExcel.SHEET_NAMES);
  assert.strictEqual('users' in back, false);
  const expected = { ...payload }; delete expected.users;
  assert.strictEqual(canonical(back), canonical(expected));
  assert.strictEqual(back.unitRecords[2].name, longName);
});

check('نسخ احتياطي متسق + استعادة + رفض نسخة تالفة', () => {
  const bak = path.join(dir, 'نسخة.db');
  svc.backup(bak);
  svc.saveChangeSet({ deletes: { disposalDocs: ['D-1'] } });
  assert.strictEqual(svc.queryDocs({ collection: 'disposalDocs' }).total, 0);
  svc.restore(bak);
  assert.strictEqual(svc.queryDocs({ collection: 'disposalDocs' }).total, 1);
  const bad = path.join(dir, 'تالفة.db');
  fs.writeFileSync(bad, 'ليست قاعدة');
  assert.throws(() => svc.restore(bad));
  assert.strictEqual(svc.queryDocs({ collection: 'disposalDocs' }).total, 1);
});

check('حمولة ناقصة تُرفض ولا تلمس القاعدة', () => {
  assert.throws(() => svc.migrateFromPayload({ savedInvoices: [] }, {}));
  assert.strictEqual(svc.counts().docsTotal, 8);
});

svc.close();
console.log('\ndbService: ' + passed + ' فحوص ناجحة');
