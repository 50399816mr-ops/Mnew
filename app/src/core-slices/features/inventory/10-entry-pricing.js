// المخزون: تعريف الأصناف والرصيد الموحّد ومنتقي وحدات البيع
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 8864-10624) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ============================================================
    //  أسماء الوحدات + التسعير (مع التسعير التلقائي للوحدات الأصغر حسب الشد)
    // ============================================================
    function getUnitLabel(unitType) {
      if (!unitType) return 'بدون وحدة';
      if (unitType === 'carton') return t('optCarton');
      if (unitType === 'packet') return t('optPacket');
      if (unitType === 'unit') return t('optUnit');
      const u = UNIT_BY_KEY[unitType];
      if (!u) return String(unitType || '');
      return (getActiveUserPrefs().lang === 'en') ? u.en : u.ar;
    }

    // سعر محسوب من أقرب وحدة أكبر مسعّرة: سعر الأكبر × (شد هذه الوحدة ÷ شد الأكبر)
    function derivedPrice(rec, field, recs) {
      const list = recs || getGroupRecords(rec.groupKey);
      const f = parseFloat(rec.packFactor) || 1;
      const i = list.findIndex(r => r.id === rec.id);
      for (let j = i - 1; j >= 0; j--) {
        const L = list[j];
        const fl = parseFloat(L.packFactor) || 1;
        const v = parseFloat(L[field]) || 0;
        if (v > 0 && fl > f) return rMoney(v * f / fl);
      }
      return 0;
    }

    function getUnitCostFromRecord(rec, recs) {
      if (!rec) return 0;
      const v = parseFloat(rec.cost) || 0;
      return v > 0 ? v : derivedPrice(rec, 'cost', recs);
    }

    function getUnitSellFromRecord(rec, recs) {
      if (!rec) return 0;
      const v = parseFloat(rec.sell) || 0;
      return v > 0 ? v : derivedPrice(rec, 'sell', recs);
    }

    function isDerivedPrice(rec, field, recs) {
      return !((parseFloat(rec[field]) || 0) > 0) && derivedPrice(rec, field, recs) > 0;
    }

    // ============================================================
    //  نافذة اختيار الوحدة (مع بحث)
    // ============================================================
    let unitPickerState = null;

    function normUnitText(s) {
      return String(s || '').toLowerCase()
        .replace(/[\u064B-\u065F\u0670]/g, '')
        .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
        .replace(/\s+/g, ' ').trim();
    }

    function unitMatchesQuery(u, q) {
      if (!q) return true;
      const hay = normUnitText(u.ar) + ' ' + normUnitText(u.en);
      return q.split(' ').filter(Boolean).every(tok => hay.includes(tok));
    }


    // ===== وحدات يضيفها المستخدم إلى الكتالوج =====
    // تُحفظ في customUnits (تخزين محلي + بيانات النظام: تصدير/استيراد/Excel)
    // وتُسجَّل في UNIT_CATALOG/UNIT_BY_KEY فتظهر في المنتقي والبحث والإدخال.
    // الصلاحية: من يستطيع فتح منتقي الوحدات يستطيع الإضافة (لا قيد إضافي).
    function normalizeCustomUnits(list) {
      if (!Array.isArray(list)) return [];
      const builtins = UNIT_CATALOG.filter(u => !u.custom);
      const seenNames = new Set();
      builtins.forEach(u => { seenNames.add(normUnitText(u.ar)); seenNames.add(normUnitText(u.en)); });
      const seenKeys = new Set(builtins.map(u => u.k));
      const out = [];
      list.forEach(rec => {
        const raw = (typeof rec === 'string') ? { ar: rec } : rec;
        if (!raw || typeof raw !== 'object') return;
        const name = String(raw.ar || raw.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        if (!name) return;
        const norm = normUnitText(name);
        if (!norm || seenNames.has(norm)) return;
        let key = String(raw.k || '').trim();
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(key) || seenKeys.has(key)) {
          let h = 2166136261;
          for (let i = 0; i < norm.length; i++) { h ^= norm.charCodeAt(i); h = Math.imul(h, 16777619); }
          key = 'custom_' + (h >>> 0).toString(36);
          let suffix = 2;
          while (seenKeys.has(key)) key = 'custom_' + (h >>> 0).toString(36) + '_' + (suffix++);
        }
        const en = String(raw.en || name).replace(/\s+/g, ' ').trim().slice(0, 60) || name;
        seenNames.add(norm); seenNames.add(normUnitText(en)); seenKeys.add(key);
        out.push({ k: key, ar: name, en, custom: true });
      });
      return out;
    }

    function syncCustomUnitsIntoCatalog() {
      for (let i = UNIT_CATALOG.length - 1; i >= 0; i--) {
        if (UNIT_CATALOG[i].custom) {
          delete UNIT_BY_KEY[UNIT_CATALOG[i].k];
          UNIT_CATALOG.splice(i, 1);
        }
      }
      (customUnits || []).forEach(cu => {
        const entry = { k: cu.k, ar: cu.ar, en: cu.en || cu.ar, custom: true };
        UNIT_CATALOG.push(entry);
        UNIT_BY_KEY[entry.k] = entry;
      });
      UNIT_CATALOG.forEach((u, i) => { u.i = i; });
    }

    function addCustomUnit(name) {
      if (!canDo('entry.addCustomUnit')) { showPermDenied('entry.addCustomUnit'); return { ok: false, error: 'no-permission' }; }
      const clean = String(name || '').replace(/\s+/g, ' ').trim();
      if (!clean) return { ok: false, error: 'empty' };
      if (clean.length > 60) return { ok: false, error: 'too-long' };
      const norm = normUnitText(clean);
      const dup = UNIT_CATALOG.find(u => normUnitText(u.ar) === norm || normUnitText(u.en) === norm);
      if (dup) return { ok: false, error: 'duplicate', unit: dup };
      let key = 'custom_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      while (UNIT_BY_KEY[key]) key += 'x';
      const unit = { k: key, ar: clean, en: clean, custom: true };
      const prevCustomUnits = customUnits;
      customUnits = (customUnits || []).concat([unit]);
      syncCustomUnitsIntoCatalog();
      if (typeof saveAllToLocalStorage === 'function' && !saveAllToLocalStorage()) {
        customUnits = prevCustomUnits;
        syncCustomUnitsIntoCatalog();
        return { ok: false, error: 'save' };
      }
      return { ok: true, unit };
    }

    function openAddUnitModal() {
      if (!requirePermAny(['entry.addCustomUnit'])) return;
      const input = document.getElementById('addUnitName');
      if (input) input.value = '';
      document.getElementById('addUnitModal').classList.add('open');
      setTimeout(() => { if (input) input.focus(); }, 30);
    }

    function closeAddUnitModal() {
      document.getElementById('addUnitModal').classList.remove('open');
    }

    function onAddUnitKey(e) {
      if (e.key === 'Enter') { e.preventDefault(); confirmAddUnit(); }
      else if (e.key === 'Escape') { e.preventDefault(); closeAddUnitModal(); }
    }

    function confirmAddUnit() {
      if (!requirePermAny(['entry.addCustomUnit'])) return;
      const input = document.getElementById('addUnitName');
      const res = addCustomUnit(input ? input.value : '');
      if (!res.ok) {
        SoundFX.warn();
        if (res.error === 'duplicate') showToast('⚠️ هذه الوحدة موجودة مسبقاً: ' + res.unit.ar);
        else if (res.error === 'too-long') showToast('⚠️ اسم الوحدة طويل جداً (الحد الأقصى 60 حرفاً).');
        else if (res.error === 'admin-only') showToast(t('toastAdminOnly'));
        else if (res.error === 'save') showToast('⛔ تعذّر حفظ الوحدة الجديدة؛ حرّر مساحة ثم حاول مجدداً.');
        else showToast('⚠️ اكتب اسم الوحدة أولاً.');
        if (input) input.focus();
        return;
      }
      closeAddUnitModal();
      SoundFX.save();
      showToast('✅ تمت إضافة الوحدة «' + res.unit.ar + '» إلى قائمة الوحدات.');
      // اختيار فوري في سياق المنتقي المفتوح (سطر الإدخال/التعديل الحالي)
      if (unitPickerState) pickUnitFromPicker(res.unit.k);
    }

    function openUnitPicker(opts) {
      unitPickerState = {
        exclude: (opts.exclude || []).slice(),
        onPick: opts.onPick,
        onClear: opts.onClear || null,
        current: opts.current || '',
        showAll: false
      };
      const allBtn = document.getElementById('unitPickerAllBtn'); if (allBtn) allBtn.textContent = '📋 عرض كل الوحدات';
      document.getElementById('unitPickerSearch').value = '';
      document.getElementById('unitPickerClearBtn').style.display = unitPickerState.onClear ? '' : 'none';
      renderUnitPickerList();
      document.getElementById('unitPickerModal').classList.add('open');
      setTimeout(() => document.getElementById('unitPickerSearch').focus(), 30);
    }

    function closeUnitPicker() {
      document.getElementById('unitPickerModal').classList.remove('open');
    }

    function renderUnitPickerList() {
      const st = unitPickerState;
      const box = document.getElementById('unitPickerList');
      if (!st || !box) return;
      const q = normUnitText(document.getElementById('unitPickerSearch').value);
      let items;
      let heading = '';
      if (q) items = UNIT_CATALOG.filter(u => unitMatchesQuery(u, q));
      else if (st.showAll) { items = UNIT_CATALOG.slice(); }
      else { items = getRecentUnits(); heading = '<div class="unit-picker-empty" style="grid-column:1/-1;padding:4px;">آخر ' + items.length + ' وحدات مستخدمة — اكتب للبحث أو اضغط «عرض كل الوحدات»</div>'; }
      if (!items.length) { box.innerHTML = '<div class="unit-picker-empty">لا توجد وحدة بهذا الاسم</div>'; return; }
      box.innerHTML = heading + items.map(u => {
        const used = st.exclude.includes(u.k);
        const cur = st.current === u.k;
        return `<button type="button" class="btn-yellow unit-pick-btn ${used ? 'locked-btn' : ''} ${cur ? 'active-nav' : ''}" ${used ? 'disabled title="هذه الوحدة مختارة في سطر آخر"' : ''} onclick="pickUnitFromPicker('${u.k}')">${escHtml(u.ar)}<small>${escHtml(u.en)}</small></button>`;
      }).join('');
    }

    function getRecentUnits() {
      let keys = [];
      try { keys = JSON.parse(localStorage.getItem('ml_pos_recent_units') || '[]'); } catch (e) { keys = []; }
      if (!Array.isArray(keys)) keys = [];
      const defaults = ['unit', 'packet', 'carton', 'dozen', 'bundle', 'sack', 'box', 'bag', 'bucket', 'roll'];
      defaults.forEach(k => { if (keys.length < 10 && !keys.includes(k)) keys.push(k); });
      return keys.filter(k => UNIT_BY_KEY[k]).slice(0, 10).map(k => UNIT_BY_KEY[k]);
    }

    function rememberRecentUnit(k) {
      let keys = [];
      try { keys = JSON.parse(localStorage.getItem('ml_pos_recent_units') || '[]'); } catch (e) { keys = []; }
      if (!Array.isArray(keys)) keys = [];
      keys = [k].concat(keys.filter(x => x !== k)).slice(0, 10);
      try { localStorage.setItem('ml_pos_recent_units', JSON.stringify(keys)); } catch (e) {}
    }

    function toggleUnitPickerAll() {
      if (!unitPickerState) return;
      unitPickerState.showAll = !unitPickerState.showAll;
      document.getElementById('unitPickerSearch').value = '';
      document.getElementById('unitPickerAllBtn').textContent = unitPickerState.showAll ? '⭐ آخر المستخدمة' : '📋 عرض كل الوحدات';
      renderUnitPickerList();
    }

    function pickUnitFromPicker(k) {
      const st = unitPickerState;
      rememberRecentUnit(k);
      closeUnitPicker();
      if (st && typeof st.onPick === 'function') st.onPick(k);
    }

    function onUnitPickerKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); closeUnitPicker(); return; }
      if (e.key === 'Enter') {
        e.preventDefault();
        const first = document.querySelector('#unitPickerList .unit-pick-btn:not([disabled])');
        if (first) first.click();
      }
    }

    function clearUnitFromPicker() {
      if (!requirePermAny(['entry.clearUnitLine'])) return;
      const st = unitPickerState;
      closeUnitPicker();
      if (st && typeof st.onClear === 'function') st.onClear();
    }

    // ============================================================
    //  شاشة تعريف الأصناف: خمس وحدات اختيارية + نسبة هامش الربح
    // ============================================================
    const ENTRY_ROWS = MAX_ENTRY_UNIT_ROWS;
    let entryRowKeys = new Array(ENTRY_ROWS + 1).fill('');
    let entrySellManual = new Array(ENTRY_ROWS + 1).fill(false);
    let entryCurrentGroupKey = '';
    let entryChooserTimer = null;
    let entryChooserShownFor = '';
    let entryVisibleRows = 1;
    let entryPrevLoadedGroup = '';

    function syncEntryRowsVisibility() {
      let lastKeyed = 0;
      for (let i = 1; i <= ENTRY_ROWS; i++) if (entryRowKeys[i]) lastKeyed = i;
      if (lastKeyed > entryVisibleRows) entryVisibleRows = lastKeyed;
      if (entryVisibleRows < 1) entryVisibleRows = 1;
      for (let i = 1; i <= ENTRY_ROWS; i++) {
        const row = document.getElementById('entryRow' + i);
        if (!row) continue;
        row.classList.toggle('entry-row-hidden', i > entryVisibleRows);
        row.classList.toggle('no-unit', !entryRowKeys[i]);
      }
      const addBtn = document.getElementById('entryAddUnitBtn');
      if (addBtn) addBtn.style.display = entryVisibleRows >= ENTRY_ROWS && entryRowKeys[ENTRY_ROWS] ? 'none' : '';
    }

    function addEntryUnitRow() {
      if (!requirePerm('entry.addUnit')) return;
      // إن كان آخر سطر ظاهر بلا وحدة نفتح اختيار الوحدة له بدل إضافة سطر جديد فارغ
      if (!entryRowKeys[entryVisibleRows]) { openEntryUnitPicker(entryVisibleRows); return; }
      if (entryVisibleRows >= ENTRY_ROWS) { SoundFX.warn(); showToast('⚠️ وصلت للحد الأقصى من الوحدات في الصنف الواحد (' + ENTRY_ROWS + ').'); return; }
      entryVisibleRows++;
      syncEntryRowsVisibility();
      openEntryUnitPicker(entryVisibleRows);
    }

    async function removeSelectedEntryUnits() {
      if (!requirePerm('entry.deleteUnit')) return;
      const sel = [];
      for (let i = 1; i <= ENTRY_ROWS; i++) { const c = document.getElementById('entrySel' + i); if (c && c.checked && i <= entryVisibleRows) sel.push(i); }
      if (!sel.length) { SoundFX.warn(); showToast('⚠️ حدّد وحدة أولاً (مربع التحديد بجانبها) ثم اضغط حذف وحدة.'); return; }
      const r = await uiConfirm(`حذف ${sel.length} وحدة من شاشة تعريف الأصناف؟ (لا يُحذف شيء من المخزون)`, { yesLabel: 'نعم، حذف' });
      if (!r.ok) return;
      const snap = [];
      for (let i = 1; i <= ENTRY_ROWS; i++) {
        if (sel.includes(i) || i > entryVisibleRows) continue;
        snap.push({
          key: entryRowKeys[i], manual: entrySellManual[i], barcodes: getEntryRowBarcodes(i),
          v: ['entryBarcode', 'entryCost', 'entrySell', 'entryFactor', 'entryQty'].map(p => eIn(p, i).value)
        });
      }
      for (let i = 1; i <= ENTRY_ROWS; i++) {
        ['entryBarcode', 'entryCost', 'entrySell', 'entryFactor', 'entryQty'].forEach(p => { eIn(p, i).value = ''; });
        const _xb2 = document.getElementById('entryExtraBarcodes' + i); if (_xb2) _xb2.innerHTML = '';
        entryRowKeys[i] = ''; entrySellManual[i] = false;
        const c = document.getElementById('entrySel' + i); if (c) c.checked = false;
      }
      snap.forEach((s, idx) => {
        const i = idx + 1;
        entryRowKeys[i] = s.key; entrySellManual[i] = s.manual;
        ['entryBarcode', 'entryCost', 'entrySell', 'entryFactor', 'entryQty'].forEach((p, k) => { eIn(p, i).value = s.v[k]; });
        setEntryRowBarcodes(i, s.barcodes || []);
      });
      entryVisibleRows = Math.max(1, snap.length);
      for (let i = 1; i <= ENTRY_ROWS; i++) updateEntryRowLabels(i);
      syncEntryRowsVisibility();
      SoundFX.save();
      showToast('🗑️ تم حذف الوحدة من شاشة تعريف الأصناف (المخزون لم يتأثر).');
    }

    function onEntryQtyKey(e, i) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      let nextRow = 0;
      for (let k = i + 1; k <= entryVisibleRows; k++) { nextRow = k; break; }
      if (nextRow) {
        if (entryRowKeys[nextRow]) { const b = eIn('entryBarcode', nextRow); b.focus(); b.select && b.select(); }
        else openEntryUnitPicker(nextRow);
      } else {
        saveNewItem();
      }
    }

    function eIn(prefix, i) { return document.getElementById(prefix + i); }

    function updateEntryRowLabels(i) {
      const key = entryRowKeys[i];
      const nm = key ? getUnitLabel(key) : '';
      const sfx = nm ? ' ' + nm : ' الوحدة';
      document.getElementById('entryLblBar' + i).textContent = 'باركود' + sfx;
      document.getElementById('entryLblCost' + i).textContent = 'تكلفة' + sfx;
      document.getElementById('entryLblSell' + i).textContent = 'بيع' + sfx;
      document.getElementById('entryLblFac' + i).textContent = 'شد' + sfx;
      document.getElementById('entryLblQty' + i).textContent = 'الكمية المضافة (' + (nm || 'الوحدة') + ')';
      eIn('entryUnit', i).value = nm;
      syncEntryRowsVisibility();
      const fac = eIn('entryFactor', i);
      fac.readOnly = (key === 'unit');
      if (key === 'unit') fac.value = '1';
    }


// الجولة 28 (طلب محمد): مربع بجانب كل باركود في تعريف الأصناف يولّد باركوداً داخلياً متسلسلاً 5 أرقام أولها 00
function r28AllBarcodes(){var set=new Set();(typeof unitRecords!=='undefined'?unitRecords:[]).forEach(function(r){(r.barcodes||[r.barcode]).forEach(function(b){if(b)set.add(String(b).trim())})});
 document.querySelectorAll('#entryScreen input[id^="entryBarcode"]:not(#entryBarcodeSearch),#entryScreen .entry-extra-barcode').forEach(function(e){if(e.value.trim())set.add(e.value.trim())});return set}
function r28GenBarcode(){var used=r28AllBarcodes();for(var n=1;n<=999;n++){var code='00'+String(n).padStart(3,'0');if(!used.has(code))return code}return ''}
function r28IsGenFormat(v){return /^00\d{3}$/.test(String(v||'').trim())}
function r28AttachGenBox(inp){
 if(!inp||inp._r28gen)return;inp._r28gen=true;
 // طلب محمد: المربع داخل خلية الباركود بجانب × من اليمين وفوقه «داخلي»
 var wrap=document.createElement('span');wrap.className='bc-inwrap';
 inp.parentNode.insertBefore(wrap,inp);wrap.appendChild(inp);
 var lab=document.createElement('label');lab.className='r28-gen';lab.title='توليد باركود داخلي تلقائي';
 var cap=document.createElement('span');cap.textContent='داخلي';
 var chk=document.createElement('input');chk.type='checkbox';chk.className='r28-gen-barcode-chk';
 lab.appendChild(cap);lab.appendChild(chk);wrap.appendChild(lab);
 chk.addEventListener('change',function(){
  if(chk.checked){var code=r28GenBarcode();if(!code){chk.checked=false;showToast('⚠️ انتهت أرقام الباركود الداخلي');return}inp.value=code;inp.readOnly=true;inp.dataset.r28Generated='1'}
  else{inp.value='';inp.readOnly=false;delete inp.dataset.r28Generated;if(inp.classList.contains('entry-extra-barcode'))wrap.remove()}
 });
 inp.addEventListener('change',function(){
  if(!inp.dataset.r28Generated&&r28IsGenFormat(inp.value)){showToast('⚠️ لا يُقبل باركود يدوي مثل المولّد الداخلي (5 أرقام تبدأ بـ00)، علّم المربع لتوليده');inp.value='';inp.focus()}
  // خلية باركود إضافية فُرّغت تُحذف؛ الأولى تبقى فارغة
  if(inp.classList.contains('entry-extra-barcode')&&!inp.value.trim())wrap.remove();
 });
}
function r28InitGenBoxes(){document.querySelectorAll('#entryScreen input[id^="entryBarcode"]:not(#entryBarcodeSearch),#entryScreen .entry-extra-barcode').forEach(function(inp){
 r28AttachGenBox(inp);
 // القيمة فُرّغت برمجياً (تفريغ الحقول/صنف آخر): يُفك المربع أيضاً
 var c=inp.parentNode.querySelector('.r28-gen-barcode-chk');
 if(c&&c.checked&&!inp.value){c.checked=false;inp.readOnly=false;delete inp.dataset.r28Generated}
})}
// طلب محمد: الباركود بمستوى خلية الوحدة، زر صغير على يمينها ومربع التحديد
// على يمين الزر، والشد بين الوحدة والتكلفة
function r33LayoutEntryRows(){
 for(var i=1;i<=ENTRY_ROWS;i++){
  var row=document.getElementById('entryRow'+i),inp=document.getElementById('entryBarcode'+i);
  if(!row||!inp||row.dataset.r33)continue;row.dataset.r33='1';
  var group=inp.closest('.field-group'),btn=document.getElementById('entryAddBarcodeBtn'+i);
  var line=document.createElement('div');line.className='bc-line';
  group.insertBefore(line,inp);
  var sel=row.querySelector('.unit-sel-col');if(sel)line.appendChild(sel);
  if(btn){btn.textContent='+ باركود';btn.title='إضافة باركود';line.appendChild(btn)}
  line.appendChild(inp);
  group.classList.add('bc-group');
  var cost=document.getElementById('entryCost'+i),fac=document.getElementById('entryFactor'+i);
  if(cost&&fac)row.insertBefore(fac.closest('.field-group'),cost.closest('.field-group'));
  var unit=document.getElementById('entryUnit'+i);
  if(unit)unit.dataset.next='entryFactor'+i;
  if(fac)fac.dataset.next='entryCost'+i;
  var sell=document.getElementById('entrySell'+i);if(sell)sell.dataset.next='entryQty'+i;
 }
}
document.addEventListener('DOMContentLoaded',function(){r33LayoutEntryRows();setTimeout(r28InitGenBoxes,500);setInterval(r28InitGenBoxes,1000)});
if(document.readyState!=='loading'){setTimeout(function(){r33LayoutEntryRows();r28InitGenBoxes()},0);setInterval(function(){r33LayoutEntryRows();r28InitGenBoxes()},1000)}

    function addEntryExtraBarcode(i, value) {
      if (value === undefined && !requirePerm('entry.addBarcode')) return;
      const box = document.getElementById('entryExtraBarcodes' + i);
      if (!box) return null;
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'input-green extra-barcode-input entry-extra-barcode';
      inp.placeholder = 'باركود إضافي للوحدة';
      if (value) inp.value = value;
      box.appendChild(inp);
      r28AttachGenBox(inp);
      if (!value) inp.focus();
      return inp;
    }
    function getEntryRowBarcodes(i) {
      const main = toEnglishDigits(eIn('entryBarcode', i).value).trim();
      const extras = [...document.querySelectorAll('#entryExtraBarcodes' + i + ' .entry-extra-barcode')]
        .map(el => toEnglishDigits(el.value).trim()).filter(Boolean);
      return cleanBarcodeList([main].concat(extras));
    }
    function setEntryRowBarcodes(i, list) {
      const clean = cleanBarcodeList(list);
      eIn('entryBarcode', i).value = clean[0] || '';
      const box = document.getElementById('entryExtraBarcodes' + i);
      if (box) box.innerHTML = '';
      clean.slice(1).forEach(c => addEntryExtraBarcode(i, c));
    }
    function clearEntryRow(i) {
      delete entryAutoPrice[i];
      ['entryBarcode', 'entryCost', 'entrySell', 'entryFactor', 'entryQty'].forEach(p => { eIn(p, i).value = ''; });
      const _xb = document.getElementById('entryExtraBarcodes' + i); if (_xb) _xb.innerHTML = '';
      entryRowKeys[i] = '';
      entrySellManual[i] = false;
      updateEntryRowLabels(i);
    }

    function currentEntryItemNo() {
      const n = parseInt(toEnglishDigits(document.getElementById('entryItemNo').value).trim(), 10);
      return n > 0 ? n : 0;
    }

    let entryAutoPrice = {}; // سطر وحدة جديدة: أسعار مشتقة تلقائياً حتى يغيّرها المستخدم
    function entryExistingPiece(excludeRow) {
      const rows = [];
      for (let k = 1; k <= ENTRY_ROWS; k++) {
        if (k === excludeRow || !entryRowKeys[k]) continue;
        const f = entryRowFactor(k);
        if (f > 0) rows.push({ cost: parseEnFloat(eIn('entryCost', k).value), sell: parseEnFloat(eIn('entrySell', k).value), factor: f });
      }
      const raw = entryMarginRaw();
      const margin = raw === '' ? null : parseEnFloat(raw);
      let piece = autoNewUnitPiece(rows, margin);
      if (piece) return piece;
      const no = currentEntryItemNo();
      const recs = no ? unitRecords.filter(r => parseInt(r.itemNo, 10) === no) : [];
      const recMargin = margin !== null ? margin
        : (groupMarginLocked(recs) ? groupLastMarginPct(recs) : null);
      return autoNewUnitPiece(recs.map(r => ({ cost: r.cost, sell: r.sell, factor: pricingFactor(r) })), recMargin);
    }
    function fillEntryAutoPrice(i) {
      const piece = entryAutoPrice[i];
      const f = entryRowFactor(i);
      if (!piece || !(f > 0)) return false;
      if (piece.pieceCost > 0) eIn('entryCost', i).value = fmtMoneyField(piece.pieceCost * f);
      if (piece.pieceSell > 0) eIn('entrySell', i).value = fmtMoneyField(piece.pieceSell * f);
      return true;
    }
    function setEntryRowUnit(i, key) {
      delete entryAutoPrice[i];
      const prev = entryRowKeys[i];
      if (prev && prev !== key) {
        ['entryBarcode', 'entryCost', 'entrySell', 'entryFactor', 'entryQty'].forEach(p => { eIn(p, i).value = ''; });
        const _xb3 = document.getElementById('entryExtraBarcodes' + i); if (_xb3) _xb3.innerHTML = '';
      }
      entryRowKeys[i] = key;
      entrySellManual[i] = false;
      updateEntryRowLabels(i);
      if (prev === key) return;
      const no = currentEntryItemNo();
      const rec = no ? unitRecords.find(r => parseInt(r.itemNo, 10) === no && r.unitType === key) : null;
      if (rec) {
        setEntryRowBarcodes(i, recBarcodes(rec));
        eIn('entryCost', i).value = fmtMoneyField(rec.cost);
        eIn('entrySell', i).value = fmtMoneyField(rec.sell);
        eIn('entryFactor', i).value = String(parseFloat(rec.packFactor) || 1);
        // الكمية المضافة تبدأ 0 دائماً: تعديل السعر/الهامش وحده لا يضيف رصيداً
        // ولا يمس حساب المورد؛ حساب المورد من فواتير التوريد وقت إنشائها فقط،
        // ولا يُضاف له إلا إدخال جديد بكمية > 0 وتكلفة وقت الإدخال.
        eIn('entryQty', i).value = '0';
      } else {
        // وحدة جديدة لصنف موجود: الأسعار من الموجود وحسب الشد عند كتابته
        const piece = entryExistingPiece(i);
        if (piece) entryAutoPrice[i] = piece;
      }
      if (key === 'unit') eIn('entryFactor', i).value = '1';
      fillEntryAutoPrice(i);
    }

    function openEntryUnitPicker(i) {
      if (!requirePermAny(['entry.unitPicker','entry.addUnit'])) return;
      const exclude = [];
      for (let k = 1; k <= ENTRY_ROWS; k++) if (k !== i && entryRowKeys[k]) exclude.push(entryRowKeys[k]);
      openUnitPicker({
        exclude,
        current: entryRowKeys[i],
        onPick: key => {
          setEntryRowUnit(i, key);
          let c = eIn('entryBarcode', i);
          // الباركود مكتوب سلفاً: انتقل لما بعد الوحدة
          if (c && c.value.trim()) { c = eIn('entryFactor', i); if (c.readOnly) c = eIn('entryCost', i); }
          if (c) { c.focus(); c.select && c.select(); }
        },
        onClear: entryRowKeys[i] ? () => clearEntryRow(i) : null
      });
    }

    function onEntryUnitKey(e, i) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (e.key === 'Enter' && entryRowKeys[i]) { const f = eIn('entryFactor', i), c = f.readOnly ? eIn('entryCost', i) : f; c.focus(); c.select && c.select(); }
        else openEntryUnitPicker(i);
      }
    }

    // ----- هامش موحّد: تعديل تكلفة/بيع/شد أي وحدة يعيد تسعير باقي الوحدات المعروضة فوراً -----
    // قيمة الحبة = تكلفة الوحدة المعدّلة ÷ شدها، وبيع الحبة = تكلفتها × (1 + الهامش).
    // كتابة سعر البيع يدوياً تشتق الهامش الموحّد منه وتحدّث خانة الهامش.
    let entryPricingAnchorRow = 0;
    // مربع تحديد هامش الربح (الإدخال): معلّم = البيع مقفل ويُحسب من النسبة،
    // غير معلّم = النسبة فارغة ومعطّلة والبيع مفتوح يدوياً.
    // entryLastMarginPct: آخر نسبة كُتبت للصنف المعروض حالياً (تُستعاد عند إعادة التعليم).
    let entryLastMarginPct = null;
    function entryMarginLocked() { const c = document.getElementById('entryMarginLock'); return !!(c && c.checked); }
    function entryMarginRaw() { return entryMarginLocked() ? toEnglishDigits(document.getElementById('entryMarginPct').value).trim() : ''; }
    function applyEntryMarginLockUI() {
      const locked = entryMarginLocked();
      const m = document.getElementById('entryMarginPct');
      if (m) m.disabled = !locked;
      for (let i = 1; i <= ENTRY_ROWS; i++) {
        const s = eIn('entrySell', i); if (s) s.readOnly = locked;
        const c = eIn('entryCost', i); if (c) c.setAttribute('data-next', locked ? ('entryFactor' + i) : ('entrySell' + i));
      }
    }
    function setEntryMarginState(locked, value, lastPct) {
      const chk = document.getElementById('entryMarginLock');
      const m = document.getElementById('entryMarginPct');
      entryLastMarginPct = Number.isFinite(parseFloat(lastPct)) ? parseFloat(lastPct) : null;
      if (chk) chk.checked = !!locked;
      if (m) m.value = (locked && Number.isFinite(parseFloat(value))) ? fmtMarginField(parseFloat(value)) : '';
      applyEntryMarginLockUI();
    }
    function onEntryMarginLockToggle() {
      if (!requirePerm('entry.margin')) return;
      const m = document.getElementById('entryMarginPct');
      if (entryMarginLocked()) {
        // إعادة التعليم: تُكتب آخر نسبة لهذا الصنف تلقائياً إن وُجدت،
        // وصنف بلا نسبة سابقة تبقى الخلية فارغة لكتابتها والبيع مقفل.
        if (entryLastMarginPct !== null) m.value = fmtMarginField(entryLastMarginPct);
        applyEntryMarginLockUI();
        if (entryMarginRaw() !== '') onEntryMarginInput();
        else if (m) m.focus();
      } else {
        const cur = parseEnFloat(toEnglishDigits(m.value).trim());
        if (Number.isFinite(cur) && toEnglishDigits(m.value).trim() !== '') entryLastMarginPct = cur;
        m.value = '';
        applyEntryMarginLockUI();
      }
    }
    function entryRowFactor(i) {
      if (entryRowKeys[i] === 'unit') return 1;
      const f = parseEnFloat(eIn('entryFactor', i).value);
      return f > 0 ? f : 0;
    }
    function syncEntryPricing(anchorRow) {
      const i = anchorRow;
      if (!i || !entryRowKeys[i]) return;
      const f = entryRowFactor(i);
      if (!(f > 0)) return;
      const cost = parseEnFloat(eIn('entryCost', i).value);
      const sell = parseEnFloat(eIn('entrySell', i).value);
      const raw = entryMarginRaw();
      const piece = unifiedPieceValues(cost, f, raw === '' ? null : parseEnFloat(raw), sell, 0);
      if (!(piece.pieceCost > 0) && !(piece.pieceSell > 0)) return;
      entryPricingAnchorRow = i;
      if (raw !== '' && piece.pieceCost > 0) {
        eIn('entrySell', i).value = fmtMoneyField(piece.pieceSell * f);
      }
      for (let k = 1; k <= ENTRY_ROWS; k++) {
        if (k === i || !entryRowKeys[k]) continue;
        const fk = entryRowFactor(k);
        if (!(fk > 0)) continue;
        if (piece.pieceCost > 0) eIn('entryCost', k).value = fmtMoneyField(piece.pieceCost * fk);
        if (piece.pieceSell > 0) eIn('entrySell', k).value = fmtMoneyField(piece.pieceSell * fk);
      }
    }
    function applyAutoSell(i) { syncEntryPricing(i); }
    function onEntryCostInput(i) { delete entryAutoPrice[i]; entrySellManual[i] = false; syncEntryPricing(i); }
    function onEntrySellInput(i) {
      delete entryAutoPrice[i];
      entrySellManual[i] = eIn('entrySell', i).value.trim() !== '';
      // البيع اليدوي (غير معلّم) لا يكتب في خلية الهامش ولا يغيّر آخر نسبة محفوظة؛
      // ينتشر لباقي الوحدات بالشد فقط (هامش موحّد ضمنياً).
      syncEntryPricing(i);
    }
    function onEntryFactorInput(i) {
      // شد الوحدة الجديدة: تُحسب أسعارها من الموجود بالشد ما لم يغيّرها المستخدم
      if (entryAutoPrice[i] && fillEntryAutoPrice(i)) return;
      // طلب محمد: تعديل الشد يعيد حساب سعر هذه الوحدة (تكلفة وبيع) من وحدة
      // أخرى مسعّرة حسب الشد، الأصغر أولاً
      const f = entryRowFactor(i);
      let ref = 0, refF = Infinity;
      for (let k = 1; k <= ENTRY_ROWS; k++) {
        if (k === i || !entryRowKeys[k]) continue;
        const fk = entryRowFactor(k);
        if (fk > 0 && fk < refF && (parseEnFloat(eIn('entryCost', k).value) > 0 || parseEnFloat(eIn('entrySell', k).value) > 0)) { ref = k; refF = fk; }
      }
      if (f > 0 && ref) {
        const c = parseEnFloat(eIn('entryCost', ref).value) / refF;
        const sl = parseEnFloat(eIn('entrySell', ref).value) / refF;
        if (c > 0) eIn('entryCost', i).value = fmtMoneyField(c * f);
        if (sl > 0) eIn('entrySell', i).value = fmtMoneyField(sl * f);
        return;
      }
      syncEntryPricing(i);
    }
    function onEntryMarginInput() {
      if (!requirePerm('entry.margin')) return;
      const _negRaw = entryMarginRaw();
      if (_negRaw !== '' && parseEnFloat(_negRaw) < 0) {
        showToast('⚠️ هامش الربح لا يكون سالباً.');
        return;
      }
      // حذف النسبة يدوياً أثناء التعليم: يبقى البيع مقفلاً وآخر نسبة محفوظة
      // حتى تُكتب نسبة جديدة أو يُلغى التعليم (الأوضح: القفل بالمربع لا بالخلية).
      const rawNow = entryMarginRaw();
      if (rawNow !== '' && Number.isFinite(parseEnFloat(rawNow))) entryLastMarginPct = parseEnFloat(rawNow);
      entrySellManual.fill(false);
      let anchor = entryPricingAnchorRow;
      if (!anchor || !entryRowKeys[anchor] || !(parseEnFloat(eIn('entryCost', anchor).value) > 0)) {
        anchor = 0;
        let bestF = Infinity;
        for (let i = 1; i <= ENTRY_ROWS; i++) {
          if (!entryRowKeys[i] || !(parseEnFloat(eIn('entryCost', i).value) > 0)) continue;
          const f = entryRowFactor(i);
          if (f > 0 && f < bestF) { bestF = f; anchor = i; }
        }
      }
      if (anchor) syncEntryPricing(anchor);
    }

    function initEntryScreenListeners() {
      for (let i = 1; i <= ENTRY_ROWS; i++) {
        eIn('entryCost', i).addEventListener('input', () => onEntryCostInput(i));
        eIn('entrySell', i).addEventListener('input', () => onEntrySellInput(i));
        eIn('entryFactor', i).addEventListener('input', () => onEntryFactorInput(i));
      }
      document.getElementById('entryMarginPct').addEventListener('input', onEntryMarginInput);
      applyEntryMarginLockUI();
      document.addEventListener('click', e => {
        const dd = document.getElementById('exportMenu');
        if (dd && !e.target.closest('.export-dd')) dd.classList.remove('open');
      });
    }

    function prepareEntryScreen() {
      const dateEl = document.getElementById('entryDate');
      if (dateEl && !dateEl.value) dateEl.value = getTodayDate();
      syncEntryDateDisplay();
      const itemNoEl = document.getElementById('entryItemNo');
      const scr = document.getElementById('entryScreen');
      if (itemNoEl && !(scr && scr.classList.contains('mode-invoice'))) {
        itemNoEl.readOnly = true;
        const cur = parseInt(toEnglishDigits(itemNoEl.value).trim(), 10);
        const formNew = !document.getElementById('entryName').value.trim() && !entryCurrentGroupKey;
        if (!itemNoEl.value.trim() || (formNew && unitRecords.some(r => parseInt(r.itemNo, 10) === cur))) {
          itemNoEl.value = String(getNextSerialItemNo());
        }
      }
      onEntryItemNoInput();
    }

    function clearEntryUnitRows() {
      for (let i = 1; i <= ENTRY_ROWS; i++) clearEntryRow(i);
      entryVisibleRows = 1;
      for (let i = 1; i <= ENTRY_ROWS; i++) { const c = document.getElementById('entrySel' + i); if (c) c.checked = false; }
      syncEntryRowsVisibility();
    }

    // ----- موردو الصنف (تكلفة كل مورد على حدة) -----
    function supKey(s) {
      const c = String(s.code || '').trim().toLowerCase();
      return c ? c : 'n:' + String(s.name || '').trim().toLowerCase();
    }

    function getGroupSuppliers(groupKey) {
      const map = new Map();
      getGroupRecords(groupKey).forEach(rec => {
        (rec.supCosts || []).forEach(s => {
          const k = supKey(s);
          if (k === 'n:') return;
          if (!map.has(k)) map.set(k, { code: s.code || '', name: s.name || '', costs: {}, sells: {}, marginPct: null, date: '' });
          const e = map.get(k);
          e.costs[rec.unitType] = s.cost;
          if (Number.isFinite(parseFloat(s.sell))) e.sells[rec.unitType] = parseFloat(s.sell);
          if (e.marginPct === null && Number.isFinite(parseFloat(s.marginPct))) e.marginPct = parseFloat(s.marginPct);
          if (s.code && !e.code) e.code = s.code;
          if (s.name && !e.name) e.name = s.name;
          if ((s.date || '') > e.date) e.date = s.date || '';
        });
      });
      return Array.from(map.values()).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    }

    function upsertSupCost(rec, sup, cost, date, sell, marginPct) {
      const k = supKey(sup || {});
      if (k === 'n:') return;
      const old = (Array.isArray(rec.supCosts) ? rec.supCosts : []).find(x => supKey(x) === k);
      upsertSupPricing(rec, sup, cost,
        sell === undefined ? (old && Number.isFinite(parseFloat(old.sell)) ? parseFloat(old.sell) : 0) : sell,
        marginPct === undefined ? (old && Number.isFinite(parseFloat(old.marginPct)) ? parseFloat(old.marginPct) : null) : marginPct,
        date);
    }

    let supChooserList = [];
    function openSupplierChooser(auto) {
      if (!requirePerm('entry.chooseSupplier')) return;
      if (!entryCurrentGroupKey) { if (!auto) showToast('ℹ️ اختر صنفًا موجودًا أولاً (بالباركود أو برقم الصنف).'); return; }
      supChooserList = getGroupSuppliers(entryCurrentGroupKey);
      if (!supChooserList.length) { if (!auto) showToast('ℹ️ لا يوجد موردون مسجلون لهذا الصنف بعد.'); return; }
      const box = document.getElementById('supChooserList');
      box.innerHTML = supChooserList.map((s, idx) => {
        const costs = Object.keys(s.costs).map(k => `${escHtml(getUnitLabel(k))}: ${safeMoney(s.costs[k])}`).join(' | ');
        return `<button type="button" class="btn-yellow sup-choose-btn" onclick="applyChosenSupplier(${idx})">
          <b>${s.code ? '[' + escHtml(s.code) + '] ' : ''}${escHtml(s.name) || '---'}</b>
          <small>التكلفة: ${costs || '-'}${s.date ? ' — آخر توريد: ' + escHtml(formatAppDate(s.date)) : ''}</small>
        </button>`;
      }).join('');
      document.getElementById('supChooserModal').classList.add('open');
    }

    function closeSupplierChooser() {
      document.getElementById('supChooserModal').classList.remove('open');
    }

    function applyChosenSupplier(idx) {
      const s = supChooserList[idx];
      closeSupplierChooser();
      if (!s) { exchangeChooserActive = false; return; }
      if (typeof exchangeChooserActive !== 'undefined' && exchangeChooserActive) {
        exchangeChooserActive = false;
        document.getElementById('exSupplierCode').value = s.code || '';
        document.getElementById('exSupplierName').value = s.name || '';
        for (let i = 1; i <= EX_ROWS; i++) {
          const key = exRowKeys[i];
          if (key && s.costs[key] !== undefined) exIn('exCost', i).value = fmtMoneyField(s.costs[key]);
          if (key && s.sells && s.sells[key] !== undefined) exIn('exSell', i).value = fmtMoneyField(s.sells[key]);
        }
        if (s.marginPct !== null && s.marginPct !== undefined) {
          document.getElementById('exMarginPct').value = fmtMarginField(s.marginPct);
        }
        updateExchangeDraftTotal();
        SoundFX.view();
        showToast(`✅ تم اختيار المورد (${s.name || s.code}) وعرض تكلفته وبيعه وهامشه الموحّد للصنف.`);
        return;
      }
      document.getElementById('entrySupplierCode').value = s.code || '';
      document.getElementById('entrySupplierName').value = s.name || '';
      for (let i = 1; i <= ENTRY_ROWS; i++) {
        const key = entryRowKeys[i];
        if (key && s.costs[key] !== undefined) eIn('entryCost', i).value = fmtMoneyField(s.costs[key]);
        if (key && s.sells && s.sells[key] !== undefined) eIn('entrySell', i).value = fmtMoneyField(s.sells[key]);
      }
      if (s.marginPct !== null && s.marginPct !== undefined && entryMarginLocked()) {
        document.getElementById('entryMarginPct').value = fmtMarginField(s.marginPct);
        entryLastMarginPct = parseFloat(s.marginPct);
      }
      applyEntryMarginLockUI();
      SoundFX.view();
      showToast(`✅ تم اختيار المورد (${s.name || s.code}) وعرض تكلفته وبيعه وهامشه الموحّد للصنف.`);
    }

    function newSupplierForItem() {
      closeSupplierChooser();
      document.getElementById('entrySupplierCode').value = '';
      document.getElementById('entrySupplierName').value = '';
      document.getElementById('entrySupplierCode').focus();
    }

    function fillEntryFromItemNo(num, keepQtyEmpty = false) {
      const alertBox = document.getElementById('entryDeletedItemAlert');
      const newNotice = document.getElementById('entryNewItemNotice');
      const banner = document.getElementById('existingItemBanner');
      const groupRecs = unitRecords.filter(r => parseInt(r.itemNo, 10) === num).sort(unitSortFn);

      if (groupRecs.length > 0) {
        alertBox.style.display = 'none';
        newNotice.style.display = 'none';
        const base = groupRecs.find(r => r.supplierCode || r.supplierName) || groupRecs[0];
        entryCurrentGroupKey = base.groupKey;

        document.getElementById('entryItemNo').value = String(num);
        document.getElementById('entryName').value = base.name || '';
        document.getElementById('entrySupplierCode').value = base.supplierCode || '';
        document.getElementById('entrySupplierName').value = base.supplierName || '';
        const lastMargin = groupLastMarginPct(groupRecs);
        const lockedMargin = groupMarginLocked(groupRecs);
        setEntryMarginState(lockedMargin, lockedMargin ? lastMargin : null, lastMargin);
        const curEntryDateEl = document.getElementById('entryDate');
        if (curEntryDateEl && !curEntryDateEl.value) curEntryDateEl.value = getTodayDate();
        syncEntryDateDisplay();

        // صنف موجود: لا نعرض وحداته؛ نترك سطر وحدة فارغ واحد، وبيانات الوحدة تظهر عند اختيارها
        if (entryPrevLoadedGroup !== base.groupKey) clearEntryUnitRows();
        entryPrevLoadedGroup = base.groupKey;

        banner.style.display = 'flex';
        const stockTxt = groupRecs.map(r => `${getUnitLabel(r.unitType)}: ${escHtml(safeQty(r.qty))}`).join(' | ');
        document.getElementById('existingItemMsg').textContent =
          `${t('existingFoundPrefix')}${num}${t('existingFoundSuffix')} (${stockTxt})` +
          (groupRecs.length > ENTRY_ROWS ? ` — ⚠️ للصنف ${groupRecs.length} وحدات، المعروض أول ${ENTRY_ROWS} (الباقي يُعدَّل من شاشة التخزين)` : '');
      } else {
        banner.style.display = 'none';
        if (entryCurrentGroupKey) {
          // كان معروضًا صنف موجود ثم تغيّر الرقم إلى رقم جديد: نفرّغ البيانات حتى لا تُحفظ بيانات الصنف السابق تحت الرقم الجديد
          entryCurrentGroupKey = '';
          ['entryName', 'entrySupplierCode', 'entrySupplierName'].forEach(id => { document.getElementById(id).value = ''; });
          entryPrevLoadedGroup = '';
          setEntryMarginState(false, null, null);
          clearEntryUnitRows();
        }
        if (deletedItemNumbers.includes(num)) {
          alertBox.style.display = 'block';
          alertBox.textContent = `ℹ️ رقم الصنف (${num}) تم مسحه سابقاً وهو فارغ الآن — يمكنك كتابة صنف جديد مكانه ليُحفظ في تسلسله (${num}) للحفاظ على الترتيب.`;
        } else {
          alertBox.style.display = 'none';
        }
      }
    }

    function onEntryBarcodeSearch() {
      if (!canDo('entry.search')) return;
      const code = toEnglishDigits(document.getElementById('entryBarcodeSearch').value).trim();
      const newNotice = document.getElementById('entryNewItemNotice');
      const banner = document.getElementById('existingItemBanner');
      clearTimeout(entryChooserTimer);

      if (!code) {
        newNotice.style.display = 'none';
        entryChooserShownFor = '';
        return;
      }

      const matchedRec = findRecByBarcode(code);
      if (matchedRec) {
        newNotice.style.display = 'none';
        fillEntryFromItemNo(parseInt(matchedRec.itemNo, 10), true);
        // الباركود لأكثر من مورد: نعرض الموردين ليختار المستخدم المورد المناسب
        if (entryChooserShownFor !== code.toLowerCase() && getGroupSuppliers(matchedRec.groupKey).length > 1) {
          entryChooserTimer = setTimeout(() => {
            entryChooserShownFor = code.toLowerCase();
            openSupplierChooser(true);
          }, 350);
        }
      } else {
        entryChooserShownFor = '';
        banner.style.display = 'none';
        newNotice.style.display = 'block';
        newNotice.textContent = t('newItemNoticeText');
      }
    }

    function onEntryItemNoInput() {
      if (!canDo('entry.search')) return;
      const rawNo = toEnglishDigits(document.getElementById('entryItemNo').value).trim();
      const alertBox = document.getElementById('entryDeletedItemAlert');
      const banner = document.getElementById('existingItemBanner');

      if (!rawNo) {
        alertBox.style.display = 'none';
        banner.style.display = 'none';
        return;
      }

      const num = parseInt(rawNo, 10);
      fillEntryFromItemNo(num, false);
    }

    function clearEntryForm(assignNextNo = true) {
      if (arguments[1] !== '__internal' && !requirePerm('entry.clear')) return;
      [
        'entryBarcodeSearch', 'entrySupplierCode', 'entrySupplierName', 'entryName'
      ].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      clearEntryUnitRows();
      setEntryMarginState(false, null, null);
      entryPricingAnchorRow = 0;
      entryCurrentGroupKey = '';
      entryPrevLoadedGroup = '';
      entryChooserShownFor = '';
      document.getElementById('entryDate').value = getTodayDate();
      syncEntryDateDisplay();
      document.getElementById('existingItemBanner').style.display = 'none';
      document.getElementById('entryDeletedItemAlert').style.display = 'none';
      document.getElementById('entryNewItemNotice').style.display = 'none';
      hideAllSupplierSuggestions();
      if (assignNextNo) {
        document.getElementById('entryItemNo').value = String(getNextSerialItemNo());
      }
      document.getElementById('entryBarcodeSearch').focus();
    }

    // التحقق من أن الباركودات النهائية للصنف غير مكررة (داخل الصنف أو مع صنف آخر)
    function findBarcodeConflict(itemNo, finalMap) {
      const seen = new Map();
      for (const [key, codes] of Object.entries(finalMap)) {
        for (const code of cleanBarcodeList(codes)) {
          const lc = code.toLowerCase();
          if (seen.has(lc)) return `الباركود (${code}) مكرر بين وحدتين لنفس الصنف (${getUnitLabel(seen.get(lc))} و ${getUnitLabel(key)})`;
          seen.set(lc, key);
          const clash = unitRecords.find(x => recHasBarcode(x, lc) && parseInt(x.itemNo, 10) !== itemNo);
          if (clash) return `الباركود (${code}) مستخدم في الصنف رقم ${clash.itemNo} (${clash.name})`;
        }
      }
      return '';
    }

    // يقرأ خلايا الإدخال ويتحقق منها ويعيد مسودة (بلا أي كتابة)، أو null
    function collectEntryDraft(defineOnly) {
      // qa43: هامش سالب مرفوض صراحة ولا ينقلب موجباً
      const _mRaw0 = entryMarginRaw();
      if (_mRaw0 !== '' && parseEnFloat(_mRaw0) < 0) {
        SoundFX.warn(); showToast('⚠️ هامش الربح لا يكون سالباً — اكتب نسبة موجبة أو أزل تعليم المربع.');
        const _me = document.getElementById('entryMarginPct'); if (_me) _me.focus();
        return null;
      }
      if (!requirePerm('entry.save')) return null;

      let itemNo = parseInt(toEnglishDigits(document.getElementById('entryItemNo').value).trim(), 10);
      if (!itemNo || itemNo <= 0) itemNo = getNextSerialItemNo();

      const supplierCode = toEnglishDigits(document.getElementById('entrySupplierCode').value).trim();
      const supplierName = toEnglishDigits(document.getElementById('entrySupplierName').value).trim();
      const entryDate = document.getElementById('entryDate').value || getTodayDate();
      const name = toEnglishDigits(document.getElementById('entryName').value).trim();

      if (!name) { SoundFX.warn(); showToast('⚠️ يرجى إدخال اسم الصنف!'); return null; }
      const nameKey = name.toLowerCase().replace(/\s+/g, ' ');
      const twin = unitRecords.find(r => parseInt(r.itemNo, 10) !== itemNo && String(r.name || '').trim().toLowerCase().replace(/\s+/g, ' ') === nameKey);
      if (twin) { SoundFX.warn(); showToast(`⚠️ الاسم مستخدم للصنف رقم ${twin.itemNo}، اختر اسماً مختلفاً.`); document.getElementById('entryName').focus(); return null; }
      // مورد مكتوب يجب أن يكون موجوداً فعلاً حتى لا ينشأ مستحق يتيم
      let entrySupplier = null;
      if (supplierCode || supplierName) {
        entrySupplier = suppliers.find(x => supplierCode && String(x.code) === supplierCode)
          || suppliers.find(x => supplierName && (x.name || '').trim().toLowerCase() === supplierName.toLowerCase()) || null;
        if (!entrySupplier) {
          SoundFX.warn(); showToast('⚠️ المورد المكتوب غير موجود، اختر مورداً مسجلاً أو اترك المورد فارغاً.');
          document.getElementById('entrySupplierCode').focus(); return null;
        }
      }

      const existingGroup = unitRecords.filter(r => parseInt(r.itemNo, 10) === itemNo);
      const wasExisting = existingGroup.length > 0;
      const groupKey = wasExisting ? existingGroup[0].groupKey : `ITEM-${itemNo}`;

      // ----- قراءة السطور (الفارغ يُترك) -----
      const rows = [];
      for (let i = 1; i <= ENTRY_ROWS; i++) {
        const key = entryRowKeys[i];
        const barcodes = getEntryRowBarcodes(i);
        const barcode = barcodes[0] || '';
        const costRaw = toEnglishDigits(eIn('entryCost', i).value).trim();
        const sellRaw = toEnglishDigits(eIn('entrySell', i).value).trim();
        const qtyRaw = defineOnly ? '' : toEnglishDigits(eIn('entryQty', i).value).trim();
        const facRaw = toEnglishDigits(eIn('entryFactor', i).value).trim();
        if (!key) {
          if (barcode || costRaw || sellRaw || qtyRaw) {
            SoundFX.warn(); showToast(`⚠️ اختر الوحدة في السطر ${i} أولاً (اضغط على خلية الوحدة).`);
            eIn('entryUnit', i).focus();
            return null;
          }
          continue;
        }
        if (!(barcode || costRaw || sellRaw || qtyRaw)) {
          SoundFX.warn(); showToast(`⚠️ السطر ${i} (${getUnitLabel(key)}) فارغ — املأ بياناته أو احذفه بزر «حذف وحدة».`);
          eIn('entryBarcode', i).focus();
          return null;
        }
        if (!barcode) { SoundFX.warn(); showToast(`⚠️ أدخل باركود الوحدة (${getUnitLabel(key)}).`); eIn('entryBarcode', i).focus(); return null; }
        rows.push({ i, key, barcode, barcodes, cost: parseEnFloat(costRaw), sell: parseEnFloat(sellRaw), qty: parseEnFloat(qtyRaw), facRaw });
      }

      if (!rows.length && (!defineOnly || !existingGroup.some(r => r.unitType))) {
        SoundFX.warn();
        showToast('⚠️ أدخل بيانات وحدة واحدة على الأقل (باركود / تكلفة / بيع / كمية).');
        return null;
      }
      if (rows.length && !rows.some(r => r.barcode)) {
        SoundFX.warn();
        showToast('⚠️ يرجى إدخال باركود واحد على الأقل لأي وحدة!');
        return null;
      }
      if (rows.some(r => r.qty < 0 || r.cost < 0 || r.sell < 0)) { SoundFX.warn(); showToast('⚠️ لا يمكن إدخال قيم سالبة.'); return null; }

      // ----- الشد -----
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
          else { SoundFX.warn(); showToast(`⚠️ حدد "الشد" للوحدة (${getUnitLabel(r.key)}) — كم حبة/وحدة أساسية تحتوي.`); eIn('entryFactor', r.i).focus(); return null; }
        }
        r.factor = f;
      }

      // ----- الباركودات النهائية -----
      const finalBarcodes = {};
      existingGroup.forEach(r => { finalBarcodes[r.unitType] = recBarcodes(r); });
      rows.forEach(r => { if (r.barcodes && r.barcodes.length) finalBarcodes[r.key] = r.barcodes; });
      const clashMsg = findBarcodeConflict(itemNo, finalBarcodes);
      if (clashMsg) { SoundFX.warn(); showToast('⚠️ ' + clashMsg); return null; }

      const low = rows.filter(r => r.cost > 0 && r.sell > 0 && r.sell < r.cost - 0.0005);
      if (low.length && !confirm('⚠️ سعر البيع أقل من التكلفة في: ' + low.map(r => getUnitLabel(r.key) + ' (بيع ' + r.sell + '، تكلفة ' + r.cost + ')').join('، ') + '\nهل تريد الحفظ رغم ذلك؟')) return null;

      if (!wasExisting && deletedItemNumbers.includes(itemNo) &&
          !confirm(`⚠️ الرقم ${itemNo} كان لصنف محذوف سابقاً. إعادة استخدامه قد تخلط السجلات القديمة. هل تريد المتابعة؟`)) return null;

      return {
        itemNo, name, supplierCode: entrySupplier ? entrySupplier.code : supplierCode, supplierName: entrySupplier ? entrySupplier.name : supplierName, entryDate, rows,
        anchorRowNo: entryPricingAnchorRow, marginRaw: entryMarginRaw(),
        locked: entryMarginLocked(), lastPct: entryLastMarginPct
      };
    }

    // يطبّق المسودة على الأصناف والأرصدة ويعيد سطور التوريد (ما كميته أكبر من صفر)
    function commitEntryDraft(d) {
      const { itemNo, name, supplierCode, supplierName, entryDate, rows } = d;
      const existingGroup = unitRecords.filter(r => parseInt(r.itemNo, 10) === itemNo);
      const groupKey = existingGroup.length ? existingGroup[0].groupKey : `ITEM-${itemNo}`;
      // ----- التنفيذ -----
      let addedSupplyCost = 0, addedSupplyQty = 0, mainUnitCost = 0, mainSet = false;
      const addedUnitsList = [];
      const supEntry = (supplierCode || supplierName) ? { code: supplierCode, name: supplierName } : null;

      // قيم الحبة السابقة قبل أي كتابة: تُحفظ إن أُدخلت تكلفة بلا هامش/بيع أو العكس
      const prevByFactor = existingGroup.slice().sort((a, b) => pricingFactor(a) - pricingFactor(b));
      const prevCostAnchor = prevByFactor.find(r => (parseFloat(r.cost) || 0) > 0);
      const prevSellAnchor = prevByFactor.find(r => (parseFloat(r.sell) || 0) > 0);
      const keepPieceCost = prevCostAnchor ? (parseFloat(prevCostAnchor.cost) || 0) / pricingFactor(prevCostAnchor) : 0;
      const keepPieceSell = prevSellAnchor ? (parseFloat(prevSellAnchor.sell) || 0) / pricingFactor(prevSellAnchor) : 0;
      existingGroup.forEach(r => { r.name = name; r.supplierCode = supplierCode; r.supplierName = supplierName; });
      if (!rows.length) {
        // تعريف بلا وحدة: صنف عند المورد وفي المخزون برصيد صفر وبلا تكلفة/بيع
        let rec = existingGroup.find(r => !r.unitType) || existingGroup[0];
        if (!rec) {
          rec = { id: `${itemNo}-none-${Date.now()}`, itemNo, groupKey, unitType: '', name, qty: 0,
            packFactor: 1, cost: 0, sell: 0, barcode: '', barcodes: [], lastSale: '-', lastIn: entryDate,
            supplierCode, supplierName, supCosts: [] };
          unitRecords.push(rec);
        }
        if (supEntry && !(rec.supCosts || []).some(x => supKey(x) === supKey(supEntry))) {
          if (!Array.isArray(rec.supCosts)) rec.supCosts = [];
          rec.supCosts.push({ code: supEntry.code, name: supEntry.name, cost: 0, date: entryDate });
        }
        deletedItemNumbers = deletedItemNumbers.filter(n => n !== itemNo);
        return [];
      }
      // عند إدخال وحدة حقيقية (تعريفاً أو بفاتورة توريد) يزول سجل «بلا وحدة» فلا يتكرر الصنف
      for (let i = unitRecords.length - 1; i >= 0; i--) {
        if (unitRecords[i].groupKey === groupKey && !unitRecords[i].unitType) unitRecords.splice(i, 1);
      }

      rows.forEach(r => {
        let rec = unitRecords.find(x => x.groupKey === groupKey && x.unitType === r.key);
        const prevQty = rec ? (parseFloat(rec.qty) || 0) : 0;
        const newQty = +(prevQty + r.qty).toFixed(4);

        if (r.qty > 0) {
          addedSupplyCost += r.qty * r.cost;
          addedSupplyQty += r.qty;
          addedUnitsList.push(getUnitLabel(r.key));
          if (!mainSet) { mainUnitCost = r.cost; mainSet = true; }
        }

        if (!rec) {
          rec = { id: `${itemNo}-${r.key}-${Date.now()}`, itemNo, groupKey, unitType: r.key, lastSale: '-', lastIn: entryDate, supCosts: [] };
          unitRecords.push(rec);
        }
        Object.assign(rec, {
          name, qty: newQty, packFactor: r.factor,
          lastIn: r.qty > 0 ? entryDate : (rec.lastIn || entryDate),
          supplierCode, supplierName,
          cost: r.cost, sell: r.sell
        });
        setRecBarcodes(rec, (r.barcodes && r.barcodes.length) ? r.barcodes : (recBarcodes(rec).length ? recBarcodes(rec) : [`${itemNo}-${r.key.toUpperCase()}`]));
      });

      // هامش موحّد: الوحدة المعدّلة أخيراً هي المرساة، وإلا ذات الشد الأصغر بين المدخلة.
      // يُطبَّق على كل وحدات الصنف (المدخلة والموجودة) ولنفس المورد فقط؛ مورد آخر لا يتأثر.
      // فاتورة التوريد أعلاه/أدناه تبقى بالتكلفة المدخلة فعلياً لكل سطر.
      const costRows = rows.filter(r => r.cost > 0);
      const sellRows = rows.filter(r => r.sell > 0);
      const anchorRow = costRows.find(r => r.i === d.anchorRowNo)
        || costRows.slice().sort((a, b) => a.factor - b.factor)[0]
        || sellRows.find(r => r.i === d.anchorRowNo)
        || sellRows.slice().sort((a, b) => a.factor - b.factor)[0]
        || null;
      if (anchorRow) {
        const marginRaw = d.marginRaw;
        unifyGroupPricing(unitRecords.filter(r => r.groupKey === groupKey), {
          anchorCost: anchorRow.cost, anchorFactor: anchorRow.factor,
          anchorSell: anchorRow.sell,
          marginPct: marginRaw === '' ? null : parseEnFloat(marginRaw),
          keepPieceCost, keepPieceSell,
          supplier: supEntry, date: entryDate
        });
      }

      if (supEntry) {
        unitRecords.filter(r => r.groupKey === groupKey).forEach(r => {
          const has = (r.supCosts || []).some(x => supKey(x) === supKey(supEntry));
          if (!has) upsertSupCost(r, supEntry, r.cost, entryDate, r.sell, groupMarginPct(unitRecords.filter(x => x.groupKey === groupKey)));
        });
      }
      // حالة مربع الهامش وآخر نسبة مكتوبة تُحفظ على كل وحدات الصنف:
      // معلّم بنسبة = هي الأخيرة؛ غير معلّم = تبقى آخر نسبة سابقة لهذا الصنف
      // (البيع اليدوي لا يمحوها) ليستعيدها عند إعادة التعليم.
      // qa45: إعادة تعريف بأسعار جديدة تحدّث النسبة المستعادة للمشتقة الحالية
      let _lastPct = d.lastPct !== null ? d.lastPct : groupLastMarginPct(existingGroup);
      if (!d.locked && anchorRow && anchorRow.cost > 0 && anchorRow.sell > 0)
        _lastPct = deriveMarginPct(anchorRow.cost, anchorRow.sell);
      stampMarginState(unitRecords.filter(r => r.groupKey === groupKey),
        d.locked, _lastPct);
      deletedItemNumbers = deletedItemNumbers.filter(n => n !== itemNo);

      return rows.filter(r => r.qty > 0).map(r => ({
        itemNo, itemName: name, groupKey, unitType: r.key,
        unitsText: getUnitLabel(r.key), barcode: r.barcode || '',
        packFactor: r.factor,
        qty: +r.qty.toFixed(4), unitCost: rMoney(r.cost),
        totalCost: rMoney(r.qty * r.cost)
      }));
    }

    // تعريف الأصناف: يحفظ بيانات الصنف دون كميات ولا فاتورة
    function saveNewItem() {
      const d = collectEntryDraft(true);
      if (!d) return;
      const wasExisting = unitRecords.some(r => parseInt(r.itemNo, 10) === d.itemNo);
      commitEntryDraft(d);
      saveAllToLocalStorage();
      renderStorageTable();
      renderLowStockTable();
      renderSuppliersTable();
      clearEntryForm(true, '__internal');
      SoundFX.save();
      showToast(wasExisting ? t('toastItemUpdatedAuto') : t('toastItemSavedNew'));
    }


    function hideSaleStockAlert() {
      const alertEl = document.getElementById('saleStockAlert');
      if (alertEl) { alertEl.style.display = 'none'; alertEl.textContent = ''; }
    }

    function showSaleStockAlert(msg) {
      const alertEl = document.getElementById('saleStockAlert');
      if (alertEl) { alertEl.textContent = toEnglishDigits(msg); alertEl.style.display = 'block'; }
    }

    function resetSaleHeaderCells() {
      document.getElementById('saleItemName').textContent = '---';
      const noEl = document.getElementById('saleItemNo'); if (noEl) noEl.textContent = '---';
      const unitBtn = document.getElementById('saleUnitDropdownBtn');
      if (unitBtn) { unitBtn.innerHTML = '<span class="unit-choose-title">اختيار الوحدة</span>---<span class="unit-choose-arrow">▼</span>'; unitBtn.disabled = true; unitBtn.setAttribute('aria-expanded', 'false'); }
      const stockEl = document.getElementById('saleStockVal');
      if (stockEl) stockEl.textContent = '---';
      const facEl = document.getElementById('saleUnitFactor');
      if (facEl) facEl.textContent = '---';
    }
    function fitSaleTotalCell() {
      const box = document.getElementById('saleCalculatedTotal');
      if (!box) return;
      const cs = getComputedStyle(box);
      const cv = fitSaleTotalCell._cv || (fitSaleTotalCell._cv = document.createElement('canvas'));
      const ctx = cv.getContext('2d');
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const needed = Math.ceil(ctx.measureText(String(box.textContent || '').trim()).width) + 34;
      box.style.width = Math.max(90, needed) + 'px';
    }
    // جدول رصيد طولي صغير من اليمين لليسار: ثلاثة صفوف فقط
    // (أسماء الوحدات، الأرصدة، الإجمالي بالحبة) وأعمدة بعدد الوحدات
    // ذات الرصيد الأكبر من صفر؛ الوحدة ذات الرصيد صفر لا تظهر.
    function saleStockTableHtml(rec) {
      const st = getRemainingStateAfterCart(rec.groupKey);
      let totalPieces = 0;
      st.list.forEach(u => { totalPieces += u.q * u.f; });
      const units = st.list.filter(u => u.q > 0);
      if (!units.length) {
        return `<table class="sale-stock-table"><tbody><tr><th>الرصيد</th></tr><tr><td>0</td></tr><tr class="sale-stock-total"><td>الإجمالي بالحبة: 0</td></tr></tbody></table>`;
      }
      const names = units.map(u => {
        const key = u.key === '__base' ? 'unit' : u.key;
        const sel = u.key === rec.unitType;
        return `<th class="${sel ? 'selected-unit' : ''}">${escHtml(getUnitLabel(key))}${sel ? ' ✔' : ''}</th>`;
      }).join('');
      const balances = units.map(u => {
        const sel = u.key === rec.unitType;
        return `<td class="${sel ? 'selected-unit' : ''}">${escHtml(safeQty(u.q))}</td>`;
      }).join('');
      return `<table class="sale-stock-table"><tbody><tr>${names}</tr><tr>${balances}</tr><tr class="sale-stock-total"><td colspan="${units.length}">الإجمالي بالحبة: ${escHtml(safeQty(totalPieces))}</td></tr></tbody></table>`;
    }
    function clearSaleScreen(focusBarcode = false) {
      if (arguments[1] !== '__internal' && !requirePerm('sale.clear')) return;
      saleUnitOverride = null;
      closeSaleUnitDropdown();
      document.getElementById('saleBarcode').value = '';
      resetSaleHeaderCells();
      document.getElementById('saleQty').value = '';
      const totalBox = document.getElementById('saleCalculatedTotal');
      totalBox.textContent = safeMoney(0);
      totalBox.classList.remove('unpriced-alert');
      fitSaleTotalCell();

      document.getElementById('saleDynamicCostLabel').textContent = 'تكلفة الوحدة';
      document.getElementById('saleDynamicSellLabel').textContent = 'سعر بيع الوحدة';
      document.getElementById('saleDynamicCostVal').textContent = safeMoney(0);
      document.getElementById('saleDynamicSellVal').textContent = safeMoney(0);

      hideSaleStockAlert();
      if (focusBarcode) {
        const bInput = document.getElementById('saleBarcode');
        if (bInput) bInput.focus();
      }
    }

    function getGroupStockSummary(groupKey) {
      const recs = getGroupRecords(groupKey);
      const units = recs.map(r => ({ rec: r, key: r.unitType, q: parseFloat(r.qty) || 0, f: parseFloat(r.packFactor) || 1 }));
      const total = units.reduce((s, u) => s + u.q * u.f, 0);
      return { recs, units, totalInUnits: +total.toFixed(4) };
    }

    // ===== نموذج الرصيد الموحد: أي وحدة تستلف من الوحدة الأكبر القريبة منها عند نقص رصيدها (يدعم أي عدد من الوحدات) =====
    const STOCK_EPS = 1e-9;
    function r4(n) { return +(+n).toFixed(4); }

    // الحالة: قائمة وحدات مرتبة من الأكبر للأصغر. إن لم توجد وحدة أساسية (شد = 1) تُضاف وحدة افتراضية (حبة) لاستيعاب الكسور
    function getGroupState(groupKey) {
      const recs = getGroupRecords(groupKey);
      const list = recs.map(r => ({ key: r.unitType, q: parseFloat(r.qty) || 0, f: parseFloat(r.packFactor) || 1 }));
      if (list.length && list[list.length - 1].f !== 1) list.push({ key: '__base', q: 0, f: 1, virtual: true });
      return { list };
    }

    function openIntoNext(list, j, times) {
      const L = list[j], M = list[j + 1], baseIdx = list.length - 1;
      const k2 = Math.floor(L.f / M.f + STOCK_EPS);
      const rem = r4(L.f - k2 * M.f);
      M.q = r4(M.q + k2 * times);
      if (rem > 0) {
        if (j + 1 !== baseIdx) list[baseIdx].q = r4(list[baseIdx].q + rem * times);
        else M.q = r4(M.q + rem * times);
      }
    }

    // محاكاة بيع على نسخة من الرصيد (لا تعدّل البيانات الفعلية)
    function simulateSale(st, unitType, qty) {
      const fail = () => ({ ok: false, state: st, opens: [] });
      if (!(qty > 0)) return fail();
      const list = st.list.map(x => ({ ...x }));
      const idx = list.findIndex(x => x.key === unitType);
      if (idx < 0) return fail();
      const opens = [];
      let guard = 0;
      while (list[idx].q + STOCK_EPS < qty) {
        let j = -1;
        for (let k = idx - 1; k >= 0; k--) { if (list[k].q + STOCK_EPS >= 1) { j = k; break; } }
        if (j < 0 || ++guard > 200000) return fail();
        list[j].q = r4(list[j].q - 1);
        openIntoNext(list, j, 1);
        opens.push(list[j].key);
      }
      list[idx].q = r4(list[idx].q - qty);
      return { ok: true, state: { list }, opens };
    }

    function maxSellable(st, unitType) {
      const list = st.list.map(x => ({ ...x }));
      const idx = list.findIndex(x => x.key === unitType);
      if (idx < 0) return 0;
      for (let j = 0; j < idx; j++) {
        const q = list[j].q;
        if (q <= 0) continue;
        list[j].q = 0;
        openIntoNext(list, j, q);
      }
      return r4(list[idx].q);
    }

    function conversionText(sim) {
      const counts = {};
      (sim.opens || []).forEach(k => { counts[k] = (counts[k] || 0) + 1; });
      return Object.keys(counts).map(k => `${getUnitLabel(k)} × ${counts[k]}`).join(' + ');
    }


    // الرصيد المتبقي بعد خصم الأصناف الموجودة في الفاتورة الحالية (بترتيب إضافتها)
    function getRemainingStateAfterCart(groupKey, skipLineId) {
      let st = getGroupState(groupKey);
      [...currentInvoiceItems].reverse().forEach(line => {
        if (String(line.groupKey) !== String(groupKey) || line.lineId === skipLineId) return;
        const r = simulateSale(st, line.unitType, line.qty);
        if (r.ok) st = r.state;
      });
      return st;
    }

    function getEffectiveAvailableForSale(rec) {
      const st = getRemainingStateAfterCart(rec.groupKey);
      const avail = maxSellable(st, rec.unitType);
      const breakdown = st.list.filter(u => !u.virtual || u.q > 0).map(u => `${getUnitLabel(u.key === '__base' ? 'unit' : u.key)}: ${u.q}`).join(' | ');
      return {
        availNumeric: avail,
        text: `${avail} ${getUnitLabel(rec.unitType)}  [${breakdown}]`
      };
    }



    // ===== قائمة وحدات الصنف المنسدلة في شاشة البيع =====
    // بعد ضرب الباركود: الضغط على الوحدة المعروضة يفتح قائمة بوحدات الصنف
    // المدخلة فقط (سعر/رصيد كل وحدة)، واختيار وحدة يبدّل سطر البيع إليها.
    let saleUnitOverride = null; // {groupKey, unitType, barcode} للوحدة المختارة من القائمة
    let saleUnitDropdownContext = null; // {type:'sale'} أو {type:'cart', lineId}

    // السجل الفعّال لشاشة البيع: وحدة الباركود المضروب، أو الوحدة المختارة من
    // القائمة ما دام الباركود المعروض هو باركودها؛ ضرب باركود وحدة أخرى يلغي الاختيار
    function getSaleEffectiveRecord() {
      const code = toEnglishDigits(document.getElementById('saleBarcode').value).trim();
      if (!code) return null;
      const scanned = findRecByBarcode(code);
      if (!scanned) return null;
      if (saleUnitOverride &&
          String(saleUnitOverride.groupKey) === String(scanned.groupKey) &&
          String(saleUnitOverride.barcode || '').toLowerCase() === code.toLowerCase()) {
        const chosen = getGroupRecords(scanned.groupKey).find(r => r.unitType === saleUnitOverride.unitType);
        if (chosen) return chosen;
      }
      if (saleUnitOverride) saleUnitOverride = null;
      return scanned;
    }

    function closeSaleUnitDropdown() {
      const dd = document.getElementById('saleUnitDropdown');
      if (dd) dd.classList.remove('open');
      saleUnitDropdownContext = null;
      const btn = document.getElementById('saleUnitDropdownBtn');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }

    function openSaleUnitDropdown(anchorEl, groupKey, currentUnitType, context) {
      const dd = document.getElementById('saleUnitDropdown');
      if (!dd || !anchorEl) return;
      const recs = getGroupRecords(groupKey);
      if (!recs.length) return;
      saleUnitDropdownContext = context;
      const skipLineId = context && context.type === 'cart' ? context.lineId : undefined;
      const st = getRemainingStateAfterCart(groupKey, skipLineId);
      dd.innerHTML = recs.map(rec => {
        const sell = getUnitSellFromRecord(rec, recs);
        const avail = maxSellable(st, rec.unitType);
        const selected = rec.unitType === currentUnitType;
        return `<button type="button" role="option" aria-selected="${selected}" class="sale-unit-option ${selected ? 'selected' : ''}" data-unit-key="${escHtml(rec.unitType)}" onclick="chooseSaleUnit('${encArg(rec.unitType)}')" onkeydown="onSaleUnitOptionKey(event)">
          <span>${selected ? '✔ ' : ''}${escHtml(getUnitLabel(rec.unitType))}<small>${escHtml(rec.barcode || '')}</small></span>
          <span class="sale-unit-opt-meta">${sell > 0 ? safeMoney(sell) : escHtml(t('unpricedText'))}<small>${escHtml(t('availableLabel'))}: ${escHtml(safeQty(avail))}</small></span>
        </button>`;
      }).join('');
      dd.classList.add('open');
      const rect = anchorEl.getBoundingClientRect();
      const ddWidth = Math.min(Math.max(250, rect.width), window.innerWidth * 0.92);
      dd.style.width = ddWidth + 'px';
      dd.style.left = Math.max(4, Math.min(rect.left, window.innerWidth - ddWidth - 4)) + 'px';
      dd.style.top = Math.min(rect.bottom + 4, Math.max(4, window.innerHeight - dd.offsetHeight - 4)) + 'px';
      const btn = document.getElementById('saleUnitDropdownBtn');
      if (btn) btn.setAttribute('aria-expanded', context && context.type === 'sale' ? 'true' : 'false');
    }

    function toggleSaleUnitDropdown(event) {
      if (!requirePerm('sale.unitChoice')) return;
      if (event) event.stopPropagation();
      const dd = document.getElementById('saleUnitDropdown');
      if (dd && dd.classList.contains('open') && saleUnitDropdownContext && saleUnitDropdownContext.type === 'sale') {
        closeSaleUnitDropdown(); return;
      }
      const rec = getSaleEffectiveRecord();
      if (!rec) return;
      openSaleUnitDropdown(event.currentTarget, rec.groupKey, rec.unitType, { type: 'sale' });
    }

    function toggleCartLineUnitDropdown(event, lineId) {
      if (event) event.stopPropagation();
      lineId = decId(lineId);
      const dd = document.getElementById('saleUnitDropdown');
      if (dd && dd.classList.contains('open') && saleUnitDropdownContext &&
          saleUnitDropdownContext.type === 'cart' && saleUnitDropdownContext.lineId === lineId) {
        closeSaleUnitDropdown(); return;
      }
      const line = currentInvoiceItems.find(x => x.lineId === lineId);
      if (!line) return;
      openSaleUnitDropdown(event.currentTarget, line.groupKey, line.unitType, { type: 'cart', lineId });
    }

    function chooseSaleUnit(unitType) {
      if (!requirePerm('sale.unitChoice')) return;
      unitType = decId(unitType);
      const ctx = saleUnitDropdownContext;
      if (!ctx) return;
      if (ctx.type === 'cart') {
        const line = currentInvoiceItems.find(x => x.lineId === ctx.lineId);
        if (!line) { closeSaleUnitDropdown(); return; }
        const recs = getGroupRecords(line.groupKey);
        const rec = recs.find(r => r.unitType === unitType);
        if (!rec) { closeSaleUnitDropdown(); return; }
        const sell = getUnitSellFromRecord(rec, recs);
        if (!sell || sell <= 0) { SoundFX.warn(); showToast(`⚠️ ${t('unpricedText')}!`); return; }
        const avail = maxSellable(getRemainingStateAfterCart(line.groupKey, line.lineId), rec.unitType);
        if (avail + 1e-9 < line.qty) {
          const warnMsg = `⚠️ الكمية في السطر (${safeQty(line.qty)}) أكبر من المتاح من ${getUnitLabel(rec.unitType)} (${safeQty(avail)})!`;
          SoundFX.warn(); showSaleStockAlert(warnMsg); showToast(warnMsg);
          return; // تبقى القائمة مفتوحة لاختيار وحدة أخرى
        }
        line.recordId = rec.id;
        line.barcode = rec.barcode;
        line.name = rec.name;
        line.unitType = rec.unitType;
        line.unitPrice = rMoney(sell);
        line.unitCost = rMoney(getUnitCostFromRecord(rec, recs));
        line.packFactor = pricingFactor(rec);
        line.total = rMoney(sell * line.qty);
        delete line.conversion;
        closeSaleUnitDropdown();
        hideSaleStockAlert();
        renderCurrentInvoiceTable();
        lookupItemForSale();
        SoundFX.save();
        showToast(`✅ تم تبديل وحدة السطر إلى ${getUnitLabel(rec.unitType)}`);
        return;
      }
      const current = getSaleEffectiveRecord();
      if (!current) { closeSaleUnitDropdown(); return; }
      const rec = getGroupRecords(current.groupKey).find(r => r.unitType === unitType);
      if (!rec) { closeSaleUnitDropdown(); return; }
      const codeInput = document.getElementById('saleBarcode');
      const effectiveBarcode = String(rec.barcode || '').trim() || codeInput.value.trim();
      saleUnitOverride = { groupKey: rec.groupKey, unitType: rec.unitType, barcode: effectiveBarcode };
      codeInput.value = effectiveBarcode;
      closeSaleUnitDropdown();
      lookupItemForSale();
      const qtyInput = document.getElementById('saleQty');
      if (qtyInput) { qtyInput.focus(); qtyInput.select && qtyInput.select(); }
    }

    function onSaleUnitBtnKey(event) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!saleUnitDropdownContext) toggleSaleUnitDropdown(event);
        const opts = document.querySelectorAll('#saleUnitDropdown .sale-unit-option');
        const sel = document.querySelector('#saleUnitDropdown .sale-unit-option.selected') || opts[0];
        if (sel) sel.focus();
      } else if (event.key === 'Escape') {
        closeSaleUnitDropdown();
      }
    }

    function onSaleUnitOptionKey(event) {
      const opts = [...document.querySelectorAll('#saleUnitDropdown .sale-unit-option')];
      const i = opts.indexOf(event.currentTarget);
      if (event.key === 'Escape') {
        event.preventDefault(); closeSaleUnitDropdown();
        const btn = document.getElementById('saleUnitDropdownBtn'); if (btn) btn.focus();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault(); const n = opts[i + 1] || opts[0]; if (n) n.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault(); const n = opts[i - 1] || opts[opts.length - 1]; if (n) n.focus();
      }
    }

    document.addEventListener('click', function (e) {
      if (!saleUnitDropdownContext) return;
      if (e.target.closest && e.target.closest('#saleUnitDropdown, #saleUnitDropdownBtn, .sale-cart-unit-btn')) return;
      closeSaleUnitDropdown();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && saleUnitDropdownContext) closeSaleUnitDropdown();
    });
    window.addEventListener('resize', closeSaleUnitDropdown);

    function lookupItemForSale() {
      const code = toEnglishDigits(document.getElementById('saleBarcode').value).trim();
      hideSaleStockAlert();

      if (!code) {
        resetSaleHeaderCells();
        document.getElementById('saleDynamicCostLabel').textContent = 'تكلفة الوحدة';
        document.getElementById('saleDynamicSellLabel').textContent = 'سعر بيع الوحدة';
        document.getElementById('saleDynamicCostVal').textContent = safeMoney(0);
        document.getElementById('saleDynamicSellVal').textContent = safeMoney(0);
        calculateSaleTotal();
        return;
      }

      const rec = getSaleEffectiveRecord();
      if (!rec) {
        closeSaleUnitDropdown();
        resetSaleHeaderCells();
        document.getElementById('saleDynamicCostLabel').textContent = 'تكلفة الوحدة';
        document.getElementById('saleDynamicSellLabel').textContent = 'سعر بيع الوحدة';
        document.getElementById('saleDynamicCostVal').textContent = safeMoney(0);
        document.getElementById('saleDynamicSellVal').textContent = safeMoney(0);
        calculateSaleTotal();
        return;
      }

      const unitName = getUnitLabel(rec.unitType);
      const costVal = getUnitCostFromRecord(rec);
      const sellVal = getUnitSellFromRecord(rec);
      const stockInfo = getEffectiveAvailableForSale(rec);

      document.getElementById('saleItemName').textContent = rec.name;
      const noEl = document.getElementById('saleItemNo'); if (noEl) noEl.textContent = (rec.itemNo !== undefined && rec.itemNo !== null && rec.itemNo !== '') ? String(rec.itemNo) : '---';
      const unitBtn = document.getElementById('saleUnitDropdownBtn');
      if (unitBtn) { unitBtn.innerHTML = '<span class="unit-choose-title">اختيار الوحدة</span>' + escHtml(unitName) + '<span class="unit-choose-arrow">▼</span>'; unitBtn.disabled = false; }
      const stockEl = document.getElementById('saleStockVal');
      if (stockEl) stockEl.innerHTML = saleStockTableHtml(rec);
      const facEl = document.getElementById('saleUnitFactor');
      if (facEl) facEl.textContent = safeQty(pricingFactor(rec));
      document.getElementById('saleDynamicCostLabel').textContent = `تكلفة الـ${unitName}`;
      document.getElementById('saleDynamicSellLabel').textContent = `بيع الـ${unitName}`;
      document.getElementById('saleDynamicCostVal').textContent = safeMoney(costVal);
      document.getElementById('saleDynamicSellVal').textContent = sellVal > 0 ? safeMoney(sellVal) : t('unpricedText');

      calculateSaleTotal();
    }

    function calculateSaleTotal() {
      const code = toEnglishDigits(document.getElementById('saleBarcode').value).trim();
      const qty = parseEnFloat(document.getElementById('saleQty').value);
      const totalBox = document.getElementById('saleCalculatedTotal');
      const rec = getSaleEffectiveRecord();

      if (!rec) {
        totalBox.textContent = safeMoney(0);
        totalBox.classList.remove('unpriced-alert');
        fitSaleTotalCell();
        return;
      }

      const sellPrice = getUnitSellFromRecord(rec);
      if (!sellPrice || sellPrice <= 0) {
        totalBox.textContent = `⚠️ ${t('unpricedText')}`;
        totalBox.classList.add('unpriced-alert');
      } else {
        totalBox.textContent = safeMoney(sellPrice * qty);
        totalBox.classList.remove('unpriced-alert');
      }
      fitSaleTotalCell();
    }

    function addItemToCurrentInvoice() {
      if (!requirePerm('sale.addLine')) return;
      const code = toEnglishDigits(document.getElementById('saleBarcode').value).trim();
      const qtySold = parseEnFloat(document.getElementById('saleQty').value);
      const rec = getSaleEffectiveRecord();

      if (!rec || qtySold <= 0) {
        SoundFX.warn();
        showToast('⚠️ يرجى إدخال باركود صحيح وكمية أكبر من 0');
        return;
      }

      const sellPrice = getUnitSellFromRecord(rec);
      if (!sellPrice || sellPrice <= 0) {
        SoundFX.warn();
        showToast(`⚠️ ${t('unpricedText')}!`);
        calculateSaleTotal();
        return;
      }

      const stockInfo = getEffectiveAvailableForSale(rec);
      if (stockInfo.availNumeric + 1e-9 < qtySold) {
        const warnMsg = `⚠️ الكمية المطلوبة (${qtySold}) أكبر من الرصيد المتاح (${stockInfo.text})!`;
        SoundFX.warn();
        showSaleStockAlert(warnMsg);
        showToast(warnMsg);
        return;
      }

      hideSaleStockAlert();
      const itemTotal = rMoney(sellPrice * qtySold);

      currentInvoiceItems.unshift({
        lineId: 'LINE-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        recordId: rec.id,
        groupKey: rec.groupKey,
        itemNo: rec.itemNo,
        barcode: rec.barcode,
        barcodes: recBarcodes(rec),
        name: rec.name,
        unitType: rec.unitType,
        unitPrice: rMoney(sellPrice),
        unitCost: rMoney(getUnitCostFromRecord(rec)),
        packFactor: pricingFactor(rec),
        qty: qtySold,
        total: itemTotal
      });

      const _pci=document.getElementById('printCurrentInvoiceBtn'); if(_pci) _pci.disabled = true;
      renderCurrentInvoiceTable();
      clearSaleScreen(true, '__internal');
      SoundFX.save();
      showToast(`✅ تمت إضافة (${rec.name}) إلى الفاتورة`);
    }

    function removeLineFromCurrentInvoice(lineId) {
      if (!requirePermAny(['sale.deleteLine','sale.bulkDelete'])) return;
      lineId = decId(lineId);
      currentInvoiceItems = currentInvoiceItems.filter(x => x.lineId !== lineId);
      renderCurrentInvoiceTable();
      lookupItemForSale();
      SoundFX.delete();
    }

    function renderCurrentInvoiceTable() {
      const tbody = document.getElementById('currentInvoiceTableBody');
      if (!tbody) return;

      tbody.innerHTML = currentInvoiceItems.map(item => `
        <tr>
          <td>${escHtml(item.barcode)}</td>
          <td>${escHtml(item.name)}</td>
          <td><span class="unit-choose-title">اختيار الوحدة</span><button type="button" class="unit-badge invoice-unit-badge sale-cart-unit-btn" title="اختيار الوحدة — اضغط لتغيير الوحدة" aria-haspopup="listbox" onclick="toggleCartLineUnitDropdown(event, '${encArg(item.lineId)}')">${escHtml(getUnitLabel(item.unitType))}<span class="unit-choose-arrow">▼</span></button></td>
          <td>${safeMoney(item.unitPrice)}</td>
          <td>${escHtml(safeQty(item.qty))}</td>
          <td>${safeMoney(item.total)}</td>
          <td><button class="btn-yellow mini-btn" onclick="removeLineFromCurrentInvoice('${encArg(item.lineId)}')">${t('thDelete')}</button></td>
        </tr>
      `).join('');

      const totalQty = currentInvoiceItems.reduce((acc, x) => acc + (Number(x.qty) || 0), 0);
      const totalAmount = currentInvoiceItems.reduce((acc, x) => acc + (Number(x.total) || 0), 0);

      document.getElementById('currentInvoiceTotalQty').textContent = +totalQty.toFixed(4);
      document.getElementById('currentInvoiceTotalAmount').textContent = safeMoney(totalAmount);
    }

    function updateNextInvoiceBadge() {
      const badge = document.getElementById('nextInvoiceNumberBadge');
      if (badge) {
        const lang = getActiveUserPrefs().lang || 'ar';
        badge.textContent = lang === 'ar' ? `فاتورة رقم: ${mlSeq(invoiceSeqCounter)}` : `Invoice: ${mlSeq(invoiceSeqCounter)}`;
      }
    }

    function counterResetBlocked(list, label) {
      const all = list || [];
      if (!all.length) return false;
      const active = all.filter(d => d && !d.cancelled);
      if (!active.length) {
        // qa43: الملغي وحده لا يمنع التصفير للأبد (لا يُمسح بالتصميم).
        // qa49: تحذير تكرار الرقم يظهر في نص تأكيد التصفير نفسه
        // (counterResetDuplicateWarning) لا Toast تحل محله رسالة النجاح.
        return false;
      }
      SoundFX.warn();
      showToast(`⚠️ لا يمكن تصفير عداد ${label} وتوجد ${label} فعالة (${active.length}) حتى لا تتكرر الأرقام. ألغِها أولاً إن قصدت البدء من جديد.`);
      return true;
    }
    // qa49: نص تحذير تكرار الرقم عند تصفير عداد وكل سنداته ملغية، ليُضمَّن
    // في تأكيد التصفير فيبقى ظاهراً أمام المستخدم قبل القرار وبعده لا يضيع
    function counterResetDuplicateWarning(list, label) {
      const all = list || [];
      if (!all.length || all.some(d => d && !d.cancelled)) return '';
      return `\n⚠️ توجد ${label} ملغية فقط (${all.length}) وستبقى ظاهرة بوسم «ملغي»؛ بعد التصفير قد يتكرر رقم سند جديد مع رقم سند ملغي قديم بنفس الرقم.`;
    }
    function resetInvoiceCounter() {
      if (!requirePerm('sale.resetCounter')) return;
      if (counterResetBlocked(savedInvoices, 'فواتير البيع')) return;
      if (!confirm('هل تريد تصفير عداد الفواتير ليبدأ من رقم 1؟' + counterResetDuplicateWarning(savedInvoices, 'فواتير البيع'))) return;
      invoiceSeqCounter = 1;
      saveAllToLocalStorage();
      updateNextInvoiceBadge();
      renderSalesLogModal();
      SoundFX.delete();
      showToast('🔄 تم تصفير عداد الفواتير إلى 1');
    }

    // خصم فعلي مع الاستلاف التلقائي؛ يُرجع {ok, conv}
    function deductFromGroupWithUnpacking(groupKey, unitType, neededQty) {
      const recs = getGroupRecords(groupKey);
      if (!recs.length) return { ok: false, conv: '' };

      const sim = simulateSale(getGroupState(groupKey), unitType, neededQty);
      if (!sim.ok) return { ok: false, conv: '' };

      const base = recs[0];
      sim.state.list.forEach(u => {
        let rec = recs.find(r => r.unitType === u.key);
        if (!rec && u.virtual && u.q > 0) {
          rec = {
            ...base, id: `${base.itemNo}-unit-${Date.now()}`, unitType: 'unit', barcode: `${base.itemNo}-U`,
            qty: 0, packFactor: 1, cost: 0, sell: 0, supCosts: [], lastSale: '-'
          };
          unitRecords.push(rec);
        }
        if (rec) rec.qty = u.q;
      });

      const today = localDateStr();
      unitRecords.filter(r => String(r.groupKey) === String(groupKey)).forEach(r => { r.lastSale = today; });
      return { ok: true, conv: conversionText(sim) };
    }


    // التحقق من كل أسطر الفاتورة بالتسلسل قبل أي خصم (كل شيء أو لا شيء)
    function validateInvoiceStock() {
      const states = {};
      for (const line of [...currentInvoiceItems].reverse()) {
        const k = String(line.groupKey);
        if (!states[k]) states[k] = getGroupState(line.groupKey);
        const r = simulateSale(states[k], line.unitType, line.qty);
        if (!r.ok) return { ok: false, line, avail: maxSellable(states[k], line.unitType) };
        states[k] = r.state;
      }
      return { ok: true };
    }

    function saveCompleteInvoice() {
      if (!requirePerm('sale.saveInvoice')) return;
      if (currentInvoiceItems.length === 0) {
        SoundFX.warn();
        showToast('⚠️ الفاتورة فارغة! أضف صنفاً واحداً على الأقل.');
        return;
      }

      const chk = validateInvoiceStock();
      if (!chk.ok) {
        SoundFX.warn();
        showToast(`⚠️ الرصيد لا يكفي للصنف (${chk.line.name}) — المتاح ${chk.avail} ${getUnitLabel(chk.line.unitType)}. عدّل الفاتورة.`);
        return;
      }

      const convNotes = [];
      [...currentInvoiceItems].reverse().forEach(line => {
        const res = deductFromGroupWithUnpacking(line.groupKey, line.unitType, line.qty);
        if (res.conv) { line.conversion = res.conv; convNotes.push(`${line.name}: ${res.conv}`); }
      });

      const totalQty = currentInvoiceItems.reduce((acc, x) => acc + x.qty, 0);
      const totalAmount = currentInvoiceItems.reduce((acc, x) => acc + x.total, 0);

      const newInvoice = {
        uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        invoiceNo: (invoiceSeqCounter = mlNextNo(invoiceSeqCounter, savedInvoices, 'invoiceNo')),
        date: getTodayDate(),
        time: new Date().toTimeString().slice(0, 5),
        cashier: currentUser ? currentUser.username : 'master',
        totalQty: +totalQty.toFixed(4),
        totalAmount: rMoney(totalAmount),
        items: [...currentInvoiceItems]
      };
      if (convNotes.length) newInvoice.conversions = convNotes;

      savedInvoices.unshift(newInvoice);
      lastSavedInvoiceId = newInvoice.invoiceNo;
      invoiceSeqCounter += 1;

      const _pci2=document.getElementById('printCurrentInvoiceBtn'); if(_pci2) _pci2.disabled = false;
      currentInvoiceItems = [];

      const savedOk = saveAllToLocalStorage();
      renderStorageTable();
      renderLowStockTable();
      renderCurrentInvoiceTable();
      updateNextInvoiceBadge();
      if (!savedOk) {
        // الفاتورة في الذاكرة فقط حتى ينجح الحفظ/التصدير؛ لا ندّعي النجاح ولا نعيد السلة حتى لا يتكرر الخصم
        SoundFX.warn();
        return;
      }
      clearSaleScreen(true, '__internal');

      SoundFX.save();
      showToast(`✅ تم حفظ الفاتورة رقم ${mlSeq(newInvoice.invoiceNo)} بنجاح! يمكنك طباعتها الآن.` + (convNotes.length ? ` — تحويل تلقائي: ${convNotes.join(' | ')}` : ''));
    }


