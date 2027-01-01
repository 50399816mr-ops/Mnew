'use strict';
/*
 * qa64 — عامل قاعدة البيانات في utilityProcess منفصل.
 * node:sqlite متزامنة؛ عزلها هنا يعني أن هجرة/تحقق/تصدير كبيراً لا يحجب
 * العملية الرئيسية ولا الواجهة. القاعدة مصدر الحقيقة والهجرة/المرآة البثّيتان هنا:
 * موت هذا العامل لا يوقف الحفظ الفوري المحلي، والعملية الرئيسية
 * تعيد تشغيله عند أول طلب تالٍ.
 */
const { DbService } = require('./dbService');

const svc = new DbService({});
const port = process.parentPort;

const METHODS = {
  status: () => svc.status(),
  setPaths: a => { svc.setPaths(a.dbPath, a.excelPath); return svc.status(); },
  migrateShadow: a => svc.migrateFromExcel(a.excelPath, { force: !!a.force }),
  migrateStreaming: a => svc.migrateFromExcelStreaming(a.excelPath,
    { force: !!a.force, preserve: !!a.preserve }),
  exportStreaming: a => svc.exportExcelStreaming(a.outPath, a),
  lightPayload: () => svc.lightPayload(),
  reportsSummary: a => svc.reportsSummary(a),
  balancesAt: a => svc.balancesAt(a),
  verify: a => svc.verifyAgainstExcel(a.excelPath),
  integrity: () => svc.integrityCheck(),
  checkpoint: () => svc.checkpoint(),
  queryDocs: a => svc.queryDocs(a),
  getDoc: a => svc.getDoc(a.collection, a.idOrSeq),
  movements: a => svc.queryMovements(a),
  supplierAccounts: a => svc.supplierAccounts(a),
  queryItems: a => svc.queryItems(a),
  findByBarcode: a => svc.findByBarcode(a.code),
  listSuppliers: () => svc.listSuppliers(),
  counters: () => svc.getCounters(),
  settings: () => svc.getSettings(),
  saveChangeSet: a => svc.saveChangeSet(a),
  exportExcel: a => svc.exportExcel(a.outPath, a),
  backup: a => svc.backup(a.outPath),
  restore: a => svc.restore(a.fromPath),
  close: () => { svc.close(); return { ok: true }; }
};

port.on('message', e => {
  const msg = e.data || {};
  const { id, method, args } = msg;
  Promise.resolve()
    .then(() => {
      if (!METHODS[method]) throw new Error('طريقة قاعدة بيانات غير معروفة: ' + method);
      return METHODS[method](args || {});
    })
    .then(result => port.postMessage({ id, ok: true, result }))
    .catch(err => port.postMessage({ id, ok: false, error: String(err && err.message || err) }));
});
