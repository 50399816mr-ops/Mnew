// الموردون: فاتورة التوريد وقفل المستند بعد الحفظ.
// وحدة ES منقولة حرفياً من كتلة IIFE مستقلة في index.html الأصلي؛
// تصل إلى حالة النواة عبر جسر window المحدود (انظر shared/bridge.js).
  // ===== فاتورة التوريد وقفل المستند بعد الحفظ =====
  (function () {
    const $ = id => document.getElementById(id);
    const warn = msg => { SoundFX.warn(); showToast(msg); };
    let drafts = [];          // مسودات لم تُحفظ بعد (لا تؤثر على المخزون)
    let supplier = null;      // مورد الفاتورة الحالية
    let savedInv = null;      // الفاتورة المحفوظة المعروضة (تقفل الإدخال)
    let editing = '';
    const entry = () => $('entryScreen');
    const invoiceMode = () => entry().classList.contains('mode-invoice');

    function findSupplier() {
      const code = toEnglishDigits($('entrySupplierCode').value).trim().toLowerCase();
      const name = $('entrySupplierName').value.trim().toLowerCase();
      return suppliers.find(x => code && String(x.code).toLowerCase() === code) ||
        (!code && suppliers.find(x => name && String(x.name).toLowerCase() === name)) || null;
    }
    function fillInvoiceSupplier() {
      if (!supplier) return;
      $('entrySupplierCode').value = supplier.code;
      $('entrySupplierName').value = supplier.name;
    }
    function lines() {
      const out = [];
      drafts.forEach((d, di) => d.rows.forEach((r, ri) => { if (r.qty > 0) out.push({ d, r, key: d.uid + ':' + r.key }); }));
      return out;
    }
    function render() {
      const list = savedInv
        ? savedInv.items.map((x, i) => ({ saved: true, itemNo: x.itemNo, name: x.itemName, unit: x.unitsText, qty: x.qty, cost: x.unitCost, total: x.totalCost, key: 's' + i }))
        : lines().map(l => ({ itemNo: l.d.itemNo, name: l.d.name, unit: getUnitLabel(l.r.key), qty: l.r.qty, cost: l.r.cost, total: l.r.qty * l.r.cost, key: l.key }));
      $('supLinesBody').innerHTML = list.map(x => `
        <tr data-key="${escHtml(x.key)}">
          <td>${x.saved ? '' : '<input type="checkbox" class="sup-sel" />'}</td>
          <td>${escHtml(x.itemNo)}</td><td>${escHtml(x.name)}</td><td>${escHtml(x.unit)}</td>
          <td>${editing === x.key ? `<input type="text" inputmode="decimal" class="input-green num-input sup-qty-edit" value="${escHtml(safeQty(x.qty))}" />` : escHtml(safeQty(x.qty))}</td>
          <td>${safeMoney(x.cost)}</td><td>${safeMoney(x.total)}</td>
          <td>${x.saved ? '-' : `<button type="button" class="btn-yellow mini-btn sup-edit">${editing === x.key ? '✔ موافق' : 'تعديل'}</button>`}</td>
        </tr>`).join('') || '<tr><td colspan="8">لم تتم إضافة أصناف بعد.</td></tr>';
      $('supTotalQty').textContent = safeQty(list.reduce((a, x) => a + Number(x.qty || 0), 0));
      $('supTotalCost').textContent = safeMoney(list.reduce((a, x) => a + Number(x.total || 0), 0));
      $('supInvBadge').textContent = savedInv ? 'محفوظة رقم: ' + savedInv.invoiceNo : 'فاتورة جديدة: ' + supplySeqCounter;
      const sup = savedInv ? { code: savedInv.supplierCode, name: savedInv.supplierName } : supplier;
      $('supInvSupplier').textContent = sup ? 'المورد: ' + sup.name + ' (' + sup.code + ')' : 'لم يُحدد المورد';
      $('supSaveBtn').disabled = !!savedInv;
      $('supDelBtn').disabled = !!savedInv;
      $('supPrintBtn').disabled = !savedInv;
      $('supSelAll').checked = false;
      entry().classList.toggle('ml-locked', !!savedInv && invoiceMode());
    }
    function nextItemNo() {
      const used = new Set(unitRecords.map(r => parseInt(r.itemNo, 10)).concat(drafts.map(d => d.itemNo)));
      let n = 1; while (used.has(n)) n++;
      return n;
    }
    function resetForm() {
      clearEntryForm(true, '__internal');
      $('entryItemNo').value = '';
      fillInvoiceSupplier();
    }
    function addToInvoice() {
      if (savedInv) { warn('⚠️ لا يمكنك إضافة أصناف، اضغط «فاتورة جديدة» أولاً.'); return; }
      const typed = parseInt(toEnglishDigits($('entryItemNo').value), 10);
      const known = unitRecords.filter(r => parseInt(r.itemNo, 10) === typed);
      if (!known.length) { warn('⚠️ صنف غير معرف. عرّفه أولاً في شاشة «تعريف الأصناف».'); return; }
      const sup = findSupplier();
      if (supplier && (!sup || sup.id !== supplier.id)) {
        warn(`⚠️ لا يمكن التوريد من مورد في فاتورة توريد مورد آخر. اختر المورد الصحيح: ${supplier.code} - ${supplier.name}`);
        return;
      }
      if (!sup) { warn('⚠️ اختر المورد (رقمه واسمه) من قائمة الموردين أولاً.'); return; }
      $('entryName').value = known[0].name;
      const d = collectEntryDraft(false);
      if (!d) return;
      const undefinedRow = known.every(k => !k.unitType) ? null : d.rows.find(r => !known.some(k => k.unitType === r.key));
      if (undefinedRow) { warn(`⚠️ الوحدة (${getUnitLabel(undefinedRow.key)}) غير معرفة لهذا الصنف. أضفها في «تعريف الأصناف».`); return; }
      if (!d.rows.some(r => r.qty > 0)) { warn('⚠️ أدخل الكمية المضافة.'); return; }
      const same = drafts.find(x => x.itemNo === d.itemNo);
      if (same && same.name !== d.name) { warn(`⚠️ الرقم ${d.itemNo} مستخدم في هذه الفاتورة للصنف (${same.name}).`); return; }
      const codes = d.rows.flatMap(r => (r.barcodes || []).map(c => c.toLowerCase()));
      const clash = drafts.find(x => x.itemNo !== d.itemNo && x.rows.some(r => (r.barcodes || []).some(c => codes.includes(c.toLowerCase()))));
      if (clash) { warn(`⚠️ الباركود مستخدم في صنف آخر بالفاتورة (${clash.name}).`); return; }
      d.uid = Date.now() + Math.random().toString(36).slice(2, 6);
      d.supplierCode = sup.code; d.supplierName = sup.name;
      drafts.push(d);
      supplier = sup;
      editing = '';
      render();
      resetForm();
      SoundFX.save();
      showToast('✅ أضيف الصنف إلى الفاتورة');
    }
    window.supSaveInvoice = function () {
      if (savedInv) return false;
      if (!requirePerm('entry.save')) return false;
      if (!lines().length) { warn('⚠️ الفاتورة فارغة.'); return false; }
      const sup = suppliers.find(x => x.id === supplier.id);
      if (!sup) { warn('⚠️ مورد الفاتورة لم يعد موجوداً.'); return false; }
      const date = drafts[0].entryDate;
      const items = [];
      drafts.forEach(d => { d.entryDate = date; items.push(...commitEntryDraft(d)); });
      const uniq = f => [...new Set(items.map(f))];
      savedInv = {
        id: 'SINV-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        invoiceNo: ((supplySeqCounter = mlNextNo(supplySeqCounter, supplyInvoices, 'invoiceNo')), supplySeqCounter++),
        supplierId: sup.id, supplierCode: sup.code, supplierName: sup.name,
        date, time: localTimeStr(),
        itemNo: items[0].itemNo,
        itemName: uniq(x => x.itemName).join(' ، '),
        unitsText: uniq(x => x.unitsText).join(' / '),
        qty: +items.reduce((a, x) => a + x.qty, 0).toFixed(4),
        unitCost: items[0].unitCost,
        totalCost: rMoney(items.reduce((a, x) => a + x.totalCost, 0)),
        items
      };
      supplyInvoices.unshift(savedInv);
      sup.lastSupplyDate = date;
      drafts = []; editing = '';
      saveAllToLocalStorage();
      renderStorageTable(); renderLowStockTable(); renderSuppliersTable();
      clearEntryForm(true, '__internal');
      render();
      SoundFX.save();
      showToast('✅ حُفظت الفاتورة وأضيفت للمخزون وحساب المورد');
      return true;
    };
    function startNew() {
      drafts = []; supplier = null; savedInv = null; editing = '';
      render();
      clearEntryForm(true, '__internal');
      if (invoiceMode()) $('entryItemNo').value = '';
    }
    window.supNewInvoice = function () {
      if (!savedInv && lines().length) { $('supNewModal').classList.add('open'); return; }
      startNew();
    };
    const closeAsk = () => $('supNewModal').classList.remove('open');
    $('supNewSave').onclick = () => { closeAsk(); if (window.supSaveInvoice()) startNew(); };
    $('supNewDiscard').onclick = () => { closeAsk(); startNew(); };
    $('supNewCancel').onclick = closeAsk;
    window.supPrintInvoice = () => { if (savedInv) printSingleSupplyInvoice(encodeURIComponent(savedInv.id)); };
    window.supSelectAll = on => document.querySelectorAll('.sup-sel').forEach(c => { const tr = c.closest('tr'); if (!tr || getComputedStyle(tr).display !== 'none') c.checked = on; });
    window.supDeleteSelected = function () {
      if (!requirePerm('supply.deleteLine')) return;
      const keys = [...document.querySelectorAll('.sup-sel:checked')].map(c => c.closest('tr').dataset.key);
      if (!keys.length) { warn('⚠️ حدّد صنفاً واحداً على الأقل.'); return; }
      drafts.forEach(d => {
        const removed = d.rows.filter(r => keys.includes(d.uid + ':' + r.key));
        removed.forEach(r => { r.qty = 0; });
        if (removed.length && !d.rows.some(r => r.qty > 0)) d.drop = true;
      });
      drafts = drafts.filter(d => !d.drop);
      if (!drafts.length) supplier = null;
      render();
    };
    $('supLinesBody').addEventListener('click', e => {
      const btn = e.target.closest('.sup-edit');
      if (!btn) return;
      const key = btn.closest('tr').dataset.key;
      if (editing !== key) { editing = key; render(); document.querySelector('.sup-qty-edit').focus(); return; }
      const v = parseEnFloat(toEnglishDigits(document.querySelector('.sup-qty-edit').value));
      if (!(v > 0)) { warn('⚠️ الكمية يجب أن تكون أكبر من صفر.'); return; }
      const line = lines().find(l => l.key === key);
      if (line) line.r.qty = v;
      editing = '';
      render();
    });

    // ---- التبديل بين «تعريف الأصناف» و«فاتورة التوريد» ----
    function setMode(invoice) {
      entry().classList.toggle('mode-invoice', invoice);
      entry().classList.remove('ml-locked');
      const b = $('saveNewItemBtn');
      b.textContent = invoice ? '➕ إضافة إلى الفاتورة' : 'حفظ';
      ['entryName', 'entrySupplierCode', 'entrySupplierName'].forEach(id => { $(id).readOnly = invoice; });
      $('entryItemNo').readOnly = !invoice;
    }
    const navigate = window.navigateTo;
    window.navigateTo = function (id) {
      if (id === 'entryScreen' && invoiceMode()) { clearEntryForm(true, '__internal'); setMode(false); }
      return navigate.apply(this, arguments);
    };
    window.openSupplyEntry = function () {
      navigate('entryScreen');
      if (!entry().classList.contains('active')) return;
      setMode(true);
      clearEntryForm(true, '__internal');
      $('entryItemNo').value = '';
      fillInvoiceSupplier();
      render();
    };
    function itemSuppliers() {
      const no = parseInt(toEnglishDigits($('entryItemNo').value), 10);
      const recs = unitRecords.filter(r => parseInt(r.itemNo, 10) === no);
      if (!recs.length) return [];
      const out = getGroupSuppliers(recs[0].groupKey).map(x => ({ code: x.code, name: x.name }));
      recs.forEach(r => {
        if ((r.supplierCode || r.supplierName) && !out.some(x => x.code === r.supplierCode && x.name === r.supplierName)) out.push({ code: r.supplierCode || '', name: r.supplierName || '' });
      });
      return out;
    }
    const closeLists = () => document.querySelectorAll('.ml-arrow-list').forEach(e => e.remove());
    ['entrySupplierCode', 'entrySupplierName'].forEach(id => {
      const input = $(id);
      const wrap = document.createElement('span');
      wrap.className = 'ml-arrow-wrap';
      input.replaceWith(wrap);
      const arrow = document.createElement('button');
      arrow.type = 'button'; arrow.className = 'ml-arrow'; arrow.textContent = '▼'; arrow.title = 'موردو الصنف';
      wrap.append(input, arrow);
      arrow.addEventListener('click', e => {
        e.stopPropagation();
        const open = wrap.querySelector('.ml-arrow-list');
        closeLists();
        if (open) return;
        let options = itemSuppliers();
        if (!options.length && !invoiceMode()) options = suppliers.map(x => ({ code: x.code, name: x.name }));
        if (!options.length) { warn('ℹ️ لا يوجد مورد معرف لهذا الصنف.'); return; }
        const list = document.createElement('div');
        list.className = 'ml-arrow-list';
        options.forEach(o => {
          const row = document.createElement('div');
          row.textContent = id === 'entrySupplierCode' ? (o.code || '---') + ' — ' + (o.name || '') : (o.name || '---') + ' — ' + (o.code || '');
          row.onclick = ev => { ev.stopPropagation(); $('entrySupplierCode').value = o.code; $('entrySupplierName').value = o.name; closeLists(); };
          list.appendChild(row);
        });
        wrap.appendChild(list);
      });
    });
    document.addEventListener('click', closeLists);
    const fill = window.fillEntryFromItemNo;
    window.fillEntryFromItemNo = function () {
      const r = fill.apply(this, arguments);
      // مورد الفاتورة الحالية يُختار تلقائياً إن كان من موردي الصنف
      if (invoiceMode() && supplier && itemSuppliers().some(x => String(x.code) === String(supplier.code))) fillInvoiceSupplier();
      return r;
    };
    const chooser = window.openSupplierChooser;
    window.openSupplierChooser = function (auto) { return auto ? undefined : chooser.apply(this, arguments); };
    ['entryItemNo', 'entryBarcodeSearch'].forEach(id => $(id).addEventListener('change', () => {
      if (!invoiceMode() || !$(id).value.trim()) return;
      const no = parseInt(toEnglishDigits($('entryItemNo').value), 10);
      const code = toEnglishDigits($(id).value).trim().toLowerCase();
      const found = id === 'entryItemNo' ? unitRecords.some(u => parseInt(u.itemNo, 10) === no)
        : unitRecords.some(u => recBarcodes(u).some(c => String(c).toLowerCase() === code));
      if (!found) warn('⚠️ صنف غير معرف في شاشة «تعريف الأصناف».');
    }));
    const define = window.saveNewItem;
    window.saveNewItem = function () { return invoiceMode() ? addToInvoice() : define(); };

    // ---- قفل الإدخال بعد حفظ المستند حتى «فاتورة / سند جديد» ----
    const WRITERS = /^(addItem|saveNewItem|saveCompleteInvoice|saveReturnInvoice|saveSupplierReturnInvoice|saveExchangeInvoice|addEntry|removeSelected|addExchange|removeSelectedExchange|clear[A-Za-z]*(Screen|Form)|openSupplierChooser|openExchangeSupplierChooser|openEntryUnitPicker|openExchangeUnitPicker|openEntryDatePicker)/;
    const MESSAGES = {
      entryScreen: '⚠️ لا يمكنك إضافة أصناف، اضغط «فاتورة جديدة» أولاً.',
      saleScreen: '⚠️ اضغط «فاتورة جديدة» أولاً.',
      returnsScreen: '⚠️ اضغط «سند جديد» أولاً.',
      supplierReturnModal: '⚠️ اضغط «سند جديد» أولاً.',
      exchangeScreen: '⚠️ اضغط «سند جديد» أولاً.'
    };
    let lastWarn = 0;
    ['mousedown', 'click', 'keydown', 'beforeinput'].forEach(type => document.addEventListener(type, e => {
      const t = e.target;
      if (!t || !t.closest) return;
      let box = t.closest('.ml-locked');
      // الكتابة بقارئ الباركود بلا تركيز على خلية
      if (!box && type === 'keydown' && t === document.body) box = document.querySelector('.screen-card.active.ml-locked');
      if (!box || t.closest('.ml-free')) return;
      if (type === 'keydown' && (e.key === 'Tab' || e.key === 'Escape')) return;
      const btn = t.closest('button');
      const fn = btn ? (btn.getAttribute('onclick') || '') : '';
      const blocked = t.closest('input, select, textarea, .sale-unit-btn, .sale-unit-dropdown') || (btn && WRITERS.test(fn)) || t === document.body;
      if (!blocked) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (Date.now() - lastWarn > 1200) { lastWarn = Date.now(); warn(MESSAGES[box.id] || MESSAGES.saleScreen); }
    }, true));

    function lockAfterSave(cfg) {
      const orig = window[cfg.fn];
      const body = $(cfg.body), foot = body.closest('table').tFoot, box = $(cfg.box);
      const save = $(cfg.save);
      const fresh = document.createElement('button');
      fresh.type = 'button';
      fresh.className = 'btn-yellow ml-new-btn ml-free';
      fresh.textContent = cfg.label;
      save.parentElement.appendChild(fresh);
      const unlock = () => {
        if (!box.classList.contains('ml-locked')) return;
        box.classList.remove('ml-locked');
        save.disabled = false;
        cfg.render();
      };
      fresh.onclick = unlock;
      window[cfg.fn] = function () {
        if (box.classList.contains('ml-locked')) { warn(MESSAGES[cfg.box]); return; }
        const had = cfg.items().length, html = body.innerHTML, footHtml = foot ? foot.innerHTML : '';
        const done = () => {
          if (!had || cfg.items().length) return;
          body.innerHTML = html;
          if (foot) foot.innerHTML = footHtml;
          box.classList.add('ml-locked');
          save.disabled = true;
          box.dataset.supplier = String(activeSupplierAccountId || '');
        };
        const r = orig.apply(this, arguments);
        if (r && r.then) return r.then(v => { done(); return v; });
        done();
        return r;
      };
      return unlock;
    }
    lockAfterSave({ fn: 'saveCompleteInvoice', box: 'saleScreen', body: 'currentInvoiceTableBody', save: 'saveFullInvoiceBtn', label: '🆕 فاتورة جديدة', items: () => currentInvoiceItems, render: () => { renderCurrentInvoiceTable(); clearSaleScreen(true); } });
    lockAfterSave({ fn: 'saveReturnInvoice', box: 'returnsScreen', body: 'currentReturnTableBody', save: 'saveReturnBtn', label: '🆕 سند جديد', items: () => currentReturnItems, render: () => { renderCurrentReturnTable(); clearReturnScreen(true); } });
    const unlockSupRet = lockAfterSave({ fn: 'saveSupplierReturnInvoice', box: 'supplierReturnModal', body: 'currentSupplierReturnTableBody', save: 'saveSupplierReturnBtn', label: '🆕 سند جديد', items: () => currentSupplierReturnItems, render: () => { renderCurrentSupplierReturnTable(); clearSupplierReturnScreen(true); } });
    lockAfterSave({ fn: 'saveExchangeInvoice', box: 'exchangeScreen', body: 'currentExchangeTableBody', save: 'saveExchangeBtn', label: '🆕 سند جديد', items: () => currentExchangeItems, render: () => { renderCurrentExchangeTable(); clearExchangeForm(true); } });
    const openSupRet = window.openSupplierReturnModal;
    window.openSupplierReturnModal = function () {
      // مورد آخر: لا معنى لعرض سند المورد السابق
      if ($('supplierReturnModal').dataset.supplier !== String(activeSupplierAccountId || '')) unlockSupRet();
      return openSupRet.apply(this, arguments);
    };
    const logout = window.logoutToLogin;
    window.logoutToLogin = function () { startNew(); setMode(false); return logout.apply(this, arguments); };

    // ---- لا تظهر خلايا بيانات الوحدة حتى تُختار الوحدة ----
    const group = id => { const el = $(id); return el && el.closest('.field-group, .supret-total-wrap') || el; };
    const UNIT_CELLS = [
      { has: () => !!$('returnUnitSel').value, ids: ['returnBarcodeVal', 'returnStockVal', 'returnQty', 'returnCostVal', 'returnPriceVal', 'returnPriceSource', 'returnLineTotal'] },
      { has: () => !!$('supRetUnitSel').value, ids: ['supRetFactorVal', 'supRetCostVal', 'supRetQty', 'supRetLineTotal'] },
      { has: () => !['', '---'].includes($('saleUnitFactor').textContent.trim()), ids: ['saleStockVal', 'saleUnitFactor', 'saleDynamicCostVal', 'saleDynamicSellVal', 'saleQty', 'saleCalculatedTotal'] }
    ];
    function syncUnitCells() {
      UNIT_CELLS.forEach(c => {
        const hide = !c.has();
        c.ids.forEach(id => { const g = group(id); if (g) g.classList.toggle('ml-hide-unit', hide); });
      });
    }
    setInterval(syncUnitCells, 200);
    syncUnitCells();
    setMode(false);
  })();
