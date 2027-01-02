// التقارير: تصدير/استيراد ومرتجعات البيع والتقارير والمسح من-إلى
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 15292-16335) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ===== التصدير/الاستيراد الكامل (بدون بيانات المستخدمين إطلاقاً) =====
    const SYS_SHEET = 'بيانات_النظام';
    const SYS_CHUNK = 30000; // حد الخلية في إكسيل 32767 حرفاً

    // qa45: تقسيم لا يكسر زوج surrogate عند الحد (إيموجي عند 30000)
    function chunkTextSafe(txt, size) {
      const out = [];
      let i = 0;
      while (i < txt.length) {
        let end = Math.min(txt.length, i + size);
        if (end < txt.length) {
          const c = txt.charCodeAt(end - 1);
          if (c >= 0xD800 && c <= 0xDBFF) end -= 1;
        }
        out.push(txt.slice(i, end));
        i = end;
      }
      return out.length ? out : [''];
    }
    function plainRows(arr) {
      return (Array.isArray(arr) ? arr : []).filter(o => o && typeof o === 'object').map(o => {
        const r = {};
        Object.keys(o).forEach(k => {
          let v = (o[k] !== null && typeof o[k] === 'object') ? JSON.stringify(o[k]) : o[k];
          if (typeof v === 'string' && v.length > SYS_CHUNK) {
            const parts = chunkTextSafe(v, SYS_CHUNK);
            r[k] = parts[0];
            parts.slice(1).forEach((part, idx) => { r[k + '__part' + (idx + 2)] = part; });
          } else r[k] = v;
        });
        // qa45: وسم حالة واضح في الأوراق الظاهرة (عرض فقط، يُحذف عند الاستحضار)
        if ('cancelled' in o) r['الحالة'] = o.cancelled ? 'ملغي' : 'فعال';
        return r;
      });
    }


    // ============================================================
    //  الجولة 13: زائد سند التبديل + حماية خلايا الأسماء + Enter شامل
    // ============================================================
    // صافي سند تبديل لمورد واحد مع احترام اختيار «لا» (الزائد لا يضاف لحساب المورد):
    // إن كان توتال السند موجباً واختار المستخدم «لا»، يُلغى أثر الزائد كاملاً:
    // تُخفَّض مساهمات الموردين ذوي الصافي الموجب تناسبياً حتى يصبح مجموع أثر
    // السند على حسابات الموردين صفراً، وتبقى مساهمات الصافي السالب كما هي.
    // السندات القديمة بلا علم excessToSupplier تُحسب كما كانت تماماً.
    function exchangeDocSupplierNet(doc, supplierId) {
      if (doc && doc.cancelled) return 0;
      const nets = {};
      (doc.items || []).forEach(it => {
        const k = String(it.supplierId || '');
        nets[k] = (nets[k] || 0) + (it.mode === 'deduct' ? -1 : 1) * (parseFloat(it.totalCost) || 0);
      });
      const mine = nets[String(supplierId)] || 0;
      if (!doc || doc.excessToSupplier !== false) return mine;
      const total = Object.values(nets).reduce((a, b) => a + b, 0);
      if (!(total > 0) || !(mine > 0)) return mine;
      const posSum = Object.values(nets).filter(v => v > 0).reduce((a, b) => a + b, 0);
      const negSum = Object.values(nets).filter(v => v < 0).reduce((a, b) => a + b, 0);
      if (!(posSum > 0)) return mine;
      return mine * ((-negSum) / posSum);
    }
    async function askExchangeExcess(total) {
      const c = await uiConfirm(
        '⚠️ مبلغ الأصناف المضافة أكبر من مبلغ الأصناف المخصومة بقيمة ' + safeMoney(total) + '\n' +
        'هل تريد إضافة المبلغ الزائد لحساب المورد أم لا؟',
        { yesLabel: 'نعم', noLabel: 'لا' });
      return !!c.ok;
    }
    function onEntryNameSearchInput() { showItemNameSuggestions('entryName', 'entryNameSuggest', 'selectEntryItemByName'); }
    function selectEntryItemByName(itemNo) {
      const box = document.getElementById('entryNameSuggest');
      if (box) box.style.display = 'none';
      fillEntryFromItemNo(parseInt(itemNo, 10), true);
    }
    function onExchangeNameSearchInput() { showItemNameSuggestions('exName', 'exNameSuggest', 'selectExchangeItemByName'); }
    function selectExchangeItemByName(itemNo) {
      const box = document.getElementById('exNameSuggest');
      if (box) box.style.display = 'none';
      fillExchangeFromItemNo(parseInt(itemNo, 10));
    }
    // حماية خلايا الأسماء (بحث/عرض): الاسم الموجود لا يُعدَّل في مكانه؛
    // أول كتابة تمسح الخلية للبحث من جديد، والخروج دون اختيار يعيد
    // الاسم الأصلي وبياناته المرافقة كما كانت. نماذج التعديل المقصودة
    // (تعديل صنف/مورد/مستخدم، إعادة تسمية الشاشات والمتجر) ليست هنا.
    const NAME_GUARD_FIELDS = {
      entrySupplierName: { kind: 'supplier', paired: ['entrySupplierCode'] },
      exSupplierName: { kind: 'supplier', paired: ['exSupplierCode'] },
      editSupplierName: { kind: 'supplier', paired: ['editSupplierCode'] },
      movSupplierName: { kind: 'supplier', paired: ['movSupplierCode'] },
      entryName: { kind: 'item', paired: ['entryItemNo', 'entrySupplierCode', 'entrySupplierName'], armedWhen: () => !!entryCurrentGroupKey },
      exName: { kind: 'item', paired: ['exItemNo', 'exSupplierCode', 'exSupplierName'], armedWhen: () => !!exCurrentGroupKey },
      movItemName: { kind: 'item', paired: ['movItemNo', 'movBarcode'] },
      supRetItemNameInput: { kind: 'item', paired: ['supRetItemNo', 'supRetCode'] }
    };
    function nameGuardExactMatch(el, cfg) {
      const v = toEnglishDigits(el.value).trim().toLowerCase();
      if (!v) return false;
      if (cfg.kind === 'supplier') return suppliers.some(x => (x.name || '').toLowerCase() === v);
      return itemGroupsList().some(g => (g.name || '').toLowerCase() === v);
    }
    function nameGuardRestore(el, cfg) {
      if (el.dataset.ngState !== 'searching') return;
      el.dataset.ngState = '';
      if (nameGuardExactMatch(el, cfg)) return;
      const orig = el.dataset.ngOriginal || '';
      if (!orig) return;
      el.value = orig;
      (cfg.paired || []).forEach(id => {
        const p = document.getElementById(id);
        if (p && el.dataset['ngPair_' + id] !== undefined) p.value = el.dataset['ngPair_' + id];
      });
    }
    function initNameGuards() {
      Object.keys(NAME_GUARD_FIELDS).forEach(id => {
        const el = document.getElementById(id);
        if (!el || el.dataset.ngInit) return;
        el.dataset.ngInit = '1';
        const cfg = NAME_GUARD_FIELDS[id];
        el.addEventListener('focus', () => {
          el.dataset.ngOriginal = el.value || '';
          el.dataset.ngState = (el.value && (!cfg.armedWhen || cfg.armedWhen())) ? 'armed' : '';
          (cfg.paired || []).forEach(pid => {
            const p = document.getElementById(pid);
            el.dataset['ngPair_' + pid] = p ? p.value : '';
          });
        });
        el.addEventListener('blur', () => { setTimeout(() => nameGuardRestore(el, cfg), 120); });
      });
    }
    document.addEventListener('keydown', function (e) {
      const el = e.target;
      if (!el || !el.id || !NAME_GUARD_FIELDS[el.id]) return;
      if (el.dataset.ngState !== 'armed') return;
      if (e.key === 'Escape') { el.dataset.ngState = 'searching'; nameGuardRestore(el, NAME_GUARD_FIELDS[el.id]); return; }
      const printable = e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (!printable && e.key !== 'Backspace' && e.key !== 'Delete') return;
      e.preventDefault();
      el.dataset.ngState = 'searching';
      el.value = printable ? e.key : '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, true);
    document.addEventListener('paste', function (e) {
      const el = e.target;
      if (!el || !el.id || !NAME_GUARD_FIELDS[el.id]) return;
      if (el.dataset.ngState !== 'armed') return;
      e.preventDefault();
      el.dataset.ngState = 'searching';
      const txt = (e.clipboardData || window.clipboardData).getData('text') || '';
      el.value = txt;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, true);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initNameGuards);
    else initNameGuards();

    // ============================================================
    //  نافذة تأكيد داخلية (بديل confirm الأصلي في الميزات الجديدة)
    // ============================================================
    let uiConfirmResolver = null;
    const _uiConfirmQueue = [];
    function uiConfirm(message, opts) {
      opts = opts || {};
      return new Promise(resolve => {
        // qa45: طابور أسئلة — الثاني ينتظر حسم الأول ولا يحلّه بـ«لا»
        if (uiConfirmResolver) { _uiConfirmQueue.push([message, opts, resolve]); return; }
        uiConfirmResolver = resolve;
        document.getElementById('uiConfirmMsg').textContent = message;
        const row = document.getElementById('uiConfirmChkRow');
        if (opts.checkbox) {
          row.style.display = 'flex';
          document.getElementById('uiConfirmChkLabel').textContent = opts.checkbox;
          document.getElementById('uiConfirmChk').checked = !!opts.checked;
        } else {
          row.style.display = 'none';
        }
        document.getElementById('uiConfirmYes').textContent = opts.yesLabel || 'نعم، متأكد';
        document.getElementById('uiConfirmNo').textContent = opts.noLabel || 'إلغاء';
        document.getElementById('uiConfirmModal').classList.add('open');
        setTimeout(() => document.getElementById('uiConfirmNo').focus(), 30);
      });
    }
    // qa45: Escape يغلق أعلى نافذة، والنقر على الخلفية خارج البطاقة يغلقها
    // qa47: «الأعلى» بترتيب الفتح الفعلي (معاينة فوق نتائج حركات تُغلق أولاً)
    // لا بترتيب DOM، وEscape يغلق درج القائمة الجانبية إن لم توجد نافذة
    const _openStack = [];
    const _isOpenLayer = el => el && ((el.classList.contains('modal-backdrop') && el.classList.contains('open'))
      || (el.id === 'r23Pop' && el.classList.contains('open')));
    try {
      new MutationObserver(muts => {
        muts.forEach(m => {
          const el = m.target;
          if (!el.classList || !(el.classList.contains('modal-backdrop') || el.id === 'r23Pop')) return;
          const i = _openStack.indexOf(el);
          if (_isOpenLayer(el)) { if (i >= 0) _openStack.splice(i, 1); _openStack.push(el); }
          else if (i >= 0) _openStack.splice(i, 1);
        });
      }).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
    } catch (e) {}
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      // نظّف المكدس مما أُغلق بطرق أخرى، وضمّن أي مفتوح لم يصله الراصد بعد
      for (let i = _openStack.length - 1; i >= 0; i--) if (!_isOpenLayer(_openStack[i])) _openStack.splice(i, 1);
      document.querySelectorAll('.modal-backdrop.open, #r23Pop.open').forEach(el => {
        if (!_openStack.includes(el)) _openStack.push(el);
      });
      const top = _openStack[_openStack.length - 1];
      if (top) {
        e.preventDefault();
        if (top.id === 'uiConfirmModal') { uiConfirmClose(false); return; }
        if (top.id === 'printChoiceModal') { closePrintChoiceModal(); return; }
        top.classList.remove('open');
        return;
      }
      const sidebar = document.getElementById('fixedSidebar');
      if (sidebar && sidebar.classList.contains('visible')) { e.preventDefault(); hideSidebarDrawer(); }
    }, true);
    document.addEventListener('click', function (e) {
      const t = e.target;
      if (t && t.classList && t.classList.contains('modal-backdrop') && t.classList.contains('open')) {
        if (t.id === 'uiConfirmModal') { uiConfirmClose(false); return; }
        if (t.id === 'printChoiceModal') { closePrintChoiceModal(); return; }
        t.classList.remove('open');
      }
      if (t && t.id === 'r23Pop' && t.classList.contains('open')) t.classList.remove('open');
    }, true);
    function uiConfirmClose(ok) {
      const row = document.getElementById('uiConfirmChkRow');
      const reverse = ok && row.style.display !== 'none' && document.getElementById('uiConfirmChk').checked;
      document.getElementById('uiConfirmModal').classList.remove('open');
      const r = uiConfirmResolver;
      uiConfirmResolver = null;
      if (r) r({ ok, reverse });
      const nextQ = _uiConfirmQueue.shift();
      if (nextQ) setTimeout(() => { uiConfirm(nextQ[0], nextQ[1]).then(nextQ[2]); }, 0);
    }


    // ============================================================
    //  مسح / طباعة من-إلى (نافذة مشتركة: سجل البيع، المرتجعات،
    //  فواتير التوريد، دفعات المستحق للمورد)
    //  القاعدة: إذا حُدّد أي تاريخ فالتحديد بالتاريخ فقط وتُتجاهل
    //  الأرقام تماماً؛ وبدون تاريخ يكون التحديد بالأرقام.
    // ============================================================
    let rangeActionState = null;

    function selectRangeRecords(records, dateOf, numOf, fromDate, toDate, fromNum, toNum) {
      if (fromDate || toDate) {
        let a = fromDate || '', b = toDate || '';
        if (a && b && a > b) { const x = a; a = b; b = x; }
        return records.filter(r => {
          const d = String(dateOf(r) || '').slice(0, 10);
          return !!d && (!a || d >= a) && (!b || d <= b);
        });
      }
      if (fromNum === null && toNum === null) return null;
      let a = fromNum, b = toNum;
      if (a !== null && b !== null && a > b) { const x = a; a = b; b = x; }
      // المسلسل يبدأ من 1 كل سنة: المجال بالأرقام يخص سندات السنة الحالية، والسنوات السابقة تُحدد بالتاريخ
      const year = String(new Date().getFullYear());
      return records.filter(r => {
        if (String(dateOf(r) || '').slice(0, 4) !== year) return false;
        const n = Number(mlSeq(numOf(r)));
        return Number.isFinite(n) && (a === null || n >= a) && (b === null || n <= b);
      });
    }

    function parseRangeNum(v) {
      const m = toEnglishDigits(String(v || '')).match(/\d+/);
      return m ? parseInt(m[0], 10) : null;
    }
    function numericPartOf(v) {
      const m = String(v === null || v === undefined ? '' : v).match(/\d+/);
      return m ? parseInt(m[0], 10) : NaN;
    }

    const RANGE_SECTIONS = {
      sales: {
        title: 'سجل البيع', numLabel: 'رقم فاتورة', noun: 'فاتورة بيع', adminDelete: true,
        records: () => savedInvoices,
        dateOf: r => r.date, numOf: r => Number(r.invoiceNo),
        build: r => buildSalesInvoicePrint(r),
        remove: list => { const ids = new Set(list.map(r => r.invoiceNo)); savedInvoices = savedInvoices.filter(r => !ids.has(r.invoiceNo)); },
        refresh: () => { renderSalesLogModal(); if (typeof renderReports === 'function') renderReports(); }
      },
      returns: {
        title: 'تقرير المرتجعات', numLabel: 'رقم مرتجع', noun: 'مرتجع', adminDelete: true,
        records: () => salesReturns,
        dateOf: r => r.date, numOf: r => Number(r.returnNo),
        build: r => buildReturnPrint(r),
        remove: list => { const ids = new Set(list.map(r => r.returnNo)); salesReturns = salesReturns.filter(r => !ids.has(r.returnNo)); },
        refresh: () => { renderReturnsReport(); renderStorageTable(); renderLowStockTable(); updateReturnBadge(); if (typeof renderReports === 'function') renderReports(); }
      },
      supply: {
        title: 'فواتير التوريد', numLabel: 'رقم فاتورة توريد', noun: 'فاتورة توريد', adminDelete: true, supplierScoped: true,
        records: () => supplyInvoices.filter(r => String(r.supplierId) === String(activeSupplierAccountId)),
        dateOf: r => r.date, numOf: r => numericPartOf(r.invoiceNo),
        build: r => buildSupplyInvoicePrint(r),
        remove: list => { const ids = new Set(list.map(r => r.id)); supplyInvoices = supplyInvoices.filter(r => !ids.has(r.id)); },
        refresh: () => refreshSupplierAccountView()
      },
      payments: {
        title: 'فواتير دفع مستحق', numLabel: 'رقم إثبات الدفع', noun: 'دفعة مستحق', adminDelete: true, supplierScoped: true,
        records: () => supplierPayments.filter(r => String(r.supplierId) === String(activeSupplierAccountId)),
        dateOf: r => r.date, numOf: r => numericPartOf(r.proofNo),
        build: r => buildSupplierPaymentPrint(r),
        remove: list => { const ids = new Set(list.map(r => r.id)); supplierPayments = supplierPayments.filter(r => !ids.has(r.id)); },
        refresh: () => refreshSupplierAccountView()
      },
      supplierReturns: {
        title: 'مرتجع الموردين', numLabel: 'رقم سند مرتجع مورد', noun: 'سند مرتجع مورد', adminDelete: true,
        records: () => supplierReturns.filter(r => !supRetReportSupplierId || String(r.supplierId) === String(supRetReportSupplierId)),
        dateOf: r => r.date, numOf: r => Number(r.returnNo),
        build: r => buildSupplierReturnPrint(r),
        remove: list => { const ids = new Set(list.map(r => r.returnNo)); supplierReturns = supplierReturns.filter(r => !ids.has(r.returnNo)); },
        refresh: () => { renderSupplierReturnsReport(); showReportSupplierReturnsPeriod(true); refreshAfterDocChange(); }
      },
      exchange: {
        title: 'سندات تبديل السلع', numLabel: 'رقم سند تبديل', noun: 'سند تبديل', adminDelete: true,
        records: () => exchangeDocs,
        dateOf: r => r.date, numOf: r => Number(r.exchangeNo),
        build: r => buildExchangePrint(r),
        remove: list => { const ids = new Set(list.map(r => r.exchangeNo)); exchangeDocs = exchangeDocs.filter(r => !ids.has(r.exchangeNo)); },
        refresh: () => { renderExchangeReport(); refreshAfterDocChange(); }
      },
      disposal: {
        title: 'سندات الإتلاف', numLabel: 'رقم سند إتلاف', noun: 'سند إتلاف', adminDelete: true,
        records: () => disposalDocs,
        dateOf: r => r.date, numOf: r => Number(r.disposalNo),
        build: r => buildDisposalPrint(r),
        remove: list => { const ids = new Set(list.map(r => r.disposalNo)); disposalDocs = disposalDocs.filter(r => !ids.has(r.disposalNo)); },
        refresh: () => { if (typeof r23DocFilter === 'function' && document.getElementById('docBody')) r23DocFilter('disposal'); }
      },
      allPayments: {
        title: 'المدفوعات', numLabel: 'رقم إثبات الدفع', noun: 'دفعة', adminDelete: true,
        records: () => supplierPayments,
        dateOf: r => r.date, numOf: r => numericPartOf(r.proofNo),
        build: r => buildSupplierPaymentPrint(r),
        remove: list => { const ids = new Set(list.map(r => r.id)); supplierPayments = supplierPayments.filter(r => !ids.has(r.id)); },
        refresh: () => { renderPaymentsReport(); if (typeof renderReports === 'function') renderReports(); refreshSupplierAccountView(); }
      }
    };

    function openRangeAction(section, mode) {
      if (!requirePerm(rangePermKey(section, mode))) return;
      const cfg = RANGE_SECTIONS[section];
      if (!cfg) return;
      if (cfg.supplierScoped && !activeSupplierAccountId) { SoundFX.warn(); showToast('⚠️ افتح حساب المورد أولاً.'); return; }
      rangeActionState = { section, mode };
      document.getElementById('rangeActionTitle').textContent =
        (mode === 'delete' ? '🗑️ مسح من / الى' : '🖨️ طباعة من / الى') + ' — ' + cfg.title;
      document.getElementById('rangeFromNumLabel').textContent = 'من ' + cfg.numLabel;
      document.getElementById('rangeToNumLabel').textContent = 'إلى ' + cfg.numLabel;
      document.getElementById('rangeActionConfirmBtn').textContent = mode === 'delete' ? 'موافق' : 'طباعة';
      ['rangeFromDate', 'rangeToDate', 'rangeFromNum', 'rangeToNum'].forEach(id => { document.getElementById(id).value = ''; });
      document.getElementById('rangeActionModal').classList.add('open');
    }
    function closeRangeAction() {
      document.getElementById('rangeActionModal').classList.remove('open');
      rangeActionState = null;
    }

    async function confirmRangeAction() {
      if (rangeActionState && !requirePerm(rangePermKey(rangeActionState.section, rangeActionState.mode))) return;
      if (!rangeActionState) return;
      const { section, mode } = rangeActionState;
      const cfg = RANGE_SECTIONS[section];
      const fromDate = document.getElementById('rangeFromDate').value || '';
      const toDate = document.getElementById('rangeToDate').value || '';
      const fromNum = parseRangeNum(document.getElementById('rangeFromNum').value);
      const toNum = parseRangeNum(document.getElementById('rangeToNum').value);
      if (!fromDate && !toDate && fromNum === null && toNum === null) {
        SoundFX.warn();
        showToast('⚠️ حدّد من تاريخ إلى تاريخ، أو من رقم إلى رقم أولاً.');
        return;
      }
      const list = activeDocs(selectRangeRecords(cfg.records(), cfg.dateOf, cfg.numOf, fromDate, toDate, fromNum, toNum) || []);
      if (!list.length) {
        SoundFX.warn();
        showToast('⚠️ لا توجد سجلات مطابقة للتحديد.');
        return;
      }
      closeRangeAction();

      if (mode === 'print') {
        const sorted = list.slice().sort((x, y) =>
          String(cfg.dateOf(x) || '').localeCompare(String(cfg.dateOf(y) || '')) ||
          ((cfg.numOf(x) || 0) - (cfg.numOf(y) || 0)));
        const parts = appendMultiPrintSummary(sorted.map(r => cfg.build(r)), section, sorted);
        const a4 = joinMultiA4Docs(parts);
        const thermal = typeKey => parts
          .map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
          .join('<div class="tr-page-break"></div>');
        openPrintChoiceModal(a4, thermal, true);
        return;
      }

      // حذف
      const reverseLabels = {
        returns: 'عكس أثر المرتجعات على الأرصدة (خصم الكميات المرتجعة من المخزن)',
        sales: 'عكس أثر الفواتير على الأرصدة (إعادة الكميات المباعة للمخزن)',
        disposal: 'عكس أثر سندات الإتلاف على الأرصدة (إعادة الكميات المتلفة للمخزن)',
        supply: 'عكس أثر فواتير التوريد على الأرصدة (خصم الكميات المورّدة) وحساب المورد',
        supplierReturns: 'عكس أثر مرتجعات الموردين على الأرصدة (إعادة الكميات للمخزن) وحسابات الموردين',
        exchange: 'عكس أثر سندات التبديل على الأرصدة وحسابات الموردين'
      };
      const opts = { yesLabel: 'نعم، إلغاء' }; // عكس الأثر تلقائي، والسند يبقى «ملغي»
      const c = await uiConfirm(`سيتم إلغاء ${list.length} ${cfg.noun} من ${cfg.title}، وستبقى ظاهرة بالأحمر «ملغي» مع عكس أثرها كاملاً. هل أنت متأكد؟`, opts);
      if (!c.ok) return;
      if (reverseLabels[section]) {
        const deltaOf = section === 'returns' ? (l => l.qty)
          : (section === 'sales' || section === 'disposal') ? (l => -l.qty)
          : section === 'supplierReturns' ? (l => -l.qty)
          : section === 'exchange' ? (l => (l.mode === 'deduct' ? -l.qty : l.qty))
          : (l => l.qty);
        const docsForPlan = section === 'supply'
          ? list.map(inv => ({ items: getSupplyInvoiceLines(inv).map(l => ({ ...l, name: l.itemName, unitType: l.unitType || unitTypeFromLabel(l.unitsText) })) }))
          : list;
        const plan = section === 'returns' ? reverseReturnsStock(list) : planReverseDocs(docsForPlan, deltaOf);
        if (plan.missing.length &&
            !(await uiConfirm(`⚠️ ${plan.missing.length} صنف في المرتجعات المحددة لم يعد موجوداً في المخزن، فلن يُعكس أثره على الأرصدة. هل تريد المسح رغم ذلك؟`, { yesLabel: 'نعم، مسح رغم ذلك' })).ok) return;
        if (plan.short.length) {
          SoundFX.warn();
          showToast(`⚠️ لا يمكن عكس الأرصدة: رصيد (${plan.short[0].rec.name}) الحالي أقل من المطلوب خصمه (${plan.short[0].need}). عدّل الرصيد أولاً ثم ألغِ.`);
          return;
        }
        commitStockChange(plan.per);
      }
      list.forEach(r => { r.cancelled = true; r.cancelledAt = new Date().toISOString(); });
      saveAllToLocalStorage();
      cfg.refresh();
      SoundFX.delete();
      showToast(`🚫 تم إلغاء ${list.length} ${cfg.noun} وعكس أثرها.`);
    }

    // ============================================================
    //  شاشة مرتجعات البيع
    // ============================================================
    let currentReturnItems = [];
    let lastSavedReturnNo = null;
    let returnTargetKey = '';
    let returnPricing = { rec: null, price: 0, cost: 0, source: '' };

    function money2(n) { return safeMoney(n); }

    function updateReturnBadge() {
      const b = document.getElementById('nextReturnNumberBadge');
      if (b) b.textContent = 'مرتجع رقم: ' + mlSeq(returnSeqCounter);
      const d = document.getElementById('returnDateBadge');
      if (d) d.textContent = '📅 ' + formatAppDate(localDateStr()) + '  ' + formatTime12h(localTimeStr());
    }

    // آخر سعر بيع للوحدة من فواتير البيع المحفوظة (إن كانت الفاتورة محذوفة نرجع لسعر النظام)
    function findLastSalePrice(rec) {
      const bcList = recBarcodes(rec).map(c => c.toLowerCase());
      const sorted = [...savedInvoices].sort((a, b) => {
        const ka = String(a.date || '') + ' ' + String(a.time || '');
        const kb = String(b.date || '') + ' ' + String(b.time || '');
        if (ka !== kb) return ka < kb ? 1 : -1;
        return (b.invoiceNo || 0) - (a.invoiceNo || 0);
      });
      for (const inv of sorted) {
        for (const line of (inv.items || [])) {
          if (line.unitType !== rec.unitType) continue;
          const same = line.recordId === rec.id
            || bcList.includes(String(line.barcode || '').toLowerCase())
            || (String(line.groupKey) === String(rec.groupKey) && line.name === rec.name);
          const p = parseFloat(line.unitPrice) || 0;
          if (same && p > 0) return { price: p, invoiceNo: inv.invoiceNo, date: inv.date };
        }
      }
      return null;
    }

    function resolveReturnTarget(code) {
      if (!code) return null;
      const lc = code.toLowerCase();
      const rec = findRecByBarcode(code);
      if (rec) return { mode: 'barcode', itemNo: rec.itemNo, group: getGroupRecords(rec.groupKey), rec };
      if (/^\d+$/.test(code)) {
        const n = parseInt(code, 10);
        const group = unitRecords.filter(r => parseInt(r.itemNo, 10) === n).sort(unitSortFn);
        if (group.length) return { mode: 'itemno', itemNo: n, group, rec: null };
      }
      return null;
    }

    function renderReturnPanels(rec, tg) {
      const nameEl = document.getElementById('returnItemName');
      const detailsEl = document.getElementById('returnDetails');
      if (!rec || !tg) {
        nameEl.textContent = '---';
        const bc0 = document.getElementById('returnBarcodeVal'); if (bc0) bc0.textContent = '---';
        const st0 = document.getElementById('returnStockVal'); if (st0) st0.textContent = '---';
        detailsEl.innerHTML = '';
        document.getElementById('returnCostVal').textContent = safeMoney(0);
        document.getElementById('returnPriceVal').textContent = safeMoney(0);
        document.getElementById('returnPriceSource').textContent = '---';
        returnPricing = { rec: null, price: 0, cost: 0, source: '' };
        calculateReturnTotal();
        return;
      }
      const group = tg.group;
      nameEl.textContent = rec.name;
      const bcEl = document.getElementById('returnBarcodeVal');
      if (bcEl) bcEl.textContent = rec.barcode || '---';
      const stEl = document.getElementById('returnStockVal');
      if (stEl) stEl.textContent = `${safeQty(rec.qty)} ${getUnitLabel(rec.unitType)}`;

      const base = group.find(r => r.supplierCode || r.supplierName) || group[0];
      const lastIn = group.map(r => r.lastIn).filter(x => x && x !== '-').sort().pop() || '-';
      const lastSale = group.map(r => r.lastSale).filter(x => x && x !== '-').sort().pop() || '-';
      const info = `<div class="ret-detail-grid">
        <div class="display-purple"><span>رقم الصنف</span><span>${escHtml(rec.itemNo)}</span></div>
        <div class="display-purple"><span>اسم الصنف</span><span>${escHtml(rec.name)}</span></div>
        <div class="display-purple"><span>المورد</span><span>${escHtml(base.supplierCode ? '[' + base.supplierCode + '] ' : '')}${escHtml(base.supplierName) || '-'}</span></div>
        <div class="display-purple"><span>آخر إدخال</span><span>${escHtml(formatAppDate(lastIn))}</span></div>
        <div class="display-purple"><span>آخر بيع</span><span>${escHtml(formatAppDate(lastSale))}</span></div>
      </div>`;
      const rowsHtml = group.map(r => {
        const sel = r.id === rec.id ? 'ret-sel' : '';
        return `<tr class="${sel}"><td>${escHtml(getUnitLabel(r.unitType))}</td><td>${escHtml(r.barcode)}</td><td>${parseFloat(r.packFactor) || 1}</td><td>${escHtml(safeQty(r.qty))}</td><td>${money2(getUnitCostFromRecord(r, group))}</td><td>${money2(getUnitSellFromRecord(r, group))}</td></tr>`;
      }).join('');
      detailsEl.innerHTML = info + `<div class="table-container sale-table-wrap" style="margin-bottom:12px;"><table class="purple-table sale-table">
        <thead><tr><th>الوحدة</th><th>الباركود</th><th>الشد</th><th>الرصيد</th><th>التكلفة</th><th>سعر النظام</th></tr></thead>
        <tbody>${rowsHtml}</tbody></table></div>`;

      const cost = getUnitCostFromRecord(rec, group);
      const last = findLastSalePrice(rec);
      let price, source;
      if (last) { price = last.price; source = `من آخر فاتورة بيع (${last.invoiceNo} — ${formatAppDate(last.date)})`; }
      else { price = getUnitSellFromRecord(rec, group); source = 'سعر النظام الحالي (لا توجد فاتورة بيع للصنف)'; }
      returnPricing = { rec, price, cost, source };
      document.getElementById('returnCostVal').textContent = money2(cost);
      document.getElementById('returnPriceVal').textContent = price > 0 ? money2(price) : t('unpricedText');
      document.getElementById('returnPriceSource').textContent = source;
      calculateReturnTotal();
    }

    function lookupReturnItem() {
      const code = toEnglishDigits(document.getElementById('returnCode').value).trim();
      const sel = document.getElementById('returnUnitSel');
      const tg = resolveReturnTarget(code);
      if (!tg) {
        sel.innerHTML = '<option value="">---</option>';
        sel.disabled = true;
        returnTargetKey = '';
        renderReturnPanels(null, null);
        return;
      }
      const key = tg.mode + ':' + tg.itemNo + ':' + (tg.rec ? tg.rec.id : '');
      if (key !== returnTargetKey) {
        returnTargetKey = key;
        sel.innerHTML = tg.group.map(r => `<option value="${escHtml(r.unitType)}">${escHtml(getUnitLabel(r.unitType))}</option>`).join('');
        if (tg.mode === 'barcode') sel.value = tg.rec.unitType;
        else sel.value = (tg.group.some(r => r.unitType === 'unit') ? 'unit' : tg.group[tg.group.length - 1].unitType);
      }
      // الوحدة قابلة للاختيار دائماً مثل البيع: المختارة تحدد الباركود/السعر/الرصيد/الإجمالي
      // وإرجاع الرصيد يكون لسجل الوحدة المختارة نفسها عند الحفظ.
      sel.disabled = false;
      const rec = tg.group.find(r => r.unitType === sel.value) || tg.rec || tg.group[0];
      if (rec && sel.value !== rec.unitType) sel.value = rec.unitType;
      renderReturnPanels(rec, tg);
    }

    function calculateReturnTotal() {
      const qty = parseEnFloat(document.getElementById('returnQty').value);
      const box = document.getElementById('returnLineTotal');
      if (!returnPricing.rec) { box.textContent = safeMoney(0); box.classList.remove('unpriced-alert'); return; }
      if (!(returnPricing.price > 0)) { box.textContent = `⚠️ ${t('unpricedText')}`; box.classList.add('unpriced-alert'); return; }
      box.classList.remove('unpriced-alert');
      box.textContent = money2(returnPricing.price * qty);
    }

    function clearReturnScreen(focus) {
      if (arguments[1] !== '__internal' && !requirePerm('returns.clear')) return;
      document.getElementById('returnCode').value = '';
      document.getElementById('returnQty').value = '1';
      returnTargetKey = '';
      lookupReturnItem();
      if (focus) document.getElementById('returnCode').focus();
    }

    function addItemToReturn() {
      if (!requirePerm('returns.addLine')) return;
      const rec = returnPricing.rec;
      const qty = parseEnFloat(document.getElementById('returnQty').value);
      if (!rec || !(qty > 0)) { SoundFX.warn(); showToast('⚠️ أدخل باركود أو رقم صنف صحيحًا وكمية أكبر من 0'); return; }
      if (!(returnPricing.price > 0)) { SoundFX.warn(); showToast(`⚠️ ${t('unpricedText')}! لا يمكن إرجاع صنف بدون سعر.`); return; }
      currentReturnItems.unshift({
        lineId: 'RLINE-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        recordId: rec.id, groupKey: rec.groupKey, itemNo: rec.itemNo,
        barcode: rec.barcode, name: rec.name, unitType: rec.unitType, packFactor: pricingFactor(rec),
        unitCost: rMoney(returnPricing.cost), unitPrice: rMoney(returnPricing.price),
        priceSource: returnPricing.source, qty,
        totalCost: rMoney(returnPricing.cost * qty),
        totalSell: rMoney(returnPricing.price * qty)
      });
      document.getElementById('printCurrentReturnBtn').disabled = true;
      renderCurrentReturnTable();
      clearReturnScreen(true, '__internal');
      SoundFX.save();
      showToast(`✅ تمت إضافة (${rec.name}) إلى المرتجع`);
    }

    function removeLineFromReturn(lineId) {
      if (!requirePermAny(['returns.deleteLine','returns.bulkDelete'])) return;
      lineId = decId(lineId);
      currentReturnItems = currentReturnItems.filter(x => x.lineId !== lineId);
      renderCurrentReturnTable();
      SoundFX.delete();
    }

    function renderCurrentReturnTable() {
      const tbody = document.getElementById('currentReturnTableBody');
      if (!tbody) return;
      tbody.innerHTML = currentReturnItems.map(it => `
        <tr>
          <td>${escHtml(it.barcode)}</td>
          <td>${escHtml(it.name)}</td>
          <td><span class="unit-badge invoice-unit-badge">${escHtml(getUnitLabel(it.unitType))}</span></td>
          <td>${money2(it.unitCost)}</td>
          <td>${money2(it.unitPrice)}</td>
          <td>${escHtml(safeQty(it.qty))}</td>
          <td>${money2(it.totalCost)}</td>
          <td>${money2(it.totalSell)}</td>
          <td><button class="btn-yellow mini-btn" onclick="removeLineFromReturn('${encArg(it.lineId)}')">${t('thDelete')}</button></td>
        </tr>`).join('');
      const tq = currentReturnItems.reduce((a, x) => a + (Number(x.qty) || 0), 0);
      const tc = currentReturnItems.reduce((a, x) => a + (Number(x.totalCost) || 0), 0);
      const ts = currentReturnItems.reduce((a, x) => a + (Number(x.totalSell) || 0), 0);
      document.getElementById('currentReturnTotalQty').textContent = +tq.toFixed(4);
      document.getElementById('currentReturnTotalCost').textContent = money2(tc);
      document.getElementById('currentReturnTotalSell').textContent = money2(ts);
    }

    // ----- تعديل الأرصدة (إضافة/خصم) مع التحقق قبل التنفيذ -----
    function findRecForLine(line) {
      return unitRecords.find(r => r.id === line.recordId)
        || unitRecords.find(r => recHasBarcode(r, line.barcode) && r.unitType === line.unitType)
        || null;
    }

    // الرصيد واحد لكل وحدات الصنف: البيع/الصرف بأي وحدة يكفي ما دام مجموع الحبات
    // في الصنف كله يكفي، مهما كانت وحدة التوريد (كرتون أو باكت أو حبة)
    function groupPiecesOf(groupKey) {
      return unitRecords.reduce((a, r) => r.groupKey === groupKey ? a + (parseFloat(r.qty) || 0) * (parseFloat(r.packFactor) || 1) : a, 0);
    }

    function planStockChange(changes) {
      const per = new Map();
      const missing = [];
      changes.forEach(({ line, delta }) => {
        if (!delta) return;
        const rec = findRecForLine(line);
        if (!rec) { missing.push({ line, delta }); return; }
        per.set(rec, (per.get(rec) || 0) + delta);
      });
      const net = new Map();
      per.forEach((d, rec) => {
        net.set(rec.groupKey, (net.get(rec.groupKey) || 0) + d * (parseFloat(rec.packFactor) || 1));
      });
      const short = [];
      per.forEach((d, rec) => {
        const n = net.get(rec.groupKey);
        if (d >= 0 || n >= 0 || short.some(x => x.rec.groupKey === rec.groupKey)) return;
        const f = parseFloat(rec.packFactor) || 1;
        const have = groupPiecesOf(rec.groupKey);
        if (have + n < -1e-6) short.push({ rec, need: r4(-n / f), avail: Math.max(0, Math.floor(have / f + 1e-6)) });
      });
      return { per, missing, short };
    }

    // وحدة نقص رصيدها تُفك لها الوحدة الأكبر (أو تُجمع من الأصغر) فلا يبقى رصيد سالب
    function coverDeficit(rec) {
      const f = parseFloat(rec.packFactor) || 1;
      let need = -(parseFloat(rec.qty) || 0) * f;
      if (need <= 1e-6) return;
      const facOf = r => parseFloat(r.packFactor) || 1;
      const others = unitRecords.filter(r => r !== rec && r.groupKey === rec.groupKey && (parseFloat(r.qty) || 0) > 0);
      let surplus = 0;
      const larger = others.filter(r => facOf(r) > f).sort((a, b) => facOf(a) - facOf(b));
      const smaller = others.filter(r => facOf(r) <= f).sort((a, b) => facOf(b) - facOf(a));
      larger.forEach(r => {
        if (need <= 1e-6) return;
        const n = Math.min(Math.floor((parseFloat(r.qty) || 0) + 1e-6), Math.ceil(need / facOf(r) - 1e-6));
        if (n <= 0) return;
        r.qty = r4((parseFloat(r.qty) || 0) - n);
        need -= n * facOf(r);
        if (need < 0) { surplus = -need; need = 0; }
      });
      smaller.concat(larger).forEach(r => {
        if (need <= 1e-6) return;
        const take = Math.min(parseFloat(r.qty) || 0, need / facOf(r));
        r.qty = r4((parseFloat(r.qty) || 0) - take);
        need -= take * facOf(r);
      });
      // الفائض من الوحدة المفكوكة يبقى بالوحدة نفسها، وما لا يكملها يذهب لأصغر وحدة
      const base = unitRecords.filter(r => r.groupKey === rec.groupKey).sort((a, b) => facOf(a) - facOf(b))[0];
      let whole = Math.floor(surplus / f + 1e-6);
      const rest = r4(surplus - whole * f);
      if (rest > 0 && base !== rec) base.qty = r4((parseFloat(base.qty) || 0) + rest / facOf(base));
      else whole = surplus / f;
      rec.qty = r4(whole - Math.max(0, need) / f);
      if (Math.abs(rec.qty) < 1e-6) rec.qty = 0;
    }

    function commitStockChange(per) {
      per.forEach((d, rec) => {
        let q = r4((parseFloat(rec.qty) || 0) + d);
        if (q < 0 && q > -1e-6) q = 0;
        rec.qty = q;
      });
      per.forEach((d, rec) => { if (d < 0) coverDeficit(rec); });
    }

    function saveReturnInvoice() {
      if (!requirePerm('returns.save')) return;
      if (currentReturnItems.length === 0) { SoundFX.warn(); showToast('⚠️ المرتجع فارغ! أضف صنفًا واحدًا على الأقل.'); return; }

      const plan = planStockChange(currentReturnItems.map(l => ({ line: l, delta: l.qty })));
      if (plan.missing.length) {
        SoundFX.warn();
        showToast(`⚠️ الصنف (${plan.missing[0].line.name}) لم يعد موجودًا في المخزن. احذفه من المرتجع أو أعد إدخاله من شاشة تعريف الأصناف.`);
        return;
      }
      commitStockChange(plan.per);

      const now = new Date();
      const totalQty = currentReturnItems.reduce((a, x) => a + x.qty, 0);
      const totalCost = currentReturnItems.reduce((a, x) => a + x.totalCost, 0);
      const totalSell = currentReturnItems.reduce((a, x) => a + x.totalSell, 0);
      const ret = {
        uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        returnNo: (returnSeqCounter = mlNextNo(returnSeqCounter, salesReturns, 'returnNo')),
        date: localDateStr(now),
        time: localTimeStr(now),
        user: currentUser ? currentUser.username : 'master',
        totalQty: +totalQty.toFixed(4),
        totalCost: rMoney(totalCost),
        totalSell: rMoney(totalSell),
        items: currentReturnItems.map(x => ({ ...x }))
      };
      salesReturns.unshift(ret);
      lastSavedReturnNo = ret.returnNo;
      returnSeqCounter += 1;
      currentReturnItems = [];

      const savedOk = saveAllToLocalStorage();
      renderStorageTable();
      renderLowStockTable();
      renderCurrentReturnTable();
      updateReturnBadge();
      if (!savedOk) { SoundFX.warn(); return; }
      clearReturnScreen(true, '__internal');
      document.getElementById('printCurrentReturnBtn').disabled = false;
      SoundFX.save();
      showToast(`✅ تم حفظ المرتجع رقم ${escHtml(safeQty(mlSeq(ret.returnNo)))} وإضافة الكميات إلى الأرصدة. يمكنك طباعته الآن.`);
    }

    // ----- الطباعة -----
    function printHtmlMulti(html, thermalInnerHtml) {
      openPrintChoiceModal(html, thermalInnerHtml || html, true);
    }

    const PR_TH = 'border:1px solid #000; padding:5px;';
    function printReturnByNo(no) {
      if (!requirePerm('returns.print')) return;
      const ret = salesReturns.find(x => x.returnNo === no);
      if (!ret) return;
      // qa38: الملغي يُطبع موسوماً (للعرض والطباعة فقط)، المنع للتعديل لا للطباعة
      SoundFX.print();
      const parts = buildReturnPrint(ret);
      printHtmlMulti(parts.html, parts.thermal);
    }

    function buildReturnPrint(ret) {
      if (!Array.isArray(ret.items)) ret.items = [];
      // عمود الباركود على يمين الاسم؛ يُخفى فقط لو كل الأصناف بلا باركود
      const hasBarcode = ret.items.some(it => String(it.barcode || '').trim());
      const bcSpecA4 = hasBarcode ? [{ header: 'الباركود', get: it => it.barcode, min: 7, max: 14 }] : [];
      const bcSpecTh = hasBarcode ? [{ header: 'الباركود', get: it => it.barcode, min: 10, max: 24 }] : [];
      const html = `
        <div class="inv-watermark-wrap" style="${invoiceA4Style(780)}">
          ${cancelledPrintBanner(ret)}
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('مرتجع مبيعات', 6)}
          <div style="display:flex; justify-content:space-between; margin-bottom: 10px; font-weight:bold; border-bottom:1px solid #000; padding-bottom:6px;">
            <span>رقم المرتجع: ${escHtml(safeQty(mlSeq(ret.returnNo)))}</span>
            <span>التاريخ: ${escHtml(formatAppDate(ret.date))} ${escHtml(formatTime12h(ret.time))}</span>
            <span>المستخدم: ${escHtml(ret.user)}</span>
          </div>
          <table class="inv-print-table" style="width:100%; border-collapse:collapse; text-align:center; margin-bottom:12px;">
            ${colgroupHtml(ret.items, [
              ...bcSpecA4,
              { header: 'اسم الصنف', name: true },
              { header: 'الوحدة', get: it => getUnitLabel(it.unitType), min: 6, max: 12 },
              { header: 'التكلفة', get: it => money2(it.unitCost), min: 7, max: 12 },
              { header: 'سعر البيع', get: it => money2(it.unitPrice), min: 7, max: 12 },
              { header: 'الكمية', get: it => it.qty, min: 6, max: 10 },
              { header: 'إجمالي التكلفة', get: it => money2(it.totalCost), min: 8, max: 14 },
              { header: 'إجمالي البيع', get: it => money2(it.totalSell), min: 8, max: 14 }
            ], { tableEm: 46, nameMin: 30 })}
            <thead><tr style="background:#eee;">
              ${hasBarcode ? `<th style="${PR_TH}">الباركود</th>` : ''}<th style="${PR_TH}">اسم الصنف</th><th style="${PR_TH}">الوحدة</th>
              <th style="${PR_TH}">التكلفة</th><th style="${PR_TH}">سعر البيع</th><th style="${PR_TH}">الكمية</th>
              <th style="${PR_TH}">إجمالي التكلفة</th><th style="${PR_TH}">إجمالي البيع</th>
            </tr></thead>
            <tbody>${ret.items.map(it => `<tr>
              ${hasBarcode ? `<td class="inv-barcode" style="${PR_TH}">${escHtml(it.barcode)}</td>` : ''}<td style="${PR_TH}">${itemNameHtml(it.name)}</td><td style="${PR_TH}">${escHtml(getUnitLabel(it.unitType))}</td>
              <td style="${PR_TH}">${money2(it.unitCost)}</td><td style="${PR_TH}">${money2(it.unitPrice)}</td><td style="${PR_TH}">${escHtml(safeQty(it.qty))}</td>
              <td style="${PR_TH}">${money2(it.totalCost)}</td><td style="${PR_TH}">${money2(it.totalSell)}</td></tr>`).join('')}</tbody>
          </table>
          <div style="display:flex; justify-content:space-between; font-size:1.05rem; font-weight:900; border-top:2px solid #000; padding-top:6px;">
            <span>مجموع الكميات: ${escHtml(safeQty(ret.totalQty))}</span>
            <span>توتال التكلفة: ${money2(ret.totalCost)}</span>
            <span>توتال البيع: ${money2(ret.totalSell)}</span>
          </div>
          </div>
        </div>`;
      const thermalRetHtml = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('مرتجع مبيعات', getInvoiceTypeDesign(typeKey))}
        ${ret.cancelled ? '<div style="text-align:center;color:#dc2626;font-weight:900;font-size:20px;border:2px solid #dc2626;border-radius:6px;padding:2px;margin:4px 0">ملغي</div>' : ''}
        <div class="tr-meta">
          <div class="tr-meta-row"><span>رقم المرتجع:</span><span>${escHtml(safeQty(mlSeq(ret.returnNo)))}</span></div>
          <div class="tr-meta-row"><span>التاريخ:</span><span>${escHtml(formatAppDate(ret.date))} ${escHtml(formatTime12h(ret.time))}</span></div>
          <div class="tr-meta-row"><span>المستخدم:</span><span>${escHtml(ret.user)}</span></div>
        </div>
        <table class="tr-table">
          ${colgroupHtml(ret.items, [
            ...bcSpecTh,
            { header: 'الصنف', name: true },
            { header: 'الوحدة', get: it => getUnitLabel(it.unitType), min: 11, max: 20 },
            { header: 'كمية', get: it => it.qty, min: 9, max: 15 },
            { header: 'سعر', get: it => money2(it.unitPrice), min: 10, max: 18 },
            { header: 'إجمالي', get: it => money2(it.totalSell), min: 13, max: 24 }
          ], { tableEm: typeKey === 'cashier58' ? 18.5 : 24, nameMin: 35, nameMax: 42 })}
          <thead>
            <tr>
              ${hasBarcode ? '<th>الباركود</th>' : ''}
              <th style="text-align:right;">الصنف</th>
              <th>الوحدة</th>
              <th>كمية</th>
              <th>سعر</th>
              <th>إجمالي</th>
            </tr>
          </thead>
          <tbody>
            ${ret.items.map(it => `
              <tr>
                ${hasBarcode ? `<td class="tr-barcode">${escHtml(it.barcode)}</td>` : ''}
                <td class="tr-name">${itemNameHtml(it.name)}</td>
                <td class="tr-unit">${escHtml(getUnitLabel(it.unitType))}</td>
                <td>${escHtml(safeQty(it.qty))}</td>
                <td>${money2(it.unitPrice)}</td>
                <td>${money2(it.totalSell)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="tr-totals">
          <div class="tr-total-row"><span>مجموع الكميات:</span><span>${escHtml(safeQty(ret.totalQty))}</span></div>
          <div class="tr-total-row tr-grand"><span>إجمالي المرتجع:</span><span>${money2(ret.totalSell)}</span></div>
        </div>
        <div class="tr-footer">***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      return { html, thermal: thermalRetHtml };
    }

    function printLastSavedReturn() {
      if (!requirePerm('returns.print')) return;
      if (lastSavedReturnNo) printReturnByNo(lastSavedReturnNo);
    }

    // طباعة مجمّعة من تاريخ إلى تاريخ: كل أصناف المرتجعات في جدول واحد
    // ----- تقرير المرتجعات (نافذة منبثقة) -----
    function openReturnsReport() {
      if (!requirePermAny(['returns.report','reports.openReturns'])) return;
      SoundFX.view();
      renderReturnsReport();
      document.getElementById('returnsReportModal').classList.add('open');
    }
    function closeReturnsReport() { document.getElementById('returnsReportModal').classList.remove('open'); }

    function renderReturnsReport() {
      const admin = isMasterAdmin();
      const tbody = document.getElementById('returnsReportBody');
      tbody.innerHTML = salesReturns.map(r => `
        <tr data-report-kind="returns" data-report-id="${escHtml(r.returnNo)}">
          <td class="invoice-num-title">${escHtml(safeQty(mlSeq(r.returnNo)))}</td>
          <td>${escHtml(formatAppDate(r.date))} <small>${escHtml(formatTime12h(r.time))}</small></td>
          <td>${escHtml(r.user)}</td>
          <td>${escHtml(r.items.length)}</td>
          <td>${escHtml(safeQty(r.totalQty))}</td>
          <td>${money2(r.totalCost)}</td>
          <td>${money2(r.totalSell)}</td>
          <td><button class="btn-yellow mini-btn" onclick="openReturnDetails(${escHtml(safeQty(r.returnNo))})">عرض</button></td>
          <td><button class="btn-yellow mini-btn "  onclick="openReturnEdit(${escHtml(safeQty(r.returnNo))})">${t('thEdit')}</button></td>
        </tr>`).join('') || '<tr><td colspan="9">لا توجد مرتجعات بعد.</td></tr>';
      const tc = activeDocs(salesReturns).reduce((a, r) => a + (Number(r.totalCost) || 0), 0);
      const ts = activeDocs(salesReturns).reduce((a, r) => a + (Number(r.totalSell) || 0), 0);
      const tq = activeDocs(salesReturns).reduce((a, r) => a + (Number(r.totalQty) || 0), 0);
      document.getElementById('retRepCount').textContent = salesReturns.length;
      document.getElementById('retRepQty').textContent = +tq.toFixed(4);
      document.getElementById('retRepCost').textContent = money2(tc);
      document.getElementById('retRepSell').textContent = money2(ts);
    }

    function openReturnDetails(no) {
      if (!requirePermAny(['returns.view','reports.periodReturns'])) return;
      const ret = salesReturns.find(x => x.returnNo === no);
      if (!ret) return;
      SoundFX.view();
      document.getElementById('returnDetailsHeader').textContent = `↩️ تفاصيل المرتجع رقم ${escHtml(safeQty(mlSeq(ret.returnNo)))} (${formatAppDate(ret.date)} ${formatTime12h(ret.time)}) — المستخدم: ${ret.user}`;
      document.getElementById('returnDetailsBody').innerHTML = ret.items.map(it => `
        <tr><td>${escHtml(it.barcode)}</td><td>${itemNameHtml(it.name)}</td><td>${escHtml(getUnitLabel(it.unitType))}</td>
        <td>${money2(it.unitCost)}</td><td>${money2(it.unitPrice)}</td><td>${escHtml(safeQty(it.qty))}</td><td>${money2(it.totalCost)}</td><td>${money2(it.totalSell)}</td></tr>`).join('');
      document.getElementById('returnDetailsTotals').textContent = `مجموع الكميات: ${escHtml(safeQty(ret.totalQty))} | توتال التكلفة: ${money2(ret.totalCost)} | توتال البيع: ${money2(ret.totalSell)}`;
      document.getElementById('returnDetailsPrintBtn').onclick = () => printReturnByNo(no);
      document.getElementById('returnDetailsModal').classList.add('open');
    }
    function closeReturnDetails() { document.getElementById('returnDetailsModal').classList.remove('open'); }

    // ----- تعديل مرتجع -----
    let returnEditNo = null;
    let returnEditLines = [];

    function openReturnEdit(no) {
      if (!requirePerm('returns.edit')) return;
      const ret = salesReturns.find(x => x.returnNo === no);
      if (!ret) return;
      returnEditNo = no;
      returnEditLines = ret.items.map(l => ({ ...l }));
      document.getElementById('returnEditHeader').textContent = `✏️ تعديل المرتجع رقم ${no} (${formatAppDate(ret.date)})`;
      renderReturnEdit();
      document.getElementById('returnEditModal').classList.add('open');
    }
    function closeReturnEdit() { document.getElementById('returnEditModal').classList.remove('open'); returnEditNo = null; }

    function renderReturnEdit() {
      document.getElementById('returnEditBody').innerHTML = returnEditLines.map((l, i) => `
        <tr>
          <td>${escHtml(l.barcode)}</td><td>${escHtml(l.name)}</td><td>${escHtml(getUnitLabel(l.unitType))}</td>
          <td>${money2(l.unitCost)}</td><td>${money2(l.unitPrice)}</td>
          <td><input type="text" inputmode="decimal" class="input-green num-input" style="width:90px;text-align:center;" value="${escHtml(safeQty(l.qty))}" oninput="onReturnEditQty(${i}, this.value)" /></td>
          <td id="reTot_${i}">${money2(l.unitPrice * l.qty)}</td>
          <td><button class="btn-yellow mini-btn "  onclick="removeReturnEditLine(${i})">${t('thDelete')}</button></td>
        </tr>`).join('');
      updateReturnEditTotals();
    }
    function onReturnEditQty(i, v) {
      returnEditLines[i].qty = parseEnFloat(v);
      const c = document.getElementById('reTot_' + i);
      if (c) c.textContent = money2(returnEditLines[i].unitPrice * returnEditLines[i].qty);
      updateReturnEditTotals();
    }
    function removeReturnEditLine(i) {
      if (!requirePermAny(['returns.edit','returns.bulkDelete'])) return; returnEditLines.splice(i, 1); renderReturnEdit(); }
    function updateReturnEditTotals() {
      const q = returnEditLines.reduce((a, l) => a + (Number(l.qty) || 0), 0);
      const c = returnEditLines.reduce((a, l) => a + (Number(l.unitCost) || 0) * (Number(l.qty) || 0), 0);
      const s = returnEditLines.reduce((a, l) => a + (Number(l.unitPrice) || 0) * (Number(l.qty) || 0), 0);
      document.getElementById('returnEditTotals').textContent = `مجموع الكميات: ${+q.toFixed(4)} | توتال التكلفة: ${money2(c)} | توتال البيع: ${money2(s)}`;
    }

    function saveReturnEdit() {
      if (!requirePerm('returns.edit')) return;
      const ret = salesReturns.find(x => x.returnNo === returnEditNo);
      if (!ret || ret.cancelled) return;
      if (!returnEditLines.length) { SoundFX.warn(); showToast('⚠️ لا يمكن حفظ مرتجع بدون أصناف — استخدم زر الحذف لحذف المرتجع كاملاً.'); return; }
      if (returnEditLines.some(l => !(l.qty > 0))) { SoundFX.warn(); showToast('⚠️ الكمية يجب أن تكون أكبر من 0 لكل صنف.'); return; }

      const changes = ret.items.map(old => {
        const nw = returnEditLines.find(l => l.lineId === old.lineId);
        return { line: old, delta: (nw ? nw.qty : 0) - old.qty };
      });
      const plan = planStockChange(changes);
      if (plan.missing.some(m => m.delta > 0)) { SoundFX.warn(); showToast('⚠️ أحد الأصناف لم يعد موجودًا في المخزن، لا يمكن زيادة كميته.'); return; }
      if (plan.short.length) {
        SoundFX.warn();
        showToast(`⚠️ لا يمكن تخفيض الكمية: رصيد (${plan.short[0].rec.name}) الحالي أقل من المطلوب خصمه (${plan.short[0].need}).`);
        return;
      }
      commitStockChange(plan.per);
      ret.items = returnEditLines.map(l => ({ ...l, totalCost: rMoney(l.unitCost * l.qty), totalSell: rMoney(l.unitPrice * l.qty) }));
      ret.totalQty = +ret.items.reduce((a, l) => a + l.qty, 0).toFixed(4);
      ret.totalCost = rMoney(ret.items.reduce((a, l) => a + l.totalCost, 0));
      ret.totalSell = rMoney(ret.items.reduce((a, l) => a + l.totalSell, 0));
      ret.editedAt = localDateStr() + ' ' + localTimeStr();
      saveAllToLocalStorage();
      closeReturnEdit();
      renderReturnsReport();
      if (typeof renderReports === 'function') renderReports();
      renderStorageTable();
      renderLowStockTable();
      SoundFX.save();
      showToast(`✅ تم تعديل المرتجع ${escHtml(safeQty(mlSeq(ret.returnNo)))} وتحديث الأرصدة.`);
    }

    // ----- حذف / مسح -----
    function reverseReturnsStock(list) {
      const changes = [];
      // qa47: مرتجع بيع ملغي لا يُعكس ثانية عند مسحه من العداد
      (list || []).filter(r => !isCancelledDoc(r)).forEach(r => r.items.forEach(l => changes.push({ line: l, delta: -l.qty })));
      return planStockChange(changes);
    }

    async function deleteReturn(no) {
      if (!(window.__bulkCtx ? requirePerm('returns.bulkDelete') : requirePerm('returns.delete'))) return;
      const ret = salesReturns.find(x => x.returnNo === no);
      if (!ret) return;
      if (ret.cancelled) { showToast('⚠️ هذا المرتجع ملغي أصلاً.'); return; }
      const c = window.__bulkCtx ? { ok: true, reverse: true } : await uiConfirm(`هل تريد حذف المرتجع رقم ${no}؟`, {});
      if (!c.ok) return;
      if (true) { // عكس الأثر تلقائي دائماً عند الإلغاء
        const plan = reverseReturnsStock([ret]);
        if (plan.missing.length) {
          const msg = `⚠️ الصنف (${plan.missing[0].line.name || ''}) لم يعد موجوداً في المخزن، فلن يُعكس أثره على الأرصدة. هل تريد حذف المرتجع رغم ذلك؟`;
          const proceed = window.__bulkCtx
            ? (window.__bulkMissingWarned || (window.__bulkMissingWarned = true, (await uiConfirm(msg, { yesLabel: 'نعم، حذف رغم ذلك' })).ok))
            : confirm(msg);
          if (!proceed) return;
        }
        if (plan.short.length) {
          SoundFX.warn();
          showToast(`⚠️ لا يمكن عكس الأرصدة: رصيد (${plan.short[0].rec.name}) الحالي أقل من الكمية المرتجعة (${plan.short[0].need}). عدّل الرصيد أولاً ثم ألغِ.`);
          return;
        }
        commitStockChange(plan.per);
      }
      ret.cancelled = true; ret.cancelledAt = new Date().toISOString();
      saveAllToLocalStorage();
      renderReturnsReport();
      if (typeof renderReports === 'function') renderReports();
      showReportReturnsPeriod(true);
      renderStorageTable();
      renderLowStockTable();
      SoundFX.delete();
      showToast(`🗑️ تم حذف المرتجع ${no}`);
    }

    function openReturnsCounter() {
      if (!requirePerm('returns.counter')) return;
      document.getElementById('retClearFrom').value = '';
      document.getElementById('retClearTo').value = '';
      document.getElementById('retClearReverse').checked = false;
      document.getElementById('retCounterInfo').textContent = `عدد المرتجعات المسجلة: ${salesReturns.length} — رقم المرتجع القادم: ${mlSeq(returnSeqCounter)}`;
      document.getElementById('returnsCounterModal').classList.add('open');
    }
    function closeReturnsCounter() { document.getElementById('returnsCounterModal').classList.remove('open'); }

    async function clearReturnsRun(all) {
      if (!requirePerm('returns.clearCounter')) return;
      let list;
      let label;
      if (all) {
        list = salesReturns.slice();
        label = 'كل المرتجعات';
      } else {
        const f = parseInt(toEnglishDigits(document.getElementById('retClearFrom').value).trim(), 10);
        const t2 = parseInt(toEnglishDigits(document.getElementById('retClearTo').value).trim(), 10);
        if (isNaN(f) && isNaN(t2)) { SoundFX.warn(); showToast('⚠️ اكتب رقم المرتجع (من) و/أو (إلى)، أو استخدم زر مسح الكل.'); return; }
        let a = isNaN(f) ? t2 : f, b = isNaN(t2) ? f : t2;
        if (a > b) { const x = a; a = b; b = x; }
        list = salesReturns.filter(r => mlSeq(r.returnNo) >= a && mlSeq(r.returnNo) <= b);
        label = `المرتجعات من ${a} إلى ${b}`;
      }
      if (!list.length) { SoundFX.warn(); showToast('⚠️ لا توجد مرتجعات مطابقة.'); return; }
      const reverse = document.getElementById('retClearReverse').checked;
      const c = await uiConfirm(`سيتم مسح ${label} (${list.length} مرتجع)${all ? ' وتصفير عداد المرتجعات ليبدأ من 1' : ''}${reverse ? ' مع خصم كمياتها من الأرصدة' : ' (دون تغيير الأرصدة)'}. هل أنت متأكد؟`);
      if (!c.ok) return;
      if (reverse) {
        const plan = reverseReturnsStock(list);
        if (plan.missing.length &&
            !(await uiConfirm(`⚠️ ${plan.missing.length} صنف في المرتجعات لم يعد موجوداً في المخزن، فلن يُعكس أثره على الأرصدة. هل تريد المسح رغم ذلك؟`, { yesLabel: 'نعم، مسح رغم ذلك' })).ok) return;
        if (plan.short.length) {
          SoundFX.warn();
          showToast(`⚠️ لا يمكن عكس الأرصدة: رصيد (${plan.short[0].rec.name}) الحالي أقل من المطلوب خصمه (${plan.short[0].need}).`);
          return;
        }
        commitStockChange(plan.per);
      }
      const ids = new Set(list.map(r => r.returnNo));
      salesReturns = salesReturns.filter(r => !ids.has(r.returnNo));
      if (all) returnSeqCounter = 1;
      saveAllToLocalStorage();
      closeReturnsCounter();
      renderReturnsReport();
      renderStorageTable();
      renderLowStockTable();
      updateReturnBadge();
      SoundFX.delete();
      showToast(`🗑️ تم مسح ${list.length} مرتجع${all ? ' وتصفير العداد إلى 1' : ''}.`);
    }


