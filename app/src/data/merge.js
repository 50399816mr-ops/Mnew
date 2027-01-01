// @ts-check
// البيانات: دمج ثلاثي — الأساس + تعديلات هذا الجهاز + ما في الملف المشترك.
// منطق نقي بلا DOM ولا حالة عامة؛ منقول حرفياً من كتلة mlMergeJs الأصلية،
// والجديد غلاف التصدير فقط. window.MLMerge يبقى للتوافق مع أي مستدعٍ قديم.
const stable = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x))
  ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x);
const eq = (a, b) => stable(a) === stable(b);
const num = v => parseInt(String(v === undefined || v === null ? '' : v).replace(/^\D+/, ''), 10) || 0;
const fields = (b, l, r) => {
  const out = {};
  new Set([...Object.keys(r), ...Object.keys(l)]).forEach(f => {
    const v = eq(l[f], r[f]) || (b && eq(l[f], b[f])) ? r[f] : l[f];
    if (v !== undefined) out[f] = v;
  });
  return out;
};
let _mergeConflicts = [];
function list(base, local, remote, key, both, label) {
  const map = (a, side) => {
    const m = new Map();
    (a || []).forEach(x => {
      const k = String(key(x));
      if (m.has(k)) {
        // qa45: مفتاح مكرر داخل قائمة واحدة لا ينهار صامتاً
        _mergeConflicts.push({ kind: 'dup-key', list: label || '', key: k, side });
        return;
      }
      m.set(k, x);
    });
    return m;
  };
  const B = map(base, 'base'), L = map(local, 'local'), R = map(remote, 'remote');
  const out = [], fresh = [];
  R.forEach((r, k) => {
    const l = L.get(k), b = B.get(k);
    if (l) out.push(both && b && !eq(l, b) && !eq(r, b) ? both(b, l, r) : eq(l, r) ? r : (both ? both(b, l, r) : fields(b, l, r)));
    else if (!b || !eq(b, r)) out.push(r);
  });
  L.forEach((l, k) => { if (!R.has(k) && (!B.has(k) || !eq(B.get(k), l))) fresh.push(l); });
  const first = (local || [])[0];
  return first && fresh.includes(first) ? fresh.concat(out) : out.concat(fresh);
}
const unitKey = u => u.groupKey + '|' + u.unitType;
const DOCS = [
  ['savedInvoices', 'invoiceNo', 'invoiceSeqCounter'], ['supplierPayments', 'proofNo', 'receiptSeqCounter'],
  ['salesReturns', 'returnNo', 'returnSeqCounter'], ['supplyInvoices', 'invoiceNo', 'supplySeqCounter'],
  ['supplierReturns', 'returnNo', 'supplierReturnSeqCounter'], ['exchangeDocs', 'exchangeNo', 'exchangeSeqCounter'],
  ['disposalDocs', 'disposalNo', 'disposalSeqCounter']
];
function merge(base, local, remote) {
  _mergeConflicts = [];
  const b = base || {}, l = JSON.parse(JSON.stringify(local)), r = remote;
  const out = fields(base, l, r), renamed = [];
  const docKey = no => x => x.id || x.uid || [x[no], x.date, x.time, x.user].join('|');

  // صنفان جديدان بالرقم نفسه من جهازين: يأخذ صنف هذا الجهاز رقماً جديداً
  const nos = a => new Set((a || []).map(u => num(u.itemNo)));
  const baseNos = nos(b.unitRecords), used = new Set([...nos(l.unitRecords), ...nos(r.unitRecords)]);
  nos(l.unitRecords).forEach(n => {
    if (baseNos.has(n)) return;
    const theirs = (r.unitRecords || []).find(u => num(u.itemNo) === n);
    const mine = (l.unitRecords || []).find(u => num(u.itemNo) === n);
    if (!theirs || theirs.name === mine.name) return;
    let next = 1; while (used.has(next)) next++;
    used.add(next);
    const oldKey = mine.groupKey, newKey = 'ITEM-' + next;
    l.unitRecords.forEach(u => { if (u.groupKey === oldKey) { u.itemNo = next; u.groupKey = newKey; } });
    DOCS.forEach(([k, no]) => {
      const old = new Set((b[k] || []).map(docKey(no)));
      (l[k] || []).forEach(d => { if (old.has(docKey(no)(d))) return; (d.items || []).forEach(it => { if (it.groupKey === oldKey) { it.groupKey = newKey; it.itemNo = next; } }); });
    });
  });

  // الأرصدة تُجمع فروقها حتى لا يضيع بيع جهاز بحفظ جهاز آخر
  out.unitRecords = list(b.unitRecords, l.unitRecords, r.unitRecords, unitKey, (bu, lu, ru) => {
    const m = fields(bu, lu, ru);
    if (!bu && (parseFloat(lu.qty) || 0) !== (parseFloat(ru.qty) || 0)) {
      // qa45: صنف جديد نفسه من جهازين بلا أساس: لا جمع وهمي، تعارض معلن
      _mergeConflicts.push({ kind: 'new-item-qty', name: lu.name || ru.name || '',
        unitType: lu.unitType, localQty: lu.qty, remoteQty: ru.qty });
      m.qty = Math.max(parseFloat(lu.qty) || 0, parseFloat(ru.qty) || 0);
    } else {
      m.qty = +(((parseFloat(ru.qty) || 0) + (parseFloat(lu.qty) || 0) - (bu ? parseFloat(bu.qty) || 0 : 0))).toFixed(4);
    }
    return m;
  }, 'unitRecords');

  DOCS.forEach(([k, no, counter]) => {
    const key = docKey(no);
    const old = new Set((b[k] || []).map(key)), rKeys = new Set((r[k] || []).map(key)), lKeys = new Set((l[k] || []).map(key));
    const taken = new Set((r[k] || []).filter(d => !old.has(key(d)) && !lKeys.has(key(d))).map(d => num(d[no])));
    let max = Math.max(0, ...[...(l[k] || []), ...(r[k] || [])].map(d => num(d[no])));
    let bumped = 0;
    (l[k] || []).forEach(d => {
      if (old.has(key(d)) || rKeys.has(key(d)) || !taken.has(num(d[no]))) return;
      const was = d[no];
      max += 1;
      d[no] = typeof was === 'number' ? max : String(was).replace(/\d+$/, String(max));
      renamed.push({ list: k, from: was, to: d[no] });
      bumped = max + 1;
    });
    out[k] = list(b[k], l[k], r[k], key, null, k);
    const bc = num(b[counter]), lc = num(l[counter]), rc = num(r[counter]);
    out[counter] = Math.max(bumped, lc < bc && rc === bc ? lc : rc < bc && lc === bc ? rc : Math.max(lc, rc)) || 1;
  });

  // qa45: إعادة ترقيم سند محلي تحدّث مراجع السندات المحلية الجديدة إليه
  renamed.forEach(rn => {
    if (rn.list !== 'savedInvoices' && rn.list !== 'supplyInvoices') return;
    const refLists = rn.list === 'savedInvoices' ? ['salesReturns'] : ['supplierReturns', 'exchangeDocs'];
    const refFields = ['invoiceNo', 'sourceInvoiceNo', 'origInvoiceNo', 'saleInvoiceNo', 'supplyInvoiceNo'];
    refLists.forEach(rk => {
      const baseKeys = new Set((b[rk] || []).map(d => String(d.id || d.uid || '')));
      const remoteKeys = new Set((r[rk] || []).map(d => String(d.id || d.uid || '')));
      (out[rk] || []).forEach(d => {
        const dk = String(d.id || d.uid || '');
        if (dk && (baseKeys.has(dk) || remoteKeys.has(dk))) return;
        refFields.forEach(f => { if (d[f] != null && String(d[f]) === String(rn.from)) d[f] = rn.to; });
        (d.items || []).forEach(it => refFields.forEach(f => {
          if (it[f] != null && String(it[f]) === String(rn.from)) it[f] = rn.to;
        }));
      });
    });
  });

  // موردان جديدان بالرقم نفسه من جهازين: يُربط الجديد المحلي بمعرّف البعيد وتُعاد كتابة سنداته
  const conflicts = _mergeConflicts;
  const baseSupIds = new Set((b.suppliers || []).map(x => String(x.id)));
  (l.suppliers || []).slice().forEach(mine => {
    if (baseSupIds.has(String(mine.id))) return;
    const theirs = (r.suppliers || []).find(x => String(x.code) === String(mine.code) && String(x.id) !== String(mine.id));
    if (!theirs) return;
    conflicts.push({ kind: 'dup-supplier-code', code: mine.code, name: mine.name });
    const oldId = mine.id;
    l.suppliers = l.suppliers.filter(x => x !== mine);
    DOCS.forEach(([k]) => (l[k] || []).forEach(d => {
      if (String(d.supplierId) === String(oldId)) d.supplierId = theirs.id;
      (d.items || []).forEach(it => { if (String(it.supplierId) === String(oldId)) it.supplierId = theirs.id; });
    }));
    (l.supplierPayments || []).forEach(d => { if (String(d.supplierId) === String(oldId)) d.supplierId = theirs.id; });
  });
  out.suppliers = list(b.suppliers, l.suppliers, r.suppliers, x => x.id, null, 'suppliers');
  out.users = list(b.users, l.users, r.users, x => String(x.username).toLowerCase(), null, 'users');
  out.deletedItemNumbers = list(b.deletedItemNumbers, l.deletedItemNumbers, r.deletedItemNumbers, x => x);
  out.customUnits = list(b.customUnits, l.customUnits, r.customUnits, x => x.k || x.key || x.id || stable(x), null, 'customUnits');
  // رصد التعارضات لإظهارها لا إخفائها (الفائز الحتمي الحالي يبقى حتى لا تتوقف المزامنة)
  const scanList = (keyName, keyFn, label) => {
    const B = new Map((b[keyName] || []).map(x => [String(keyFn(x)), x]));
    const L = new Map((l[keyName] || []).map(x => [String(keyFn(x)), x]));
    const R = new Map((r[keyName] || []).map(x => [String(keyFn(x)), x]));
    B.forEach((bv, k) => {
      const lv = L.get(k), rv = R.get(k);
      if ((!lv && rv && !eq(bv, rv)) || (!rv && lv && !eq(bv, lv)))
        conflicts.push({ kind: 'delete-edit', list: label, key: k });
      else if (lv && rv && !eq(lv, bv) && !eq(rv, bv) && !eq(lv, rv)) {
        const diffFields = [...new Set([...Object.keys(lv), ...Object.keys(rv)])]
          .filter(f => !eq(lv[f], bv[f]) && !eq(rv[f], bv[f]) && !eq(lv[f], rv[f]) && f !== 'qty');
        if (diffFields.length) conflicts.push({ kind: 'field', list: label, key: k, fields: diffFields });
      }
    });
  };
  DOCS.forEach(([k, no]) => scanList(k, docKey(no), k));
  scanList('suppliers', x => x.id, 'suppliers');
  scanList('unitRecords', unitKey, 'unitRecords');
  (out.unitRecords || []).forEach(u => {
    if ((parseFloat(u.qty) || 0) < 0) conflicts.push({ kind: 'negative-qty', name: u.name, unitType: u.unitType, qty: u.qty });
  });
  const seenCodes = {};
  (out.suppliers || []).forEach(x => {
    const code = String(x.code);
    if (seenCodes[code]) conflicts.push({ kind: 'dup-supplier-code', code, name: x.name });
    seenCodes[code] = 1;
  });
  return { data: out, renamed, conflicts };
}

/** واجهة الدمج كما كانت باسم MLMerge. */
export const MLMerge = { merge, eq };
export { merge, eq };
if (typeof window !== 'undefined') window.MLMerge = MLMerge;
