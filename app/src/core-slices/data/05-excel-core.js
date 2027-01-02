// البيانات: وضع Excel عبر الجسر والحفظ الفوري
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 5711-6097) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ===== وضع EXE (Electron): ملف Excel مصدر الحقيقة عبر جسر أصلي =====
    const _electronExcel = excelRepository.bridge(); // عبر طبقة repository (نفس الجسر والتوقيت)
    let _electronExcelPath = '';
    let _electronStartupDone = false;
    let sidebarAutoHideTimer = null;
    let sidebarCountdownInterval = null;
    let sidebarRemainingSec = 0;

    function getActiveUserPrefs() {
      const key = currentUser ? currentUser.username.toLowerCase() : '__default__';
      if (!userPrefsMap[key]) userPrefsMap[key] = { ...DEFAULT_PREFS, colors: { ...DEFAULT_COLORS } };
      if (!userPrefsMap[key].colors) userPrefsMap[key].colors = { ...DEFAULT_COLORS };
      if (!userPrefsMap[key].photoColors1) { userPrefsMap[key].photoColors1 = 1; userPrefsMap[key].colors = { ...userPrefsMap[key].colors, inputColor:'#facc15', inputFontColor:'#0f172a', displayColor:'#d9f99d', displayFontColor:'#0f172a', buttonColor:'#facc15', buttonFontColor:'#0f172a', tableHeaderBg:'#d9f99d', tableHeaderFont:'#0f172a', saleTableColor:'#d9f99d', saleFontColor:'#0f172a', storageTableColor:'#d9f99d', storageFontColor:'#0f172a', supplierTableColor:'#d9f99d', supplierFontColor:'#0f172a', titleBgColor:'#eef2f7', titleFontColor:'#0f172a', subTitleFontColor:'#0f172a' }; }
      if (!userPrefsMap[key].fontKey) userPrefsMap[key].fontKey = 'segoe';
      if (userPrefsMap[key].menuHideSec === undefined || userPrefsMap[key].menuHideSec === null) {
        userPrefsMap[key].menuHideSec = 5;
      }
      // الافتراضي القديم (سنة-شهر-يوم) يتحول إلى يوم/شهر/سنة ما لم يختره المستخدم بنفسه
      const up = userPrefsMap[key];
      if (!up.dateFormat || (up.dateFormat === 'YYYY-MM-DD' && !up.dateFormatChosen)) {
        userPrefsMap[key].dateFormat = 'DD/MM/YYYY';
      }
      return userPrefsMap[key];
    }

    let lastLocalSaveFailed = false;
    function saveAllToLocalStorage() {
      // qa64: قاعدة SQLite مصدر الحقيقة — مجموعة تغييرات بمعاملة واحدة
      if (typeof _dbMode !== 'undefined' && _dbMode) return dbPrimarySave();
      if (typeof dbCandidate === 'function' && dbCandidate() &&
          typeof _dbBootstrapped !== 'undefined' && !_dbBootstrapped) {
        // قبل اكتمال الإقلاع: لا كتابة فوق بيانات لم تُستحضر بعد
        return false;
      }
      const entries = [
        [STORAGE_KEYS.USERS, JSON.stringify(users)],
        [STORAGE_KEYS.UNITS, JSON.stringify(unitRecords)],
        [STORAGE_KEYS.CUSTOM_UNITS, JSON.stringify(customUnits)],
        [STORAGE_KEYS.DELETED_ITEM_NOS, JSON.stringify(deletedItemNumbers)],
        [STORAGE_KEYS.INVOICES, JSON.stringify(savedInvoices)],
        [STORAGE_KEYS.INVOICE_SEQ, String(invoiceSeqCounter)],
        [STORAGE_KEYS.RECEIPT_SEQ, String(receiptSeqCounter)],
        [STORAGE_KEYS.RETURNS, JSON.stringify(salesReturns)],
        [STORAGE_KEYS.RETURN_SEQ, String(returnSeqCounter)],
        [STORAGE_KEYS.USER_PREFS, JSON.stringify(userPrefsMap)],
        [STORAGE_KEYS.SUPPLIERS, JSON.stringify(suppliers)],
        [STORAGE_KEYS.SUPPLIER_PAYMENTS, JSON.stringify(supplierPayments)],
        [STORAGE_KEYS.SUPPLY_INVOICES, JSON.stringify(supplyInvoices)],
        [STORAGE_KEYS.SUPPLY_SEQ, String(supplySeqCounter)],
        [STORAGE_KEYS.SUPPLIER_RETURNS, JSON.stringify(supplierReturns)],
        [STORAGE_KEYS.SUPPLIER_RETURN_SEQ, String(supplierReturnSeqCounter)],
        [STORAGE_KEYS.EXCHANGE_DOCS, JSON.stringify(exchangeDocs)],
        [STORAGE_KEYS.EXCHANGE_SEQ, String(exchangeSeqCounter)],
        [STORAGE_KEYS.DISPOSAL_DOCS, JSON.stringify(disposalDocs)],
        [STORAGE_KEYS.DISPOSAL_SEQ, String(disposalSeqCounter)]
      ];
      if (invoiceDesign) entries.push([STORAGE_KEYS.INVOICE_DESIGN, JSON.stringify(invoiceDesign)]);
      const saveAttemptAtMs = Date.now();
      entries.push([STORAGE_KEYS.LAST_SAVE, String(saveAttemptAtMs)]);
      // qa45: علامة عدم مزامنة دائمة قبل أي كتابة — حتى أثناء فحص الإقلاع —
      // فلا يضيع تعديل محلي صامتاً إن قُتل البرنامج قبل المزامنة
      if (boundExcelFileHandle || _electronExcel) markExcelUnsynced('pending-sync');
      const previous = entries.map(([key]) => [key, localStorage.getItem(key)]);
      try {
        entries.forEach(([key, value]) => localStorage.setItem(key, value));
      } catch (e) {
        console.error('saveAllToLocalStorage failed', e);
        // تراجع لأقرب حالة متسقة سابقة بدل ترك حفظ جزئي مختلط
        previous.forEach(([key, value]) => {
          try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch (e2) {}
        });
        lastLocalSaveFailed = true;
        // البيانات في الذاكرة أحدث من المحفوظ محلياً؛ يُستخدم هذا التوقيت في exportedAt
        // حتى يعرف الإقلاع التالي أن ملف Excel أحدث من التخزين المحلي
        lastLocalSaveAtMs = saveAttemptAtMs;
        window.__lastSaveFailedAt = Date.now();
        const hadExcel = Boolean(boundExcelFileHandle);
        showPersistentWarning('⛔ فشل حفظ البيانات في المتصفح (المساحة ممتلئة على الأرجح) ولم يُحفظ التغيير الأخير محلياً. لا تغلق التطبيق: صدّر نسخة احتياطية الآن أو اربط ملف Excel ثم أعد الحفظ.', { key: 'local-save-failed' });
        try { showToast('⛔ فشل الحفظ في المتصفح! صدّر نسخة احتياطية الآن.'); } catch (e2) {}
        // حتى لو فشل المحلي، حاول ملف Excel المرتبط وأخبر المستخدم بالنتيجة صراحة
        Promise.resolve(autoSyncToBoundExcelFile()).then(excelOk => {
          if (hadExcel && excelOk) showPersistentWarning('⚠️ فشل الحفظ في المتصفح، لكن البيانات حُفظت بنجاح في ملف Excel المرتبط. حرّر مساحة المتصفح ثم أعد الحفظ.', { key: 'local-save-failed' });
          else if (hadExcel && !excelOk) showPersistentWarning('⛔ فشل الحفظ في المتصفح وفي ملف Excel المرتبط معاً. لا تغلق التطبيق وصدّر نسخة احتياطية فوراً.', { key: 'local-save-failed' });
        }).catch(() => {});
        return false;
      }
      lastLocalSaveAtMs = saveAttemptAtMs;
      // qa38: نسخة دائمة ذرّية قبل أي مزامنة Excel — تنجو من القتل المفاجئ
      // ومن تغيّر أصل الخادم المحلي، وفيها المستخدمون والصلاحيات والتفضيلات
      if (window.__durableSave) {
        const durableEntries = {};
        entries.forEach(([key, value]) => { durableEntries[key] = value; });
        ['ml_pos_branding_v1', 'ml_pos_decimal_places_v1'].forEach(k => {
          const v = localStorage.getItem(k); if (v !== null) durableEntries[k] = v;
        });
        window.__durableSave({ entries: durableEntries, savedAt: saveAttemptAtMs });
      }
      const wasFailed = lastLocalSaveFailed;
      lastLocalSaveFailed = false;
      if (wasFailed) clearPersistentWarning('local-save-failed');
      // qa38: بناء Excel لا يجمّد ضغطة الحفظ — يُجدول فوراً بعد الضغطة،
      // وعلامة عدم المزامنة الدائمة تحرس أي قتل قبل اكتماله.
      // qa43: لا requestAnimationFrame هنا — لا يعمل والنافذة مخفية/مصغّرة
      // فيتأخر الحفظ الفوري في Excel/الملف المشترك حتى تظهر النافذة.
      if (boundExcelFileHandle && !_excelCheckPending && !_excelOverwriteBlocked) {
        markExcelUnsynced('pending-sync');
        if (!window.__excelSyncScheduled) {
          window.__excelSyncScheduled = true;
          setTimeout(() => {
            window.__excelSyncScheduled = false;
            Promise.resolve(autoSyncToBoundExcelFile()).catch(() => {});
          }, 0);
        }
      } else {
        Promise.resolve(autoSyncToBoundExcelFile()).catch(() => {});
      }
      return true;
    }

    function showToast(msg) {
      // رسالة نجاح بعد فشل حفظ مباشرة تُستبدل بتحذير الفشل حتى لا تُخفيه
      const _unsyncedNow = readExcelUnsynced();
      if ((_excelOverwriteBlocked || (_unsyncedNow && _unsyncedNow.reason !== 'pending-sync')) && boundExcelFileHandle &&
          /✅|تم الحفظ|تم حفظ|بنجاح/.test(String(msg)) && !/فشل|تعذّر|موقوف/.test(String(msg))) {
        msg = '⚠️ حُفظ في التطبيق لكن الكتابة في ملف Excel موقوفة أو لم تتم بعد — لا تعتبره محفوظاً في Excel حتى تزول الرسالة الثابتة.';
      }
      if (window.__lastSaveFailedAt && Date.now() - window.__lastSaveFailedAt < 4000 &&
          /✅|تم الحفظ|تم حفظ|بنجاح/.test(String(msg)) && !/فشل|تعذّر/.test(String(msg))) {
        window.__lastSaveFailedAt = 0;
        msg = '⛔ لم يُحفظ التغيير في المتصفح! صدّر نسخة احتياطية الآن أو اربط ملف Excel.';
      }
      const toast = document.getElementById('toastBox');
      if (!toast) return;
      toast.textContent = toEnglishDigits(msg);
      const ts = toastStyleSettings();
      applyToastStyle(toast, ts);
      toast.style.display = 'block';
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(() => { toast.style.display = 'none'; }, ts.seconds * 1000);
    }

    function getTodayDate() { return localDateStr(); }

    function formatAppDate(isoStr) {
      if (!isoStr || isoStr === '-') return isoStr || '-';
      const clean = toEnglishDigits(String(isoStr)).trim();
      const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (!m) return clean;
      const [, y, mo, d] = m;
      const fmt = (typeof getActiveUserPrefs === 'function' ? getActiveUserPrefs().dateFormat : 'YYYY-MM-DD') || 'DD/MM/YYYY';
      if (fmt === 'DD/MM/YYYY') return `${d}/${mo}/${y}`;
      if (fmt === 'MM/DD/YYYY') return `${mo}/${d}/${y}`;
      if (fmt === 'DD-MM-YYYY') return `${d}-${mo}-${y}`;
      return `${y}-${mo}-${d}`;
    }

    function parseAppDateToIso(val) {
      if (!val) return getTodayDate();
      const clean = toEnglishDigits(String(val)).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
      const fmt = (typeof getActiveUserPrefs === 'function' ? getActiveUserPrefs().dateFormat : 'YYYY-MM-DD') || 'DD/MM/YYYY';
      const parts = clean.split(/[\/\-\.]/);
      if (parts.length === 3) {
        if (parts[0].length === 4) {
          return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
        }
        if (parts[2].length === 4) {
          if (fmt === 'MM/DD/YYYY') {
            return `${parts[2]}-${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}`;
          }
          return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }
      }
      return null;
    }

    function syncAppDateDisplay(dispId, hiddenId) {
      const hiddenEl = document.getElementById(hiddenId);
      const dispEl = document.getElementById(dispId);
      if (!hiddenEl || !dispEl) return;
      if (!hiddenEl.value) hiddenEl.value = getTodayDate();
      const fmt = getActiveUserPrefs().dateFormat || 'DD/MM/YYYY';
      dispEl.placeholder = fmt;
      dispEl.value = formatAppDate(hiddenEl.value);
    }

    function onAppDateDisplayChange(dispId, hiddenId, val) {
      const dispEl = document.getElementById(dispId);
      const hiddenEl = document.getElementById(hiddenId);
      if (!hiddenEl) return;
      const rawVal = val !== undefined ? val : (dispEl ? dispEl.value : '');
      const iso = parseAppDateToIso(rawVal);
      if (iso && !isNaN(Date.parse(iso))) {
        hiddenEl.value = iso;
      }
      syncAppDateDisplay(dispId, hiddenId);
    }

    function openAppDatePicker(hiddenId) {
      const hiddenEl = document.getElementById(hiddenId);
      if (!hiddenEl) return;
      if (typeof hiddenEl.showPicker === 'function') {
        try { hiddenEl.showPicker(); return; } catch (e) {}
      }
      hiddenEl.focus();
      hiddenEl.click();
    }

    function syncAllAppDateDisplays() {
      syncAppDateDisplay('entryDateDisplay', 'entryDate');
      syncAppDateDisplay('payDueDateDisplay', 'payDueDate');
    }

    function syncEntryDateDisplay() {
      syncAppDateDisplay('entryDateDisplay', 'entryDate');
    }

    function onEntryDateDisplayChange(val) {
      onAppDateDisplayChange('entryDateDisplay', 'entryDate', val);
    }

    function openEntryDatePicker() {
      openAppDatePicker('entryDate');
    }

    function changeDateFormat(fmt) {
      if (!requirePerm('settings.dateFormat')) return;
      const prefs = getActiveUserPrefs();
      prefs.dateFormat = fmt;
      prefs.dateFormatChosen = true;
      saveAllToLocalStorage();
      syncAllAppDateDisplays();
      renderStorageTable();
      renderLowStockTable();
      renderSuppliersTable();
      if (activeSupplierAccountId) refreshSupplierAccountView();
      if (document.getElementById('salesLogModal') && document.getElementById('salesLogModal').classList.contains('open')) {
        renderSalesLogModal();
      }
      SoundFX.save();
      showToast(t('toastDateFormatSaved'));
    }

    function clearSidebarTimers() {
      if (sidebarAutoHideTimer) {
        clearTimeout(sidebarAutoHideTimer);
        sidebarAutoHideTimer = null;
      }
      if (sidebarCountdownInterval) {
        clearInterval(sidebarCountdownInterval);
        sidebarCountdownInterval = null;
      }
    }

    function updateSidebarCountdownLabel() {
      const el = document.getElementById('sidebarCountdownText');
      if (!el) return;
      const hideSec = parseInt(getActiveUserPrefs().menuHideSec, 10);
      if (hideSec <= 0) {
        el.textContent = t('menuStayOpenLabel');
      } else {
        el.textContent = `${t('menuAutoHideInLabel')} ${sidebarRemainingSec} ${t('secondsWord')}`;
      }
    }

    function hideSidebarDrawer() {
      clearSidebarTimers();
      const sidebar = document.getElementById('fixedSidebar');
      if (sidebar) sidebar.classList.remove('visible');
    }

    function startSidebarAutoHideTimer() {
      clearSidebarTimers();
      const hideSec = parseInt(getActiveUserPrefs().menuHideSec, 10);
      if (hideSec <= 0) {
        updateSidebarCountdownLabel();
        return;
      }
      sidebarRemainingSec = hideSec;
      updateSidebarCountdownLabel();

      sidebarCountdownInterval = setInterval(() => {
        sidebarRemainingSec = Math.max(0, sidebarRemainingSec - 1);
        updateSidebarCountdownLabel();
      }, 1000);

      sidebarAutoHideTimer = setTimeout(() => {
        hideSidebarDrawer();
      }, hideSec * 1000);
    }

    function openSidebarDrawer() {
      if (!currentUser) return;
      // qa38: لا قائمة فوق نافذة منبثقة مفتوحة (اختيار طابعة وغيرها)
      if (document.querySelector('.modal-backdrop.open, .r23-pop.open')) return;
      const sidebar = document.getElementById('fixedSidebar');
      if (!sidebar) return;
      sidebar.classList.add('visible');
      sidebar.scrollTop = 0;
      SoundFX.view();
      startSidebarAutoHideTimer();
    }

    function toggleSidebarDrawer() {
      if (!currentUser) {
        SoundFX.warn();
        showToast(t('toastLoginFirstForMenus'));
        return;
      }
      const sidebar = document.getElementById('fixedSidebar');
      if (!sidebar) return;
      if (sidebar.classList.contains('visible')) {
        hideSidebarDrawer();
      } else {
        openSidebarDrawer();
      }
    }

    function changeMenuAutoHideDuration(val) {
      if (!requirePerm('settings.menuHide')) return;
      const prefs = getActiveUserPrefs();
      prefs.menuHideSec = parseInt(val, 10);
      saveAllToLocalStorage();
      const sidebar = document.getElementById('fixedSidebar');
      if (sidebar && sidebar.classList.contains('visible')) {
        startSidebarAutoHideTimer();
      } else {
        updateSidebarCountdownLabel();
      }
      SoundFX.save();
      showToast(t('toastMenuDurationSaved'));
    }

    // Enter شامل (مثل تطبيق المواعيد): انتقال للخلية التالية ثم للزر التالي
    // دون تنفيذ الأزرار أثناء التنقل، وShift+Enter للخلف. الحقول ذات
    // معالج Enter خاص (كمية/وحدة/بحث قائمة) تبقى على معالجها، وEnter في
    // آخر خلية نموذج إضافة/حفظ يضغط زر الحفظ/الإضافة (enter-submit أو زر
    // النافذة)، ونافذة التأكيد تُفعّل الخيار الآمن المركّز، والباركود
    // يُعالج عند الكتابة (oninput) قبل أن ينقل Enter للخلية التالية.
    function enterNavFocusables(container) {
      return Array.from(container.querySelectorAll(
        'input:not([type="hidden"]):not([type="file"]), select, textarea, button, [tabindex]'))
        .filter(el => !el.disabled && el.tabIndex >= 0 &&
          (el.offsetParent !== null || getComputedStyle(el).position === 'fixed') &&
          getComputedStyle(el).visibility !== 'hidden');
    }
    function enterNavMove(target, dir) {
      const container = target.closest('.modal-card, .screen-card, section, form') || document.body;
      const list = enterNavFocusables(container);
      const i = list.indexOf(target);
      if (i < 0) return false;
      let next = list[i + dir];
      if (!next && dir > 0) {
        // آخر عنصر: في نافذة نموذج اضغط زر الحفظ/الإضافة/الموافقة إن وجد
        const modal = target.closest('.modal-card');
        if (modal && target.tagName !== 'BUTTON') {
          const btn = Array.from(modal.querySelectorAll('button')).find(b =>
            !b.disabled && /حفظ|إضافة|موافق|تأكيد/.test(b.textContent || ''));
          if (btn) { btn.click(); return true; }
        }
        next = list[0];
      }
      if (!next && dir < 0) next = list[list.length - 1];
      if (next && next !== target) {
        next.focus();
        if (next.select && (next.tagName === 'INPUT' || next.tagName === 'TEXTAREA')) { try { next.select(); } catch (err) {} }
        return true;
      }
      return false;
    }
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing) return;
      const target = e.target;
      if (!target || !target.tagName) return;
      if (target.tagName === 'TEXTAREA') {
        if (e.ctrlKey || e.metaKey) { e.preventDefault(); enterNavMove(target, e.shiftKey ? -1 : 1); }
        return; // Enter العادي سطر جديد في الملاحظات متعددة الأسطر
      }
      if (target.classList && target.classList.contains('enter-next') && !e.shiftKey) {
        e.preventDefault();
        let nextEl = document.getElementById(target.getAttribute('data-next'));
        // خلية الكمية مخفية في تعريف الأصناف: بعد البيع يعود المؤشر إلى باركود الوحدة
        if (nextEl && /^entryQty/.test(nextEl.id) && nextEl.offsetParent === null) nextEl = document.getElementById(nextEl.id.replace('Qty', 'Barcode'));
        if (nextEl) { nextEl.focus(); if (nextEl.select) nextEl.select(); }
        return;
      }
      if (target.classList && target.classList.contains('enter-submit') && !e.shiftKey) {
        e.preventDefault();
        const fn = target.getAttribute('data-action');
        if (fn && typeof window[fn] === 'function') window[fn]();
        return;
      }
      if (target.hasAttribute && target.hasAttribute('onkeydown')) return; // معالج خاص بالحقل
      if (target.id === 'uiConfirmYes' || target.id === 'uiConfirmNo') return; // تأكيد: الخيار المركّز (الآمن افتراضياً)
      // qa49: Enter على زر مركّز يفعّله (يعالجه معالج الالتقاط) لا ينقل التركيز
      if (target.tagName === 'BUTTON' && !e.shiftKey) return;
      if (!['INPUT', 'SELECT', 'BUTTON'].includes(target.tagName)) return;
      e.preventDefault();
      enterNavMove(target, e.shiftKey ? -1 : 1);
    });
