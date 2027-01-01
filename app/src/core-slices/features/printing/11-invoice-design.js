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
