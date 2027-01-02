// المخزون والموردون: تعديل الصنف وحسابات الموردين واستيرادهم
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 11950-13377) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ===== نافذة تعديل الصنف: وحدات ديناميكية (أي عدد وأي نوع) =====
    let editRows = [];

    function syncEditRowsFromDom() {
      editRows.forEach((r, n) => {
        const g = id => document.getElementById(id + n);
        if (!g('editBar_')) return;
        r.barcode = g('editBar_').value;
        r.barcodes = cleanBarcodeList([r.barcode].concat(
          [...document.querySelectorAll('.edit-extra-barcode-' + n)].map(el => el.value)));
        r.cost = g('editCost_').value;
        r.sell = g('editSell_').value;
        r.factor = g('editFac_').value;
        r.qty = g('editQty_').value;
      });
    }

    function addEditExtraBarcode(n) {
      if (!requirePerm('storage.editAddBarcode')) return;
      const box = document.getElementById('editExtraBarcodes_' + n);
      if (!box) return;
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'input-green extra-barcode-input edit-extra-barcode-' + n;
      inp.placeholder = 'باركود إضافي للوحدة';
      box.appendChild(inp);
      inp.focus();
    }
    function renderEditRows() {
      const box = document.getElementById('editUnitsBox');
      box.innerHTML = editRows.map((r, n) => {
        const nm = escHtml(getUnitLabel(r.key));
        return `<div class="unit-row-grid entry-unit-row">
          <div class="unit-sel-col"><input type="checkbox" id="editSel_${n}" class="unit-sel" title="تحديد الوحدة" /></div>
          <div class="field-group"><label class="field-label">باركود ${nm}</label>
            <button type="button" class="btn-yellow mini-btn add-barcode-btn" onclick="addEditExtraBarcode(${n})">إضافة باركود</button>
            <input type="text" id="editBar_${n}" class="input-green" value="${escHtml(r.barcode)}" />
            <div id="editExtraBarcodes_${n}">${(r.barcodes || []).slice(1).map(c => `<input type="text" class="input-green extra-barcode-input edit-extra-barcode-${n}" value="${escHtml(c)}" placeholder="باركود إضافي للوحدة" />`).join('')}</div></div>
          <div class="field-group"><label class="field-label">الوحدة</label>
            <input type="text" class="input-green unit-pick-input" value="${nm}" readonly tabindex="-1" /></div>
          <div class="field-group"><label class="field-label">تكلفة ${nm}</label>
            <input type="text" inputmode="decimal" id="editCost_${n}" class="input-green num-input" value="${escHtml(r.cost)}" oninput="onEditRowPriceInput(${n}, 'cost')" /></div>
          <div class="field-group"><label class="field-label">بيع ${nm}</label>
            <input type="text" inputmode="decimal" id="editSell_${n}" class="input-green num-input" value="${escHtml(r.sell)}" oninput="onEditRowPriceInput(${n}, 'sell')" /></div>
          <div class="field-group"><label class="field-label">شد ${nm}</label>
            <input type="text" inputmode="decimal" id="editFac_${n}" class="input-green num-input" value="${escHtml(r.factor)}" ${r.key === 'unit' ? 'readonly' : ''} oninput="onEditRowPriceInput(${n}, 'factor')" /></div>
          <div class="field-group"><label class="field-label">كمية ${nm}</label>
            <input type="text" inputmode="decimal" id="editQty_${n}" class="input-green num-input" value="${escHtml(r.qty)}" /></div>
          <div class="field-group"><label class="field-label">&nbsp;</label>
            <button type="button" class="btn-yellow mini-btn " style="padding:9px;"  onclick="editRemoveRow(${n})">🗑️ حذف الوحدة</button></div>
        </div>`;
      }).join('') || '<div class="q-empty">لا توجد وحدات — أضف وحدة.</div>';
      applyEditMarginLockUI();
      // Enter ينقل للخلية التالية داخل النافذة
      const ids = [];
      editRows.forEach((r, n) => ['editBar_', 'editFac_', 'editCost_', 'editSell_', 'editQty_'].forEach(p => ids.push(p + n)));
      ids.forEach((id, k) => {
        const el = document.getElementById(id);
        if (!el || el.readOnly) return;
        el.classList.add(k === ids.length - 1 ? 'enter-submit' : 'enter-next');
        if (k === ids.length - 1) el.setAttribute('data-action', 'saveEditedItem');
        else el.setAttribute('data-next', ids[k + 1]);
      });
    }

    let editPricingAnchorKey = '';
    let editLastMarginPct = null;
    function editMarginLocked() { const c = document.getElementById('editMarginLock'); return !!(c && c.checked); }
    function applyEditMarginLockUI() {
      const locked = editMarginLocked();
      const m = document.getElementById('editMarginPct');
      if (m) m.disabled = !locked;
      editRows.forEach((r, n) => { const s = document.getElementById('editSell_' + n); if (s) s.readOnly = locked; });
    }
    function onEditMarginLockToggle() {
      if (!requirePerm('storage.editMargin')) return;
      const m = document.getElementById('editMarginPct');
      if (editMarginLocked()) {
        if (editLastMarginPct !== null) m.value = fmtMarginField(editLastMarginPct);
        applyEditMarginLockUI();
        if (toEnglishDigits(m.value).trim() !== '') onEditMarginInput();
        else if (m) m.focus();
      } else {
        const curRaw = toEnglishDigits(m.value).trim();
        if (curRaw !== '' && Number.isFinite(parseEnFloat(curRaw))) editLastMarginPct = parseEnFloat(curRaw);
        m.value = '';
        applyEditMarginLockUI();
      }
    }
    function initEditMargin(recs) {
      const el = document.getElementById('editMarginPct');
      const chk = document.getElementById('editMarginLock');
      if (!el) return;
      editPricingAnchorKey = '';
      editLastMarginPct = recs ? groupLastMarginPct(recs) : null;
      const locked = recs ? groupMarginLocked(recs) : false;
      if (chk) chk.checked = locked;
      el.value = (locked && editLastMarginPct !== null) ? fmtMarginField(editLastMarginPct) : '';
      applyEditMarginLockUI();
    }
    function editRowFactor(n) {
      if (editRows[n] && editRows[n].key === 'unit') return 1;
      const el = document.getElementById('editFac_' + n);
      const f = el ? parseEnFloat(el.value) : 0;
      return f > 0 ? f : 0;
    }
    // تعديل أي وحدة يعيد تسعير باقي الوحدات: قيمة الحبة من الوحدة المعدّلة ÷ شدها
    function syncEditPricing(anchorIdx) {
      const n = anchorIdx;
      if (!editRows[n]) return;
      const f = editRowFactor(n);
      if (!(f > 0)) return;
      const costEl = document.getElementById('editCost_' + n);
      const sellEl = document.getElementById('editSell_' + n);
      if (!costEl || !sellEl) return;
      const raw = editMarginLocked() ? toEnglishDigits(document.getElementById('editMarginPct').value).trim() : '';
      const piece = unifiedPieceValues(parseEnFloat(costEl.value), f,
        raw === '' ? null : parseEnFloat(raw), parseEnFloat(sellEl.value), 0);
      if (!(piece.pieceCost > 0) && !(piece.pieceSell > 0)) return;
      editPricingAnchorKey = editRows[n].key;
      if (raw !== '' && piece.pieceCost > 0) sellEl.value = fmtMoneyField(piece.pieceSell * f);
      editRows.forEach((r, k) => {
        if (k === n) return;
        const fk = editRowFactor(k);
        if (!(fk > 0)) return;
        const c = document.getElementById('editCost_' + k), v = document.getElementById('editSell_' + k);
        if (c && piece.pieceCost > 0) c.value = fmtMoneyField(piece.pieceCost * fk);
        if (v && piece.pieceSell > 0) v.value = fmtMoneyField(piece.pieceSell * fk);
      });
      syncEditRowsFromDom();
    }
    function onEditRowPriceInput(n, field) {
      const row = editRows[n];
      if (field === 'factor' && row && row._autoPiece) {
        // شد الوحدة الجديدة: أسعارها من الموجود بالشد ما لم يغيّرها المستخدم
        const f = editRowFactor(n);
        if (f > 0) {
          const c = document.getElementById('editCost_' + n), v = document.getElementById('editSell_' + n);
          if (c && row._autoPiece.pieceCost > 0) c.value = fmtMoneyField(row._autoPiece.pieceCost * f);
          if (v && row._autoPiece.pieceSell > 0) v.value = fmtMoneyField(row._autoPiece.pieceSell * f);
          syncEditRowsFromDom();
        }
        return;
      }
      if (row && (field === 'cost' || field === 'sell')) delete row._autoPiece;
      // بيع يدوي (غير معلّم) لا يكتب في الهامش ولا يغيّر آخر نسبة؛ ينتشر بالشد فقط.
      syncEditPricing(n);
    }
    function onEditMarginInput() {
      if (!requirePerm('storage.editMargin')) return;
      const raw = editMarginLocked() ? toEnglishDigits(document.getElementById('editMarginPct').value).trim() : '';
      if (raw !== '' && Number.isFinite(parseEnFloat(raw))) editLastMarginPct = parseEnFloat(raw);
      if (raw === '') return;
      let anchor = editRows.findIndex(r => r.key === editPricingAnchorKey
        && parseEnFloat((document.getElementById('editCost_' + editRows.indexOf(r)) || {}).value) > 0);
      if (anchor < 0) {
        let bestF = Infinity;
        editRows.forEach((r, n) => {
          const c = document.getElementById('editCost_' + n);
          const f = editRowFactor(n);
          if (c && parseEnFloat(c.value) > 0 && f > 0 && f < bestF) { bestF = f; anchor = n; }
        });
      }
      if (anchor >= 0) syncEditPricing(anchor);
    }

    async function editRemoveSelected() {
      if (!requirePerm('storage.editDeleteUnit')) return;
      syncEditRowsFromDom();
      const sel = [];
      editRows.forEach((r, n) => { const c = document.getElementById('editSel_' + n); if (c && c.checked) sel.push(n); });
      if (!sel.length) { SoundFX.warn(); showToast('⚠️ حدّد وحدة أولاً ثم اضغط حذف المحدد.'); return; }
      const lost = sel.reduce((a, n) => a + (parseEnFloat(editRows[n].qty) || 0), 0);
      const c = await uiConfirm(`حذف ${sel.length} وحدة من الصنف؟` + (lost > 0 ? ` سيُفقد رصيدها (${lost}) عند حفظ التعديلات.` : ''));
      if (!c.ok) return;
      editRows = editRows.filter((r, n) => !sel.includes(n));
      renderEditRows();
    }

    function editAddUnitRow() {
      if (!requirePerm('storage.editAddUnit')) return;
      syncEditRowsFromDom();
      openUnitPicker({
        exclude: editRows.map(r => r.key),
        onPick: key => {
          const factor = DEFAULT_UNIT_FACTORS[key] ? String(DEFAULT_UNIT_FACTORS[key]) : (key === 'unit' ? '1' : '');
          const rawM = editMarginLocked() ? toEnglishDigits(document.getElementById('editMarginPct').value).trim() : '';
          const piece = autoNewUnitPiece(
            editRows.map(r => ({ cost: parseEnFloat(r.cost), sell: parseEnFloat(r.sell), factor: parseEnFloat(r.factor) })),
            rawM === '' ? null : parseEnFloat(rawM));
          const f = parseEnFloat(factor);
          editRows.push({ key, id: null, barcode: '',
            cost: piece && f > 0 && piece.pieceCost > 0 ? fmtMoneyField(piece.pieceCost * f) : '',
            sell: piece && f > 0 && piece.pieceSell > 0 ? fmtMoneyField(piece.pieceSell * f) : '',
            factor, qty: '0', lastIn: '', lastSale: '-', supCosts: [],
            _autoPiece: piece || undefined });
          renderEditRows();
        }
      });
    }

    async function editRemoveRow(n) {
      if (!requirePerm('storage.editDeleteUnit')) return;
      syncEditRowsFromDom();
      const r = editRows[n];
      if (!r) return;
      const q = parseEnFloat(r.qty);
      const msg = q > 0
        ? `حذف الوحدة (${getUnitLabel(r.key)}) من الصنف؟ سيُفقد رصيدها (${q}) عند حفظ التعديلات.`
        : `حذف الوحدة (${getUnitLabel(r.key)}) من الصنف؟`;
      const c = await uiConfirm(msg);
      if (!c.ok) return;
      editRows.splice(n, 1);
      renderEditRows();
    }

    function openEditModal(groupKey) {
      if (!requirePerm('storage.editItem')) return;
      groupKey = decId(groupKey);
      const recs = getGroupRecords(groupKey);
      if (!recs.length) return;
      const merged = getMergedItemsList().find(x => x.groupKey === groupKey);

      document.getElementById('editOriginalGroupKey').value = groupKey;
      document.getElementById('editItemNo').value = String(merged ? merged.itemNo : recs[0].itemNo);
      document.getElementById('editSupplierCode').value = merged ? merged.supplierCode : '';
      document.getElementById('editSupplierName').value = merged ? merged.supplierName : '';
      document.getElementById('editName').value = merged ? merged.name : recs[0].name;

      editRows = recs.map(r => ({
        key: r.unitType, id: r.id, barcode: r.barcode || '', barcodes: recBarcodes(r),
        cost: fmtMoneyField(r.cost), sell: fmtMoneyField(r.sell),
        factor: String(parseFloat(r.packFactor) || 1), qty: String(+(parseFloat(r.qty) || 0).toFixed(4))
      }));
      renderEditRows();
      initEditMargin(recs);
      hideAllSupplierSuggestions();
      document.getElementById('editModal').classList.add('open');
    }

    function closeEditModal() {
      hideAllSupplierSuggestions();
      document.getElementById('editModal').classList.remove('open');
    }

    function saveEditedItem() {
      if (!requirePerm('storage.editSave')) return;
      syncEditRowsFromDom();
      const groupKey = document.getElementById('editOriginalGroupKey').value;
      const existingGroup = unitRecords.filter(r => r.groupKey === groupKey);
      if (existingGroup.length === 0) return;

      const itemNo = parseInt(existingGroup[0].itemNo, 10) || 1;
      const supplierCode = toEnglishDigits(document.getElementById('editSupplierCode').value).trim();
      const supplierName = toEnglishDigits(document.getElementById('editSupplierName').value).trim();
      const name = toEnglishDigits(document.getElementById('editName').value).trim();

      if (!name) { SoundFX.warn(); showToast('⚠️ اسم الصنف مطلوب!'); return; }
      if (!editRows.length) { SoundFX.warn(); showToast('⚠️ يجب أن يحتوي الصنف على وحدة واحدة على الأقل (أو احذف الصنف من الجدول).'); return; }

      const rows = editRows.map(r => ({
        key: r.key,
        barcode: toEnglishDigits(r.barcode).trim(),
        barcodes: cleanBarcodeList(r.barcodes && r.barcodes.length ? r.barcodes : [r.barcode]),
        cost: parseEnFloat(r.cost), sell: parseEnFloat(r.sell),
        qty: parseEnFloat(r.qty), factor: parseEnFloat(r.factor)
      }));
      if (rows.some(r => r.qty < 0 || r.cost < 0 || r.sell < 0)) { SoundFX.warn(); showToast('⚠️ لا يمكن إدخال قيم سالبة.'); return; }

      for (const r of rows) {
        if (r.key === 'unit') r.factor = 1;
        if (!(r.factor > 0)) {
          if (rows.length === 1) r.factor = 1;
          else { SoundFX.warn(); showToast(`⚠️ حدد "الشد" للوحدة (${getUnitLabel(r.key)}).`); return; }
        }
        const prev = existingGroup.find(x => x.unitType === r.key);
        if (!r.barcodes.length) r.barcodes = prev ? recBarcodes(prev) : [`${itemNo}-${r.key.toUpperCase()}`];
        r.barcode = r.barcodes[0] || '';
      }

      const finalMap = {};
      rows.forEach(r => { finalMap[r.key] = r.barcodes; });
      const clashMsg = findBarcodeConflict(itemNo, finalMap);
      if (clashMsg) { SoundFX.warn(); showToast('⚠️ ' + clashMsg); return; }

      unitRecords = unitRecords.filter(r => r.groupKey !== groupKey);
      const today = getTodayDate();
      rows.forEach(r => {
        const prev = existingGroup.find(x => x.unitType === r.key);
        const rec = {
          id: prev ? prev.id : `${itemNo}-${r.key}-${Date.now()}`,
          itemNo, groupKey, unitType: r.key, barcode: r.barcode, barcodes: r.barcodes.slice(), name,
          qty: r.qty, packFactor: r.factor,
          lastIn: prev ? prev.lastIn : today,
          lastSale: prev ? prev.lastSale : '-',
          supplierCode, supplierName,
          cost: r.cost, sell: r.sell,
          supCosts: prev && Array.isArray(prev.supCosts) ? prev.supCosts : []
        };
        if (prev && prev.preUnifiedPricing) rec.preUnifiedPricing = prev.preUnifiedPricing;
        if (prev && prev.preRound6Merge) rec.preRound6Merge = prev.preRound6Merge;
        if (prev && Number.isFinite(parseFloat(prev.marginPct))) rec.marginPct = parseFloat(prev.marginPct);
        if (prev && Number.isFinite(parseFloat(prev.lastMarginPct))) rec.lastMarginPct = parseFloat(prev.lastMarginPct);
        if (prev && typeof prev.marginLocked === 'boolean') rec.marginLocked = prev.marginLocked;
        unitRecords.push(rec);
      });
      // هامش موحّد لكل وحدات الصنف لنفس المورد: المرساة الوحدة المعدّلة أخيراً وإلا الأصغر شداً
      const costRows = rows.filter(r => r.cost > 0);
      const sellRows = rows.filter(r => r.sell > 0);
      const anchorRow = costRows.find(r => r.key === editPricingAnchorKey)
        || costRows.slice().sort((a, b) => a.factor - b.factor)[0]
        || sellRows.find(r => r.key === editPricingAnchorKey)
        || sellRows.slice().sort((a, b) => a.factor - b.factor)[0]
        || null;
      if (anchorRow) {
        const marginRaw = editMarginLocked() ? toEnglishDigits(document.getElementById('editMarginPct').value).trim() : '';
        const prevByFactor = existingGroup.slice().sort((a, b) => pricingFactor(a) - pricingFactor(b));
        const prevSell = prevByFactor.find(r => (parseFloat(r.sell) || 0) > 0);
        const prevCost = prevByFactor.find(r => (parseFloat(r.cost) || 0) > 0);
        unifyGroupPricing(unitRecords.filter(r => r.groupKey === groupKey), {
          anchorCost: anchorRow.cost, anchorFactor: anchorRow.factor, anchorSell: anchorRow.sell,
          marginPct: marginRaw === '' ? null : parseEnFloat(marginRaw),
          keepPieceCost: prevCost ? (parseFloat(prevCost.cost) || 0) / pricingFactor(prevCost) : 0,
          keepPieceSell: prevSell ? (parseFloat(prevSell.sell) || 0) / pricingFactor(prevSell) : 0,
          supplier: (supplierCode || supplierName) ? { code: supplierCode, name: supplierName } : null,
          date: today
        });
      }

      let _editLastPct = editLastMarginPct !== null ? editLastMarginPct : groupLastMarginPct(existingGroup);
      if (!editMarginLocked() && anchorRow && anchorRow.cost > 0 && anchorRow.sell > 0)
        _editLastPct = deriveMarginPct(anchorRow.cost, anchorRow.sell);
      stampMarginState(unitRecords.filter(r => r.groupKey === groupKey),
        editMarginLocked(), _editLastPct);
      saveAllToLocalStorage();
      closeEditModal();
      renderStorageTable();
      renderLowStockTable();
      SoundFX.save();
      showToast(t('toastItemUpdatedAuto'));
    }


    function activeDocsUsingItem(groupKey, itemNo) {
      const lists = [['فاتورة توريد', supplyInvoices], ['فاتورة بيع', savedInvoices],
        ['مرتجع مورد', supplierReturns], ['مرتجع بيع', salesReturns], ['سند تبديل', exchangeDocs], ['سند إتلاف', disposalDocs]];
      const hits = [];
      lists.forEach(([label, list]) => (list || []).forEach(d => {
        if (d && !d.cancelled && (d.items || []).some(l => (groupKey && l.groupKey === groupKey) || String(l.itemNo) === String(itemNo)))
          hits.push(label);
      }));
      return hits;
    }
    function deleteMergedItem(groupKey, itemNo) {
      if (!requirePermAny(['storage.deleteItem','storage.bulkDelete','storage.lowStockBulkDelete'])) return;
      groupKey = decId(groupKey);
      const usedIn = activeDocsUsingItem(groupKey, itemNo);
      if (usedIn.length) {
        SoundFX.warn();
        showToast(`⚠️ لا يمكن حذف الصنف ${itemNo} لأنه مستخدم في ${usedIn.length} سند فعّال (${[...new Set(usedIn)].join('، ')}). ألغِ تلك السندات أولاً حتى يبقى عكس أثرها ممكناً.`);
        return;
      }
      if (!confirm(`حذف الصنف رقم ${itemNo} وجميع وحداته؟`)) return;
      unitRecords = unitRecords.filter(r => r.groupKey !== groupKey);
      if (itemNo > 0 && !deletedItemNumbers.includes(itemNo)) {
        deletedItemNumbers.push(itemNo);
      }
      saveAllToLocalStorage();
      renderStorageTable();
      renderLowStockTable();
      SoundFX.delete();
      showToast(`🗑️ تم حذف الصنف ${itemNo} ويمكن إعادة استخدام رقمه في شاشة تعريف الأصناف.`);
    }

    function formatNextReceiptSerial() {
      // العدّاد هو المرجع: تصفيره يعني أن رقم الإثبات التالي 1 فعلاً
      return String(receiptSeqCounter);
    }

    async function resetReceiptCounter() {
      if (!requirePerm('supplier.resetReceiptCounter')) return;
      if (counterResetBlocked(supplierPayments, 'سندات الدفع')) return;
      const c = await uiConfirm('تصفير عداد أرقام إثبات الدفع؟ سيبدأ رقم الإثبات التالي من 1.' + counterResetDuplicateWarning(supplierPayments, 'سندات الدفع'), { yesLabel: 'نعم، تصفير' });
      if (!c.ok) return;
      receiptSeqCounter = 1;
      saveAllToLocalStorage();
      updateReceiptPreviewBadge();
      SoundFX.delete();
      showToast('🔄 تم تصفير عداد أرقام إثبات الدفع، والرقم التالي 1.');
    }


    function updateReceiptPreviewBadge() {
      const el = document.getElementById('payDueProofDisplay');
      if (el) {
        el.textContent = formatNextReceiptSerial();
      }
    }

    function getSupplierFinancials(supplierId) {
      if (typeof _dbMode !== 'undefined' && _dbMode) return dbSupplierFinancials(supplierId);
      // حساب المورد من مستنداته فقط: توريد + تبديل (إضافة − خصم) − مرتجع − مدفوعات
      const supplyDue = supplyInvoices
        .filter(inv => String(inv.supplierId) === String(supplierId) && !inv.cancelled)
        .reduce((sum, inv) => sum + (parseFloat(inv.totalCost) || 0), 0);
      const exchangeDue = (typeof exchangeDocs !== 'undefined' ? exchangeDocs : [])
        .reduce((sum, doc) => sum + exchangeDocSupplierNet(doc, supplierId), 0);
      const due = supplyDue + exchangeDue;
      const paid = supplierPayments
        .filter(p => String(p.supplierId) === String(supplierId) && !p.cancelled)
        .reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
      const returnsTotal = (typeof supplierReturns !== 'undefined' ? supplierReturns : [])
        .filter(r => String(r.supplierId) === String(supplierId) && !r.cancelled)
        .reduce((sum, r) => sum + (parseFloat(r.totalCost) || 0), 0);
      return {
        due: rMoney(due), supplyDue: rMoney(supplyDue), exchangeDue: rMoney(exchangeDue),
        paid: rMoney(paid), returnsTotal: rMoney(returnsTotal),
        remaining: rMoney(due - returnsTotal - paid),
        remainingAfterPayments: rMoney(due - paid),
        remainingAfterReturns: rMoney(due - returnsTotal),
        remainingAfterBoth: rMoney(due - returnsTotal - paid)
      };
    }

    // رقم المورد التلقائي: أصغر رقم موجب خالٍ — تُملأ الفراغات الوسطى أولاً
    // (حذف مورد من الوسط) ثم يكمل التسلسل من بعد آخر رقم. مثال: 1،2،4،5
    // بعد حذف 2 تأخذ الإضافة التالية 2 ثم التي بعدها 6.
    function nextSupplierCode(list) {
      const codes = (list || suppliers).map(x => toEnglishDigits(x && x.code).trim());
      const used = new Set(codes.map(c => /^\d+$/.test(c) ? parseInt(c, 10) : NaN).filter(n => n > 0));
      let n = 1; while (used.has(n)) n++;
      const padded = codes.filter(c => /^0\d+$/.test(c));
      const width = padded.length ? Math.max(...padded.map(c => c.length)) : 0;
      return width ? String(n).padStart(width, '0') : String(n);
    }
    function openAddSupplierModal() {
      if (!requirePerm('suppliers.add')) return;
      document.getElementById('newSupplierCode').value = nextSupplierCode();
      document.getElementById('newSupplierName').value = '';
      document.getElementById('newSupplierPhone').value = '';
      document.getElementById('addSupplierModal').classList.add('open');
      document.getElementById('newSupplierName').focus();
    }

    function closeAddSupplierModal() {
      document.getElementById('addSupplierModal').classList.remove('open');
    }

    function addSupplierRecord() {
      if (!requirePerm('suppliers.add')) return;
      const code = nextSupplierCode(); // يُحسب لحظة الحفظ حتى لا يتكرر مع إضافة متزامنة
      document.getElementById('newSupplierCode').value = code;
      const name = toEnglishDigits(document.getElementById('newSupplierName').value).trim();
      const phone = toEnglishDigits(document.getElementById('newSupplierPhone').value).trim();

      if (!code || !name) {
        SoundFX.warn();
        showToast('⚠️ يرجى إدخال اسم المورد!');
        return;
      }
      if (suppliers.some(s => s.code.toLowerCase() === code.toLowerCase())) {
        SoundFX.warn();
        showToast('⚠️ رقم المورد موجود مسبقاً!');
        return;
      }
      if (suppliers.some(s => (s.name || '').trim().toLowerCase() === name.toLowerCase())) {
        SoundFX.warn();
        showToast('⚠️ اسم المورد موجود مسبقاً، اختر اسماً مختلفاً حتى لا يختلط الحسابان.');
        document.getElementById('newSupplierName').focus();
        return;
      }

      suppliers.push({
        id: 'SUP-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        code,
        name,
        phone,
        lastSupplyDate: '-'
      });

      saveAllToLocalStorage();
      closeAddSupplierModal();
      renderSuppliersTable();
      SoundFX.save();
      showToast(`✅ تم إضافة المورد: ${name}`);
    }

    // ===== qa43: إضافة موردين من Excel أو PDF (الزر الذي تدل عليه رسالة الاستيراد) =====
    // qa45: حالة إيقاف بأي صياغة شائعة، وتطبيع كود/اسم للمقارنة فقط
    function isSuspendedStatus(v) {
      return /(موقوف|إيقاف|ايقاف|متوقف|غير\s*فعال|ملغي|محذوف|suspend|inactive|disabled)/i
        .test(String(v ?? '').trim()) || String(v ?? '').trim() === '0';
    }
    function supplierCodeKey(code) {
      const t = toEnglishDigits(String(code ?? '')).trim().toLowerCase();
      return /^\d+$/.test(t) ? String(parseInt(t, 10)) : t;
    }
    function supplierNameKey(name) {
      return String(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
    }
    function triggerSuppliersImport() {
      if (!requirePerm('suppliers.add')) return;
      document.getElementById('importSuppliersInput').click();
    }
    function suppliersFromRows2d(rows2d) {
      const codeHeads = ['رقم المورد', 'كود المورد', 'SupplierCode', 'SupplierNumber', 'SUP_CODE', 'رقم الشركة'];
      const nameHeads = ['اسم المورد', 'اسم الشركة', 'SupplierName', 'CompanyName', 'SUP_NAME', 'المورد'];
      const phoneHeads = ['رقم الهاتف', 'الهاتف', 'phone', 'Phone'];
      const statusHeads = ['الحالة', 'حالة المورد', 'Status', 'status'];
      const norm = v => toEnglishDigits(String(v == null ? '' : v)).trim();
      let headIdx = -1, ci = -1, ni = -1, pi = -1, si = -1;
      for (let r = 0; r < Math.min(rows2d.length, 10); r++) {
        const cells = (rows2d[r] || []).map(norm);
        const c = cells.findIndex(x => codeHeads.includes(x));
        const n = cells.findIndex(x => nameHeads.includes(x));
        if (c >= 0 && n >= 0) {
          headIdx = r; ci = c; ni = n;
          pi = cells.findIndex(x => phoneHeads.includes(x));
          si = cells.findIndex(x => statusHeads.includes(x));
          break;
        }
      }
      const out = [];
      if (headIdx >= 0) {
        for (let r = headIdx + 1; r < rows2d.length; r++) {
          const row = rows2d[r] || [];
          const code = norm(row[ci]), name = norm(row[ni]);
          if (!code || !name) continue;
          out.push({ code, name, phone: pi >= 0 ? norm(row[pi]) : '', status: si >= 0 ? norm(row[si]) : '' });
        }
        return out;
      }
      // بلا ترويسات: صفوف «رقم، اسم» فقط — وعمود حالة ثالث لا يصبح هاتفاً
      rows2d.forEach(row => {
        const cells = (row || []).map(norm).filter(Boolean);
        if (cells.length >= 2 && /^\d{1,12}$/.test(cells[0]) && !/^\d+$/.test(cells[1])) {
          const rest = cells.slice(2);
          const status = rest.find(c => isSuspendedStatus(c) || /^(فعال|نشط|active)$/i.test(c)) || '';
          const phone = rest.find(c => c !== status) || '';
          out.push({ code: cells[0], name: cells[1], phone, status });
        }
      });
      return out;
    }
    async function importSuppliersList(incoming, sourceLabel) {
      let skippedSuspended = 0;
      const clean = (incoming || []).filter(x => {
        if (!(x && String(x.code || '').trim() && String(x.name || '').trim())) return false;
        if (isSuspendedStatus(x.status) || isSuspendedStatus(x.phone) ||
            /(موقوف|suspend)/i.test(String(x.name))) { skippedSuspended++; return false; }
        return true;
      }).map(x => ({ code: toEnglishDigits(String(x.code)).trim(),
        name: String(x.name).trim().replace(/\s+/g, ' '),
        phone: toEnglishDigits(String(x.phone || '')).trim() }));
      if (!clean.length) {
        SoundFX.warn();
        showToast('⚠️ لم أجد موردين صالحين في الملف (يلزم عمودا رقم المورد واسم المورد)، ولم يُغيَّر شيء.');
        return;
      }
      const seenCode = new Set(suppliers.map(x => supplierCodeKey(x.code)));
      const seenName = new Set(suppliers.map(x => supplierNameKey(x.name)));
      const fresh = [];
      let dup = 0;
      clean.forEach(x => {
        if (seenCode.has(supplierCodeKey(x.code)) || seenName.has(supplierNameKey(x.name))) { dup++; return; }
        seenCode.add(supplierCodeKey(x.code)); seenName.add(supplierNameKey(x.name));
        fresh.push(x);
      });
      const c = await uiConfirm(
        `استيراد موردين من ${sourceLabel}: في الملف ${clean.length} مورد صالح` +
        (skippedSuspended ? ` (واستُبعد ${skippedSuspended} موقوف)` : '') +
        `، سيُضاف ${fresh.length} جديد بأرقامهم كما هي، ويُتخطى ${dup} مكرر برقمه أو اسمه، دون حذف أي بيانات حالية. هل تريد المتابعة؟`,
        { yesLabel: 'نعم، إضافة الموردين', noLabel: 'إلغاء' });
      if (!c.ok) { showToast('أُلغي استيراد الموردين ولم يُغيَّر شيء.'); return; }
      const _snapSup = suppliers.slice();
      fresh.forEach((x, i) => suppliers.push({
        id: 'SUP-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '-' + i,
        code: x.code, name: x.name, phone: x.phone, lastSupplyDate: '-'
      }));
      if (!saveAllToLocalStorage()) {
        suppliers = _snapSup; // qa45: فشل الحفظ = تراجع كامل لا حالة حية معلّقة
        renderSuppliersTable();
        showToast('⛔ فشل حفظ استيراد الموردين، فتُراجع عنه ولم يتغير شيء.');
        return;
      }
      renderSuppliersTable();
      SoundFX.save();
      showToast(`✅ تم استيراد الموردين من ${sourceLabel}: أُضيف ${fresh.length} وتُخطي ${dup} مكرر${skippedSuspended ? ` واستُبعد ${skippedSuspended} موقوف` : ''}.`);
    }
    async function extractPdfTextLines(u8) {
      // استخراج نص PDF بسيط: فك تدفقات Flate وقراءة Tj/TJ — يكفي لقوائم موردين نصية
      const latin = new TextDecoder('latin1').decode(u8);
      const chunks = [];
      const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
      let m;
      while ((m = streamRe.exec(latin)) !== null) {
        const raw = m[1];
        let text = raw;
        try {
          const bytes = Uint8Array.from(raw, ch => ch.charCodeAt(0) & 0xff);
          const ds = new DecompressionStream('deflate');
          const buf = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
          text = new TextDecoder('latin1').decode(buf);
        } catch (e) { /* تدفق غير مضغوط أو صورة */ }
        chunks.push(text);
      }
      const lines = [];
      const unesc = t => t.replace(/\\([nrtbf()\\])/g, (a, b) => ({ n: '\n', r: '', t: ' ', b: '', f: '', '(': '(', ')': ')', '\\': '\\' }[b] || b));
      chunks.join('\n').split(/\bT\*|\bTd\b|\bTD\b/).forEach(part => {
        const strs = [...part.matchAll(/\((?:\\.|[^\\()])*\)/g)].map(x => unesc(x[0].slice(1, -1)));
        if (strs.length) lines.push(strs.join(' '));
      });
      return lines;
    }
    async function handleSuppliersImportFile(event) {
      if (!requirePerm('suppliers.add')) { event.target.value = ''; return; }
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (!file) return;
      try {
        if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
          const u8 = new Uint8Array(await file.arrayBuffer());
          try {
            const payload = await extractPdfPayload(u8);
            if (payload && payload.data && Array.isArray(payload.data.suppliers) && payload.data.suppliers.length) {
              await importSuppliersList(payload.data.suppliers.map(x => ({
                code: x.code, name: x.name, phone: x.phone || '', status: x.status || ''
              })), 'PDF');
              return;
            }
          } catch (e) { /* ليس PDF صادراً من التطبيق: جرّب النص */ }
          const lines = await extractPdfTextLines(u8);
          const incoming = [];
          lines.forEach(line => {
            const t = toEnglishDigits(String(line)).trim().replace(/\s+/g, ' ');
            const _st = isSuspendedStatus(t) ? 'موقوف' : '';
            let mm = t.match(/^(\d{1,12})[\s\-–—:|]+(.{2,})$/);
            if (mm && !/رقم المورد|اسم المورد/.test(mm[2])) { incoming.push({ code: mm[1], name: mm[2].trim(), phone: '', status: _st }); return; }
            mm = t.match(/^(.{2,}?)[\s\-–—:|]+(\d{1,12})$/);
            if (mm && !/رقم المورد|اسم المورد/.test(mm[1])) incoming.push({ code: mm[2], name: mm[1].trim(), phone: '', status: _st });
          });
          if (!incoming.length) {
            SoundFX.warn();
            showToast('⚠️ لم أجد في ملف PDF قائمة موردين نصية (رقم المورد واسم المورد في كل سطر). إن كان PDF صورة ممسوحة فاستخدم ملف Excel بدلاً منه، ولم يُغيَّر شيء.');
            return;
          }
          await importSuppliersList(incoming, 'PDF');
          return;
        }
        if (typeof XLSX === 'undefined') { SoundFX.warn(); showToast('❌ مكتبة Excel غير محمّلة.'); return; }
        if (file.size > 20 * 1024 * 1024) {
          SoundFX.warn();
          showToast('⚠️ ملف الموردين أكبر من 20MB — قسّمه لملفات أصغر، ولم يُغيَّر شيء.');
          return;
        }
        const data = new Uint8Array(await file.arrayBuffer());
        let incoming = [];
        const isCsv = /\.csv$/i.test(file.name) ||
          !(data[0] === 0x50 && data[1] === 0x4b) && !(data[0] === 0xd0 && data[1] === 0xcf);
        if (isCsv) {
          // qa45: CSV عربي UTF-8 بلا BOM يُفك صراحة لا بترميز محلي مشوّه
          let text;
          try { text = new TextDecoder('utf-8', { fatal: true }).decode(data); }
          catch (e) { text = new TextDecoder('windows-1256').decode(data); }
          text = text.replace(/^\uFEFF/, '');
          const delim = (text.split(/\r?\n/)[0].match(/;/g) || []).length >
            (text.split(/\r?\n/)[0].match(/,/g) || []).length ? ';' : ',';
          const rows2d = [];
          let row = [], cell = '', inQ = false;
          for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (inQ) {
              if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
              else if (ch === '"') inQ = false;
              else cell += ch;
            } else if (ch === '"') inQ = true;
            else if (ch === delim) { row.push(cell); cell = ''; }
            else if (ch === '\n') { row.push(cell); rows2d.push(row); row = []; cell = ''; }
            else if (ch !== '\r') cell += ch;
          }
          if (cell || row.length) { row.push(cell); rows2d.push(row); }
          incoming = suppliersFromRows2d(rows2d);
        } else {
          const wb = XLSX.read(data, { type: 'array' });
          // qa45: كل الأوراق تُقرأ لا أول ورقة فقط (المكرر يُتخطى بالرقم/الاسم)
          for (const sheetName of wb.SheetNames) {
            const rows2d = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
            incoming = incoming.concat(suppliersFromRows2d(rows2d));
          }
        }
        if (incoming.length > 100000) {
          SoundFX.warn();
          showToast('⚠️ في الملف أكثر من 100000 مورد — قسّمه لملفات أصغر، ولم يُغيَّر شيء.');
          return;
        }
        await importSuppliersList(incoming, 'Excel');
      } catch (err) {
        console.error(err);
        SoundFX.warn();
        showToast('❌ تعذّرت قراءة ملف الموردين؛ تأكد أنه ملف Excel أو PDF صالح، ولم يُغيَّر شيء.');
      }
    }

    function openEditSupplierModal(supplierId) {
      if (!requirePerm('suppliers.edit')) return;
      supplierId = decId(supplierId);
      const sup = suppliers.find(s => s.id === supplierId);
      if (!sup) return;

      document.getElementById('editSupplierTargetId').value = sup.id;
      document.getElementById('editSupCode').value = sup.code;
      document.getElementById('editSupName').value = sup.name;
      document.getElementById('editSupPhone').value = sup.phone || '';

      document.getElementById('editSupplierModal').classList.add('open');
      document.getElementById('editSupName').focus();
    }

    function closeEditSupplierModal() {
      document.getElementById('editSupplierModal').classList.remove('open');
    }

    function saveSupplierEdit() {
      if (!requirePerm('suppliers.edit')) return;
      const id = document.getElementById('editSupplierTargetId').value;
      const idx = suppliers.findIndex(s => s.id === id);
      if (idx === -1) {
        SoundFX.warn();
        showToast('⚠️ المورد غير موجود!');
        return;
      }

      const newCode = suppliers[idx].code; // رقم المورد تلقائي ولا يُغيَّر من التعديل
      const newName = toEnglishDigits(document.getElementById('editSupName').value).trim();
      const newPhone = toEnglishDigits(document.getElementById('editSupPhone').value).trim();

      if (!newCode || !newName) { SoundFX.warn(); showToast('⚠️ رقم المورد واسم المورد مطلوبان!'); return; }
      if (suppliers.some(s => s.id !== id && (s.name || '').trim().toLowerCase() === newName.toLowerCase())) {
        SoundFX.warn(); showToast('⚠️ اسم المورد موجود لمورد آخر، اختر اسماً مختلفاً.'); return;
      }

      suppliers[idx].code = newCode;
      suppliers[idx].name = newName;
      suppliers[idx].phone = newPhone;

      supplyInvoices.forEach(inv => {
        if (inv.supplierId === id) {
          inv.supplierCode = newCode;
          inv.supplierName = newName;
        }
      });

      saveAllToLocalStorage();
      closeEditSupplierModal();
      renderSuppliersTable();
      SoundFX.save();
      showToast('✅ تم حفظ تعديلات المورد بنجاح!');
    }

    // حذف المورد موحّد في المسارين (فردي وجماعي) — qa43: لا حذف وله مستندات
    // فعالة؛ بعد إلغائها تُحذف بطاقته فقط وتبقى مستنداته الملغية في التاريخ.
    async function deleteSuppliersUnified(ids) {
      if (!requirePermAny(['suppliers.delete','suppliers.bulkDelete'])) return false;
      ids = (ids || []).map(decId);
      const idSet = new Set(ids.map(String));
      const sups = suppliers.filter(s => idSet.has(String(s.id)));
      if (!sups.length) return false;
      const pays = supplierPayments.filter(x => idSet.has(String(x.supplierId)));
      const supInvs = supplyInvoices.filter(x => idSet.has(String(x.supplierId)));
      const supRets = supplierReturns.filter(x => idSet.has(String(x.supplierId)));
      const activeSupInvs = supInvs.filter(x => !x.cancelled);
      const activeSupRets = supRets.filter(x => !x.cancelled);
      const exchLines = [];
      exchangeDocs.forEach(doc => (doc.items || []).forEach(line => {
        if (!doc.cancelled && idSet.has(String(line.supplierId || doc.supplierId || ''))) exchLines.push({ doc, line });
      }));
      const nameTxt = sups.length === 1 ? `المورد (${sups[0].name})` : `${sups.length} مورد`;
      // qa43: مورد له مستندات فعالة لا يُحذف بمحو تاريخه — تُلغى مستنداته
      // أولاً (تبقى ظاهرة «ملغي» ويُعكس أثرها) ثم يُحذف المورد وحده،
      // وتبقى المستندات الملغية في التاريخ تفسّر الأرصدة.
      const activePays = pays.filter(x => !x.cancelled);
      const activeExchLines = exchLines.length;
      if (activeSupInvs.length || activeSupRets.length || activePays.length || activeExchLines) {
        SoundFX.warn();
        showToast(`⛔ لا يمكن حذف ${nameTxt} وله مستندات فعالة (توريد ${activeSupInvs.length}، دفع ${activePays.length}، مرتجع مورد ${activeSupRets.length}، سطور تبديل ${activeExchLines}) حتى لا يُمحى التاريخ المحاسبي وتبقى الأرصدة بلا تفسير. ألغِ مستنداته أولاً — ستبقى ظاهرة بوسم «ملغي» — ثم احذف المورد.`);
        return false;
      }
      // qa41: أصناف موردها الوحيد من المحذوفين ستبقى بلا مورد ولا أسعار موردين
      const orphanByGroup = new Map();
      unitRecords.forEach(r => {
        const codes = new Set((r.supCosts || []).map(x => String(x.code || '')).filter(Boolean));
        if (r.supplierCode) codes.add(String(r.supplierCode));
        const deletedCodes = sups.map(x => String(x.code));
        if (codes.size && [...codes].every(c => deletedCodes.includes(c))) orphanByGroup.set(r.groupKey, r.name || ('صنف ' + r.itemNo));
      });
      const orphanNames = [...orphanByGroup.values()];
      const parts = [];
      if (supInvs.length) parts.push(`${supInvs.length} فاتورة توريد`);
      if (pays.length) parts.push(`${pays.length} دفعة مستحق`);
      if (supRets.length) parts.push(`${supRets.length} سند مرتجع مورد`);
      if (exchLines.length) parts.push(`${exchLines.length} سطر تبديل سلع`);
      const c = await uiConfirm(
        `حذف ${nameTxt} نهائيًا؟` +
        (parts.length ? `\nله مستندات ملغية ستبقى في التاريخ بوسم «ملغي» ولن تُمحى: ${parts.join('، ')}.` : '\nلا توجد مستندات مرتبطة به.') +
        (orphanNames.length ? `\n⚠️ تنبيه: ${orphanNames.length} صنف موردها الوحيد هو المحذوف وستبقى بلا مورد وبلا أسعار موردين، ولن يمكن توريدها حتى تُعدَّل وتُربط بمورد: ${orphanNames.slice(0, 10).join('، ')}${orphanNames.length > 10 ? '…' : ''}.` : '') +
        `\nالأرصدة والتقارير والحركات لا تتغير بحذف بطاقة المورد.`,
        { yesLabel: 'نعم، حذف بطاقة المورد' });
      if (!c.ok) return false;
      // qa43: تُحذف بطاقة المورد فقط؛ مستنداته الملغية تبقى في التاريخ
      suppliers = suppliers.filter(x => !idSet.has(String(x.id)));
      // لا يبقى صنف مشيراً لمورد محذوف
      unitRecords.forEach(r => {
        if (Array.isArray(r.supCosts)) r.supCosts = r.supCosts.filter(x => !sups.some(su => x.code ? String(x.code) === String(su.code) : (x.name || '').trim() === (su.name || '').trim()));
        if (sups.some(su => String(r.supplierCode) === String(su.code))) {
          const other = (r.supCosts || [])[0];
          r.supplierCode = other ? other.code : '';
          r.supplierName = other ? other.name : '';
        }
      });
      if (activeSupplierAccountId && idSet.has(String(activeSupplierAccountId))) closeSupplierAccountView();
      saveAllToLocalStorage();
      renderSuppliersTable();
      if (typeof renderSuppliersListModal === 'function' && document.getElementById('suppliersListModal') && document.getElementById('suppliersListModal').classList.contains('open')) renderSuppliersListModal();
      refreshAfterDocChange();
      SoundFX.delete();
      showToast(`🗑️ تم حذف بطاقة ${nameTxt} وبقيت مستنداته الملغية في التاريخ.` + (orphanNames.length ? ` تنبيه: ${orphanNames.length} صنف بقي بلا مورد ويحتاج ربطه بمورد من التخزين.` : ''));
      return true;
    }
    function deleteSupplierRecord(supplierId) {
      if (!requirePermAny(['suppliers.delete','suppliers.bulkDelete'])) return;
      return deleteSuppliersUnified([supplierId]);
    }

    function renderSuppliersTable() {
      const tbody = document.getElementById('suppliersTableBody');
      if (!tbody) return;

      const sCode = document.getElementById('supSearchCode') ? document.getElementById('supSearchCode').value.trim() : '';
      const sName = document.getElementById('supSearchName') ? document.getElementById('supSearchName').value.trim() : '';
      const admin = isMasterAdmin();

      let grandDue = 0, grandPaid = 0, grandRem = 0, grandReturns = 0;

      {
        const filtered = suppliers.filter(s =>
          advancedWildcardMatch(s.code, sCode) && advancedWildcardMatch(s.name, sName)
        );
        if (!filtered.length) {
          tbody.innerHTML = `<tr><td colspan="11" style="padding:18px; opacity:.85;">لا يوجد مورد مطابق للبحث.</td></tr>`;
        } else {
          filtered.forEach(s => { const f0 = getSupplierFinancials(s.id);
            grandReturns += f0.returnsTotal || 0; grandDue += f0.due; grandPaid += f0.paid; grandRem += f0.remaining; });
          tbody.innerHTML = filtered.slice(0, 200).map((s, idx) => {
            const fin = getSupplierFinancials(s.id);
            return `
          <tr data-sid="${escHtml(s.id)}">
            <td>${idx + 1}</td>
            <td>${escHtml(s.code)}</td>
            <td>${escHtml(s.name)}</td>
            <td>${safeMoney(fin.due)}</td>
            <td>${safeMoney(fin.returnsTotal || 0)}</td>
            <td>${safeMoney(fin.paid)}</td>
            <td>${safeMoney(fin.remaining)}</td>
            <td>${escHtml(s.phone) || '-'}</td>
            <td>${formatAppDate(s.lastSupplyDate || '-')}</td>
            <td><button class="btn-yellow mini-btn "  onclick="openEditSupplierModal('${encArg(s.id)}')">${t('thEdit')}</button></td>
            <td><button class="btn-yellow mini-btn "  onclick="deleteSupplierRecord('${encArg(s.id)}')">${t('thDelete')}</button></td>
          </tr>
        `;
          }).join('') + (filtered.length > 200
            ? `<tr><td colspan="11">يُعرض أول 200 من ${filtered.length} — ضيّق البحث برقم/اسم المورد</td></tr>` : '');
          if (false) tbody.innerHTML = filtered.map((s, idx) => {
            const fin = getSupplierFinancials(s.id);
            grandDue += fin.due;
            grandReturns += fin.returnsTotal || 0;
            grandPaid += fin.paid;
            grandRem += fin.remaining;
            return `
          <tr data-sid="${escHtml(s.id)}">
            <td>${idx + 1}</td>
            <td>${escHtml(s.code)}</td>
            <td>${escHtml(s.name)}</td>
            <td>${safeMoney(fin.due)}</td>
            <td>${safeMoney(fin.returnsTotal || 0)}</td>
            <td>${safeMoney(fin.paid)}</td>
            <td>${safeMoney(fin.remaining)}</td>
            <td>${escHtml(s.phone) || '-'}</td>
            <td>${formatAppDate(s.lastSupplyDate || '-')}</td>
            <td><button class="btn-yellow mini-btn "  onclick="openEditSupplierModal('${encArg(s.id)}')">${t('thEdit')}</button></td>
            <td><button class="btn-yellow mini-btn "  onclick="deleteSupplierRecord('${encArg(s.id)}')">${t('thDelete')}</button></td>
          </tr>
        `;
          }).join('');
        }
      }

      document.getElementById('supGrandDue').textContent = safeMoney(grandDue);
      document.getElementById('supGrandPaid').textContent = safeMoney(grandPaid);
      document.getElementById('supGrandRem').textContent = safeMoney(grandRem);
      const gr = document.getElementById('supGrandReturns'); if (gr) gr.textContent = safeMoney(grandReturns);
    }

    // فتح حساب المورد من زر واحد فوق الجدول: المورد المحدّد بمربع التحديد، أو الوحيد الظاهر في نتيجة البحث
    function openSelectedSupplierAccount() {
      if (!requirePerm('suppliers.openAccount')) return;
      const tbody = document.getElementById('suppliersTableBody');
      const rows = [...tbody.querySelectorAll('tr[data-sid]')];
      if (!rows.length) { SoundFX.warn(); showToast('⚠️ اكتب رقم المورد أو اسمه في البحث أولاً.'); return; }
      const checked = rows.filter(r => r.querySelector('.bulk-chk:checked'));
      let row = null;
      if (checked.length === 1) row = checked[0];
      else if (checked.length > 1) { SoundFX.warn(); showToast('⚠️ حدّد موردًا واحدًا فقط لفتح حسابه.'); return; }
      else if (rows.length === 1) row = rows[0];
      else { SoundFX.warn(); showToast('⚠️ ظهر أكثر من مورد: حدّد المورد بمربع التحديد أو ضيّق البحث.'); return; }
      openSupplierAccountView(row.getAttribute('data-sid'));
    }

    // نافذة «عرض الموردين»: كل الموردين وأرقامهم مع بحث، والضغط على مورد يفتح حسابه
    function openSuppliersListModal() {
      if (!requirePerm('suppliers.list')) return;
      document.getElementById('supListSearch').value = '';
      renderSuppliersListModal();
      document.getElementById('suppliersListModal').classList.add('open');
      setTimeout(() => document.getElementById('supListSearch').focus(), 30);
    }
    function closeSuppliersListModal() { document.getElementById('suppliersListModal').classList.remove('open'); }
    function renderSuppliersListModal() {
      const q = document.getElementById('supListSearch').value;
      const admin = isMasterAdmin();
      const list = suppliers
        .filter(s => advancedWildcardMatch(s.code, q) || advancedWildcardMatch(s.name, q))
        .sort((a, b) => String(a.code).localeCompare(String(b.code), undefined, { numeric: true }));
      document.getElementById('supListBody').innerHTML = list.length
        ? list.slice(0,200).map(s => `<tr class="sup-list-row" onclick="pickSupplierFromList('${encArg(s.id)}')">
            <td class="sup-list-chk" onclick="event.stopPropagation()"><input type="checkbox" class="sup-list-sel" data-id="${escHtml(s.id)}"  onchange="updateSupListSelCount()" /></td>
            <td>${escHtml(s.code)}</td><td>${escHtml(s.name)}</td>
            <td onclick="event.stopPropagation()"><button type="button" class="btn-yellow mini-btn "  onclick="deleteSuppliersByIds(['${encArg(s.id)}'])">${t('thDelete')}</button></td>
          </tr>`).join('')
        : `<tr><td colspan="4" style="padding:16px; opacity:.85;">لا يوجد مورد مطابق.</td></tr>`;
      document.getElementById('supListCount').textContent = list.length;
      const all = document.getElementById('supListSelAll'); if (all) all.checked = false;
      updateSupListSelCount();
    }
    function updateSupListSelCount() {
      const n = document.querySelectorAll('#supListBody .sup-list-sel:checked').length;
      const el = document.getElementById('supListSelCount'); if (el) el.textContent = n;
    }
    function toggleSupListSelAll(on) {
      if (!requirePerm('suppliers.select')) return;
      document.querySelectorAll('#supListBody .sup-list-sel:not(:disabled)').forEach(c => { c.checked = on; });
      updateSupListSelCount();
    }
    function deleteSelectedSuppliersFromList() {
      if (!requirePerm('suppliers.bulkDelete')) return;
      const ids = [...document.querySelectorAll('#supListBody .sup-list-sel:checked')].map(c => c.getAttribute('data-id'));
      if (!ids.length) { SoundFX.warn(); showToast('⚠️ حدّد مورداً واحداً على الأقل بمربع التحديد.'); return; }
      deleteSuppliersByIds(ids);
    }
    async function deleteSuppliersByIds(ids) {
      if (!requirePerm('suppliers.bulkDelete')) return;
      return deleteSuppliersUnified(ids);
    }
    function onSupListKey(e) {
      if (e.key === 'Escape') { closeSuppliersListModal(); return; }
      if (e.key === 'Enter') {
        e.preventDefault();
        const first = document.querySelector('#supListBody .sup-list-row');
        if (first) first.click();
      }
    }
    function pickSupplierFromList(id) {
      if (!requirePerm('suppliers.openAccount')) return;
      id = decId(id);
      closeSuppliersListModal();
      openSupplierAccountView(id);
    }

    function openSupplierAccountView(supplierId) {
      if (!requirePerm('suppliers.openAccount')) return;
      const sup = suppliers.find(s => s.id === supplierId);
      if (!sup) return;
      SoundFX.view();
      activeSupplierAccountId = supplierId;

      document.getElementById('suppliersMainView').style.display = 'none';
      document.getElementById('supplierAccountView').style.display = 'block';

      document.getElementById('payDueDate').value = getTodayDate();
      syncAllAppDateDisplays();
      updateReceiptPreviewBadge();

      refreshSupplierAccountView();
    }

    function closeSupplierAccountView() {
      ['payDueModal', 'supplyInvoicesModal'].forEach(id => {
        const m = document.getElementById(id); if (m) m.classList.remove('open');
      });
      activeSupplierAccountId = null;
      document.getElementById('supplierAccountView').style.display = 'none';
      document.getElementById('suppliersMainView').style.display = 'block';
    }

    function refreshSupplierAccountView() {
      const sup = suppliers.find(s => s.id === activeSupplierAccountId);
      if (!sup) return;

      const fin = getSupplierFinancials(sup.id);
      document.getElementById('accSupCode').textContent = sup.code;
      document.getElementById('accSupName').textContent = sup.name;
      document.getElementById('accSupPhone').textContent = sup.phone || '-';
      document.getElementById('accTotalDue').textContent = safeMoney(fin.due);
      document.getElementById('accTotalPaid').textContent = safeMoney(fin.paid);
      { const _ard=document.getElementById('accRemainingDue'); if(_ard)_ard.textContent=safeMoney(fin.remainingAfterPayments); }
      const setAcc = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = safeMoney(v); };
      setAcc('accTotalSupplierReturns', fin.returnsTotal);
      setAcc('accRemainingAfterReturns', fin.remainingAfterReturns);
      setAcc('accRemainingAfterBoth', fin.remainingAfterBoth);
      updateReceiptPreviewBadge();

      const admin = isMasterAdmin();
      const payBody = document.getElementById('supplierPaymentsTableBody');
      const pays = supplierPayments.filter(p => String(p.supplierId) === String(sup.id));
      payBody.innerHTML = pays.map((p, i) => {
        const numericProof = String(mlSeq(String(p.proofNo || '').replace(/[^0-9]/g, '')) || '') || String(i + 1);
        return `
          <tr>
            <td>${i + 1}</td>
            <td>${numericProof}</td>
            <td>${formatAppDate(p.date)}</td>
            <td>${safeMoney(p.amount)}</td>
            <td><button class="btn-yellow mini-btn "  onclick="editSupplierPayment('${encArg(p.id)}')">${t('thEdit')}</button></td>
            <td><button class="btn-yellow mini-btn "  onclick="deleteSupplierPayment('${encArg(p.id)}')">${t('thDelete')}</button></td>
            <td><button class="btn-yellow mini-btn" onclick="printSupplierPaymentReceipt('${encArg(p.id)}')">${t('thPrint')}</button></td>
          </tr>
        `;
      }).join('');

      const invBody = document.getElementById('supplierInvoicesTableBody');
      // كل فواتير توريد المورد (لا فواتير اليوم فقط) مرتبة بالتاريخ ثم الرقم
      const supInvs = supplyInvoices.filter(inv => String(inv.supplierId) === String(sup.id))
        .slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || (numericPartOf(a.invoiceNo) - numericPartOf(b.invoiceNo)));
      invBody.innerHTML = supInvs.map((inv, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${formatAppDate(inv.date)}</td>
          <td>${escHtml(mlSeq(inv.invoiceNo))}</td>
          <td>${safeMoney(inv.totalCost)}</td>
          <td><button class="btn-yellow mini-btn" onclick="printSingleSupplyInvoice('${encArg(inv.id)}')">${t('thPrint')}</button></td>
          <td><button class="btn-yellow mini-btn" onclick="viewSingleSupplyInvoice('${encArg(inv.id)}')">${t('thView')}</button></td>
          <td><button class="btn-yellow mini-btn "  onclick="deleteSupplyInvoice('${encArg(inv.id)}')">${t('thDelete')}</button></td>
        </tr>
      `).join('');

      renderSuppliersTable();
    }

    // طباعة كامل بيانات حساب المورد: بياناته وحركاته (توريد/مرتجع/مدفوعات/تبديل) ورصيده
    function printSupplierAccount() {
      if (!requirePerm('supplier.accountPrint')) return;
      const sup = suppliers.find(x => String(x.id) === String(activeSupplierAccountId));
      if (!sup) { showToast('⚠️ افتح حساب المورد أولاً.'); return; }
      const fin = getSupplierFinancials(sup.id);
      const byDate = (a, b) => String(a.date || '').localeCompare(String(b.date || ''));
      const invs = supplyInvoices.filter(i => String(i.supplierId) === String(sup.id)).slice().sort(byDate);
      const rets = (typeof supplierReturns !== 'undefined' ? supplierReturns : []).filter(r => String(r.supplierId) === String(sup.id)).slice().sort(byDate);
      const pays = supplierPayments.filter(x => String(x.supplierId) === String(sup.id)).slice().sort(byDate);
      const exs = (typeof exchangeDocs !== 'undefined' ? exchangeDocs : [])
        .filter(d => String(d.supplierId) === String(sup.id) || (d.items || []).some(l => String(l.supplierId || '') === String(sup.id)))
        .slice().sort(byDate);
      const canc = d => d && d.cancelled ? ' (ملغي)' : '';
      const activeCount = list => list.filter(d => !d.cancelled).length;
      const tbl = (title, head, rows) => `
        <div style="font-weight:900;margin:12px 0 4px;">${title}</div>
        <table class="inv-print-table" style="border-collapse:collapse;">
          <thead><tr>${head.map(h => `<th style="border:1px solid #000;padding:3px;background:#eee;">${h}</th>`).join('')}</tr></thead>
          <tbody>${rows.length ? rows.map(r => `<tr>${r.map(c => `<td style="border:1px solid #000;padding:3px;text-align:center;">${c}</td>`).join('')}</tr>`).join('')
            : `<tr><td colspan="${head.length}" style="border:1px solid #000;padding:3px;text-align:center;">لا توجد حركات</td></tr>`}</tbody>
        </table>`;
      const html = `
        <div class="inv-watermark-wrap" style="${invoiceA4Style(680)}">
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('حساب مورد', 10)}
          <div style="font-weight:bold;border-bottom:1px solid #000;padding-bottom:6px;margin-bottom:8px;">
            <div>رقم المورد: ${escHtml(sup.code)} &nbsp;|&nbsp; اسم المورد: ${escHtml(sup.name)}</div>
            <div style="margin-top:4px;">رقم الهاتف: ${escHtml(sup.phone || '-')} &nbsp;|&nbsp; تاريخ الطباعة: ${formatAppDate(getTodayDate())}</div>
          </div>
          ${tbl('فواتير التوريد', ['رقم الفاتورة', 'التاريخ', 'إجمالي التكلفة'],
            invs.map(i => [escHtml(i.invoiceNo), formatAppDate(i.date), safeMoney(i.totalCost)]))}
          ${tbl('مرتجعات المورد', ['رقم المرتجع', 'التاريخ', 'إجمالي التكلفة'],
            rets.map(r => [escHtml(r.returnNo), formatAppDate(r.date), safeMoney(r.totalCost)]))}
          ${tbl('سندات الدفع', ['رقم إثبات الدفع', 'التاريخ', 'المبلغ'],
            pays.map(x => [escHtml(String(mlSeq(String(x.proofNo || '').replace(/[^0-9]/g, '')) || '-')), formatAppDate(x.date), safeMoney(x.amount)]))}
          ${exs.length ? tbl('سندات التبديل', ['رقم السند', 'التاريخ', 'الصافي على الحساب'],
            exs.map(d => [escHtml(d.exchangeNo), formatAppDate(d.date), safeMoney(exchangeDocSupplierNet(d, sup.id))])) : ''}
          <div style="font-weight:900;margin-top:14px;border-top:2px solid #000;padding-top:6px;">
            <div>المستحق (توريد + تبديل): ${safeMoney(fin.due)}</div>
            <div>إجمالي المدفوعات: ${safeMoney(fin.paid)}</div>
            <div>قيمة إجمالي المرتجعات: ${safeMoney(fin.returnsTotal)}</div>
            <div>الباقي: ${safeMoney(fin.remainingAfterBoth)}</div>
          </div>
          </div>
        </div>`;
      const thermalHtml = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('حساب مورد', getInvoiceTypeDesign(typeKey))}
        <div class="tr-meta">
          <div class="tr-meta-row"><span>رقم المورد:</span><span>${escHtml(sup.code)}</span></div>
          <div class="tr-meta-row"><span>اسم المورد:</span><span>${escHtml(sup.name)}</span></div>
          <div class="tr-meta-row"><span>الهاتف:</span><span>${escHtml(sup.phone || '-')}</span></div>
          <div class="tr-meta-row"><span>فواتير توريد:</span><span>${activeCount(invs)}</span></div>
          <div class="tr-meta-row"><span>مرتجعات:</span><span>${activeCount(rets)}</span></div>
          <div class="tr-meta-row"><span>سندات دفع:</span><span>${activeCount(pays)}</span></div>
        </div>
        <div class="tr-totals">
          <div class="tr-total-row"><span>المستحق:</span><span>${safeMoney(fin.due)}</span></div>
          <div class="tr-total-row"><span>إجمالي المدفوعات:</span><span>${safeMoney(fin.paid)}</span></div>
          <div class="tr-total-row"><span>إجمالي المرتجعات:</span><span>${safeMoney(fin.returnsTotal)}</span></div>
          <div class="tr-total-row tr-grand"><span>الباقي:</span><span>${safeMoney(fin.remainingAfterBoth)}</span></div>
        </div>
      `, true, getInvoiceTypeDesign(typeKey));
      triggerSinglePrint(html, thermalHtml);
    }

    function printSupplierPaymentReceipt(payId) {
      if (!requirePerm('supplier.paymentPrint')) return;
      payId = decId(payId);
      const p = supplierPayments.find(x => x.id === payId);
      if (!p) return;
      const parts = buildSupplierPaymentPrint(p);
      triggerSinglePrint(parts.html, parts.thermal);
    }

    function buildSupplierPaymentPrint(p) {
      const sup = suppliers.find(s => s.id === p.supplierId);
      const numericProof = String(mlSeq(String(p.proofNo || '').replace(/[^0-9]/g, '')) || '') || '-';
      const fin = getSupplierFinancials(p.supplierId);
      const html = `
        <div class="inv-watermark-wrap" style="${invoiceA4Style(680)}">
          ${cancelledPrintBanner(p)}
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('إيصال سداد مستحق مورد', 10)}
          <div style="display:flex; justify-content:space-between; margin-bottom:10px; font-weight:bold; border-bottom:1px solid #000; padding-bottom:6px;">
            <span>رقم إثبات الدفع: ${numericProof}</span>
            <span>التاريخ: ${formatAppDate(p.date)}${p.time ? ' ' + escHtml(formatTime12h(p.time)) : ''}</span>
          </div>
          <div style="margin-bottom:10px; font-weight:bold;">
            <div>المورد: ${escHtml(sup ? sup.name : '-')} (${escHtml(sup ? sup.code : '-')})</div>
            <div style="margin-top:6px;">المبلغ المسدد: ${safeMoney(p.amount)}</div>
          </div>
          ${buildSupplierPrintSummaryFooter(p.supplierId)}
          </div>
        </div>
      `;
      const thermalHtml = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('إيصال سداد مورد', getInvoiceTypeDesign(typeKey))}
        ${p.cancelled ? '<div style="text-align:center;color:#dc2626;font-weight:900;font-size:20px;border:2px solid #dc2626;border-radius:6px;padding:2px;margin:4px 0">ملغي</div>' : ''}
        <div class="tr-meta">
          <div class="tr-meta-row"><span>رقم الإثبات:</span><span>${numericProof}</span></div>
          <div class="tr-meta-row"><span>التاريخ:</span><span>${formatAppDate(p.date)}${p.time ? ' ' + escHtml(formatTime12h(p.time)) : ''}</span></div>
          <div class="tr-meta-row"><span>المورد:</span><span>${escHtml(sup ? sup.name : '-')}</span></div>
          <div class="tr-meta-row"><span>كود المورد:</span><span>${escHtml(sup ? sup.code : '-')}</span></div>
        </div>
        <div class="tr-totals">
          <div class="tr-total-row tr-grand"><span>المبلغ المسدد:</span><span>${safeMoney(p.amount)}</span></div>
          <div class="tr-total-row"><span>المستحق:</span><span>${safeMoney(fin.due)}</span></div>
          <div class="tr-total-row"><span>إجمالي المدفوعات:</span><span>${safeMoney(fin.paid)}</span></div>
          <div class="tr-total-row"><span>إجمالي المرتجعات:</span><span>${safeMoney(fin.returnsTotal)}</span></div>
          <div class="tr-total-row"><span>الباقي:</span><span>${safeMoney(fin.remaining)}</span></div>
        </div>
        <div class="tr-footer">تم استلام الدفعة بنجاح<br>***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      return { html, thermal: thermalHtml };
    }

    function addSupplierPayment() {
      if (!requirePerm('supplier.paySave')) return;
      if (!activeSupplierAccountId) return;

      onAppDateDisplayChange('payDueDateDisplay', 'payDueDate');
      const date = document.getElementById('payDueDate').value || getTodayDate();
      const amount = parseEnFloat(document.getElementById('payDueAmount').value);

      if (amount <= 0) {
        SoundFX.warn();
        showToast('⚠️ يرجى إدخال مبلغ دفع أكبر من 0!');
        return;
      }

      const finBeforePay = getSupplierFinancials(activeSupplierAccountId);
      if (amount > finBeforePay.remaining + 0.0005 &&
          !confirm(`⚠️ المبلغ (${safeMoney(amount)}) أكبر من الباقي المستحق لهذا المورد (${safeMoney(finBeforePay.remaining)}) وسيصبح الباقي سالباً. هل تريد الحفظ رغم ذلك؟`)) return;
      const proofNo = formatNextReceiptSerial();
      receiptSeqCounter += 1;

      supplierPayments.unshift({
        id: 'PAY-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        supplierId: activeSupplierAccountId,
        date,
        time: localTimeStr(),
        amount: rMoney(amount),
        proofNo
      });

      document.getElementById('payDueAmount').value = '';
      syncAppDateDisplay('payDueDateDisplay', 'payDueDate');

      saveAllToLocalStorage();
      refreshSupplierAccountView();
      SoundFX.save();
      showToast(`✅ تم حفظ الدفعة برقم إيصال (${mlSeq(proofNo)}) بنجاح!`);
    }

    function editSupplierPayment(payId) {
      if (!requirePerm('supplier.paymentEdit')) return;
      payId = decId(payId);
      const p = supplierPayments.find(x => x.id === payId);
      if (!p) return;
      if (p.cancelled) { showToast('⚠️ هذه الدفعة ملغية، لا يمكن تعديلها.'); return; }
      const newAmtStr = prompt('أدخل مبلغ الدفع الجديد:', p.amount);
      if (newAmtStr === null) return;
      const newAmt = parseEnFloat(newAmtStr);
      if (newAmt <= 0) { SoundFX.warn(); showToast('⚠️ مبلغ غير صحيح'); return; }
      const finEditPay = getSupplierFinancials(p.supplierId);
      const remainingBeforeEdit = finEditPay.remaining + (p.cancelled ? 0 : (parseFloat(p.amount) || 0));
      if (newAmt > remainingBeforeEdit + 0.0005 &&
          !confirm(`⚠️ المبلغ (${safeMoney(newAmt)}) أكبر من الباقي المستحق لهذا المورد (${safeMoney(remainingBeforeEdit)}) وسيصبح الباقي سالباً. هل تريد الحفظ رغم ذلك؟`)) return;
      p.amount = rMoney(newAmt);
      saveAllToLocalStorage();
      refreshSupplierAccountView();
      SoundFX.save();
      showToast('✅ تم تعديل الدفعة');
    }

    function deleteSupplierPayment(payId) {
      if (!(window.__bulkCtx ? requirePerm('supplier.bulkDelete') : requirePerm('supplier.paymentDelete'))) return;
      payId = decId(payId);
      const payRec = supplierPayments.find(x => x.id === payId);
      if (!payRec || payRec.cancelled) { showToast('⚠️ هذه الدفعة ملغية أصلاً.'); return; }
      if (!confirm('إلغاء هذه الدفعة؟ ستبقى ظاهرة بالأحمر «ملغي» ويعود حساب المورد كما لو لم تُعمل.')) return;
      payRec.cancelled = true; payRec.cancelledAt = new Date().toISOString();
      saveAllToLocalStorage();
      refreshSupplierAccountView();
      SoundFX.delete();
      showToast('🗑️ تم حذف الدفعة');
    }

    function buildSupplierPrintSummaryFooter(supplierId) {
      const fin = getSupplierFinancials(supplierId);
      return `
        <div style="display:flex; justify-content:space-between; font-weight:900; border-top:2px solid #000; padding-top:8px; margin-top:10px;">
          <span>المستحق: ${safeMoney(fin.due)}</span>
          <span>إجمالي المدفوعات: ${safeMoney(fin.paid)}</span>
          <span>إجمالي المرتجعات: ${safeMoney(fin.returnsTotal)}</span>
          <span>الباقي: ${safeMoney(fin.remaining)}</span>
        </div>
      `;
    }

    function getSupplyInvoiceLines(inv) {
      if (Array.isArray(inv.items) && inv.items.length > 0) {
        return inv.items;
      }
      return [{
        itemNo: inv.itemNo,
        itemName: inv.itemName,
        unitsText: inv.unitsText || getUnitLabel(inv.unitType || 'unit'),
        qty: +(parseFloat(inv.qty) || 0).toFixed(4),
        unitCost: rMoney(inv.unitCost),
        totalCost: rMoney(inv.totalCost)
      }];
    }

    function viewSingleSupplyInvoice(invId) {
      if (!requirePerm('supply.view')) return;
      invId = decId(invId);
      const inv = supplyInvoices.find(x => x.id === invId);
      if (!inv) return;
      if (inv.cancelled) { showToast('⚠️ هذا السند ملغي أصلاً.'); return; }
      SoundFX.view();
      const lines = getSupplyInvoiceLines(inv);
      const rowsHtml = lines.map((it, idx) => `
        <tr>
          <td style="border:1px solid var(--border-color); padding:6px;">${idx + 1}</td>
          <td style="border:1px solid var(--border-color); padding:6px;">${it.itemNo || '-'}</td>
          <td style="border:1px solid var(--border-color); padding:6px;">${itemNameHtml(it.itemName)}</td>
          <td style="border:1px solid var(--border-color); padding:6px;">${escHtml(it.unitsText || '-')}</td>
          <td style="border:1px solid var(--border-color); padding:6px;">${escHtml(safeQty(it.qty))}</td>
          <td style="border:1px solid var(--border-color); padding:6px;">${safeMoney(it.totalCost || 0)}</td>
        </tr>
      `).join('');
      document.getElementById('supplyInvModalTitle').textContent = `📄 فاتورة توريد (${escHtml(safeQty(inv.invoiceNo))})`;
      document.getElementById('supplyInvModalDetails').innerHTML = `
        <p>المورد: ${escHtml(inv.supplierName)} (${escHtml(inv.supplierCode)})</p>
        <p>التاريخ: ${formatAppDate(inv.date)}${inv.time ? ' ' + escHtml(formatTime12h(inv.time)) : ''}</p>
        <div class="table-container" style="margin-top:8px; margin-bottom:10px;">
          <table class="purple-table supplier-table">
            <thead>
              <tr>
                <th>م</th>
                <th>رقم الصنف</th>
                <th>اسم الصنف</th>
                <th>الوحدة</th>
                <th>الكمية</th>
                <th>إجمالي التكلفة</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <p>إجمالي الكميات: ${escHtml(safeQty(inv.qty))}</p>
        <p>إجمالي التكلفة: ${safeMoney(inv.totalCost)}</p>
      `;
      document.getElementById('supplyInvModalPrintBtn').onclick = () => printSingleSupplyInvoice(invId);
      document.getElementById('supplyInvoiceModal').classList.add('open');
    }

    function closeSupplyInvoiceModal() {
      document.getElementById('supplyInvoiceModal').classList.remove('open');
    }

    async function deleteSupplyInvoice(invId) {
      if (!(window.__bulkCtx ? requirePerm('supply.bulkDelete') : requirePerm('supply.delete'))) return;
      invId = decId(invId);
      const inv = supplyInvoices.find(x => x.id === invId);
      if (!inv) return;
      if (inv.cancelled) { showToast('⚠️ فاتورة التوريد هذه ملغية أصلاً.'); return; }
      const c = window.__bulkCtx ? { ok: true, reverse: true }
        : await uiConfirm('حذف فاتورة التوريد هذه؟', {});
      if (!c.ok) return;
      if (true) { // عكس الأثر تلقائي دائماً عند الإلغاء
        const lines = getSupplyInvoiceLines(inv).map(l => ({
          ...l, name: l.itemName, unitType: l.unitType || unitTypeFromLabel(l.unitsText)
        }));
        const plan = planReverseDocs([{ items: lines }], l => l.qty);
        if (!(await confirmReversePlan(plan, 'الفاتورة'))) return;
      }
      inv.cancelled = true; inv.cancelledAt = new Date().toISOString();
      saveAllToLocalStorage();
      refreshSupplierAccountView();
      renderStorageTable();
      renderLowStockTable();
      SoundFX.delete();
      showToast('🗑️ تم حذف فاتورة التوريد');
    }

    function printSingleSupplyInvoice(invId) {
      if (!requirePerm('supply.print')) return;
      invId = decId(invId);
      const inv = supplyInvoices.find(x => x.id === invId);
      if (!inv) return;
      const parts = buildSupplyInvoicePrint(inv);
      triggerSinglePrint(parts.html, parts.thermal);
    }

    function buildSupplyInvoicePrint(inv) {
      const lines = getSupplyInvoiceLines(inv);
      const fin = getSupplierFinancials(inv.supplierId);
      const html = `
        <div class="inv-watermark-wrap" style="${invoiceA4Style(720)}">
          ${cancelledPrintBanner(inv)}
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('فاتورة توريد', 8)}
          <div style="display:flex; justify-content:space-between; font-weight:bold; border-bottom:1px solid #000; padding-bottom:6px; margin-bottom:10px;">
            <span>رقم الفاتورة: ${escHtml(mlSeq(inv.invoiceNo))}</span>
            <span>التاريخ: ${formatAppDate(inv.date)}${inv.time ? ' ' + escHtml(formatTime12h(inv.time)) : ''}</span>
            <span>المورد: ${escHtml(inv.supplierName)} (${escHtml(inv.supplierCode)})</span>
          </div>
          <table class="inv-print-table" style="width:100%; border-collapse:collapse; text-align:center; margin-bottom:10px;">
            ${colgroupHtml(lines, [
              { header: 'رقم الصنف', get: it => it.itemNo || '-', min: 8, max: 15 },
              { header: 'اسم الصنف', name: true },
              { header: 'الوحدة', get: it => it.unitsText || getUnitLabel(inv.unitType || 'unit'), min: 9, max: 20 },
              { header: 'الكمية', get: it => it.qty, min: 7, max: 12 },
              { header: 'إجمالي التكلفة', get: it => safeMoney(it.totalCost || 0), min: 11, max: 20 }
            ], { tableEm: 46, nameMin: 32, nameMax: 44 })}
            <thead>
              <tr style="background:#eee;">
                <th style="border:1px solid #000; padding:5px;">رقم الصنف</th>
                <th style="border:1px solid #000; padding:5px;">اسم الصنف</th>
                <th style="border:1px solid #000; padding:5px;">الوحدة</th>
                <th style="border:1px solid #000; padding:5px;">الكمية</th>
                <th style="border:1px solid #000; padding:5px;">إجمالي التكلفة</th>
              </tr>
            </thead>
            <tbody>
              ${lines.map(it => `
                <tr>
                  <td style="border:1px solid #000; padding:5px;">${it.itemNo || '-'}</td>
                  <td style="border:1px solid #000; padding:5px;">${itemNameHtml(it.itemName)}</td>
                  <td style="border:1px solid #000; padding:5px;">${escHtml(it.unitsText || getUnitLabel(inv.unitType || 'unit'))}</td>
                  <td style="border:1px solid #000; padding:5px;">${escHtml(safeQty(it.qty))}</td>
                  <td style="border:1px solid #000; padding:5px;">${safeMoney(it.totalCost || 0)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div style="display:flex; justify-content:space-between; font-weight:900; margin-bottom:6px;">
            <span>مجموع الكميات: ${escHtml(safeQty(inv.qty))}</span>
            <span>إجمالي الفاتورة: ${safeMoney(inv.totalCost)}</span>
          </div>
          ${buildSupplierPrintSummaryFooter(inv.supplierId)}
          </div>
        </div>
      `;
      const thermalHtml = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('فاتورة توريد', getInvoiceTypeDesign(typeKey))}
        ${inv.cancelled ? '<div style="text-align:center;color:#dc2626;font-weight:900;font-size:20px;border:2px solid #dc2626;border-radius:6px;padding:2px;margin:4px 0">ملغي</div>' : ''}
        <div class="tr-meta">
          <div class="tr-meta-row"><span>رقم الفاتورة:</span><span>${escHtml(mlSeq(inv.invoiceNo))}</span></div>
          <div class="tr-meta-row"><span>التاريخ:</span><span>${formatAppDate(inv.date)}${inv.time ? ' ' + escHtml(formatTime12h(inv.time)) : ''}</span></div>
          <div class="tr-meta-row"><span>المورد:</span><span>${escHtml(inv.supplierName)}</span></div>
        </div>
        <table class="tr-table">
          ${colgroupHtml(lines, [
            { header: 'الصنف', name: true },
            { header: 'الوحدة', get: it => it.unitsText || getUnitLabel(inv.unitType || 'unit'), min: 12, max: 22 },
            { header: 'كمية', get: it => it.qty, min: 9, max: 15 },
            { header: 'التكلفة', get: it => safeMoney(it.totalCost || 0), min: 14, max: 26 }
          ], { tableEm: typeKey === 'cashier58' ? 18.5 : 24, nameMin: 35, nameMax: 42 })}
          <thead>
            <tr>
              <th style="text-align:right;">الصنف</th>
              <th>الوحدة</th>
              <th>كمية</th>
              <th>التكلفة</th>
            </tr>
          </thead>
          <tbody>
            ${lines.map(it => `
              <tr>
                <td class="tr-name">${itemNameHtml(it.itemName)}</td>
                <td class="tr-unit">${escHtml(it.unitsText || getUnitLabel(inv.unitType || 'unit'))}</td>
                <td>${escHtml(safeQty(it.qty))}</td>
                <td>${safeMoney(it.totalCost || 0)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="tr-totals">
          <div class="tr-total-row"><span>مجموع الكميات:</span><span>${escHtml(safeQty(inv.qty))}</span></div>
          <div class="tr-total-row tr-grand"><span>إجمالي الفاتورة:</span><span>${safeMoney(inv.totalCost)}</span></div>
          <div class="tr-total-row"><span>المستحق:</span><span>${safeMoney(fin.due)}</span></div>
          <div class="tr-total-row"><span>إجمالي المرتجعات:</span><span>${safeMoney(fin.returnsTotal)}</span></div>
          <div class="tr-total-row"><span>الباقي:</span><span>${safeMoney(fin.remaining)}</span></div>
        </div>
        <div class="tr-footer">***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      return { html, thermal: thermalHtml };
    }
