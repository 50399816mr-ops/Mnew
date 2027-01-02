// الإعدادات: الثيمات والجزء العلوي وأحجام الخلايا
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 7934-8863) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ===== عدد الخانات العشرية + اسم المصمم/التطبيق (إعدادات عامة محفوظة) =====
    const BRANDING_KEY = 'ml_pos_branding_v1';
    const DEFAULT_BRANDING = { designerName: 'Master-Leader', appName: 'Master-Leader', designerFont: 'segoe', appNameFont: 'segoe', designerTextColor: '#facc15', designerBgColor: '#0f172a', appNameTextColor: '#ffffff', appNameBgColor: '#2563eb', placeName: '', placeLogo: '', placeNameSize: 20, placeNameColor: '#ffffff', placeNameBgColor: '#2563eb', topOrder: null, topLayout: null };
    let appBranding = (() => { try { const o = JSON.parse(localStorage.getItem(BRANDING_KEY) || 'null'); return (o && typeof o === 'object') ? { ...DEFAULT_BRANDING, ...o } : { ...DEFAULT_BRANDING }; } catch (e) { return { ...DEFAULT_BRANDING }; } })();
    function saveBranding() { try { localStorage.setItem(BRANDING_KEY, JSON.stringify(appBranding));
      if (window.__durableSave && window.__durableState && window.__durableState.entries) {
        window.__durableSave({ entries: { ...window.__durableState.entries, [BRANDING_KEY]: JSON.stringify(appBranding) } });
      } } catch (e) {} }
    function applyBranding() {
      const b = appBranding, root = document.documentElement.style;
      const designerText = 'مصمم البرنامج: ' + (b.designerName || 'Master-Leader');
      const set = (id, fn) => { const el = document.getElementById(id); if (el) fn(el); };
      set('designerBadgeText', el => el.textContent = designerText);
      set('designerPreviewText', el => el.textContent = designerText);
      set('appNameBadge', el => el.textContent = b.appName || 'Master-Leader');
      set('appNamePreviewBadge', el => el.textContent = b.appName || 'Master-Leader');
      root.setProperty('--designer-text-color', b.designerTextColor || '#facc15');
      root.setProperty('--designer-bg-color', b.designerBgColor || '#0f172a');
      root.setProperty('--appname-text-color', b.appNameTextColor || '#ffffff');
      root.setProperty('--appname-bg-color', b.appNameBgColor || '#2563eb');
      const df = FONT_FAMILIES[b.designerFont] || FONT_FAMILIES.segoe;
      const af = FONT_FAMILIES[b.appNameFont] || FONT_FAMILIES.segoe;
      ['designerBadge', 'designerPreviewBadge'].forEach(id => set(id, el => el.style.fontFamily = df));
      ['appNameBadge', 'appNamePreviewBadge'].forEach(id => set(id, el => el.style.fontFamily = af));
      const placeSize = Math.min(48, Math.max(12, parseInt(b.placeNameSize, 10) || 20));
      const placeStyle = el => { el.style.fontSize = placeSize + 'px'; el.style.setProperty('--place-size', placeSize + 'px'); el.style.color = b.placeNameColor || '#ffffff'; el.style.background = b.placeNameBgColor || '#2563eb'; };
      set('placeName', el => { el.textContent = b.placeName || ''; el.style.display = b.placeName ? '' : 'none'; placeStyle(el); });
      set('placeNamePreview', el => { el.textContent = b.placeName || 'اسم المكان'; placeStyle(el); });
      set('placeNameSizeRange', el => el.value = placeSize);
      set('placeNameSizeInput', el => el.value = placeSize);
      set('placeNameColorPicker', el => el.value = b.placeNameColor || '#ffffff');
      set('placeNameBgPicker', el => el.value = b.placeNameBgColor || '#2563eb');
      set('placeLogo', el => {
        const okLogo = typeof b.placeLogo === 'string' && /^data:image\//.test(b.placeLogo);
        if (okLogo) el.src = b.placeLogo; else el.removeAttribute('src');
        el.style.display = okLogo ? '' : 'none';
      });
      set('placeNameInput', el => el.value = b.placeName || '');
      set('designerNameInput', el => el.value = b.designerName || '');
      set('appNameInput', el => el.value = b.appName || '');
      set('designerFontSelect', el => el.value = b.designerFont || 'segoe');
      set('appNameFontSelect', el => el.value = b.appNameFont || 'segoe');
      set('pickerDesignerTextColor', el => el.value = b.designerTextColor || '#facc15');
      set('pickerDesignerBgColor2', el => el.value = b.designerBgColor || '#0f172a');
      set('pickerDesignerBgColor', el => el.value = b.designerBgColor || '#0f172a');
      set('pickerAppNameTextColor', el => el.value = b.appNameTextColor || '#ffffff');
      set('pickerAppNameBgColor', el => el.value = b.appNameBgColor || '#2563eb');
      const dp = document.getElementById('decimalPlacesSelect'); if (dp) dp.value = String(decimalPlaces);
      document.title = (b.appName || 'Master-Leader') + ' — نظام إدارة المخازن والمبيعات والموردين';
      applyTopOrder(); refreshTopOrderBtn();
    }

    // ===== الجولة 21: ضبط الجزء العلوي بنسخة مطابقة منه — للمسؤول الافتراضي فقط =====
    const TOP_ITEMS = [
      ['menus','☰ القوائم','menusToggleBtn'], ['designer','👑 المصمم','designerBadge'],
      ['appName','🏷️ العنوان','appNameBadge'], ['logo','🖼️ اللوجو','placeLogo'],
      ['placeName','📍 اسم المكان','placeName'], ['shareChoose','🌐 اختيار الملف المشترك','shareChooseBtn'],
      ['shareOff','⛔ إيقاف المشاركة','shareOffBtn'], ['connection','🟢 متصل ويعمل محلياً','connectionStatus'],
      ['user','👤 اسم المستخدم','currentUserBadge'], ['excel','📁 حالة ملف Excel','excelLinkStatus'],
      ['export','📤 التصدير','exportWrap'], ['import','📥 الاستيراد','importDataBtn']
    ];
    const DEFAULT_TOP_ORDER = TOP_ITEMS.map(x => x[0]);
    // الشكل الافتراضي مقاس من صورة محمد (1080×132 للجزء العلوي): مواضع وأحجام بنسب منه
    const DEFAULT_TOP_LAYOUT = {
      menus:{x:.921,y:.212,w:.071,h:.227}, designer:{x:.738,y:.212,w:.176,h:.227},
      shareChoose:{x:.843,y:.492,w:.150,h:.174}, shareOff:{x:.706,y:.492,w:.130,h:.242},
      connection:{x:.822,y:.788,w:.170,h:.152},
      appName:{x:.532,y:.341,w:.100,h:.265}, logo:{x:.461,y:.189,w:.065,h:.530},
      placeName:{x:.355,y:.341,w:.100,h:.265},
      user:{x:.011,y:.212,w:.148,h:.182}, excel:{x:.011,y:.455,w:.123,h:.182},
      export:{x:.011,y:.682,w:.080,h:.182}, import:{x:.097,y:.682,w:.062,h:.182}
    };
    let topLayoutDraft = null, topLayoutSelected = null, topLayoutHover = null;
    const clamp01 = (v,a,b) => Math.min(b, Math.max(a, v));
    function normalizeTopLayout(layout) {
      if (!layout || typeof layout !== 'object') return null;
      const out = {};
      for (const [key] of TOP_ITEMS) {
        const r = layout[key], d = DEFAULT_TOP_LAYOUT[key];
        if (!r || ![r.x,r.y,r.w,r.h].every(Number.isFinite)) { out[key] = { ...d }; continue; }
        const w = clamp01(r.w, .03, 1), h = clamp01(r.h, .10, 1);
        out[key] = { x: clamp01(r.x, 0, 1 - w), y: clamp01(r.y, 0, 1 - h), w, h };
      }
      return out;
    }
    // بلا ترتيب محفوظ يعمل الشكل الافتراضي من الصورة منذ أول تشغيل
    function getTopLayout() { return normalizeTopLayout(appBranding.topLayout) || JSON.parse(JSON.stringify(DEFAULT_TOP_LAYOUT)); }
    // نفس الدالة ونفس الأنماط للجزء العلوي الحقيقي ولنسخته في نافذة الضبط
    function applyTopLayoutTo(bar, layout, forceVisible) {
      if (!bar) return;
      bar.classList.add('top-free');
      TOP_ITEMS.forEach(([key,,id]) => {
        const el = bar.querySelector('[data-top-key="' + key + '"]') || bar.querySelector('#' + id);
        if (!el) return;
        el.dataset.topKey = key;
        const r = layout[key];
        el.style.setProperty('--top-x', (r.x*100)+'%'); el.style.setProperty('--top-y', (r.y*100)+'%');
        el.style.setProperty('--top-w', (r.w*100)+'%'); el.style.setProperty('--top-h', (r.h*100)+'%');
        el.style.left = el.style.top = el.style.width = el.style.height = '';
        if (forceVisible) el.style.display = 'flex';
      });
    }
    function applyTopLayout() { applyTopLayoutTo(document.querySelector('header.top-brand-bar'), getTopLayout(), false); }
    function applyTopOrder() { applyTopLayout(); }
    function refreshTopOrderBtn() {
      const b = document.getElementById('openTopOrderBtn');
      if (b) b.style.display = isDefaultMaster(currentUser) ? '' : 'none';
    }
    function positionTopHandles(box) {
      box.querySelectorAll('.top-free-handle').forEach(hnd => {
        const r = topLayoutDraft[hnd.dataset.key], side = hnd.dataset.side;
        hnd.classList.toggle('show', topLayoutSelected === hnd.dataset.key || topLayoutHover === hnd.dataset.key);
        if (side === 'e' || side === 'w') {
          hnd.style.left = 'calc(' + ((side === 'e' ? r.x + r.w : r.x)*100) + '% - 5px)';
          hnd.style.top = ((r.y + r.h/4)*100) + '%'; hnd.style.width = '9px'; hnd.style.height = (r.h/2*100) + '%';
        } else {
          hnd.style.top = 'calc(' + ((side === 's' ? r.y + r.h : r.y)*100) + '% - 5px)';
          hnd.style.left = ((r.x + r.w/4)*100) + '%'; hnd.style.height = '9px'; hnd.style.width = (r.w/2*100) + '%';
        }
      });
    }
    function renderTopOrderPreview() {
      const box = document.getElementById('topOrderPreview');
      const bar = document.querySelector('header.top-brand-bar');
      if (!box || !bar || !topLayoutDraft) return;
      const rect = bar.getBoundingClientRect();
      // qa43: اللوحة بنفس شكل الجزء العلوي ونسبه، وتُصغَّر كزووم متناسب
      // لتدخل الشاشة كاملة بلا تمرير أفقي مهما كان عرض النافذة
      const zoom = parseFloat(document.documentElement.style.zoom) || 1;
      const availW = Math.max(280, (window.innerWidth / zoom) - 64);
      const scale = Math.min(1, availW / Math.max(1, rect.width));
      box.style.width = (rect.width * scale) + 'px'; box.style.height = (rect.height * scale) + 'px';
      box.dataset.topScale = String(scale);
      box.innerHTML = '';
      const clone = bar.cloneNode(true);
      clone.removeAttribute('id');
      clone.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      clone.querySelectorAll('[onclick]').forEach(n => n.removeAttribute('onclick'));
      const menu = clone.querySelector('.export-menu'); if (menu) menu.remove();
      const file = clone.querySelector('input[type="file"]'); if (file) file.remove();
      TOP_ITEMS.forEach(([key]) => {
        let el = clone.querySelector('[data-top-key="' + key + '"]');
        if (!el) return;
        if (key === 'logo' && !el.getAttribute('src')) {
          const ph = document.createElement('div');
          ph.className = el.className; ph.dataset.topKey = 'logo'; ph.textContent = '🖼️ اللوجو';
          ph.style.cssText = el.style.cssText + ';background:#1e3a8a;color:#fff;border-radius:14px;font-weight:900;display:flex;align-items:center;justify-content:center;text-align:center;outline:2px dashed rgba(255,255,255,.75);outline-offset:-3px;';
          ph.title = 'عنصر نائب: لا يظهر في البرنامج ما دام اللوجو فارغاً — اسحبه لضبط موضعه';
          el.replaceWith(ph); el = ph;
        }
        if (key === 'placeName' && !el.textContent.trim()) {
          el.textContent = 'اسم المكان';
          el.title = 'عنصر نائب: لا يظهر في البرنامج ما دام اسم المكان فارغاً — اسحبه لضبط موضعه';
          el.style.fontSize = '14px'; el.style.paddingLeft = '4px'; el.style.paddingRight = '4px';
          el.style.outline = '2px dashed rgba(255,255,255,.75)'; el.style.outlineOffset = '-3px';
        }
        if (key === 'user' && !el.textContent.trim()) el.textContent = '👤 المستخدم: —';
        el.classList.toggle('selected', topLayoutSelected === key);
        el.addEventListener('pointerdown', e => startTopFreeDrag(e, key));
        el.addEventListener('pointerover', () => { topLayoutHover = key; positionTopHandles(box); });
      });
      box.appendChild(clone);
      if (scale < 1) {
        clone.style.setProperty('width', rect.width + 'px', 'important');
        clone.style.setProperty('height', rect.height + 'px', 'important');
        clone.style.transform = 'scale(' + scale + ')'; clone.style.transformOrigin = 'top left';
      }
      applyTopLayoutTo(clone, topLayoutDraft, true);
      TOP_ITEMS.forEach(([key]) => ['n','s','e','w'].forEach(side => {
        const hnd = document.createElement('span');
        hnd.className = 'top-free-handle h-' + side; hnd.dataset.side = side; hnd.dataset.key = key;
        hnd.title = 'اسحب لتغيير الحجم';
        hnd.addEventListener('pointerdown', e => startTopFreeDrag(e, key));
        box.appendChild(hnd);
      }));
      positionTopHandles(box);
    }
    function startTopFreeDrag(e, key) {
      if (!requireDefaultMaster()) return;
      e.preventDefault(); e.stopPropagation();
      topLayoutSelected = key;
      const box = document.getElementById('topOrderPreview');
      const clone = box.querySelector('.top-brand-bar');
      const side = e.target.dataset && e.target.dataset.side;
      const rect = box.getBoundingClientRect();
      const start = { px: e.clientX, py: e.clientY, r: { ...topLayoutDraft[key] } };
      clone.querySelectorAll('[data-top-key]').forEach(el => el.classList.toggle('selected', el.dataset.topKey === key));
      positionTopHandles(box);
      const target = e.currentTarget;
      target.setPointerCapture && e.pointerId !== undefined && target.setPointerCapture(e.pointerId);
      const move = ev => {
        const dx = (ev.clientX - start.px) / rect.width, dy = (ev.clientY - start.py) / rect.height;
        let r = { ...start.r };
        if (!side) { r.x += dx; r.y += dy; }
        else if (side === 'e') r.w += dx;
        else if (side === 'w') { r.x += dx; r.w -= dx; }
        else if (side === 's') r.h += dy;
        else if (side === 'n') { r.y += dy; r.h -= dy; }
        r.w = clamp01(r.w, .03, 1); r.h = clamp01(r.h, .10, 1);
        if (side === 'w') r.x = Math.min(r.x, start.r.x + start.r.w - r.w);
        if (side === 'n') r.y = Math.min(r.y, start.r.y + start.r.h - r.h);
        r.x = clamp01(r.x, 0, 1 - r.w); r.y = clamp01(r.y, 0, 1 - r.h);
        topLayoutDraft[key] = r;
        applyTopLayoutTo(clone, topLayoutDraft, true);
        positionTopHandles(box);
      };
      const up = () => {
        target.removeEventListener('pointermove', move);
        target.removeEventListener('pointerup', up);
        target.removeEventListener('pointercancel', up);
      };
      target.addEventListener('pointermove', move);
      target.addEventListener('pointerup', up);
      target.addEventListener('pointercancel', up);
    }
    function openTopOrderModal() {
      if (!requireDefaultMaster()) return;
      topLayoutDraft = getTopLayout();
      topLayoutSelected = null;
      document.getElementById('topOrderModal').classList.add('open');
      SoundFX.view();
      requestAnimationFrame(renderTopOrderPreview);
    }
    function closeTopOrderModal() { document.getElementById('topOrderModal').classList.remove('open'); }
    function resetTopOrderPreview() {
      if (!requireDefaultMaster()) return;
      topLayoutDraft = JSON.parse(JSON.stringify(DEFAULT_TOP_LAYOUT));
      renderTopOrderPreview();
      showToast('↺ هذا هو الشكل الافتراضي كما في الصورة، اضغط حفظ لتطبيقه.');
    }
    function saveTopOrder() {
      if (!requireDefaultMaster()) return;
      appBranding.topLayout = normalizeTopLayout(topLayoutDraft);
      saveBranding(); applyTopLayout(); saveAllToLocalStorage();
      closeTopOrderModal();
      SoundFX.save();
      showToast('✅ تم حفظ مواضع وأحجام الجزء العلوي وتطبيقها كما رأيتها تماماً.');
    }
    window.addEventListener('resize', () => {
      const m = document.getElementById('topOrderModal');
      if (m && m.classList.contains('open')) renderTopOrderPreview();
    });
    function changeBrandingText(field, val) {
      if (!requireDefaultMaster()) { applyBranding(); return; }
      if (!requirePerm(field === 'designerName' ? 'settings.designerName' : 'settings.branding')) { applyBranding(); return; }
      appBranding[field] = String(val == null ? '' : val).trim() || DEFAULT_BRANDING[field] || val;
      if (field === 'designerBgColor') { const prefs = getActiveUserPrefs(); prefs.colors.designerBgColor = appBranding.designerBgColor; }
      saveBranding(); applyBranding(); saveAllToLocalStorage();
      showToast('✅ تم حفظ اسم المصمم/التطبيق وألوانه وخطوطه');
    }
    function refreshMoneyDisplays() {
      document.querySelectorAll('span, td, div').forEach(el => {
        if (el.children.length === 0 && /^0\.0+$/.test((el.textContent || '').trim())) el.textContent = safeMoney(0);
      });
      const ph = document.getElementById('payDueAmount'); if (ph) ph.placeholder = safeMoney(0);
      try { renderStorageTable(); } catch (e) {}
      try { renderSuppliersTable(); } catch (e) {}
      try { renderCurrentInvoiceTable(); } catch (e) {}
      try { renderCurrentReturnTable(); } catch (e) {}
      try { lookupItemForSale(); } catch (e) {}
      try { if (typeof renderReports === 'function' && document.getElementById('reportsScreen').classList.contains('active')) renderReports(); } catch (e) {}
    }
    function changeDecimalPlaces(val) {
      if (!requirePerm('settings.decimals')) return;
      const n = Math.min(4, Math.max(0, parseInt(val, 10) || 0));
      decimalPlaces = n;
      try { localStorage.setItem('ml_pos_decimal_places_v1', String(n)); } catch (e) {}
      refreshMoneyDisplays(); saveAllToLocalStorage();
      showToast('✅ عدد الخانات العشرية الآن ' + n + ' في التطبيق كاملاً — مثال: ' + safeMoney(5));
    }

    function resetUserCustomColors() {
      if (!requirePerm('settings.colors')) return;
      const prefs = getActiveUserPrefs();
      prefs.colors = { ...DEFAULT_COLORS };
      prefs.fontKey = 'segoe';
      applyCustomColorsDOM(prefs.colors, prefs.fontKey);
      renderTableColorPickers();
      saveAllToLocalStorage();
      SoundFX.save();
      showToast('✅ تم استعادة الألوان والخطوط الافتراضية بنجاح');
    }

    // ===== حجم خلايا الوحدات لكل شاشة (تفضيل خاص بكل مستخدم) =====
    const UNIT_SCALE_SCREENS = [
      ['login', 'شاشة الدخول'],
      ['home', 'الشاشة الرئيسية'],
      ['settings', 'شاشة الضبط'],
      ['query', 'شاشة الاستعلام'],
      ['entry', 'شاشة تعريف الأصناف'],
      ['supply', 'شاشة فاتورة التوريد'],
      ['sale', 'شاشة البيع'],
      ['disposal', 'شاشة الإتلاف'],
      ['returns', 'شاشة مرتجعات البيع'],
      ['supRet', 'شاشة مرتجعات الموردين'],
      ['storage', 'شاشة التخزين'],
      ['inventory', 'شاشة الجرد'],
      ['undel', 'شاشة إرجاع الحذف'],
      ['suppliers', 'شاشة الموردين'],
      ['payments', 'شاشة دفع مستحقات الموردين'],
      ['reports', 'شاشة التقارير'],
      ['exchange', 'شاشة تبديل السلع'],
      ['movements', 'شاشة حركات الأصناف'],
      ['edit', 'نافذة تعديل الصنف'],
      ['bulk', 'أزرار «حذف المحدد» (في كل الشاشات)']
    ];
    const UNIT_SCALE_DEFAULT = 75, UNIT_SCALE_MIN = 30, UNIT_SCALE_MAX = 300;

    function getUnitScalePct(k) {
      let v = NaN;
      try { const p = getActiveUserPrefs(); v = parseFloat(p && p.unitScale && p.unitScale[k]); } catch (e) { v = NaN; }
      return (v >= UNIT_SCALE_MIN && v <= UNIT_SCALE_MAX) ? v : UNIT_SCALE_DEFAULT;
    }

    function applyUnitScales() {
      UNIT_SCALE_SCREENS.forEach(([k]) => {
        const pct = getUnitScalePct(k);
        document.documentElement.style.setProperty('--us-' + k, String(pct / 100));
        document.documentElement.style.setProperty('--usf-' + k, String(pct / UNIT_SCALE_DEFAULT));
        document.documentElement.classList.toggle('us-on-' + k, pct !== UNIT_SCALE_DEFAULT);
      });
    }

    function renderUnitScaleControls() {
      const box = document.getElementById('unitScaleBox');
      if (!box) return;
      box.innerHTML = UNIT_SCALE_SCREENS.map(([k, label]) => {
        const v = getUnitScalePct(k);
        return `<div class="unit-scale-row">
          <span class="unit-scale-name">${label}</span>
          <input type="range" id="usRange_${k}" min="${UNIT_SCALE_MIN}" max="${UNIT_SCALE_MAX}" step="1" value="${v}" oninput="setUnitScale('${k}', this.value)" />
          <input type="number" id="usNum_${k}" class="input-green num-input" min="${UNIT_SCALE_MIN}" max="${UNIT_SCALE_MAX}" step="1" value="${v}" onchange="setUnitScale('${k}', this.value)" />
          <span>%</span>
        </div>`;
      }).join('');
    }

    function setUnitScale(k, val) {
      if (!requirePerm('settings.unitScale')) return;
      let n = parseFloat(toEnglishDigits(String(val)));
      if (!isFinite(n)) return;
      n = Math.max(UNIT_SCALE_MIN, Math.min(UNIT_SCALE_MAX, Math.round(n)));
      const prefs = getActiveUserPrefs();
      if (!prefs.unitScale) prefs.unitScale = {};
      prefs.unitScale[k] = n;
      const r = document.getElementById('usRange_' + k), m = document.getElementById('usNum_' + k);
      if (r && String(r.value) !== String(n)) r.value = n;
      if (m && String(m.value) !== String(n)) m.value = n;
      applyUnitScales();
      saveAllToLocalStorage();
    }

    function openUnitScaleModal() {
      if (!requirePerm('settings.unitScale')) return;
      renderUnitScaleControls();
      document.getElementById('unitScaleModal').classList.add('open');
    }

    function closeUnitScaleModal() {
      document.getElementById('unitScaleModal').classList.remove('open');
    }

    function resetUnitScales() {
      if (!requirePerm('settings.unitScale')) return;
      const prefs = getActiveUserPrefs();
      prefs.unitScale = {};
      saveAllToLocalStorage();
      applyUnitScales();
      renderUnitScaleControls();
      showToast('✅ تمت استعادة حجم الخلايا الافتراضي (75%).');
    }


    function applySidebarSize() {
      const prefs = getActiveUserPrefs();
      const w = Math.min(420, Math.max(180, parseInt(prefs.sidebarW, 10) || 240));
      const h = Math.min(100, Math.max(40, parseInt(prefs.sidebarH, 10) || 100));
      document.documentElement.style.setProperty('--sidebar-w', w + 'px');
      document.documentElement.style.setProperty('--sidebar-h', 'calc(' + h + 'dvh - 16px)');
      const wi = document.getElementById('sidebarWidthInput'); if (wi) wi.value = w;
      const hi = document.getElementById('sidebarHeightInput'); if (hi) hi.value = h;
    }
    function changeSidebarSize() {
      const prefs = getActiveUserPrefs();
      prefs.sidebarW = Math.min(420, Math.max(180, parseInt(document.getElementById('sidebarWidthInput').value, 10) || 240));
      prefs.sidebarH = Math.min(100, Math.max(40, parseInt(document.getElementById('sidebarHeightInput').value, 10) || 100));
      applySidebarSize(); saveAllToLocalStorage();
    }
    function applyUserPreferences() {
      const prefs = getActiveUserPrefs();
      document.getElementById('bgSelect').value = prefs.bg || 'bg-aurora';
      document.getElementById('themeSelect').value = prefs.theme || 'dark';
      document.getElementById('langSelect').value = prefs.lang || 'ar';
      document.getElementById('menuHideDurationSelect').value = String(prefs.menuHideSec ?? 5);
      const dfSel = document.getElementById('dateFormatSelect');
      if (dfSel) dfSel.value = prefs.dateFormat || 'DD/MM/YYYY';
      applyUnitScales();
      renderUnitScaleControls();
      syncAllAppDateDisplays();
      document.getElementById('animatedBg').className = `animated-bg ${prefs.bg || 'bg-aurora'}`;

      const customBgEl = document.getElementById('customImageBg');
      applyBgOpacity(prefs.customBgTransparency);
      if (prefs.customBgImage && String(prefs.customBgImage).length > 900000) prefs.customBgImage = '';
      if (prefs.customBgImage) {
        customBgEl.style.backgroundImage = `url('${prefs.customBgImage}')`;
        customBgEl.style.display = 'block';
        document.body.classList.add('has-custom-bg');
      } else {
        customBgEl.style.backgroundImage = 'none';
        customBgEl.style.display = 'none';
        document.body.classList.remove('has-custom-bg');
      }

      document.body.classList.toggle('light-mode', prefs.theme === 'light');
      applyCustomColorsDOM(prefs.colors, prefs.fontKey || 'segoe');
      applyThemePreset(prefs);
      applyLanguageDOM(prefs.lang || 'ar');
      applySidebarSize();
      applySidebarOrder();
      applyBranding();
      updateSidebarCountdownLabel();
    }

    function changeAnimatedBg(bgClass) {
      if (!requirePerm('settings.background')) return;
      const prefs = getActiveUserPrefs();
      prefs.bg = bgClass;
      prefs.customBgImage = '';
      applyUserPreferences();
      saveAllToLocalStorage();
    }

    function handleDeviceBgUpload(event) {
      if (!requirePerm('settings.deviceBg')) return;
      const file = event.target.files[0];
      event.target.value = '';
      if (!file) return;
      if (!/^image\//.test(file.type || '')) { SoundFX.warn(); showToast('⚠️ اختر ملف صورة صالحاً لخلفية الجهاز.'); return; }
      if (file.size > 12 * 1024 * 1024) { SoundFX.warn(); showToast('⚠️ صورة الخلفية أكبر من 12MB؛ اختر صورة أصغر حتى لا تمتلئ مساحة التخزين.'); return; }
      const reader = new FileReader();
      reader.onload = function (e) {
        const img = new Image();
        img.onload = function () {
          try {
            let maxDim = 1600, quality = 0.82, dataUrl = '';
            for (let attempt = 0; attempt < 6; attempt++) {
              const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
              const canvas = document.createElement('canvas');
              canvas.width = Math.max(1, Math.round(img.width * scale));
              canvas.height = Math.max(1, Math.round(img.height * scale));
              canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
              dataUrl = canvas.toDataURL('image/jpeg', quality);
              if (dataUrl.length <= 700000) break;
              maxDim = Math.round(maxDim * 0.75); quality = Math.max(0.45, quality - 0.12);
            }
            if (!dataUrl || dataUrl.length > 900000) { SoundFX.warn(); showToast('⚠️ تعذّر تصغير صورة الخلفية بما يكفي؛ اختر صورة أصغر.'); return; }
            const prefs = getActiveUserPrefs();
            const oldBg = prefs.customBgImage;
            prefs.customBgImage = dataUrl;
            if (!saveAllToLocalStorage()) { prefs.customBgImage = oldBg; applyUserPreferences(); return; }
            applyUserPreferences();
            SoundFX.save();
            showToast(t('toastBgApplied'));
          } catch (err) { SoundFX.warn(); showToast('⚠️ تعذّرت معالجة صورة الخلفية.'); }
        };
        img.onerror = function () { SoundFX.warn(); showToast('⚠️ ملف الصورة غير صالح.'); };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    }

    // ----- شفافية صورة الخلفية: 0 واضحة، 100 شفافة تماماً -----
    function bgOpacityValue(v) { const n = Math.round(Number(v)); return isFinite(n) ? Math.min(100, Math.max(0, n)) : 0; }
    function applyBgOpacity(v) {
      const n = bgOpacityValue(v);
      const el = document.getElementById('customImageBg'); if (el) el.style.opacity = String((100 - n) / 100);
      const r = document.getElementById('bgOpacityRange'); if (r) r.value = String(n);
      const num = document.getElementById('bgOpacityNum'); if (num) num.value = String(n);
    }
    function changeBgOpacity(v, save) {
      if (!requirePerm('settings.deviceBg')) { applyBgOpacity(getActiveUserPrefs().customBgTransparency); return; }
      applyBgOpacity(v);
      if (save) { getActiveUserPrefs().customBgTransparency = bgOpacityValue(v); saveAllToLocalStorage(); }
    }

    // ----- مظهر رسائل التحذير ومدتها (خاص بالمستخدم) -----
    const TOAST_DEFAULTS = { seconds: 3, position: 'bottom-left', scale: 100, fontSize: 16, color: '#facc15', bg: '#0f172a' };
    function toastStyleSettings() {
      const saved = (typeof getActiveUserPrefs === 'function' && getActiveUserPrefs().toastStyle) || {};
      return Object.assign({}, TOAST_DEFAULTS, saved);
    }
    function applyToastStyle(el, ts) {
      const k = ts.scale / 100;
      const st = el.style;
      st.color = ts.color; st.background = ts.bg; st.borderColor = ts.color;
      st.fontSize = (ts.fontSize * k) + 'px';
      st.padding = (13 * k) + 'px ' + (20 * k) + 'px';
      st.maxWidth = '92vw';
      st.textAlign = 'center';
      const [v, h] = ts.position === 'center' ? ['center', 'center'] : ts.position.split('-');
      st.top = v === 'top' ? '22px' : v === 'center' ? '50%' : 'auto';
      st.bottom = v === 'bottom' ? '22px' : 'auto';
      st.left = h === 'left' ? '22px' : h === 'center' ? '50%' : 'auto';
      st.right = h === 'right' ? '22px' : 'auto';
      st.width = h === 'center' ? 'max-content' : 'auto';
      st.transform = 'translate(' + (h === 'center' ? '-50%' : '0') + ',' + (v === 'center' ? '-50%' : '0') + ')';
    }
    function fillToastForm(ts) {
      [['tsSeconds', ts.seconds], ['tsPosition', ts.position], ['tsScale', ts.scale], ['tsFontSize', ts.fontSize], ['tsColor', ts.color], ['tsBg', ts.bg]]
        .forEach(([id, v]) => { document.getElementById(id).value = String(v); });
    }
    function readToastForm() {
      const num = (id, min, max, d) => { const n = Number(toEnglishDigits(document.getElementById(id).value)); return n > 0 ? Math.min(max, Math.max(min, n)) : d; };
      return {
        seconds: num('tsSeconds', 1, 60, TOAST_DEFAULTS.seconds),
        position: document.getElementById('tsPosition').value || TOAST_DEFAULTS.position,
        scale: num('tsScale', 60, 250, TOAST_DEFAULTS.scale),
        fontSize: num('tsFontSize', 10, 48, TOAST_DEFAULTS.fontSize),
        color: document.getElementById('tsColor').value,
        bg: document.getElementById('tsBg').value
      };
    }
    function openToastSettingsModal() {
      if (!requirePerm('settings.colors')) return;
      fillToastForm(toastStyleSettings());
      document.getElementById('toastSettingsModal').classList.add('open');
    }
    function closeToastSettingsModal() { document.getElementById('toastSettingsModal').classList.remove('open'); }
    function previewToastSettings() {
      const ts = readToastForm(), el = document.getElementById('toastBox');
      el.textContent = '⚠️ هذه رسالة تحذير للتجربة';
      applyToastStyle(el, ts);
      el.style.display = 'block';
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(() => { el.style.display = 'none'; }, ts.seconds * 1000);
    }
    function saveToastSettings() {
      if (!requirePerm('settings.colors')) return;
      getActiveUserPrefs().toastStyle = readToastForm();
      saveAllToLocalStorage();
      fillToastForm(toastStyleSettings());
      closeToastSettingsModal();
      SoundFX.save();
      showToast('✅ تم حفظ إعدادات رسائل التحذير.');
    }
    function resetToastSettings() {
      if (!requirePerm('settings.colors')) return;
      delete getActiveUserPrefs().toastStyle;
      saveAllToLocalStorage();
      fillToastForm(TOAST_DEFAULTS);
      previewToastSettings();
    }

    function clearDeviceBackground() {
      if (!requirePerm('settings.deviceBg')) return;
      getActiveUserPrefs().customBgImage = '';
      applyUserPreferences();
      saveAllToLocalStorage();
      SoundFX.delete();
      showToast(t('toastBgRemoved'));
    }


    // ===== نظام الثيمات الجاهزة =====
    const THEME_PRESETS = {
      dark:     { label: 'ليلي كلاسيكي', mode: 'dark',  bg:'#0f172a', el:'#1e293b', card:'#162033', text:'#f8fafc', muted:'#94a3b8', border:'#334155', accent:'#38bdf8' },
      light:    { label: 'نهاري كلاسيكي', mode: 'light', bg:'#f1f5f9', el:'#ffffff', card:'#ffffff', text:'#0f172a', muted:'#475569', border:'#cbd5e1', accent:'#0284c7' },
      ocean:    { label: 'المحيط', mode: 'dark',  bg:'#06192e', el:'#0c2a4a', card:'#0a2140', text:'#e6f3ff', muted:'#8fb3d9', border:'#1d4672', accent:'#22d3ee' },
      emerald:  { label: 'الزمرد', mode: 'dark',  bg:'#06201a', el:'#0d3a2f', card:'#0a2e25', text:'#ecfdf5', muted:'#86c9b3', border:'#145a47', accent:'#34d399' },
      royal:    { label: 'الملكي', mode: 'dark',  bg:'#140f2b', el:'#241a4a', card:'#1c1438', text:'#f5f3ff', muted:'#b4a8e0', border:'#3b2f75', accent:'#a78bfa' },
      sunset:   { label: 'الغروب', mode: 'dark',  bg:'#1f0f0a', el:'#3a1d12', card:'#2b1610', text:'#fff7ed', muted:'#e0b49a', border:'#6b3322', accent:'#fb923c' },
      graphite: { label: 'الجرافيت', mode: 'dark', bg:'#111111', el:'#1e1e1e', card:'#181818', text:'#f5f5f5', muted:'#a3a3a3', border:'#3a3a3a', accent:'#facc15' },
      rose:     { label: 'الوردي', mode: 'light', bg:'#fff1f2', el:'#ffffff', card:'#ffffff', text:'#4c0519', muted:'#9f5b6b', border:'#fecdd3', accent:'#e11d48' },
      sand:     { label: 'الرمل الذهبي', mode: 'light', bg:'#faf6ee', el:'#ffffff', card:'#fffdf8', text:'#2d2417', muted:'#7a6a4f', border:'#e5d8bd', accent:'#b7791f' },
      mint:     { label: 'النعناع', mode: 'light', bg:'#ecfdf5', el:'#ffffff', card:'#ffffff', text:'#064e3b', muted:'#4b8a76', border:'#a7f3d0', accent:'#059669' }
    };
    function renderThemePresetGrid() {
      const grid = document.getElementById('themePresetGrid');
      if (!grid) return;
      const cur = getActiveUserPrefs().themePreset || '';
      grid.innerHTML = Object.entries(THEME_PRESETS).map(([id, t]) =>
        `<button type="button" class="theme-preset-btn ${id === cur ? 'active' : ''}" data-theme-preset="${id}" onclick="changeThemePreset('${id}')"><span class="sw" style="background: linear-gradient(135deg, ${t.bg} 50%, ${t.accent} 50%);"></span>${t.label}</button>`).join('');
    }
    function applyThemePreset(prefs) {
      const root = document.documentElement.style;
      const t = THEME_PRESETS[prefs && prefs.themePreset];
      const keys = ['--bg-overlay','--card-bg','--text-main','--text-muted','--border-color','--color-blue','--title-bg-color','--input-font-color'];
      if (!t) { keys.forEach(k => root.removeProperty(k)); const ab = document.getElementById('animatedBg'); if (ab) ab.style.backgroundImage = ''; renderThemePresetGrid(); return; }
      root.setProperty('--bg-overlay', t.bg + 'd9');
      root.setProperty('--card-bg', t.card + 'e6');
      root.setProperty('--text-main', t.text);
      root.setProperty('--text-muted', t.muted);
      root.setProperty('--border-color', t.border);
      root.setProperty('--color-blue', t.accent);
      root.setProperty('--title-bg-color', t.accent);
      root.setProperty('--input-font-color', t.text);
      const ab = document.getElementById('animatedBg');
      if (ab) ab.style.backgroundImage = `linear-gradient(-45deg, ${t.bg}, ${t.card}, ${t.el}, ${t.accent})`;
      renderThemePresetGrid();
    }
    function changeThemePreset(id) {
      if (!requirePerm('settings.theme')) return;
      const t = THEME_PRESETS[id]; if (!t) return;
      const prefs = getActiveUserPrefs();
      prefs.themePreset = id; prefs.theme = t.mode;
      applyUserPreferences();
      saveAllToLocalStorage();
      showToast('🎨 تم تطبيق ثيم «' + t.label + '» وحفظه لحسابك');
    }

    function changeTheme(mode) {
      if (!requirePerm('settings.theme')) return;
      getActiveUserPrefs().theme = mode;
      getActiveUserPrefs().themePreset = mode === 'light' ? 'light' : 'dark';
      applyUserPreferences();
      saveAllToLocalStorage();
    }

    function changeLanguage(lang) {
      if (!requirePerm('settings.lang')) return;
      getActiveUserPrefs().lang = lang;
      applyLanguageDOM(lang);
      saveAllToLocalStorage();
    }

    const I18N = {
      ar: {
        menusBtnLabel: 'القوائم',
        dateFormatLabel: 'صيغة التاريخ في التطبيق',
        toastDateFormatSaved: '📅 تم حفظ صيغة التاريخ وتطبيقها على التطبيق بنجاح!',
        menuAutoHideLabel: 'مدة اختفاء القائمة الجانبية',
        menuHide3s: '3 ثواني',
        menuHide5s: '5 ثواني (افتراضي)',
        menuHide8s: '8 ثواني',
        menuHide10s: '10 ثواني',
        menuHide15s: '15 ثانية',
        menuHideNever: 'عدم الإخفاء تلقائياً',
        menuAutoHideInLabel: 'تختفي تلقائياً خلال:',
        menuStayOpenLabel: 'تبقى مفتوحة حتى الإغلاق',
        secondsWord: 'ث',
        toastLoginFirstForMenus: '⚠️ يرجى تسجيل الدخول أولاً لفتح القوائم.',
        toastMenuDurationSaved: '⏱️ تم حفظ مدة اختفاء القائمة الجانبية بنجاح!',
        designerBadge: 'مصمم البرنامج: Master-Leader',
        offlineReady: '🟢 جاهز للعمل بدون إنترنت (Offline)',
        onlineReady: '🟢 متصل (يعمل محلياً وبدون إنترنت)',
        offlineActive: '🟠 وضع عدم الاتصال (يعمل بكامل طاقته بدون إنترنت)',
        excelStatusDefault: '📁 ملف الاكسيل: حفظ محلي',
        userBadgeLabel: 'المستخدم', roleAdmin: 'مسؤول', roleUser: 'مستخدم عادي',
        navLogin: 'شاشة الدخول', navHome: 'الشاشة الرئيسية', homeTitle: 'الشاشة الرئيسية', navSettings: 'شاشة الضبط',
        navMain: 'شاشة الاستعلام', navEntry: 'تعريف الأصناف', navSale: 'شاشة البيع',
        navReturns: 'شاشة مرتجعات البيع',
        navStorage: 'شاشة التخزين والتعديل', navSuppliers: 'شاشة الموردين', navReports: 'شاشة التقارير', navExit: 'خروج من البرنامج',
        loginTitle: 'شاشة الدخول',
        loginErrorMsg: '⚠️ خطأ في اسم المستخدم أو الباسوورد! يرجى التأكد وإعادة إدخال بيانات التسجيل.',
        usernameLabel: 'اسم المستخدم', passwordLabel: 'الباسوورد', loginBtn: 'تسجيل الدخول', exitBtn: 'خروج',
        settingsTitle: 'شاشة الضبط', langLabel: 'اللغة',
        optLangAr: 'عربي / انجليزي (عربي)', optLangEn: 'عربي / انجليزي (English)',
        themeLabel: 'الوضع', optThemeDark: 'نهاري / ليلي (ليلي)', optThemeLight: 'نهاري / ليلي (نهاري)',
        fontFamilyLabel: 'نوع الخط في التطبيق',
        bgLabel: 'خلفية الشاشات المتحركة (خاصة بالمستخدم)',
        bgAurora: 'أورورا الملكية (متحركة)', bgSunset: 'الغروب الأرجواني (متحركة)',
        bgEmerald: 'الزمرد الداكن (متحركة)', bgRoyal: 'الفضاء البنفسجي (متحركة)', bgCyber: 'الليزر الأزرق (متحركة)',
        deviceBgLabel: 'اختيار خلفية من الجهاز', chooseDeviceBgBtn: '🖼️ اختيار صورة من الجهاز', clearDeviceBgBtn: 'إزالة الصورة',
        customColorsBtn: 'تخصيص ألوان الخلايا',
        customColorsTitle: '🎨 تخصيص ألوان الخلايا والأزرار والجداول وألوان الخط لكل جزء',
        resetColorsBtn: '↺ استعادة الألوان والخطوط الافتراضية',
        colorCustomColorsTitleLabel: 'لون خط عنوان تخصيص الألوان',
        colorMainTitleBgLabel: 'لون العناوين الرئيسية', colorMainTitleFontLabel: 'لون خط العناوين الرئيسية',
        colorSubTitleBgLabel: 'لون العناوين الفرعية', colorSubTitleFontLabel: 'لون خط العناوين الفرعية',
        colorInputLabel: 'لون خلايا الإدخال', colorInputFontLabel: 'لون خط خلايا الإدخال',
        colorDisplayLabel: 'لون خلايا العرض', colorDisplayFontLabel: 'لون خط خلايا العرض',
        colorButtonLabel: 'لون الأزرار', colorButtonFontLabel: 'لون خط الأزرار',
        colorTableHeaderBgLabel: 'لون عناوين الجداول', colorTableHeaderFontLabel: 'لون خط عناوين الجداول', colorTableBodyBgLabel: 'لون الجداول من الداخل', colorTableBodyFontLabel: 'لون خط الجداول من الداخل',
        colorSaleTableLabel: 'لون جدول البيع', colorSaleFontLabel: 'لون خط جدول البيع',
        colorStorageTableLabel: 'لون جدول التخزين', colorStorageFontLabel: 'لون خط جدول التخزين',
        colorSupplierTableLabel: 'لون جداول الموردين', colorSupplierFontLabel: 'لون خط جداول الموردين',
        colorItemNumFontLabel: 'لون أرقام الأصناف', colorItemNumBgLabel: 'لون خلفية أرقام الأصناف',
        colorDesignerBgLabel: 'لون خلفية المصمم',
        colorInvoiceUnitFontLabel: 'لون خط الوحدة في الفواتير', colorInvoiceNumLabel: 'لون عنوان رقم الفاتورة في سجل البيع',
        notBoundYet: 'الحفظ التلقائي نشط في ذاكرة التطبيق',
        usersBtn: 'المستخدمين', usersModalTitle: 'المستخدمين',
        newUsernameLabel: 'اسم المستخدم الجديد', newPasswordLabel: 'الباسوورد الجديد', addUserBtn: 'إضافة',
        thUser: 'اسم المستخدم', thRole: 'الصلاحية',
        entryTitle: 'تعريف الأصناف',
        entryBarcodeSearchLabel: 'بحث بالباركود (كرتون / باكت / حبة)',
        entryItemNoLabel: 'رقم الصنف',
        entrySupplierCodeLabel: 'رقم المورد',
        entrySupplierNameLabel: 'اسم المورد',
        entryDateLabel: 'تاريخ الإدخال',
        barcodeLabel: 'باركود الصنف', itemNameLabel: 'اسم الصنف', itemNameOnlyLabel: 'اسم الصنف',
        cartonBarcodeLabel: 'باركود الكرتون', cartonCostLabel: 'تكلفة الكرتون', cartonSellLabel: 'بيع الكرتون', cartonFactorLabel: 'شد الكرتون', cartonQtyAddLabel: 'الكمية المضافة (كرتون)',
        packetBarcodeLabel: 'باركود الباكت', packetCostLabel: 'تكلفة الباكت', packetSellLabel: 'بيع الباكت', packetFactorLabel: 'شد الباكت', packetQtyAddLabel: 'الكمية المضافة (باكت)',
        unitBarcodeLabel: 'باركود الحبة', unitCostLabel: 'تكلفة الحبة', unitSellLabel: 'بيع الحبة', unitFactorLabel: 'شد الحبة (1)', unitQtyAddLabel: 'الكمية المضافة (حبة)',
        saveBtn: 'حفظ', clearFieldsBtn: 'تفريغ الحقول', backBtn: 'رجوع',
        saleTitle: 'شاشة البيع', saleQtyLabel: 'الكمية المباعة',
        optUnit: 'حبة', optPacket: 'باكت', optCarton: 'كرتون',
        calculatedQtyPriceLabel: 'مجموع الصنف', unpricedText: 'لم يتم تسعيرها',
        addToInvoiceBtn: 'حفظ (إضافة للفاتورة)', salesLogBtn: '📜 سجل البيع',
        currentInvoiceTitle: '🧾 أصناف الفاتورة الحالية',
        thItemTotal: 'مجموع الصنف', invoiceTotalsLabel: 'إجمالي الفاتورة (مجموع الكميات / مجموع سعر البيع)',
        printInvoiceBtn: '🖨️ طباعة الفاتورة', saveInvoiceBtn: '💾 حفظ الفاتورة',
        thInvoiceNo: 'رقم الفاتورة', thItemsCount: 'عدد الأصناف', thOpen: 'فتح', thPrint: 'طباعة',
        mainTitle: 'شاشة الاستعلام', stockAvailableLabel: 'الكمية المتوفرة بالمخزن:',
        itemSuppliersHistoryLabel: 'أرقام وأسماء الموردين لهذا الصنف على التطبيق:',
        backClearBtn: 'رجوع / مسح البحث',
        storageTitle: 'شاشة التخزين والتعديل',
        lowStockReportBtn: 'تقرير ما قارب على الانتهاء',
        stockLessThanLabel: 'رصيد اقل من',
        totalStorageCostLabel: 'إجمالي تكلفة المخزون:', totalStorageSellLabel: 'إجمالي بيع المخزون:',
        exportExcelBtn: 'تصدير كملف إكسيل', importExcelBtn: 'استيراد من ملف إكسيل',
        searchBarcodeLabel: 'بحث بالباركود', searchNameLabel: 'بحث بالاسم',
        thItemNo: 'رقم الصنف', thBarcodesAll: 'الباركودات (ك/ب/ح)',
        thCartonQty: 'كمية الكرتون', thPacketQty: 'كمية الباكت', thUnitQty: 'كمية الحبة',
        thBarcode: 'باركود الوحدة', thName: 'اسم الصنف', thUnitType: 'الوحدة', thQty: 'رصيد الوحدة',
        thLastIn: 'آخر إدخال', thLastSale: 'آخر بيع',
        thCCost: 'تكلفة الكرتون', thCSell: 'بيع الكرتون', thPCost: 'تكلفة الباكت', thPSell: 'بيع الباكت',
        thUCost: 'تكلفة الحبة', thUSell: 'بيع الحبة', thEdit: 'تعديل', thDelete: 'حذف',
        suppliersTitle: 'شاشة الموردين', addNewSupplierBtn: 'إضافة مورد جديد',
        supplierCodeLabel: 'رقم المورد', supplierNameLabel: 'اسم المورد', supplierPhoneLabel: 'رقم الهاتف',
        addSupplierBtn: 'إضافة مورد', editSupplierTitle: 'تعديل بيانات المورد',
        searchBySupplierCode: 'بحث برقم المورد', searchBySupplierName: 'بحث باسم المورد',
        thSerial: 'مسلسل', thTotalDue: 'مجموع المستحق', thTotalReturns: 'مجموع المرتجع', thTotalPaid: 'مجموع المسدد',
        thRemainingDue: 'الباقي', thLastSupply: 'تاريخ آخر توريد',
        thOpenAccount: 'فتح صفحة الحساب', thEditSupplier: 'تعديل بيانات المورد', thDeleteSupplier: 'حذف المورد',
        grandTotalLabel: 'مجموع الكل', accountPageTitle: 'صفحة الحساب', backToSuppliersBtn: 'رجوع للموردين',
        payDueTitle: 'دفع مستحق', payDateLabel: 'تاريخ الدفع', payAmountLabel: 'مبلغ الدفع', payProofLabel: 'رقم إثبات الدفع',
        supplyInvoicesTodayTitle: 'فواتير التوريد حسب تاريخ اليوم', printFromToBtn: 'طباعة الفواتير من تاريخ الى تاريخ',
        thSupplyInvNo: 'رقم الفاتورة', thTotalCost: 'إجمالي التكلفة', thView: 'عرض',
        salesLogTitle: 'سجل البيع (الفواتير المحفوظة)', fromDateLabel: 'من تاريخ', toDateLabel: 'إلى تاريخ',
        deleteByDateBtn: '🗑️ مسح المحدد بالتاريخ', resetInvoiceCounterBtn: '🔄 تصفير عداد الفواتير',
        thSoldQty: 'الكمية', thUnitPrice: 'سعر البيع', thInvoiceTotal: 'إجمالي الفاتورة', thDate: 'التاريخ',
        dailySalesLabel: 'مبيعات اليوم:', monthlySalesLabel: 'مبيعات الشهر:', yearlySalesLabel: 'مبيعات السنة:',
        modalEditItemTitle: 'تعديل بيانات الصنف كاملاً', modalEditUserTitle: 'تعديل بيانات المستخدم', saveChangesBtn: 'حفظ التعديلات',
        phEnterUser: 'أدخل اسم المستخدم...', phEnterPass: 'أدخل الباسوورد...',
        phNewUser: 'أدخل اسم المستخدم...', phNewPass: 'أدخل الباسوورد...',
        phBarcode: 'امسح أو اكتب الباركود...', phItemName: 'اكتب اسم الصنف...',
        phQueryBarcode: 'استعلام بالباركود الكامل...', phQueryName: 'استعلام بالاسم...',
        phSearchBarcode: 'اكتب الباركود أو %...', phSearchName: 'اكتب اسم الصنف أو %كلمة%...',
        toastLoginError: '⚠️ بيانات الدخول غير صحيحة! أعد المحاولة.',
        toastWelcome: '✅ مرحباً بك',
        toastEntryDenied: '⛔ غير مسموح بعرض شاشة تعريف الأصناف! للمسؤول فقط.',
        confirmExit: 'هل تريد الخروج من البرنامج؟ (تم حفظ جميع البيانات تلقائياً)',
        toastAdminOnly: '⛔ هذه الصلاحية متاحة للمسؤول فقط.',
        toastFillUserPass: '⚠️ يرجى إدخال اسم المستخدم والباسوورد.', toastUserExists: '⚠️ اسم المستخدم موجود مسبقاً!',
        toastUserAdded: '✅ تم إضافة المستخدم بنجاح', toastUserUpdated: '✅ تم تعديل بيانات المستخدم بنجاح!',
        toastUserDeleted: '🗑️ تم مسح المستخدم.', confirmDeleteUser: 'هل تريد حذف حساب المستخدم',
        toastBgApplied: '🖼️ تم تطبيق خلفية الجهاز على حسابك بنجاح!',
        toastBgRemoved: 'تمت إزالة صورة الخلفية والعودة للخلفية المتحركة.',
        toastFontApplied: '🔤 تم تطبيق نوع الخط بنجاح!',
        toastItemSavedNew: '✅ تم حفظ بيانات الصنف ووحداته بنجاح!',
        toastItemUpdatedAuto: '✅ تم تحديث بيانات الصنف والتخزين فوراً!',
        toastNumbersOnly: '⚠️ تحذير: هذا المكان مخصص للأرقام فقط ولا يقبل الحروف!',
        existingFoundPrefix: 'ℹ️ صنف مسجل مسبقاً رقم ',
        existingFoundSuffix: ' — تم جلب كامل بياناته ووحداته تلقائياً',
        newItemNoticeText: 'ℹ️ هذا الباركود غير مسجل في التخزين — صنف جديد يمكنك إدخال بياناته وحفظه.',
        availableLabel: 'المتوفر'
      },
      en: {
        menusBtnLabel: 'Menus',
        dateFormatLabel: 'Date Format Across App',
        toastDateFormatSaved: '📅 Date format saved and applied across the app!',
        menuAutoHideLabel: 'Sidebar Auto-Hide Duration',
        menuHide3s: '3 Seconds',
        menuHide5s: '5 Seconds (Default)',
        menuHide8s: '8 Seconds',
        menuHide10s: '10 Seconds',
        menuHide15s: '15 Seconds',
        menuHideNever: 'Never Auto-Hide',
        menuAutoHideInLabel: 'Auto-hides in:',
        menuStayOpenLabel: 'Stays open until closed',
        secondsWord: 's',
        toastLoginFirstForMenus: '⚠️ Please sign in first to open the menus.',
        toastMenuDurationSaved: '⏱️ Sidebar auto-hide duration saved!',
        designerBadge: 'Program Designer: Master-Leader',
        offlineReady: '🟢 Ready Offline (No Internet Needed)',
        onlineReady: '🟢 Online (Works Locally & Offline)',
        offlineActive: '🟠 Offline Mode (Full Functionality Active)',
        excelStatusDefault: '📁 Excel File: Local Auto-Save Active',
        userBadgeLabel: 'User', roleAdmin: 'Admin', roleUser: 'Standard User',
        navLogin: 'Login Screen', navHome: 'Home Screen', homeTitle: 'Home Screen', navSettings: 'Settings Screen',
        navMain: 'Inquiry Screen', navEntry: 'Data Entry', navSale: 'Sales Screen',
        navReturns: 'Sale Returns Screen',
        navStorage: 'Storage & Edit', navSuppliers: 'Suppliers Screen', navReports: 'Reports Screen', navExit: 'Exit Program',
        loginTitle: 'Login Screen',
        loginErrorMsg: '⚠️ Invalid username or password! Please check and re-enter credentials.',
        usernameLabel: 'Username', passwordLabel: 'Password', loginBtn: 'Sign In', exitBtn: 'Exit',
        settingsTitle: 'Settings Screen', langLabel: 'Language',
        optLangAr: 'Arabic / English (Arabic)', optLangEn: 'Arabic / English (English)',
        themeLabel: 'Theme Mode', optThemeDark: 'Light / Dark (Dark)', optThemeLight: 'Light / Dark (Light)',
        fontFamilyLabel: 'Application Font Family',
        bgLabel: 'Animated Screen Background (Per User)',
        bgAurora: 'Royal Aurora (Animated)', bgSunset: 'Purple Sunset (Animated)',
        bgEmerald: 'Dark Emerald (Animated)', bgRoyal: 'Violet Space (Animated)', bgCyber: 'Cyber Blue (Animated)',
        deviceBgLabel: 'Choose Background from Device', chooseDeviceBgBtn: '🖼️ Pick Image from Device', clearDeviceBgBtn: 'Remove Image',
        customColorsBtn: 'Customize Cell Colors',
        customColorsTitle: '🎨 Customize Cell, Button & Table Colors + Font Color Per Part',
        resetColorsBtn: '↺ Reset Default Colors & Font',
        colorCustomColorsTitleLabel: 'Custom Colors Title Font Color',
        colorMainTitleBgLabel: 'Main Titles Color', colorMainTitleFontLabel: 'Main Titles Font Color',
        colorSubTitleBgLabel: 'Sub Titles Color', colorSubTitleFontLabel: 'Sub Titles Font Color',
        colorInputLabel: 'Input Cells Color', colorInputFontLabel: 'Input Font Color',
        colorDisplayLabel: 'Display Cells Color', colorDisplayFontLabel: 'Display Font Color',
        colorButtonLabel: 'Buttons Color', colorButtonFontLabel: 'Button Font Color',
        colorTableHeaderBgLabel: 'Table Headers Color', colorTableHeaderFontLabel: 'Table Headers Font Color', colorTableBodyBgLabel: 'Tables Interior Color', colorTableBodyFontLabel: 'Tables Interior Font Color',
        colorSaleTableLabel: 'Sales Table Color', colorSaleFontLabel: 'Sales Table Font Color',
        colorStorageTableLabel: 'Storage Table Color', colorStorageFontLabel: 'Storage Table Font Color',
        colorSupplierTableLabel: 'Suppliers Tables Color', colorSupplierFontLabel: 'Suppliers Tables Font Color',
        colorItemNumFontLabel: 'Item Numbers Font Color', colorItemNumBgLabel: 'Item Numbers Background Color',
        colorDesignerBgLabel: 'Designer Badge Background Color',
        colorInvoiceUnitFontLabel: 'Invoice Unit Font Color', colorInvoiceNumLabel: 'Invoice Number Title Color in Sales Log',
        notBoundYet: 'Auto-save is active in local app storage',
        usersBtn: 'Users', usersModalTitle: 'Users',
        newUsernameLabel: 'New Username', newPasswordLabel: 'New Password', addUserBtn: 'Add',
        thUser: 'Username', thRole: 'Role',
        entryTitle: 'Data Entry Screen',
        entryBarcodeSearchLabel: 'Search by Barcode (Carton / Packet / Unit)',
        entryItemNoLabel: 'Item No.',
        entrySupplierCodeLabel: 'Supplier No.',
        entrySupplierNameLabel: 'Supplier Name',
        entryDateLabel: 'Entry Date',
        barcodeLabel: 'Barcode', itemNameLabel: 'Item Name', itemNameOnlyLabel: 'Item Name',
        cartonBarcodeLabel: 'Carton Barcode', cartonCostLabel: 'Carton Cost', cartonSellLabel: 'Carton Sell', cartonFactorLabel: 'Carton Pack', cartonQtyAddLabel: 'Added Qty (Carton)',
        packetBarcodeLabel: 'Packet Barcode', packetCostLabel: 'Packet Cost', packetSellLabel: 'Packet Sell', packetFactorLabel: 'Packet Pack', packetQtyAddLabel: 'Added Qty (Packet)',
        unitBarcodeLabel: 'Unit Barcode', unitCostLabel: 'Unit Cost', unitSellLabel: 'Unit Sell', unitFactorLabel: 'Unit Pack (1)', unitQtyAddLabel: 'Added Qty (Unit)',
        saveBtn: 'Save', clearFieldsBtn: 'Clear Fields', backBtn: 'Back',
        saleTitle: 'Sales Screen', saleQtyLabel: 'Sold Quantity',
        optUnit: 'Unit', optPacket: 'Packet', optCarton: 'Carton',
        calculatedQtyPriceLabel: 'Item Total', unpricedText: 'Not Priced',
        addToInvoiceBtn: 'Save (Add to Invoice)', salesLogBtn: '📜 Sales Log',
        currentInvoiceTitle: '🧾 Current Invoice Items',
        thItemTotal: 'Item Total', invoiceTotalsLabel: 'Invoice Totals (Total Qty / Total Sell)',
        printInvoiceBtn: '🖨️ Print Invoice', saveInvoiceBtn: '💾 Save Invoice',
        thInvoiceNo: 'Invoice No.', thItemsCount: 'Items', thOpen: 'Open', thPrint: 'Print',
        mainTitle: 'Inquiry Screen', stockAvailableLabel: 'Available Stock:',
        itemSuppliersHistoryLabel: 'Suppliers (Code & Name) for this item:',
        backClearBtn: 'Back / Clear Search',
        storageTitle: 'Storage & Edit Screen',
        lowStockReportBtn: 'Low Stock Report',
        stockLessThanLabel: 'Stock Less Than',
        totalStorageCostLabel: 'Total Stock Cost:', totalStorageSellLabel: 'Total Stock Sell:',
        exportExcelBtn: 'Export to Excel', importExcelBtn: 'Import from Excel',
        searchBarcodeLabel: 'Search by Barcode', searchNameLabel: 'Search by Name',
        thItemNo: 'Item No.', thBarcodesAll: 'Barcodes (C/P/U)',
        thCartonQty: 'Carton Qty', thPacketQty: 'Packet Qty', thUnitQty: 'Unit Qty',
        thBarcode: 'Barcode', thName: 'Item Name', thUnitType: 'Unit', thQty: 'Stock',
        thLastIn: 'Last Entry', thLastSale: 'Last Sale',
        thCCost: 'Carton Cost', thCSell: 'Carton Sell', thPCost: 'Packet Cost', thPSell: 'Packet Sell',
        thUCost: 'Unit Cost', thUSell: 'Unit Sell', thEdit: 'Edit', thDelete: 'Delete',
        suppliersTitle: 'Suppliers Screen', addNewSupplierBtn: 'Add New Supplier',
        supplierCodeLabel: 'Supplier No.', supplierNameLabel: 'Supplier Name', supplierPhoneLabel: 'Phone No.',
        addSupplierBtn: 'Add Supplier', editSupplierTitle: 'Edit Supplier Data',
        searchBySupplierCode: 'Search by Supplier No.', searchBySupplierName: 'Search by Supplier Name',
        thSerial: 'Serial', thTotalDue: 'Total Due', thTotalReturns: 'Total Returns', thTotalPaid: 'Total Paid',
        thRemainingDue: 'Remaining', thLastSupply: 'Last Supply Date',
        thOpenAccount: 'Open Account', thEditSupplier: 'Edit Supplier', thDeleteSupplier: 'Delete Supplier',
        grandTotalLabel: 'Grand Total', accountPageTitle: 'Account Page', backToSuppliersBtn: 'Back to Suppliers',
        payDueTitle: 'Pay Due', payDateLabel: 'Payment Date', payAmountLabel: 'Payment Amount', payProofLabel: 'Payment Proof No.',
        supplyInvoicesTodayTitle: 'Supply Invoices (Today)', printFromToBtn: 'Print Invoices From Date To Date',
        thSupplyInvNo: 'Invoice No.', thTotalCost: 'Total Cost', thView: 'View',
        salesLogTitle: 'Saved Invoices Log', fromDateLabel: 'From Date', toDateLabel: 'To Date',
        deleteByDateBtn: '🗑️ Delete Selected Dates', resetInvoiceCounterBtn: '🔄 Reset Invoice Counter',
        thSoldQty: 'Qty', thUnitPrice: 'Sell Price', thInvoiceTotal: 'Invoice Total', thDate: 'Date',
        dailySalesLabel: 'Today Sales:', monthlySalesLabel: 'Month Sales:', yearlySalesLabel: 'Year Sales:',
        modalEditItemTitle: 'Edit Full Item & Units', modalEditUserTitle: 'Edit User Credentials', saveChangesBtn: 'Save Changes',
        phEnterUser: 'Enter username...', phEnterPass: 'Enter password...',
        phNewUser: 'Enter new username...', phNewPass: 'Enter new password...',
        phBarcode: 'Scan or type barcode...', phItemName: 'Enter item name...',
        phQueryBarcode: 'Query by exact barcode...', phQueryName: 'Query by name...',
        phSearchBarcode: 'Type barcode or %...', phSearchName: 'Type item name or %word%...',
        toastLoginError: '⚠️ Invalid login credentials! Please try again.',
        toastWelcome: '✅ Welcome',
        toastEntryDenied: '⛔ Access denied to Data Entry! Admin only.',
        confirmExit: 'Exit the program? (All data is automatically saved)',
        toastAdminOnly: '⛔ This action is restricted to Admin only.',
        toastFillUserPass: '⚠️ Please enter both username and password.', toastUserExists: '⚠️ Username already exists!',
        toastUserAdded: '✅ User added successfully', toastUserUpdated: '✅ User credentials updated successfully!',
        toastUserDeleted: '🗑️ User deleted.', confirmDeleteUser: 'Are you sure you want to delete user',
        toastBgApplied: '🖼️ Device background applied to your account!',
        toastBgRemoved: 'Custom background removed; restored animated background.',
        toastFontApplied: '🔤 Font family applied successfully!',
        toastItemSavedNew: '✅ Item & all units saved successfully!',
        toastItemUpdatedAuto: '✅ Item & storage refreshed immediately!',
        toastNumbersOnly: '⚠️ Warning: This field accepts numbers only, not letters!',
        existingFoundPrefix: 'ℹ️ Existing item ',
        existingFoundSuffix: ' found — Auto-filled full item & unit data',
        newItemNoticeText: 'ℹ️ This barcode is not in storage — new item ready to enter and save.',
        availableLabel: 'Available'
      }
    };

    function t(key) {
      const lang = getActiveUserPrefs().lang || 'ar';
      return (I18N[lang] && I18N[lang][key]) || I18N.ar[key] || key;
    }

    function applyLanguageDOM(lang) {
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (I18N[lang] && I18N[lang][key]) el.textContent = I18N[lang][key];
      });
      document.querySelectorAll('[data-i18n-ph]').forEach(el => {
        const key = el.getAttribute('data-i18n-ph');
        if (I18N[lang] && I18N[lang][key]) el.placeholder = I18N[lang][key];
      });
      // شارة Excel: آخر حالة مزامنة (بما فيها الفشل) لا تُستبدل بالافتراضي عند تغيير اللغة/الدخول
      const _xlBadge = document.getElementById('excelLinkStatus');
      const _xlName = document.getElementById('boundFileName');
      if (_lastBoundStatus) {
        if (_xlBadge) _xlBadge.textContent = _lastBoundStatus;
        if (_xlName) _xlName.textContent = _lastBoundStatus;
      } else {
        if (_xlBadge && I18N[lang] && I18N[lang].excelStatusDefault) _xlBadge.textContent = I18N[lang].excelStatusDefault;
        if (_xlName && I18N[lang] && I18N[lang].notBoundYet) _xlName.textContent = I18N[lang].notBoundYet;
      }
      if (typeof applyScreenNames === 'function') applyScreenNames();
      updateUserBadgeText();
      updateOnlineIndicator();
      updateNextInvoiceBadge();
      updateReceiptPreviewBadge();
      updateSidebarCountdownLabel();
      renderUsersTable();
      renderStorageTable();
      renderLowStockTable();
      renderSuppliersTable();
      renderCurrentInvoiceTable();
      lookupItemForSale();
    }

    function hideAllSupplierSuggestions() {
      document.querySelectorAll('.supplier-suggest-list').forEach(box => {
        box.style.display = 'none';
      });
    }

    // الانتقال إلى حقل آخر (Tab أو Enter) يغلق قائمة الاقتراح حتى لا تغطي ما تحتها
    document.addEventListener('focusin', function (e) {
      document.querySelectorAll('.supplier-suggest-list').forEach(box => {
        if (!box.parentElement.contains(e.target)) box.style.display = 'none';
      });
    });

    document.addEventListener('click', function (e) {
      if (!e.target.closest('.field-group')) {
        hideAllSupplierSuggestions();
      }
      const sidebar = document.getElementById('fixedSidebar');
      const toggleBtn = document.getElementById('menusToggleBtn');
      if (sidebar && sidebar.classList.contains('visible')) {
        if (!sidebar.contains(e.target) && (!toggleBtn || !toggleBtn.contains(e.target))) {
          hideSidebarDrawer();
        }
      }
    });

    function showSupplierSuggestions(sourceInputId, targetInputId, suggestBoxId, fieldType) {
      const srcInput = document.getElementById(sourceInputId);
      const box = document.getElementById(suggestBoxId);
      if (!srcInput || !box) return;

      const rawVal = toEnglishDigits(srcInput.value).trim();
      const matches = suppliers.filter(s =>
        fieldType === 'code'
          ? advancedWildcardMatch(s.code, rawVal)
          : advancedWildcardMatch(s.name, rawVal)
      );

      if (matches.length === 0) {
        box.style.display = 'none';
        return;
      }

      box.innerHTML = matches.map(s => `
        <div class="supplier-suggest-item" onclick="selectSupplierSuggestion('${sourceInputId}', '${targetInputId}', '${suggestBoxId}', '${encArg(s.code)}', '${encArg(s.name)}', '${fieldType}')">
          <span>${escHtml(fieldType === 'code' ? s.code : s.name)}</span>
          <span style="opacity:0.8; font-size:0.78rem;">${escHtml(fieldType === 'code' ? s.name : s.code)}</span>
        </div>
      `).join('');
      box.style.display = 'block';
    }

    function selectSupplierSuggestion(sourceInputId, targetInputId, suggestBoxId, encCode, encName, fieldType) {
      const code = decodeURIComponent(encCode);
      const name = decodeURIComponent(encName);
      const srcInput = document.getElementById(sourceInputId);
      const tgtInput = document.getElementById(targetInputId);
      const box = document.getElementById(suggestBoxId);

      if (srcInput) srcInput.value = fieldType === 'code' ? code : name;
      if (tgtInput) tgtInput.value = fieldType === 'code' ? name : code;
      if (box) box.style.display = 'none';
    }

    function onSupplierFieldInput(sourceInputId, targetInputId, suggestBoxId, fieldType) {
      const srcInput = document.getElementById(sourceInputId);
      const tgtInput = document.getElementById(targetInputId);
      if (!srcInput) return;

      const val = toEnglishDigits(srcInput.value).trim();
      if (!val) {
        if (tgtInput) tgtInput.value = '';
        showSupplierSuggestions(sourceInputId, targetInputId, suggestBoxId, fieldType);
        return;
      }

      const exactMatch = suppliers.find(s =>
        fieldType === 'code'
          ? s.code.toLowerCase() === val.toLowerCase()
          : s.name.toLowerCase() === val.toLowerCase()
      );

      if (exactMatch && tgtInput) {
        tgtInput.value = fieldType === 'code' ? exactMatch.name : exactMatch.code;
      } else if (!val.includes('%') && !val.includes('*') && tgtInput) {
        const firstMatch = suppliers.find(s =>
          fieldType === 'code'
            ? advancedWildcardMatch(s.code, val)
            : advancedWildcardMatch(s.name, val)
        );
        if (firstMatch && suppliers.filter(s => fieldType === 'code' ? advancedWildcardMatch(s.code, val) : advancedWildcardMatch(s.name, val)).length === 1) {
          tgtInput.value = fieldType === 'code' ? firstMatch.name : firstMatch.code;
        }
      }

      showSupplierSuggestions(sourceInputId, targetInputId, suggestBoxId, fieldType);
    }

    function getNextSerialItemNo() {
      const usedNos = new Set(unitRecords.map(r => parseInt(r.itemNo, 10)).filter(n => !isNaN(n) && n > 0));
      deletedItemNumbers = [...new Set(deletedItemNumbers.map(n => parseInt(n, 10)).filter(n => !isNaN(n) && n > 0 && !usedNos.has(n)))];
      let n = 1;
      while (usedNos.has(n)) n++;
      return n;
    }
