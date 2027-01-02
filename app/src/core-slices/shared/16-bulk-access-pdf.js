// مشترك: التحديد الجماعي وAccess وPDF
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 16336-17733) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ============================================================
    //  شاشة التقارير (مسؤول فقط): مجموع المبيعات + مجموع المرتجعات
    //  + مجموع البيع بعد خصم المرتجعات (صافي)، وفواتير/مرتجعات
    //  بنوافذها المعتادة، وعرض فترة من تاريخ إلى تاريخ مع طباعتها.
    //  الربح: من التكلفة المسجلة في سطر الفاتورة إن وُجدت، وإلا
    //  من تكلفة الصنف الحالية. المرتجعات تعيد الرصيد للمخزن
    //  (عند حفظها) وتُخصم هنا من الصافي ومن تكلفة المبيعات.
    // ============================================================
    function reportLineCost(line, unitRecs, groupMap) {
      if (line && line.unitCost !== undefined && line.unitCost !== null && Number.isFinite(parseFloat(line.unitCost))) {
        return parseFloat(line.unitCost);
      }
      const rec = (unitRecs || []).find(r => r.id === (line && line.recordId))
        || (unitRecs || []).find(r => recHasBarcode(r, line && line.barcode) && r.unitType === (line && line.unitType))
        || (unitRecs || []).find(r => String(r.groupKey) === String(line && line.groupKey) && r.unitType === (line && line.unitType));
      if (!rec) return 0;
      const recs = groupMap ? (groupMap.get(String(rec.groupKey)) || [rec]) : [rec];
      return getUnitCostFromRecord(rec, recs);
    }
    function computeReports(fromDate, toDate, src) {
      src = src || {};
      if (typeof _dbMode !== 'undefined' && _dbMode && !src.savedInvoices) {
        const r = dbQuerySync('reportsSummary', { from: fromDate || '', to: toDate || '' });
        return { ...r, netCost: r.salesCost - r.returnsCost,
          paymentsCount: undefined, salesList: [], returnsList: [] };
      }
      const invoices = src.savedInvoices || savedInvoices;
      const returns = src.salesReturns || salesReturns;
      const units = src.unitRecords || unitRecords;
      const supply = src.supplyInvoices || supplyInvoices;
      const payments = src.supplierPayments || supplierPayments;
      const inRange = d => {
        const ds = String(d || '').slice(0, 10);
        if (!fromDate && !toDate) return true;
        if (!ds) return false;
        let a = fromDate || '', b = toDate || '';
        if (a && b && a > b) { const x = a; a = b; b = x; }
        return (!a || ds >= a) && (!b || ds <= b);
      };
      const groupMap = new Map();
      units.forEach(r => {
        const k = String(r.groupKey);
        if (!groupMap.has(k)) groupMap.set(k, []);
        groupMap.get(k).push(r);
      });
      const salesList = invoices.filter(inv => !inv.cancelled && inRange(inv.date));
      const returnsList = returns.filter(r => !r.cancelled && inRange(r.date));
      const supplyList = supply.filter(inv => !inv.cancelled && inRange(inv.date));
      const paymentsList = payments.filter(p => !p.cancelled && inRange(p.date));
      const salesTotal = salesList.reduce((a, inv) => a + (Number.isFinite(parseFloat(inv.totalAmount))
        ? parseFloat(inv.totalAmount)
        : (inv.items || []).reduce((x, it) => x + (parseFloat(it.total) || 0), 0)), 0);
      const returnsTotal = returnsList.reduce((a, r) => a + (Number.isFinite(parseFloat(r.totalSell))
        ? parseFloat(r.totalSell)
        : (r.items || []).reduce((x, it) => x + (parseFloat(it.totalSell) || 0), 0)), 0);
      const salesCost = salesList.reduce((a, inv) => a + (inv.items || []).reduce(
        (x, it) => x + reportLineCost(it, units, groupMap) * (parseFloat(it.qty) || 0), 0), 0);
      const returnsCost = returnsList.reduce((a, r) => a + (Number.isFinite(parseFloat(r.totalCost))
        ? parseFloat(r.totalCost)
        : (r.items || []).reduce((x, it) => x + reportLineCost(it, units, groupMap) * (parseFloat(it.qty) || 0), 0)), 0);
      let invCost = 0, invSell = 0;
      units.forEach(r => {
        const recs = groupMap.get(String(r.groupKey)) || [r];
        const q = parseFloat(r.qty) || 0;
        invCost += q * getUnitCostFromRecord(r, recs);
        invSell += q * getUnitSellFromRecord(r, recs);
      });
      const supRetList = (src.supplierReturns || supplierReturns).filter(r => !r.cancelled && inRange(r.date));
      const exchList = (src.exchangeDocs || exchangeDocs).filter(r => !r.cancelled && inRange(r.date));
      const supplierReturnsTotal = supRetList.reduce((a, r) => a + (parseFloat(r.totalCost) || 0), 0);
      const exchangeTotal = exchList.reduce((a, r) => a + (parseFloat(r.totalCost) || 0), 0);
      const supplyTotal = supplyList.reduce((a, inv) => a + (parseFloat(inv.totalCost) || 0), 0);
      const paidTotal = paymentsList.reduce((a, p) => a + (parseFloat(p.amount) || 0), 0);
      // qa43: زائد تبديل رفض المستخدم إضافته لحساب المورد لا يدخل المستحق،
      // كما في حساب المورد نفسه (exchangeDocSupplierNet): أثره الصافي صفر
      const upTo = d => { const ds = String(d || '').slice(0, 10); return !toDate || (ds && ds <= toDate); };
      const exchDue = activeDocs(src.exchangeDocs || exchangeDocs).filter(r => upTo(r.date)).reduce((a, r) => {
        const t = parseFloat(r.totalCost) || 0;
        if (r.excessToSupplier === false && t > 0) {
          const nets = {};
          (r.items || []).forEach(it => {
            const k = String(it.supplierId || '');
            nets[k] = (nets[k] || 0) + (it.mode === 'deduct' ? -1 : 1) * (parseFloat(it.totalCost) || 0);
          });
          const pos = Object.values(nets).filter(v => v > 0).reduce((x, v) => x + v, 0);
          const neg = Object.values(nets).filter(v => v < 0).reduce((x, v) => x + v, 0);
          return a + (pos > 0 ? neg + pos * ((-neg) / pos) : t);
        }
        return a + t;
      }, 0);
      // qa45: «المتبقي المستحق» رصيد تراكمي حتى نهاية المدى المختار
      // (بلا مدى = كل الأزمنة كما في بطاقة الملخص)
      const dueAll = activeDocs(supply).filter(inv => upTo(inv.date)).reduce((a, inv) => a + (parseFloat(inv.totalCost) || 0), 0)
        + exchDue
        - activeDocs(src.supplierReturns || supplierReturns).filter(r => upTo(r.date)).reduce((a, r) => a + (parseFloat(r.totalCost) || 0), 0);
      const paidAll = activeDocs(payments).filter(p => upTo(p.date)).reduce((a, p) => a + (parseFloat(p.amount) || 0), 0);
      return {
        salesTotal, returnsTotal, netTotal: salesTotal - returnsTotal,
        salesCost, returnsCost, netCost: salesCost - returnsCost,
        salesProfit: (salesTotal - returnsTotal) - (salesCost - returnsCost),
        inventoryCost: invCost, inventorySell: invSell, inventoryProfit: invSell - invCost,
        supplyTotal, paidTotal, remainingDue: dueAll - paidAll,
        salesCount: salesList.length, returnsCount: returnsList.length,
        supplyCount: supplyList.length, paymentsCount: paymentsList.length,
        supplierReturnsTotal, supplierReturnsCount: supRetList.length,
        exchangeTotal, exchangeCount: exchList.length,
        salesList, returnsList
      };
    }
    function renderReports() {
      if (!canDo('screen.reports')) return;
      // qa38: مجاميع التقارير القديمة لا تظهر لمن مُنع تبويباتها
      if (!canDo('reports.tabSales') && !canDo('reports.tabExtra')) {
        ['reportSalesTotal','reportReturnsTotal','reportNetTotal','reportSalesCost','reportSalesProfit',
         'reportInvCost','reportInvSell','reportInvProfit','reportSupplyTotal','reportPaidTotal',
         'reportRemainingDue','reportSalesCount','reportReturnsCount','reportSupplyCount',
         'reportSupplierReturnsTotal','reportSupplierReturnsCount','reportExchangeTotal','reportExchangeCount',
         'repDaySales','repMonthSales','repYearSales'].forEach(id => {
          const el = document.getElementById(id); if (el) el.textContent = '—';
        });
        return;
      }
      const r = computeReports('', '');
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('reportSalesTotal', safeMoney(r.salesTotal));
      set('reportReturnsTotal', safeMoney(r.returnsTotal));
      set('reportNetTotal', safeMoney(r.netTotal));
      set('reportSalesCost', safeMoney(r.salesCost));
      set('reportSalesProfit', safeMoney(r.salesProfit));
      set('reportInvCost', safeMoney(r.inventoryCost));
      set('reportInvSell', safeMoney(r.inventorySell));
      set('reportInvProfit', safeMoney(r.inventoryProfit));
      set('reportSupplyTotal', safeMoney(r.supplyTotal));
      set('reportPaidTotal', safeMoney(r.paidTotal));
      set('reportRemainingDue', safeMoney(r.remainingDue));
      set('reportSalesCount', String(r.salesCount));
      set('reportReturnsCount', String(r.returnsCount));
      set('reportSupplyCount', String(r.supplyCount));
      set('reportSupplierReturnsTotal', safeMoney(r.supplierReturnsTotal));
      set('reportSupplierReturnsCount', String(r.supplierReturnsCount));
      set('reportExchangeTotal', safeMoney(r.exchangeTotal));
      set('reportExchangeCount', String(r.exchangeCount));
      const day = getTodayDate();
      const salesSum = prefix => safeMoney(savedInvoices.filter(x => !x.cancelled && String(x.date).startsWith(prefix)).reduce((a, x) => a + (Number(x.totalAmount) || 0), 0));
      set('repDaySales', salesSum(day));
      set('repMonthSales', salesSum(day.slice(0, 7)));
      set('repYearSales', salesSum(day.slice(0, 4)));
      showReportSalesPeriod(true);
      showReportReturnsPeriod(true);
      showReportPaymentsPeriod(true);
      showReportSupplierReturnsPeriod(true);
    }
    function reportPeriodList(kind) {
      const from = document.getElementById(kind === 'sales' ? 'reportSalesFrom' : 'reportReturnsFrom').value || '';
      const to = document.getElementById(kind === 'sales' ? 'reportSalesTo' : 'reportReturnsTo').value || '';
      if (!from && !to) return (kind === 'sales' ? savedInvoices : salesReturns).slice();
      return kind === 'sales'
        ? selectRangeRecords(savedInvoices, r => r.date, r => Number(r.invoiceNo), from, to, null, null) || []
        : selectRangeRecords(salesReturns, r => r.date, r => Number(r.returnNo), from, to, null, null) || [];
    }
    function showReportSalesPeriod(silent) {
      if (!canDo('reports.periodSales')) { if (!silent) showPermDenied('reports.periodSales'); return; }
      const list = reportPeriodList('sales');
      const body = document.getElementById('reportSalesPeriodBody');
      const sorted = list.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || (a.invoiceNo - b.invoiceNo));
      const total = activeDocs(sorted).reduce((a, inv) => a + (parseFloat(inv.totalAmount) || 0), 0);
      document.getElementById('reportSalesPeriodTotal').textContent = safeMoney(total);
      body.innerHTML = sorted.map(inv => `
        <tr data-report-kind="sales" data-report-id="${escHtml(inv.invoiceNo)}"${inv.cancelled ? ' class="doc-cancelled"' : ''}>
          <td class="invoice-num-title">${escHtml(safeQty(mlSeq(inv.invoiceNo)))}</td>
          <td>${formatAppDate(inv.date)}</td>
          <td>${escHtml((inv.items || []).length)}</td>
          <td>${escHtml(safeQty(inv.totalQty))}</td>
          <td>${safeMoney(inv.totalAmount)}</td>
          <td><button class="btn-yellow mini-btn" onclick="openInvoiceDetails(${escHtml(safeQty(inv.invoiceNo))})">${t('thOpen')}</button></td>
        </tr>`).join('') || '<tr><td colspan="6">لا توجد فواتير بيع.</td></tr>';
      if (!silent) SoundFX.view();
    }
    function showReportReturnsPeriod(silent) {
      if (!canDo('reports.periodReturns')) { if (!silent) showPermDenied('reports.periodReturns'); return; }
      const list = reportPeriodList('returns');
      const body = document.getElementById('reportReturnsPeriodBody');
      const sorted = list.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || (a.returnNo - b.returnNo));
      const total = activeDocs(sorted).reduce((a, r) => a + (parseFloat(r.totalSell) || 0), 0);
      document.getElementById('reportReturnsPeriodTotal').textContent = safeMoney(total);
      const sumR = k => activeDocs(sorted).reduce((a, r) => a + (parseFloat(r[k]) || 0), 0);
      document.getElementById('repPerRetCount').textContent = activeDocs(sorted).reduce((a, r) => a + (r.items || []).length, 0);
      document.getElementById('repPerRetQty').textContent = safeQty(sumR('totalQty'));
      document.getElementById('repPerRetCost').textContent = safeMoney(sumR('totalCost'));
      document.getElementById('repPerRetSell').textContent = safeMoney(total);
      body.innerHTML = sorted.map(r => `
        <tr data-report-kind="returns" data-report-id="${escHtml(r.returnNo)}"${r.cancelled ? ' class="doc-cancelled"' : ''}>
          <td class="invoice-num-title">${escHtml(safeQty(mlSeq(r.returnNo)))}</td>
          <td>${escHtml(formatAppDate(r.date))} <small>${escHtml(formatTime12h(r.time))}</small></td>
          <td>${escHtml(r.user)}</td>
          <td>${escHtml((r.items || []).length)}</td>
          <td>${escHtml(safeQty(r.totalQty))}</td>
          <td>${money2(r.totalCost)}</td>
          <td>${money2(r.totalSell)}</td>
          <td><button class="btn-yellow mini-btn" onclick="openReturnDetails(${escHtml(safeQty(r.returnNo))})">عرض</button></td>
          <td><button class="btn-yellow mini-btn" onclick="openReturnEdit(${escHtml(safeQty(r.returnNo))})">${t('thEdit')}</button></td>
        </tr>`).join('') || '<tr><td colspan="9">لا توجد مرتجعات.</td></tr>';
      if (!silent) SoundFX.view();
    }
    function printReportPeriod(kind) {
      if (!requirePerm(kind === 'sales' ? 'reports.periodSalesPrint' : 'reports.periodReturnsPrint')) return;
      const list = reportPeriodList(kind);
      if (!list.length) { SoundFX.warn(); showToast('⚠️ لا توجد سجلات للطباعة.'); return; }
      const sorted = list.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))
        || ((kind === 'sales' ? a.invoiceNo : a.returnNo) - (kind === 'sales' ? b.invoiceNo : b.returnNo)));
      const parts = appendMultiPrintSummary(sorted.map(r => kind === 'sales' ? buildSalesInvoicePrint(r) : buildReturnPrint(r)), kind, sorted);
      const a4 = joinMultiA4Docs(parts);
      const thermal = typeKey => parts
        .map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
        .join('<div class="tr-page-break"></div>');
      openPrintChoiceModal(a4, thermal, true);
    }
    function printReportSalesPeriod() { printReportPeriod('sales'); }
    function printReportReturnsPeriod() { printReportPeriod('returns'); }
    function supplierNameOf(id) { const sup = suppliers.find(x => String(x.id) === String(id)); return sup ? sup.name : ''; }
    function paymentRowHtml(p, i) {
      const admin = isMasterAdmin();
      const numericProof = String(mlSeq(String(p.proofNo || '').replace(/[^0-9]/g, '')) || '') || String(i + 1);
      return `<tr data-report-kind="payments" data-report-id="${escHtml(p.id)}">
        <td>${i + 1}</td><td>${escHtml(numericProof)}</td>
        <td>${formatAppDate(p.date)} <small>${escHtml(formatTime12h(p.time))}</small></td>
        <td>${escHtml(supplierNameOf(p.supplierId))}</td>
        <td>${safeMoney(p.amount)}</td>
        <td><button class="btn-yellow mini-btn "  onclick="editSupplierPayment('${encArg(p.id)}'); setTimeout(renderPaymentsReport, 50)">${t('thEdit')}</button></td>
      </tr>`;
    }
    function renderPaymentsReport() {
      const body = document.getElementById('paymentsReportBody');
      if (!body) return;
      const sorted = supplierPayments.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || (numericPartOf(a.proofNo) - numericPartOf(b.proofNo)));
      body.innerHTML = sorted.map(paymentRowHtml).join('') || '<tr><td colspan="6">لا توجد مدفوعات.</td></tr>';
      const tot = document.getElementById('paymentsReportTotal');
      if (tot) tot.textContent = safeMoney(activeDocs(sorted).reduce((a, p) => a + (parseFloat(p.amount) || 0), 0));
    }
    function openPaymentsReport() {
      if (!requirePerm('reports.openPayments')) return;
      renderPaymentsReport();
      document.getElementById('paymentsReportModal').classList.add('open');
    }
    function closePaymentsReport() { document.getElementById('paymentsReportModal').classList.remove('open'); }
    function reportPaymentsPeriodList() {
      const from = document.getElementById('reportPaymentsFrom').value || '';
      const to = document.getElementById('reportPaymentsTo').value || '';
      if (!from && !to) return supplierPayments.slice();
      return selectRangeRecords(supplierPayments, r => r.date, r => numericPartOf(r.proofNo), from, to, null, null) || [];
    }
    function showReportPaymentsPeriod(silent) {
      if (!canDo('reports.periodPayments')) { if (!silent) showPermDenied('reports.periodPayments'); return; }
      const list = reportPaymentsPeriodList();
      const body = document.getElementById('reportPaymentsPeriodBody');
      const sorted = list.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || (numericPartOf(a.proofNo) - numericPartOf(b.proofNo)));
      document.getElementById('reportPaymentsPeriodTotal').textContent = safeMoney(activeDocs(sorted).reduce((a, p) => a + (parseFloat(p.amount) || 0), 0));
      const admin = isMasterAdmin();
      body.innerHTML = sorted.map(p => `<tr data-report-kind="payments" data-report-id="${escHtml(p.id)}">
        <td>${escHtml(String(mlSeq(String(p.proofNo || '').replace(/[^0-9]/g, '')) || '') || '-')}</td>
        <td>${formatAppDate(p.date)} <small>${escHtml(formatTime12h(p.time))}</small></td>
        <td>${escHtml(supplierNameOf(p.supplierId))}</td>
        <td>${safeMoney(p.amount)}</td>
        <td><button class="btn-yellow mini-btn "  onclick="editSupplierPayment('${encArg(p.id)}'); setTimeout(showReportPaymentsPeriod, 50)">${t('thEdit')}</button></td>
      </tr>`).join('') || '<tr><td colspan="5">لا توجد مدفوعات.</td></tr>';
      if (!silent) SoundFX.view();
    }
    function printReportPaymentsPeriod() {
      if (!requirePerm('reports.periodPaymentsPrint')) return;
      const list = reportPaymentsPeriodList();
      if (!list.length) { SoundFX.warn(); showToast('⚠️ لا توجد مدفوعات للطباعة.'); return; }
      const sorted = list.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || (numericPartOf(a.proofNo) - numericPartOf(b.proofNo)));
      const parts = appendMultiPrintSummary(sorted.map(r => buildSupplierPaymentPrint(r)), 'payments', sorted);
      const a4 = joinMultiA4Docs(parts);
      const thermal = typeKey => parts
        .map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
        .join('<div class="tr-page-break"></div>');
      openPrintChoiceModal(a4, thermal, true);
    }
    function printReportSelected(kind, fromBodyId) {
      // qa47: أيٌّ من صلاحية طباعة المحدد أو طباعة النوع تكفي وحدها كالحذف
      const _kindPrint = { sales: 'sale.print', disposal: 'disposal.print', returns: 'returns.print', supplierReturns: 'supRet.print',
        exchange: 'exchange.print', payments: 'supplier.paymentPrint', supply: 'supply.print',
        duePayments: 'supplier.paymentPrint' }[kind];
      const _kindBulk = { sales: 'sale.bulkPrint', disposal: 'disposal.bulkPrint', returns: 'returns.bulkPrint',
        supplierReturns: 'supRet.bulkPrint', exchange: 'exchange.bulkPrint' }[kind];
      const _printKeys = [bulkPermKey(fromBodyId, 'print'), _kindPrint, _kindBulk].filter(Boolean);
      if (_printKeys.length && !requirePermAny([...new Set(_printKeys)])) return;
      // طباعة المحدد من سجل البيع/تقرير المرتجعات متاحة للكاشير كما كانت
      // الطباعة الفردية؛ جداول التقارير والمدفوعات للمسؤول فقط
      const cashierPrintOk = fromBodyId === 'salesLogTableBody' || fromBodyId === 'returnsReportBody';
      // طباعة المحدد من سلة تبديل السلع / مرتجع المورد الحالي (سطور محددة)
      if (kind === 'exchangeCurrent' || kind === 'supplierReturnCurrent') {
        const tb0 = document.getElementById(fromBodyId);
        const lineIds = tb0 ? [...tb0.querySelectorAll('tr')].filter(tr => tr.querySelector('.bulk-chk:checked') && tr.dataset.lineId).map(tr => tr.dataset.lineId) : [];
        if (!lineIds.length) { SoundFX.warn(); showToast('⚠️ حدّد سطرًا واحدًا على الأقل بمربع التحديد أولاً.'); return; }
        let parts;
        if (kind === 'exchangeCurrent') {
          const items = currentExchangeItems.filter(x => lineIds.includes(x.lineId));
          if (!items.length) { SoundFX.warn(); showToast('⚠️ لم تعد السطور المحددة موجودة.'); return; }
          const add = items.filter(x => x.mode !== 'deduct').reduce((a, x) => a + (Number(x.totalCost) || 0), 0);
          const deduct = items.filter(x => x.mode === 'deduct').reduce((a, x) => a + (Number(x.totalCost) || 0), 0);
          parts = buildExchangePrint({
            exchangeNo: exchangeSeqCounter, date: (document.getElementById('exDate') || {}).value || localDateStr(),
            time: localTimeStr(), user: currentUser ? currentUser.username : '',
            totalQty: +items.reduce((a, x) => a + exSignedQty(x), 0).toFixed(4),
            totalAdd: rMoney(add), totalDeduct: rMoney(deduct), totalCost: rMoney(add - deduct), items
          });
        } else {
          const items = currentSupplierReturnItems.filter(x => lineIds.includes(x.lineId));
          if (!items.length) { SoundFX.warn(); showToast('⚠️ لم تعد السطور المحددة موجودة.'); return; }
          const sup = suppliers.find(x => String(x.id) === String(activeSupplierAccountId)) || {};
          parts = buildSupplierReturnPrint({
            returnNo: supplierReturnSeqCounter, supplierId: sup.id || '', supplierCode: sup.code || '', supplierName: sup.name || '',
            date: localDateStr(), time: localTimeStr(), user: currentUser ? currentUser.username : '',
            totalQty: +items.reduce((a, x) => a + (Number(x.qty) || 0), 0).toFixed(4),
            totalCost: rMoney(items.reduce((a, x) => a + (Number(x.totalCost) || 0), 0)), items
          });
        }
        SoundFX.print();
        printHtmlMulti(parts.html, parts.thermal);
        return;
      }
      // تقرير فواتير التوريد ودفع المستحق: رقم السجل من زر الطباعة في الصف نفسه
      if (kind === 'supply' || kind === 'duePayments') {
        const isSupply = kind === 'supply';
        const fn = isSupply ? 'printSingleSupplyInvoice' : 'printSupplierPaymentReceipt';
        const tb1 = document.getElementById(fromBodyId);
        const docs = [...tb1.rows].filter(tr => tr.querySelector('.bulk-chk:checked')).map(tr => {
          const btn = tr.querySelector(`button[onclick^="${fn}("]`);
          const m = btn && btn.getAttribute('onclick').match(/'([^']*)'/);
          return m && (isSupply ? supplyInvoices : supplierPayments).find(x => x.id === decId(m[1]));
        }).filter(Boolean);
        if (!docs.length) { SoundFX.warn(); showToast('⚠️ حدّد سجلًا واحدًا على الأقل بمربع التحديد أولاً.'); return; }
        const list = docs.map(d => isSupply ? buildSupplyInvoicePrint(d) : buildSupplierPaymentPrint(d));
        openPrintChoiceModal(joinMultiA4Docs(list), typeKey => list
          .map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
          .join('<div class="tr-page-break"></div>'), true);
        return;
      }
      const bodyId = fromBodyId || (kind === 'sales' ? 'reportSalesPeriodBody' : kind === 'returns' ? 'reportReturnsPeriodBody' : kind === 'supplierReturns' ? 'reportSupplierReturnsPeriodBody' : kind === 'exchange' ? 'exchangeReportBody' : 'reportPaymentsPeriodBody');
      const tb = document.getElementById(bodyId);
      const ids = tb ? [...tb.querySelectorAll('tr')].filter(tr => { const c = tr.querySelector('.bulk-chk:checked'); return c && tr.dataset.reportId !== undefined; }).map(tr => tr.dataset.reportId) : [];
      if (!ids.length) { SoundFX.warn(); showToast('⚠️ حدّد سجلًا واحدًا على الأقل بمربع التحديد أولاً.'); return; }
      let records = [];
      if (kind === 'sales') records = ids.map(id => savedInvoices.find(x => String(x.invoiceNo) === String(id))).filter(Boolean);
      else if (kind === 'returns') records = ids.map(id => salesReturns.find(x => String(x.returnNo) === String(id))).filter(Boolean);
      else if (kind === 'supplierReturns') records = ids.map(id => supplierReturns.find(x => String(x.returnNo) === String(id))).filter(Boolean);
      else if (kind === 'exchange') records = ids.map(id => exchangeDocs.find(x => String(x.exchangeNo) === String(id))).filter(Boolean);
      else if (kind === 'disposal') records = ids.map(id => disposalDocs.find(x => String(x.disposalNo) === String(id))).filter(Boolean);
      else records = ids.map(id => supplierPayments.find(x => String(x.id) === String(id))).filter(Boolean);
      if (!records.length) { SoundFX.warn(); showToast('⚠️ لم تعد السجلات المحددة موجودة.'); return; }
      const parts = appendMultiPrintSummary(records.map(r => kind === 'sales' ? buildSalesInvoicePrint(r) : kind === 'disposal' ? buildDisposalPrint(r) : kind === 'returns' ? buildReturnPrint(r) : kind === 'supplierReturns' ? buildSupplierReturnPrint(r) : kind === 'exchange' ? buildExchangePrint(r) : buildSupplierPaymentPrint(r)), kind, records);
      const a4 = joinMultiA4Docs(parts);
      const thermal = typeKey => parts
        .map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
        .join('<div class="tr-page-break"></div>');
      openPrintChoiceModal(a4, thermal, true);
    }
    function reportsSummaryRows() {
      const r = computeReports('', '');
      return [
        ['مجموع المبيعات', r.salesTotal],
        ['مجموع المرتجعات', r.returnsTotal],
        ['مجموع البيع بعد خصم المرتجعات (صافي)', r.netTotal],
        ['تكلفة المبيعات', r.salesCost],
        ['ربح المبيعات (الصافي بعد المرتجعات)', r.salesProfit],
        ['تكلفة المخزون الحالي', r.inventoryCost],
        ['بيع المخزون الحالي', r.inventorySell],
        ['ربح المخزون المتوقع', r.inventoryProfit],
        ['مجموع التوريد', r.supplyTotal],
        ['مدفوع للموردين', r.paidTotal],
        ['المتبقي المستحق للموردين', r.remainingDue],
        ['عدد فواتير البيع', r.salesCount],
        ['عدد المرتجعات', r.returnsCount],
        ['عدد فواتير التوريد', r.supplyCount],
        ['إجمالي مرتجع الموردين', r.supplierReturnsTotal],
        ['عدد مرتجع الموردين', r.supplierReturnsCount],
        ['إجمالي تبديل السلع (صافي)', r.exchangeTotal],
        ['عدد سندات تبديل السلع', r.exchangeCount]
      ];
    }
    function printReportsSummary() {
      if (!requirePerm('reports.printSummary')) return;
      const rows = reportsSummaryRows();
      const isCount = label => label.startsWith('عدد');
      const html = `
        <div class="inv-watermark-wrap" style="${invoiceA4Style(720)}">
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('تقرير المبيعات والمرتجعات', 6)}
          <div style="display:flex; justify-content:space-between; margin-bottom:10px; font-weight:bold; border-bottom:1px solid #000; padding-bottom:6px;">
            <span>التاريخ: ${escHtml(formatAppDate(localDateStr()))} ${escHtml(formatTime12h(localTimeStr()))}</span>
          </div>
          <table class="inv-print-table" style="width:100%; border-collapse:collapse; text-align:center;">
            <colgroup><col style="width:70%"><col style="width:30%"></colgroup>
            <thead><tr style="background:#eee;"><th style="border:1px solid #000; padding:5px; text-align:right;">البيان</th><th style="border:1px solid #000; padding:5px;">المبلغ</th></tr></thead>
            <tbody>${rows.map(([label, v]) => `<tr><td style="border:1px solid #000; padding:5px; text-align:right;">${escHtml(label)}</td><td style="border:1px solid #000; padding:5px;">${isCount(label) ? escHtml(v) : safeMoney(v)}</td></tr>`).join('')}</tbody>
          </table>
          </div>
        </div>`;
      const thermal = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('تقرير المبيعات والمرتجعات', getInvoiceTypeDesign(typeKey))}
        <div class="tr-totals">
          ${rows.map(([label, v]) => `<div class="tr-total-row"><span>${escHtml(label)}:</span><span>${isCount(label) ? escHtml(v) : safeMoney(v)}</span></div>`).join('')}
        </div>
        <div class="tr-footer">***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      openPrintChoiceModal(html, thermal, true);
    }
    function exportReportsExcel() {
      if (!requirePerm('reports.exportExcel')) return;
      if (typeof XLSX === 'undefined') { SoundFX.warn(); showToast('❌ مكتبة Excel غير محمّلة.'); return; }
      try {
        const rows = reportsSummaryRows().map(([label, v]) => ({ 'البيان': label, 'المبلغ': rMoney(v) }));
        const ws = XLSX.utils.json_to_sheet(rows);
        formatMoneyColumns(ws, ['المبلغ']);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'التقارير');
        const data = XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
        const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `تقرير_المبيعات_والمرتجعات_${getTodayDate()}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
        SoundFX.save();
        showToast('📊 تم تصدير التقرير إلى Excel بنجاح!');
      } catch (err) {
        SoundFX.warn();
        showToast('❌ تعذّر تصدير التقرير: ' + (err && err.message ? err.message : err));
      }
    }
    // تنسيق خلايا المال في Excel بثلاث خانات عشرية دون تغيير القيم الرقمية
    function formatMoneyColumns(ws, headers) {
      if (!ws || typeof XLSX === 'undefined' || !ws['!ref']) return;
      const range = XLSX.utils.decode_range(ws['!ref']);
      for (let c = range.s.c; c <= range.e.c; c++) {
        const head = ws[XLSX.utils.encode_cell({ r: range.s.r, c })];
        if (!head || !headers.includes(String(head.v))) continue;
        for (let r = range.s.r + 1; r <= range.e.r; r++) {
          const cell = ws[XLSX.utils.encode_cell({ r, c })];
          if (cell && typeof cell.v === 'number') cell.z = moneyFormatPattern();
        }
      }
    }

    // ===== نظام مربع التحديد + زر «حذف المحدد» لكل الجداول =====
    const BULK_TABLES = {
      currentInvoiceTableBody: { what: 'سطر من الفاتورة' },
      currentReturnTableBody: { what: 'سطر من المرتجع' },
      storageTableBody: { what: 'صنف (بكل وحداته)' },
      lowStockTableBody: { what: 'صنف (بكل وحداته)' },
      suppliersTableBody: { what: 'مورد' },
      supplierPaymentsTableBody: { what: 'دفعة', printKind: 'duePayments' },
      supplierInvoicesTableBody: { what: 'فاتورة توريد', printKind: 'supply', checkbox: 'عكس أثر فواتير التوريد على الأرصدة (خصم الكميات المورّدة) وحساب المورد' },
      usersTableBody: { what: 'مستخدم' },
      salesLogTableBody: { what: 'فاتورة بيع', printKind: 'sales', checkbox: 'عكس أثر الفواتير على الأرصدة (إعادة الكميات المباعة للمخزن)' },
      reportSalesPeriodBody: { what: 'فاتورة بيع', printKind: 'sales', checkbox: 'عكس أثر الفواتير على الأرصدة (إعادة الكميات المباعة للمخزن)' },
      reportReturnsPeriodBody: { what: 'مرتجع', printKind: 'returns', checkbox: 'عكس أثر المرتجعات على الأرصدة (خصم الكميات المرتجعة من المخزن)' },
      reportPaymentsPeriodBody: { what: 'سند دفع', printKind: 'payments' },
      returnsReportBody: { what: 'مرتجع', printKind: 'returns', checkbox: 'عكس أثر المرتجعات على الأرصدة (خصم الكميات المرتجعة من المخزن)' },
      paymentsReportBody: { what: 'سند دفع', printKind: 'payments' },
      returnEditBody: { what: 'سطر' },
      currentSupplierReturnTableBody: { what: 'سطر من مرتجع المورد' },
      supplierReturnsReportBody: { what: 'سند مرتجع مورد', printKind: 'supplierReturns', checkbox: 'عكس أثر مرتجعات الموردين على الأرصدة (إعادة الكميات للمخزن) وحسابات الموردين' },
      reportSupplierReturnsPeriodBody: { what: 'سند مرتجع مورد', printKind: 'supplierReturns', checkbox: 'عكس أثر مرتجعات الموردين على الأرصدة (إعادة الكميات للمخزن) وحسابات الموردين' },
      supplierReturnEditBody: { what: 'سطر' },
      currentExchangeTableBody: { what: 'سطر من سند التبديل' },
      exchangeReportBody: { what: 'سند تبديل', printKind: 'exchange', checkbox: 'عكس أثر سندات التبديل على الأرصدة وحسابات الموردين' },
      exchangeEditBody: { what: 'سطر' }
    };
    const BULK_RX = /\b(delete|remove)[A-Za-z]*\s*\(/;

    function bulkDeleteButton(tr) {
      return [...tr.querySelectorAll('button[onclick]')].find(b => BULK_RX.test(b.getAttribute('onclick') || ''));
    }

    // جداول التقارير ونوافذها: لا أزرار حذف/طباعة فردية بجانب كل سجل،
    // فيُبنى أمر حذف المحدد من رقم السجل في الصف نفسه
    const BULK_REPORT_BODIES = ['salesLogTableBody', 'reportSalesPeriodBody', 'returnsReportBody', 'reportReturnsPeriodBody', 'paymentsReportBody', 'reportPaymentsPeriodBody', 'supplierReturnsReportBody', 'reportSupplierReturnsPeriodBody', 'exchangeReportBody'];
    function bulkRowDeleteCode(tbodyId, tr) {
      if (!BULK_REPORT_BODIES.includes(tbodyId)) return null;
      const id = tr.dataset ? tr.dataset.reportId : undefined;
      if (id === undefined || id === '') return null;
      const kind = tr.dataset.reportKind;
      if (kind === 'sales' || kind === 'returns' || kind === 'supplierReturns' || kind === 'exchange') {
        const n = Number(id);
        if (!Number.isFinite(n)) return null;
        if (kind === 'sales') return `deleteSavedInvoice(${n})`;
        if (kind === 'returns') return `deleteReturn(${n})`;
        if (kind === 'supplierReturns') return `deleteSupplierReturn(${n})`;
        return `deleteExchangeDoc(${n})`;
      }
      if (kind === 'payments') return `deleteSupplierPayment(${JSON.stringify(String(id))}); renderPaymentsReport(); showReportPaymentsPeriod(true);`;
      return null;
    }

    function bulkUpdateCount(tbodyId) {
      const tb = document.getElementById(tbodyId);
      if (!tb) return;
      const n = tb.querySelectorAll('.bulk-chk:checked').length;
      const bar = document.querySelector(`.bulk-bar[data-for="${tbodyId}"]`);
      if (bar) bar.querySelectorAll('.bulk-count').forEach(el => el.textContent = n);
      const all = tb.closest('table').querySelector('.bulk-all');
      const visBoxes = [...tb.querySelectorAll('.bulk-chk')].filter(c => { const tr = c.closest('tr'); return !tr || getComputedStyle(tr).display !== 'none'; });
      const visChecked = visBoxes.filter(c => c.checked).length;
      if (all) { all.checked = visBoxes.length > 0 && visChecked === visBoxes.length; all.indeterminate = visChecked > 0 && visChecked < visBoxes.length; }
      const _tbl = tb.closest('table');
      if (_tbl && typeof syncMlSelAll === 'function') syncMlSelAll(_tbl);
    }

    function bulkDecorateBody(tb) {
      [...tb.rows].forEach(tr => {
        if (tr.querySelector('.bulk-td')) return;
        const cells = tr.cells;
        if (cells.length === 1 && cells[0].colSpan > 1) { cells[0].colSpan = cells[0].colSpan + 1; return; }
        const td = document.createElement('td');
        td.className = 'bulk-td';
        const btn = bulkDeleteButton(tr);
        const reportCode = bulkRowDeleteCode(tb.id, tr);
        if (btn || reportCode) {
          const cb = document.createElement('input');
          cb.type = 'checkbox'; cb.className = 'bulk-chk';
          cb.title = 'تحديد';
          // مربع التحديد يظهر مفعّلاً دائماً؛ صلاحية التحديد تُفحص عند الضغط عليه
          cb.addEventListener('change', () => bulkUpdateCount(tb.id));
          td.appendChild(cb);
        }
        tr.insertBefore(td, tr.firstChild);
      });
      bulkUpdateCount(tb.id);
    }

    async function bulkDeleteSelected(tbodyId) {
      if (!requirePerm(bulkPermKey(tbodyId, 'delete'))) return;
      const tb = document.getElementById(tbodyId);
      const cfg = BULK_TABLES[tbodyId];
      if (!tb || !cfg) return;
      const jobs = [];
      [...tb.rows].forEach(tr => {
        const cb = tr.querySelector('.bulk-chk:checked');
        if (!cb) return;
        const btn = bulkDeleteButton(tr);
        const reportCode = bulkRowDeleteCode(tbodyId, tr);
        if (reportCode) jobs.push(reportCode);
        else if (btn) jobs.push(btn.getAttribute('onclick'));
      });
      if (!jobs.length) { SoundFX.warn(); showToast('⚠️ حدّد عنصرًا واحدًا على الأقل بمربع التحديد أولاً.'); return; }
      const c = await uiConfirm(`حذف ${jobs.length} ${cfg.what} محدد؟`, {});
      if (!c.ok) return;
      const oldConfirm = window.confirm;
      window.confirm = () => true;
      window.__bulkCtx = { reverse: true };
      try {
        for (const code of jobs.reverse()) {
          try { await (new Function(code)()); } catch (e) { console.error(e); }
        }
      } finally {
        window.confirm = oldConfirm;
        window.__bulkCtx = null;
      }
      bulkUpdateCount(tbodyId);
    }

    function bulkSetupTable(tbodyId) {
      const tb = document.getElementById(tbodyId);
      if (!tb || tb.dataset.bulkReady) return;
      tb.dataset.bulkReady = '1';
      const table = tb.closest('table');
      // رأس الجدول: مربع تحديد الكل
      const headRow = table.tHead && table.tHead.rows[table.tHead.rows.length - 1];
      if (headRow) {
        const th = document.createElement('th');
        th.className = 'bulk-th';
        const all = document.createElement('input');
        all.type = 'checkbox'; all.className = 'bulk-all'; all.title = 'تحديد الكل';
        all.addEventListener('change', () => {
          // تحديد الكل للصفوف الظاهرة فقط؛ المخفية بالفلترة لا تُحدد ولا يُلغى تحديدها
          tb.querySelectorAll('.bulk-chk').forEach(c => { const tr = c.closest('tr'); if (!tr || getComputedStyle(tr).display !== 'none') c.checked = all.checked; });
          bulkUpdateCount(tbodyId);
        });
        th.appendChild(all);
        headRow.insertBefore(th, headRow.firstChild);
        // صف البحث يأخذ خلية مقابلة حتى يبقى كل بحث فوق عموده
        const fr = table.tHead.querySelector('tr.ml-filter-row');
        if (fr && fr !== headRow) fr.insertBefore(document.createElement('td'), fr.firstChild);
      }
      // تذييل الجدول
      if (table.tFoot) {
        [...table.tFoot.rows].forEach(tr => {
          if (tr.cells.length && tr.cells[0].colSpan > 1) tr.cells[0].colSpan = tr.cells[0].colSpan + 1;
          else tr.insertBefore(document.createElement('td'), tr.firstChild);
        });
      }
      // شريط زر الحذف فوق الجدول
      const host = table.closest('.table-container') || table;
      const bar = document.createElement('div');
      bar.className = 'bulk-bar';
      bar.setAttribute('data-for', tbodyId);
      const cfg = BULK_TABLES[tbodyId] || {};
      bar.innerHTML = `<button type="button" class="btn-yellow mini-btn bulk-del-btn">🗑️ حذف المحدد (<span class="bulk-count">0</span>)</button>` +
        (cfg.printKind ? `<button type="button" class="btn-yellow mini-btn bulk-print-btn">🖨️ طباعة المحدد (<span class="bulk-count">0</span>)</button>` : '');
      const _delKey = bulkPermKey(tbodyId, 'delete');
      if (_delKey) bar.querySelector('.bulk-del-btn').setAttribute('data-perm', _delKey);
      bar.querySelector('.bulk-del-btn').addEventListener('click', () => bulkDeleteSelected(tbodyId));
      const printBtn = bar.querySelector('.bulk-print-btn');
      if (printBtn) {
        const _prKey = bulkPermKey(tbodyId, 'print');
        if (_prKey) printBtn.setAttribute('data-perm', _prKey);
        printBtn.addEventListener('click', () => printReportSelected(cfg.printKind, tbodyId));
      }
      host.parentElement.insertBefore(bar, host);
      new MutationObserver(() => bulkDecorateBody(tb)).observe(tb, { childList: true });
      bulkDecorateBody(tb);
    }

    function initBulkSelect() {
      Object.keys(BULK_TABLES).forEach(bulkSetupTable);
    }



    // ============================================================
    //  تصدير / استيراد كامل بيانات التطبيق (Excel أو PDF) — بدون المستخدمين وتفضيلاتهم
    // ============================================================
    function getSystemPayload() {
      return {
        unitRecords, customUnits, savedInvoices, suppliers, supplierPayments, supplyInvoices,
        deletedItemNumbers, invoiceSeqCounter, receiptSeqCounter,
        salesReturns, returnSeqCounter, supplySeqCounter,
        supplierReturns, supplierReturnSeqCounter, exchangeDocs, exchangeSeqCounter,
        disposalDocs, disposalSeqCounter,
        invoiceDesign: getInvoiceDesign(), decimalPlaces, appBranding
      };
    }

    function updateTopIoVisibility() {
      const g = document.getElementById('topIoGroup');
      // ظاهرة للمستخدم المسجل، لكن التصدير/الاستيراد غير فعّالين لغير المسؤول
      // الغلاف display:contents ليعمل ترتيب الجزء العلوي، والإخفاء على الزرين نفسهما
      if (g) g.style.display = '';
      const ew = document.getElementById('exportWrap');
      if (ew) ew.style.display = currentUser ? '' : 'none';
      const ib = document.getElementById('importDataBtn');
      if (ib) ib.style.display = currentUser ? '' : 'none';
      ['exportMenuBtn', 'importDataBtn'].forEach(id => {
        const b = document.getElementById(id);
        if (b) { b.disabled = false; b.classList.remove('locked-btn'); }
      });
    }

    function toggleExportMenu(e) {
      if (!requirePerm('excel.exportTop')) return;
      if (e) e.stopPropagation();
      document.getElementById('exportMenu').classList.toggle('open');
    }
    function closeExportMenu() { document.getElementById('exportMenu').classList.remove('open'); }

    // حفظ ملف مع نافذة اختيار مكان الحفظ (إن دعمها المتصفح/التطبيق) وإلا تنزيل مباشر
    async function saveFileWithDialog(name, mime, ext, desc, makeBytes) {
      let handle = null;
      if (window.showSaveFilePicker) {
        try {
          handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: desc, accept: { [mime]: [ext] } }] });
        } catch (e) {
          if (e && e.name === 'AbortError') return null; // ألغى المستخدم
          handle = null;
        }
      }
      const bytes = await makeBytes();
      if (handle) {
        const w = await handle.createWritable();
        await w.write(bytes);
        await w.close();
        return handle.name || name;
      }
      const blob = new Blob([bytes], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return name;
    }


    // ===== Access (.accdb/.mdb): تصدير عبر ACE على ويندوز + استيراد بمكتبة محلية =====
    function accessTablesPayload() {
      // وضع قاعدة البيانات: السندات تُقرأ على دفعات عبر الوسيط؛ الحد يمنع تجميد الواجهة
      if (typeof _dbMode !== 'undefined' && _dbMode) {
        const count = [savedInvoices, supplyInvoices, supplierPayments, salesReturns, supplierReturns].reduce((a, c) => a + ((c && c.length) || 0), 0);
        if (count > 20000) throw new Error('عدد السندات كبير لتصدير Access مباشرة؛ صدّر Excel ثم استورده في Access.');
      }
      // نفس أوراق Excel الظاهرة + بيانات_النظام، فالاستيراد الراجع يستعيد كل شيء
      const wb = XLSX.read(buildExcelWorkbookBinary(), { type: 'array' });
      return wb.SheetNames.map(name => {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
        const head = (rows[0] || []).map((h, i) => String(h == null || h === '' ? 'عمود' + (i + 1) : h).replace(/[\[\];'"]/g, '_').slice(0, 64));
        const seen = {}; head.forEach((h, i) => { if (seen[h]) head[i] = h + '_' + i; seen[head[i]] = 1; });
        const body = rows.slice(1).map(r => head.map((_, i) => {
          const v = r[i];
          return (v === null || v === undefined) ? '' : (typeof v === 'object' ? JSON.stringify(v) : v);
        }));
        // qa38: أجزاء الخلية الطويلة (__part) تُدمج عموداً واحداً في Access
        // فلا يتجاوز الجدول حد الأعمدة بسند كبير، والاستيراد الراجع يقرأ JSON كاملاً
        const partCols = head.map((h, i) => { const m = h.match(/^(.*)__part(\d+)$/); return m ? { i, base: m[1], part: +m[2] } : null; }).filter(Boolean);
        if (partCols.length) {
          partCols.sort((a, b) => a.part - b.part).forEach(pc => {
            const bi = head.indexOf(pc.base);
            if (bi >= 0) body.forEach(r => { r[bi] = String(r[bi] ?? '') + String(r[pc.i] ?? ''); });
          });
          const drop = new Set(partCols.map(pc => pc.i));
          const keep = head.map((h, i) => i).filter(i => !drop.has(i));
          const newHead = keep.map(i => head[i]);
          const newBody = body.map(r => keep.map(i => r[i]));
          head.length = 0; head.push(...newHead);
          body.length = 0; body.push(...newBody);
        }
        const columns = head.map((h, i) => ({
          name: h,
          type: body.some(r => typeof r[i] === 'string' && r[i].length > 255) ? 'memo'
            : (body.length && body.every(r => r[i] === '' || typeof r[i] === 'number')) ? 'double' : 'text'
        }));
        return { name: name.replace(/[\[\];'"]/g, '_').slice(0, 64), columns: columns.length ? columns : [{ name: 'قيمة', type: 'text' }], rows: body };
      }).filter(t => t.columns.length);
    }
    async function exportAccessData() {
      if (!requirePerm('excel.exportTop')) return;
      if (!excelRepository.exportBridge() || typeof excelRepository.exportBridge().saveAccess !== 'function') {
        SoundFX.warn();
        showToast('⚠️ تصدير Access يعمل في نسخة EXE على ويندوز فقط (يحتاج محرك Microsoft Access ACE). صدّر Excel بدلاً منه هنا.');
        return;
      }
      showToast('⏳ جارٍ إنشاء ملف Access والتحقق منه بقراءة راجعة...');
      const res = await excelRepository.exportBridge().saveAccess({
        filename: `بيانات_التطبيق_${getTodayDate()}.accdb`, tables: accessTablesPayload()
      });
      if (res && res.canceled) { showToast('ℹ️ تم إلغاء التصدير.'); return; }
      if (!res || !res.ok) { SoundFX.warn(); showToast('❌ تعذّر تصدير Access: ' + ((res && res.error) || 'خطأ غير معروف')); return; }
      SoundFX.save();
      showToast('✅ تم تصدير البيانات إلى Access بنجاح: ' + (res.filename || ''));
    }
    function isAccessFile(file) { return /\.(accdb|mdb)$/i.test((file && file.name) || ''); }
    async function readAccessTables(file) {
      if (typeof AccessReader === 'undefined' || typeof AccessBuffer === 'undefined') throw new Error('مكتبة قراءة Access غير محمّلة');
      const buf = await file.arrayBuffer();
      const reader = new AccessReader(AccessBuffer.from(new Uint8Array(buf)));
      const tables = {};
      reader.getTableNames().forEach(name => {
        try { tables[name] = reader.getTable(name).getData(); } catch (e) { /* جدول مرتبط/نظامي */ }
      });
      if (!Object.keys(tables).length) throw new Error('لا جداول قابلة للقراءة في ملف Access (قد يكون واجهة مرتبطة بقاعدة أخرى)');
      return tables;
    }
    async function handleAccessImport(file) {
      if (!requirePermAny(['excel.importTop','excel.importMain'])) return;
      let tables;
      try { tables = await readAccessTables(file); }
      catch (err) { SoundFX.warn(); showToast('❌ تعذّرت قراءة ملف Access؛ تأكد أنه ملف Access صالح (.accdb أو .mdb) وغير تالف، ولم يُغيَّر شيء.'); return; }
      if (tables[SYS_SHEET] || tables['المخزون']) {
        // نفس مسار استيراد Excel تماماً: تحقق كامل وتأكيد قبل أي تغيير
        let bytes;
        try {
          const wb = XLSX.utils.book_new();
          Object.entries(tables).forEach(([name, rows]) => {
            // qa43: خلية ظاهرة أطول من 32767 تُقسّم __part فلا يفشل الاستيراد بصمت
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows && rows.length ? plainRows(rows) : [{}]),
              name.replace(/[\\\/\?\*\[\]:]/g, '_').slice(0, 31));
          });
          bytes = XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
        } catch (err) {
          SoundFX.warn();
          showToast('❌ تعذّر تجهيز بيانات Access للاستيراد: ' + ((err && err.message) || 'خطأ غير معروف') + ' — ولم يُغيَّر شيء.');
          return;
        }
        handleExcelImport({ target: { files: [new File([bytes], 'access-import.xlsx')], value: '' } });
        return;
      }
      // ملف موردين فقط (مثل ملفات Access الخارجية): إضافة بلا تكرار وبأرقامهم كما هي
      const rows = tables['الموردين'] || tables['tbl_Suppliers'] || tables['tbl_Suppliers_Temp'] || [];
      const incoming = rows.map(r => ({
        code: toEnglishDigits(r['رقم المورد'] ?? r.SupplierNumber ?? r.SUP_CODE ?? '').trim(),
        name: String(r['اسم المورد'] ?? r['اسم الشركة'] ?? r.CompanyName ?? r.SUP_NAME ?? '').trim(),
        phone: toEnglishDigits(r['رقم الهاتف'] ?? r.phone ?? '').trim(),
        status: r['الحالة'] ?? r.Status ?? r.status ?? r['حالة المورد'] ?? ''
      })).filter(x => x.code && x.name);
      if (!incoming.length) {
        SoundFX.warn();
        showToast('⚠️ لم أجد في ملف Access بيانات هذا التطبيق ولا جدول موردين معروفاً، فلم يُغيَّر شيء.');
        return;
      }
      await importSuppliersList(incoming, 'Access');
    }

    async function exportAllData(kind) {
      if (!requirePerm('excel.exportTop')) return;
      closeExportMenu();
      const stamp = getTodayDate();
      try {
        let saved;
        if (kind === 'accdb') { await exportAccessData(); return; }
        if (kind === 'xlsx') {
          if (typeof _dbMode !== 'undefined' && _dbMode) {
            const r = await _dbBridge().exportDialog(`بيانات_التطبيق_${stamp}.xlsx`);
            if (r && r.canceled) { showToast('ℹ️ تم إلغاء التصدير.'); return; }
            if (!r || !r.ok) throw new Error((r && r.error) || 'فشل التصدير');
            SoundFX.save(); showToast('✅ تم تصدير البيانات (Excel) بنجاح: ' + r.filename);
            return;
          }
          if (typeof XLSX === 'undefined') { SoundFX.warn(); showToast('❌ مكتبة Excel غير محمّلة.'); return; }
          saved = await saveFileWithDialog(`بيانات_التطبيق_${stamp}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.xlsx', 'Excel Workbook', async () => buildExcelWorkbookBinary());
        } else {
          showToast('⏳ جاري تجهيز ملف PDF بكامل البيانات... قد يستغرق لحظات.');
          saved = await saveFileWithDialog(`بيانات_التطبيق_${stamp}.pdf`, 'application/pdf', '.pdf', 'PDF', async () => await buildDataPdf());
        }
        if (saved === null) { showToast('ℹ️ تم إلغاء التصدير.'); return; }
        SoundFX.save();
        showToast(`✅ تم تصدير البيانات (${kind === 'xlsx' ? 'Excel' : 'PDF'}) بنجاح: ${saved}`);
      } catch (err) {
        console.error(err);
        SoundFX.warn();
        showToast('❌ تعذّر التصدير: ' + (err && err.message ? err.message : err));
      }
    }

    // ---------- PDF ----------
    function pdfAscii(s) { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; }
    function dataUrlToBytes(u) {
      const b = atob(u.slice(u.indexOf(',') + 1));
      const a = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
      return a;
    }
    async function deflateBytes(u8) {
      if (typeof CompressionStream === 'undefined') return { bytes: u8, flate: false };
      const stream = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'));
      return { bytes: new Uint8Array(await new Response(stream).arrayBuffer()), flate: true };
    }
    async function inflateBytes(u8) {
      const stream = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    const tickUi = () => new Promise(r => setTimeout(r, 0));

    async function buildDataPdf() {
      const W = 1240, H = 1754, MX = 40, RH = 30;
      const FONT = 'Tahoma, "Segoe UI", Arial, sans-serif';
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      const pages = [];
      let y = 0, pageNo = 0, open = false;

      function flush() {
        if (!open) return;
        ctx.fillStyle = '#555'; ctx.font = `15px ${FONT}`; ctx.textAlign = 'center'; ctx.direction = 'rtl';
        ctx.fillText(`صفحة ${pageNo}`, W / 2, H - 22);
        pages.push(dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.78)));
        open = false;
      }
      function newPage() {
        flush();
        pageNo++; open = true;
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#1e3a8a'; ctx.fillRect(0, 0, W, 64);
        ctx.fillStyle = '#fff'; ctx.direction = 'rtl';
        ctx.font = `bold 26px ${FONT}`; ctx.textAlign = 'right';
        ctx.fillText('نظام إدارة المخازن والمبيعات والموردين — Master-Leader', W - MX, 42);
        ctx.font = `18px ${FONT}`; ctx.textAlign = 'left';
        ctx.fillText(`${getTodayDate()}  ${localTimeStr()}`, MX, 40);
        y = 90;
      }
      function fit(text, w) {
        let s = String(text === null || text === undefined ? '' : text);
        if (ctx.measureText(s).width <= w - 10) return s;
        while (s.length > 1 && ctx.measureText(s + '…').width > w - 10) s = s.slice(0, -1);
        return s + '…';
      }
      async function table(title, headers, rows, weights) {
        const tw = W - 2 * MX;
        const sum = weights.reduce((a, b) => a + b, 0);
        const colW = weights.map(w => w / sum * tw);
        if (!open || y + 150 > H - 60) newPage();
        const drawTitle = (txt) => {
          ctx.fillStyle = '#1e3a8a'; ctx.font = `bold 24px ${FONT}`; ctx.textAlign = 'right'; ctx.direction = 'rtl';
          ctx.fillText(txt, W - MX, y + 22); y += 34;
        };
        const drawHead = () => {
          let x = W - MX;
          ctx.fillStyle = '#7030a0'; ctx.fillRect(MX, y, tw, RH + 4);
          ctx.fillStyle = '#fff'; ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center';
          headers.forEach((h, k) => { ctx.fillText(fit(h, colW[k]), x - colW[k] / 2, y + 23); x -= colW[k]; });
          y += RH + 4;
        };
        drawTitle(`${title} (${rows.length})`);
        drawHead();
        if (!rows.length) {
          ctx.fillStyle = '#444'; ctx.font = `16px ${FONT}`; ctx.textAlign = 'center';
          ctx.fillText('لا توجد بيانات', W / 2, y + 22); y += RH + 12; return;
        }
        for (let n = 0; n < rows.length; n++) {
          if (y + RH > H - 60) { newPage(); drawTitle(`${title} (تابع)`); drawHead(); }
          if (n % 2 === 0) { ctx.fillStyle = '#f1f0f7'; ctx.fillRect(MX, y, tw, RH); }
          ctx.strokeStyle = '#d4d4d8'; ctx.lineWidth = 1; ctx.strokeRect(MX, y, tw, RH);
          ctx.fillStyle = '#111'; ctx.font = `15px ${FONT}`; ctx.textAlign = 'center';
          let x = W - MX;
          rows[n].forEach((c, k) => { ctx.fillText(fit(c, colW[k]), x - colW[k] / 2, y + 21); x -= colW[k]; });
          y += RH;
          if (n % 150 === 149) await tickUi();
        }
        y += 26;
      }

      const gm = getMergedItemsList();
      const invRows = [];
      gm.forEach(m => m.units.forEach(u => invRows.push([
        m.itemNo, m.name, m.supplierName || m.supplierCode || '', u.label, u.barcode, u.factor, u.qty,
        money2(u.cost) + (u.costDerived ? '*' : ''), money2(u.sell) + (u.sellDerived ? '*' : ''), m.lastIn
      ])));
      const saleRows = [];
      savedInvoices.forEach(inv => (inv.items || []).forEach(it => saleRows.push([
        inv.invoiceNo, inv.date + (inv.cancelled ? ' (ملغي)' : ''), inv.time || '', inv.cashier || '', it.barcode, it.name, getUnitLabel(it.unitType),
        money2(it.unitPrice), it.qty, money2(it.total)
      ])));
      const retRows = [];
      salesReturns.forEach(r => (r.items || []).forEach(it => retRows.push([
        r.returnNo, r.date + (r.cancelled ? ' (ملغي)' : ''), r.user || '', it.barcode, it.name, getUnitLabel(it.unitType),
        money2(it.unitCost), money2(it.unitPrice), it.qty, money2(it.totalCost), money2(it.totalSell)
      ])));
      const supRows = suppliers.map(s => {
        const f = getSupplierFinancials(s.id);
        return [s.code, s.name, s.phone || '', s.lastSupplyDate || '', money2(f.due), money2(f.paid), money2(f.remaining)];
      });
      const supInvRows = [];
      supplyInvoices.forEach(inv => getSupplyInvoiceLines(inv).forEach(l => supInvRows.push([
        inv.invoiceNo, inv.supplierName + (inv.cancelled ? ' (ملغي)' : ''), inv.date, l.itemName, l.unitsText, l.qty, money2(l.unitCost), money2(l.totalCost)
      ])));
      const dispRows = [];
      disposalDocs.forEach(doc => (doc.items || []).forEach(it => dispRows.push([
        doc.disposalNo, doc.date + (doc.cancelled ? ' (ملغي)' : ''), doc.user || '', it.barcode, it.name, getUnitLabel(it.unitType),
        money2(it.unitCost), money2(it.unitSell != null ? it.unitSell : it.unitPrice), it.qty, money2(it.totalCost), money2(it.totalSell)
      ])));
      const payRows = supplierPayments.map(p => {
        const s = suppliers.find(x => x.id === p.supplierId);
        return [p.proofNo, (s ? s.name : p.supplierId) + (p.cancelled ? ' (ملغي)' : ''), p.date, money2(p.amount)];
      });

      newPage();
      ctx.fillStyle = '#111'; ctx.textAlign = 'right'; ctx.direction = 'rtl';
      ctx.font = `bold 30px ${FONT}`; ctx.fillText('ملخص البيانات المصدّرة', W - MX, y + 30); y += 56;
      ctx.font = `22px ${FONT}`;
      [
        `عدد الأصناف: ${gm.length}   |   عدد الوحدات المسجلة: ${invRows.length}`,
        `فواتير البيع: ${savedInvoices.length}   |   المرتجعات: ${salesReturns.length}   |   مرتجع الموردين: ${supplierReturns.length}   |   سندات التبديل: ${exchangeDocs.length}   |   سندات الإتلاف: ${disposalDocs.length}`,
        `الموردون: ${suppliers.length}   |   فواتير التوريد: ${supplyInvoices.length}   |   مدفوعات الموردين: ${supplierPayments.length}`,
        'ملاحظة: لا يتضمن هذا الملف حسابات المستخدمين ولا إعداداتهم (تبقى داخل التطبيق فقط).',
        'يمكن استيراد هذا الملف من زر «استيراد» لاسترجاع كل البيانات.'
      ].forEach(line => { ctx.fillText(line, W - MX, y + 24); y += 40; });
      y += 20;

      await table('المخزون (وحدات الأصناف)', ['رقم الصنف', 'اسم الصنف', 'المورد', 'الوحدة', 'الباركود', 'الشد', 'الكمية', 'التكلفة', 'البيع', 'آخر إدخال'], invRows, [6, 18, 12, 9, 14, 5, 7, 8, 8, 10]);
      await table('فواتير البيع', ['رقم الفاتورة', 'التاريخ', 'الوقت', 'المستخدم', 'الباركود', 'الصنف', 'الوحدة', 'السعر', 'الكمية', 'المجموع'], saleRows, [7, 10, 6, 9, 13, 20, 8, 7, 6, 8]);
      await table('المرتجعات', ['رقم المرتجع', 'التاريخ', 'المستخدم', 'الباركود', 'الصنف', 'الوحدة', 'التكلفة', 'السعر', 'الكمية', 'إجمالي التكلفة', 'إجمالي البيع'], retRows, [7, 10, 8, 13, 18, 7, 6, 6, 6, 8, 8]);
      await table('الموردون', ['رقم المورد', 'اسم المورد', 'الهاتف', 'آخر توريد', 'المستحق', 'المدفوع', 'المتبقي'], supRows, [8, 24, 12, 12, 10, 10, 10]);
      await table('فواتير التوريد', ['رقم الفاتورة', 'المورد', 'التاريخ', 'الصنف', 'الوحدات', 'الكمية', 'تكلفة الوحدة', 'الإجمالي'], supInvRows, [8, 16, 10, 22, 12, 7, 8, 9]);
      await table('مدفوعات الموردين', ['رقم الإيصال', 'المورد', 'التاريخ', 'المبلغ'], payRows, [10, 28, 14, 12]);
      await table('سندات الإتلاف', ['رقم السند', 'التاريخ', 'المستخدم', 'الباركود', 'الصنف', 'الوحدة', 'التكلفة', 'سعر البيع', 'الكمية', 'إجمالي التكلفة', 'إجمالي البيع'], dispRows, [7, 10, 8, 13, 18, 7, 6, 6, 6, 8, 8]);
      flush();

      // ----- الحمولة القابلة للاستيراد (JSON مضغوط) داخل ملف الـ PDF -----
      const json = JSON.stringify({ app: 'ml_pos', version: 1, exportedAt: new Date().toISOString(), data: getSystemPayload() });
      const packed = await deflateBytes(new TextEncoder().encode(json));

      const chunks = [];
      let offset = 0;
      const offsets = [];
      const push = b => { chunks.push(b); offset += b.length; };
      const pw = 595.28, ph = 841.89;
      push(pdfAscii('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
      const putObj = (n, dict, stream) => {
        offsets[n] = offset;
        push(pdfAscii(`${n} 0 obj\n`));
        if (stream) {
          push(pdfAscii(dict.replace('__LEN__', String(stream.length)) + '\nstream\n'));
          push(stream);
          push(pdfAscii('\nendstream\nendobj\n'));
        } else {
          push(pdfAscii(dict + '\nendobj\n'));
        }
      };
      const kids = pages.map((_, k) => `${4 + 3 * k} 0 R`).join(' ');
      putObj(1, '<< /Type /Catalog /Pages 2 0 R /MLPOSData 3 0 R >>');
      putObj(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
      putObj(3, `<< /MLPOSPayload true /MLPOSVersion 1 ${packed.flate ? '/Filter /FlateDecode ' : ''}/Length __LEN__ >>`, packed.bytes);
      pages.forEach((jpg, k) => {
        const base = 4 + 3 * k;
        putObj(base, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${base + 2} 0 R >> >> /Contents ${base + 1} 0 R >>`);
        const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
        putObj(base + 1, '<< /Length __LEN__ >>', pdfAscii(content));
        putObj(base + 2, `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length __LEN__ >>`, jpg);
      });
      const total = 3 + 3 * pages.length;
      const xrefPos = offset;
      let xref = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
      for (let n = 1; n <= total; n++) xref += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
      xref += `trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
      push(pdfAscii(xref));

      const out = new Uint8Array(offset);
      let p = 0;
      chunks.forEach(c => { out.set(c, p); p += c.length; });
      return out;
    }

    function indexOfBytes(hay, needle, from) {
      const n0 = needle[0], nl = needle.length;
      for (let i = from || 0; i <= hay.length - nl; i++) {
        if (hay[i] !== n0) continue;
        let j = 1;
        while (j < nl && hay[i + j] === needle[j]) j++;
        if (j === nl) return i;
      }
      return -1;
    }

    async function extractPdfPayload(u8) {
      const mi = indexOfBytes(u8, pdfAscii('/MLPOSPayload'), 0);
      if (mi < 0) return null;
      const si = indexOfBytes(u8, pdfAscii('stream\n'), mi);
      if (si < 0) return null;
      let dict = '';
      for (let i = mi; i < si; i++) dict += String.fromCharCode(u8[i]);
      const lm = /\/Length\s+(\d+)/.exec(dict);
      if (!lm) return null;
      const start = si + 7;
      let data = u8.slice(start, start + parseInt(lm[1], 10));
      if (/\/FlateDecode/.test(dict)) data = await inflateBytes(data);
      return JSON.parse(new TextDecoder().decode(data));
    }

    function triggerImportData() {
      if (!requirePerm('excel.importTop')) return;
      closeExportMenu();
      document.getElementById('importDataInput').click();
    }

    async function handleImportData(event) {
      if (!requirePerm('excel.importTop')) return;
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      if (isAccessFile(file)) { await handleAccessImport(file); event.target.value = ''; return; }
      const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
      if (!isPdf) {
        handleExcelImport({ target: { files: [file], value: '' } });
        event.target.value = '';
        return;
      }
      try {
        const u8 = new Uint8Array(await file.arrayBuffer());
        const payload = await extractPdfPayload(u8);
        if (!payload || !payload.data || !Array.isArray(payload.data.unitRecords)) {
          SoundFX.warn();
          showToast('⚠️ هذا الملف ليس PDF صادرًا من التطبيق، لذلك لا يمكن استيراد بياناته. استخدم ملف PDF الذي صدّره التطبيق أو ملف Excel.');
          return;
        }
        const c = await uiConfirm('تم العثور على نسخة كاملة من بيانات التطبيق داخل ملف الـ PDF. سيتم استبدال المخزون والمبيعات والمرتجعات والموردين بما في الملف (حسابات المستخدمين لن تتأثر). هل تريد المتابعة؟');
        if (!c.ok) return;
        const _snapPdf = snapshotSystemState();
        applySystemData(payload.data);
        if (!saveAllToLocalStorage()) {
          restoreSystemState(_snapPdf);
          showToast('⛔ فشل حفظ الاستيراد، فتُراجع عنه ولم يتغير شيء.');
          return;
        }
        refreshAfterDataLoad();
        SoundFX.save();
        showToast('✅ تم استيراد كل البيانات من ملف PDF (بدون حسابات المستخدمين).');
      } catch (err) {
        console.error(err);
        SoundFX.warn();
        showToast('❌ تعذّر قراءة ملف PDF.');
      } finally {
        event.target.value = '';
      }
    }



    function buildSystemDataRows(includeUsers) {
      // ملاحظة أمنية: users فقط عند كتابة الملف المشترك نفسه، لا في أي تصدير
      const payload = { ...getSystemPayload(), exportedAt: new Date(lastLocalSaveAtMs || Date.now()).toISOString() };
      if (includeUsers) { payload.users = users; if (window.__mergeNotices && window.__mergeNotices.length) payload.__mergeNotices = window.__mergeNotices; }
      else { delete payload.users; delete payload.__mergeNotices; }
      const rows = [];
      Object.keys(payload).forEach(key => {
        const txt = JSON.stringify(payload[key]);
        chunkTextSafe(txt, SYS_CHUNK).forEach((text, part) => rows.push({ key, part, text }));
      });
      return rows;
    }

    function readSystemDataSheet(workbook) {
      const ws = workbook.Sheets[SYS_SHEET];
      if (!ws) return null;
      const rows = XLSX.utils.sheet_to_json(ws);
      const buckets = {};
      rows.forEach(r => {
        if (!r.key) return;
        let txt = String(r.text ?? '');
        // qa43: أجزاء خلية طويلة مقسّمة __part2.. تُعاد تجميعها بالترتيب
        Object.keys(r).filter(k => /^text__part\d+$/.test(k))
          .sort((a, b) => (+a.match(/\d+$/)[0]) - (+b.match(/\d+$/)[0]))
          .forEach(k => { txt += String(r[k] ?? ''); });
        (buckets[r.key] = buckets[r.key] || []).push({ part: +r.part, text: txt });
      });
      const out = {};
      Object.keys(buckets).forEach(k => {
        const parts = buckets[k].sort((a, b) => a.part - b.part);
        parts.forEach((part, i) => {
          if (!Number.isInteger(part.part) || part.part !== i) throw new Error('بيانات النظام في الملف ناقصة أو مكررة الأجزاء: ' + k);
        });
        out[k] = JSON.parse(parts.map(x => x.text).join(''));
      });
      return out;
    }

    // تحقق كامل وتطبيع قبل أي تطبيق: إما تُقبل البيانات كلها أو تُرفض كلها
    function validateSystemData(d) {
      if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('بيانات غير صالحة');
      const clone = JSON.parse(JSON.stringify(d));
      const arrField = (key, required) => {
        if (clone[key] === undefined) {
          if (required) throw new Error('حقل مفقود: ' + key);
          return null;
        }
        if (!Array.isArray(clone[key])) throw new Error('حقل ليس قائمة: ' + key);
        clone[key].forEach((rec, i) => {
          if (!rec || typeof rec !== 'object' || Array.isArray(rec)) throw new Error(`سجل غير صالح في ${key} رقم ${i + 1}`);
        });
        return clone[key];
      };
      const next = {};
      next.unitRecords = arrField('unitRecords', true);
      next.savedInvoices = arrField('savedInvoices', false);
      next.suppliers = arrField('suppliers', false);
      next.supplierPayments = arrField('supplierPayments', false);
      next.supplyInvoices = arrField('supplyInvoices', false);
      next.salesReturns = arrField('salesReturns', false);
      next.supplierReturns = arrField('supplierReturns', false);
      next.exchangeDocs = arrField('exchangeDocs', false);
      next.disposalDocs = arrField('disposalDocs', false);
      // فواتير البيع والمرتجعات بلا items سليمة تُرفض بدل أن تُسقط السجلات لاحقاً
      [['savedInvoices', next.savedInvoices], ['salesReturns', next.salesReturns], ['supplierReturns', next.supplierReturns], ['exchangeDocs', next.exchangeDocs], ['disposalDocs', next.disposalDocs]].forEach(([key, list]) => {
        (list || []).forEach((rec, i) => {
          if (!Array.isArray(rec.items)) throw new Error(`سجل بلا أصناف صالحة في ${key} رقم ${i + 1}`);
          rec.items.forEach(it => {
            if (!it || typeof it !== 'object' || Array.isArray(it)) throw new Error(`صنف غير صالح في ${key} رقم ${i + 1}`);
          });
        });
      });
      if (clone.deletedItemNumbers !== undefined) {
        // قائمة أرقام دائماً؛ الشكل القديم التالف (رقم مفرد) يُقبل كقائمة من عنصر واحد
        const rawDeleted = Array.isArray(clone.deletedItemNumbers)
          ? clone.deletedItemNumbers
          : [clone.deletedItemNumbers];
        if (!rawDeleted.every(n => n !== null && n !== undefined && typeof n !== 'object')) {
          throw new Error('أرقام الأصناف المحذوفة غير صالحة');
        }
        next.deletedItemNumbers = [...new Set(rawDeleted.map(n => parseInt(toEnglishDigits(n), 10)).filter(n => Number.isFinite(n) && n > 0))];
      }
      if (clone.customUnits !== undefined) {
        if (!Array.isArray(clone.customUnits)) throw new Error('قائمة الوحدات المضافة غير صالحة');
        next.customUnits = normalizeCustomUnits(clone.customUnits);
      }
      // العدادات فقط هنا: deletedItemNumbers قائمة ولا تُمرَّر على parseInt أبداً
      ['invoiceSeqCounter', 'receiptSeqCounter', 'returnSeqCounter', 'supplySeqCounter', 'supplierReturnSeqCounter', 'exchangeSeqCounter', 'disposalSeqCounter'].forEach(k => {
        if (clone[k] !== undefined) {
          const n = parseInt(toEnglishDigits(clone[k]), 10);
          next[k] = (Number.isFinite(n) && n > 0) ? n : null; // null = يُشتق من أكبر رقم + 1
        }
      });
      if (clone.invoiceDesign !== undefined) {
        if (!clone.invoiceDesign || typeof clone.invoiceDesign !== 'object' || Array.isArray(clone.invoiceDesign)) throw new Error('تصميم الفواتير غير صالح');
        next.invoiceDesign = normalizeInvoiceDesign(clone.invoiceDesign);
      }
      if (clone.decimalPlaces !== undefined) next.decimalPlaces = clone.decimalPlaces;
      if (clone.appBranding !== undefined) {
        if (!clone.appBranding || typeof clone.appBranding !== 'object' || Array.isArray(clone.appBranding)) throw new Error('بيانات اسم المصمم/التطبيق غير صالحة');
        next.appBranding = clone.appBranding;
        // qa45: شعار من بيانات خارجية لا يُطلب من الشبكة أبداً
        if (next.appBranding.placeLogo && !/^data:image\//.test(String(next.appBranding.placeLogo)))
          next.appBranding.placeLogo = '';
      }
      // تطبيع رقمي على النسخة قبل الالتزام بها
      if (next.savedInvoices) normalizeInvoiceLikeRecords(next.savedInvoices, 'sales');
      if (next.salesReturns) normalizeInvoiceLikeRecords(next.salesReturns, 'returns');
      if (next.supplyInvoices) normalizeInvoiceLikeRecords(next.supplyInvoices, 'supply');
      if (next.supplierReturns) normalizeInvoiceLikeRecords(next.supplierReturns, 'supplierReturns');
      if (next.exchangeDocs) normalizeInvoiceLikeRecords(next.exchangeDocs, 'exchange');
      if (next.disposalDocs) normalizeInvoiceLikeRecords(next.disposalDocs, 'disposal');
      // ترميم سندات قديمة: ربط المورد برقمه، وقلب خصم التبديل السالب لقيمة موجبة مع mode
      const supByCode = {};
      (next.suppliers || suppliers || []).forEach(x => { supByCode[String(x.code)] = x; });
      [next.supplyInvoices, next.supplierReturns, next.exchangeDocs].forEach(list => (list || []).forEach(d => {
        const sup = supByCode[String(d.supplierCode || '')];
        if (sup && !d.supplierId) d.supplierId = sup.id;
        (d.items || []).forEach(l => { if (sup && !l.supplierId) l.supplierId = sup.id; });
      }));
      (next.exchangeDocs || []).forEach(d => {
        let changed = false;
        (d.items || []).forEach(l => {
          if ((parseFloat(l.totalCost) || 0) < 0) { l.totalCost = Math.abs(parseFloat(l.totalCost)); changed = true; }
          if ((parseFloat(l.totalSell) || 0) < 0) { l.totalSell = Math.abs(parseFloat(l.totalSell)); changed = true; }
          if ((parseFloat(l.total) || 0) < 0) { l.total = Math.abs(parseFloat(l.total)); changed = true; }
          if (!l.mode) l.mode = 'add';
        });
        if (changed || d.totalAdd === undefined || d.totalDeduct === undefined) {
          const add = (d.items || []).filter(l => l.mode !== 'deduct').reduce((a, l) => a + (parseFloat(l.totalCost) || 0), 0);
          const ded = (d.items || []).filter(l => l.mode === 'deduct').reduce((a, l) => a + (parseFloat(l.totalCost) || 0), 0);
          d.totalAdd = rMoney(add); d.totalDeduct = rMoney(ded); d.totalCost = rMoney(add - ded);
          d.excessAmount = d.totalCost > 0 ? d.totalCost : 0;
        }
      });
      (next.supplierPayments || []).forEach(pp => { pp.amount = safeNum(pp.amount, 0); });
      normalizeUnitRecords(next.unitRecords);
      return next;
    }

    function applySystemData(d) {
      const next = validateSystemData(d); // يرمي قبل لمس أي حالة حالية إن كان الملف مشوّهاً
      // من هنا التطبيق ذري: كل القيم مُتحقق منها ومُطبَّعة سلفاً
      unitRecords = next.unitRecords;
      if (next.savedInvoices) savedInvoices = next.savedInvoices;
      if (next.suppliers) suppliers = next.suppliers;
      if (next.supplierPayments) supplierPayments = next.supplierPayments;
      if (next.supplyInvoices) supplyInvoices = next.supplyInvoices;
      if (next.salesReturns) salesReturns = next.salesReturns;
      if (next.supplierReturns) supplierReturns = next.supplierReturns;
      if (next.exchangeDocs) exchangeDocs = next.exchangeDocs;
      if (next.disposalDocs) disposalDocs = next.disposalDocs;
      if (next.deletedItemNumbers) deletedItemNumbers = next.deletedItemNumbers;
      if (next.customUnits) { customUnits = next.customUnits; syncCustomUnitsIntoCatalog(); }
      const _counter = (stored, list, get) => {
        const maxN = maxNumericValue(list, get);
        if (stored && stored > 0) {
          // تصفير يدوي مقصود: كل سند برقم >= العداد ملغي — يُحترم كما هو
          const activeAbove = (list || []).some(d => d && !d.cancelled &&
            (parseInt(String(get(d) ?? '').match(/(\d+)\s*$/)?.[1], 10) || 0) >= stored);
          if (!activeAbove || stored > maxN) return stored;
        }
        return maxN + 1;
      };
      invoiceSeqCounter = _counter(next.invoiceSeqCounter, savedInvoices, r => r.invoiceNo);
      receiptSeqCounter = _counter(next.receiptSeqCounter, supplierPayments, r => r.proofNo);
      returnSeqCounter = _counter(next.returnSeqCounter, salesReturns, r => r.returnNo);
      supplySeqCounter = _counter(next.supplySeqCounter, supplyInvoices, r => r.invoiceNo);
      supplierReturnSeqCounter = _counter(next.supplierReturnSeqCounter, supplierReturns, r => r.returnNo);
      exchangeSeqCounter = _counter(next.exchangeSeqCounter, exchangeDocs, r => r.exchangeNo);
      disposalSeqCounter = _counter(next.disposalSeqCounter, disposalDocs, r => r.disposalNo);
      if (next.invoiceDesign) invoiceDesign = next.invoiceDesign;
      if (next.decimalPlaces !== undefined && next.decimalPlaces !== null) { decimalPlaces = Math.min(4, Math.max(0, parseInt(next.decimalPlaces, 10) || 0)); try { localStorage.setItem('ml_pos_decimal_places_v1', String(decimalPlaces)); } catch (e) {} }
      if (next.appBranding && typeof next.appBranding === 'object') { appBranding = { ...DEFAULT_BRANDING, ...next.appBranding }; saveBranding(); }
      try { applyBranding(); } catch (e) {}
      // users و userPrefsMap لا يُمسّان أبداً من الملف الخارجي
    }

    // qa45: لقطة حالة قبل الاستيراد للتراجع الكامل إن فشل الحفظ
    function snapshotSystemState() {
      return JSON.parse(JSON.stringify({
        unitRecords, savedInvoices, suppliers, supplierPayments, supplyInvoices,
        salesReturns, supplierReturns, exchangeDocs, disposalDocs, customUnits, deletedItemNumbers,
        invoiceSeqCounter, receiptSeqCounter, returnSeqCounter, supplySeqCounter,
        supplierReturnSeqCounter, exchangeSeqCounter, disposalSeqCounter
      }));
    }
    function restoreSystemState(snap) {
      if (!snap) return;
      unitRecords = snap.unitRecords; savedInvoices = snap.savedInvoices;
      suppliers = snap.suppliers; supplierPayments = snap.supplierPayments;
      supplyInvoices = snap.supplyInvoices; salesReturns = snap.salesReturns;
      supplierReturns = snap.supplierReturns; exchangeDocs = snap.exchangeDocs; disposalDocs = snap.disposalDocs || [];
      customUnits = snap.customUnits; deletedItemNumbers = snap.deletedItemNumbers;
      invoiceSeqCounter = snap.invoiceSeqCounter; receiptSeqCounter = snap.receiptSeqCounter;
      returnSeqCounter = snap.returnSeqCounter; supplySeqCounter = snap.supplySeqCounter;
      supplierReturnSeqCounter = snap.supplierReturnSeqCounter;
      exchangeSeqCounter = snap.exchangeSeqCounter;
      disposalSeqCounter = snap.disposalSeqCounter || 1;
      syncCustomUnitsIntoCatalog();
      refreshAfterDataLoad();
    }
    function refreshAfterDataLoad() {
      renderStorageTable();
      renderLowStockTable();
      renderSuppliersTable();
      renderCurrentInvoiceTable();
      updateNextInvoiceBadge();
      updateReturnBadge();
      renderCurrentReturnTable();
      updateSupplierReturnBadge();
      renderCurrentSupplierReturnTable();
      updateExchangeBadge();
      renderCurrentExchangeTable();
      updateSupplierReturnBadge();
      renderCurrentSupplierReturnTable();
      updateExchangeBadge();
      renderCurrentExchangeTable();
      if (activeSupplierAccountId) refreshSupplierAccountView();
    }

    function buildExcelWorkbookBinary(includeUsers) {
      if (typeof XLSX === 'undefined') throw new Error('مكتبة Excel غير محمّلة');
      const wb = XLSX.utils.book_new();
      const invRows = [];
      getMergedItemsList().forEach(m => {
        m.units.forEach(u => {
          invRows.push({
            'رقم الصنف': m.itemNo,
            'اسم الصنف': m.name,
            'رقم المورد': (m.suppliers || []).map(x => x.code).filter(Boolean).join(' / ') || m.supplierCode || '',
            'اسم المورد': (m.suppliers || []).map(x => x.name).filter(Boolean).join(' / ') || m.supplierName || '',
            'مفتاح الوحدة': u.key,
            'الوحدة': u.label,
            'الباركود': u.barcode || '',
            'كل الباركودات': (u.barcodes || []).join(' / '),
            'الشد': u.factor,
            'الكمية': u.qty,
            'آخر إدخال': m.lastIn,
            'آخر بيع': m.lastSale,
            'التكلفة': u.rawCost,
            'البيع': u.rawSell
          });
        });
      });
      const invWs = XLSX.utils.json_to_sheet(plainRows(invRows)); // qa38: خلية ظاهرة طويلة تُقسّم __part فلا توقف الحفظ كله
      formatMoneyColumns(invWs, ['التكلفة', 'البيع']); XLSX.utils.book_append_sheet(wb, invWs, 'المخزون');

      const salesFlat = [];
      savedInvoices.forEach(inv => {
        inv.items.forEach(it => {
          salesFlat.push({
            'رقم الفاتورة': inv.invoiceNo,
            'التاريخ': inv.date,
            'الوقت': inv.time || '',
            'المستخدم': inv.cashier || '',
            'باركود الوحدة': it.barcode,
            'اسم الصنف': it.name,
            'الوحدة': getUnitLabel(it.unitType),
            'سعر البيع': it.unitPrice,
            'الكمية المباعة': it.qty,
            'مجموع الصنف': it.total,
            'إجمالي الفاتورة': inv.totalAmount,
            'الحالة': inv.cancelled ? 'ملغي' : 'فعال'
          });
        });
      });
      const salesWs = XLSX.utils.json_to_sheet(plainRows(salesFlat)); formatMoneyColumns(salesWs, ['سعر البيع', 'مجموع الصنف', 'إجمالي الفاتورة']); XLSX.utils.book_append_sheet(wb, salesWs, 'سجل_البيع');
      const retFlat = [];
      salesReturns.forEach(r => {
        r.items.forEach(it => {
          retFlat.push({
            'رقم المرتجع': r.returnNo, 'التاريخ': r.date, 'الوقت': r.time || '', 'المستخدم': r.user || '',
            'باركود الوحدة': it.barcode, 'اسم الصنف': it.name, 'الوحدة': getUnitLabel(it.unitType),
            'التكلفة': it.unitCost, 'سعر البيع': it.unitPrice, 'الكمية': it.qty,
            'توتال التكلفة': it.totalCost, 'توتال البيع': it.totalSell,
            'الحالة': r.cancelled ? 'ملغي' : 'فعال'
          });
        });
      });
      const retWs = XLSX.utils.json_to_sheet(plainRows(retFlat)); formatMoneyColumns(retWs, ['التكلفة', 'سعر البيع', 'توتال التكلفة', 'توتال البيع']); XLSX.utils.book_append_sheet(wb, retWs, 'المرتجعات');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(plainRows(suppliers)), 'الموردين');
      const payWs = XLSX.utils.json_to_sheet(plainRows(supplierPayments)); formatMoneyColumns(payWs, ['amount']); XLSX.utils.book_append_sheet(wb, payWs, 'مدفوعات_الموردين');
      const supInvWs = XLSX.utils.json_to_sheet(plainRows(supplyInvoices)); formatMoneyColumns(supInvWs, ['unitCost', 'totalCost']); XLSX.utils.book_append_sheet(wb, supInvWs, 'فواتير_التوريد');
      const supRetFlat = [];
      supplierReturns.forEach(r => {
        (r.items || []).forEach(it => {
          supRetFlat.push({
            'رقم السند': r.returnNo, 'التاريخ': r.date, 'الوقت': r.time || '', 'المورد': r.supplierName || '',
            'رقم المورد': r.supplierCode || '', 'المستخدم': r.user || '',
            'باركود الوحدة': it.barcode, 'اسم الصنف': it.name, 'الوحدة': getUnitLabel(it.unitType),
            'التكلفة': it.unitCost, 'الكمية': it.qty, 'توتال التكلفة': it.totalCost,
            'الحالة': r.cancelled ? 'ملغي' : 'فعال'
          });
        });
      });
      const supRetWs = XLSX.utils.json_to_sheet(plainRows(supRetFlat)); formatMoneyColumns(supRetWs, ['التكلفة', 'توتال التكلفة']); XLSX.utils.book_append_sheet(wb, supRetWs, 'مرتجع_الموردين');
      const exchFlat = [];
      exchangeDocs.forEach(doc => {
        (doc.items || []).forEach(it => {
          exchFlat.push({
            'رقم السند': doc.exchangeNo, 'التاريخ': doc.date, 'الوقت': doc.time || '', 'المستخدم': doc.user || '',
            'باركود الوحدة': it.barcode, 'اسم الصنف': it.name, 'المورد': it.supplierName || '',
            'رقم المورد': it.supplierCode || '', 'الوحدة': getUnitLabel(it.unitType),
            'خصم / إضافة': it.mode === 'deduct' ? 'خصم' : 'إضافة',
            'التكلفة': it.unitCost, 'الكمية': it.qty, 'توتال التكلفة': it.totalCost,
            'توتال السند': doc.totalCost, 'الحالة': doc.cancelled ? 'ملغي' : 'فعال'
          });
        });
      });
      const exchWs = XLSX.utils.json_to_sheet(plainRows(exchFlat)); formatMoneyColumns(exchWs, ['التكلفة', 'توتال التكلفة', 'توتال السند']); XLSX.utils.book_append_sheet(wb, exchWs, 'تبديل_السلع');
      const dispFlat = [];
      disposalDocs.forEach(doc => {
        (doc.items || []).forEach(it => {
          dispFlat.push({
            'رقم السند': doc.disposalNo, 'التاريخ': doc.date, 'الوقت': doc.time || '', 'المستخدم': doc.user || '',
            'باركود الوحدة': it.barcode, 'اسم الصنف': it.name, 'الوحدة': getUnitLabel(it.unitType),
            'التكلفة': it.unitCost, 'سعر البيع': it.unitSell != null ? it.unitSell : it.unitPrice, 'الكمية': it.qty,
            'توتال التكلفة': it.totalCost, 'توتال البيع': it.totalSell,
            'الحالة': doc.cancelled ? 'ملغي' : 'فعال'
          });
        });
      });
      const dispWs = XLSX.utils.json_to_sheet(plainRows(dispFlat)); formatMoneyColumns(dispWs, ['التكلفة', 'سعر البيع', 'توتال التكلفة', 'توتال البيع']); XLSX.utils.book_append_sheet(wb, dispWs, 'سندات_الإتلاف');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(buildSystemDataRows(includeUsers)), SYS_SHEET);
      return XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
    }
