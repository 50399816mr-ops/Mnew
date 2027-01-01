// فحوص qa64: هجرة/مرآة بثّيتان، سجل مشترك ودمج تعارضات، قتل مفاجئ
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { DbService } = require('../dbService');
const dbExcel = require('../dbExcel');
const sharedLog = require('../sharedLog');

let passed = 0;
function ok(name) { passed++; console.log('ok - ' + name); }

function payload() {
  return {
    unitRecords: [{ id: '1-unit', itemNo: 1, groupKey: 'ITEM-1', unitType: 'unit',
      name: 'صنف أ', barcode: '111', barcodes: ['111'], qty: 10, packFactor: 1,
      cost: 5, sell: 8, supplierCode: '1', supplierName: 'مورد أ', supCosts: [] }],
    customUnits: [],
    savedInvoices: [{ id: 'inv1', invoiceNo: 1, date: '2026-01-01', time: '10:00',
      cashier: 'master', totalAmount: 16, totalSell: 16, totalCost: 10,
      items: [{ recordId: '1-unit', itemNo: 1, groupKey: 'ITEM-1', name: 'صنف أ',
        unitType: 'unit', barcode: '111', qty: 2, unitPrice: 8, unitCost: 5,
        total: 16, totalCost: 10 }] }],
    suppliers: [{ id: 'S1', code: '1', name: 'مورد أ', phone: '' }],
    supplierPayments: [], supplyInvoices: [], deletedItemNumbers: [],
    invoiceSeqCounter: 2, receiptSeqCounter: 1,
    salesReturns: [], returnSeqCounter: 1, supplySeqCounter: 1,
    supplierReturns: [], supplierReturnSeqCounter: 1,
    exchangeDocs: [], exchangeSeqCounter: 1, disposalDocs: [], disposalSeqCounter: 1,
    invoiceDesign: null, decimalPlaces: 3, appBranding: {},
    exportedAt: '2026-01-01T00:00:00.000Z'
  };
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ml-qa64-test-'));
  const excel = path.join(dir, 'بيانات.xlsx');
  fs.writeFileSync(excel, dbExcel.buildWorkbookBinary(payload(), {}));
  const dbPath = path.join(dir, 'قاعدة.db');
  const svc = new DbService({ dbPath, excelPath: excel });
  const mig = await svc.migrateFromExcelStreaming(excel, { force: true });
  assert.strictEqual(mig.ok, true);
  assert.strictEqual(mig.verify.ok, true);
  ok('هجرة بثّية + تحقق ذاتي');
  const light = svc.lightPayload();
  assert.strictEqual(light.suppliers.length, 1);
  assert.strictEqual(light.counts.docs.savedInvoices.count, 1);
  ok('حمولة خفيفة بعدّادات بلا سندات');
  const mirror = path.join(dir, 'مرآة.xlsx');
  const exp = await svc.exportExcelStreaming(mirror, {});
  assert.ok(exp.size > 0);
  const ver = await svc.verifyAgainstExcel(mirror);
  assert.strictEqual(ver.ok, true, JSON.stringify(ver.problems));
  ok('مرآة بثّية مطابقة');
  // مجموعة تغييرات + إعادة فتح
  svc.saveChangeSet({ upserts: { savedInvoices: [{ id: 'inv2', invoiceNo: 2,
    date: '2026-01-02', totalAmount: 8, totalSell: 8, totalCost: 5,
    items: [{ recordId: '1-unit', itemNo: 1, groupKey: 'ITEM-1', name: 'صنف أ',
      unitType: 'unit', barcode: '111', qty: 1, unitPrice: 8, unitCost: 5,
      total: 8, totalCost: 5 }] }] },
    counters: { invoiceSeqCounter: 3 } });
  svc.close();
  const svc2 = new DbService({ dbPath, excelPath: excel });
  assert.strictEqual(svc2.counts().docs.savedInvoices.count, 2);
  ok('حفظ معاملة يبقى بعد إعادة الفتح');

  // سجل مشترك: جهازان
  const logDir = sharedLog.logDirForExcel(excel);
  const entry = { id: 'devB-1', deviceId: 'devB', seq: 1,
    at: new Date().toISOString(),
    upserts: { savedInvoices: [{ base: null, new: { id: 'invB', invoiceNo: 2,
      date: '2026-01-03', totalAmount: 8, totalSell: 8, totalCost: 5,
      items: [{ recordId: '1-unit', itemNo: 1, groupKey: 'ITEM-1', name: 'صنف أ',
        unitType: 'unit', barcode: '111', qty: 1, unitPrice: 8, unitCost: 5,
        total: 8, totalCost: 5 }] } }],
      suppliers: [{ base: null, new: { id: 'S9', code: '1', name: 'مورد مكرر الرقم' } }] },
    deletes: {}, counters: { invoiceSeqCounter: 3 }, baseCounters: { invoiceSeqCounter: 2 },
    settings: {} };
  sharedLog.appendEntry(logDir, entry);
  const pending = sharedLog.pendingEntries(logDir, svc2.appliedEntryIds());
  assert.strictEqual(pending.length, 1);
  const applied = svc2.applySharedEntry(pending[0].entry);
  assert.ok(!applied.skipped);
  const kinds = applied.notices.map(n => n.kind);
  assert.ok(kinds.includes('renumber'), 'إعادة ترقيم: ' + kinds);
  assert.ok(kinds.includes('dup-supplier-code'), 'مورد مكرر: ' + kinds);
  const again = svc2.applySharedEntry(pending[0].entry);
  assert.strictEqual(again.skipped, true);
  ok('سجل مشترك: إعادة ترقيم + ربط مورد مكرر + تخطي المطبَّق');

  // حذف مقابل تعديل يبقي التعديل
  const baseDoc = svc2.getRecord('savedInvoices', 'inv1');
  const edited = { ...baseDoc, totalAmount: 20 };
  svc2.saveChangeSet({ upserts: { savedInvoices: [edited] } });
  const delEntry = { id: 'devB-2', deviceId: 'devB', seq: 2,
    at: new Date().toISOString(), upserts: {},
    deletes: { savedInvoices: [{ id: 'inv1', base: baseDoc }] },
    counters: {}, baseCounters: {}, settings: {} };
  const delRes = svc2.applySharedEntry(delEntry);
  assert.ok(svc2.getRecord('savedInvoices', 'inv1'));
  assert.ok(delRes.notices.some(n => n.kind === 'delete-edit'));
  ok('حذف مقابل تعديل يبقي التعديل ويُعلن');
  svc2.close();

  // قتل مفاجئ أثناء معاملات متتالية: لا تلف، وكل معاملة كاملة أو غائبة
  const killDb = path.join(dir, 'قتل.db');
  const child = spawn(process.execPath, ['-e', `
    const { DbService } = require(${JSON.stringify(path.join(__dirname, '..', 'dbService.js'))});
    const svc = new DbService({ dbPath: ${JSON.stringify(killDb)} });
    svc.ensureOpen();
    svc.setMeta('payload_keys', '[]'); svc.setMeta('revision', '0');
    let i = 0;
    while (true) {
      i++;
      svc.saveChangeSet({ upserts: { savedInvoices: [{ id: 'k' + i, invoiceNo: i,
        date: '2026-01-01', totalAmount: i, items: [] }] },
        counters: { invoiceSeqCounter: i + 1 } });
      if (i % 20 === 0) console.log(i);
    }`], { stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise(r => setTimeout(r, 2500));
  child.kill('SIGKILL');
  await new Promise(r => child.on('exit', r));
  const svc3 = new DbService({ dbPath: killDb });
  const integ = svc3.integrityCheck();
  assert.strictEqual(integ.ok, true, JSON.stringify(integ));
  const n = svc3.counts().docs.savedInvoices.count;
  assert.ok(n > 0);
  const counters = svc3.getCounters();
  assert.strictEqual(counters.invoiceSeqCounter, n + 1);
  svc3.close();
  ok('قتل مفاجئ: سلامة كاملة وعداد مطابق لعدد السندات (' + n + ')');

  // علامة لقطة Excel في مجلد السجل ليست مدخلاً ولا توقف الاستطلاع
  const logDir2 = path.join(dir, 'سجل');
  sharedLog.appendEntry(logDir2, { id: 'e1', deviceId: 'dev-a', seq: 1,
    at: new Date().toISOString(), upserts: {}, deletes: {} });
  sharedLog.writeSnapshotMarker(logDir2, { at: new Date().toISOString(),
    deviceId: 'dev-a', excelHash: 'x', revision: 1 });
  const pending2 = sharedLog.pendingEntries(logDir2, []);
  assert.strictEqual(pending2.length, 1);
  assert.strictEqual(pending2[0].entry.id, 'e1');
  ok('علامة اللقطة لا توقف استطلاع سجل المشترك');

  fs.rmSync(dir, { recursive: true, force: true });
  console.log('dbPrimary-qa64: ' + passed + ' فحوص ناجحة');
})().catch(e => { console.error(e); process.exit(1); });
