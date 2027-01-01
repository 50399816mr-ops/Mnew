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
