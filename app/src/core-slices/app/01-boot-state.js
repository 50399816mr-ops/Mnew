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
