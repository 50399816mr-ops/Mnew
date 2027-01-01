// @ts-check
// البيانات: الملف المشترك — الحفظ والاستحضار فوراً بين الأجهزة.
// وحدة ES منقولة حرفياً من كتلة IIFE مستقلة في index.html الأصلي؛
// التغيير الوحيد: جسر Excel يأتي من طبقة repository والدمج من وحدة merge
// بدل الاسمين العامين، وحالة النواة عبر جسر window المحدود. لا تغيير في صيغة البيانات أو سلوك الحفظ.
import { excelRepository } from './excel-repository.js';
import { merge as mergeThreeWay, eq as mergeEq } from './merge.js';
  // ===== الملف المشترك: الحفظ والاستحضار فوراً بين الأجهزة =====
  (function () {
    const bridge = excelRepository.bridge();
    if (!bridge || !bridge.sharedInfo) return;
    let shared = false, base = null, lastHash = null, running = null, again = false, retry = null;
    const BASE_KEY = 'mlSharedBase';
    const clone = x => JSON.parse(JSON.stringify(x));
    const payload = () => clone({ ...getSystemPayload(), users, __mergeNotices: window.__mergeNotices || [] });
    // qa38: أساس الدمج وإشعارات التعارض في الحالة الدائمة (لا تضيع بتغير المنفذ/الأصل)
    const deviceId = (() => {
      let id = window.__durableState && window.__durableState.deviceId;
      if (!id) { id = 'dev-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); try { window.__durableSave({ deviceId: id }); } catch (e) {} }
      return id;
    })();
    let _sharedAllowOverwriteHash = null, _sharedEmptyAskedHash = null, _sharedEmptyRefusedHash = null;
    let _syncGen = 0;
    let sharedPathCurrent = null;
    async function saveBase() {
      // qa43: أساس الدمج مرتبط بمسار ملفه فلا يُستخدم لملف آخر
      const wrapped = base ? { __path: sharedPathCurrent || '', data: base } : null;
      try { window.__durableSave({ sharedBase: wrapped }); } catch (e) {}
      await idbSet(BASE_KEY, wrapped);
    }
    function unwrapBase(wrapped, path) {
      if (!wrapped) return null;
      if (wrapped.__path !== undefined) return wrapped.__path === (path || '') ? wrapped.data : null;
      return null; // qa45: أساس قديم بلا مسار لا يُقبل لأي ملف
    }
    function noteMergeNotices(notices) {
      if (!Array.isArray(notices) || !notices.length) return;
      window.__mergeNotices = notices.slice(-20);
      const seen = new Set((window.__durableState && window.__durableState.mergeSeen) || []);
      const fresh = notices.filter(n => n && n.id && !seen.has(n.id) && n.by !== deviceId);
      notices.forEach(n => { if (n && n.id) seen.add(n.id); });
      try { window.__durableSave({ mergeSeen: [...seen].slice(-100) }); } catch (e) {}
      if (fresh.length) {
        const kinds = { 'field': 'تعديل الحقل نفسه من جهازين', 'delete-edit': 'حذف مقابل تعديل', 'negative-qty': 'رصيد سالب بعد بيع الجهازين', 'dup-supplier-code': 'رقم مورد مكرر من جهازين', 'dup-key': 'مفتاح مكرر داخل قائمة واحدة', 'new-item-qty': 'صنف جديد بكمية مختلفة من جهازين' };
        showPersistentWarning('⚠️ حدث تعارض دمج في الملف المشترك من جهاز آخر ويحتاج مراجعة المسؤول: ' +
          [...new Set(fresh.flatMap(n => (n.kinds || []).map(k => kinds[k] || k)))].join('؛ ') +
          ' — راجع البيانات المتأثرة، فبعض التعديلات لم تبقَ كما كُتبت.');
      }
    }
    const plainSync = window.autoSyncToBoundExcelFile;
    const plainExternal = window.electronExcelExternalChange;
    const plainPayload = window.getSystemPayload;
    // لا استبدال عالمياً: التصدير بلا مستخدمين دائماً، والملف المشترك وحده يطلبهم صراحة عند كتابته

    function parse(res) {
      if (!res.bytes || !res.bytes.length) return null;
      const wb = XLSX.read(new Uint8Array(res.bytes), { type: 'array', cellDates: true });
      const d = readSystemDataSheet(wb);
      if (!d) return null;
      reconcileVisibleSheets(wb, d);
      validateSystemData(d);
      return d;
    }
    function validSharedUsers(list) {
      if (!Array.isArray(list) || !list.length) return false;
      const seen = new Set();
      for (const u of list) {
        if (!u || typeof u !== 'object') return false;
        const name = String(u.username || '').trim().toLowerCase();
        if (!name || seen.has(name)) return false;
        seen.add(name);
        if (u.role !== 'admin' && u.role !== 'user') return false;
        if (typeof u.password === 'string') return false; // لا كلمة مرور صريحة
        if (typeof u.passwordHash !== 'string' || !u.passwordHash ||
            typeof u.passwordSalt !== 'string' || !u.passwordSalt) return false;
        if (u.permissions !== undefined &&
            (!u.permissions || typeof u.permissions !== 'object' || Array.isArray(u.permissions))) return false;
        if (u.master !== undefined && typeof u.master !== 'boolean') return false;
      }
      return true;
    }
    function applyShared(d, renamed) {
      const me = currentUser && currentUser.username.toLowerCase();
      // qa47: الافتراضي المعروف على هذا الجهاز يُلتقط قبل استبدال القائمة
      const localMasterBefore = users.find(u => u.master === true)
        || users.find(u => String(u.username).toLowerCase() === 'master') || null;
      const localMasterName = localMasterBefore ? String(localMasterBefore.username).toLowerCase() : '';
      applySystemData(d);
      if (Array.isArray(d.users) && d.users.length && !validSharedUsers(d.users)) {
        showPersistentWarning('⚠️ قائمة مستخدمي الملف المشترك غير صالحة (بنية/تكرار/كلمة مرور صريحة)، فلم تُطبَّق وبقي مستخدمو هذا الجهاز كما هم.');
      } else if (Array.isArray(d.users) && d.users.length) {
        users = clone(d.users);
        // qa47: علامة الافتراضي لا تنتقل لاسم غريب عن افتراضي هذا الجهاز،
        // ولا تمنحه حماية/صلاحيات الافتراضي؛ التعارض يُعلن ببانر ثابت
        let masterConflict = false;
        users.forEach(u => {
          if (u.master && String(u.username).toLowerCase() !== localMasterName) {
            delete u.master;
            masterConflict = true;
          }
        });
        const knownHere = localMasterName
          ? users.find(u => String(u.username).toLowerCase() === localMasterName) : null;
        if (knownHere && knownHere.master !== true) knownHere.master = true;
        if (masterConflict || (localMasterName && !knownHere)) {
          showPersistentWarning('⚠️ تعارض في علامة المسؤول الافتراضي داخل الملف المشترك: لم تُنقل الحماية لأي اسم مختلف عن الافتراضي المعروف على هذا الجهاز' +
            (knownHere ? ' وبقي الافتراضي كما هو.' : '، والافتراضي المعروف غير موجود في قائمة الملف — راجع مسؤول النظام قبل الاعتماد على هذه القائمة.'));
        }
        // qa43: لا يُبعث مسؤول افتراضي إن غاب أي مسؤول من الملف المشترك
        if (!users.some(u => u.role === 'admin'))
          showPersistentWarning('⚠️ قائمة المستخدمين في الملف المشترك بلا أي حساب مسؤول، ولم يُضف أي حساب تلقائياً. راجع مسؤول النظام.');
        if (me) {
          const again2 = users.find(u => u.username.toLowerCase() === me);
          if (again2) currentUser = again2; else logoutToLogin();
        }
      }
      (renamed || []).forEach(x => {
        if (x.list === 'savedInvoices' && lastSavedInvoiceId === x.from) lastSavedInvoiceId = x.to;
        if (x.list === 'salesReturns' && lastSavedReturnNo === x.from) lastSavedReturnNo = x.to;
        if (x.list === 'supplierReturns' && lastSavedSupplierReturnNo === x.from) lastSavedSupplierReturnNo = x.to;
        if (x.list === 'exchangeDocs' && lastSavedExchangeNo === x.from) lastSavedExchangeNo = x.to;
      });
      noteMergeNotices(d.__mergeNotices);
      refreshAfterDataLoad();
      // qa38: سحب صلاحية من جهاز آخر يُخرج من الشاشة المفتوحة فوراً
      if (currentUser && typeof applyPermissions === 'function') applyPermissions();
      saveAllToLocalStorage();   // يعيد طلب المزامنة، ولا يكتب إن لم يتغير شيء
    }
    const comparable = d => { const c = { ...d }; delete c.exportedAt; delete c.appBranding; delete c.invoiceDesign; return { ...c, __mergeNotices: d.__mergeNotices || [], b: d.appBranding || null, i: d.invoiceDesign || null }; };

    async function round() {
      const gen = _syncGen;
      for (let attempt = 0; attempt < 12; attempt++) {
        if (gen !== _syncGen) return false; // تبديل/إيقاف أثناء الجولة
        const res = await bridge.sharedRead();
        if (!res.ok) {
          const err = new Error(res.error);
          // qa47: تلف XLSX نفسه (لا انقطاع شبكة) يقف ببانر مخرج ولا يدور
          if (res.corrupt || res.noRetry) err.noRetry = true;
          throw err;
        }
        let remote;
        try { remote = parse(res); }
        catch (e) {
          const err = new Error('الملف المشترك تالف أو غير مقروء (' + ((e && e.message) || e) + ')؛ لم يُكتب فوقه ولم يُمسح شيء.');
          err.noRetry = true; throw err;
        }
        lastHash = res.hash;
        if (!remote && res.bytes && res.bytes.length && _sharedAllowOverwriteHash !== res.hash) {
          // qa38: مصنّف بلا ورقة نظام لا يُكتب فوقه صامتاً
          markExcelUnsynced('shared-no-system');
          const err = new Error('الملف المشترك لا يحتوي ورقة بيانات النظام؛ لم يُكتب فوقه. أعد اختيار الملف المشترك من الإعدادات إن كنت تقصد الكتابة فيه.');
          err.noRetry = true; throw err;
        }
        if (remote) {
          const theirs = { ...clone(remote), users: remote.users || [] };
          const remoteCount = countSystemRecords(remote);
          const localCount = countSystemRecords(payload());
          if (remoteCount === 0 && localCount > 0 && base && countSystemRecords(base) > 0) {
            markExcelUnsynced('shared-empty');
            throw new Error('الملف المشترك أصبح فارغاً من البيانات فجأة؛ أُوقفت المزامنة ولم يُمسح شيء. تحقق من الملف ثم أعد الربط.');
          }
          if (remoteCount === 0 && localCount > 0 && !base && _sharedEmptyAskedHash !== res.hash) {
            if (_sharedEmptyRefusedHash === res.hash) {
              const err = new Error('أُوقفت مزامنة الملف المشترك الفارغ باختيارك؛ لم يُكتب شيء. أعد اختيار الملف إن غيّرت رأيك.');
              err.noRetry = true; throw err;
            }
            const c = await uiConfirm('الملف المشترك فارغ من البيانات، وتوجد بيانات في هذا الجهاز. هل تُكتب بيانات هذا الجهاز في الملف المشترك؟',
              { yesLabel: 'نعم، كتابة بيانات هذا الجهاز', noLabel: 'لا، إيقاف المزامنة' });
            if (!c.ok) {
              _sharedEmptyRefusedHash = res.hash; // qa45: الرفض لا يُتجاوز بتعديل محلي
              const err = new Error('أُوقفت مزامنة الملف المشترك الفارغ باختيارك؛ لم يُكتب شيء.');
              err.noRetry = true; throw err;
            }
            _sharedEmptyAskedHash = res.hash;
          }
          if (!base && remoteCount > 0) applyShared(remote);   // أول قراءة: الملف الممتلئ هو المرجع
          else if (base && !mergeEq(comparable(payload()), comparable(theirs))) {
            const local = payload();
            const m = mergeThreeWay(base, local, theirs);
            // الأساس يتقدم قبل التطبيق حتى لا تُجمع فروق الأرصدة مرتين
            base = theirs;
            if (m.conflicts && m.conflicts.length) {
              // qa38: إشعار تعارض يسافر داخل الملف المشترك ليصل الجهاز الخاسر
              const notice = { id: 'n-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
                at: new Date().toISOString(), by: deviceId,
                user: currentUser ? currentUser.username : '',
                kinds: [...new Set(m.conflicts.map(c => c.kind))], count: m.conflicts.length };
              const union = [...(theirs.__mergeNotices || []), ...(local.__mergeNotices || []), notice];
              const byId = {}; union.forEach(n => { if (n && n.id) byId[n.id] = n; });
              m.data.__mergeNotices = Object.values(byId).slice(-20);
              window.__mergeNotices = m.data.__mergeNotices;
            }
            applyShared(m.data, m.renamed);
            await saveBase();
            if (m.conflicts && m.conflicts.length) {
              try { localStorage.setItem('mlMergeConflicts', JSON.stringify({ at: Date.now(), conflicts: m.conflicts })); } catch (e) {}
              const kinds = { 'field': 'تعديل الحقل نفسه من جهازين (بقي تعديل هذا الجهاز)', 'delete-edit': 'حذف مقابل تعديل (بقي التعديل)', 'negative-qty': 'رصيد سالب بعد بيع الجهازين', 'dup-supplier-code': 'رقم مورد مكرر من جهازين (رُبطا)', 'dup-key': 'مفتاح مكرر داخل قائمة واحدة (بقي الأول)', 'new-item-qty': 'صنف جديد بكمية مختلفة من جهازين (بقيت الكمية الأكبر)' };
              showPersistentWarning('⚠️ تعارضات دمج الملف المشترك تحتاج مراجعة المسؤول: ' +
                [...new Set(m.conflicts.map(c => kinds[c.kind] || c.kind))].join('؛ ') + ' (' + m.conflicts.length + ')');
            }
          }
          if (mergeEq(comparable(payload()), comparable(theirs))) {
            base = payload(); await saveBase(); return true;
          }
          base = theirs;
        }
        if (gen !== _syncGen) return false;
        const snapshot = payload();
        const bytes = buildExcelWorkbookBinary(true);
        const w = await bridge.sharedWrite(new Uint8Array(bytes), lastHash); // qa62: بايتات خام عبر IPC لا base64
        if (!w.ok) throw new Error(w.error);
        if (!w.conflict) { lastHash = w.hash; base = snapshot; await saveBase(); return true; }
      }
      throw new Error('الملف المشترك مشغول');
    }
    function sync() {
      if (running) { again = true; return running; }
      running = (async () => {
        clearTimeout(retry);
        try {
          do { again = false; await round(); } while (again);
          clearExcelUnsynced();
          setBoundStatus('📁 ملف الاكسيل: حفظ مشترك — آخر مزامنة ' + localTimeStr());
          return true;
        } catch (e) {
          markExcelUnsynced((e && e.message) || 'shared-sync');
          console.error('shared sync', e);
          if (e && e.noRetry) {
            // qa45: لا دوران صامت — سبب واضح ومخرج من الإعدادات
            setBoundStatus('⏸️ ' + e.message);
            showPersistentWarning('⏸️ ' + e.message +
              ' المخرج: من الإعدادات اختر ملفاً مشتركاً آخر أو أوقف المشاركة للتحول لملف الحفظ الجانبي.');
          } else {
            setBoundStatus('⚠️ تعذّر الوصول إلى الملف المشترك — تُعاد المحاولة');
            showToast('⚠️ تعذّر الوصول إلى الملف المشترك، وتُعاد المحاولة تلقائياً.');
            retry = setTimeout(sync, 5000);
          }
          return false;
        } finally { running = null; }
      })();
      return running;
    }
    const dbCand = () => !!(window.electronDb && window.electronDb.bootstrap) &&
      !(function(){try{return sessionStorage.getItem('mlDbFallback')==='1'}catch(e){return false}})();
    window.autoSyncToBoundExcelFile = function () {
      if (typeof _dbMode !== 'undefined' && _dbMode) return plainSync.apply(this, arguments);
      return shared ? sync() : plainSync.apply(this, arguments);
    };
    window.electronExcelExternalChange = function () {
      if (typeof _dbMode !== 'undefined' && _dbMode) return Promise.resolve(true);
      return shared ? sync() : plainExternal.apply(this, arguments);
    };
    window.mlSharedStartup = async function () {
      if (dbCand()) { shared = true; return dbBootstrap({}); }
      if (shared) return;
      const info = await bridge.sharedInfo();
      shared = true;
      _electronStartupDone = true; _excelReconcileDone = true; _excelCheckPending = false;
      boundExcelFileHandle = electronExcelHandle(info.path, 'ملف مشترك');
      sharedPathCurrent = info.path || '';
      base = unwrapBase((window.__durableState && window.__durableState.sharedBase) || (await idbGet(BASE_KEY)) || null, sharedPathCurrent);
      return sync();
    };

    window.mlShareChoose = async function () {
      if (!requirePerm('excel.shareChoose')) return;
      // qa43: الاختيار مرشّح معلّق فقط — لا يُحفظ ولا يبدّل المشاركة الحالية
      // قبل التأكيد؛ الإلغاء/الفشل يبقي المشاركة السابقة كما هي تماماً.
      const chosen = await bridge.sharedChoose();
      if (!chosen.ok) return;
      if (dbCand()) {
        const cancelDb = async (msg) => {
          try { if (bridge.sharedCancel) await bridge.sharedCancel(); } catch (e) {}
          if (msg) showToast(msg);
        };
        const res0 = await bridge.sharedRead();
        if (!res0.ok) { await cancelDb('⚠️ تعذّرت قراءة الملف المختار: ' + res0.error + ' — بقيت المشاركة الحالية كما هي.'); return; }
        let total = 0, readable = false;
        if (res0.bytes && res0.bytes.length) {
          const insp = await window.electronDb.importInspect(new Uint8Array(res0.bytes));
          if (insp && insp.ok) { total = insp.total || 0; readable = true; }
        } else readable = true;
        let seed = false;
        if (total > 0) {
          const c = await uiConfirm('الملف المشترك يحتوي بيانات. ستحل محل بيانات هذا الجهاز. هل تريد المتابعة؟', { yesLabel: 'نعم، استخدم بيانات الملف', noLabel: 'إلغاء' });
          if (!c.ok) { await cancelDb('ℹ️ أُلغي اختيار الملف المشترك الجديد وبقيت المشاركة الحالية كما هي.'); return; }
        } else if (!readable && res0.bytes && res0.bytes.length) {
          const c = await uiConfirm('الملف المختار لا يحتوي بيانات نظام لهذا البرنامج. ستُكتب بيانات هذا الجهاز فيه. هل تريد المتابعة؟', { yesLabel: 'نعم، الكتابة فيه', noLabel: 'إلغاء' });
          if (!c.ok) { await cancelDb('ℹ️ أُلغي اختيار الملف المشترك الجديد وبقيت المشاركة الحالية كما هي.'); return; }
          seed = true;
        } else {
          const c = await uiConfirm('الملف المشترك المختار فارغ من البيانات، وتوجد بيانات في هذا الجهاز. هل تُكتب بيانات هذا الجهاز فيه؟ (لن تُمسح بيانات الجهاز)',
            { yesLabel: 'نعم، كتابة بيانات هذا الجهاز', noLabel: 'إلغاء' });
          if (!c.ok) { await cancelDb('ℹ️ أُلغي اختيار الملف المشترك الفارغ وبقيت بيانات الجهاز والمشاركة الحالية كما هي.'); return; }
          seed = true;
        }
        if (bridge.sharedConfirm) {
          const conf = await bridge.sharedConfirm(chosen.path);
          if (!conf || !conf.ok) { await cancelDb('⚠️ تعذّر تأكيد الملف المشترك: ' + ((conf && conf.error) || '') + ' — بقيت المشاركة الحالية كما هي.'); return; }
        }
        shared = true; sharedPathCurrent = chosen.path || '';
        boundExcelFileHandle = electronExcelHandle(chosen.path, 'ملف مشترك');
        const okDb = await dbBootstrap({ force: true, seedIfEmpty: seed });
        if (!okDb) { showToast('⚠️ تعذّر تفعيل قاعدة البيانات للملف المشترك.'); return; }
        showToast('✅ تم ربط الملف المشترك');
        return;
      }
      const cancelChoice = async (msg) => {
        try { if (bridge.sharedCancel) await bridge.sharedCancel(); } catch (e) {}
        if (msg) showToast(msg);
      };
      const res = await bridge.sharedRead();
      let remote = null;
      try { if (!res.ok) throw new Error(res.error); remote = parse(res); }
      catch (e) { await cancelChoice('⚠️ تعذّرت قراءة الملف المختار: ' + e.message + ' — بقيت المشاركة الحالية كما هي.'); return; }
      if (remote && countSystemRecords(remote) > 0) {
        const c = await uiConfirm('الملف المشترك يحتوي بيانات. ستحل محل بيانات هذا الجهاز. هل تريد المتابعة؟', { yesLabel: 'نعم، استخدم بيانات الملف', noLabel: 'إلغاء' });
        if (!c.ok) { await cancelChoice('ℹ️ أُلغي اختيار الملف المشترك الجديد وبقيت المشاركة الحالية كما هي.'); return; }
      } else if (!remote && res.bytes && res.bytes.length) {
        // qa38: ملف بلا ورقة نظام: تأكيد صريح قبل الكتابة فيه
        const c = await uiConfirm('الملف المختار لا يحتوي بيانات نظام لهذا البرنامج. ستُكتب بيانات هذا الجهاز فيه. هل تريد المتابعة؟', { yesLabel: 'نعم، الكتابة فيه', noLabel: 'إلغاء' });
        if (!c.ok) { await cancelChoice('ℹ️ أُلغي اختيار الملف المشترك الجديد وبقيت المشاركة الحالية كما هي.'); return; }
        _sharedAllowOverwriteHash = res.hash;
      } else if (remote && countSystemRecords(remote) === 0 && countSystemRecords(payload()) > 0) {
        // qa45: فارغ صالح لا يمسح بيانات الجهاز — سؤال كتابة بيانات الجهاز فيه
        const c = await uiConfirm('الملف المشترك المختار فارغ من البيانات، وتوجد بيانات في هذا الجهاز. هل تُكتب بيانات هذا الجهاز فيه؟ (لن تُمسح بيانات الجهاز)',
          { yesLabel: 'نعم، كتابة بيانات هذا الجهاز', noLabel: 'إلغاء' });
        if (!c.ok) { await cancelChoice('ℹ️ أُلغي اختيار الملف المشترك الفارغ وبقيت بيانات الجهاز والمشاركة الحالية كما هي.'); return; }
        _sharedEmptyAskedHash = res.hash;
        _sharedEmptyRefusedHash = null;
        remote = null; // الكتابة من الجهاز، لا تطبيق الفارغ عليه
      } else if (remote) {
        _sharedEmptyAskedHash = res.hash;
      }
      // التأكيد وحده يحفظ الاختيار ويبدّل الملف
      if (bridge.sharedConfirm) {
        const conf = await bridge.sharedConfirm(chosen.path);
        if (!conf || !conf.ok) { await cancelChoice('⚠️ تعذّر تأكيد الملف المشترك: ' + ((conf && conf.error) || '') + ' — بقيت المشاركة الحالية كما هي.'); return; }
      }
      _syncGen++;
      if (running) { try { await running; } catch (e) {} }
      shared = true; lastHash = null; _excelCheckPending = false; _excelOverwriteBlocked = false; _excelReconcileDone = true;
      sharedPathCurrent = chosen.path || '';
      boundExcelFileHandle = electronExcelHandle(chosen.path, 'ملف مشترك');
      if (remote) { base = payload(); applyShared({ ...remote, users: remote.users || users }); base = clone(remote); }
      else base = null;
      await sync();
      showToast('✅ تم ربط الملف المشترك');
    };
    window.mlShareOff = async function () {
      if (!requirePerm('excel.shareOff')) return;
      if (dbCand()) {
        const r = await bridge.sharedOff();
        shared = false; sharedPathCurrent = '';
        boundExcelFileHandle = electronExcelHandle(r.path);
        await dbBootstrap({ force: true, seedIfEmpty: true });
        setBoundStatus('📁 ملف الاكسيل: حفظ محلي');
        showToast('⛔ أوقفت المشاركة، والحفظ الآن في ملف الحفظ الجانبي.');
        return;
      }
      _syncGen++; // جولة جارية لا تكتب بعد الإيقاف/التبديل
      if (running) { try { await running; } catch (e) {} }
      const r = await bridge.sharedOff();
      shared = false; base = null; clearTimeout(retry);
      sharedPathCurrent = '';
      await saveBase(); // qa45: لا أساس دمج قديم عند إعادة التفعيل لاحقاً
      boundExcelFileHandle = electronExcelHandle(r.path);
      await plainSync();
      setBoundStatus('📁 ملف الاكسيل: حفظ محلي');
      showToast('⛔ أوقفت المشاركة، والحفظ الآن في ملف الحفظ الجانبي.');
    };
  })();
  if (!window.mlShareChoose) {
    window.mlShareChoose = () => { if (requirePerm('excel.shareChoose')) showToast('⚠️ المشاركة تعمل في نسخة البرنامج (EXE) فقط.'); };
    window.mlShareOff = () => { if (requirePerm('excel.shareOff')) showToast('⚠️ المشاركة تعمل في نسخة البرنامج (EXE) فقط.'); };
  }

  // ===== أرقام المرتجعات، اسم المستخدم في الطباعة، وشروط شاشة تعريف الأصناف =====
  (function () {
    const $ = id => document.getElementById(id);
    window.resetReturnNumbers = async function () {
      if (!currentUser || currentUser.role !== 'admin') { showToast('⛔ للمسؤول فقط.'); return; }
      if (typeof counterResetBlocked === 'function' && counterResetBlocked(salesReturns, 'مرتجعات البيع')) return;
      const c = await uiConfirm('تصفير أرقام فواتير المرتجعات؟ يبدأ المرتجع التالي من رقم 1.' + ((typeof counterResetDuplicateWarning === 'function') ? counterResetDuplicateWarning(salesReturns, 'مرتجعات البيع') : ''), { yesLabel: 'نعم، تصفير' });
      if (!c.ok) return;
      returnSeqCounter = 1;
      saveAllToLocalStorage();
      updateReturnBadge();
      showToast('🔄 المرتجع التالي رقمه 1');
    };
    window.addEventListener('beforeprint', () => {
      // الجولة 27 (طلب محمد): «طُبع بواسطة» واحد فقط أسفل اليمين — يضيفه
      // executeChosenPrint أصلاً، فلا نضيف نسخة ثانية أسفل الفاتورة هنا
      document.querySelectorAll('.ml-printed-by').forEach(e => e.remove());
    });
  })();
