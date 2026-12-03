/* ERLY Handwriting Studio (v53) — core: namespace, document model, history, storage.

   Document model
     notebook { id, title, created, updated, pages: [page], pinned, folder, tags: [], thumb }
     page     { id, name, paper, paperOpt, size, orient, w, h, layers: [{ id, name, visible, locked, opacity, items }], active }
     item     { id, t: 'stroke' | 'erase' | 'shape' | 'text' | 'image' | 'fn' | 'graph' | 'stamp' | 'sci' | 'measure' | 'note' | 'guide', … }
   Items are never mutated in place once committed: edits replace them, so an undo snapshot of a page is just its
   layer arrays (cheap shallow copies).

   History is ONE timeline per notebook: page edits (ink, erasing, moving, layers, paper) and page operations (add,
   duplicate, delete, reorder, rename) are undone in the order they happened, even across pages.

   Storage — local only. Autosave is ON by default and writes to this browser's IndexedDB (database “erly-hws”):
     notebooks  one record per notebook (debounced 600 ms after each change, and when the tab is hidden or closed)
     versions   up to 20 snapshots per notebook (on opening, and at most every 4 minutes while you work)
     trash      deleted notebooks, restorable for 30 days
     inbox      things sent from the Learning Studio
   Nothing is uploaded and there is no cloud sync. The student can switch to “this visit only” in My work. */
(function () {
  'use strict';
  const H = window.HWS = window.HWS || {};
  H.T = (en, ar) => (window.I18N && I18N.lang === 'ar' && ar ? ar : en);
  H.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  H.uid = p => (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  H.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  H.reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('a11y-still');
  const bus = {}; H.on = (e, f) => (bus[e] = bus[e] || []).push(f); H.emit = (e, d) => (bus[e] || []).forEach(f => { try { f(d); } catch (err) { console.error(err); } });

  /* ---------- page sizes: real paper proportions. 1 mm = 1600/297 px, so A4 landscape is the familiar 1600 × 1131 ---------- */
  H.PX_PER_MM = 1600 / 297;
  H.FORMATS = { a4: [297, 210, 'A4'], a5: [210, 148, 'A5'], letter: [279.4, 215.9, 'US Letter'], legal: [355.6, 215.9, 'US Legal'], square: [241.3, 241.3, H.T('Square', 'مربع')], wide: [356.4, 200.5, '16:9'] };
  // legacy size keys from v24 notebooks
  const LEGACY = { landscape: ['a4', 'landscape'], portrait: ['a4', 'portrait'], square: ['square', 'landscape'], wide: ['wide', 'landscape'] };
  H.pageDims = (fmt, orient, custom) => { let w, h; if (fmt === 'custom' && custom) { w = custom[0]; h = custom[1]; } else { const f = H.FORMATS[fmt] || H.FORMATS.a4; w = f[0]; h = f[1]; } if ((orient === 'portrait') === (w > h)) [w, h] = [h, w]; return [Math.round(w * H.PX_PER_MM), Math.round(h * H.PX_PER_MM)]; };
  H.SIZES = { landscape: [1600, 1131], portrait: [1131, 1600], square: [1300, 1300], wide: [1920, 1080] };
  H.newPage = (paper = 'ruled', size = 'a4', name, orient) => {
    if (LEGACY[size]) { orient = orient || LEGACY[size][1]; size = LEGACY[size][0]; }
    const [w, h] = H.pageDims(size, orient || 'landscape'); const L = { id: H.uid('l'), name: H.T('Layer 1', 'طبقة 1'), visible: true, items: [] };
    return { id: H.uid('p'), name: name || '', paper, paperOpt: {}, size, orient: orient || 'landscape', w, h, layers: [L], active: L.id };
  };
  H.newNotebook = (title, paper, size, orient) => ({ id: H.uid('n'), title: title || H.T('Untitled notebook', 'دفتر بلا عنوان'), created: Date.now(), updated: Date.now(), pages: [H.newPage(paper, size, '', orient)], pinned: false, folder: '', tags: [] });
  H.layer = (page, id) => page.layers.find(l => l.id === (id || page.active)) || page.layers[0];
  H.allItems = page => page.layers.filter(l => l.visible).flatMap(l => l.items);
  // v24 → v53: fill in fields older notebooks do not have
  H.upgrade = nb => { nb.tags = nb.tags || []; nb.folder = nb.folder || ''; nb.pinned = !!nb.pinned; nb.pages.forEach(p => { p.paperOpt = p.paperOpt || {}; if (LEGACY[p.size]) { p.orient = LEGACY[p.size][1]; p.size = LEGACY[p.size][0]; } p.orient = p.orient || (p.w >= p.h ? 'landscape' : 'portrait'); p.layers.forEach(l => { if (l.opacity == null) l.opacity = 1; }); }); return nb; };

  /* ---------- history: one timeline per notebook ---------- */
  let undoS = [], redoS = [];
  const snap = page => ({ layers: page.layers.map(l => Object.assign({}, l, { items: l.items.slice() })), active: page.active, paper: page.paper, paperOpt: Object.assign({}, page.paperOpt), w: page.w, h: page.h, size: page.size, orient: page.orient, name: page.name });
  const apply = (page, s) => Object.assign(page, s);
  const pagesSnap = () => ({ pages: H.nb.pages.slice(), ix: H.state ? H.state.pageIx : 0 });
  const push = e => { undoS.push(e); if (undoS.length > 300) undoS.shift(); redoS = []; H.emit('history'); };
  H.checkpoint = page => push({ pid: page.id, s: snap(page) });
  H.checkpointPages = () => push({ pages: pagesSnap() });
  H.resetHistory = () => { undoS = []; redoS = []; H.emit('history'); };
  function step(from, to) {
    const e = from.pop(); if (!e) return false; const nb = H.nb;
    if (e.pid) { const page = nb.pages.find(p => p.id === e.pid); if (!page) return step(from, to); to.push({ pid: page.id, s: snap(page) }); apply(page, e.s); H.emit('history'); return { pageId: page.id }; }
    to.push({ pages: pagesSnap() }); nb.pages = e.pages.pages.slice(); H.emit('history'); return { pages: true, ix: e.pages.ix };
  }
  H.undo = () => step(undoS, redoS); H.redo = () => step(redoS, undoS);
  H.canUndo = () => undoS.length > 0; H.canRedo = () => redoS.length > 0; H.historySize = () => [undoS.length, redoS.length];

  /* ---------- preferences (not notebook content): always kept in localStorage ---------- */
  const PREF = 'erly-hws-prefs';
  const DEF = { consent: 'device', recent: [], favs: ['#1c1b19', '#1f4fd1', '#c8341f'], palettes: [], brush: 'fountain', size: 4, paper: 'ruled', lastId: null, lastPage: 0, lastMode: 'write', presets: [], density: 'comfortable', contrast: false, shapeAssist: true, snap: false };
  H.prefs = (() => { try { const p = Object.assign({}, DEF, JSON.parse(localStorage.getItem(PREF) || '{}')); if (!p.consent) p.consent = 'device'; return p; } catch (e) { return Object.assign({}, DEF); } })();
  H.savePrefs = () => { try { localStorage.setItem(PREF, JSON.stringify(H.prefs)); } catch (e) { /* storage blocked: prefs last this visit */ } };

  /* ---------- IndexedDB ---------- */
  const DB = 'erly-hws', VER = 2; let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => { if (!('indexedDB' in window)) return rej(new Error('no-idb')); const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => { const d = r.result; ['notebooks', 'inbox', 'trash'].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' }); }); if (!d.objectStoreNames.contains('versions')) d.createObjectStore('versions', { keyPath: 'vid' }).createIndex('nb', 'nb'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked')); }));
  const tx = (store, mode, fn) => open().then(d => new Promise((res, rej) => { const t = d.transaction(store, mode), s = t.objectStore(store); const out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }));
  const clone = o => JSON.parse(JSON.stringify(o));
  H.store = {
    enabled: () => H.prefs.consent === 'device',
    list: () => tx('notebooks', 'readonly', s => s.getAll()).then(a => (a || []).sort((x, y) => y.updated - x.updated)),
    get: id => tx('notebooks', 'readonly', s => s.get(id)),
    put: nb => tx('notebooks', 'readwrite', s => s.put(clone(nb))),
    // deleting moves a notebook to the trash; it can be restored for 30 days
    del: id => H.store.get(id).then(nb => nb ? tx('trash', 'readwrite', s => s.put(Object.assign(nb, { deletedAt: Date.now() }))).then(() => tx('notebooks', 'readwrite', s => s.delete(id))) : null),
    trash: () => tx('trash', 'readonly', s => s.getAll()).then(a => (a || []).sort((x, y) => y.deletedAt - x.deletedAt)),
    restore: id => tx('trash', 'readonly', s => s.get(id)).then(nb => { if (!nb) return null; delete nb.deletedAt; nb.updated = Date.now(); return H.store.put(nb).then(() => tx('trash', 'readwrite', s => s.delete(id))).then(() => nb); }),
    purge: id => tx('trash', 'readwrite', s => s.delete(id)),
    purgeOld: () => H.store.trash().then(a => Promise.all(a.filter(n => Date.now() - n.deletedAt > 30 * 864e5).map(n => H.store.purge(n.id)))),
    clearAll: () => Promise.all(['notebooks', 'inbox', 'trash', 'versions'].map(n => tx(n, 'readwrite', s => s.clear()))),
    inbox: () => tx('inbox', 'readonly', s => s.getAll()), inboxDel: id => tx('inbox', 'readwrite', s => s.delete(id)),
    estimate: () => (navigator.storage && navigator.storage.estimate ? navigator.storage.estimate() : Promise.resolve(null)),
    persist: () => (navigator.storage && navigator.storage.persist ? navigator.storage.persist().catch(() => false) : Promise.resolve(false))
  };
  /* ---------- versions: snapshots you can go back to ---------- */
  H.versions = {
    list: nbId => tx('versions', 'readonly', s => s.index('nb').getAll(nbId)).then(a => (a || []).sort((x, y) => y.at - x.at)),
    add: (nb, why) => { if (!H.store.enabled()) return Promise.resolve(); const v = { vid: H.uid('v'), nb: nb.id, at: Date.now(), why: why || 'auto', title: nb.title, pages: nb.pages.length, data: clone(Object.assign({}, nb, { thumb: undefined })) };
      return tx('versions', 'readwrite', s => s.put(v)).then(() => H.versions.list(nb.id)).then(a => Promise.all(a.slice(20).map(o => tx('versions', 'readwrite', s => s.delete(o.vid))))).then(() => { H.lastVersionAt = Date.now(); }); },
    get: vid => tx('versions', 'readonly', s => s.get(vid))
  };

  /* ---------- autosave: debounced, visible, never silent about failure ---------- */
  let saveT = 0, saving = null, again = false; H.saveState = 'saved';
  H.dirty = nb => { nb.updated = Date.now(); H.saveState = H.store.enabled() ? 'pending' : 'memory'; H.emit('save', H.saveState); if (!H.store.enabled()) return; clearTimeout(saveT); saveT = setTimeout(() => H.flush(nb), 600); };
  H.flush = nb => {
    nb = nb || H.nb; if (!nb || !H.store.enabled()) return Promise.resolve(); clearTimeout(saveT);
    if (saving) { again = true; return saving; }
    H.saveState = 'saving'; H.emit('save', 'saving'); if (H.beforeSave) { try { H.beforeSave(nb); } catch (e) { /* thumbnail is optional */ } }
    saving = H.store.put(nb).then(() => { H.saveState = 'saved'; H.savedAt = Date.now(); H.prefs.lastId = nb.id; H.savePrefs(); H.emit('save', 'saved');
      if (!H.lastVersionAt || Date.now() - H.lastVersionAt > 4 * 60000) return H.versions.add(nb, 'auto').catch(() => {}); })
      .catch(err => { H.saveState = 'error'; H.saveError = err && (err.name || err.message); H.emit('save', 'error'); })
      .finally(() => { saving = null; if (again) { again = false; H.flush(nb); } });
    return saving;
  };
  const leave = () => { if (H.nb && (H.saveState === 'pending' || H.saveState === 'saving')) H.flush(H.nb); };
  addEventListener('pagehide', leave); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leave(); });
  // the browser asks before leaving only while a save is genuinely still pending
  addEventListener('beforeunload', e => { if (H.store.enabled() && H.saveState === 'pending') { H.flush(H.nb); e.preventDefault(); e.returnValue = ''; } });
})();
