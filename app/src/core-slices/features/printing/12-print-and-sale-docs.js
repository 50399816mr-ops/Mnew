// الطباعة: اختيار الطابعة A4/كاشير وطباعة البيع
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 11081-11949) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ============================================================
    //  نظام اختيار نوع الطابعة (عادية A4 / كاشير رول 80mm / 58mm)
    // ============================================================
    let _pendingPrintJob = null;

    function setPrintPreviewMode(mode) {
      // qa38: المعاينة بالمقاس نفسه قبل الطباعة، لا A4 دائماً
      var pv = document.getElementById('printPreviewBox');
      if (!pv || !_pendingPrintJob) return;
      var footer = (typeof printedByFooterHtml === 'function' ? printedByFooterHtml() : '');
      if (mode === 'roll80' || mode === 'roll58') {
        // qa43: الحراري قد يكون دالة بنوع الكاشير — تُستدعى كما في الطباعة نفسها
        var thermalHtml = typeof _pendingPrintJob.thermalInnerHtml === 'function'
          ? _pendingPrintJob.thermalInnerHtml(mode === 'roll80' ? 'cashier80' : 'cashier58')
          : (_pendingPrintJob.thermalInnerHtml || '');
        pv.innerHTML = '<div class="thermal-receipt ' + (mode === 'roll80' ? 'roll-80' : 'roll-58') + '">' +
          thermalHtml + footer + '</div>';
      } else {
        // qa45: محتوى A4 بعرضه الحقيقي (820px) داخل حاوية تُصغَّر كزووم
        // متناسب لعرض صندوق المعاينة، فلا تنكسر العناوين/الأرقام/الباركود
        pv.innerHTML = '<div class="a4-preview-outer" style="overflow:hidden;direction:ltr">' +
          '<div class="a4-preview-inner" style="width:820px;transform-origin:top left;direction:rtl">' +
          _pendingPrintJob.normalHtml + footer + '</div></div>';
      }
      // qa43: المعاينة تُقاس وتُصغَّر كالطباعة نفسها فلا تنكسر الأرقام على سطرين
      try { fitPrintTextToCells(pv, mode === 'normal' ? 'a4' : mode); } catch (e) {}
      if (mode === 'normal') {
        const inner = pv.querySelector('.a4-preview-inner');
        const outer = pv.querySelector('.a4-preview-outer');
        if (inner && outer) {
          const avail = Math.max(200, pv.clientWidth - 24);
          // qa60: النافذة ملء الشاشة، فالمحتوى يكبر لعرضها أيضاً لا يبقى صغيراً وسطها
          const sc = Math.min(1.75, avail / 820);
          inner.style.transformOrigin = 'top center';
          inner.style.transform = 'scale(' + sc + ')';
          outer.style.height = Math.ceil(inner.scrollHeight * sc) + 'px';
          outer.dataset.previewScale = String(sc);
        }
      } else {
        // qa60: معاينة الرول تكبر داخل النافذة الكاملة حتى تُقرأ، والطباعة نفسها بمقاس الرول كما هي
        const receipt = pv.querySelector('.thermal-receipt');
        if (receipt && receipt.offsetWidth > 0) {
          const avail = Math.max(200, pv.clientWidth - 24);
          const z = Math.min(mode === 'roll80' ? 2 : 2.6, avail / receipt.offsetWidth);
          if (z > 1) receipt.style.zoom = String(z);
        }
      }
      pv.scrollTop = 0;
    }
    function openPrintChoiceModal(normalHtml, thermalInnerHtml, isMulti = false) {
      // qa45: معاينة الطباعة محروسة بصلاحية طباعة ما (لا استدعاء مباشر بلا صلاحية)
      if (currentUser && !isDefaultMaster(currentUser) && currentUser.role !== 'admin') {
        const anyPrint = Object.keys(PERM_LABELS).some(k =>
          /print/i.test(k) && !/^print\./.test(k) && canDo(k));
        if (!anyPrint) { showPermDenied('sale.print'); return; }
      }
      _pendingPrintJob = { normalHtml, thermalInnerHtml, isMulti };
      document.getElementById('printChoiceModal').classList.add('open');
      setPrintPreviewMode('normal');
    }

    function closePrintChoiceModal() {
      document.getElementById('printChoiceModal').classList.remove('open');
      _pendingPrintJob = null;
    }

    function _injectDynamicPageRule(cssText) {
      let st = document.getElementById('dynamicPrintPageStyle');
      if (!st) {
        st = document.createElement('style');
        st.id = 'dynamicPrintPageStyle';
        document.head.appendChild(st);
      }
      st.textContent = cssText;
    }

    // تجميع مستندات A4 الصغيرة أسفل بعض في الصفحة بفاصل، دون تقسيم مستند،
    // والمستند الكبير (أكثر من نصف الصفحة تقريباً) وحده في صفحته.

    // ملخص إجمالي في نهاية أي طباعة مجمعة (أكثر من مستند): عدد المستندات
    // والسطور ومجموع الكميات وإجمالي التوتال للكل. مستند واحد: بلا ملخص.
    function multiPrintSummaryRows(kind, records) {
      const list = Array.isArray(records) ? records : [];
      if (list.length < 2) return null;
      const num = v => Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0;
      const linesOf = r => Array.isArray(r.items) ? r.items.length : 0;
      const qtyOf = r => Number.isFinite(parseFloat(r.totalQty)) ? parseFloat(r.totalQty)
        : (Array.isArray(r.items) ? r.items.reduce((a, it) => a + num(it.qty), 0) : 0);
      if (kind === 'sales') return [
        ['عدد الفواتير', String(list.length)],
        ['عدد سطور الأصناف', String(list.reduce((a, r) => a + linesOf(r), 0))],
        ['مجموع الكميات', safeQty(list.reduce((a, r) => a + qtyOf(r), 0))],
        ['إجمالي التوتال', safeMoney(list.reduce((a, r) => a + (Number.isFinite(parseFloat(r.totalAmount)) ? parseFloat(r.totalAmount) : (r.items || []).reduce((x, it) => x + num(it.total), 0)), 0))]
      ];
      if (kind === 'disposal') return [
        ['عدد سندات الإتلاف', String(list.length)],
        ['عدد سطور الأصناف', String(list.reduce((a, r) => a + linesOf(r), 0))],
        ['مجموع الكميات', safeQty(list.reduce((a, r) => a + qtyOf(r), 0))],
        ['إجمالي تكلفة الإتلاف', safeMoney(list.reduce((a, r) => a + num(r.totalCost), 0))],
        ['إجمالي بيع الإتلاف', safeMoney(list.reduce((a, r) => a + num(r.totalSell), 0))]
      ];
      if (kind === 'returns') return [
        ['عدد المرتجعات', String(list.length)],
        ['عدد سطور الأصناف', String(list.reduce((a, r) => a + linesOf(r), 0))],
        ['مجموع الكميات', safeQty(list.reduce((a, r) => a + qtyOf(r), 0))],
        ['توتال البيع', safeMoney(list.reduce((a, r) => a + num(r.totalSell), 0))],
        ['توتال التكلفة', safeMoney(list.reduce((a, r) => a + num(r.totalCost), 0))]
      ];
      if (kind === 'payments' || kind === 'allPayments') return [
        ['عدد السندات', String(list.length)],
        ['عدد الموردين', String(new Set(list.map(r => String(r.supplierId))).size)],
        ['إجمالي المدفوعات', safeMoney(list.reduce((a, r) => a + num(r.amount), 0))]
      ];
      if (kind === 'supplierReturns') return [
        ['عدد السندات', String(list.length)],
        ['عدد سطور الأصناف', String(list.reduce((a, r) => a + linesOf(r), 0))],
        ['مجموع الكميات', safeQty(list.reduce((a, r) => a + qtyOf(r), 0))],
        ['إجمالي التكلفة', safeMoney(list.reduce((a, r) => a + num(r.totalCost), 0))]
      ];
      if (kind === 'exchange') return [
        ['عدد السندات', String(list.length)],
        ['عدد سطور الأصناف', String(list.reduce((a, r) => a + linesOf(r), 0))],
        ['توتال الخصم', safeMoney(list.reduce((a, r) => a + num(r.totalDeduct), 0))],
        ['توتال الإضافة', safeMoney(list.reduce((a, r) => a + num(r.totalAdd), 0))],
        ['توتال السندات', safeMoney(list.reduce((a, r) => a + num(r.totalCost), 0))]
      ];
      if (kind === 'supply') return [
        ['عدد الفواتير', String(list.length)],
        ['عدد سطور الأصناف', String(list.reduce((a, r) => a + linesOf(r), 0))],
        ['مجموع الكميات', safeQty(list.reduce((a, r) => a + (Array.isArray(r.items) ? r.items.reduce((x, it) => x + num(it.qty), 0) : num(r.qty)), 0))],
        ['إجمالي التوتال', safeMoney(list.reduce((a, r) => a + num(r.totalCost), 0))]
      ];
      return null;
    }
    function multiPrintSummaryPart(kind, records) {
      const rows = multiPrintSummaryRows(kind, records);
      if (!rows) return null;
      // خلايا منفصلة عن بعضها جميعاً: صف أسماء وصف أعداد أسفله،
      // عمود لكل بند (مبيعات/توريد 4، مرتجعات 5، مدفوعات 3)
      const cellsHtml = (gap, namePad, valPad, nameSize, valSize) => `
        <div class="multi-summary-cells" style="display:grid; grid-template-columns:repeat(${rows.length}, minmax(0,1fr)); gap:${gap}; direction:rtl; width:100%; box-sizing:border-box;">
          ${rows.map(([label]) => `<div class="multi-summary-name" style="border:1.5px solid #000; border-radius:6px; background:#eee; padding:${namePad}; text-align:center; font-weight:bold; font-size:${nameSize}; line-height:1.25; overflow-wrap:anywhere; box-sizing:border-box;">${escHtml(label)}</div>`).join('')}
          ${rows.map(([, v]) => `<div class="multi-summary-value" style="border:1.5px solid #000; border-radius:6px; padding:${valPad}; text-align:center; font-weight:900; font-size:${valSize}; line-height:1.25; overflow-wrap:anywhere; box-sizing:border-box;">${escHtml(v)}</div>`).join('')}
        </div>`;
      const html = `
        <div class="inv-watermark-wrap multi-print-summary" style="${invoiceA4Style(720)}">
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('إجمالي المطبوع', 6)}
          ${cellsHtml('8px', '6px 4px', '7px 4px', '1em', '1.18em')}
          </div>
        </div>`;
      const thermal = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('إجمالي المطبوع', getInvoiceTypeDesign(typeKey))}
        <div class="multi-summary-cells" style="direction:rtl; width:100%;">
          ${rows.map(([label, v]) => `<div style="display:flex; justify-content:space-between; gap:4px; border:1.5px solid #000; border-radius:6px; padding:3px 4px; margin-bottom:3px;"><span class="multi-summary-name" style="font-weight:bold;">${escHtml(label)}</span><span class="multi-summary-value" style="font-weight:900; white-space:nowrap;">${escHtml(v)}</span></div>`).join('')}
        </div>
        <div class="tr-footer">***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      return { html, thermal };
    }
    // يضيف الملخص آخر جزء في الطباعة المجمعة (A4 وكاشير) إن كان أكثر من مستند
    function appendMultiPrintSummary(parts, kind, records) {
      const summary = multiPrintSummaryPart(kind, activeDocs(records));
      if (!summary) return parts;
      // qa38: الملخص يوضح أن المجاميع للفعال فقط وعدد الملغي المطبوع معها
      const cancelledCount = (records || []).filter(r => r && r.cancelled).length;
      if (cancelledCount) {
        const note = `<div style="text-align:center;font-weight:900;color:#dc2626;margin-top:6px">المجاميع أعلاه للسندات الفعالة فقط — وطُبع معها ${cancelledCount} سند ملغي موسوم لا يدخل في المجاميع</div>`;
        summary.html = summary.html.replace(/<\/div>\s*$/, note + '</div>');
        const origThermal = summary.thermal;
        summary.thermal = typeKey => (typeof origThermal === 'function' ? origThermal(typeKey) : origThermal) + note;
      }
      return parts.concat([summary]);
    }
    function joinMultiA4Docs(parts) {
      return parts.map(x => `<div class="inv-doc">${x.html}</div>`).join('<div class="inv-doc-sep"></div>');
    }
    // الجولة 27 (طلب محمد): طباعة أكثر من سند محدد — كل السندات أسفل بعض بمسافة
    // صغيرة بينها في طباعة واحدة، ولا يُقسّم أي سند بين ورقتين (ينتقل كاملاً
    // للورقة التالية إن لم يتسع في الباقي منها؛ انظر layoutMultiA4Docs)
    function printDocsStacked(parts, kind, records, permKey) {
      if (permKey && !requirePerm(permKey)) return;
      if (!parts.length) return;
      parts.forEach((part, i) => { if (records && records[i] && records[i].cancelled && part.html.indexOf('>ملغي<') < 0) part.html = '<div style="text-align:center;color:#dc2626;font-weight:900;font-size:22px;border:3px solid #dc2626;border-radius:8px;padding:2px;margin-bottom:6px">ملغي</div>' + part.html; });
      if (parts.length === 1) { triggerSinglePrint(parts[0].html, parts[0].thermal); return; }
      const all = appendMultiPrintSummary(parts, kind, records);
      const a4 = joinMultiA4Docs(all);
      const thermal = typeKey => all
        .map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
        .join('<div class="tr-page-break"></div>');
      openPrintChoiceModal(a4, thermal, true);
    }
    function layoutMultiA4Docs(printArea) {
      try {
        const docs = [...printArea.querySelectorAll(':scope > .inv-doc')];
        if (docs.length < 2) return;
        const d = getInvoiceTypeDesign('a4');
        const pageHmm = 297 - (Number(d.marginTop) || 0) - (Number(d.marginBottom) || 0);
        const pageWmm = 210 - (Number(d.marginRight) || 0) - (Number(d.marginLeft) || 0);
        const prev = printArea.getAttribute('style') || '';
        printArea.style.cssText = `display:block; position:absolute; left:-10000px; top:0; width:${Math.max(300, pageWmm * 96 / 25.4)}px; visibility:hidden;`;
        const pageH = pageHmm * 96 / 25.4;
        const sepH = 4 * 96 / 25.4 + 2;
        const heights = docs.map(el => el.offsetHeight);
        printArea.setAttribute('style', prev);
        let used = 0;
        docs.forEach((el, i) => {
          const h = heights[i];
          // سند أطول من ورقة كاملة فقط يُسمح بتقسيمه لاستحالة غير ذلك؛
          // ما عدا ذلك يبقى كاملاً على ورقة واحدة مهما كان حجمه
          const large = h > pageH;
          if (large) el.classList.add('inv-doc-large');
          const sep = el.previousElementSibling && el.previousElementSibling.classList.contains('inv-doc-sep') ? el.previousElementSibling : null;
          if (i === 0) { used = h; return; }
          const need = sepH + h;
          if (used + need > pageH) {
            // فاصل يتحول لفاصل صفحات: المستند التالي يبدأ صفحة جديدة
            if (sep) { sep.className = 'inv-page-break'; sep.removeAttribute('style'); }
            used = h;
          } else {
            used += need;
          }
          if (large && i < docs.length - 1) {
            const nextSep = el.nextElementSibling;
            if (nextSep && nextSep.classList.contains('inv-doc-sep')) nextSep.className = 'inv-page-break';
            used = pageH; // يجبر التالي على صفحة جديدة أيضاً
          }
        });
      } catch (e) { /* التجميع تحسين؛ لا يمنع الطباعة أبداً */ }
    }
    function printedByFooterHtml() {
      const who = currentUser ? currentUser.username : '';
      if (!who) return '';
      return `<div class="printed-by" style="text-align:right;direction:rtl;font-size:11px;font-weight:700;color:#000;margin:8px auto 0;padding-top:4px;border-top:1px dashed #000;max-width:720px;box-sizing:border-box;">طُبع بواسطة: ${escHtml(who)}</div>`;
    }
    function executeChosenPrint(mode) {
      if (!requirePerm(mode === 'roll80' ? 'print.roll80' : (mode === 'roll58' ? 'print.roll58' : 'print.a4'))) { closePrintChoiceModal(); return; }
      const job = _pendingPrintJob;
      closePrintChoiceModal();
      if (!job) return;

      SoundFX.print();
      const printArea = document.getElementById('printInvoiceArea');
      const rootEl = document.documentElement;
      rootEl.classList.remove('print-multi', 'print-thermal-80', 'print-thermal-58');
      // الشاشة مكبَّرة/مصغَّرة بـzoom والطباعة بلا تكبير: القياس يتم عند 1
      // وإلا خرج طول ورقة الكاشير أقصر من الفاتورة فانقطعت على ورقتين
      const screenZoom = rootEl.style.getPropertyValue('zoom');
      const screenZoomPriority = rootEl.style.getPropertyPriority('zoom');
      rootEl.style.setProperty('zoom', '1', 'important');

      if (mode === 'roll80' || mode === 'roll58') {
        const is80 = mode === 'roll80';
        const pageWidth = is80 ? '80mm' : '58mm';
        const rollClass = is80 ? 'roll-80' : 'roll-58';
        const typeKey = is80 ? 'cashier80' : 'cashier58';
        rootEl.classList.add(is80 ? 'print-thermal-80' : 'print-thermal-58');
        const thermalInner = typeof job.thermalInnerHtml === 'function'
          ? job.thermalInnerHtml(typeKey) : job.thermalInnerHtml;
        printArea.innerHTML = `<div class="thermal-receipt ${rollClass}" style="${invoiceThermalStyle(typeKey)}">${thermalInner}${printedByFooterHtml()}</div>`;
        // «size: 80mm auto» غير صالحة في CSS فيسقطها Chromium وتخرج الصفحة A4؛
        // نقيس ارتفاع المحتوى الحراري ونحقن طولين صريحين فيخرج كاشير فعلاً.
        try {
          fitPrintTextToCells(printArea, mode);
          const td = getInvoiceTypeDesign(typeKey);
          const capM = v => Math.min(5, Math.max(0, Number(v) || 0));
          // qa65: القياس بعرض المحتوى الفعلي بعد هامشي اليمين واليسار،
          // لا بعرض الرول كاملاً — وإلا زاد الارتفاع عند الطباعة وفاض
          // سطر «طُبع بواسطة» وحده لصفحة ثانية في 58
          const usableMm = Math.max(30, (is80 ? 80 : 58) - capM(td.marginLeft) - capM(td.marginRight));
          const prevStyle = printArea.getAttribute('style') || '';
          printArea.style.cssText = `display:block; position:absolute; left:-10000px; top:0; width:${usableMm}mm; visibility:hidden;`;
          const receipt = printArea.querySelector('.thermal-receipt');
          let hPx = receipt ? receipt.getBoundingClientRect().height : 0;
          // عدة فواتير: كل واحدة تبدأ أول صفحة، فطول الصفحة على قدر أطولها
          const breaks = receipt ? receipt.querySelectorAll('.tr-page-break') : [];
          if (breaks.length) {
            const box = receipt.getBoundingClientRect();
            const edges = [box.top, ...Array.from(breaks, b => b.getBoundingClientRect().top), box.bottom];
            hPx = Math.max(...edges.slice(1).map((y, i) => y - edges[i]));
          }
          printArea.setAttribute('style', prevStyle);
          const hMm = Math.min(297, Math.max(40, Math.ceil(hPx * 25.4 / 96) + capM(td.marginBottom) + 3)); // qa64: طول صفحة ضمن نطاق PDF، والطويل يتقسم صفحات رول
          window.__lastRollHeightMm = hMm;
          _injectDynamicPageRule(`@media print { @page { size: ${pageWidth} ${hMm}mm; margin: ${invoicePageMarginsCss(typeKey)}; } }`);
        } catch (e) {
          _injectDynamicPageRule(`@media print { @page { size: ${pageWidth} 297mm; margin: ${invoicePageMarginsCss(typeKey)}; } }`);
        }
      } else {
        _injectDynamicPageRule(`@media print { @page { size: A4 portrait; margin: ${invoicePageMarginsCss('a4')}; } }`);
        rootEl.classList.add('print-multi'); // A4 دائماً قابل لتعدد الصفحات حتى لا تُقصّ فاتورة مفردة طويلة
        printArea.innerHTML = job.normalHtml + printedByFooterHtml();
      }

      const cleanup = () => {
        rootEl.classList.remove('print-multi', 'print-thermal-80', 'print-thermal-58');
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      fitPrintTextToCells(printArea, mode);
      if (mode !== 'roll80' && mode !== 'roll58') layoutMultiA4Docs(printArea);
      rootEl.style.setProperty('zoom', screenZoom, screenZoomPriority);
      // الطباعة في عارض PDF أو المتصفح كما في تطبيق المواعيد، والرجوع لنافذة الطباعة عند التعذر
      // qa43: كاشير 80/58 بمقاس الرول نفسه ومن أعلى الصفحة (هامش علوي صفر)
      const _rollPayload = (mode === 'roll80' || mode === 'roll58')
        ? { landscape: false, rollWidthMm: mode === 'roll80' ? 80 : 58,
            rollHeightMm: window.__lastRollHeightMm || 297 }
        : { landscape: false };
      setTimeout(async () => {
        if (excelRepository.exportBridge() && excelRepository.exportBridge().openPdf) {
          try {
            const res = await excelRepository.exportBridge().openPdf(_rollPayload);
            if (res && res.ok) { cleanup(); return; }
          } catch (e) {}
        }
        window.print();
      }, 80);
    }

    function triggerSinglePrint(htmlContent, thermalInnerHtml) {
      if (thermalInnerHtml) {
        openPrintChoiceModal(htmlContent, thermalInnerHtml, false);
        return;
      }
      openPrintChoiceModal(htmlContent, htmlContent, false);
    }


    function printLastSavedInvoice() {
      if (!requirePerm('sale.print')) return;
      if (!lastSavedInvoiceId) return;
      printInvoiceByNo(lastSavedInvoiceId);
    }

    function printInvoiceByNo(invoiceNo) {
      if (!requirePerm('sale.print')) return;
      const inv = savedInvoices.find(x => x.invoiceNo === invoiceNo);
      if (!inv) return;
      const parts = buildSalesInvoicePrint(inv);
      triggerSinglePrint(parts.html, parts.thermal);
    }

    function buildSalesInvoicePrint(inv) {
      if (!Array.isArray(inv.items)) inv.items = [];
      // عمود الباركود على يمين الاسم؛ يُخفى فقط لو كل الأصناف بلا باركود توفيراً للمساحة
      const hasBarcode = inv.items.some(it => String(it.barcode || '').trim());
      const bcSpecA4 = hasBarcode ? [{ header: 'الباركود', get: it => it.barcode, min: 7, max: 16 }] : [];
      const bcSpecTh = hasBarcode ? [{ header: 'الباركود', get: it => it.barcode, min: 10, max: 24 }] : [];
      const html = `
        <div class="inv-watermark-wrap" style="${invoiceA4Style(720)}">
          ${cancelledPrintBanner(inv)}
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('فاتورة مبيعات', 6)}
          <div style="display:flex; justify-content:space-between; margin-bottom: 10px; font-weight:bold; border-bottom:1px solid #000; padding-bottom:6px;">
            <span>رقم الفاتورة: ${escHtml(safeQty(mlSeq(inv.invoiceNo)))}</span>
            <span>التاريخ: ${escHtml(formatAppDate(inv.date))} ${escHtml(formatTime12h(inv.time))}</span>
            <span>المستخدم: ${escHtml(inv.cashier)}</span>
          </div>
          <table class="inv-print-table" style="width:100%; border-collapse:collapse; text-align:center; margin-bottom:12px;">
            ${colgroupHtml(inv.items, [
              ...bcSpecA4,
              { header: 'اسم الصنف', name: true },
              { header: 'الوحدة', get: it => getUnitLabel(it.unitType), min: 7, max: 15 },
              { header: 'الكمية', get: it => it.qty, min: 6, max: 11 },
              { header: 'السعر', get: it => safeMoney(it.unitPrice), min: 7, max: 14 },
              { header: 'المجموع', get: it => safeMoney(it.total), min: 9, max: 18 }
            ], { tableEm: 46, nameMin: 32, nameMax: 34 })}
            <thead>
              <tr style="background:#eee;">
                ${hasBarcode ? '<th style="border:1px solid #000; padding:5px;">الباركود</th>' : ''}
                <th style="border:1px solid #000; padding:5px; text-align:right;">اسم الصنف</th>
                <th style="border:1px solid #000; padding:5px;">الوحدة</th>
                <th style="border:1px solid #000; padding:5px;">الكمية</th>
                <th style="border:1px solid #000; padding:5px;">السعر</th>
                <th style="border:1px solid #000; padding:5px;">المجموع</th>
              </tr>
            </thead>
            <tbody>
              ${inv.items.map(it => `
                <tr>
                  ${hasBarcode ? `<td class="inv-barcode" style="border:1px solid #000; padding:5px;">${escHtml(it.barcode)}</td>` : ''}
                  <td style="border:1px solid #000; padding:5px; text-align:right;">${itemNameHtml(it.name)}</td>
                  <td style="border:1px solid #000; padding:5px;">${escHtml(getUnitLabel(it.unitType))}</td>
                  <td style="border:1px solid #000; padding:5px;">${escHtml(safeQty(it.qty))}</td>
                  <td style="border:1px solid #000; padding:5px;">${safeMoney(it.unitPrice)}</td>
                  <td style="border:1px solid #000; padding:5px;">${safeMoney(it.total)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div style="display:flex; justify-content:space-between; font-size:1.05rem; font-weight:900; border-top:2px solid #000; padding-top:6px;">
            <span>مجموع الكميات: ${escHtml(safeQty(inv.totalQty))}</span>
            <span>إجمالي الفاتورة: ${safeMoney(inv.totalAmount)}</span>
          </div>
          </div>
        </div>
      `;
      const thermalHtml = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('فاتورة مبيعات', getInvoiceTypeDesign(typeKey))}
        ${inv.cancelled ? '<div style="text-align:center;color:#dc2626;font-weight:900;font-size:20px;border:2px solid #dc2626;border-radius:6px;padding:2px;margin:4px 0">ملغي</div>' : ''}
        <div class="tr-meta">
          <div class="tr-meta-row"><span>رقم الفاتورة:</span><span>${escHtml(safeQty(mlSeq(inv.invoiceNo)))}</span></div>
          <div class="tr-meta-row"><span>التاريخ:</span><span>${escHtml(formatAppDate(inv.date))} ${escHtml(formatTime12h(inv.time))}</span></div>
          <div class="tr-meta-row"><span>الكاشير:</span><span>${escHtml(inv.cashier)}</span></div>
        </div>
        <table class="tr-table">
          ${colgroupHtml(inv.items, [
            ...bcSpecTh,
            { header: 'الصنف', name: true },
            { header: 'الوحدة', get: it => getUnitLabel(it.unitType), min: 11, max: 20 },
            { header: 'كمية', get: it => it.qty, min: 9, max: 15 },
            { header: 'سعر', get: it => safeMoney(it.unitPrice), min: 10, max: 18 },
            { header: 'إجمالي', get: it => safeMoney(it.total), min: 13, max: 24 }
          ], { tableEm: typeKey === 'cashier58' ? 18.5 : 24, nameMin: typeKey === 'cashier58' ? 28 : 32, nameMax: typeKey === 'cashier58' ? 36 : 40 })}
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
            ${inv.items.map(it => `
              <tr>
                ${hasBarcode ? `<td class="tr-barcode">${escHtml(it.barcode)}</td>` : ''}
                <td class="tr-name">${itemNameHtml(it.name)}</td>
                <td class="tr-unit">${escHtml(getUnitLabel(it.unitType))}</td>
                <td>${escHtml(safeQty(it.qty))}</td>
                <td>${safeMoney(it.unitPrice)}</td>
                <td>${safeMoney(it.total)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="tr-totals">
          <div class="tr-total-row"><span>عدد الأصناف:</span><span>${escHtml(inv.items.length)}</span></div>
          <div class="tr-total-row"><span>مجموع الكميات:</span><span>${escHtml(safeQty(inv.totalQty))}</span></div>
          <div class="tr-total-row tr-grand"><span>الإجمالي المطلوب:</span><span>${safeMoney(inv.totalAmount)}</span></div>
        </div>
        <div class="tr-footer">شكراً لتعاملكم معنا<br>***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      return { html, thermal: thermalHtml };
    }

    function openSalesLogModal() {
      if (!requirePermAny(['sale.salesLog','reports.openSalesLog'])) return;
      SoundFX.view();
      renderSalesLogModal();
      document.getElementById('salesLogModal').classList.add('open');
    }

    function closeSalesLogModal() {
      document.getElementById('salesLogModal').classList.remove('open');
    }

    function renderSalesLogModal() {
      const admin = isMasterAdmin();
      const tbody = document.getElementById('salesLogTableBody');
      tbody.innerHTML = savedInvoices.map(inv => `
        <tr data-report-kind="sales" data-report-id="${escHtml(inv.invoiceNo)}">
          <td class="invoice-num-title">${escHtml(safeQty(mlSeq(inv.invoiceNo)))}</td>
          <td>${formatAppDate(inv.date)}</td>
          <td>${escHtml(inv.items.length)}</td>
          <td>${escHtml(safeQty(inv.totalQty))}</td>
          <td>${safeMoney(inv.totalAmount)}</td>
          <td><button class="btn-yellow mini-btn" onclick="openInvoiceDetails(${escHtml(safeQty(inv.invoiceNo))})">${t('thOpen')}</button></td>
        </tr>
      `).join('') || '<tr><td colspan="6">لا توجد فواتير بيع.</td></tr>';

      const today = getTodayDate();
      const currentMonth = today.slice(0, 7);
      const currentYear = today.slice(0, 4);

      const dailySum = savedInvoices.filter(s => !s.cancelled && s.date === today).reduce((acc, s) => acc + (Number(s.totalAmount) || 0), 0);
      const monthlySum = savedInvoices.filter(s => !s.cancelled && String(s.date).startsWith(currentMonth)).reduce((acc, s) => acc + (Number(s.totalAmount) || 0), 0);
      const yearlySum = savedInvoices.filter(s => !s.cancelled && String(s.date).startsWith(currentYear)).reduce((acc, s) => acc + (Number(s.totalAmount) || 0), 0);

      document.getElementById('dailySalesTotal').textContent = safeMoney(dailySum);
      document.getElementById('monthlySalesTotal').textContent = safeMoney(monthlySum);
      document.getElementById('yearlySalesTotal').textContent = safeMoney(yearlySum);
    }

    function openInvoiceDetails(invoiceNo) {
      if (!requirePermAny(['sale.viewInvoice','reports.periodSales'])) return;
      const inv = savedInvoices.find(x => x.invoiceNo === invoiceNo);
      if (!inv) return;
      SoundFX.view();
      document.getElementById('invoiceDetailsHeader').textContent = `🧾 تفاصيل الفاتورة رقم ${escHtml(safeQty(mlSeq(inv.invoiceNo)))} (${formatAppDate(inv.date)}${inv.time ? ' ' + formatTime12h(inv.time) : ''})`;
      document.getElementById('invoiceDetailsBody').innerHTML = inv.items.map(it => `
        <tr>
          <td>${escHtml(it.barcode)}</td>
          <td>${itemNameHtml(it.name)}</td>
          <td><span class="unit-badge invoice-unit-badge">${escHtml(getUnitLabel(it.unitType))}</span>${it.conversion ? `<div style="font-size:11px;opacity:.8;">↪ فتح: ${escHtml(it.conversion)}</div>` : ''}</td>
          <td>${safeMoney(it.unitPrice)}</td>
          <td>${escHtml(safeQty(it.qty))}</td>
          <td>${safeMoney(it.total)}</td>
        </tr>
      `).join('');
      document.getElementById('modalPrintInvoiceBtn').onclick = () => printInvoiceByNo(invoiceNo);
      document.getElementById('invoiceDetailsModal').classList.add('open');
    }

    function closeInvoiceDetailsModal() {
      document.getElementById('invoiceDetailsModal').classList.remove('open');
    }

    async function deleteSavedInvoice(invoiceNo) {
      if (!(window.__bulkCtx ? requirePerm('sale.bulkDelete') : requirePerm('sale.delete'))) return;
      const inv = savedInvoices.find(x => x.invoiceNo === invoiceNo);
      if (!inv) return;
      if (inv.cancelled) { showToast('⚠️ هذه الفاتورة ملغية أصلاً.'); return; }
      const c = window.__bulkCtx ? { ok: true, reverse: true }
        : await uiConfirm(`هل تريد حذف الفاتورة رقم ${invoiceNo} من سجل البيع؟`, {});
      if (!c.ok) return;
      if (true) { // عكس الأثر تلقائي دائماً عند الإلغاء
        const plan = planReverseDocs([inv], l => -l.qty);
        if (!(await confirmReversePlan(plan, 'الفاتورة'))) return;
      }
      inv.cancelled = true; inv.cancelledAt = new Date().toISOString();
      saveAllToLocalStorage();
      renderSalesLogModal();
      if (typeof renderReports === 'function') renderReports();
      showReportSalesPeriod(true);
      renderStorageTable();
      renderLowStockTable();
      SoundFX.delete();
      showToast(`🗑️ تم حذف الفاتورة ${invoiceNo}`);
    }

    function resetQueryDisplayCells() {
      const box = document.getElementById('queryUnitsBox');
      if (box) { box.className = 'q-units-box'; box.innerHTML = '<div class="q-empty">---</div>'; }
      const mv0 = document.getElementById('queryMarginVal'); if (mv0) mv0.textContent = '---';
      document.getElementById('queryStockQty').textContent = '0';
      document.getElementById('queryItemSuppliers').textContent = '---';
    }


    function getItemSuppliersSummary(groupKey, itemNo, itemName) {
      const seen = new Set();
      const labels = [];

      unitRecords
        .filter(r => String(r.groupKey) === String(groupKey) || parseInt(r.itemNo, 10) === parseInt(itemNo, 10))
        .forEach(r => {
          const code = (r.supplierCode || '').trim();
          const name = (r.supplierName || '').trim();
          if (code || name) {
            const key = `${code}|${name}`;
            if (!seen.has(key)) {
              seen.add(key);
              labels.push(`${code ? `[${code}] ` : ''}${name}`);
            }
          }
        });

      unitRecords
        .filter(r => String(r.groupKey) === String(groupKey) || parseInt(r.itemNo, 10) === parseInt(itemNo, 10))
        .forEach(r => (r.supCosts || []).forEach(sc => {
          const code = (sc.code || '').trim();
          const name = (sc.name || '').trim();
          if (!code && !name) return;
          const key = `${code}|${name}`;
          if (!seen.has(key)) { seen.add(key); labels.push(`${code ? `[${code}] ` : ''}${name}`); }
        }));

      supplyInvoices
        .filter(inv =>
          (itemNo && parseInt(inv.itemNo, 10) === parseInt(itemNo, 10)) ||
          (itemName && inv.itemName && inv.itemName.trim().toLowerCase() === itemName.trim().toLowerCase())
        )
        .forEach(inv => {
          const code = (inv.supplierCode || '').trim();
          const name = (inv.supplierName || '').trim();
          if (code || name) {
            const key = `${code}|${name}`;
            if (!seen.has(key)) {
              seen.add(key);
              labels.push(`${code ? `[${code}] ` : ''}${name}`);
            }
          }
        });

      return labels.length > 0 ? labels.join(' — ') : '---';
    }

    function queryInventory(byType) {
      if (!canDo('main.query')) return;
      const bVal = toEnglishDigits(document.getElementById('queryBarcode').value).trim();
      const noVal = toEnglishDigits(document.getElementById('queryItemNo').value).trim();
      const nVal = toEnglishDigits(document.getElementById('queryName').value).trim();

      if (byType === 'barcode') {
        document.getElementById('queryItemNo').value = '';
        document.getElementById('queryName').value = '';
        resetQueryDisplayCells();
        if (!bVal) return;

        const exactBarcodeMatch = findRecByBarcode(bVal);
        if (!exactBarcodeMatch) return;

        document.getElementById('queryItemNo').value = String(exactBarcodeMatch.itemNo);
        document.getElementById('queryName').value = exactBarcodeMatch.name;
        renderFoundQueryDetails(exactBarcodeMatch);
        return;
      }

      if (byType === 'itemNo') {
        document.getElementById('queryBarcode').value = '';
        document.getElementById('queryName').value = '';
        resetQueryDisplayCells();
        if (!noVal) return;

        const parsedNo = parseInt(noVal, 10);
        if (isNaN(parsedNo) || String(parsedNo) !== noVal) return;

        const exactNoMatch = unitRecords.find(r => parseInt(r.itemNo, 10) === parsedNo);
        if (!exactNoMatch) return;

        document.getElementById('queryBarcode').value = exactNoMatch.barcode;
        document.getElementById('queryName').value = exactNoMatch.name;
        renderFoundQueryDetails(exactNoMatch);
        return;
      }

      if (byType === 'name') {
        document.getElementById('queryBarcode').value = '';
        document.getElementById('queryItemNo').value = '';
        resetQueryDisplayCells();
        if (!nVal) return;

        const nameMatch = unitRecords.find(r => advancedWildcardMatch(r.name, nVal));
        if (!nameMatch) return;

        document.getElementById('queryBarcode').value = nameMatch.barcode;
        document.getElementById('queryItemNo').value = String(nameMatch.itemNo);
        renderFoundQueryDetails(nameMatch);
      }
    }

    function renderFoundQueryDetails(found) {
      const recs = getGroupRecords(found.groupKey);
      const n = recs.length;
      const dense = n <= 3 ? 0 : (n === 4 ? 1 : (n === 5 ? 2 : 3));
      const box = document.getElementById('queryUnitsBox');
      box.className = 'q-units-box dense-' + dense;

      const head = `<div class="q-unit-row q-head">
        <div class="q-cell">الباركود</div><div class="q-cell">الوحدة</div><div class="q-cell">الشد</div><div class="q-cell">التكلفة</div><div class="q-cell">البيع</div></div>`;
      const rows = recs.map(r => {
        const cDer = isDerivedPrice(r, 'cost', recs), sDer = isDerivedPrice(r, 'sell', recs);
        const cost = getUnitCostFromRecord(r, recs), sell = getUnitSellFromRecord(r, recs);
        return `<div class="q-unit-row">
          <div class="q-cell q-barcode ${r.id === found.id ? 'q-found' : ''}" title="${escHtml(r.barcode)}">${escHtml(r.barcode)}</div>
          <div class="q-cell">${escHtml(getUnitLabel(r.unitType))}</div>
          <div class="q-cell">${parseFloat(r.packFactor) || 1}</div>
          <div class="q-cell ${cDer ? 'derived' : ''}" ${cDer ? 'title="محسوب تلقائيًا من الوحدة الأكبر"' : ''}>${safeMoney(cost)}${cDer ? '*' : ''}</div>
          <div class="q-cell ${sDer ? 'derived' : ''}" ${sDer ? 'title="محسوب تلقائيًا من الوحدة الأكبر"' : ''}>${safeMoney(sell)}${sDer ? '*' : ''}</div>
        </div>`;
      }).join('');
      box.innerHTML = head + rows;
      const mv = document.getElementById('queryMarginVal');
      const gm = groupMarginPct(recs);
      if (mv) mv.textContent = gm === null ? '---' : fmtMarginField(gm) + '%';

      document.getElementById('queryStockQty').textContent = recs.map(r => `${getUnitLabel(r.unitType)}: ${escHtml(safeQty(r.qty))}`).join(' | ');
      document.getElementById('queryItemSuppliers').textContent = getItemSuppliersSummary(found.groupKey, found.itemNo, found.name);
    }


    function clearQueryFields() {
      if (!requirePerm('main.clear')) return;
      document.getElementById('queryBarcode').value = '';
      document.getElementById('queryItemNo').value = '';
      document.getElementById('queryName').value = '';
      resetQueryDisplayCells();
      document.getElementById('queryBarcode').focus();
    }

    function groupRecordsMap() {
      const m = new Map();
      unitRecords.forEach(r => {
        const k = String(r.groupKey || `ITEM-${escHtml(safeQty(r.itemNo))}`);
        if (!m.has(k)) m.set(k, []);
        m.get(k).push(r);
      });
      m.forEach(list => list.sort(unitSortFn));
      return m;
    }

    function updateStorageTotalsImmediate() {
      let totalCost = 0;
      let totalSell = 0;
      const gm = groupRecordsMap();

      unitRecords.forEach(r => {
        const q = parseFloat(r.qty) || 0;
        const recs = gm.get(String(r.groupKey || `ITEM-${escHtml(safeQty(r.itemNo))}`));
        totalCost += q * getUnitCostFromRecord(r, recs);
        totalSell += q * getUnitSellFromRecord(r, recs);
      });

      document.getElementById('storageTotalCost').textContent = safeMoney(totalCost);
      document.getElementById('storageTotalSell').textContent = safeMoney(totalSell);
    }

    function getMergedItemsList() {
      const gm = groupRecordsMap();
      const out = [];
      gm.forEach((recs, gKey) => {
        const first = recs[0];
        const allSuppliers = getItemAllSuppliers(gKey, recs);
        const entry = {
          groupKey: gKey,
          itemNo: parseInt(first.itemNo, 10) || 0,
          name: first.name,
          suppliers: allSuppliers,
          supplierCode: allSuppliers.length ? allSuppliers[0].code : '',
          supplierName: allSuppliers.length ? allSuppliers[0].name : '',
          lastIn: '-',
          lastSale: '-',
          marginPct: groupMarginPct(recs),
          units: []
        };
        recs.forEach(r => {
          entry.name = r.name || entry.name;
          if (r.lastIn && r.lastIn !== '-' && (entry.lastIn === '-' || r.lastIn > entry.lastIn)) entry.lastIn = r.lastIn;
          if (r.lastSale && r.lastSale !== '-' && (entry.lastSale === '-' || r.lastSale > entry.lastSale)) entry.lastSale = r.lastSale;
          entry.units.push({
            rec: r,
            key: r.unitType,
            label: getUnitLabel(r.unitType),
            barcode: r.barcode || '',
            barcodes: recBarcodes(r),
            factor: parseFloat(r.packFactor) || 1,
            qty: +(parseFloat(r.qty) || 0).toFixed(4),
            rawCost: parseFloat(r.cost) || 0,
            rawSell: parseFloat(r.sell) || 0,
            cost: getUnitCostFromRecord(r, recs),
            sell: getUnitSellFromRecord(r, recs),
            costDerived: isDerivedPrice(r, 'cost', recs),
            sellDerived: isDerivedPrice(r, 'sell', recs)
          });
        });
        out.push(entry);
      });
      return out.sort((a, b) => a.itemNo - b.itemNo);
    }

    function priceCellHtml(v, derived) {
      const txt = safeMoney(v || 0);
      return derived ? `<span class="derived-price" title="سعر محسوب تلقائيًا من الوحدة الأكبر حسب الشد">${txt}*</span>` : txt;
    }

    function unitMarginText(cost, sell) {
      const c = parseFloat(cost), s = parseFloat(sell);
      if (!(c > 0) || !(s > 0)) return '-';
      return (((s / c) - 1) * 100).toFixed(2).replace(/\.?0+$/, '') + '%';
    }

    function barcodeCellHtml(barcodes) {
      const list = cleanBarcodeList(barcodes || []);
      if (!list.length) return '-';
      if (list.length === 1) return escHtml(list[0]);
      const popId = 'bcPop_' + Math.random().toString(36).slice(2, 9);
      return `<span class="barcode-multi-wrap"><span class="barcode-first">${escHtml(list[0])}</span><button type="button" class="barcode-multi-arrow" title="عرض كل باركودات الوحدة" onclick="toggleBarcodePop(event, '${popId}')">▼</button><span id="${popId}" class="barcode-multi-pop" style="display:none;">${list.map(c => `<div>${escHtml(c)}</div>`).join('')}</span></span>`;
    }
    function toggleBarcodePop(event, popId) {
      if (!requirePerm('storage.barcodeList')) return;
      if (event) event.stopPropagation();
      const pop = document.getElementById(popId);
      if (!pop) return;
      const show = pop.style.display === 'none';
      document.querySelectorAll('.barcode-multi-pop').forEach(el => { el.style.display = 'none'; });
      pop.style.display = show ? 'block' : 'none';
    }
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.barcode-multi-wrap')) {
        document.querySelectorAll('.barcode-multi-pop').forEach(el => { el.style.display = 'none'; });
      }
    });
    function buildStorageRowHtml(item, admin) {
      // صف لكل وحدة: الوحدة والشد خليتان منفصلتان، وبيانات الصنف وهامش الربح
      // مرة واحدة للصنف كله بخلايا مدمجة rowspan لا أمام كل وحدة.
      const n = Math.max(1, item.units.length);
      const marginTxt = (item.marginPct === null || item.marginPct === undefined)
        ? '-' : fmtMarginField(item.marginPct) + '%';
      return item.units.map((u, idx) => {
        const first = idx === 0;
        const span = first && n > 1 ? ` rowspan="${n}"` : '';
        const itemCellsBefore = first ? `
          <td${span}><span class="item-num-badge">${escHtml(safeQty(item.itemNo))}</span></td>
          <td${span}>${escHtml(item.name)}</td>
          <td${span}>${(item.suppliers && item.suppliers.length) ? item.suppliers.map(x => `<span class="sup-stack-line">${escHtml(x.code) || '-'}</span>`).join('') : '-'}</td>
          <td${span}>${(item.suppliers && item.suppliers.length) ? item.suppliers.map(x => `<span class="sup-stack-line">${escHtml(x.name) || '-'}</span>`).join('') : '-'}</td>` : '';
        const itemCellsAfter = first ? `
          <td${span}>${formatAppDate(item.lastIn)}</td>
          <td${span}>${formatAppDate(item.lastSale)}</td>` : '';
        const itemCellsEnd = first ? `
          <td${span}>${escHtml(marginTxt)}</td>
          <td${span}><button class="btn-yellow mini-btn "  onclick="openEditModal('${encArg(item.groupKey)}')">${t('thEdit')}</button></td>
          <td${span}><button class="btn-yellow mini-btn "  onclick="deleteMergedItem('${encArg(item.groupKey)}', ${escHtml(safeQty(item.itemNo))})">${t('thDelete')}</button></td>` : '';
        return `
        <tr>
          ${itemCellsBefore}
          <td>${escHtml(u.label)}</td>
          <td>${escHtml(safeQty(u.factor))}</td>
          <td>${barcodeCellHtml(u.barcodes && u.barcodes.length ? u.barcodes : [u.barcode])}</td>
          <td><span class="plain-qty-num">${u.qty}</span></td>
          ${itemCellsAfter}
          <td>${priceCellHtml(u.cost, u.costDerived)}</td>
          <td>${priceCellHtml(u.sell, u.sellDerived)}</td>
          ${itemCellsEnd}
        </tr>`;
      }).join('');
    }

    function renderStorageTable() {
      updateStorageTotalsImmediate();
      const tbody = document.getElementById('storageTableBody');
      if (!tbody) return;

      const sItemNo = toEnglishDigits(document.getElementById('storageSearchItemNo').value).trim();
      const sBarcode = toEnglishDigits(document.getElementById('storageSearchBarcode').value).trim();
      const sName = toEnglishDigits(document.getElementById('storageSearchName').value).trim();
      const admin = isMasterAdmin();

      const merged = getMergedItemsList().filter(item => {
        const matchNo = !sItemNo || String(item.itemNo) === sItemNo;
        const allCodes = item.units.flatMap(u => (u.barcodes && u.barcodes.length ? u.barcodes : [u.barcode])).join(' ');
        const matchCode = !sBarcode || advancedWildcardMatch(allCodes, sBarcode);
        const matchName = !sName || advancedWildcardMatch(item.name, sName);
        return matchNo && matchCode && matchName;
      });

      tbody.innerHTML = merged.slice(0, 200).map(item => buildStorageRowHtml(item, admin)).join('') + (merged.length > 200 ? '<tr><td colspan="12">يُعرض أول 200 صنف من ' + merged.length + ' — ضيّق البحث</td></tr>' : '');
      // الجولة الثامنة: جدول التخزين يعرض 10 أصناف والباقي بشريط التمرير
      const wrap = document.getElementById('storageTableWrap');
      if (wrap) {
        if (merged.length > 10) {
          const rows = [...tbody.rows];
          const headH = wrap.querySelector('thead') ? wrap.querySelector('thead').offsetHeight : 0;
          let rowIdx = 0, itemsH = 0;
          for (let n = 0; n < 10 && n < merged.length; n++) {
            const unitRows = Math.max(1, (merged[n].units || []).length);
            for (let u = 0; u < unitRows && rowIdx < rows.length; u++, rowIdx++) itemsH += rows[rowIdx].offsetHeight;
          }
          if (headH > 0 && itemsH > 0) wrap.style.maxHeight = (headH + itemsH + 4) + 'px';
          else wrap.style.maxHeight = '';
        } else {
          wrap.style.maxHeight = 'none';
        }
      }
    }


    function openLowStockModal() {
      if (!requirePerm('main.lowStock')) return;
      SoundFX.view();
      renderLowStockTable();
      document.getElementById('lowStockModal').classList.add('open');
      document.getElementById('lowStockThresholdInput').focus();
    }

    function closeLowStockModal() {
      document.getElementById('lowStockModal').classList.remove('open');
    }

    function renderLowStockTable() {
      const tbody = document.getElementById('lowStockTableBody');
      const inputEl = document.getElementById('lowStockThresholdInput');
      if (!tbody || !inputEl) return;

      const raw = toEnglishDigits(inputEl.value).trim();
      if (raw === '') {
        tbody.innerHTML = '';
        return;
      }

      const threshold = parseEnFloat(raw);
      const admin = isMasterAdmin();

      const filtered = getMergedItemsList().filter(item => {
        const summary = getGroupStockSummary(item.groupKey);
        const totalUnits = summary.totalInUnits;
        if (threshold === 0) {
          return totalUnits === 0;
        }
        return totalUnits < threshold;
      });

      tbody.innerHTML = filtered.slice(0, 200).map(item => buildStorageRowHtml(item, admin)).join('');
    }
