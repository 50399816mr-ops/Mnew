// الصلاحيات: كلمات المرور وحارس البيانات التالفة والمستخدمون
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 5338-5710) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ===== حماية كلمات المرور: SHA-256 نقي (يعمل على file:// وEXE) + ملح + تكرار =====
    function sha256Hex(input) {
      let ascii = unescape(encodeURIComponent(String(input)));
      function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
      const mathPow = Math.pow, maxWord = mathPow(2, 32);
      let result = '';
      const words = [], asciiBitLength = ascii.length * 8;
      let hash = sha256Hex.h = sha256Hex.h || [], k = sha256Hex.k = sha256Hex.k || [];
      let primeCounter = k.length;
      const isComposite = {};
      for (let candidate = 2; primeCounter < 64; candidate++) {
        if (!isComposite[candidate]) {
          for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
          hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
          k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
        }
      }
      ascii += '\x80';
      while (ascii.length % 64 - 56) ascii += '\x00';
      for (let i = 0; i < ascii.length; i++) {
        const j = ascii.charCodeAt(i);
        if (j >> 8) throw new Error('sha256: non-byte input');
        words[i >> 2] |= j << ((3 - i) % 4) * 8;
      }
      words[words.length] = ((asciiBitLength / maxWord) | 0);
      words[words.length] = asciiBitLength;
      for (let j = 0; j < words.length;) {
        const w = words.slice(j, j += 16), oldHash = hash;
        hash = hash.slice(0, 8);
        for (let i = 0; i < 64; i++) {
          const w15 = w[i - 15], w2 = w[i - 2];
          const a = hash[0], e = hash[4];
          const temp1 = hash[7]
            + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25))
            + ((e & hash[5]) ^ ((~e) & hash[6]))
            + k[i]
            + (w[i] = (i < 16) ? w[i] : (
                w[i - 16]
                + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3))
                + w[i - 7]
                + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))
              ) | 0);
          const temp2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22))
            + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
          hash = [(temp1 + temp2) | 0].concat(hash);
          hash[4] = (hash[4] + temp1) | 0;
        }
        for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
      }
      for (let i = 0; i < 8; i++) {
        for (let j = 3; j + 1; j--) {
          const b = (hash[i] >> (j * 8)) & 255;
          result += ((b < 16) ? '0' : '') + b.toString(16);
        }
      }
      return result;
    }
    const PASSWORD_ITERATIONS = 20000;
    function randomSaltHex() {
      try {
        const a = new Uint8Array(16);
        (window.crypto || crypto).getRandomValues(a);
        return Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
      } catch (e) {
        let out = '';
        for (let i = 0; i < 32; i++) out += Math.floor(Math.random() * 16).toString(16);
        return out;
      }
    }
    function hashPassword(password, salt, iterations) {
      const iter = Math.max(1, Math.min(200000, parseInt(iterations, 10) || PASSWORD_ITERATIONS));
      let h = sha256Hex(String(salt) + ':' + String(password));
      for (let i = 1; i < iter; i++) h = sha256Hex(h + ':' + String(salt));
      return h;
    }
    function makePasswordFields(password) {
      const salt = randomSaltHex();
      return {
        passwordHash: hashPassword(password, salt, PASSWORD_ITERATIONS),
        passwordSalt: salt,
        passwordAlgo: 'sha256-iter',
        passwordIter: PASSWORD_ITERATIONS
      };
    }
    function verifyUserPassword(user, password) {
      if (!user) return false;
      if (user.passwordHash && user.passwordSalt) {
        return hashPassword(password, user.passwordSalt, user.passwordIter) === user.passwordHash;
      }
      // توافق مؤقت فقط لما قبل الترحيل؛ migrateUsersPasswords يزيل النص الصريح عند التحميل
      return typeof user.password === 'string' && user.password === String(password);
    }
    function setUserPassword(user, password) {
      Object.assign(user, makePasswordFields(password));
      delete user.password;
    }
    function migrateUsersPasswords(list) {
      let changed = false;
      (list || []).forEach(u => {
        if (u && typeof u.password === 'string') { setUserPassword(u, u.password); changed = true; }
      });
      return changed;
    }

    // ===== عزل البيانات التالفة بدل محوها بصمت =====
    const corruptStorageKeys = [];
    function quarantineCorruptValue(key, raw) {
      if (raw === null || raw === undefined) return;
      if (!corruptStorageKeys.includes(key)) corruptStorageKeys.push(key);
      try {
        let backupKey = key + '__corrupt_backup';
        if (localStorage.getItem(backupKey) !== null && localStorage.getItem(backupKey) !== raw) {
          backupKey = backupKey + '_' + Date.now();
        }
        if (localStorage.getItem(backupKey) === null) localStorage.setItem(backupKey, raw);
      } catch (e) { /* العزل أفضل جهد؛ التحذير يظهر للمستخدم على أي حال */ }
    }
    function warnCorruptStorage() {
      if (!corruptStorageKeys.length) return;
      showPersistentWarning('⚠️ وُجدت بيانات تالفة في تخزين المتصفح فلم تُحمَّل، لكنها لم تُمحَ: نُسخت إلى مفاتيح احتياطية (__corrupt_backup). صدّر/استورد نسخة سليمة أو راجع البيانات قبل إدخال بيانات مهمة.');
    }
    // qa47: تحذيرات ثابتة متراكمة بطابور — تحذير ثانٍ لا يمحو الأول،
    // وكل تحذير يُغلق وحده بزر × (إقرار صريح)، والمكرر نفسه لا يتكرر
    const _persistentWarnings = [];
    function _renderPersistentWarnings() {
      let banner = document.getElementById('persistentWarningBanner');
      if (!_persistentWarnings.length) { if (banner) banner.style.display = 'none'; return; }
      if (!banner) {
        banner = document.createElement('div');
        banner.id = 'persistentWarningBanner';
        banner.setAttribute('role', 'alert');
        banner.style.cssText = 'position:fixed;bottom:16px;left:16px;max-width:min(520px,90vw);max-height:60vh;overflow:auto;border-radius:12px;z-index:99999;background:#b91c1c;color:#fff;font-weight:800;padding:10px 14px;text-align:center;direction:rtl;box-shadow:0 2px 12px rgba(0,0,0,.45);';
        document.body.appendChild(banner);
      }
      banner.textContent = '';
      _persistentWarnings.forEach((w, idx) => {
        const row = document.createElement('div');
        if (idx) row.style.cssText = 'border-top:1px solid rgba(255,255,255,.45);margin-top:8px;padding-top:8px';
        const _txt = document.createElement('span'); _txt.textContent = w.message;
        const _x = document.createElement('button');
        _x.type = 'button'; _x.textContent = '×'; _x.title = 'إغلاق التحذير';
        _x.style.cssText = 'margin-inline-start:10px;background:none;border:none;color:#fff;font-size:18px;font-weight:900;cursor:pointer;vertical-align:middle';
        _x.onclick = () => {
          const i = _persistentWarnings.indexOf(w);
          if (i >= 0) _persistentWarnings.splice(i, 1);
          _renderPersistentWarnings();
          if (w.onClose) { try { w.onClose(); } catch (e) {} }
        };
        row.appendChild(_txt); row.appendChild(_x);
        banner.appendChild(row);
      });
      banner.style.display = 'block';
      clearTimeout(window._bannerTimer); // ثابت فعلاً حتى إغلاق صريح
    }
    function showPersistentWarning(message, opts) {
      try {
        const key = (opts && opts.key) || '';
        const existing = _persistentWarnings.find(w => w.message === message && w.key === key);
        if (existing) {
          if (opts && opts.onClose && !existing.onClose) existing.onClose = opts.onClose;
          _renderPersistentWarnings();
          return;
        }
        _persistentWarnings.push({ message, key, onClose: (opts && opts.onClose) || null });
        _renderPersistentWarnings();
      } catch (e) { try { showToast(message); } catch (e2) {} }
    }
    function clearPersistentWarning(key) {
      for (let i = _persistentWarnings.length - 1; i >= 0; i--) {
        if (!key || _persistentWarnings[i].key === key) _persistentWarnings.splice(i, 1);
      }
      _renderPersistentWarnings();
    }

    function loadStoredArray(key) {
      const raw = localStorage.getItem(key);
      if (raw === null) return [];
      try {
        const v = JSON.parse(raw);
        if (!Array.isArray(v)) { quarantineCorruptValue(key, raw); return []; }
        return v.filter(x => x && typeof x === 'object');
      } catch (e) { quarantineCorruptValue(key, raw); return []; }
    }
    function loadStoredNumberArray(key) {
      const raw = localStorage.getItem(key);
      if (raw === null) return [];
      try {
        const v = JSON.parse(raw);
        if (!Array.isArray(v)) { quarantineCorruptValue(key, raw); return []; }
        return [...new Set(v.map(n => parseInt(toEnglishDigits(n), 10)).filter(n => Number.isFinite(n) && n > 0))];
      } catch (e) { quarantineCorruptValue(key, raw); return []; }
    }
    function loadStoredObject(key) {
      const raw = localStorage.getItem(key);
      if (raw === null) return {};
      try {
        const v = JSON.parse(raw);
        if (!v || typeof v !== 'object' || Array.isArray(v)) { quarantineCorruptValue(key, raw); return {}; }
        return v;
      } catch (e) { quarantineCorruptValue(key, raw); return {}; }
    }
    // العدّاد الصالح المحفوظ يُحترم كما هو (التصفير اليدوي مقصود)،
    // أما المفقود/التالف فيبدأ من أكبر رقم موجود + 1 حتى لا تتكرر الأرقام
    function loadStoredCounter(key, fallbackNext) {
      const raw = localStorage.getItem(key);
      const n = parseInt(toEnglishDigits(raw), 10);
      if (raw !== null && Number.isFinite(n) && n > 0) return n;
      if (raw !== null) quarantineCorruptValue(key, raw);
      return Math.max(1, parseInt(fallbackNext, 10) || 1);
    }
    function maxNumericValue(list, getValue) {
      return (list || []).reduce((mx, rec) => {
        const m = String((rec && getValue(rec)) ?? '').match(/(\d+)\s*$/);
        return m ? Math.max(mx, parseInt(m[1], 10) || 0) : mx;
      }, 0);
    }
    function normalizeInvoiceLikeRecords(list, kind) {
      (list || []).forEach(rec => {
        if (!Array.isArray(rec.items)) rec.items = [];
        rec.items = rec.items.filter(it => it && typeof it === 'object');
        rec.items.forEach(it => {
          ['qty', 'unitPrice', 'unitCost', 'total', 'totalCost', 'totalSell', 'cost', 'sell'].forEach(f => {
            if (it[f] !== undefined) it[f] = safeNum(it[f], 0);
          });
        });
        ['totalQty', 'totalAmount', 'totalCost', 'totalSell', 'amount', 'qty'].forEach(f => {
          if (rec[f] !== undefined) rec[f] = safeNum(rec[f], 0);
        });
        if (kind === 'sales') rec.invoiceNo = safeNum(rec.invoiceNo, 0);
        if (kind === 'supply') { const m = String(rec.invoiceNo ?? '').match(/(\d+)\s*$/); rec.invoiceNo = m ? parseInt(m[1], 10) : safeNum(rec.invoiceNo, 0); }
        if (kind === 'returns' || kind === 'supplierReturns') rec.returnNo = safeNum(rec.returnNo, 0);
        if (kind === 'exchange') rec.exchangeNo = safeNum(rec.exchangeNo, 0);
        if (kind === 'disposal') rec.disposalNo = safeNum(rec.disposalNo, 0);
      });
      return list;
    }
    function decId(v) {
      try { return decodeURIComponent(String(v)); } catch (e) { return String(v); }
    }

    // حساب المسؤول الافتراضي: نفس الاسم وكلمة المرور كما هما، محفوظان بتجزئة مملّحة فقط
    const DEFAULT_ADMIN_USER = { username: 'master', role: 'admin', master: true, passwordHash: 'bf8ea42cd7b0d8805998c0f81600dd66ccb52f4eabbb89db49713ddf9f0ef907', passwordSalt: '9f7ba394439644dd1739cbb0de7e36e0', passwordAlgo: 'sha256-iter', passwordIter: 20000 };
    let users = loadStoredArray(STORAGE_KEYS.USERS).filter(u => typeof u.username === 'string' && (typeof u.password === 'string' || (typeof u.passwordHash === 'string' && typeof u.passwordSalt === 'string')));
    if (!users.length) users = [{ ...DEFAULT_ADMIN_USER }];
    // qa43: غياب أي مسؤول من قائمة موجودة لا يُبعث المسؤول الافتراضي
    // ببيانات دخوله الأصلية — تحذير صريح فقط، والحسابات كما هي.
    if (users.length && !users.some(u => u.role === 'admin')) {
      setTimeout(() => showPersistentWarning('⚠️ لا يوجد أي حساب مسؤول في قائمة المستخدمين الحالية، ولم يُضف أي حساب تلقائياً. إن كان هذا غير مقصود فاستعد نسخة احتياطية من البيانات أو راجع مسؤول النظام.'), 0);
    }
    // ترحيل أي كلمات مرور صريحة قديمة إلى تجزئة فوراً وحفظها، فلا يبقى نص صريح في التخزين
    if (migrateUsersPasswords(users)) {
      try { localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users)); }
      catch (e) { setTimeout(() => showPersistentWarning('⚠️ تعذّر حفظ حماية كلمات المرور في المتصفح (المساحة ممتلئة على الأرجح). حرّر مساحة ثم أعد فتح التطبيق.'), 0); }
    }

    const _dbCandidateBoot = !!(window.electronDb && window.electronDb.bootstrap) &&
      !(function(){try{return sessionStorage.getItem('mlDbFallback')==='1'}catch(e){return false}})();
    let unitRecords = _dbCandidateBoot ? [] : loadStoredArray(STORAGE_KEYS.UNITS);
    normalizeUnitRecords();
    // وحدات أضافها المستخدم إلى الكتالوج: محفوظة محلياً وضمن بيانات النظام
    // (تصدير/استيراد/Excel) وتُسجَّل في UNIT_CATALOG/UNIT_BY_KEY عند التحميل
    let customUnits = normalizeCustomUnits(loadStoredArray(STORAGE_KEYS.CUSTOM_UNITS));
    syncCustomUnitsIntoCatalog();

    let deletedItemNumbers = loadStoredNumberArray(STORAGE_KEYS.DELETED_ITEM_NOS);
    let savedInvoices = _dbCandidateBoot ? [] : normalizeInvoiceLikeRecords(loadStoredArray(STORAGE_KEYS.INVOICES), 'sales');
    let salesReturns = _dbCandidateBoot ? [] : normalizeInvoiceLikeRecords(loadStoredArray(STORAGE_KEYS.RETURNS), 'returns');
    let suppliers = _dbCandidateBoot ? [] : loadStoredArray(STORAGE_KEYS.SUPPLIERS);
    let supplierPayments = _dbCandidateBoot ? [] : loadStoredArray(STORAGE_KEYS.SUPPLIER_PAYMENTS);
    supplierPayments.forEach(pp => { pp.amount = safeNum(pp.amount, 0); });
    let supplyInvoices = _dbCandidateBoot ? [] : normalizeInvoiceLikeRecords(loadStoredArray(STORAGE_KEYS.SUPPLY_INVOICES), 'supply');
    let supplierReturns = _dbCandidateBoot ? [] : normalizeInvoiceLikeRecords(loadStoredArray(STORAGE_KEYS.SUPPLIER_RETURNS), 'supplierReturns');
    let exchangeDocs = _dbCandidateBoot ? [] : normalizeInvoiceLikeRecords(loadStoredArray(STORAGE_KEYS.EXCHANGE_DOCS), 'exchange');
    let disposalDocs = _dbCandidateBoot ? [] : normalizeInvoiceLikeRecords(loadStoredArray(STORAGE_KEYS.DISPOSAL_DOCS), 'disposal');
    let invoiceSeqCounter = loadStoredCounter(STORAGE_KEYS.INVOICE_SEQ, maxNumericValue(savedInvoices, r => r.invoiceNo) + 1);
    let receiptSeqCounter = loadStoredCounter(STORAGE_KEYS.RECEIPT_SEQ, maxNumericValue(supplierPayments, r => r.proofNo) + 1);
    let returnSeqCounter = loadStoredCounter(STORAGE_KEYS.RETURN_SEQ, maxNumericValue(salesReturns, r => r.returnNo) + 1);
    function maxSupplyInvoiceNum(list) { return maxNumericValue(list, r => r.invoiceNo); }
    let supplySeqCounter = loadStoredCounter(STORAGE_KEYS.SUPPLY_SEQ, maxSupplyInvoiceNum(supplyInvoices) + 1);
    let supplierReturnSeqCounter = loadStoredCounter(STORAGE_KEYS.SUPPLIER_RETURN_SEQ, maxNumericValue(supplierReturns, r => r.returnNo) + 1);
    let exchangeSeqCounter = loadStoredCounter(STORAGE_KEYS.EXCHANGE_SEQ, maxNumericValue(exchangeDocs, r => r.exchangeNo) + 1);
    let disposalSeqCounter = loadStoredCounter(STORAGE_KEYS.DISPOSAL_SEQ, maxNumericValue(disposalDocs, r => r.disposalNo) + 1);
    // الجولة 27 (طلب محمد): حذف السند = إلغاؤه لا إخفاؤه — يبقى في القوائم
    // والتقارير ملوّناً بالأحمر ومكتوباً عليه «ملغي»، ويُعكس أثره كاملاً في
    // المخزون وحساب المورد، ولا يدخل في أي مجموع، ولا يُلغى مرة أخرى.
    // رقمه يبقى محجوزاً فلا يتراجع العداد حتى لا يتكرر الرقم.
    function isCancelledDoc(d) { return !!(d && d.cancelled); }
    function cancelledPrintBanner(d) {
      return isCancelledDoc(d)
        ? '<div class="cancelled-watermark" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:6;overflow:hidden"><span style="display:inline-block;transform:rotate(-30deg);font-size:110px;font-weight:900;color:rgba(220,38,38,.20);letter-spacing:6px;white-space:nowrap">ملغي</span></div>'
          + '<div style="text-align:center;color:#dc2626;font-weight:900;font-size:24px;border:3px solid #dc2626;border-radius:8px;padding:2px;margin:6px 0">ملغي</div>'
        : '';
    }
    function activeDocs(list) { return (list || []).filter(d => !isCancelledDoc(d)); }
    let currentInvoiceItems = [];
    let lastSavedInvoiceId = null;
    setTimeout(warnCorruptStorage, 0);
    let invoiceDesign = null; // يُحمَّل في قسم تصميم الفواتير قبل الطباعة
    let activeSupplierAccountId = null;

    let userPrefsMap = loadStoredObject(STORAGE_KEYS.USER_PREFS);
    const DEFAULT_COLORS = {
      inputColor: '#facc15',
      inputFontColor: '#0f172a',
      displayColor: '#d9f99d',
      displayFontColor: '#0f172a',
      buttonColor: '#facc15',
      buttonFontColor: '#0f172a',
      tableHeaderBg: '#d9f99d',
      tableHeaderFont: '#0f172a',
      tableBodyBg: '#ffffff',
      tableBodyFont: '#000000',
      saleTableColor: '#d9f99d',
      saleFontColor: '#0f172a',
      storageTableColor: '#d9f99d',
      storageFontColor: '#0f172a',
      supplierTableColor: '#d9f99d',
      supplierFontColor: '#0f172a',
      itemNumFontColor: '#0f172a',
      itemNumBgColor: '#facc15',
      titleFontColor: '#0f172a',
      titleBgColor: '#eef2f7',
      subTitleFontColor: '#0f172a',
      subTitleBgColor: 'rgba(37, 99, 235, 0.22)',
      customColorsTitleColor: '#facc15',
      designerBgColor: '#0f172a',
      invoiceUnitFontColor: '#fde047',
      invoiceNumColor: '#fde047'
    };
    const DEFAULT_PREFS = {
      lang: 'ar',
      theme: 'dark',
      themePreset: '',
      fontKey: 'segoe',
      menuHideSec: 5,
      sidebarW: 240,
      sidebarH: 100,
      dateFormat: 'DD/MM/YYYY',
      bg: 'bg-aurora',
      customBgImage: '',
      colors: { ...DEFAULT_COLORS }
    };

    let currentUser = null;
    let previousScreenBeforeSettings = 'mainScreen';
    let boundExcelFileHandle = null;
    let _lastBoundStatus = ''; // آخر حالة مزامنة Excel: تبقى ظاهرة بعد الدخول/تغيير اللغة حتى مزامنة ناجحة تالية
    let _boundWarningHolds = []; // qa49: كل تحذيرات الربط غير المُقرّة — الحالة لا تتحرر إلا بإقرارها كلها
    let _pendingBoundStatus = '';
    // توقيت آخر حفظ محلي ناجح (يُقرأ عند الإقلاع قبل أي حفظ جديد قد يغيّره)
    function readStoredLastSaveAt() {
      try {
        const n = parseInt(localStorage.getItem(STORAGE_KEYS.LAST_SAVE) || '', 10);
        return (Number.isFinite(n) && n > 0) ? n : null;
      } catch (e) { return null; }
    }
    let lastLocalSaveAtMs = readStoredLastSaveAt();
    const _startupLocalSaveAtMs = lastLocalSaveAtMs;
    let _excelReconcileDone = false;
    let _excelCheckPending = false;
    let _excelOverwriteBlocked = false;
    let _allowEmptyExcelOverwrite = false;
    const UNSYNCED_KEY = 'ml_unsynced_excel_v1';
    function markExcelUnsynced(reason) {
      const marker = { at: Date.now(), reason: String(reason || '') };
      try { localStorage.setItem(UNSYNCED_KEY, JSON.stringify(marker)); } catch (e) {}
      if (window.__durableSave) window.__durableSave({ unsynced: marker });
      window.__excelUnsyncedAt = Date.now();
    }
    function clearExcelUnsynced() {
      try { localStorage.removeItem(UNSYNCED_KEY); } catch (e) {}
      if (window.__durableSave) window.__durableSave({ unsynced: null });
      window.__excelUnsyncedAt = 0;
    }
    function readExcelUnsynced() {
      try { const v = JSON.parse(localStorage.getItem(UNSYNCED_KEY) || 'null'); return v && v.at ? v : null; } catch (e) { return null; }
    }
