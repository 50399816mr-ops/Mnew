// الشاشة الرئيسية وكروتها
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 7217-7933) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ===== مرحلة 3: الشاشة الرئيسية — أسماء كل الشاشات في شبكة =====
    // كل بند: [مفتاح الاسم، صلاحية عرض الشاشة] والفتح بنفس طريق زر القائمة الجانبية.
    // الشاشة الممنوعة عن المستخدم لا تظهر في الشبكة أصلاً.
    const HOME_TILES = [
      ['settings', 'screen.settings'], ['main', 'screen.main'], ['entry', 'screen.entry'],
      ['supply', 'screen.supply'], ['supRet', 'screen.supRet'], ['sale', 'screen.sale'], ['disposal', 'screen.disposal'],
      ['returns', 'screen.returns'], ['storage', 'screen.storage'], ['inventory', 'screen.inventory'], ['undel', 'screen.undel'], ['suppliers', 'screen.suppliers'],
      ['payments', 'screen.payments'], ['reports', 'screen.reports'], ['exchange', 'screen.exchange'],
      ['movements', 'screen.movements']
    ];
    // ترتيب وكروت الشاشة الرئيسية: تفضيل خاص بالمستخدم من شاشة الضبط.
    // بلا أي تغيير محفوظ يبقى الشكل الحالي تماماً (الحجم 100% والخط والألوان الحالية).
    const HOME_CARD_FONTS = {
      segoe: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
      tahoma: "Tahoma, 'Segoe UI', Geneva, sans-serif",
      cairo: "'Cairo', 'Segoe UI', Tahoma, sans-serif",
      tajawal: "'Tajawal', 'Segoe UI', Tahoma, sans-serif",
      arial: "Arial, Helvetica, sans-serif",
      courier: "'Courier New', Courier, monospace"
    };
    const HOME_CARD_SIZE_MIN = 40, HOME_CARD_SIZE_MAX = 250;
    const HOME_CARD_FONT_MIN = 10, HOME_CARD_FONT_MAX = 48, HOME_CARD_FONT_DEFAULT = 20;
    function homeCardsPrefs(create) {
      const prefs = getActiveUserPrefs();
      let hc = prefs.homeCards;
      if (!hc || typeof hc !== 'object' || Array.isArray(hc)) {
        hc = { order: [], cards: {} };
        if (create) prefs.homeCards = hc;
      }
      if (!Array.isArray(hc.order)) hc.order = [];
      if (!hc.cards || typeof hc.cards !== 'object' || Array.isArray(hc.cards)) hc.cards = {};
      return hc;
    }
    function normalizeHomeCardOrder(order) {
      const keys = HOME_TILES.map(t => t[0]);
      const seen = new Set(); const out = [];
      (Array.isArray(order) ? order : []).forEach(k => {
        if (keys.includes(k) && !seen.has(k)) { seen.add(k); out.push(k); }
      });
      keys.forEach(k => { if (!seen.has(k)) out.push(k); });
      return out;
    }
    function getHomeCardOrder() { return normalizeHomeCardOrder(homeCardsPrefs(false).order); }
    function homeCardCustom(key) {
      const raw = homeCardsPrefs(false).cards[key];
      const c = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
      const hex = v => /^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v) : '';
      const size = parseFloat(c.size), fontSize = parseFloat(c.fontSize);
      return {
        size: (isFinite(size) && size >= HOME_CARD_SIZE_MIN && size <= HOME_CARD_SIZE_MAX) ? Math.round(size) : 100,
        fontKey: HOME_CARD_FONTS[c.fontKey] ? c.fontKey : '',
        fontSize: (isFinite(fontSize) && fontSize >= HOME_CARD_FONT_MIN && fontSize <= HOME_CARD_FONT_MAX) ? Math.round(fontSize) : 0,
        fontColor: hex(c.fontColor), bgColor: hex(c.bgColor)
      };
    }
    function homeTileStyle(key) {
      const c = homeCardCustom(key); const parts = [];
      if (c.size !== 100) parts.push('--home-card-scale:' + (c.size / 100));
      if (c.fontKey) parts.push('font-family:' + HOME_CARD_FONTS[c.fontKey]);
      if (c.fontSize) parts.push('--home-tile-font-size:' + c.fontSize + 'px');
      if (c.fontColor) parts.push('color:' + c.fontColor);
      if (c.bgColor) parts.push('background:' + c.bgColor);
      return { style: parts.join(';'), customFont: !!c.fontSize };
    }
    function renderHomeGrid() {
      const grid = document.getElementById('homeGrid');
      if (!grid) return;
      const permOf = {}; HOME_TILES.forEach(([k, perm]) => { permOf[k] = perm; });
      grid.innerHTML = getHomeCardOrder()
        .filter(key => currentUser && canDo(permOf[key]))
        .map(key => {
          const st = homeTileStyle(key);
          return `<button type="button" class="btn-yellow home-tile${st.customFont ? ' home-tile-custom-font' : ''}" data-home-key="${key}"${st.style ? ` style="${st.style}"` : ''} onclick="openHomeTile('${key}')">${escHtml(screenDisplayName(key))}</button>`;
        })
        .join('');
    }
    let homeCardsActiveKey = null;
    function showHomeCardTab(key) {
      homeCardsActiveKey = key;
      renderHomeCardsList();
    }
    function renderHomeCardsList() {
      const box = document.getElementById('homeCardsList');
      if (!box) return;
      const order = getHomeCardOrder();
      if (!order.includes(homeCardsActiveKey)) homeCardsActiveKey = order[0];
      const colors = { ...DEFAULT_COLORS, ...(getActiveUserPrefs().colors || {}) };
      const hex = (v, d) => /^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v) : d;
      const fontOpts = [['', 'الافتراضي (خط التطبيق)'], ['segoe', "'Segoe UI' (حديث افتراضي)"], ['tahoma', "'Tahoma' (واضح للعربية)"],
        ['cairo', "'Cairo' (كايرو عصري)"], ['tajawal', "'Tajawal' (تجوال أنيق)"], ['arial', "'Arial' (أريال كلاسيكي)"], ['courier', "'Courier New' (أرقام برمجية)"]];
      const tabsHtml = '<div class="home-card-tabs">' + order.map((key, idx) =>
        `<button type="button" class="btn-yellow mini-btn home-card-tab${key === homeCardsActiveKey ? ' active-tab' : ''}" data-home-card-tab="${key}" onclick="showHomeCardTab('${key}')">${idx + 1}. ${escHtml(screenDisplayName(key))}</button>`).join('') + '</div>';
      box.innerHTML = tabsHtml + order.filter(key => key === homeCardsActiveKey).map((key) => {
        const idx = order.indexOf(key);
        const c = homeCardCustom(key);
        const fontSize = c.fontSize || HOME_CARD_FONT_DEFAULT;
        const preview = [
          'width:min(100%,' + c.size + '%)', 'min-height:' + Math.round(46 * c.size / 100) + 'px',
          c.fontKey ? 'font-family:' + HOME_CARD_FONTS[c.fontKey] : '',
          'font-size:' + fontSize + 'px',
          c.fontColor ? 'color:' + c.fontColor : '', c.bgColor ? 'background:' + c.bgColor : ''
        ].filter(Boolean).join(';');
        return `<div class="home-card-row" data-home-card-row="${key}">
          <div>
            <div class="home-card-preview" style="${preview}">${escHtml(screenDisplayName(key))}</div>
            <div style="display:flex; gap:6px; justify-content:center; flex-wrap:wrap;">
              <button type="button" class="btn-yellow mini-btn" data-perm="settings.homeCards" style="width:auto; padding:8px 12px;" ${idx === 0 ? 'disabled' : ''} onclick="moveHomeCard('${key}', -1)" title="رفع">⬆️ رفع</button>
              <button type="button" class="btn-yellow mini-btn" data-perm="settings.homeCards" style="width:auto; padding:8px 12px;" ${idx === order.length - 1 ? 'disabled' : ''} onclick="moveHomeCard('${key}', 1)" title="خفض">⬇️ خفض</button>
              <button type="button" class="btn-yellow mini-btn" data-perm="settings.homeCards" style="width:auto; padding:8px 12px;" onclick="resetHomeCard('${key}')" title="استعادة افتراضي هذا الكارت">↺</button>
            </div>
          </div>
          <div class="home-card-controls">
            <span class="hc-field"><span class="field-label">حجم الكارت</span>
              <input type="range" data-perm="settings.homeCards" data-home-card-size="${key}" min="${HOME_CARD_SIZE_MIN}" max="${HOME_CARD_SIZE_MAX}" step="1" value="${c.size}" oninput="setHomeCardSize('${key}', this.value)" />
              <input type="number" class="input-green num-input" data-perm="settings.homeCards" data-home-card-size-num="${key}" min="${HOME_CARD_SIZE_MIN}" max="${HOME_CARD_SIZE_MAX}" step="1" value="${c.size}" onchange="setHomeCardSize('${key}', this.value)" /><span>%</span></span>
            <span class="hc-field"><span class="field-label">نوع الخط</span>
              <select class="select-faint has-value" data-perm="settings.homeCards" data-home-card-font="${key}" onchange="setHomeCardFont('${key}', this.value)">${fontOpts.map(([v, label]) => `<option value="${v}"${c.fontKey === v ? ' selected' : ''}>${label}</option>`).join('')}</select></span>
            <span class="hc-field"><span class="field-label">حجم الخط</span>
              <input type="range" data-perm="settings.homeCards" data-home-card-fontsize="${key}" min="${HOME_CARD_FONT_MIN}" max="${HOME_CARD_FONT_MAX}" step="1" value="${fontSize}" oninput="setHomeCardFontSize('${key}', this.value)" />
              <input type="number" class="input-green num-input" data-perm="settings.homeCards" data-home-card-fontsize-num="${key}" min="${HOME_CARD_FONT_MIN}" max="${HOME_CARD_FONT_MAX}" step="1" value="${fontSize}" onchange="setHomeCardFontSize('${key}', this.value)" /><span>px</span></span>
            <span class="hc-field"><span class="field-label">لون الخط</span>
              <input type="color" data-perm="settings.homeCards" data-home-card-fontcolor="${key}" value="${c.fontColor || hex(colors.buttonFontColor, '#0f172a')}" onchange="setHomeCardColor('${key}', 'fontColor', this.value)" /></span>
            <span class="hc-field"><span class="field-label">لون خلفية الزر</span>
              <input type="color" data-perm="settings.homeCards" data-home-card-bgcolor="${key}" value="${c.bgColor || hex(colors.buttonColor, '#facc15')}" onchange="setHomeCardColor('${key}', 'bgColor', this.value)" /></span>
          </div>
        </div>`;
      }).join('');
    }
    function homeCardsGuard() {
      if (requirePerm('settings.homeCards')) return true;
      renderHomeCardsList(); // إعادة قيم عناصر التحكم كما هي محفوظة عند المنع
      return false;
    }
    function homeCardsSaved() {
      saveAllToLocalStorage();
      renderHomeCardsList();
      const home = document.getElementById('homeScreen');
      if (home && home.classList.contains('active')) renderHomeGrid();
    }
    function moveHomeCard(key, dir) {
      if (!homeCardsGuard()) return;
      const order = getHomeCardOrder();
      const idx = order.indexOf(key); const swap = idx + dir;
      if (idx < 0 || swap < 0 || swap >= order.length) return;
      const tmp = order[idx]; order[idx] = order[swap]; order[swap] = tmp;
      homeCardsPrefs(true).order = order;
      homeCardsSaved();
      SoundFX.save();
    }
    function setHomeCardField(key, field, value) {
      if (!homeCardsGuard()) return;
      const hc = homeCardsPrefs(true);
      const cur = (hc.cards[key] && typeof hc.cards[key] === 'object' && !Array.isArray(hc.cards[key])) ? hc.cards[key] : {};
      cur[field] = value; hc.cards[key] = cur;
      homeCardsSaved();
    }
    function setHomeCardSize(key, val) {
      if (!homeCardsGuard()) return;
      let n = parseFloat(toEnglishDigits(String(val)));
      if (!isFinite(n)) { renderHomeCardsList(); return; }
      n = Math.max(HOME_CARD_SIZE_MIN, Math.min(HOME_CARD_SIZE_MAX, Math.round(n)));
      setHomeCardField(key, 'size', n);
    }
    function setHomeCardFont(key, fontKey) {
      if (!homeCardsGuard()) return;
      setHomeCardField(key, 'fontKey', HOME_CARD_FONTS[fontKey] ? fontKey : '');
    }
    function setHomeCardFontSize(key, val) {
      if (!homeCardsGuard()) return;
      let n = parseFloat(toEnglishDigits(String(val)));
      if (!isFinite(n)) { renderHomeCardsList(); return; }
      n = Math.max(HOME_CARD_FONT_MIN, Math.min(HOME_CARD_FONT_MAX, Math.round(n)));
      setHomeCardField(key, 'fontSize', n);
    }
    function setHomeCardColor(key, field, val) {
      if (!homeCardsGuard()) return;
      if (field !== 'fontColor' && field !== 'bgColor') return;
      if (!/^#[0-9a-fA-F]{6}$/.test(String(val || ''))) { renderHomeCardsList(); return; }
      setHomeCardField(key, field, String(val));
    }
    function resetHomeCard(key) {
      if (!homeCardsGuard()) return;
      delete homeCardsPrefs(true).cards[key];
      homeCardsSaved();
      SoundFX.save();
    }
    function resetHomeCards() {
      if (!homeCardsGuard()) return;
      delete getActiveUserPrefs().homeCards;
      homeCardsSaved();
      SoundFX.save();
      showToast('↺ تمت استعادة ترتيب الشاشات وكروتها الافتراضية.');
    }
    function openHomeCardsModal() {
      if (!requirePerm('settings.homeCards')) return;
      if (!currentUser) return;
      SoundFX.view();
      renderHomeCardsList();
      document.getElementById('homeCardsModal').classList.add('open');
    }
    function closeHomeCardsModal() {
      document.getElementById('homeCardsModal').classList.remove('open');
    }
    function openHomeTile(key) {
      if (!requirePerm('screen.home')) return;
      if (!requirePerm('home.openScreens')) return;
      const tile = HOME_TILES.find(t => t[0] === key);
      if (!tile || !requirePerm(tile[1])) return;
      if (key === 'settings') navigateTo('settingsScreen');
      else if (key === 'main') r23Inquiry();
      else if (key === 'entry') navigateTo('entryScreen');
      else if (key === 'supply') r23Docs('supply');
      else if (key === 'supRet') r23Docs('supRet');
      else if (key === 'sale') r23Docs('sale');
      else if (key === 'disposal') r23Docs('disposal');
      else if (key === 'returns') r23Docs('saleRet');
      else if (key === 'storage') r23Storage();
      else if (key === 'inventory') r23Inventory();
      else if (key === 'undel') r23Undel();
      else if (key === 'suppliers') navigateTo('suppliersScreen');
      else if (key === 'payments') r23Payments();
      else if (key === 'reports') r23Reports();
      else if (key === 'exchange') r23Docs('exchange');
      else if (key === 'movements') navigateTo('movementsScreen');
    }
    function openHomeScreen() {
      if (!currentUser) { navigateTo('loginScreen'); return; }
      if (!requirePerm('screen.home')) return;
      renderHomeGrid();
      navigateTo('homeScreen');
    }
    // رجوع أي شاشة مفتوحة يخرج إلى الشاشة الرئيسية؛ ومن لا صلاحية له عليها
    // يخرج إلى أول شاشة مصرّحة له حتى لا يعلق ولا تظهر له ممنوعة
    function backToHome() {
      if (!currentUser) { navigateTo('loginScreen'); return; }
      if (canDo('screen.home')) { openHomeScreen(); return; }
      // qa43: شاشة مصرّحة واحدة فقط — زر الرجوع يشرح بدل أن يبدو ميتاً
      const screenKeys = ['screen.main','screen.sale','screen.disposal','screen.settings','screen.returns','screen.storage','screen.inventory',
        'screen.suppliers','screen.movements','screen.entry','screen.reports','screen.exchange',
        'screen.supply','screen.payments','screen.supRet','screen.undel'];
      if (screenKeys.filter(k => canDo(k)).length <= 1) {
        SoundFX.warn();
        showToast('ℹ️ هذه هي الشاشة الوحيدة المصرّحة لك، ولا توجد شاشة رئيسية ترجع إليها. للخروج استخدم زر تسجيل الخروج.');
        return;
      }
      if (typeof window.__openFirstAllowedScreen === 'function') window.__openFirstAllowedScreen();
    }

    function navigateTo(screenId) {
      if (!currentUser && screenId !== 'loginScreen') screenId = 'loginScreen';
      if (SCREEN_PERM[screenId] && !requirePerm(SCREEN_PERM[screenId])) return;

      const activeScreen = document.querySelector('.screen-card.active');
      if (screenId === 'settingsScreen' && activeScreen) previousScreenBeforeSettings = activeScreen.id;

      if (typeof window.mlClearSelections === 'function') window.mlClearSelections();
      document.querySelectorAll('.screen-card').forEach(sec => sec.classList.remove('active'));
      document.getElementById(screenId).classList.add('active');

      hideSidebarDrawer();

      document.querySelectorAll('.sidebar .btn-yellow').forEach(b => b.classList.remove('active-nav'));
      const mapNav = {
        homeScreen: 'navHomeBtn',
        settingsScreen: 'navSettingsBtn',
        mainScreen: 'navMainBtn',
        entryScreen: 'navEntryBtn',
        saleScreen: 'navSaleBtn',
        returnsScreen: 'navReturnsBtn',
        storageScreen: 'navStorageBtn',
        suppliersScreen: 'navSuppliersBtn',
        reportsScreen: 'navReportsBtn',
        exchangeScreen: 'navExchangeBtn',
        movementsScreen: 'navMovementsBtn'
      };
      if (mapNav[screenId]) document.getElementById(mapNav[screenId]).classList.add('active-nav');

      if (screenId === 'homeScreen') renderHomeGrid();
      if (screenId === 'storageScreen') renderStorageTable();
      if (screenId === 'reportsScreen') renderReports();
      if (screenId === 'settingsScreen') renderUsersTable();
      if (screenId === 'entryScreen') { prepareEntryScreen(); const _eb = document.getElementById('entryBarcodeSearch'); if (_eb) _eb.focus(); }
      if (screenId === 'suppliersScreen') {
        ['supSearchCode', 'supSearchName'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
        closeSupplierAccountView();
        renderSuppliersTable();
      }
      if (screenId === 'returnsScreen') {
        updateReturnBadge();
        renderCurrentReturnTable();
        document.getElementById('returnCode').focus();
      }
      if (screenId === 'saleScreen') {
        updateNextInvoiceBadge();
        renderCurrentInvoiceTable();
        document.getElementById('saleBarcode').focus();
      }
      if (screenId === 'exchangeScreen') prepareExchangeScreen();
      if (screenId === 'movementsScreen') { const el = document.getElementById('movBarcode'); if (el) el.focus(); }
    }

    function goBackFromSettings() {
      // مرحلة 3: رجوع الضبط كرجوع كل الشاشات — إلى الشاشة الرئيسية
      backToHome();
    }

    function logoutToLogin() {
      SoundFX.logout();
      currentUser = null;
      // qa38: لا يبقى محتوى آخر شاشة (بيانات) مخفياً في الصفحة بعد الخروج
      window.__r23ScreenPerm = null;
      const r23Root = document.getElementById('r23Root');
      if (r23Root) r23Root.innerHTML = '';
      const r23Pop = document.getElementById('r23Pop');
      if (r23Pop) r23Pop.classList.remove('open');
      document.querySelectorAll('.modal-backdrop.open').forEach(m => m.classList.remove('open'));
      const pv = document.getElementById('printPreviewBox');
      if (pv) pv.innerHTML = '';
      const hg = document.getElementById('homeGrid');
      if (hg) hg.innerHTML = '';
      try { window.draft = null; } catch (e) {}
      applyScreenNavVisibility();
      applySettingsRoleButtons();
      hideSidebarDrawer();
      applyUserPreferences();
      updateUserBadgeText();
      navigateTo('loginScreen');
      document.getElementById('loginUsername').focus();
    }

    function closeWindowOrTab() {
      SoundFX.logout();
      try {
        window.open('', '_self');
        window.close();
      } catch (e) {}
      setTimeout(() => {
        showToast('ℹ️ إذا لم يُغلق التبويب تلقائياً بسبب حماية المتصفح، يمكنك إغلاقه مباشرة من علامة التبويب (×).');
      }, 150);
    }

    function exitProgram() {
      if (confirm(t('confirmExit'))) {
        saveAllToLocalStorage();
        logoutToLogin();
      }
    }

    function openCustomColorsModal() {
      if (!requirePerm('settings.colors')) return;
      if (!currentUser) return;
      renderTableColorPickers();
      SoundFX.view();
      document.getElementById('customColorsModal').classList.add('open');
    }

    function closeCustomColorsModal() {
      document.getElementById('customColorsModal').classList.remove('open');
    }

    function openUsersModal() {
      if (!currentUser || currentUser.role !== 'admin') { SoundFX.warn(); showToast('⛔ شاشة المستخدمين للمسؤول فقط.'); return; }
      if (!requirePerm('users.open')) return;
      SoundFX.view();
      document.getElementById('usersModalAddSection').style.display = 'block';
      ['newUsername', 'newPassword', 'newUserRole', 'saveUserBtn'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.disabled = false; el.classList.remove('locked-btn'); }
      });
      document.getElementById('newUsername').value = '';
      document.getElementById('newPassword').value = '';
      document.getElementById('newUserRole').value = 'user';
      renderUsersTable();
      document.getElementById('usersModal').classList.add('open');
      document.getElementById('newUsername').focus();
    }

    function closeUsersModal() {
      document.getElementById('usersModal').classList.remove('open');
    }

    function saveNewUser() {
      if (!requirePerm('users.add')) return;
      const newU = toEnglishDigits(document.getElementById('newUsername').value).trim();
      const newP = toEnglishDigits(document.getElementById('newPassword').value).trim();
      const roleVal = (document.getElementById('newUserRole').value === 'admin' && canDo('users.changeRole')) ? 'admin' : 'user';
      if (!newU || !newP) { SoundFX.warn(); showToast(t('toastFillUserPass')); return; }
      if (newP.length < 4) { SoundFX.warn(); showToast('⚠️ الباسوورد يجب ألا يقل عن 4 خانات.'); return; }
      if (users.some(u => u.username.toLowerCase() === newU.toLowerCase())) { SoundFX.warn(); showToast(t('toastUserExists')); return; }
      const newUserRec = { username: newU, role: roleVal };
      if (roleVal === 'admin') {
        // qa43: مسؤول جديد بكل الصلاحيات لا ينشئه إلا من يملكها كلها فعلاً
        const capAdmin = permGrantCapExceeded(newUserRec, allPermsTrue());
        if (capAdmin) { SoundFX.warn(); showToast('⛔ لا يمكنك إنشاء مسؤول بصلاحيات أوسع مما تملكه أنت. ارجع إلى مسؤول النظام.'); return; }
        newUserRec.permissions = allPermsTrue();
      } else if (!isDefaultMaster(currentUser)) {
        // qa43: الجديد يبدأ بصلاحيات صريحة لا تتجاوز منشئه، لا بالافتراضيات الواسعة
        const capped = {};
        Object.keys(PERM_LEGACY_DEFAULT).forEach(k => { capped[k] = !!PERM_LEGACY_DEFAULT[k] && canDo(k); });
        VIEW_PERM_KEYS.forEach(([k]) => { capped[k] = canDo(k); });
        newUserRec.permissions = capped;
      }
      setUserPassword(newUserRec, newP); users.push(newUserRec);
      saveAllToLocalStorage();
      document.getElementById('newUsername').value = '';
      document.getElementById('newPassword').value = '';
      renderUsersTable();
      SoundFX.save();
      showToast(`${t('toastUserAdded')}: ${newU}`);
    }

    function renderUsersTable() {
      const tbody = document.getElementById('usersTableBody');
      if (!tbody) return;
      const admin = isMasterAdmin();
      const visibleUsers = (admin || canDo('users.editOthers') || canDo('users.permissions') || canDo('users.delete'))
        ? users.filter(canSeeUser)
        : (currentUser ? users.filter(u => u.username.toLowerCase() === currentUser.username.toLowerCase()) : []);

      tbody.innerHTML = visibleUsers.map((u) => {
        const isUserAdmin = u.role === 'admin';
        const canEdit = admin || (currentUser && currentUser.username.toLowerCase() === u.username.toLowerCase());
        const canDelete = admin && !(isUserAdmin && users.filter(x => x.role === 'admin').length <= 1);

        return `
          <tr>
            <td>${escHtml(u.username)}</td>
            <td>${isUserAdmin ? t('roleAdmin') : t('roleUser')}</td>
            <td>${canEditAccount(u) ? `<button class="btn-yellow mini-btn" onclick="openEditUserModal('${encArg(u.username)}')">${t('thEdit')}</button>` : '-'}</td>
            <td>${isDefaultMaster(u) ? '-' : `<button class="btn-yellow mini-btn" onclick="deleteUserAccount('${encArg(u.username)}')">${t('thDelete')}</button>`}</td>
          </tr>`;
      }).join('');
    }

    function openEditUserModal(encodedUsername) {
      const username = decodeURIComponent(encodedUsername);
      const u = users.find(x => x.username.toLowerCase() === username.toLowerCase());
      if (!u) return;
      if (!canEditAccount(u)) { denyAccount(); return; }
      const admin = isMasterAdmin();
      const isSelf = currentUser && currentUser.username.toLowerCase() === u.username.toLowerCase();
      if (!admin && !(isSelf ? canDo('settings.editOwnData') : canDo('users.editOthers'))) { showPermDenied(isSelf ? 'settings.editOwnData' : 'users.editOthers'); return; }

      document.getElementById('editUserOriginalName').value = u.username;
      const nameInput = document.getElementById('editUserNewName');
      nameInput.value = u.username;
      nameInput.disabled = false;
      document.getElementById('editUserNewPass').value = '';
      document.getElementById('editUserModal').classList.add('open');
      document.getElementById('editUserNewName').focus();
    }

    function closeEditUserModal() { document.getElementById('editUserModal').classList.remove('open'); }

    function saveEditedUser() {
      const origName = document.getElementById('editUserOriginalName').value;
      const u = users.find(x => x.username.toLowerCase() === origName.toLowerCase());
      if (!u) return;
      if (!canEditAccount(u)) { denyAccount(); return; }

      const admin = isMasterAdmin();
      const isSelf = currentUser && currentUser.username.toLowerCase() === u.username.toLowerCase();
      if (!admin && !(isSelf ? canDo('settings.editOwnData') : canDo('users.editOthers'))) { showPermDenied(isSelf ? 'settings.editOwnData' : 'users.editOthers'); return; }

      const newName = toEnglishDigits(document.getElementById('editUserNewName').value).trim();
      const newPass = toEnglishDigits(document.getElementById('editUserNewPass').value).trim();
      if (!newName) { SoundFX.warn(); showToast(t('toastFillUserPass')); return; }
      if (newPass && newPass.length < 4) { SoundFX.warn(); showToast('⚠️ الباسوورد يجب ألا يقل عن 4 خانات.'); return; }
      if (newName.toLowerCase() !== origName.toLowerCase() && users.some(x => x.username.toLowerCase() === newName.toLowerCase())) {
        SoundFX.warn(); showToast(t('toastUserExists')); return;
      }
      if (isDefaultMaster(u)) u.master = true; // تبقى العلامة بعد تغيير الاسم
      const idx = users.findIndex(x => x.username.toLowerCase() === origName.toLowerCase());
      if (idx === -1) return;
      if (origName.toLowerCase() !== newName.toLowerCase() && userPrefsMap[origName.toLowerCase()]) {
        userPrefsMap[newName.toLowerCase()] = userPrefsMap[origName.toLowerCase()];
        delete userPrefsMap[origName.toLowerCase()];
      }
      users[idx].username = newName;
      if (newPass) setUserPassword(users[idx], newPass); else delete users[idx].password;
      if (isSelf) {
        currentUser = users[idx];
      }
      saveAllToLocalStorage();
      closeEditUserModal();
      renderUsersTable();
      updateUserBadgeText();
      SoundFX.save();
      showToast(t('toastUserUpdated'));
    }

    function deleteUserAccount(encodedUsername) {
      // qa38: الحذف الفردي بصلاحية حذف المستخدمين وحدها؛ صلاحية حذف المحدد
      // الجماعية تعمل فقط داخل عملية حذف محدد فعلية
      if (!(canDo('users.delete') || (window.__bulkCtx && canDo('users.bulkDelete')))) {
        showPermDenied('users.delete'); return;
      }
      const username = decodeURIComponent(encodedUsername);
      const target = users.find(u => u.username.toLowerCase() === username.toLowerCase());
      if (!target) return;
      if (isDefaultMaster(target)) { SoundFX.warn(); showToast('⛔ لا يمكن حذف هذا الحساب.'); return; }
      // qa38: لا حذف للحساب الحالي (جلسته ستبقى كاملة) ولا لمسؤول بيد غير مسؤول
      if (currentUser && currentUser.username.toLowerCase() === target.username.toLowerCase()) {
        SoundFX.warn(); showToast('⛔ لا يمكنك حذف حسابك الحالي أثناء تسجيل دخولك.'); return;
      }
      if (target.role === 'admin' && !(currentUser && currentUser.role === 'admin')) {
        SoundFX.warn(); showToast('⛔ حذف حساب مسؤول لا يكون إلا بيد مسؤول.'); return;
      }
      if (target.role === 'admin' && users.filter(x => x.role === 'admin').length <= 1) {
        SoundFX.warn();
        showToast('⚠️ لا يمكن حذف المسؤول الوحيد في النظام.');
        return;
      }
      if (!confirm(`${t('confirmDeleteUser')} (${username})?`)) return;
      users = users.filter(u => u.username.toLowerCase() !== username.toLowerCase());
      delete userPrefsMap[username.toLowerCase()];
      saveAllToLocalStorage();
      renderUsersTable();
      SoundFX.delete();
      showToast(t('toastUserDeleted'));
    }

    const FONT_FAMILIES = {
      segoe: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
      tahoma: "Tahoma, 'Segoe UI', Geneva, sans-serif",
      cairo: "'Cairo', 'Segoe UI', Tahoma, sans-serif",
      tajawal: "'Tajawal', 'Segoe UI', Tahoma, sans-serif",
      arial: "Arial, Helvetica, sans-serif",
      courier: "'Courier New', Courier, monospace"
    };

    function hexToRgba(hex, alpha) {
      const clean = hex.replace('#', '');
      const bigint = parseInt(clean, 16);
      const r = (bigint >> 16) & 255;
      const g = (bigint >> 8) & 255;
      const b = bigint & 255;
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    // مرحلة 2: كل جدول في البرنامج باسمه — لونه ولون خطه من نافذة تخصيص الألوان.
    // ما لم يغيّره المستخدم لا يُكتب له أي قاعدة، فيبقى الافتراضي كما هو تماماً.
    // صفوف «ملغي» الحمراء مستثناة دائماً حتى تبقى ظاهرة كملغية.
    const TABLE_COLOR_DEFS = [
      ['inqItems', 'جدول أصناف شاشة الاستعلام', 'table[data-tbl="inqItems"] tr'],
      ['inqItemUnits', 'جدول وحدات الصنف في الاستعلام', 'table[data-tbl="inqItemUnits"] tr'],
      ['inqItemBarcodes', 'جدول باركود الصنف في الاستعلام', 'table[data-tbl="inqItemBarcodes"] tr'],
      ['linkedSuppliers', 'جدول الموردين المرتبطين بالصنف', 'table[data-tbl="linkedSuppliers"] tr'],
      ['stItems', 'جدول أصناف شاشة التخزين', 'table[data-tbl="stItems"] tr'],
      ['stItemUnits', 'جدول وحدات الصنف في التخزين', 'table[data-tbl="stItemUnits"] tr'],
      ['editItemUnits', 'جدول وحدات تعديل الصنف', 'table[data-tbl="editItemUnits"] tr'],
      ['entrySupplyLines', 'جدول سطور فاتورة التوريد في تعريف الأصناف', '#supLinesBody > tr'],
      ['docListSale', 'جدول سندات البيع', 'table[data-tbl="docList_sale"] tr'],
      ['docFormSale', 'جدول سطور سند البيع', 'table[data-tbl="docForm_sale"] tr'],
      ['docListDisposal', 'جدول سندات الإتلاف', 'table[data-tbl="docList_disposal"] tr'],
      ['docFormDisposal', 'جدول سطور سند الإتلاف', 'table[data-tbl="docForm_disposal"] tr'],
      ['invReport', 'جدول مجاميع تقرير الجرد', 'table[data-tbl="invReport"] tr'],
      ['invBalances', 'جدول أرصدة شاشة الجرد', 'table[data-tbl="invBalances"] tr'],
      ['undelReport', 'جدول مجاميع شاشة إرجاع الحذف', 'table[data-tbl="undelReport"] tr'],
      ['undelPick', 'جدول نافذة اختيار رقم السند في إرجاع الحذف', 'table[data-tbl="undelPick"] tr'],
      ['docListSupply', 'جدول سندات التوريد', 'table[data-tbl="docList_supply"] tr'],
      ['docFormSupply', 'جدول سطور سند التوريد', 'table[data-tbl="docForm_supply"] tr'],
      ['docListSaleRet', 'جدول سندات مرتجعات البيع', 'table[data-tbl="docList_saleRet"] tr'],
      ['docFormSaleRet', 'جدول سطور سند مرتجع البيع', 'table[data-tbl="docForm_saleRet"] tr'],
      ['docListSupRet', 'جدول سندات مرتجعات الموردين', 'table[data-tbl="docList_supRet"] tr'],
      ['docFormSupRet', 'جدول سطور سند مرتجع المورد', 'table[data-tbl="docForm_supRet"] tr'],
      ['docListExchange', 'جدول سندات تبديل السلع', 'table[data-tbl="docList_exchange"] tr'],
      ['docFormExchange', 'جدول سطور سند تبديل السلع', 'table[data-tbl="docForm_exchange"] tr'],
      ['payList', 'جدول سندات دفع مستحقات الموردين', 'table[data-tbl="payList"] tr'],
      ['repList', 'جدول سندات شاشة التقارير', 'table[data-tbl="repList"] tr'],
      ['suppliersMain', 'جدول الموردين', '#suppliersTableBody > tr'],
      ['supplierPayments', 'جدول مدفوعات حساب المورد', '#supplierPaymentsTableBody > tr'],
      ['supplierInvoices', 'جدول فواتير توريد حساب المورد', '#supplierInvoicesTableBody > tr'],
      ['supList', 'جدول قائمة اختيار الموردين', '#supListBody > tr'],
      ['supPick', 'جدول نافذة اختيار مورد', '#r27SupBody > tr'],
      ['pickItems', 'جدول نافذة اختيار صنف', '#pickBody > tr'],
      ['movements', 'جدول حركات الأصناف', '#movementsResultBody > tr'],
      ['lowStock', 'جدول ما قارب على الانتهاء', '#lowStockTableBody > tr'],
      ['users', 'جدول المستخدمين', '#usersTableBody > tr'],
      ['permUsers', 'جدول الصلاحيات للمستخدمين', '#permissionsUsersTableBody > tr'],
      ['salesLog', 'جدول سجل البيع', '#salesLogTableBody > tr'],
      ['paymentsReport', 'جدول تقرير المدفوعات', '#paymentsReportBody > tr'],
      ['invoiceDetails', 'جدول تفاصيل الفاتورة', '#invoiceDetailsBody > tr'],
      ['returnsReport', 'جدول تقرير مرتجعات البيع', '#returnsReportBody > tr'],
      ['returnDetails', 'جدول تفاصيل مرتجع البيع', '#returnDetailsBody > tr'],
      ['returnEdit', 'جدول تعديل مرتجع البيع', '#returnEditBody > tr'],
      ['currentInvoice', 'جدول أصناف فاتورة البيع الحالية', '#currentInvoiceTableBody > tr'],
      ['currentReturn', 'جدول أصناف مرتجع البيع الحالي', '#currentReturnTableBody > tr'],
      ['currentSupplierReturn', 'جدول أصناف مرتجع المورد الحالي', '#currentSupplierReturnTableBody > tr'],
      ['supplierReturnsReport', 'جدول تقرير مرتجعات الموردين', '#supplierReturnsReportBody > tr'],
      ['supplierReturnDetails', 'جدول تفاصيل مرتجع المورد', '#supplierReturnDetailsBody > tr'],
      ['supplierReturnEdit', 'جدول تعديل مرتجع المورد', '#supplierReturnEditBody > tr'],
      ['currentExchange', 'جدول أصناف سند التبديل الحالي', '#currentExchangeTableBody > tr'],
      ['exchangeReport', 'جدول تقرير سندات تبديل السلع', '#exchangeReportBody > tr'],
      ['exchangeDetails', 'جدول تفاصيل سند التبديل', '#exchangeDetailsBody > tr'],
      ['exchangeEdit', 'جدول تعديل سند التبديل', '#exchangeEditBody > tr'],
      ['storageOld', 'جدول أصناف التخزين والتعديل', '#storageTableBody > tr'],
      ['reportSalesPeriod', 'جدول مبيعات الفترة في التقارير', '#reportSalesPeriodBody > tr'],
      ['reportReturnsPeriod', 'جدول مرتجعات الفترة في التقارير', '#reportReturnsPeriodBody > tr'],
      ['reportPaymentsPeriod', 'جدول مدفوعات الفترة في التقارير', '#reportPaymentsPeriodBody > tr'],
      ['reportSupplierReturnsPeriod', 'جدول مرتجعات الموردين للفترة في التقارير', '#reportSupplierReturnsPeriodBody > tr']
    ];
    function applyPerTableColors(colors) {
      const c = colors || {};
      const hex = v => /^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v) : null;
      let css = '';
      TABLE_COLOR_DEFS.forEach(([key, , sel]) => {
        const bg = hex(c['tbl_' + key + '_bg']);
        const fg = hex(c['tbl_' + key + '_font']);
        if (bg) css += sel + ':not(.doc-cancelled) > td, ' + sel + ' > th { background: ' + bg + ' !important; }\n';
        if (fg) css += sel + ':not(.doc-cancelled) > td, ' + sel + ' > th { color: ' + fg + ' !important; }\n'
          + sel + ':not(.doc-cancelled) > td input, ' + sel + ':not(.doc-cancelled) > td select, '
          + sel + ':not(.doc-cancelled) > td button { color: ' + fg + '; }\n';
      });
      let st = document.getElementById('perTableColorStyle');
      if (!st) { st = document.createElement('style'); st.id = 'perTableColorStyle'; document.head.appendChild(st); }
      st.textContent = css;
    }
    function renderTableColorPickers() {
      const box = document.getElementById('tableColorsBox');
      if (!box) return;
      const prefs = getActiveUserPrefs();
      const c = { ...DEFAULT_COLORS, ...(prefs.colors || {}) };
      const hex = (v, d) => /^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v) : d;
      box.innerHTML = TABLE_COLOR_DEFS.map(([key, name]) => `
        <div class="color-picker-card"><span class="field-label">لون ${escHtml(name)}</span><input type="color" data-tbl-color="tbl_${key}_bg" value="${hex(c['tbl_' + key + '_bg'], hex(c.tableBodyBg, '#ffffff'))}" onchange="updateUserCustomColor('tbl_${key}_bg', this.value)" /></div>
        <div class="color-picker-card"><span class="field-label">لون خط ${escHtml(name)}</span><input type="color" data-tbl-color="tbl_${key}_font" value="${hex(c['tbl_' + key + '_font'], hex(c.tableBodyFont, '#000000'))}" onchange="updateUserCustomColor('tbl_${key}_font', this.value)" /></div>`).join('');
    }
    function applyCustomColorsDOM(colors, fontKey) {
      const c = { ...DEFAULT_COLORS, ...(colors || {}) };
      const root = document.documentElement.style;

      root.setProperty('--color-green', c.inputColor);
      root.setProperty('--color-green-bg', hexToRgba(c.inputColor, 0.16));
      root.setProperty('--input-font-color', c.inputFontColor || '#f8fafc');

      root.setProperty('--color-purple', c.displayColor);
      root.setProperty('--color-purple-border', c.displayColor);
      root.setProperty('--display-font-color', c.displayFontColor || '#ffffff');

      root.setProperty('--color-yellow', c.buttonColor);
      root.setProperty('--btn-font-color', c.buttonFontColor || '#0f172a');

      root.setProperty('--table-header-bg', c.tableHeaderBg || '#7030a0');
      root.setProperty('--table-header-font', c.tableHeaderFont || '#ffffff');
      root.setProperty('--table-body-bg', c.tableBodyBg || '#ffffff');
      root.setProperty('--table-body-font', c.tableBodyFont || '#000000');

      root.setProperty('--sale-table-head', c.saleTableColor);
      root.setProperty('--sale-table-bg', hexToRgba(c.saleTableColor, 0.86));
      root.setProperty('--sale-font-color', c.saleFontColor || '#ffffff');

      root.setProperty('--storage-table-head', c.storageTableColor);
      root.setProperty('--storage-table-bg', hexToRgba(c.storageTableColor, 0.88));
      root.setProperty('--storage-font-color', c.storageFontColor || '#ffffff');

      root.setProperty('--supplier-table-head', c.supplierTableColor || '#0f766e');
      root.setProperty('--supplier-table-bg', hexToRgba(c.supplierTableColor || '#0f766e', 0.86));
      root.setProperty('--supplier-font-color', c.supplierFontColor || '#ffffff');

      root.setProperty('--item-num-font-color', c.itemNumFontColor || '#0f172a');
      root.setProperty('--item-num-bg-color', c.itemNumBgColor || '#facc15');

      root.setProperty('--title-font-color', c.titleFontColor || '#ffffff');
      root.setProperty('--title-bg-color', c.titleBgColor || '#2563eb');
      root.setProperty('--sub-title-font-color', c.subTitleFontColor || '#facc15');
      root.setProperty('--sub-title-bg-color', c.subTitleBgColor || 'rgba(37, 99, 235, 0.22)');
      root.setProperty('--custom-colors-title-color', c.customColorsTitleColor || '#facc15');

      root.setProperty('--designer-bg-color', c.designerBgColor || '#0f172a');
      root.setProperty('--invoice-unit-font-color', c.invoiceUnitFontColor || '#fde047');
      root.setProperty('--invoice-num-color', c.invoiceNumColor || '#fde047');

      root.setProperty('--app-font-family', FONT_FAMILIES[fontKey] || FONT_FAMILIES.segoe);
      applyPerTableColors(c);

      document.getElementById('pickerCustomColorsTitleColor').value = c.customColorsTitleColor || '#facc15';
      document.getElementById('pickerTitleBgColor').value = c.titleBgColor || '#2563eb';
      document.getElementById('pickerTitleFontColor').value = c.titleFontColor || '#ffffff';
      document.getElementById('pickerSubTitleBgColor').value = c.subTitleBgColor && c.subTitleBgColor.startsWith('#') ? c.subTitleBgColor : '#1e3a8a';
      document.getElementById('pickerSubTitleFontColor').value = c.subTitleFontColor || '#facc15';

      document.getElementById('pickerInputColor').value = c.inputColor;
      document.getElementById('pickerInputFontColor').value = c.inputFontColor || '#f8fafc';
      document.getElementById('pickerDisplayColor').value = c.displayColor;
      document.getElementById('pickerDisplayFontColor').value = c.displayFontColor || '#ffffff';
      document.getElementById('pickerButtonColor').value = c.buttonColor;
      document.getElementById('pickerButtonFontColor').value = c.buttonFontColor || '#0f172a';
      document.getElementById('pickerTableHeaderBg').value = c.tableHeaderBg || '#7030a0';
      document.getElementById('pickerTableHeaderFont').value = c.tableHeaderFont || '#ffffff';
      document.getElementById('pickerTableBodyBg').value = c.tableBodyBg || '#ffffff';
      document.getElementById('pickerTableBodyFont').value = c.tableBodyFont || '#000000';
      document.getElementById('pickerSaleTableColor').value = c.saleTableColor;
      document.getElementById('pickerSaleFontColor').value = c.saleFontColor || '#ffffff';
      document.getElementById('pickerStorageTableColor').value = c.storageTableColor;
      document.getElementById('pickerStorageFontColor').value = c.storageFontColor || '#ffffff';
      document.getElementById('pickerSupplierTableColor').value = c.supplierTableColor || '#0f766e';
      document.getElementById('pickerSupplierFontColor').value = c.supplierFontColor || '#ffffff';
      document.getElementById('pickerItemNumFontColor').value = c.itemNumFontColor || '#0f172a';
      document.getElementById('pickerItemNumBgColor').value = c.itemNumBgColor || '#facc15';
      document.getElementById('pickerDesignerBgColor').value = c.designerBgColor || '#0f172a';
      document.getElementById('pickerInvoiceUnitFontColor').value = c.invoiceUnitFontColor || '#fde047';
      document.getElementById('pickerInvoiceNumColor').value = c.invoiceNumColor || '#fde047';
      document.getElementById('fontSelect').value = fontKey || 'segoe';
    }

    function updateUserCustomColor(key, val) {
      if (!requirePerm('settings.colors')) return;
      const prefs = getActiveUserPrefs();
      prefs.colors[key] = val;
      applyCustomColorsDOM(prefs.colors, prefs.fontKey);
      saveAllToLocalStorage();
    }

    function changeFontFamily(fontKey) {
      if (!requirePerm('settings.font')) return;
      const prefs = getActiveUserPrefs();
      prefs.fontKey = fontKey;
      applyCustomColorsDOM(prefs.colors, prefs.fontKey);
      saveAllToLocalStorage();
      SoundFX.save();
      showToast(t('toastFontApplied'));
    }
