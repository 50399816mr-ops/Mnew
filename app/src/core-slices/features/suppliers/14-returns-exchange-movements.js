// الموردون: مرتجع المورد والتبديل وحركات الأصناف
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 13378-15291) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ============================================================
    //  الجولة السادسة: مرتجع المورد + تبديل السلع + حركات الأصناف
    //  كل سند محفوظ برقم، وحذفه يعكس أثره على المخزون وحساب المورد،
    //  وحساب المورد مشتق من مستنداته (توريد/تبديل/مرتجع/مدفوعات).
    // ============================================================
    let exchangeChooserActive = false;

    function docLineFromRec(rec, qty, extra) {
      return Object.assign({
        lineId: 'LINE-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
        recordId: rec.id, groupKey: rec.groupKey, itemNo: rec.itemNo,
        barcode: rec.barcode, barcodes: recBarcodes(rec), name: rec.name,
        unitType: rec.unitType, packFactor: pricingFactor(rec), qty
      }, extra || {});
    }
    // عكس أثر مستندات على المخزون: deltaOf(line) يعطي التغيير الأصلي، ونعكسه
    function planReverseDocs(docs, deltaOf) {
      const changes = [];
      // qa47: السند الملغي أثره معكوس أصلاً عند إلغائه — مسحه من العداد
      // (محدد/الكل) لا يعكس المخزون مرة ثانية؛ الفعال وحده يُعكس مرة واحدة
      (docs || []).filter(doc => !isCancelledDoc(doc)).forEach(doc => (doc.items || []).forEach(line => {
        changes.push({ line, delta: -deltaOf(line) });
      }));
      return planStockChange(changes);
    }
    async function confirmReversePlan(plan, noun) {
      if (plan.missing.length) {
        const msg = `⚠️ الصنف (${plan.missing[0].line.name || ''}) لم يعد موجوداً في المخزن، فلن يُعكس أثره على الأرصدة. هل تريد حذف ${noun} رغم ذلك؟`;
        const proceed = window.__bulkCtx
          ? (window.__bulkMissingWarned || (window.__bulkMissingWarned = true, (await uiConfirm(msg, { yesLabel: 'نعم، حذف رغم ذلك' })).ok))
          : confirm(msg);
        if (!proceed) return false;
      }
      if (plan.short.length) {
        SoundFX.warn();
        showToast(`⚠️ لا يمكن عكس الأرصدة: رصيد (${plan.short[0].rec.name}) الحالي أقل من المطلوب خصمه (${plan.short[0].need}).`);
        return false;
      }
      commitStockChange(plan.per);
      return true;
    }
    function refreshAfterDocChange() {
      renderStorageTable(); renderLowStockTable(); renderSuppliersTable();
      if (activeSupplierAccountId) refreshSupplierAccountView();
      if (typeof renderReports === 'function' && canDo('screen.reports')) renderReports();
    }

    // ---------- بحث بالاسم بطريقة % (الجولة السابعة) ----------
    // كلمات بينها %: يجب أن يحتوي الاسم كل الأجزاء بالترتيب؛ بلا %: احتواء عادي
    function itemNamePatternMatch(name, query) {
      const q = toEnglishDigits(query || '').trim().toLowerCase();
      if (!q) return true;
      const text = toEnglishDigits(name || '').toLowerCase();
      if (!q.includes('%') && !q.includes('*')) return text.includes(q);
      const tokens = q.split(/[%*]+/).map(x => x.trim()).filter(Boolean);
      if (!tokens.length) return true;
      let pos = 0;
      for (const tok of tokens) {
        const i = text.indexOf(tok, pos);
        if (i < 0) return false;
        pos = i + tok.length;
      }
      return true;
    }
    // صنف واحد لكل رقم صنف (المجمع من كل مورديه)
    function itemGroupsList() {
      const map = new Map();
      unitRecords.forEach(r => {
        const no = parseInt(r.itemNo, 10);
        if (!(no > 0)) return;
        if (!map.has(no)) map.set(no, { itemNo: no, name: r.name || '', groupKey: r.groupKey });
      });
      return Array.from(map.values()).sort((a, b) => a.itemNo - b.itemNo);
    }
    function showItemNameSuggestions(inputId, boxId, selectFnName) {
      const input = document.getElementById(inputId);
      const box = document.getElementById(boxId);
      if (!input || !box) return;
      const q = toEnglishDigits(input.value).trim();
      const matches = itemGroupsList().filter(g => itemNamePatternMatch(g.name, q)).slice(0, 60);
      if (!matches.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
      box.innerHTML = matches.map(g => `
        <div class="supplier-suggest-item" onclick="${selectFnName}(${g.itemNo})">
          <span>${escHtml(g.name)}</span>
          <span style="opacity:0.8; font-size:0.78rem;">رقم الصنف: ${escHtml(g.itemNo)}</span>
        </div>`).join('');
      box.style.display = 'block';
    }
    // مطابقة رقم مورد بصيغتيه: S-1 و 1
    function supplierCodeMatches(code, val) {
      const c = toEnglishDigits(code || '').trim().toLowerCase();
      const v = toEnglishDigits(val || '').trim().toLowerCase();
      if (!c || !v) return false;
      if (c === v) return true;
      const cd = c.replace(/\D/g, ''), vd = v.replace(/\D/g, '');
      return !!cd && !!vd && String(parseInt(cd, 10)) === String(parseInt(vd, 10));
    }
    function findSupplierByCodeInput(val) {
      const v = toEnglishDigits(val || '').trim();
      if (!v) return null;
      return suppliers.find(x => supplierCodeMatches(x.code, v)) || null;
    }

    // ---------- مرتجع المورد ----------
    let currentSupplierReturnItems = [];
    let lastSavedSupplierReturnNo = null;
    let supRetTargetKey = '';
    let supRetPricing = { rec: null, cost: 0 };
    let supRetReportSupplierId = null;

    function updateSupplierReturnBadge() {
      const b = document.getElementById('nextSupplierReturnNumberBadge');
      if (b) b.textContent = 'سند مرتجع مورد رقم: ' + mlSeq(supplierReturnSeqCounter);
      const d = document.getElementById('supRetDateBadge');
      if (d) d.textContent = '📅 ' + formatAppDate(localDateStr()) + '  ' + formatTime12h(localTimeStr());
    }
    async function resetSupplierReturnCounter() {
      if (!requirePerm('supRet.resetCounter')) return;
      if (counterResetBlocked(supplierReturns, 'مرتجعات الموردين')) return;
      const c = await uiConfirm('تصفير عداد مرتجعات الموردين؟ يبدأ السند التالي من رقم 1.' + counterResetDuplicateWarning(supplierReturns, 'مرتجعات الموردين'), { yesLabel: 'نعم، تصفير' });
      if (!c.ok) return;
      supplierReturnSeqCounter = 1;
      saveAllToLocalStorage();
      updateSupplierReturnBadge();
      SoundFX.delete();
      showToast('🔄 تم تصفير عداد مرتجعات الموردين، والسند التالي رقمه 1.');
    }
    function openSupplierReturnModal() {
      if (!requirePerm('supRet.open')) return;
      const sup = suppliers.find(s => String(s.id) === String(activeSupplierAccountId));
      if (!sup) { SoundFX.warn(); showToast('⚠️ افتح حساب المورد أولاً.'); return; }
      document.getElementById('supplierReturnTitle').textContent = `↩️ مرتجع للمورد: ${sup.name} (${sup.code})`;
      updateSupplierReturnBadge();
      renderCurrentSupplierReturnTable();
      document.getElementById('supplierReturnModal').classList.add('open');
      setTimeout(() => document.getElementById('supRetCode').focus(), 30);
    }
    function closeSupplierReturnModal() {
      document.getElementById('supplierReturnModal').classList.remove('open');
      if (activeSupplierAccountId) refreshSupplierAccountView();
    }
    function supplierCostForRec(rec, supplierId) {
      const sup = suppliers.find(s => String(s.id) === String(supplierId));
      const group = getGroupRecords(rec.groupKey);
      if (sup) {
        const k = supKey({ code: sup.code, name: sup.name });
        const e = (rec.supCosts || []).find(x => supKey(x) === k);
        if (e && parseFloat(e.cost) > 0) return parseFloat(e.cost);
      }
      return getUnitCostFromRecord(rec, group);
    }
    // جدول رصيد صغير بالأعلى مثل جدول أرصدة البيع: 3 صفوف أفقي RTL
    // (أسماء الوحدات، الأرصدة، الإجمالي بالحبة) ووحدات رصيدها أكبر من صفر فقط،
    // بعد خصم سطور المرتجع الحالي غير المحفوظة.
    function supRetStockTableHtml(rec) {
      const group = getGroupRecords(rec.groupKey);
      const draft = {};
      currentSupplierReturnItems.forEach(l => {
        if (String(l.groupKey) === String(rec.groupKey)) draft[l.unitType] = (draft[l.unitType] || 0) + (parseFloat(l.qty) || 0);
      });
      const units = group.map(r => ({ r, q: +(((parseFloat(r.qty) || 0) - (draft[r.unitType] || 0))).toFixed(4) }))
        .filter(u => u.q > 0);
      if (!units.length) {
        return `<table class="sale-stock-table"><tbody><tr><th>الرصيد</th></tr><tr><td>0</td></tr><tr class="sale-stock-total"><td>الإجمالي بالحبة: 0</td></tr></tbody></table>`;
      }
      const totalPieces = units.reduce((a, u) => a + u.q * (parseFloat(u.r.packFactor) || 1), 0);
      const names = units.map(u => {
        const sel = u.r.id === rec.id;
        return `<th class="${sel ? 'selected-unit' : ''}">${escHtml(getUnitLabel(u.r.unitType))}${sel ? ' ✔' : ''}</th>`;
      }).join('');
      const balances = units.map(u => {
        const sel = u.r.id === rec.id;
        return `<td class="${sel ? 'selected-unit' : ''}">${escHtml(safeQty(u.q))}</td>`;
      }).join('');
      const sizeCls = units.length >= 8 ? ' very-many-units' : (units.length >= 5 ? ' many-units' : '');
      return `<table class="sale-stock-table${sizeCls}"><tbody><tr>${names}</tr><tr>${balances}</tr><tr class="sale-stock-total"><td colspan="${units.length}">الإجمالي بالحبة: ${escHtml(safeQty(+totalPieces.toFixed(4)))}</td></tr></tbody></table>`;
    }
    function renderSupplierReturnPanels(rec, tg, source) {
      const stockBox = document.getElementById('supRetStockBox');
      if (!rec || !tg) {
        if (stockBox) stockBox.innerHTML = '';
        document.getElementById('supRetFactorVal').textContent = '---';
        document.getElementById('supRetCostVal').value = '0';
        supRetPricing = { rec: null, cost: 0 };
        calculateSupplierReturnTotal();
        return;
      }
      if (stockBox) stockBox.innerHTML = supRetStockTableHtml(rec);
      document.getElementById('supRetFactorVal').textContent = escHtml(safeQty(parseFloat(rec.packFactor) || 1));
      // الخلايا الثلاث يملأ بعضها بعضاً (دون مس ما يكتبه المستخدم الآن)
      if (source !== 'itemno') document.getElementById('supRetItemNo').value = String(rec.itemNo);
      if (source !== 'name') document.getElementById('supRetItemNameInput').value = rec.name || '';
      const bcInput = document.getElementById('supRetCode');
      if (!(source === 'barcode' && recHasBarcode(rec, toEnglishDigits(bcInput.value).trim()))) {
        bcInput.value = rec.barcode || '';
      }
      const cost = supplierCostForRec(rec, activeSupplierAccountId);
      supRetPricing = { rec, cost };
      document.getElementById('supRetCostVal').value = fmtMoneyField(cost);
      calculateSupplierReturnTotal();
    }
    function lookupSupplierReturnItem(source) {
      source = source || 'barcode';
      const sel = document.getElementById('supRetUnitSel');
      let tg = null, wantedUnit = '';
      if (source === 'barcode') {
        const code = toEnglishDigits(document.getElementById('supRetCode').value).trim();
        const rec = code ? findRecByBarcode(code) : null;
        if (rec) { tg = { mode: 'barcode', itemNo: rec.itemNo, group: getGroupRecords(rec.groupKey), rec }; wantedUnit = rec.unitType; }
      } else if (source === 'itemno') {
        const raw = toEnglishDigits(document.getElementById('supRetItemNo').value).trim();
        const n = /^\d+$/.test(raw) ? parseInt(raw, 10) : 0;
        const group = n > 0 ? unitRecords.filter(r => parseInt(r.itemNo, 10) === n).sort(unitSortFn) : [];
        if (group.length) {
          tg = { mode: 'itemno', itemNo: n, group, rec: null };
          wantedUnit = group.some(r => r.unitType === 'unit') ? 'unit' : group[group.length - 1].unitType;
        }
      } else if (source === 'unit') {
        const cur = supRetPricing.rec;
        const n = parseInt(toEnglishDigits(document.getElementById('supRetItemNo').value).trim(), 10);
        const group = cur ? getGroupRecords(cur.groupKey)
          : (n > 0 ? unitRecords.filter(r => parseInt(r.itemNo, 10) === n).sort(unitSortFn) : []);
        if (group.length) { tg = { mode: 'unit', itemNo: group[0].itemNo, group, rec: null }; wantedUnit = sel.value; }
      }
      if (!tg) {
        sel.innerHTML = '<option value="">---</option>';
        sel.disabled = true;
        supRetTargetKey = '';
        renderSupplierReturnPanels(null, null, source);
        return;
      }
      const key = tg.mode + ':' + tg.itemNo + ':' + (tg.rec ? tg.rec.id : '');
      if (key !== supRetTargetKey || source !== 'unit') {
        supRetTargetKey = key;
        sel.innerHTML = tg.group.map(r => `<option value="${escHtml(r.unitType)}">${escHtml(getUnitLabel(r.unitType))}</option>`).join('');
        if (wantedUnit && tg.group.some(r => r.unitType === wantedUnit)) sel.value = wantedUnit;
      }
      sel.disabled = false;
      const rec = tg.group.find(r => r.unitType === sel.value) || tg.rec || tg.group[0];
      if (rec && sel.value !== rec.unitType) sel.value = rec.unitType;
      renderSupplierReturnPanels(rec, tg, source);
    }
    function onSupRetNameInput() {
      showItemNameSuggestions('supRetItemNameInput', 'supRetNameSuggest', 'selectSupRetItem');
    }
    function selectSupRetItem(itemNo) {
      const box = document.getElementById('supRetNameSuggest');
      if (box) box.style.display = 'none';
      document.getElementById('supRetItemNo').value = String(itemNo);
      supRetTargetKey = '';
      lookupSupplierReturnItem('itemno');
    }
    function calculateSupplierReturnTotal() {
      const qty = parseEnFloat(document.getElementById('supRetQty').value);
      const cost = parseEnFloat(document.getElementById('supRetCostVal').value);
      document.getElementById('supRetLineTotal').textContent = money2(cost * qty);
    }
    function clearSupplierReturnScreen(focus) {
      if (arguments[1] !== '__internal' && !requirePerm('supRet.clear')) return;
      document.getElementById('supRetCode').value = '';
      document.getElementById('supRetItemNo').value = '';
      document.getElementById('supRetItemNameInput').value = '';
      const box = document.getElementById('supRetNameSuggest');
      if (box) box.style.display = 'none';
      document.getElementById('supRetQty').value = '1';
      supRetTargetKey = '';
      lookupSupplierReturnItem('barcode');
      if (focus) document.getElementById('supRetCode').focus();
    }
    function addItemToSupplierReturn() {
      if (!requirePerm('supRet.addLine')) return;
      const rec = supRetPricing.rec;
      const qty = parseEnFloat(document.getElementById('supRetQty').value);
      const cost = parseEnFloat(document.getElementById('supRetCostVal').value);
      if (!rec || !(qty > 0)) { SoundFX.warn(); showToast('⚠️ أدخل باركود أو رقم صنف صحيحًا وكمية أكبر من 0'); return; }
      if (cost < 0) { SoundFX.warn(); showToast('⚠️ التكلفة لا يمكن أن تكون سالبة.'); return; }
      currentSupplierReturnItems.unshift(docLineFromRec(rec, qty, {
        unitCost: rMoney(cost), totalCost: rMoney(cost * qty)
      }));
      document.getElementById('printCurrentSupplierReturnBtn').disabled = true;
      renderCurrentSupplierReturnTable();
      clearSupplierReturnScreen(true, '__internal');
      SoundFX.save();
      showToast(`✅ تمت إضافة (${rec.name}) إلى مرتجع المورد`);
    }
    function removeLineFromSupplierReturn(lineId) {
      if (!requirePermAny(['supRet.deleteLine','supRet.bulkDelete'])) return;
      lineId = decId(lineId);
      currentSupplierReturnItems = currentSupplierReturnItems.filter(x => x.lineId !== lineId);
      renderCurrentSupplierReturnTable();
      SoundFX.delete();
    }
    function editLineFromSupplierReturn(lineId) {
      if (!requirePerm('supRet.edit')) return;
      lineId = decId(lineId);
      const line = currentSupplierReturnItems.find(x => x.lineId === lineId);
      if (!line) return;
      currentSupplierReturnItems = currentSupplierReturnItems.filter(x => x.lineId !== lineId);
      renderCurrentSupplierReturnTable();
      document.getElementById('supRetCode').value = line.barcode || '';
      document.getElementById('supRetItemNo').value = String(line.itemNo || '');
      document.getElementById('supRetItemNameInput').value = line.name || '';
      supRetTargetKey = '';
      lookupSupplierReturnItem(line.barcode ? 'barcode' : 'itemno');
      const sel = document.getElementById('supRetUnitSel');
      if ([...sel.options].some(o => o.value === line.unitType)) { sel.value = line.unitType; lookupSupplierReturnItem('unit'); }
      document.getElementById('supRetQty').value = safeQty(line.qty);
      document.getElementById('supRetCostVal').value = fmtMoneyField(line.unitCost);
      calculateSupplierReturnTotal();
      document.getElementById('supRetQty').focus();
      showToast('✏️ عدّل الكمية/التكلفة ثم اضغط «إضافة إلى المرتجع».');
    }
    function renderCurrentSupplierReturnTable() {
      const tbody = document.getElementById('currentSupplierReturnTableBody');
      if (!tbody) return;
      const admin = isMasterAdmin();
      tbody.innerHTML = currentSupplierReturnItems.map(it => `
        <tr data-line-id="${escHtml(it.lineId)}">
          <td>${escHtml(it.barcode)}</td>
          <td>${escHtml(it.name)}</td>
          <td><span class="unit-badge invoice-unit-badge">${escHtml(getUnitLabel(it.unitType))}</span></td>
          <td>${money2(it.unitCost)}</td>
          <td>${escHtml(safeQty(it.qty))}</td>
          <td>${money2(it.totalCost)}</td>
          <td><button class="btn-yellow mini-btn" onclick="removeLineFromSupplierReturn('${encArg(it.lineId)}')">${t('thDelete')}</button></td>
          <td><button class="btn-yellow mini-btn "  onclick="editLineFromSupplierReturn('${encArg(it.lineId)}')">${t('thEdit')}</button></td>
        </tr>`).join('');
      const tq = currentSupplierReturnItems.reduce((a, x) => a + (Number(x.qty) || 0), 0);
      const tc = currentSupplierReturnItems.reduce((a, x) => a + (Number(x.totalCost) || 0), 0);
      document.getElementById('currentSupplierReturnTotalQty').textContent = +tq.toFixed(4);
      document.getElementById('currentSupplierReturnTotalCost').textContent = money2(tc);
      const stockBox = document.getElementById('supRetStockBox');
      if (stockBox && supRetPricing.rec) stockBox.innerHTML = supRetStockTableHtml(supRetPricing.rec);
      if (typeof bulkDecorateBody === 'function') bulkDecorateBody(tbody);
    }
    function saveSupplierReturnInvoice() {
      if (!requirePerm('supRet.save')) return;
      const sup = suppliers.find(s => String(s.id) === String(activeSupplierAccountId));
      if (!sup) { SoundFX.warn(); showToast('⚠️ افتح حساب المورد أولاً.'); return; }
      if (!currentSupplierReturnItems.length) { SoundFX.warn(); showToast('⚠️ المرتجع فارغ! أضف صنفًا واحدًا على الأقل.'); return; }
      const plan = planStockChange(currentSupplierReturnItems.map(l => ({ line: l, delta: -l.qty })));
      if (plan.missing.length) {
        SoundFX.warn();
        showToast(`⚠️ الصنف (${plan.missing[0].line.name}) لم يعد موجودًا في المخزن. احذفه من المرتجع أو أعد إدخاله.`);
        return;
      }
      if (plan.short.length) {
        SoundFX.warn();
        showToast(`⚠️ رصيد (${plan.short[0].rec.name}) الحالي أقل من الكمية المرتجعة للمورد (${plan.short[0].need}).`);
        return;
      }
      commitStockChange(plan.per);
      const now = new Date();
      const doc = {
        id: 'SRET-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        returnNo: (supplierReturnSeqCounter = mlNextNo(supplierReturnSeqCounter, supplierReturns, 'returnNo')),
        supplierId: sup.id, supplierCode: sup.code, supplierName: sup.name,
        date: localDateStr(now), time: localTimeStr(now),
        user: currentUser ? currentUser.username : 'master',
        totalQty: +currentSupplierReturnItems.reduce((a, x) => a + x.qty, 0).toFixed(4),
        totalCost: rMoney(currentSupplierReturnItems.reduce((a, x) => a + x.totalCost, 0)),
        items: currentSupplierReturnItems.map(x => ({ ...x }))
      };
      supplierReturns.unshift(doc);
      lastSavedSupplierReturnNo = doc.returnNo;
      supplierReturnSeqCounter += 1;
      currentSupplierReturnItems = [];
      const savedOk = saveAllToLocalStorage();
      renderCurrentSupplierReturnTable();
      updateSupplierReturnBadge();
      refreshAfterDocChange();
      if (!savedOk) { SoundFX.warn(); return; }
      clearSupplierReturnScreen(true, '__internal');
      document.getElementById('printCurrentSupplierReturnBtn').disabled = false;
      SoundFX.save();
      showToast(`✅ تم حفظ سند مرتجع المورد رقم ${mlSeq(doc.returnNo)} وخصم الكميات من المخزن والإجمالي من حساب المورد.`);
    }
    function buildSupplierReturnPrint(doc) {
      if (!Array.isArray(doc.items)) doc.items = [];
      const hasBarcode = doc.items.some(it => String(it.barcode || '').trim());
      const bcA4 = hasBarcode ? [{ header: 'الباركود', get: it => it.barcode, min: 7, max: 14 }] : [];
      const bcTh = hasBarcode ? [{ header: 'الباركود', get: it => it.barcode, min: 10, max: 24 }] : [];
      const html = `
        <div class="inv-watermark-wrap" style="${invoiceA4Style(720)}">
          ${cancelledPrintBanner(doc)}
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('مرتجع مورد', 6)}
          <div style="display:flex; justify-content:space-between; margin-bottom:10px; font-weight:bold; border-bottom:1px solid #000; padding-bottom:6px;">
            <span>رقم السند: ${escHtml(safeQty(mlSeq(doc.returnNo)))}</span>
            <span>التاريخ: ${escHtml(formatAppDate(doc.date))} ${escHtml(formatTime12h(doc.time))}</span>
            <span>المورد: ${escHtml(doc.supplierName || '')} (${escHtml(doc.supplierCode || '')})</span>
          </div>
          <table class="inv-print-table" style="width:100%; border-collapse:collapse; text-align:center; margin-bottom:12px;">
            ${colgroupHtml(doc.items, [...bcA4,
              { header: 'اسم الصنف', name: true },
              { header: 'الوحدة', get: it => getUnitLabel(it.unitType), min: 6, max: 12 },
              { header: 'التكلفة', get: it => money2(it.unitCost), min: 7, max: 12 },
              { header: 'الكمية', get: it => it.qty, min: 6, max: 10 },
              { header: 'إجمالي التكلفة', get: it => money2(it.totalCost), min: 8, max: 14 }
            ], { tableEm: 46, nameMin: 32, nameMax: 44 })}
            <thead><tr style="background:#eee;">
              ${hasBarcode ? `<th style="${PR_TH}">الباركود</th>` : ''}<th style="${PR_TH}">اسم الصنف</th><th style="${PR_TH}">الوحدة</th>
              <th style="${PR_TH}">التكلفة</th><th style="${PR_TH}">الكمية</th><th style="${PR_TH}">إجمالي التكلفة</th>
            </tr></thead>
            <tbody>${doc.items.map(it => `<tr>
              ${hasBarcode ? `<td class="inv-barcode" style="${PR_TH}">${escHtml(it.barcode)}</td>` : ''}<td style="${PR_TH}">${itemNameHtml(it.name)}</td><td style="${PR_TH}">${escHtml(getUnitLabel(it.unitType))}</td>
              <td style="${PR_TH}">${money2(it.unitCost)}</td><td style="${PR_TH}">${escHtml(safeQty(it.qty))}</td><td style="${PR_TH}">${money2(it.totalCost)}</td></tr>`).join('')}</tbody>
          </table>
          <div style="display:flex; justify-content:space-between; font-size:1.05rem; font-weight:900; border-top:2px solid #000; padding-top:6px;">
            <span>مجموع الكميات: ${escHtml(safeQty(doc.totalQty))}</span>
            <span>توتال التكلفة: ${money2(doc.totalCost)}</span>
          </div>
          ${buildSupplierPrintSummaryFooter(doc.supplierId)}
          </div>
        </div>`;
      const thermal = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('مرتجع مورد', getInvoiceTypeDesign(typeKey))}
        ${doc.cancelled ? '<div style="text-align:center;color:#dc2626;font-weight:900;font-size:20px;border:2px solid #dc2626;border-radius:6px;padding:2px;margin:4px 0">ملغي</div>' : ''}
        <div class="tr-meta">
          <div class="tr-meta-row"><span>رقم السند:</span><span>${escHtml(safeQty(mlSeq(doc.returnNo)))}</span></div>
          <div class="tr-meta-row"><span>التاريخ:</span><span>${escHtml(formatAppDate(doc.date))} ${escHtml(formatTime12h(doc.time))}</span></div>
          <div class="tr-meta-row"><span>المورد:</span><span>${escHtml(doc.supplierName || '')}</span></div>
        </div>
        <table class="tr-table">
          ${colgroupHtml(doc.items, [...bcTh,
            { header: 'الصنف', name: true },
            { header: 'الوحدة', get: it => getUnitLabel(it.unitType), min: 11, max: 20 },
            { header: 'كمية', get: it => it.qty, min: 9, max: 15 },
            { header: 'التكلفة', get: it => money2(it.unitCost), min: 10, max: 18 },
            { header: 'إجمالي', get: it => money2(it.totalCost), min: 13, max: 24 }
          ], { tableEm: typeKey === 'cashier58' ? 18.5 : 24, nameMin: 35, nameMax: 42 })}
          <thead><tr>${hasBarcode ? '<th>الباركود</th>' : ''}<th style="text-align:right;">الصنف</th><th>الوحدة</th><th>كمية</th><th>التكلفة</th><th>إجمالي</th></tr></thead>
          <tbody>${doc.items.map(it => `<tr>
            ${hasBarcode ? `<td class="tr-barcode">${escHtml(it.barcode)}</td>` : ''}
            <td class="tr-name">${itemNameHtml(it.name)}</td>
            <td class="tr-unit">${escHtml(getUnitLabel(it.unitType))}</td>
            <td>${escHtml(safeQty(it.qty))}</td><td>${money2(it.unitCost)}</td><td>${money2(it.totalCost)}</td></tr>`).join('')}
          </tbody>
        </table>
        <div class="tr-totals">
          <div class="tr-total-row"><span>مجموع الكميات:</span><span>${escHtml(safeQty(doc.totalQty))}</span></div>
          <div class="tr-total-row tr-grand"><span>إجمالي المرتجع:</span><span>${money2(doc.totalCost)}</span></div>
        </div>
        <div class="tr-footer">***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      return { html, thermal };
    }
    function printSupplierReturnByNo(no) {
      if (!requirePerm('supRet.print')) return;
      const doc = supplierReturns.find(x => x.returnNo === no);
      if (!doc) return;
      // qa38: الملغي يُطبع موسوماً (للعرض والطباعة فقط)، المنع للتعديل لا للطباعة
      SoundFX.print();
      const parts = buildSupplierReturnPrint(doc);
      printHtmlMulti(parts.html, parts.thermal);
    }
    function printLastSavedSupplierReturn() {
      if (!requirePerm('supRet.print')) return;
      if (lastSavedSupplierReturnNo) printSupplierReturnByNo(lastSavedSupplierReturnNo);
    }
    function openSupplierReturnsReport() {
      if (!requirePermAny(['supRet.report','reports.openSupplierReturns','suppliers.viewSupplierReturnsReport'])) return;
      // من حساب مورد: مرتجعاته فقط؛ من التقارير: كل الموردين
      const fromReports = document.getElementById('reportsScreen').classList.contains('active');
      supRetReportSupplierId = (!fromReports && activeSupplierAccountId) ? activeSupplierAccountId : null;
      SoundFX.view();
      renderSupplierReturnsReport();
      document.getElementById('supplierReturnsReportModal').classList.add('open');
    }
    function closeSupplierReturnsReport() { document.getElementById('supplierReturnsReportModal').classList.remove('open'); }
    function supplierReturnRowHtml(r, admin) {
      return `
        <tr data-report-kind="supplierReturns" data-report-id="${escHtml(r.returnNo)}">
          <td class="invoice-num-title">${escHtml(safeQty(mlSeq(r.returnNo)))}</td>
          <td>${escHtml(formatAppDate(r.date))} <small>${escHtml(formatTime12h(r.time))}</small></td>
          <td>${escHtml(r.supplierName || supplierNameOf(r.supplierId))}</td>
          <td>${escHtml(r.user || '')}</td>
          <td>${escHtml((r.items || []).length)}</td>
          <td>${escHtml(safeQty(r.totalQty))}</td>
          <td>${money2(r.totalCost)}</td>
          <td><button class="btn-yellow mini-btn" onclick="openSupplierReturnDetails(${escHtml(safeQty(r.returnNo))})">عرض</button></td>
          <td><button class="btn-yellow mini-btn "  onclick="openSupplierReturnEdit(${escHtml(safeQty(r.returnNo))})">${t('thEdit')}</button></td>
        </tr>`;
    }
    function renderSupplierReturnsReport() {
      const admin = isMasterAdmin();
      const list = supplierReturns.filter(r => !supRetReportSupplierId || String(r.supplierId) === String(supRetReportSupplierId));
      document.getElementById('supplierReturnsReportBody').innerHTML =
        list.map(r => supplierReturnRowHtml(r, admin)).join('') || '<tr><td colspan="9">لا توجد مرتجعات موردين بعد.</td></tr>';
      document.getElementById('supRetRepCount').textContent = list.length;
      document.getElementById('supRetRepQty').textContent = +activeDocs(list).reduce((a, r) => a + (Number(r.totalQty) || 0), 0).toFixed(4);
      document.getElementById('supRetRepCost').textContent = money2(activeDocs(list).reduce((a, r) => a + (Number(r.totalCost) || 0), 0));
    }
    function openSupplierReturnDetails(no) {
      if (!requirePerm('supRet.view')) return;
      const doc = supplierReturns.find(x => x.returnNo === no);
      if (!doc) return;
      SoundFX.view();
      document.getElementById('supplierReturnDetailsHeader').textContent =
        `↩️ تفاصيل سند مرتجع المورد رقم ${mlSeq(doc.returnNo)} (${formatAppDate(doc.date)} ${formatTime12h(doc.time)}) — المورد: ${doc.supplierName || ''}`;
      document.getElementById('supplierReturnDetailsBody').innerHTML = (doc.items || []).map(it => `
        <tr><td>${escHtml(it.barcode)}</td><td>${itemNameHtml(it.name)}</td><td>${escHtml(getUnitLabel(it.unitType))}</td>
        <td>${money2(it.unitCost)}</td><td>${escHtml(safeQty(it.qty))}</td><td>${money2(it.totalCost)}</td></tr>`).join('');
      document.getElementById('supplierReturnDetailsTotals').textContent =
        `مجموع الكميات: ${safeQty(doc.totalQty)} | توتال التكلفة: ${money2(doc.totalCost)}`;
      document.getElementById('supplierReturnDetailsPrintBtn').onclick = () => printSupplierReturnByNo(no);
      document.getElementById('supplierReturnDetailsModal').classList.add('open');
    }
    function closeSupplierReturnDetails() { document.getElementById('supplierReturnDetailsModal').classList.remove('open'); }
    let supplierReturnEditNo = null;
    let supplierReturnEditLines = [];
    function openSupplierReturnEdit(no) {
      if (!requirePerm('supRet.edit')) return;
      const doc = supplierReturns.find(x => x.returnNo === no);
      if (!doc) return;
      supplierReturnEditNo = no;
      supplierReturnEditLines = (doc.items || []).map(l => ({ ...l }));
      document.getElementById('supplierReturnEditHeader').textContent = `✏️ تعديل سند مرتجع المورد رقم ${no} (${formatAppDate(doc.date)})`;
      renderSupplierReturnEdit();
      document.getElementById('supplierReturnEditModal').classList.add('open');
    }
    function closeSupplierReturnEdit() { document.getElementById('supplierReturnEditModal').classList.remove('open'); supplierReturnEditNo = null; }
    function renderSupplierReturnEdit() {
      document.getElementById('supplierReturnEditBody').innerHTML = supplierReturnEditLines.map((l, i) => `
        <tr>
          <td>${escHtml(l.barcode)}</td><td>${escHtml(l.name)}</td><td>${escHtml(getUnitLabel(l.unitType))}</td>
          <td><input type="text" inputmode="decimal" class="input-green num-input" style="width:100px;text-align:center;" value="${escHtml(fmtMoneyField(l.unitCost))}" oninput="onSupplierReturnEditCost(${i}, this.value)" /></td>
          <td><input type="text" inputmode="decimal" class="input-green num-input" style="width:90px;text-align:center;" value="${escHtml(safeQty(l.qty))}" oninput="onSupplierReturnEditQty(${i}, this.value)" /></td>
          <td id="sreTot_${i}">${money2(l.unitCost * l.qty)}</td>
          <td><button class="btn-yellow mini-btn" onclick="removeSupplierReturnEditLine(${i})">${t('thDelete')}</button></td>
        </tr>`).join('');
      updateSupplierReturnEditTotals();
    }
    function onSupplierReturnEditQty(i, v) {
      supplierReturnEditLines[i].qty = parseEnFloat(v);
      const c = document.getElementById('sreTot_' + i);
      if (c) c.textContent = money2(supplierReturnEditLines[i].unitCost * supplierReturnEditLines[i].qty);
      updateSupplierReturnEditTotals();
    }
    function onSupplierReturnEditCost(i, v) {
      supplierReturnEditLines[i].unitCost = parseEnFloat(v);
      const c = document.getElementById('sreTot_' + i);
      if (c) c.textContent = money2(supplierReturnEditLines[i].unitCost * supplierReturnEditLines[i].qty);
      updateSupplierReturnEditTotals();
    }
    function removeSupplierReturnEditLine(i) {
      if (!requirePermAny(['supRet.edit','supRet.bulkDelete'])) return; supplierReturnEditLines.splice(i, 1); renderSupplierReturnEdit(); }
    function updateSupplierReturnEditTotals() {
      const q = supplierReturnEditLines.reduce((a, l) => a + (Number(l.qty) || 0), 0);
      const c = supplierReturnEditLines.reduce((a, l) => a + (Number(l.unitCost) || 0) * (Number(l.qty) || 0), 0);
      document.getElementById('supplierReturnEditTotals').textContent = `مجموع الكميات: ${+q.toFixed(4)} | توتال التكلفة: ${money2(c)}`;
    }
    function saveSupplierReturnEdit() {
      if (!requirePerm('supRet.edit')) return;
      const doc = supplierReturns.find(x => x.returnNo === supplierReturnEditNo);
      if (!doc || doc.cancelled) return;
      if (!supplierReturnEditLines.length) { SoundFX.warn(); showToast('⚠️ لا يمكن حفظ مرتجع بدون أصناف — استخدم حذف المحدد لحذف السند كاملاً.'); return; }
      if (supplierReturnEditLines.some(l => !(l.qty > 0) || l.unitCost < 0)) { SoundFX.warn(); showToast('⚠️ الكمية أكبر من 0 والتكلفة غير سالبة لكل صنف.'); return; }
      // أثر السند الأصلي خصم من المخزن؛ التعديل يطبق الفرق فقط
      const changes = (doc.items || []).map(old => {
        const nw = supplierReturnEditLines.find(l => l.lineId === old.lineId);
        return { line: old, delta: old.qty - (nw ? nw.qty : 0) };
      });
      const plan = planStockChange(changes);
      if (plan.short.length) {
        SoundFX.warn();
        showToast(`⚠️ لا يمكن زيادة كمية المرتجع: رصيد (${plan.short[0].rec.name}) الحالي أقل من المطلوب خصمه (${plan.short[0].need}).`);
        return;
      }
      commitStockChange(plan.per);
      doc.items = supplierReturnEditLines.map(l => ({ ...l, totalCost: rMoney(l.unitCost * l.qty) }));
      doc.totalQty = +doc.items.reduce((a, l) => a + l.qty, 0).toFixed(4);
      doc.totalCost = rMoney(doc.items.reduce((a, l) => a + l.totalCost, 0));
      doc.editedAt = localDateStr() + ' ' + localTimeStr();
      saveAllToLocalStorage();
      closeSupplierReturnEdit();
      renderSupplierReturnsReport();
      showReportSupplierReturnsPeriod(true);
      refreshAfterDocChange();
      SoundFX.save();
      showToast(`✅ تم تعديل سند مرتجع المورد ${mlSeq(doc.returnNo)} وتحديث الأرصدة وحساب المورد.`);
    }
    async function deleteSupplierReturn(no) {
      if (!(window.__bulkCtx ? requirePerm('supRet.bulkDelete') : requirePerm('supRet.delete'))) return;
      const doc = supplierReturns.find(x => x.returnNo === no);
      if (!doc) return;
      if (doc.cancelled) { showToast('⚠️ سند مرتجع المورد هذا ملغي أصلاً.'); return; }
      const c = window.__bulkCtx ? { ok: true, reverse: true }
        : await uiConfirm(`هل تريد حذف سند مرتجع المورد رقم ${no}؟`, {});
      if (!c.ok) return;
      if (true) { // عكس الأثر تلقائي دائماً عند الإلغاء
        const plan = planReverseDocs([doc], l => -l.qty);
        if (!(await confirmReversePlan(plan, 'السند'))) return;
      }
      doc.cancelled = true; doc.cancelledAt = new Date().toISOString();
      saveAllToLocalStorage();
      renderSupplierReturnsReport();
      showReportSupplierReturnsPeriod(true);
      refreshAfterDocChange();
      SoundFX.delete();
      showToast(`🗑️ تم حذف سند مرتجع المورد ${no}`);
    }
    function closeSupplierReturnsCounter() { document.getElementById('supplierReturnsCounterModal').classList.remove('open'); }
    async function clearSupplierReturnsRun(all) {
      if (!requirePerm('supRet.clearCounter')) return;
      let list, label;
      if (all) { list = supplierReturns.slice(); label = 'كل مرتجعات الموردين'; }
      else {
        const f = parseInt(toEnglishDigits(document.getElementById('supRetClearFrom').value).trim(), 10);
        const t2 = parseInt(toEnglishDigits(document.getElementById('supRetClearTo').value).trim(), 10);
        if (isNaN(f) && isNaN(t2)) { SoundFX.warn(); showToast('⚠️ اكتب رقم السند (من) و/أو (إلى)، أو استخدم زر مسح الكل.'); return; }
        let a = isNaN(f) ? t2 : f, b = isNaN(t2) ? f : t2;
        if (a > b) { const x = a; a = b; b = x; }
        list = supplierReturns.filter(r => mlSeq(r.returnNo) >= a && mlSeq(r.returnNo) <= b);
        label = `مرتجعات الموردين من ${a} إلى ${b}`;
      }
      if (!list.length) { SoundFX.warn(); showToast('⚠️ لا توجد مرتجعات مطابقة.'); return; }
      const reverse = document.getElementById('supRetClearReverse').checked;
      const c = await uiConfirm(`سيتم مسح ${label} (${list.length} سند)${all ? ' وتصفير عداد مرتجعات الموردين ليبدأ من 1' : ''}${reverse ? ' مع إعادة كمياتها للمخزون' : ' (دون تغيير الأرصدة)'}. هل أنت متأكد؟`);
      if (!c.ok) return;
      if (reverse) {
        const plan = planReverseDocs(list, l => -l.qty);
        if (!(await confirmReversePlan(plan, 'المرتجعات'))) return;
      }
      const ids = new Set(list.map(r => r.returnNo));
      supplierReturns = supplierReturns.filter(r => !ids.has(r.returnNo));
      if (all) supplierReturnSeqCounter = 1;
      saveAllToLocalStorage();
      closeSupplierReturnsCounter();
      renderSupplierReturnsReport();
      showReportSupplierReturnsPeriod(true);
      updateSupplierReturnBadge();
      refreshAfterDocChange();
      SoundFX.delete();
      showToast(`🗑️ تم مسح ${list.length} سند مرتجع مورد${all ? ' وتصفير العداد إلى 1' : ''}.`);
    }
    function reportSupplierReturnsPeriodList() {
      const from = document.getElementById('reportSupplierReturnsFrom').value || '';
      const to = document.getElementById('reportSupplierReturnsTo').value || '';
      if (!from && !to) return supplierReturns.slice();
      return selectRangeRecords(supplierReturns, r => r.date, r => Number(r.returnNo), from, to, null, null) || [];
    }
    function showReportSupplierReturnsPeriod(silent) {
      if (!canDo('reports.periodSupplierReturns')) { if (!silent) showPermDenied('reports.periodSupplierReturns'); return; }
      const body = document.getElementById('reportSupplierReturnsPeriodBody');
      if (!body) return;
      const sorted = reportSupplierReturnsPeriodList().slice()
        .sort((a, b) => String(a.date).localeCompare(String(b.date)) || (a.returnNo - b.returnNo));
      document.getElementById('reportSupplierReturnsPeriodTotal').textContent =
        safeMoney(activeDocs(sorted).reduce((a, r) => a + (parseFloat(r.totalCost) || 0), 0));
      const sumS = k => activeDocs(sorted).reduce((a, r) => a + (parseFloat(r[k]) || 0), 0);
      document.getElementById('repPerSupCount').textContent = activeDocs(sorted).reduce((a, r) => a + (r.items || []).length, 0);
      document.getElementById('repPerSupQty').textContent = safeQty(sumS('totalQty'));
      document.getElementById('repPerSupCost').textContent = safeMoney(sumS('totalCost'));
      body.innerHTML = sorted.map(r => supplierReturnRowHtml(r, true)).join('')
        || '<tr><td colspan="9">لا توجد مرتجعات موردين.</td></tr>';
      if (!silent) SoundFX.view();
    }
    function printReportSupplierReturnsPeriod() {
      if (!requirePerm('reports.periodSupplierReturnsPrint')) return;
      const sorted = reportSupplierReturnsPeriodList().slice()
        .sort((a, b) => String(a.date).localeCompare(String(b.date)) || (a.returnNo - b.returnNo));
      if (!sorted.length) { SoundFX.warn(); showToast('⚠️ لا توجد مرتجعات موردين للطباعة.'); return; }
      const parts = appendMultiPrintSummary(sorted.map(r => buildSupplierReturnPrint(r)), 'supplierReturns', sorted);
      const a4 = joinMultiA4Docs(parts);
      const thermal = typeKey => parts.map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
        .join('<div class="tr-page-break"></div>');
      openPrintChoiceModal(a4, thermal, true);
    }

    // ---------- تبديل السلع ----------
    // صنف الخصم: الكمية والمجموع بالسالب في الجدول والطباعة (الحساب الداخلي موجب)
    function exSignedQty(it) { return (it.mode === 'deduct' ? -1 : 1) * (parseFloat(it.qty) || 0); }
    function exSignedTotal(it) { return (it.mode === 'deduct' ? -1 : 1) * (parseFloat(it.totalCost) || 0); }
    const EX_ROWS = 10;
    let exRowKeys = new Array(EX_ROWS + 1).fill('');
    let exSellManual = new Array(EX_ROWS + 1).fill(false);
    let exVisibleRows = 1;
    let exCurrentGroupKey = '';
    let exPrevLoadedGroup = '';
    let exPricingAnchorRow = 0;
    let currentExchangeItems = [];
    let lastSavedExchangeNo = null;

    function exIn(prefix, i) { return document.getElementById(prefix + i); }
    function updateExchangeBadge() {
      const b = document.getElementById('nextExchangeNumberBadge');
      if (b) b.textContent = 'سند تبديل رقم: ' + mlSeq(exchangeSeqCounter);
      const d = document.getElementById('exchangeDateBadge');
      if (d) d.textContent = '📅 ' + formatAppDate(localDateStr()) + '  ' + formatTime12h(localTimeStr());
    }
    function prepareExchangeScreen() {
      const dateEl = document.getElementById('exDate');
      if (dateEl && !dateEl.value) dateEl.value = getTodayDate();
      const noEl = document.getElementById('exItemNo');
      if (noEl && !noEl.value.trim()) noEl.value = String(getNextSerialItemNo());
      updateExchangeBadge();
      renderCurrentExchangeTable();
      onExchangeItemNoInput();
    }
    function syncExchangeRowsVisibility() {
      let lastKeyed = 0;
      for (let i = 1; i <= EX_ROWS; i++) if (exRowKeys[i]) lastKeyed = i;
      if (lastKeyed > exVisibleRows) exVisibleRows = lastKeyed;
      if (exVisibleRows < 1) exVisibleRows = 1;
      for (let i = 1; i <= EX_ROWS; i++) {
        const row = document.getElementById('exRow' + i);
        if (!row) continue;
        row.classList.toggle('entry-row-hidden', i > exVisibleRows);
        row.classList.toggle('no-unit', !exRowKeys[i]);
      }
      const addBtn = document.getElementById('exAddUnitBtn');
      if (addBtn) addBtn.style.display = exVisibleRows >= EX_ROWS && exRowKeys[EX_ROWS] ? 'none' : '';
    }
    function updateExchangeRowLabels(i) {
      const key = exRowKeys[i];
      const nm = key ? getUnitLabel(key) : '';
      const sfx = nm ? ' ' + nm : ' الوحدة';
      document.getElementById('exLblBar' + i).textContent = 'باركود' + sfx;
      document.getElementById('exLblCost' + i).textContent = 'تكلفة' + sfx;
      document.getElementById('exLblSell' + i).textContent = 'بيع' + sfx;
      document.getElementById('exLblFac' + i).textContent = 'شد' + sfx;
      document.getElementById('exLblQty' + i).textContent = 'الكمية (' + (nm || 'الوحدة') + ')';
      exIn('exUnit', i).value = nm;
      syncExchangeRowsVisibility();
      const fac = exIn('exFactor', i);
      fac.readOnly = (key === 'unit');
      if (key === 'unit') fac.value = '1';
    }
    function addExchangeExtraBarcode(i, value) {
      // لا زر إضافة باركود في التبديل؛ تُستخدم داخلياً لعرض باركودات الصنف الموجودة
      const box = document.getElementById('exExtraBarcodes' + i);
      if (!box) return null;
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'input-green extra-barcode-input ex-extra-barcode';
      inp.placeholder = 'باركود إضافي للوحدة';
      if (value) inp.value = value;
      box.appendChild(inp);
      if (!value) inp.focus();
      return inp;
    }
    function getExchangeRowBarcodes(i) {
      const main = toEnglishDigits(exIn('exBarcode', i).value).trim();
      const extras = [...document.querySelectorAll('#exExtraBarcodes' + i + ' .ex-extra-barcode')]
        .map(el => toEnglishDigits(el.value).trim()).filter(Boolean);
      return cleanBarcodeList([main].concat(extras));
    }
    function setExchangeRowBarcodes(i, list) {
      const clean = cleanBarcodeList(list);
      exIn('exBarcode', i).value = clean[0] || '';
      const box = document.getElementById('exExtraBarcodes' + i);
      if (box) box.innerHTML = '';
      clean.slice(1).forEach(c => addExchangeExtraBarcode(i, c));
    }
    function clearExchangeRow(i) {
      if (typeof exAutoPrice !== 'undefined') delete exAutoPrice[i];
      ['exBarcode', 'exCost', 'exSell', 'exFactor', 'exQty'].forEach(p => { exIn(p, i).value = ''; });
      const box = document.getElementById('exExtraBarcodes' + i); if (box) box.innerHTML = '';
      exRowKeys[i] = '';
      exSellManual[i] = false;
      const mode = document.getElementById('exMode' + i); if (mode) mode.value = 'add';
      updateExchangeRowLabels(i);
    }
    function clearExchangeUnitRows() {
      for (let i = 1; i <= EX_ROWS; i++) clearExchangeRow(i);
      exVisibleRows = 1;
      for (let i = 1; i <= EX_ROWS; i++) { const c = document.getElementById('exSel' + i); if (c) c.checked = false; }
      syncExchangeRowsVisibility();
      updateExchangeDraftTotal();
    }
    function currentExchangeItemNo() {
      const n = parseInt(toEnglishDigits(document.getElementById('exItemNo').value).trim(), 10);
      return n > 0 ? n : 0;
    }
    let exAutoPrice = {};
    function exchangeExistingPiece(excludeRow) {
      const rows = [];
      for (let k = 1; k <= EX_ROWS; k++) {
        if (k === excludeRow || !exRowKeys[k]) continue;
        const f = exchangeRowFactor(k);
        if (f > 0) rows.push({ cost: parseEnFloat(exIn('exCost', k).value), sell: parseEnFloat(exIn('exSell', k).value), factor: f });
      }
      const raw = exchangeMarginRaw();
      const margin = raw === '' ? null : parseEnFloat(raw);
      let piece = autoNewUnitPiece(rows, margin);
      if (piece) return piece;
      const no = currentExchangeItemNo();
      const recs = no ? unitRecords.filter(r => parseInt(r.itemNo, 10) === no) : [];
      const recMargin = margin !== null ? margin
        : (groupMarginLocked(recs) ? groupLastMarginPct(recs) : null);
      return autoNewUnitPiece(recs.map(r => ({ cost: r.cost, sell: r.sell, factor: pricingFactor(r) })), recMargin);
    }
    function fillExchangeAutoPrice(i) {
      const piece = exAutoPrice[i];
      const f = exchangeRowFactor(i);
      if (!piece || !(f > 0)) return false;
      if (piece.pieceCost > 0) exIn('exCost', i).value = fmtMoneyField(piece.pieceCost * f);
      if (piece.pieceSell > 0) exIn('exSell', i).value = fmtMoneyField(piece.pieceSell * f);
      updateExchangeDraftTotal();
      return true;
    }
    function setExchangeRowUnit(i, key) {
      delete exAutoPrice[i];
      const prev = exRowKeys[i];
      if (prev && prev !== key) {
        ['exBarcode', 'exCost', 'exSell', 'exFactor', 'exQty'].forEach(p => { exIn(p, i).value = ''; });
        const box = document.getElementById('exExtraBarcodes' + i); if (box) box.innerHTML = '';
      }
      exRowKeys[i] = key;
      exSellManual[i] = false;
      updateExchangeRowLabels(i);
      if (prev === key) return;
      const no = currentExchangeItemNo();
      const rec = no ? unitRecords.find(r => parseInt(r.itemNo, 10) === no && r.unitType === key) : null;
      if (rec) {
        setExchangeRowBarcodes(i, recBarcodes(rec));
        exIn('exCost', i).value = fmtMoneyField(rec.cost);
        exIn('exSell', i).value = fmtMoneyField(rec.sell);
        exIn('exFactor', i).value = String(parseFloat(rec.packFactor) || 1);
        exIn('exQty', i).value = '0';
      } else {
        const piece = exchangeExistingPiece(i);
        if (piece) exAutoPrice[i] = piece;
      }
      if (key === 'unit') exIn('exFactor', i).value = '1';
      fillExchangeAutoPrice(i);
      updateExchangeDraftTotal();
    }
    function openExchangeUnitPicker(i) {
      if (!requirePermAny(['exchange.unitPicker','exchange.addUnit'])) return;
      const exclude = [];
      for (let k = 1; k <= EX_ROWS; k++) if (k !== i && exRowKeys[k]) exclude.push(exRowKeys[k]);
      openUnitPicker({
        exclude, current: exRowKeys[i],
        onPick: key => { setExchangeRowUnit(i, key); const c = exIn('exBarcode', i); if (c) { c.focus(); c.select && c.select(); } },
        onClear: exRowKeys[i] ? () => clearExchangeRow(i) : null
      });
    }
    function onExchangeUnitKey(e, i) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (e.key === 'Enter' && exRowKeys[i]) { const c = exIn('exBarcode', i); c.focus(); c.select && c.select(); }
        else openExchangeUnitPicker(i);
      }
    }
    function addExchangeUnitRow() {
      if (!requirePerm('exchange.addUnit')) return;
      if (!exRowKeys[exVisibleRows]) { openExchangeUnitPicker(exVisibleRows); return; }
      if (exVisibleRows >= EX_ROWS) { SoundFX.warn(); showToast('⚠️ وصلت للحد الأقصى من الوحدات في الصنف الواحد (' + EX_ROWS + ').'); return; }
      exVisibleRows++;
      syncExchangeRowsVisibility();
      openExchangeUnitPicker(exVisibleRows);
    }
    async function removeSelectedExchangeUnits() {
      if (!requirePerm('exchange.deleteUnit')) return;
      const sel = [];
      for (let i = 1; i <= EX_ROWS; i++) { const c = document.getElementById('exSel' + i); if (c && c.checked && i <= exVisibleRows) sel.push(i); }
      if (!sel.length) { SoundFX.warn(); showToast('⚠️ حدّد وحدة أولاً (مربع التحديد بجانبها) ثم اضغط حذف وحدة.'); return; }
      const r = await uiConfirm(`حذف ${sel.length} وحدة من شاشة تبديل السلع؟ (لا يُحذف شيء من المخزون)`, { yesLabel: 'نعم، حذف' });
      if (!r.ok) return;
      const snap = [];
      for (let i = 1; i <= EX_ROWS; i++) {
        if (sel.includes(i) || i > exVisibleRows) continue;
        snap.push({
          key: exRowKeys[i], manual: exSellManual[i], barcodes: getExchangeRowBarcodes(i),
          mode: document.getElementById('exMode' + i).value,
          v: ['exBarcode', 'exCost', 'exSell', 'exFactor', 'exQty'].map(p => exIn(p, i).value)
        });
      }
      for (let i = 1; i <= EX_ROWS; i++) clearExchangeRow(i);
      snap.forEach((s, idx) => {
        const i = idx + 1;
        exRowKeys[i] = s.key; exSellManual[i] = s.manual;
        ['exBarcode', 'exCost', 'exSell', 'exFactor', 'exQty'].forEach((p, k) => { exIn(p, i).value = s.v[k]; });
        setExchangeRowBarcodes(i, s.barcodes || []);
        document.getElementById('exMode' + i).value = s.mode || 'add';
        updateExchangeRowLabels(i);
      });
      exVisibleRows = Math.max(1, snap.length);
      syncExchangeRowsVisibility();
      updateExchangeDraftTotal();
      SoundFX.save();
      showToast('🗑️ تم حذف الوحدة من شاشة التبديل (المخزون لم يتأثر).');
    }
    function exchangeMarginRaw() { return toEnglishDigits(document.getElementById('exMarginPct').value).trim(); }
    // qa43: هامش تبديل سالب مرفوض صراحة
    document.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'exMarginPct' && parseEnFloat(exchangeMarginRaw()) < 0)
        showToast('⚠️ هامش الربح لا يكون سالباً.');
    });
    function exchangeRowFactor(i) {
      if (exRowKeys[i] === 'unit') return 1;
      const f = parseEnFloat(exIn('exFactor', i).value);
      return f > 0 ? f : 0;
    }
    function syncExchangePricing(anchorRow) {
      const i = anchorRow;
      if (!i || !exRowKeys[i]) return;
      const f = exchangeRowFactor(i);
      if (!(f > 0)) return;
      const cost = parseEnFloat(exIn('exCost', i).value);
      const sell = parseEnFloat(exIn('exSell', i).value);
      const raw = exchangeMarginRaw();
      const piece = unifiedPieceValues(cost, f, raw === '' ? null : parseEnFloat(raw), sell, 0);
      if (!(piece.pieceCost > 0) && !(piece.pieceSell > 0)) return;
      exPricingAnchorRow = i;
      if (raw !== '' && piece.pieceCost > 0) exIn('exSell', i).value = fmtMoneyField(piece.pieceSell * f);
      for (let k = 1; k <= EX_ROWS; k++) {
        if (k === i || !exRowKeys[k]) continue;
        const fk = exchangeRowFactor(k);
        if (!(fk > 0)) continue;
        if (piece.pieceCost > 0) exIn('exCost', k).value = fmtMoneyField(piece.pieceCost * fk);
        if (piece.pieceSell > 0) exIn('exSell', k).value = fmtMoneyField(piece.pieceSell * fk);
      }
      updateExchangeDraftTotal();
    }
    function onExchangeCostInput(i) { delete exAutoPrice[i]; exSellManual[i] = false; syncExchangePricing(i); }
    function onExchangeSellInput(i) {
      delete exAutoPrice[i];
      exSellManual[i] = exIn('exSell', i).value.trim() !== '';
      const m = deriveMarginPct(parseEnFloat(exIn('exCost', i).value), parseEnFloat(exIn('exSell', i).value));
      if (m !== null) document.getElementById('exMarginPct').value = fmtMarginField(m);
      syncExchangePricing(i);
    }
    function onExchangeFactorInput(i) {
      if (exAutoPrice[i] && fillExchangeAutoPrice(i)) return;
      syncExchangePricing(i);
    }
    function onExchangeMarginInput() {
      if (!requirePerm('exchange.margin')) return;
      if (parseEnFloat(exchangeMarginRaw()) < 0) { showToast('⚠️ هامش الربح لا يكون سالباً.'); return; }
      exSellManual.fill(false);
      let anchor = exPricingAnchorRow;
      if (!anchor || !exRowKeys[anchor] || !(parseEnFloat(exIn('exCost', anchor).value) > 0)) {
        anchor = 0;
        let bestF = Infinity;
        for (let i = 1; i <= EX_ROWS; i++) {
          if (!exRowKeys[i] || !(parseEnFloat(exIn('exCost', i).value) > 0)) continue;
          const f = exchangeRowFactor(i);
          if (f > 0 && f < bestF) { bestF = f; anchor = i; }
        }
      }
      if (anchor) syncExchangePricing(anchor);
    }
    function fillExchangeFromItemNo(num) {
      const alertBox = document.getElementById('exDeletedItemAlert');
      const newNotice = document.getElementById('exNewItemNotice');
      const banner = document.getElementById('exExistingBanner');
      const groupRecs = unitRecords.filter(r => parseInt(r.itemNo, 10) === num).sort(unitSortFn);
      if (groupRecs.length > 0) {
        alertBox.style.display = 'none';
        newNotice.style.display = 'none';
        const base = groupRecs.find(r => r.supplierCode || r.supplierName) || groupRecs[0];
        exCurrentGroupKey = base.groupKey;
        document.getElementById('exItemNo').value = String(num);
        document.getElementById('exName').value = base.name || '';
        document.getElementById('exSupplierCode').value = base.supplierCode || '';
        document.getElementById('exSupplierName').value = base.supplierName || '';
        const m = groupMarginPct(groupRecs);
        if (m !== null) document.getElementById('exMarginPct').value = fmtMarginField(m);
        if (exPrevLoadedGroup !== base.groupKey) clearExchangeUnitRows();
        exPrevLoadedGroup = base.groupKey;
        banner.style.display = 'flex';
        const stockTxt = groupRecs.map(r => `${getUnitLabel(r.unitType)}: ${safeQty(r.qty)}`).join(' | ');
        document.getElementById('exExistingMsg').textContent =
          `${t('existingFoundPrefix')}${num}${t('existingFoundSuffix')} (${stockTxt})`;
      } else {
        banner.style.display = 'none';
        if (exCurrentGroupKey) {
          exCurrentGroupKey = '';
          ['exName', 'exSupplierCode', 'exSupplierName'].forEach(id => { document.getElementById(id).value = ''; });
          exPrevLoadedGroup = '';
          clearExchangeUnitRows();
        }
        if (deletedItemNumbers.includes(num)) {
          alertBox.style.display = 'block';
          alertBox.textContent = `ℹ️ رقم الصنف (${num}) تم مسحه سابقاً وهو فارغ الآن — يمكنك كتابة صنف جديد مكانه.`;
        } else alertBox.style.display = 'none';
      }
    }
    function onExchangeBarcodeSearch() {
      const code = toEnglishDigits(document.getElementById('exBarcodeSearch').value).trim();
      const newNotice = document.getElementById('exNewItemNotice');
      const banner = document.getElementById('exExistingBanner');
      if (!code) { newNotice.style.display = 'none'; return; }
      const matched = findRecByBarcode(code);
      if (matched) {
        newNotice.style.display = 'none';
        fillExchangeFromItemNo(parseInt(matched.itemNo, 10));
      } else {
        banner.style.display = 'none';
        newNotice.style.display = 'block';
        newNotice.textContent = t('newItemNoticeText');
      }
    }
    function onExchangeItemNoInput() {
      const rawNo = toEnglishDigits(document.getElementById('exItemNo').value).trim();
      if (!rawNo) {
        document.getElementById('exDeletedItemAlert').style.display = 'none';
        document.getElementById('exExistingBanner').style.display = 'none';
        return;
      }
      fillExchangeFromItemNo(parseInt(rawNo, 10));
    }
    function openExchangeSupplierChooser() {
      if (!requirePerm('exchange.chooseSupplier')) return;
      if (!exCurrentGroupKey) { showToast('ℹ️ اختر صنفًا موجودًا أولاً (بالباركود أو برقم الصنف).'); return; }
      exchangeChooserActive = true;
      const prev = entryCurrentGroupKey;
      entryCurrentGroupKey = exCurrentGroupKey;
      openSupplierChooser(false);
      entryCurrentGroupKey = prev;
      if (!document.getElementById('supChooserModal').classList.contains('open')) exchangeChooserActive = false;
    }
    function clearExchangeForm(assignNextNo) {
      if (arguments[1] !== '__internal' && !requirePerm('exchange.clear')) return;
      ['exBarcodeSearch', 'exSupplierCode', 'exSupplierName', 'exName'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      clearExchangeUnitRows();
      document.getElementById('exMarginPct').value = '10';
      exPricingAnchorRow = 0;
      exCurrentGroupKey = '';
      exPrevLoadedGroup = '';
      document.getElementById('exDate').value = getTodayDate();
      document.getElementById('exExistingBanner').style.display = 'none';
      document.getElementById('exDeletedItemAlert').style.display = 'none';
      document.getElementById('exNewItemNotice').style.display = 'none';
      hideAllSupplierSuggestions();
      if (assignNextNo) document.getElementById('exItemNo').value = String(getNextSerialItemNo());
      document.getElementById('exBarcodeSearch').focus();
    }
    function exchangeCartTotals() {
      let add = 0, deduct = 0, qty = 0;
      currentExchangeItems.forEach(it => {
        qty += exSignedQty(it);
        if (it.mode === 'deduct') deduct += Number(it.totalCost) || 0;
        else add += Number(it.totalCost) || 0;
      });
      return { add: rMoney(add), deduct: rMoney(deduct), total: rMoney(add - deduct), qty: +qty.toFixed(4) };
    }
    function exchangeDraftFormTotal() {
      let total = 0, has = false;
      for (let i = 1; i <= EX_ROWS; i++) {
        if (!exRowKeys[i]) continue;
        const qty = parseEnFloat(exIn('exQty', i).value);
        if (!(qty > 0)) continue;
        has = true;
        const cost = parseEnFloat(exIn('exCost', i).value);
        total += (document.getElementById('exMode' + i).value === 'deduct' ? -1 : 1) * qty * cost;
      }
      return { total: rMoney(total), has };
    }
    function updateExchangeDraftTotal() {
      const el = document.getElementById('currentExchangeTotal');
      if (!el) return;
      const cart = exchangeCartTotals();
      const draft = exchangeDraftFormTotal();
      const shown = rMoney(cart.total + (draft.has ? draft.total : 0));
      el.textContent = safeMoney(shown);
      el.classList.toggle('exchange-total-neg', shown < 0);
      el.classList.toggle('exchange-total-pos', shown > 0);
      el.classList.toggle('exchange-total-zero', shown === 0);
      el.style.color = shown < 0 ? '#dc2626' : (shown > 0 ? '#16a34a' : '');
      const q = document.getElementById('currentExchangeTotalQty');
      if (q) q.textContent = cart.qty;
    }
    function renderCurrentExchangeTable() {
      const tbody = document.getElementById('currentExchangeTableBody');
      if (!tbody) return;
      const admin = isMasterAdmin();
      tbody.innerHTML = currentExchangeItems.map(it => `
        <tr data-line-id="${escHtml(it.lineId)}">
          <td>${escHtml(it.barcode)}</td>
          <td>${escHtml(it.name)}</td>
          <td>${escHtml(it.supplierName || '')}${it.supplierCode ? ' (' + escHtml(it.supplierCode) + ')' : ''}</td>
          <td><span class="unit-badge invoice-unit-badge">${escHtml(getUnitLabel(it.unitType))}</span></td>
          <td>${it.mode === 'deduct' ? 'خصم' : 'إضافة'}</td>
          <td>${money2(it.unitCost)}</td>
          <td>${escHtml(safeQty(exSignedQty(it)))}</td>
          <td>${money2(exSignedTotal(it))}</td>
          <td><button class="btn-yellow mini-btn "  onclick="editLineFromExchange('${encArg(it.lineId)}')">${t('thEdit')}</button></td>
          <td><button class="btn-yellow mini-btn" onclick="removeLineFromExchange('${encArg(it.lineId)}')">${t('thDelete')}</button></td>
        </tr>`).join('');
      if (typeof bulkDecorateBody === 'function') bulkDecorateBody(tbody);
      updateExchangeDraftTotal();
    }
    function removeLineFromExchange(lineId) {
      if (!requirePermAny(['exchange.deleteLine','exchange.bulkDelete'])) return;
      lineId = decId(lineId);
      currentExchangeItems = currentExchangeItems.filter(x => x.lineId !== lineId);
      renderCurrentExchangeTable();
      SoundFX.delete();
    }
    function editLineFromExchange(lineId) {
      if (!requirePerm('exchange.edit')) return;
      lineId = decId(lineId);
      const line = currentExchangeItems.find(x => x.lineId === lineId);
      if (!line) return;
      currentExchangeItems = currentExchangeItems.filter(x => x.lineId !== lineId);
      renderCurrentExchangeTable();
      fillExchangeFromItemNo(parseInt(line.itemNo, 10));
      document.getElementById('exSupplierCode').value = line.supplierCode || '';
      document.getElementById('exSupplierName').value = line.supplierName || '';
      clearExchangeUnitRows();
      exVisibleRows = 1;
      setExchangeRowUnit(1, line.unitType);
      setExchangeRowBarcodes(1, line.barcodes && line.barcodes.length ? line.barcodes : [line.barcode]);
      exIn('exCost', 1).value = fmtMoneyField(line.unitCost);
      exIn('exSell', 1).value = fmtMoneyField(line.unitSell || 0);
      exIn('exFactor', 1).value = String(line.packFactor || 1);
      exIn('exQty', 1).value = safeQty(line.qty);
      document.getElementById('exMode1').value = line.mode === 'deduct' ? 'deduct' : 'add';
      syncExchangeRowsVisibility();
      updateExchangeDraftTotal();
      exIn('exQty', 1).focus();
      showToast('✏️ عدّل ثم اضغط «إضافة إلى السند».');
    }
    function addExchangeItemToInvoice() {
      if (!requirePerm('exchange.addLine')) return;
      let itemNo = parseInt(toEnglishDigits(document.getElementById('exItemNo').value).trim(), 10);
      if (!itemNo || itemNo <= 0) itemNo = getNextSerialItemNo();
      const supplierCode = toEnglishDigits(document.getElementById('exSupplierCode').value).trim();
      const supplierName = toEnglishDigits(document.getElementById('exSupplierName').value).trim();
      const exDate = document.getElementById('exDate').value || getTodayDate();
      const name = toEnglishDigits(document.getElementById('exName').value).trim();
      if (!name) { SoundFX.warn(); showToast('⚠️ يرجى إدخال اسم الصنف!'); return; }
      if (!supplierCode && !supplierName) { SoundFX.warn(); showToast('⚠️ اختر مورداً للصنف أولاً.'); return; }
      const supObj = suppliers.find(s =>
        (supplierCode && String(s.code).toLowerCase() === supplierCode.toLowerCase()) ||
        (supplierName && String(s.name).toLowerCase() === supplierName.toLowerCase()));
      if (!supObj) { SoundFX.warn(); showToast('⚠️ المورد غير مسجل في شاشة الموردين — أضفه أولاً حتى يُحسب التبديل في حسابه.'); return; }
      const existingGroup = unitRecords.filter(r => parseInt(r.itemNo, 10) === itemNo);
      const wasExisting = existingGroup.length > 0;
      const groupKey = wasExisting ? existingGroup[0].groupKey : `ITEM-${itemNo}`;
      const rows = [];
      for (let i = 1; i <= EX_ROWS; i++) {
        const key = exRowKeys[i];
        const barcodes = getExchangeRowBarcodes(i);
        const barcode = barcodes[0] || '';
        const costRaw = toEnglishDigits(exIn('exCost', i).value).trim();
        const sellRaw = toEnglishDigits(exIn('exSell', i).value).trim();
        const qtyRaw = toEnglishDigits(exIn('exQty', i).value).trim();
        const facRaw = toEnglishDigits(exIn('exFactor', i).value).trim();
        if (!key) {
          if (barcode || costRaw || sellRaw || qtyRaw) {
            SoundFX.warn(); showToast(`⚠️ اختر الوحدة في السطر ${i} أولاً (اضغط على خلية الوحدة).`);
            exIn('exUnit', i).focus();
            return;
          }
          continue;
        }
        if (!(barcode || costRaw || sellRaw || qtyRaw)) {
          SoundFX.warn(); showToast(`⚠️ السطر ${i} (${getUnitLabel(key)}) فارغ — املأ بياناته أو احذفه بزر «حذف وحدة».`);
          return;
        }
        if (!barcode) { SoundFX.warn(); showToast(`⚠️ أدخل باركود الوحدة (${getUnitLabel(key)}).`); exIn('exBarcode', i).focus(); return; }
        if (qtyRaw === '' || !(parseEnFloat(qtyRaw) > 0)) { SoundFX.warn(); showToast(`⚠️ أدخل كمية أكبر من 0 للوحدة (${getUnitLabel(key)}).`); exIn('exQty', i).focus(); return; }
        rows.push({
          i, key, barcode, barcodes, cost: parseEnFloat(costRaw), sell: parseEnFloat(sellRaw),
          qty: parseEnFloat(qtyRaw), facRaw, mode: document.getElementById('exMode' + i).value === 'deduct' ? 'deduct' : 'add'
        });
      }
      if (!rows.length) { SoundFX.warn(); showToast('⚠️ أدخل بيانات وحدة واحدة على الأقل.'); return; }
      if (rows.some(r => r.qty < 0 || r.cost < 0 || r.sell < 0)) { SoundFX.warn(); showToast('⚠️ لا يمكن إدخال قيم سالبة.'); return; }
      const finalKeys = new Set([...existingGroup.map(r => r.unitType), ...rows.map(r => r.key)]);
      for (const r of rows) {
        const old = existingGroup.find(x => x.unitType === r.key);
        let f = parseEnFloat(r.facRaw);
        if (r.key === 'unit') f = 1;
        else if (!(f > 0)) {
          f = old ? (parseFloat(old.packFactor) || 0) : 0;
          if (!(f > 0)) f = DEFAULT_UNIT_FACTORS[r.key] || 0;
        }
        if (!(f > 0)) {
          if (finalKeys.size === 1) f = 1;
          else { SoundFX.warn(); showToast(`⚠️ حدد "الشد" للوحدة (${getUnitLabel(r.key)}).`); exIn('exFactor', r.i).focus(); return; }
        }
        r.factor = f;
      }
      const finalBarcodes = {};
      existingGroup.forEach(r => { finalBarcodes[r.unitType] = recBarcodes(r); });
      rows.forEach(r => { if (r.barcodes.length) finalBarcodes[r.key] = r.barcodes; });
      const clashMsg = findBarcodeConflict(itemNo, finalBarcodes);
      if (clashMsg) { SoundFX.warn(); showToast('⚠️ ' + clashMsg); return; }
      if (!wasExisting && deletedItemNumbers.includes(itemNo) &&
          !confirm(`⚠️ الرقم ${itemNo} كان لصنف محذوف سابقاً. إعادة استخدامه قد تخلط السجلات القديمة. هل تريد المتابعة؟`)) return;
      // الصنف الجديد يُحفظ في التخزين بكامل بياناته حتى لو أصبح رصيده صفراً؛
      // الكمية نفسها لا تُطبق إلا عند حفظ سند التبديل.
      const prevByFactor = existingGroup.slice().sort((a, b) => pricingFactor(a) - pricingFactor(b));
      const prevCostAnchor = prevByFactor.find(r => (parseFloat(r.cost) || 0) > 0);
      const prevSellAnchor = prevByFactor.find(r => (parseFloat(r.sell) || 0) > 0);
      const keepPieceCost = prevCostAnchor ? (parseFloat(prevCostAnchor.cost) || 0) / pricingFactor(prevCostAnchor) : 0;
      const keepPieceSell = prevSellAnchor ? (parseFloat(prevSellAnchor.sell) || 0) / pricingFactor(prevSellAnchor) : 0;
      existingGroup.forEach(r => { r.name = name; r.supplierCode = supplierCode; r.supplierName = supplierName; });
      const supEntry = { code: supplierCode, name: supplierName };
      rows.forEach(r => {
        let rec = unitRecords.find(x => x.groupKey === groupKey && x.unitType === r.key);
        if (!rec) {
          rec = { id: `${itemNo}-${r.key}-${Date.now()}`, itemNo, groupKey, unitType: r.key, qty: 0, lastSale: '-', lastIn: exDate, supCosts: [] };
          unitRecords.push(rec);
        }
        Object.assign(rec, {
          name, packFactor: r.factor, supplierCode, supplierName,
          cost: r.cost, sell: r.sell,
          lastIn: r.mode === 'add' ? exDate : (rec.lastIn || exDate)
        });
        setRecBarcodes(rec, r.barcodes.length ? r.barcodes : (recBarcodes(rec).length ? recBarcodes(rec) : [`${itemNo}-${r.key.toUpperCase()}`]));
        r.rec = rec;
      });
      const costRows = rows.filter(r => r.cost > 0);
      const sellRows = rows.filter(r => r.sell > 0);
      const anchorRow = costRows.find(r => r.i === exPricingAnchorRow)
        || costRows.slice().sort((a, b) => a.factor - b.factor)[0]
        || sellRows.find(r => r.i === exPricingAnchorRow)
        || sellRows.slice().sort((a, b) => a.factor - b.factor)[0] || null;
      if (anchorRow) {
        const marginRaw = exchangeMarginRaw();
        unifyGroupPricing(unitRecords.filter(r => r.groupKey === groupKey), {
          anchorCost: anchorRow.cost, anchorFactor: anchorRow.factor, anchorSell: anchorRow.sell,
          marginPct: marginRaw === '' ? null : parseEnFloat(marginRaw),
          keepPieceCost, keepPieceSell, supplier: supEntry, date: exDate
        });
      }
      unitRecords.filter(r => r.groupKey === groupKey).forEach(r => {
        if (!(r.supCosts || []).some(x => supKey(x) === supKey(supEntry))) {
          upsertSupCost(r, supEntry, r.cost, exDate, r.sell, groupMarginPct(unitRecords.filter(x => x.groupKey === groupKey)));
        }
      });
      deletedItemNumbers = deletedItemNumbers.filter(n => n !== itemNo);
      rows.forEach(r => {
        currentExchangeItems.unshift(docLineFromRec(r.rec, r.qty, {
          mode: r.mode, unitCost: rMoney(r.cost), unitSell: rMoney(r.sell),
          totalCost: rMoney(r.qty * r.cost),
          supplierId: supObj.id, supplierCode: supObj.code, supplierName: supObj.name
        }));
      });
      saveAllToLocalStorage();
      renderStorageTable();
      renderLowStockTable();
      const _pce2=document.getElementById('printCurrentExchangeBtn'); if(_pce2) _pce2.disabled = true;
      renderCurrentExchangeTable();
      clearExchangeForm(true, '__internal');
      SoundFX.save();
      showToast(`✅ تمت إضافة (${name}) إلى سند التبديل وحفظه في التخزين.`);
    }
    async function saveExchangeInvoice() {
      if (!requirePerm('exchange.save')) return;
      if (!currentExchangeItems.length) { SoundFX.warn(); showToast('⚠️ سند التبديل فارغ! أضف صنفًا واحدًا على الأقل بزر «إضافة إلى السند».'); return; }
      const totals = exchangeCartTotals();
      if (totals.total < 0) {
        SoundFX.warn();
        showToast(`⚠️ تحذير: توتال سند التبديل بالسالب (${safeMoney(totals.total)}) — توتال تكلفة الخصم أكبر من توتال الإضافة، ولا يمكن حفظ السند. أضف أصناف إضافة أو عدّل الكميات/التكلفة.`);
        updateExchangeDraftTotal();
        return;
      }
      const plan = planStockChange(currentExchangeItems.map(l => ({ line: l, delta: l.mode === 'deduct' ? -l.qty : l.qty })));
      if (plan.missing.length) {
        SoundFX.warn();
        showToast(`⚠️ الصنف (${plan.missing[0].line.name}) لم يعد موجودًا في المخزن. احذفه من السند أو أعد إدخاله.`);
        return;
      }
      if (plan.short.length) {
        SoundFX.warn();
        showToast(`⚠️ رصيد (${plan.short[0].rec.name}) الحالي أقل من كمية الخصم (${plan.short[0].need}).`);
        return;
      }
      let excessToSupplier = true;
      if (totals.total > 0) excessToSupplier = await askExchangeExcess(totals.total);
      commitStockChange(plan.per);
      const now = new Date();
      const doc = {
        excessToSupplier, excessAmount: totals.total > 0 ? totals.total : 0,
        id: 'EXCH-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        exchangeNo: (exchangeSeqCounter = mlNextNo(exchangeSeqCounter, exchangeDocs, 'exchangeNo')),
        date: document.getElementById('exDate').value || localDateStr(now),
        time: localTimeStr(now),
        user: currentUser ? currentUser.username : 'master',
        totalQty: totals.qty, totalAdd: totals.add, totalDeduct: totals.deduct, totalCost: totals.total,
        items: currentExchangeItems.map(x => ({ ...x }))
      };
      exchangeDocs.unshift(doc);
      lastSavedExchangeNo = doc.exchangeNo;
      exchangeSeqCounter += 1;
      currentExchangeItems = [];
      const savedOk = saveAllToLocalStorage();
      renderCurrentExchangeTable();
      updateExchangeBadge();
      refreshAfterDocChange();
      if (!savedOk) { SoundFX.warn(); return; }
      const _pce=document.getElementById('printCurrentExchangeBtn'); if(_pce) _pce.disabled = false;
      SoundFX.save();
      showToast(`✅ تم حفظ سند تبديل السلع رقم ${mlSeq(doc.exchangeNo)} بتوتال ${safeMoney(doc.totalCost)} وتحديث الأرصدة وحسابات الموردين.`);
    }
    function buildExchangePrint(doc) {
      if (!Array.isArray(doc.items)) doc.items = [];
      const hasBarcode = doc.items.some(it => String(it.barcode || '').trim());
      const bcA4 = hasBarcode ? [{ header: 'الباركود', get: it => it.barcode, min: 7, max: 14 }] : [];
      const bcTh = hasBarcode ? [{ header: 'الباركود', get: it => it.barcode, min: 10, max: 24 }] : [];
      const html = `
        <div class="inv-watermark-wrap" style="${invoiceA4Style(760)}">
          ${cancelledPrintBanner(doc)}
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('سند تبديل سلع', 6)}
          <div style="display:flex; justify-content:space-between; margin-bottom:10px; font-weight:bold; border-bottom:1px solid #000; padding-bottom:6px;">
            <span>رقم السند: ${escHtml(safeQty(mlSeq(doc.exchangeNo)))}</span>
            <span>التاريخ: ${escHtml(formatAppDate(doc.date))} ${escHtml(formatTime12h(doc.time))}</span>
            <span>المستخدم: ${escHtml(doc.user || '')}</span>
          </div>
          <table class="inv-print-table" style="width:100%; border-collapse:collapse; text-align:center; margin-bottom:12px;">
            ${colgroupHtml(doc.items, [...bcA4,
              { header: 'اسم الصنف', name: true },
              { header: 'المورد', get: it => it.supplierName || '', min: 8, max: 16 },
              { header: 'الوحدة', get: it => getUnitLabel(it.unitType), min: 6, max: 12 },
              { header: 'خصم / إضافة', get: it => it.mode === 'deduct' ? 'خصم' : 'إضافة', min: 7, max: 12 },
              { header: 'التكلفة', get: it => money2(it.unitCost), min: 7, max: 12 },
              { header: 'الكمية', get: it => safeQty(exSignedQty(it)), min: 6, max: 10 },
              { header: 'توتال التكلفة', get: it => money2(exSignedTotal(it)), min: 8, max: 14 }
            ], { tableEm: 46, nameMin: 30 })}
            <thead><tr style="background:#eee;">
              ${hasBarcode ? `<th style="${PR_TH}">الباركود</th>` : ''}<th style="${PR_TH}">اسم الصنف</th><th style="${PR_TH}">المورد</th><th style="${PR_TH}">الوحدة</th>
              <th style="${PR_TH}">خصم / إضافة</th><th style="${PR_TH}">التكلفة</th><th style="${PR_TH}">الكمية</th><th style="${PR_TH}">توتال التكلفة</th>
            </tr></thead>
            <tbody>${doc.items.map(it => `<tr>
              ${hasBarcode ? `<td class="inv-barcode" style="${PR_TH}">${escHtml(it.barcode)}</td>` : ''}<td style="${PR_TH}">${itemNameHtml(it.name)}</td>
              <td style="${PR_TH}">${escHtml(it.supplierName || '')}</td><td style="${PR_TH}">${escHtml(getUnitLabel(it.unitType))}</td>
              <td style="${PR_TH}">${it.mode === 'deduct' ? 'خصم' : 'إضافة'}</td><td style="${PR_TH}">${money2(it.unitCost)}</td>
              <td style="${PR_TH}">${escHtml(safeQty(exSignedQty(it)))}</td><td style="${PR_TH}">${money2(exSignedTotal(it))}</td></tr>`).join('')}</tbody>
          </table>
          <div style="display:flex; justify-content:space-between; font-size:1.05rem; font-weight:900; border-top:2px solid #000; padding-top:6px;">
            <span>توتال الخصم: ${money2(doc.totalDeduct)}</span>
            <span>توتال الإضافة: ${money2(doc.totalAdd)}</span>
            <span style="border:3px solid ${(parseFloat(doc.totalCost) || 0) < 0 ? '#dc2626' : ((parseFloat(doc.totalCost) || 0) > 0 ? '#16a34a' : '#94a3b8')}; border-radius:6px; padding:2px 10px;">توتال السند: ${money2(doc.totalCost)}</span>
          </div>
          </div>
        </div>`;
      const thermal = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('سند تبديل سلع', getInvoiceTypeDesign(typeKey))}
        ${doc.cancelled ? '<div style="text-align:center;color:#dc2626;font-weight:900;font-size:20px;border:2px solid #dc2626;border-radius:6px;padding:2px;margin:4px 0">ملغي</div>' : ''}
        <div class="tr-meta">
          <div class="tr-meta-row"><span>رقم السند:</span><span>${escHtml(safeQty(mlSeq(doc.exchangeNo)))}</span></div>
          <div class="tr-meta-row"><span>التاريخ:</span><span>${escHtml(formatAppDate(doc.date))} ${escHtml(formatTime12h(doc.time))}</span></div>
        </div>
        <table class="tr-table">
          ${colgroupHtml(doc.items, [...bcTh,
            { header: 'الصنف', name: true },
            { header: 'الوحدة', get: it => getUnitLabel(it.unitType), min: 10, max: 18 },
            { header: 'خصم/إضافة', get: it => it.mode === 'deduct' ? 'خصم' : 'إضافة', min: 10, max: 18 },
            { header: 'كمية', get: it => safeQty(exSignedQty(it)), min: 8, max: 14 },
            { header: 'إجمالي', get: it => money2(exSignedTotal(it)), min: 12, max: 22 }
          ], { tableEm: typeKey === 'cashier58' ? 18.5 : 24, nameMin: 33 })}
          <thead><tr>${hasBarcode ? '<th>الباركود</th>' : ''}<th style="text-align:right;">الصنف</th><th>الوحدة</th><th>خصم/إضافة</th><th>كمية</th><th>إجمالي</th></tr></thead>
          <tbody>${doc.items.map(it => `<tr>
            ${hasBarcode ? `<td class="tr-barcode">${escHtml(it.barcode)}</td>` : ''}
            <td class="tr-name">${itemNameHtml(it.name)}</td>
            <td class="tr-unit">${escHtml(getUnitLabel(it.unitType))}</td>
            <td>${it.mode === 'deduct' ? 'خصم' : 'إضافة'}</td>
            <td>${escHtml(safeQty(exSignedQty(it)))}</td><td>${money2(exSignedTotal(it))}</td></tr>`).join('')}
          </tbody>
        </table>
        <div class="tr-totals">
          <div class="tr-total-row"><span>توتال الخصم:</span><span>${money2(doc.totalDeduct)}</span></div>
          <div class="tr-total-row"><span>توتال الإضافة:</span><span>${money2(doc.totalAdd)}</span></div>
          <div class="tr-total-row tr-grand"><span>توتال السند:</span><span>${money2(doc.totalCost)}</span></div>
        </div>
        <div class="tr-footer">***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      return { html, thermal };
    }
    function printExchangeByNo(no) {
      if (!requirePerm('exchange.print')) return;
      const doc = exchangeDocs.find(x => x.exchangeNo === no);
      if (!doc) return;
      // qa38: الملغي يُطبع موسوماً (للعرض والطباعة فقط)، المنع للتعديل لا للطباعة
      SoundFX.print();
      const parts = buildExchangePrint(doc);
      printHtmlMulti(parts.html, parts.thermal);
    }
    function printLastSavedExchange() {
      if (!requirePerm('exchange.print')) return; if (lastSavedExchangeNo) printExchangeByNo(lastSavedExchangeNo); }
    function openExchangeReport() {
      if (!requirePerm('exchange.report')) return;
      SoundFX.view();
      renderExchangeReport();
      document.getElementById('exchangeReportModal').classList.add('open');
    }
    function closeExchangeReport() { document.getElementById('exchangeReportModal').classList.remove('open'); }
    function renderExchangeReport() {
      const admin = isMasterAdmin();
      document.getElementById('exchangeReportBody').innerHTML = exchangeDocs.map(doc => `
        <tr data-report-kind="exchange" data-report-id="${escHtml(doc.exchangeNo)}">
          <td class="invoice-num-title">${escHtml(safeQty(mlSeq(doc.exchangeNo)))}</td>
          <td>${escHtml(formatAppDate(doc.date))} <small>${escHtml(formatTime12h(doc.time))}</small></td>
          <td>${escHtml(doc.user || '')}</td>
          <td>${escHtml((doc.items || []).length)}</td>
          <td>${money2(doc.totalDeduct)}</td>
          <td>${money2(doc.totalAdd)}</td>
          <td>${money2(doc.totalCost)}${doc.excessToSupplier === false && (parseFloat(doc.totalCost) || 0) > 0 ? '<br><small>الزائد غير مضاف لحساب المورد</small>' : ''}</td>
          <td><button class="btn-yellow mini-btn" onclick="openExchangeDetails(${escHtml(safeQty(doc.exchangeNo))})">عرض</button></td>
          <td><button class="btn-yellow mini-btn "  onclick="openExchangeEdit(${escHtml(safeQty(doc.exchangeNo))})">${t('thEdit')}</button></td>
        </tr>`).join('') || '<tr><td colspan="9">لا توجد سندات تبديل بعد.</td></tr>';
      document.getElementById('exRepCount').textContent = exchangeDocs.length;
      document.getElementById('exRepDeduct').textContent = money2(activeDocs(exchangeDocs).reduce((a, d) => a + (Number(d.totalDeduct) || 0), 0));
      document.getElementById('exRepAdd').textContent = money2(activeDocs(exchangeDocs).reduce((a, d) => a + (Number(d.totalAdd) || 0), 0));
      document.getElementById('exRepTotal').textContent = money2(activeDocs(exchangeDocs).reduce((a, d) => a + (Number(d.totalCost) || 0), 0));
    }
    function openExchangeDetails(no) {
      if (!requirePerm('exchange.view')) return;
      const doc = exchangeDocs.find(x => x.exchangeNo === no);
      if (!doc) return;
      SoundFX.view();
      document.getElementById('exchangeDetailsHeader').textContent =
        `🔄 تفاصيل سند تبديل السلع رقم ${mlSeq(doc.exchangeNo)} (${formatAppDate(doc.date)} ${formatTime12h(doc.time)})`;
      document.getElementById('exchangeDetailsBody').innerHTML = (doc.items || []).map(it => `
        <tr><td>${escHtml(it.barcode)}</td><td>${itemNameHtml(it.name)}</td><td>${escHtml(it.supplierName || '')}</td>
        <td>${escHtml(getUnitLabel(it.unitType))}</td><td>${it.mode === 'deduct' ? 'خصم' : 'إضافة'}</td>
        <td>${money2(it.unitCost)}</td><td>${escHtml(safeQty(exSignedQty(it)))}</td><td>${money2(exSignedTotal(it))}</td></tr>`).join('');
      document.getElementById('exchangeDetailsTotals').textContent =
        `توتال الخصم: ${money2(doc.totalDeduct)} | توتال الإضافة: ${money2(doc.totalAdd)} | توتال السند: ${money2(doc.totalCost)}` +
        (doc.excessToSupplier === false && (parseFloat(doc.totalCost) || 0) > 0 ? ' | المبلغ الزائد غير مضاف لحساب المورد' : '');
      document.getElementById('exchangeDetailsPrintBtn').onclick = () => printExchangeByNo(no);
      document.getElementById('exchangeDetailsModal').classList.add('open');
    }
    function closeExchangeDetails() { document.getElementById('exchangeDetailsModal').classList.remove('open'); }
    let exchangeEditNo = null;
    let exchangeEditLines = [];
    function openExchangeEdit(no) {
      if (!requirePerm('exchange.edit')) return;
      const doc = exchangeDocs.find(x => x.exchangeNo === no);
      if (!doc) return;
      exchangeEditNo = no;
      exchangeEditLines = (doc.items || []).map(l => ({ ...l }));
      document.getElementById('exchangeEditHeader').textContent = `✏️ تعديل سند تبديل السلع رقم ${no} (${formatAppDate(doc.date)})`;
      renderExchangeEdit();
      document.getElementById('exchangeEditModal').classList.add('open');
    }
    function closeExchangeEdit() { document.getElementById('exchangeEditModal').classList.remove('open'); exchangeEditNo = null; }
    function renderExchangeEdit() {
      document.getElementById('exchangeEditBody').innerHTML = exchangeEditLines.map((l, i) => `
        <tr>
          <td>${escHtml(l.barcode)}</td><td>${escHtml(l.name)}</td><td>${escHtml(l.supplierName || '')}</td>
          <td>${escHtml(getUnitLabel(l.unitType))}</td>
          <td><select class="input-green" style="width:100px;" onchange="onExchangeEditMode(${i}, this.value)">
            <option value="add" ${l.mode !== 'deduct' ? 'selected' : ''}>إضافة</option>
            <option value="deduct" ${l.mode === 'deduct' ? 'selected' : ''}>خصم</option></select></td>
          <td><input type="text" inputmode="decimal" class="input-green num-input" style="width:100px;text-align:center;" value="${escHtml(fmtMoneyField(l.unitCost))}" oninput="onExchangeEditCost(${i}, this.value)" /></td>
          <td><input type="text" inputmode="decimal" class="input-green num-input" style="width:90px;text-align:center;" value="${escHtml(safeQty(l.qty))}" oninput="onExchangeEditQty(${i}, this.value)" /></td>
          <td id="exeTot_${i}">${money2((l.mode === 'deduct' ? -1 : 1) * l.unitCost * l.qty)}</td>
          <td><button class="btn-yellow mini-btn" onclick="removeExchangeEditLine(${i})">${t('thDelete')}</button></td>
        </tr>`).join('');
      updateExchangeEditTotals();
    }
    function refreshExchangeEditLineTotal(i) { const l = exchangeEditLines[i]; const c = document.getElementById('exeTot_' + i); if (c && l) c.textContent = money2((l.mode === 'deduct' ? -1 : 1) * (parseFloat(l.unitCost) || 0) * (parseFloat(l.qty) || 0)); }
    function onExchangeEditQty(i, v) { exchangeEditLines[i].qty = parseEnFloat(v); refreshExchangeEditLineTotal(i); updateExchangeEditTotals(); }
    function onExchangeEditCost(i, v) { exchangeEditLines[i].unitCost = parseEnFloat(v); refreshExchangeEditLineTotal(i); updateExchangeEditTotals(); }
    function onExchangeEditMode(i, v) { exchangeEditLines[i].mode = v === 'deduct' ? 'deduct' : 'add'; refreshExchangeEditLineTotal(i); updateExchangeEditTotals(); }
    function removeExchangeEditLine(i) {
      if (!requirePermAny(['exchange.edit','exchange.bulkDelete'])) return; exchangeEditLines.splice(i, 1); renderExchangeEdit(); }
    function exchangeEditTotals() {
      let add = 0, deduct = 0, qty = 0;
      exchangeEditLines.forEach(l => {
        qty += (l.mode === 'deduct' ? -1 : 1) * (Number(l.qty) || 0);
        const t = (Number(l.unitCost) || 0) * (Number(l.qty) || 0);
        if (l.mode === 'deduct') deduct += t; else add += t;
      });
      return { add: rMoney(add), deduct: rMoney(deduct), total: rMoney(add - deduct), qty: +qty.toFixed(4) };
    }
    function updateExchangeEditTotals() {
      const t = exchangeEditTotals();
      const el = document.getElementById('exchangeEditTotals');
      el.textContent = `توتال الخصم: ${money2(t.deduct)} | توتال الإضافة: ${money2(t.add)} | توتال السند: ${money2(t.total)}`;
      el.style.color = t.total < 0 ? '#dc2626' : (t.total > 0 ? '#16a34a' : '');
      el.style.border = '3px solid ' + (t.total < 0 ? '#dc2626' : (t.total > 0 ? '#16a34a' : 'rgba(148,163,184,.55)'));
    }
    async function saveExchangeEdit() {
      if (!requirePerm('exchange.edit')) return;
      const doc = exchangeDocs.find(x => x.exchangeNo === exchangeEditNo);
      if (!doc || doc.cancelled) return;
      if (!exchangeEditLines.length) { SoundFX.warn(); showToast('⚠️ لا يمكن حفظ سند بدون أصناف — استخدم حذف المحدد لحذف السند كاملاً.'); return; }
      if (exchangeEditLines.some(l => !(l.qty > 0) || l.unitCost < 0)) { SoundFX.warn(); showToast('⚠️ الكمية أكبر من 0 والتكلفة غير سالبة لكل صنف.'); return; }
      const totals = exchangeEditTotals();
      if (totals.total < 0) {
        SoundFX.warn();
        showToast(`⚠️ تحذير: توتال سند التبديل بالسالب (${safeMoney(totals.total)}) ولا يمكن حفظ التعديل.`);
        return;
      }
      const deltaOf = l => (l.mode === 'deduct' ? -1 : 1) * l.qty;
      const changes = (doc.items || []).map(old => {
        const nw = exchangeEditLines.find(l => l.lineId === old.lineId);
        return { line: old, delta: (nw ? deltaOf(nw) : 0) - deltaOf(old) };
      });
      const plan = planStockChange(changes);
      if (plan.short.length) {
        SoundFX.warn();
        showToast(`⚠️ لا يمكن تطبيق التعديل: رصيد (${plan.short[0].rec.name}) الحالي أقل من المطلوب خصمه (${plan.short[0].need}).`);
        return;
      }
      let excessToSupplier = true;
      if (totals.total > 0) excessToSupplier = await askExchangeExcess(totals.total);
      commitStockChange(plan.per);
      doc.excessToSupplier = excessToSupplier;
      doc.excessAmount = totals.total > 0 ? totals.total : 0;
      doc.items = exchangeEditLines.map(l => ({ ...l, totalCost: rMoney(l.unitCost * l.qty) }));
      doc.totalQty = totals.qty; doc.totalAdd = totals.add; doc.totalDeduct = totals.deduct; doc.totalCost = totals.total;
      doc.editedAt = localDateStr() + ' ' + localTimeStr();
      saveAllToLocalStorage();
      closeExchangeEdit();
      renderExchangeReport();
      refreshAfterDocChange();
      SoundFX.save();
      showToast(`✅ تم تعديل سند تبديل السلع ${mlSeq(doc.exchangeNo)} وتحديث الأرصدة وحسابات الموردين.`);
    }
    async function deleteExchangeDoc(no) {
      if (!(window.__bulkCtx ? requirePerm('exchange.bulkDelete') : requirePerm('exchange.delete'))) return;
      const doc = exchangeDocs.find(x => x.exchangeNo === no);
      if (!doc) return;
      if (doc.cancelled) { showToast('⚠️ سند التبديل هذا ملغي أصلاً.'); return; }
      const c = window.__bulkCtx ? { ok: true, reverse: true }
        : await uiConfirm(`هل تريد حذف سند تبديل السلع رقم ${no}؟`, {});
      if (!c.ok) return;
      if (true) { // عكس الأثر تلقائي دائماً عند الإلغاء
        const plan = planReverseDocs([doc], l => (l.mode === 'deduct' ? -l.qty : l.qty));
        if (!(await confirmReversePlan(plan, 'السند'))) return;
      }
      doc.cancelled = true; doc.cancelledAt = new Date().toISOString();
      saveAllToLocalStorage();
      renderExchangeReport();
      refreshAfterDocChange();
      SoundFX.delete();
      showToast(`🗑️ تم حذف سند تبديل السلع ${no}`);
    }
    function openExchangeCounter() {
      if (!requirePerm('exchange.counter')) return;
      document.getElementById('exClearFrom').value = '';
      document.getElementById('exClearTo').value = '';
      document.getElementById('exClearReverse').checked = true;
      document.getElementById('exCounterInfo').textContent =
        `عدد سندات تبديل السلع المسجلة: ${exchangeDocs.length} — رقم السند القادم: ${mlSeq(exchangeSeqCounter)}`;
      document.getElementById('exchangeCounterModal').classList.add('open');
    }
    function closeExchangeCounter() { document.getElementById('exchangeCounterModal').classList.remove('open'); }
    async function clearExchangeRun(all) {
      if (!requirePerm('exchange.clearCounter')) return;
      let list, label;
      if (all) { list = exchangeDocs.slice(); label = 'كل سندات تبديل السلع'; }
      else {
        const f = parseInt(toEnglishDigits(document.getElementById('exClearFrom').value).trim(), 10);
        const t2 = parseInt(toEnglishDigits(document.getElementById('exClearTo').value).trim(), 10);
        if (isNaN(f) && isNaN(t2)) { SoundFX.warn(); showToast('⚠️ اكتب رقم السند (من) و/أو (إلى)، أو استخدم زر مسح الكل.'); return; }
        let a = isNaN(f) ? t2 : f, b = isNaN(t2) ? f : t2;
        if (a > b) { const x = a; a = b; b = x; }
        list = exchangeDocs.filter(r => mlSeq(r.exchangeNo) >= a && mlSeq(r.exchangeNo) <= b);
        label = `سندات تبديل السلع من ${a} إلى ${b}`;
      }
      if (!list.length) { SoundFX.warn(); showToast('⚠️ لا توجد سندات مطابقة.'); return; }
      const reverse = document.getElementById('exClearReverse').checked;
      const c = await uiConfirm(`سيتم مسح ${label} (${list.length} سند)${all ? ' وتصفير عداد سندات التبديل ليبدأ من 1' : ''}${reverse ? ' مع عكس كمياتها من المخزون وحسابات الموردين' : ' (دون تغيير الأرصدة)'}. هل أنت متأكد؟`);
      if (!c.ok) return;
      if (reverse) {
        const plan = planReverseDocs(list, l => (l.mode === 'deduct' ? -l.qty : l.qty));
        if (!(await confirmReversePlan(plan, 'السندات'))) return;
      }
      const ids = new Set(list.map(r => r.exchangeNo));
      exchangeDocs = exchangeDocs.filter(r => !ids.has(r.exchangeNo));
      if (all) exchangeSeqCounter = 1;
      saveAllToLocalStorage();
      closeExchangeCounter();
      renderExchangeReport();
      updateExchangeBadge();
      refreshAfterDocChange();
      SoundFX.delete();
      showToast(`🗑️ تم مسح ${list.length} سند تبديل${all ? ' وتصفير العداد إلى 1' : ''}.`);
    }

    // ---------- حركات الأصناف (الجولة السابعة) ----------
    // الباركود لعرض الصنف فقط (لا عمود باركود)، الاسم بحث بـ%، المورد اختياري:
    // بلا مورد تظهر أعمدة رقم/اسم المورد لكل حركة، وبمورد يظهر بالأعلى فقط.
    // نوع محدد يظهر بالأعلى فقط، و«الكل» بعمود «الحركات»، وعمود «الوحدات» بجانب الكمية.
    let currentMovements = [];
    let currentMovementsMeta = null;
    const MOVEMENT_LABELS = {
      sale: 'فاتورة بيع', disposal: 'سند إتلاف', saleReturn: 'مرتجع بيع', supply: 'فاتورة توريد',
      supplierReturn: 'مرتجع مورد', exchangeDeduct: 'تبديل سلع بالخصم',
      exchangeAdd: 'تبديل سلع بالإضافة'
    };
    function collectItemMovements() {
      if (typeof _dbMode !== 'undefined' && _dbMode) {
        const item = (typeof movResolvedItem === 'function') ? movResolvedItem() : null;
        if (item && (item.groupKey || item.itemNo)) {
          const res = dbQuerySync('movements', { groupKey: item.groupKey || undefined,
            itemNo: item.groupKey ? undefined : item.itemNo, includeCancelled: true });
          return res.movements.map(m => ({
            type: m.type, typeLabel: m.typeLabel, itemNo: m.itemNo, name: m.name || '',
            date: m.date || '', time: m.time || '', docNo: String(m.docNo),
            unitType: m.unitType || '', unitsText: m.unitsText || getUnitLabel(m.unitType),
            qty: m.qty, cost: m.unitCost, sell: m.unitSell,
            supplierCode: m.supplierCode || '', supplierName: m.supplierName || '',
            cancelled: !!m.cancelled }));
        }
        // بلا صنف محدد لا مسح لكل السندات في وضع القاعدة
        return [];
      }
      const out = [];
      const push = (type, doc, line, qty, cost, sell, docNo, supplier) => {
        const sup = supplier || { code: '', name: '' };
        out.push({
          type, typeLabel: MOVEMENT_LABELS[type] || type,
          itemNo: parseInt(line.itemNo, 10) || (() => { const r = findRecForLine(line); return r ? parseInt(r.itemNo, 10) || 0 : 0; })(),
          name: line.name || line.itemName || '',
          date: doc.date || '', time: doc.time || '', docNo: String(docNo),
          unitType: line.unitType || '', unitsText: line.unitsText || getUnitLabel(line.unitType),
          qty: +Number(qty || 0).toFixed(4),
          cost: (cost === null || cost === undefined) ? null : rMoney(cost),
          sell: (sell === null || sell === undefined) ? null : rMoney(sell),
          supplierCode: sup.code || '', supplierName: sup.name || '', cancelled: !!doc.cancelled
        });
      };
      // بيع ومرتجع بيع بلا مورد: خلايا المورد فارغة بصدق، لا يُخترع مورد من الصنف
      savedInvoices.forEach(inv => (inv.items || []).forEach(line =>
        push('sale', inv, line, -(parseFloat(line.qty) || 0), line.unitCost, line.unitPrice, inv.invoiceNo)));
      salesReturns.forEach(doc => (doc.items || []).forEach(line =>
        push('saleReturn', doc, line, parseFloat(line.qty) || 0, line.unitCost, line.unitPrice, doc.returnNo)));
      // qa51: الإتلاف يظهر بالسالب في الحركة ولا يمس أي حساب
      disposalDocs.forEach(doc => (doc.items || []).forEach(line =>
        push('disposal', doc, line, -(parseFloat(line.qty) || 0), line.unitCost, line.unitSell != null ? line.unitSell : line.unitPrice, doc.disposalNo)));
      supplyInvoices.forEach(inv => getSupplyInvoiceLines(inv).forEach(line => {
        const unitType = line.unitType || unitTypeFromLabel(line.unitsText);
        push('supply', inv, { ...line, name: line.itemName, unitType },
          parseFloat(line.qty) || 0, line.unitCost, null, inv.invoiceNo,
          { code: inv.supplierCode || '', name: inv.supplierName || '' });
      }));
      supplierReturns.forEach(doc => (doc.items || []).forEach(line =>
        push('supplierReturn', doc, line, -(parseFloat(line.qty) || 0), line.unitCost, null, doc.returnNo,
          { code: doc.supplierCode || '', name: doc.supplierName || '' })));
      exchangeDocs.forEach(doc => (doc.items || []).forEach(line =>
        push(line.mode === 'deduct' ? 'exchangeDeduct' : 'exchangeAdd', doc, line,
          (line.mode === 'deduct' ? -1 : 1) * (parseFloat(line.qty) || 0),
          line.unitCost, line.unitSell, doc.exchangeNo,
          { code: line.supplierCode || '', name: line.supplierName || '' })));
      return out.sort((a, b) =>
        String(a.date).localeCompare(String(b.date)) ||
        String(a.time).localeCompare(String(b.time)) ||
        (numericPartOf(a.docNo) - numericPartOf(b.docNo)));
    }
    function unitTypeFromLabel(label) {
      const x = String(label || '').trim().toLowerCase();
      if (!x) return '';
      const u = UNIT_CATALOG.find(c => c.ar.toLowerCase() === x || c.en.toLowerCase() === x);
      return u ? u.k : '';
    }
    // الصنف المختار حالياً في خلايا الحركات (باركود/رقم/اسم مطابق)
    function movResolvedItem() {
      const barcode = toEnglishDigits(document.getElementById('movBarcode').value).trim();
      if (barcode) {
        const rec = findRecByBarcode(barcode);
        if (rec) return { itemNo: parseInt(rec.itemNo, 10), name: rec.name || '', groupKey: rec.groupKey };
      }
      const noRaw = toEnglishDigits(document.getElementById('movItemNo').value).trim();
      if (/^\d+$/.test(noRaw)) {
        const n = parseInt(noRaw, 10);
        const g = itemGroupsList().find(x => x.itemNo === n);
        if (g) return g;
        const name = toEnglishDigits(document.getElementById('movItemName').value).trim();
        return { itemNo: n, name, groupKey: '' };
      }
      const name = toEnglishDigits(document.getElementById('movItemName').value).trim();
      if (name) {
        const exact = itemGroupsList().filter(g => (g.name || '').toLowerCase() === name.toLowerCase());
        if (exact.length === 1) return exact[0];
        const pat = itemGroupsList().filter(g => itemNamePatternMatch(g.name, name));
        if (pat.length === 1) return pat[0];
      }
      return null;
    }
    function onMovBarcodeInput() {
      const code = toEnglishDigits(document.getElementById('movBarcode').value).trim();
      if (!code) return;
      const rec = findRecByBarcode(code);
      if (!rec) return;
      document.getElementById('movItemNo').value = String(rec.itemNo);
      document.getElementById('movItemName').value = rec.name || '';
      const box = document.getElementById('movItemNameSuggest');
      if (box) box.style.display = 'none';
    }
    function onMovItemNoInput() {
      const raw = toEnglishDigits(document.getElementById('movItemNo').value).trim();
      if (!/^\d+$/.test(raw)) return;
      const g = itemGroupsList().find(x => x.itemNo === parseInt(raw, 10));
      if (g) document.getElementById('movItemName').value = g.name || '';
    }
    function onMovItemNameInput() {
      showItemNameSuggestions('movItemName', 'movItemNameSuggest', 'selectMovItem');
    }
    function selectMovItem(itemNo) {
      const g = itemGroupsList().find(x => x.itemNo === itemNo);
      const box = document.getElementById('movItemNameSuggest');
      if (box) box.style.display = 'none';
      document.getElementById('movItemNo').value = String(itemNo);
      if (g) document.getElementById('movItemName').value = g.name || '';
    }
    function onMovSupplierCodeInput() {
      const val = toEnglishDigits(document.getElementById('movSupplierCode').value).trim();
      const nameInput = document.getElementById('movSupplierName');
      if (!val) { nameInput.value = ''; return; }
      const sup = findSupplierByCodeInput(val);
      if (sup) nameInput.value = sup.name || '';
    }
    // الضغط على اسم المورد: موردو هذا الصنف للاختيار منهم
    function movItemSuppliers() {
      const item = movResolvedItem();
      if (item && item.groupKey) {
        const list = getItemAllSuppliers(item.groupKey).map(x => {
          const rec = suppliers.find(s => supplierCodeMatches(s.code, x.code)
            || (x.name && (s.name || '').toLowerCase() === x.name.toLowerCase()));
          return rec ? { code: rec.code, name: rec.name } : { code: x.code, name: x.name };
        });
        if (list.length) return list;
      }
      return suppliers.map(s => ({ code: s.code, name: s.name }));
    }
    function showMovSupplierNameList() {
      const box = document.getElementById('movSupplierNameSuggest');
      if (!box) return;
      const q = toEnglishDigits(document.getElementById('movSupplierName').value).trim();
      const list = movItemSuppliers().filter(x => !q || itemNamePatternMatch(x.name, q));
      if (!list.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
      box.innerHTML = list.map(x => `
        <div class="supplier-suggest-item" onclick="selectMovSupplier('${encArg(x.code)}', '${encArg(x.name)}')">
          <span>${escHtml(x.name)}</span>
          <span style="opacity:0.8; font-size:0.78rem;">${escHtml(x.code)}</span>
        </div>`).join('');
      box.style.display = 'block';
    }
    function selectMovSupplier(encCode, encName) {
      document.getElementById('movSupplierCode').value = decodeURIComponent(encCode);
      document.getElementById('movSupplierName').value = decodeURIComponent(encName);
      const box = document.getElementById('movSupplierNameSuggest');
      if (box) box.style.display = 'none';
    }
    function onMovSupplierNameInput() {
      const val = toEnglishDigits(document.getElementById('movSupplierName').value).trim();
      if (!val) { document.getElementById('movSupplierCode').value = ''; }
      else {
        const sup = suppliers.find(s => (s.name || '').toLowerCase() === val.toLowerCase());
        if (sup) document.getElementById('movSupplierCode').value = sup.code || '';
      }
      showMovSupplierNameList();
    }
    function clearMovementsForm() {
      if (!requirePerm('movements.clear')) return;
      ['movBarcode', 'movItemNo', 'movItemName', 'movSupplierCode', 'movSupplierName', 'movFromDate', 'movToDate']
        .forEach(id => { document.getElementById(id).value = ''; });
      document.getElementById('movType').value = 'all';
      ['movItemNameSuggest', 'movSupplierNameSuggest'].forEach(id => {
        const b = document.getElementById(id); if (b) b.style.display = 'none';
      });
      document.getElementById('movBarcode').focus();
    }
    function movementColumns(meta) {
      const cols = [];
      if (meta.type === 'all') cols.push({ key: 'movement', header: 'الحركات', get: m => m.typeLabel });
      if (!meta.supplier) {
        cols.push({ key: 'supCode', header: 'رقم المورد', get: m => m.supplierCode || '—' });
        cols.push({ key: 'supName', header: 'اسم المورد', get: m => m.supplierName || '—' });
      }
      cols.push({ key: 'date', header: 'تاريخ الحركة', get: m => formatAppDate(m.date) + (m.time ? ' ' + formatTime12h(m.time) : '') });
      cols.push({ key: 'docNo', header: 'رقم السند', get: m => String(mlSeq(m.docNo)) });
      cols.push({ key: 'qty', header: 'الكمية', get: m => safeQty(m.qty) });
      cols.push({ key: 'units', header: 'الوحدات', get: m => m.unitsText || getUnitLabel(m.unitType) });
      cols.push({ key: 'cost', header: 'سعر التكلفة', get: m => m.cost === null ? '-' : money2(m.cost) });
      if (!(meta.type === 'supply' || meta.type === 'supplierReturn')) {
        cols.push({ key: 'sell', header: 'سعر البيع', get: m => m.sell === null ? '-' : money2(m.sell) });
      }
      return cols;
    }
    function movementsMetaPairs(meta) {
      return [
        ['رقم الصنف', String(meta.itemNo)],
        ['اسم الصنف', meta.name || '-'],
        ['نوع الحركة', meta.type === 'all' ? 'الكل' : (MOVEMENT_LABELS[meta.type] || meta.type)],
        ['المورد', meta.supplier ? ((meta.supplier.name || '') + ' (' + (meta.supplier.code || '') + ')') : 'كل الموردين'],
        ['من تاريخ', meta.from ? formatAppDate(meta.from) : 'أول إنشاء الصنف'],
        ['إلى تاريخ', meta.to ? formatAppDate(meta.to) : 'اليوم'],
        ['عدد الحركات', String(meta.count)]
      ];
    }
    function movementsMetaBoxesHtml(meta) {
      return movementsMetaPairs(meta).map(([label, value]) =>
        `<div class="meta-box"><span class="meta-label">${escHtml(label)}</span><span class="meta-value">${escHtml(value)}</span></div>`).join('');
    }
    function movementsMetaText(meta) {
      const parts = [`رقم الصنف: ${meta.itemNo}`, `اسم الصنف: ${meta.name || '-'}`];
      parts.push(meta.type === 'all' ? 'نوع الحركة: الكل' : `نوع الحركة: ${MOVEMENT_LABELS[meta.type] || meta.type}`);
      parts.push(meta.supplier
        ? `المورد: ${meta.supplier.name || ''} (${meta.supplier.code || ''})`
        : 'المورد: كل الموردين');
      parts.push(`من ${meta.from ? formatAppDate(meta.from) : 'أول إنشاء الصنف'} إلى ${meta.to ? formatAppDate(meta.to) : 'اليوم'}`);
      parts.push(`عدد الحركات: ${meta.count}`);
      return parts.join(' — ');
    }
    function searchItemMovements() {
      if (!requirePerm('movements.search')) return;
      const item = movResolvedItem();
      if (!item) {
        SoundFX.warn();
        showToast('⚠️ أدخل باركود الصنف أو رقمه، أو اكتب اسمه (كلمات بينها %) واختره من القائمة.');
        onMovItemNameInput();
        return;
      }
      document.getElementById('movItemNo').value = String(item.itemNo);
      if (item.name) document.getElementById('movItemName').value = item.name;
      const type = document.getElementById('movType').value || 'all';
      let from = document.getElementById('movFromDate').value || '';
      let to = document.getElementById('movToDate').value || '';
      if (from && to && from > to) { const x = from; from = to; to = x; }
      const supCode = toEnglishDigits(document.getElementById('movSupplierCode').value).trim();
      const supName = toEnglishDigits(document.getElementById('movSupplierName').value).trim();
      let supplier = null;
      if (supCode || supName) {
        const rec = (supCode && findSupplierByCodeInput(supCode))
          || suppliers.find(s => supName && (s.name || '').toLowerCase() === supName.toLowerCase())
          || null;
        supplier = rec ? { code: rec.code, name: rec.name } : { code: supCode, name: supName };
        if (supplier.code) document.getElementById('movSupplierCode').value = supplier.code;
        if (supplier.name) document.getElementById('movSupplierName').value = supplier.name;
      }
      const all = collectItemMovements().filter(m => m.itemNo === item.itemNo);
      // أول إنشاء الصنف: أقدم حركة له أو أقدم آخر-إدخال في سجلاته
      const createdCandidates = all.map(m => String(m.date || '').slice(0, 10)).filter(Boolean)
        .concat(getGroupRecords(item.groupKey || '').map(r => r.lastIn).filter(x => x && x !== '-'));
      const created = createdCandidates.sort()[0] || '';
      const fromEff = from || created;
      const toEff = to || localDateStr();
      currentMovements = all.filter(m => {
        if (type !== 'all' && m.type !== type) return false;
        if (supplier) {
          const codeHit = supplier.code && supplierCodeMatches(m.supplierCode, supplier.code);
          const nameHit = supplier.name && (m.supplierName || '').toLowerCase() === supplier.name.toLowerCase();
          if (!codeHit && !nameHit) return false;
        }
        const d = String(m.date || '').slice(0, 10);
        if (fromEff && d < fromEff) return false;
        if (toEff && d > toEff) return false;
        return true;
      });
      const name = item.name || (all[0] ? all[0].name : '');
      currentMovementsMeta = {
        itemNo: item.itemNo, name, type, supplier,
        from, to, fromEff, toEff, created, count: currentMovements.length
      };
      const cols = movementColumns(currentMovementsMeta);
      document.getElementById('movementsResultHead').innerHTML =
        `<tr>${cols.map(c => `<th>${escHtml(c.header)}</th>`).join('')}</tr>`;
      document.getElementById('movementsResultBody').innerHTML = currentMovements.map(m =>
        `<tr${m.cancelled ? ' class="doc-cancelled"' : ''}>${cols.map(c => `<td>${escHtml(c.get(m))}</td>`).join('')}</tr>`).join('')
        || `<tr><td colspan="${cols.length}">لا توجد حركات مطابقة.</td></tr>`;
      document.getElementById('movementsResultInfo').innerHTML = movementsMetaBoxesHtml(currentMovementsMeta);
      SoundFX.view();
      document.getElementById('movementsResultModal').classList.add('open');
    }
    function closeMovementsResult() { document.getElementById('movementsResultModal').classList.remove('open'); }
    function buildMovementsPrint(list, meta) {
      const rows = list || currentMovements;
      const m2 = meta || currentMovementsMeta || { itemNo: '', name: '', type: 'all', supplier: null, from: '', to: '', count: rows.length };
      const cols = movementColumns(m2);
      const activeRows = rows.filter(m => !m.cancelled);
      // المجاميع لكل نوع حركة على حدة (الملغي لا يدخل)
      const byType = new Map();
      activeRows.forEach(m => {
        let t = byType.get(m.type);
        if (!t) { t = { label: m.typeLabel || MOVEMENT_LABELS[m.type] || m.type, count: 0, cost: 0, sell: 0, hasCost: false, hasSell: false }; byType.set(m.type, t); }
        t.count++;
        if (m.cost !== null) { t.cost += m.cost * Math.abs(m.qty); t.hasCost = true; }
        if (m.sell !== null) { t.sell += m.sell * Math.abs(m.qty); t.hasSell = true; }
      });
      const cellsHtml = (pad, fontSize) => {
        const cell = (v, bg) => `<td style="border:1.5px solid #000; padding:${pad}; text-align:center; font-weight:900; overflow-wrap:anywhere;${bg ? ' background:#eee;' : ''}">${escHtml(v)}</td>`;
        return `<div class="mov-type-totals" style="margin-top:10px; direction:rtl; break-inside:avoid;">
          <table style="width:100%; border-collapse:collapse; table-layout:fixed; font-size:${fontSize};">
            <thead><tr>${['نوع الحركة', 'عدد الحركات', 'مجموع التكلفة', 'مجموع البيع'].map(h => cell(h, true)).join('')}</tr></thead>
            <tbody>${[...byType.values()].map(t => `<tr>${cell(t.label)}${cell(String(t.count))}${cell(t.hasCost ? safeMoney(t.cost) : '-')}${cell(t.hasSell ? safeMoney(t.sell) : '-')}</tr>`).join('') || `<tr><td colspan="4" style="border:1.5px solid #000; text-align:center;">لا توجد حركات فعالة</td></tr>`}</tbody>
          </table>${rows.length > activeRows.length ? `<div style="font-size:${fontSize}; font-weight:bold;">حركات ملغاة غير محسوبة: ${rows.length - activeRows.length}</div>` : ''}
        </div>`;
      };
      const headPairs = movementsMetaPairs({ ...m2, count: rows.length })
        .concat([['تاريخ الطباعة', formatAppDate(localDateStr()) + ' ' + formatTime12h(localTimeStr())]]);
      const headBoxesHtml = (cols, gap, pad, labelSize, valueSize) => `
        <div class="mov-meta-boxes" style="display:grid; grid-template-columns:repeat(${cols}, minmax(0,1fr)); gap:${gap}; direction:rtl; width:100%; box-sizing:border-box; margin-bottom:10px;">
          ${headPairs.map(([label, value]) => `<div class="mov-meta-box" style="border:1.5px solid #000; border-radius:6px; padding:${pad}; text-align:center; box-sizing:border-box; overflow-wrap:anywhere;"><div style="font-size:${labelSize}; font-weight:bold; background:#eee; border-radius:4px; padding:2px; margin-bottom:3px;">${escHtml(label)}</div><div style="font-size:${valueSize}; font-weight:900;">${escHtml(value)}</div></div>`).join('')}
        </div>`;
      const html = `
        <div class="inv-watermark-wrap" style="${invoiceA4Style(820)}">
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('حركات الأصناف', 6)}
          ${headBoxesHtml(4, '8px', '6px 4px', '.85em', '1em')}
          <table class="inv-print-table" style="width:100%; border-collapse:collapse; text-align:center;">
            ${colgroupHtml(rows, cols.map(c => c.key === 'supName' || c.key === 'movement'
              ? { header: c.header, get: c.get, min: 12, max: 22 }
              : { header: c.header, get: c.get, min: 7, max: 14 }), { tableEm: 50, nameMin: 20 })}
            <thead><tr style="background:#eee;">${cols.map(c => `<th style="${PR_TH}">${escHtml(c.header)}</th>`).join('')}</tr></thead>
            <tbody>${rows.map(m => `<tr${m.cancelled ? ' style="color:#dc2626"' : ''}>${cols.map(c => `<td style="${PR_TH}">${escHtml(c.get(m))}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
          ${cellsHtml('6px 4px', '1em')}
          </div>
        </div>`;
      const thermal = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('حركات الأصناف', getInvoiceTypeDesign(typeKey))}
        ${headBoxesHtml(2, '4px', '4px 2px', '.8em', '.92em')}
        <table class="tr-table">
          ${colgroupHtml(rows, cols.map(c => ({ header: c.header, get: c.get, min: 9, max: 22 })),
            { tableEm: typeKey === 'cashier58' ? 18.5 : 24, nameMin: 20 })}
          <thead><tr>${cols.map(c => `<th>${escHtml(c.header)}</th>`).join('')}</tr></thead>
          <tbody>${rows.map(m => `<tr>${cols.map(c => `<td>${escHtml(c.get(m))}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
        ${cellsHtml('3px 1px', '.82em')}
        <div class="tr-footer">***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      return { html, thermal };
    }
    function printItemMovements() {
      if (!requirePerm('movements.print')) return;
      if (!currentMovements.length) { SoundFX.warn(); showToast('⚠️ لا توجد حركات للطباعة.'); return; }
      SoundFX.print();
      const parts = buildMovementsPrint(currentMovements, currentMovementsMeta);
      printHtmlMulti(parts.html, parts.thermal);
    }

