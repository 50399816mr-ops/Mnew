// البيانات: الملف الخارجي واستحضار Excel عند الإقلاع والمزامنة
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 17734-18983) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ===== الملف الخارجي: حفظ تلقائي مستمر + تذكّر الملف بين الجلسات =====
    const HANDLE_DB = 'ml_pos_handles', HANDLE_STORE = 'h', HANDLE_KEY = 'excelFile';

    function idbOpen() {
      return new Promise((resolve, reject) => {
        const rq = indexedDB.open(HANDLE_DB, 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore(HANDLE_STORE);
        rq.onsuccess = () => resolve(rq.result);
        rq.onerror = () => reject(rq.error);
      });
    }
    async function idbSet(key, val) {
      try {
        const db = await idbOpen();
        await new Promise((res, rej) => { const tx = db.transaction(HANDLE_STORE, 'readwrite'); tx.objectStore(HANDLE_STORE).put(val, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
      } catch (e) {}
    }
    async function idbGet(key) {
      try {
        const db = await idbOpen();
        return await new Promise((res, rej) => { const rq = db.transaction(HANDLE_STORE).objectStore(HANDLE_STORE).get(key); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
      } catch (e) { return null; }
    }

    function setBoundStatus(text) {
      text = String(text || '');
      // qa47: ما دام تحذير الرجوع للمستندات/تلف config بلا إقرار، تبقى
      // الحالة هي التحذير نفسه ولا يحل محلها «آخر حفظ» صامتاً
      if (_boundWarningHolds.length && !_boundWarningHolds.includes(text) &&
          (/آخر حفظ|آخر مزامنة|حفظ محلي|حفظ مشترك|^✅ مرتبط:|^📁/.test(text))) {
        _pendingBoundStatus = text;
        text = _boundWarningHolds[0];
      }
      // حالة الحفظ في الأعلى تبدأ دائماً بنوعها: محلي أو مشترك (التحذيرات تبقى كما هي)
      if (/^✅ مرتبط:/.test(text)) text = text.replace(/^✅ مرتبط: [^—]*— /, '📁 ملف الاكسيل: حفظ محلي — ');
      _lastBoundStatus = text;
      const short = text.length > 46
        ? text.replace(/^📁 ملف الاكسيل: حفظ (محلي|مشترك).*/, '📁 Excel: حفظ $1 ✓')
              .replace(/^✅ مرتبط:.*/, '📁 Excel: حفظ محلي ✓')
        : text;
      const b = document.getElementById('excelLinkStatus'); if (b) { b.textContent = short.length > 46 ? short.slice(0, 45) + '…' : short; b.title = text; }
    }

    async function handleHasPermission(handle, interactive) {
      const opts = { mode: 'readwrite' };
      if ((await handle.queryPermission(opts)) === 'granted') return true;
      return interactive && (await handle.requestPermission(opts)) === 'granted';
    }

    // ===== استحضار البيانات من Excel عند الإقلاع + حارس ضد المسح =====
    const SYSTEM_RECORD_KEYS = ['unitRecords', 'savedInvoices', 'suppliers', 'supplierPayments', 'supplyInvoices', 'salesReturns', 'supplierReturns', 'exchangeDocs', 'disposalDocs'];
    function countSystemRecords(data) {
      if (!data || typeof data !== 'object') return 0;
      return SYSTEM_RECORD_KEYS.reduce((sum, k) => sum + (Array.isArray(data[k]) ? data[k].length : 0), 0);
    }
    function localSystemRecordCount() {
      return countSystemRecords({ unitRecords, savedInvoices, suppliers, supplierPayments, supplyInvoices, salesReturns, supplierReturns, exchangeDocs, disposalDocs });
    }
    // قرار نقي قابل للاختبار: ماذا نفعل بملف Excel المرتبط عند الإقلاع؟
    function decideExcelRecall(o) {
      const localCount = o.localCount || 0;
      const excelCount = o.excelCount || 0;
      if (!o.excelReadable) {
        // ملف غير مقروء وفيه بايتات: لا كتابة فوقه صامتاً أبداً مهما كانت
        // البيانات المحلية؛ يُسأل المستخدم أولاً (البيانات المحلية قد تكون أقدم)
        if ((o.excelFileSize || 0) > 0) return 'prompt-unreadable';
        return 'sync';
      }
      if (excelCount === 0) return 'sync';
      if (localCount === 0) return 'prompt-load';
      if (o.sameData) return 'sync';
      const localAt = o.localAt || null;
      const excelAt = o.excelAt || null;
      if (excelAt && localAt) return (excelAt > localAt) ? 'prompt-choose' : 'sync';
      // توقيت أحد الطرفين مجهول والبيانات مختلفة: لا كتابة صامتة في أي اتجاه
      return 'prompt-choose';
    }
    function systemDataFingerprint(data) {
      try {
        const core = {};
        SYSTEM_RECORD_KEYS.forEach(k => { core[k] = Array.isArray(data && data[k]) ? data[k] : []; });
        ['invoiceSeqCounter', 'receiptSeqCounter', 'returnSeqCounter', 'supplySeqCounter'].forEach(k => { core[k] = (data && data[k]) || null; });
        core.customUnits = Array.isArray(data && data.customUnits) ? data.customUnits : [];
        core.deletedItemNumbers = Array.isArray(data && data.deletedItemNumbers) ? data.deletedItemNumbers : [];
        const txt = JSON.stringify(core);
        let h = 2166136261;
        for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
        return (h >>> 0).toString(16) + ':' + txt.length;
      } catch (e) { return ''; }
    }
    async function waitForXlsxLibrary(ms) {
      const until = Date.now() + (ms || 3000);
      while (typeof XLSX === 'undefined' && Date.now() < until) {
        await new Promise(r => setTimeout(r, 150));
      }
      return typeof XLSX !== 'undefined';
    }

    // ===== تحرير الأوراق الظاهرة في Excel: المخزون/الموردين/المدفوعات/التوريد تنعكس عند الفتح =====
    function _xlCellText(v) {
      if (v === null || v === undefined) return '';
      if (v instanceof Date) {
        const mm = String(v.getMonth() + 1).padStart(2, '0');
        const dd = String(v.getDate()).padStart(2, '0');
        return v.getFullYear() + '-' + mm + '-' + dd;
      }
      return toEnglishDigits(String(v)).trim();
    }
    function _xlNum(v, dflt) { const n = parseEnFloat(v); return Number.isFinite(n) ? n : (dflt || 0); }
    function _canonVal(v) {
      if (typeof v === 'number') return Math.round(v * 10000) / 10000;
      if (v instanceof Date) return _xlCellText(v);
      return _xlCellText(v);
    }
    // يدمج تعديلات ورقة «المخزون» الظاهرة داخل unitRecords (إضافة/تعديل/حذف صفوف)
    function reconcileInventorySheet(wb, data) {
      const ws = wb && wb.Sheets && wb.Sheets['المخزون'];
      if (!ws || !data || !Array.isArray(data.unitRecords)) return false;
      let rows;
      try { rows = XLSX.utils.sheet_to_json(ws, { defval: '' }); } catch (e) { return false; }
      // qa38: إعادة تجميع أجزاء الخلية الطويلة المقسّمة عند الكتابة
      rows = rows.map(r0 => {
        const r = { ...r0 };
        Object.keys(r).forEach(k => {
          const m = k.match(/^(.*)__part(\d+)$/);
          if (m) { r[m[1]] = String(r[m[1]] ?? '') + String(r[k] ?? ''); delete r[k]; }
        });
        return r;
      });
      const valid = rows.filter(r => r && (r['اسم الصنف'] !== undefined || r['رقم الصنف'] !== undefined));
      // ورقة بلا ترويسات معروفة: لا نلمس شيئاً
      if (rows.length && !valid.length) return false;
      const byKey = new Map();
      data.unitRecords.forEach(r => byKey.set((parseInt(r.itemNo, 10) || 0) + '|' + r.unitType, r));
      // كتالوج يشمل وحدات الملف المضافة حتى قبل تسجيلها في الكتالوج العام
      const catalogForFile = UNIT_CATALOG.concat(
        normalizeCustomUnits(data.customUnits || []).filter(cu => !UNIT_BY_KEY[cu.k]));
      const catalogKeysForFile = new Set(catalogForFile.map(c => c.k));
      const seen = new Set();
      let changed = false;
      const next = [];
      valid.forEach((row, idx) => {
        const itemNo = parseInt(toEnglishDigits(row['رقم الصنف'] || ''), 10) || (idx + 1);
        let unitType = _xlCellText(row['مفتاح الوحدة']);
        if (!catalogKeysForFile.has(unitType)) {
          const lbl = _xlCellText(row['الوحدة']).toLowerCase();
          const found = catalogForFile.find(c => c.ar.toLowerCase() === lbl || c.en.toLowerCase() === lbl);
          unitType = found ? found.k : 'unit';
        }
        const k = itemNo + '|' + unitType;
        if (seen.has(k)) return;
        seen.add(k);
        const old = byKey.get(k);
        const rec = old ? { ...old, supCosts: JSON.parse(JSON.stringify(Array.isArray(old.supCosts) ? old.supCosts : [])) } : {
          id: itemNo + '-' + unitType + '-xl', itemNo, groupKey: 'ITEM-' + itemNo,
          unitType, supCosts: []
        };
        const oldCost = old ? (parseFloat(old.cost) || 0) : null;
        const oldSell = old ? (parseFloat(old.sell) || 0) : null;
        const oldFactor = old ? (parseFloat(old.packFactor) || 1) : null;
        const setF = (field, val) => { if (JSON.stringify(_canonVal(rec[field])) !== JSON.stringify(_canonVal(val))) { rec[field] = val; changed = true; } };
        setF('itemNo', itemNo);
        rec.groupKey = 'ITEM-' + itemNo;
        rec.unitType = unitType;
        if (_xlCellText(row['اسم الصنف'])) setF('name', _xlCellText(row['اسم الصنف']));
        else if (!rec.name) { rec.name = 'صنف ' + itemNo; changed = true; }
        setF('supplierCode', (_xlCellText(row['رقم المورد']).split('/')[0] || '').trim());
        setF('supplierName', (_xlCellText(row['اسم المورد']).split('/')[0] || '').trim());
        const _xlBarcodes = cleanBarcodeList((_xlCellText(row['كل الباركودات']) || '').split('/').map(x => x.trim()).filter(Boolean));
        const _mainBarcode = _xlCellText(row['الباركود']) || rec.barcode || (itemNo + '-' + unitType);
        setF('barcode', _mainBarcode);
        const _finalBarcodes = cleanBarcodeList([_mainBarcode].concat(_xlBarcodes));
        if (JSON.stringify(recBarcodes(rec)) !== JSON.stringify(_finalBarcodes)) { setRecBarcodes(rec, _finalBarcodes); changed = true; }
        setF('packFactor', unitType === 'unit' ? 1 : (_xlNum(row['الشد'], rec.packFactor || 1) || 1));
        setF('qty', _xlNum(row['الكمية'], 0));
        setF('cost', _xlNum(row['التكلفة'], 0));
        setF('sell', _xlNum(row['البيع'], 0));
        if (_xlCellText(row['آخر إدخال'])) setF('lastIn', _xlCellText(row['آخر إدخال']));
        if (_xlCellText(row['آخر بيع'])) setF('lastSale', _xlCellText(row['آخر بيع']));
        if (!old) changed = true;
        // تعديل سعر/شد في الورقة الظاهرة = تعديل وحدة: هذا الصف مرساة الهامش الموحّد
        rec.__xlSellChanged = !old || Math.abs((parseFloat(rec.sell) || 0) - oldSell) > 0.000001;
        rec.__xlPriceChanged = !old
          || Math.abs((parseFloat(rec.cost) || 0) - oldCost) > 0.000001
          || rec.__xlSellChanged
          || Math.abs((parseFloat(rec.packFactor) || 1) - oldFactor) > 0.000001;
        next.push(rec);
      });
      // هامش موحّد من الصف المعدّل سعرياً في Excel (الأصغر شداً إن تعددت)، لنفس مورد الورقة فقط.
      // بلا تعديل سعري لا نلمس الأسعار هنا؛ ترحيل البيانات القديمة يتم في normalizeUnitRecords.
      const xlGroups = new Map();
      next.forEach(r => {
        if (!xlGroups.has(r.groupKey)) xlGroups.set(r.groupKey, []);
        xlGroups.get(r.groupKey).push(r);
      });
      xlGroups.forEach(recs => {
        const changedRows = recs.filter(r => r.__xlPriceChanged && ((parseFloat(r.cost) || 0) > 0 || (parseFloat(r.sell) || 0) > 0));
        if (!changedRows.length) return;
        const anchor = changedRows.slice().sort((a, b) => pricingFactor(a) - pricingFactor(b))[0];
        const before = JSON.stringify(recs.map(r => [r.cost, r.sell, r.marginPct || null]));
        const margin = anchor.__xlSellChanged
          ? deriveMarginPct(anchor.cost, anchor.sell)
          : groupMarginPct(recs);
        unifyGroupPricing(recs, {
          anchorCost: anchor.cost, anchorFactor: pricingFactor(anchor), anchorSell: anchor.sell,
          marginPct: margin,
          supplier: (anchor.supplierCode || anchor.supplierName)
            ? { code: anchor.supplierCode || '', name: anchor.supplierName || '' } : null,
          date: anchor.lastIn && anchor.lastIn !== '-' ? anchor.lastIn : ''
        });
        // تعديل البيع يدوياً في ورقة Excel = بيع يدوي: يُلغى التعليم وتبقى آخر نسبة مكتوبة
        if (anchor.__xlSellChanged) recs.forEach(r => { if (r.marginLocked !== false) { r.marginLocked = false; changed = true; } });
        if (JSON.stringify(recs.map(r => [r.cost, r.sell, r.marginPct || null])) !== before) changed = true;
      });
      next.forEach(r => { delete r.__xlPriceChanged; delete r.__xlSellChanged; });
      // صفوف حُذفت من الورقة الظاهرة تُحذف من البيانات (فقط إن بقيت صفوف أو كانت الورقة مقصودة فارغة بترويسات)
      if (next.length !== data.unitRecords.length) changed = true;
      if (changed) data.unitRecords = next;
      return changed;
    }
    // أوراق plainRows (الموردين/مدفوعات_الموردين/فواتير_التوريد): الحقول كما هي، والمتداخل JSON
    function reconcilePlainSheet(wb, sheetName, data, key) {
      const ws = wb && wb.Sheets && wb.Sheets[sheetName];
      if (!ws || !data || !Array.isArray(data[key])) return false;
      let rows;
      try { rows = XLSX.utils.sheet_to_json(ws, { defval: '' }); } catch (e) { return false; }
      const parsed = rows.filter(r => r && Object.values(r).some(v => _xlCellText(v) !== '')).map(r0 => {
        const r = { ...r0 };
        Object.keys(r).forEach(k => {
          const m = k.match(/^(.*)__part(\d+)$/);
          if (m) { r[m[1]] = String(r[m[1]] ?? '') + String(r[k] ?? ''); delete r[k]; }
        });
        const o = {};
        delete r['الحالة']; // qa45: عمود عرض فقط لا يعود للبيانات
        Object.keys(r).forEach(k => {
          let v = r[k];
          if (v instanceof Date) v = _xlCellText(v);
          else if (typeof v === 'string') {
            const t = v.trim();
            if ((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))) {
              try { v = JSON.parse(t); } catch (e) { v = t; }
            } else v = toEnglishDigits(t);
          }
          o[k] = v;
        });
        return o;
      });
      const canon = arr => JSON.stringify(arr.map(o => {
        const c = {};
        Object.keys(o).sort().forEach(k => { c[k] = (o[k] !== null && typeof o[k] === 'object') ? o[k] : _canonVal(o[k]); });
        return c;
      }));
      if (canon(parsed) === canon(data[key])) return false;
      data[key] = parsed;
      return true;
    }
    function reconcileVisibleSheets(wb, data) {
      if (!wb || !data) return [];
      const changed = [];
      try { if (reconcileInventorySheet(wb, data)) changed.push('المخزون'); } catch (e) { console.error('inventory sheet reconcile', e); }
      [['الموردين', 'suppliers'], ['مدفوعات_الموردين', 'supplierPayments'], ['فواتير_التوريد', 'supplyInvoices']].forEach(([sheet, key]) => {
        try { if (reconcilePlainSheet(wb, sheet, data, key)) changed.push(sheet); } catch (e) { console.error(sheet + ' reconcile', e); }
      });
      return changed;
    }
    // ===== جسر EXE: مقبض وهمي بنفس واجهة File System Access ليعمل منطق الاستحضار كما هو =====
    const _shownElectronExcelWarnings = new Set();
    function surfaceElectronExcelWarnings(res) {
      if (!res || typeof res !== 'object') return;
      const msgs = [];
      if (res.staleFallbackWarning) {
        msgs.push(typeof res.staleFallbackWarning === 'string'
          ? res.staleFallbackWarning
          : '⚠️ تعذّر الوصول لملف Excel المضبوط، ويُستخدم ملف بديل قد يكون أقدم. تحقق من مكان الملف ثم أعد الربط.');
      }
      if (res.fallbackUsed) {
        msgs.push(res.fallbackWritable === false
          ? '⚠️ مجلد البرنامج غير قابل للكتابة، ومجلد المستندات البديل غير قابل للكتابة أيضاً — قد لا يُحفظ ملف Excel. انقل البرنامج لمجلد قابل للكتابة أو اربط ملف Excel يدوياً.'
          : '⚠️ مجلد البرنامج غير قابل للكتابة، فبيانات Excel تُحفظ في مجلد المستندات (Master-Leader) لا بجانب البرنامج.' +
            (res.rescuedFromBesideExe ? ' نُقل ملف البيانات الموجود بجانب البرنامج إلى هناك حتى لا يضيع.' : ''));
      }
      if (res.configCorrupt) {
        msgs.push('⚠️ ملف إعدادات الربط (config.json) كان تالفاً فحُفظت نسخة منه وأُعيد ضبط الربط — تحقق أن ملف Excel الحالي هو الصحيح أو أعد اختيار الملف المشترك/المرتبط.');
      }
      if (res.configuredRejected) {
        msgs.push(typeof res.configuredRejected === 'string'
          ? res.configuredRejected
          : '⚠️ رُفض مسار ملف Excel المضبوط مسبقاً ولم يُستخدم. أعد ربط ملف Excel من الإعدادات.');
      }
      if (res.fallbackInvalid) {
        msgs.push('⚠️ ملف Excel في مجلد المستندات البديل تالف أو غير مكتمل، فلا يُعتمد عليه صامتاً. تحقق من الملف أو أعد ربط ملف Excel الصحيح من الإعدادات.');
      }
      msgs.forEach(msg => {
        if (_shownElectronExcelWarnings.has(msg)) return;
        _shownElectronExcelWarnings.add(msg);
        // qa47: بانر ثابت حتى إقرار صريح، لا Toast يختفي بعد ثوانٍ
        if (!_boundWarningHolds.includes(msg)) _boundWarningHolds.push(msg);
        try {
          showPersistentWarning(msg, { key: 'electron-excel-warning', onClose: () => {
            // qa49: إغلاق تحذير واحد لا يحرر الحالة ما دام غيره بلا إقرار
            _boundWarningHolds = _boundWarningHolds.filter(m => m !== msg);
            if (_boundWarningHolds.length) setBoundStatus(_boundWarningHolds[0]);
            else if (_pendingBoundStatus) { const t = _pendingBoundStatus; _pendingBoundStatus = ''; setBoundStatus(t); }
          } });
        } catch (e) {}
        try { setBoundStatus(msg); } catch (e) {}
      });
    }
    function electronExcelHandle(path, name) {
      return {
        name: name || 'بيانات_المخزون_والمبيعات.xlsx',
        __electronPath: path || '',
        getFile: async () => {
          // read() بلا وسيط: تقرأ المرشّح المعلّق بعد choose()، وإلا الملف المؤكد
          const res = await _electronExcel.read();
          surfaceElectronExcelWarnings(res);
          if (!res || !res.ok) throw new Error((res && res.error) || 'تعذّرت قراءة ملف Excel');
          _electronExcelPath = res.path || _electronExcelPath;
          if (res.hash && !res.pending) { _excelExpectedHash = res.hash; _excelExpectedPath = res.path || _electronExcelPath; }
          const bytes = res.bytes ? new Uint8Array(res.bytes) : (res.base64 ? base64ToBytes(res.base64) : new Uint8Array(0));
          return {
            name: res.name || name, size: bytes.length, lastModified: res.mtimeMs || null,
            arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
          };
        }
      };
    }
    // تحويل بايتات إلى base64 يقبل ArrayBuffer (ناتج XLSX.write type:'array')
    // وأي TypedArray/DataView/مصفوفة أرقام، بقطع حتى لا يفيض مكدس الاستدعاء
    function bytesToBase64(bytes) {
      let u8;
      if (bytes instanceof ArrayBuffer) u8 = new Uint8Array(bytes);
      else if (ArrayBuffer.isView(bytes)) u8 = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      else if (Array.isArray(bytes)) u8 = Uint8Array.from(bytes);
      else if (bytes && typeof bytes.length === 'number') u8 = Uint8Array.from(bytes);
      else return '';
      let bin = '';
      const chunk = 0x8000;
      for (let i = 0; i < u8.length; i += chunk) {
        bin += String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + chunk, u8.length)));
      }
      return btoa(bin);
    }
    function base64ToBytes(b64) {
      const bin = atob(String(b64 || ''));
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return u8;
    }
    async function readBoundExcelInfo(handle) {
      const info = { readable: false, empty: true, data: null, count: 0, exportedAtMs: null, fileSize: 0, error: null };
      try {
        const file = await handle.getFile();
        info.fileSize = file.size || 0;
        if (!file.size) { info.readable = true; return info; }
        info.empty = false;
        if (!(await waitForXlsxLibrary(3000))) { info.error = 'مكتبة Excel غير محمّلة بعد'; return info; }
        const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array', cellDates: true });
        const d = readSystemDataSheet(wb);
        if (!d) { info.error = 'لا توجد بيانات نظام في الملف'; return info; }
        info.visibleEdits = reconcileVisibleSheets(wb, d);
        // qa43: مفاتيح نظام محذوفة من الورقة (حالة هجينة) تُرصد ولا تُبعث بصمت
        info.missingKeys = SYSTEM_RECORD_KEYS.filter(k => !(k in d));
        if (info.missingKeys.length === SYSTEM_RECORD_KEYS.length) info.missingKeys = [];
        info.data = d;
        info.count = countSystemRecords(d);
        const exp = d.exportedAt ? Date.parse(d.exportedAt) : NaN;
        info.exportedAtMs = Number.isFinite(exp) ? exp : (file.lastModified || null);
        validateSystemData(d); // يرمي إن كانت البيانات مشوّهة فلا تُحمَّل ولا يُكتب فوقها بصمت
        info.readable = true;
        return info;
      } catch (e) {
        info.error = (e && e.message) ? e.message : String(e);
        return info;
      }
    }
    async function loadFromHandle(handle) {
      const info = await readBoundExcelInfo(handle);
      if (!info.readable || !info.data) return false;
      applySystemData(info.data);
      return true;
    }
    function excelCountsText(data) {
      const n = k => (data && Array.isArray(data[k])) ? data[k].length : 0;
      return `الأصناف/الوحدات: ${n('unitRecords')}، فواتير البيع: ${n('savedInvoices')}، المرتجعات: ${n('salesReturns')}، الموردون: ${n('suppliers')}، فواتير التوريد: ${n('supplyInvoices')}، المدفوعات: ${n('supplierPayments')}`;
    }
    async function applyExcelDataAndSave(info, handle) {
      applySystemData(info.data);
      refreshAfterDataLoad();
      _excelCheckPending = false;
      _excelOverwriteBlocked = false;
      if (!info.visibleEdits || !info.visibleEdits.length) _lastExcelFingerprint = excelPayloadFingerprint();
      const localOk = saveAllToLocalStorage();
      const excelOk = await autoSyncToBoundExcelFile();
      setBoundStatus(`✅ مرتبط: ${handle.name} — تم التحميل من Excel — آخر مزامنة ${localTimeStr()}`);
      showToast(localOk
        ? '✅ تم تحميل البيانات من ملف Excel المرتبط وحفظها في المتصفح.'
        : (excelOk ? '⚠️ حُمّلت البيانات من Excel لكن الحفظ في المتصفح فشل؛ البيانات آمنة في ملف Excel.' : '⚠️ حُمّلت البيانات من Excel لكن الحفظ المحلي والمزامنة فشلا؛ لا تغلق التطبيق وصدّر نسخة احتياطية.'));
      return true;
    }
    // حفظ نسخة من ملف Excel التالف في IndexedDB قبل أي كتابة فوقه باختيار
    // صريح، فلا تضيع حتى لو ضاعت .bak. يعيد true إن حُفظت.
    async function quarantineCorruptExcel(handle) {
      try {
        const file = await handle.getFile();
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (!bytes.length) return true;
        await idbSet('corruptExcelBackup', {
          name: handle.name || 'excel', at: new Date().toISOString(),
          size: bytes.length, base64: bytesToBase64(bytes)
        });
        const back = await idbGet('corruptExcelBackup');
        return !!(back && back.size === bytes.length && back.base64);
      } catch (e) { return false; }
    }
    // ملف Excel غير مقروء: تحذير وسؤال قبل أي كتابة؛ الرفض يوقف الكتابة.
    // يعيد true إن اختار المستخدم الكتابة فوقه صراحة (بعد حفظ نسخة التالف).
    async function promptOverwriteUnreadableExcel(handle, localCount) {
      const c = await uiConfirm(
        `⚠️ تعذّرت قراءة ملف Excel المرتبط (${handle.name})؛ قد يكون تالفاً أو معدّلاً بصورة لا يقرأها التطبيق.\n` +
        (localCount > 0
          ? 'توجد بيانات في التطبيق، لكنها قد تكون أقدم من بيانات الملف. لن يُكتب فوق الملف قبل اختيارك.\n\nاختر: الكتابة فوق الملف ببيانات التطبيق الحالية (تُحفظ نسخة من الملف التالف أولاً)، أو إيقاف الكتابة فوقه لحمايته.'
          : 'بيانات التطبيق فارغة. لن يُكتب فوق الملف قبل اختيارك.\n\nاختر: الكتابة فوق الملف ببيانات فارغة (تُحفظ نسخة من الملف التالف أولاً)، أو إيقاف الكتابة فوقه لحمايته.'),
        { yesLabel: 'نعم، الكتابة فوقه ببيانات التطبيق', noLabel: 'لا، إيقاف الكتابة فوقه' });
      if (!c.ok) return false;
      const kept = await quarantineCorruptExcel(handle);
      if (!kept) {
        const c2 = await uiConfirm('⚠️ تعذّر حفظ نسخة من الملف التالف قبل الكتابة فوقه، وقد تُفقد بياناته نهائياً. هل تريد الكتابة فوقه رغم ذلك؟',
          { yesLabel: 'نعم، الكتابة فوقه رغم ذلك', noLabel: 'لا، إيقاف الكتابة فوقه' });
        if (!c2.ok) return false;
      }
      return true;
    }
    // qa43: مصنّف صالح فارغ أو ناقص مفاتيح عند الفتح/التغيير الخارجي:
    // سؤال صريح قبل الكتابة فوقه أو تحميله، لا إحياء صامت ولا حالة هجينة.
    // يعيد true إن عولج الأمر هنا (على المستدعي أن يعود).
    async function promptEmptyOrMissingExcel(info, handle) {
      if (!info || !info.readable || !info.data) return false;
      const localData = getSystemPayload();
      const localCount = countSystemRecords(localData);
      const missing = (info.missingKeys || []).filter(k => Array.isArray(localData[k]) && localData[k].length);
      const isEmpty = info.count === 0 && info.fileSize > 0 && localCount > 0;
      if (!isEmpty && !missing.length) return false;
      _excelCheckPending = false;
      _excelOverwriteBlocked = true;
      markExcelUnsynced(isEmpty ? 'external-empty' : 'missing-keys');
      const what = isEmpty
        ? 'ملف Excel المرتبط أصبح فارغاً من البيانات (مصنّف صالح بلا سجلات)، وبيانات التطبيق موجودة.'
        : 'ملف Excel المرتبط ناقص أجزاء من بيانات النظام (' + missing.join('، ') + ') بينما توجد بياناتها في التطبيق.';
      const c = await uiConfirm(
        '⚠️ ' + what + ' لم يُمسح شيء ولم يُكتب فوق الملف.\n\n' +
        'اختر: إبقاء بيانات التطبيق وإعادة كتابتها في الملف، أو تحميل الملف كما هو قصداً.',
        { yesLabel: 'إبقاء بيانات التطبيق وكتابتها', noLabel: 'تحميل الملف كما هو' });
      if (c.ok) {
        await quarantineCorruptExcel(handle);
        _excelOverwriteBlocked = false; _allowEmptyExcelOverwrite = true; _excelExpectedHash = null;
        await autoSyncToBoundExcelFile();
        return true;
      }
      const c2 = await uiConfirm(
        '⚠️ تأكيد أخير: سيُحمَّل الملف كما هو' + (isEmpty ? ' وسيُمسح كل شيء في التطبيق ليصبح فارغاً مثله' : ' وستصبح الأجزاء الناقصة فارغة في التطبيق') + '. هل أنت متأكد؟',
        { yesLabel: 'نعم، تحميل الملف كما هو', noLabel: 'لا، إبقاء البيانات' });
      if (c2.ok) {
        const data = { ...info.data };
        SYSTEM_RECORD_KEYS.forEach(k => { if (!Array.isArray(data[k])) data[k] = []; });
        _excelOverwriteBlocked = false;
        await applyExcelDataAndSave({ ...info, data }, handle);
      } else {
        showPersistentWarning('⏸️ بقيت بيانات التطبيق كما هي، والكتابة فوق ملف Excel موقوفة حتى تعيد الربط أو تختار الكتابة فوقه.');
      }
      return true;
    }
    // يُستدعى بعد منح إذن الملف: يقرأ Excel أولاً ولا يكتب فوقه قبل القرار
    async function reconcileBoundExcel(handle) {
      boundExcelFileHandle = handle;
      _excelCheckPending = true;
      try {
        const info = await readBoundExcelInfo(handle);
        const localData = getSystemPayload();
        const localCount = countSystemRecords(localData);
        const sameData = info.readable && info.count > 0 &&
          systemDataFingerprint(localData) === systemDataFingerprint(info.data);
        const decision = decideExcelRecall({
          localCount, excelCount: info.count, excelReadable: info.readable,
          excelFileSize: info.fileSize, sameData,
          localAt: _excelReconcileDone ? lastLocalSaveAtMs : _startupLocalSaveAtMs,
          excelAt: info.exportedAtMs
        });
        if (await promptEmptyOrMissingExcel(info, handle)) return;
        if (decision === 'prompt-load') {
          const c = await uiConfirm(
            `بيانات المتصفح فارغة، لكن ملف Excel المرتبط (${handle.name}) يحتوي بيانات:\n${excelCountsText(info.data)}\n\nهل تريد تحميل البيانات من Excel إلى التطبيق؟\nلن يُكتب فوق ملف Excel قبل اختيارك.`,
            { yesLabel: 'نعم، تحميل من Excel', noLabel: 'لا، إبقاء المتصفح فارغاً' });
          if (c.ok) { await applyExcelDataAndSave(info, handle); return; }
          _excelOverwriteBlocked = true;
          setBoundStatus(`⏸️ مرتبط: ${handle.name} — الكتابة فوق Excel موقوفة حتى تختار التحميل منه أو تعيد الربط`);
          showToast('⏸️ لم يُحمَّل شيء ولم يُكتب فوق ملف Excel. لإلغاء الإيقاف أعد ربط الملف من زر اختيار ملف Excel.');
          return;
        }
        if (decision === 'prompt-choose') {
          const c = await uiConfirm(
            `ملف Excel المرتبط (${handle.name}) يبدو أحدث من بيانات المتصفح أو مختلفاً عنها.\nفي Excel: ${excelCountsText(info.data)}\nفي المتصفح: ${excelCountsText(localData)}\n\nاختر: تحميل بيانات Excel إلى التطبيق، أو الاحتفاظ ببيانات المتصفح وكتابتها فوق ملف Excel.`,
            { yesLabel: 'تحميل من Excel', noLabel: 'الاحتفاظ ببيانات المتصفح' });
          if (c.ok) { await applyExcelDataAndSave(info, handle); return; }
          _excelOverwriteBlocked = false;
          _allowEmptyExcelOverwrite = true; _excelExpectedHash = null; // qa38 اختيار صريح: لا تعارض بصمة // اختيار صريح من المستخدم
          _excelCheckPending = false;
          await autoSyncToBoundExcelFile();
          return;
        }
        if (decision === 'prompt-unreadable') {
          const overwrite = await promptOverwriteUnreadableExcel(handle, localCount);
          if (!overwrite) {
            _excelOverwriteBlocked = true;
            setBoundStatus(`⏸️ مرتبط: ${handle.name} — تعذّرت قراءة الملف والكتابة فوقه موقوفة لحماية بياناته`);
            showPersistentWarning('⏸️ تعذّرت قراءة ملف Excel المرتبط، فأُوقفت الكتابة فوقه ولم يُغيَّر. تحقق من الملف أو أصلحه ثم أعد الربط من زر اختيار ملف Excel.');
            return;
          }
          _excelOverwriteBlocked = false;
          _allowEmptyExcelOverwrite = true; _excelExpectedHash = null; // qa38 اختيار صريح: لا تعارض بصمة // اختيار صريح بعد التحذير
        }
        _excelCheckPending = false;
        const ok = await autoSyncToBoundExcelFile();
        if (ok) setBoundStatus(`✅ مرتبط: ${handle.name} — آخر مزامنة ${localTimeStr()}`);
      } catch (e) {
        console.error('Excel reconcile failed', e);
        _excelOverwriteBlocked = true;
        setBoundStatus('⚠️ تعذّر فحص ملف Excel المرتبط — الكتابة فوقه موقوفة، أعد الربط للمتابعة');
      } finally {
        _excelCheckPending = false;
        _excelReconcileDone = true;
      }
    }


    async function electronExcelStartup() {
      if (!_electronExcel || _electronStartupDone) return;
      _electronStartupDone = true;
      _excelCheckPending = true;
      // qa64: قاعدة SQLite مصدر الحقيقة (محلي ومشترك)، Excel مرآة
      if (typeof dbCandidate === 'function' && dbCandidate()) {
        const okDb = await dbBootstrap({});
        if (okDb) return;
        if (typeof _dbMode !== 'undefined' && _dbMode) return;
        // إيقاف صريح ML_DB_PRIMARY=0: مسار qa63 أدناه كما هو
      }
      // وضع الملف المشترك له إقلاعه الخاص (دمج بلا أسئلة)
      if (_electronExcel.sharedInfo && (await _electronExcel.sharedInfo()).shared) { await window.mlSharedStartup(); return; }
      try {
        const infoRes = await _electronExcel.info();
        surfaceElectronExcelWarnings(infoRes);
        if (!infoRes || !infoRes.ok) throw new Error((infoRes && infoRes.error) || 'تعذّر الوصول لملف Excel');
        _electronExcelPath = infoRes.path || '';
        const handle = electronExcelHandle(infoRes.path, infoRes.name);
        boundExcelFileHandle = handle;
        const info = await readBoundExcelInfo(handle);
        const localData = getSystemPayload();
        const localCount = countSystemRecords(localData);
        const sameData = info.readable && info.count > 0 &&
          systemDataFingerprint(localData) === systemDataFingerprint(info.data) &&
          !(info.visibleEdits && info.visibleEdits.length);
        if (await promptEmptyOrMissingExcel(info, handle)) { _excelReconcileDone = true; return; }
        const unsynced = readExcelUnsynced();
        if (unsynced && localCount > 0) {
          showPersistentWarning('⚠️ في الجلسة السابقة لم تكتمل الكتابة في ملف Excel (حظر أو فشل). بيانات التطبيق محفوظة محلياً ولن تُستبدل من Excel دون سؤالك.');
        }
        if (info.readable && info.count > 0 && !sameData) {
          const localNewer = localCount > 0 && (!!unsynced || (_startupLocalSaveAtMs && info.exportedAtMs &&
            _startupLocalSaveAtMs > info.exportedAtMs));
          if (localNewer) {
            const c = await uiConfirm(
              'بيانات التطبيق المحلية أحدث من ملف Excel المرتبط (' + handle.name + ') ومختلفة عنه.\n' +
              'في Excel: ' + excelCountsText(info.data) + '\nفي التطبيق: ' + excelCountsText(localData) + '\n\n' +
              'اختر: تحميل بيانات Excel (مصدر الحقيقة)، أو الاحتفاظ ببيانات التطبيق وكتابتها فوراً في Excel.',
              { yesLabel: 'تحميل من Excel', noLabel: 'الاحتفاظ ببيانات التطبيق' });
            if (!c.ok) {
              _excelCheckPending = false;
              _excelReconcileDone = true;
              await autoSyncToBoundExcelFile();
              return;
            }
          }
          // Excel مصدر الحقيقة: يُحمَّل عند كل فتح، وتعديلاته الخارجية تنعكس فوراً
          await applyExcelDataAndSave(info, handle);
          if (info.visibleEdits && info.visibleEdits.length) {
            showToast('✅ طُبّقت تعديلاتك في أوراق Excel الظاهرة: ' + info.visibleEdits.join('، '));
          }
          _excelReconcileDone = true;
          return;
        }
        if (!info.readable && info.fileSize > 0) {
          const overwrite = await promptOverwriteUnreadableExcel(handle, localCount);
          if (!overwrite) {
            _excelOverwriteBlocked = true;
            showPersistentWarning('⏸️ تعذّرت قراءة ملف Excel المرتبط، فأُوقفت الكتابة فوقه ولم يُغيَّر. تحقق من الملف أو أصلحه ثم أعد الربط: ' + _electronExcelPath);
            setBoundStatus('⏸️ مرتبط: ' + handle.name + ' — الكتابة موقوفة لحماية الملف');
            _excelReconcileDone = true;
            return;
          }
          _excelOverwriteBlocked = false;
          _allowEmptyExcelOverwrite = true; _excelExpectedHash = null; // qa38 اختيار صريح: لا تعارض بصمة // اختيار صريح بعد التحذير
        }
        // ملف فارغ/غير موجود أو البيانات متطابقة: اكتب الحالة الحالية فوراً (ترحيل أول تشغيل)
        if (sameData && !unsynced) {
          // qa38: السجلات متطابقة — خذ التصميم/الهوية من Excel بدل كتابة
          // قيم محلية مطبّعة فوق الملف لمجرد الفتح
          try { applySystemData(info.data); } catch (e) {}
        }
        if (sameData) _lastExcelFingerprint = excelPayloadFingerprint();
        _excelCheckPending = false;
        _excelReconcileDone = true;
        const ok = await autoSyncToBoundExcelFile();
        if (ok) setBoundStatus('✅ مرتبط: ' + handle.name + ' — آخر حفظ في Excel ' + localTimeStr());
        else if (localCount > 0) showPersistentWarning('⚠️ تعذّر الحفظ الفوري في ملف Excel: ' + _electronExcelPath + ' — تحقق أن الملف غير مفتوح في Excel وأن المجلد قابل للكتابة.');
      } catch (e) {
        console.error('Electron Excel startup failed', e);
        _excelCheckPending = false;
        showPersistentWarning('⚠️ تعذّر الاتصال بملف Excel في وضع EXE: ' + ((e && e.message) || e) + ' — البيانات في ذاكرة التطبيق فقط حتى يُصلح الربط.');
      } finally {
        _excelCheckPending = false;
      }
    }
    // تعديل خارجي أثناء فتح التطبيق: لا مسح صامت لحالة الواجهة
    async function electronExcelExternalChange() {
      if (!_electronExcel || !boundExcelFileHandle || _excelCheckPending) return;
      _excelCheckPending = true; // لا مزامنة تكتب فوق التعديل الخارجي أثناء السؤال
      const info = await readBoundExcelInfo(boundExcelFileHandle);
      if (info.readable && info.data && info.count === 0 && localSystemRecordCount() > 0) {
        _excelCheckPending = false;
        _excelOverwriteBlocked = true;
        markExcelUnsynced('external-empty');
        setBoundStatus('⏸️ ملف Excel أصبح فارغاً خارجياً — لم يُمسح شيء والكتابة موقوفة');
        const c = await uiConfirm(
          '⚠️ ملف Excel المرتبط أصبح فارغاً من البيانات بعد تغيير خارجي، وبيانات التطبيق موجودة. لم يُمسح شيء.\n\n' +
          'اختر: إبقاء بيانات التطبيق وإعادة كتابتها في الملف، أو تحميل الملف الفارغ قصداً ومسح بيانات التطبيق.',
          { yesLabel: 'إبقاء بيانات التطبيق وكتابتها', noLabel: 'تحميل الفارغ ومسح البيانات' });
        if (c.ok) {
          await quarantineCorruptExcel(boundExcelFileHandle);
          _excelOverwriteBlocked = false; _allowEmptyExcelOverwrite = true; _excelExpectedHash = null; // qa38 اختيار صريح: لا تعارض بصمة
          await autoSyncToBoundExcelFile();
        } else {
          const c2 = await uiConfirm('⚠️ تأكيد أخير: سيُمسح كل شيء في التطبيق ليصبح فارغاً مثل الملف. هل أنت متأكد؟',
            { yesLabel: 'نعم، مسح كل شيء', noLabel: 'لا، إبقاء البيانات' });
          if (c2.ok) { _excelOverwriteBlocked = false; await applyExcelDataAndSave(info, boundExcelFileHandle); }
          else showPersistentWarning('⏸️ بقيت بيانات التطبيق كما هي، والكتابة فوق ملف Excel الفارغ موقوفة حتى تعيد الربط أو تختار الكتابة فوقه.');
        }
      } else if (info.readable && info.data && (info.missingKeys || []).length &&
          (info.missingKeys || []).some(k => Array.isArray(getSystemPayload()[k]) && getSystemPayload()[k].length)) {
        await promptEmptyOrMissingExcel(info, boundExcelFileHandle);
      } else if (info.readable && info.data) {
        // qa38: تعديل محلي لم يصل Excel بعد + نسخة خارجية مختلفة = سؤال، لا تطبيق صامت
        const unsynced = readExcelUnsynced();
        const differs = systemDataFingerprint(getSystemPayload()) !== systemDataFingerprint(info.data) ||
          (info.visibleEdits && info.visibleEdits.length);
        if (unsynced && unsynced.reason !== 'pending-sync' && differs && localSystemRecordCount() > 0) {
          _excelCheckPending = false;
          const c = await uiConfirm(
            '⚠️ توجد تعديلات في التطبيق لم تصل ملف Excel بعد، والملف تغيّر خارجياً أيضاً.\n' +
            'في Excel: ' + excelCountsText(info.data) + '\nفي التطبيق: ' + excelCountsText(getSystemPayload()) + '\n\n' +
            'اختر: تحميل بيانات Excel، أو الاحتفاظ ببيانات التطبيق وكتابتها في الملف.',
            { yesLabel: 'تحميل من Excel', noLabel: 'الاحتفاظ ببيانات التطبيق' });
          if (!c.ok) {
            _excelOverwriteBlocked = false;
            await autoSyncToBoundExcelFile();
            return;
          }
        }
        _excelOverwriteBlocked = false;
        await applyExcelDataAndSave(info, boundExcelFileHandle);
        if (info.visibleEdits && info.visibleEdits.length) showToast('✅ طُبّقت تعديلات الأوراق الظاهرة: ' + info.visibleEdits.join('، '));
      } else {
        // qa38: مصنّف فارغ/غير مقروء أثناء الفتح: خيار صريح بإبقاء بيانات
        // التطبيق وكتابتها (بعد نسخة احتياطية) أو إبقاء الحظر — لا حظر بلا مخرج
        _excelCheckPending = false;
        _excelOverwriteBlocked = true;
        setBoundStatus('⏸️ تعذّرت قراءة ملف Excel بعد تغيّره خارجياً — الكتابة فوقه موقوفة');
        const overwrite = await promptOverwriteUnreadableExcel(boundExcelFileHandle, localSystemRecordCount());
        if (overwrite) {
          _excelOverwriteBlocked = false;
          _allowEmptyExcelOverwrite = true; _excelExpectedHash = null; // qa38 اختيار صريح: لا تعارض بصمة
          _lastExcelFingerprint = null;
          await autoSyncToBoundExcelFile();
        } else {
          showPersistentWarning('⏸️ تعذّرت قراءة ملف Excel بعد تغيّره خارجياً؛ لم يُغيَّر شيء في التطبيق وأُوقفت الكتابة فوق الملف لحمايته. أصلح الملف ثم أعد الربط.');
        }
      }
    }
    async function restoreBoundHandle() {
      if (_electronExcel) { await electronExcelStartup(); return; }
      if (!window.showSaveFilePicker) return;
      const handle = await idbGet(HANDLE_KEY);
      if (!handle) return;
      try {
        if (await handleHasPermission(handle, false)) {
          await reconcileBoundExcel(handle);
        } else {
          // نحتاج لمسة من المستخدم لإعادة منح الإذن (قيد من المتصفح)
          boundExcelFileHandle = handle;
          _excelCheckPending = true; // لا مزامنة قبل الفحص والقرار
          setBoundStatus(`⏳ اضغط في أي مكان لإعادة الاتصال بـ ${handle.name} واستحضار بياناته`);
          const once = async () => {
            document.removeEventListener('click', once, true);
            try {
              if (await handleHasPermission(handle, true)) {
                await reconcileBoundExcel(handle);
              } else {
                _excelCheckPending = false;
                setBoundStatus(`⚠️ لم يُمنح إذن ملف Excel (${handle.name}) — أعد الربط من زر اختيار ملف Excel`);
              }
            } catch (e) {
              _excelCheckPending = false;
              setBoundStatus('⚠️ تعذّرت استعادة ربط ملف Excel — أعد الربط من زر اختيار ملف Excel');
            }
          };
          document.addEventListener('click', once, true);
        }
      } catch (e) {
        setBoundStatus('⚠️ تعذّرت استعادة ربط ملف Excel — أعد الربط من زر اختيار ملف Excel');
      }
    }

    async function bindExcelFileSideBySide() {
      if (!requirePerm('excel.bind')) return;
      if (_electronExcel) { await bindExcelFileElectron(); return; }
      if (!window.showSaveFilePicker) {
        SoundFX.warn();
        showToast('ℹ️ متصفحك لا يدعم الربط المباشر بملف؛ استخدم زر "تصدير كملف إكسيل" في شاشة التخزين (يُنصح بـ Chrome أو Edge).');
        return;
      }
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: 'بيانات_المخزون_والمبيعات.xlsx',
          types: [{ description: 'Excel Workbook', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }]
        });
        let loaded = false;
        let explicitReplace = false;
        const info = await readBoundExcelInfo(handle);
        if (info.fileSize > 0 && info.readable && info.count > 0) {
          if (confirm(`الملف المختار يحتوي بيانات سابقة:\n${excelCountsText(info.data)}\n\nهل تريد تحميلها إلى النظام؟\n(موافق = تحميل من الملف، إلغاء = استبدال الملف ببيانات النظام الحالية)`)) {
            applySystemData(info.data);
            loaded = true;
          } else {
            explicitReplace = true;
            if (localSystemRecordCount() === 0) {
              if (!confirm('⚠️ تحذير: بيانات المتصفح فارغة تماماً، والاستبدال سيمسح بيانات ملف Excel نهائياً. هل أنت متأكد أنك تريد مسح ملف Excel والكتابة فوقه ببيانات فارغة؟')) {
                showToast('⏸️ أُلغي الربط ولم يُغيَّر ملف Excel.');
                return;
              }
            }
          }
        } else if (info.fileSize > 0 && !info.readable) {
          if (!confirm('⚠️ تعذّرت قراءة بيانات النظام في الملف المختار (قد يكون مشوّهاً أو ليس من هذا التطبيق). الربط سيكتب فوقه ببيانات النظام الحالية ويمسح محتواه. هل تريد المتابعة؟')) {
            showToast('⏸️ أُلغي الربط ولم يُغيَّر الملف المختار.');
            return;
          }
          explicitReplace = true;
        }
        boundExcelFileHandle = handle;
        _excelCheckPending = false;
        _excelOverwriteBlocked = false;
        _excelReconcileDone = true;
        if (explicitReplace) _allowEmptyExcelOverwrite = true; _excelExpectedHash = null; // qa38 اختيار صريح: لا تعارض بصمة
        await idbSet(HANDLE_KEY, handle);
        setBoundStatus(`✅ مرتبط: ${handle.name}`);
        if (loaded) refreshAfterDataLoad();
        const localOk = saveAllToLocalStorage();
        const excelOk = await autoSyncToBoundExcelFile();
        if (!localOk && excelOk) showToast('⚠️ الحفظ في المتصفح فشل لكن البيانات آمنة في ملف Excel المرتبط.');
        if (!excelOk) { SoundFX.warn(); showToast('⚠️ رُبط الملف لكن المزامنة الأولى فشلت؛ أعد الربط أو امنح الإذن.'); return; }
        SoundFX.save();
        showToast(`✅ تم ربط الملف (${handle.name}) ${loaded ? 'وتحميل بياناته' : 'وحفظ البيانات فيه'}.`);
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        console.error(err);
        SoundFX.warn();
        showToast('❌ تعذّر ربط ملف Excel: ' + (err && err.message ? err.message : err));
      }
    }


    // ربط Excel في وضع EXE — واجهة العملية الرئيسية:
    //   choose() يعيد مرشّحاً معلّقاً {ok,path,name} دون حفظ أي شيء في config؛
    //   read() يقرأ المرشّح المعلّق للمعاينة؛
    //   confirmLink(path) بعد قبول المستخدم التحميل/الاستبدال فقط، وقبل أي
    //     كتابة/مزامنة — عندها فقط يُحفظ المسار وتصبح الكتابة للملف المؤكد؛
    //   cancelLink() عند الإلغاء/الخطأ بعد choose() فيبقى الربط السابق كما هو.
    async function bindExcelFileElectron() {
      const prevHandle = boundExcelFileHandle;
      const prevPath = _electronExcelPath;
      const prevBlocked = _excelOverwriteBlocked;
      const prevAllowEmpty = _allowEmptyExcelOverwrite;
      const prevPending = _excelCheckPending;
      let chosen = null;
      let confirmed = false;
      _excelCheckPending = true; // لا كتابة مزامنة أثناء الاختيار/التأكيد
      const cancelChoice = async () => {
        if (chosen && typeof _electronExcel.cancelLink === 'function') {
          try { surfaceElectronExcelWarnings(await _electronExcel.cancelLink()); } catch (e) {}
        }
      };
      try {
        chosen = await _electronExcel.choose();
        surfaceElectronExcelWarnings(chosen);
        if (!chosen || chosen.canceled) { await cancelChoice(); return; }
        if (!chosen.ok) throw new Error(chosen.error || 'تعذّر اختيار الملف');
        const handle = electronExcelHandle(chosen.path, chosen.name);
        let info;
        if (typeof dbCandidate === 'function' && dbCandidate()) {
          // فحص بثّي بلا تحميل الملف كله في الواجهة
          const raw = await handle.getFile();
          const bytes = new Uint8Array(await raw.arrayBuffer());
          let counts = {}, total = 0, readable = false;
          if (bytes.length) {
            const insp = await _dbBridge().importInspect(bytes);
            if (insp && insp.ok) { counts = insp.counts || {}; total = insp.total || 0; readable = true; }
          } else readable = true;
          const data = {};
          ['unitRecords','savedInvoices','salesReturns','suppliers','supplierPayments','supplyInvoices','supplierReturns','exchangeDocs','disposalDocs']
            .forEach(k=>{ data[k]=new Array(counts[k]||0); });
          info = { readable, empty: !bytes.length, data, count: total,
            fileSize: bytes.length, missingKeys: [] };
        } else {
          info = await readBoundExcelInfo(handle);
        }
        let loaded = false;
        let explicitReplace = false;
        if (info.fileSize > 0 && info.readable && info.count === 0 && localSystemRecordCount() > 0) {
          if (!confirm('⚠️ الملف المختار مصنّف Excel صالح لكنه فارغ من البيانات، وبيانات التطبيق موجودة. الربط سيكتب بيانات التطبيق فيه. هل تريد المتابعة؟')) {
            await cancelChoice();
            showToast('⏸️ أُلغي الربط ولم يُغيَّر ملف Excel.');
            return;
          }
          explicitReplace = true;
        } else if (info.fileSize > 0 && info.readable && info.count > 0) {
          const _miss = (info.missingKeys || []).length
            ? '\n⚠️ تنبيه: الملف ناقص أجزاء من بيانات النظام: ' + info.missingKeys.join('، ') + ' — تحميله سيبقي أجزاء التطبيق الحالية كما هي.' : '';
          if (confirm('الملف المختار يحتوي بيانات سابقة:\n' + excelCountsText(info.data) + _miss + '\n\nهل تريد تحميلها إلى النظام؟\n(موافق = تحميل من الملف، إلغاء = استبدال الملف ببيانات النظام الحالية)')) {
            loaded = true;
          } else if (localSystemRecordCount() === 0 &&
            !confirm('⚠️ تحذير: بيانات التطبيق فارغة تماماً، والاستبدال سيمسح بيانات ملف Excel نهائياً. هل أنت متأكد؟')) {
            await cancelChoice();
            showToast('⏸️ أُلغي الربط ولم يُغيَّر ملف Excel.');
            return;
          } else {
            explicitReplace = true;
          }
        } else if (info.fileSize > 0 && !info.readable) {
          if (!confirm('⚠️ تعذّرت قراءة بيانات النظام في الملف المختار. الربط سيكتب فوقه ببيانات النظام الحالية ويمسح محتواه. هل تريد المتابعة؟')) {
            await cancelChoice();
            showToast('⏸️ أُلغي الربط ولم يُغيَّر الملف المختار.');
            return;
          }
          explicitReplace = true;
        }
        // تأكيد المستخدم تم (تحميل/استبدال/ملف جديد): الآن فقط يُحفظ المسار،
        // وقبل أي كتابة/مزامنة؛ إن فشل التأكيد نتوقف ونلغي المرشّح
        const conf = await _electronExcel.confirmLink(chosen.path);
        surfaceElectronExcelWarnings(conf);
        if (!conf || !conf.ok) throw new Error((conf && conf.error) || 'تعذّر تأكيد ربط ملف Excel');
        if (conf.path) chosen.path = conf.path;
        if (conf.name) chosen.name = conf.name;
        confirmed = true;
        if (typeof dbCandidate === 'function' && dbCandidate()) {
          _electronExcelPath = chosen.path || prevPath;
          boundExcelFileHandle = electronExcelHandle(chosen.path, chosen.name);
          _excelCheckPending = false; _excelOverwriteBlocked = false; _excelReconcileDone = true;
          // تحميل ملف ممتلئ أو بذر فارغ من بيانات الجهاز: في العملية الرئيسية
          const okDb = await dbBootstrap({ force: true, seedIfEmpty: !loaded });
          if (!okDb) throw new Error('تعذّر تفعيل قاعدة البيانات للملف الجديد');
          SoundFX.save();
          showToast('✅ تم ربط ملف Excel (' + boundExcelFileHandle.name + ') ' + (loaded ? 'وتحميل بياناته' : 'وحفظ البيانات فيه') + '.');
          return;
        }
        if (loaded) applySystemData(info.data);
        if (explicitReplace) _allowEmptyExcelOverwrite = true; _excelExpectedHash = null; // qa38 اختيار صريح: لا تعارض بصمة
        _electronExcelPath = chosen.path || prevPath;
        boundExcelFileHandle = electronExcelHandle(chosen.path, chosen.name);
        _excelCheckPending = false;
        _excelOverwriteBlocked = false;
        _excelReconcileDone = true;
        if (loaded) refreshAfterDataLoad();
        const localOk = saveAllToLocalStorage();
        const excelOk = await autoSyncToBoundExcelFile();
        if (!excelOk) { SoundFX.warn(); showToast('⚠️ رُبط الملف لكن الحفظ الفوري فيه فشل؛ تحقق أنه غير مفتوح في Excel.'); return; }
        if (!localOk) showToast('⚠️ الحفظ المحلي فشل لكن البيانات آمنة في ملف Excel المرتبط.');
        SoundFX.save();
        showToast('✅ تم ربط ملف Excel (' + boundExcelFileHandle.name + ') ' + (loaded ? 'وتحميل بياناته' : 'وحفظ البيانات فيه فوراً') + '.');
      } catch (err) {
        if (!confirmed) await cancelChoice();
        console.error(err);
        SoundFX.warn();
        showToast('❌ تعذّر ربط ملف Excel: ' + ((err && err.message) || err));
      } finally {
        if (!confirmed) {
          // إلغاء/فشل قبل التأكيد: استعادة الربط السابق كاملاً وبلا أي كتابة
          boundExcelFileHandle = prevHandle;
          _electronExcelPath = prevPath;
          _excelOverwriteBlocked = prevBlocked;
          _allowEmptyExcelOverwrite = prevAllowEmpty;
          _excelCheckPending = prevPending;
        }
      }
    }
    let _syncRunning = false, _syncAgain = false, _lastExcelSyncWarnAt = 0;
    // qa38: بصمة حمولة البيانات (بلا exportedAt) لمنع إعادة كتابة Excel بلا
    // تغيير، وبصمة الملف المتوقعة لمنع الكتابة فوق تعديل خارجي صامتاً
    let _lastExcelFingerprint = null;
    let _excelExpectedHash = null;
    let _excelExpectedPath = null;
    function excelPayloadFingerprint() {
      try {
        const s = JSON.stringify(getSystemPayload(false));
        let h = 2166136261;
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
        return s.length + ':' + (h >>> 0).toString(36);
      } catch (e) { return null; }
    }
    async function autoSyncToBoundExcelFile() {
      if (typeof _dbMode !== 'undefined' && _dbMode) {
        // الحفظ تم في القاعدة؛ المرآة مجدولة في العملية الرئيسية
        dbUpdateBoundStatus();
        return true;
      }
      if (!boundExcelFileHandle) return false;
      if (_excelCheckPending) return false; // لا كتابة قبل فحص Excel وقرار الاستحضار
      if (_excelOverwriteBlocked) {
        markExcelUnsynced('blocked');
        setBoundStatus(`⏸️ مرتبط: ${boundExcelFileHandle.name} — الكتابة فوق Excel موقوفة حتى تختار التحميل منه أو تعيد الربط`);
        return false;
      }
      if (_syncRunning) { _syncAgain = true; return true; }
      _syncRunning = true;
      try {
        do {
          _syncAgain = false;
          // حارس صلب: لا مسح لملف Excel ممتلئ ببيانات متصفح فارغة دون اختيار صريح
          if (localSystemRecordCount() === 0 && !_allowEmptyExcelOverwrite) {
            const info = await readBoundExcelInfo(boundExcelFileHandle);
            if (info.count > 0 || (!info.readable && info.fileSize > 0)) {
              _excelOverwriteBlocked = true;
              setBoundStatus(`⏸️ مرتبط: ${boundExcelFileHandle.name} — مُنعت الكتابة ببيانات فارغة فوق ملف Excel`);
              showPersistentWarning('⛔ مُنعت الكتابة فوق ملف Excel المرتبط لأن بيانات المتصفح فارغة والملف يحتوي بيانات. أعد ربط الملف واختر «تحميل من Excel» لاستحضارها.');
              return false;
            }
          }
          const _fp = excelPayloadFingerprint();
          if (_fp && _fp === _lastExcelFingerprint && !_allowEmptyExcelOverwrite) {
            // qa38: لا تغيير حقيقي — لا إعادة كتابة ولا تدوير .bak لمجرد الفتح
            let _size = -1;
            try { const _f = await boundExcelFileHandle.getFile(); _size = _f ? (_f.size || 0) : 0; } catch (e) { _size = -1; }
            if (_size > 0) continue;
          }
          const bytes = buildExcelWorkbookBinary(); // قد يرمي إن غابت المكتبة؛ يُعالج أسفل
          if (_electronExcel) {
            // حفظ فوري ذري في ملف Excel بجانب EXE (مع نسخة .bak في العملية الرئيسية)
            const _expected = (_excelExpectedHash && (!_excelExpectedPath || !_electronExcelPath || _excelExpectedPath === _electronExcelPath))
              ? _excelExpectedHash : null;
            const res = await _electronExcel.write(new Uint8Array(bytes), _expected); // qa62: بايتات خام عبر IPC لا base64
            surfaceElectronExcelWarnings(res);
            if (res && res.conflict) {
              // qa38: تغيّر Excel خارجياً أثناء الإقلاع/المزامنة — لا كتابة فوقه
              if (res.hash) { _excelExpectedHash = res.hash; _excelExpectedPath = res.path || _electronExcelPath; }
              markExcelUnsynced('external-conflict');
              setBoundStatus(`⚠️ مرتبط: ${boundExcelFileHandle.name} — تغيّر ملف Excel خارجياً، لم يُكتب فوقه`);
              setTimeout(() => { electronExcelExternalChange().catch(() => {}); }, 50);
              return false;
            }
            if (!res || !res.ok) throw new Error((res && res.error) || 'تعذّرت الكتابة في ملف Excel');
            if (res.path) _electronExcelPath = res.path;
            if (res.hash) { _excelExpectedHash = res.hash; _excelExpectedPath = res.path || _electronExcelPath; }
          } else {
            const writable = await boundExcelFileHandle.createWritable();
            await writable.write(bytes);
            await writable.close();
          }
          _allowEmptyExcelOverwrite = false;
          _lastExcelFingerprint = _fp;
        } while (_syncAgain);
        clearExcelUnsynced();
        setBoundStatus(`✅ مرتبط: ${boundExcelFileHandle.name} — ${_electronExcel ? 'آخر حفظ في Excel' : 'آخر مزامنة'} ${localTimeStr()}`);
        return true;
      } catch (err) {
        markExcelUnsynced((err && err.message) || 'sync-failed');
        if (/32767|too long|character/i.test(String((err && err.message) || ''))) {
          showPersistentWarning('⚠️ تعذّرت الكتابة في Excel: حقل ظاهر تجاوز حد خلية Excel وهو 32767 حرفاً. قصّر الحقل الطويل جداً ثم احفظ من جديد؛ التعديل محفوظ في التطبيق فقط حتى تنجح المزامنة.');
        } else {
          showPersistentWarning('⚠️ تعذّرت الكتابة في ملف Excel المرتبط؛ التعديل محفوظ في التطبيق فقط حتى تنجح المزامنة. تحقق أن الملف غير مفتوح في Excel وأن المجلد قابل للكتابة.');
        }
        console.error('Excel sync failed', err);
        // لا نمسح المقبض: يبقى للمحاولة التالية/إعادة الإذن، والفشل ظاهر لا صامت
        setBoundStatus('⚠️ تعذّرت المزامنة مع ملف Excel المرتبط — أعد الربط أو امنح الإذن، وسيُعاد المحاولة مع الحفظ التالي');
        const now = Date.now();
        if (now - _lastExcelSyncWarnAt > 15000) {
          _lastExcelSyncWarnAt = now;
          try { showToast('⚠️ تعذّرت الكتابة في ملف Excel المرتبط. البيانات في المتصفح، وأعد ربط الملف.'); } catch (e) {}
        }
        return false;
      } finally { _syncRunning = false; }
    }

    async function exportToExcelFile() {
      if (!requirePerm('excel.exportMain')) return;
      if (typeof _dbMode !== 'undefined' && _dbMode) {
        const r = await _dbBridge().exportDialog('بيانات_المخزون_والمبيعات_' + getTodayDate() + '.xlsx');
        if (r && r.canceled) { showToast('ℹ️ تم إلغاء التصدير.'); return; }
        if (!r || !r.ok) { SoundFX.warn(); showToast('❌ تعذّر تصدير ملف الإكسيل: ' + ((r && r.error) || '')); return; }
        SoundFX.save(); showToast('📊 تم تصدير ملف الإكسيل بنجاح: ' + r.filename);
        return;
      }
      if (typeof XLSX === 'undefined') { SoundFX.warn(); showToast('❌ مكتبة Excel غير محمّلة. تأكد من وجود ملف xlsx.full.min.js بجانب التطبيق (البرنامج يعمل دون إنترنت ولا يحمّل شيئاً من الخارج).'); return; }
      try {
      const data = buildExcelWorkbookBinary();
      const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `بيانات_المخزون_والمبيعات_${getTodayDate()}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      SoundFX.save();
      showToast('📊 تم تصدير ملف الإكسيل بنجاح!');
      } catch (err) {
        console.error(err);
        SoundFX.warn();
        showToast('❌ تعذّر تصدير ملف الإكسيل: ' + (err && err.message ? err.message : err));
      }
    }

    function triggerImportExcel() {
      if (!requirePerm('excel.importMain')) return;
      document.getElementById('excelFileInput').click();
    }

    async function handleExcelImport(event) {
      if (!requirePermAny(['excel.importMain','excel.importTop'])) return;
      const file = event.target.files[0];
      if (!file) return;
      if (typeof _dbMode !== 'undefined' && _dbMode && !isAccessFile(file)) {
        // فحص بثّي في العملية الرئيسية؛ ملف بلا نظام يسقط لمسار المخزون العادي
        try {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const info = await _dbBridge().importInspect(bytes);
          if (info && info.ok && info.total > 0) {
            const c = info.counts || {};
            const conf = await uiConfirm('تم العثور على نسخة كاملة من النظام في الملف.\n' +
              'الأصناف/الوحدات: ' + (c.unitRecords||0) + '، فواتير البيع: ' + (c.savedInvoices||0) +
              '، الموردون: ' + (c.suppliers||0) + '، فواتير التوريد: ' + (c.supplyInvoices||0) +
              '\nسيتم استبدال البيانات بما في الملف (حسابات المستخدمين وتفضيلاتهم لن تتأثر). هل تريد المتابعة؟',
              { yesLabel: 'نعم، استيراد' });
            event.target.value = '';
            if (!conf.ok) return;
            const applied = await _dbBridge().importApply(info.tempPath);
            if (!applied || !applied.ok) throw new Error((applied && applied.error) || 'فشل الاستيراد');
            _dbRevision = applied.revision; _dbMirror = applied.mirror;
            dbApplyLight(applied.light);
            dbUpdateBoundStatus();
            SoundFX.save();
            showToast('✅ تم استيراد كل البيانات من الملف (بدون حسابات المستخدمين).' +
              (applied.visibleEdits && applied.visibleEdits.length ? ' وطُبّقت تعديلات الأوراق الظاهرة: ' + applied.visibleEdits.join('، ') : ''));
            return;
          }
        } catch (e) {
          // ليس ملف نظام: أكمل مسار استيراد المخزون العادي أدناه
          if (e && /استبدال|هجرة|قاعدة/.test(String(e.message||''))) {
            SoundFX.warn(); showToast('❌ تعذّر الاستيراد ولم يُغيَّر شيء: ' + e.message);
            event.target.value=''; return;
          }
        }
      }
      if (isAccessFile(file)) { event.target.value = ''; handleAccessImport(file); return; }

      const reader = new FileReader();
      reader.onload = function (e) {
        try {
          const data = new Uint8Array(e.target.result);
          // qa38: توقيع الملف أولاً — التالف لا يُقال عنه فارغ
          const _ext = String(file.name || '').toLowerCase().split('.').pop();
          const _isZip = data[0] === 0x50 && data[1] === 0x4B;
          const _isOle = data[0] === 0xD0 && data[1] === 0xCF;
          if ((_ext === 'xlsx' && !_isZip) || (_ext === 'xls' && !_isOle && !_isZip)) {
            SoundFX.warn(); showToast('❌ الملف تالف أو ليس ملف Excel صالحاً؛ لم يُغيَّر شيء.'); return;
          }
          const workbook = XLSX.read(data, { type: 'array' });
          const sysData = readSystemDataSheet(workbook);
          if (sysData) {
            // نفس مصالحة الأوراق الظاهرة في مسار الربط/الاستحضار: تعديلات
            // المخزون/الموردين/المدفوعات/التوريد في Excel تُطبَّق عند الاستيراد أيضاً
            const visibleEdits = reconcileVisibleSheets(workbook, sysData);
            validateSystemData(sysData); // qa38: تحقق كامل قبل سؤال التأكيد
            uiConfirm('تم العثور على نسخة كاملة من النظام في الملف. سيتم استبدال المخزون والمبيعات والمرتجعات والموردين بما في الملف (حسابات المستخدمين لن تتأثر). هل تريد المتابعة؟', { yesLabel: 'نعم، استيراد' }).then(res => {
              if (!res.ok) return;
              const _snapSys = snapshotSystemState();
              try {
                applySystemData(sysData);
                if (!saveAllToLocalStorage()) {
                  restoreSystemState(_snapSys);
                  showToast('⛔ فشل حفظ الاستيراد، فتُراجع عنه ولم يتغير شيء.');
                  return;
                }
                refreshAfterDataLoad();
                SoundFX.save();
                showToast('✅ تم استيراد كل البيانات من الملف (بدون حسابات المستخدمين).' +
                  (visibleEdits.length ? ' وطُبّقت تعديلات الأوراق الظاهرة: ' + visibleEdits.join('، ') : ''));
              } catch (e2) { SoundFX.warn(); showToast('❌ بيانات الملف غير صالحة ولم يُغيَّر شيء: ' + (e2 && e2.message ? e2.message : '')); }
            });
            return;
          }
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json(firstSheet);

          if (!rows.length) { SoundFX.warn(); showToast('⚠️ ملف الإكسيل فارغ!'); return; }
          // qa41: ملف موردين لا يُقرأ أصنافاً، وملف بلا عناوين أصناف معروفة يُرفض كله
          const _headers = [...new Set(rows.flatMap(r => Object.keys(r || {})))].map(h => String(h).trim());
          const _has = (...names) => names.some(n => _headers.includes(n));
          const _itemHeaders = _has('اسم الصنف', 'ItemName', 'رقم الصنف', 'ItemNo');
          const _stockHeaders = _has('الوحدة', 'الشد', 'الباركود', 'Barcode', 'الكمية', 'Qty', 'التكلفة', 'Cost', 'البيع', 'سعر البيع', 'SellPrice',
            'باركود الكرتون', 'باركود الباكت', 'باركود الحبة', 'كمية الكرتون', 'كمية الباكت', 'كمية الحبة');
          if (_has('رقم المورد', 'SupplierCode') && _has('اسم المورد', 'SupplierName') && !_itemHeaders && !_stockHeaders) {
            SoundFX.warn();
            showToast('⚠️ هذا ملف موردين لا ملف أصناف، ولم يُغيَّر شيء. لاستيراد الموردين استخدم من شاشة الموردين زر «إضافة موردين من Excel أو PDF».');
            return;
          }
          if (!_itemHeaders || !_stockHeaders) {
            SoundFX.warn();
            showToast('❌ رُفض الاستيراد ولم يُغيَّر شيء: عناوين الملف ليست عناوين أصناف مخزون معروفة (يلزم اسم/رقم الصنف مع الوحدة أو الكمية أو الباركود أو الأسعار).');
            return;
          }

          const catalogKeyFromLabel = (lbl) => {
            const x = String(lbl || '').trim().toLowerCase();
            if (!x) return '';
            const u = UNIT_CATALOG.find(c => c.ar.toLowerCase() === x || c.en.toLowerCase() === x);
            return u ? u.k : '';
          };
          const unitRecordsBackup = JSON.parse(JSON.stringify(unitRecords));
          // qa38: الاستيراد العادي يُبنى في مرشّح ويُتحقق منه ويُؤكَّد قبل لمس البيانات الحية
          let candidateRecords = JSON.parse(JSON.stringify(unitRecords));
          const importedGroups = new Set();
          try {
          const isNewFormat = rows.some(r => r['الشد'] !== undefined && r['الوحدة'] !== undefined);
          let importedItems = 0;
          if (isNewFormat) {
            const byItem = new Map();
            rows.forEach((r, idx) => {
              const itemNo = parseInt(toEnglishDigits(r['رقم الصنف'] || r['ItemNo'] || (idx + 1)), 10) || (idx + 1);
              if (!byItem.has(itemNo)) byItem.set(itemNo, []);
              byItem.get(itemNo).push(r);
            });
            byItem.forEach((list, itemNo) => {
              const groupKey = `ITEM-${itemNo}`;
              const made = [];
              const seen = new Set();
              list.forEach(r => {
                let key = String(r['مفتاح الوحدة'] || '').trim();
                if (!UNIT_BY_KEY[key]) key = catalogKeyFromLabel(r['الوحدة']);
                if (!key || seen.has(key)) return;
                seen.add(key);
                const f = parseEnFloat(r['الشد'] || 1) || 1;
                made.push({
                  id: `${itemNo}-${key}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  itemNo, groupKey, unitType: key,
                  barcode: toEnglishDigits(r['الباركود'] || '').trim() || `${itemNo}-${key}`,
                  barcodes: cleanBarcodeList([toEnglishDigits(r['الباركود'] || '').trim()].concat(String(r['كل الباركودات'] || '').split('/').map(x => toEnglishDigits(x).trim()))),
                  name: toEnglishDigits(r['اسم الصنف'] || `صنف ${itemNo}`).trim(),
                  qty: parseEnFloat(r['الكمية'] || 0),
                  packFactor: key === 'unit' ? 1 : f,
                  cost: parseEnFloat(r['التكلفة'] || 0),
                  sell: parseEnFloat(r['البيع'] || 0),
                  lastIn: toEnglishDigits(r['آخر إدخال'] || getTodayDate()).trim(),
                  lastSale: toEnglishDigits(r['آخر بيع'] || '-').trim(),
                  supplierCode: toEnglishDigits(r['رقم المورد'] || '').trim(),
                  supplierName: toEnglishDigits(r['اسم المورد'] || '').trim()
                });
              });
              if (!made.length) return;
              candidateRecords = candidateRecords.filter(x => x.groupKey !== groupKey);
              candidateRecords.push(...made);
              importedGroups.add(groupKey);
              importedItems++;
            });
          } else {
            rows.forEach((r, idx) => {
              const itemNo = parseInt(toEnglishDigits(r['رقم الصنف'] || r['ItemNo'] || (idx + 1)), 10) || (idx + 1);
              const name = toEnglishDigits(r['اسم الصنف'] || r['ItemName'] || `صنف ${idx + 1}`).trim();
              const supplierCode = toEnglishDigits(r['رقم المورد'] || r['SupplierCode'] || '').trim();
              const supplierName = toEnglishDigits(r['اسم المورد'] || r['SupplierName'] || '').trim();
              const cBar = toEnglishDigits(r['باركود الكرتون'] || '').trim();
              const pBar = toEnglishDigits(r['باركود الباكت'] || '').trim();
              const uBar = toEnglishDigits(r['باركود الحبة'] || r['الباركود'] || r['Barcode'] || `${itemNo}-U`).trim();
              const cQty = parseEnFloat(r['كمية الكرتون'] || 0);
              const pQty = parseEnFloat(r['كمية الباكت'] || 0);
              const uQty = parseEnFloat(r['كمية الحبة'] || r['الكمية'] || r['Qty'] || 0);
              const cFac = parseEnFloat(r['شد الكرتون'] || 24) || 24;
              const pFac = parseEnFloat(r['شد الباكت'] || 12) || 12;
              const cCost = parseEnFloat(r['تكلفة الكرتون'] || 0);
              const cSell = parseEnFloat(r['بيع الكرتون'] || 0);
              const pCost = parseEnFloat(r['تكلفة الباكت'] || 0);
              const pSell = parseEnFloat(r['بيع الباكت'] || 0);
              const uCost = parseEnFloat(r['تكلفة الحبة'] || r['التكلفة'] || r['Cost'] || 0);
              const uSell = parseEnFloat(r['بيع الحبة'] || r['سعر البيع'] || r['SellPrice'] || 0);
              const lastIn = toEnglishDigits(r['آخر إدخال'] || getTodayDate()).trim();
              const lastSale = toEnglishDigits(r['آخر بيع'] || '-').trim();

              const groupKey = `ITEM-${itemNo}`;
              candidateRecords = candidateRecords.filter(x => x.groupKey !== groupKey);
              importedGroups.add(groupKey);

              [
                { type: 'carton', barcode: cBar || `${itemNo}-C`, qty: cQty, factor: cFac, cost: cCost, sell: cSell },
                { type: 'packet', barcode: pBar || `${itemNo}-P`, qty: pQty, factor: pFac, cost: pCost, sell: pSell },
                { type: 'unit', barcode: uBar, qty: uQty, factor: 1, cost: uCost, sell: uSell }
              ].forEach(u => {
                candidateRecords.push({
                  id: `${itemNo}-${u.type}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  itemNo, groupKey, unitType: u.type, barcode: u.barcode, name,
                  qty: u.qty, packFactor: u.factor, lastIn, lastSale,
                  supplierCode, supplierName, cost: u.cost, sell: u.sell
                });
              });
              importedItems++;
            });
          }
          } catch (importErr) {
            unitRecords = unitRecordsBackup; // لا تطبيق جزئي عند أي خطأ
            throw importErr;
          }
          // qa38: تحقق صلب قبل أي تغيير — سالب/باركود مكرر يرفض الكل
          const importedRecs = candidateRecords.filter(r => importedGroups.has(r.groupKey));
          const errors = [];
          importedRecs.forEach(r => {
            if (!String(r.name || '').trim()) errors.push('صنف بلا اسم (رقم ' + r.itemNo + ')');
            ['qty', 'cost', 'sell'].forEach(k => {
              const v = parseFloat(r[k]);
              if (!Number.isFinite(v) || v < 0) errors.push('قيمة سالبة أو غير صالحة في ' + (r.name || r.itemNo));
            });
            const f = parseFloat(r.packFactor);
            if (!Number.isFinite(f) || f <= 0) errors.push('شد غير صالح في ' + (r.name || r.itemNo));
          });
          const barcodeOwner = new Map();
          candidateRecords.forEach(r => {
            const codes = (r.barcodes && r.barcodes.length ? r.barcodes : [r.barcode]).filter(Boolean);
            codes.forEach(code => {
              const key = String(code).trim();
              if (!key) return;
              if (barcodeOwner.has(key) && barcodeOwner.get(key) !== r.id) {
                if (importedGroups.has(r.groupKey)) errors.push('باركود مكرر: ' + key);
              } else barcodeOwner.set(key, r.id);
            });
          });
          if (errors.length) {
            SoundFX.warn();
            showToast('❌ رُفض الاستيراد ولم يُغيَّر شيء: ' + [...new Set(errors)].slice(0, 3).join('؛ '));
            return;
          }
          const existingGroups = new Set(unitRecords.map(r => r.groupKey));
          const replacedCount = [...importedGroups].filter(g => existingGroups.has(g)).length;
          const unknownSuppliers = [...new Set(importedRecs.map(r => String(r.supplierCode || '').trim())
            .filter(c => c && !suppliers.some(s => String(s.code) === c)))];
          uiConfirm(
            'استيراد مخزون من ملف بلا ورقة نظام:\n' +
            'الأصناف في الملف: ' + importedGroups.size + ' — سيستبدل موجوداً برقمه: ' + replacedCount +
            ' — جديد: ' + (importedGroups.size - replacedCount) + '.\n' +
            (unknownSuppliers.length ? '⚠️ أرقام موردين غير مسجلة في البرنامج: ' + unknownSuppliers.slice(0, 10).join('، ') + ' — ستُحفظ كما هي في الأصناف دون إنشاء موردين.\n' : '') +
            'هل تريد المتابعة؟',
            { yesLabel: 'نعم، استيراد', noLabel: 'إلغاء' }).then(res => {
            if (!res.ok) { showToast('أُلغي الاستيراد ولم يُغيَّر شيء.'); return; }
            const _snapInv = unitRecords;
            unitRecords = candidateRecords;
            normalizeUnitRecords();
            if (!saveAllToLocalStorage()) {
              unitRecords = _snapInv;
              renderStorageTable(); renderLowStockTable();
              showToast('⛔ فشل حفظ استيراد المخزون، فتُراجع عنه ولم يتغير شيء.');
              return;
            }
            renderStorageTable();
            renderLowStockTable();
            SoundFX.save();
            showToast(`✅ تم استيراد (${importedGroups.size}) صنف من ملف الإكسيل وتحديث المخزون!`);
          });
        } catch (err) {
          SoundFX.warn();
          const msg = String((err && err.message) || '');
          showToast(/[\u0600-\u06FF]/.test(msg) ? '❌ ' + msg : '❌ تعذّرت قراءة ملف الإكسيل؛ تأكد أنه ملف Excel صالح وغير تالف، ولم يُغيَّر شيء.');
        }
      };
      reader.readAsArrayBuffer(file);
      event.target.value = '';
    }

    function updateOnlineIndicator() {
      const el = document.getElementById('connectionStatus');
      if (!el) return;
      if (navigator.onLine) {
        el.textContent = t('onlineReady');
        el.className = 'pill offline-ready';
      } else {
        el.textContent = t('offlineActive');
        el.className = 'pill';
      }
    }

    window.addEventListener('online', updateOnlineIndicator);
    window.addEventListener('offline', updateOnlineIndicator);

    document.addEventListener('DOMContentLoaded', () => {
      applyUserPreferences();
      applyPermissions();
      updateOnlineIndicator();
      updateNextInvoiceBadge();
      updateReceiptPreviewBadge();
      renderStorageTable();
      renderLowStockTable();
      renderSuppliersTable();
      renderCurrentInvoiceTable();
      initEntryScreenListeners();
      applyUnitScales();
      initBulkSelect();
      updateReturnBadge();
      renderCurrentReturnTable();
      updateTopIoVisibility();
      document.getElementById('entryDate').value = getTodayDate();
      document.getElementById('loginUsername').focus();
      if (_electronExcel && _electronExcel.onExternalChange) {
        try { _electronExcel.onExternalChange(() => { electronExcelExternalChange(); }); } catch (e) {}
      }
      restoreBoundHandle();
      if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
    });
