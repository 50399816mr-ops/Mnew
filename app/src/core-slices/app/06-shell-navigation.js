// الهيكل: القائمة الجانبية ومسميات الشاشات والتبويبات
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 6098-6364) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ===== ترتيب القائمة الجانبية: يختاره المستخدم من الإعدادات ويُحفظ في تفضيلاته =====
    const DEFAULT_SIDEBAR_ORDER = ['login', 'home', 'settings', 'main', 'entry', 'supply', 'sale', 'disposal', 'returns', 'supRet', 'storage', 'inventory', 'undel', 'suppliers', 'payments', 'reports', 'exchange', 'movements', 'exit'];
    const SIDEBAR_LABELS = {
      login: ['شاشة الدخول', 'Login Screen'], home: ['الشاشة الرئيسية', 'Home Screen'],
      settings: ['شاشة الضبط', 'Settings Screen'],
      main: ['شاشة الاستعلام', 'Inquiry Screen'], entry: ['شاشة تعريف الأصناف', 'Item Definition'],
      sale: ['شاشة البيع', 'Sales Screen'], disposal: ['شاشة الإتلاف', 'Disposal Screen'], returns: ['شاشة مرتجعات البيع', 'Sale Returns Screen'],
      storage: ['شاشة التخزين والتعديل', 'Storage & Edit'], inventory: ['شاشة الجرد', 'Inventory Screen'], undel: ['إرجاع الحذف', 'Restore Deleted'], suppliers: ['شاشة الموردين', 'Suppliers Screen'],
      reports: ['شاشة التقارير', 'Reports Screen'], exit: ['خروج من البرنامج', 'Exit Program']
    , exchange: ['شاشة تبديل السلع', 'Exchange'], movements: ['شاشة حركات الأصناف', 'Item Movements'],
      supply: ['شاشة فاتورة التوريد', 'Supply Invoice Screen'],
      supRet: ['شاشة مرتجعات الموردين', 'Supplier Returns Screen'],
      payments: ['شاشة دفع مستحقات الموردين', 'Supplier Payments Screen'] };
    function normalizeSidebarOrder(order) {
      const seen = new Set();
      const out = [];
      (Array.isArray(order) ? order : []).forEach(k => {
        if (DEFAULT_SIDEBAR_ORDER.includes(k) && !seen.has(k)) { seen.add(k); out.push(k); }
      });
      // qa45: الشاشات الجديدة في ترتيب محفوظ قديم تُدرج بموضعها الافتراضي لا بعد «خروج»
      DEFAULT_SIDEBAR_ORDER.forEach((k, di) => {
        if (seen.has(k)) return;
        let at = out.length;
        for (let j = di - 1; j >= 0; j--) {
          const pi = out.indexOf(DEFAULT_SIDEBAR_ORDER[j]);
          if (pi >= 0) { at = pi + 1; break; }
        }
        out.splice(at, 0, k); seen.add(k);
      });
      // مرحلة 3: ترتيب محفوظ قبل وجود الشاشة الرئيسية — مكانها بعد الدخول
      const hi = out.indexOf('home'), li = out.indexOf('login');
      if (hi > -1 && li > -1 && hi !== li + 1 && !(Array.isArray(order) && order.includes('home'))) {
        out.splice(hi, 1); out.splice(out.indexOf('login') + 1, 0, 'home');
      }
      return out;
    }
    function getSidebarOrder() {
      return normalizeSidebarOrder(getActiveUserPrefs().sidebarOrder);
    }
    function applySidebarOrder() {
      const sidebar = document.getElementById('fixedSidebar');
      if (!sidebar) return;
      getSidebarOrder().forEach(key => {
        const btn = sidebar.querySelector(`[data-nav-key="${key}"]`);
        if (btn) sidebar.appendChild(btn);
      });
    }
    function renderSidebarOrderList() {
      const box = document.getElementById('sidebarOrderList');
      if (!box) return;
      const lang = getActiveUserPrefs().lang === 'en' ? 1 : 0;
      const order = getSidebarOrder();
      box.innerHTML = order.map((key, idx) => `
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px;">
          <div class="display-purple" style="flex:1;">${escHtml(screenDisplayName(key))}</div>
          <button type="button" class="btn-yellow mini-btn" style="width:auto; padding:8px 12px;" ${idx === 0 ? 'disabled' : ''} onclick="moveSidebarItem('${key}', -1)" title="رفع">⬆️ رفع</button>
          <button type="button" class="btn-yellow mini-btn" style="width:auto; padding:8px 12px;" ${idx === order.length - 1 ? 'disabled' : ''} onclick="moveSidebarItem('${key}', 1)" title="خفض">⬇️ خفض</button>
        </div>`).join('');
    }
    function moveSidebarItem(key, dir) {
      if (!requirePerm('settings.sidebarOrder')) return;
      const order = getSidebarOrder();
      const idx = order.indexOf(key);
      const swap = idx + dir;
      if (idx < 0 || swap < 0 || swap >= order.length) return;
      const tmp = order[idx]; order[idx] = order[swap]; order[swap] = tmp;
      getActiveUserPrefs().sidebarOrder = order;
      saveAllToLocalStorage();
      applySidebarOrder();
      renderSidebarOrderList();
      SoundFX.save();
    }
    function resetSidebarOrder() {
      if (!requirePerm('settings.sidebarOrder')) return;
      getActiveUserPrefs().sidebarOrder = DEFAULT_SIDEBAR_ORDER.slice();
      saveAllToLocalStorage();
      applySidebarOrder();
      renderSidebarOrderList();
      SoundFX.save();
      showToast('↺ تمت استعادة ترتيب القائمة الجانبية الافتراضي.');
    }
    function openSidebarOrderModal() {
      if (!requirePerm('settings.sidebarOrder')) return;
      if (!currentUser) return;
      SoundFX.view();
      renderSidebarOrderList();
      document.getElementById('sidebarOrderModal').classList.add('open');
    }
    function closeSidebarOrderModal() {
      document.getElementById('sidebarOrderModal').classList.remove('open');
    }

    // ===== الجولة الثامنة: مسمى الشاشات (قائمة جانبية + عنوان داخلي)، محفوظ لكل مستخدم =====
    const SCREEN_TITLE_PREFIX = { returns: '↩️ ', reports: '📊 ', exchange: '🔄 ', movements: '🧾 ' };
    function getScreenNames() {
      const prefs = getActiveUserPrefs();
      if (!prefs.screenNames || typeof prefs.screenNames !== 'object' || Array.isArray(prefs.screenNames)) prefs.screenNames = {};
      return prefs.screenNames;
    }
    function screenDisplayName(key) {
      let custom = String(getScreenNames()[key] || '').trim();
      if (key === 'entry' && custom === 'شاشة ' + 'الإدخال') { delete getScreenNames()[key]; custom = ''; }
      if (key === 'returns' && (custom === 'شاشة المرتجعات' || custom === 'شاشة مرتجع بيع')) { delete getScreenNames()[key]; custom = ''; }
      if (custom) return custom;
      const lang = getActiveUserPrefs().lang === 'en' ? 1 : 0;
      return (SIDEBAR_LABELS[key] || [key, key])[lang];
    }
    function applyScreenNames() {
      DEFAULT_SIDEBAR_ORDER.forEach(key => {
        const name = screenDisplayName(key);
        const btn = document.querySelector(`#fixedSidebar [data-nav-key="${key}"]`);
        if (btn) btn.textContent = name;
        // qa47: كل العناوين الداخلية (الثابتة والديناميكية التسع) لا أولها فقط
        const custom = String(getScreenNames()[key] || '').trim();
        document.querySelectorAll(`[data-screen-title="${key}"]`).forEach(title => {
          if (title.dataset.fallbackTitle !== undefined)
            title.textContent = custom || title.dataset.fallbackTitle;
          else title.textContent = (SCREEN_TITLE_PREFIX[key] || '') + name;
        });
      });
    }
    function renderScreenNamesList() {
      const box = document.getElementById('screenNamesList');
      if (!box) return;
      const names = getScreenNames();
      box.innerHTML = DEFAULT_SIDEBAR_ORDER.map(key => `
        <div class="screen-name-row">
          <div class="display-purple">${escHtml((SIDEBAR_LABELS[key] || [key])[0])}</div>
          <input type="text" class="input-green" data-screen-name-input="${key}" value="${escHtml(names[key] || '')}"
            placeholder="${escHtml((SIDEBAR_LABELS[key] || [key])[0])}" autocomplete="off"
            onchange="changeScreenName('${key}', this.value)" />
        </div>`).join('');
    }
    function changeScreenName(key, val) {
      if (!requirePerm('settings.screenNames')) return;
      if (!DEFAULT_SIDEBAR_ORDER.includes(key)) return;
      const names = getScreenNames();
      const clean = String(val == null ? '' : val).trim().slice(0, 80);
      if (clean) names[key] = clean; else delete names[key];
      saveAllToLocalStorage();
      applyScreenNames();
      renderSidebarOrderList();
      if (typeof renderHomeGrid === 'function') renderHomeGrid();
      SoundFX.save();
      showToast('✅ تم حفظ مسمى الشاشة في القائمة الجانبية وعنوانها الداخلي.');
    }
    function resetScreenNames() {
      if (!requirePerm('settings.screenNames')) return;
      getActiveUserPrefs().screenNames = {};
      saveAllToLocalStorage();
      applyScreenNames();
      renderScreenNamesList();
      renderSidebarOrderList();
      if (typeof renderHomeGrid === 'function') renderHomeGrid();
      SoundFX.save();
      showToast('↺ تمت استعادة مسميات الشاشات الافتراضية.');
    }
    function openScreenNamesModal() {
      if (!requirePerm('settings.screenNames')) return;
      if (!currentUser) return;
      SoundFX.view();
      renderScreenNamesList();
      document.getElementById('screenNamesModal').classList.add('open');
    }
    function closeScreenNamesModal() {
      document.getElementById('screenNamesModal').classList.remove('open');
    }
    function requireDefaultMaster() {
      if (isDefaultMaster(currentUser)) return true;
      SoundFX.warn(); showToast('⛔ هذا الإعداد للمسؤول الافتراضي فقط.'); return false;
    }
    function changePlaceLogo(input) {
      const file = input.files[0];
      input.value = '';
      if (!file || !requireDefaultMaster()) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const ratio = Math.min(1, 240 / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * ratio));
          c.height = Math.max(1, Math.round(img.height * ratio));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          appBranding.placeLogo = c.toDataURL('image/png');
          saveBranding(); applyBranding(); saveAllToLocalStorage();
          showToast('✅ تم حفظ اللوجو');
        };
        img.onerror = () => showToast('⚠️ تعذّرت قراءة الصورة');
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }
    function changePlaceNameStyle(field, val) {
      if (!requireDefaultMaster()) { applyBranding(); return; }
      if (field === 'placeNameSize') appBranding.placeNameSize = Math.min(48, Math.max(12, parseInt(toEnglishDigits(val), 10) || 20));
      else if (field === 'placeNameColor' || field === 'placeNameBgColor') appBranding[field] = String(val || '');
      else return;
      saveBranding(); applyBranding(); saveAllToLocalStorage();
    }
    function changePlaceName() {
      if (!requireDefaultMaster()) return;
      appBranding.placeName = document.getElementById('placeNameInput').value.trim();
      saveBranding(); applyBranding(); saveAllToLocalStorage();
      showToast('✅ تم حفظ عنوان المكان');
    }
    function removePlaceLogo() {
      if (!requireDefaultMaster()) return;
      appBranding.placeLogo = '';
      saveBranding(); applyBranding(); saveAllToLocalStorage();
    }
    function openBrandingModal() {
      if (!requireDefaultMaster()) return;
      SoundFX.view();
      applyBranding();
      document.getElementById('brandingModal').classList.add('open');
    }
    function closeBrandingModal() {
      document.getElementById('brandingModal').classList.remove('open');
    }
    // ===== الجولة الثامنة: دفع مستحق / فواتير التوريد كنوافذ من أعلى الصفحة =====
    function openPayDueModal() {
      if (!requirePerm('supplier.payOpen')) return;
      if (!activeSupplierAccountId) { SoundFX.warn(); showToast('⚠️ افتح حساب المورد أولاً.'); return; }
      SoundFX.view();
      refreshSupplierAccountView();
      document.getElementById('payDueModal').classList.add('open');
    }
    function closePayDueModal() { document.getElementById('payDueModal').classList.remove('open'); }
    function openSupplyInvoicesModal() {
      if (!requirePerm('supply.open')) return;
      if (!activeSupplierAccountId) { SoundFX.warn(); showToast('⚠️ افتح حساب المورد أولاً.'); return; }
      SoundFX.view();
      refreshSupplierAccountView();
      document.getElementById('supplyInvoicesModal').classList.add('open');
    }
    function closeSupplyInvoicesModal() { document.getElementById('supplyInvoicesModal').classList.remove('open'); }
    // ===== الجولة الثامنة: تبويبات التقارير =====
    function showReportTab(key) {
      if (!requirePerm({sales:'reports.tabSales',payments:'reports.tabPayments',saleReturns:'reports.tabSaleReturns',supplierReturns:'reports.tabSupplierReturns',extra:'reports.tabExtra'}[key])) return;
      document.querySelectorAll('[data-report-tab]').forEach(b =>
        b.classList.toggle('active-tab', b.getAttribute('data-report-tab') === key));
      document.querySelectorAll('[data-report-panel]').forEach(panel =>
        panel.classList.toggle('active-panel', panel.getAttribute('data-report-panel') === key));
    }

    // المسؤول الافتراضي: علامة ثابتة تبقى معه حتى لو غيّر اسمه
    function isDefaultMaster(u) {
      return !!u && (u.master === true || (String(u.username).toLowerCase() === 'master' && !users.some(x => x.master)));
    }
    function canSeeUser(u) { return true; } // المسؤول الافتراضي ظاهر في جدول المستخدمين ومحمي من تعديل/حذف/صلاحيات غيره
    function isOwnAccount(u) { return !!(currentUser && u && currentUser.username.toLowerCase() === u.username.toLowerCase()); }
    // كل مستخدم يعدّل حسابه فقط، والمسؤول الافتراضي يعدّل الجميع
    function canEditAccount(u) {
      if (!u || !canSeeUser(u)) return false;
      if (isOwnAccount(u) || isDefaultMaster(currentUser)) return true;
      // qa45: users.editOthers لها أثر مقيد: تعديل حساب عادي آخر فقط،
      // لا الافتراضي ولا مسؤول بيد غير مسؤول
      if (!canDo('users.editOthers') && !(currentUser && currentUser.role === 'admin')) return false;
      if (isDefaultMaster(u)) return false;
      if (u.role === 'admin' && !(currentUser && currentUser.role === 'admin')) return false;
      return true;
    }
    function denyAccount() { SoundFX.warn(); showToast('⛔ يمكنك تعديل حسابك فقط.'); }
    function isMasterAdmin() {
      return Boolean(currentUser && currentUser.role === 'admin');
    }
