// ملف مولّد — لا تحرّره يدوياً. المصدر: app/src/core-slices/** حسب المجال،
// والتجميع بأداة tools/assemble-renderer.js بترتيب التنفيذ الأصلي نفسه.
import { excelRepository } from './data/excel-repository.js';
import { exposeCore } from './shared/bridge.js';
// الإقلاع والحالة والثوابت المشتركة
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 4385-4588) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // qa38: بذرة الحالة الدائمة (EXE) قبل تحميل أي بيانات — انظر main.js.
    // إن تغيّر أصل الخادم المحلي (منفذ مشغول) أو لم يُفرّغ localStorage قبل
    // قتل مفاجئ، تأتي البيانات والمستخدمون وعلامة عدم المزامنة من ملف
    // userData المكتوب ذرّياً عند كل حفظ، فلا يختفي مستخدم ولا يُحيا حساب أصلي.
    window.__durableState = null;
    window.__durableSave = function (patch) {
      try {
        if (excelRepository.bridge() && excelRepository.bridge().durableSaveSync) {
          const r = excelRepository.bridge().durableSaveSync(patch);
          if (r && r.ok) { window.__durableState = { ...(window.__durableState || {}), ...patch }; return true; }
          console.error('durable save failed', r && r.error);
        }
      } catch (e) { console.error('durable save failed', e); }
      return false;
    };
    (function seedDurableState() {
      const KEYS = ['ml_pos_users_v9','ml_pos_unit_records_v9','ml_pos_custom_units_v1','ml_pos_deleted_item_nos_v9',
        'ml_pos_invoices_v9','ml_pos_invoice_seq_v9','ml_pos_user_prefs_v9','ml_pos_suppliers_v9',
        'ml_pos_supplier_payments_v9','ml_pos_supply_invoices_v9','ml_pos_receipt_seq_v9','ml_pos_returns_v9',
        'ml_pos_return_seq_v9','ml_pos_supply_seq_v9','ml_pos_supplier_returns_v1','ml_pos_supplier_return_seq_v1',
        'ml_pos_exchange_docs_v1','ml_pos_exchange_seq_v1','ml_pos_invoice_design_v1','ml_pos_last_save_v1',
        'ml_pos_branding_v1','ml_pos_decimal_places_v1'];
      try {
        if (!excelRepository.bridge() || !excelRepository.bridge().durableLoadSync) return;
        // qa64: في وضع القاعدة لا بذر لحمولات ضخمة؛ القاعدة مصدر الحقيقة
        const _dbCand = !!(window.electronDb && window.electronDb.bootstrap) &&
          !(function(){try{return sessionStorage.getItem('mlDbFallback')==='1'}catch(e){return false}})();
        const KEYS2 = _dbCand ? KEYS.filter(k=>['ml_pos_users_v9','ml_pos_custom_units_v1','ml_pos_deleted_item_nos_v9','ml_pos_user_prefs_v9','ml_pos_invoice_design_v1','ml_pos_last_save_v1','ml_pos_branding_v1','ml_pos_decimal_places_v1'].includes(k)) : KEYS;
        const d = excelRepository.bridge().durableLoadSync();
        window.__durableState = d || null;
        const localAt = parseInt(localStorage.getItem('ml_pos_last_save_v1') || '', 10) || 0;
        const localHasUsers = !!localStorage.getItem('ml_pos_users_v9');
        if (d && d.entries && (d.savedAt || 0) >= localAt) {
          KEYS2.forEach(k => { if (typeof d.entries[k] === 'string') localStorage.setItem(k, d.entries[k]); });
          if (Object.prototype.hasOwnProperty.call(d, 'unsynced')) {
            if (d.unsynced) localStorage.setItem('ml_unsynced_excel_v1', JSON.stringify(d.unsynced));
            else localStorage.removeItem('ml_unsynced_excel_v1');
          }
        } else if (!d && localHasUsers) {
          // ترقية أولى: انسخ الحالة المحلية الحالية إلى الملف الدائم فوراً
          const entries = {};
          KEYS2.forEach(k => { const v = localStorage.getItem(k); if (v !== null) entries[k] = v; });
          let unsynced = null;
          try { unsynced = JSON.parse(localStorage.getItem('ml_unsynced_excel_v1') || 'null'); } catch (e) {}
          window.__durableSave({ entries, savedAt: localAt || Date.now(), unsynced });
        }
      } catch (e) { console.error('durable seed failed', e); }
    })();
    const SoundFX = (() => {
      let ctx = null;
      function getCtx() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!ctx) ctx = new AudioCtx();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        return ctx;
      }
      function tone(freq, type, duration, delay = 0, gainVal = 0.12) {
        const c = getCtx();
        if (!c) return;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, c.currentTime + delay);
        gain.gain.setValueAtTime(0.001, c.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(gainVal, c.currentTime + delay + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + delay + duration);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(c.currentTime + delay);
        osc.stop(c.currentTime + delay + duration + 0.02);
      }
      return {
        save() { tone(660, 'sine', 0.11, 0, 0.13); tone(880, 'triangle', 0.14, 0.09, 0.13); },
        warn() { tone(240, 'sawtooth', 0.14, 0, 0.12); tone(190, 'sawtooth', 0.16, 0.12, 0.12); },
        delete() { tone(360, 'triangle', 0.11, 0, 0.13); tone(210, 'sine', 0.16, 0.09, 0.13); },
        login() { tone(523.25, 'sine', 0.1, 0, 0.12); tone(659.25, 'sine', 0.1, 0.08, 0.12); tone(783.99, 'triangle', 0.16, 0.16, 0.13); },
        logout() { tone(659.25, 'sine', 0.1, 0, 0.11); tone(440, 'sine', 0.15, 0.09, 0.11); },
        print() { tone(740, 'square', 0.07, 0, 0.07); tone(740, 'square', 0.07, 0.11, 0.07); tone(980, 'triangle', 0.12, 0.22, 0.09); },
        view() { tone(587.33, 'sine', 0.11, 0, 0.1); tone(783.99, 'sine', 0.12, 0.08, 0.1); }
      };
    })();

    function toEnglishDigits(str) {
      if (str === null || str === undefined) return '';
      const arabicIndic = '٠١٢٣٤٥٦٧٨٩';
      const persian = '۰۱۲۳۴۵۶۷۸۹';
      return String(str)
        .replace(/[٠-٩]/g, d => String(arabicIndic.indexOf(d)))
        .replace(/[۰-۹]/g, d => String(persian.indexOf(d)));
    }
    // qa45: تحليل رقم صارم — 12,5 و١٢٫٥ = 12.5، وفواصل آلاف 1,000.5،
    // وأي حروف/لاحقات/صيغة علمية = باطل (null) لا قصّ صامت
    function strictNumValue(v) {
      if (typeof v === 'number') return Number.isFinite(v) ? v : null;
      if (v === null || v === undefined) return null;
      let t = toEnglishDigits(String(v)).trim().replace(/٫/g, '.').replace(/٬/g, '');
      if (!t) return null;
      if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
      else if ((t.match(/,/g) || []).length === 1 && !t.includes('.')) t = t.replace(',', '.');
      if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(t)) return null;
      const n = parseFloat(t);
      return Number.isFinite(n) ? n : null;
    }
    function safeNum(v, fallback) {
      const n = strictNumValue(v);
      return n !== null ? n : (fallback === undefined ? 0 : fallback);
    }
    // عدد الخانات العشرية في التطبيق كاملاً (إعداد في شاشة الضبط، الافتراضي 3)
    let decimalPlaces = (() => { try { const n = parseInt(localStorage.getItem('ml_pos_decimal_places_v1') || '3', 10); return Number.isFinite(n) ? Math.min(4, Math.max(0, n)) : 3; } catch (e) { return 3; } })();
    function moneyDecimals() { return decimalPlaces; }
    function moneyFormatPattern() { return decimalPlaces === 0 ? '0' : '0.' + '0'.repeat(decimalPlaces); }
    function safeMoney(v) { return safeNum(v, 0).toFixed(decimalPlaces); }
    // كل الأسعار/التكاليف/الإجماليات تُعرض 3 خانات عشرية (0.000) في الشاشات والطباعة والتقارير.
    // الحساب الداخلي أدق من العرض: rMoney يقرّب لست خانات فقط لإزالة ضجيج الفاصلة العائمة دون فقد.
    function rMoney(v) { return +safeNum(v, 0).toFixed(6); }
    function money3(v) { return safeMoney(v); }
    // حقل سعر قابل للتحرير: 3 خانات عشرية بالضبط (0.000) ككل الشاشات والطباعة
    function fmtMoneyField(v) {
      const n = parseFloat(v);
      if (!(n > 0)) return '';
      return n.toFixed(decimalPlaces);
    }
    function fmtMarginField(v) {
      const n = parseFloat(v);
      if (!Number.isFinite(n)) return '';
      return String(+n.toFixed(6));
    }
    function safeQty(v) { const n = safeNum(v, 0); return String(+n.toFixed(4)); }
    // ترميز آمن لوسائط onclick: encodeURIComponent وحده يترك ' و( ) دون ترميز
    function encArg(v) {
      return encodeURIComponent(String(v === null || v === undefined ? '' : v))
        .replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/!/g, '%21').replace(/\*/g, '%2A');
    }

    function parseEnFloat(val) {
      const n = strictNumValue(val);
      return n === null ? 0 : n;
    }

    let _lastNumWarnAt = 0;
    document.addEventListener('input', function (e) {
      const el = e.target;
      if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return;
      if (el.classList.contains('num-input') && !el.value) el.dataset.mlLastNum = '';
      if (el.type === 'password' || el.type === 'date' || el.type === 'color' || el.type === 'file') return;

      const converted = toEnglishDigits(el.value).replace(/٫/g, '.').replace(/,/g, '.');
      if (el.classList.contains('num-input')) {
        // qa43: علامة السالب في خلايا الهامش تبقى ظاهرة ليُرفض السالب صراحة
        // بدل قلب ‎-20‎ إلى ‎+20‎ بصمت
        const isMarginField = /MarginPct$/.test(el.id || '');
        const hasInvalidChar = isMarginField ? /[^0-9.\-]/.test(converted) : /[^0-9.]/.test(converted);
        const numericOnly = isMarginField
          ? converted.replace(/[^0-9.\-]/g, '').replace(/(?!^)-/g, '')
          : converted.replace(/[^0-9.]/g, '');
        // لا تغيير صامت: لصق «-5» أو «1e308» لا يتحول إلى 5 أو 1308، بل
        // ترجع القيمة السابقة مع تحذير
        const tooBig = Math.abs(parseFloat(numericOnly)) > 1e9;
        const next = (hasInvalidChar || tooBig) ? (el.dataset.mlLastNum || '') : numericOnly;
        if (el.value !== next) el.value = next;
        el.dataset.mlLastNum = next;
        if (hasInvalidChar || tooBig) {
          const now = Date.now();
          if (now - _lastNumWarnAt > 1200) {
            _lastNumWarnAt = now;
            SoundFX.warn();
            showToast(t('toastNumbersOnly'));
          }
        }
      } else if (el.value !== converted) {
        el.value = converted;
      }
    }, true);

    document.addEventListener('focusin', function (e) {
      const el = e.target;
      if (el && el.classList && el.classList.contains('num-input')) el.dataset.mlLastNum = el.value;
    }, true);

    // إلكترون على ويندوز: بعد نافذة alert/confirm الأصلية يفقد البرنامج لوحة
    // المفاتيح (لا يكتب في الباركود ولا الكمية) حتى يعاد التركيز على النافذة
    (function () {
      ['alert', 'confirm'].forEach(function (n) {
        const orig = window[n];
        window[n] = function (...args) {
          const r = orig.apply(window, args);
          try { window.electronExcel && window.electronExcel.refocus && window.electronExcel.refocus(); } catch (e) {}
          return r;
        };
      });
    })();

    function advancedWildcardMatch(haystack, query) {
      const q = toEnglishDigits(query || '').trim().toLowerCase();
      if (!q) return true;
      const text = toEnglishDigits(haystack || '').toLowerCase();

      if (q.includes('%') || q.includes('*')) {
        const tokens = q.split(/[%*]+/).map(s => s.trim()).filter(Boolean);
        if (tokens.length === 0) return true;
        return tokens.every(tok => text.includes(tok));
      }
      return text.includes(q);
    }

    const STORAGE_KEYS = {
      USERS: 'ml_pos_users_v9',
      UNITS: 'ml_pos_unit_records_v9',
      CUSTOM_UNITS: 'ml_pos_custom_units_v1',
      DELETED_ITEM_NOS: 'ml_pos_deleted_item_nos_v9',
      INVOICES: 'ml_pos_invoices_v9',
      INVOICE_SEQ: 'ml_pos_invoice_seq_v9',
      USER_PREFS: 'ml_pos_user_prefs_v9',
      SUPPLIERS: 'ml_pos_suppliers_v9',
      SUPPLIER_PAYMENTS: 'ml_pos_supplier_payments_v9',
      SUPPLY_INVOICES: 'ml_pos_supply_invoices_v9',
      RECEIPT_SEQ: 'ml_pos_receipt_seq_v9',
      RETURNS: 'ml_pos_returns_v9',
      RETURN_SEQ: 'ml_pos_return_seq_v9',
      SUPPLY_SEQ: 'ml_pos_supply_seq_v9',
      SUPPLIER_RETURNS: 'ml_pos_supplier_returns_v1',
      SUPPLIER_RETURN_SEQ: 'ml_pos_supplier_return_seq_v1',
      EXCHANGE_DOCS: 'ml_pos_exchange_docs_v1',
      EXCHANGE_SEQ: 'ml_pos_exchange_seq_v1',
      DISPOSAL_DOCS: 'ml_pos_disposal_docs_v1',
      DISPOSAL_SEQ: 'ml_pos_disposal_seq_v1',
      INVOICE_DESIGN: 'ml_pos_invoice_design_v1',
      LAST_SAVE: 'ml_pos_last_save_v1'
    };


    // ترقيم سنوي: الرقم المخزن = السنة × 1000000 + المسلسل (فريد عبر السنين)، والمعروض هو المسلسل وحده
    function mlSeq(v) {
      const n = Number(v);
      return (n >= 2000000000 && n < 3000000000) ? n % 1000000 : v;
    }
    function mlNextNo(counter, list, field) {
      const year = new Date().getFullYear();
      const base = year * 1000000;
      const c = Number(counter) || 1;
      if (c >= base) return c;
      // سندات هذه السنة المرقمة بالأسلوب القديم: نكمل بعدها
      let max = 0;
      if (c < 1000000 && list) {
        list.forEach(d => {
          const n = Number(d && d[field]);
          if (n > 0 && n < 1000000 && String(d.date || '').slice(0, 4) === String(year)) max = Math.max(max, n);
        });
      }
      return base + (max ? Math.max(c, max + 1) : 1);
    }
// المخزون: كتالوج الوحدات والباركودات
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 4589-5109) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ============================================================
    //  كتالوج الوحدات (يمكن الاختيار منها في شاشة تعريف الأصناف)
    // ============================================================
    const UNIT_CATALOG = [
      { k: 'unit', ar: 'حبة', en: 'Piece' },
      { k: 'piece', ar: 'قطعة', en: 'Item' },
      { k: 'pair', ar: 'زوج', en: 'Pair' },
      { k: 'dozen', ar: 'دزينة / دستة', en: 'Dozen' },
      { k: 'half_dozen', ar: 'نصف دزينة', en: 'Half dozen' },
      { k: 'gross', ar: 'جروس (12 دزينة)', en: 'Gross' },
      { k: 'packet', ar: 'باكت', en: 'Packet' },
      { k: 'carton', ar: 'كرتون', en: 'Carton' },
      { k: 'bundle', ar: 'شدة', en: 'Shrink bundle' },
      { k: 'roll', ar: 'لفة', en: 'Roll' },
      { k: 'reel', ar: 'بكرة', en: 'Reel' },
      { k: 'coil', ar: 'ملف / كويل', en: 'Coil' },
      { k: 'sack', ar: 'خيشة', en: 'Sack' },
      { k: 'big_sack', ar: 'شوال', en: 'Large sack' },
      { k: 'jowal', ar: 'جوال', en: 'Bulk bag' },
      { k: 'bag', ar: 'كيس', en: 'Bag' },
      { k: 'pouch', ar: 'ظرف', en: 'Pouch' },
      { k: 'sachet', ar: 'ساشيه', en: 'Sachet' },
      { k: 'envelope', ar: 'مغلف', en: 'Envelope' },
      { k: 'pack', ar: 'عبوة', en: 'Pack' },
      { k: 'box', ar: 'علبة', en: 'Box' },
      { k: 'tin', ar: 'علبة صفيح', en: 'Tin' },
      { k: 'can', ar: 'معلبة', en: 'Can' },
      { k: 'bucket', ar: 'سطل', en: 'Bucket' },
      { k: 'pail', ar: 'جردل', en: 'Pail' },
      { k: 'crate', ar: 'صندوق', en: 'Crate' },
      { k: 'cage', ar: 'قفص', en: 'Cage' },
      { k: 'tray', ar: 'صينية', en: 'Tray' },
      { k: 'plate', ar: 'طبق', en: 'Plate' },
      { k: 'basket', ar: 'سلة', en: 'Basket' },
      { k: 'pallet', ar: 'باليت', en: 'Pallet' },
      { k: 'container', ar: 'حاوية', en: 'Container' },
      { k: 'drum', ar: 'برميل', en: 'Drum' },
      { k: 'tank', ar: 'خزان', en: 'Tank' },
      { k: 'carboy', ar: 'دبة', en: 'Carboy' },
      { k: 'gallon', ar: 'جالون', en: 'Gallon' },
      { k: 'bottle', ar: 'زجاجة', en: 'Bottle' },
      { k: 'flask', ar: 'قارورة', en: 'Flask' },
      { k: 'jar', ar: 'برطمان', en: 'Jar' },
      { k: 'pot', ar: 'جرة', en: 'Pot' },
      { k: 'tube', ar: 'أنبوب', en: 'Tube' },
      { k: 'cup', ar: 'كوب', en: 'Cup' },
      { k: 'bowl', ar: 'وعاء', en: 'Bowl' },
      { k: 'tie', ar: 'ربطة', en: 'Tie' },
      { k: 'bunch', ar: 'حزمة', en: 'Bunch' },
      { k: 'ream', ar: 'رزمة', en: 'Ream' },
      { k: 'sheet', ar: 'ورقة', en: 'Sheet' },
      { k: 'slab', ar: 'لوح', en: 'Slab' },
      { k: 'pad', ar: 'دفتر', en: 'Pad' },
      { k: 'set', ar: 'طقم', en: 'Set' },
      { k: 'kit', ar: 'مجموعة', en: 'Kit' },
      { k: 'bouquet', ar: 'باقة', en: 'Bouquet' },
      { k: 'strip', ar: 'شريط', en: 'Strip' },
      { k: 'blister', ar: 'بليستر', en: 'Blister' },
      { k: 'ampoule', ar: 'أمبولة', en: 'Ampoule' },
      { k: 'vial', ar: 'فيال', en: 'Vial' },
      { k: 'tablet', ar: 'قرص', en: 'Tablet' },
      { k: 'capsule', ar: 'كبسولة', en: 'Capsule' },
      { k: 'block', ar: 'قالب', en: 'Block' },
      { k: 'loaf', ar: 'رغيف', en: 'Loaf' },
      { k: 'slice', ar: 'شريحة', en: 'Slice' },
      { k: 'stick', ar: 'عود', en: 'Stick' },
      { k: 'head', ar: 'رأس', en: 'Head' },
      { k: 'kg', ar: 'كيلوجرام', en: 'Kilogram' },
      { k: 'g', ar: 'جرام', en: 'Gram' },
      { k: 'ton', ar: 'طن', en: 'Ton' },
      { k: 'lb', ar: 'رطل', en: 'Pound' },
      { k: 'oz', ar: 'أونصة', en: 'Ounce' },
      { k: 'liter', ar: 'لتر', en: 'Liter' },
      { k: 'ml', ar: 'مللتر', en: 'Milliliter' },
      { k: 'meter', ar: 'متر', en: 'Meter' },
      { k: 'cm', ar: 'سنتيمتر', en: 'Centimeter' },
      { k: 'mm', ar: 'مليمتر', en: 'Millimeter' },
      { k: 'sqm', ar: 'متر مربع', en: 'Square meter' },
      { k: 'cbm', ar: 'متر مكعب', en: 'Cubic meter' },
      { k: 'foot', ar: 'قدم', en: 'Foot' },
      { k: 'yard', ar: 'ياردة', en: 'Yard' },
      { k: 'inch', ar: 'بوصة', en: 'Inch' }
    ];
    const UNIT_BY_KEY = {};
    UNIT_CATALOG.forEach((u, i) => { u.i = i; UNIT_BY_KEY[u.k] = u; });
    const DEFAULT_UNIT_FACTORS = { unit: 1, packet: 12, carton: 24, dozen: 12, half_dozen: 6, pair: 2, gross: 144 };
    const MAX_ENTRY_UNIT_ROWS = 10;

    function escHtml(s) {
      return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }
    function localDateStr(d) {
      d = d || new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function localTimeStr(d) {
      d = d || new Date();
      return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }
    // عرض الوقت بنظام 12 ساعة مع AM/PM (البيانات المحفوظة تبقى 24 ساعة للفرز والتصدير)
    function formatTime12h(t) {
      if (t === null || t === undefined) return '';
      const s = toEnglishDigits(String(t)).trim();
      if (!s) return '';
      const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm]|ص|م)?$/);
      if (!m) return s;
      let h = parseInt(m[1], 10);
      const min = m[2];
      if (parseInt(min, 10) > 59) return s;
      let ap;
      if (m[3]) {
        if (h < 1 || h > 12) return s;
        ap = (/^[Pp]/.test(m[3]) || m[3] === 'م') ? 'PM' : 'AM';
      } else {
        if (h > 23) return s;
        ap = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
      }
      return String(h).padStart(2, '0') + ':' + min + ' ' + ap;
    }
    // اسم الصنف في سطر واحد قدر الإمكان: تصغير خط الأسماء الطويلة + حد أقصى سطرين
    // الباركود ليس مع الاسم: له خلية مستقلة على يمين الاسم في جداول الطباعة
    function itemNameHtml(name) {
      const len = String(name || '').length;
      let scale = 1;
      if (len > 90) scale = 0.52;
      else if (len > 75) scale = 0.58;
      else if (len > 62) scale = 0.64;
      else if (len > 50) scale = 0.70;
      else if (len > 40) scale = 0.76;
      else if (len > 32) scale = 0.82;
      else if (len > 25) scale = 0.88;
      else if (len > 18) scale = 0.94;
      const fs = scale < 1 ? `font-size:${scale}em; letter-spacing:-0.2px;` : '';
      return `<span class="inv-item-name"${fs ? ` style="${fs}"` : ''}>${escHtml(name)}</span>`;
    }

    // ملاءمة النص داخل الخلية: نسبة تصغير الخط اللازمة لسطر واحد (دالة نقية قابلة للاختبار)
    // ترجع {scale, fits}: fits=false إذا احتاج النص تصغيراً أقل من الحد الأدنى فيلتف على سطرين متقاربين
    function computeFitScale(textWidth, availWidth, minScale) {
      const floor = (typeof minScale === 'number' && minScale > 0 && minScale <= 1) ? minScale : 0.58;
      if (!(textWidth > 0) || !(availWidth > 0)) return { scale: 1, fits: true };
      const raw = availWidth / textWidth;
      if (raw >= 1) return { scale: 1, fits: true };
      if (raw >= floor) return { scale: raw, fits: true };
      return { scale: floor, fits: false };
    }

    // كاشير: اسم الصنف في سطر بعرض الإيصال وتحته أرقامه، فيبقى الخط مقروءاً على 58 و80
    function splitReceiptNameRow(table) {
      if (table.dataset.nameSplit) return;
      const cols = table.querySelectorAll('colgroup col');
      const rows = Array.from(table.querySelectorAll('tbody tr')).filter(tr => tr.children.length === cols.length);
      if (cols.length < 4 || !rows.length) return;
      const idx = Array.from(rows[0].children).findIndex(c => c.classList.contains('tr-name') || !!c.querySelector('.inv-item-name'));
      if (idx < 0) return;
      table.dataset.nameSplit = '1';
      table.querySelectorAll('thead tr, tfoot tr').forEach(tr => {
        let at = 0;
        for (const cell of Array.from(tr.children)) {
          if (idx >= at && idx < at + cell.colSpan) { if (cell.colSpan > 1) cell.colSpan -= 1; else cell.remove(); break; }
          at += cell.colSpan;
        }
      });
      rows.forEach(tr => {
        const name = tr.children[idx];
        const line = document.createElement('tr');
        line.className = 'tr-name-row';
        name.colSpan = cols.length - 1;
        line.appendChild(name);
        tr.parentNode.insertBefore(line, tr);
      });
      cols[idx].remove();
      // الباركود الطويل يزاحم الأرقام: ينتقل إلى سطر الاسم أيضاً
      const first = rows[0];
      const bi = Array.from(first.children).findIndex(c => c.classList.contains('tr-barcode'));
      if (bi < 0) return;
      const width = first.children.length;
      table.querySelectorAll('thead tr, tfoot tr').forEach(tr => {
        let at = 0;
        for (const cell of Array.from(tr.children)) {
          if (bi >= at && bi < at + cell.colSpan) { if (cell.colSpan > 1) cell.colSpan -= 1; else cell.remove(); break; }
          at += cell.colSpan;
        }
      });
      rows.forEach(tr => {
        const code = tr.children[bi];
        const name = tr.previousElementSibling && tr.previousElementSibling.firstElementChild;
        if (!name) return;
        const value = (code.textContent || '').trim();
        if (value) { const d = document.createElement('div'); d.dir = 'ltr'; d.textContent = value; name.appendChild(d); }
        code.remove();
        name.colSpan = width - 1;
      });
      table.querySelector('colgroup col:nth-child(' + (bi + 1) + ')').remove();
    }

    // كاشير: عرض كل عمود على قدر أطول قيمة فيه حتى لا يصغر خط رقم وبجانبه عمود واسع فارغ
    function balancePrintColumns(table) {
      const cols = table.querySelectorAll('colgroup col');
      const total = table.clientWidth;
      if (!cols.length || !total) return;
      const need = new Array(cols.length).fill(0);
      let nameCol = -1;
      table.querySelectorAll('tr').forEach(tr => {
        if (tr.children.length !== cols.length) return;
        Array.from(tr.children).forEach((cell, i) => {
          const isName = cell.classList.contains('tr-name') || !!cell.querySelector('.inv-item-name');
          if (isName) nameCol = i;
          const cs = window.getComputedStyle(cell);
          const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) + 3;
          const range = document.createRange();
          let widest = 0;
          const visit = node => node.childNodes.forEach(n => {
            if (n.nodeType === 1) return visit(n);
            if (n.nodeType !== 3) return;
            const re = isName ? /\S+/g : /[^\n]+/g; let m;
            while ((m = re.exec(n.textContent))) {
              range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
              widest = Math.max(widest, range.getBoundingClientRect().width);
            }
          });
          visit(cell);
          need[i] = Math.max(need[i], widest + pad);
        });
      });
      const sum = need.reduce((a, b) => a + b, 0);
      if (!(sum > 0)) return;
      if (sum < total) need[nameCol >= 0 ? nameCol : 0] += total - sum;
      const all = need.reduce((a, b) => a + b, 0);
      cols.forEach((col, i) => { col.style.width = (need[i] * 100 / all).toFixed(2) + '%'; });
    }

    // قياس خلايا جداول الطباعة بعد رسمها وقبل window.print: تصغير خط كل خلية بالقدر
    // اللازم فقط لبقاء نصها في سطر واحد مستغلاً عرض الخلية، والنص لا يخرج عن حدودها أبداً
    function fitPrintTextToCells(printArea, mode) {
      if (!printArea) return;
      const tables = printArea.querySelectorAll('table.tr-table, table.inv-print-table');
      if (!tables.length) return;
      const prevStyle = printArea.getAttribute('style');
      try {
        // منطقة الطباعة مخفية على الشاشة: إظهارها خارج الشاشة بعرض الطباعة للقياس الحقيقي
        let measureWidth = mode === 'roll58' ? '58mm' : (mode === 'roll80' ? '80mm' : '720px');
        try {
          const typeKey = mode === 'roll58' ? 'cashier58' : (mode === 'roll80' ? 'cashier80' : 'a4');
          const design = (typeof getInvoiceTypeDesign === 'function') ? getInvoiceTypeDesign(typeKey) : null;
          if (design) {
            const pageMm = mode === 'roll58' ? 58 : (mode === 'roll80' ? 80 : 210);
            const gapMm = (typeof invoiceTableGapMm === 'function') ? invoiceTableGapMm(design, mode !== 'a4') : 4;
            const marginCap = mode === 'a4' ? 40 : 5; // نفس سقف invoicePageMarginsCss حتى يطابق القياس الطباعة
            const mL = Math.min(marginCap, Math.max(0, parseFloat(design.marginLeft) || 0));
            const mR = Math.min(marginCap, Math.max(0, parseFloat(design.marginRight) || 0));
            const usableMm = Math.max(30, pageMm - mL - mR - gapMm * 2);
            measureWidth = usableMm + 'mm';
          }
        } catch (e) {}
        printArea.setAttribute('style',
          'display:block; position:absolute; left:-10000px; top:0; visibility:hidden; width:' + measureWidth + ';');
        // إعادة خط الاسم للحجم الأساسي قبل القياس: الملاءمة المقاسة تغني عن تصغير عدد الحروف
        printArea.querySelectorAll('.inv-item-name').forEach(el => { el.style.fontSize = ''; });
        printArea.classList.add('inv-fitting');
        void printArea.offsetHeight; // فرض التخطيط قبل القياس
        if (mode === 'roll58' || mode === 'roll80') {
          printArea.querySelectorAll('table.tr-table').forEach(t => { splitReceiptNameRow(t); balancePrintColumns(t); });
          void printArea.offsetHeight;
        }
        const jobs = [];
        tables.forEach(table => {
          table.querySelectorAll('th, td').forEach(cell => {
            const cs = window.getComputedStyle(cell);
            const padL = parseFloat(cs.paddingLeft) || 0;
            const padR = parseFloat(cs.paddingRight) || 0;
            const avail = cell.clientWidth - padL - padR;
            // عرض النص الحقيقي باتحاد مستطيلات أجزائه؛ أدق من scrollWidth مع RTL
            let minX = Infinity, maxX = -Infinity;
            const walk = node => {
              node.childNodes.forEach(n => {
                if (n.nodeType === 3) {
                  if (!n.textContent.trim()) return;
                  const r = document.createRange();
                  r.selectNodeContents(n);
                  const rect = r.getBoundingClientRect();
                  if (rect.width > 0) { minX = Math.min(minX, rect.left); maxX = Math.max(maxX, rect.right); }
                } else if (n.nodeType === 1) {
                  // انزل دائماً إلى العقد النصية وقسها بـ Range: قياس العنصر نفسه
                  // (مثل span اسم الصنف) يعيد عرض الخلية المقصوص فيظن أن النص يسع
                  walk(n);
                }
              });
            };
            walk(cell);
            let textW = (maxX > minX) ? (maxX - minX) : 0;
            if (!(textW > 0)) textW = cell.scrollWidth - padL - padR;
            // أعرض كلمة في الخلية: الخط يُصغَّر حتى تسعها فلا تنكسر كلمة على سطرين أبداً
            let wordW = 0;
            const words = node => {
              node.childNodes.forEach(n => {
                if (n.nodeType === 3) {
                  const re = /\S+/g; let m;
                  while ((m = re.exec(n.textContent))) {
                    const r = document.createRange();
                    r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
                    wordW = Math.max(wordW, r.getBoundingClientRect().width);
                  }
                } else if (n.nodeType === 1) words(n);
              });
            };
            words(cell);
            const baseSize = parseFloat(cs.fontSize) || 0;
            if (avail > 0 && textW > 0 && baseSize > 0) jobs.push({ cell, avail, textW, wordW, baseSize, padL, padR });
          });
        });
        printArea.classList.remove('inv-fitting');
        // qa47: قيم المجاميع/البيانات الرقمية في الكاشير تُصغَّر لتسع سطرها
        printArea.querySelectorAll('.tr-total-row > span:last-child, .tr-meta-row > span:last-child').forEach(sp => {
          const txt = (sp.textContent || '').trim();
          if (!/^(?:[\d\s.,:+\-%/]|AM|PM|ص|م)+$/.test(txt) || !/\d/.test(txt)) return;
          const row = sp.parentElement;
          const label = row.querySelector('span:first-child');
          const availW = row.clientWidth - (label ? label.offsetWidth : 0) - 8;
          sp.style.whiteSpace = 'nowrap';
          if (availW > 20 && sp.scrollWidth > availW) {
            const cs2 = window.getComputedStyle(sp);
            const bs = parseFloat(cs2.fontSize) || 14;
            sp.style.fontSize = Math.max(5, bs * (availW / sp.scrollWidth) * 0.98).toFixed(2) + 'px';
          }
        });
        jobs.forEach(({ cell, avail, textW, wordW, baseSize, padL, padR }) => {
          // qa47: خلية رقمية صرفة (مبلغ/باركود/كمية) تُصغَّر أعمق وتبقى سطراً
          // واحداً بلا انكسار ولا قص؛ الاسم وحده يلتف كما كان
          const isNumericCell = /^[\d\s.,+\-%/]+$/.test((cell.textContent || '').trim())
            && /\d/.test(cell.textContent || '');
          const fit = computeFitScale(textW, avail,
            isNumericCell ? (mode === 'roll58' ? 0.24 : 0.30) : (mode === 'roll58' ? 0.42 : 0.58));
          const nameSpan = cell.querySelector('.inv-item-name');
          if (fit.fits) {
            if (fit.scale < 1) cell.style.fontSize = (baseSize * fit.scale * 0.98).toFixed(2) + 'px';
            cell.style.whiteSpace = 'nowrap';
            if (nameSpan) { nameSpan.style.whiteSpace = 'nowrap'; nameSpan.style.maxHeight = 'none'; }
          } else if (isNumericCell) {
            // رقم أضخم من أن يسع حتى بالتصغير الأعمق: صغّره على قدر الخلية تماماً
            cell.style.fontSize = Math.max(4, baseSize * (avail / textW) * 0.98).toFixed(2) + 'px';
            cell.style.whiteSpace = 'nowrap';
            cell.style.overflow = 'visible';
          } else {
            // أطول من سطر واحد: صغّر بالقدر الذي يجعله يلتف على سطرين متقاربين
            // (line-height 1.0) إن أمكن، ولا تقصّه أبداً — الاسم الأطول من ذلك
            // بكثير يلتف على أسطر إضافية بدل أن يُقطع أو يخرج عن حدود الخلية
            const twoLineScale = (avail * 1.9) / textW;
            const wrapScale = Math.min(0.85, Math.max(0.62, twoLineScale)); // نص كامل مقروء يلتف بدل تصغيره حتى لا يُقرأ
            cell.style.fontSize = (baseSize * wrapScale).toFixed(2) + 'px';
            cell.style.whiteSpace = 'normal';
            cell.style.lineHeight = '1.0';
            cell.style.overflow = 'visible';
            if (nameSpan) { nameSpan.style.whiteSpace = 'normal'; nameSpan.style.maxHeight = 'none'; nameSpan.style.overflow = 'visible'; nameSpan.style.lineHeight = '1.0'; }
          }
          // qa49: قياس فعلي بعد التصغير — خلية رقمية/باركود ما زالت أوسع من
          // خليتها (كباركود 13 رقماً في تبديل A4) تُصغَّر بقدر فيضها حتى تسع
          if (wordW > avail) {
            const maxSize = Math.max(4, baseSize * (avail / wordW) * 0.97);
            const curSize = parseFloat(cell.style.fontSize) || baseSize;
            if (maxSize < curSize) cell.style.fontSize = maxSize.toFixed(2) + 'px';
            // عناصر داخلية لها حجم خط خاص تتبع حجم الخلية
            cell.querySelectorAll('*').forEach(el => { el.style.fontSize = 'inherit'; });
          }
          {
            for (let pass = 0; pass < 3; pass++) {
              const sw = cell.scrollWidth, cw = cell.clientWidth;
              const pad = (padL || 0) + (padR || 0);
              if (!(sw > cw + 1) || !(cw > pad + 4)) break;
              const cur = parseFloat(cell.style.fontSize) || baseSize;
              const next = Math.max(4, cur * ((cw - pad) / Math.max(1, sw - pad)) * 0.98);
              if (next >= cur - 0.01) break;
              cell.style.fontSize = next.toFixed(2) + 'px';
              if (isNumericCell) cell.style.whiteSpace = 'nowrap';
            }
          }
        });
      } catch (e) {
        // الملاءمة تحسين فقط: أي خطأ فيها لا يمنع الطباعة أبداً
        printArea.classList.remove('inv-fitting');
      } finally {
        if (prevStyle === null) printArea.removeAttribute('style');
        else printArea.setAttribute('style', prevStyle);
      }
    }

    // عرض أعمدة جدول الفاتورة ديناميكياً: خلية الاسم هي الأكبر وتأخذ باقي المساحة،
    // وكل عمود آخر يكبر/يصغر على قد أكبر قيمة فيه (أو عنوانه) بين كل الأصناف.
    function estimateTextUnits(str) {
      let u = 0;
      for (const ch of String(str == null ? '' : str)) {
        if (ch >= '0' && ch <= '9') u += 0.55;
        else if (ch === '.' || ch === ',' || ch === ':') u += 0.30;
        else if (ch === ' ') u += 0.28;
        else if (ch === '-' || ch === '|' || ch === '/') u += 0.36;
        else if (ch >= '\u0600' && ch <= '\u06FF') u += 0.46; // حروف عربية متصلة، متوسط عرض الحرف أقل
        else if (ch >= 'A' && ch <= 'Z') u += 0.64;
        else u += 0.52;
      }
      return u;
    }
    // columnsSpec: [{header, get(item)->text, name?:true, min, max}]
    // opts: {tableEm: عرض الجدول بوحدة em تقريباً, nameMin: أقل نسبة لعمود الاسم}
    function computeColWidths(items, columnsSpec, opts) {
      opts = opts || {};
      const tableEm = opts.tableEm || 24;
      const nameMin = opts.nameMin || 35;
      const list = Array.isArray(items) ? items : [];
      const widths = columnsSpec.map(col => {
        if (col.name) return null;
        let maxU = estimateTextUnits(col.header || '') * 0.97; // عنوان عريض بخط أصغر قليلاً
        list.forEach(it => {
          const v = col.get ? col.get(it) : '';
          const u = estimateTextUnits(v);
          if (u > maxU) maxU = u;
        });
        const need = maxU + 0.7; // حشوة الخلية يميناً ويساراً
        let pct = need / tableEm * 100;
        pct = Math.max(col.min || 6, Math.min(col.max || 25, pct));
        return pct;
      });
      let othersSum = widths.reduce((a, w) => a + (w || 0), 0);
      // qa41: حد أعلى اختياري للاسم حتى لا يبتلع نصف الجدول ويضغط باقي الأعمدة؛
      // الفائض يوزع على باقي الأعمدة بنسبها فتبقى قيمها على سطر واحد
      const nameMax = parseFloat(opts.nameMax) || 0;
      if (nameMax > 0 && 100 - othersSum > nameMax && othersSum > 0) {
        const scaleUp = (100 - nameMax) / othersSum;
        for (let i = 0; i < widths.length; i++) if (widths[i] != null) widths[i] *= scaleUp;
        othersSum = widths.reduce((a, w) => a + (w || 0), 0);
      }
      // الاسم يبقى الأكبر وبنسبة لا تقل عن nameMin: صغّر الباقي تناسبياً عند الحاجة
      const maxOther = Math.max.apply(null, widths.filter(w => w != null).concat([0]));
      let namePct = 100 - othersSum;
      const nameFloor = Math.max(nameMin, Math.min(60, maxOther + 2));
      if (namePct < nameFloor && othersSum > 0) {
        const scale = (100 - nameFloor) / othersSum;
        for (let i = 0; i < widths.length; i++) if (widths[i] != null) widths[i] *= scale;
        othersSum = widths.reduce((a, w) => a + (w || 0), 0);
        namePct = 100 - othersSum;
      }
      // تقريب لخانة عشرية مع ضبط المجموع 100 تماماً
      const rounded = widths.map(w => w == null ? null : Math.round(w * 10) / 10);
      let roundedSum = rounded.reduce((a, w) => a + (w || 0), 0);
      let nameRounded = Math.round((100 - roundedSum) * 10) / 10;
      if (nameRounded < nameMin) { // التقريب لا ينقص الاسم عن حده الأدنى
        const diff = Math.round((nameMin - nameRounded) * 10) / 10;
        let bigIdx = -1;
        rounded.forEach((w, i) => { if (w != null && (bigIdx < 0 || w > rounded[bigIdx])) bigIdx = i; });
        if (bigIdx >= 0 && rounded[bigIdx] > diff) { rounded[bigIdx] = Math.round((rounded[bigIdx] - diff) * 10) / 10; nameRounded = nameMin; }
      }
      return columnsSpec.map((col, i) => col.name ? nameRounded : rounded[i]);
    }
    function colgroupHtml(items, columnsSpec, opts) {
      return '<colgroup>' + computeColWidths(items, columnsSpec, opts)
        .map(w => `<col style="width:${w}%">`).join('') + '</colgroup>';
    }
    function fmtNumField(v) { const n = parseFloat(v); return n > 0 ? String(+n.toFixed(4)) : ''; }

    // الترتيب: من الوحدة الكبرى (الشد الأكبر) إلى الصغرى
    function unitSortFn(a, b) {
      const fa = parseFloat(a.packFactor) || 1, fb = parseFloat(b.packFactor) || 1;
      if (fb !== fa) return fb - fa;
      const ia = UNIT_BY_KEY[a.unitType] ? UNIT_BY_KEY[a.unitType].i : 999;
      const ib = UNIT_BY_KEY[b.unitType] ? UNIT_BY_KEY[b.unitType].i : 999;
      return ib - ia;
    }
    function getGroupRecords(groupKey) {
      return unitRecords.filter(r => String(r.groupKey) === String(groupKey)).sort(unitSortFn);
    }


    // ===== باركودات متعددة للوحدة الواحدة (الجولة السادسة) =====
    // rec.barcode يبقى الباركود الأول (توافق كامل)، وrec.barcodes كل الباركودات.
    function cleanBarcodeList(list) {
      const out = []; const seen = new Set();
      (Array.isArray(list) ? list : [list]).forEach(v => {
        const c = toEnglishDigits(String(v === null || v === undefined ? '' : v)).trim();
        if (!c) return;
        const k = c.toLowerCase();
        if (seen.has(k)) return;
        seen.add(k); out.push(c);
      });
      return out;
    }
    function recBarcodes(rec) {
      if (!rec) return [];
      const list = cleanBarcodeList([rec.barcode].concat(Array.isArray(rec.barcodes) ? rec.barcodes : []));
      return list;
    }
    function setRecBarcodes(rec, list) {
      const clean = cleanBarcodeList(list);
      rec.barcodes = clean;
      rec.barcode = clean[0] || '';
      return clean;
    }
    function recHasBarcode(rec, code) {
      const lc = String(code || '').trim().toLowerCase();
      return !!lc && recBarcodes(rec).some(c => c.toLowerCase() === lc);
    }
    function findRecByBarcode(code) {
      const lc = String(code || '').trim().toLowerCase();
      if (!lc) return null;
      return unitRecords.find(r => recHasBarcode(r, lc)) || null;
    }
    // ترحيل آمن: نفس رقم الصنف من موردين/مجموعات متعددة يصبح صنفاً واحداً؛
    // الوحدة المكررة تُدمج بجمع الرصيد واتحاد الباركودات ودمج supCosts
    // (الأحدث تاريخاً لكل مورد)، والسعر من آخر تسليم، والأصل المحذوف بالدمج
    // يُحفظ كاملاً في preRound6Merge داخل السجل الباقي فلا يضيع شيء.
    function mergeSameItemRecords(records) {
      if (!Array.isArray(records) || !records.length) return false;
      let changed = false;
      const byItem = new Map(); const passthrough = [];
      records.forEach(r => {
        const no = parseInt(r && r.itemNo, 10);
        if (!(no > 0)) { passthrough.push(r); return; }
        if (!byItem.has(no)) byItem.set(no, []);
        byItem.get(no).push(r);
      });
      const out = passthrough.slice();
      byItem.forEach((list, itemNo) => {
        const groupKey = String(list[0].groupKey || ('ITEM-' + itemNo));
        const byUnit = new Map(); const order = [];
        list.forEach(r => {
          if (String(r.groupKey) !== groupKey) { r.groupKey = groupKey; changed = true; }
          const uk = String(r.unitType || 'unit');
          if (!byUnit.has(uk)) { byUnit.set(uk, []); order.push(uk); }
          byUnit.get(uk).push(r);
        });
        order.forEach(uk => {
          const dupes = byUnit.get(uk);
          if (dupes.length === 1) { out.push(dupes[0]); return; }
          changed = true;
          const latest = dupes.slice().sort((a, b) =>
            String(a.lastIn || '').localeCompare(String(b.lastIn || '')))[dupes.length - 1];
          const kept = dupes[0];
          const backup = dupes.slice(1).map(r => JSON.parse(JSON.stringify(r)));
          kept.preRound6Merge = (Array.isArray(kept.preRound6Merge) ? kept.preRound6Merge : []).concat(backup);
          kept.qty = +dupes.reduce((a, r) => a + (parseFloat(r.qty) || 0), 0).toFixed(4);
          setRecBarcodes(kept, dupes.flatMap(r => recBarcodes(r)));
          const supMap = new Map();
          dupes.forEach(r => (Array.isArray(r.supCosts) ? r.supCosts : []).forEach(e => {
            const k = supKey(e);
            if (k === 'n:') return;
            const old = supMap.get(k);
            if (!old || String(e.date || '') >= String(old.date || '')) supMap.set(k, { ...e });
          }));
          kept.supCosts = Array.from(supMap.values());
          kept.name = latest.name || kept.name;
          kept.cost = parseFloat(latest.cost) || 0;
          kept.sell = parseFloat(latest.sell) || 0;
          if (Number.isFinite(parseFloat(latest.marginPct))) kept.marginPct = parseFloat(latest.marginPct);
          else delete kept.marginPct;
          if (Number.isFinite(parseFloat(latest.lastMarginPct))) kept.lastMarginPct = parseFloat(latest.lastMarginPct);
          else delete kept.lastMarginPct;
          if (typeof latest.marginLocked === 'boolean') kept.marginLocked = latest.marginLocked;
          else delete kept.marginLocked;
          kept.packFactor = parseFloat(latest.packFactor) || kept.packFactor || 1;
          kept.supplierCode = latest.supplierCode || kept.supplierCode || '';
          kept.supplierName = latest.supplierName || kept.supplierName || '';
          const maxDate = f => dupes.map(r => r[f]).filter(x => x && x !== '-').sort().pop() || '-';
          kept.lastIn = maxDate('lastIn');
          kept.lastSale = maxDate('lastSale');
          out.push(kept);
        });
      });
      if (changed || out.length !== records.length) {
        records.splice(0, records.length, ...out);
        return true;
      }
      return false;
    }
    // موردو الصنف كلهم (من supCosts ومن حقول المورد) مرتبين بآخر تسليم
    function getItemAllSuppliers(groupKey, knownRecs) {
      const map = new Map();
      const add = (code, name, date) => {
        code = String(code || '').trim(); name = String(name || '').trim();
        if (!code && !name) return;
        const k = supKey({ code, name });
        if (!map.has(k)) map.set(k, { code, name, date: date || '' });
        const e = map.get(k);
        if (code && !e.code) e.code = code;
        if (name && !e.name) e.name = name;
        if (String(date || '') > String(e.date || '')) e.date = date || '';
      };
      (knownRecs || getGroupRecords(groupKey)).forEach(r => {
        (Array.isArray(r.supCosts) ? r.supCosts : []).forEach(e => add(e.code, e.name, e.date));
        add(r.supplierCode, r.supplierName, r.lastIn && r.lastIn !== '-' ? r.lastIn : '');
      });
      return Array.from(map.values()).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    }

    // ترحيل البيانات القديمة (تكلفة/بيع كرتون-باكت-حبة) إلى نموذج الوحدات العام: cost / sell لكل وحدة + supCosts (تكلفة كل مورد)
    function normalizeUnitRecords(list) {
      const records = Array.isArray(list) ? list : unitRecords;
      const legacy = { carton: ['cartonCost', 'cartonSell'], packet: ['packetCost', 'packetSell'], unit: ['unitCost', 'unitSell'] };
      records.forEach(r => {
        const lg = legacy[r.unitType];
        if ((r.cost === undefined || r.cost === null) && lg) r.cost = r[lg[0]];
        if ((r.sell === undefined || r.sell === null) && lg) r.sell = r[lg[1]];
        r.cost = parseFloat(r.cost) || 0;
        r.sell = parseFloat(r.sell) || 0;
        ['cartonCost', 'cartonSell', 'packetCost', 'packetSell', 'unitCost', 'unitSell'].forEach(k => { delete r[k]; });
        let f = parseFloat(r.packFactor);
        if (!(f > 0)) f = r.unitType === 'carton' ? 24 : (r.unitType === 'packet' ? 12 : 1);
        r.packFactor = f;
        if (!Array.isArray(r.supCosts)) {
          r.supCosts = ((r.supplierCode || r.supplierName) && r.cost > 0)
            ? [{ code: r.supplierCode || '', name: r.supplierName || '', cost: r.cost, date: (r.lastIn && r.lastIn !== '-') ? r.lastIn : '' }]
            : [];
        }
        r.supCosts = r.supCosts.filter(x => x && typeof x === 'object').map(x => {
          const e = { code: x.code || '', name: x.name || '', cost: parseFloat(x.cost) || 0, date: x.date || '' };
          if (Number.isFinite(parseFloat(x.sell))) e.sell = parseFloat(x.sell) || 0;
          if (Number.isFinite(parseFloat(x.marginPct))) e.marginPct = parseFloat(x.marginPct);
          return e;
        });
        if (Number.isFinite(parseFloat(r.marginPct))) r.marginPct = parseFloat(r.marginPct);
        else delete r.marginPct;
        // آخر نسبة هامش مكتوبة لهذا الصنف وحالة مربع التعليم (تبقى عبر الحفظ/Excel)
        if (Number.isFinite(parseFloat(r.lastMarginPct))) r.lastMarginPct = parseFloat(r.lastMarginPct);
        else delete r.lastMarginPct;
        if (r.marginLocked === true || r.marginLocked === 'true' || r.marginLocked === 1) r.marginLocked = true;
        else if (r.marginLocked === false || r.marginLocked === 'false' || r.marginLocked === 0) r.marginLocked = false;
        else delete r.marginLocked;
        setRecBarcodes(r, recBarcodes(r));
      });
      // تجميع نفس الصنف من موردين متعددين في صنف واحد (أرصدة/باركودات بلا فقد)
      mergeSameItemRecords(records);
      // توحيد الهامش عند التحميل/الاستيراد/الاستحضار (قاعدة الترحيل موثقة في migrateUnifiedMargins)
      migrateUnifiedMargins(records);
    }
// المخزون: التسعير والهامش الموحّد
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 5110-5337) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).

    // ============================================================
    //  هامش موحّد للصنف كاملاً لنفس المورد بكل وحداته
    //  الشد دائماً بالحبة: تكلفة الحبة = تكلفة الوحدة المدخلة ÷ شدها،
    //  بيع الحبة = تكلفة الحبة × (1 + الهامش)، وكل وحدة أخرى:
    //  تكلفتها = تكلفة الحبة × شدها، وبيعها = بيع الحبة × شدها.
    //  مثال: حبة 0.100 بهامش 10% بيعها 0.110؛ باكت شد 10 تكلفته 1.000 وبيعه 1.100.
    //  مورد آخر لنفس الصنف له تسعيره في supCosts ولا يتأثر بتسعير مورد غيره.
    //  الفواتير التاريخية والكميات لا تُمس أبداً بهذا التوحيد.
    // ============================================================
    function pricingFactor(r) {
      const f = parseFloat(r && r.packFactor);
      return f > 0 ? f : 1;
    }
    function deriveMarginPct(cost, sell) {
      const c = parseFloat(cost), v = parseFloat(sell);
      if (!(c > 0) || !(v > 0)) return null;
      return ((v / c) - 1) * 100;
    }
    // قيم الحبة من وحدة مُدخلة/معدّلة: marginPct إن حُدد، وإلا يُشتق من بيع الوحدة المدخلة
    function unifiedPieceValues(anchorCost, anchorFactor, marginPct, anchorSell, keepPieceSell) {
      const f = parseFloat(anchorFactor) > 0 ? parseFloat(anchorFactor) : 1;
      const cost = parseFloat(anchorCost) || 0;
      const sell = parseFloat(anchorSell) || 0;
      let margin = Number.isFinite(parseFloat(marginPct)) ? parseFloat(marginPct) : null;
      let pieceCost = cost > 0 ? cost / f : 0;
      let pieceSell = 0;
      if (pieceCost > 0 && margin !== null) pieceSell = pieceCost * (1 + margin / 100);
      else if (sell > 0) pieceSell = sell / f;
      else if (parseFloat(keepPieceSell) > 0) pieceSell = parseFloat(keepPieceSell);
      if (margin === null) margin = deriveMarginPct(pieceCost, pieceSell);
      return { pieceCost, pieceSell, marginPct: margin };
    }
    // طلب محمد: وحدة جديدة لصنف موجود — التكلفة والبيع من الأسعار الموجودة
    // وحسب الشد تلقائياً، ثم يستطيع المستخدم تغييرها. المرساة أصغر شد ذي
    // تكلفة، والبيع من الهامش المحدد إن وُجد وإلا من بيع الموجود بالشد.
    function autoNewUnitPiece(existing, marginPct) {
      const list = (existing || []).filter(x => x && (parseFloat(x.factor) > 0)
        && ((parseFloat(x.cost) > 0) || (parseFloat(x.sell) > 0)))
        .sort((a, b) => parseFloat(a.factor) - parseFloat(b.factor));
      if (!list.length) return null;
      const a = list.find(x => parseFloat(x.cost) > 0) || list[0];
      const f = parseFloat(a.factor) || 1;
      const pieceCost = parseFloat(a.cost) > 0 ? parseFloat(a.cost) / f : 0;
      let pieceSell = 0;
      const m = Number.isFinite(parseFloat(marginPct)) ? parseFloat(marginPct)
        : (Number.isFinite(parseFloat(a.marginPct)) ? parseFloat(a.marginPct) : null);
      if (pieceCost > 0 && m !== null) pieceSell = pieceCost * (1 + m / 100);
      else if (parseFloat(a.sell) > 0) pieceSell = parseFloat(a.sell) / f;
      if (!(pieceCost > 0) && !(pieceSell > 0)) return null;
      return { pieceCost, pieceSell };
    }
    function upsertSupPricing(rec, sup, cost, sell, marginPct, date) {
      if (!sup || (!String(sup.code || '').trim() && !String(sup.name || '').trim())) return;
      if (!Array.isArray(rec.supCosts)) rec.supCosts = [];
      const k = supKey(sup);
      let e = rec.supCosts.find(x => supKey(x) === k);
      if (!e) { e = { code: sup.code || '', name: sup.name || '', cost: 0, date: '' }; rec.supCosts.push(e); }
      e.cost = rMoney(cost);
      e.sell = rMoney(sell);
      if (marginPct === null || marginPct === undefined || !Number.isFinite(parseFloat(marginPct))) delete e.marginPct;
      else e.marginPct = rMoney(marginPct);
      if (date) e.date = date;
      if (sup.name) e.name = sup.name;
      if (sup.code) e.code = sup.code;
    }
    // تطبيق قيم الحبة على كل وحدات الصنف (وعلى تسعير المورد المحدد فقط إن وُجد)
    function applyUnifiedPricing(recs, piece, supplier, date) {
      (recs || []).forEach(r => {
        const f = pricingFactor(r);
        r.cost = rMoney(piece.pieceCost * f);
        r.sell = rMoney(piece.pieceSell * f);
        if (piece.marginPct === null || piece.marginPct === undefined) delete r.marginPct;
        else r.marginPct = rMoney(piece.marginPct);
        if (supplier) upsertSupPricing(r, supplier, r.cost, r.sell, piece.marginPct, date);
      });
      return piece;
    }
    function unifyGroupPricing(recs, opts) {
      opts = opts || {};
      const piece = unifiedPieceValues(opts.anchorCost, opts.anchorFactor, opts.marginPct, opts.anchorSell, opts.keepPieceSell);
      if (!(piece.pieceCost > 0) && parseFloat(opts.keepPieceCost) > 0) {
        piece.pieceCost = parseFloat(opts.keepPieceCost);
        if (piece.marginPct === null) piece.marginPct = deriveMarginPct(piece.pieceCost, piece.pieceSell);
      }
      return applyUnifiedPricing(recs, piece, opts.supplier || null, opts.date || '');
    }
    function groupMarginPct(recs) {
      const sorted = (recs || []).slice().sort((a, b) => pricingFactor(a) - pricingFactor(b));
      for (const r of sorted) if (Number.isFinite(parseFloat(r.marginPct))) return parseFloat(r.marginPct);
      for (const r of sorted) {
        const m = deriveMarginPct(r.cost, r.sell);
        if (m !== null) return m;
      }
      return null;
    }
    // آخر نسبة هامش كُتبت لهذا الصنف تحديداً (لا تُشتق من بيع يدوي):
    // lastMarginPct المحفوظة، وإلا marginPct القديمة المحفوظة، وإلا لا شيء.
    function groupLastMarginPct(recs) {
      const sorted = (recs || []).slice().sort((a, b) => pricingFactor(a) - pricingFactor(b));
      for (const r of sorted) if (Number.isFinite(parseFloat(r.lastMarginPct))) return parseFloat(r.lastMarginPct);
      for (const r of sorted) if (Number.isFinite(parseFloat(r.marginPct))) return parseFloat(r.marginPct);
      return null;
    }
    // حالة مربع التعليم المحفوظة للصنف: marginLocked إن حُفظت، وإلا
    // البيانات القديمة: معلّم إن وُجدت نسبة محفوظة.
    function groupMarginLocked(recs) {
      for (const r of (recs || [])) if (typeof r.marginLocked === 'boolean') return r.marginLocked;
      return groupLastMarginPct(recs) !== null;
    }
    // ختم حالة الهامش على كل وحدات الصنف عند الحفظ (الهامش موحّد للصنف كله)
    function stampMarginState(recs, locked, lastPct) {
      (recs || []).forEach(r => {
        r.marginLocked = !!locked;
        // qa43: إلغاء التعليم لا يمحو آخر نسبة — إعادة التعليم تستعيدها
        if (Number.isFinite(parseFloat(lastPct))) r.lastMarginPct = rMoney(lastPct);
        else if (!Number.isFinite(parseFloat(r.lastMarginPct)) && Number.isFinite(parseFloat(r.marginPct)))
          r.lastMarginPct = rMoney(parseFloat(r.marginPct));
      });
    }
    // ترحيل بيانات موجودة بهوامش/أسعار مختلفة بين الوحدات — قاعدة آمنة موثقة:
    //  * المرساة هي الوحدة ذات الشد الأصغر ذات تكلفة > 0 (الأقرب للحبة، أقل خطأ قسمة).
    //  * هامشها المحفوظ إن وُجد، وإلا هامشها الضمني (بيعها ÷ تكلفتها − 1).
    //  * تُعاد كتابة تكلفة/بيع كل الوحدات من قيمة الحبة × الشد؛ الكميات والفواتير لا تُمس.
    //  * قبل أي تغيير يُحفظ الأصل مرة واحدة في preUnifiedPricing فلا يضيع شيء.
    //  * لكل مورد على حدة بنفس القاعدة من تسعيره في supCosts، مع إكمال وحداته الناقصة.
    //  * إن كانت البيانات موحّدة أصلاً (ضمن 0.000001) لا يتغير شيء، فلا تتغير البيانات كل فتح.
    function migrateUnifiedMargins(records) {
      if (!Array.isArray(records) || !records.length) return false;
      const groups = new Map();
      records.forEach(r => {
        if (!r || typeof r !== 'object') return;
        const k = String(r.groupKey || ('ITEM-' + (parseInt(r.itemNo, 10) || 0)));
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(r);
      });
      let changedAny = false;
      const EPS = 0.000001;
      const backup = r => {
        if (!r.preUnifiedPricing) {
          r.preUnifiedPricing = {
            cost: parseFloat(r.cost) || 0, sell: parseFloat(r.sell) || 0,
            marginPct: Number.isFinite(parseFloat(r.marginPct)) ? parseFloat(r.marginPct) : null,
            supCosts: JSON.parse(JSON.stringify(Array.isArray(r.supCosts) ? r.supCosts : []))
          };
        }
      };
      groups.forEach(recs => {
        const byFactor = recs.slice().sort((a, b) => pricingFactor(a) - pricingFactor(b));
        const anchor = byFactor.find(r => (parseFloat(r.cost) || 0) > 0);
        let activePiece = null;
        if (anchor) {
          const stored = groupMarginPct(recs);
          activePiece = unifiedPieceValues(anchor.cost, pricingFactor(anchor),
            Number.isFinite(parseFloat(anchor.marginPct)) ? parseFloat(anchor.marginPct) : stored,
            anchor.sell, 0);
          if (!(activePiece.pieceSell > 0)) {
            const sellAnchor = byFactor.find(r => (parseFloat(r.sell) || 0) > 0);
            if (sellAnchor) {
              activePiece.pieceSell = (parseFloat(sellAnchor.sell) || 0) / pricingFactor(sellAnchor);
              if (activePiece.marginPct === null) activePiece.marginPct = deriveMarginPct(activePiece.pieceCost, activePiece.pieceSell);
            }
          }
          const needs = recs.some(r => {
            const f = pricingFactor(r);
            return Math.abs((parseFloat(r.cost) || 0) - activePiece.pieceCost * f) > EPS
              || Math.abs((parseFloat(r.sell) || 0) - activePiece.pieceSell * f) > EPS
              || (activePiece.marginPct !== null && Math.abs((parseFloat(r.marginPct) || NaN) - activePiece.marginPct) > EPS);
          });
          if (needs) {
            recs.forEach(backup);
            applyUnifiedPricing(recs, activePiece, null, '');
            changedAny = true;
          }
        } else {
          const sellAnchor = byFactor.find(r => (parseFloat(r.sell) || 0) > 0);
          if (sellAnchor) {
            activePiece = { pieceCost: 0, pieceSell: (parseFloat(sellAnchor.sell) || 0) / pricingFactor(sellAnchor), marginPct: null };
            const needs = recs.some(r => Math.abs((parseFloat(r.sell) || 0) - activePiece.pieceSell * pricingFactor(r)) > EPS);
            if (needs) { recs.forEach(backup); applyUnifiedPricing(recs, activePiece, null, ''); changedAny = true; }
          }
        }
        // تسعير كل مورد على حدة
        const supMap = new Map();
        recs.forEach(r => (Array.isArray(r.supCosts) ? r.supCosts : []).forEach(e => {
          const k = supKey(e);
          if (k === 'n:' || supMap.has(k)) return;
          supMap.set(k, { code: e.code || '', name: e.name || '' });
        }));
        supMap.forEach((sup, k) => {
          const entries = byFactor.map(r => ({
            rec: r, f: pricingFactor(r),
            e: (Array.isArray(r.supCosts) ? r.supCosts : []).find(x => supKey(x) === k) || null
          }));
          const a = entries.find(x => x.e && (parseFloat(x.e.cost) || 0) > 0);
          if (!a) return;
          let margin = null;
          const storedEntry = entries.find(x => x.e && Number.isFinite(parseFloat(x.e.marginPct)));
          if (storedEntry) margin = parseFloat(storedEntry.e.marginPct);
          else margin = deriveMarginPct(a.e.cost, a.e.sell);
          const pieceCost = (parseFloat(a.e.cost) || 0) / a.f;
          let pieceSell;
          if (margin !== null) pieceSell = pieceCost * (1 + margin / 100);
          else if (activePiece && activePiece.pieceSell > 0) {
            // بيع موحّد قديماً لكل الموردين: نحفظه ونشتق هامش هذا المورد منه
            pieceSell = activePiece.pieceSell;
            margin = deriveMarginPct(pieceCost, pieceSell);
          } else pieceSell = 0;
          const needs = entries.some(x => !x.e
            || Math.abs((parseFloat(x.e.cost) || 0) - pieceCost * x.f) > EPS
            || Math.abs((parseFloat(x.e.sell) || 0) - pieceSell * x.f) > EPS
            || (margin !== null && Math.abs((parseFloat(x.e.marginPct) || NaN) - margin) > EPS));
          if (needs) {
            recs.forEach(backup);
            recs.forEach(r => {
              const f = pricingFactor(r);
              const old = (Array.isArray(r.supCosts) ? r.supCosts : []).find(x => supKey(x) === k);
              upsertSupPricing(r, sup, pieceCost * f, pieceSell * f, margin, old ? (old.date || '') : '');
            });
            changedAny = true;
          }
        });
      });
      return changedAny;
    }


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
// الصلاحيات: نظام الصلاحيات الشامل ونوافذه
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 6365-7216) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ===== الجولة الأخيرة: نظام صلاحيات شامل لكل مستخدم =====
    // كل عنصر: [المفتاح، الاسم المعروض، مسموح افتراضياً للمستخدم العادي كما كان قبل هذه الجولة]
    // المسؤول الافتراضي كامل الصلاحيات دائماً ولا يمكن قفله. أي مسؤول آخر:
    // كل صلاحياته محددة تلقائياً، والمسؤول الافتراضي وحده يستطيع تغيير اختياراتها.
    // من لم تُحدَّد صلاحياته بعد يحتفظ بسلوكه الحالي تماماً (الافتراضي أدناه) حتى يغيّره المسؤول.
    // الصلاحيات تُحفظ داخل سجل المستخدم نفسه (users في ذاكرة التطبيق المحلية) ولا تدخل ملف Excel.
    const PERM_CATALOG = [
      ['screens', 'صلاحيات عرض الشاشات (ما يظهر لكل مستخدم)', [
        ['screen.home', 'عرض الشاشة الرئيسية', 1],
        ['screen.settings', 'عرض شاشة الضبط', 1], ['screen.main', 'عرض شاشة الاستعلام', 1],
        ['screen.entry', 'عرض شاشة تعريف الأصناف', 0], ['screen.supply', 'عرض شاشة فاتورة التوريد', 1],
        ['screen.sale', 'عرض شاشة البيع', 1], ['screen.disposal', 'عرض شاشة الإتلاف', 1], ['screen.returns', 'عرض شاشة مرتجعات البيع', 1],
        ['screen.supRet', 'عرض شاشة مرتجعات الموردين', 0], ['screen.storage', 'عرض شاشة التخزين', 1], ['screen.inventory', 'عرض شاشة الجرد', 1], ['screen.undel', 'عرض شاشة إرجاع الحذف', 0],
        ['screen.suppliers', 'عرض شاشة الموردين', 1], ['screen.payments', 'عرض شاشة دفع مستحقات الموردين', 1],
        ['screen.reports', 'عرض شاشة التقارير', 0], ['screen.exchange', 'عرض شاشة تبديل السلع', 0],
        ['screen.movements', 'عرض شاشة حركات الأصناف', 1]
      ]],
      ['home', 'الشاشة الرئيسية', [
        ['home.openScreens', 'فتح الشاشات بالضغط على أسمائها في الشاشة الرئيسية', 1]
      ]],
      ['settings', 'شاشة الضبط والتفضيلات الشخصية', [
        ['settings.lang', 'اختيار اللغة', 1], ['settings.theme', 'اختيار الوضع (نهاري/ليلي)', 1],
        ['settings.font', 'اختيار نوع الخط', 1], ['settings.menuHide', 'مدة اختفاء القائمة الجانبية', 1],
        ['settings.colors', 'تخصيص ألوان الخلايا', 1], ['settings.dateFormat', 'صيغة التاريخ', 1],
        ['settings.decimals', 'عدد الأصفار العشرية', 1], ['settings.background', 'خلفية الشاشات المتحركة', 1],
        ['settings.deviceBg', 'اختيار خلفية من الجهاز / إزالتها', 1], ['settings.unitScale', 'حجم خلايا الوحدات', 1],
        ['settings.screenNames', 'تعديل مسمى الشاشات', 1], ['settings.sidebarOrder', 'تعديل ترتيب القائمة الجانبية', 1],
        ['settings.homeCards', 'تعديل ترتيب الشاشات في الشاشة الرئيسية وحجم كارت كل شاشة ونوع خطه وحجمه ولونه ولون خلفية زره', 1],
        ['settings.branding', 'تعديل اسم التطبيق وخطوطه وألوانه', 1], ['settings.designerName', 'تعديل اسم المصمم', 0],
        ['settings.editOwnData', 'تعديل بيانات المستخدم (اسمه وباسوورده)', 1]
      ]],
      ['users', 'المستخدمون والصلاحيات', [
        ['users.open', 'فتح نافذة المستخدمين', 1], ['users.add', 'إضافة مستخدم جديد', 0],
        ['users.editOthers', 'تعديل بيانات مستخدم آخر', 0], ['users.delete', 'حذف مستخدم', 0],
        ['users.permissions', 'الصلاحيات للمستخدمين (تحديد الصلاحيات)', 0],
        ['users.changeRole', 'تعيين دور مسؤول لمستخدم جديد', 0],
        ['users.select', 'تحديد المستخدمين بمربع التحديد', 0], ['users.bulkDelete', 'حذف المحدد من المستخدمين', 0]
      ]],
      ['invoiceDesign', 'تصميم الفواتير', [
        ['invoiceDesign.open', 'فتح تعديل شكل الفواتير', 0], ['invoiceDesign.a4', 'تصميم فواتير A4', 0],
        ['invoiceDesign.cashier80', 'تصميم كاشير 80', 0], ['invoiceDesign.cashier58', 'تصميم كاشير 58', 0],
        ['invoiceDesign.save', 'حفظ الاسم واللوجو والتصميم', 0], ['invoiceDesign.logo', 'تغيير / حذف اللوجو', 0],
        ['invoiceDesign.watermark', 'تغيير / حذف العلامة المائية', 0], ['invoiceDesign.reset', 'استعادة التصميم الافتراضي', 0]
      ]],
      ['excel', 'Excel والبيانات', [
        ['excel.bind', 'ربط ملف Excel بجانب التطبيق', 0], ['excel.exportTop', 'تصدير كامل البيانات (PDF / Excel) من الأعلى', 0],
        ['excel.importTop', 'استيراد كامل البيانات من الأعلى', 0], ['excel.exportMain', 'تصدير التخزين كملف Excel', 0],
        ['excel.importMain', 'استيراد التخزين من ملف Excel', 0],
        ['excel.shareChoose', 'تنفيذ زر اختيار الملف المشترك', 0],
        ['excel.shareOff', 'تنفيذ زر إيقاف المشاركة والتحول إلى ملف الحفظ الجانبي', 0],
        ['excel.shareChooseView', 'عرض زر اختيار الملف المشترك', 0],
        ['excel.shareOffView', 'عرض زر إيقاف المشاركة والتحول إلى ملف الحفظ الجانبي', 0]
      ]],
      ['entry', 'شاشة تعريف الأصناف', [
        ['entry.search', 'البحث بالباركود / رقم الصنف في الإدخال', 0], ['entry.save', 'حفظ تعريف الأصناف / التوريد', 0],
        ['entry.addUnit', 'إضافة وحدة (سطر) في الإدخال', 0], ['entry.deleteUnit', 'حذف وحدة محددة في الإدخال', 0],
        ['entry.selectUnit', 'تحديد الوحدات بمربع التحديد في الإدخال', 0], ['entry.addBarcode', 'إضافة باركود إضافي للوحدة', 0],
        ['entry.margin', 'هامش الربح ومربع قفل سعر البيع', 0], ['entry.prices', 'تعديل التكلفة وسعر البيع في الإدخال', 0],
        ['entry.clear', 'تفريغ حقول الإدخال', 0], ['entry.chooseSupplier', 'اختيار المورد في الإدخال', 0],
        ['entry.unitPicker', 'اختيار الوحدة من المنتقي', 0], ['entry.addCustomUnit', 'إضافة وحدة جديدة إلى قائمة الوحدات', 0],
        ['entry.clearUnitLine', 'إفراغ سطر الوحدة من المنتقي', 0]
      ]],
      ['sale', 'سندات البيع — إضافة وتعديل وحذف', [
        ['sale.search', 'البحث بالباركود في البيع', 1], ['sale.addLine', 'إضافة صنف للفاتورة', 1],
        ['sale.saveInvoice', 'حفظ الفاتورة', 1], ['sale.print', 'طباعة الفاتورة', 1],
        ['sale.salesLog', 'فتح سجل البيع', 1], ['sale.viewInvoice', 'فتح / عرض فاتورة بيع', 1],
        ['sale.rangePrint', 'طباعة من / الى (فواتير البيع)', 1], ['sale.rangeDelete', 'مسح من / الى (فواتير البيع)', 0],
        ['sale.resetCounter', 'تصفير عداد الفواتير', 0], ['sale.select', 'تحديد الفواتير / السطور بمربع التحديد', 1],
        ['sale.bulkDelete', 'حذف المحدد (بيع)', 0], ['sale.bulkPrint', 'طباعة المحدد (بيع)', 1],
        ['sale.edit', 'تعديل فاتورة بيع محفوظة', 1], ['sale.delete', 'حذف / إلغاء فاتورة بيع', 0],
        ['sale.deleteLine', 'حذف سطر من الفاتورة الحالية', 1], ['sale.clear', 'تفريغ حقول البيع', 1],
        ['sale.unitChoice', 'اختيار وحدة الصنف في البيع', 1]
      ]],
      ['disposal', 'سندات الإتلاف — إضافة وتعديل وحذف', [
        ['disposal.save', 'حفظ سند الإتلاف', 1], ['disposal.print', 'طباعة سند الإتلاف', 1],
        ['disposal.view', 'فتح / عرض سند إتلاف', 1],
        ['disposal.rangePrint', 'طباعة من / الى (سندات الإتلاف)', 1], ['disposal.rangeDelete', 'مسح من / الى (سندات الإتلاف)', 0],
        ['disposal.resetCounter', 'تصفير عداد سندات الإتلاف', 0], ['disposal.select', 'تحديد سندات الإتلاف / السطور بمربع التحديد', 1],
        ['disposal.bulkDelete', 'حذف المحدد (إتلاف)', 0], ['disposal.bulkPrint', 'طباعة المحدد (إتلاف)', 1],
        ['disposal.edit', 'تعديل سند إتلاف محفوظ', 1], ['disposal.delete', 'حذف / إلغاء سند إتلاف', 0],
        ['disposal.deleteLine', 'حذف سطر من سند الإتلاف الحالي', 1]
      ]],
      ['inventory', 'شاشة الجرد وتقرير الجرد', [
        ['inventory.reportPrint', 'طباعة تقرير الجرد', 1]
      ]],
      ['undel', 'شاشة إرجاع الحذف', [
        ['undel.restore', 'إرجاع السندات المحذوفة إلى فعال', 0],
        ['undel.print', 'طباعة سندات إرجاع الحذف', 1],
        ['undel.select', 'تحديد سندات إرجاع الحذف بمربع التحديد', 1]
      ]],
      ['returns', 'سندات مرتجع البيع — إضافة وتعديل وحذف', [
        ['returns.addLine', 'إضافة صنف للمرتجع', 1], ['returns.save', 'حفظ المرتجع', 1],
        ['returns.print', 'طباعة المرتجع', 1], ['returns.report', 'فتح تقرير مرتجعات البيع', 1],
        ['returns.view', 'عرض مرتجع بيع', 1], ['returns.rangePrint', 'طباعة من / الى (مرتجعات)', 1],
        ['returns.rangeDelete', 'مسح من / الى (مرتجعات)', 0], ['returns.counter', 'فتح عداد المرتجعات', 0],
        ['returns.clearCounter', 'مسح المرتجعات من العداد (المحدد / الكل)', 0],
        ['returns.select', 'تحديد المرتجعات بمربع التحديد', 1], ['returns.bulkDelete', 'حذف المحدد (مرتجعات)', 0],
        ['returns.bulkPrint', 'طباعة المحدد (مرتجعات)', 1], ['returns.edit', 'تعديل مرتجع بيع محفوظ', 0], ['returns.delete', 'حذف / إلغاء مرتجع بيع', 0],
        ['returns.deleteLine', 'حذف سطر من المرتجع الحالي', 1], ['returns.clear', 'تفريغ حقول المرتجعات', 1]
      ]],
      ['main', 'الشاشة الرئيسية والاستعلام', [
        ['main.query', 'الاستعلام عن صنف (باركود / رقم / اسم)', 1], ['main.clear', 'رجوع / مسح البحث في الاستعلام', 1],
        ['main.lowStock', 'تقرير ما قارب على الانتهاء', 1]
      ]],
      ['storage', 'شاشة التخزين والتعديل', [
        ['storage.search', 'البحث في التخزين', 1], ['storage.editItem', 'تعديل صنف من التخزين', 0],
        ['storage.deleteItem', 'حذف صنف من التخزين', 0], ['storage.select', 'تحديد الأصناف بمربع التحديد', 0],
        ['storage.bulkDelete', 'حذف المحدد من التخزين', 0], ['storage.barcodeList', 'عرض كل باركودات الوحدة', 1],
        ['storage.editSave', 'حفظ تعديلات الصنف', 0], ['storage.editAddUnit', 'إضافة وحدة أثناء تعديل الصنف', 0],
        ['storage.editDeleteUnit', 'حذف وحدة أثناء تعديل الصنف', 0], ['storage.editAddBarcode', 'إضافة باركود أثناء تعديل الصنف', 0],
        ['storage.editMargin', 'هامش الربح أثناء تعديل الصنف', 0],
        ['storage.lowStockSelect', 'تحديد أصناف تقرير ما قارب على الانتهاء', 0],
        ['storage.lowStockBulkDelete', 'حذف المحدد من تقرير ما قارب على الانتهاء', 0],
        ['storage.balancePrint', 'طباعة الأرصدة من التخزين', 1]
      ]],
      ['suppliers', 'شاشة الموردين', [
        ['suppliers.search', 'البحث عن مورد', 1], ['suppliers.add', 'إضافة مورد جديد', 0],
        ['suppliers.edit', 'تعديل مورد', 0], ['suppliers.delete', 'حذف مورد', 0],
        ['suppliers.select', 'تحديد الموردين بمربع التحديد', 0], ['suppliers.bulkDelete', 'حذف المحدد من الموردين', 0],
        ['suppliers.list', 'عرض قائمة الموردين', 1], ['suppliers.openAccount', 'فتح حساب المورد', 1],
        ['suppliers.viewSupplierReturnsReport', 'تقرير مرتجعات المورد من حسابه', 1]
      ]],
      ['supplierPay', 'سندات دفع المستحقات وحساب المورد — إضافة وتعديل وحذف', [
        ['supplier.payOpen', 'فتح نافذة دفع مستحق', 1], ['supplier.paySave', 'حفظ دفع مستحق', 0],
        ['supplier.paymentEdit', 'تعديل سند دفع مستحق', 0], ['supplier.paymentDelete', 'حذف / إلغاء سند دفع مستحق', 0],
        ['supplier.paymentView', 'عرض سند دفع مستحق', 1],
        ['supplier.paymentPrint', 'طباعة إثبات دفع', 1], ['supplier.payRangePrint', 'طباعة من / الى (مدفوعات المورد)', 1],
        ['supplier.payRangeDelete', 'مسح من / الى (مدفوعات المورد)', 0],
        ['supplier.resetReceiptCounter', 'تصفير عداد أرقام إثبات الدفع', 0],
        ['supplier.accountPrint', 'طباعة كامل حساب المورد', 1],
        ['supplier.select', 'تحديد المدفوعات بمربع التحديد', 0], ['supplier.bulkDelete', 'حذف المحدد من المدفوعات', 0]
      ]],
      ['supply', 'سندات فواتير التوريد — إضافة وتعديل وحذف', [
        ['supply.open', 'فتح نافذة فواتير التوريد', 1], ['supply.view', 'عرض فاتورة توريد', 1],
        ['supply.add', 'إضافة وحفظ فاتورة توريد جديدة', 1], ['supply.edit', 'تعديل فاتورة توريد محفوظة', 1],
        ['supply.print', 'طباعة فاتورة توريد', 1], ['supply.delete', 'حذف / إلغاء فاتورة توريد', 0],
        ['supply.deleteLine', 'حذف سطر من فاتورة التوريد الحالية', 1],
        ['supply.rangePrint', 'طباعة من / الى (توريد)', 1], ['supply.rangeDelete', 'مسح من / الى (توريد)', 0],
        ['supply.select', 'تحديد فواتير التوريد بمربع التحديد', 0], ['supply.bulkDelete', 'حذف المحدد من فواتير التوريد', 0]
      ]],
      ['supRet', 'سندات مرتجع المورد — إضافة وتعديل وحذف', [
        ['supRet.open', 'فتح مرتجع للمورد', 0], ['supRet.addLine', 'إضافة صنف إلى مرتجع المورد', 0],
        ['supRet.save', 'حفظ مرتجع المورد', 0], ['supRet.print', 'طباعة مرتجع المورد', 0],
        ['supRet.report', 'فتح تقرير مرتجعات الموردين', 0], ['supRet.view', 'عرض مرتجع مورد', 0],
        ['supRet.rangePrint', 'طباعة من / الى (مرتجع مورد)', 0], ['supRet.rangeDelete', 'مسح من / الى (مرتجع مورد)', 0],
        ['supRet.clearCounter', 'مسح مرتجعات المورد من العداد', 0], ['supRet.resetCounter', 'تصفير عداد مرتجعات الموردين', 0],
        ['supRet.edit', 'تعديل مرتجع مورد محفوظ / سطر منه', 0], ['supRet.delete', 'حذف / إلغاء مرتجع مورد', 0], ['supRet.deleteLine', 'حذف سطر من مرتجع المورد الحالي', 0],
        ['supRet.select', 'تحديد مرتجعات المورد بمربع التحديد', 0], ['supRet.bulkDelete', 'حذف المحدد (مرتجع مورد)', 0],
        ['supRet.bulkPrint', 'طباعة المحدد (مرتجع مورد)', 0], ['supRet.clear', 'تفريغ حقول مرتجع المورد', 0]
      ]],
      ['exchange', 'سندات تبديل السلع — إضافة وتعديل وحذف', [
        ['exchange.search', 'البحث في تبديل السلع', 0], ['exchange.addLine', 'إضافة إلى سند التبديل', 0],
        ['exchange.save', 'حفظ سند التبديل', 0], ['exchange.print', 'طباعة سند التبديل', 0],
        ['exchange.report', 'فتح تقرير سندات التبديل', 0], ['exchange.view', 'عرض سند تبديل', 0],
        ['exchange.rangePrint', 'طباعة من / الى (تبديل)', 0], ['exchange.rangeDelete', 'مسح من / الى (تبديل)', 0],
        ['exchange.counter', 'فتح عداد سندات التبديل', 0], ['exchange.clearCounter', 'مسح سندات التبديل من العداد', 0],
        ['exchange.edit', 'تعديل سند تبديل محفوظ / سطر منه', 0], ['exchange.delete', 'حذف / إلغاء سند تبديل', 0], ['exchange.addUnit', 'إضافة وحدة في التبديل', 0],
        ['exchange.deleteUnit', 'حذف وحدة محددة في التبديل', 0], ['exchange.selectUnit', 'تحديد الوحدات بمربع التحديد في التبديل', 0],
        ['exchange.deleteLine', 'حذف سطر من سند التبديل الحالي', 0],
        ['exchange.select', 'تحديد سندات التبديل بمربع التحديد', 0], ['exchange.bulkDelete', 'حذف المحدد (تبديل)', 0],
        ['exchange.bulkPrint', 'طباعة المحدد (تبديل)', 0], ['exchange.clear', 'تفريغ حقول التبديل', 0],
        ['exchange.chooseSupplier', 'اختيار المورد في التبديل', 0], ['exchange.margin', 'هامش الربح في التبديل', 0],
        ['exchange.unitPicker', 'اختيار الوحدة في التبديل', 0]
      ]],
      ['movements', 'حركات الأصناف', [
        ['movements.search', 'بحث وعرض حركات الأصناف', 1], ['movements.print', 'طباعة حركات الأصناف', 1],
        ['movements.clear', 'تفريغ حقول حركات الأصناف', 1]
      ]],
      ['reports', 'التقارير', [
        ['reports.tabSales', 'تبويب عرض المبيعات', 0], ['reports.tabPayments', 'تبويب عرض المدفوعات', 0],
        ['reports.tabSaleReturns', 'تبويب عرض مرتجعات البيع', 0], ['reports.tabSupplierReturns', 'تبويب عرض مرتجعات الموردين', 0],
        ['reports.tabExtra', 'تبويب مجاميع إضافية', 0], ['reports.printSummary', 'طباعة ملخص التقرير', 0],
        ['reports.exportExcel', 'تصدير التقرير Excel', 0],
        ['reports.periodSales', 'عرض مبيعات الفترة', 0], ['reports.periodSalesPrint', 'طباعة فواتير الفترة', 0],
        ['reports.periodReturns', 'عرض مرتجعات الفترة', 0], ['reports.periodReturnsPrint', 'طباعة مرتجعات الفترة', 0],
        ['reports.periodPayments', 'عرض مدفوعات الفترة', 0], ['reports.periodPaymentsPrint', 'طباعة مدفوعات الفترة', 0],
        ['reports.periodSupplierReturns', 'عرض مرتجع الموردين للفترة', 0], ['reports.periodSupplierReturnsPrint', 'طباعة مرتجع الموردين للفترة', 0],
        ['reports.openSalesLog', 'فتح فواتير البيع من التقارير', 0], ['reports.openReturns', 'فتح المرتجعات من التقارير', 0],
        ['reports.openPayments', 'فتح المدفوعات من التقارير', 0], ['reports.openSupplierReturns', 'فتح مرتجع الموردين من التقارير', 0],
        ['reports.select', 'تحديد سجلات التقارير بمربع التحديد', 0], ['reports.bulkDelete', 'حذف المحدد من التقارير', 0],
        ['reports.bulkPrint', 'طباعة المحدد من التقارير', 0]
      ]],
      ['printTypes', 'أنواع الطباعة', [
        ['print.a4', 'الطباعة على طابعة عادية A4', 1], ['print.roll80', 'الطباعة كاشير / رول 80mm', 1],
        ['print.roll58', 'الطباعة كاشير / رول 58mm', 1]
      ]]
    ];
    const PERM_LABELS = {};
    const PERM_LEGACY_DEFAULT = {};
    PERM_CATALOG.forEach(sec => sec[2].forEach(it => {
      PERM_LABELS[it[0]] = it[1];
      PERM_LEGACY_DEFAULT[it[0]] = !!it[2];
    }));
    const SCREEN_PERM = {
      homeScreen: 'screen.home',
      settingsScreen: 'screen.settings', mainScreen: 'screen.main', entryScreen: 'screen.entry',
      saleScreen: 'screen.sale', returnsScreen: 'screen.returns', storageScreen: 'screen.storage',
      suppliersScreen: 'screen.suppliers', reportsScreen: 'screen.reports',
      exchangeScreen: 'screen.exchange', movementsScreen: 'screen.movements'
    };
    // مفاتيح جديدة ترث اختيار المستخدم المحفوظ لمفتاحها القديم المقابل إن وُجد،
    // حتى لا يفقد مستخدم حالي صلاحية كان يملكها ولا يكتسب ما كان ممنوعاً عنه
    const PERM_ALIAS = {
      'screen.supply': 'supply.open', 'screen.supRet': 'supRet.report',
      'screen.payments': 'supplier.payOpen', 'supplier.paymentView': 'supplier.paymentPrint',
      // qa51: صلاحيات الإتلاف/الجرد الجديدة ترث اختيار البيع/التخزين المحفوظ
      // فلا يفقد مستخدم قائم (ومدير بصلاحيات محفوظة) ما كان يملكه ولا يكتسب ممنوعاً
      'screen.disposal': 'screen.sale', 'disposal.save': 'sale.saveInvoice',
      'disposal.print': 'sale.print', 'disposal.view': 'sale.viewInvoice',
      'disposal.rangePrint': 'sale.rangePrint', 'disposal.rangeDelete': 'sale.rangeDelete',
      'disposal.resetCounter': 'sale.resetCounter', 'disposal.select': 'sale.select',
      'disposal.bulkDelete': 'sale.bulkDelete', 'disposal.bulkPrint': 'sale.bulkPrint',
      'disposal.edit': 'sale.edit', 'disposal.delete': 'sale.delete',
      'disposal.deleteLine': 'sale.deleteLine',
      'screen.inventory': 'screen.storage', 'inventory.reportPrint': 'storage.balancePrint',
      // qa60: عرض إرجاع الحذف وطباعته يرثان الجرد، وإجراء الإرجاع نفسه بلا وراثة
      'screen.undel': 'screen.inventory', 'undel.print': 'inventory.reportPrint'
    };
    function allPermsTrue() {
      const p = {};
      Object.keys(PERM_LEGACY_DEFAULT).forEach(k => { p[k] = true; });
      return p;
    }
    function canDoFor(user, key) {
      if (!user || !key) return false;
      if (isDefaultMaster(user)) return true; // المسؤول الافتراضي كامل دائماً ولا يمكن قفله
      const p = user.permissions;
      const hasP = p && typeof p === 'object' && !Array.isArray(p);
      const pCount = hasP ? Object.keys(p).length : 0;
      // مسؤول غير افتراضي بلا تحديد محفوظ أصلاً: كل صلاحياته محددة تلقائياً
      if (user.role === 'admin' && !pCount) return true;
      if (hasP && Object.prototype.hasOwnProperty.call(p, key)) return !!p[key];
      const alias = PERM_ALIAS[key];
      if (alias && hasP && Object.prototype.hasOwnProperty.call(p, alias)) return !!p[alias];
      // qa45: كائن صلاحيات موجود (ولو جزئي/فارغ لمستخدم عادي) لا يمنح
      // افتراضيات قديمة؛ الافتراضي فقط لمن لا كائن له، أو كائن كامل قديم
      // (واجهة الحفظ تكتب كل المفاتيح) ينقصه مفتاح أُضيف لاحقاً
      if (user.role === 'admin') return false;
      if (hasP && pCount < 20) return false;
      return !!PERM_LEGACY_DEFAULT[key];
    }
    function canDo(key) { return canDoFor(currentUser, key); }
    function showPermDenied(key) {
      const label = key && PERM_LABELS[key] ? PERM_LABELS[key] : '';
      showToast('⛔ ليس لديك صلاحية للوصول' + (label ? ' إلى «' + label + '»' : '') + '. ارجع إلى مسؤول النظام.');
      try { SoundFX.warn(); } catch (e) {}
    }
    function closePermDeniedModal() {
      const modal = document.getElementById('permDeniedModal');
      if (modal) modal.classList.remove('open');
    }
    function requirePerm(key) {
      if (!key) return true;
      if (!currentUser) return false;
      if (canDo(key)) return true;
      showPermDenied(key);
      return false;
    }
    // qa38: صلاحيات مجتمعة برسالة تسمّي كل الناقص بدل فشل صامت نسبياً
    function requirePermsAll(keys) {
      if (!currentUser) return false;
      const missing = (keys || []).filter(k => !canDo(k));
      if (!missing.length) return true;
      showToast('⛔ هذه الطباعة تحتاج الصلاحيات معاً: ' +
        (keys || []).map(k => '«' + (PERM_LABELS[k] || k) + '»').join(' + ') +
        ' — الناقص عندك: ' + missing.map(k => '«' + (PERM_LABELS[k] || k) + '»').join('، ') +
        ' (إضافة إلى صلاحية نوع الورق عند اختيار الطابعة). ارجع إلى مسؤول النظام.');
      try { SoundFX.warn(); } catch (e) {}
      return false;
    }
    function requirePermAny(keys) {
      if (!currentUser) return false;
      if ((keys || []).some(k => canDo(k))) return true;
      showPermDenied((keys || [])[0]);
      return false;
    }
    function rangePermKey(section, mode) {
      const map = {
        sales: ['sale.rangePrint', 'sale.rangeDelete'], disposal: ['disposal.rangePrint', 'disposal.rangeDelete'], returns: ['returns.rangePrint', 'returns.rangeDelete'],
        payments: ['supplier.payRangePrint', 'supplier.payRangeDelete'],
        allPayments: ['supplier.paymentPrint', 'supplier.payRangeDelete'],
        supply: ['supply.rangePrint', 'supply.rangeDelete'],
        supplierReturns: ['supRet.rangePrint', 'supRet.rangeDelete'],
        exchange: ['exchange.rangePrint', 'exchange.rangeDelete']
      };
      const pair = map[section];
      return pair ? (mode === 'delete' ? pair[1] : pair[0]) : null;
    }
    const BULK_PERM = {
      currentInvoiceTableBody: ['sale.select', 'sale.bulkDelete', null],
      currentReturnTableBody: ['returns.select', 'returns.bulkDelete', null],
      storageTableBody: ['storage.select', 'storage.bulkDelete', null],
      lowStockTableBody: ['storage.lowStockSelect', 'storage.lowStockBulkDelete', null],
      suppliersTableBody: ['suppliers.select', 'suppliers.bulkDelete', null],
      supplierPaymentsTableBody: ['supplier.select', 'supplier.bulkDelete', 'supplier.paymentPrint'],
      supplierInvoicesTableBody: ['supply.select', 'supply.bulkDelete', 'supply.print'],
      usersTableBody: ['users.select', 'users.bulkDelete', null],
      salesLogTableBody: ['sale.select', 'sale.bulkDelete', 'sale.bulkPrint'],
      reportSalesPeriodBody: ['reports.select', 'reports.bulkDelete', 'reports.bulkPrint'],
      reportReturnsPeriodBody: ['reports.select', 'reports.bulkDelete', 'reports.bulkPrint'],
      reportPaymentsPeriodBody: ['reports.select', 'reports.bulkDelete', 'reports.bulkPrint'],
      returnsReportBody: ['returns.select', 'returns.bulkDelete', 'returns.bulkPrint'],
      paymentsReportBody: ['reports.select', 'reports.bulkDelete', 'reports.bulkPrint'],
      returnEditBody: ['returns.select', 'returns.bulkDelete', null],
      currentSupplierReturnTableBody: ['supRet.select', 'supRet.bulkDelete', 'supRet.print'],
      supplierReturnsReportBody: ['supRet.select', 'supRet.bulkDelete', 'supRet.bulkPrint'],
      reportSupplierReturnsPeriodBody: ['reports.select', 'reports.bulkDelete', 'reports.bulkPrint'],
      supplierReturnEditBody: ['supRet.select', 'supRet.bulkDelete', null],
      currentExchangeTableBody: ['exchange.select', 'exchange.bulkDelete', 'exchange.print'],
      exchangeReportBody: ['exchange.select', 'exchange.bulkDelete', 'exchange.bulkPrint'],
      exchangeEditBody: ['exchange.select', 'exchange.bulkDelete', null]
    };
    function bulkPermKey(tbodyId, kind) {
      const row = BULK_PERM[tbodyId];
      if (!row) return null;
      return kind === 'select' ? row[0] : (kind === 'print' ? row[2] : row[1]);
    }
    // ===== نافذة الصلاحيات للمستخدمين =====
    let permEditTargetName = null;
    function openPermissionsUsersModal() {
      if (!requirePerm('users.permissions')) return;
      SoundFX.view();
      renderPermissionsUsersTable();
      document.getElementById('permissionsUsersModal').classList.add('open');
    }
    function closePermissionsUsersModal() {
      document.getElementById('permissionsUsersModal').classList.remove('open');
    }
    function renderPermissionsUsersTable() {
      const tbody = document.getElementById('permissionsUsersTableBody');
      if (!tbody) return;
      tbody.innerHTML = users.filter(canSeeUser).map(u => `
        <tr>
          <td>${escHtml(u.username)}</td>
          <td>${isDefaultMaster(u) ? 'مسؤول افتراضي (كامل الصلاحيات دائماً)' : (u.role === 'admin' ? 'مسؤول (كل الصلاحيات محددة، ويغيّرها المسؤول الافتراضي)' : (u.permissions ? 'مستخدم عادي (صلاحيات محددة)' : 'مستخدم عادي (الافتراضي كما كان)'))}</td>
          <td>${isDefaultMaster(u) ? '—' : `<button type="button" class="btn-yellow mini-btn natural-btn" onclick="openPermissionsEditModal('${encArg(u.username)}')">تحديد الصلاحيات</button>`}</td>
        </tr>`).join('');
    }
    function showPermTab(sectionId) {
      document.querySelectorAll('#permissionsEditTabs .perm-tab-btn').forEach(b =>
        b.classList.toggle('active-tab', b.getAttribute('data-perm-tab') === sectionId));
      document.querySelectorAll('#permissionsEditList .perm-section').forEach(sec =>
        sec.classList.toggle('active-panel', sec.getAttribute('data-perm-section') === sectionId));
    }
    function openPermissionsEditModal(encodedUsername) {
      if (!requirePerm('users.permissions')) return;
      const username = decodeURIComponent(encodedUsername);
      const target = users.find(u => u.username.toLowerCase() === username.toLowerCase());
      if (!target) return;
      if (isDefaultMaster(target)) { SoundFX.warn(); showToast('⛔ المسؤول الافتراضي كامل الصلاحيات دائماً ولا تُحدَّد صلاحياته.'); return; }
      if (target.role === 'admin' && !isDefaultMaster(currentUser)) {
        SoundFX.warn(); showToast('⛔ صلاحيات المسؤول لا يغيّرها إلا المسؤول الافتراضي.'); return;
      }
      if (!isDefaultMaster(currentUser) && currentUser && currentUser.username.toLowerCase() === target.username.toLowerCase()) {
        SoundFX.warn(); showToast('⛔ لا يمكنك تعديل صلاحيات نفسك. ارجع إلى مسؤول النظام.'); return;
      }
      permEditTargetName = target.username;
      const isAdminTarget = target.role === 'admin';
      document.getElementById('permissionsEditTitle').textContent = 'تحديد الصلاحيات — ' + target.username;
      document.getElementById('permissionsEditNote').textContent = isAdminTarget
        ? 'هذا المستخدم مسؤول: كل صلاحياته محددة تلقائياً، والمسؤول الافتراضي يستطيع تغيير اختياراتها من هنا. كل قسم في تبويب بالأعلى.'
        : 'علّم مربع التحديد بجانب كل عنصر لتفعيل صلاحية الوصول إليه، وأزل التعليم لمنع الوصول. كل قسم في تبويب بالأعلى. الشاشة غير المصرّحة لا تظهر في القائمة أصلاً، وأي فعل غير مصرّح (تعديل أو حذف أو حفظ سند) لا يُنفَّذ وتظهر رسالة أنه ليس لديه صلاحية ويجب الرجوع لمسؤول النظام أولاً.';
      document.getElementById('permissionsEditTabs').innerHTML = PERM_CATALOG.map(sec =>
        `<button type="button" class="btn-yellow mini-btn natural-btn perm-tab-btn" data-perm-tab="${sec[0]}" onclick="showPermTab('${sec[0]}')">${escHtml(sec[1])}</button>`).join('');
      const box = document.getElementById('permissionsEditList');
      box.innerHTML = PERM_CATALOG.map(sec => `
        <div class="perm-section" data-perm-section="${sec[0]}">
          <div class="perm-section-head">
            <span class="perm-section-title">${escHtml(sec[1])}</span>
            <button type="button" class="btn-yellow mini-btn natural-btn" onclick="togglePermSection('${sec[0]}', true)">تحديد الكل</button>
            <button type="button" class="btn-yellow mini-btn natural-btn" onclick="togglePermSection('${sec[0]}', false)">إلغاء الكل</button>
          </div>
          <div class="perm-items">
            ${sec[2].map(it => `
              <label class="perm-item">
                <input type="checkbox" class="perm-chk" data-perm-key="${it[0]}" ${canDoFor(target, it[0]) ? 'checked' : ''} />
                <span>${escHtml(it[1])}</span>
              </label>`).join('')}
          </div>
        </div>`).join('');
      showPermTab(PERM_CATALOG[0][0]);
      SoundFX.view();
      document.getElementById('permissionsEditModal').classList.add('open');
    }
    function closePermissionsEditModal() {
      document.getElementById('permissionsEditModal').classList.remove('open');
      permEditTargetName = null;
    }
    function togglePermSection(sectionId, val) {
      document.querySelectorAll(`[data-perm-section="${sectionId}"] .perm-chk:not(:disabled)`).forEach(c => { c.checked = !!val; });
    }
    function toggleAllPerms(val) {
      document.querySelectorAll('#permissionsEditList .perm-chk:not(:disabled)').forEach(c => { c.checked = !!val; });
    }
    // qa43: سقف صلاحيات المانح — غير المسؤول الافتراضي لا يمنح ما لا يملكه،
    // ولا يعدّل صلاحيات نفسه أبداً (تصعيد صلاحيات)
    function permGrantCapExceeded(target, perms) {
      if (isDefaultMaster(currentUser)) return null;
      if (currentUser && target && currentUser.username.toLowerCase() === target.username.toLowerCase())
        return 'self';
      const over = Object.keys(perms || {}).filter(k => perms[k] && !canDo(k));
      return over.length ? over : null;
    }
    function savePermissionsEdit() {
      if (!requirePerm('users.permissions')) return;
      const target = users.find(u => permEditTargetName && u.username.toLowerCase() === permEditTargetName.toLowerCase());
      if (!target) return;
      if (isDefaultMaster(target)) { SoundFX.warn(); showToast('⛔ المسؤول الافتراضي كامل الصلاحيات دائماً ولا تُحدَّد صلاحياته.'); return; }
      if (target.role === 'admin' && !isDefaultMaster(currentUser)) {
        SoundFX.warn(); showToast('⛔ صلاحيات المسؤول لا يغيّرها إلا المسؤول الافتراضي.'); return;
      }
      const perms = {};
      document.querySelectorAll('#permissionsEditList .perm-chk').forEach(c => {
        perms[c.getAttribute('data-perm-key')] = !!c.checked;
      });
      if (!Object.keys(perms).length) return; // qa43: لا حفظ من قائمة فارغة
      const cap = permGrantCapExceeded(target, perms);
      if (cap === 'self') { SoundFX.warn(); showToast('⛔ لا يمكنك تعديل صلاحيات نفسك. ارجع إلى مسؤول النظام.'); return; }
      if (cap) { SoundFX.warn(); showToast('⛔ لا يمكنك منح صلاحيات لا تملكها أنت: ' + cap.map(k => '«' + (PERM_LABELS[k] || k) + '»').join('، ') + '. ارجع إلى مسؤول النظام.'); return; }
      target.permissions = perms;
      saveAllToLocalStorage();
      closePermissionsEditModal();
      renderPermissionsUsersTable();
      if (currentUser && currentUser.username.toLowerCase() === target.username.toLowerCase()) applyPermissions();
      SoundFX.save();
      showToast('✅ تم حفظ صلاحيات المستخدم: ' + target.username);
    }
    function resetPermissionsToLegacy() {
      if (!requirePerm('users.permissions')) return;
      const target = users.find(u => permEditTargetName && u.username.toLowerCase() === permEditTargetName.toLowerCase());
      if (!target || isDefaultMaster(target)) return;
      if (!isDefaultMaster(currentUser)) {
        // qa43: العودة للافتراضي القديم قد تمنح أوسع من المانح أو للنفس
        const legacy = {};
        Object.keys(PERM_LEGACY_DEFAULT).forEach(k => { legacy[k] = !!PERM_LEGACY_DEFAULT[k]; });
        const cap = permGrantCapExceeded(target, target.role === 'admin' ? allPermsTrue() : legacy);
        if (cap) { SoundFX.warn(); showToast('⛔ لا يمكنك إعادة صلاحيات أوسع مما تملكه أنت أو تعديل صلاحيات نفسك. ارجع إلى مسؤول النظام.'); return; }
      }
      if (target.role === 'admin') {
        if (!isDefaultMaster(currentUser)) { SoundFX.warn(); showToast('⛔ صلاحيات المسؤول لا يغيّرها إلا المسؤول الافتراضي.'); return; }
        target.permissions = allPermsTrue(); // افتراضي المسؤول: كل الصلاحيات محددة
      } else {
        delete target.permissions;
      }
      saveAllToLocalStorage();
      closePermissionsEditModal();
      renderPermissionsUsersTable();
      showToast('↺ عاد المستخدم إلى صلاحياته الافتراضية كما كانت: ' + target.username);
    }
    // ===== تعديل بيانات المستخدم (لنفسه، بعد فحص القديم) =====
    let editOwnDataVerified = false;
    function openEditOwnDataModal() {
      if (!currentUser || currentUser.role === 'admin') { SoundFX.warn(); showToast('⛔ «تعديل بيانات المستخدم» للمستخدم العادي فقط ليعدّل بياناته هو.'); return; }
      if (!requirePerm('settings.editOwnData')) return;
      editOwnDataVerified = false;
      ['editOwnOldUser', 'editOwnOldPass', 'editOwnNewUser', 'editOwnNewPass', 'editOwnNewPassConfirm'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
      });
      document.getElementById('editOwnDataError').style.display = 'none';
      document.getElementById('editOwnDataSecondHalf').style.display = 'none';
      SoundFX.view();
      document.getElementById('editOwnDataModal').classList.add('open');
      document.getElementById('editOwnOldUser').focus();
    }
    function closeEditOwnDataModal() {
      document.getElementById('editOwnDataModal').classList.remove('open');
      editOwnDataVerified = false;
    }
    function verifyEditOwnData() {
      if (!currentUser || currentUser.role === 'admin') { SoundFX.warn(); showToast('⛔ «تعديل بيانات المستخدم» للمستخدم العادي فقط ليعدّل بياناته هو.'); return; }
      if (!requirePerm('settings.editOwnData')) return;
      const oldU = toEnglishDigits(document.getElementById('editOwnOldUser').value).trim();
      const oldP = toEnglishDigits(document.getElementById('editOwnOldPass').value).trim();
      const err = document.getElementById('editOwnDataError');
      const ok = currentUser && oldU.toLowerCase() === currentUser.username.toLowerCase() &&
        verifyUserPassword(currentUser, oldP);
      if (!ok) {
        editOwnDataVerified = false;
        document.getElementById('editOwnDataSecondHalf').style.display = 'none';
        err.textContent = '⚠️ اسم المستخدم أو الباسوورد القديم غير صحيح، لن يظهر النصف الثاني حتى تُدخل البيانات الصحيحة.';
        err.style.display = 'block';
        SoundFX.warn();
        return;
      }
      editOwnDataVerified = true;
      err.style.display = 'none';
      document.getElementById('editOwnNewUser').value = currentUser.username;
      document.getElementById('editOwnDataSecondHalf').style.display = 'block';
      SoundFX.view();
      document.getElementById('editOwnNewUser').focus();
    }
    function saveEditOwnData() {
      if (!currentUser || currentUser.role === 'admin') { SoundFX.warn(); showToast('⛔ «تعديل بيانات المستخدم» للمستخدم العادي فقط ليعدّل بياناته هو.'); return; }
      if (!requirePerm('settings.editOwnData')) return;
      const err = document.getElementById('editOwnDataError');
      const fail = msg => { err.textContent = msg; err.style.display = 'block'; SoundFX.warn(); };
      if (!editOwnDataVerified || !currentUser) { fail('⚠️ أدخل اسم المستخدم والباسوورد القديم واضغط «استمرار» للفحص أولاً.'); return; }
      const newU = toEnglishDigits(document.getElementById('editOwnNewUser').value).trim();
      const newP = toEnglishDigits(document.getElementById('editOwnNewPass').value).trim();
      const newP2 = toEnglishDigits(document.getElementById('editOwnNewPassConfirm').value).trim();
      if (!newU || !newP) { fail('⚠️ أدخل اسم المستخدم الجديد والباسوورد الجديد.'); return; }
      if (newP !== newP2) { fail('⚠️ الباسوورد الجديد وتأكيده غير متطابقين.'); return; }
      if (newP.length < 4) { fail('⚠️ الباسوورد يجب ألا يقل عن 4 خانات.'); return; }
      if (users.some(u => u !== currentUser && u.username.toLowerCase() === newU.toLowerCase())) {
        fail('⚠️ اسم المستخدم الجديد مستخدم من قبل، اختر اسماً آخر.'); return;
      }
      const oldName = currentUser.username;
      if (oldName.toLowerCase() !== newU.toLowerCase() && userPrefsMap[oldName.toLowerCase()]) {
        userPrefsMap[newU.toLowerCase()] = userPrefsMap[oldName.toLowerCase()];
        delete userPrefsMap[oldName.toLowerCase()];
      }
      currentUser.username = newU;
      setUserPassword(currentUser, newP);
      saveAllToLocalStorage();
      closeEditOwnDataModal();
      updateUserBadgeText();
      renderUsersTable();
      SoundFX.save();
      showToast('✅ تم تعديل بيانات المستخدم وحفظها، وجلستك ما زالت مفتوحة.');
    }
    // ===== اعتراض الضغط على غير المصرّح: يظهر عادياً والضغط يُظهر الرسالة الكبيرة =====
    const PERM_BY_HANDLER = {
      openPermissionsUsersModal: 'users.permissions', openEditOwnDataModal: 'settings.editOwnData',
      openUsersModal: 'users.open', saveNewUser: 'users.add', deleteUserAccount: 'users.delete',
      openInvoiceDesignModal: 'invoiceDesign.open', saveInvoiceDesign: 'invoiceDesign.save',
      saveInvoiceDesignType: 'invoiceDesign.save', removeInvoiceLogo: 'invoiceDesign.logo',
      removeInvoiceWatermarkImage: 'invoiceDesign.watermark', resetInvoiceDesignTypeForm: 'invoiceDesign.reset',
      bindExcelFileSideBySide: 'excel.bind', mlShareChoose: 'excel.shareChoose', mlShareOff: 'excel.shareOff', openViewPermissionsModal: 'users.permissions', toggleExportMenu: 'excel.exportTop', exportAllData: 'excel.exportTop',
      triggerImportData: 'excel.importTop', exportToExcelFile: 'excel.exportMain', triggerImportExcel: 'excel.importMain',
      openCustomColorsModal: 'settings.colors', resetUserCustomColors: 'settings.colors',
      openUnitScaleModal: 'settings.unitScale', resetUnitScales: 'settings.unitScale',
      openScreenNamesModal: 'settings.screenNames', resetScreenNames: 'settings.screenNames',
      openSidebarOrderModal: 'settings.sidebarOrder', resetSidebarOrder: 'settings.sidebarOrder',
      openHomeCardsModal: 'settings.homeCards', resetHomeCards: 'settings.homeCards',
      openBrandingModal: 'settings.branding',
      saveNewItem: 'entry.save', addEntryUnitRow: 'entry.addUnit', removeSelectedEntryUnits: 'entry.deleteUnit',
      addEntryExtraBarcode: 'entry.addBarcode', clearEntryForm: 'entry.clear', openSupplierChooser: 'entry.chooseSupplier',
      addItemToCurrentInvoice: 'sale.addLine', saveCompleteInvoice: 'sale.saveInvoice',
      printLastSavedInvoice: 'sale.print', openSalesLogModal: 'sale.salesLog', resetInvoiceCounter: 'sale.resetCounter',
      clearSaleScreen: 'sale.clear',
      addItemToReturn: 'returns.addLine', saveReturnInvoice: 'returns.save', printLastSavedReturn: 'returns.print',
      openReturnsReport: 'returns.report', openReturnsCounter: 'returns.counter', clearReturnScreen: 'returns.clear',
      clearReturnsRun: 'returns.clearCounter',
      clearQueryFields: 'main.clear', openLowStockModal: 'main.lowStock',
      openAddSupplierModal: 'suppliers.add', addSupplierRecord: 'suppliers.add', saveSupplierEdit: 'suppliers.edit', triggerSuppliersImport: 'suppliers.add', handleSuppliersImportFile: 'suppliers.add',
      openSuppliersListModal: 'suppliers.list', openSelectedSupplierAccount: 'suppliers.openAccount',
      printSupplierAccount: 'supplier.accountPrint', r29BalancePrint: 'storage.balancePrint', r29DoBalancePrint: 'storage.balancePrint',
      r23Payments: 'supplier.payOpen',
      deleteSelectedSuppliersFromList: 'suppliers.bulkDelete',
      openPayDueModal: 'supplier.payOpen', addSupplierPayment: 'supplier.paySave',
      resetReceiptCounter: 'supplier.resetReceiptCounter',
      openSupplyInvoicesModal: 'supply.open',
      openSupplierReturnModal: 'supRet.open', addItemToSupplierReturn: 'supRet.addLine',
      saveSupplierReturnInvoice: 'supRet.save', printLastSavedSupplierReturn: 'supRet.print',
      clearSupplierReturnScreen: 'supRet.clear',
      clearSupplierReturnsRun: 'supRet.clearCounter', resetSupplierReturnCounter: 'supRet.resetCounter',
      addExchangeItemToInvoice: 'exchange.addLine', saveExchangeInvoice: 'exchange.save',
      printLastSavedExchange: 'exchange.print', openExchangeReport: 'exchange.report',
      openExchangeCounter: 'exchange.counter', addExchangeUnitRow: 'exchange.addUnit',
      removeSelectedExchangeUnits: 'exchange.deleteUnit', clearExchangeForm: 'exchange.clear',
      clearExchangeRun: 'exchange.clearCounter', openExchangeSupplierChooser: 'exchange.chooseSupplier',
      searchItemMovements: 'movements.search', printItemMovements: 'movements.print', clearMovementsForm: 'movements.clear',
      printReportsSummary: 'reports.printSummary', exportReportsExcel: 'reports.exportExcel',
      showReportSalesPeriod: 'reports.periodSales', printReportSalesPeriod: 'reports.periodSalesPrint',
      showReportReturnsPeriod: 'reports.periodReturns', printReportReturnsPeriod: 'reports.periodReturnsPrint',
      showReportPaymentsPeriod: 'reports.periodPayments', printReportPaymentsPeriod: 'reports.periodPaymentsPrint',
      showReportSupplierReturnsPeriod: 'reports.periodSupplierReturns',
      printReportSupplierReturnsPeriod: 'reports.periodSupplierReturnsPrint',
      openPaymentsReport: 'reports.openPayments',
      editAddUnitRow: 'storage.editAddUnit', editRemoveSelected: 'storage.editDeleteUnit', saveEditedItem: 'storage.editSave'
    };
    const PERM_BY_ID = {
      navSettingsBtn: 'screen.settings', navMainBtn: 'screen.main', navEntryBtn: 'screen.entry',
      navSaleBtn: 'screen.sale', navReturnsBtn: 'screen.returns', navStorageBtn: 'screen.storage',
      navSuppliersBtn: 'screen.suppliers', navReportsBtn: 'screen.reports',
      navExchangeBtn: 'screen.exchange', navMovementsBtn: 'screen.movements',
      langSelect: 'settings.lang', themeSelect: 'settings.theme', fontSelect: 'settings.font',
      menuHideDurationSelect: 'settings.menuHide', dateFormatSelect: 'settings.dateFormat',
      decimalPlacesSelect: 'settings.decimals', bgSelect: 'settings.background',
      chooseDeviceBgBtn: 'settings.deviceBg', clearDeviceBgBtn: 'settings.deviceBg', openToastSettingsBtn: 'settings.colors',
      newUserRole: 'users.changeRole',
      entryBarcodeSearch: 'entry.search', entryItemNo: 'entry.search', entryMarginLock: 'entry.margin',
      entryMarginPct: 'entry.margin',
      queryBarcode: 'main.query', queryItemNo: 'main.query', queryName: 'main.query',
      storageSearchItemNo: 'storage.search', storageSearchBarcode: 'storage.search', storageSearchName: 'storage.search',
      supSearchCode: 'suppliers.search', supSearchName: 'suppliers.search'
    };
    function assignPermAttributes() {
      document.querySelectorAll('[onclick],[onchange]').forEach(el => {
        if (el.hasAttribute('data-perm')) return;
        const code = (el.getAttribute('onclick') || '') + ';' + (el.getAttribute('onchange') || '');
        const m = code.match(/([A-Za-z_$][\w$]*)\s*\(/);
        if (m && PERM_BY_HANDLER[m[1]]) {
          let key = PERM_BY_HANDLER[m[1]];
          if (el.closest('#reportsScreen')) {
            if (m[1] === 'openSalesLogModal') key = 'reports.openSalesLog';
            if (m[1] === 'openReturnsReport') key = 'reports.openReturns';
            if (m[1] === 'openSupplierReturnsReport') key = 'reports.openSupplierReturns';
          } else if (m[1] === 'openSupplierReturnsReport') {
            key = el.closest('#supplierReturnModal') ? 'supRet.report' : 'suppliers.viewSupplierReturnsReport';
          }
          el.setAttribute('data-perm', key);
        }
      });
      Object.keys(PERM_BY_ID).forEach(id => {
        const el = document.getElementById(id);
        if (el) el.setAttribute('data-perm', PERM_BY_ID[id]);
      });
      // أزرار مسح/طباعة من-الى وتبويبات التقارير وأنواع تصميم الفواتير وأنواع الطباعة
      document.querySelectorAll('[onclick]').forEach(el => {
        const code = el.getAttribute('onclick') || '';
        let m = code.match(/openRangeAction\('(\w+)',\s*'(\w+)'\)/);
        if (m) { const k = rangePermKey(m[1], m[2]); if (k) el.setAttribute('data-perm', k); return; }
        m = code.match(/showReportTab\('(\w+)'\)/);
        if (m) {
          const tabs = { sales: 'reports.tabSales', payments: 'reports.tabPayments', saleReturns: 'reports.tabSaleReturns', supplierReturns: 'reports.tabSupplierReturns', extra: 'reports.tabExtra' };
          if (tabs[m[1]]) el.setAttribute('data-perm', tabs[m[1]]);
          return;
        }
        m = code.match(/openInvoiceDesignTypeModal\('(\w+)'\)/);
        if (m) { el.setAttribute('data-perm', 'invoiceDesign.' + m[1]); return; }
        m = code.match(/executeChosenPrint\('(\w+)'\)/);
        if (m) {
          const modes = { normal: 'print.a4', roll80: 'print.roll80', roll58: 'print.roll58' };
          if (modes[m[1]]) el.setAttribute('data-perm', modes[m[1]]);
        }
      });
    }
    document.addEventListener('click', function (e) {
      if (!currentUser) return;
      const el = e.target && e.target.closest ? e.target.closest('[data-perm]') : null;
      if (!el) return;
      const key = el.getAttribute('data-perm');
      if (canDo(key)) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (/executeChosenPrint\s*\(/.test(el.getAttribute('onclick') || '') && typeof closePrintChoiceModal === 'function') closePrintChoiceModal();
      showPermDenied(key);
    }, true);
    document.addEventListener('focusin', function (e) {
      const el = e.target;
      if (el && el.hasAttribute && el.hasAttribute('data-perm') && 'value' in el) el.dataset.permPrevValue = el.value;
    }, true);
    document.addEventListener('change', function (e) {
      if (!currentUser) return;
      const el = e.target;
      if (!el || !el.closest) return;
      // مربعات التحديد الجماعية ووحدات الإدخال/التبديل وقائمة الموردين
      let selKey = null;
      if (el.classList && (el.classList.contains('bulk-chk') || el.classList.contains('bulk-all'))) {
        const tb = el.closest('table') ? el.closest('table').querySelector('tbody') : null;
        selKey = tb ? bulkPermKey(tb.id, 'select') : null;
      } else if (el.classList && el.classList.contains('sup-list-sel')) selKey = 'suppliers.select';
      else if (el.id === 'supListSelAll') selKey = 'suppliers.select';
      else if (el.classList && el.classList.contains('unit-sel')) {
        selKey = (el.id || '').startsWith('ex') ? 'exchange.selectUnit' : 'entry.selectUnit';
      }
      if (selKey && !canDo(selKey)) {
        el.checked = !el.checked;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        showPermDenied(selKey);
        return;
      }
      const holder = el.closest('[data-perm]');
      if (holder && !canDo(holder.getAttribute('data-perm'))) {
        if ('value' in el && el.dataset.permPrevValue !== undefined) el.value = el.dataset.permPrevValue;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        showPermDenied(holder.getAttribute('data-perm'));
      }
    }, true);
    assignPermAttributes();

    function handleLogin() {
      const uname = toEnglishDigits(document.getElementById('loginUsername').value).trim();
      const pass = toEnglishDigits(document.getElementById('loginPassword').value).trim();
      const errorBox = document.getElementById('loginErrorAlert');

      const candidate = users.find(u => u.username.toLowerCase() === uname.toLowerCase());
      const matched = (candidate && verifyUserPassword(candidate, pass)) ? candidate : null;

      if (!matched) {
        errorBox.style.display = 'block';
        document.getElementById('loginPassword').value = '';
        document.getElementById('loginUsername').focus();
        SoundFX.warn();
        showToast(t('toastLoginError'));
        return;
      }

      errorBox.style.display = 'none';
      if (migrateUsersPasswords(users)) saveAllToLocalStorage();
      currentUser = matched;
      document.getElementById('loginUsername').value = '';
      document.getElementById('loginPassword').value = '';

      applyUserPreferences();
      applyPermissions();
      updateUserBadgeText();
      updateNextInvoiceBadge();
      SoundFX.login();
      showToast(`${t('toastWelcome')} ${currentUser.username}`);
      // qa38: أول شاشة مصرّحة هي الجديدة دائماً، لا القديمة المكررة أبداً
      if (typeof window.__openFirstAllowedScreen === 'function') window.__openFirstAllowedScreen();
      else showPermDenied('screen.main');
    }

    function updateUserBadgeText() {
      const badge = document.getElementById('currentUserBadge');
      if (typeof updateTopIoVisibility === 'function') updateTopIoVisibility();
      updateShareButtonsVisibility();
      if (!currentUser) { badge.style.display = 'inline-block'; badge.textContent = `👤 ${t('userBadgeLabel')}: —`; return; }
      badge.style.display = 'inline-block';
      badge.textContent = `👤 ${t('userBadgeLabel')}: ${currentUser.username} (${isMasterAdmin() ? t('roleAdmin') : t('roleUser')})`;
    }


    const VIEW_PERM_KEYS = [
      ['excel.shareChooseView', 'عرض زر اختيار الملف المشترك'],
      ['excel.shareOffView', 'عرض زر إيقاف المشاركة والتحول إلى ملف الحفظ الجانبي']
    ];
    function updateShareButtonsVisibility() {
      if (typeof refreshTopOrderBtn === 'function') refreshTopOrderBtn();
      const row = document.getElementById('shareBtnRow');
      const choose = document.getElementById('shareChooseBtn');
      const off = document.getElementById('shareOffBtn');
      const loggedIn = !!currentUser;
      const showChoose = loggedIn && canDo('excel.shareChooseView');
      const showOff = loggedIn && canDo('excel.shareOffView');
      if (choose) choose.style.display = showChoose ? '' : 'none';
      if (off) off.style.display = showOff ? '' : 'none';
      if (row) row.style.display = ''; // الغلاف display:contents ليعمل ترتيب الجزء العلوي، والإخفاء على الزرين نفسهما
    }
    function openViewPermissionsModal() {
      if (!requirePerm('users.permissions')) return;
      const sel = document.getElementById('viewPermUserSelect');
      sel.innerHTML = users.filter(canSeeUser).map(u =>
        `<option value="${escHtml(u.username)}">${escHtml(u.username)}${u.role === 'admin' ? ' (مسؤول)' : ''}</option>`).join('');
      renderViewPermissionsList();
      SoundFX.view();
      document.getElementById('viewPermissionsModal').classList.add('open');
    }
    function closeViewPermissionsModal() {
      document.getElementById('viewPermissionsModal').classList.remove('open');
    }
    function renderViewPermissionsList() {
      const sel = document.getElementById('viewPermUserSelect');
      const target = users.find(u => sel && u.username.toLowerCase() === String(sel.value).toLowerCase());
      const box = document.getElementById('viewPermissionsList');
      if (!target || !box) return;
      const isMasterTarget = isDefaultMaster(target);
      box.innerHTML = VIEW_PERM_KEYS.map(it => `
        <label class="perm-item">
          <input type="checkbox" class="view-perm-chk" data-perm-key="${it[0]}" ${canDoFor(target, it[0]) ? 'checked' : ''} ${isMasterTarget ? 'disabled' : ''} />
          <span>${escHtml(it[1])}</span>
        </label>`).join('') +
        (isMasterTarget ? '<div style="font-weight:700; opacity:.9;">المسؤول الافتراضي تظهر له كل الأزرار دائماً.</div>' : '');
    }
    function saveViewPermissions() {
      if (!requirePerm('users.permissions')) return;
      const sel = document.getElementById('viewPermUserSelect');
      const target = users.find(u => sel && u.username.toLowerCase() === String(sel.value).toLowerCase());
      if (!target) return;
      if (target.role === 'admin' && !isDefaultMaster(currentUser) && !isDefaultMaster(target)) {
        SoundFX.warn(); showToast('⛔ صلاحيات المسؤول لا يغيّرها إلا المسؤول الافتراضي.'); return;
      }
      if (!isDefaultMaster(target)) {
        if (!isDefaultMaster(currentUser) && currentUser && currentUser.username.toLowerCase() === target.username.toLowerCase()) {
          SoundFX.warn(); showToast('⛔ لا يمكنك تعديل صلاحيات نفسك. ارجع إلى مسؤول النظام.'); return;
        }
        const viewPerms = {};
        document.querySelectorAll('#viewPermissionsList .view-perm-chk').forEach(c => {
          viewPerms[c.getAttribute('data-perm-key')] = !!c.checked;
        });
        const viewCap = permGrantCapExceeded(target, viewPerms);
        if (viewCap) { SoundFX.warn(); showToast('⛔ لا يمكنك منح صلاحية عرض لا تملكها أنت. ارجع إلى مسؤول النظام.'); return; }
        if (!target.permissions || typeof target.permissions !== 'object') {
          target.permissions = target.role === 'admin' ? allPermsTrue() : {};
          if (target.role !== 'admin') Object.keys(PERM_LEGACY_DEFAULT).forEach(k => { target.permissions[k] = !!PERM_LEGACY_DEFAULT[k]; });
        }
        document.querySelectorAll('#viewPermissionsList .view-perm-chk').forEach(c => {
          target.permissions[c.getAttribute('data-perm-key')] = !!c.checked;
        });
      }
      saveAllToLocalStorage();
      closeViewPermissionsModal();
      if (currentUser && currentUser.username.toLowerCase() === target.username.toLowerCase()) applyPermissions();
      updateShareButtonsVisibility();
      SoundFX.save();
      showToast('✅ تم حفظ صلاحية عرض الأزرار للمستخدم: ' + target.username);
    }

    const NAV_SCREEN_PERM = {
      navHomeBtn: 'screen.home',
      navSettingsBtn: 'screen.settings', navMainBtn: 'screen.main', navEntryBtn: 'screen.entry',
      navSupplyBtn: 'screen.supply', navSaleBtn: 'screen.sale', navDisposalBtn: 'screen.disposal', navReturnsBtn: 'screen.returns',
      navSupRetBtn: 'screen.supRet', navStorageBtn: 'screen.storage', navInventoryBtn: 'screen.inventory', navUndelBtn: 'screen.undel', navSuppliersBtn: 'screen.suppliers',
      navPaymentsBtn: 'screen.payments', navReportsBtn: 'screen.reports',
      navExchangeBtn: 'screen.exchange', navMovementsBtn: 'screen.movements'
    };
    function applyScreenNavVisibility() {
      Object.keys(NAV_SCREEN_PERM).forEach(id => {
        const b = document.getElementById(id);
        if (b) b.style.display = (currentUser && canDo(NAV_SCREEN_PERM[id])) ? '' : 'none';
      });
    }
    // مرحلة 2: «تعديل بيانات المستخدم» يظهر فقط لمن بصلاحية مستخدم (غير مسؤول)،
    // وزر «المستخدمين» لا يراه غير المسؤول أبداً في شاشة الضبط
    function applySettingsRoleButtons() {
      const isAdmin = !!(currentUser && currentUser.role === 'admin');
      const editBtn = document.getElementById('editOwnDataBtn');
      if (editBtn) editBtn.style.display = (currentUser && !isAdmin) ? '' : 'none';
      const usersBtn = document.getElementById('openUsersModalBtn');
      if (usersBtn) usersBtn.style.display = isAdmin ? '' : 'none';
    }
    function applyPermissions() {
      applySettingsRoleButtons();
      applyScreenNavVisibility();
      // الجولة الأخيرة: غير المصرّح يظهر عادياً (لا إخفاء ولا تعطيل صامت)،
      // والضغط عليه يُظهر الرسالة الكبيرة ولا ينفّذ الفعل (اعتراض ضغط + منع داخل الدوال).
      document.querySelectorAll('[data-admin-only]').forEach(b => {
        b.disabled = false;
        b.classList.remove('locked-btn');
      });
      ['navEntryBtn', 'navExchangeBtn', 'navReportsBtn', 'exportExcelBtn', 'importExcelBtn',
       'addNewSupplierOpenBtn', 'addSupplierSubmitBtn', 'saveSupplierEditBtn', 'savePaymentBtn',
       'bindExcelBtn', 'openInvoiceDesignBtn', 'resetInvoiceCounterBtn', 'exportMenuBtn', 'importDataBtn']
        .forEach(id => {
          const b = document.getElementById(id);
          if (b) { b.disabled = false; b.classList.remove('locked-btn'); b.style.display = ''; }
        });
      document.querySelectorAll('.bulk-bar .bulk-del-btn, .bulk-bar .bulk-print-btn').forEach(b => {
        b.disabled = false;
        b.classList.remove('locked-btn');
      });
      if (typeof updateTopIoVisibility === 'function') updateTopIoVisibility();
      updateShareButtonsVisibility();
      applySidebarOrder();
      // qa38: سحب الصلاحية يُخرج من الشاشة المفتوحة فوراً — بما فيها حاوية
      // الشاشات الجديدة r23Screen (صلاحيتها في __r23ScreenPerm) — إلى أول
      // شاشة مصرّحة جديدة، فلا تبقى بيانات مكشوفة لمن سُحبت صلاحيته
      if (currentUser) {
        const active = document.querySelector('.screen-card.active');
        const activePerm = active
          ? (active.id === 'r23Screen' ? window.__r23ScreenPerm : SCREEN_PERM[active.id])
          : null;
        if (active && active.id !== 'loginScreen' && (!activePerm || !canDo(activePerm))) {
          if (typeof window.__openFirstAllowedScreen === 'function') window.__openFirstAllowedScreen();
        }
      }
      if (typeof renderHomeGrid === 'function' &&
          document.getElementById('homeScreen') &&
          document.getElementById('homeScreen').classList.contains('active')) renderHomeGrid();
      renderUsersTable();
      renderStorageTable();
      renderSuppliersTable();
      if (canDo('screen.reports') && document.getElementById('reportsScreen').classList.contains('active')) renderReports();
      applyScreenNavVisibility();
    }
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


// الطباعة: تصميم الفواتير بأنواعها
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 10625-11080) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ============================================================
    //  تعديل شكل الفواتير: العنوان / الخط / الحجم / الحدود / الهوامش
    // ============================================================
    const INVOICE_FONTS = {
      tahoma: "Tahoma, Arial, sans-serif",
      arial: "Arial, Tahoma, sans-serif",
      segoe: "'Segoe UI', Tahoma, Arial, sans-serif",
      traditional: "'Traditional Arabic', 'Times New Roman', serif",
      simplified: "'Simplified Arabic', Tahoma, Arial, sans-serif",
      andalus: "Andalus, 'Traditional Arabic', serif",
      sakkal: "'Sakkal Majalla', 'Traditional Arabic', serif",
      amiri: "Amiri, 'Traditional Arabic', serif",
      noto: "'Noto Naskh Arabic', 'Traditional Arabic', serif",
      cairo: "Cairo, Tahoma, Arial, sans-serif",
      tajawal: "Tajawal, Tahoma, Arial, sans-serif",
      times: "'Times New Roman', Times, serif",
      georgia: "Georgia, 'Times New Roman', serif",
      verdana: "Verdana, Tahoma, sans-serif",
      trebuchet: "'Trebuchet MS', Tahoma, sans-serif",
      courier: "'Courier New', Courier, monospace",
      mssans: "'Microsoft Sans Serif', Tahoma, Arial, sans-serif"
    };
    const INVOICE_BORDERS = {
      'solid-thick': 'border:2px solid #000;',
      'none': 'border:none;',
      'solid-thin': 'border:1px solid #000;',
      'solid-medium': 'border:1.5px solid #000;',
      'double': 'border:4px double #000;',
      'dashed': 'border:2px dashed #000;',
      'dotted': 'border:2px dotted #000;',
      'groove': 'border:4px groove #666;',
      'ridge': 'border:4px ridge #666;',
      'inset': 'border:4px inset #999;',
      'outset': 'border:4px outset #999;',
      'rounded': 'border:2px solid #000; border-radius:16px;',
      'double-rounded': 'border:4px double #000; border-radius:16px;',
      'dashed-rounded': 'border:2px dashed #000; border-radius:16px;',
      'thick-rounded': 'border:3px solid #000; border-radius:20px;',
      'shadow': 'border:2px solid #000; border-radius:10px; box-shadow:0 0 0 2px #fff, 0 0 0 4px #000;',
      'top-bottom': 'border:none; border-top:3px solid #000; border-bottom:3px solid #000;'
    };
    const DEFAULT_INVOICE_TYPE_DESIGN = {
      font: 'tahoma', fontSize: 14, border: 'solid-thick',
      marginTop: 8, marginBottom: 8, marginRight: 8, marginLeft: 8,
      watermarkType: 'none', watermarkText: '', watermarkImage: '', watermarkOpacity: 15,
      tableGapMm: 4
    };
    const INVOICE_DESIGN_TYPES = ['a4', 'cashier80', 'cashier58'];
    const INVOICE_DESIGN_TYPE_LABELS = { a4: 'فواتير A4', cashier80: 'كاشير 80', cashier58: 'كاشير 58' };
    const DEFAULT_INVOICE_DESIGN = {
      title: '', logo: '', logoPosition: 'above', logoSize: 80,
      a4: { ...DEFAULT_INVOICE_TYPE_DESIGN },
      cashier80: { ...DEFAULT_INVOICE_TYPE_DESIGN },
      cashier58: { ...DEFAULT_INVOICE_TYPE_DESIGN }
    };
    const INVOICE_LOGO_POSITIONS = ['above', 'beside-right', 'beside-left'];
    const INVOICE_WATERMARK_TYPES = ['none', 'text', 'image'];
    function validInvoiceLogo(v) {
      return typeof v === 'string' && v.length <= 1500000 &&
        /^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(v);
    }
    function invoiceLogoWidth(d, thermal) {
      const size = Math.round(clampNum(d && d.logoSize, 30, 200, 80));
      return thermal ? Math.min(size, 120) : size;
    }
    function clampNum(v, lo, hi, dflt) {
      const n = parseFloat(v);
      return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
    }
    function normalizeInvoiceTypeDesign(d) {
      d = (d && typeof d === 'object') ? d : {};
      const out = { ...DEFAULT_INVOICE_TYPE_DESIGN };
      if (INVOICE_FONTS[d.font]) out.font = d.font;
      if (INVOICE_BORDERS[d.border]) out.border = d.border;
      out.fontSize = Math.round(clampNum(d.fontSize, 1, 100, DEFAULT_INVOICE_TYPE_DESIGN.fontSize));
      ['marginTop', 'marginBottom', 'marginRight', 'marginLeft'].forEach(k => {
        out[k] = clampNum(d[k], 0, 40, DEFAULT_INVOICE_TYPE_DESIGN[k]);
      });
      if (INVOICE_WATERMARK_TYPES.includes(d.watermarkType)) out.watermarkType = d.watermarkType;
      out.watermarkText = String(d.watermarkText || '').trim().slice(0, 80);
      out.watermarkImage = validInvoiceLogo(d.watermarkImage) ? d.watermarkImage : '';
      out.watermarkOpacity = Math.round(clampNum(d.watermarkOpacity, 1, 100, DEFAULT_INVOICE_TYPE_DESIGN.watermarkOpacity));
      out.tableGapMm = Math.round(clampNum(d.tableGapMm, 0, 20, DEFAULT_INVOICE_TYPE_DESIGN.tableGapMm) * 2) / 2;
      return out;
    }
    function normalizeInvoiceDesign(d) {
      d = (d && typeof d === 'object') ? d : {};
      const out = {
        title: String(d.title || '').trim().slice(0, 80),
        logo: validInvoiceLogo(d.logo) ? d.logo : '',
        logoPosition: INVOICE_LOGO_POSITIONS.includes(d.logoPosition) ? d.logoPosition : 'above',
        logoSize: Math.round(clampNum(d.logoSize, 30, 200, DEFAULT_INVOICE_DESIGN.logoSize))
      };
      const hasPerType = INVOICE_DESIGN_TYPES.some(k => d[k] && typeof d[k] === 'object');
      if (hasPerType) {
        // شكل جديد: خيارات مستقلة لكل نوع
        INVOICE_DESIGN_TYPES.forEach(k => { out[k] = normalizeInvoiceTypeDesign(d[k]); });
      } else {
        // شكل قديم (مجموعة خيارات واحدة): تُنسخ إلى الأنواع الثلاثة
        const legacy = normalizeInvoiceTypeDesign(d);
        INVOICE_DESIGN_TYPES.forEach(k => { out[k] = { ...legacy }; });
      }
      return out;
    }
    // تصميم مسطح مدمج (المشترك + خيارات النوع) للاستخدام في الطباعة والمعاينة
    function getInvoiceTypeDesign(type) {
      const d = getInvoiceDesign();
      const key = INVOICE_DESIGN_TYPES.includes(type) ? type : 'a4';
      return {
        title: d.title, logo: d.logo, logoPosition: d.logoPosition, logoSize: d.logoSize,
        ...normalizeInvoiceTypeDesign(d[key])
      };
    }
    invoiceDesign = normalizeInvoiceDesign(loadStoredObject(STORAGE_KEYS.INVOICE_DESIGN));
    function getInvoiceDesign() {
      if (!invoiceDesign) invoiceDesign = normalizeInvoiceDesign(null);
      return invoiceDesign;
    }
    function invoiceFontStack(design) { const d = design || getInvoiceTypeDesign('a4'); return INVOICE_FONTS[d.font] || INVOICE_FONTS.tahoma; }
    function invoiceBorderCss(design) { const d = design || getInvoiceTypeDesign('a4'); return INVOICE_BORDERS[d.border] || INVOICE_BORDERS['solid-thick']; }
    function invoiceTableGapMm(design, thermal) {
      const d = design || getInvoiceTypeDesign('a4');
      const gap = Math.round(clampNum(d && d.tableGapMm, 0, 20, DEFAULT_INVOICE_TYPE_DESIGN.tableGapMm) * 2) / 2;
      return thermal ? Math.min(gap, 8) : gap;
    }
    function invoiceA4Style(maxWidth) {
      const d = getInvoiceTypeDesign('a4');
      return `direction: rtl; font-family: ${invoiceFontStack(d)}; font-size: ${d.fontSize}px; line-height: 1.15; max-width: ${maxWidth || 720}px; margin: auto; ${invoiceBorderCss(d)} padding: ${invoiceTableGapMm(d, false)}mm; box-sizing: border-box; color:#000; background:#fff; print-color-adjust: exact; -webkit-print-color-adjust: exact;`;
    }
    function invoiceThermalFontSize(d) {
      d = d || getInvoiceTypeDesign('cashier80');
      return Math.max(1, Math.min(32, Math.round(clampNum(d.fontSize, 1, 100, 14))));
    }
    function invoiceWatermarkHtml(design, thermal) {
      const d = design || getInvoiceTypeDesign(thermal ? 'cashier80' : 'a4');
      if (!d || d.watermarkType === 'none') return '';
      const opacity = (Math.round(clampNum(d.watermarkOpacity, 1, 100, 15)) / 100).toFixed(2);
      const cls = 'inv-watermark' + (thermal ? ' inv-watermark-thermal' : '');
      if (d.watermarkType === 'image') {
        if (!validInvoiceLogo(d.watermarkImage)) return '';
        return `<div class="${cls}" aria-hidden="true" style="opacity:${opacity};"><img src="${escHtml(d.watermarkImage)}" alt="" /></div>`;
      }
      const txt = String(d.watermarkText || '').trim();
      if (!txt) return '';
      const size = thermal
        ? Math.max(20, Math.min(36, Math.round(d.fontSize * 2.2)))
        : Math.max(32, Math.min(90, Math.round(d.fontSize * 4)));
      return `<div class="${cls}" aria-hidden="true" style="opacity:${opacity};"><span class="inv-watermark-text" style="font-size:${size}px;">${escHtml(txt)}</span></div>`;
    }
    // يغلّف محتوى فاتورة واحدة بالعلامة المائية (لكل فاتورة على حدة في الطباعة من/الى)
    function wrapInvoiceWatermark(innerHtml, thermal, design) {
      const wm = invoiceWatermarkHtml(design, thermal);
      if (!wm) return innerHtml;
      return `<div class="inv-watermark-wrap">${wm}<div class="inv-watermark-content">${innerHtml}</div></div>`;
    }
    function invoiceLogoImgHtml(d, thermal) {
      if (!d || !validInvoiceLogo(d.logo)) return '';
      const w = invoiceLogoWidth(d, thermal);
      return `<img src="${escHtml(d.logo)}" alt="" style="width:${w}px; max-width:100%; height:auto; object-fit:contain;" />`;
    }
    function invoiceHeadingHtml(docType, marginBottom, design) {
      const d = design || getInvoiceTypeDesign('a4');
      const mb = marginBottom === undefined ? 6 : marginBottom;
      const hSize = Math.min(48, Math.max(2, +(d.fontSize * 1.45).toFixed(1)));
      const subSize = Math.min(36, Math.max(2, +(d.fontSize * 1.12).toFixed(1)));
      const img = invoiceLogoImgHtml(d, false);
      if (!img) {
        if (d.title) {
          return `<h2 style="text-align:center; margin:0 0 2px; font-size:${hSize}px;">${escHtml(d.title)}</h2><div style="text-align:center; font-weight:900; font-size:${subSize}px; margin-bottom:${mb}px;">${escHtml(docType)}</div>`;
        }
        return `<h2 style="text-align:center; margin:0 0 ${mb}px; font-size:${hSize}px;">${escHtml(docType)} - Master-Leader</h2>`;
      }
      const nameHtml = `<div><h2 style="text-align:center; margin:0 0 2px; font-size:${hSize}px;">${escHtml(d.title || 'Master-Leader')}</h2><div style="text-align:center; font-weight:900; font-size:${subSize}px;">${escHtml(docType)}</div></div>`;
      if (d.logoPosition === 'beside-right' || d.logoPosition === 'beside-left') {
        const dir = d.logoPosition === 'beside-left' ? 'row-reverse' : 'row';
        return `<div style="display:flex; flex-direction:${dir}; align-items:center; justify-content:center; gap:12px; margin-bottom:${mb}px;">${img}${nameHtml}</div>`;
      }
      return `<div style="text-align:center; margin-bottom:${mb}px;"><div style="margin-bottom:4px;">${img}</div>${nameHtml}</div>`;
    }
    function invoiceThermalHeaderHtml(docType, design) {
      const d = design || getInvoiceTypeDesign('cashier80');
      const img = invoiceLogoImgHtml(d, true);
      const nameHtml = `<div><div class="tr-title">${escHtml(d.title || 'Master-Leader')}</div><div class="tr-subtitle">${escHtml(docType)}</div></div>`;
      if (!img) return `<div class="tr-header">${nameHtml}</div>`;
      if (d.logoPosition === 'beside-right' || d.logoPosition === 'beside-left') {
        const dir = d.logoPosition === 'beside-left' ? 'row-reverse' : 'row';
        return `<div class="tr-header" style="display:flex; flex-direction:${dir}; align-items:center; justify-content:center; gap:8px;">${img}${nameHtml}</div>`;
      }
      return `<div class="tr-header"><div style="margin-bottom:4px;">${img}</div>${nameHtml}</div>`;
    }
    function invoiceThermalStyle(type) {
      const d = getInvoiceTypeDesign(type === 'cashier58' ? 'cashier58' : 'cashier80');
      const size = invoiceThermalFontSize(d);
      const _gap = invoiceTableGapMm(d, true);
      return `font-family: ${invoiceFontStack(d)}; font-size: ${size}px; line-height: 1.15; ${invoiceBorderCss(d)} padding: 0 ${_gap}mm ${_gap}mm; margin-top: 0; box-sizing: border-box; print-color-adjust: exact; -webkit-print-color-adjust: exact;`;
    }
    function invoicePageMarginsCss(typeOrThermal) {
      const type = typeof typeOrThermal === 'string' ? typeOrThermal : (typeOrThermal ? 'cashier80' : 'a4');
      const thermal = type !== 'a4';
      const d = getInvoiceTypeDesign(type);
      const cap = thermal ? 5 : 40;
      // الكاشير يبدأ من أول الصفحة دائماً: لا هامش علوي مهما كان التصميم
      const m = [thermal ? 0 : d.marginTop, d.marginRight, d.marginBottom, d.marginLeft]
        .map(v => Math.min(cap, Math.max(0, v)) + 'mm').join(' ');
      return m;
    }
    let stagedInvoiceLogo = '';
    let stagedInvoiceWatermarkImage = '';
    let currentInvoiceDesignType = 'a4';
    function onInvoiceFontSizeInput(v) {
      if (String(v).trim() === '') return;
      const n = Math.round(clampNum(v, 1, 100, 14));
      document.getElementById('invDesignFontSize').value = String(n);
      document.getElementById('invDesignFontSizeRange').value = String(n);
      updateInvoiceDesignPreview();
    }
    function onInvoiceTableGapInput(v) {
      if (String(v).trim() === '') return;
      const n = Math.round(clampNum(v, 0, 20, DEFAULT_INVOICE_TYPE_DESIGN.tableGapMm) * 2) / 2;
      document.getElementById('invDesignTableGap').value = String(n);
      document.getElementById('invDesignTableGapRange').value = String(n);
      updateInvoiceDesignPreview();
    }
    function readInvoiceDesignSharedForm() {
      return {
        title: String(document.getElementById('invDesignTitle').value || '').trim().slice(0, 80),
        logo: validInvoiceLogo(stagedInvoiceLogo) ? stagedInvoiceLogo : '',
        logoPosition: INVOICE_LOGO_POSITIONS.includes(document.getElementById('invDesignLogoPosition').value)
          ? document.getElementById('invDesignLogoPosition').value : 'above',
        logoSize: Math.round(clampNum(document.getElementById('invDesignLogoSize').value, 30, 200, 80))
      };
    }
    function readInvoiceDesignTypeForm() {
      return normalizeInvoiceTypeDesign({
        watermarkType: document.getElementById('invDesignWatermarkType').value,
        watermarkText: document.getElementById('invDesignWatermarkText').value,
        watermarkImage: stagedInvoiceWatermarkImage,
        watermarkOpacity: document.getElementById('invDesignWatermarkOpacity').value,
        font: document.getElementById('invDesignFont').value,
        fontSize: document.getElementById('invDesignFontSize').value,
        border: document.getElementById('invDesignBorder').value,
        tableGapMm: document.getElementById('invDesignTableGap').value,
        marginTop: document.getElementById('invDesignMarginTop').value,
        marginBottom: document.getElementById('invDesignMarginBottom').value,
        marginRight: document.getElementById('invDesignMarginRight').value,
        marginLeft: document.getElementById('invDesignMarginLeft').value
      });
    }
    function fillInvoiceDesignSharedForm(d) {
      stagedInvoiceLogo = validInvoiceLogo(d.logo) ? d.logo : '';
      document.getElementById('invDesignLogoFile').value = '';
      document.getElementById('invDesignLogoPosition').value = d.logoPosition || 'above';
      document.getElementById('invDesignLogoSize').value = String(d.logoSize || 80);
      document.getElementById('invDesignTitle').value = d.title || '';
      updateInvoiceDesignSharedPreview();
    }
    function fillInvoiceDesignTypeForm(opts) {
      const d = normalizeInvoiceTypeDesign(opts);
      stagedInvoiceWatermarkImage = validInvoiceLogo(d.watermarkImage) ? d.watermarkImage : '';
      document.getElementById('invDesignWatermarkFile').value = '';
      document.getElementById('invDesignWatermarkType').value = d.watermarkType;
      document.getElementById('invDesignWatermarkText').value = d.watermarkText;
      document.getElementById('invDesignWatermarkOpacity').value = String(d.watermarkOpacity);
      document.getElementById('invDesignFont').value = d.font;
      document.getElementById('invDesignFontSize').value = String(d.fontSize);
      document.getElementById('invDesignFontSizeRange').value = String(d.fontSize);
      document.getElementById('invDesignBorder').value = d.border;
      document.getElementById('invDesignTableGap').value = String(d.tableGapMm);
      document.getElementById('invDesignTableGapRange').value = String(d.tableGapMm);
      document.getElementById('invDesignMarginTop').value = d.marginTop;
      document.getElementById('invDesignMarginBottom').value = d.marginBottom;
      document.getElementById('invDesignMarginRight').value = d.marginRight;
      document.getElementById('invDesignMarginLeft').value = d.marginLeft;
      document.getElementById('invDesignMarginPreset').value = 'custom';
      updateInvoiceDesignPreview();
    }
    function updateInvoiceDesignSharedPreview() {
      const d = readInvoiceDesignSharedForm();
      document.getElementById('invDesignLogoSizeVal').textContent = d.logoSize;
      const thumb = document.getElementById('invDesignLogoThumb');
      const none = document.getElementById('invDesignLogoNone');
      if (d.logo) { thumb.src = d.logo; thumb.style.display = ''; none.style.display = 'none'; }
      else { thumb.removeAttribute('src'); thumb.style.display = 'none'; none.style.display = ''; }
    }
    function updateInvoiceDesignPreview() {
      const thermal = currentInvoiceDesignType !== 'a4';
      const d = { ...readInvoiceDesignSharedForm(), ...readInvoiceDesignTypeForm() };
      const box = document.getElementById('invDesignPreview');
      const wrap = document.getElementById('invDesignPreviewWrap');
      if (!box || !wrap) return;
      const effSize = thermal ? invoiceThermalFontSize(d) : d.fontSize;
      const previewSize = effSize <= 22 ? effSize : Math.min(30, 22 + (effSize - 22) * 0.1);
      const gap = invoiceTableGapMm(d, thermal);
      box.style.cssText = `direction:rtl; color:#000; background:#fff; text-align:center; font-family:${INVOICE_FONTS[d.font]}; font-size:${previewSize}px; line-height:1.15; padding:${gap}mm; box-sizing:border-box; position:relative; overflow:hidden; ${INVOICE_BORDERS[d.border]}`;
      document.getElementById('invDesignPreviewWatermark').innerHTML = invoiceWatermarkHtml(d, thermal);
      document.getElementById('invDesignFontSizeVal').textContent = d.fontSize;
      document.getElementById('invDesignTableGapVal').textContent = d.tableGapMm;
      document.getElementById('invDesignWatermarkOpacityVal').textContent = d.watermarkOpacity;
      const wmThumb = document.getElementById('invDesignWatermarkThumb');
      const wmNone = document.getElementById('invDesignWatermarkNone');
      if (d.watermarkImage) { wmThumb.src = d.watermarkImage; wmThumb.style.display = ''; wmNone.style.display = 'none'; }
      else { wmThumb.removeAttribute('src'); wmThumb.style.display = 'none'; wmNone.style.display = ''; }
      const px = v => Math.round(Math.min(thermal ? 5 : 40, Math.max(0, v)) * 2) + 'px';
      wrap.style.padding = `${px(d.marginTop)} ${px(d.marginRight)} ${px(d.marginBottom)} ${px(d.marginLeft)}`;
      wrap.style.maxWidth = currentInvoiceDesignType === 'cashier58' ? '270px'
        : currentInvoiceDesignType === 'cashier80' ? '350px' : '';
      wrap.style.marginLeft = wrap.style.marginRight = thermal ? 'auto' : '';
      document.getElementById('invDesignPreviewHeader').innerHTML = thermal
        ? invoiceThermalHeaderHtml('فاتورة مبيعات', d)
        : invoiceHeadingHtml('فاتورة مبيعات', 6, d);
      updateInvoiceDesignSharedPreview();
    }
    function removeInvoiceLogo() {
      if (!requirePerm('invoiceDesign.logo')) return;
      stagedInvoiceLogo = '';
      document.getElementById('invDesignLogoFile').value = '';
      updateInvoiceDesignSharedPreview();
    }
    function removeInvoiceWatermarkImage() {
      if (!requirePerm('invoiceDesign.watermark')) return;
      stagedInvoiceWatermarkImage = '';
      document.getElementById('invDesignWatermarkFile').value = '';
      updateInvoiceDesignPreview();
    }
    function processInvoiceDesignImage(input, maxDim, onDone, label) {
      const file = input.files && input.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type || '')) {
        SoundFX.warn(); showToast('⚠️ اختر ملف صورة صالحاً ' + label + '.');
        input.value = ''; return;
      }
      if (file.size > 12 * 1024 * 1024) {
        SoundFX.warn(); showToast('⚠️ الصورة كبيرة جداً، اختر صورة أصغر من 12 ميجابايت.');
        input.value = ''; return;
      }
      const reader = new FileReader();
      reader.onerror = () => { SoundFX.warn(); showToast('⚠️ تعذّرت قراءة الصورة.'); input.value = ''; };
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => { SoundFX.warn(); showToast('⚠️ تعذّرت قراءة الصورة، جرّب صورة أخرى.'); input.value = ''; };
        img.onload = () => {
          try {
            const make = (dim, type, quality) => {
              const scale = Math.min(1, dim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
              const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
              const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
              const canvas = document.createElement('canvas');
              canvas.width = w; canvas.height = h;
              const ctx = canvas.getContext('2d');
              if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
              ctx.drawImage(img, 0, 0, w, h);
              return canvas.toDataURL(type, quality);
            };
            const keepAlpha = /png|webp|gif/.test(file.type || '');
            let dataUrl = keepAlpha ? make(maxDim, 'image/png') : make(maxDim, 'image/jpeg', 0.85);
            if (dataUrl.length > 900000) dataUrl = make(Math.round(maxDim * 0.66), keepAlpha ? 'image/png' : 'image/jpeg', 0.82);
            if (dataUrl.length > 900000) dataUrl = make(300, 'image/jpeg', 0.8);
            if (!validInvoiceLogo(dataUrl)) throw new Error('image too large');
            onDone(dataUrl);
          } catch (e) {
            SoundFX.warn(); showToast('⚠️ تعذّر تجهيز الصورة، جرّب صورة أصغر.');
            input.value = '';
          }
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    }
    function onInvoiceLogoSelected(input) {
      if (!requirePerm('invoiceDesign.logo')) return;
      processInvoiceDesignImage(input, 600, dataUrl => {
        stagedInvoiceLogo = dataUrl;
        updateInvoiceDesignSharedPreview();
        showToast('✅ تم اختيار اللوجو، اضغط «حفظ الاسم واللوجو» لتطبيقه على الفواتير.');
      }, 'للوجو');
    }
    function onInvoiceWatermarkSelected(input) {
      if (!requirePerm('invoiceDesign.watermark')) return;
      processInvoiceDesignImage(input, 800, dataUrl => {
        stagedInvoiceWatermarkImage = dataUrl;
        document.getElementById('invDesignWatermarkType').value = 'image';
        updateInvoiceDesignPreview();
        showToast('✅ تم اختيار صورة العلامة المائية، اضغط حفظ لتطبيقها على الفواتير.');
      }, 'للعلامة المائية');
    }
    function applyInvoiceMarginPreset(name) {
      const presets = {
        narrow: [6, 6, 6, 6], normal: [12, 12, 12, 12],
        moderate: [25, 19, 25, 19], wide: [25, 25, 25, 25]
      };
      const pr = presets[name];
      if (!pr) return;
      document.getElementById('invDesignMarginTop').value = pr[0];
      document.getElementById('invDesignMarginBottom').value = pr[2];
      document.getElementById('invDesignMarginRight').value = pr[1];
      document.getElementById('invDesignMarginLeft').value = pr[3];
      updateInvoiceDesignPreview();
    }
    function persistInvoiceDesign(nextDesign) {
      try {
        localStorage.setItem(STORAGE_KEYS.INVOICE_DESIGN, JSON.stringify(nextDesign));
      } catch (e) {
        SoundFX.warn();
        showToast('⚠️ تعذّر حفظ شكل الفواتير في المتصفح، ربما اللوجو أو صورة العلامة المائية كبيرة أو المساحة ممتلئة.');
        return false;
      }
      invoiceDesign = nextDesign;
      return true;
    }
    function openInvoiceDesignModal() {
      if (!requirePerm('invoiceDesign.open')) return;
      fillInvoiceDesignSharedForm(getInvoiceDesign());
      document.getElementById('invoiceDesignModal').classList.add('open');
    }
    function closeInvoiceDesignModal() {
      document.getElementById('invoiceDesignTypeModal').classList.remove('open');
      document.getElementById('invoiceDesignModal').classList.remove('open');
    }
    function saveInvoiceDesign() {
      if (!requirePerm('invoiceDesign.save')) return;
      // يحفظ المشترك فقط (اسم المخزن واللوجو) ويبقي خيارات الأنواع كما هي
      const nextDesign = normalizeInvoiceDesign({ ...getInvoiceDesign(), ...readInvoiceDesignSharedForm() });
      if (!persistInvoiceDesign(nextDesign)) return;
      closeInvoiceDesignModal();
      SoundFX.save();
      showToast('✅ تم حفظ اسم المخزن واللوجو، وسيُطبقان على كل أنواع الفواتير.');
    }
    function openInvoiceDesignTypeModal(type) {
      if (!requirePerm('invoiceDesign.' + type)) return;
      currentInvoiceDesignType = INVOICE_DESIGN_TYPES.includes(type) ? type : 'a4';
      document.getElementById('invDesignTypeTitle').textContent =
        '🧾 خيارات ' + INVOICE_DESIGN_TYPE_LABELS[currentInvoiceDesignType];
      fillInvoiceDesignTypeForm(getInvoiceDesign()[currentInvoiceDesignType]);
      document.getElementById('invoiceDesignTypeModal').classList.add('open');
    }
    function closeInvoiceDesignTypeModal() {
      // إلغاء: تُهمل تغييرات هذا النوع المؤقتة وتبقى النافذة الخارجية مفتوحة
      document.getElementById('invoiceDesignTypeModal').classList.remove('open');
    }
    function resetInvoiceDesignTypeForm() {
      if (!requirePerm('invoiceDesign.reset')) return;
      fillInvoiceDesignTypeForm(normalizeInvoiceTypeDesign(null));
    }
    function saveInvoiceDesignType() {
      if (!requirePerm('invoiceDesign.save')) return;
      // يحفظ خيارات هذا النوع فقط فوراً، دون مساس بالمشترك أو الأنواع الأخرى
      const nextDesign = normalizeInvoiceDesign({
        ...getInvoiceDesign(),
        [currentInvoiceDesignType]: readInvoiceDesignTypeForm()
      });
      if (!persistInvoiceDesign(nextDesign)) return;
      closeInvoiceDesignTypeModal();
      SoundFX.save();
      showToast('✅ تم حفظ خيارات ' + INVOICE_DESIGN_TYPE_LABELS[currentInvoiceDesignType] + '.');
    }
// الطباعة: اختيار الطابعة A4/كاشير وطباعة البيع
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 11081-11949) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ============================================================
    //  نظام اختيار نوع الطابعة (عادية A4 / كاشير رول 80mm / 58mm)
    // ============================================================
    let _pendingPrintJob = null;

    function setPrintPreviewMode(mode) {
      // qa38: المعاينة بالمقاس نفسه قبل الطباعة، لا A4 دائماً
      var pv = document.getElementById('printPreviewBox');
      if (!pv || !_pendingPrintJob) return;
      var footer = (typeof printedByFooterHtml === 'function' ? printedByFooterHtml() : '');
      if (mode === 'roll80' || mode === 'roll58') {
        // qa43: الحراري قد يكون دالة بنوع الكاشير — تُستدعى كما في الطباعة نفسها
        var thermalHtml = typeof _pendingPrintJob.thermalInnerHtml === 'function'
          ? _pendingPrintJob.thermalInnerHtml(mode === 'roll80' ? 'cashier80' : 'cashier58')
          : (_pendingPrintJob.thermalInnerHtml || '');
        pv.innerHTML = '<div class="thermal-receipt ' + (mode === 'roll80' ? 'roll-80' : 'roll-58') + '">' +
          thermalHtml + footer + '</div>';
      } else {
        // qa45: محتوى A4 بعرضه الحقيقي (820px) داخل حاوية تُصغَّر كزووم
        // متناسب لعرض صندوق المعاينة، فلا تنكسر العناوين/الأرقام/الباركود
        pv.innerHTML = '<div class="a4-preview-outer" style="overflow:hidden;direction:ltr">' +
          '<div class="a4-preview-inner" style="width:820px;transform-origin:top left;direction:rtl">' +
          _pendingPrintJob.normalHtml + footer + '</div></div>';
      }
      // qa43: المعاينة تُقاس وتُصغَّر كالطباعة نفسها فلا تنكسر الأرقام على سطرين
      try { fitPrintTextToCells(pv, mode === 'normal' ? 'a4' : mode); } catch (e) {}
      if (mode === 'normal') {
        const inner = pv.querySelector('.a4-preview-inner');
        const outer = pv.querySelector('.a4-preview-outer');
        if (inner && outer) {
          const avail = Math.max(200, pv.clientWidth - 24);
          // qa60: النافذة ملء الشاشة، فالمحتوى يكبر لعرضها أيضاً لا يبقى صغيراً وسطها
          const sc = Math.min(1.75, avail / 820);
          inner.style.transformOrigin = 'top center';
          inner.style.transform = 'scale(' + sc + ')';
          outer.style.height = Math.ceil(inner.scrollHeight * sc) + 'px';
          outer.dataset.previewScale = String(sc);
        }
      } else {
        // qa60: معاينة الرول تكبر داخل النافذة الكاملة حتى تُقرأ، والطباعة نفسها بمقاس الرول كما هي
        const receipt = pv.querySelector('.thermal-receipt');
        if (receipt && receipt.offsetWidth > 0) {
          const avail = Math.max(200, pv.clientWidth - 24);
          const z = Math.min(mode === 'roll80' ? 2 : 2.6, avail / receipt.offsetWidth);
          if (z > 1) receipt.style.zoom = String(z);
        }
      }
      pv.scrollTop = 0;
    }
    function openPrintChoiceModal(normalHtml, thermalInnerHtml, isMulti = false) {
      // qa45: معاينة الطباعة محروسة بصلاحية طباعة ما (لا استدعاء مباشر بلا صلاحية)
      if (currentUser && !isDefaultMaster(currentUser) && currentUser.role !== 'admin') {
        const anyPrint = Object.keys(PERM_LABELS).some(k =>
          /print/i.test(k) && !/^print\./.test(k) && canDo(k));
        if (!anyPrint) { showPermDenied('sale.print'); return; }
      }
      _pendingPrintJob = { normalHtml, thermalInnerHtml, isMulti };
      document.getElementById('printChoiceModal').classList.add('open');
      setPrintPreviewMode('normal');
    }

    function closePrintChoiceModal() {
      document.getElementById('printChoiceModal').classList.remove('open');
      _pendingPrintJob = null;
    }

    function _injectDynamicPageRule(cssText) {
      let st = document.getElementById('dynamicPrintPageStyle');
      if (!st) {
        st = document.createElement('style');
        st.id = 'dynamicPrintPageStyle';
        document.head.appendChild(st);
      }
      st.textContent = cssText;
    }

    // تجميع مستندات A4 الصغيرة أسفل بعض في الصفحة بفاصل، دون تقسيم مستند،
    // والمستند الكبير (أكثر من نصف الصفحة تقريباً) وحده في صفحته.

    // ملخص إجمالي في نهاية أي طباعة مجمعة (أكثر من مستند): عدد المستندات
    // والسطور ومجموع الكميات وإجمالي التوتال للكل. مستند واحد: بلا ملخص.
    function multiPrintSummaryRows(kind, records) {
      const list = Array.isArray(records) ? records : [];
      if (list.length < 2) return null;
      const num = v => Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0;
      const linesOf = r => Array.isArray(r.items) ? r.items.length : 0;
      const qtyOf = r => Number.isFinite(parseFloat(r.totalQty)) ? parseFloat(r.totalQty)
        : (Array.isArray(r.items) ? r.items.reduce((a, it) => a + num(it.qty), 0) : 0);
      if (kind === 'sales') return [
        ['عدد الفواتير', String(list.length)],
        ['عدد سطور الأصناف', String(list.reduce((a, r) => a + linesOf(r), 0))],
        ['مجموع الكميات', safeQty(list.reduce((a, r) => a + qtyOf(r), 0))],
        ['إجمالي التوتال', safeMoney(list.reduce((a, r) => a + (Number.isFinite(parseFloat(r.totalAmount)) ? parseFloat(r.totalAmount) : (r.items || []).reduce((x, it) => x + num(it.total), 0)), 0))]
      ];
      if (kind === 'disposal') return [
        ['عدد سندات الإتلاف', String(list.length)],
        ['عدد سطور الأصناف', String(list.reduce((a, r) => a + linesOf(r), 0))],
        ['مجموع الكميات', safeQty(list.reduce((a, r) => a + qtyOf(r), 0))],
        ['إجمالي تكلفة الإتلاف', safeMoney(list.reduce((a, r) => a + num(r.totalCost), 0))],
        ['إجمالي بيع الإتلاف', safeMoney(list.reduce((a, r) => a + num(r.totalSell), 0))]
      ];
      if (kind === 'returns') return [
        ['عدد المرتجعات', String(list.length)],
        ['عدد سطور الأصناف', String(list.reduce((a, r) => a + linesOf(r), 0))],
        ['مجموع الكميات', safeQty(list.reduce((a, r) => a + qtyOf(r), 0))],
        ['توتال البيع', safeMoney(list.reduce((a, r) => a + num(r.totalSell), 0))],
        ['توتال التكلفة', safeMoney(list.reduce((a, r) => a + num(r.totalCost), 0))]
      ];
      if (kind === 'payments' || kind === 'allPayments') return [
        ['عدد السندات', String(list.length)],
        ['عدد الموردين', String(new Set(list.map(r => String(r.supplierId))).size)],
        ['إجمالي المدفوعات', safeMoney(list.reduce((a, r) => a + num(r.amount), 0))]
      ];
      if (kind === 'supplierReturns') return [
        ['عدد السندات', String(list.length)],
        ['عدد سطور الأصناف', String(list.reduce((a, r) => a + linesOf(r), 0))],
        ['مجموع الكميات', safeQty(list.reduce((a, r) => a + qtyOf(r), 0))],
        ['إجمالي التكلفة', safeMoney(list.reduce((a, r) => a + num(r.totalCost), 0))]
      ];
      if (kind === 'exchange') return [
        ['عدد السندات', String(list.length)],
        ['عدد سطور الأصناف', String(list.reduce((a, r) => a + linesOf(r), 0))],
        ['توتال الخصم', safeMoney(list.reduce((a, r) => a + num(r.totalDeduct), 0))],
        ['توتال الإضافة', safeMoney(list.reduce((a, r) => a + num(r.totalAdd), 0))],
        ['توتال السندات', safeMoney(list.reduce((a, r) => a + num(r.totalCost), 0))]
      ];
      if (kind === 'supply') return [
        ['عدد الفواتير', String(list.length)],
        ['عدد سطور الأصناف', String(list.reduce((a, r) => a + linesOf(r), 0))],
        ['مجموع الكميات', safeQty(list.reduce((a, r) => a + (Array.isArray(r.items) ? r.items.reduce((x, it) => x + num(it.qty), 0) : num(r.qty)), 0))],
        ['إجمالي التوتال', safeMoney(list.reduce((a, r) => a + num(r.totalCost), 0))]
      ];
      return null;
    }
    function multiPrintSummaryPart(kind, records) {
      const rows = multiPrintSummaryRows(kind, records);
      if (!rows) return null;
      // خلايا منفصلة عن بعضها جميعاً: صف أسماء وصف أعداد أسفله،
      // عمود لكل بند (مبيعات/توريد 4، مرتجعات 5، مدفوعات 3)
      const cellsHtml = (gap, namePad, valPad, nameSize, valSize) => `
        <div class="multi-summary-cells" style="display:grid; grid-template-columns:repeat(${rows.length}, minmax(0,1fr)); gap:${gap}; direction:rtl; width:100%; box-sizing:border-box;">
          ${rows.map(([label]) => `<div class="multi-summary-name" style="border:1.5px solid #000; border-radius:6px; background:#eee; padding:${namePad}; text-align:center; font-weight:bold; font-size:${nameSize}; line-height:1.25; overflow-wrap:anywhere; box-sizing:border-box;">${escHtml(label)}</div>`).join('')}
          ${rows.map(([, v]) => `<div class="multi-summary-value" style="border:1.5px solid #000; border-radius:6px; padding:${valPad}; text-align:center; font-weight:900; font-size:${valSize}; line-height:1.25; overflow-wrap:anywhere; box-sizing:border-box;">${escHtml(v)}</div>`).join('')}
        </div>`;
      const html = `
        <div class="inv-watermark-wrap multi-print-summary" style="${invoiceA4Style(720)}">
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('إجمالي المطبوع', 6)}
          ${cellsHtml('8px', '6px 4px', '7px 4px', '1em', '1.18em')}
          </div>
        </div>`;
      const thermal = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('إجمالي المطبوع', getInvoiceTypeDesign(typeKey))}
        <div class="multi-summary-cells" style="direction:rtl; width:100%;">
          ${rows.map(([label, v]) => `<div style="display:flex; justify-content:space-between; gap:4px; border:1.5px solid #000; border-radius:6px; padding:3px 4px; margin-bottom:3px;"><span class="multi-summary-name" style="font-weight:bold;">${escHtml(label)}</span><span class="multi-summary-value" style="font-weight:900; white-space:nowrap;">${escHtml(v)}</span></div>`).join('')}
        </div>
        <div class="tr-footer">***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      return { html, thermal };
    }
    // يضيف الملخص آخر جزء في الطباعة المجمعة (A4 وكاشير) إن كان أكثر من مستند
    function appendMultiPrintSummary(parts, kind, records) {
      const summary = multiPrintSummaryPart(kind, activeDocs(records));
      if (!summary) return parts;
      // qa38: الملخص يوضح أن المجاميع للفعال فقط وعدد الملغي المطبوع معها
      const cancelledCount = (records || []).filter(r => r && r.cancelled).length;
      if (cancelledCount) {
        const note = `<div style="text-align:center;font-weight:900;color:#dc2626;margin-top:6px">المجاميع أعلاه للسندات الفعالة فقط — وطُبع معها ${cancelledCount} سند ملغي موسوم لا يدخل في المجاميع</div>`;
        summary.html = summary.html.replace(/<\/div>\s*$/, note + '</div>');
        const origThermal = summary.thermal;
        summary.thermal = typeKey => (typeof origThermal === 'function' ? origThermal(typeKey) : origThermal) + note;
      }
      return parts.concat([summary]);
    }
    function joinMultiA4Docs(parts) {
      return parts.map(x => `<div class="inv-doc">${x.html}</div>`).join('<div class="inv-doc-sep"></div>');
    }
    // الجولة 27 (طلب محمد): طباعة أكثر من سند محدد — كل السندات أسفل بعض بمسافة
    // صغيرة بينها في طباعة واحدة، ولا يُقسّم أي سند بين ورقتين (ينتقل كاملاً
    // للورقة التالية إن لم يتسع في الباقي منها؛ انظر layoutMultiA4Docs)
    function printDocsStacked(parts, kind, records, permKey) {
      if (permKey && !requirePerm(permKey)) return;
      if (!parts.length) return;
      parts.forEach((part, i) => { if (records && records[i] && records[i].cancelled && part.html.indexOf('>ملغي<') < 0) part.html = '<div style="text-align:center;color:#dc2626;font-weight:900;font-size:22px;border:3px solid #dc2626;border-radius:8px;padding:2px;margin-bottom:6px">ملغي</div>' + part.html; });
      if (parts.length === 1) { triggerSinglePrint(parts[0].html, parts[0].thermal); return; }
      const all = appendMultiPrintSummary(parts, kind, records);
      const a4 = joinMultiA4Docs(all);
      const thermal = typeKey => all
        .map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
        .join('<div class="tr-page-break"></div>');
      openPrintChoiceModal(a4, thermal, true);
    }
    function layoutMultiA4Docs(printArea) {
      try {
        const docs = [...printArea.querySelectorAll(':scope > .inv-doc')];
        if (docs.length < 2) return;
        const d = getInvoiceTypeDesign('a4');
        const pageHmm = 297 - (Number(d.marginTop) || 0) - (Number(d.marginBottom) || 0);
        const pageWmm = 210 - (Number(d.marginRight) || 0) - (Number(d.marginLeft) || 0);
        const prev = printArea.getAttribute('style') || '';
        printArea.style.cssText = `display:block; position:absolute; left:-10000px; top:0; width:${Math.max(300, pageWmm * 96 / 25.4)}px; visibility:hidden;`;
        const pageH = pageHmm * 96 / 25.4;
        const sepH = 4 * 96 / 25.4 + 2;
        const heights = docs.map(el => el.offsetHeight);
        printArea.setAttribute('style', prev);
        let used = 0;
        docs.forEach((el, i) => {
          const h = heights[i];
          // سند أطول من ورقة كاملة فقط يُسمح بتقسيمه لاستحالة غير ذلك؛
          // ما عدا ذلك يبقى كاملاً على ورقة واحدة مهما كان حجمه
          const large = h > pageH;
          if (large) el.classList.add('inv-doc-large');
          const sep = el.previousElementSibling && el.previousElementSibling.classList.contains('inv-doc-sep') ? el.previousElementSibling : null;
          if (i === 0) { used = h; return; }
          const need = sepH + h;
          if (used + need > pageH) {
            // فاصل يتحول لفاصل صفحات: المستند التالي يبدأ صفحة جديدة
            if (sep) { sep.className = 'inv-page-break'; sep.removeAttribute('style'); }
            used = h;
          } else {
            used += need;
          }
          if (large && i < docs.length - 1) {
            const nextSep = el.nextElementSibling;
            if (nextSep && nextSep.classList.contains('inv-doc-sep')) nextSep.className = 'inv-page-break';
            used = pageH; // يجبر التالي على صفحة جديدة أيضاً
          }
        });
      } catch (e) { /* التجميع تحسين؛ لا يمنع الطباعة أبداً */ }
    }
    function printedByFooterHtml() {
      const who = currentUser ? currentUser.username : '';
      if (!who) return '';
      return `<div class="printed-by" style="text-align:right;direction:rtl;font-size:11px;font-weight:700;color:#000;margin:8px auto 0;padding-top:4px;border-top:1px dashed #000;max-width:720px;box-sizing:border-box;">طُبع بواسطة: ${escHtml(who)}</div>`;
    }
    function executeChosenPrint(mode) {
      if (!requirePerm(mode === 'roll80' ? 'print.roll80' : (mode === 'roll58' ? 'print.roll58' : 'print.a4'))) { closePrintChoiceModal(); return; }
      const job = _pendingPrintJob;
      closePrintChoiceModal();
      if (!job) return;

      SoundFX.print();
      const printArea = document.getElementById('printInvoiceArea');
      const rootEl = document.documentElement;
      rootEl.classList.remove('print-multi', 'print-thermal-80', 'print-thermal-58');
      // الشاشة مكبَّرة/مصغَّرة بـzoom والطباعة بلا تكبير: القياس يتم عند 1
      // وإلا خرج طول ورقة الكاشير أقصر من الفاتورة فانقطعت على ورقتين
      const screenZoom = rootEl.style.getPropertyValue('zoom');
      const screenZoomPriority = rootEl.style.getPropertyPriority('zoom');
      rootEl.style.setProperty('zoom', '1', 'important');

      if (mode === 'roll80' || mode === 'roll58') {
        const is80 = mode === 'roll80';
        const pageWidth = is80 ? '80mm' : '58mm';
        const rollClass = is80 ? 'roll-80' : 'roll-58';
        const typeKey = is80 ? 'cashier80' : 'cashier58';
        rootEl.classList.add(is80 ? 'print-thermal-80' : 'print-thermal-58');
        const thermalInner = typeof job.thermalInnerHtml === 'function'
          ? job.thermalInnerHtml(typeKey) : job.thermalInnerHtml;
        printArea.innerHTML = `<div class="thermal-receipt ${rollClass}" style="${invoiceThermalStyle(typeKey)}">${thermalInner}${printedByFooterHtml()}</div>`;
        // «size: 80mm auto» غير صالحة في CSS فيسقطها Chromium وتخرج الصفحة A4؛
        // نقيس ارتفاع المحتوى الحراري ونحقن طولين صريحين فيخرج كاشير فعلاً.
        try {
          fitPrintTextToCells(printArea, mode);
          const td = getInvoiceTypeDesign(typeKey);
          const capM = v => Math.min(5, Math.max(0, Number(v) || 0));
          // qa65: القياس بعرض المحتوى الفعلي بعد هامشي اليمين واليسار،
          // لا بعرض الرول كاملاً — وإلا زاد الارتفاع عند الطباعة وفاض
          // سطر «طُبع بواسطة» وحده لصفحة ثانية في 58
          const usableMm = Math.max(30, (is80 ? 80 : 58) - capM(td.marginLeft) - capM(td.marginRight));
          const prevStyle = printArea.getAttribute('style') || '';
          printArea.style.cssText = `display:block; position:absolute; left:-10000px; top:0; width:${usableMm}mm; visibility:hidden;`;
          const receipt = printArea.querySelector('.thermal-receipt');
          let hPx = receipt ? receipt.getBoundingClientRect().height : 0;
          // عدة فواتير: كل واحدة تبدأ أول صفحة، فطول الصفحة على قدر أطولها
          const breaks = receipt ? receipt.querySelectorAll('.tr-page-break') : [];
          if (breaks.length) {
            const box = receipt.getBoundingClientRect();
            const edges = [box.top, ...Array.from(breaks, b => b.getBoundingClientRect().top), box.bottom];
            hPx = Math.max(...edges.slice(1).map((y, i) => y - edges[i]));
          }
          printArea.setAttribute('style', prevStyle);
          const hMm = Math.min(297, Math.max(40, Math.ceil(hPx * 25.4 / 96) + capM(td.marginBottom) + 3)); // qa64: طول صفحة ضمن نطاق PDF، والطويل يتقسم صفحات رول
          window.__lastRollHeightMm = hMm;
          _injectDynamicPageRule(`@media print { @page { size: ${pageWidth} ${hMm}mm; margin: ${invoicePageMarginsCss(typeKey)}; } }`);
        } catch (e) {
          _injectDynamicPageRule(`@media print { @page { size: ${pageWidth} 297mm; margin: ${invoicePageMarginsCss(typeKey)}; } }`);
        }
      } else {
        _injectDynamicPageRule(`@media print { @page { size: A4 portrait; margin: ${invoicePageMarginsCss('a4')}; } }`);
        rootEl.classList.add('print-multi'); // A4 دائماً قابل لتعدد الصفحات حتى لا تُقصّ فاتورة مفردة طويلة
        printArea.innerHTML = job.normalHtml + printedByFooterHtml();
      }

      const cleanup = () => {
        rootEl.classList.remove('print-multi', 'print-thermal-80', 'print-thermal-58');
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      fitPrintTextToCells(printArea, mode);
      if (mode !== 'roll80' && mode !== 'roll58') layoutMultiA4Docs(printArea);
      rootEl.style.setProperty('zoom', screenZoom, screenZoomPriority);
      // الطباعة في عارض PDF أو المتصفح كما في تطبيق المواعيد، والرجوع لنافذة الطباعة عند التعذر
      // qa43: كاشير 80/58 بمقاس الرول نفسه ومن أعلى الصفحة (هامش علوي صفر)
      const _rollPayload = (mode === 'roll80' || mode === 'roll58')
        ? { landscape: false, rollWidthMm: mode === 'roll80' ? 80 : 58,
            rollHeightMm: window.__lastRollHeightMm || 297 }
        : { landscape: false };
      setTimeout(async () => {
        if (excelRepository.exportBridge() && excelRepository.exportBridge().openPdf) {
          try {
            const res = await excelRepository.exportBridge().openPdf(_rollPayload);
            if (res && res.ok) { cleanup(); return; }
          } catch (e) {}
        }
        window.print();
      }, 80);
    }

    function triggerSinglePrint(htmlContent, thermalInnerHtml) {
      if (thermalInnerHtml) {
        openPrintChoiceModal(htmlContent, thermalInnerHtml, false);
        return;
      }
      openPrintChoiceModal(htmlContent, htmlContent, false);
    }


    function printLastSavedInvoice() {
      if (!requirePerm('sale.print')) return;
      if (!lastSavedInvoiceId) return;
      printInvoiceByNo(lastSavedInvoiceId);
    }

    function printInvoiceByNo(invoiceNo) {
      if (!requirePerm('sale.print')) return;
      const inv = savedInvoices.find(x => x.invoiceNo === invoiceNo);
      if (!inv) return;
      const parts = buildSalesInvoicePrint(inv);
      triggerSinglePrint(parts.html, parts.thermal);
    }

    function buildSalesInvoicePrint(inv) {
      if (!Array.isArray(inv.items)) inv.items = [];
      // عمود الباركود على يمين الاسم؛ يُخفى فقط لو كل الأصناف بلا باركود توفيراً للمساحة
      const hasBarcode = inv.items.some(it => String(it.barcode || '').trim());
      const bcSpecA4 = hasBarcode ? [{ header: 'الباركود', get: it => it.barcode, min: 7, max: 16 }] : [];
      const bcSpecTh = hasBarcode ? [{ header: 'الباركود', get: it => it.barcode, min: 10, max: 24 }] : [];
      const html = `
        <div class="inv-watermark-wrap" style="${invoiceA4Style(720)}">
          ${cancelledPrintBanner(inv)}
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('فاتورة مبيعات', 6)}
          <div style="display:flex; justify-content:space-between; margin-bottom: 10px; font-weight:bold; border-bottom:1px solid #000; padding-bottom:6px;">
            <span>رقم الفاتورة: ${escHtml(safeQty(mlSeq(inv.invoiceNo)))}</span>
            <span>التاريخ: ${escHtml(formatAppDate(inv.date))} ${escHtml(formatTime12h(inv.time))}</span>
            <span>المستخدم: ${escHtml(inv.cashier)}</span>
          </div>
          <table class="inv-print-table" style="width:100%; border-collapse:collapse; text-align:center; margin-bottom:12px;">
            ${colgroupHtml(inv.items, [
              ...bcSpecA4,
              { header: 'اسم الصنف', name: true },
              { header: 'الوحدة', get: it => getUnitLabel(it.unitType), min: 7, max: 15 },
              { header: 'الكمية', get: it => it.qty, min: 6, max: 11 },
              { header: 'السعر', get: it => safeMoney(it.unitPrice), min: 7, max: 14 },
              { header: 'المجموع', get: it => safeMoney(it.total), min: 9, max: 18 }
            ], { tableEm: 46, nameMin: 32, nameMax: 34 })}
            <thead>
              <tr style="background:#eee;">
                ${hasBarcode ? '<th style="border:1px solid #000; padding:5px;">الباركود</th>' : ''}
                <th style="border:1px solid #000; padding:5px; text-align:right;">اسم الصنف</th>
                <th style="border:1px solid #000; padding:5px;">الوحدة</th>
                <th style="border:1px solid #000; padding:5px;">الكمية</th>
                <th style="border:1px solid #000; padding:5px;">السعر</th>
                <th style="border:1px solid #000; padding:5px;">المجموع</th>
              </tr>
            </thead>
            <tbody>
              ${inv.items.map(it => `
                <tr>
                  ${hasBarcode ? `<td class="inv-barcode" style="border:1px solid #000; padding:5px;">${escHtml(it.barcode)}</td>` : ''}
                  <td style="border:1px solid #000; padding:5px; text-align:right;">${itemNameHtml(it.name)}</td>
                  <td style="border:1px solid #000; padding:5px;">${escHtml(getUnitLabel(it.unitType))}</td>
                  <td style="border:1px solid #000; padding:5px;">${escHtml(safeQty(it.qty))}</td>
                  <td style="border:1px solid #000; padding:5px;">${safeMoney(it.unitPrice)}</td>
                  <td style="border:1px solid #000; padding:5px;">${safeMoney(it.total)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div style="display:flex; justify-content:space-between; font-size:1.05rem; font-weight:900; border-top:2px solid #000; padding-top:6px;">
            <span>مجموع الكميات: ${escHtml(safeQty(inv.totalQty))}</span>
            <span>إجمالي الفاتورة: ${safeMoney(inv.totalAmount)}</span>
          </div>
          </div>
        </div>
      `;
      const thermalHtml = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('فاتورة مبيعات', getInvoiceTypeDesign(typeKey))}
        ${inv.cancelled ? '<div style="text-align:center;color:#dc2626;font-weight:900;font-size:20px;border:2px solid #dc2626;border-radius:6px;padding:2px;margin:4px 0">ملغي</div>' : ''}
        <div class="tr-meta">
          <div class="tr-meta-row"><span>رقم الفاتورة:</span><span>${escHtml(safeQty(mlSeq(inv.invoiceNo)))}</span></div>
          <div class="tr-meta-row"><span>التاريخ:</span><span>${escHtml(formatAppDate(inv.date))} ${escHtml(formatTime12h(inv.time))}</span></div>
          <div class="tr-meta-row"><span>الكاشير:</span><span>${escHtml(inv.cashier)}</span></div>
        </div>
        <table class="tr-table">
          ${colgroupHtml(inv.items, [
            ...bcSpecTh,
            { header: 'الصنف', name: true },
            { header: 'الوحدة', get: it => getUnitLabel(it.unitType), min: 11, max: 20 },
            { header: 'كمية', get: it => it.qty, min: 9, max: 15 },
            { header: 'سعر', get: it => safeMoney(it.unitPrice), min: 10, max: 18 },
            { header: 'إجمالي', get: it => safeMoney(it.total), min: 13, max: 24 }
          ], { tableEm: typeKey === 'cashier58' ? 18.5 : 24, nameMin: typeKey === 'cashier58' ? 28 : 32, nameMax: typeKey === 'cashier58' ? 36 : 40 })}
          <thead>
            <tr>
              ${hasBarcode ? '<th>الباركود</th>' : ''}
              <th style="text-align:right;">الصنف</th>
              <th>الوحدة</th>
              <th>كمية</th>
              <th>سعر</th>
              <th>إجمالي</th>
            </tr>
          </thead>
          <tbody>
            ${inv.items.map(it => `
              <tr>
                ${hasBarcode ? `<td class="tr-barcode">${escHtml(it.barcode)}</td>` : ''}
                <td class="tr-name">${itemNameHtml(it.name)}</td>
                <td class="tr-unit">${escHtml(getUnitLabel(it.unitType))}</td>
                <td>${escHtml(safeQty(it.qty))}</td>
                <td>${safeMoney(it.unitPrice)}</td>
                <td>${safeMoney(it.total)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="tr-totals">
          <div class="tr-total-row"><span>عدد الأصناف:</span><span>${escHtml(inv.items.length)}</span></div>
          <div class="tr-total-row"><span>مجموع الكميات:</span><span>${escHtml(safeQty(inv.totalQty))}</span></div>
          <div class="tr-total-row tr-grand"><span>الإجمالي المطلوب:</span><span>${safeMoney(inv.totalAmount)}</span></div>
        </div>
        <div class="tr-footer">شكراً لتعاملكم معنا<br>***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      return { html, thermal: thermalHtml };
    }

    function openSalesLogModal() {
      if (!requirePermAny(['sale.salesLog','reports.openSalesLog'])) return;
      SoundFX.view();
      renderSalesLogModal();
      document.getElementById('salesLogModal').classList.add('open');
    }

    function closeSalesLogModal() {
      document.getElementById('salesLogModal').classList.remove('open');
    }

    function renderSalesLogModal() {
      const admin = isMasterAdmin();
      const tbody = document.getElementById('salesLogTableBody');
      tbody.innerHTML = savedInvoices.map(inv => `
        <tr data-report-kind="sales" data-report-id="${escHtml(inv.invoiceNo)}">
          <td class="invoice-num-title">${escHtml(safeQty(mlSeq(inv.invoiceNo)))}</td>
          <td>${formatAppDate(inv.date)}</td>
          <td>${escHtml(inv.items.length)}</td>
          <td>${escHtml(safeQty(inv.totalQty))}</td>
          <td>${safeMoney(inv.totalAmount)}</td>
          <td><button class="btn-yellow mini-btn" onclick="openInvoiceDetails(${escHtml(safeQty(inv.invoiceNo))})">${t('thOpen')}</button></td>
        </tr>
      `).join('') || '<tr><td colspan="6">لا توجد فواتير بيع.</td></tr>';

      const today = getTodayDate();
      const currentMonth = today.slice(0, 7);
      const currentYear = today.slice(0, 4);

      const dailySum = savedInvoices.filter(s => !s.cancelled && s.date === today).reduce((acc, s) => acc + (Number(s.totalAmount) || 0), 0);
      const monthlySum = savedInvoices.filter(s => !s.cancelled && String(s.date).startsWith(currentMonth)).reduce((acc, s) => acc + (Number(s.totalAmount) || 0), 0);
      const yearlySum = savedInvoices.filter(s => !s.cancelled && String(s.date).startsWith(currentYear)).reduce((acc, s) => acc + (Number(s.totalAmount) || 0), 0);

      document.getElementById('dailySalesTotal').textContent = safeMoney(dailySum);
      document.getElementById('monthlySalesTotal').textContent = safeMoney(monthlySum);
      document.getElementById('yearlySalesTotal').textContent = safeMoney(yearlySum);
    }

    function openInvoiceDetails(invoiceNo) {
      if (!requirePermAny(['sale.viewInvoice','reports.periodSales'])) return;
      const inv = savedInvoices.find(x => x.invoiceNo === invoiceNo);
      if (!inv) return;
      SoundFX.view();
      document.getElementById('invoiceDetailsHeader').textContent = `🧾 تفاصيل الفاتورة رقم ${escHtml(safeQty(mlSeq(inv.invoiceNo)))} (${formatAppDate(inv.date)}${inv.time ? ' ' + formatTime12h(inv.time) : ''})`;
      document.getElementById('invoiceDetailsBody').innerHTML = inv.items.map(it => `
        <tr>
          <td>${escHtml(it.barcode)}</td>
          <td>${itemNameHtml(it.name)}</td>
          <td><span class="unit-badge invoice-unit-badge">${escHtml(getUnitLabel(it.unitType))}</span>${it.conversion ? `<div style="font-size:11px;opacity:.8;">↪ فتح: ${escHtml(it.conversion)}</div>` : ''}</td>
          <td>${safeMoney(it.unitPrice)}</td>
          <td>${escHtml(safeQty(it.qty))}</td>
          <td>${safeMoney(it.total)}</td>
        </tr>
      `).join('');
      document.getElementById('modalPrintInvoiceBtn').onclick = () => printInvoiceByNo(invoiceNo);
      document.getElementById('invoiceDetailsModal').classList.add('open');
    }

    function closeInvoiceDetailsModal() {
      document.getElementById('invoiceDetailsModal').classList.remove('open');
    }

    async function deleteSavedInvoice(invoiceNo) {
      if (!(window.__bulkCtx ? requirePerm('sale.bulkDelete') : requirePerm('sale.delete'))) return;
      const inv = savedInvoices.find(x => x.invoiceNo === invoiceNo);
      if (!inv) return;
      if (inv.cancelled) { showToast('⚠️ هذه الفاتورة ملغية أصلاً.'); return; }
      const c = window.__bulkCtx ? { ok: true, reverse: true }
        : await uiConfirm(`هل تريد حذف الفاتورة رقم ${invoiceNo} من سجل البيع؟`, {});
      if (!c.ok) return;
      if (true) { // عكس الأثر تلقائي دائماً عند الإلغاء
        const plan = planReverseDocs([inv], l => -l.qty);
        if (!(await confirmReversePlan(plan, 'الفاتورة'))) return;
      }
      inv.cancelled = true; inv.cancelledAt = new Date().toISOString();
      saveAllToLocalStorage();
      renderSalesLogModal();
      if (typeof renderReports === 'function') renderReports();
      showReportSalesPeriod(true);
      renderStorageTable();
      renderLowStockTable();
      SoundFX.delete();
      showToast(`🗑️ تم حذف الفاتورة ${invoiceNo}`);
    }

    function resetQueryDisplayCells() {
      const box = document.getElementById('queryUnitsBox');
      if (box) { box.className = 'q-units-box'; box.innerHTML = '<div class="q-empty">---</div>'; }
      const mv0 = document.getElementById('queryMarginVal'); if (mv0) mv0.textContent = '---';
      document.getElementById('queryStockQty').textContent = '0';
      document.getElementById('queryItemSuppliers').textContent = '---';
    }


    function getItemSuppliersSummary(groupKey, itemNo, itemName) {
      const seen = new Set();
      const labels = [];

      unitRecords
        .filter(r => String(r.groupKey) === String(groupKey) || parseInt(r.itemNo, 10) === parseInt(itemNo, 10))
        .forEach(r => {
          const code = (r.supplierCode || '').trim();
          const name = (r.supplierName || '').trim();
          if (code || name) {
            const key = `${code}|${name}`;
            if (!seen.has(key)) {
              seen.add(key);
              labels.push(`${code ? `[${code}] ` : ''}${name}`);
            }
          }
        });

      unitRecords
        .filter(r => String(r.groupKey) === String(groupKey) || parseInt(r.itemNo, 10) === parseInt(itemNo, 10))
        .forEach(r => (r.supCosts || []).forEach(sc => {
          const code = (sc.code || '').trim();
          const name = (sc.name || '').trim();
          if (!code && !name) return;
          const key = `${code}|${name}`;
          if (!seen.has(key)) { seen.add(key); labels.push(`${code ? `[${code}] ` : ''}${name}`); }
        }));

      supplyInvoices
        .filter(inv =>
          (itemNo && parseInt(inv.itemNo, 10) === parseInt(itemNo, 10)) ||
          (itemName && inv.itemName && inv.itemName.trim().toLowerCase() === itemName.trim().toLowerCase())
        )
        .forEach(inv => {
          const code = (inv.supplierCode || '').trim();
          const name = (inv.supplierName || '').trim();
          if (code || name) {
            const key = `${code}|${name}`;
            if (!seen.has(key)) {
              seen.add(key);
              labels.push(`${code ? `[${code}] ` : ''}${name}`);
            }
          }
        });

      return labels.length > 0 ? labels.join(' — ') : '---';
    }

    function queryInventory(byType) {
      if (!canDo('main.query')) return;
      const bVal = toEnglishDigits(document.getElementById('queryBarcode').value).trim();
      const noVal = toEnglishDigits(document.getElementById('queryItemNo').value).trim();
      const nVal = toEnglishDigits(document.getElementById('queryName').value).trim();

      if (byType === 'barcode') {
        document.getElementById('queryItemNo').value = '';
        document.getElementById('queryName').value = '';
        resetQueryDisplayCells();
        if (!bVal) return;

        const exactBarcodeMatch = findRecByBarcode(bVal);
        if (!exactBarcodeMatch) return;

        document.getElementById('queryItemNo').value = String(exactBarcodeMatch.itemNo);
        document.getElementById('queryName').value = exactBarcodeMatch.name;
        renderFoundQueryDetails(exactBarcodeMatch);
        return;
      }

      if (byType === 'itemNo') {
        document.getElementById('queryBarcode').value = '';
        document.getElementById('queryName').value = '';
        resetQueryDisplayCells();
        if (!noVal) return;

        const parsedNo = parseInt(noVal, 10);
        if (isNaN(parsedNo) || String(parsedNo) !== noVal) return;

        const exactNoMatch = unitRecords.find(r => parseInt(r.itemNo, 10) === parsedNo);
        if (!exactNoMatch) return;

        document.getElementById('queryBarcode').value = exactNoMatch.barcode;
        document.getElementById('queryName').value = exactNoMatch.name;
        renderFoundQueryDetails(exactNoMatch);
        return;
      }

      if (byType === 'name') {
        document.getElementById('queryBarcode').value = '';
        document.getElementById('queryItemNo').value = '';
        resetQueryDisplayCells();
        if (!nVal) return;

        const nameMatch = unitRecords.find(r => advancedWildcardMatch(r.name, nVal));
        if (!nameMatch) return;

        document.getElementById('queryBarcode').value = nameMatch.barcode;
        document.getElementById('queryItemNo').value = String(nameMatch.itemNo);
        renderFoundQueryDetails(nameMatch);
      }
    }

    function renderFoundQueryDetails(found) {
      const recs = getGroupRecords(found.groupKey);
      const n = recs.length;
      const dense = n <= 3 ? 0 : (n === 4 ? 1 : (n === 5 ? 2 : 3));
      const box = document.getElementById('queryUnitsBox');
      box.className = 'q-units-box dense-' + dense;

      const head = `<div class="q-unit-row q-head">
        <div class="q-cell">الباركود</div><div class="q-cell">الوحدة</div><div class="q-cell">الشد</div><div class="q-cell">التكلفة</div><div class="q-cell">البيع</div></div>`;
      const rows = recs.map(r => {
        const cDer = isDerivedPrice(r, 'cost', recs), sDer = isDerivedPrice(r, 'sell', recs);
        const cost = getUnitCostFromRecord(r, recs), sell = getUnitSellFromRecord(r, recs);
        return `<div class="q-unit-row">
          <div class="q-cell q-barcode ${r.id === found.id ? 'q-found' : ''}" title="${escHtml(r.barcode)}">${escHtml(r.barcode)}</div>
          <div class="q-cell">${escHtml(getUnitLabel(r.unitType))}</div>
          <div class="q-cell">${parseFloat(r.packFactor) || 1}</div>
          <div class="q-cell ${cDer ? 'derived' : ''}" ${cDer ? 'title="محسوب تلقائيًا من الوحدة الأكبر"' : ''}>${safeMoney(cost)}${cDer ? '*' : ''}</div>
          <div class="q-cell ${sDer ? 'derived' : ''}" ${sDer ? 'title="محسوب تلقائيًا من الوحدة الأكبر"' : ''}>${safeMoney(sell)}${sDer ? '*' : ''}</div>
        </div>`;
      }).join('');
      box.innerHTML = head + rows;
      const mv = document.getElementById('queryMarginVal');
      const gm = groupMarginPct(recs);
      if (mv) mv.textContent = gm === null ? '---' : fmtMarginField(gm) + '%';

      document.getElementById('queryStockQty').textContent = recs.map(r => `${getUnitLabel(r.unitType)}: ${escHtml(safeQty(r.qty))}`).join(' | ');
      document.getElementById('queryItemSuppliers').textContent = getItemSuppliersSummary(found.groupKey, found.itemNo, found.name);
    }


    function clearQueryFields() {
      if (!requirePerm('main.clear')) return;
      document.getElementById('queryBarcode').value = '';
      document.getElementById('queryItemNo').value = '';
      document.getElementById('queryName').value = '';
      resetQueryDisplayCells();
      document.getElementById('queryBarcode').focus();
    }

    function groupRecordsMap() {
      const m = new Map();
      unitRecords.forEach(r => {
        const k = String(r.groupKey || `ITEM-${escHtml(safeQty(r.itemNo))}`);
        if (!m.has(k)) m.set(k, []);
        m.get(k).push(r);
      });
      m.forEach(list => list.sort(unitSortFn));
      return m;
    }

    function updateStorageTotalsImmediate() {
      let totalCost = 0;
      let totalSell = 0;
      const gm = groupRecordsMap();

      unitRecords.forEach(r => {
        const q = parseFloat(r.qty) || 0;
        const recs = gm.get(String(r.groupKey || `ITEM-${escHtml(safeQty(r.itemNo))}`));
        totalCost += q * getUnitCostFromRecord(r, recs);
        totalSell += q * getUnitSellFromRecord(r, recs);
      });

      document.getElementById('storageTotalCost').textContent = safeMoney(totalCost);
      document.getElementById('storageTotalSell').textContent = safeMoney(totalSell);
    }

    function getMergedItemsList() {
      const gm = groupRecordsMap();
      const out = [];
      gm.forEach((recs, gKey) => {
        const first = recs[0];
        const allSuppliers = getItemAllSuppliers(gKey, recs);
        const entry = {
          groupKey: gKey,
          itemNo: parseInt(first.itemNo, 10) || 0,
          name: first.name,
          suppliers: allSuppliers,
          supplierCode: allSuppliers.length ? allSuppliers[0].code : '',
          supplierName: allSuppliers.length ? allSuppliers[0].name : '',
          lastIn: '-',
          lastSale: '-',
          marginPct: groupMarginPct(recs),
          units: []
        };
        recs.forEach(r => {
          entry.name = r.name || entry.name;
          if (r.lastIn && r.lastIn !== '-' && (entry.lastIn === '-' || r.lastIn > entry.lastIn)) entry.lastIn = r.lastIn;
          if (r.lastSale && r.lastSale !== '-' && (entry.lastSale === '-' || r.lastSale > entry.lastSale)) entry.lastSale = r.lastSale;
          entry.units.push({
            rec: r,
            key: r.unitType,
            label: getUnitLabel(r.unitType),
            barcode: r.barcode || '',
            barcodes: recBarcodes(r),
            factor: parseFloat(r.packFactor) || 1,
            qty: +(parseFloat(r.qty) || 0).toFixed(4),
            rawCost: parseFloat(r.cost) || 0,
            rawSell: parseFloat(r.sell) || 0,
            cost: getUnitCostFromRecord(r, recs),
            sell: getUnitSellFromRecord(r, recs),
            costDerived: isDerivedPrice(r, 'cost', recs),
            sellDerived: isDerivedPrice(r, 'sell', recs)
          });
        });
        out.push(entry);
      });
      return out.sort((a, b) => a.itemNo - b.itemNo);
    }

    function priceCellHtml(v, derived) {
      const txt = safeMoney(v || 0);
      return derived ? `<span class="derived-price" title="سعر محسوب تلقائيًا من الوحدة الأكبر حسب الشد">${txt}*</span>` : txt;
    }

    function unitMarginText(cost, sell) {
      const c = parseFloat(cost), s = parseFloat(sell);
      if (!(c > 0) || !(s > 0)) return '-';
      return (((s / c) - 1) * 100).toFixed(2).replace(/\.?0+$/, '') + '%';
    }

    function barcodeCellHtml(barcodes) {
      const list = cleanBarcodeList(barcodes || []);
      if (!list.length) return '-';
      if (list.length === 1) return escHtml(list[0]);
      const popId = 'bcPop_' + Math.random().toString(36).slice(2, 9);
      return `<span class="barcode-multi-wrap"><span class="barcode-first">${escHtml(list[0])}</span><button type="button" class="barcode-multi-arrow" title="عرض كل باركودات الوحدة" onclick="toggleBarcodePop(event, '${popId}')">▼</button><span id="${popId}" class="barcode-multi-pop" style="display:none;">${list.map(c => `<div>${escHtml(c)}</div>`).join('')}</span></span>`;
    }
    function toggleBarcodePop(event, popId) {
      if (!requirePerm('storage.barcodeList')) return;
      if (event) event.stopPropagation();
      const pop = document.getElementById(popId);
      if (!pop) return;
      const show = pop.style.display === 'none';
      document.querySelectorAll('.barcode-multi-pop').forEach(el => { el.style.display = 'none'; });
      pop.style.display = show ? 'block' : 'none';
    }
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.barcode-multi-wrap')) {
        document.querySelectorAll('.barcode-multi-pop').forEach(el => { el.style.display = 'none'; });
      }
    });
    function buildStorageRowHtml(item, admin) {
      // صف لكل وحدة: الوحدة والشد خليتان منفصلتان، وبيانات الصنف وهامش الربح
      // مرة واحدة للصنف كله بخلايا مدمجة rowspan لا أمام كل وحدة.
      const n = Math.max(1, item.units.length);
      const marginTxt = (item.marginPct === null || item.marginPct === undefined)
        ? '-' : fmtMarginField(item.marginPct) + '%';
      return item.units.map((u, idx) => {
        const first = idx === 0;
        const span = first && n > 1 ? ` rowspan="${n}"` : '';
        const itemCellsBefore = first ? `
          <td${span}><span class="item-num-badge">${escHtml(safeQty(item.itemNo))}</span></td>
          <td${span}>${escHtml(item.name)}</td>
          <td${span}>${(item.suppliers && item.suppliers.length) ? item.suppliers.map(x => `<span class="sup-stack-line">${escHtml(x.code) || '-'}</span>`).join('') : '-'}</td>
          <td${span}>${(item.suppliers && item.suppliers.length) ? item.suppliers.map(x => `<span class="sup-stack-line">${escHtml(x.name) || '-'}</span>`).join('') : '-'}</td>` : '';
        const itemCellsAfter = first ? `
          <td${span}>${formatAppDate(item.lastIn)}</td>
          <td${span}>${formatAppDate(item.lastSale)}</td>` : '';
        const itemCellsEnd = first ? `
          <td${span}>${escHtml(marginTxt)}</td>
          <td${span}><button class="btn-yellow mini-btn "  onclick="openEditModal('${encArg(item.groupKey)}')">${t('thEdit')}</button></td>
          <td${span}><button class="btn-yellow mini-btn "  onclick="deleteMergedItem('${encArg(item.groupKey)}', ${escHtml(safeQty(item.itemNo))})">${t('thDelete')}</button></td>` : '';
        return `
        <tr>
          ${itemCellsBefore}
          <td>${escHtml(u.label)}</td>
          <td>${escHtml(safeQty(u.factor))}</td>
          <td>${barcodeCellHtml(u.barcodes && u.barcodes.length ? u.barcodes : [u.barcode])}</td>
          <td><span class="plain-qty-num">${u.qty}</span></td>
          ${itemCellsAfter}
          <td>${priceCellHtml(u.cost, u.costDerived)}</td>
          <td>${priceCellHtml(u.sell, u.sellDerived)}</td>
          ${itemCellsEnd}
        </tr>`;
      }).join('');
    }

    function renderStorageTable() {
      updateStorageTotalsImmediate();
      const tbody = document.getElementById('storageTableBody');
      if (!tbody) return;

      const sItemNo = toEnglishDigits(document.getElementById('storageSearchItemNo').value).trim();
      const sBarcode = toEnglishDigits(document.getElementById('storageSearchBarcode').value).trim();
      const sName = toEnglishDigits(document.getElementById('storageSearchName').value).trim();
      const admin = isMasterAdmin();

      const merged = getMergedItemsList().filter(item => {
        const matchNo = !sItemNo || String(item.itemNo) === sItemNo;
        const allCodes = item.units.flatMap(u => (u.barcodes && u.barcodes.length ? u.barcodes : [u.barcode])).join(' ');
        const matchCode = !sBarcode || advancedWildcardMatch(allCodes, sBarcode);
        const matchName = !sName || advancedWildcardMatch(item.name, sName);
        return matchNo && matchCode && matchName;
      });

      tbody.innerHTML = merged.slice(0, 200).map(item => buildStorageRowHtml(item, admin)).join('') + (merged.length > 200 ? '<tr><td colspan="12">يُعرض أول 200 صنف من ' + merged.length + ' — ضيّق البحث</td></tr>' : '');
      // الجولة الثامنة: جدول التخزين يعرض 10 أصناف والباقي بشريط التمرير
      const wrap = document.getElementById('storageTableWrap');
      if (wrap) {
        if (merged.length > 10) {
          const rows = [...tbody.rows];
          const headH = wrap.querySelector('thead') ? wrap.querySelector('thead').offsetHeight : 0;
          let rowIdx = 0, itemsH = 0;
          for (let n = 0; n < 10 && n < merged.length; n++) {
            const unitRows = Math.max(1, (merged[n].units || []).length);
            for (let u = 0; u < unitRows && rowIdx < rows.length; u++, rowIdx++) itemsH += rows[rowIdx].offsetHeight;
          }
          if (headH > 0 && itemsH > 0) wrap.style.maxHeight = (headH + itemsH + 4) + 'px';
          else wrap.style.maxHeight = '';
        } else {
          wrap.style.maxHeight = 'none';
        }
      }
    }


    function openLowStockModal() {
      if (!requirePerm('main.lowStock')) return;
      SoundFX.view();
      renderLowStockTable();
      document.getElementById('lowStockModal').classList.add('open');
      document.getElementById('lowStockThresholdInput').focus();
    }

    function closeLowStockModal() {
      document.getElementById('lowStockModal').classList.remove('open');
    }

    function renderLowStockTable() {
      const tbody = document.getElementById('lowStockTableBody');
      const inputEl = document.getElementById('lowStockThresholdInput');
      if (!tbody || !inputEl) return;

      const raw = toEnglishDigits(inputEl.value).trim();
      if (raw === '') {
        tbody.innerHTML = '';
        return;
      }

      const threshold = parseEnFloat(raw);
      const admin = isMasterAdmin();

      const filtered = getMergedItemsList().filter(item => {
        const summary = getGroupStockSummary(item.groupKey);
        const totalUnits = summary.totalInUnits;
        if (threshold === 0) {
          return totalUnits === 0;
        }
        return totalUnits < threshold;
      });

      tbody.innerHTML = filtered.slice(0, 200).map(item => buildStorageRowHtml(item, admin)).join('');
    }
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

// التقارير: تصدير/استيراد ومرتجعات البيع والتقارير والمسح من-إلى
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 15292-16335) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ===== التصدير/الاستيراد الكامل (بدون بيانات المستخدمين إطلاقاً) =====
    const SYS_SHEET = 'بيانات_النظام';
    const SYS_CHUNK = 30000; // حد الخلية في إكسيل 32767 حرفاً

    // qa45: تقسيم لا يكسر زوج surrogate عند الحد (إيموجي عند 30000)
    function chunkTextSafe(txt, size) {
      const out = [];
      let i = 0;
      while (i < txt.length) {
        let end = Math.min(txt.length, i + size);
        if (end < txt.length) {
          const c = txt.charCodeAt(end - 1);
          if (c >= 0xD800 && c <= 0xDBFF) end -= 1;
        }
        out.push(txt.slice(i, end));
        i = end;
      }
      return out.length ? out : [''];
    }
    function plainRows(arr) {
      return (Array.isArray(arr) ? arr : []).filter(o => o && typeof o === 'object').map(o => {
        const r = {};
        Object.keys(o).forEach(k => {
          let v = (o[k] !== null && typeof o[k] === 'object') ? JSON.stringify(o[k]) : o[k];
          if (typeof v === 'string' && v.length > SYS_CHUNK) {
            const parts = chunkTextSafe(v, SYS_CHUNK);
            r[k] = parts[0];
            parts.slice(1).forEach((part, idx) => { r[k + '__part' + (idx + 2)] = part; });
          } else r[k] = v;
        });
        // qa45: وسم حالة واضح في الأوراق الظاهرة (عرض فقط، يُحذف عند الاستحضار)
        if ('cancelled' in o) r['الحالة'] = o.cancelled ? 'ملغي' : 'فعال';
        return r;
      });
    }


    // ============================================================
    //  الجولة 13: زائد سند التبديل + حماية خلايا الأسماء + Enter شامل
    // ============================================================
    // صافي سند تبديل لمورد واحد مع احترام اختيار «لا» (الزائد لا يضاف لحساب المورد):
    // إن كان توتال السند موجباً واختار المستخدم «لا»، يُلغى أثر الزائد كاملاً:
    // تُخفَّض مساهمات الموردين ذوي الصافي الموجب تناسبياً حتى يصبح مجموع أثر
    // السند على حسابات الموردين صفراً، وتبقى مساهمات الصافي السالب كما هي.
    // السندات القديمة بلا علم excessToSupplier تُحسب كما كانت تماماً.
    function exchangeDocSupplierNet(doc, supplierId) {
      if (doc && doc.cancelled) return 0;
      const nets = {};
      (doc.items || []).forEach(it => {
        const k = String(it.supplierId || '');
        nets[k] = (nets[k] || 0) + (it.mode === 'deduct' ? -1 : 1) * (parseFloat(it.totalCost) || 0);
      });
      const mine = nets[String(supplierId)] || 0;
      if (!doc || doc.excessToSupplier !== false) return mine;
      const total = Object.values(nets).reduce((a, b) => a + b, 0);
      if (!(total > 0) || !(mine > 0)) return mine;
      const posSum = Object.values(nets).filter(v => v > 0).reduce((a, b) => a + b, 0);
      const negSum = Object.values(nets).filter(v => v < 0).reduce((a, b) => a + b, 0);
      if (!(posSum > 0)) return mine;
      return mine * ((-negSum) / posSum);
    }
    async function askExchangeExcess(total) {
      const c = await uiConfirm(
        '⚠️ مبلغ الأصناف المضافة أكبر من مبلغ الأصناف المخصومة بقيمة ' + safeMoney(total) + '\n' +
        'هل تريد إضافة المبلغ الزائد لحساب المورد أم لا؟',
        { yesLabel: 'نعم', noLabel: 'لا' });
      return !!c.ok;
    }
    function onEntryNameSearchInput() { showItemNameSuggestions('entryName', 'entryNameSuggest', 'selectEntryItemByName'); }
    function selectEntryItemByName(itemNo) {
      const box = document.getElementById('entryNameSuggest');
      if (box) box.style.display = 'none';
      fillEntryFromItemNo(parseInt(itemNo, 10), true);
    }
    function onExchangeNameSearchInput() { showItemNameSuggestions('exName', 'exNameSuggest', 'selectExchangeItemByName'); }
    function selectExchangeItemByName(itemNo) {
      const box = document.getElementById('exNameSuggest');
      if (box) box.style.display = 'none';
      fillExchangeFromItemNo(parseInt(itemNo, 10));
    }
    // حماية خلايا الأسماء (بحث/عرض): الاسم الموجود لا يُعدَّل في مكانه؛
    // أول كتابة تمسح الخلية للبحث من جديد، والخروج دون اختيار يعيد
    // الاسم الأصلي وبياناته المرافقة كما كانت. نماذج التعديل المقصودة
    // (تعديل صنف/مورد/مستخدم، إعادة تسمية الشاشات والمتجر) ليست هنا.
    const NAME_GUARD_FIELDS = {
      entrySupplierName: { kind: 'supplier', paired: ['entrySupplierCode'] },
      exSupplierName: { kind: 'supplier', paired: ['exSupplierCode'] },
      editSupplierName: { kind: 'supplier', paired: ['editSupplierCode'] },
      movSupplierName: { kind: 'supplier', paired: ['movSupplierCode'] },
      entryName: { kind: 'item', paired: ['entryItemNo', 'entrySupplierCode', 'entrySupplierName'], armedWhen: () => !!entryCurrentGroupKey },
      exName: { kind: 'item', paired: ['exItemNo', 'exSupplierCode', 'exSupplierName'], armedWhen: () => !!exCurrentGroupKey },
      movItemName: { kind: 'item', paired: ['movItemNo', 'movBarcode'] },
      supRetItemNameInput: { kind: 'item', paired: ['supRetItemNo', 'supRetCode'] }
    };
    function nameGuardExactMatch(el, cfg) {
      const v = toEnglishDigits(el.value).trim().toLowerCase();
      if (!v) return false;
      if (cfg.kind === 'supplier') return suppliers.some(x => (x.name || '').toLowerCase() === v);
      return itemGroupsList().some(g => (g.name || '').toLowerCase() === v);
    }
    function nameGuardRestore(el, cfg) {
      if (el.dataset.ngState !== 'searching') return;
      el.dataset.ngState = '';
      if (nameGuardExactMatch(el, cfg)) return;
      const orig = el.dataset.ngOriginal || '';
      if (!orig) return;
      el.value = orig;
      (cfg.paired || []).forEach(id => {
        const p = document.getElementById(id);
        if (p && el.dataset['ngPair_' + id] !== undefined) p.value = el.dataset['ngPair_' + id];
      });
    }
    function initNameGuards() {
      Object.keys(NAME_GUARD_FIELDS).forEach(id => {
        const el = document.getElementById(id);
        if (!el || el.dataset.ngInit) return;
        el.dataset.ngInit = '1';
        const cfg = NAME_GUARD_FIELDS[id];
        el.addEventListener('focus', () => {
          el.dataset.ngOriginal = el.value || '';
          el.dataset.ngState = (el.value && (!cfg.armedWhen || cfg.armedWhen())) ? 'armed' : '';
          (cfg.paired || []).forEach(pid => {
            const p = document.getElementById(pid);
            el.dataset['ngPair_' + pid] = p ? p.value : '';
          });
        });
        el.addEventListener('blur', () => { setTimeout(() => nameGuardRestore(el, cfg), 120); });
      });
    }
    document.addEventListener('keydown', function (e) {
      const el = e.target;
      if (!el || !el.id || !NAME_GUARD_FIELDS[el.id]) return;
      if (el.dataset.ngState !== 'armed') return;
      if (e.key === 'Escape') { el.dataset.ngState = 'searching'; nameGuardRestore(el, NAME_GUARD_FIELDS[el.id]); return; }
      const printable = e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (!printable && e.key !== 'Backspace' && e.key !== 'Delete') return;
      e.preventDefault();
      el.dataset.ngState = 'searching';
      el.value = printable ? e.key : '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, true);
    document.addEventListener('paste', function (e) {
      const el = e.target;
      if (!el || !el.id || !NAME_GUARD_FIELDS[el.id]) return;
      if (el.dataset.ngState !== 'armed') return;
      e.preventDefault();
      el.dataset.ngState = 'searching';
      const txt = (e.clipboardData || window.clipboardData).getData('text') || '';
      el.value = txt;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, true);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initNameGuards);
    else initNameGuards();

    // ============================================================
    //  نافذة تأكيد داخلية (بديل confirm الأصلي في الميزات الجديدة)
    // ============================================================
    let uiConfirmResolver = null;
    const _uiConfirmQueue = [];
    function uiConfirm(message, opts) {
      opts = opts || {};
      return new Promise(resolve => {
        // qa45: طابور أسئلة — الثاني ينتظر حسم الأول ولا يحلّه بـ«لا»
        if (uiConfirmResolver) { _uiConfirmQueue.push([message, opts, resolve]); return; }
        uiConfirmResolver = resolve;
        document.getElementById('uiConfirmMsg').textContent = message;
        const row = document.getElementById('uiConfirmChkRow');
        if (opts.checkbox) {
          row.style.display = 'flex';
          document.getElementById('uiConfirmChkLabel').textContent = opts.checkbox;
          document.getElementById('uiConfirmChk').checked = !!opts.checked;
        } else {
          row.style.display = 'none';
        }
        document.getElementById('uiConfirmYes').textContent = opts.yesLabel || 'نعم، متأكد';
        document.getElementById('uiConfirmNo').textContent = opts.noLabel || 'إلغاء';
        document.getElementById('uiConfirmModal').classList.add('open');
        setTimeout(() => document.getElementById('uiConfirmNo').focus(), 30);
      });
    }
    // qa45: Escape يغلق أعلى نافذة، والنقر على الخلفية خارج البطاقة يغلقها
    // qa47: «الأعلى» بترتيب الفتح الفعلي (معاينة فوق نتائج حركات تُغلق أولاً)
    // لا بترتيب DOM، وEscape يغلق درج القائمة الجانبية إن لم توجد نافذة
    const _openStack = [];
    const _isOpenLayer = el => el && ((el.classList.contains('modal-backdrop') && el.classList.contains('open'))
      || (el.id === 'r23Pop' && el.classList.contains('open')));
    try {
      new MutationObserver(muts => {
        muts.forEach(m => {
          const el = m.target;
          if (!el.classList || !(el.classList.contains('modal-backdrop') || el.id === 'r23Pop')) return;
          const i = _openStack.indexOf(el);
          if (_isOpenLayer(el)) { if (i >= 0) _openStack.splice(i, 1); _openStack.push(el); }
          else if (i >= 0) _openStack.splice(i, 1);
        });
      }).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
    } catch (e) {}
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      // نظّف المكدس مما أُغلق بطرق أخرى، وضمّن أي مفتوح لم يصله الراصد بعد
      for (let i = _openStack.length - 1; i >= 0; i--) if (!_isOpenLayer(_openStack[i])) _openStack.splice(i, 1);
      document.querySelectorAll('.modal-backdrop.open, #r23Pop.open').forEach(el => {
        if (!_openStack.includes(el)) _openStack.push(el);
      });
      const top = _openStack[_openStack.length - 1];
      if (top) {
        e.preventDefault();
        if (top.id === 'uiConfirmModal') { uiConfirmClose(false); return; }
        if (top.id === 'printChoiceModal') { closePrintChoiceModal(); return; }
        top.classList.remove('open');
        return;
      }
      const sidebar = document.getElementById('fixedSidebar');
      if (sidebar && sidebar.classList.contains('visible')) { e.preventDefault(); hideSidebarDrawer(); }
    }, true);
    document.addEventListener('click', function (e) {
      const t = e.target;
      if (t && t.classList && t.classList.contains('modal-backdrop') && t.classList.contains('open')) {
        if (t.id === 'uiConfirmModal') { uiConfirmClose(false); return; }
        if (t.id === 'printChoiceModal') { closePrintChoiceModal(); return; }
        t.classList.remove('open');
      }
      if (t && t.id === 'r23Pop' && t.classList.contains('open')) t.classList.remove('open');
    }, true);
    function uiConfirmClose(ok) {
      const row = document.getElementById('uiConfirmChkRow');
      const reverse = ok && row.style.display !== 'none' && document.getElementById('uiConfirmChk').checked;
      document.getElementById('uiConfirmModal').classList.remove('open');
      const r = uiConfirmResolver;
      uiConfirmResolver = null;
      if (r) r({ ok, reverse });
      const nextQ = _uiConfirmQueue.shift();
      if (nextQ) setTimeout(() => { uiConfirm(nextQ[0], nextQ[1]).then(nextQ[2]); }, 0);
    }


    // ============================================================
    //  مسح / طباعة من-إلى (نافذة مشتركة: سجل البيع، المرتجعات،
    //  فواتير التوريد، دفعات المستحق للمورد)
    //  القاعدة: إذا حُدّد أي تاريخ فالتحديد بالتاريخ فقط وتُتجاهل
    //  الأرقام تماماً؛ وبدون تاريخ يكون التحديد بالأرقام.
    // ============================================================
    let rangeActionState = null;

    function selectRangeRecords(records, dateOf, numOf, fromDate, toDate, fromNum, toNum) {
      if (fromDate || toDate) {
        let a = fromDate || '', b = toDate || '';
        if (a && b && a > b) { const x = a; a = b; b = x; }
        return records.filter(r => {
          const d = String(dateOf(r) || '').slice(0, 10);
          return !!d && (!a || d >= a) && (!b || d <= b);
        });
      }
      if (fromNum === null && toNum === null) return null;
      let a = fromNum, b = toNum;
      if (a !== null && b !== null && a > b) { const x = a; a = b; b = x; }
      // المسلسل يبدأ من 1 كل سنة: المجال بالأرقام يخص سندات السنة الحالية، والسنوات السابقة تُحدد بالتاريخ
      const year = String(new Date().getFullYear());
      return records.filter(r => {
        if (String(dateOf(r) || '').slice(0, 4) !== year) return false;
        const n = Number(mlSeq(numOf(r)));
        return Number.isFinite(n) && (a === null || n >= a) && (b === null || n <= b);
      });
    }

    function parseRangeNum(v) {
      const m = toEnglishDigits(String(v || '')).match(/\d+/);
      return m ? parseInt(m[0], 10) : null;
    }
    function numericPartOf(v) {
      const m = String(v === null || v === undefined ? '' : v).match(/\d+/);
      return m ? parseInt(m[0], 10) : NaN;
    }

    const RANGE_SECTIONS = {
      sales: {
        title: 'سجل البيع', numLabel: 'رقم فاتورة', noun: 'فاتورة بيع', adminDelete: true,
        records: () => savedInvoices,
        dateOf: r => r.date, numOf: r => Number(r.invoiceNo),
        build: r => buildSalesInvoicePrint(r),
        remove: list => { const ids = new Set(list.map(r => r.invoiceNo)); savedInvoices = savedInvoices.filter(r => !ids.has(r.invoiceNo)); },
        refresh: () => { renderSalesLogModal(); if (typeof renderReports === 'function') renderReports(); }
      },
      returns: {
        title: 'تقرير المرتجعات', numLabel: 'رقم مرتجع', noun: 'مرتجع', adminDelete: true,
        records: () => salesReturns,
        dateOf: r => r.date, numOf: r => Number(r.returnNo),
        build: r => buildReturnPrint(r),
        remove: list => { const ids = new Set(list.map(r => r.returnNo)); salesReturns = salesReturns.filter(r => !ids.has(r.returnNo)); },
        refresh: () => { renderReturnsReport(); renderStorageTable(); renderLowStockTable(); updateReturnBadge(); if (typeof renderReports === 'function') renderReports(); }
      },
      supply: {
        title: 'فواتير التوريد', numLabel: 'رقم فاتورة توريد', noun: 'فاتورة توريد', adminDelete: true, supplierScoped: true,
        records: () => supplyInvoices.filter(r => String(r.supplierId) === String(activeSupplierAccountId)),
        dateOf: r => r.date, numOf: r => numericPartOf(r.invoiceNo),
        build: r => buildSupplyInvoicePrint(r),
        remove: list => { const ids = new Set(list.map(r => r.id)); supplyInvoices = supplyInvoices.filter(r => !ids.has(r.id)); },
        refresh: () => refreshSupplierAccountView()
      },
      payments: {
        title: 'فواتير دفع مستحق', numLabel: 'رقم إثبات الدفع', noun: 'دفعة مستحق', adminDelete: true, supplierScoped: true,
        records: () => supplierPayments.filter(r => String(r.supplierId) === String(activeSupplierAccountId)),
        dateOf: r => r.date, numOf: r => numericPartOf(r.proofNo),
        build: r => buildSupplierPaymentPrint(r),
        remove: list => { const ids = new Set(list.map(r => r.id)); supplierPayments = supplierPayments.filter(r => !ids.has(r.id)); },
        refresh: () => refreshSupplierAccountView()
      },
      supplierReturns: {
        title: 'مرتجع الموردين', numLabel: 'رقم سند مرتجع مورد', noun: 'سند مرتجع مورد', adminDelete: true,
        records: () => supplierReturns.filter(r => !supRetReportSupplierId || String(r.supplierId) === String(supRetReportSupplierId)),
        dateOf: r => r.date, numOf: r => Number(r.returnNo),
        build: r => buildSupplierReturnPrint(r),
        remove: list => { const ids = new Set(list.map(r => r.returnNo)); supplierReturns = supplierReturns.filter(r => !ids.has(r.returnNo)); },
        refresh: () => { renderSupplierReturnsReport(); showReportSupplierReturnsPeriod(true); refreshAfterDocChange(); }
      },
      exchange: {
        title: 'سندات تبديل السلع', numLabel: 'رقم سند تبديل', noun: 'سند تبديل', adminDelete: true,
        records: () => exchangeDocs,
        dateOf: r => r.date, numOf: r => Number(r.exchangeNo),
        build: r => buildExchangePrint(r),
        remove: list => { const ids = new Set(list.map(r => r.exchangeNo)); exchangeDocs = exchangeDocs.filter(r => !ids.has(r.exchangeNo)); },
        refresh: () => { renderExchangeReport(); refreshAfterDocChange(); }
      },
      disposal: {
        title: 'سندات الإتلاف', numLabel: 'رقم سند إتلاف', noun: 'سند إتلاف', adminDelete: true,
        records: () => disposalDocs,
        dateOf: r => r.date, numOf: r => Number(r.disposalNo),
        build: r => buildDisposalPrint(r),
        remove: list => { const ids = new Set(list.map(r => r.disposalNo)); disposalDocs = disposalDocs.filter(r => !ids.has(r.disposalNo)); },
        refresh: () => { if (typeof r23DocFilter === 'function' && document.getElementById('docBody')) r23DocFilter('disposal'); }
      },
      allPayments: {
        title: 'المدفوعات', numLabel: 'رقم إثبات الدفع', noun: 'دفعة', adminDelete: true,
        records: () => supplierPayments,
        dateOf: r => r.date, numOf: r => numericPartOf(r.proofNo),
        build: r => buildSupplierPaymentPrint(r),
        remove: list => { const ids = new Set(list.map(r => r.id)); supplierPayments = supplierPayments.filter(r => !ids.has(r.id)); },
        refresh: () => { renderPaymentsReport(); if (typeof renderReports === 'function') renderReports(); refreshSupplierAccountView(); }
      }
    };

    function openRangeAction(section, mode) {
      if (!requirePerm(rangePermKey(section, mode))) return;
      const cfg = RANGE_SECTIONS[section];
      if (!cfg) return;
      if (cfg.supplierScoped && !activeSupplierAccountId) { SoundFX.warn(); showToast('⚠️ افتح حساب المورد أولاً.'); return; }
      rangeActionState = { section, mode };
      document.getElementById('rangeActionTitle').textContent =
        (mode === 'delete' ? '🗑️ مسح من / الى' : '🖨️ طباعة من / الى') + ' — ' + cfg.title;
      document.getElementById('rangeFromNumLabel').textContent = 'من ' + cfg.numLabel;
      document.getElementById('rangeToNumLabel').textContent = 'إلى ' + cfg.numLabel;
      document.getElementById('rangeActionConfirmBtn').textContent = mode === 'delete' ? 'موافق' : 'طباعة';
      ['rangeFromDate', 'rangeToDate', 'rangeFromNum', 'rangeToNum'].forEach(id => { document.getElementById(id).value = ''; });
      document.getElementById('rangeActionModal').classList.add('open');
    }
    function closeRangeAction() {
      document.getElementById('rangeActionModal').classList.remove('open');
      rangeActionState = null;
    }

    async function confirmRangeAction() {
      if (rangeActionState && !requirePerm(rangePermKey(rangeActionState.section, rangeActionState.mode))) return;
      if (!rangeActionState) return;
      const { section, mode } = rangeActionState;
      const cfg = RANGE_SECTIONS[section];
      const fromDate = document.getElementById('rangeFromDate').value || '';
      const toDate = document.getElementById('rangeToDate').value || '';
      const fromNum = parseRangeNum(document.getElementById('rangeFromNum').value);
      const toNum = parseRangeNum(document.getElementById('rangeToNum').value);
      if (!fromDate && !toDate && fromNum === null && toNum === null) {
        SoundFX.warn();
        showToast('⚠️ حدّد من تاريخ إلى تاريخ، أو من رقم إلى رقم أولاً.');
        return;
      }
      const list = activeDocs(selectRangeRecords(cfg.records(), cfg.dateOf, cfg.numOf, fromDate, toDate, fromNum, toNum) || []);
      if (!list.length) {
        SoundFX.warn();
        showToast('⚠️ لا توجد سجلات مطابقة للتحديد.');
        return;
      }
      closeRangeAction();

      if (mode === 'print') {
        const sorted = list.slice().sort((x, y) =>
          String(cfg.dateOf(x) || '').localeCompare(String(cfg.dateOf(y) || '')) ||
          ((cfg.numOf(x) || 0) - (cfg.numOf(y) || 0)));
        const parts = appendMultiPrintSummary(sorted.map(r => cfg.build(r)), section, sorted);
        const a4 = joinMultiA4Docs(parts);
        const thermal = typeKey => parts
          .map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
          .join('<div class="tr-page-break"></div>');
        openPrintChoiceModal(a4, thermal, true);
        return;
      }

      // حذف
      const reverseLabels = {
        returns: 'عكس أثر المرتجعات على الأرصدة (خصم الكميات المرتجعة من المخزن)',
        sales: 'عكس أثر الفواتير على الأرصدة (إعادة الكميات المباعة للمخزن)',
        disposal: 'عكس أثر سندات الإتلاف على الأرصدة (إعادة الكميات المتلفة للمخزن)',
        supply: 'عكس أثر فواتير التوريد على الأرصدة (خصم الكميات المورّدة) وحساب المورد',
        supplierReturns: 'عكس أثر مرتجعات الموردين على الأرصدة (إعادة الكميات للمخزن) وحسابات الموردين',
        exchange: 'عكس أثر سندات التبديل على الأرصدة وحسابات الموردين'
      };
      const opts = { yesLabel: 'نعم، إلغاء' }; // عكس الأثر تلقائي، والسند يبقى «ملغي»
      const c = await uiConfirm(`سيتم إلغاء ${list.length} ${cfg.noun} من ${cfg.title}، وستبقى ظاهرة بالأحمر «ملغي» مع عكس أثرها كاملاً. هل أنت متأكد؟`, opts);
      if (!c.ok) return;
      if (reverseLabels[section]) {
        const deltaOf = section === 'returns' ? (l => l.qty)
          : (section === 'sales' || section === 'disposal') ? (l => -l.qty)
          : section === 'supplierReturns' ? (l => -l.qty)
          : section === 'exchange' ? (l => (l.mode === 'deduct' ? -l.qty : l.qty))
          : (l => l.qty);
        const docsForPlan = section === 'supply'
          ? list.map(inv => ({ items: getSupplyInvoiceLines(inv).map(l => ({ ...l, name: l.itemName, unitType: l.unitType || unitTypeFromLabel(l.unitsText) })) }))
          : list;
        const plan = section === 'returns' ? reverseReturnsStock(list) : planReverseDocs(docsForPlan, deltaOf);
        if (plan.missing.length &&
            !(await uiConfirm(`⚠️ ${plan.missing.length} صنف في المرتجعات المحددة لم يعد موجوداً في المخزن، فلن يُعكس أثره على الأرصدة. هل تريد المسح رغم ذلك؟`, { yesLabel: 'نعم، مسح رغم ذلك' })).ok) return;
        if (plan.short.length) {
          SoundFX.warn();
          showToast(`⚠️ لا يمكن عكس الأرصدة: رصيد (${plan.short[0].rec.name}) الحالي أقل من المطلوب خصمه (${plan.short[0].need}). عدّل الرصيد أولاً ثم ألغِ.`);
          return;
        }
        commitStockChange(plan.per);
      }
      list.forEach(r => { r.cancelled = true; r.cancelledAt = new Date().toISOString(); });
      saveAllToLocalStorage();
      cfg.refresh();
      SoundFX.delete();
      showToast(`🚫 تم إلغاء ${list.length} ${cfg.noun} وعكس أثرها.`);
    }

    // ============================================================
    //  شاشة مرتجعات البيع
    // ============================================================
    let currentReturnItems = [];
    let lastSavedReturnNo = null;
    let returnTargetKey = '';
    let returnPricing = { rec: null, price: 0, cost: 0, source: '' };

    function money2(n) { return safeMoney(n); }

    function updateReturnBadge() {
      const b = document.getElementById('nextReturnNumberBadge');
      if (b) b.textContent = 'مرتجع رقم: ' + mlSeq(returnSeqCounter);
      const d = document.getElementById('returnDateBadge');
      if (d) d.textContent = '📅 ' + formatAppDate(localDateStr()) + '  ' + formatTime12h(localTimeStr());
    }

    // آخر سعر بيع للوحدة من فواتير البيع المحفوظة (إن كانت الفاتورة محذوفة نرجع لسعر النظام)
    function findLastSalePrice(rec) {
      const bcList = recBarcodes(rec).map(c => c.toLowerCase());
      const sorted = [...savedInvoices].sort((a, b) => {
        const ka = String(a.date || '') + ' ' + String(a.time || '');
        const kb = String(b.date || '') + ' ' + String(b.time || '');
        if (ka !== kb) return ka < kb ? 1 : -1;
        return (b.invoiceNo || 0) - (a.invoiceNo || 0);
      });
      for (const inv of sorted) {
        for (const line of (inv.items || [])) {
          if (line.unitType !== rec.unitType) continue;
          const same = line.recordId === rec.id
            || bcList.includes(String(line.barcode || '').toLowerCase())
            || (String(line.groupKey) === String(rec.groupKey) && line.name === rec.name);
          const p = parseFloat(line.unitPrice) || 0;
          if (same && p > 0) return { price: p, invoiceNo: inv.invoiceNo, date: inv.date };
        }
      }
      return null;
    }

    function resolveReturnTarget(code) {
      if (!code) return null;
      const lc = code.toLowerCase();
      const rec = findRecByBarcode(code);
      if (rec) return { mode: 'barcode', itemNo: rec.itemNo, group: getGroupRecords(rec.groupKey), rec };
      if (/^\d+$/.test(code)) {
        const n = parseInt(code, 10);
        const group = unitRecords.filter(r => parseInt(r.itemNo, 10) === n).sort(unitSortFn);
        if (group.length) return { mode: 'itemno', itemNo: n, group, rec: null };
      }
      return null;
    }

    function renderReturnPanels(rec, tg) {
      const nameEl = document.getElementById('returnItemName');
      const detailsEl = document.getElementById('returnDetails');
      if (!rec || !tg) {
        nameEl.textContent = '---';
        const bc0 = document.getElementById('returnBarcodeVal'); if (bc0) bc0.textContent = '---';
        const st0 = document.getElementById('returnStockVal'); if (st0) st0.textContent = '---';
        detailsEl.innerHTML = '';
        document.getElementById('returnCostVal').textContent = safeMoney(0);
        document.getElementById('returnPriceVal').textContent = safeMoney(0);
        document.getElementById('returnPriceSource').textContent = '---';
        returnPricing = { rec: null, price: 0, cost: 0, source: '' };
        calculateReturnTotal();
        return;
      }
      const group = tg.group;
      nameEl.textContent = rec.name;
      const bcEl = document.getElementById('returnBarcodeVal');
      if (bcEl) bcEl.textContent = rec.barcode || '---';
      const stEl = document.getElementById('returnStockVal');
      if (stEl) stEl.textContent = `${safeQty(rec.qty)} ${getUnitLabel(rec.unitType)}`;

      const base = group.find(r => r.supplierCode || r.supplierName) || group[0];
      const lastIn = group.map(r => r.lastIn).filter(x => x && x !== '-').sort().pop() || '-';
      const lastSale = group.map(r => r.lastSale).filter(x => x && x !== '-').sort().pop() || '-';
      const info = `<div class="ret-detail-grid">
        <div class="display-purple"><span>رقم الصنف</span><span>${escHtml(rec.itemNo)}</span></div>
        <div class="display-purple"><span>اسم الصنف</span><span>${escHtml(rec.name)}</span></div>
        <div class="display-purple"><span>المورد</span><span>${escHtml(base.supplierCode ? '[' + base.supplierCode + '] ' : '')}${escHtml(base.supplierName) || '-'}</span></div>
        <div class="display-purple"><span>آخر إدخال</span><span>${escHtml(formatAppDate(lastIn))}</span></div>
        <div class="display-purple"><span>آخر بيع</span><span>${escHtml(formatAppDate(lastSale))}</span></div>
      </div>`;
      const rowsHtml = group.map(r => {
        const sel = r.id === rec.id ? 'ret-sel' : '';
        return `<tr class="${sel}"><td>${escHtml(getUnitLabel(r.unitType))}</td><td>${escHtml(r.barcode)}</td><td>${parseFloat(r.packFactor) || 1}</td><td>${escHtml(safeQty(r.qty))}</td><td>${money2(getUnitCostFromRecord(r, group))}</td><td>${money2(getUnitSellFromRecord(r, group))}</td></tr>`;
      }).join('');
      detailsEl.innerHTML = info + `<div class="table-container sale-table-wrap" style="margin-bottom:12px;"><table class="purple-table sale-table">
        <thead><tr><th>الوحدة</th><th>الباركود</th><th>الشد</th><th>الرصيد</th><th>التكلفة</th><th>سعر النظام</th></tr></thead>
        <tbody>${rowsHtml}</tbody></table></div>`;

      const cost = getUnitCostFromRecord(rec, group);
      const last = findLastSalePrice(rec);
      let price, source;
      if (last) { price = last.price; source = `من آخر فاتورة بيع (${last.invoiceNo} — ${formatAppDate(last.date)})`; }
      else { price = getUnitSellFromRecord(rec, group); source = 'سعر النظام الحالي (لا توجد فاتورة بيع للصنف)'; }
      returnPricing = { rec, price, cost, source };
      document.getElementById('returnCostVal').textContent = money2(cost);
      document.getElementById('returnPriceVal').textContent = price > 0 ? money2(price) : t('unpricedText');
      document.getElementById('returnPriceSource').textContent = source;
      calculateReturnTotal();
    }

    function lookupReturnItem() {
      const code = toEnglishDigits(document.getElementById('returnCode').value).trim();
      const sel = document.getElementById('returnUnitSel');
      const tg = resolveReturnTarget(code);
      if (!tg) {
        sel.innerHTML = '<option value="">---</option>';
        sel.disabled = true;
        returnTargetKey = '';
        renderReturnPanels(null, null);
        return;
      }
      const key = tg.mode + ':' + tg.itemNo + ':' + (tg.rec ? tg.rec.id : '');
      if (key !== returnTargetKey) {
        returnTargetKey = key;
        sel.innerHTML = tg.group.map(r => `<option value="${escHtml(r.unitType)}">${escHtml(getUnitLabel(r.unitType))}</option>`).join('');
        if (tg.mode === 'barcode') sel.value = tg.rec.unitType;
        else sel.value = (tg.group.some(r => r.unitType === 'unit') ? 'unit' : tg.group[tg.group.length - 1].unitType);
      }
      // الوحدة قابلة للاختيار دائماً مثل البيع: المختارة تحدد الباركود/السعر/الرصيد/الإجمالي
      // وإرجاع الرصيد يكون لسجل الوحدة المختارة نفسها عند الحفظ.
      sel.disabled = false;
      const rec = tg.group.find(r => r.unitType === sel.value) || tg.rec || tg.group[0];
      if (rec && sel.value !== rec.unitType) sel.value = rec.unitType;
      renderReturnPanels(rec, tg);
    }

    function calculateReturnTotal() {
      const qty = parseEnFloat(document.getElementById('returnQty').value);
      const box = document.getElementById('returnLineTotal');
      if (!returnPricing.rec) { box.textContent = safeMoney(0); box.classList.remove('unpriced-alert'); return; }
      if (!(returnPricing.price > 0)) { box.textContent = `⚠️ ${t('unpricedText')}`; box.classList.add('unpriced-alert'); return; }
      box.classList.remove('unpriced-alert');
      box.textContent = money2(returnPricing.price * qty);
    }

    function clearReturnScreen(focus) {
      if (arguments[1] !== '__internal' && !requirePerm('returns.clear')) return;
      document.getElementById('returnCode').value = '';
      document.getElementById('returnQty').value = '1';
      returnTargetKey = '';
      lookupReturnItem();
      if (focus) document.getElementById('returnCode').focus();
    }

    function addItemToReturn() {
      if (!requirePerm('returns.addLine')) return;
      const rec = returnPricing.rec;
      const qty = parseEnFloat(document.getElementById('returnQty').value);
      if (!rec || !(qty > 0)) { SoundFX.warn(); showToast('⚠️ أدخل باركود أو رقم صنف صحيحًا وكمية أكبر من 0'); return; }
      if (!(returnPricing.price > 0)) { SoundFX.warn(); showToast(`⚠️ ${t('unpricedText')}! لا يمكن إرجاع صنف بدون سعر.`); return; }
      currentReturnItems.unshift({
        lineId: 'RLINE-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        recordId: rec.id, groupKey: rec.groupKey, itemNo: rec.itemNo,
        barcode: rec.barcode, name: rec.name, unitType: rec.unitType, packFactor: pricingFactor(rec),
        unitCost: rMoney(returnPricing.cost), unitPrice: rMoney(returnPricing.price),
        priceSource: returnPricing.source, qty,
        totalCost: rMoney(returnPricing.cost * qty),
        totalSell: rMoney(returnPricing.price * qty)
      });
      document.getElementById('printCurrentReturnBtn').disabled = true;
      renderCurrentReturnTable();
      clearReturnScreen(true, '__internal');
      SoundFX.save();
      showToast(`✅ تمت إضافة (${rec.name}) إلى المرتجع`);
    }

    function removeLineFromReturn(lineId) {
      if (!requirePermAny(['returns.deleteLine','returns.bulkDelete'])) return;
      lineId = decId(lineId);
      currentReturnItems = currentReturnItems.filter(x => x.lineId !== lineId);
      renderCurrentReturnTable();
      SoundFX.delete();
    }

    function renderCurrentReturnTable() {
      const tbody = document.getElementById('currentReturnTableBody');
      if (!tbody) return;
      tbody.innerHTML = currentReturnItems.map(it => `
        <tr>
          <td>${escHtml(it.barcode)}</td>
          <td>${escHtml(it.name)}</td>
          <td><span class="unit-badge invoice-unit-badge">${escHtml(getUnitLabel(it.unitType))}</span></td>
          <td>${money2(it.unitCost)}</td>
          <td>${money2(it.unitPrice)}</td>
          <td>${escHtml(safeQty(it.qty))}</td>
          <td>${money2(it.totalCost)}</td>
          <td>${money2(it.totalSell)}</td>
          <td><button class="btn-yellow mini-btn" onclick="removeLineFromReturn('${encArg(it.lineId)}')">${t('thDelete')}</button></td>
        </tr>`).join('');
      const tq = currentReturnItems.reduce((a, x) => a + (Number(x.qty) || 0), 0);
      const tc = currentReturnItems.reduce((a, x) => a + (Number(x.totalCost) || 0), 0);
      const ts = currentReturnItems.reduce((a, x) => a + (Number(x.totalSell) || 0), 0);
      document.getElementById('currentReturnTotalQty').textContent = +tq.toFixed(4);
      document.getElementById('currentReturnTotalCost').textContent = money2(tc);
      document.getElementById('currentReturnTotalSell').textContent = money2(ts);
    }

    // ----- تعديل الأرصدة (إضافة/خصم) مع التحقق قبل التنفيذ -----
    function findRecForLine(line) {
      return unitRecords.find(r => r.id === line.recordId)
        || unitRecords.find(r => recHasBarcode(r, line.barcode) && r.unitType === line.unitType)
        || null;
    }

    // الرصيد واحد لكل وحدات الصنف: البيع/الصرف بأي وحدة يكفي ما دام مجموع الحبات
    // في الصنف كله يكفي، مهما كانت وحدة التوريد (كرتون أو باكت أو حبة)
    function groupPiecesOf(groupKey) {
      return unitRecords.reduce((a, r) => r.groupKey === groupKey ? a + (parseFloat(r.qty) || 0) * (parseFloat(r.packFactor) || 1) : a, 0);
    }

    function planStockChange(changes) {
      const per = new Map();
      const missing = [];
      changes.forEach(({ line, delta }) => {
        if (!delta) return;
        const rec = findRecForLine(line);
        if (!rec) { missing.push({ line, delta }); return; }
        per.set(rec, (per.get(rec) || 0) + delta);
      });
      const net = new Map();
      per.forEach((d, rec) => {
        net.set(rec.groupKey, (net.get(rec.groupKey) || 0) + d * (parseFloat(rec.packFactor) || 1));
      });
      const short = [];
      per.forEach((d, rec) => {
        const n = net.get(rec.groupKey);
        if (d >= 0 || n >= 0 || short.some(x => x.rec.groupKey === rec.groupKey)) return;
        const f = parseFloat(rec.packFactor) || 1;
        const have = groupPiecesOf(rec.groupKey);
        if (have + n < -1e-6) short.push({ rec, need: r4(-n / f), avail: Math.max(0, Math.floor(have / f + 1e-6)) });
      });
      return { per, missing, short };
    }

    // وحدة نقص رصيدها تُفك لها الوحدة الأكبر (أو تُجمع من الأصغر) فلا يبقى رصيد سالب
    function coverDeficit(rec) {
      const f = parseFloat(rec.packFactor) || 1;
      let need = -(parseFloat(rec.qty) || 0) * f;
      if (need <= 1e-6) return;
      const facOf = r => parseFloat(r.packFactor) || 1;
      const others = unitRecords.filter(r => r !== rec && r.groupKey === rec.groupKey && (parseFloat(r.qty) || 0) > 0);
      let surplus = 0;
      const larger = others.filter(r => facOf(r) > f).sort((a, b) => facOf(a) - facOf(b));
      const smaller = others.filter(r => facOf(r) <= f).sort((a, b) => facOf(b) - facOf(a));
      larger.forEach(r => {
        if (need <= 1e-6) return;
        const n = Math.min(Math.floor((parseFloat(r.qty) || 0) + 1e-6), Math.ceil(need / facOf(r) - 1e-6));
        if (n <= 0) return;
        r.qty = r4((parseFloat(r.qty) || 0) - n);
        need -= n * facOf(r);
        if (need < 0) { surplus = -need; need = 0; }
      });
      smaller.concat(larger).forEach(r => {
        if (need <= 1e-6) return;
        const take = Math.min(parseFloat(r.qty) || 0, need / facOf(r));
        r.qty = r4((parseFloat(r.qty) || 0) - take);
        need -= take * facOf(r);
      });
      // الفائض من الوحدة المفكوكة يبقى بالوحدة نفسها، وما لا يكملها يذهب لأصغر وحدة
      const base = unitRecords.filter(r => r.groupKey === rec.groupKey).sort((a, b) => facOf(a) - facOf(b))[0];
      let whole = Math.floor(surplus / f + 1e-6);
      const rest = r4(surplus - whole * f);
      if (rest > 0 && base !== rec) base.qty = r4((parseFloat(base.qty) || 0) + rest / facOf(base));
      else whole = surplus / f;
      rec.qty = r4(whole - Math.max(0, need) / f);
      if (Math.abs(rec.qty) < 1e-6) rec.qty = 0;
    }

    function commitStockChange(per) {
      per.forEach((d, rec) => {
        let q = r4((parseFloat(rec.qty) || 0) + d);
        if (q < 0 && q > -1e-6) q = 0;
        rec.qty = q;
      });
      per.forEach((d, rec) => { if (d < 0) coverDeficit(rec); });
    }

    function saveReturnInvoice() {
      if (!requirePerm('returns.save')) return;
      if (currentReturnItems.length === 0) { SoundFX.warn(); showToast('⚠️ المرتجع فارغ! أضف صنفًا واحدًا على الأقل.'); return; }

      const plan = planStockChange(currentReturnItems.map(l => ({ line: l, delta: l.qty })));
      if (plan.missing.length) {
        SoundFX.warn();
        showToast(`⚠️ الصنف (${plan.missing[0].line.name}) لم يعد موجودًا في المخزن. احذفه من المرتجع أو أعد إدخاله من شاشة تعريف الأصناف.`);
        return;
      }
      commitStockChange(plan.per);

      const now = new Date();
      const totalQty = currentReturnItems.reduce((a, x) => a + x.qty, 0);
      const totalCost = currentReturnItems.reduce((a, x) => a + x.totalCost, 0);
      const totalSell = currentReturnItems.reduce((a, x) => a + x.totalSell, 0);
      const ret = {
        uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        returnNo: (returnSeqCounter = mlNextNo(returnSeqCounter, salesReturns, 'returnNo')),
        date: localDateStr(now),
        time: localTimeStr(now),
        user: currentUser ? currentUser.username : 'master',
        totalQty: +totalQty.toFixed(4),
        totalCost: rMoney(totalCost),
        totalSell: rMoney(totalSell),
        items: currentReturnItems.map(x => ({ ...x }))
      };
      salesReturns.unshift(ret);
      lastSavedReturnNo = ret.returnNo;
      returnSeqCounter += 1;
      currentReturnItems = [];

      const savedOk = saveAllToLocalStorage();
      renderStorageTable();
      renderLowStockTable();
      renderCurrentReturnTable();
      updateReturnBadge();
      if (!savedOk) { SoundFX.warn(); return; }
      clearReturnScreen(true, '__internal');
      document.getElementById('printCurrentReturnBtn').disabled = false;
      SoundFX.save();
      showToast(`✅ تم حفظ المرتجع رقم ${escHtml(safeQty(mlSeq(ret.returnNo)))} وإضافة الكميات إلى الأرصدة. يمكنك طباعته الآن.`);
    }

    // ----- الطباعة -----
    function printHtmlMulti(html, thermalInnerHtml) {
      openPrintChoiceModal(html, thermalInnerHtml || html, true);
    }

    const PR_TH = 'border:1px solid #000; padding:5px;';
    function printReturnByNo(no) {
      if (!requirePerm('returns.print')) return;
      const ret = salesReturns.find(x => x.returnNo === no);
      if (!ret) return;
      // qa38: الملغي يُطبع موسوماً (للعرض والطباعة فقط)، المنع للتعديل لا للطباعة
      SoundFX.print();
      const parts = buildReturnPrint(ret);
      printHtmlMulti(parts.html, parts.thermal);
    }

    function buildReturnPrint(ret) {
      if (!Array.isArray(ret.items)) ret.items = [];
      // عمود الباركود على يمين الاسم؛ يُخفى فقط لو كل الأصناف بلا باركود
      const hasBarcode = ret.items.some(it => String(it.barcode || '').trim());
      const bcSpecA4 = hasBarcode ? [{ header: 'الباركود', get: it => it.barcode, min: 7, max: 14 }] : [];
      const bcSpecTh = hasBarcode ? [{ header: 'الباركود', get: it => it.barcode, min: 10, max: 24 }] : [];
      const html = `
        <div class="inv-watermark-wrap" style="${invoiceA4Style(780)}">
          ${cancelledPrintBanner(ret)}
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('مرتجع مبيعات', 6)}
          <div style="display:flex; justify-content:space-between; margin-bottom: 10px; font-weight:bold; border-bottom:1px solid #000; padding-bottom:6px;">
            <span>رقم المرتجع: ${escHtml(safeQty(mlSeq(ret.returnNo)))}</span>
            <span>التاريخ: ${escHtml(formatAppDate(ret.date))} ${escHtml(formatTime12h(ret.time))}</span>
            <span>المستخدم: ${escHtml(ret.user)}</span>
          </div>
          <table class="inv-print-table" style="width:100%; border-collapse:collapse; text-align:center; margin-bottom:12px;">
            ${colgroupHtml(ret.items, [
              ...bcSpecA4,
              { header: 'اسم الصنف', name: true },
              { header: 'الوحدة', get: it => getUnitLabel(it.unitType), min: 6, max: 12 },
              { header: 'التكلفة', get: it => money2(it.unitCost), min: 7, max: 12 },
              { header: 'سعر البيع', get: it => money2(it.unitPrice), min: 7, max: 12 },
              { header: 'الكمية', get: it => it.qty, min: 6, max: 10 },
              { header: 'إجمالي التكلفة', get: it => money2(it.totalCost), min: 8, max: 14 },
              { header: 'إجمالي البيع', get: it => money2(it.totalSell), min: 8, max: 14 }
            ], { tableEm: 46, nameMin: 30 })}
            <thead><tr style="background:#eee;">
              ${hasBarcode ? `<th style="${PR_TH}">الباركود</th>` : ''}<th style="${PR_TH}">اسم الصنف</th><th style="${PR_TH}">الوحدة</th>
              <th style="${PR_TH}">التكلفة</th><th style="${PR_TH}">سعر البيع</th><th style="${PR_TH}">الكمية</th>
              <th style="${PR_TH}">إجمالي التكلفة</th><th style="${PR_TH}">إجمالي البيع</th>
            </tr></thead>
            <tbody>${ret.items.map(it => `<tr>
              ${hasBarcode ? `<td class="inv-barcode" style="${PR_TH}">${escHtml(it.barcode)}</td>` : ''}<td style="${PR_TH}">${itemNameHtml(it.name)}</td><td style="${PR_TH}">${escHtml(getUnitLabel(it.unitType))}</td>
              <td style="${PR_TH}">${money2(it.unitCost)}</td><td style="${PR_TH}">${money2(it.unitPrice)}</td><td style="${PR_TH}">${escHtml(safeQty(it.qty))}</td>
              <td style="${PR_TH}">${money2(it.totalCost)}</td><td style="${PR_TH}">${money2(it.totalSell)}</td></tr>`).join('')}</tbody>
          </table>
          <div style="display:flex; justify-content:space-between; font-size:1.05rem; font-weight:900; border-top:2px solid #000; padding-top:6px;">
            <span>مجموع الكميات: ${escHtml(safeQty(ret.totalQty))}</span>
            <span>توتال التكلفة: ${money2(ret.totalCost)}</span>
            <span>توتال البيع: ${money2(ret.totalSell)}</span>
          </div>
          </div>
        </div>`;
      const thermalRetHtml = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('مرتجع مبيعات', getInvoiceTypeDesign(typeKey))}
        ${ret.cancelled ? '<div style="text-align:center;color:#dc2626;font-weight:900;font-size:20px;border:2px solid #dc2626;border-radius:6px;padding:2px;margin:4px 0">ملغي</div>' : ''}
        <div class="tr-meta">
          <div class="tr-meta-row"><span>رقم المرتجع:</span><span>${escHtml(safeQty(mlSeq(ret.returnNo)))}</span></div>
          <div class="tr-meta-row"><span>التاريخ:</span><span>${escHtml(formatAppDate(ret.date))} ${escHtml(formatTime12h(ret.time))}</span></div>
          <div class="tr-meta-row"><span>المستخدم:</span><span>${escHtml(ret.user)}</span></div>
        </div>
        <table class="tr-table">
          ${colgroupHtml(ret.items, [
            ...bcSpecTh,
            { header: 'الصنف', name: true },
            { header: 'الوحدة', get: it => getUnitLabel(it.unitType), min: 11, max: 20 },
            { header: 'كمية', get: it => it.qty, min: 9, max: 15 },
            { header: 'سعر', get: it => money2(it.unitPrice), min: 10, max: 18 },
            { header: 'إجمالي', get: it => money2(it.totalSell), min: 13, max: 24 }
          ], { tableEm: typeKey === 'cashier58' ? 18.5 : 24, nameMin: 35, nameMax: 42 })}
          <thead>
            <tr>
              ${hasBarcode ? '<th>الباركود</th>' : ''}
              <th style="text-align:right;">الصنف</th>
              <th>الوحدة</th>
              <th>كمية</th>
              <th>سعر</th>
              <th>إجمالي</th>
            </tr>
          </thead>
          <tbody>
            ${ret.items.map(it => `
              <tr>
                ${hasBarcode ? `<td class="tr-barcode">${escHtml(it.barcode)}</td>` : ''}
                <td class="tr-name">${itemNameHtml(it.name)}</td>
                <td class="tr-unit">${escHtml(getUnitLabel(it.unitType))}</td>
                <td>${escHtml(safeQty(it.qty))}</td>
                <td>${money2(it.unitPrice)}</td>
                <td>${money2(it.totalSell)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="tr-totals">
          <div class="tr-total-row"><span>مجموع الكميات:</span><span>${escHtml(safeQty(ret.totalQty))}</span></div>
          <div class="tr-total-row tr-grand"><span>إجمالي المرتجع:</span><span>${money2(ret.totalSell)}</span></div>
        </div>
        <div class="tr-footer">***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      return { html, thermal: thermalRetHtml };
    }

    function printLastSavedReturn() {
      if (!requirePerm('returns.print')) return;
      if (lastSavedReturnNo) printReturnByNo(lastSavedReturnNo);
    }

    // طباعة مجمّعة من تاريخ إلى تاريخ: كل أصناف المرتجعات في جدول واحد
    // ----- تقرير المرتجعات (نافذة منبثقة) -----
    function openReturnsReport() {
      if (!requirePermAny(['returns.report','reports.openReturns'])) return;
      SoundFX.view();
      renderReturnsReport();
      document.getElementById('returnsReportModal').classList.add('open');
    }
    function closeReturnsReport() { document.getElementById('returnsReportModal').classList.remove('open'); }

    function renderReturnsReport() {
      const admin = isMasterAdmin();
      const tbody = document.getElementById('returnsReportBody');
      tbody.innerHTML = salesReturns.map(r => `
        <tr data-report-kind="returns" data-report-id="${escHtml(r.returnNo)}">
          <td class="invoice-num-title">${escHtml(safeQty(mlSeq(r.returnNo)))}</td>
          <td>${escHtml(formatAppDate(r.date))} <small>${escHtml(formatTime12h(r.time))}</small></td>
          <td>${escHtml(r.user)}</td>
          <td>${escHtml(r.items.length)}</td>
          <td>${escHtml(safeQty(r.totalQty))}</td>
          <td>${money2(r.totalCost)}</td>
          <td>${money2(r.totalSell)}</td>
          <td><button class="btn-yellow mini-btn" onclick="openReturnDetails(${escHtml(safeQty(r.returnNo))})">عرض</button></td>
          <td><button class="btn-yellow mini-btn "  onclick="openReturnEdit(${escHtml(safeQty(r.returnNo))})">${t('thEdit')}</button></td>
        </tr>`).join('') || '<tr><td colspan="9">لا توجد مرتجعات بعد.</td></tr>';
      const tc = activeDocs(salesReturns).reduce((a, r) => a + (Number(r.totalCost) || 0), 0);
      const ts = activeDocs(salesReturns).reduce((a, r) => a + (Number(r.totalSell) || 0), 0);
      const tq = activeDocs(salesReturns).reduce((a, r) => a + (Number(r.totalQty) || 0), 0);
      document.getElementById('retRepCount').textContent = salesReturns.length;
      document.getElementById('retRepQty').textContent = +tq.toFixed(4);
      document.getElementById('retRepCost').textContent = money2(tc);
      document.getElementById('retRepSell').textContent = money2(ts);
    }

    function openReturnDetails(no) {
      if (!requirePermAny(['returns.view','reports.periodReturns'])) return;
      const ret = salesReturns.find(x => x.returnNo === no);
      if (!ret) return;
      SoundFX.view();
      document.getElementById('returnDetailsHeader').textContent = `↩️ تفاصيل المرتجع رقم ${escHtml(safeQty(mlSeq(ret.returnNo)))} (${formatAppDate(ret.date)} ${formatTime12h(ret.time)}) — المستخدم: ${ret.user}`;
      document.getElementById('returnDetailsBody').innerHTML = ret.items.map(it => `
        <tr><td>${escHtml(it.barcode)}</td><td>${itemNameHtml(it.name)}</td><td>${escHtml(getUnitLabel(it.unitType))}</td>
        <td>${money2(it.unitCost)}</td><td>${money2(it.unitPrice)}</td><td>${escHtml(safeQty(it.qty))}</td><td>${money2(it.totalCost)}</td><td>${money2(it.totalSell)}</td></tr>`).join('');
      document.getElementById('returnDetailsTotals').textContent = `مجموع الكميات: ${escHtml(safeQty(ret.totalQty))} | توتال التكلفة: ${money2(ret.totalCost)} | توتال البيع: ${money2(ret.totalSell)}`;
      document.getElementById('returnDetailsPrintBtn').onclick = () => printReturnByNo(no);
      document.getElementById('returnDetailsModal').classList.add('open');
    }
    function closeReturnDetails() { document.getElementById('returnDetailsModal').classList.remove('open'); }

    // ----- تعديل مرتجع -----
    let returnEditNo = null;
    let returnEditLines = [];

    function openReturnEdit(no) {
      if (!requirePerm('returns.edit')) return;
      const ret = salesReturns.find(x => x.returnNo === no);
      if (!ret) return;
      returnEditNo = no;
      returnEditLines = ret.items.map(l => ({ ...l }));
      document.getElementById('returnEditHeader').textContent = `✏️ تعديل المرتجع رقم ${no} (${formatAppDate(ret.date)})`;
      renderReturnEdit();
      document.getElementById('returnEditModal').classList.add('open');
    }
    function closeReturnEdit() { document.getElementById('returnEditModal').classList.remove('open'); returnEditNo = null; }

    function renderReturnEdit() {
      document.getElementById('returnEditBody').innerHTML = returnEditLines.map((l, i) => `
        <tr>
          <td>${escHtml(l.barcode)}</td><td>${escHtml(l.name)}</td><td>${escHtml(getUnitLabel(l.unitType))}</td>
          <td>${money2(l.unitCost)}</td><td>${money2(l.unitPrice)}</td>
          <td><input type="text" inputmode="decimal" class="input-green num-input" style="width:90px;text-align:center;" value="${escHtml(safeQty(l.qty))}" oninput="onReturnEditQty(${i}, this.value)" /></td>
          <td id="reTot_${i}">${money2(l.unitPrice * l.qty)}</td>
          <td><button class="btn-yellow mini-btn "  onclick="removeReturnEditLine(${i})">${t('thDelete')}</button></td>
        </tr>`).join('');
      updateReturnEditTotals();
    }
    function onReturnEditQty(i, v) {
      returnEditLines[i].qty = parseEnFloat(v);
      const c = document.getElementById('reTot_' + i);
      if (c) c.textContent = money2(returnEditLines[i].unitPrice * returnEditLines[i].qty);
      updateReturnEditTotals();
    }
    function removeReturnEditLine(i) {
      if (!requirePermAny(['returns.edit','returns.bulkDelete'])) return; returnEditLines.splice(i, 1); renderReturnEdit(); }
    function updateReturnEditTotals() {
      const q = returnEditLines.reduce((a, l) => a + (Number(l.qty) || 0), 0);
      const c = returnEditLines.reduce((a, l) => a + (Number(l.unitCost) || 0) * (Number(l.qty) || 0), 0);
      const s = returnEditLines.reduce((a, l) => a + (Number(l.unitPrice) || 0) * (Number(l.qty) || 0), 0);
      document.getElementById('returnEditTotals').textContent = `مجموع الكميات: ${+q.toFixed(4)} | توتال التكلفة: ${money2(c)} | توتال البيع: ${money2(s)}`;
    }

    function saveReturnEdit() {
      if (!requirePerm('returns.edit')) return;
      const ret = salesReturns.find(x => x.returnNo === returnEditNo);
      if (!ret || ret.cancelled) return;
      if (!returnEditLines.length) { SoundFX.warn(); showToast('⚠️ لا يمكن حفظ مرتجع بدون أصناف — استخدم زر الحذف لحذف المرتجع كاملاً.'); return; }
      if (returnEditLines.some(l => !(l.qty > 0))) { SoundFX.warn(); showToast('⚠️ الكمية يجب أن تكون أكبر من 0 لكل صنف.'); return; }

      const changes = ret.items.map(old => {
        const nw = returnEditLines.find(l => l.lineId === old.lineId);
        return { line: old, delta: (nw ? nw.qty : 0) - old.qty };
      });
      const plan = planStockChange(changes);
      if (plan.missing.some(m => m.delta > 0)) { SoundFX.warn(); showToast('⚠️ أحد الأصناف لم يعد موجودًا في المخزن، لا يمكن زيادة كميته.'); return; }
      if (plan.short.length) {
        SoundFX.warn();
        showToast(`⚠️ لا يمكن تخفيض الكمية: رصيد (${plan.short[0].rec.name}) الحالي أقل من المطلوب خصمه (${plan.short[0].need}).`);
        return;
      }
      commitStockChange(plan.per);
      ret.items = returnEditLines.map(l => ({ ...l, totalCost: rMoney(l.unitCost * l.qty), totalSell: rMoney(l.unitPrice * l.qty) }));
      ret.totalQty = +ret.items.reduce((a, l) => a + l.qty, 0).toFixed(4);
      ret.totalCost = rMoney(ret.items.reduce((a, l) => a + l.totalCost, 0));
      ret.totalSell = rMoney(ret.items.reduce((a, l) => a + l.totalSell, 0));
      ret.editedAt = localDateStr() + ' ' + localTimeStr();
      saveAllToLocalStorage();
      closeReturnEdit();
      renderReturnsReport();
      if (typeof renderReports === 'function') renderReports();
      renderStorageTable();
      renderLowStockTable();
      SoundFX.save();
      showToast(`✅ تم تعديل المرتجع ${escHtml(safeQty(mlSeq(ret.returnNo)))} وتحديث الأرصدة.`);
    }

    // ----- حذف / مسح -----
    function reverseReturnsStock(list) {
      const changes = [];
      // qa47: مرتجع بيع ملغي لا يُعكس ثانية عند مسحه من العداد
      (list || []).filter(r => !isCancelledDoc(r)).forEach(r => r.items.forEach(l => changes.push({ line: l, delta: -l.qty })));
      return planStockChange(changes);
    }

    async function deleteReturn(no) {
      if (!(window.__bulkCtx ? requirePerm('returns.bulkDelete') : requirePerm('returns.delete'))) return;
      const ret = salesReturns.find(x => x.returnNo === no);
      if (!ret) return;
      if (ret.cancelled) { showToast('⚠️ هذا المرتجع ملغي أصلاً.'); return; }
      const c = window.__bulkCtx ? { ok: true, reverse: true } : await uiConfirm(`هل تريد حذف المرتجع رقم ${no}؟`, {});
      if (!c.ok) return;
      if (true) { // عكس الأثر تلقائي دائماً عند الإلغاء
        const plan = reverseReturnsStock([ret]);
        if (plan.missing.length) {
          const msg = `⚠️ الصنف (${plan.missing[0].line.name || ''}) لم يعد موجوداً في المخزن، فلن يُعكس أثره على الأرصدة. هل تريد حذف المرتجع رغم ذلك؟`;
          const proceed = window.__bulkCtx
            ? (window.__bulkMissingWarned || (window.__bulkMissingWarned = true, (await uiConfirm(msg, { yesLabel: 'نعم، حذف رغم ذلك' })).ok))
            : confirm(msg);
          if (!proceed) return;
        }
        if (plan.short.length) {
          SoundFX.warn();
          showToast(`⚠️ لا يمكن عكس الأرصدة: رصيد (${plan.short[0].rec.name}) الحالي أقل من الكمية المرتجعة (${plan.short[0].need}). عدّل الرصيد أولاً ثم ألغِ.`);
          return;
        }
        commitStockChange(plan.per);
      }
      ret.cancelled = true; ret.cancelledAt = new Date().toISOString();
      saveAllToLocalStorage();
      renderReturnsReport();
      if (typeof renderReports === 'function') renderReports();
      showReportReturnsPeriod(true);
      renderStorageTable();
      renderLowStockTable();
      SoundFX.delete();
      showToast(`🗑️ تم حذف المرتجع ${no}`);
    }

    function openReturnsCounter() {
      if (!requirePerm('returns.counter')) return;
      document.getElementById('retClearFrom').value = '';
      document.getElementById('retClearTo').value = '';
      document.getElementById('retClearReverse').checked = false;
      document.getElementById('retCounterInfo').textContent = `عدد المرتجعات المسجلة: ${salesReturns.length} — رقم المرتجع القادم: ${mlSeq(returnSeqCounter)}`;
      document.getElementById('returnsCounterModal').classList.add('open');
    }
    function closeReturnsCounter() { document.getElementById('returnsCounterModal').classList.remove('open'); }

    async function clearReturnsRun(all) {
      if (!requirePerm('returns.clearCounter')) return;
      let list;
      let label;
      if (all) {
        list = salesReturns.slice();
        label = 'كل المرتجعات';
      } else {
        const f = parseInt(toEnglishDigits(document.getElementById('retClearFrom').value).trim(), 10);
        const t2 = parseInt(toEnglishDigits(document.getElementById('retClearTo').value).trim(), 10);
        if (isNaN(f) && isNaN(t2)) { SoundFX.warn(); showToast('⚠️ اكتب رقم المرتجع (من) و/أو (إلى)، أو استخدم زر مسح الكل.'); return; }
        let a = isNaN(f) ? t2 : f, b = isNaN(t2) ? f : t2;
        if (a > b) { const x = a; a = b; b = x; }
        list = salesReturns.filter(r => mlSeq(r.returnNo) >= a && mlSeq(r.returnNo) <= b);
        label = `المرتجعات من ${a} إلى ${b}`;
      }
      if (!list.length) { SoundFX.warn(); showToast('⚠️ لا توجد مرتجعات مطابقة.'); return; }
      const reverse = document.getElementById('retClearReverse').checked;
      const c = await uiConfirm(`سيتم مسح ${label} (${list.length} مرتجع)${all ? ' وتصفير عداد المرتجعات ليبدأ من 1' : ''}${reverse ? ' مع خصم كمياتها من الأرصدة' : ' (دون تغيير الأرصدة)'}. هل أنت متأكد؟`);
      if (!c.ok) return;
      if (reverse) {
        const plan = reverseReturnsStock(list);
        if (plan.missing.length &&
            !(await uiConfirm(`⚠️ ${plan.missing.length} صنف في المرتجعات لم يعد موجوداً في المخزن، فلن يُعكس أثره على الأرصدة. هل تريد المسح رغم ذلك؟`, { yesLabel: 'نعم، مسح رغم ذلك' })).ok) return;
        if (plan.short.length) {
          SoundFX.warn();
          showToast(`⚠️ لا يمكن عكس الأرصدة: رصيد (${plan.short[0].rec.name}) الحالي أقل من المطلوب خصمه (${plan.short[0].need}).`);
          return;
        }
        commitStockChange(plan.per);
      }
      const ids = new Set(list.map(r => r.returnNo));
      salesReturns = salesReturns.filter(r => !ids.has(r.returnNo));
      if (all) returnSeqCounter = 1;
      saveAllToLocalStorage();
      closeReturnsCounter();
      renderReturnsReport();
      renderStorageTable();
      renderLowStockTable();
      updateReturnBadge();
      SoundFX.delete();
      showToast(`🗑️ تم مسح ${list.length} مرتجع${all ? ' وتصفير العداد إلى 1' : ''}.`);
    }


// مشترك: التحديد الجماعي وAccess وPDF
// شريحة نواة منقولة حرفياً من index.html الأصلي (أسطر 16336-17733) بترتيب تنفيذها نفسه.
// لا تُحمَّل وحدها: تُجمَّع مع باقي الشرائح في وحدة نواة واحدة بأداة tools/assemble-renderer.js
// لأن شرائح النواة تتشارك حالة معجمية واحدة ورفعاً للدوال عبر حدودها (انظر تقرير التقسيم).
    // ============================================================
    //  شاشة التقارير (مسؤول فقط): مجموع المبيعات + مجموع المرتجعات
    //  + مجموع البيع بعد خصم المرتجعات (صافي)، وفواتير/مرتجعات
    //  بنوافذها المعتادة، وعرض فترة من تاريخ إلى تاريخ مع طباعتها.
    //  الربح: من التكلفة المسجلة في سطر الفاتورة إن وُجدت، وإلا
    //  من تكلفة الصنف الحالية. المرتجعات تعيد الرصيد للمخزن
    //  (عند حفظها) وتُخصم هنا من الصافي ومن تكلفة المبيعات.
    // ============================================================
    function reportLineCost(line, unitRecs, groupMap) {
      if (line && line.unitCost !== undefined && line.unitCost !== null && Number.isFinite(parseFloat(line.unitCost))) {
        return parseFloat(line.unitCost);
      }
      const rec = (unitRecs || []).find(r => r.id === (line && line.recordId))
        || (unitRecs || []).find(r => recHasBarcode(r, line && line.barcode) && r.unitType === (line && line.unitType))
        || (unitRecs || []).find(r => String(r.groupKey) === String(line && line.groupKey) && r.unitType === (line && line.unitType));
      if (!rec) return 0;
      const recs = groupMap ? (groupMap.get(String(rec.groupKey)) || [rec]) : [rec];
      return getUnitCostFromRecord(rec, recs);
    }
    function computeReports(fromDate, toDate, src) {
      src = src || {};
      if (typeof _dbMode !== 'undefined' && _dbMode && !src.savedInvoices) {
        const r = dbQuerySync('reportsSummary', { from: fromDate || '', to: toDate || '' });
        return { ...r, netCost: r.salesCost - r.returnsCost,
          paymentsCount: undefined, salesList: [], returnsList: [] };
      }
      const invoices = src.savedInvoices || savedInvoices;
      const returns = src.salesReturns || salesReturns;
      const units = src.unitRecords || unitRecords;
      const supply = src.supplyInvoices || supplyInvoices;
      const payments = src.supplierPayments || supplierPayments;
      const inRange = d => {
        const ds = String(d || '').slice(0, 10);
        if (!fromDate && !toDate) return true;
        if (!ds) return false;
        let a = fromDate || '', b = toDate || '';
        if (a && b && a > b) { const x = a; a = b; b = x; }
        return (!a || ds >= a) && (!b || ds <= b);
      };
      const groupMap = new Map();
      units.forEach(r => {
        const k = String(r.groupKey);
        if (!groupMap.has(k)) groupMap.set(k, []);
        groupMap.get(k).push(r);
      });
      const salesList = invoices.filter(inv => !inv.cancelled && inRange(inv.date));
      const returnsList = returns.filter(r => !r.cancelled && inRange(r.date));
      const supplyList = supply.filter(inv => !inv.cancelled && inRange(inv.date));
      const paymentsList = payments.filter(p => !p.cancelled && inRange(p.date));
      const salesTotal = salesList.reduce((a, inv) => a + (Number.isFinite(parseFloat(inv.totalAmount))
        ? parseFloat(inv.totalAmount)
        : (inv.items || []).reduce((x, it) => x + (parseFloat(it.total) || 0), 0)), 0);
      const returnsTotal = returnsList.reduce((a, r) => a + (Number.isFinite(parseFloat(r.totalSell))
        ? parseFloat(r.totalSell)
        : (r.items || []).reduce((x, it) => x + (parseFloat(it.totalSell) || 0), 0)), 0);
      const salesCost = salesList.reduce((a, inv) => a + (inv.items || []).reduce(
        (x, it) => x + reportLineCost(it, units, groupMap) * (parseFloat(it.qty) || 0), 0), 0);
      const returnsCost = returnsList.reduce((a, r) => a + (Number.isFinite(parseFloat(r.totalCost))
        ? parseFloat(r.totalCost)
        : (r.items || []).reduce((x, it) => x + reportLineCost(it, units, groupMap) * (parseFloat(it.qty) || 0), 0)), 0);
      let invCost = 0, invSell = 0;
      units.forEach(r => {
        const recs = groupMap.get(String(r.groupKey)) || [r];
        const q = parseFloat(r.qty) || 0;
        invCost += q * getUnitCostFromRecord(r, recs);
        invSell += q * getUnitSellFromRecord(r, recs);
      });
      const supRetList = (src.supplierReturns || supplierReturns).filter(r => !r.cancelled && inRange(r.date));
      const exchList = (src.exchangeDocs || exchangeDocs).filter(r => !r.cancelled && inRange(r.date));
      const supplierReturnsTotal = supRetList.reduce((a, r) => a + (parseFloat(r.totalCost) || 0), 0);
      const exchangeTotal = exchList.reduce((a, r) => a + (parseFloat(r.totalCost) || 0), 0);
      const supplyTotal = supplyList.reduce((a, inv) => a + (parseFloat(inv.totalCost) || 0), 0);
      const paidTotal = paymentsList.reduce((a, p) => a + (parseFloat(p.amount) || 0), 0);
      // qa43: زائد تبديل رفض المستخدم إضافته لحساب المورد لا يدخل المستحق،
      // كما في حساب المورد نفسه (exchangeDocSupplierNet): أثره الصافي صفر
      const upTo = d => { const ds = String(d || '').slice(0, 10); return !toDate || (ds && ds <= toDate); };
      const exchDue = activeDocs(src.exchangeDocs || exchangeDocs).filter(r => upTo(r.date)).reduce((a, r) => {
        const t = parseFloat(r.totalCost) || 0;
        if (r.excessToSupplier === false && t > 0) {
          const nets = {};
          (r.items || []).forEach(it => {
            const k = String(it.supplierId || '');
            nets[k] = (nets[k] || 0) + (it.mode === 'deduct' ? -1 : 1) * (parseFloat(it.totalCost) || 0);
          });
          const pos = Object.values(nets).filter(v => v > 0).reduce((x, v) => x + v, 0);
          const neg = Object.values(nets).filter(v => v < 0).reduce((x, v) => x + v, 0);
          return a + (pos > 0 ? neg + pos * ((-neg) / pos) : t);
        }
        return a + t;
      }, 0);
      // qa45: «المتبقي المستحق» رصيد تراكمي حتى نهاية المدى المختار
      // (بلا مدى = كل الأزمنة كما في بطاقة الملخص)
      const dueAll = activeDocs(supply).filter(inv => upTo(inv.date)).reduce((a, inv) => a + (parseFloat(inv.totalCost) || 0), 0)
        + exchDue
        - activeDocs(src.supplierReturns || supplierReturns).filter(r => upTo(r.date)).reduce((a, r) => a + (parseFloat(r.totalCost) || 0), 0);
      const paidAll = activeDocs(payments).filter(p => upTo(p.date)).reduce((a, p) => a + (parseFloat(p.amount) || 0), 0);
      return {
        salesTotal, returnsTotal, netTotal: salesTotal - returnsTotal,
        salesCost, returnsCost, netCost: salesCost - returnsCost,
        salesProfit: (salesTotal - returnsTotal) - (salesCost - returnsCost),
        inventoryCost: invCost, inventorySell: invSell, inventoryProfit: invSell - invCost,
        supplyTotal, paidTotal, remainingDue: dueAll - paidAll,
        salesCount: salesList.length, returnsCount: returnsList.length,
        supplyCount: supplyList.length, paymentsCount: paymentsList.length,
        supplierReturnsTotal, supplierReturnsCount: supRetList.length,
        exchangeTotal, exchangeCount: exchList.length,
        salesList, returnsList
      };
    }
    function renderReports() {
      if (!canDo('screen.reports')) return;
      // qa38: مجاميع التقارير القديمة لا تظهر لمن مُنع تبويباتها
      if (!canDo('reports.tabSales') && !canDo('reports.tabExtra')) {
        ['reportSalesTotal','reportReturnsTotal','reportNetTotal','reportSalesCost','reportSalesProfit',
         'reportInvCost','reportInvSell','reportInvProfit','reportSupplyTotal','reportPaidTotal',
         'reportRemainingDue','reportSalesCount','reportReturnsCount','reportSupplyCount',
         'reportSupplierReturnsTotal','reportSupplierReturnsCount','reportExchangeTotal','reportExchangeCount',
         'repDaySales','repMonthSales','repYearSales'].forEach(id => {
          const el = document.getElementById(id); if (el) el.textContent = '—';
        });
        return;
      }
      const r = computeReports('', '');
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('reportSalesTotal', safeMoney(r.salesTotal));
      set('reportReturnsTotal', safeMoney(r.returnsTotal));
      set('reportNetTotal', safeMoney(r.netTotal));
      set('reportSalesCost', safeMoney(r.salesCost));
      set('reportSalesProfit', safeMoney(r.salesProfit));
      set('reportInvCost', safeMoney(r.inventoryCost));
      set('reportInvSell', safeMoney(r.inventorySell));
      set('reportInvProfit', safeMoney(r.inventoryProfit));
      set('reportSupplyTotal', safeMoney(r.supplyTotal));
      set('reportPaidTotal', safeMoney(r.paidTotal));
      set('reportRemainingDue', safeMoney(r.remainingDue));
      set('reportSalesCount', String(r.salesCount));
      set('reportReturnsCount', String(r.returnsCount));
      set('reportSupplyCount', String(r.supplyCount));
      set('reportSupplierReturnsTotal', safeMoney(r.supplierReturnsTotal));
      set('reportSupplierReturnsCount', String(r.supplierReturnsCount));
      set('reportExchangeTotal', safeMoney(r.exchangeTotal));
      set('reportExchangeCount', String(r.exchangeCount));
      const day = getTodayDate();
      const salesSum = prefix => safeMoney(savedInvoices.filter(x => !x.cancelled && String(x.date).startsWith(prefix)).reduce((a, x) => a + (Number(x.totalAmount) || 0), 0));
      set('repDaySales', salesSum(day));
      set('repMonthSales', salesSum(day.slice(0, 7)));
      set('repYearSales', salesSum(day.slice(0, 4)));
      showReportSalesPeriod(true);
      showReportReturnsPeriod(true);
      showReportPaymentsPeriod(true);
      showReportSupplierReturnsPeriod(true);
    }
    function reportPeriodList(kind) {
      const from = document.getElementById(kind === 'sales' ? 'reportSalesFrom' : 'reportReturnsFrom').value || '';
      const to = document.getElementById(kind === 'sales' ? 'reportSalesTo' : 'reportReturnsTo').value || '';
      if (!from && !to) return (kind === 'sales' ? savedInvoices : salesReturns).slice();
      return kind === 'sales'
        ? selectRangeRecords(savedInvoices, r => r.date, r => Number(r.invoiceNo), from, to, null, null) || []
        : selectRangeRecords(salesReturns, r => r.date, r => Number(r.returnNo), from, to, null, null) || [];
    }
    function showReportSalesPeriod(silent) {
      if (!canDo('reports.periodSales')) { if (!silent) showPermDenied('reports.periodSales'); return; }
      const list = reportPeriodList('sales');
      const body = document.getElementById('reportSalesPeriodBody');
      const sorted = list.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || (a.invoiceNo - b.invoiceNo));
      const total = activeDocs(sorted).reduce((a, inv) => a + (parseFloat(inv.totalAmount) || 0), 0);
      document.getElementById('reportSalesPeriodTotal').textContent = safeMoney(total);
      body.innerHTML = sorted.map(inv => `
        <tr data-report-kind="sales" data-report-id="${escHtml(inv.invoiceNo)}"${inv.cancelled ? ' class="doc-cancelled"' : ''}>
          <td class="invoice-num-title">${escHtml(safeQty(mlSeq(inv.invoiceNo)))}</td>
          <td>${formatAppDate(inv.date)}</td>
          <td>${escHtml((inv.items || []).length)}</td>
          <td>${escHtml(safeQty(inv.totalQty))}</td>
          <td>${safeMoney(inv.totalAmount)}</td>
          <td><button class="btn-yellow mini-btn" onclick="openInvoiceDetails(${escHtml(safeQty(inv.invoiceNo))})">${t('thOpen')}</button></td>
        </tr>`).join('') || '<tr><td colspan="6">لا توجد فواتير بيع.</td></tr>';
      if (!silent) SoundFX.view();
    }
    function showReportReturnsPeriod(silent) {
      if (!canDo('reports.periodReturns')) { if (!silent) showPermDenied('reports.periodReturns'); return; }
      const list = reportPeriodList('returns');
      const body = document.getElementById('reportReturnsPeriodBody');
      const sorted = list.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || (a.returnNo - b.returnNo));
      const total = activeDocs(sorted).reduce((a, r) => a + (parseFloat(r.totalSell) || 0), 0);
      document.getElementById('reportReturnsPeriodTotal').textContent = safeMoney(total);
      const sumR = k => activeDocs(sorted).reduce((a, r) => a + (parseFloat(r[k]) || 0), 0);
      document.getElementById('repPerRetCount').textContent = activeDocs(sorted).reduce((a, r) => a + (r.items || []).length, 0);
      document.getElementById('repPerRetQty').textContent = safeQty(sumR('totalQty'));
      document.getElementById('repPerRetCost').textContent = safeMoney(sumR('totalCost'));
      document.getElementById('repPerRetSell').textContent = safeMoney(total);
      body.innerHTML = sorted.map(r => `
        <tr data-report-kind="returns" data-report-id="${escHtml(r.returnNo)}"${r.cancelled ? ' class="doc-cancelled"' : ''}>
          <td class="invoice-num-title">${escHtml(safeQty(mlSeq(r.returnNo)))}</td>
          <td>${escHtml(formatAppDate(r.date))} <small>${escHtml(formatTime12h(r.time))}</small></td>
          <td>${escHtml(r.user)}</td>
          <td>${escHtml((r.items || []).length)}</td>
          <td>${escHtml(safeQty(r.totalQty))}</td>
          <td>${money2(r.totalCost)}</td>
          <td>${money2(r.totalSell)}</td>
          <td><button class="btn-yellow mini-btn" onclick="openReturnDetails(${escHtml(safeQty(r.returnNo))})">عرض</button></td>
          <td><button class="btn-yellow mini-btn" onclick="openReturnEdit(${escHtml(safeQty(r.returnNo))})">${t('thEdit')}</button></td>
        </tr>`).join('') || '<tr><td colspan="9">لا توجد مرتجعات.</td></tr>';
      if (!silent) SoundFX.view();
    }
    function printReportPeriod(kind) {
      if (!requirePerm(kind === 'sales' ? 'reports.periodSalesPrint' : 'reports.periodReturnsPrint')) return;
      const list = reportPeriodList(kind);
      if (!list.length) { SoundFX.warn(); showToast('⚠️ لا توجد سجلات للطباعة.'); return; }
      const sorted = list.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))
        || ((kind === 'sales' ? a.invoiceNo : a.returnNo) - (kind === 'sales' ? b.invoiceNo : b.returnNo)));
      const parts = appendMultiPrintSummary(sorted.map(r => kind === 'sales' ? buildSalesInvoicePrint(r) : buildReturnPrint(r)), kind, sorted);
      const a4 = joinMultiA4Docs(parts);
      const thermal = typeKey => parts
        .map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
        .join('<div class="tr-page-break"></div>');
      openPrintChoiceModal(a4, thermal, true);
    }
    function printReportSalesPeriod() { printReportPeriod('sales'); }
    function printReportReturnsPeriod() { printReportPeriod('returns'); }
    function supplierNameOf(id) { const sup = suppliers.find(x => String(x.id) === String(id)); return sup ? sup.name : ''; }
    function paymentRowHtml(p, i) {
      const admin = isMasterAdmin();
      const numericProof = String(mlSeq(String(p.proofNo || '').replace(/[^0-9]/g, '')) || '') || String(i + 1);
      return `<tr data-report-kind="payments" data-report-id="${escHtml(p.id)}">
        <td>${i + 1}</td><td>${escHtml(numericProof)}</td>
        <td>${formatAppDate(p.date)} <small>${escHtml(formatTime12h(p.time))}</small></td>
        <td>${escHtml(supplierNameOf(p.supplierId))}</td>
        <td>${safeMoney(p.amount)}</td>
        <td><button class="btn-yellow mini-btn "  onclick="editSupplierPayment('${encArg(p.id)}'); setTimeout(renderPaymentsReport, 50)">${t('thEdit')}</button></td>
      </tr>`;
    }
    function renderPaymentsReport() {
      const body = document.getElementById('paymentsReportBody');
      if (!body) return;
      const sorted = supplierPayments.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || (numericPartOf(a.proofNo) - numericPartOf(b.proofNo)));
      body.innerHTML = sorted.map(paymentRowHtml).join('') || '<tr><td colspan="6">لا توجد مدفوعات.</td></tr>';
      const tot = document.getElementById('paymentsReportTotal');
      if (tot) tot.textContent = safeMoney(activeDocs(sorted).reduce((a, p) => a + (parseFloat(p.amount) || 0), 0));
    }
    function openPaymentsReport() {
      if (!requirePerm('reports.openPayments')) return;
      renderPaymentsReport();
      document.getElementById('paymentsReportModal').classList.add('open');
    }
    function closePaymentsReport() { document.getElementById('paymentsReportModal').classList.remove('open'); }
    function reportPaymentsPeriodList() {
      const from = document.getElementById('reportPaymentsFrom').value || '';
      const to = document.getElementById('reportPaymentsTo').value || '';
      if (!from && !to) return supplierPayments.slice();
      return selectRangeRecords(supplierPayments, r => r.date, r => numericPartOf(r.proofNo), from, to, null, null) || [];
    }
    function showReportPaymentsPeriod(silent) {
      if (!canDo('reports.periodPayments')) { if (!silent) showPermDenied('reports.periodPayments'); return; }
      const list = reportPaymentsPeriodList();
      const body = document.getElementById('reportPaymentsPeriodBody');
      const sorted = list.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || (numericPartOf(a.proofNo) - numericPartOf(b.proofNo)));
      document.getElementById('reportPaymentsPeriodTotal').textContent = safeMoney(activeDocs(sorted).reduce((a, p) => a + (parseFloat(p.amount) || 0), 0));
      const admin = isMasterAdmin();
      body.innerHTML = sorted.map(p => `<tr data-report-kind="payments" data-report-id="${escHtml(p.id)}">
        <td>${escHtml(String(mlSeq(String(p.proofNo || '').replace(/[^0-9]/g, '')) || '') || '-')}</td>
        <td>${formatAppDate(p.date)} <small>${escHtml(formatTime12h(p.time))}</small></td>
        <td>${escHtml(supplierNameOf(p.supplierId))}</td>
        <td>${safeMoney(p.amount)}</td>
        <td><button class="btn-yellow mini-btn "  onclick="editSupplierPayment('${encArg(p.id)}'); setTimeout(showReportPaymentsPeriod, 50)">${t('thEdit')}</button></td>
      </tr>`).join('') || '<tr><td colspan="5">لا توجد مدفوعات.</td></tr>';
      if (!silent) SoundFX.view();
    }
    function printReportPaymentsPeriod() {
      if (!requirePerm('reports.periodPaymentsPrint')) return;
      const list = reportPaymentsPeriodList();
      if (!list.length) { SoundFX.warn(); showToast('⚠️ لا توجد مدفوعات للطباعة.'); return; }
      const sorted = list.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || (numericPartOf(a.proofNo) - numericPartOf(b.proofNo)));
      const parts = appendMultiPrintSummary(sorted.map(r => buildSupplierPaymentPrint(r)), 'payments', sorted);
      const a4 = joinMultiA4Docs(parts);
      const thermal = typeKey => parts
        .map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
        .join('<div class="tr-page-break"></div>');
      openPrintChoiceModal(a4, thermal, true);
    }
    function printReportSelected(kind, fromBodyId) {
      // qa47: أيٌّ من صلاحية طباعة المحدد أو طباعة النوع تكفي وحدها كالحذف
      const _kindPrint = { sales: 'sale.print', disposal: 'disposal.print', returns: 'returns.print', supplierReturns: 'supRet.print',
        exchange: 'exchange.print', payments: 'supplier.paymentPrint', supply: 'supply.print',
        duePayments: 'supplier.paymentPrint' }[kind];
      const _kindBulk = { sales: 'sale.bulkPrint', disposal: 'disposal.bulkPrint', returns: 'returns.bulkPrint',
        supplierReturns: 'supRet.bulkPrint', exchange: 'exchange.bulkPrint' }[kind];
      const _printKeys = [bulkPermKey(fromBodyId, 'print'), _kindPrint, _kindBulk].filter(Boolean);
      if (_printKeys.length && !requirePermAny([...new Set(_printKeys)])) return;
      // طباعة المحدد من سجل البيع/تقرير المرتجعات متاحة للكاشير كما كانت
      // الطباعة الفردية؛ جداول التقارير والمدفوعات للمسؤول فقط
      const cashierPrintOk = fromBodyId === 'salesLogTableBody' || fromBodyId === 'returnsReportBody';
      // طباعة المحدد من سلة تبديل السلع / مرتجع المورد الحالي (سطور محددة)
      if (kind === 'exchangeCurrent' || kind === 'supplierReturnCurrent') {
        const tb0 = document.getElementById(fromBodyId);
        const lineIds = tb0 ? [...tb0.querySelectorAll('tr')].filter(tr => tr.querySelector('.bulk-chk:checked') && tr.dataset.lineId).map(tr => tr.dataset.lineId) : [];
        if (!lineIds.length) { SoundFX.warn(); showToast('⚠️ حدّد سطرًا واحدًا على الأقل بمربع التحديد أولاً.'); return; }
        let parts;
        if (kind === 'exchangeCurrent') {
          const items = currentExchangeItems.filter(x => lineIds.includes(x.lineId));
          if (!items.length) { SoundFX.warn(); showToast('⚠️ لم تعد السطور المحددة موجودة.'); return; }
          const add = items.filter(x => x.mode !== 'deduct').reduce((a, x) => a + (Number(x.totalCost) || 0), 0);
          const deduct = items.filter(x => x.mode === 'deduct').reduce((a, x) => a + (Number(x.totalCost) || 0), 0);
          parts = buildExchangePrint({
            exchangeNo: exchangeSeqCounter, date: (document.getElementById('exDate') || {}).value || localDateStr(),
            time: localTimeStr(), user: currentUser ? currentUser.username : '',
            totalQty: +items.reduce((a, x) => a + exSignedQty(x), 0).toFixed(4),
            totalAdd: rMoney(add), totalDeduct: rMoney(deduct), totalCost: rMoney(add - deduct), items
          });
        } else {
          const items = currentSupplierReturnItems.filter(x => lineIds.includes(x.lineId));
          if (!items.length) { SoundFX.warn(); showToast('⚠️ لم تعد السطور المحددة موجودة.'); return; }
          const sup = suppliers.find(x => String(x.id) === String(activeSupplierAccountId)) || {};
          parts = buildSupplierReturnPrint({
            returnNo: supplierReturnSeqCounter, supplierId: sup.id || '', supplierCode: sup.code || '', supplierName: sup.name || '',
            date: localDateStr(), time: localTimeStr(), user: currentUser ? currentUser.username : '',
            totalQty: +items.reduce((a, x) => a + (Number(x.qty) || 0), 0).toFixed(4),
            totalCost: rMoney(items.reduce((a, x) => a + (Number(x.totalCost) || 0), 0)), items
          });
        }
        SoundFX.print();
        printHtmlMulti(parts.html, parts.thermal);
        return;
      }
      // تقرير فواتير التوريد ودفع المستحق: رقم السجل من زر الطباعة في الصف نفسه
      if (kind === 'supply' || kind === 'duePayments') {
        const isSupply = kind === 'supply';
        const fn = isSupply ? 'printSingleSupplyInvoice' : 'printSupplierPaymentReceipt';
        const tb1 = document.getElementById(fromBodyId);
        const docs = [...tb1.rows].filter(tr => tr.querySelector('.bulk-chk:checked')).map(tr => {
          const btn = tr.querySelector(`button[onclick^="${fn}("]`);
          const m = btn && btn.getAttribute('onclick').match(/'([^']*)'/);
          return m && (isSupply ? supplyInvoices : supplierPayments).find(x => x.id === decId(m[1]));
        }).filter(Boolean);
        if (!docs.length) { SoundFX.warn(); showToast('⚠️ حدّد سجلًا واحدًا على الأقل بمربع التحديد أولاً.'); return; }
        const list = docs.map(d => isSupply ? buildSupplyInvoicePrint(d) : buildSupplierPaymentPrint(d));
        openPrintChoiceModal(joinMultiA4Docs(list), typeKey => list
          .map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
          .join('<div class="tr-page-break"></div>'), true);
        return;
      }
      const bodyId = fromBodyId || (kind === 'sales' ? 'reportSalesPeriodBody' : kind === 'returns' ? 'reportReturnsPeriodBody' : kind === 'supplierReturns' ? 'reportSupplierReturnsPeriodBody' : kind === 'exchange' ? 'exchangeReportBody' : 'reportPaymentsPeriodBody');
      const tb = document.getElementById(bodyId);
      const ids = tb ? [...tb.querySelectorAll('tr')].filter(tr => { const c = tr.querySelector('.bulk-chk:checked'); return c && tr.dataset.reportId !== undefined; }).map(tr => tr.dataset.reportId) : [];
      if (!ids.length) { SoundFX.warn(); showToast('⚠️ حدّد سجلًا واحدًا على الأقل بمربع التحديد أولاً.'); return; }
      let records = [];
      if (kind === 'sales') records = ids.map(id => savedInvoices.find(x => String(x.invoiceNo) === String(id))).filter(Boolean);
      else if (kind === 'returns') records = ids.map(id => salesReturns.find(x => String(x.returnNo) === String(id))).filter(Boolean);
      else if (kind === 'supplierReturns') records = ids.map(id => supplierReturns.find(x => String(x.returnNo) === String(id))).filter(Boolean);
      else if (kind === 'exchange') records = ids.map(id => exchangeDocs.find(x => String(x.exchangeNo) === String(id))).filter(Boolean);
      else if (kind === 'disposal') records = ids.map(id => disposalDocs.find(x => String(x.disposalNo) === String(id))).filter(Boolean);
      else records = ids.map(id => supplierPayments.find(x => String(x.id) === String(id))).filter(Boolean);
      if (!records.length) { SoundFX.warn(); showToast('⚠️ لم تعد السجلات المحددة موجودة.'); return; }
      const parts = appendMultiPrintSummary(records.map(r => kind === 'sales' ? buildSalesInvoicePrint(r) : kind === 'disposal' ? buildDisposalPrint(r) : kind === 'returns' ? buildReturnPrint(r) : kind === 'supplierReturns' ? buildSupplierReturnPrint(r) : kind === 'exchange' ? buildExchangePrint(r) : buildSupplierPaymentPrint(r)), kind, records);
      const a4 = joinMultiA4Docs(parts);
      const thermal = typeKey => parts
        .map(x => typeof x.thermal === 'function' ? x.thermal(typeKey) : x.thermal)
        .join('<div class="tr-page-break"></div>');
      openPrintChoiceModal(a4, thermal, true);
    }
    function reportsSummaryRows() {
      const r = computeReports('', '');
      return [
        ['مجموع المبيعات', r.salesTotal],
        ['مجموع المرتجعات', r.returnsTotal],
        ['مجموع البيع بعد خصم المرتجعات (صافي)', r.netTotal],
        ['تكلفة المبيعات', r.salesCost],
        ['ربح المبيعات (الصافي بعد المرتجعات)', r.salesProfit],
        ['تكلفة المخزون الحالي', r.inventoryCost],
        ['بيع المخزون الحالي', r.inventorySell],
        ['ربح المخزون المتوقع', r.inventoryProfit],
        ['مجموع التوريد', r.supplyTotal],
        ['مدفوع للموردين', r.paidTotal],
        ['المتبقي المستحق للموردين', r.remainingDue],
        ['عدد فواتير البيع', r.salesCount],
        ['عدد المرتجعات', r.returnsCount],
        ['عدد فواتير التوريد', r.supplyCount],
        ['إجمالي مرتجع الموردين', r.supplierReturnsTotal],
        ['عدد مرتجع الموردين', r.supplierReturnsCount],
        ['إجمالي تبديل السلع (صافي)', r.exchangeTotal],
        ['عدد سندات تبديل السلع', r.exchangeCount]
      ];
    }
    function printReportsSummary() {
      if (!requirePerm('reports.printSummary')) return;
      const rows = reportsSummaryRows();
      const isCount = label => label.startsWith('عدد');
      const html = `
        <div class="inv-watermark-wrap" style="${invoiceA4Style(720)}">
          ${invoiceWatermarkHtml(null, false)}
          <div class="inv-watermark-content">
          ${invoiceHeadingHtml('تقرير المبيعات والمرتجعات', 6)}
          <div style="display:flex; justify-content:space-between; margin-bottom:10px; font-weight:bold; border-bottom:1px solid #000; padding-bottom:6px;">
            <span>التاريخ: ${escHtml(formatAppDate(localDateStr()))} ${escHtml(formatTime12h(localTimeStr()))}</span>
          </div>
          <table class="inv-print-table" style="width:100%; border-collapse:collapse; text-align:center;">
            <colgroup><col style="width:70%"><col style="width:30%"></colgroup>
            <thead><tr style="background:#eee;"><th style="border:1px solid #000; padding:5px; text-align:right;">البيان</th><th style="border:1px solid #000; padding:5px;">المبلغ</th></tr></thead>
            <tbody>${rows.map(([label, v]) => `<tr><td style="border:1px solid #000; padding:5px; text-align:right;">${escHtml(label)}</td><td style="border:1px solid #000; padding:5px;">${isCount(label) ? escHtml(v) : safeMoney(v)}</td></tr>`).join('')}</tbody>
          </table>
          </div>
        </div>`;
      const thermal = typeKey => wrapInvoiceWatermark(`
        ${invoiceThermalHeaderHtml('تقرير المبيعات والمرتجعات', getInvoiceTypeDesign(typeKey))}
        <div class="tr-totals">
          ${rows.map(([label, v]) => `<div class="tr-total-row"><span>${escHtml(label)}:</span><span>${isCount(label) ? escHtml(v) : safeMoney(v)}</span></div>`).join('')}
        </div>
        <div class="tr-footer">***</div>
      `, true, getInvoiceTypeDesign(typeKey));
      openPrintChoiceModal(html, thermal, true);
    }
    function exportReportsExcel() {
      if (!requirePerm('reports.exportExcel')) return;
      if (typeof XLSX === 'undefined') { SoundFX.warn(); showToast('❌ مكتبة Excel غير محمّلة.'); return; }
      try {
        const rows = reportsSummaryRows().map(([label, v]) => ({ 'البيان': label, 'المبلغ': rMoney(v) }));
        const ws = XLSX.utils.json_to_sheet(rows);
        formatMoneyColumns(ws, ['المبلغ']);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'التقارير');
        const data = XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
        const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `تقرير_المبيعات_والمرتجعات_${getTodayDate()}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
        SoundFX.save();
        showToast('📊 تم تصدير التقرير إلى Excel بنجاح!');
      } catch (err) {
        SoundFX.warn();
        showToast('❌ تعذّر تصدير التقرير: ' + (err && err.message ? err.message : err));
      }
    }
    // تنسيق خلايا المال في Excel بثلاث خانات عشرية دون تغيير القيم الرقمية
    function formatMoneyColumns(ws, headers) {
      if (!ws || typeof XLSX === 'undefined' || !ws['!ref']) return;
      const range = XLSX.utils.decode_range(ws['!ref']);
      for (let c = range.s.c; c <= range.e.c; c++) {
        const head = ws[XLSX.utils.encode_cell({ r: range.s.r, c })];
        if (!head || !headers.includes(String(head.v))) continue;
        for (let r = range.s.r + 1; r <= range.e.r; r++) {
          const cell = ws[XLSX.utils.encode_cell({ r, c })];
          if (cell && typeof cell.v === 'number') cell.z = moneyFormatPattern();
        }
      }
    }

    // ===== نظام مربع التحديد + زر «حذف المحدد» لكل الجداول =====
    const BULK_TABLES = {
      currentInvoiceTableBody: { what: 'سطر من الفاتورة' },
      currentReturnTableBody: { what: 'سطر من المرتجع' },
      storageTableBody: { what: 'صنف (بكل وحداته)' },
      lowStockTableBody: { what: 'صنف (بكل وحداته)' },
      suppliersTableBody: { what: 'مورد' },
      supplierPaymentsTableBody: { what: 'دفعة', printKind: 'duePayments' },
      supplierInvoicesTableBody: { what: 'فاتورة توريد', printKind: 'supply', checkbox: 'عكس أثر فواتير التوريد على الأرصدة (خصم الكميات المورّدة) وحساب المورد' },
      usersTableBody: { what: 'مستخدم' },
      salesLogTableBody: { what: 'فاتورة بيع', printKind: 'sales', checkbox: 'عكس أثر الفواتير على الأرصدة (إعادة الكميات المباعة للمخزن)' },
      reportSalesPeriodBody: { what: 'فاتورة بيع', printKind: 'sales', checkbox: 'عكس أثر الفواتير على الأرصدة (إعادة الكميات المباعة للمخزن)' },
      reportReturnsPeriodBody: { what: 'مرتجع', printKind: 'returns', checkbox: 'عكس أثر المرتجعات على الأرصدة (خصم الكميات المرتجعة من المخزن)' },
      reportPaymentsPeriodBody: { what: 'سند دفع', printKind: 'payments' },
      returnsReportBody: { what: 'مرتجع', printKind: 'returns', checkbox: 'عكس أثر المرتجعات على الأرصدة (خصم الكميات المرتجعة من المخزن)' },
      paymentsReportBody: { what: 'سند دفع', printKind: 'payments' },
      returnEditBody: { what: 'سطر' },
      currentSupplierReturnTableBody: { what: 'سطر من مرتجع المورد' },
      supplierReturnsReportBody: { what: 'سند مرتجع مورد', printKind: 'supplierReturns', checkbox: 'عكس أثر مرتجعات الموردين على الأرصدة (إعادة الكميات للمخزن) وحسابات الموردين' },
      reportSupplierReturnsPeriodBody: { what: 'سند مرتجع مورد', printKind: 'supplierReturns', checkbox: 'عكس أثر مرتجعات الموردين على الأرصدة (إعادة الكميات للمخزن) وحسابات الموردين' },
      supplierReturnEditBody: { what: 'سطر' },
      currentExchangeTableBody: { what: 'سطر من سند التبديل' },
      exchangeReportBody: { what: 'سند تبديل', printKind: 'exchange', checkbox: 'عكس أثر سندات التبديل على الأرصدة وحسابات الموردين' },
      exchangeEditBody: { what: 'سطر' }
    };
    const BULK_RX = /\b(delete|remove)[A-Za-z]*\s*\(/;

    function bulkDeleteButton(tr) {
      return [...tr.querySelectorAll('button[onclick]')].find(b => BULK_RX.test(b.getAttribute('onclick') || ''));
    }

    // جداول التقارير ونوافذها: لا أزرار حذف/طباعة فردية بجانب كل سجل،
    // فيُبنى أمر حذف المحدد من رقم السجل في الصف نفسه
    const BULK_REPORT_BODIES = ['salesLogTableBody', 'reportSalesPeriodBody', 'returnsReportBody', 'reportReturnsPeriodBody', 'paymentsReportBody', 'reportPaymentsPeriodBody', 'supplierReturnsReportBody', 'reportSupplierReturnsPeriodBody', 'exchangeReportBody'];
    function bulkRowDeleteCode(tbodyId, tr) {
      if (!BULK_REPORT_BODIES.includes(tbodyId)) return null;
      const id = tr.dataset ? tr.dataset.reportId : undefined;
      if (id === undefined || id === '') return null;
      const kind = tr.dataset.reportKind;
      if (kind === 'sales' || kind === 'returns' || kind === 'supplierReturns' || kind === 'exchange') {
        const n = Number(id);
        if (!Number.isFinite(n)) return null;
        if (kind === 'sales') return `deleteSavedInvoice(${n})`;
        if (kind === 'returns') return `deleteReturn(${n})`;
        if (kind === 'supplierReturns') return `deleteSupplierReturn(${n})`;
        return `deleteExchangeDoc(${n})`;
      }
      if (kind === 'payments') return `deleteSupplierPayment(${JSON.stringify(String(id))}); renderPaymentsReport(); showReportPaymentsPeriod(true);`;
      return null;
    }

    function bulkUpdateCount(tbodyId) {
      const tb = document.getElementById(tbodyId);
      if (!tb) return;
      const n = tb.querySelectorAll('.bulk-chk:checked').length;
      const bar = document.querySelector(`.bulk-bar[data-for="${tbodyId}"]`);
      if (bar) bar.querySelectorAll('.bulk-count').forEach(el => el.textContent = n);
      const all = tb.closest('table').querySelector('.bulk-all');
      const visBoxes = [...tb.querySelectorAll('.bulk-chk')].filter(c => { const tr = c.closest('tr'); return !tr || getComputedStyle(tr).display !== 'none'; });
      const visChecked = visBoxes.filter(c => c.checked).length;
      if (all) { all.checked = visBoxes.length > 0 && visChecked === visBoxes.length; all.indeterminate = visChecked > 0 && visChecked < visBoxes.length; }
      const _tbl = tb.closest('table');
      if (_tbl && typeof syncMlSelAll === 'function') syncMlSelAll(_tbl);
    }

    function bulkDecorateBody(tb) {
      [...tb.rows].forEach(tr => {
        if (tr.querySelector('.bulk-td')) return;
        const cells = tr.cells;
        if (cells.length === 1 && cells[0].colSpan > 1) { cells[0].colSpan = cells[0].colSpan + 1; return; }
        const td = document.createElement('td');
        td.className = 'bulk-td';
        const btn = bulkDeleteButton(tr);
        const reportCode = bulkRowDeleteCode(tb.id, tr);
        if (btn || reportCode) {
          const cb = document.createElement('input');
          cb.type = 'checkbox'; cb.className = 'bulk-chk';
          cb.title = 'تحديد';
          // مربع التحديد يظهر مفعّلاً دائماً؛ صلاحية التحديد تُفحص عند الضغط عليه
          cb.addEventListener('change', () => bulkUpdateCount(tb.id));
          td.appendChild(cb);
        }
        tr.insertBefore(td, tr.firstChild);
      });
      bulkUpdateCount(tb.id);
    }

    async function bulkDeleteSelected(tbodyId) {
      if (!requirePerm(bulkPermKey(tbodyId, 'delete'))) return;
      const tb = document.getElementById(tbodyId);
      const cfg = BULK_TABLES[tbodyId];
      if (!tb || !cfg) return;
      const jobs = [];
      [...tb.rows].forEach(tr => {
        const cb = tr.querySelector('.bulk-chk:checked');
        if (!cb) return;
        const btn = bulkDeleteButton(tr);
        const reportCode = bulkRowDeleteCode(tbodyId, tr);
        if (reportCode) jobs.push(reportCode);
        else if (btn) jobs.push(btn.getAttribute('onclick'));
      });
      if (!jobs.length) { SoundFX.warn(); showToast('⚠️ حدّد عنصرًا واحدًا على الأقل بمربع التحديد أولاً.'); return; }
      const c = await uiConfirm(`حذف ${jobs.length} ${cfg.what} محدد؟`, {});
      if (!c.ok) return;
      const oldConfirm = window.confirm;
      window.confirm = () => true;
      window.__bulkCtx = { reverse: true };
      try {
        for (const code of jobs.reverse()) {
          try { await (new Function(code)()); } catch (e) { console.error(e); }
        }
      } finally {
        window.confirm = oldConfirm;
        window.__bulkCtx = null;
      }
      bulkUpdateCount(tbodyId);
    }

    function bulkSetupTable(tbodyId) {
      const tb = document.getElementById(tbodyId);
      if (!tb || tb.dataset.bulkReady) return;
      tb.dataset.bulkReady = '1';
      const table = tb.closest('table');
      // رأس الجدول: مربع تحديد الكل
      const headRow = table.tHead && table.tHead.rows[table.tHead.rows.length - 1];
      if (headRow) {
        const th = document.createElement('th');
        th.className = 'bulk-th';
        const all = document.createElement('input');
        all.type = 'checkbox'; all.className = 'bulk-all'; all.title = 'تحديد الكل';
        all.addEventListener('change', () => {
          // تحديد الكل للصفوف الظاهرة فقط؛ المخفية بالفلترة لا تُحدد ولا يُلغى تحديدها
          tb.querySelectorAll('.bulk-chk').forEach(c => { const tr = c.closest('tr'); if (!tr || getComputedStyle(tr).display !== 'none') c.checked = all.checked; });
          bulkUpdateCount(tbodyId);
        });
        th.appendChild(all);
        headRow.insertBefore(th, headRow.firstChild);
        // صف البحث يأخذ خلية مقابلة حتى يبقى كل بحث فوق عموده
        const fr = table.tHead.querySelector('tr.ml-filter-row');
        if (fr && fr !== headRow) fr.insertBefore(document.createElement('td'), fr.firstChild);
      }
      // تذييل الجدول
      if (table.tFoot) {
        [...table.tFoot.rows].forEach(tr => {
          if (tr.cells.length && tr.cells[0].colSpan > 1) tr.cells[0].colSpan = tr.cells[0].colSpan + 1;
          else tr.insertBefore(document.createElement('td'), tr.firstChild);
        });
      }
      // شريط زر الحذف فوق الجدول
      const host = table.closest('.table-container') || table;
      const bar = document.createElement('div');
      bar.className = 'bulk-bar';
      bar.setAttribute('data-for', tbodyId);
      const cfg = BULK_TABLES[tbodyId] || {};
      bar.innerHTML = `<button type="button" class="btn-yellow mini-btn bulk-del-btn">🗑️ حذف المحدد (<span class="bulk-count">0</span>)</button>` +
        (cfg.printKind ? `<button type="button" class="btn-yellow mini-btn bulk-print-btn">🖨️ طباعة المحدد (<span class="bulk-count">0</span>)</button>` : '');
      const _delKey = bulkPermKey(tbodyId, 'delete');
      if (_delKey) bar.querySelector('.bulk-del-btn').setAttribute('data-perm', _delKey);
      bar.querySelector('.bulk-del-btn').addEventListener('click', () => bulkDeleteSelected(tbodyId));
      const printBtn = bar.querySelector('.bulk-print-btn');
      if (printBtn) {
        const _prKey = bulkPermKey(tbodyId, 'print');
        if (_prKey) printBtn.setAttribute('data-perm', _prKey);
        printBtn.addEventListener('click', () => printReportSelected(cfg.printKind, tbodyId));
      }
      host.parentElement.insertBefore(bar, host);
      new MutationObserver(() => bulkDecorateBody(tb)).observe(tb, { childList: true });
      bulkDecorateBody(tb);
    }

    function initBulkSelect() {
      Object.keys(BULK_TABLES).forEach(bulkSetupTable);
    }



    // ============================================================
    //  تصدير / استيراد كامل بيانات التطبيق (Excel أو PDF) — بدون المستخدمين وتفضيلاتهم
    // ============================================================
    function getSystemPayload() {
      return {
        unitRecords, customUnits, savedInvoices, suppliers, supplierPayments, supplyInvoices,
        deletedItemNumbers, invoiceSeqCounter, receiptSeqCounter,
        salesReturns, returnSeqCounter, supplySeqCounter,
        supplierReturns, supplierReturnSeqCounter, exchangeDocs, exchangeSeqCounter,
        disposalDocs, disposalSeqCounter,
        invoiceDesign: getInvoiceDesign(), decimalPlaces, appBranding
      };
    }

    function updateTopIoVisibility() {
      const g = document.getElementById('topIoGroup');
      // ظاهرة للمستخدم المسجل، لكن التصدير/الاستيراد غير فعّالين لغير المسؤول
      // الغلاف display:contents ليعمل ترتيب الجزء العلوي، والإخفاء على الزرين نفسهما
      if (g) g.style.display = '';
      const ew = document.getElementById('exportWrap');
      if (ew) ew.style.display = currentUser ? '' : 'none';
      const ib = document.getElementById('importDataBtn');
      if (ib) ib.style.display = currentUser ? '' : 'none';
      ['exportMenuBtn', 'importDataBtn'].forEach(id => {
        const b = document.getElementById(id);
        if (b) { b.disabled = false; b.classList.remove('locked-btn'); }
      });
    }

    function toggleExportMenu(e) {
      if (!requirePerm('excel.exportTop')) return;
      if (e) e.stopPropagation();
      document.getElementById('exportMenu').classList.toggle('open');
    }
    function closeExportMenu() { document.getElementById('exportMenu').classList.remove('open'); }

    // حفظ ملف مع نافذة اختيار مكان الحفظ (إن دعمها المتصفح/التطبيق) وإلا تنزيل مباشر
    async function saveFileWithDialog(name, mime, ext, desc, makeBytes) {
      let handle = null;
      if (window.showSaveFilePicker) {
        try {
          handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: desc, accept: { [mime]: [ext] } }] });
        } catch (e) {
          if (e && e.name === 'AbortError') return null; // ألغى المستخدم
          handle = null;
        }
      }
      const bytes = await makeBytes();
      if (handle) {
        const w = await handle.createWritable();
        await w.write(bytes);
        await w.close();
        return handle.name || name;
      }
      const blob = new Blob([bytes], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return name;
    }


    // ===== Access (.accdb/.mdb): تصدير عبر ACE على ويندوز + استيراد بمكتبة محلية =====
    function accessTablesPayload() {
      // وضع قاعدة البيانات: السندات تُقرأ على دفعات عبر الوسيط؛ الحد يمنع تجميد الواجهة
      if (typeof _dbMode !== 'undefined' && _dbMode) {
        const count = [savedInvoices, supplyInvoices, supplierPayments, salesReturns, supplierReturns].reduce((a, c) => a + ((c && c.length) || 0), 0);
        if (count > 20000) throw new Error('عدد السندات كبير لتصدير Access مباشرة؛ صدّر Excel ثم استورده في Access.');
      }
      // نفس أوراق Excel الظاهرة + بيانات_النظام، فالاستيراد الراجع يستعيد كل شيء
      const wb = XLSX.read(buildExcelWorkbookBinary(), { type: 'array' });
      return wb.SheetNames.map(name => {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
        const head = (rows[0] || []).map((h, i) => String(h == null || h === '' ? 'عمود' + (i + 1) : h).replace(/[\[\];'"]/g, '_').slice(0, 64));
        const seen = {}; head.forEach((h, i) => { if (seen[h]) head[i] = h + '_' + i; seen[head[i]] = 1; });
        const body = rows.slice(1).map(r => head.map((_, i) => {
          const v = r[i];
          return (v === null || v === undefined) ? '' : (typeof v === 'object' ? JSON.stringify(v) : v);
        }));
        // qa38: أجزاء الخلية الطويلة (__part) تُدمج عموداً واحداً في Access
        // فلا يتجاوز الجدول حد الأعمدة بسند كبير، والاستيراد الراجع يقرأ JSON كاملاً
        const partCols = head.map((h, i) => { const m = h.match(/^(.*)__part(\d+)$/); return m ? { i, base: m[1], part: +m[2] } : null; }).filter(Boolean);
        if (partCols.length) {
          partCols.sort((a, b) => a.part - b.part).forEach(pc => {
            const bi = head.indexOf(pc.base);
            if (bi >= 0) body.forEach(r => { r[bi] = String(r[bi] ?? '') + String(r[pc.i] ?? ''); });
          });
          const drop = new Set(partCols.map(pc => pc.i));
          const keep = head.map((h, i) => i).filter(i => !drop.has(i));
          const newHead = keep.map(i => head[i]);
          const newBody = body.map(r => keep.map(i => r[i]));
          head.length = 0; head.push(...newHead);
          body.length = 0; body.push(...newBody);
        }
        const columns = head.map((h, i) => ({
          name: h,
          type: body.some(r => typeof r[i] === 'string' && r[i].length > 255) ? 'memo'
            : (body.length && body.every(r => r[i] === '' || typeof r[i] === 'number')) ? 'double' : 'text'
        }));
        return { name: name.replace(/[\[\];'"]/g, '_').slice(0, 64), columns: columns.length ? columns : [{ name: 'قيمة', type: 'text' }], rows: body };
      }).filter(t => t.columns.length);
    }
    async function exportAccessData() {
      if (!requirePerm('excel.exportTop')) return;
      if (!excelRepository.exportBridge() || typeof excelRepository.exportBridge().saveAccess !== 'function') {
        SoundFX.warn();
        showToast('⚠️ تصدير Access يعمل في نسخة EXE على ويندوز فقط (يحتاج محرك Microsoft Access ACE). صدّر Excel بدلاً منه هنا.');
        return;
      }
      showToast('⏳ جارٍ إنشاء ملف Access والتحقق منه بقراءة راجعة...');
      const res = await excelRepository.exportBridge().saveAccess({
        filename: `بيانات_التطبيق_${getTodayDate()}.accdb`, tables: accessTablesPayload()
      });
      if (res && res.canceled) { showToast('ℹ️ تم إلغاء التصدير.'); return; }
      if (!res || !res.ok) { SoundFX.warn(); showToast('❌ تعذّر تصدير Access: ' + ((res && res.error) || 'خطأ غير معروف')); return; }
      SoundFX.save();
      showToast('✅ تم تصدير البيانات إلى Access بنجاح: ' + (res.filename || ''));
    }
    function isAccessFile(file) { return /\.(accdb|mdb)$/i.test((file && file.name) || ''); }
    async function readAccessTables(file) {
      if (typeof AccessReader === 'undefined' || typeof AccessBuffer === 'undefined') throw new Error('مكتبة قراءة Access غير محمّلة');
      const buf = await file.arrayBuffer();
      const reader = new AccessReader(AccessBuffer.from(new Uint8Array(buf)));
      const tables = {};
      reader.getTableNames().forEach(name => {
        try { tables[name] = reader.getTable(name).getData(); } catch (e) { /* جدول مرتبط/نظامي */ }
      });
      if (!Object.keys(tables).length) throw new Error('لا جداول قابلة للقراءة في ملف Access (قد يكون واجهة مرتبطة بقاعدة أخرى)');
      return tables;
    }
    async function handleAccessImport(file) {
      if (!requirePermAny(['excel.importTop','excel.importMain'])) return;
      let tables;
      try { tables = await readAccessTables(file); }
      catch (err) { SoundFX.warn(); showToast('❌ تعذّرت قراءة ملف Access؛ تأكد أنه ملف Access صالح (.accdb أو .mdb) وغير تالف، ولم يُغيَّر شيء.'); return; }
      if (tables[SYS_SHEET] || tables['المخزون']) {
        // نفس مسار استيراد Excel تماماً: تحقق كامل وتأكيد قبل أي تغيير
        let bytes;
        try {
          const wb = XLSX.utils.book_new();
          Object.entries(tables).forEach(([name, rows]) => {
            // qa43: خلية ظاهرة أطول من 32767 تُقسّم __part فلا يفشل الاستيراد بصمت
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows && rows.length ? plainRows(rows) : [{}]),
              name.replace(/[\\\/\?\*\[\]:]/g, '_').slice(0, 31));
          });
          bytes = XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
        } catch (err) {
          SoundFX.warn();
          showToast('❌ تعذّر تجهيز بيانات Access للاستيراد: ' + ((err && err.message) || 'خطأ غير معروف') + ' — ولم يُغيَّر شيء.');
          return;
        }
        handleExcelImport({ target: { files: [new File([bytes], 'access-import.xlsx')], value: '' } });
        return;
      }
      // ملف موردين فقط (مثل ملفات Access الخارجية): إضافة بلا تكرار وبأرقامهم كما هي
      const rows = tables['الموردين'] || tables['tbl_Suppliers'] || tables['tbl_Suppliers_Temp'] || [];
      const incoming = rows.map(r => ({
        code: toEnglishDigits(r['رقم المورد'] ?? r.SupplierNumber ?? r.SUP_CODE ?? '').trim(),
        name: String(r['اسم المورد'] ?? r['اسم الشركة'] ?? r.CompanyName ?? r.SUP_NAME ?? '').trim(),
        phone: toEnglishDigits(r['رقم الهاتف'] ?? r.phone ?? '').trim(),
        status: r['الحالة'] ?? r.Status ?? r.status ?? r['حالة المورد'] ?? ''
      })).filter(x => x.code && x.name);
      if (!incoming.length) {
        SoundFX.warn();
        showToast('⚠️ لم أجد في ملف Access بيانات هذا التطبيق ولا جدول موردين معروفاً، فلم يُغيَّر شيء.');
        return;
      }
      await importSuppliersList(incoming, 'Access');
    }

    async function exportAllData(kind) {
      if (!requirePerm('excel.exportTop')) return;
      closeExportMenu();
      const stamp = getTodayDate();
      try {
        let saved;
        if (kind === 'accdb') { await exportAccessData(); return; }
        if (kind === 'xlsx') {
          if (typeof _dbMode !== 'undefined' && _dbMode) {
            const r = await _dbBridge().exportDialog(`بيانات_التطبيق_${stamp}.xlsx`);
            if (r && r.canceled) { showToast('ℹ️ تم إلغاء التصدير.'); return; }
            if (!r || !r.ok) throw new Error((r && r.error) || 'فشل التصدير');
            SoundFX.save(); showToast('✅ تم تصدير البيانات (Excel) بنجاح: ' + r.filename);
            return;
          }
          if (typeof XLSX === 'undefined') { SoundFX.warn(); showToast('❌ مكتبة Excel غير محمّلة.'); return; }
          saved = await saveFileWithDialog(`بيانات_التطبيق_${stamp}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.xlsx', 'Excel Workbook', async () => buildExcelWorkbookBinary());
        } else {
          showToast('⏳ جاري تجهيز ملف PDF بكامل البيانات... قد يستغرق لحظات.');
          saved = await saveFileWithDialog(`بيانات_التطبيق_${stamp}.pdf`, 'application/pdf', '.pdf', 'PDF', async () => await buildDataPdf());
        }
        if (saved === null) { showToast('ℹ️ تم إلغاء التصدير.'); return; }
        SoundFX.save();
        showToast(`✅ تم تصدير البيانات (${kind === 'xlsx' ? 'Excel' : 'PDF'}) بنجاح: ${saved}`);
      } catch (err) {
        console.error(err);
        SoundFX.warn();
        showToast('❌ تعذّر التصدير: ' + (err && err.message ? err.message : err));
      }
    }

    // ---------- PDF ----------
    function pdfAscii(s) { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; }
    function dataUrlToBytes(u) {
      const b = atob(u.slice(u.indexOf(',') + 1));
      const a = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
      return a;
    }
    async function deflateBytes(u8) {
      if (typeof CompressionStream === 'undefined') return { bytes: u8, flate: false };
      const stream = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'));
      return { bytes: new Uint8Array(await new Response(stream).arrayBuffer()), flate: true };
    }
    async function inflateBytes(u8) {
      const stream = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    const tickUi = () => new Promise(r => setTimeout(r, 0));

    async function buildDataPdf() {
      const W = 1240, H = 1754, MX = 40, RH = 30;
      const FONT = 'Tahoma, "Segoe UI", Arial, sans-serif';
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      const pages = [];
      let y = 0, pageNo = 0, open = false;

      function flush() {
        if (!open) return;
        ctx.fillStyle = '#555'; ctx.font = `15px ${FONT}`; ctx.textAlign = 'center'; ctx.direction = 'rtl';
        ctx.fillText(`صفحة ${pageNo}`, W / 2, H - 22);
        pages.push(dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.78)));
        open = false;
      }
      function newPage() {
        flush();
        pageNo++; open = true;
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#1e3a8a'; ctx.fillRect(0, 0, W, 64);
        ctx.fillStyle = '#fff'; ctx.direction = 'rtl';
        ctx.font = `bold 26px ${FONT}`; ctx.textAlign = 'right';
        ctx.fillText('نظام إدارة المخازن والمبيعات والموردين — Master-Leader', W - MX, 42);
        ctx.font = `18px ${FONT}`; ctx.textAlign = 'left';
        ctx.fillText(`${getTodayDate()}  ${localTimeStr()}`, MX, 40);
        y = 90;
      }
      function fit(text, w) {
        let s = String(text === null || text === undefined ? '' : text);
        if (ctx.measureText(s).width <= w - 10) return s;
        while (s.length > 1 && ctx.measureText(s + '…').width > w - 10) s = s.slice(0, -1);
        return s + '…';
      }
      async function table(title, headers, rows, weights) {
        const tw = W - 2 * MX;
        const sum = weights.reduce((a, b) => a + b, 0);
        const colW = weights.map(w => w / sum * tw);
        if (!open || y + 150 > H - 60) newPage();
        const drawTitle = (txt) => {
          ctx.fillStyle = '#1e3a8a'; ctx.font = `bold 24px ${FONT}`; ctx.textAlign = 'right'; ctx.direction = 'rtl';
          ctx.fillText(txt, W - MX, y + 22); y += 34;
        };
        const drawHead = () => {
          let x = W - MX;
          ctx.fillStyle = '#7030a0'; ctx.fillRect(MX, y, tw, RH + 4);
          ctx.fillStyle = '#fff'; ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center';
          headers.forEach((h, k) => { ctx.fillText(fit(h, colW[k]), x - colW[k] / 2, y + 23); x -= colW[k]; });
          y += RH + 4;
        };
        drawTitle(`${title} (${rows.length})`);
        drawHead();
        if (!rows.length) {
          ctx.fillStyle = '#444'; ctx.font = `16px ${FONT}`; ctx.textAlign = 'center';
          ctx.fillText('لا توجد بيانات', W / 2, y + 22); y += RH + 12; return;
        }
        for (let n = 0; n < rows.length; n++) {
          if (y + RH > H - 60) { newPage(); drawTitle(`${title} (تابع)`); drawHead(); }
          if (n % 2 === 0) { ctx.fillStyle = '#f1f0f7'; ctx.fillRect(MX, y, tw, RH); }
          ctx.strokeStyle = '#d4d4d8'; ctx.lineWidth = 1; ctx.strokeRect(MX, y, tw, RH);
          ctx.fillStyle = '#111'; ctx.font = `15px ${FONT}`; ctx.textAlign = 'center';
          let x = W - MX;
          rows[n].forEach((c, k) => { ctx.fillText(fit(c, colW[k]), x - colW[k] / 2, y + 21); x -= colW[k]; });
          y += RH;
          if (n % 150 === 149) await tickUi();
        }
        y += 26;
      }

      const gm = getMergedItemsList();
      const invRows = [];
      gm.forEach(m => m.units.forEach(u => invRows.push([
        m.itemNo, m.name, m.supplierName || m.supplierCode || '', u.label, u.barcode, u.factor, u.qty,
        money2(u.cost) + (u.costDerived ? '*' : ''), money2(u.sell) + (u.sellDerived ? '*' : ''), m.lastIn
      ])));
      const saleRows = [];
      savedInvoices.forEach(inv => (inv.items || []).forEach(it => saleRows.push([
        inv.invoiceNo, inv.date + (inv.cancelled ? ' (ملغي)' : ''), inv.time || '', inv.cashier || '', it.barcode, it.name, getUnitLabel(it.unitType),
        money2(it.unitPrice), it.qty, money2(it.total)
      ])));
      const retRows = [];
      salesReturns.forEach(r => (r.items || []).forEach(it => retRows.push([
        r.returnNo, r.date + (r.cancelled ? ' (ملغي)' : ''), r.user || '', it.barcode, it.name, getUnitLabel(it.unitType),
        money2(it.unitCost), money2(it.unitPrice), it.qty, money2(it.totalCost), money2(it.totalSell)
      ])));
      const supRows = suppliers.map(s => {
        const f = getSupplierFinancials(s.id);
        return [s.code, s.name, s.phone || '', s.lastSupplyDate || '', money2(f.due), money2(f.paid), money2(f.remaining)];
      });
      const supInvRows = [];
      supplyInvoices.forEach(inv => getSupplyInvoiceLines(inv).forEach(l => supInvRows.push([
        inv.invoiceNo, inv.supplierName + (inv.cancelled ? ' (ملغي)' : ''), inv.date, l.itemName, l.unitsText, l.qty, money2(l.unitCost), money2(l.totalCost)
      ])));
      const dispRows = [];
      disposalDocs.forEach(doc => (doc.items || []).forEach(it => dispRows.push([
        doc.disposalNo, doc.date + (doc.cancelled ? ' (ملغي)' : ''), doc.user || '', it.barcode, it.name, getUnitLabel(it.unitType),
        money2(it.unitCost), money2(it.unitSell != null ? it.unitSell : it.unitPrice), it.qty, money2(it.totalCost), money2(it.totalSell)
      ])));
      const payRows = supplierPayments.map(p => {
        const s = suppliers.find(x => x.id === p.supplierId);
        return [p.proofNo, (s ? s.name : p.supplierId) + (p.cancelled ? ' (ملغي)' : ''), p.date, money2(p.amount)];
      });

      newPage();
      ctx.fillStyle = '#111'; ctx.textAlign = 'right'; ctx.direction = 'rtl';
      ctx.font = `bold 30px ${FONT}`; ctx.fillText('ملخص البيانات المصدّرة', W - MX, y + 30); y += 56;
      ctx.font = `22px ${FONT}`;
      [
        `عدد الأصناف: ${gm.length}   |   عدد الوحدات المسجلة: ${invRows.length}`,
        `فواتير البيع: ${savedInvoices.length}   |   المرتجعات: ${salesReturns.length}   |   مرتجع الموردين: ${supplierReturns.length}   |   سندات التبديل: ${exchangeDocs.length}   |   سندات الإتلاف: ${disposalDocs.length}`,
        `الموردون: ${suppliers.length}   |   فواتير التوريد: ${supplyInvoices.length}   |   مدفوعات الموردين: ${supplierPayments.length}`,
        'ملاحظة: لا يتضمن هذا الملف حسابات المستخدمين ولا إعداداتهم (تبقى داخل التطبيق فقط).',
        'يمكن استيراد هذا الملف من زر «استيراد» لاسترجاع كل البيانات.'
      ].forEach(line => { ctx.fillText(line, W - MX, y + 24); y += 40; });
      y += 20;

      await table('المخزون (وحدات الأصناف)', ['رقم الصنف', 'اسم الصنف', 'المورد', 'الوحدة', 'الباركود', 'الشد', 'الكمية', 'التكلفة', 'البيع', 'آخر إدخال'], invRows, [6, 18, 12, 9, 14, 5, 7, 8, 8, 10]);
      await table('فواتير البيع', ['رقم الفاتورة', 'التاريخ', 'الوقت', 'المستخدم', 'الباركود', 'الصنف', 'الوحدة', 'السعر', 'الكمية', 'المجموع'], saleRows, [7, 10, 6, 9, 13, 20, 8, 7, 6, 8]);
      await table('المرتجعات', ['رقم المرتجع', 'التاريخ', 'المستخدم', 'الباركود', 'الصنف', 'الوحدة', 'التكلفة', 'السعر', 'الكمية', 'إجمالي التكلفة', 'إجمالي البيع'], retRows, [7, 10, 8, 13, 18, 7, 6, 6, 6, 8, 8]);
      await table('الموردون', ['رقم المورد', 'اسم المورد', 'الهاتف', 'آخر توريد', 'المستحق', 'المدفوع', 'المتبقي'], supRows, [8, 24, 12, 12, 10, 10, 10]);
      await table('فواتير التوريد', ['رقم الفاتورة', 'المورد', 'التاريخ', 'الصنف', 'الوحدات', 'الكمية', 'تكلفة الوحدة', 'الإجمالي'], supInvRows, [8, 16, 10, 22, 12, 7, 8, 9]);
      await table('مدفوعات الموردين', ['رقم الإيصال', 'المورد', 'التاريخ', 'المبلغ'], payRows, [10, 28, 14, 12]);
      await table('سندات الإتلاف', ['رقم السند', 'التاريخ', 'المستخدم', 'الباركود', 'الصنف', 'الوحدة', 'التكلفة', 'سعر البيع', 'الكمية', 'إجمالي التكلفة', 'إجمالي البيع'], dispRows, [7, 10, 8, 13, 18, 7, 6, 6, 6, 8, 8]);
      flush();

      // ----- الحمولة القابلة للاستيراد (JSON مضغوط) داخل ملف الـ PDF -----
      const json = JSON.stringify({ app: 'ml_pos', version: 1, exportedAt: new Date().toISOString(), data: getSystemPayload() });
      const packed = await deflateBytes(new TextEncoder().encode(json));

      const chunks = [];
      let offset = 0;
      const offsets = [];
      const push = b => { chunks.push(b); offset += b.length; };
      const pw = 595.28, ph = 841.89;
      push(pdfAscii('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
      const putObj = (n, dict, stream) => {
        offsets[n] = offset;
        push(pdfAscii(`${n} 0 obj\n`));
        if (stream) {
          push(pdfAscii(dict.replace('__LEN__', String(stream.length)) + '\nstream\n'));
          push(stream);
          push(pdfAscii('\nendstream\nendobj\n'));
        } else {
          push(pdfAscii(dict + '\nendobj\n'));
        }
      };
      const kids = pages.map((_, k) => `${4 + 3 * k} 0 R`).join(' ');
      putObj(1, '<< /Type /Catalog /Pages 2 0 R /MLPOSData 3 0 R >>');
      putObj(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
      putObj(3, `<< /MLPOSPayload true /MLPOSVersion 1 ${packed.flate ? '/Filter /FlateDecode ' : ''}/Length __LEN__ >>`, packed.bytes);
      pages.forEach((jpg, k) => {
        const base = 4 + 3 * k;
        putObj(base, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${base + 2} 0 R >> >> /Contents ${base + 1} 0 R >>`);
        const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
        putObj(base + 1, '<< /Length __LEN__ >>', pdfAscii(content));
        putObj(base + 2, `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length __LEN__ >>`, jpg);
      });
      const total = 3 + 3 * pages.length;
      const xrefPos = offset;
      let xref = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
      for (let n = 1; n <= total; n++) xref += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
      xref += `trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
      push(pdfAscii(xref));

      const out = new Uint8Array(offset);
      let p = 0;
      chunks.forEach(c => { out.set(c, p); p += c.length; });
      return out;
    }

    function indexOfBytes(hay, needle, from) {
      const n0 = needle[0], nl = needle.length;
      for (let i = from || 0; i <= hay.length - nl; i++) {
        if (hay[i] !== n0) continue;
        let j = 1;
        while (j < nl && hay[i + j] === needle[j]) j++;
        if (j === nl) return i;
      }
      return -1;
    }

    async function extractPdfPayload(u8) {
      const mi = indexOfBytes(u8, pdfAscii('/MLPOSPayload'), 0);
      if (mi < 0) return null;
      const si = indexOfBytes(u8, pdfAscii('stream\n'), mi);
      if (si < 0) return null;
      let dict = '';
      for (let i = mi; i < si; i++) dict += String.fromCharCode(u8[i]);
      const lm = /\/Length\s+(\d+)/.exec(dict);
      if (!lm) return null;
      const start = si + 7;
      let data = u8.slice(start, start + parseInt(lm[1], 10));
      if (/\/FlateDecode/.test(dict)) data = await inflateBytes(data);
      return JSON.parse(new TextDecoder().decode(data));
    }

    function triggerImportData() {
      if (!requirePerm('excel.importTop')) return;
      closeExportMenu();
      document.getElementById('importDataInput').click();
    }

    async function handleImportData(event) {
      if (!requirePerm('excel.importTop')) return;
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      if (isAccessFile(file)) { await handleAccessImport(file); event.target.value = ''; return; }
      const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
      if (!isPdf) {
        handleExcelImport({ target: { files: [file], value: '' } });
        event.target.value = '';
        return;
      }
      try {
        const u8 = new Uint8Array(await file.arrayBuffer());
        const payload = await extractPdfPayload(u8);
        if (!payload || !payload.data || !Array.isArray(payload.data.unitRecords)) {
          SoundFX.warn();
          showToast('⚠️ هذا الملف ليس PDF صادرًا من التطبيق، لذلك لا يمكن استيراد بياناته. استخدم ملف PDF الذي صدّره التطبيق أو ملف Excel.');
          return;
        }
        const c = await uiConfirm('تم العثور على نسخة كاملة من بيانات التطبيق داخل ملف الـ PDF. سيتم استبدال المخزون والمبيعات والمرتجعات والموردين بما في الملف (حسابات المستخدمين لن تتأثر). هل تريد المتابعة؟');
        if (!c.ok) return;
        const _snapPdf = snapshotSystemState();
        applySystemData(payload.data);
        if (!saveAllToLocalStorage()) {
          restoreSystemState(_snapPdf);
          showToast('⛔ فشل حفظ الاستيراد، فتُراجع عنه ولم يتغير شيء.');
          return;
        }
        refreshAfterDataLoad();
        SoundFX.save();
        showToast('✅ تم استيراد كل البيانات من ملف PDF (بدون حسابات المستخدمين).');
      } catch (err) {
        console.error(err);
        SoundFX.warn();
        showToast('❌ تعذّر قراءة ملف PDF.');
      } finally {
        event.target.value = '';
      }
    }



    function buildSystemDataRows(includeUsers) {
      // ملاحظة أمنية: users فقط عند كتابة الملف المشترك نفسه، لا في أي تصدير
      const payload = { ...getSystemPayload(), exportedAt: new Date(lastLocalSaveAtMs || Date.now()).toISOString() };
      if (includeUsers) { payload.users = users; if (window.__mergeNotices && window.__mergeNotices.length) payload.__mergeNotices = window.__mergeNotices; }
      else { delete payload.users; delete payload.__mergeNotices; }
      const rows = [];
      Object.keys(payload).forEach(key => {
        const txt = JSON.stringify(payload[key]);
        chunkTextSafe(txt, SYS_CHUNK).forEach((text, part) => rows.push({ key, part, text }));
      });
      return rows;
    }

    function readSystemDataSheet(workbook) {
      const ws = workbook.Sheets[SYS_SHEET];
      if (!ws) return null;
      const rows = XLSX.utils.sheet_to_json(ws);
      const buckets = {};
      rows.forEach(r => {
        if (!r.key) return;
        let txt = String(r.text ?? '');
        // qa43: أجزاء خلية طويلة مقسّمة __part2.. تُعاد تجميعها بالترتيب
        Object.keys(r).filter(k => /^text__part\d+$/.test(k))
          .sort((a, b) => (+a.match(/\d+$/)[0]) - (+b.match(/\d+$/)[0]))
          .forEach(k => { txt += String(r[k] ?? ''); });
        (buckets[r.key] = buckets[r.key] || []).push({ part: +r.part, text: txt });
      });
      const out = {};
      Object.keys(buckets).forEach(k => {
        const parts = buckets[k].sort((a, b) => a.part - b.part);
        parts.forEach((part, i) => {
          if (!Number.isInteger(part.part) || part.part !== i) throw new Error('بيانات النظام في الملف ناقصة أو مكررة الأجزاء: ' + k);
        });
        out[k] = JSON.parse(parts.map(x => x.text).join(''));
      });
      return out;
    }

    // تحقق كامل وتطبيع قبل أي تطبيق: إما تُقبل البيانات كلها أو تُرفض كلها
    function validateSystemData(d) {
      if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('بيانات غير صالحة');
      const clone = JSON.parse(JSON.stringify(d));
      const arrField = (key, required) => {
        if (clone[key] === undefined) {
          if (required) throw new Error('حقل مفقود: ' + key);
          return null;
        }
        if (!Array.isArray(clone[key])) throw new Error('حقل ليس قائمة: ' + key);
        clone[key].forEach((rec, i) => {
          if (!rec || typeof rec !== 'object' || Array.isArray(rec)) throw new Error(`سجل غير صالح في ${key} رقم ${i + 1}`);
        });
        return clone[key];
      };
      const next = {};
      next.unitRecords = arrField('unitRecords', true);
      next.savedInvoices = arrField('savedInvoices', false);
      next.suppliers = arrField('suppliers', false);
      next.supplierPayments = arrField('supplierPayments', false);
      next.supplyInvoices = arrField('supplyInvoices', false);
      next.salesReturns = arrField('salesReturns', false);
      next.supplierReturns = arrField('supplierReturns', false);
      next.exchangeDocs = arrField('exchangeDocs', false);
      next.disposalDocs = arrField('disposalDocs', false);
      // فواتير البيع والمرتجعات بلا items سليمة تُرفض بدل أن تُسقط السجلات لاحقاً
      [['savedInvoices', next.savedInvoices], ['salesReturns', next.salesReturns], ['supplierReturns', next.supplierReturns], ['exchangeDocs', next.exchangeDocs], ['disposalDocs', next.disposalDocs]].forEach(([key, list]) => {
        (list || []).forEach((rec, i) => {
          if (!Array.isArray(rec.items)) throw new Error(`سجل بلا أصناف صالحة في ${key} رقم ${i + 1}`);
          rec.items.forEach(it => {
            if (!it || typeof it !== 'object' || Array.isArray(it)) throw new Error(`صنف غير صالح في ${key} رقم ${i + 1}`);
          });
        });
      });
      if (clone.deletedItemNumbers !== undefined) {
        // قائمة أرقام دائماً؛ الشكل القديم التالف (رقم مفرد) يُقبل كقائمة من عنصر واحد
        const rawDeleted = Array.isArray(clone.deletedItemNumbers)
          ? clone.deletedItemNumbers
          : [clone.deletedItemNumbers];
        if (!rawDeleted.every(n => n !== null && n !== undefined && typeof n !== 'object')) {
          throw new Error('أرقام الأصناف المحذوفة غير صالحة');
        }
        next.deletedItemNumbers = [...new Set(rawDeleted.map(n => parseInt(toEnglishDigits(n), 10)).filter(n => Number.isFinite(n) && n > 0))];
      }
      if (clone.customUnits !== undefined) {
        if (!Array.isArray(clone.customUnits)) throw new Error('قائمة الوحدات المضافة غير صالحة');
        next.customUnits = normalizeCustomUnits(clone.customUnits);
      }
      // العدادات فقط هنا: deletedItemNumbers قائمة ولا تُمرَّر على parseInt أبداً
      ['invoiceSeqCounter', 'receiptSeqCounter', 'returnSeqCounter', 'supplySeqCounter', 'supplierReturnSeqCounter', 'exchangeSeqCounter', 'disposalSeqCounter'].forEach(k => {
        if (clone[k] !== undefined) {
          const n = parseInt(toEnglishDigits(clone[k]), 10);
          next[k] = (Number.isFinite(n) && n > 0) ? n : null; // null = يُشتق من أكبر رقم + 1
        }
      });
      if (clone.invoiceDesign !== undefined) {
        if (!clone.invoiceDesign || typeof clone.invoiceDesign !== 'object' || Array.isArray(clone.invoiceDesign)) throw new Error('تصميم الفواتير غير صالح');
        next.invoiceDesign = normalizeInvoiceDesign(clone.invoiceDesign);
      }
      if (clone.decimalPlaces !== undefined) next.decimalPlaces = clone.decimalPlaces;
      if (clone.appBranding !== undefined) {
        if (!clone.appBranding || typeof clone.appBranding !== 'object' || Array.isArray(clone.appBranding)) throw new Error('بيانات اسم المصمم/التطبيق غير صالحة');
        next.appBranding = clone.appBranding;
        // qa45: شعار من بيانات خارجية لا يُطلب من الشبكة أبداً
        if (next.appBranding.placeLogo && !/^data:image\//.test(String(next.appBranding.placeLogo)))
          next.appBranding.placeLogo = '';
      }
      // تطبيع رقمي على النسخة قبل الالتزام بها
      if (next.savedInvoices) normalizeInvoiceLikeRecords(next.savedInvoices, 'sales');
      if (next.salesReturns) normalizeInvoiceLikeRecords(next.salesReturns, 'returns');
      if (next.supplyInvoices) normalizeInvoiceLikeRecords(next.supplyInvoices, 'supply');
      if (next.supplierReturns) normalizeInvoiceLikeRecords(next.supplierReturns, 'supplierReturns');
      if (next.exchangeDocs) normalizeInvoiceLikeRecords(next.exchangeDocs, 'exchange');
      if (next.disposalDocs) normalizeInvoiceLikeRecords(next.disposalDocs, 'disposal');
      // ترميم سندات قديمة: ربط المورد برقمه، وقلب خصم التبديل السالب لقيمة موجبة مع mode
      const supByCode = {};
      (next.suppliers || suppliers || []).forEach(x => { supByCode[String(x.code)] = x; });
      [next.supplyInvoices, next.supplierReturns, next.exchangeDocs].forEach(list => (list || []).forEach(d => {
        const sup = supByCode[String(d.supplierCode || '')];
        if (sup && !d.supplierId) d.supplierId = sup.id;
        (d.items || []).forEach(l => { if (sup && !l.supplierId) l.supplierId = sup.id; });
      }));
      (next.exchangeDocs || []).forEach(d => {
        let changed = false;
        (d.items || []).forEach(l => {
          if ((parseFloat(l.totalCost) || 0) < 0) { l.totalCost = Math.abs(parseFloat(l.totalCost)); changed = true; }
          if ((parseFloat(l.totalSell) || 0) < 0) { l.totalSell = Math.abs(parseFloat(l.totalSell)); changed = true; }
          if ((parseFloat(l.total) || 0) < 0) { l.total = Math.abs(parseFloat(l.total)); changed = true; }
          if (!l.mode) l.mode = 'add';
        });
        if (changed || d.totalAdd === undefined || d.totalDeduct === undefined) {
          const add = (d.items || []).filter(l => l.mode !== 'deduct').reduce((a, l) => a + (parseFloat(l.totalCost) || 0), 0);
          const ded = (d.items || []).filter(l => l.mode === 'deduct').reduce((a, l) => a + (parseFloat(l.totalCost) || 0), 0);
          d.totalAdd = rMoney(add); d.totalDeduct = rMoney(ded); d.totalCost = rMoney(add - ded);
          d.excessAmount = d.totalCost > 0 ? d.totalCost : 0;
        }
      });
      (next.supplierPayments || []).forEach(pp => { pp.amount = safeNum(pp.amount, 0); });
      normalizeUnitRecords(next.unitRecords);
      return next;
    }

    function applySystemData(d) {
      const next = validateSystemData(d); // يرمي قبل لمس أي حالة حالية إن كان الملف مشوّهاً
      // من هنا التطبيق ذري: كل القيم مُتحقق منها ومُطبَّعة سلفاً
      unitRecords = next.unitRecords;
      if (next.savedInvoices) savedInvoices = next.savedInvoices;
      if (next.suppliers) suppliers = next.suppliers;
      if (next.supplierPayments) supplierPayments = next.supplierPayments;
      if (next.supplyInvoices) supplyInvoices = next.supplyInvoices;
      if (next.salesReturns) salesReturns = next.salesReturns;
      if (next.supplierReturns) supplierReturns = next.supplierReturns;
      if (next.exchangeDocs) exchangeDocs = next.exchangeDocs;
      if (next.disposalDocs) disposalDocs = next.disposalDocs;
      if (next.deletedItemNumbers) deletedItemNumbers = next.deletedItemNumbers;
      if (next.customUnits) { customUnits = next.customUnits; syncCustomUnitsIntoCatalog(); }
      const _counter = (stored, list, get) => {
        const maxN = maxNumericValue(list, get);
        if (stored && stored > 0) {
          // تصفير يدوي مقصود: كل سند برقم >= العداد ملغي — يُحترم كما هو
          const activeAbove = (list || []).some(d => d && !d.cancelled &&
            (parseInt(String(get(d) ?? '').match(/(\d+)\s*$/)?.[1], 10) || 0) >= stored);
          if (!activeAbove || stored > maxN) return stored;
        }
        return maxN + 1;
      };
      invoiceSeqCounter = _counter(next.invoiceSeqCounter, savedInvoices, r => r.invoiceNo);
      receiptSeqCounter = _counter(next.receiptSeqCounter, supplierPayments, r => r.proofNo);
      returnSeqCounter = _counter(next.returnSeqCounter, salesReturns, r => r.returnNo);
      supplySeqCounter = _counter(next.supplySeqCounter, supplyInvoices, r => r.invoiceNo);
      supplierReturnSeqCounter = _counter(next.supplierReturnSeqCounter, supplierReturns, r => r.returnNo);
      exchangeSeqCounter = _counter(next.exchangeSeqCounter, exchangeDocs, r => r.exchangeNo);
      disposalSeqCounter = _counter(next.disposalSeqCounter, disposalDocs, r => r.disposalNo);
      if (next.invoiceDesign) invoiceDesign = next.invoiceDesign;
      if (next.decimalPlaces !== undefined && next.decimalPlaces !== null) { decimalPlaces = Math.min(4, Math.max(0, parseInt(next.decimalPlaces, 10) || 0)); try { localStorage.setItem('ml_pos_decimal_places_v1', String(decimalPlaces)); } catch (e) {} }
      if (next.appBranding && typeof next.appBranding === 'object') { appBranding = { ...DEFAULT_BRANDING, ...next.appBranding }; saveBranding(); }
      try { applyBranding(); } catch (e) {}
      // users و userPrefsMap لا يُمسّان أبداً من الملف الخارجي
    }

    // qa45: لقطة حالة قبل الاستيراد للتراجع الكامل إن فشل الحفظ
    function snapshotSystemState() {
      return JSON.parse(JSON.stringify({
        unitRecords, savedInvoices, suppliers, supplierPayments, supplyInvoices,
        salesReturns, supplierReturns, exchangeDocs, disposalDocs, customUnits, deletedItemNumbers,
        invoiceSeqCounter, receiptSeqCounter, returnSeqCounter, supplySeqCounter,
        supplierReturnSeqCounter, exchangeSeqCounter, disposalSeqCounter
      }));
    }
    function restoreSystemState(snap) {
      if (!snap) return;
      unitRecords = snap.unitRecords; savedInvoices = snap.savedInvoices;
      suppliers = snap.suppliers; supplierPayments = snap.supplierPayments;
      supplyInvoices = snap.supplyInvoices; salesReturns = snap.salesReturns;
      supplierReturns = snap.supplierReturns; exchangeDocs = snap.exchangeDocs; disposalDocs = snap.disposalDocs || [];
      customUnits = snap.customUnits; deletedItemNumbers = snap.deletedItemNumbers;
      invoiceSeqCounter = snap.invoiceSeqCounter; receiptSeqCounter = snap.receiptSeqCounter;
      returnSeqCounter = snap.returnSeqCounter; supplySeqCounter = snap.supplySeqCounter;
      supplierReturnSeqCounter = snap.supplierReturnSeqCounter;
      exchangeSeqCounter = snap.exchangeSeqCounter;
      disposalSeqCounter = snap.disposalSeqCounter || 1;
      syncCustomUnitsIntoCatalog();
      refreshAfterDataLoad();
    }
    function refreshAfterDataLoad() {
      renderStorageTable();
      renderLowStockTable();
      renderSuppliersTable();
      renderCurrentInvoiceTable();
      updateNextInvoiceBadge();
      updateReturnBadge();
      renderCurrentReturnTable();
      updateSupplierReturnBadge();
      renderCurrentSupplierReturnTable();
      updateExchangeBadge();
      renderCurrentExchangeTable();
      updateSupplierReturnBadge();
      renderCurrentSupplierReturnTable();
      updateExchangeBadge();
      renderCurrentExchangeTable();
      if (activeSupplierAccountId) refreshSupplierAccountView();
    }

    function buildExcelWorkbookBinary(includeUsers) {
      if (typeof XLSX === 'undefined') throw new Error('مكتبة Excel غير محمّلة');
      const wb = XLSX.utils.book_new();
      const invRows = [];
      getMergedItemsList().forEach(m => {
        m.units.forEach(u => {
          invRows.push({
            'رقم الصنف': m.itemNo,
            'اسم الصنف': m.name,
            'رقم المورد': (m.suppliers || []).map(x => x.code).filter(Boolean).join(' / ') || m.supplierCode || '',
            'اسم المورد': (m.suppliers || []).map(x => x.name).filter(Boolean).join(' / ') || m.supplierName || '',
            'مفتاح الوحدة': u.key,
            'الوحدة': u.label,
            'الباركود': u.barcode || '',
            'كل الباركودات': (u.barcodes || []).join(' / '),
            'الشد': u.factor,
            'الكمية': u.qty,
            'آخر إدخال': m.lastIn,
            'آخر بيع': m.lastSale,
            'التكلفة': u.rawCost,
            'البيع': u.rawSell
          });
        });
      });
      const invWs = XLSX.utils.json_to_sheet(plainRows(invRows)); // qa38: خلية ظاهرة طويلة تُقسّم __part فلا توقف الحفظ كله
      formatMoneyColumns(invWs, ['التكلفة', 'البيع']); XLSX.utils.book_append_sheet(wb, invWs, 'المخزون');

      const salesFlat = [];
      savedInvoices.forEach(inv => {
        inv.items.forEach(it => {
          salesFlat.push({
            'رقم الفاتورة': inv.invoiceNo,
            'التاريخ': inv.date,
            'الوقت': inv.time || '',
            'المستخدم': inv.cashier || '',
            'باركود الوحدة': it.barcode,
            'اسم الصنف': it.name,
            'الوحدة': getUnitLabel(it.unitType),
            'سعر البيع': it.unitPrice,
            'الكمية المباعة': it.qty,
            'مجموع الصنف': it.total,
            'إجمالي الفاتورة': inv.totalAmount,
            'الحالة': inv.cancelled ? 'ملغي' : 'فعال'
          });
        });
      });
      const salesWs = XLSX.utils.json_to_sheet(plainRows(salesFlat)); formatMoneyColumns(salesWs, ['سعر البيع', 'مجموع الصنف', 'إجمالي الفاتورة']); XLSX.utils.book_append_sheet(wb, salesWs, 'سجل_البيع');
      const retFlat = [];
      salesReturns.forEach(r => {
        r.items.forEach(it => {
          retFlat.push({
            'رقم المرتجع': r.returnNo, 'التاريخ': r.date, 'الوقت': r.time || '', 'المستخدم': r.user || '',
            'باركود الوحدة': it.barcode, 'اسم الصنف': it.name, 'الوحدة': getUnitLabel(it.unitType),
            'التكلفة': it.unitCost, 'سعر البيع': it.unitPrice, 'الكمية': it.qty,
            'توتال التكلفة': it.totalCost, 'توتال البيع': it.totalSell,
            'الحالة': r.cancelled ? 'ملغي' : 'فعال'
          });
        });
      });
      const retWs = XLSX.utils.json_to_sheet(plainRows(retFlat)); formatMoneyColumns(retWs, ['التكلفة', 'سعر البيع', 'توتال التكلفة', 'توتال البيع']); XLSX.utils.book_append_sheet(wb, retWs, 'المرتجعات');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(plainRows(suppliers)), 'الموردين');
      const payWs = XLSX.utils.json_to_sheet(plainRows(supplierPayments)); formatMoneyColumns(payWs, ['amount']); XLSX.utils.book_append_sheet(wb, payWs, 'مدفوعات_الموردين');
      const supInvWs = XLSX.utils.json_to_sheet(plainRows(supplyInvoices)); formatMoneyColumns(supInvWs, ['unitCost', 'totalCost']); XLSX.utils.book_append_sheet(wb, supInvWs, 'فواتير_التوريد');
      const supRetFlat = [];
      supplierReturns.forEach(r => {
        (r.items || []).forEach(it => {
          supRetFlat.push({
            'رقم السند': r.returnNo, 'التاريخ': r.date, 'الوقت': r.time || '', 'المورد': r.supplierName || '',
            'رقم المورد': r.supplierCode || '', 'المستخدم': r.user || '',
            'باركود الوحدة': it.barcode, 'اسم الصنف': it.name, 'الوحدة': getUnitLabel(it.unitType),
            'التكلفة': it.unitCost, 'الكمية': it.qty, 'توتال التكلفة': it.totalCost,
            'الحالة': r.cancelled ? 'ملغي' : 'فعال'
          });
        });
      });
      const supRetWs = XLSX.utils.json_to_sheet(plainRows(supRetFlat)); formatMoneyColumns(supRetWs, ['التكلفة', 'توتال التكلفة']); XLSX.utils.book_append_sheet(wb, supRetWs, 'مرتجع_الموردين');
      const exchFlat = [];
      exchangeDocs.forEach(doc => {
        (doc.items || []).forEach(it => {
          exchFlat.push({
            'رقم السند': doc.exchangeNo, 'التاريخ': doc.date, 'الوقت': doc.time || '', 'المستخدم': doc.user || '',
            'باركود الوحدة': it.barcode, 'اسم الصنف': it.name, 'المورد': it.supplierName || '',
            'رقم المورد': it.supplierCode || '', 'الوحدة': getUnitLabel(it.unitType),
            'خصم / إضافة': it.mode === 'deduct' ? 'خصم' : 'إضافة',
            'التكلفة': it.unitCost, 'الكمية': it.qty, 'توتال التكلفة': it.totalCost,
            'توتال السند': doc.totalCost, 'الحالة': doc.cancelled ? 'ملغي' : 'فعال'
          });
        });
      });
      const exchWs = XLSX.utils.json_to_sheet(plainRows(exchFlat)); formatMoneyColumns(exchWs, ['التكلفة', 'توتال التكلفة', 'توتال السند']); XLSX.utils.book_append_sheet(wb, exchWs, 'تبديل_السلع');
      const dispFlat = [];
      disposalDocs.forEach(doc => {
        (doc.items || []).forEach(it => {
          dispFlat.push({
            'رقم السند': doc.disposalNo, 'التاريخ': doc.date, 'الوقت': doc.time || '', 'المستخدم': doc.user || '',
            'باركود الوحدة': it.barcode, 'اسم الصنف': it.name, 'الوحدة': getUnitLabel(it.unitType),
            'التكلفة': it.unitCost, 'سعر البيع': it.unitSell != null ? it.unitSell : it.unitPrice, 'الكمية': it.qty,
            'توتال التكلفة': it.totalCost, 'توتال البيع': it.totalSell,
            'الحالة': doc.cancelled ? 'ملغي' : 'فعال'
          });
        });
      });
      const dispWs = XLSX.utils.json_to_sheet(plainRows(dispFlat)); formatMoneyColumns(dispWs, ['التكلفة', 'سعر البيع', 'توتال التكلفة', 'توتال البيع']); XLSX.utils.book_append_sheet(wb, dispWs, 'سندات_الإتلاف');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(buildSystemDataRows(includeUsers)), SYS_SHEET);
      return XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
    }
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
// qa64: قلب القراءة/الكتابة — SQLite مصدر الحقيقة، Excel مرآة/تصدير.
// السندات لا تُحمَّل كلها أبداً: مجموعات كسولة تقرأ نطاقات من القاعدة عند
// الحاجة، والتعديلات تُتتبع بسجلّها وتُحفظ بمعاملة واحدة. الشكل والسلوك
// والألوان والدخول كما هي؛ خارج Electron (متصفح/هاتف) لا يتغير شيء.
    let _dbMode = false;
    let _dbShared = false;
    let _dbRevision = 0;
    let _dbMirror = null;
    let _dbCounts = null;
    let _dbBootstrapped = false;
    const _dbBridge = () => (window.electronDb && window.electronDb.bootstrap)
      ? window.electronDb : null;
    function dbCandidate() {
      try {
        if (sessionStorage.getItem('mlDbFallback') === '1') return false;
      } catch (e) {}
      return !!_dbBridge();
    }
    function dbQuerySync(method, args) {
      const r = _dbBridge().querySync(method, args || {});
      if (!r || !r.ok) throw new Error((r && r.error) || 'خطأ في قاعدة البيانات');
      // كل سند يأتي من القاعدة يمر بخريطة الهوية: نفس السند = نفس الكائن دائماً
      if (method === 'getDocsRange' && Array.isArray(r.result)) {
        return r.result.map(d => dbAdoptDoc(args.collection, d));
      }
      if (method === 'queryDocs' && r.result && Array.isArray(r.result.docs)) {
        r.result.docs = r.result.docs.map(d => dbAdoptDoc(args.collection, d));
      }
      return r.result;
    }
    // ---- خريطة هوية السندات: id -> الكائن، وآخر صورة محفوظة له ----
    const _dbDocs = {};            // collection -> Map(id -> raw)
    const _dbDocSaved = new WeakMap(); // raw -> JSON آخر حفظ
    function dbDocMap(collection) {
      if (!_dbDocs[collection]) _dbDocs[collection] = new Map();
      return _dbDocs[collection];
    }
    function dbAdoptDoc(collection, doc) {
      const key = dbIdKey(collection, doc);
      if (!key) return doc;
      const map = dbDocMap(collection);
      if (map.has(key)) return map.get(key);
      map.set(key, doc);
      _dbDocSaved.set(doc, JSON.stringify(doc));
      return doc;
    }
    function dbTrackNewDoc(collection, raw) {
      const key = dbIdKey(collection, raw);
      if (key) dbDocMap(collection).set(key, raw);
    }
    // ---- تتبع التعديلات بسجلّها ----
    const _dbDirty = {};   // collection -> Map(idKey -> rawRecord)
    const _dbDeleted = {}; // collection -> Set(id)
    const _dbListSnap = {}; // collection -> {ids:Set, hashes:Map}
    const _dbRawOf = new WeakMap();
    const _dbProxyOf = new WeakMap();
    function dbIdKey(collection, rec) {
      if (!rec || typeof rec !== 'object') return null;
      const v = collection === 'users' ? rec.username
        : collection === 'customUnits' ? (rec.k || rec.key) : rec.id;
      return (v === undefined || v === null || v === '') ? null : String(v);
    }
    function dbMarkDirty(collection, raw) {
      if (!_dbMode) return;
      const key = dbIdKey(collection, raw) || ('__obj' + Math.random().toString(36).slice(2));
      if (!_dbDirty[collection]) _dbDirty[collection] = new Map();
      _dbDirty[collection].set(key, raw);
    }
    function dbWrap(collection, raw, root) {
      if (!raw || typeof raw !== 'object') return raw;
      if (_dbRawOf.has(raw)) return raw; // بروكسي أصلاً
      if (_dbProxyOf.has(raw)) return _dbProxyOf.get(raw);
      const rootRec = root || raw;
      const proxy = new Proxy(raw, {
        get(t, prop, recv) {
          const v = Reflect.get(t, prop, recv);
          if (v && typeof v === 'object') return dbWrap(collection, v, rootRec);
          return v;
        },
        set(t, prop, value) {
          const rawValue = _dbRawOf.get(value) || value;
          const ok = Reflect.set(t, prop, rawValue);
          dbMarkDirty(collection, rootRec);
          return ok;
        },
        deleteProperty(t, prop) {
          const ok = Reflect.deleteProperty(t, prop);
          dbMarkDirty(collection, rootRec);
          return ok;
        }
      });
      _dbRawOf.set(proxy, raw);
      _dbProxyOf.set(raw, proxy);
      return proxy;
    }
    function dbUnwrap(v) { return _dbRawOf.get(v) || v; }
    function dbSnapshotList(collection, list) {
      const ids = new Set(), hashes = new Map();
      (list || []).forEach(rec => {
        const raw = dbUnwrap(rec);
        const key = dbIdKey(collection, raw);
        if (key) { ids.add(key); hashes.set(key, JSON.stringify(raw)); }
      });
      _dbListSnap[collection] = { ids, hashes, listRef: list };
    }
    // ---- مجموعة سندات كسولة ----
    const DB_DOC_COLLECTIONS = ['savedInvoices', 'supplyInvoices', 'salesReturns',
      'supplierReturns', 'exchangeDocs', 'disposalDocs', 'supplierPayments'];
    function makeLazyDocs(collection, count) {
      const state = {
        collection, count: count || 0,
        cache: new Map(),      // index -> proxy
        order: null,           // ترتيب مخصص بعد sort/reverse: مصفوفة فهارس أصلية
        appended: [],          // سجلات جديدة في النهاية (proxies)
        prepended: [],         // سجلات جديدة في البداية
        removed: new Set()     // فهارس أصلية محذوفة
      };
      const baseCount = () => state.count - state.removed.size;
      const total = () => state.prepended.length + baseCount() + state.appended.length;
      const originalIndex = i => {
        // i داخل الجزء الأساسي -> فهرس أصلي في القاعدة
        if (state.order) return state.order[i];
        if (!state.removed.size) return i;
        let idx = i;
        const removedSorted = [...state.removed].sort((a, b) => a - b);
        for (const r of removedSorted) { if (r <= idx) idx++; else break; }
        return idx;
      };
      const fetchRange = (start, limit) => {
        // start/limit داخل الجزء الأساسي بترتيبه الحالي
        const out = [];
        if (state.order || state.removed.size) {
          for (let i = start; i < Math.min(start + limit, baseCount()); i++) {
            out.push(at(i + state.prepended.length));
          }
          return out;
        }
        // لا تتجاوز الجزء الأساسي: السندات المحفوظة حديثاً موجودة أصلاً في
        // prepended/appended، وقراءتها ثانية كانت تكرر السند في القوائم
        limit = Math.min(limit, baseCount() - start);
        if (limit <= 0) return out;
        const docs = dbQuerySync('getDocsRange',
          { collection, offset: start, limit });
        docs.forEach((doc, j) => {
          const idx = start + j;
          if (!state.cache.has(idx)) state.cache.set(idx, dbWrap(collection, doc));
          out.push(state.cache.get(idx));
        });
        if (state.cache.size > 4000) {
          // إخلاء غير المعدّل حتى لا تنمو الذاكرة مع التصفح
          const dirty = _dbDirty[collection];
          for (const [idx, proxy] of state.cache) {
            const raw = dbUnwrap(proxy);
            const key = dbIdKey(collection, raw);
            if (!dirty || !dirty.has(key)) state.cache.delete(idx);
            if (state.cache.size <= 2000) break;
          }
        }
        return out;
      };
      const at = i => {
        if (i < 0) i += total();
        if (i < 0 || i >= total()) return undefined;
        if (i < state.prepended.length) return state.prepended[i];
        const bi = i - state.prepended.length;
        if (bi < baseCount()) {
          const oi = originalIndex(bi);
          if (state.cache.has(oi)) return state.cache.get(oi);
          return fetchRange(bi, 1)[0];
        }
        return state.appended[bi - baseCount()];
      };
      const iterate = function* () {
        for (const rec of state.prepended) yield rec;
        let start = 0;
        while (start < baseCount()) {
          const chunk = fetchRange(start, 500);
          if (!chunk.length) break;
          yield* chunk;
          start += chunk.length;
        }
        yield* state.appended;
      };
      const materializeOrder = () => {
        if (!state.order) {
          state.order = [];
          for (let i = 0; i < state.count; i++) {
            if (!state.removed.has(i)) state.order.push(i);
          }
          state.removed.clear();
          state.count = state.order.length;
        }
        return state.order;
      };
      const target = [];
      const proxy = new Proxy(target, {
        get(t, prop) {
          if (prop === 'length') return total();
          if (prop === '__mlLazyDocs') return state;
          if (typeof prop === 'string' && /^\d+$/.test(prop)) return at(+prop);
          if (prop === Symbol.iterator) return iterate;
          if (prop === 'at') return i => at(i);
          if (prop === 'push') return (...recs) => {
            recs.forEach(rec => {
              const raw = dbUnwrap(rec);
              state.appended.push(dbWrap(collection, raw));
              dbTrackNewDoc(collection, raw);
              dbMarkDirty(collection, raw);
            });
            return total();
          };
          if (prop === 'unshift') return (...recs) => {
            const wrapped = recs.map(rec => {
              const raw = dbUnwrap(rec);
              dbTrackNewDoc(collection, raw);
              dbMarkDirty(collection, raw);
              return dbWrap(collection, raw);
            });
            state.prepended = wrapped.concat(state.prepended);
            return total();
          };
          if (prop === 'pop') return () => {
            const rec = at(total() - 1);
            if (rec) removeAt(total() - 1);
            return rec;
          };
          if (prop === 'shift') return () => {
            const rec = at(0);
            if (rec) removeAt(0);
            return rec;
          };
          if (prop === 'splice') return (start, deleteCount, ...insert) => {
            let s = start < 0 ? Math.max(0, total() + start) : Math.min(start, total());
            const dc = deleteCount === undefined ? total() - s
              : Math.max(0, Math.min(deleteCount, total() - s));
            const removedRecs = [];
            for (let i = 0; i < dc; i++) removedRecs.push(at(s + i));
            for (let i = dc - 1; i >= 0; i--) removeAt(s + i);
            // الإدخال في الوسط: يُلحق بترتيب القاعدة الجديد عند الحفظ
            insert.forEach(rec => {
              const raw = dbUnwrap(rec);
              state.appended.push(dbWrap(collection, raw));
              dbMarkDirty(collection, raw);
            });
            return removedRecs;
          };
          if (prop === 'sort') return cmp => {
            // فرز صريح للمجموعة نفسها: ترتيب فهارس في الذاكرة فقط
            const order = materializeOrder();
            const recs = order.map(oi => {
              if (!state.cache.has(oi)) fetchRange(order.indexOf(oi), 1);
              return state.cache.get(oi);
            });
            const pairs = order.map((oi, i) => [oi, recs[i]]);
            pairs.sort((a, b) => cmp ? cmp(a[1], b[1])
              : String(a[1]).localeCompare(String(b[1])));
            state.order = pairs.map(p => p[0]);
            return proxy;
          };
          if (prop === 'reverse') return () => {
            materializeOrder().reverse();
            const app = state.appended.reverse();
            state.appended = state.prepended.reverse();
            state.prepended = app;
            return proxy;
          };
          if (prop === 'slice') return (a, b) => {
            const len = total();
            let s = a === undefined ? 0 : (a < 0 ? Math.max(0, len + a) : Math.min(a, len));
            let e = b === undefined ? len : (b < 0 ? Math.max(0, len + b) : Math.min(b, len));
            const out = [];
            for (let i = s; i < e; i++) out.push(at(i));
            return out;
          };
          if (prop === 'concat') return (...parts) => {
            const out = [...iterate()];
            parts.forEach(p => { if (Array.isArray(p)) out.push(...p); else out.push(p); });
            return out;
          };
          if (['map', 'filter', 'find', 'findIndex', 'some', 'every', 'forEach',
               'reduce', 'reduceRight', 'flatMap', 'includes', 'indexOf'].includes(prop)) {
            return (fn, thisArg) => {
              if (prop === 'includes' || prop === 'indexOf') {
                let i = 0;
                for (const rec of iterate()) {
                  if (rec === fn || dbUnwrap(rec) === dbUnwrap(fn)) {
                    return prop === 'includes' ? true : i;
                  }
                  i++;
                }
                return prop === 'includes' ? false : -1;
              }
              if (prop === 'reduce' || prop === 'reduceRight') {
                const all = prop === 'reduceRight' ? [...iterate()].reverse() : iterate();
                let acc = thisArg, i = 0, started = arguments.length > 1 && thisArg !== undefined;
                // reduce بلا قيمة ابتدائية: أول عنصر هو الأساس
                for (const rec of all) {
                  if (!started) { acc = rec; started = true; i++; continue; }
                  acc = fn(acc, rec, i++, proxy);
                }
                return acc;
              }
              const out = prop === 'map' || prop === 'filter' || prop === 'flatMap' ? [] : undefined;
              let i = 0;
              for (const rec of iterate()) {
                const r = fn.call(thisArg, rec, i, proxy);
                if (prop === 'map') out.push(r);
                else if (prop === 'flatMap') out.push(...[].concat(r));
                else if (prop === 'filter') { if (r) out.push(rec); }
                else if (prop === 'find') { if (r) return rec; }
                else if (prop === 'findIndex') { if (r) return i; }
                else if (prop === 'some') { if (r) return true; }
                else if (prop === 'every') { if (!r) return false; }
                i++;
              }
              if (prop === 'some') return false;
              if (prop === 'every') return true;
              if (prop === 'findIndex') return -1;
              return out;
            };
          }
          if (prop === 'join') return sep => [...iterate()].join(sep);
          if (prop === 'entries') return function* () {
            let i = 0; for (const rec of iterate()) yield [i++, rec];
          };
          if (prop === 'keys') return function* () {
            for (let i = 0; i < total(); i++) yield i;
          };
          if (prop === 'values') return iterate;
          const v = Reflect.get(t, prop);
          return typeof v === 'function' ? v.bind(proxy) : v;
        },
        set(t, prop, value) {
          if (prop === 'length') {
            const n = +value;
            while (total() > n) removeAt(total() - 1);
            return true;
          }
          if (typeof prop === 'string' && /^\d+$/.test(prop)) {
            const i = +prop;
            const raw = dbUnwrap(value);
            if (i >= total()) {
              state.appended.push(dbWrap(collection, raw));
            } else if (i < state.prepended.length) {
              state.prepended[i] = dbWrap(collection, raw);
            } else if (i - state.prepended.length < baseCount()) {
              const oi = originalIndex(i - state.prepended.length);
              state.cache.set(oi, dbWrap(collection, raw));
            } else {
              state.appended[i - state.prepended.length - baseCount()] =
                dbWrap(collection, raw);
            }
            dbMarkDirty(collection, raw);
            return true;
          }
          return Reflect.set(t, prop, value);
        },
        has(t, prop) {
          if (typeof prop === 'string' && /^\d+$/.test(prop)) return +prop < total();
          return Reflect.has(t, prop);
        },
        ownKeys() {
          const keys = [];
          for (let i = 0; i < total(); i++) keys.push(String(i));
          keys.push('length');
          return keys;
        },
        getOwnPropertyDescriptor(t, prop) {
          if (prop === 'length') {
            return { value: total(), writable: true, enumerable: false, configurable: false };
          }
          if (typeof prop === 'string' && /^\d+$/.test(prop) && +prop < total()) {
            return { value: at(+prop), writable: true, enumerable: true, configurable: true };
          }
          return Reflect.getOwnPropertyDescriptor(t, prop);
        }
      });
      function removeAt(i) {
        const rec = at(i);
        if (!rec) return;
        const raw = dbUnwrap(rec);
        const key = dbIdKey(collection, raw);
        if (i < state.prepended.length) state.prepended.splice(i, 1);
        else if (i - state.prepended.length < baseCount()) {
          const oi = originalIndex(i - state.prepended.length);
          if (state.order) state.order.splice(i - state.prepended.length, 1);
          else state.removed.add(oi);
          state.cache.delete(oi);
          if (key) {
            if (!_dbDeleted[collection]) _dbDeleted[collection] = new Set();
            _dbDeleted[collection].add(key);
          }
        } else {
          state.appended.splice(i - state.prepended.length - baseCount(), 1);
        }
        if (key && _dbDirty[collection]) _dbDirty[collection].delete(key);
        if (key) dbDocMap(collection).delete(key);
      }
      state.removeAt = removeAt;
      state.at = at;
      state.total = total;
      return proxy;
    }
    function dbInvalidateDocs(keepIdentity) {
      // بعد تطبيق تغييرات جهاز آخر: أعد بناء المجموعات الكسولة بعدّادات جديدة
      const counts = dbQuerySync('counts', {});
      _dbCounts = counts;
      if (!keepIdentity) Object.keys(_dbDocs).forEach(k => _dbDocs[k].clear());
      savedInvoices = makeLazyDocs('savedInvoices', counts.docs.savedInvoices.count);
      supplyInvoices = makeLazyDocs('supplyInvoices', counts.docs.supplyInvoices.count);
      salesReturns = makeLazyDocs('salesReturns', counts.docs.salesReturns.count);
      supplierReturns = makeLazyDocs('supplierReturns', counts.docs.supplierReturns.count);
      exchangeDocs = makeLazyDocs('exchangeDocs', counts.docs.exchangeDocs.count);
      disposalDocs = makeLazyDocs('disposalDocs', counts.docs.disposalDocs.count);
      supplierPayments = makeLazyDocs('supplierPayments', counts.docs.supplierPayments.count);
    }
    // ---- الحفظ بمجموعة تغييرات ----
    let _dbSettingsSnap = '';
    function dbSettingsNow() {
      return {
        invoiceDesign: (typeof getInvoiceDesign === 'function') ? getInvoiceDesign() : invoiceDesign,
        decimalPlaces, appBranding, deletedItemNumbers, userPrefsMap
      };
    }
    function dbCollectListChange(collection, list, change) {
      const snap = _dbListSnap[collection] || { ids: new Set(), hashes: new Map() };
      const dirty = _dbDirty[collection] || new Map();
      const currentIds = new Set();
      const upserts = [];
      let idsChanged = false;
      (list || []).forEach(rec => {
        const raw = dbUnwrap(rec);
        const key = dbIdKey(collection, raw);
        if (!key) { upserts.push(raw); idsChanged = true; return; }
        currentIds.add(key);
        if (!snap.ids.has(key)) { upserts.push(raw); idsChanged = true; }
        else if (dirty.has(key)) upserts.push(raw);
        // تعديل على الكائن الأصلي لا يمر بالبروكسي (سجل أُضيف في هذه
        // الجلسة): قارن البصمة دائماً حتى لا يضيع التعديل عند إعادة الفتح
        else if (snap.hashes.get(key) !== JSON.stringify(raw)) upserts.push(raw);
      });
      const deletes = [];
      snap.ids.forEach(id => { if (!currentIds.has(id)) { deletes.push(id); idsChanged = true; } });
      if (upserts.length) change.upserts[collection] = upserts;
      if (deletes.length) change.deletes[collection] = deletes;
      return idsChanged || upserts.length > 0;
    }
    function dbPrimarySave() {
      const change = { upserts: {}, deletes: {}, counters: {}, settings: {} };
      // مجموعة سندات صارت قائمة عادية (استيراد كامل PDF/غيره استبدلها):
      // استبدال كامل في القاعدة، لا حفظ في الذاكرة فقط يضيع عند إعادة الفتح
      const docLists = { savedInvoices, supplyInvoices, salesReturns,
        supplierReturns, exchangeDocs, disposalDocs, supplierPayments };
      let replacedDocs = false;
      DB_DOC_COLLECTIONS.forEach(collection => {
        const list = docLists[collection];
        if (Array.isArray(list) && !list.__mlLazyDocs) {
          change.upserts[collection] = list.map(rec => dbUnwrap(rec));
          (change.replace = change.replace || []).push(collection);
          replacedDocs = true;
          return;
        }
        // المعدّلة = المعلّمة + كل سند تغيّرت صورته عن آخر حفظ
        const pending = new Map(_dbDirty[collection] || []);
        dbDocMap(collection).forEach((raw, key) => {
          if (_dbDocSaved.get(raw) !== JSON.stringify(raw)) pending.set(key, raw);
        });
        if (pending.size) change.upserts[collection] = [...pending.values()];
        const deleted = _dbDeleted[collection];
        if (deleted && deleted.size) change.deletes[collection] = [...deleted];
      });
      dbCollectListChange('unitRecords', unitRecords, change);
      dbCollectListChange('suppliers', suppliers, change);
      dbCollectListChange('users', users, change);
      dbCollectListChange('customUnits', customUnits, change);
      change.counters = {
        invoiceSeqCounter, receiptSeqCounter, returnSeqCounter, supplySeqCounter,
        supplierReturnSeqCounter, exchangeSeqCounter, disposalSeqCounter
      };
      const settingsNow = dbSettingsNow();
      if (JSON.stringify(settingsNow) !== _dbSettingsSnap) change.settings = settingsNow;
      // علامة عدم مزامنة قبل الكتابة كما كانت (قتل مفاجئ لا يفقد صامتاً)
      markExcelUnsynced('pending-sync');
      let res;
      try {
        res = dbQuerySync('saveChangeSet', change);
      } catch (e) {
        lastLocalSaveFailed = true;
        window.__lastSaveFailedAt = Date.now();
        showPersistentWarning('⛔ فشل الحفظ في قاعدة البيانات: ' + e.message +
          ' — لا تغلق التطبيق، التعديل في الذاكرة فقط حتى ينجح الحفظ.',
          { key: 'db-save-failed' });
        try { showToast('⛔ فشل الحفظ في قاعدة البيانات!'); } catch (e2) {}
        return false;
      }
      _dbRevision = res.revision;
      _dbMirror = res.mirror;
      DB_DOC_COLLECTIONS.forEach(collection => {
        (change.upserts[collection] || []).forEach(raw =>
          _dbDocSaved.set(raw, JSON.stringify(raw)));
      });
      const hadDocDeletes = DB_DOC_COLLECTIONS.some(c => change.deletes[c]);
      Object.keys(_dbDirty).forEach(k => _dbDirty[k].clear());
      Object.keys(_dbDeleted).forEach(k => _dbDeleted[k].clear());
      dbSnapshotList('unitRecords', unitRecords);
      dbSnapshotList('suppliers', suppliers);
      dbSnapshotList('users', users);
      dbSnapshotList('customUnits', customUnits);
      _dbSettingsSnap = JSON.stringify(dbSettingsNow());
      lastLocalSaveAtMs = Date.now();
      lastLocalSaveFailed = false;
      clearPersistentWarning('db-save-failed');
      clearExcelUnsynced();
      if (replacedDocs) {
        try { dbInvalidateDocs(); } catch (e) {}
      } else if (hadDocDeletes) {
        // بعد حذف نهائي تتغير مواضع القاعدة: أعد بناء القوائم بنفس الكائنات
        try { dbInvalidateDocs(true); } catch (e) {}
      }
      dbUpdateBoundStatus();
      return true;
    }
    function dbUpdateBoundStatus() {
      if (!_dbMode) return;
      const name = boundExcelFileHandle ? boundExcelFileHandle.name : '';
      const mirrorAt = _dbMirror && _dbMirror.at
        ? new Date(_dbMirror.at).toLocaleTimeString('ar-EG') : '';
      if (_dbMirror && _dbMirror.state === 'error') {
        setBoundStatus('⚠️ محفوظ في قاعدة البيانات — تعذّرت مرآة Excel: ' +
          (_dbMirror.error || ''));
      } else if (_dbMirror && _dbMirror.state === 'conflict') {
        setBoundStatus('⚠️ محفوظ في قاعدة البيانات — مرآة Excel موقوفة لتغيّر خارجي');
      } else {
        setBoundStatus((_dbShared ? '📁 ملف مشترك — حفظ فوري' : '✅ مرتبط: ' + name +
          ' — حفظ فوري') + (mirrorAt ? ' — مرآة Excel ' + mirrorAt : ''));
      }
    }
    // ---- تطبيق الحمولة الخفيفة عند الإقلاع ----
    function dbApplyLight(light, opts) {
      opts = opts || {};
      const wrapList = (collection, list) =>
        (list || []).map(rec => dbWrap(collection, rec));
      unitRecords = wrapList('unitRecords', light.unitRecords);
      normalizeUnitRecords();
      // التطبيع قد يعدّل سجلات: لا تُحسب تعديلات مستخدم
      Object.keys(_dbDirty).forEach(k => _dbDirty[k].clear());
      suppliers = wrapList('suppliers', light.suppliers);
      customUnits = normalizeCustomUnits(light.customUnits || []);
      syncCustomUnitsIntoCatalog();
      const me = currentUser && currentUser.username.toLowerCase();
      const usersNeedsPersist = [];
      if (Array.isArray(light.users) && light.users.length) {
        const localMaster = users.find(u => u.master === true) ||
          users.find(u => String(u.username).toLowerCase() === 'master');
        const localMasterName = localMaster
          ? String(localMaster.username).toLowerCase() : '';
        users = wrapList('users', light.users);
        // علامة الافتراضي لا تنتقل لاسم غريب (نفس قاعدة الملف المشترك qa47)
        let masterConflict = false;
        users.forEach(u => {
          if (u.master && String(u.username).toLowerCase() !== localMasterName) {
            delete u.master; masterConflict = true;
          }
        });
        const known = localMasterName
          ? users.find(u => String(u.username).toLowerCase() === localMasterName) : null;
        if (known && known.master !== true) known.master = true;
        if (!known && localMaster) {
          // المسؤول الافتراضي لم يُكتب في القاعدة بعد (كان في الذاكرة فقط):
          // يبقى ظاهراً ومحمياً ويُحفظ مع أول حفظ، فلا يختفي بعد إضافة
          // مستخدم آخر وإعادة الفتح
          users.unshift(dbUnwrap(localMaster));
          usersNeedsPersist.push(dbUnwrap(localMaster));
        }
        if (masterConflict) {
          showPersistentWarning('⚠️ تعارض في علامة المسؤول الافتراضي: لم تُنقل الحماية لأي اسم مختلف عن الافتراضي المعروف على هذا الجهاز.');
        }
        if (me) {
          const again = users.find(u => u.username.toLowerCase() === me);
          if (again) currentUser = again;
          else if (typeof logoutToLogin === 'function') logoutToLogin();
        }
      } else {
        // لا مستخدمين في القاعدة بعد: المحليون (الافتراضي على الأقل)
        // يُحفظون مع أول حفظ فلا يختفون عند إعادة الفتح
        if (!users.length) users = [{ ...DEFAULT_ADMIN_USER }];
        users.forEach(u => usersNeedsPersist.push(dbUnwrap(u)));
      }
      const c = light.counters || {};
      // العداد من القاعدة نفسها لا من تخزين المتصفح القديم: قاعدة بلا سندات
      // من نوع ما يبدأ ترقيمها من 1
      const counterFor = (name, coll, fallback) => {
        const n = light.counts && light.counts.docs && light.counts.docs[coll]
          ? light.counts.docs[coll].count : 0;
        if (!n) return 1;
        return c[name] || fallback || 1;
      };
      invoiceSeqCounter = counterFor('invoiceSeqCounter', 'savedInvoices', invoiceSeqCounter);
      receiptSeqCounter = c.receiptSeqCounter || receiptSeqCounter || 1;
      returnSeqCounter = counterFor('returnSeqCounter', 'salesReturns', returnSeqCounter);
      supplySeqCounter = counterFor('supplySeqCounter', 'supplyInvoices', supplySeqCounter);
      supplierReturnSeqCounter = counterFor('supplierReturnSeqCounter', 'supplierReturns', supplierReturnSeqCounter);
      exchangeSeqCounter = counterFor('exchangeSeqCounter', 'exchangeDocs', exchangeSeqCounter);
      disposalSeqCounter = counterFor('disposalSeqCounter', 'disposalDocs', disposalSeqCounter);
      const st = light.settings || {};
      if (Array.isArray(st.deletedItemNumbers)) deletedItemNumbers = st.deletedItemNumbers;
      if (st.invoiceDesign) invoiceDesign = normalizeInvoiceDesign(st.invoiceDesign);
      if (st.decimalPlaces !== undefined && st.decimalPlaces !== null) {
        decimalPlaces = Math.min(4, Math.max(0, parseInt(st.decimalPlaces, 10) || 0));
      }
      if (st.appBranding && typeof st.appBranding === 'object') {
        if (st.appBranding.placeLogo && !/^data:image\//.test(String(st.appBranding.placeLogo))) {
          st.appBranding.placeLogo = '';
        }
        appBranding = { ...DEFAULT_BRANDING, ...st.appBranding };
      }
      if (st.userPrefsMap && typeof st.userPrefsMap === 'object') {
        userPrefsMap = st.userPrefsMap;
      }
      _dbCounts = light.counts;
      Object.keys(_dbDocs).forEach(k => _dbDocs[k].clear());
      dbInvalidateDocsFromCounts(light.counts);
      dbSnapshotList('unitRecords', unitRecords);
      dbSnapshotList('suppliers', suppliers);
      dbSnapshotList('users', users);
      dbSnapshotList('customUnits', customUnits);
      if (usersNeedsPersist.length && _dbListSnap.users) {
        usersNeedsPersist.forEach(u => {
          const key = dbIdKey('users', u);
          if (key) {
            _dbListSnap.users.ids.delete(key);
            _dbListSnap.users.hashes.delete(key);
          }
        });
      }
      Object.keys(_dbDirty).forEach(k => _dbDirty[k].clear());
      Object.keys(_dbDeleted).forEach(k => _dbDeleted[k].clear());
      _dbSettingsSnap = JSON.stringify(dbSettingsNow());
      try { applyBranding(); } catch (e) {}
      try { applyUserPreferences(); } catch (e) {}
      refreshAfterDataLoad();
      if (currentUser && typeof applyPermissions === 'function') applyPermissions();
    }
    function dbInvalidateDocsFromCounts(counts) {
      savedInvoices = makeLazyDocs('savedInvoices', counts.docs.savedInvoices.count);
      supplyInvoices = makeLazyDocs('supplyInvoices', counts.docs.supplyInvoices.count);
      salesReturns = makeLazyDocs('salesReturns', counts.docs.salesReturns.count);
      supplierReturns = makeLazyDocs('supplierReturns', counts.docs.supplierReturns.count);
      exchangeDocs = makeLazyDocs('exchangeDocs', counts.docs.exchangeDocs.count);
      disposalDocs = makeLazyDocs('disposalDocs', counts.docs.disposalDocs.count);
      supplierPayments = makeLazyDocs('supplierPayments', counts.docs.supplierPayments.count);
    }
    // ---- إقلاع القاعدة ----
    async function dbBootstrap(opts) {
      opts = opts || {};
      const bridge = _dbBridge();
      if (!bridge) return false;
      _excelCheckPending = true;
      setBoundStatus('⏳ جارٍ تجهيز قاعدة البيانات…');
      let res;
      try {
        res = await bridge.bootstrap(opts);
      } catch (e) {
        res = { ok: false, error: String(e && e.message || e) };
      }
      if (res && res.conflict) {
        const c = await uiConfirm(
          'ملف Excel المرتبط تغيّر خارجياً، وتوجد تعديلات أحدث في قاعدة البيانات لم تصل إليه بعد.\n\n' +
          'اختر: تحميل بيانات Excel (تستبدل قاعدة البيانات)، أو الاحتفاظ ببيانات قاعدة البيانات وكتابتها في Excel (تُحفظ نسخة من الملف الخارجي أولاً).',
          { yesLabel: 'تحميل من Excel', noLabel: 'الاحتفاظ بقاعدة البيانات' });
        return dbBootstrap({ choice: c.ok ? 'excel' : 'db' });
      }
      if (!res || !res.ok || !res.enabled) {
        _excelCheckPending = false;
        if (res && res.enabled === false && !res.error) return false; // مقلوب للإيقاف
        showPersistentWarning('⚠️ تعذّر تفعيل قاعدة البيانات (' +
          ((res && res.error) || 'سبب غير معروف') +
          ') — سيعمل البرنامج على ملف Excel كما كان، ولم يُمسّ شيء.');
        try { sessionStorage.setItem('mlDbFallback', '1'); } catch (e) {}
        location.reload();
        return false;
      }
      _dbMode = true;
      _dbShared = !!res.shared;
      _dbRevision = res.revision;
      _dbMirror = res.mirror;
      _electronExcelPath = res.excelPath || '';
      boundExcelFileHandle = electronExcelHandle(res.excelPath,
        _dbShared ? 'ملف مشترك' : undefined);
      dbApplyLight(res.light);
      _dbBootstrapped = true;
      _excelCheckPending = false;
      _excelReconcileDone = true;
      _excelOverwriteBlocked = false;
      clearExcelUnsynced();
      dbUpdateBoundStatus();
      if (res.visibleEdits && res.visibleEdits.length) {
        showToast('✅ طُبّقت تعديلاتك في أوراق Excel الظاهرة: ' + res.visibleEdits.join('، '));
      }
      if (res.migrated) {
        showToast('✅ هُجّرت البيانات إلى قاعدة البيانات وتُحقق منها — Excel يبقى مرآة وتصديراً.');
      }
      return true;
    }
    function dbHandleEvent(ev) {
      if (!ev || !_dbMode) return;
      if (ev.type === 'mirror' || ev.type === 'mirror-conflict') {
        _dbMirror = ev.mirror || _dbMirror;
        dbUpdateBoundStatus();
        if (ev.type === 'mirror-conflict') {
          showPersistentWarning('⚠️ تغيّر ملف Excel خارجياً فلم تُكتب المرآة فوقه. بيانات قاعدة البيانات محفوظة؛ أعد فتح البرنامج للاختيار بين النسختين.');
        }
      } else if (ev.type === 'external-excel') {
        uiConfirm(
          'تغيّر ملف Excel المرتبط خارجياً أثناء فتح البرنامج.\n\n' +
          'اختر: تحميل بيانات Excel (تستبدل قاعدة البيانات)، أو الاحتفاظ ببيانات قاعدة البيانات وكتابتها في Excel (تُحفظ نسخة من الملف الخارجي أولاً).',
          { yesLabel: 'تحميل من Excel', noLabel: 'الاحتفاظ بقاعدة البيانات' })
          .then(c => dbBootstrap({ choice: c.ok ? 'excel' : 'db', force: true }));
      } else if (ev.type === 'shared-applied') {
        // استحضار فوري: حمولة خفيفة جديدة + مجموعات كسولة بعدّادات جديدة
        _dbBridge().bootstrap({}).then(res => {
          if (res && res.ok && res.enabled) {
            _dbRevision = res.revision;
            _dbMirror = res.mirror;
            dbApplyLight(res.light);
            dbUpdateBoundStatus();
          }
        }).catch(() => {});
        if (ev.notices && ev.notices.length) {
          const kinds = { 'field': 'تعديل الحقل نفسه من جهازين', 'delete-edit': 'حذف مقابل تعديل',
            'negative-qty': 'رصيد سالب بعد بيع الجهازين', 'dup-supplier-code': 'رقم مورد مكرر من جهازين',
            'new-item-qty': 'صنف جديد بكمية مختلفة من جهازين', 'renumber': 'إعادة ترقيم سند مكرر الرقم' };
          showPersistentWarning('⚠️ تعارض دمج من جهاز آخر يحتاج مراجعة المسؤول: ' +
            [...new Set(ev.notices.map(n => kinds[n.kind] || n.kind))].join('؛ '));
        }
      } else if (ev.type === 'shared-error') {
        showPersistentWarning('⚠️ ' + ev.error);
      }
    }
    if (_dbBridge() && _dbBridge().onEvent) {
      try { _dbBridge().onEvent(dbHandleEvent); } catch (e) {}
    }
    // بحث/حسابات من القاعدة مباشرة عند الحاجة
    function dbSupplierAccounts() {
      return dbQuerySync('supplierAccounts', {});
    }
    let _dbAccountsCache = null, _dbAccountsRevision = -1;
    function dbSupplierFinancials(supplierId) {
      if (_dbAccountsRevision !== _dbRevision || !_dbAccountsCache) {
        _dbAccountsCache = new Map();
        dbSupplierAccounts().accounts.forEach(a =>
          _dbAccountsCache.set(String(a.supplierId), a));
        _dbAccountsRevision = _dbRevision;
      }
      const a = _dbAccountsCache.get(String(supplierId));
      if (!a) {
        return { due: 0, supplyDue: 0, exchangeDue: 0, paid: 0, returnsTotal: 0,
          remaining: 0, remainingAfterPayments: 0, remainingAfterReturns: 0,
          remainingAfterBoth: 0 };
      }
      return {
        due: a.due, supplyDue: a.supplyDue, exchangeDue: a.exchangeDue,
        paid: a.paid, returnsTotal: a.returnsTotal, remaining: a.remaining,
        remainingAfterPayments: rMoney(a.due - a.paid),
        remainingAfterReturns: rMoney(a.due - a.returnsTotal),
        remainingAfterBoth: a.remaining
      };
    }

// ===== جسر محدود: تعريض أسماء النواة بربط حيّ لمعالجات onclick والوحدات الأخرى =====
exposeCore({
  get toEnglishDigits() { return toEnglishDigits; }, set toEnglishDigits(v) { toEnglishDigits = v; },
  get strictNumValue() { return strictNumValue; }, set strictNumValue(v) { strictNumValue = v; },
  get safeNum() { return safeNum; }, set safeNum(v) { safeNum = v; },
  get moneyDecimals() { return moneyDecimals; }, set moneyDecimals(v) { moneyDecimals = v; },
  get moneyFormatPattern() { return moneyFormatPattern; }, set moneyFormatPattern(v) { moneyFormatPattern = v; },
  get safeMoney() { return safeMoney; }, set safeMoney(v) { safeMoney = v; },
  get rMoney() { return rMoney; }, set rMoney(v) { rMoney = v; },
  get money3() { return money3; }, set money3(v) { money3 = v; },
  get fmtMoneyField() { return fmtMoneyField; }, set fmtMoneyField(v) { fmtMoneyField = v; },
  get fmtMarginField() { return fmtMarginField; }, set fmtMarginField(v) { fmtMarginField = v; },
  get safeQty() { return safeQty; }, set safeQty(v) { safeQty = v; },
  get encArg() { return encArg; }, set encArg(v) { encArg = v; },
  get parseEnFloat() { return parseEnFloat; }, set parseEnFloat(v) { parseEnFloat = v; },
  get advancedWildcardMatch() { return advancedWildcardMatch; }, set advancedWildcardMatch(v) { advancedWildcardMatch = v; },
  get mlSeq() { return mlSeq; }, set mlSeq(v) { mlSeq = v; },
  get mlNextNo() { return mlNextNo; }, set mlNextNo(v) { mlNextNo = v; },
  get escHtml() { return escHtml; }, set escHtml(v) { escHtml = v; },
  get localDateStr() { return localDateStr; }, set localDateStr(v) { localDateStr = v; },
  get localTimeStr() { return localTimeStr; }, set localTimeStr(v) { localTimeStr = v; },
  get formatTime12h() { return formatTime12h; }, set formatTime12h(v) { formatTime12h = v; },
  get itemNameHtml() { return itemNameHtml; }, set itemNameHtml(v) { itemNameHtml = v; },
  get computeFitScale() { return computeFitScale; }, set computeFitScale(v) { computeFitScale = v; },
  get splitReceiptNameRow() { return splitReceiptNameRow; }, set splitReceiptNameRow(v) { splitReceiptNameRow = v; },
  get balancePrintColumns() { return balancePrintColumns; }, set balancePrintColumns(v) { balancePrintColumns = v; },
  get fitPrintTextToCells() { return fitPrintTextToCells; }, set fitPrintTextToCells(v) { fitPrintTextToCells = v; },
  get estimateTextUnits() { return estimateTextUnits; }, set estimateTextUnits(v) { estimateTextUnits = v; },
  get computeColWidths() { return computeColWidths; }, set computeColWidths(v) { computeColWidths = v; },
  get colgroupHtml() { return colgroupHtml; }, set colgroupHtml(v) { colgroupHtml = v; },
  get fmtNumField() { return fmtNumField; }, set fmtNumField(v) { fmtNumField = v; },
  get unitSortFn() { return unitSortFn; }, set unitSortFn(v) { unitSortFn = v; },
  get getGroupRecords() { return getGroupRecords; }, set getGroupRecords(v) { getGroupRecords = v; },
  get cleanBarcodeList() { return cleanBarcodeList; }, set cleanBarcodeList(v) { cleanBarcodeList = v; },
  get recBarcodes() { return recBarcodes; }, set recBarcodes(v) { recBarcodes = v; },
  get setRecBarcodes() { return setRecBarcodes; }, set setRecBarcodes(v) { setRecBarcodes = v; },
  get recHasBarcode() { return recHasBarcode; }, set recHasBarcode(v) { recHasBarcode = v; },
  get findRecByBarcode() { return findRecByBarcode; }, set findRecByBarcode(v) { findRecByBarcode = v; },
  get mergeSameItemRecords() { return mergeSameItemRecords; }, set mergeSameItemRecords(v) { mergeSameItemRecords = v; },
  get getItemAllSuppliers() { return getItemAllSuppliers; }, set getItemAllSuppliers(v) { getItemAllSuppliers = v; },
  get normalizeUnitRecords() { return normalizeUnitRecords; }, set normalizeUnitRecords(v) { normalizeUnitRecords = v; },
  get pricingFactor() { return pricingFactor; }, set pricingFactor(v) { pricingFactor = v; },
  get deriveMarginPct() { return deriveMarginPct; }, set deriveMarginPct(v) { deriveMarginPct = v; },
  get unifiedPieceValues() { return unifiedPieceValues; }, set unifiedPieceValues(v) { unifiedPieceValues = v; },
  get autoNewUnitPiece() { return autoNewUnitPiece; }, set autoNewUnitPiece(v) { autoNewUnitPiece = v; },
  get upsertSupPricing() { return upsertSupPricing; }, set upsertSupPricing(v) { upsertSupPricing = v; },
  get applyUnifiedPricing() { return applyUnifiedPricing; }, set applyUnifiedPricing(v) { applyUnifiedPricing = v; },
  get unifyGroupPricing() { return unifyGroupPricing; }, set unifyGroupPricing(v) { unifyGroupPricing = v; },
  get groupMarginPct() { return groupMarginPct; }, set groupMarginPct(v) { groupMarginPct = v; },
  get groupLastMarginPct() { return groupLastMarginPct; }, set groupLastMarginPct(v) { groupLastMarginPct = v; },
  get groupMarginLocked() { return groupMarginLocked; }, set groupMarginLocked(v) { groupMarginLocked = v; },
  get stampMarginState() { return stampMarginState; }, set stampMarginState(v) { stampMarginState = v; },
  get migrateUnifiedMargins() { return migrateUnifiedMargins; }, set migrateUnifiedMargins(v) { migrateUnifiedMargins = v; },
  get sha256Hex() { return sha256Hex; }, set sha256Hex(v) { sha256Hex = v; },
  get randomSaltHex() { return randomSaltHex; }, set randomSaltHex(v) { randomSaltHex = v; },
  get hashPassword() { return hashPassword; }, set hashPassword(v) { hashPassword = v; },
  get makePasswordFields() { return makePasswordFields; }, set makePasswordFields(v) { makePasswordFields = v; },
  get verifyUserPassword() { return verifyUserPassword; }, set verifyUserPassword(v) { verifyUserPassword = v; },
  get setUserPassword() { return setUserPassword; }, set setUserPassword(v) { setUserPassword = v; },
  get migrateUsersPasswords() { return migrateUsersPasswords; }, set migrateUsersPasswords(v) { migrateUsersPasswords = v; },
  get quarantineCorruptValue() { return quarantineCorruptValue; }, set quarantineCorruptValue(v) { quarantineCorruptValue = v; },
  get warnCorruptStorage() { return warnCorruptStorage; }, set warnCorruptStorage(v) { warnCorruptStorage = v; },
  get _renderPersistentWarnings() { return _renderPersistentWarnings; }, set _renderPersistentWarnings(v) { _renderPersistentWarnings = v; },
  get showPersistentWarning() { return showPersistentWarning; }, set showPersistentWarning(v) { showPersistentWarning = v; },
  get clearPersistentWarning() { return clearPersistentWarning; }, set clearPersistentWarning(v) { clearPersistentWarning = v; },
  get loadStoredArray() { return loadStoredArray; }, set loadStoredArray(v) { loadStoredArray = v; },
  get loadStoredNumberArray() { return loadStoredNumberArray; }, set loadStoredNumberArray(v) { loadStoredNumberArray = v; },
  get loadStoredObject() { return loadStoredObject; }, set loadStoredObject(v) { loadStoredObject = v; },
  get loadStoredCounter() { return loadStoredCounter; }, set loadStoredCounter(v) { loadStoredCounter = v; },
  get maxNumericValue() { return maxNumericValue; }, set maxNumericValue(v) { maxNumericValue = v; },
  get normalizeInvoiceLikeRecords() { return normalizeInvoiceLikeRecords; }, set normalizeInvoiceLikeRecords(v) { normalizeInvoiceLikeRecords = v; },
  get decId() { return decId; }, set decId(v) { decId = v; },
  get maxSupplyInvoiceNum() { return maxSupplyInvoiceNum; }, set maxSupplyInvoiceNum(v) { maxSupplyInvoiceNum = v; },
  get isCancelledDoc() { return isCancelledDoc; }, set isCancelledDoc(v) { isCancelledDoc = v; },
  get cancelledPrintBanner() { return cancelledPrintBanner; }, set cancelledPrintBanner(v) { cancelledPrintBanner = v; },
  get activeDocs() { return activeDocs; }, set activeDocs(v) { activeDocs = v; },
  get readStoredLastSaveAt() { return readStoredLastSaveAt; }, set readStoredLastSaveAt(v) { readStoredLastSaveAt = v; },
  get markExcelUnsynced() { return markExcelUnsynced; }, set markExcelUnsynced(v) { markExcelUnsynced = v; },
  get clearExcelUnsynced() { return clearExcelUnsynced; }, set clearExcelUnsynced(v) { clearExcelUnsynced = v; },
  get readExcelUnsynced() { return readExcelUnsynced; }, set readExcelUnsynced(v) { readExcelUnsynced = v; },
  get getActiveUserPrefs() { return getActiveUserPrefs; }, set getActiveUserPrefs(v) { getActiveUserPrefs = v; },
  get saveAllToLocalStorage() { return saveAllToLocalStorage; }, set saveAllToLocalStorage(v) { saveAllToLocalStorage = v; },
  get showToast() { return showToast; }, set showToast(v) { showToast = v; },
  get getTodayDate() { return getTodayDate; }, set getTodayDate(v) { getTodayDate = v; },
  get formatAppDate() { return formatAppDate; }, set formatAppDate(v) { formatAppDate = v; },
  get parseAppDateToIso() { return parseAppDateToIso; }, set parseAppDateToIso(v) { parseAppDateToIso = v; },
  get syncAppDateDisplay() { return syncAppDateDisplay; }, set syncAppDateDisplay(v) { syncAppDateDisplay = v; },
  get onAppDateDisplayChange() { return onAppDateDisplayChange; }, set onAppDateDisplayChange(v) { onAppDateDisplayChange = v; },
  get openAppDatePicker() { return openAppDatePicker; }, set openAppDatePicker(v) { openAppDatePicker = v; },
  get syncAllAppDateDisplays() { return syncAllAppDateDisplays; }, set syncAllAppDateDisplays(v) { syncAllAppDateDisplays = v; },
  get syncEntryDateDisplay() { return syncEntryDateDisplay; }, set syncEntryDateDisplay(v) { syncEntryDateDisplay = v; },
  get onEntryDateDisplayChange() { return onEntryDateDisplayChange; }, set onEntryDateDisplayChange(v) { onEntryDateDisplayChange = v; },
  get openEntryDatePicker() { return openEntryDatePicker; }, set openEntryDatePicker(v) { openEntryDatePicker = v; },
  get changeDateFormat() { return changeDateFormat; }, set changeDateFormat(v) { changeDateFormat = v; },
  get clearSidebarTimers() { return clearSidebarTimers; }, set clearSidebarTimers(v) { clearSidebarTimers = v; },
  get updateSidebarCountdownLabel() { return updateSidebarCountdownLabel; }, set updateSidebarCountdownLabel(v) { updateSidebarCountdownLabel = v; },
  get hideSidebarDrawer() { return hideSidebarDrawer; }, set hideSidebarDrawer(v) { hideSidebarDrawer = v; },
  get startSidebarAutoHideTimer() { return startSidebarAutoHideTimer; }, set startSidebarAutoHideTimer(v) { startSidebarAutoHideTimer = v; },
  get openSidebarDrawer() { return openSidebarDrawer; }, set openSidebarDrawer(v) { openSidebarDrawer = v; },
  get toggleSidebarDrawer() { return toggleSidebarDrawer; }, set toggleSidebarDrawer(v) { toggleSidebarDrawer = v; },
  get changeMenuAutoHideDuration() { return changeMenuAutoHideDuration; }, set changeMenuAutoHideDuration(v) { changeMenuAutoHideDuration = v; },
  get enterNavFocusables() { return enterNavFocusables; }, set enterNavFocusables(v) { enterNavFocusables = v; },
  get enterNavMove() { return enterNavMove; }, set enterNavMove(v) { enterNavMove = v; },
  get normalizeSidebarOrder() { return normalizeSidebarOrder; }, set normalizeSidebarOrder(v) { normalizeSidebarOrder = v; },
  get getSidebarOrder() { return getSidebarOrder; }, set getSidebarOrder(v) { getSidebarOrder = v; },
  get applySidebarOrder() { return applySidebarOrder; }, set applySidebarOrder(v) { applySidebarOrder = v; },
  get renderSidebarOrderList() { return renderSidebarOrderList; }, set renderSidebarOrderList(v) { renderSidebarOrderList = v; },
  get moveSidebarItem() { return moveSidebarItem; }, set moveSidebarItem(v) { moveSidebarItem = v; },
  get resetSidebarOrder() { return resetSidebarOrder; }, set resetSidebarOrder(v) { resetSidebarOrder = v; },
  get openSidebarOrderModal() { return openSidebarOrderModal; }, set openSidebarOrderModal(v) { openSidebarOrderModal = v; },
  get closeSidebarOrderModal() { return closeSidebarOrderModal; }, set closeSidebarOrderModal(v) { closeSidebarOrderModal = v; },
  get getScreenNames() { return getScreenNames; }, set getScreenNames(v) { getScreenNames = v; },
  get screenDisplayName() { return screenDisplayName; }, set screenDisplayName(v) { screenDisplayName = v; },
  get applyScreenNames() { return applyScreenNames; }, set applyScreenNames(v) { applyScreenNames = v; },
  get renderScreenNamesList() { return renderScreenNamesList; }, set renderScreenNamesList(v) { renderScreenNamesList = v; },
  get changeScreenName() { return changeScreenName; }, set changeScreenName(v) { changeScreenName = v; },
  get resetScreenNames() { return resetScreenNames; }, set resetScreenNames(v) { resetScreenNames = v; },
  get openScreenNamesModal() { return openScreenNamesModal; }, set openScreenNamesModal(v) { openScreenNamesModal = v; },
  get closeScreenNamesModal() { return closeScreenNamesModal; }, set closeScreenNamesModal(v) { closeScreenNamesModal = v; },
  get requireDefaultMaster() { return requireDefaultMaster; }, set requireDefaultMaster(v) { requireDefaultMaster = v; },
  get changePlaceLogo() { return changePlaceLogo; }, set changePlaceLogo(v) { changePlaceLogo = v; },
  get changePlaceNameStyle() { return changePlaceNameStyle; }, set changePlaceNameStyle(v) { changePlaceNameStyle = v; },
  get changePlaceName() { return changePlaceName; }, set changePlaceName(v) { changePlaceName = v; },
  get removePlaceLogo() { return removePlaceLogo; }, set removePlaceLogo(v) { removePlaceLogo = v; },
  get openBrandingModal() { return openBrandingModal; }, set openBrandingModal(v) { openBrandingModal = v; },
  get closeBrandingModal() { return closeBrandingModal; }, set closeBrandingModal(v) { closeBrandingModal = v; },
  get openPayDueModal() { return openPayDueModal; }, set openPayDueModal(v) { openPayDueModal = v; },
  get closePayDueModal() { return closePayDueModal; }, set closePayDueModal(v) { closePayDueModal = v; },
  get openSupplyInvoicesModal() { return openSupplyInvoicesModal; }, set openSupplyInvoicesModal(v) { openSupplyInvoicesModal = v; },
  get closeSupplyInvoicesModal() { return closeSupplyInvoicesModal; }, set closeSupplyInvoicesModal(v) { closeSupplyInvoicesModal = v; },
  get showReportTab() { return showReportTab; }, set showReportTab(v) { showReportTab = v; },
  get isDefaultMaster() { return isDefaultMaster; }, set isDefaultMaster(v) { isDefaultMaster = v; },
  get canSeeUser() { return canSeeUser; }, set canSeeUser(v) { canSeeUser = v; },
  get isOwnAccount() { return isOwnAccount; }, set isOwnAccount(v) { isOwnAccount = v; },
  get canEditAccount() { return canEditAccount; }, set canEditAccount(v) { canEditAccount = v; },
  get denyAccount() { return denyAccount; }, set denyAccount(v) { denyAccount = v; },
  get isMasterAdmin() { return isMasterAdmin; }, set isMasterAdmin(v) { isMasterAdmin = v; },
  get allPermsTrue() { return allPermsTrue; }, set allPermsTrue(v) { allPermsTrue = v; },
  get canDoFor() { return canDoFor; }, set canDoFor(v) { canDoFor = v; },
  get canDo() { return canDo; }, set canDo(v) { canDo = v; },
  get showPermDenied() { return showPermDenied; }, set showPermDenied(v) { showPermDenied = v; },
  get closePermDeniedModal() { return closePermDeniedModal; }, set closePermDeniedModal(v) { closePermDeniedModal = v; },
  get requirePerm() { return requirePerm; }, set requirePerm(v) { requirePerm = v; },
  get requirePermsAll() { return requirePermsAll; }, set requirePermsAll(v) { requirePermsAll = v; },
  get requirePermAny() { return requirePermAny; }, set requirePermAny(v) { requirePermAny = v; },
  get rangePermKey() { return rangePermKey; }, set rangePermKey(v) { rangePermKey = v; },
  get bulkPermKey() { return bulkPermKey; }, set bulkPermKey(v) { bulkPermKey = v; },
  get openPermissionsUsersModal() { return openPermissionsUsersModal; }, set openPermissionsUsersModal(v) { openPermissionsUsersModal = v; },
  get closePermissionsUsersModal() { return closePermissionsUsersModal; }, set closePermissionsUsersModal(v) { closePermissionsUsersModal = v; },
  get renderPermissionsUsersTable() { return renderPermissionsUsersTable; }, set renderPermissionsUsersTable(v) { renderPermissionsUsersTable = v; },
  get showPermTab() { return showPermTab; }, set showPermTab(v) { showPermTab = v; },
  get openPermissionsEditModal() { return openPermissionsEditModal; }, set openPermissionsEditModal(v) { openPermissionsEditModal = v; },
  get closePermissionsEditModal() { return closePermissionsEditModal; }, set closePermissionsEditModal(v) { closePermissionsEditModal = v; },
  get togglePermSection() { return togglePermSection; }, set togglePermSection(v) { togglePermSection = v; },
  get toggleAllPerms() { return toggleAllPerms; }, set toggleAllPerms(v) { toggleAllPerms = v; },
  get permGrantCapExceeded() { return permGrantCapExceeded; }, set permGrantCapExceeded(v) { permGrantCapExceeded = v; },
  get savePermissionsEdit() { return savePermissionsEdit; }, set savePermissionsEdit(v) { savePermissionsEdit = v; },
  get resetPermissionsToLegacy() { return resetPermissionsToLegacy; }, set resetPermissionsToLegacy(v) { resetPermissionsToLegacy = v; },
  get openEditOwnDataModal() { return openEditOwnDataModal; }, set openEditOwnDataModal(v) { openEditOwnDataModal = v; },
  get closeEditOwnDataModal() { return closeEditOwnDataModal; }, set closeEditOwnDataModal(v) { closeEditOwnDataModal = v; },
  get verifyEditOwnData() { return verifyEditOwnData; }, set verifyEditOwnData(v) { verifyEditOwnData = v; },
  get saveEditOwnData() { return saveEditOwnData; }, set saveEditOwnData(v) { saveEditOwnData = v; },
  get assignPermAttributes() { return assignPermAttributes; }, set assignPermAttributes(v) { assignPermAttributes = v; },
  get handleLogin() { return handleLogin; }, set handleLogin(v) { handleLogin = v; },
  get updateUserBadgeText() { return updateUserBadgeText; }, set updateUserBadgeText(v) { updateUserBadgeText = v; },
  get updateShareButtonsVisibility() { return updateShareButtonsVisibility; }, set updateShareButtonsVisibility(v) { updateShareButtonsVisibility = v; },
  get openViewPermissionsModal() { return openViewPermissionsModal; }, set openViewPermissionsModal(v) { openViewPermissionsModal = v; },
  get closeViewPermissionsModal() { return closeViewPermissionsModal; }, set closeViewPermissionsModal(v) { closeViewPermissionsModal = v; },
  get renderViewPermissionsList() { return renderViewPermissionsList; }, set renderViewPermissionsList(v) { renderViewPermissionsList = v; },
  get saveViewPermissions() { return saveViewPermissions; }, set saveViewPermissions(v) { saveViewPermissions = v; },
  get applyScreenNavVisibility() { return applyScreenNavVisibility; }, set applyScreenNavVisibility(v) { applyScreenNavVisibility = v; },
  get applySettingsRoleButtons() { return applySettingsRoleButtons; }, set applySettingsRoleButtons(v) { applySettingsRoleButtons = v; },
  get applyPermissions() { return applyPermissions; }, set applyPermissions(v) { applyPermissions = v; },
  get homeCardsPrefs() { return homeCardsPrefs; }, set homeCardsPrefs(v) { homeCardsPrefs = v; },
  get normalizeHomeCardOrder() { return normalizeHomeCardOrder; }, set normalizeHomeCardOrder(v) { normalizeHomeCardOrder = v; },
  get getHomeCardOrder() { return getHomeCardOrder; }, set getHomeCardOrder(v) { getHomeCardOrder = v; },
  get homeCardCustom() { return homeCardCustom; }, set homeCardCustom(v) { homeCardCustom = v; },
  get homeTileStyle() { return homeTileStyle; }, set homeTileStyle(v) { homeTileStyle = v; },
  get renderHomeGrid() { return renderHomeGrid; }, set renderHomeGrid(v) { renderHomeGrid = v; },
  get showHomeCardTab() { return showHomeCardTab; }, set showHomeCardTab(v) { showHomeCardTab = v; },
  get renderHomeCardsList() { return renderHomeCardsList; }, set renderHomeCardsList(v) { renderHomeCardsList = v; },
  get homeCardsGuard() { return homeCardsGuard; }, set homeCardsGuard(v) { homeCardsGuard = v; },
  get homeCardsSaved() { return homeCardsSaved; }, set homeCardsSaved(v) { homeCardsSaved = v; },
  get moveHomeCard() { return moveHomeCard; }, set moveHomeCard(v) { moveHomeCard = v; },
  get setHomeCardField() { return setHomeCardField; }, set setHomeCardField(v) { setHomeCardField = v; },
  get setHomeCardSize() { return setHomeCardSize; }, set setHomeCardSize(v) { setHomeCardSize = v; },
  get setHomeCardFont() { return setHomeCardFont; }, set setHomeCardFont(v) { setHomeCardFont = v; },
  get setHomeCardFontSize() { return setHomeCardFontSize; }, set setHomeCardFontSize(v) { setHomeCardFontSize = v; },
  get setHomeCardColor() { return setHomeCardColor; }, set setHomeCardColor(v) { setHomeCardColor = v; },
  get resetHomeCard() { return resetHomeCard; }, set resetHomeCard(v) { resetHomeCard = v; },
  get resetHomeCards() { return resetHomeCards; }, set resetHomeCards(v) { resetHomeCards = v; },
  get openHomeCardsModal() { return openHomeCardsModal; }, set openHomeCardsModal(v) { openHomeCardsModal = v; },
  get closeHomeCardsModal() { return closeHomeCardsModal; }, set closeHomeCardsModal(v) { closeHomeCardsModal = v; },
  get openHomeTile() { return openHomeTile; }, set openHomeTile(v) { openHomeTile = v; },
  get openHomeScreen() { return openHomeScreen; }, set openHomeScreen(v) { openHomeScreen = v; },
  get backToHome() { return backToHome; }, set backToHome(v) { backToHome = v; },
  get navigateTo() { return navigateTo; }, set navigateTo(v) { navigateTo = v; },
  get goBackFromSettings() { return goBackFromSettings; }, set goBackFromSettings(v) { goBackFromSettings = v; },
  get logoutToLogin() { return logoutToLogin; }, set logoutToLogin(v) { logoutToLogin = v; },
  get closeWindowOrTab() { return closeWindowOrTab; }, set closeWindowOrTab(v) { closeWindowOrTab = v; },
  get exitProgram() { return exitProgram; }, set exitProgram(v) { exitProgram = v; },
  get openCustomColorsModal() { return openCustomColorsModal; }, set openCustomColorsModal(v) { openCustomColorsModal = v; },
  get closeCustomColorsModal() { return closeCustomColorsModal; }, set closeCustomColorsModal(v) { closeCustomColorsModal = v; },
  get openUsersModal() { return openUsersModal; }, set openUsersModal(v) { openUsersModal = v; },
  get closeUsersModal() { return closeUsersModal; }, set closeUsersModal(v) { closeUsersModal = v; },
  get saveNewUser() { return saveNewUser; }, set saveNewUser(v) { saveNewUser = v; },
  get renderUsersTable() { return renderUsersTable; }, set renderUsersTable(v) { renderUsersTable = v; },
  get openEditUserModal() { return openEditUserModal; }, set openEditUserModal(v) { openEditUserModal = v; },
  get closeEditUserModal() { return closeEditUserModal; }, set closeEditUserModal(v) { closeEditUserModal = v; },
  get saveEditedUser() { return saveEditedUser; }, set saveEditedUser(v) { saveEditedUser = v; },
  get deleteUserAccount() { return deleteUserAccount; }, set deleteUserAccount(v) { deleteUserAccount = v; },
  get hexToRgba() { return hexToRgba; }, set hexToRgba(v) { hexToRgba = v; },
  get applyPerTableColors() { return applyPerTableColors; }, set applyPerTableColors(v) { applyPerTableColors = v; },
  get renderTableColorPickers() { return renderTableColorPickers; }, set renderTableColorPickers(v) { renderTableColorPickers = v; },
  get applyCustomColorsDOM() { return applyCustomColorsDOM; }, set applyCustomColorsDOM(v) { applyCustomColorsDOM = v; },
  get updateUserCustomColor() { return updateUserCustomColor; }, set updateUserCustomColor(v) { updateUserCustomColor = v; },
  get changeFontFamily() { return changeFontFamily; }, set changeFontFamily(v) { changeFontFamily = v; },
  get saveBranding() { return saveBranding; }, set saveBranding(v) { saveBranding = v; },
  get applyBranding() { return applyBranding; }, set applyBranding(v) { applyBranding = v; },
  get normalizeTopLayout() { return normalizeTopLayout; }, set normalizeTopLayout(v) { normalizeTopLayout = v; },
  get getTopLayout() { return getTopLayout; }, set getTopLayout(v) { getTopLayout = v; },
  get applyTopLayoutTo() { return applyTopLayoutTo; }, set applyTopLayoutTo(v) { applyTopLayoutTo = v; },
  get applyTopLayout() { return applyTopLayout; }, set applyTopLayout(v) { applyTopLayout = v; },
  get applyTopOrder() { return applyTopOrder; }, set applyTopOrder(v) { applyTopOrder = v; },
  get refreshTopOrderBtn() { return refreshTopOrderBtn; }, set refreshTopOrderBtn(v) { refreshTopOrderBtn = v; },
  get positionTopHandles() { return positionTopHandles; }, set positionTopHandles(v) { positionTopHandles = v; },
  get renderTopOrderPreview() { return renderTopOrderPreview; }, set renderTopOrderPreview(v) { renderTopOrderPreview = v; },
  get startTopFreeDrag() { return startTopFreeDrag; }, set startTopFreeDrag(v) { startTopFreeDrag = v; },
  get openTopOrderModal() { return openTopOrderModal; }, set openTopOrderModal(v) { openTopOrderModal = v; },
  get closeTopOrderModal() { return closeTopOrderModal; }, set closeTopOrderModal(v) { closeTopOrderModal = v; },
  get resetTopOrderPreview() { return resetTopOrderPreview; }, set resetTopOrderPreview(v) { resetTopOrderPreview = v; },
  get saveTopOrder() { return saveTopOrder; }, set saveTopOrder(v) { saveTopOrder = v; },
  get changeBrandingText() { return changeBrandingText; }, set changeBrandingText(v) { changeBrandingText = v; },
  get refreshMoneyDisplays() { return refreshMoneyDisplays; }, set refreshMoneyDisplays(v) { refreshMoneyDisplays = v; },
  get changeDecimalPlaces() { return changeDecimalPlaces; }, set changeDecimalPlaces(v) { changeDecimalPlaces = v; },
  get resetUserCustomColors() { return resetUserCustomColors; }, set resetUserCustomColors(v) { resetUserCustomColors = v; },
  get getUnitScalePct() { return getUnitScalePct; }, set getUnitScalePct(v) { getUnitScalePct = v; },
  get applyUnitScales() { return applyUnitScales; }, set applyUnitScales(v) { applyUnitScales = v; },
  get renderUnitScaleControls() { return renderUnitScaleControls; }, set renderUnitScaleControls(v) { renderUnitScaleControls = v; },
  get setUnitScale() { return setUnitScale; }, set setUnitScale(v) { setUnitScale = v; },
  get openUnitScaleModal() { return openUnitScaleModal; }, set openUnitScaleModal(v) { openUnitScaleModal = v; },
  get closeUnitScaleModal() { return closeUnitScaleModal; }, set closeUnitScaleModal(v) { closeUnitScaleModal = v; },
  get resetUnitScales() { return resetUnitScales; }, set resetUnitScales(v) { resetUnitScales = v; },
  get applySidebarSize() { return applySidebarSize; }, set applySidebarSize(v) { applySidebarSize = v; },
  get changeSidebarSize() { return changeSidebarSize; }, set changeSidebarSize(v) { changeSidebarSize = v; },
  get applyUserPreferences() { return applyUserPreferences; }, set applyUserPreferences(v) { applyUserPreferences = v; },
  get changeAnimatedBg() { return changeAnimatedBg; }, set changeAnimatedBg(v) { changeAnimatedBg = v; },
  get handleDeviceBgUpload() { return handleDeviceBgUpload; }, set handleDeviceBgUpload(v) { handleDeviceBgUpload = v; },
  get bgOpacityValue() { return bgOpacityValue; }, set bgOpacityValue(v) { bgOpacityValue = v; },
  get applyBgOpacity() { return applyBgOpacity; }, set applyBgOpacity(v) { applyBgOpacity = v; },
  get changeBgOpacity() { return changeBgOpacity; }, set changeBgOpacity(v) { changeBgOpacity = v; },
  get toastStyleSettings() { return toastStyleSettings; }, set toastStyleSettings(v) { toastStyleSettings = v; },
  get applyToastStyle() { return applyToastStyle; }, set applyToastStyle(v) { applyToastStyle = v; },
  get fillToastForm() { return fillToastForm; }, set fillToastForm(v) { fillToastForm = v; },
  get readToastForm() { return readToastForm; }, set readToastForm(v) { readToastForm = v; },
  get openToastSettingsModal() { return openToastSettingsModal; }, set openToastSettingsModal(v) { openToastSettingsModal = v; },
  get closeToastSettingsModal() { return closeToastSettingsModal; }, set closeToastSettingsModal(v) { closeToastSettingsModal = v; },
  get previewToastSettings() { return previewToastSettings; }, set previewToastSettings(v) { previewToastSettings = v; },
  get saveToastSettings() { return saveToastSettings; }, set saveToastSettings(v) { saveToastSettings = v; },
  get resetToastSettings() { return resetToastSettings; }, set resetToastSettings(v) { resetToastSettings = v; },
  get clearDeviceBackground() { return clearDeviceBackground; }, set clearDeviceBackground(v) { clearDeviceBackground = v; },
  get renderThemePresetGrid() { return renderThemePresetGrid; }, set renderThemePresetGrid(v) { renderThemePresetGrid = v; },
  get applyThemePreset() { return applyThemePreset; }, set applyThemePreset(v) { applyThemePreset = v; },
  get changeThemePreset() { return changeThemePreset; }, set changeThemePreset(v) { changeThemePreset = v; },
  get changeTheme() { return changeTheme; }, set changeTheme(v) { changeTheme = v; },
  get changeLanguage() { return changeLanguage; }, set changeLanguage(v) { changeLanguage = v; },
  get t() { return t; }, set t(v) { t = v; },
  get applyLanguageDOM() { return applyLanguageDOM; }, set applyLanguageDOM(v) { applyLanguageDOM = v; },
  get hideAllSupplierSuggestions() { return hideAllSupplierSuggestions; }, set hideAllSupplierSuggestions(v) { hideAllSupplierSuggestions = v; },
  get showSupplierSuggestions() { return showSupplierSuggestions; }, set showSupplierSuggestions(v) { showSupplierSuggestions = v; },
  get selectSupplierSuggestion() { return selectSupplierSuggestion; }, set selectSupplierSuggestion(v) { selectSupplierSuggestion = v; },
  get onSupplierFieldInput() { return onSupplierFieldInput; }, set onSupplierFieldInput(v) { onSupplierFieldInput = v; },
  get getNextSerialItemNo() { return getNextSerialItemNo; }, set getNextSerialItemNo(v) { getNextSerialItemNo = v; },
  get getUnitLabel() { return getUnitLabel; }, set getUnitLabel(v) { getUnitLabel = v; },
  get derivedPrice() { return derivedPrice; }, set derivedPrice(v) { derivedPrice = v; },
  get getUnitCostFromRecord() { return getUnitCostFromRecord; }, set getUnitCostFromRecord(v) { getUnitCostFromRecord = v; },
  get getUnitSellFromRecord() { return getUnitSellFromRecord; }, set getUnitSellFromRecord(v) { getUnitSellFromRecord = v; },
  get isDerivedPrice() { return isDerivedPrice; }, set isDerivedPrice(v) { isDerivedPrice = v; },
  get normUnitText() { return normUnitText; }, set normUnitText(v) { normUnitText = v; },
  get unitMatchesQuery() { return unitMatchesQuery; }, set unitMatchesQuery(v) { unitMatchesQuery = v; },
  get normalizeCustomUnits() { return normalizeCustomUnits; }, set normalizeCustomUnits(v) { normalizeCustomUnits = v; },
  get syncCustomUnitsIntoCatalog() { return syncCustomUnitsIntoCatalog; }, set syncCustomUnitsIntoCatalog(v) { syncCustomUnitsIntoCatalog = v; },
  get addCustomUnit() { return addCustomUnit; }, set addCustomUnit(v) { addCustomUnit = v; },
  get openAddUnitModal() { return openAddUnitModal; }, set openAddUnitModal(v) { openAddUnitModal = v; },
  get closeAddUnitModal() { return closeAddUnitModal; }, set closeAddUnitModal(v) { closeAddUnitModal = v; },
  get onAddUnitKey() { return onAddUnitKey; }, set onAddUnitKey(v) { onAddUnitKey = v; },
  get confirmAddUnit() { return confirmAddUnit; }, set confirmAddUnit(v) { confirmAddUnit = v; },
  get openUnitPicker() { return openUnitPicker; }, set openUnitPicker(v) { openUnitPicker = v; },
  get closeUnitPicker() { return closeUnitPicker; }, set closeUnitPicker(v) { closeUnitPicker = v; },
  get renderUnitPickerList() { return renderUnitPickerList; }, set renderUnitPickerList(v) { renderUnitPickerList = v; },
  get getRecentUnits() { return getRecentUnits; }, set getRecentUnits(v) { getRecentUnits = v; },
  get rememberRecentUnit() { return rememberRecentUnit; }, set rememberRecentUnit(v) { rememberRecentUnit = v; },
  get toggleUnitPickerAll() { return toggleUnitPickerAll; }, set toggleUnitPickerAll(v) { toggleUnitPickerAll = v; },
  get pickUnitFromPicker() { return pickUnitFromPicker; }, set pickUnitFromPicker(v) { pickUnitFromPicker = v; },
  get onUnitPickerKey() { return onUnitPickerKey; }, set onUnitPickerKey(v) { onUnitPickerKey = v; },
  get clearUnitFromPicker() { return clearUnitFromPicker; }, set clearUnitFromPicker(v) { clearUnitFromPicker = v; },
  get syncEntryRowsVisibility() { return syncEntryRowsVisibility; }, set syncEntryRowsVisibility(v) { syncEntryRowsVisibility = v; },
  get addEntryUnitRow() { return addEntryUnitRow; }, set addEntryUnitRow(v) { addEntryUnitRow = v; },
  get removeSelectedEntryUnits() { return removeSelectedEntryUnits; }, set removeSelectedEntryUnits(v) { removeSelectedEntryUnits = v; },
  get onEntryQtyKey() { return onEntryQtyKey; }, set onEntryQtyKey(v) { onEntryQtyKey = v; },
  get eIn() { return eIn; }, set eIn(v) { eIn = v; },
  get updateEntryRowLabels() { return updateEntryRowLabels; }, set updateEntryRowLabels(v) { updateEntryRowLabels = v; },
  get r28AllBarcodes() { return r28AllBarcodes; }, set r28AllBarcodes(v) { r28AllBarcodes = v; },
  get r28GenBarcode() { return r28GenBarcode; }, set r28GenBarcode(v) { r28GenBarcode = v; },
  get r28IsGenFormat() { return r28IsGenFormat; }, set r28IsGenFormat(v) { r28IsGenFormat = v; },
  get r28AttachGenBox() { return r28AttachGenBox; }, set r28AttachGenBox(v) { r28AttachGenBox = v; },
  get r28InitGenBoxes() { return r28InitGenBoxes; }, set r28InitGenBoxes(v) { r28InitGenBoxes = v; },
  get r33LayoutEntryRows() { return r33LayoutEntryRows; }, set r33LayoutEntryRows(v) { r33LayoutEntryRows = v; },
  get addEntryExtraBarcode() { return addEntryExtraBarcode; }, set addEntryExtraBarcode(v) { addEntryExtraBarcode = v; },
  get getEntryRowBarcodes() { return getEntryRowBarcodes; }, set getEntryRowBarcodes(v) { getEntryRowBarcodes = v; },
  get setEntryRowBarcodes() { return setEntryRowBarcodes; }, set setEntryRowBarcodes(v) { setEntryRowBarcodes = v; },
  get clearEntryRow() { return clearEntryRow; }, set clearEntryRow(v) { clearEntryRow = v; },
  get currentEntryItemNo() { return currentEntryItemNo; }, set currentEntryItemNo(v) { currentEntryItemNo = v; },
  get entryExistingPiece() { return entryExistingPiece; }, set entryExistingPiece(v) { entryExistingPiece = v; },
  get fillEntryAutoPrice() { return fillEntryAutoPrice; }, set fillEntryAutoPrice(v) { fillEntryAutoPrice = v; },
  get setEntryRowUnit() { return setEntryRowUnit; }, set setEntryRowUnit(v) { setEntryRowUnit = v; },
  get openEntryUnitPicker() { return openEntryUnitPicker; }, set openEntryUnitPicker(v) { openEntryUnitPicker = v; },
  get onEntryUnitKey() { return onEntryUnitKey; }, set onEntryUnitKey(v) { onEntryUnitKey = v; },
  get entryMarginLocked() { return entryMarginLocked; }, set entryMarginLocked(v) { entryMarginLocked = v; },
  get entryMarginRaw() { return entryMarginRaw; }, set entryMarginRaw(v) { entryMarginRaw = v; },
  get applyEntryMarginLockUI() { return applyEntryMarginLockUI; }, set applyEntryMarginLockUI(v) { applyEntryMarginLockUI = v; },
  get setEntryMarginState() { return setEntryMarginState; }, set setEntryMarginState(v) { setEntryMarginState = v; },
  get onEntryMarginLockToggle() { return onEntryMarginLockToggle; }, set onEntryMarginLockToggle(v) { onEntryMarginLockToggle = v; },
  get entryRowFactor() { return entryRowFactor; }, set entryRowFactor(v) { entryRowFactor = v; },
  get syncEntryPricing() { return syncEntryPricing; }, set syncEntryPricing(v) { syncEntryPricing = v; },
  get applyAutoSell() { return applyAutoSell; }, set applyAutoSell(v) { applyAutoSell = v; },
  get onEntryCostInput() { return onEntryCostInput; }, set onEntryCostInput(v) { onEntryCostInput = v; },
  get onEntrySellInput() { return onEntrySellInput; }, set onEntrySellInput(v) { onEntrySellInput = v; },
  get onEntryFactorInput() { return onEntryFactorInput; }, set onEntryFactorInput(v) { onEntryFactorInput = v; },
  get onEntryMarginInput() { return onEntryMarginInput; }, set onEntryMarginInput(v) { onEntryMarginInput = v; },
  get initEntryScreenListeners() { return initEntryScreenListeners; }, set initEntryScreenListeners(v) { initEntryScreenListeners = v; },
  get prepareEntryScreen() { return prepareEntryScreen; }, set prepareEntryScreen(v) { prepareEntryScreen = v; },
  get clearEntryUnitRows() { return clearEntryUnitRows; }, set clearEntryUnitRows(v) { clearEntryUnitRows = v; },
  get supKey() { return supKey; }, set supKey(v) { supKey = v; },
  get getGroupSuppliers() { return getGroupSuppliers; }, set getGroupSuppliers(v) { getGroupSuppliers = v; },
  get upsertSupCost() { return upsertSupCost; }, set upsertSupCost(v) { upsertSupCost = v; },
  get openSupplierChooser() { return openSupplierChooser; }, set openSupplierChooser(v) { openSupplierChooser = v; },
  get closeSupplierChooser() { return closeSupplierChooser; }, set closeSupplierChooser(v) { closeSupplierChooser = v; },
  get applyChosenSupplier() { return applyChosenSupplier; }, set applyChosenSupplier(v) { applyChosenSupplier = v; },
  get newSupplierForItem() { return newSupplierForItem; }, set newSupplierForItem(v) { newSupplierForItem = v; },
  get fillEntryFromItemNo() { return fillEntryFromItemNo; }, set fillEntryFromItemNo(v) { fillEntryFromItemNo = v; },
  get onEntryBarcodeSearch() { return onEntryBarcodeSearch; }, set onEntryBarcodeSearch(v) { onEntryBarcodeSearch = v; },
  get onEntryItemNoInput() { return onEntryItemNoInput; }, set onEntryItemNoInput(v) { onEntryItemNoInput = v; },
  get clearEntryForm() { return clearEntryForm; }, set clearEntryForm(v) { clearEntryForm = v; },
  get findBarcodeConflict() { return findBarcodeConflict; }, set findBarcodeConflict(v) { findBarcodeConflict = v; },
  get collectEntryDraft() { return collectEntryDraft; }, set collectEntryDraft(v) { collectEntryDraft = v; },
  get commitEntryDraft() { return commitEntryDraft; }, set commitEntryDraft(v) { commitEntryDraft = v; },
  get saveNewItem() { return saveNewItem; }, set saveNewItem(v) { saveNewItem = v; },
  get hideSaleStockAlert() { return hideSaleStockAlert; }, set hideSaleStockAlert(v) { hideSaleStockAlert = v; },
  get showSaleStockAlert() { return showSaleStockAlert; }, set showSaleStockAlert(v) { showSaleStockAlert = v; },
  get resetSaleHeaderCells() { return resetSaleHeaderCells; }, set resetSaleHeaderCells(v) { resetSaleHeaderCells = v; },
  get fitSaleTotalCell() { return fitSaleTotalCell; }, set fitSaleTotalCell(v) { fitSaleTotalCell = v; },
  get saleStockTableHtml() { return saleStockTableHtml; }, set saleStockTableHtml(v) { saleStockTableHtml = v; },
  get clearSaleScreen() { return clearSaleScreen; }, set clearSaleScreen(v) { clearSaleScreen = v; },
  get getGroupStockSummary() { return getGroupStockSummary; }, set getGroupStockSummary(v) { getGroupStockSummary = v; },
  get r4() { return r4; }, set r4(v) { r4 = v; },
  get getGroupState() { return getGroupState; }, set getGroupState(v) { getGroupState = v; },
  get openIntoNext() { return openIntoNext; }, set openIntoNext(v) { openIntoNext = v; },
  get simulateSale() { return simulateSale; }, set simulateSale(v) { simulateSale = v; },
  get maxSellable() { return maxSellable; }, set maxSellable(v) { maxSellable = v; },
  get conversionText() { return conversionText; }, set conversionText(v) { conversionText = v; },
  get getRemainingStateAfterCart() { return getRemainingStateAfterCart; }, set getRemainingStateAfterCart(v) { getRemainingStateAfterCart = v; },
  get getEffectiveAvailableForSale() { return getEffectiveAvailableForSale; }, set getEffectiveAvailableForSale(v) { getEffectiveAvailableForSale = v; },
  get getSaleEffectiveRecord() { return getSaleEffectiveRecord; }, set getSaleEffectiveRecord(v) { getSaleEffectiveRecord = v; },
  get closeSaleUnitDropdown() { return closeSaleUnitDropdown; }, set closeSaleUnitDropdown(v) { closeSaleUnitDropdown = v; },
  get openSaleUnitDropdown() { return openSaleUnitDropdown; }, set openSaleUnitDropdown(v) { openSaleUnitDropdown = v; },
  get toggleSaleUnitDropdown() { return toggleSaleUnitDropdown; }, set toggleSaleUnitDropdown(v) { toggleSaleUnitDropdown = v; },
  get toggleCartLineUnitDropdown() { return toggleCartLineUnitDropdown; }, set toggleCartLineUnitDropdown(v) { toggleCartLineUnitDropdown = v; },
  get chooseSaleUnit() { return chooseSaleUnit; }, set chooseSaleUnit(v) { chooseSaleUnit = v; },
  get onSaleUnitBtnKey() { return onSaleUnitBtnKey; }, set onSaleUnitBtnKey(v) { onSaleUnitBtnKey = v; },
  get onSaleUnitOptionKey() { return onSaleUnitOptionKey; }, set onSaleUnitOptionKey(v) { onSaleUnitOptionKey = v; },
  get lookupItemForSale() { return lookupItemForSale; }, set lookupItemForSale(v) { lookupItemForSale = v; },
  get calculateSaleTotal() { return calculateSaleTotal; }, set calculateSaleTotal(v) { calculateSaleTotal = v; },
  get addItemToCurrentInvoice() { return addItemToCurrentInvoice; }, set addItemToCurrentInvoice(v) { addItemToCurrentInvoice = v; },
  get removeLineFromCurrentInvoice() { return removeLineFromCurrentInvoice; }, set removeLineFromCurrentInvoice(v) { removeLineFromCurrentInvoice = v; },
  get renderCurrentInvoiceTable() { return renderCurrentInvoiceTable; }, set renderCurrentInvoiceTable(v) { renderCurrentInvoiceTable = v; },
  get updateNextInvoiceBadge() { return updateNextInvoiceBadge; }, set updateNextInvoiceBadge(v) { updateNextInvoiceBadge = v; },
  get counterResetBlocked() { return counterResetBlocked; }, set counterResetBlocked(v) { counterResetBlocked = v; },
  get counterResetDuplicateWarning() { return counterResetDuplicateWarning; }, set counterResetDuplicateWarning(v) { counterResetDuplicateWarning = v; },
  get resetInvoiceCounter() { return resetInvoiceCounter; }, set resetInvoiceCounter(v) { resetInvoiceCounter = v; },
  get deductFromGroupWithUnpacking() { return deductFromGroupWithUnpacking; }, set deductFromGroupWithUnpacking(v) { deductFromGroupWithUnpacking = v; },
  get validateInvoiceStock() { return validateInvoiceStock; }, set validateInvoiceStock(v) { validateInvoiceStock = v; },
  get saveCompleteInvoice() { return saveCompleteInvoice; }, set saveCompleteInvoice(v) { saveCompleteInvoice = v; },
  get validInvoiceLogo() { return validInvoiceLogo; }, set validInvoiceLogo(v) { validInvoiceLogo = v; },
  get invoiceLogoWidth() { return invoiceLogoWidth; }, set invoiceLogoWidth(v) { invoiceLogoWidth = v; },
  get clampNum() { return clampNum; }, set clampNum(v) { clampNum = v; },
  get normalizeInvoiceTypeDesign() { return normalizeInvoiceTypeDesign; }, set normalizeInvoiceTypeDesign(v) { normalizeInvoiceTypeDesign = v; },
  get normalizeInvoiceDesign() { return normalizeInvoiceDesign; }, set normalizeInvoiceDesign(v) { normalizeInvoiceDesign = v; },
  get getInvoiceTypeDesign() { return getInvoiceTypeDesign; }, set getInvoiceTypeDesign(v) { getInvoiceTypeDesign = v; },
  get getInvoiceDesign() { return getInvoiceDesign; }, set getInvoiceDesign(v) { getInvoiceDesign = v; },
  get invoiceFontStack() { return invoiceFontStack; }, set invoiceFontStack(v) { invoiceFontStack = v; },
  get invoiceBorderCss() { return invoiceBorderCss; }, set invoiceBorderCss(v) { invoiceBorderCss = v; },
  get invoiceTableGapMm() { return invoiceTableGapMm; }, set invoiceTableGapMm(v) { invoiceTableGapMm = v; },
  get invoiceA4Style() { return invoiceA4Style; }, set invoiceA4Style(v) { invoiceA4Style = v; },
  get invoiceThermalFontSize() { return invoiceThermalFontSize; }, set invoiceThermalFontSize(v) { invoiceThermalFontSize = v; },
  get invoiceWatermarkHtml() { return invoiceWatermarkHtml; }, set invoiceWatermarkHtml(v) { invoiceWatermarkHtml = v; },
  get wrapInvoiceWatermark() { return wrapInvoiceWatermark; }, set wrapInvoiceWatermark(v) { wrapInvoiceWatermark = v; },
  get invoiceLogoImgHtml() { return invoiceLogoImgHtml; }, set invoiceLogoImgHtml(v) { invoiceLogoImgHtml = v; },
  get invoiceHeadingHtml() { return invoiceHeadingHtml; }, set invoiceHeadingHtml(v) { invoiceHeadingHtml = v; },
  get invoiceThermalHeaderHtml() { return invoiceThermalHeaderHtml; }, set invoiceThermalHeaderHtml(v) { invoiceThermalHeaderHtml = v; },
  get invoiceThermalStyle() { return invoiceThermalStyle; }, set invoiceThermalStyle(v) { invoiceThermalStyle = v; },
  get invoicePageMarginsCss() { return invoicePageMarginsCss; }, set invoicePageMarginsCss(v) { invoicePageMarginsCss = v; },
  get onInvoiceFontSizeInput() { return onInvoiceFontSizeInput; }, set onInvoiceFontSizeInput(v) { onInvoiceFontSizeInput = v; },
  get onInvoiceTableGapInput() { return onInvoiceTableGapInput; }, set onInvoiceTableGapInput(v) { onInvoiceTableGapInput = v; },
  get readInvoiceDesignSharedForm() { return readInvoiceDesignSharedForm; }, set readInvoiceDesignSharedForm(v) { readInvoiceDesignSharedForm = v; },
  get readInvoiceDesignTypeForm() { return readInvoiceDesignTypeForm; }, set readInvoiceDesignTypeForm(v) { readInvoiceDesignTypeForm = v; },
  get fillInvoiceDesignSharedForm() { return fillInvoiceDesignSharedForm; }, set fillInvoiceDesignSharedForm(v) { fillInvoiceDesignSharedForm = v; },
  get fillInvoiceDesignTypeForm() { return fillInvoiceDesignTypeForm; }, set fillInvoiceDesignTypeForm(v) { fillInvoiceDesignTypeForm = v; },
  get updateInvoiceDesignSharedPreview() { return updateInvoiceDesignSharedPreview; }, set updateInvoiceDesignSharedPreview(v) { updateInvoiceDesignSharedPreview = v; },
  get updateInvoiceDesignPreview() { return updateInvoiceDesignPreview; }, set updateInvoiceDesignPreview(v) { updateInvoiceDesignPreview = v; },
  get removeInvoiceLogo() { return removeInvoiceLogo; }, set removeInvoiceLogo(v) { removeInvoiceLogo = v; },
  get removeInvoiceWatermarkImage() { return removeInvoiceWatermarkImage; }, set removeInvoiceWatermarkImage(v) { removeInvoiceWatermarkImage = v; },
  get processInvoiceDesignImage() { return processInvoiceDesignImage; }, set processInvoiceDesignImage(v) { processInvoiceDesignImage = v; },
  get onInvoiceLogoSelected() { return onInvoiceLogoSelected; }, set onInvoiceLogoSelected(v) { onInvoiceLogoSelected = v; },
  get onInvoiceWatermarkSelected() { return onInvoiceWatermarkSelected; }, set onInvoiceWatermarkSelected(v) { onInvoiceWatermarkSelected = v; },
  get applyInvoiceMarginPreset() { return applyInvoiceMarginPreset; }, set applyInvoiceMarginPreset(v) { applyInvoiceMarginPreset = v; },
  get persistInvoiceDesign() { return persistInvoiceDesign; }, set persistInvoiceDesign(v) { persistInvoiceDesign = v; },
  get openInvoiceDesignModal() { return openInvoiceDesignModal; }, set openInvoiceDesignModal(v) { openInvoiceDesignModal = v; },
  get closeInvoiceDesignModal() { return closeInvoiceDesignModal; }, set closeInvoiceDesignModal(v) { closeInvoiceDesignModal = v; },
  get saveInvoiceDesign() { return saveInvoiceDesign; }, set saveInvoiceDesign(v) { saveInvoiceDesign = v; },
  get openInvoiceDesignTypeModal() { return openInvoiceDesignTypeModal; }, set openInvoiceDesignTypeModal(v) { openInvoiceDesignTypeModal = v; },
  get closeInvoiceDesignTypeModal() { return closeInvoiceDesignTypeModal; }, set closeInvoiceDesignTypeModal(v) { closeInvoiceDesignTypeModal = v; },
  get resetInvoiceDesignTypeForm() { return resetInvoiceDesignTypeForm; }, set resetInvoiceDesignTypeForm(v) { resetInvoiceDesignTypeForm = v; },
  get saveInvoiceDesignType() { return saveInvoiceDesignType; }, set saveInvoiceDesignType(v) { saveInvoiceDesignType = v; },
  get setPrintPreviewMode() { return setPrintPreviewMode; }, set setPrintPreviewMode(v) { setPrintPreviewMode = v; },
  get openPrintChoiceModal() { return openPrintChoiceModal; }, set openPrintChoiceModal(v) { openPrintChoiceModal = v; },
  get closePrintChoiceModal() { return closePrintChoiceModal; }, set closePrintChoiceModal(v) { closePrintChoiceModal = v; },
  get _injectDynamicPageRule() { return _injectDynamicPageRule; }, set _injectDynamicPageRule(v) { _injectDynamicPageRule = v; },
  get multiPrintSummaryRows() { return multiPrintSummaryRows; }, set multiPrintSummaryRows(v) { multiPrintSummaryRows = v; },
  get multiPrintSummaryPart() { return multiPrintSummaryPart; }, set multiPrintSummaryPart(v) { multiPrintSummaryPart = v; },
  get appendMultiPrintSummary() { return appendMultiPrintSummary; }, set appendMultiPrintSummary(v) { appendMultiPrintSummary = v; },
  get joinMultiA4Docs() { return joinMultiA4Docs; }, set joinMultiA4Docs(v) { joinMultiA4Docs = v; },
  get printDocsStacked() { return printDocsStacked; }, set printDocsStacked(v) { printDocsStacked = v; },
  get layoutMultiA4Docs() { return layoutMultiA4Docs; }, set layoutMultiA4Docs(v) { layoutMultiA4Docs = v; },
  get printedByFooterHtml() { return printedByFooterHtml; }, set printedByFooterHtml(v) { printedByFooterHtml = v; },
  get executeChosenPrint() { return executeChosenPrint; }, set executeChosenPrint(v) { executeChosenPrint = v; },
  get triggerSinglePrint() { return triggerSinglePrint; }, set triggerSinglePrint(v) { triggerSinglePrint = v; },
  get printLastSavedInvoice() { return printLastSavedInvoice; }, set printLastSavedInvoice(v) { printLastSavedInvoice = v; },
  get printInvoiceByNo() { return printInvoiceByNo; }, set printInvoiceByNo(v) { printInvoiceByNo = v; },
  get buildSalesInvoicePrint() { return buildSalesInvoicePrint; }, set buildSalesInvoicePrint(v) { buildSalesInvoicePrint = v; },
  get openSalesLogModal() { return openSalesLogModal; }, set openSalesLogModal(v) { openSalesLogModal = v; },
  get closeSalesLogModal() { return closeSalesLogModal; }, set closeSalesLogModal(v) { closeSalesLogModal = v; },
  get renderSalesLogModal() { return renderSalesLogModal; }, set renderSalesLogModal(v) { renderSalesLogModal = v; },
  get openInvoiceDetails() { return openInvoiceDetails; }, set openInvoiceDetails(v) { openInvoiceDetails = v; },
  get closeInvoiceDetailsModal() { return closeInvoiceDetailsModal; }, set closeInvoiceDetailsModal(v) { closeInvoiceDetailsModal = v; },
  get deleteSavedInvoice() { return deleteSavedInvoice; }, set deleteSavedInvoice(v) { deleteSavedInvoice = v; },
  get resetQueryDisplayCells() { return resetQueryDisplayCells; }, set resetQueryDisplayCells(v) { resetQueryDisplayCells = v; },
  get getItemSuppliersSummary() { return getItemSuppliersSummary; }, set getItemSuppliersSummary(v) { getItemSuppliersSummary = v; },
  get queryInventory() { return queryInventory; }, set queryInventory(v) { queryInventory = v; },
  get renderFoundQueryDetails() { return renderFoundQueryDetails; }, set renderFoundQueryDetails(v) { renderFoundQueryDetails = v; },
  get clearQueryFields() { return clearQueryFields; }, set clearQueryFields(v) { clearQueryFields = v; },
  get groupRecordsMap() { return groupRecordsMap; }, set groupRecordsMap(v) { groupRecordsMap = v; },
  get updateStorageTotalsImmediate() { return updateStorageTotalsImmediate; }, set updateStorageTotalsImmediate(v) { updateStorageTotalsImmediate = v; },
  get getMergedItemsList() { return getMergedItemsList; }, set getMergedItemsList(v) { getMergedItemsList = v; },
  get priceCellHtml() { return priceCellHtml; }, set priceCellHtml(v) { priceCellHtml = v; },
  get unitMarginText() { return unitMarginText; }, set unitMarginText(v) { unitMarginText = v; },
  get barcodeCellHtml() { return barcodeCellHtml; }, set barcodeCellHtml(v) { barcodeCellHtml = v; },
  get toggleBarcodePop() { return toggleBarcodePop; }, set toggleBarcodePop(v) { toggleBarcodePop = v; },
  get buildStorageRowHtml() { return buildStorageRowHtml; }, set buildStorageRowHtml(v) { buildStorageRowHtml = v; },
  get renderStorageTable() { return renderStorageTable; }, set renderStorageTable(v) { renderStorageTable = v; },
  get openLowStockModal() { return openLowStockModal; }, set openLowStockModal(v) { openLowStockModal = v; },
  get closeLowStockModal() { return closeLowStockModal; }, set closeLowStockModal(v) { closeLowStockModal = v; },
  get renderLowStockTable() { return renderLowStockTable; }, set renderLowStockTable(v) { renderLowStockTable = v; },
  get syncEditRowsFromDom() { return syncEditRowsFromDom; }, set syncEditRowsFromDom(v) { syncEditRowsFromDom = v; },
  get addEditExtraBarcode() { return addEditExtraBarcode; }, set addEditExtraBarcode(v) { addEditExtraBarcode = v; },
  get renderEditRows() { return renderEditRows; }, set renderEditRows(v) { renderEditRows = v; },
  get editMarginLocked() { return editMarginLocked; }, set editMarginLocked(v) { editMarginLocked = v; },
  get applyEditMarginLockUI() { return applyEditMarginLockUI; }, set applyEditMarginLockUI(v) { applyEditMarginLockUI = v; },
  get onEditMarginLockToggle() { return onEditMarginLockToggle; }, set onEditMarginLockToggle(v) { onEditMarginLockToggle = v; },
  get initEditMargin() { return initEditMargin; }, set initEditMargin(v) { initEditMargin = v; },
  get editRowFactor() { return editRowFactor; }, set editRowFactor(v) { editRowFactor = v; },
  get syncEditPricing() { return syncEditPricing; }, set syncEditPricing(v) { syncEditPricing = v; },
  get onEditRowPriceInput() { return onEditRowPriceInput; }, set onEditRowPriceInput(v) { onEditRowPriceInput = v; },
  get onEditMarginInput() { return onEditMarginInput; }, set onEditMarginInput(v) { onEditMarginInput = v; },
  get editRemoveSelected() { return editRemoveSelected; }, set editRemoveSelected(v) { editRemoveSelected = v; },
  get editAddUnitRow() { return editAddUnitRow; }, set editAddUnitRow(v) { editAddUnitRow = v; },
  get editRemoveRow() { return editRemoveRow; }, set editRemoveRow(v) { editRemoveRow = v; },
  get openEditModal() { return openEditModal; }, set openEditModal(v) { openEditModal = v; },
  get closeEditModal() { return closeEditModal; }, set closeEditModal(v) { closeEditModal = v; },
  get saveEditedItem() { return saveEditedItem; }, set saveEditedItem(v) { saveEditedItem = v; },
  get activeDocsUsingItem() { return activeDocsUsingItem; }, set activeDocsUsingItem(v) { activeDocsUsingItem = v; },
  get deleteMergedItem() { return deleteMergedItem; }, set deleteMergedItem(v) { deleteMergedItem = v; },
  get formatNextReceiptSerial() { return formatNextReceiptSerial; }, set formatNextReceiptSerial(v) { formatNextReceiptSerial = v; },
  get resetReceiptCounter() { return resetReceiptCounter; }, set resetReceiptCounter(v) { resetReceiptCounter = v; },
  get updateReceiptPreviewBadge() { return updateReceiptPreviewBadge; }, set updateReceiptPreviewBadge(v) { updateReceiptPreviewBadge = v; },
  get getSupplierFinancials() { return getSupplierFinancials; }, set getSupplierFinancials(v) { getSupplierFinancials = v; },
  get nextSupplierCode() { return nextSupplierCode; }, set nextSupplierCode(v) { nextSupplierCode = v; },
  get openAddSupplierModal() { return openAddSupplierModal; }, set openAddSupplierModal(v) { openAddSupplierModal = v; },
  get closeAddSupplierModal() { return closeAddSupplierModal; }, set closeAddSupplierModal(v) { closeAddSupplierModal = v; },
  get addSupplierRecord() { return addSupplierRecord; }, set addSupplierRecord(v) { addSupplierRecord = v; },
  get isSuspendedStatus() { return isSuspendedStatus; }, set isSuspendedStatus(v) { isSuspendedStatus = v; },
  get supplierCodeKey() { return supplierCodeKey; }, set supplierCodeKey(v) { supplierCodeKey = v; },
  get supplierNameKey() { return supplierNameKey; }, set supplierNameKey(v) { supplierNameKey = v; },
  get triggerSuppliersImport() { return triggerSuppliersImport; }, set triggerSuppliersImport(v) { triggerSuppliersImport = v; },
  get suppliersFromRows2d() { return suppliersFromRows2d; }, set suppliersFromRows2d(v) { suppliersFromRows2d = v; },
  get importSuppliersList() { return importSuppliersList; }, set importSuppliersList(v) { importSuppliersList = v; },
  get extractPdfTextLines() { return extractPdfTextLines; }, set extractPdfTextLines(v) { extractPdfTextLines = v; },
  get handleSuppliersImportFile() { return handleSuppliersImportFile; }, set handleSuppliersImportFile(v) { handleSuppliersImportFile = v; },
  get openEditSupplierModal() { return openEditSupplierModal; }, set openEditSupplierModal(v) { openEditSupplierModal = v; },
  get closeEditSupplierModal() { return closeEditSupplierModal; }, set closeEditSupplierModal(v) { closeEditSupplierModal = v; },
  get saveSupplierEdit() { return saveSupplierEdit; }, set saveSupplierEdit(v) { saveSupplierEdit = v; },
  get deleteSuppliersUnified() { return deleteSuppliersUnified; }, set deleteSuppliersUnified(v) { deleteSuppliersUnified = v; },
  get deleteSupplierRecord() { return deleteSupplierRecord; }, set deleteSupplierRecord(v) { deleteSupplierRecord = v; },
  get renderSuppliersTable() { return renderSuppliersTable; }, set renderSuppliersTable(v) { renderSuppliersTable = v; },
  get openSelectedSupplierAccount() { return openSelectedSupplierAccount; }, set openSelectedSupplierAccount(v) { openSelectedSupplierAccount = v; },
  get openSuppliersListModal() { return openSuppliersListModal; }, set openSuppliersListModal(v) { openSuppliersListModal = v; },
  get closeSuppliersListModal() { return closeSuppliersListModal; }, set closeSuppliersListModal(v) { closeSuppliersListModal = v; },
  get renderSuppliersListModal() { return renderSuppliersListModal; }, set renderSuppliersListModal(v) { renderSuppliersListModal = v; },
  get updateSupListSelCount() { return updateSupListSelCount; }, set updateSupListSelCount(v) { updateSupListSelCount = v; },
  get toggleSupListSelAll() { return toggleSupListSelAll; }, set toggleSupListSelAll(v) { toggleSupListSelAll = v; },
  get deleteSelectedSuppliersFromList() { return deleteSelectedSuppliersFromList; }, set deleteSelectedSuppliersFromList(v) { deleteSelectedSuppliersFromList = v; },
  get deleteSuppliersByIds() { return deleteSuppliersByIds; }, set deleteSuppliersByIds(v) { deleteSuppliersByIds = v; },
  get onSupListKey() { return onSupListKey; }, set onSupListKey(v) { onSupListKey = v; },
  get pickSupplierFromList() { return pickSupplierFromList; }, set pickSupplierFromList(v) { pickSupplierFromList = v; },
  get openSupplierAccountView() { return openSupplierAccountView; }, set openSupplierAccountView(v) { openSupplierAccountView = v; },
  get closeSupplierAccountView() { return closeSupplierAccountView; }, set closeSupplierAccountView(v) { closeSupplierAccountView = v; },
  get refreshSupplierAccountView() { return refreshSupplierAccountView; }, set refreshSupplierAccountView(v) { refreshSupplierAccountView = v; },
  get printSupplierAccount() { return printSupplierAccount; }, set printSupplierAccount(v) { printSupplierAccount = v; },
  get printSupplierPaymentReceipt() { return printSupplierPaymentReceipt; }, set printSupplierPaymentReceipt(v) { printSupplierPaymentReceipt = v; },
  get buildSupplierPaymentPrint() { return buildSupplierPaymentPrint; }, set buildSupplierPaymentPrint(v) { buildSupplierPaymentPrint = v; },
  get addSupplierPayment() { return addSupplierPayment; }, set addSupplierPayment(v) { addSupplierPayment = v; },
  get editSupplierPayment() { return editSupplierPayment; }, set editSupplierPayment(v) { editSupplierPayment = v; },
  get deleteSupplierPayment() { return deleteSupplierPayment; }, set deleteSupplierPayment(v) { deleteSupplierPayment = v; },
  get buildSupplierPrintSummaryFooter() { return buildSupplierPrintSummaryFooter; }, set buildSupplierPrintSummaryFooter(v) { buildSupplierPrintSummaryFooter = v; },
  get getSupplyInvoiceLines() { return getSupplyInvoiceLines; }, set getSupplyInvoiceLines(v) { getSupplyInvoiceLines = v; },
  get viewSingleSupplyInvoice() { return viewSingleSupplyInvoice; }, set viewSingleSupplyInvoice(v) { viewSingleSupplyInvoice = v; },
  get closeSupplyInvoiceModal() { return closeSupplyInvoiceModal; }, set closeSupplyInvoiceModal(v) { closeSupplyInvoiceModal = v; },
  get deleteSupplyInvoice() { return deleteSupplyInvoice; }, set deleteSupplyInvoice(v) { deleteSupplyInvoice = v; },
  get printSingleSupplyInvoice() { return printSingleSupplyInvoice; }, set printSingleSupplyInvoice(v) { printSingleSupplyInvoice = v; },
  get buildSupplyInvoicePrint() { return buildSupplyInvoicePrint; }, set buildSupplyInvoicePrint(v) { buildSupplyInvoicePrint = v; },
  get docLineFromRec() { return docLineFromRec; }, set docLineFromRec(v) { docLineFromRec = v; },
  get planReverseDocs() { return planReverseDocs; }, set planReverseDocs(v) { planReverseDocs = v; },
  get confirmReversePlan() { return confirmReversePlan; }, set confirmReversePlan(v) { confirmReversePlan = v; },
  get refreshAfterDocChange() { return refreshAfterDocChange; }, set refreshAfterDocChange(v) { refreshAfterDocChange = v; },
  get itemNamePatternMatch() { return itemNamePatternMatch; }, set itemNamePatternMatch(v) { itemNamePatternMatch = v; },
  get itemGroupsList() { return itemGroupsList; }, set itemGroupsList(v) { itemGroupsList = v; },
  get showItemNameSuggestions() { return showItemNameSuggestions; }, set showItemNameSuggestions(v) { showItemNameSuggestions = v; },
  get supplierCodeMatches() { return supplierCodeMatches; }, set supplierCodeMatches(v) { supplierCodeMatches = v; },
  get findSupplierByCodeInput() { return findSupplierByCodeInput; }, set findSupplierByCodeInput(v) { findSupplierByCodeInput = v; },
  get updateSupplierReturnBadge() { return updateSupplierReturnBadge; }, set updateSupplierReturnBadge(v) { updateSupplierReturnBadge = v; },
  get resetSupplierReturnCounter() { return resetSupplierReturnCounter; }, set resetSupplierReturnCounter(v) { resetSupplierReturnCounter = v; },
  get openSupplierReturnModal() { return openSupplierReturnModal; }, set openSupplierReturnModal(v) { openSupplierReturnModal = v; },
  get closeSupplierReturnModal() { return closeSupplierReturnModal; }, set closeSupplierReturnModal(v) { closeSupplierReturnModal = v; },
  get supplierCostForRec() { return supplierCostForRec; }, set supplierCostForRec(v) { supplierCostForRec = v; },
  get supRetStockTableHtml() { return supRetStockTableHtml; }, set supRetStockTableHtml(v) { supRetStockTableHtml = v; },
  get renderSupplierReturnPanels() { return renderSupplierReturnPanels; }, set renderSupplierReturnPanels(v) { renderSupplierReturnPanels = v; },
  get lookupSupplierReturnItem() { return lookupSupplierReturnItem; }, set lookupSupplierReturnItem(v) { lookupSupplierReturnItem = v; },
  get onSupRetNameInput() { return onSupRetNameInput; }, set onSupRetNameInput(v) { onSupRetNameInput = v; },
  get selectSupRetItem() { return selectSupRetItem; }, set selectSupRetItem(v) { selectSupRetItem = v; },
  get calculateSupplierReturnTotal() { return calculateSupplierReturnTotal; }, set calculateSupplierReturnTotal(v) { calculateSupplierReturnTotal = v; },
  get clearSupplierReturnScreen() { return clearSupplierReturnScreen; }, set clearSupplierReturnScreen(v) { clearSupplierReturnScreen = v; },
  get addItemToSupplierReturn() { return addItemToSupplierReturn; }, set addItemToSupplierReturn(v) { addItemToSupplierReturn = v; },
  get removeLineFromSupplierReturn() { return removeLineFromSupplierReturn; }, set removeLineFromSupplierReturn(v) { removeLineFromSupplierReturn = v; },
  get editLineFromSupplierReturn() { return editLineFromSupplierReturn; }, set editLineFromSupplierReturn(v) { editLineFromSupplierReturn = v; },
  get renderCurrentSupplierReturnTable() { return renderCurrentSupplierReturnTable; }, set renderCurrentSupplierReturnTable(v) { renderCurrentSupplierReturnTable = v; },
  get saveSupplierReturnInvoice() { return saveSupplierReturnInvoice; }, set saveSupplierReturnInvoice(v) { saveSupplierReturnInvoice = v; },
  get buildSupplierReturnPrint() { return buildSupplierReturnPrint; }, set buildSupplierReturnPrint(v) { buildSupplierReturnPrint = v; },
  get printSupplierReturnByNo() { return printSupplierReturnByNo; }, set printSupplierReturnByNo(v) { printSupplierReturnByNo = v; },
  get printLastSavedSupplierReturn() { return printLastSavedSupplierReturn; }, set printLastSavedSupplierReturn(v) { printLastSavedSupplierReturn = v; },
  get openSupplierReturnsReport() { return openSupplierReturnsReport; }, set openSupplierReturnsReport(v) { openSupplierReturnsReport = v; },
  get closeSupplierReturnsReport() { return closeSupplierReturnsReport; }, set closeSupplierReturnsReport(v) { closeSupplierReturnsReport = v; },
  get supplierReturnRowHtml() { return supplierReturnRowHtml; }, set supplierReturnRowHtml(v) { supplierReturnRowHtml = v; },
  get renderSupplierReturnsReport() { return renderSupplierReturnsReport; }, set renderSupplierReturnsReport(v) { renderSupplierReturnsReport = v; },
  get openSupplierReturnDetails() { return openSupplierReturnDetails; }, set openSupplierReturnDetails(v) { openSupplierReturnDetails = v; },
  get closeSupplierReturnDetails() { return closeSupplierReturnDetails; }, set closeSupplierReturnDetails(v) { closeSupplierReturnDetails = v; },
  get openSupplierReturnEdit() { return openSupplierReturnEdit; }, set openSupplierReturnEdit(v) { openSupplierReturnEdit = v; },
  get closeSupplierReturnEdit() { return closeSupplierReturnEdit; }, set closeSupplierReturnEdit(v) { closeSupplierReturnEdit = v; },
  get renderSupplierReturnEdit() { return renderSupplierReturnEdit; }, set renderSupplierReturnEdit(v) { renderSupplierReturnEdit = v; },
  get onSupplierReturnEditQty() { return onSupplierReturnEditQty; }, set onSupplierReturnEditQty(v) { onSupplierReturnEditQty = v; },
  get onSupplierReturnEditCost() { return onSupplierReturnEditCost; }, set onSupplierReturnEditCost(v) { onSupplierReturnEditCost = v; },
  get removeSupplierReturnEditLine() { return removeSupplierReturnEditLine; }, set removeSupplierReturnEditLine(v) { removeSupplierReturnEditLine = v; },
  get updateSupplierReturnEditTotals() { return updateSupplierReturnEditTotals; }, set updateSupplierReturnEditTotals(v) { updateSupplierReturnEditTotals = v; },
  get saveSupplierReturnEdit() { return saveSupplierReturnEdit; }, set saveSupplierReturnEdit(v) { saveSupplierReturnEdit = v; },
  get deleteSupplierReturn() { return deleteSupplierReturn; }, set deleteSupplierReturn(v) { deleteSupplierReturn = v; },
  get closeSupplierReturnsCounter() { return closeSupplierReturnsCounter; }, set closeSupplierReturnsCounter(v) { closeSupplierReturnsCounter = v; },
  get clearSupplierReturnsRun() { return clearSupplierReturnsRun; }, set clearSupplierReturnsRun(v) { clearSupplierReturnsRun = v; },
  get reportSupplierReturnsPeriodList() { return reportSupplierReturnsPeriodList; }, set reportSupplierReturnsPeriodList(v) { reportSupplierReturnsPeriodList = v; },
  get showReportSupplierReturnsPeriod() { return showReportSupplierReturnsPeriod; }, set showReportSupplierReturnsPeriod(v) { showReportSupplierReturnsPeriod = v; },
  get printReportSupplierReturnsPeriod() { return printReportSupplierReturnsPeriod; }, set printReportSupplierReturnsPeriod(v) { printReportSupplierReturnsPeriod = v; },
  get exSignedQty() { return exSignedQty; }, set exSignedQty(v) { exSignedQty = v; },
  get exSignedTotal() { return exSignedTotal; }, set exSignedTotal(v) { exSignedTotal = v; },
  get exIn() { return exIn; }, set exIn(v) { exIn = v; },
  get updateExchangeBadge() { return updateExchangeBadge; }, set updateExchangeBadge(v) { updateExchangeBadge = v; },
  get prepareExchangeScreen() { return prepareExchangeScreen; }, set prepareExchangeScreen(v) { prepareExchangeScreen = v; },
  get syncExchangeRowsVisibility() { return syncExchangeRowsVisibility; }, set syncExchangeRowsVisibility(v) { syncExchangeRowsVisibility = v; },
  get updateExchangeRowLabels() { return updateExchangeRowLabels; }, set updateExchangeRowLabels(v) { updateExchangeRowLabels = v; },
  get addExchangeExtraBarcode() { return addExchangeExtraBarcode; }, set addExchangeExtraBarcode(v) { addExchangeExtraBarcode = v; },
  get getExchangeRowBarcodes() { return getExchangeRowBarcodes; }, set getExchangeRowBarcodes(v) { getExchangeRowBarcodes = v; },
  get setExchangeRowBarcodes() { return setExchangeRowBarcodes; }, set setExchangeRowBarcodes(v) { setExchangeRowBarcodes = v; },
  get clearExchangeRow() { return clearExchangeRow; }, set clearExchangeRow(v) { clearExchangeRow = v; },
  get clearExchangeUnitRows() { return clearExchangeUnitRows; }, set clearExchangeUnitRows(v) { clearExchangeUnitRows = v; },
  get currentExchangeItemNo() { return currentExchangeItemNo; }, set currentExchangeItemNo(v) { currentExchangeItemNo = v; },
  get exchangeExistingPiece() { return exchangeExistingPiece; }, set exchangeExistingPiece(v) { exchangeExistingPiece = v; },
  get fillExchangeAutoPrice() { return fillExchangeAutoPrice; }, set fillExchangeAutoPrice(v) { fillExchangeAutoPrice = v; },
  get setExchangeRowUnit() { return setExchangeRowUnit; }, set setExchangeRowUnit(v) { setExchangeRowUnit = v; },
  get openExchangeUnitPicker() { return openExchangeUnitPicker; }, set openExchangeUnitPicker(v) { openExchangeUnitPicker = v; },
  get onExchangeUnitKey() { return onExchangeUnitKey; }, set onExchangeUnitKey(v) { onExchangeUnitKey = v; },
  get addExchangeUnitRow() { return addExchangeUnitRow; }, set addExchangeUnitRow(v) { addExchangeUnitRow = v; },
  get removeSelectedExchangeUnits() { return removeSelectedExchangeUnits; }, set removeSelectedExchangeUnits(v) { removeSelectedExchangeUnits = v; },
  get exchangeMarginRaw() { return exchangeMarginRaw; }, set exchangeMarginRaw(v) { exchangeMarginRaw = v; },
  get exchangeRowFactor() { return exchangeRowFactor; }, set exchangeRowFactor(v) { exchangeRowFactor = v; },
  get syncExchangePricing() { return syncExchangePricing; }, set syncExchangePricing(v) { syncExchangePricing = v; },
  get onExchangeCostInput() { return onExchangeCostInput; }, set onExchangeCostInput(v) { onExchangeCostInput = v; },
  get onExchangeSellInput() { return onExchangeSellInput; }, set onExchangeSellInput(v) { onExchangeSellInput = v; },
  get onExchangeFactorInput() { return onExchangeFactorInput; }, set onExchangeFactorInput(v) { onExchangeFactorInput = v; },
  get onExchangeMarginInput() { return onExchangeMarginInput; }, set onExchangeMarginInput(v) { onExchangeMarginInput = v; },
  get fillExchangeFromItemNo() { return fillExchangeFromItemNo; }, set fillExchangeFromItemNo(v) { fillExchangeFromItemNo = v; },
  get onExchangeBarcodeSearch() { return onExchangeBarcodeSearch; }, set onExchangeBarcodeSearch(v) { onExchangeBarcodeSearch = v; },
  get onExchangeItemNoInput() { return onExchangeItemNoInput; }, set onExchangeItemNoInput(v) { onExchangeItemNoInput = v; },
  get openExchangeSupplierChooser() { return openExchangeSupplierChooser; }, set openExchangeSupplierChooser(v) { openExchangeSupplierChooser = v; },
  get clearExchangeForm() { return clearExchangeForm; }, set clearExchangeForm(v) { clearExchangeForm = v; },
  get exchangeCartTotals() { return exchangeCartTotals; }, set exchangeCartTotals(v) { exchangeCartTotals = v; },
  get exchangeDraftFormTotal() { return exchangeDraftFormTotal; }, set exchangeDraftFormTotal(v) { exchangeDraftFormTotal = v; },
  get updateExchangeDraftTotal() { return updateExchangeDraftTotal; }, set updateExchangeDraftTotal(v) { updateExchangeDraftTotal = v; },
  get renderCurrentExchangeTable() { return renderCurrentExchangeTable; }, set renderCurrentExchangeTable(v) { renderCurrentExchangeTable = v; },
  get removeLineFromExchange() { return removeLineFromExchange; }, set removeLineFromExchange(v) { removeLineFromExchange = v; },
  get editLineFromExchange() { return editLineFromExchange; }, set editLineFromExchange(v) { editLineFromExchange = v; },
  get addExchangeItemToInvoice() { return addExchangeItemToInvoice; }, set addExchangeItemToInvoice(v) { addExchangeItemToInvoice = v; },
  get saveExchangeInvoice() { return saveExchangeInvoice; }, set saveExchangeInvoice(v) { saveExchangeInvoice = v; },
  get buildExchangePrint() { return buildExchangePrint; }, set buildExchangePrint(v) { buildExchangePrint = v; },
  get printExchangeByNo() { return printExchangeByNo; }, set printExchangeByNo(v) { printExchangeByNo = v; },
  get printLastSavedExchange() { return printLastSavedExchange; }, set printLastSavedExchange(v) { printLastSavedExchange = v; },
  get openExchangeReport() { return openExchangeReport; }, set openExchangeReport(v) { openExchangeReport = v; },
  get closeExchangeReport() { return closeExchangeReport; }, set closeExchangeReport(v) { closeExchangeReport = v; },
  get renderExchangeReport() { return renderExchangeReport; }, set renderExchangeReport(v) { renderExchangeReport = v; },
  get openExchangeDetails() { return openExchangeDetails; }, set openExchangeDetails(v) { openExchangeDetails = v; },
  get closeExchangeDetails() { return closeExchangeDetails; }, set closeExchangeDetails(v) { closeExchangeDetails = v; },
  get openExchangeEdit() { return openExchangeEdit; }, set openExchangeEdit(v) { openExchangeEdit = v; },
  get closeExchangeEdit() { return closeExchangeEdit; }, set closeExchangeEdit(v) { closeExchangeEdit = v; },
  get renderExchangeEdit() { return renderExchangeEdit; }, set renderExchangeEdit(v) { renderExchangeEdit = v; },
  get refreshExchangeEditLineTotal() { return refreshExchangeEditLineTotal; }, set refreshExchangeEditLineTotal(v) { refreshExchangeEditLineTotal = v; },
  get onExchangeEditQty() { return onExchangeEditQty; }, set onExchangeEditQty(v) { onExchangeEditQty = v; },
  get onExchangeEditCost() { return onExchangeEditCost; }, set onExchangeEditCost(v) { onExchangeEditCost = v; },
  get onExchangeEditMode() { return onExchangeEditMode; }, set onExchangeEditMode(v) { onExchangeEditMode = v; },
  get removeExchangeEditLine() { return removeExchangeEditLine; }, set removeExchangeEditLine(v) { removeExchangeEditLine = v; },
  get exchangeEditTotals() { return exchangeEditTotals; }, set exchangeEditTotals(v) { exchangeEditTotals = v; },
  get updateExchangeEditTotals() { return updateExchangeEditTotals; }, set updateExchangeEditTotals(v) { updateExchangeEditTotals = v; },
  get saveExchangeEdit() { return saveExchangeEdit; }, set saveExchangeEdit(v) { saveExchangeEdit = v; },
  get deleteExchangeDoc() { return deleteExchangeDoc; }, set deleteExchangeDoc(v) { deleteExchangeDoc = v; },
  get openExchangeCounter() { return openExchangeCounter; }, set openExchangeCounter(v) { openExchangeCounter = v; },
  get closeExchangeCounter() { return closeExchangeCounter; }, set closeExchangeCounter(v) { closeExchangeCounter = v; },
  get clearExchangeRun() { return clearExchangeRun; }, set clearExchangeRun(v) { clearExchangeRun = v; },
  get collectItemMovements() { return collectItemMovements; }, set collectItemMovements(v) { collectItemMovements = v; },
  get unitTypeFromLabel() { return unitTypeFromLabel; }, set unitTypeFromLabel(v) { unitTypeFromLabel = v; },
  get movResolvedItem() { return movResolvedItem; }, set movResolvedItem(v) { movResolvedItem = v; },
  get onMovBarcodeInput() { return onMovBarcodeInput; }, set onMovBarcodeInput(v) { onMovBarcodeInput = v; },
  get onMovItemNoInput() { return onMovItemNoInput; }, set onMovItemNoInput(v) { onMovItemNoInput = v; },
  get onMovItemNameInput() { return onMovItemNameInput; }, set onMovItemNameInput(v) { onMovItemNameInput = v; },
  get selectMovItem() { return selectMovItem; }, set selectMovItem(v) { selectMovItem = v; },
  get onMovSupplierCodeInput() { return onMovSupplierCodeInput; }, set onMovSupplierCodeInput(v) { onMovSupplierCodeInput = v; },
  get movItemSuppliers() { return movItemSuppliers; }, set movItemSuppliers(v) { movItemSuppliers = v; },
  get showMovSupplierNameList() { return showMovSupplierNameList; }, set showMovSupplierNameList(v) { showMovSupplierNameList = v; },
  get selectMovSupplier() { return selectMovSupplier; }, set selectMovSupplier(v) { selectMovSupplier = v; },
  get onMovSupplierNameInput() { return onMovSupplierNameInput; }, set onMovSupplierNameInput(v) { onMovSupplierNameInput = v; },
  get clearMovementsForm() { return clearMovementsForm; }, set clearMovementsForm(v) { clearMovementsForm = v; },
  get movementColumns() { return movementColumns; }, set movementColumns(v) { movementColumns = v; },
  get movementsMetaPairs() { return movementsMetaPairs; }, set movementsMetaPairs(v) { movementsMetaPairs = v; },
  get movementsMetaBoxesHtml() { return movementsMetaBoxesHtml; }, set movementsMetaBoxesHtml(v) { movementsMetaBoxesHtml = v; },
  get movementsMetaText() { return movementsMetaText; }, set movementsMetaText(v) { movementsMetaText = v; },
  get searchItemMovements() { return searchItemMovements; }, set searchItemMovements(v) { searchItemMovements = v; },
  get closeMovementsResult() { return closeMovementsResult; }, set closeMovementsResult(v) { closeMovementsResult = v; },
  get buildMovementsPrint() { return buildMovementsPrint; }, set buildMovementsPrint(v) { buildMovementsPrint = v; },
  get printItemMovements() { return printItemMovements; }, set printItemMovements(v) { printItemMovements = v; },
  get chunkTextSafe() { return chunkTextSafe; }, set chunkTextSafe(v) { chunkTextSafe = v; },
  get plainRows() { return plainRows; }, set plainRows(v) { plainRows = v; },
  get exchangeDocSupplierNet() { return exchangeDocSupplierNet; }, set exchangeDocSupplierNet(v) { exchangeDocSupplierNet = v; },
  get askExchangeExcess() { return askExchangeExcess; }, set askExchangeExcess(v) { askExchangeExcess = v; },
  get onEntryNameSearchInput() { return onEntryNameSearchInput; }, set onEntryNameSearchInput(v) { onEntryNameSearchInput = v; },
  get selectEntryItemByName() { return selectEntryItemByName; }, set selectEntryItemByName(v) { selectEntryItemByName = v; },
  get onExchangeNameSearchInput() { return onExchangeNameSearchInput; }, set onExchangeNameSearchInput(v) { onExchangeNameSearchInput = v; },
  get selectExchangeItemByName() { return selectExchangeItemByName; }, set selectExchangeItemByName(v) { selectExchangeItemByName = v; },
  get nameGuardExactMatch() { return nameGuardExactMatch; }, set nameGuardExactMatch(v) { nameGuardExactMatch = v; },
  get nameGuardRestore() { return nameGuardRestore; }, set nameGuardRestore(v) { nameGuardRestore = v; },
  get initNameGuards() { return initNameGuards; }, set initNameGuards(v) { initNameGuards = v; },
  get uiConfirm() { return uiConfirm; }, set uiConfirm(v) { uiConfirm = v; },
  get uiConfirmClose() { return uiConfirmClose; }, set uiConfirmClose(v) { uiConfirmClose = v; },
  get selectRangeRecords() { return selectRangeRecords; }, set selectRangeRecords(v) { selectRangeRecords = v; },
  get parseRangeNum() { return parseRangeNum; }, set parseRangeNum(v) { parseRangeNum = v; },
  get numericPartOf() { return numericPartOf; }, set numericPartOf(v) { numericPartOf = v; },
  get openRangeAction() { return openRangeAction; }, set openRangeAction(v) { openRangeAction = v; },
  get closeRangeAction() { return closeRangeAction; }, set closeRangeAction(v) { closeRangeAction = v; },
  get confirmRangeAction() { return confirmRangeAction; }, set confirmRangeAction(v) { confirmRangeAction = v; },
  get money2() { return money2; }, set money2(v) { money2 = v; },
  get updateReturnBadge() { return updateReturnBadge; }, set updateReturnBadge(v) { updateReturnBadge = v; },
  get findLastSalePrice() { return findLastSalePrice; }, set findLastSalePrice(v) { findLastSalePrice = v; },
  get resolveReturnTarget() { return resolveReturnTarget; }, set resolveReturnTarget(v) { resolveReturnTarget = v; },
  get renderReturnPanels() { return renderReturnPanels; }, set renderReturnPanels(v) { renderReturnPanels = v; },
  get lookupReturnItem() { return lookupReturnItem; }, set lookupReturnItem(v) { lookupReturnItem = v; },
  get calculateReturnTotal() { return calculateReturnTotal; }, set calculateReturnTotal(v) { calculateReturnTotal = v; },
  get clearReturnScreen() { return clearReturnScreen; }, set clearReturnScreen(v) { clearReturnScreen = v; },
  get addItemToReturn() { return addItemToReturn; }, set addItemToReturn(v) { addItemToReturn = v; },
  get removeLineFromReturn() { return removeLineFromReturn; }, set removeLineFromReturn(v) { removeLineFromReturn = v; },
  get renderCurrentReturnTable() { return renderCurrentReturnTable; }, set renderCurrentReturnTable(v) { renderCurrentReturnTable = v; },
  get findRecForLine() { return findRecForLine; }, set findRecForLine(v) { findRecForLine = v; },
  get groupPiecesOf() { return groupPiecesOf; }, set groupPiecesOf(v) { groupPiecesOf = v; },
  get planStockChange() { return planStockChange; }, set planStockChange(v) { planStockChange = v; },
  get coverDeficit() { return coverDeficit; }, set coverDeficit(v) { coverDeficit = v; },
  get commitStockChange() { return commitStockChange; }, set commitStockChange(v) { commitStockChange = v; },
  get saveReturnInvoice() { return saveReturnInvoice; }, set saveReturnInvoice(v) { saveReturnInvoice = v; },
  get printHtmlMulti() { return printHtmlMulti; }, set printHtmlMulti(v) { printHtmlMulti = v; },
  get printReturnByNo() { return printReturnByNo; }, set printReturnByNo(v) { printReturnByNo = v; },
  get buildReturnPrint() { return buildReturnPrint; }, set buildReturnPrint(v) { buildReturnPrint = v; },
  get printLastSavedReturn() { return printLastSavedReturn; }, set printLastSavedReturn(v) { printLastSavedReturn = v; },
  get openReturnsReport() { return openReturnsReport; }, set openReturnsReport(v) { openReturnsReport = v; },
  get closeReturnsReport() { return closeReturnsReport; }, set closeReturnsReport(v) { closeReturnsReport = v; },
  get renderReturnsReport() { return renderReturnsReport; }, set renderReturnsReport(v) { renderReturnsReport = v; },
  get openReturnDetails() { return openReturnDetails; }, set openReturnDetails(v) { openReturnDetails = v; },
  get closeReturnDetails() { return closeReturnDetails; }, set closeReturnDetails(v) { closeReturnDetails = v; },
  get openReturnEdit() { return openReturnEdit; }, set openReturnEdit(v) { openReturnEdit = v; },
  get closeReturnEdit() { return closeReturnEdit; }, set closeReturnEdit(v) { closeReturnEdit = v; },
  get renderReturnEdit() { return renderReturnEdit; }, set renderReturnEdit(v) { renderReturnEdit = v; },
  get onReturnEditQty() { return onReturnEditQty; }, set onReturnEditQty(v) { onReturnEditQty = v; },
  get removeReturnEditLine() { return removeReturnEditLine; }, set removeReturnEditLine(v) { removeReturnEditLine = v; },
  get updateReturnEditTotals() { return updateReturnEditTotals; }, set updateReturnEditTotals(v) { updateReturnEditTotals = v; },
  get saveReturnEdit() { return saveReturnEdit; }, set saveReturnEdit(v) { saveReturnEdit = v; },
  get reverseReturnsStock() { return reverseReturnsStock; }, set reverseReturnsStock(v) { reverseReturnsStock = v; },
  get deleteReturn() { return deleteReturn; }, set deleteReturn(v) { deleteReturn = v; },
  get openReturnsCounter() { return openReturnsCounter; }, set openReturnsCounter(v) { openReturnsCounter = v; },
  get closeReturnsCounter() { return closeReturnsCounter; }, set closeReturnsCounter(v) { closeReturnsCounter = v; },
  get clearReturnsRun() { return clearReturnsRun; }, set clearReturnsRun(v) { clearReturnsRun = v; },
  get reportLineCost() { return reportLineCost; }, set reportLineCost(v) { reportLineCost = v; },
  get computeReports() { return computeReports; }, set computeReports(v) { computeReports = v; },
  get renderReports() { return renderReports; }, set renderReports(v) { renderReports = v; },
  get reportPeriodList() { return reportPeriodList; }, set reportPeriodList(v) { reportPeriodList = v; },
  get showReportSalesPeriod() { return showReportSalesPeriod; }, set showReportSalesPeriod(v) { showReportSalesPeriod = v; },
  get showReportReturnsPeriod() { return showReportReturnsPeriod; }, set showReportReturnsPeriod(v) { showReportReturnsPeriod = v; },
  get printReportPeriod() { return printReportPeriod; }, set printReportPeriod(v) { printReportPeriod = v; },
  get printReportSalesPeriod() { return printReportSalesPeriod; }, set printReportSalesPeriod(v) { printReportSalesPeriod = v; },
  get printReportReturnsPeriod() { return printReportReturnsPeriod; }, set printReportReturnsPeriod(v) { printReportReturnsPeriod = v; },
  get supplierNameOf() { return supplierNameOf; }, set supplierNameOf(v) { supplierNameOf = v; },
  get paymentRowHtml() { return paymentRowHtml; }, set paymentRowHtml(v) { paymentRowHtml = v; },
  get renderPaymentsReport() { return renderPaymentsReport; }, set renderPaymentsReport(v) { renderPaymentsReport = v; },
  get openPaymentsReport() { return openPaymentsReport; }, set openPaymentsReport(v) { openPaymentsReport = v; },
  get closePaymentsReport() { return closePaymentsReport; }, set closePaymentsReport(v) { closePaymentsReport = v; },
  get reportPaymentsPeriodList() { return reportPaymentsPeriodList; }, set reportPaymentsPeriodList(v) { reportPaymentsPeriodList = v; },
  get showReportPaymentsPeriod() { return showReportPaymentsPeriod; }, set showReportPaymentsPeriod(v) { showReportPaymentsPeriod = v; },
  get printReportPaymentsPeriod() { return printReportPaymentsPeriod; }, set printReportPaymentsPeriod(v) { printReportPaymentsPeriod = v; },
  get printReportSelected() { return printReportSelected; }, set printReportSelected(v) { printReportSelected = v; },
  get reportsSummaryRows() { return reportsSummaryRows; }, set reportsSummaryRows(v) { reportsSummaryRows = v; },
  get printReportsSummary() { return printReportsSummary; }, set printReportsSummary(v) { printReportsSummary = v; },
  get exportReportsExcel() { return exportReportsExcel; }, set exportReportsExcel(v) { exportReportsExcel = v; },
  get formatMoneyColumns() { return formatMoneyColumns; }, set formatMoneyColumns(v) { formatMoneyColumns = v; },
  get bulkDeleteButton() { return bulkDeleteButton; }, set bulkDeleteButton(v) { bulkDeleteButton = v; },
  get bulkRowDeleteCode() { return bulkRowDeleteCode; }, set bulkRowDeleteCode(v) { bulkRowDeleteCode = v; },
  get bulkUpdateCount() { return bulkUpdateCount; }, set bulkUpdateCount(v) { bulkUpdateCount = v; },
  get bulkDecorateBody() { return bulkDecorateBody; }, set bulkDecorateBody(v) { bulkDecorateBody = v; },
  get bulkDeleteSelected() { return bulkDeleteSelected; }, set bulkDeleteSelected(v) { bulkDeleteSelected = v; },
  get bulkSetupTable() { return bulkSetupTable; }, set bulkSetupTable(v) { bulkSetupTable = v; },
  get initBulkSelect() { return initBulkSelect; }, set initBulkSelect(v) { initBulkSelect = v; },
  get getSystemPayload() { return getSystemPayload; }, set getSystemPayload(v) { getSystemPayload = v; },
  get updateTopIoVisibility() { return updateTopIoVisibility; }, set updateTopIoVisibility(v) { updateTopIoVisibility = v; },
  get toggleExportMenu() { return toggleExportMenu; }, set toggleExportMenu(v) { toggleExportMenu = v; },
  get closeExportMenu() { return closeExportMenu; }, set closeExportMenu(v) { closeExportMenu = v; },
  get saveFileWithDialog() { return saveFileWithDialog; }, set saveFileWithDialog(v) { saveFileWithDialog = v; },
  get accessTablesPayload() { return accessTablesPayload; }, set accessTablesPayload(v) { accessTablesPayload = v; },
  get exportAccessData() { return exportAccessData; }, set exportAccessData(v) { exportAccessData = v; },
  get isAccessFile() { return isAccessFile; }, set isAccessFile(v) { isAccessFile = v; },
  get readAccessTables() { return readAccessTables; }, set readAccessTables(v) { readAccessTables = v; },
  get handleAccessImport() { return handleAccessImport; }, set handleAccessImport(v) { handleAccessImport = v; },
  get exportAllData() { return exportAllData; }, set exportAllData(v) { exportAllData = v; },
  get pdfAscii() { return pdfAscii; }, set pdfAscii(v) { pdfAscii = v; },
  get dataUrlToBytes() { return dataUrlToBytes; }, set dataUrlToBytes(v) { dataUrlToBytes = v; },
  get deflateBytes() { return deflateBytes; }, set deflateBytes(v) { deflateBytes = v; },
  get inflateBytes() { return inflateBytes; }, set inflateBytes(v) { inflateBytes = v; },
  get buildDataPdf() { return buildDataPdf; }, set buildDataPdf(v) { buildDataPdf = v; },
  get indexOfBytes() { return indexOfBytes; }, set indexOfBytes(v) { indexOfBytes = v; },
  get extractPdfPayload() { return extractPdfPayload; }, set extractPdfPayload(v) { extractPdfPayload = v; },
  get triggerImportData() { return triggerImportData; }, set triggerImportData(v) { triggerImportData = v; },
  get handleImportData() { return handleImportData; }, set handleImportData(v) { handleImportData = v; },
  get buildSystemDataRows() { return buildSystemDataRows; }, set buildSystemDataRows(v) { buildSystemDataRows = v; },
  get readSystemDataSheet() { return readSystemDataSheet; }, set readSystemDataSheet(v) { readSystemDataSheet = v; },
  get validateSystemData() { return validateSystemData; }, set validateSystemData(v) { validateSystemData = v; },
  get applySystemData() { return applySystemData; }, set applySystemData(v) { applySystemData = v; },
  get snapshotSystemState() { return snapshotSystemState; }, set snapshotSystemState(v) { snapshotSystemState = v; },
  get restoreSystemState() { return restoreSystemState; }, set restoreSystemState(v) { restoreSystemState = v; },
  get refreshAfterDataLoad() { return refreshAfterDataLoad; }, set refreshAfterDataLoad(v) { refreshAfterDataLoad = v; },
  get buildExcelWorkbookBinary() { return buildExcelWorkbookBinary; }, set buildExcelWorkbookBinary(v) { buildExcelWorkbookBinary = v; },
  get idbOpen() { return idbOpen; }, set idbOpen(v) { idbOpen = v; },
  get idbSet() { return idbSet; }, set idbSet(v) { idbSet = v; },
  get idbGet() { return idbGet; }, set idbGet(v) { idbGet = v; },
  get setBoundStatus() { return setBoundStatus; }, set setBoundStatus(v) { setBoundStatus = v; },
  get handleHasPermission() { return handleHasPermission; }, set handleHasPermission(v) { handleHasPermission = v; },
  get countSystemRecords() { return countSystemRecords; }, set countSystemRecords(v) { countSystemRecords = v; },
  get localSystemRecordCount() { return localSystemRecordCount; }, set localSystemRecordCount(v) { localSystemRecordCount = v; },
  get decideExcelRecall() { return decideExcelRecall; }, set decideExcelRecall(v) { decideExcelRecall = v; },
  get systemDataFingerprint() { return systemDataFingerprint; }, set systemDataFingerprint(v) { systemDataFingerprint = v; },
  get waitForXlsxLibrary() { return waitForXlsxLibrary; }, set waitForXlsxLibrary(v) { waitForXlsxLibrary = v; },
  get _xlCellText() { return _xlCellText; }, set _xlCellText(v) { _xlCellText = v; },
  get _xlNum() { return _xlNum; }, set _xlNum(v) { _xlNum = v; },
  get _canonVal() { return _canonVal; }, set _canonVal(v) { _canonVal = v; },
  get reconcileInventorySheet() { return reconcileInventorySheet; }, set reconcileInventorySheet(v) { reconcileInventorySheet = v; },
  get reconcilePlainSheet() { return reconcilePlainSheet; }, set reconcilePlainSheet(v) { reconcilePlainSheet = v; },
  get reconcileVisibleSheets() { return reconcileVisibleSheets; }, set reconcileVisibleSheets(v) { reconcileVisibleSheets = v; },
  get surfaceElectronExcelWarnings() { return surfaceElectronExcelWarnings; }, set surfaceElectronExcelWarnings(v) { surfaceElectronExcelWarnings = v; },
  get electronExcelHandle() { return electronExcelHandle; }, set electronExcelHandle(v) { electronExcelHandle = v; },
  get bytesToBase64() { return bytesToBase64; }, set bytesToBase64(v) { bytesToBase64 = v; },
  get base64ToBytes() { return base64ToBytes; }, set base64ToBytes(v) { base64ToBytes = v; },
  get readBoundExcelInfo() { return readBoundExcelInfo; }, set readBoundExcelInfo(v) { readBoundExcelInfo = v; },
  get loadFromHandle() { return loadFromHandle; }, set loadFromHandle(v) { loadFromHandle = v; },
  get excelCountsText() { return excelCountsText; }, set excelCountsText(v) { excelCountsText = v; },
  get applyExcelDataAndSave() { return applyExcelDataAndSave; }, set applyExcelDataAndSave(v) { applyExcelDataAndSave = v; },
  get quarantineCorruptExcel() { return quarantineCorruptExcel; }, set quarantineCorruptExcel(v) { quarantineCorruptExcel = v; },
  get promptOverwriteUnreadableExcel() { return promptOverwriteUnreadableExcel; }, set promptOverwriteUnreadableExcel(v) { promptOverwriteUnreadableExcel = v; },
  get promptEmptyOrMissingExcel() { return promptEmptyOrMissingExcel; }, set promptEmptyOrMissingExcel(v) { promptEmptyOrMissingExcel = v; },
  get reconcileBoundExcel() { return reconcileBoundExcel; }, set reconcileBoundExcel(v) { reconcileBoundExcel = v; },
  get electronExcelStartup() { return electronExcelStartup; }, set electronExcelStartup(v) { electronExcelStartup = v; },
  get electronExcelExternalChange() { return electronExcelExternalChange; }, set electronExcelExternalChange(v) { electronExcelExternalChange = v; },
  get restoreBoundHandle() { return restoreBoundHandle; }, set restoreBoundHandle(v) { restoreBoundHandle = v; },
  get bindExcelFileSideBySide() { return bindExcelFileSideBySide; }, set bindExcelFileSideBySide(v) { bindExcelFileSideBySide = v; },
  get bindExcelFileElectron() { return bindExcelFileElectron; }, set bindExcelFileElectron(v) { bindExcelFileElectron = v; },
  get excelPayloadFingerprint() { return excelPayloadFingerprint; }, set excelPayloadFingerprint(v) { excelPayloadFingerprint = v; },
  get autoSyncToBoundExcelFile() { return autoSyncToBoundExcelFile; }, set autoSyncToBoundExcelFile(v) { autoSyncToBoundExcelFile = v; },
  get exportToExcelFile() { return exportToExcelFile; }, set exportToExcelFile(v) { exportToExcelFile = v; },
  get triggerImportExcel() { return triggerImportExcel; }, set triggerImportExcel(v) { triggerImportExcel = v; },
  get handleExcelImport() { return handleExcelImport; }, set handleExcelImport(v) { handleExcelImport = v; },
  get updateOnlineIndicator() { return updateOnlineIndicator; }, set updateOnlineIndicator(v) { updateOnlineIndicator = v; },
  get dbCandidate() { return dbCandidate; }, set dbCandidate(v) { dbCandidate = v; },
  get dbQuerySync() { return dbQuerySync; }, set dbQuerySync(v) { dbQuerySync = v; },
  get dbDocMap() { return dbDocMap; }, set dbDocMap(v) { dbDocMap = v; },
  get dbAdoptDoc() { return dbAdoptDoc; }, set dbAdoptDoc(v) { dbAdoptDoc = v; },
  get dbTrackNewDoc() { return dbTrackNewDoc; }, set dbTrackNewDoc(v) { dbTrackNewDoc = v; },
  get dbIdKey() { return dbIdKey; }, set dbIdKey(v) { dbIdKey = v; },
  get dbMarkDirty() { return dbMarkDirty; }, set dbMarkDirty(v) { dbMarkDirty = v; },
  get dbWrap() { return dbWrap; }, set dbWrap(v) { dbWrap = v; },
  get dbUnwrap() { return dbUnwrap; }, set dbUnwrap(v) { dbUnwrap = v; },
  get dbSnapshotList() { return dbSnapshotList; }, set dbSnapshotList(v) { dbSnapshotList = v; },
  get makeLazyDocs() { return makeLazyDocs; }, set makeLazyDocs(v) { makeLazyDocs = v; },
  get dbInvalidateDocs() { return dbInvalidateDocs; }, set dbInvalidateDocs(v) { dbInvalidateDocs = v; },
  get dbSettingsNow() { return dbSettingsNow; }, set dbSettingsNow(v) { dbSettingsNow = v; },
  get dbCollectListChange() { return dbCollectListChange; }, set dbCollectListChange(v) { dbCollectListChange = v; },
  get dbPrimarySave() { return dbPrimarySave; }, set dbPrimarySave(v) { dbPrimarySave = v; },
  get dbUpdateBoundStatus() { return dbUpdateBoundStatus; }, set dbUpdateBoundStatus(v) { dbUpdateBoundStatus = v; },
  get dbApplyLight() { return dbApplyLight; }, set dbApplyLight(v) { dbApplyLight = v; },
  get dbInvalidateDocsFromCounts() { return dbInvalidateDocsFromCounts; }, set dbInvalidateDocsFromCounts(v) { dbInvalidateDocsFromCounts = v; },
  get dbBootstrap() { return dbBootstrap; }, set dbBootstrap(v) { dbBootstrap = v; },
  get dbHandleEvent() { return dbHandleEvent; }, set dbHandleEvent(v) { dbHandleEvent = v; },
  get dbSupplierAccounts() { return dbSupplierAccounts; }, set dbSupplierAccounts(v) { dbSupplierAccounts = v; },
  get dbSupplierFinancials() { return dbSupplierFinancials; }, set dbSupplierFinancials(v) { dbSupplierFinancials = v; },
  get decimalPlaces() { return decimalPlaces; }, set decimalPlaces(v) { decimalPlaces = v; },
  get _lastNumWarnAt() { return _lastNumWarnAt; }, set _lastNumWarnAt(v) { _lastNumWarnAt = v; },
  get users() { return users; }, set users(v) { users = v; },
  get unitRecords() { return unitRecords; }, set unitRecords(v) { unitRecords = v; },
  get customUnits() { return customUnits; }, set customUnits(v) { customUnits = v; },
  get deletedItemNumbers() { return deletedItemNumbers; }, set deletedItemNumbers(v) { deletedItemNumbers = v; },
  get savedInvoices() { return savedInvoices; }, set savedInvoices(v) { savedInvoices = v; },
  get salesReturns() { return salesReturns; }, set salesReturns(v) { salesReturns = v; },
  get suppliers() { return suppliers; }, set suppliers(v) { suppliers = v; },
  get supplierPayments() { return supplierPayments; }, set supplierPayments(v) { supplierPayments = v; },
  get supplyInvoices() { return supplyInvoices; }, set supplyInvoices(v) { supplyInvoices = v; },
  get supplierReturns() { return supplierReturns; }, set supplierReturns(v) { supplierReturns = v; },
  get exchangeDocs() { return exchangeDocs; }, set exchangeDocs(v) { exchangeDocs = v; },
  get disposalDocs() { return disposalDocs; }, set disposalDocs(v) { disposalDocs = v; },
  get invoiceSeqCounter() { return invoiceSeqCounter; }, set invoiceSeqCounter(v) { invoiceSeqCounter = v; },
  get receiptSeqCounter() { return receiptSeqCounter; }, set receiptSeqCounter(v) { receiptSeqCounter = v; },
  get returnSeqCounter() { return returnSeqCounter; }, set returnSeqCounter(v) { returnSeqCounter = v; },
  get supplySeqCounter() { return supplySeqCounter; }, set supplySeqCounter(v) { supplySeqCounter = v; },
  get supplierReturnSeqCounter() { return supplierReturnSeqCounter; }, set supplierReturnSeqCounter(v) { supplierReturnSeqCounter = v; },
  get exchangeSeqCounter() { return exchangeSeqCounter; }, set exchangeSeqCounter(v) { exchangeSeqCounter = v; },
  get disposalSeqCounter() { return disposalSeqCounter; }, set disposalSeqCounter(v) { disposalSeqCounter = v; },
  get currentInvoiceItems() { return currentInvoiceItems; }, set currentInvoiceItems(v) { currentInvoiceItems = v; },
  get lastSavedInvoiceId() { return lastSavedInvoiceId; }, set lastSavedInvoiceId(v) { lastSavedInvoiceId = v; },
  get invoiceDesign() { return invoiceDesign; }, set invoiceDesign(v) { invoiceDesign = v; },
  get activeSupplierAccountId() { return activeSupplierAccountId; }, set activeSupplierAccountId(v) { activeSupplierAccountId = v; },
  get userPrefsMap() { return userPrefsMap; }, set userPrefsMap(v) { userPrefsMap = v; },
  get currentUser() { return currentUser; }, set currentUser(v) { currentUser = v; },
  get previousScreenBeforeSettings() { return previousScreenBeforeSettings; }, set previousScreenBeforeSettings(v) { previousScreenBeforeSettings = v; },
  get boundExcelFileHandle() { return boundExcelFileHandle; }, set boundExcelFileHandle(v) { boundExcelFileHandle = v; },
  get _lastBoundStatus() { return _lastBoundStatus; }, set _lastBoundStatus(v) { _lastBoundStatus = v; },
  get _boundWarningHolds() { return _boundWarningHolds; }, set _boundWarningHolds(v) { _boundWarningHolds = v; },
  get _pendingBoundStatus() { return _pendingBoundStatus; }, set _pendingBoundStatus(v) { _pendingBoundStatus = v; },
  get lastLocalSaveAtMs() { return lastLocalSaveAtMs; }, set lastLocalSaveAtMs(v) { lastLocalSaveAtMs = v; },
  get _excelReconcileDone() { return _excelReconcileDone; }, set _excelReconcileDone(v) { _excelReconcileDone = v; },
  get _excelCheckPending() { return _excelCheckPending; }, set _excelCheckPending(v) { _excelCheckPending = v; },
  get _excelOverwriteBlocked() { return _excelOverwriteBlocked; }, set _excelOverwriteBlocked(v) { _excelOverwriteBlocked = v; },
  get _allowEmptyExcelOverwrite() { return _allowEmptyExcelOverwrite; }, set _allowEmptyExcelOverwrite(v) { _allowEmptyExcelOverwrite = v; },
  get _electronExcelPath() { return _electronExcelPath; }, set _electronExcelPath(v) { _electronExcelPath = v; },
  get _electronStartupDone() { return _electronStartupDone; }, set _electronStartupDone(v) { _electronStartupDone = v; },
  get sidebarAutoHideTimer() { return sidebarAutoHideTimer; }, set sidebarAutoHideTimer(v) { sidebarAutoHideTimer = v; },
  get sidebarCountdownInterval() { return sidebarCountdownInterval; }, set sidebarCountdownInterval(v) { sidebarCountdownInterval = v; },
  get sidebarRemainingSec() { return sidebarRemainingSec; }, set sidebarRemainingSec(v) { sidebarRemainingSec = v; },
  get lastLocalSaveFailed() { return lastLocalSaveFailed; }, set lastLocalSaveFailed(v) { lastLocalSaveFailed = v; },
  get permEditTargetName() { return permEditTargetName; }, set permEditTargetName(v) { permEditTargetName = v; },
  get editOwnDataVerified() { return editOwnDataVerified; }, set editOwnDataVerified(v) { editOwnDataVerified = v; },
  get homeCardsActiveKey() { return homeCardsActiveKey; }, set homeCardsActiveKey(v) { homeCardsActiveKey = v; },
  get appBranding() { return appBranding; }, set appBranding(v) { appBranding = v; },
  get topLayoutDraft() { return topLayoutDraft; }, set topLayoutDraft(v) { topLayoutDraft = v; },
  get topLayoutSelected() { return topLayoutSelected; }, set topLayoutSelected(v) { topLayoutSelected = v; },
  get topLayoutHover() { return topLayoutHover; }, set topLayoutHover(v) { topLayoutHover = v; },
  get unitPickerState() { return unitPickerState; }, set unitPickerState(v) { unitPickerState = v; },
  get entryRowKeys() { return entryRowKeys; }, set entryRowKeys(v) { entryRowKeys = v; },
  get entrySellManual() { return entrySellManual; }, set entrySellManual(v) { entrySellManual = v; },
  get entryCurrentGroupKey() { return entryCurrentGroupKey; }, set entryCurrentGroupKey(v) { entryCurrentGroupKey = v; },
  get entryChooserTimer() { return entryChooserTimer; }, set entryChooserTimer(v) { entryChooserTimer = v; },
  get entryChooserShownFor() { return entryChooserShownFor; }, set entryChooserShownFor(v) { entryChooserShownFor = v; },
  get entryVisibleRows() { return entryVisibleRows; }, set entryVisibleRows(v) { entryVisibleRows = v; },
  get entryPrevLoadedGroup() { return entryPrevLoadedGroup; }, set entryPrevLoadedGroup(v) { entryPrevLoadedGroup = v; },
  get entryAutoPrice() { return entryAutoPrice; }, set entryAutoPrice(v) { entryAutoPrice = v; },
  get entryPricingAnchorRow() { return entryPricingAnchorRow; }, set entryPricingAnchorRow(v) { entryPricingAnchorRow = v; },
  get entryLastMarginPct() { return entryLastMarginPct; }, set entryLastMarginPct(v) { entryLastMarginPct = v; },
  get supChooserList() { return supChooserList; }, set supChooserList(v) { supChooserList = v; },
  get saleUnitOverride() { return saleUnitOverride; }, set saleUnitOverride(v) { saleUnitOverride = v; },
  get saleUnitDropdownContext() { return saleUnitDropdownContext; }, set saleUnitDropdownContext(v) { saleUnitDropdownContext = v; },
  get stagedInvoiceLogo() { return stagedInvoiceLogo; }, set stagedInvoiceLogo(v) { stagedInvoiceLogo = v; },
  get stagedInvoiceWatermarkImage() { return stagedInvoiceWatermarkImage; }, set stagedInvoiceWatermarkImage(v) { stagedInvoiceWatermarkImage = v; },
  get currentInvoiceDesignType() { return currentInvoiceDesignType; }, set currentInvoiceDesignType(v) { currentInvoiceDesignType = v; },
  get _pendingPrintJob() { return _pendingPrintJob; }, set _pendingPrintJob(v) { _pendingPrintJob = v; },
  get editRows() { return editRows; }, set editRows(v) { editRows = v; },
  get editPricingAnchorKey() { return editPricingAnchorKey; }, set editPricingAnchorKey(v) { editPricingAnchorKey = v; },
  get editLastMarginPct() { return editLastMarginPct; }, set editLastMarginPct(v) { editLastMarginPct = v; },
  get exchangeChooserActive() { return exchangeChooserActive; }, set exchangeChooserActive(v) { exchangeChooserActive = v; },
  get currentSupplierReturnItems() { return currentSupplierReturnItems; }, set currentSupplierReturnItems(v) { currentSupplierReturnItems = v; },
  get lastSavedSupplierReturnNo() { return lastSavedSupplierReturnNo; }, set lastSavedSupplierReturnNo(v) { lastSavedSupplierReturnNo = v; },
  get supRetTargetKey() { return supRetTargetKey; }, set supRetTargetKey(v) { supRetTargetKey = v; },
  get supRetPricing() { return supRetPricing; }, set supRetPricing(v) { supRetPricing = v; },
  get supRetReportSupplierId() { return supRetReportSupplierId; }, set supRetReportSupplierId(v) { supRetReportSupplierId = v; },
  get supplierReturnEditNo() { return supplierReturnEditNo; }, set supplierReturnEditNo(v) { supplierReturnEditNo = v; },
  get supplierReturnEditLines() { return supplierReturnEditLines; }, set supplierReturnEditLines(v) { supplierReturnEditLines = v; },
  get exRowKeys() { return exRowKeys; }, set exRowKeys(v) { exRowKeys = v; },
  get exSellManual() { return exSellManual; }, set exSellManual(v) { exSellManual = v; },
  get exVisibleRows() { return exVisibleRows; }, set exVisibleRows(v) { exVisibleRows = v; },
  get exCurrentGroupKey() { return exCurrentGroupKey; }, set exCurrentGroupKey(v) { exCurrentGroupKey = v; },
  get exPrevLoadedGroup() { return exPrevLoadedGroup; }, set exPrevLoadedGroup(v) { exPrevLoadedGroup = v; },
  get exPricingAnchorRow() { return exPricingAnchorRow; }, set exPricingAnchorRow(v) { exPricingAnchorRow = v; },
  get currentExchangeItems() { return currentExchangeItems; }, set currentExchangeItems(v) { currentExchangeItems = v; },
  get lastSavedExchangeNo() { return lastSavedExchangeNo; }, set lastSavedExchangeNo(v) { lastSavedExchangeNo = v; },
  get exAutoPrice() { return exAutoPrice; }, set exAutoPrice(v) { exAutoPrice = v; },
  get exchangeEditNo() { return exchangeEditNo; }, set exchangeEditNo(v) { exchangeEditNo = v; },
  get exchangeEditLines() { return exchangeEditLines; }, set exchangeEditLines(v) { exchangeEditLines = v; },
  get currentMovements() { return currentMovements; }, set currentMovements(v) { currentMovements = v; },
  get currentMovementsMeta() { return currentMovementsMeta; }, set currentMovementsMeta(v) { currentMovementsMeta = v; },
  get uiConfirmResolver() { return uiConfirmResolver; }, set uiConfirmResolver(v) { uiConfirmResolver = v; },
  get rangeActionState() { return rangeActionState; }, set rangeActionState(v) { rangeActionState = v; },
  get currentReturnItems() { return currentReturnItems; }, set currentReturnItems(v) { currentReturnItems = v; },
  get lastSavedReturnNo() { return lastSavedReturnNo; }, set lastSavedReturnNo(v) { lastSavedReturnNo = v; },
  get returnTargetKey() { return returnTargetKey; }, set returnTargetKey(v) { returnTargetKey = v; },
  get returnPricing() { return returnPricing; }, set returnPricing(v) { returnPricing = v; },
  get returnEditNo() { return returnEditNo; }, set returnEditNo(v) { returnEditNo = v; },
  get returnEditLines() { return returnEditLines; }, set returnEditLines(v) { returnEditLines = v; },
  get _syncRunning() { return _syncRunning; }, set _syncRunning(v) { _syncRunning = v; },
  get _syncAgain() { return _syncAgain; }, set _syncAgain(v) { _syncAgain = v; },
  get _lastExcelSyncWarnAt() { return _lastExcelSyncWarnAt; }, set _lastExcelSyncWarnAt(v) { _lastExcelSyncWarnAt = v; },
  get _lastExcelFingerprint() { return _lastExcelFingerprint; }, set _lastExcelFingerprint(v) { _lastExcelFingerprint = v; },
  get _excelExpectedHash() { return _excelExpectedHash; }, set _excelExpectedHash(v) { _excelExpectedHash = v; },
  get _excelExpectedPath() { return _excelExpectedPath; }, set _excelExpectedPath(v) { _excelExpectedPath = v; },
  get _dbMode() { return _dbMode; }, set _dbMode(v) { _dbMode = v; },
  get _dbShared() { return _dbShared; }, set _dbShared(v) { _dbShared = v; },
  get _dbRevision() { return _dbRevision; }, set _dbRevision(v) { _dbRevision = v; },
  get _dbMirror() { return _dbMirror; }, set _dbMirror(v) { _dbMirror = v; },
  get _dbCounts() { return _dbCounts; }, set _dbCounts(v) { _dbCounts = v; },
  get _dbBootstrapped() { return _dbBootstrapped; }, set _dbBootstrapped(v) { _dbBootstrapped = v; },
  get _dbSettingsSnap() { return _dbSettingsSnap; }, set _dbSettingsSnap(v) { _dbSettingsSnap = v; },
  get _dbAccountsCache() { return _dbAccountsCache; }, set _dbAccountsCache(v) { _dbAccountsCache = v; },
  get _dbAccountsRevision() { return _dbAccountsRevision; }, set _dbAccountsRevision(v) { _dbAccountsRevision = v; },
  get SoundFX() { return SoundFX; },
  get STORAGE_KEYS() { return STORAGE_KEYS; },
  get UNIT_CATALOG() { return UNIT_CATALOG; },
  get UNIT_BY_KEY() { return UNIT_BY_KEY; },
  get DEFAULT_UNIT_FACTORS() { return DEFAULT_UNIT_FACTORS; },
  get MAX_ENTRY_UNIT_ROWS() { return MAX_ENTRY_UNIT_ROWS; },
  get PASSWORD_ITERATIONS() { return PASSWORD_ITERATIONS; },
  get corruptStorageKeys() { return corruptStorageKeys; },
  get _persistentWarnings() { return _persistentWarnings; },
  get DEFAULT_ADMIN_USER() { return DEFAULT_ADMIN_USER; },
  get _dbCandidateBoot() { return _dbCandidateBoot; },
  get DEFAULT_COLORS() { return DEFAULT_COLORS; },
  get DEFAULT_PREFS() { return DEFAULT_PREFS; },
  get _startupLocalSaveAtMs() { return _startupLocalSaveAtMs; },
  get UNSYNCED_KEY() { return UNSYNCED_KEY; },
  get _electronExcel() { return _electronExcel; },
  get DEFAULT_SIDEBAR_ORDER() { return DEFAULT_SIDEBAR_ORDER; },
  get SIDEBAR_LABELS() { return SIDEBAR_LABELS; },
  get SCREEN_TITLE_PREFIX() { return SCREEN_TITLE_PREFIX; },
  get PERM_CATALOG() { return PERM_CATALOG; },
  get PERM_LABELS() { return PERM_LABELS; },
  get PERM_LEGACY_DEFAULT() { return PERM_LEGACY_DEFAULT; },
  get SCREEN_PERM() { return SCREEN_PERM; },
  get PERM_ALIAS() { return PERM_ALIAS; },
  get BULK_PERM() { return BULK_PERM; },
  get PERM_BY_HANDLER() { return PERM_BY_HANDLER; },
  get PERM_BY_ID() { return PERM_BY_ID; },
  get VIEW_PERM_KEYS() { return VIEW_PERM_KEYS; },
  get NAV_SCREEN_PERM() { return NAV_SCREEN_PERM; },
  get HOME_TILES() { return HOME_TILES; },
  get HOME_CARD_FONTS() { return HOME_CARD_FONTS; },
  get HOME_CARD_SIZE_MIN() { return HOME_CARD_SIZE_MIN; },
  get HOME_CARD_SIZE_MAX() { return HOME_CARD_SIZE_MAX; },
  get HOME_CARD_FONT_MIN() { return HOME_CARD_FONT_MIN; },
  get HOME_CARD_FONT_MAX() { return HOME_CARD_FONT_MAX; },
  get HOME_CARD_FONT_DEFAULT() { return HOME_CARD_FONT_DEFAULT; },
  get FONT_FAMILIES() { return FONT_FAMILIES; },
  get TABLE_COLOR_DEFS() { return TABLE_COLOR_DEFS; },
  get BRANDING_KEY() { return BRANDING_KEY; },
  get DEFAULT_BRANDING() { return DEFAULT_BRANDING; },
  get TOP_ITEMS() { return TOP_ITEMS; },
  get DEFAULT_TOP_ORDER() { return DEFAULT_TOP_ORDER; },
  get DEFAULT_TOP_LAYOUT() { return DEFAULT_TOP_LAYOUT; },
  get clamp01() { return clamp01; },
  get UNIT_SCALE_SCREENS() { return UNIT_SCALE_SCREENS; },
  get UNIT_SCALE_DEFAULT() { return UNIT_SCALE_DEFAULT; },
  get UNIT_SCALE_MIN() { return UNIT_SCALE_MIN; },
  get UNIT_SCALE_MAX() { return UNIT_SCALE_MAX; },
  get TOAST_DEFAULTS() { return TOAST_DEFAULTS; },
  get THEME_PRESETS() { return THEME_PRESETS; },
  get I18N() { return I18N; },
  get ENTRY_ROWS() { return ENTRY_ROWS; },
  get STOCK_EPS() { return STOCK_EPS; },
  get INVOICE_FONTS() { return INVOICE_FONTS; },
  get INVOICE_BORDERS() { return INVOICE_BORDERS; },
  get DEFAULT_INVOICE_TYPE_DESIGN() { return DEFAULT_INVOICE_TYPE_DESIGN; },
  get INVOICE_DESIGN_TYPES() { return INVOICE_DESIGN_TYPES; },
  get INVOICE_DESIGN_TYPE_LABELS() { return INVOICE_DESIGN_TYPE_LABELS; },
  get DEFAULT_INVOICE_DESIGN() { return DEFAULT_INVOICE_DESIGN; },
  get INVOICE_LOGO_POSITIONS() { return INVOICE_LOGO_POSITIONS; },
  get INVOICE_WATERMARK_TYPES() { return INVOICE_WATERMARK_TYPES; },
  get EX_ROWS() { return EX_ROWS; },
  get MOVEMENT_LABELS() { return MOVEMENT_LABELS; },
  get SYS_SHEET() { return SYS_SHEET; },
  get SYS_CHUNK() { return SYS_CHUNK; },
  get NAME_GUARD_FIELDS() { return NAME_GUARD_FIELDS; },
  get _uiConfirmQueue() { return _uiConfirmQueue; },
  get _openStack() { return _openStack; },
  get _isOpenLayer() { return _isOpenLayer; },
  get RANGE_SECTIONS() { return RANGE_SECTIONS; },
  get PR_TH() { return PR_TH; },
  get BULK_TABLES() { return BULK_TABLES; },
  get BULK_RX() { return BULK_RX; },
  get BULK_REPORT_BODIES() { return BULK_REPORT_BODIES; },
  get tickUi() { return tickUi; },
  get HANDLE_DB() { return HANDLE_DB; },
  get HANDLE_STORE() { return HANDLE_STORE; },
  get HANDLE_KEY() { return HANDLE_KEY; },
  get SYSTEM_RECORD_KEYS() { return SYSTEM_RECORD_KEYS; },
  get _shownElectronExcelWarnings() { return _shownElectronExcelWarnings; },
  get _dbBridge() { return _dbBridge; },
  get _dbDocs() { return _dbDocs; },
  get _dbDocSaved() { return _dbDocSaved; },
  get _dbDirty() { return _dbDirty; },
  get _dbDeleted() { return _dbDeleted; },
  get _dbListSnap() { return _dbListSnap; },
  get _dbRawOf() { return _dbRawOf; },
  get _dbProxyOf() { return _dbProxyOf; },
  get DB_DOC_COLLECTIONS() { return DB_DOC_COLLECTIONS; },
});
