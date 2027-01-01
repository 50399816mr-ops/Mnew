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
