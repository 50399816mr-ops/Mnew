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


