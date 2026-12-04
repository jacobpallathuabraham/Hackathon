/* ERLY Handwriting Studio (v53) — the canvas: viewport, input, tools and rendering.

   Rendering. Two stacked canvases. BASE holds the page (paper + committed ink, layer by layer, each layer composited
   with its own opacity so the pixel eraser only removes ink from its own layer). LIVE holds what is moving: the stroke
   being written, previews, selection handles, rulers. A finished stroke on the top layer is painted straight onto the
   base (incremental) instead of redrawing the whole page; anything else redraws the base once.
   Latency. The live stroke is drawn from every coalesced pointer sample (desynchronized context where allowed), and the
   browser's predicted samples are drawn a little ahead of the pen; predictions are never saved.
   Input. Pointer Events for mouse, finger and stylus. Pressure and tilt are recorded only when a stylus reports them.
   Two fingers pan and pinch-zoom. Once a stylus has been used, touch never draws (palm rejection).
   Tools act on the active layer; locked items and locked layers are never changed by a tool. */
(function () {
  'use strict';
  const H = window.HWS, T = H.T;

  H.renderPage = (g, page, scale, o = {}) => {
    g.save(); g.scale(scale, scale); if (!o.noPaper) H.drawPaper(g, page, scale); g.restore();
    const lay = document.createElement('canvas'); lay.width = g.canvas.width; lay.height = g.canvas.height; const lg = lay.getContext('2d');
    page.layers.forEach(L => { if (!L.visible) return; lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, lay.width, lay.height); lg.setTransform(scale, 0, 0, scale, o.ox || 0, o.oy || 0); L.items.forEach(it => H.render(lg, it, page, { dark: H.paperDark(page.paper), redraw: o.redraw })); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = L.opacity == null ? 1 : L.opacity; g.drawImage(lay, 0, 0); g.restore(); });
    lay.width = lay.height = 0;
  };
  const PATHK = new Set(['line', 'arrow', 'darrow', 'curve', 'bezier', 'poly', 'leader']);

  H.Canvas = function (host, api) {
    const vp = document.createElement('div'); vp.className = 'hws-vp'; vp.tabIndex = 0; vp.setAttribute('role', 'application'); vp.setAttribute('aria-roledescription', T('drawing canvas', 'لوحة رسم'));
    vp.setAttribute('aria-label', T('Writing canvas. Draw with a mouse, finger or stylus. Arrow keys pan (or nudge a selection); + and − zoom; press ? for all shortcuts.', 'لوحة الكتابة'));
    vp.innerHTML = '<canvas class="hws-base"></canvas><canvas class="hws-live"></canvas><div class="hws-over"></div>'; host.appendChild(vp);
    const base = vp.querySelector('.hws-base'), live = vp.querySelector('.hws-live'), over = vp.querySelector('.hws-over');
    const bg = base.getContext('2d'), lg = live.getContext('2d', { desynchronized: true }) || live.getContext('2d');
    let dpr = 1, VW = 0, VH = 0, zoom = 1, px = 0, py = 0, needBase = true, needLive = true, raf = 0, fastItem = null;
    let cur = null, pred = [], sel = [], drag = null, penSeen = false, touches = new Map(), pinch = null, hoverPt = null, spaceDown = false, preview = [], guides = [], hoverHits = [];
    const rulers = { ruler: null, protractor: null };
    const page = () => api.page(), tool = () => api.tool();
    const S2W = (x, y) => [(x - px) / zoom, (y - py) / zoom], W2S = (x, y) => [x * zoom + px, y * zoom + py];
    const evPt = e => { const r = vp.getBoundingClientRect(); return S2W(e.clientX - r.left, e.clientY - r.top); };
    const stats = { full: 0, fast: 0, lastMs: 0 };

    function size() { const r = vp.getBoundingClientRect(); dpr = Math.min(2.5, devicePixelRatio || 1); const ow = VW, oh = VH; VW = Math.max(50, r.width); VH = Math.max(50, r.height); [base, live].forEach(c => { c.width = Math.round(VW * dpr); c.height = Math.round(VH * dpr); c.style.width = VW + 'px'; c.style.height = VH + 'px'; });
      if (ow && oh) { px += (VW - ow) / 2; py += (VH - oh) / 2; } needBase = needLive = true; tick(); }
    const ro = new ResizeObserver(size); ro.observe(vp);
    function fit() { const p = page(), m = VW < 700 ? 16 : 36; zoom = Math.min((VW - m * 2) / p.w, (VH - m * 2) / p.h); px = (VW - p.w * zoom) / 2; py = (VH - p.h * zoom) / 2; changed(); }
    function fitWidth() { const p = page(), m = VW < 700 ? 12 : 28; zoom = (VW - m * 2) / p.w; px = m; py = m; clampView(); changed(); }
    function actual() { const [cx, cy] = S2W(VW / 2, VH / 2); zoom = 1; px = VW / 2 - cx; py = VH / 2 - cy; clampView(); changed(); }
    function zoomAt(f, sx = VW / 2, sy = VH / 2) { const [wx, wy] = S2W(sx, sy); zoom = H.clamp(zoom * f, 0.1, 8); px = sx - wx * zoom; py = sy - wy * zoom; clampView(); changed(); }
    function clampView() { const p = page(), m = 80; px = H.clamp(px, Math.min(m, VW - p.w * zoom - m), Math.max(m, VW - m)); py = H.clamp(py, Math.min(m, VH - p.h * zoom - m), Math.max(m, VH - m)); }
    function changed() { needBase = needLive = true; tick(); api.onView && api.onView(zoom); }
    function tick() { if (!raf) raf = requestAnimationFrame(frame); }
    function frame() { raf = 0; if (needBase) { fastItem = null; drawBase(); } else if (fastItem) drawFast(); if (needLive) drawLive(); }

    /* ---------- base: paper + committed layers ---------- */
    const lay = document.createElement('canvas');
    function drawBase() {
      needBase = false; const t0 = performance.now(), p = page(), s = zoom * dpr, ox = px * dpr, oy = py * dpr;
      bg.setTransform(1, 0, 0, 1, 0, 0); bg.clearRect(0, 0, base.width, base.height);
      bg.save(); bg.shadowColor = 'rgba(0,0,0,.22)'; bg.shadowBlur = 28 * dpr; bg.shadowOffsetY = 8 * dpr; bg.fillStyle = H.paperBg(p.paper, p.paperOpt); bg.fillRect(ox, oy, p.w * s, p.h * s); bg.restore();
      bg.save(); bg.translate(ox, oy); bg.scale(s, s); bg.beginPath(); bg.rect(0, 0, p.w, p.h); bg.clip(); H.drawPaper(bg, p, s); bg.restore();
      if (lay.width !== base.width || lay.height !== base.height) { lay.width = base.width; lay.height = base.height; }
      const hidden = new Set(drag && (drag.mode === 'move' || drag.mode === 'scale' || drag.mode === 'rotate' || drag.mode === 'vertex') ? sel : []);
      // A layer at full opacity with no pixel-eraser marks is painted straight onto the page, so multiply / darken
      // instruments (pencil, marker, highlighter, watercolour) blend with the paper exactly as they do while drawing.
      // Other layers keep their own offscreen image (needed for layer opacity and for erasing only that layer).
      topCache = null; const topL = p.layers.filter(l => l.visible).pop();
      p.layers.forEach(L => { if (!L.visible) return; const direct = isDirect(L), g = direct ? bg : lay.getContext('2d'); if (!direct) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, lay.width, lay.height); } g.save(); g.setTransform(s, 0, 0, s, ox, oy); g.beginPath(); g.rect(0, 0, p.w, p.h); g.clip();
        // only items inside the visible part of the page are drawn
        const vx0 = -ox / s, vy0 = -oy / s, vx1 = vx0 + base.width / s, vy1 = vy0 + base.height / s;
        L.items.forEach(it => { if (hidden.has(it.id)) return; const bb = H.bbox(it, p); if (bb[2] < vx0 || bb[0] > vx1 || bb[3] < vy0 || bb[1] > vy1) return; H.render(g, it, p, { dark: H.paperDark(p.paper), redraw: () => { needBase = true; tick(); } }); });
        g.restore(); if (!direct) { if (L === topL) { /* keep what is under the top layer, and the top layer's own image, so a new stroke can be added exactly without a full redraw */
            if (under.width !== base.width || under.height !== base.height) { under.width = base.width; under.height = base.height; } const u = under.getContext('2d'); u.setTransform(1, 0, 0, 1, 0, 0); u.clearRect(0, 0, under.width, under.height); u.drawImage(base, 0, 0); topCache = L.id; }
          bg.globalAlpha = L.opacity == null ? 1 : L.opacity; bg.drawImage(lay, 0, 0); bg.globalAlpha = 1; } });
      stats.full++; stats.lastMs = performance.now() - t0;
    }
    const under = document.createElement('canvas'); let topCache = null;
    function isDirect(L) { return (L.opacity == null || L.opacity >= 1) && !L.items.some(i => i.t === 'erase'); }
    // a finished stroke on the top layer is painted onto the existing page image instead of redrawing everything
    // (only for a directly painted layer — then the result is identical to a full redraw)
    function drawFast() { const t0 = performance.now(), it = fastItem, p = page(), s = zoom * dpr, L = H.layer(p); fastItem = null; bg.save(); bg.setTransform(s, 0, 0, s, px * dpr, py * dpr); bg.beginPath(); bg.rect(0, 0, p.w, p.h); bg.clip(); const opts = { dark: H.paperDark(p.paper), redraw: () => { needBase = true; tick(); } };
      if (isDirect(L)) H.render(bg, it, p, opts);
      else if (topCache === L.id) { /* a translucent layer, or one with pixel-eraser marks: add the stroke to the layer's own image and recomposite it over what is underneath — identical to a full redraw */
        const g = lay.getContext('2d'); g.save(); g.setTransform(s, 0, 0, s, px * dpr, py * dpr); g.beginPath(); g.rect(0, 0, p.w, p.h); g.clip(); H.render(g, it, p, opts); g.restore(); bg.setTransform(1, 0, 0, 1, 0, 0); bg.globalCompositeOperation = 'copy'; bg.drawImage(under, 0, 0); bg.globalCompositeOperation = 'source-over'; bg.globalAlpha = L.opacity == null ? 1 : L.opacity; bg.drawImage(lay, 0, 0); }
      else { bg.restore(); drawBase(); return; }
      bg.restore(); stats.fast++; stats.lastMs = performance.now() - t0; }
    /* ---------- live: what is moving ---------- */
    const ACC = '#3446d4';
    function drawLive() {
      needLive = false; const p = page(); lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, live.width, live.height); const s = zoom * dpr; lg.setTransform(s, 0, 0, s, px * dpr, py * dpr);
      const px1 = 1 / zoom;
      if (hoverHits.length) { lg.save(); lg.globalAlpha = 0.55; hoverHits.forEach(it => { const bb = H.bbox(it, p); lg.strokeStyle = '#d23a2a'; lg.lineWidth = 2 * px1; lg.setLineDash([4 * px1, 3 * px1]); lg.strokeRect(bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1]); }); lg.restore(); }
      const blend = cur && cur.t === 'stroke' && isDirect(H.layer(p)) ? H.strokeBlend(cur, H.paperDark(p.paper)) : 'normal'; if (live.style.mixBlendMode !== blend) live.style.mixBlendMode = blend === 'normal' ? '' : blend; // the live stroke blends with the page exactly as the committed one will
      if (cur) { const show = pred.length ? Object.assign({}, cur, { pts: cur.pts.concat(pred) }) : cur; if (cur.t === 'erase') { lg.strokeStyle = 'rgba(200,60,60,.35)'; lg.lineWidth = cur.size; lg.lineCap = 'round'; lg.lineJoin = 'round'; lg.beginPath(); show.pts.forEach((q, i) => (i ? lg.lineTo(q[0], q[1]) : lg.moveTo(q[0], q[1]))); lg.stroke(); } else { lg.save(); lg.globalAlpha = H.layer(p).opacity == null ? 1 : H.layer(p).opacity; H.render(lg, show, p, { dark: H.paperDark(p.paper) }); lg.restore(); } }
      preview.forEach(it => { lg.save(); lg.globalAlpha = 0.85; H.render(lg, it, p, {}); lg.restore(); });
      if (drag && drag.preview) H.render(lg, drag.preview, p, {});
      if (drag && (drag.mode === 'marquee')) { lg.setLineDash([6 * px1, 5 * px1]); lg.strokeStyle = ACC; lg.lineWidth = 1.2 * px1; lg.fillStyle = 'rgba(52,70,212,.07)'; const [a, b] = drag.box; lg.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); lg.strokeRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); lg.setLineDash([]); }
      if (drag && (drag.mode === 'lasso' || drag.mode === 'areaErase')) { lg.setLineDash([6 * px1, 5 * px1]); lg.strokeStyle = drag.mode === 'areaErase' ? '#d23a2a' : ACC; lg.fillStyle = drag.mode === 'areaErase' ? 'rgba(210,58,42,.08)' : 'rgba(52,70,212,.06)'; lg.lineWidth = 1.4 * px1; lg.beginPath(); drag.path.forEach((q, i) => (i ? lg.lineTo(q[0], q[1]) : lg.moveTo(q[0], q[1]))); lg.closePath(); lg.fill(); lg.stroke(); lg.setLineDash([]); }
      if (drag && drag.ghost) drag.ghost.forEach(it => H.render(lg, it, p, {}));
      guides.forEach(gd => { lg.strokeStyle = '#e0457b'; lg.lineWidth = 1 * px1; lg.beginPath(); if (gd[0] === 'v') { lg.moveTo(gd[1], 0); lg.lineTo(gd[1], p.h); } else { lg.moveTo(0, gd[1]); lg.lineTo(p.w, gd[1]); } lg.stroke(); });
      if (sel.length) { const bb = selBox(); if (bb) { const one = sel.length === 1 && byId(sel[0]);
          if (one && one.t === 'shape' && PATHK.has(one.k)) { lg.strokeStyle = ACC; lg.lineWidth = 1 * px1; if (one.k === 'curve' || one.k === 'bezier') { lg.setLineDash([3 * px1, 3 * px1]); lg.beginPath(); lg.moveTo(one.pts[0][0], one.pts[0][1]); lg.lineTo(one.pts[2][0], one.pts[2][1]); if (one.k === 'bezier') { lg.moveTo(one.pts[1][0], one.pts[1][1]); lg.lineTo(one.pts[3][0], one.pts[3][1]); } else lg.lineTo(one.pts[1][0], one.pts[1][1]); lg.stroke(); lg.setLineDash([]); }
            one.pts.forEach((q, i) => { lg.fillStyle = i >= 2 && (one.k === 'curve' || one.k === 'bezier') ? ACC : '#fff'; lg.beginPath(); lg.rect(q[0] - 5 * px1, q[1] - 5 * px1, 10 * px1, 10 * px1); lg.fill(); lg.stroke(); }); }
          lg.strokeStyle = ACC; lg.lineWidth = 1.5 * px1; lg.setLineDash([5 * px1, 4 * px1]); lg.strokeRect(bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1]); lg.setLineDash([]);
          if (!(one && one.t === 'shape' && PATHK.has(one.k))) { lg.beginPath(); lg.moveTo((bb[0] + bb[2]) / 2, bb[1]); lg.lineTo((bb[0] + bb[2]) / 2, bb[1] - 28 * px1); lg.stroke();
            handles(bb).forEach(([x, y, k]) => { lg.fillStyle = k === 'rot' ? ACC : '#fff'; lg.strokeStyle = ACC; lg.beginPath(); if (k === 'rot') lg.arc(x, y, 7 * px1, 0, 7); else lg.rect(x - 5.5 * px1, y - 5.5 * px1, 11 * px1, 11 * px1); lg.fill(); lg.stroke(); }); }
          const locked = sel.map(byId).filter(i => i && i.lock); if (locked.length) { lg.fillStyle = ACC; lg.font = `600 ${12 * px1}px ui-sans-serif, system-ui`; lg.fillText('🔒 ' + T('locked', 'مقفل'), bb[0], bb[1] - 8 * px1); } } }
      if (hoverPt && (tool().id === 'eraser' || tool().id === 'erasePix')) { const r = eraserRadius(); lg.strokeStyle = 'rgba(0,0,0,.55)'; lg.lineWidth = 1 * px1; lg.beginPath(); lg.arc(hoverPt[0], hoverPt[1], r, 0, 7); lg.stroke(); lg.strokeStyle = 'rgba(255,255,255,.8)'; lg.beginPath(); lg.arc(hoverPt[0], hoverPt[1], r + px1, 0, 7); lg.stroke(); }
      drawRulers(p);
      if (api.overlay) api.overlay(lg, zoom);
    }
    function eraserRadius() { const t = tool(); return t.id === 'erasePix' ? t.size * 3 : (t.eraseSize || 10) / zoom; }

    /* ---------- rulers: a straight edge that pen strokes snap to, and a protractor ---------- */
    function drawRulers(p) {
      const R = rulers.ruler; if (R) { lg.save(); lg.translate(R.x, R.y); lg.rotate(R.ang); const L = R.len, Hh = 64; lg.fillStyle = 'rgba(250,250,245,.82)'; lg.strokeStyle = 'rgba(40,40,40,.55)'; lg.lineWidth = 1 / zoom; lg.beginPath(); lg.rect(-L / 2, 0, L, Hh); lg.fill(); lg.stroke();
        const mm = H.PX_PER_MM; lg.strokeStyle = 'rgba(30,30,30,.75)'; lg.fillStyle = 'rgba(30,30,30,.8)'; lg.font = '600 11px ui-sans-serif, system-ui'; lg.textAlign = 'center';
        for (let k = 0, x = -L / 2 + 10; x < L / 2 - 4; k++, x += mm) { const len = k % 10 === 0 ? 18 : k % 5 === 0 ? 12 : 7; lg.beginPath(); lg.moveTo(x, 0); lg.lineTo(x, len); lg.stroke(); if (k % 10 === 0) lg.fillText(String(k / 10), x, 31); }
        lg.fillText(Math.round(((-R.ang * 180 / Math.PI) % 360 + 360) % 360) + '°', 0, 52); lg.fillStyle = ACC; [[-L / 2, Hh / 2], [L / 2, Hh / 2]].forEach(([x, y]) => { lg.beginPath(); lg.arc(x, y, 9 / zoom, 0, 7); lg.fill(); }); lg.restore(); }
      const P = rulers.protractor; if (P) { lg.save(); lg.translate(P.x, P.y); lg.rotate(P.ang); const r = P.r; lg.fillStyle = 'rgba(245,250,255,.72)'; lg.strokeStyle = 'rgba(30,60,120,.7)'; lg.lineWidth = 1 / zoom; lg.beginPath(); lg.arc(0, 0, r, Math.PI, 0); lg.closePath(); lg.fill(); lg.stroke();
        lg.fillStyle = 'rgba(30,60,120,.85)'; lg.font = '600 11px ui-sans-serif, system-ui'; lg.textAlign = 'center';
        for (let d = 0; d <= 180; d++) { const a = Math.PI + d * Math.PI / 180, l = d % 10 === 0 ? 16 : d % 5 === 0 ? 10 : 5; lg.beginPath(); lg.moveTo(Math.cos(a) * r, Math.sin(a) * r); lg.lineTo(Math.cos(a) * (r - l), Math.sin(a) * (r - l)); lg.stroke(); if (d % 10 === 0) lg.fillText(String(d), Math.cos(a) * (r - 28), Math.sin(a) * (r - 28) + 4); }
        lg.beginPath(); lg.arc(0, 0, 4 / zoom, 0, 7); lg.fill(); lg.fillStyle = ACC; lg.beginPath(); lg.arc(r, 0, 9 / zoom, 0, 7); lg.fill(); lg.restore(); }
    }
    const toLocal = (o, x, y) => { const c = Math.cos(-o.ang), s = Math.sin(-o.ang), dx = x - o.x, dy = y - o.y; return [dx * c - dy * s, dx * s + dy * c]; };
    function rulerHit(x, y) { const R = rulers.ruler; if (R) { const [u, v] = toLocal(R, x, y); if (Math.hypot(u - R.len / 2, v - 32) < 18 / zoom || Math.hypot(u + R.len / 2, v - 32) < 18 / zoom) return { o: R, k: 'rot' }; if (Math.abs(u) < R.len / 2 && v > 4 / zoom && v < 64) return { o: R, k: 'move' }; }
      const P = rulers.protractor; if (P) { const [u, v] = toLocal(P, x, y); if (Math.hypot(u - P.r, v) < 18 / zoom) return { o: P, k: 'rot' }; if (v < 0 && Math.hypot(u, v) < P.r) return { o: P, k: 'move' }; } return null; }
    // a pen stroke that starts on the ruler's edge is drawn exactly along it
    function rulerSnap(x, y) { const R = rulers.ruler; if (!R) return null; const [u, v] = toLocal(R, x, y); if (Math.abs(u) <= R.len / 2 && v > -22 / zoom && v < 6 / zoom) return R; return null; }
    const onRulerEdge = (R, x, y) => { const [u] = toLocal(R, x, y), c = Math.cos(R.ang), s = Math.sin(R.ang); return [R.x + u * c, R.y + u * s]; };

    /* ---------- selection helpers ---------- */
    const items = () => H.layer(page()).items; // tools act on the active layer
    const byId = id => items().find(i => i.id === id);
    function selBox() { const bs = sel.map(byId).filter(Boolean).map(it => H.bbox(it, page())); if (!bs.length) return null; return [Math.min(...bs.map(b => b[0])), Math.min(...bs.map(b => b[1])), Math.max(...bs.map(b => b[2])), Math.max(...bs.map(b => b[3]))]; }
    function handles(b) { return [[b[0], b[1], 'nw'], [b[2], b[1], 'ne'], [b[0], b[3], 'sw'], [b[2], b[3], 'se'], [(b[0] + b[2]) / 2, b[1] - 28 / zoom, 'rot']]; }
    // a click on a grouped item selects its whole group
    const withGroups = ids => { const gs = new Set(ids.map(byId).filter(i => i && i.g).map(i => i.g)); return gs.size ? [...new Set(ids.concat(items().filter(i => gs.has(i.g)).map(i => i.id)))] : ids; };
    function setSel(ids) { sel = withGroups(ids.filter(id => byId(id))); needLive = true; tick(); api.onSelect && api.onSelect(sel.map(byId).filter(Boolean)); }
    function commit(mut, one) { H.checkpoint(page()); mut(); if (one && !needBase && !fastItem) fastItem = one; else { fastItem = null; needBase = true; } needLive = true; tick(); api.onChange && api.onChange(); }
    const isTopLayer = () => { const p = page(), vis = p.layers.filter(l => l.visible); return vis.length && vis[vis.length - 1].id === p.active; };

    /* ---------- snapping: grid and page guides ---------- */
    function snapDelta(dx, dy, bb) { guides = []; const p = page(), tol = 7 / zoom; let ddx = dx, ddy = dy;
      if (H.prefs.snap) { const gsz = ((H.paperOptOf(p).spacing) || 5) * H.PX_PER_MM; ddx = Math.round((bb[0] + dx) / gsz) * gsz - bb[0]; ddy = Math.round((bb[1] + dy) / gsz) * gsz - bb[1]; return [ddx, ddy]; }
      const cx = (bb[0] + bb[2]) / 2 + dx, cy = (bb[1] + bb[3]) / 2 + dy;
      [[p.w / 2, cx], [bb[0] + dx, null], [bb[2] + dx, null]].forEach(() => {});
      if (Math.abs(cx - p.w / 2) < tol) { ddx += p.w / 2 - cx; guides.push(['v', p.w / 2]); } if (Math.abs(cy - p.h / 2) < tol) { ddy += p.h / 2 - cy; guides.push(['h', p.h / 2]); }
      // align to other items' edges and centres
      const others = items().filter(i => !sel.includes(i.id) && i.t !== 'fn').slice(-200).map(i => H.bbox(i, p));
      const xs = [bb[0] + ddx, (bb[0] + bb[2]) / 2 + ddx, bb[2] + ddx], ys = [bb[1] + ddy, (bb[1] + bb[3]) / 2 + ddy, bb[3] + ddy];
      if (!guides.some(gg => gg[0] === 'v')) outerX: for (const o of others) for (const ox of [o[0], (o[0] + o[2]) / 2, o[2]]) for (const x of xs) if (Math.abs(x - ox) < tol) { ddx += ox - x; guides.push(['v', ox]); break outerX; }
      if (!guides.some(gg => gg[0] === 'h')) outerY: for (const o of others) for (const oy of [o[1], (o[1] + o[3]) / 2, o[3]]) for (const y of ys) if (Math.abs(y - oy) < tol) { ddy += oy - y; guides.push(['h', oy]); break outerY; }
      return [ddx, ddy]; }

    /* ---------- pointer input ---------- */
    function sample(e) { const r = vp.getBoundingClientRect(); const [x, y] = S2W(e.clientX - r.left, e.clientY - r.top); let pr = e.pressure; if (e.pointerType === 'pen' && pr > 0 && pr !== 0.5) cur.pr = true; if (!(pr > 0)) pr = 0.5;
      let tilt = 0; if (e.pointerType === 'pen') { if (e.altitudeAngle != null && e.altitudeAngle < Math.PI / 2 - 0.01) tilt = 1 - e.altitudeAngle / (Math.PI / 2); else if (e.tiltX || e.tiltY) tilt = Math.min(1, Math.hypot(e.tiltX || 0, e.tiltY || 0) / 90); if (tilt > 0.02) cur.tl = true; }
      const az = e.pointerType === 'pen' && e.azimuthAngle != null ? +e.azimuthAngle.toFixed(3) : 0;
      return [x, y, pr, e.timeStamp || performance.now(), +tilt.toFixed(3), az]; }
    function addPts(e) { const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (evs.length ? evs : [e]).forEach(ev => { const q = sample(ev);
        if (cur.ruler) { const o = onRulerEdge(cur.ruler, q[0], q[1]); q[0] = o[0]; q[1] = o[1]; }
        const l = cur.pts[cur.pts.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.25 / zoom) cur.pts.push(q); });
      pred = e.getPredictedEvents && !cur.ruler ? e.getPredictedEvents().slice(0, 2).map(ev => sample(ev)) : []; needLive = true; tick(); }
    const cap = id => { try { vp.setPointerCapture(id); } catch (err) { /* synthetic or finished pointer */ } };
    vp.addEventListener('pointerdown', e => {
      vp.focus({ preventScroll: true }); if (api.onAnyDown) api.onAnyDown();
      if (e.pointerType === 'pen') penSeen = true;
      if (e.pointerType === 'touch') { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { cancelCur(); const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: zoom, px, py, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; return; } if (penSeen) { drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, px, py }; cap(e.pointerId); return; } }
      const t = tool(); if (e.button === 1 || spaceDown || t.id === 'hand') { drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, px, py }; cap(e.pointerId); vp.classList.add('is-panning'); return; }
      if (e.button > 0) return;
      const [x, y] = evPt(e), p = page();
      // rulers are moved and turned with any tool except the pen
      if (t.id !== 'pen') { const rh = rulerHit(x, y); if (rh) { cap(e.pointerId); drag = { mode: 'ruler-' + rh.k, o: rh.o, a: [x, y], ox: rh.o.x, oy: rh.o.y, ang: rh.o.ang }; return; } }
      if (H.layer(p).locked && t.id !== 'pick' && t.id !== 'select' && t.id !== 'lasso') { api.toast && api.toast(T('This layer is locked. Unlock it in Layers, or choose another layer.', 'هذه الطبقة مقفلة. افتحها من الطبقات أو اختر طبقة أخرى.')); return; }
      cap(e.pointerId); e.preventDefault();
      if (api.onToolDown && api.onToolDown(t, x, y, e)) return; // a section (Graph, Science…) may handle the press itself
      if (t.id === 'pen' || t.id === 'erasePix') { cur = t.id === 'pen' ? { t: 'stroke', id: H.uid('s'), brush: t.brush, color: t.color, size: t.size, opacity: t.opacity, opt: Object.assign({}, t.opt), pr: false, z: +zoom.toFixed(3), sm: t.stab || 0, pts: [], ruler: rulerSnap(x, y) } : { t: 'erase', id: H.uid('e'), size: t.size * 6, pts: [] }; addPts(e); api.onInk && api.onInk(); return; }
      if (t.id === 'eraser') { const m = t.eraseMode || 'stroke'; if (m === 'area') { drag = { mode: 'areaErase', path: [[x, y]] }; return; } drag = { mode: 'erase', any: false, last: [x, y], m }; eraseAt(x, y); return; }
      if (t.id === 'shape') { if (t.shape === 'poly') return polyClick(x, y, e.detail); if (drag && (drag.mode === 'curve2' || drag.mode === 'bez2')) { finishCurve(); return; } if (t.shape === 'free') { drag = { mode: 'free', path: [[x, y]] }; return; } drag = { mode: 'shape', a: [x, y], preview: null }; return; }
      if (t.id === 'select') { const bb = sel.length && selBox(), one = sel.length === 1 && byId(sel[0]);
        if (one && one.t === 'shape' && PATHK.has(one.k) && !one.lock) { const vi = one.pts.findIndex(q => Math.hypot(q[0] - x, q[1] - y) < 10 / zoom); if (vi >= 0) { drag = { mode: 'vertex', vi, orig: [one], a: [x, y] }; needBase = true; tick(); return; } }
        if (bb && !(one && one.t === 'shape' && PATHK.has(one.k))) { const h = handles(bb).find(([hx, hy]) => Math.hypot(hx - x, hy - y) < 12 / zoom); if (h) { if (sel.map(byId).some(i => i && i.lock)) { api.toast && api.toast(T('Unlock the selection to change it.', 'افتح القفل أولاً.')); return; } drag = { mode: h[2] === 'rot' ? 'rotate' : 'scale', a: [x, y], bb, h: h[2], orig: sel.map(byId) }; needBase = true; tick(); return; } }
        const hit = items().slice().reverse().find(it => !it.lock && H.hit(it, x, y, 6 / zoom, p)) || items().slice().reverse().find(it => it.lock && H.hit(it, x, y, 6 / zoom, p));
        if (hit) { if (!sel.includes(hit.id)) setSel(e.shiftKey ? sel.concat(hit.id) : [hit.id]); else if (e.shiftKey) { setSel(sel.filter(i => i !== hit.id)); return; } drag = { mode: 'press', a: [x, y], sx: e.clientX, sy: e.clientY, orig: sel.map(byId), bb: selBox() }; return; }
        if (!e.shiftKey) setSel([]); drag = { mode: 'marquee', box: [[x, y], [x, y]], add: e.shiftKey }; return; }
      if (t.id === 'lasso') { if (!e.shiftKey) setSel([]); drag = { mode: 'lasso', path: [[x, y]], add: e.shiftKey }; return; }
      if (t.id === 'text') { drag = { mode: 'textbox', a: [x, y], b: [x, y] }; return; }
      if (t.id === 'note') { const it = { t: 'note', id: H.uid('n'), x, y, w: 230, h: 160, text: '', size: 22, font: 'hand', fill: t.noteColor || '#fff3a8' }; commit(() => items().push(it)); api.editNote && api.editNote(it); return; }
      if (t.id === 'fill') { floodFill(x, y); return; }
      if (t.id === 'pick') { pickColour(e); return; }
      if (t.id === 'stamp') { const it = { t: 'stamp', id: H.uid('k'), k: t.stamp, x, y, s: 1, rot: 0, color: t.color, w: 2.5, props: t.stampProps ? Object.assign({}, t.stampProps) : {} }; commit(() => items().push(it)); setSel([it.id]); api.onStamp && api.onStamp(it); return; }
      if (t.id === 'point') { const F = H.frame(p), sx = F.ox + Math.round((x - F.ox) / F.u * 2) / 2 * F.u, sy = F.oy + Math.round((y - F.oy) / F.u * 2) / 2 * F.u; const it = { t: 'measure', k: 'point', id: H.uid('m'), pts: [[sx, sy]], color: t.color, label: t.label || '' }; commit(() => items().push(it)); return; }
      if (t.id === 'angle') { drag = drag && drag.mode === 'angle' ? drag : { mode: 'angle', pts: [] }; drag.pts.push([x, y]); if (drag.pts.length === 3) { const it = { t: 'measure', k: 'angle', id: H.uid('m'), pts: drag.pts, color: t.color }; drag = null; commit(() => items().push(it)); } else { drag.preview = null; needLive = true; tick(); } return; }
      if (t.id === 'ruler') { drag = { mode: 'ruler', a: [x, y] }; return; }
      if (t.id === 'compass') { drag = { mode: 'compass', a: [x, y] }; return; }
    });
    vp.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch' && touches.has(e.pointerId)) { touches.set(e.pointerId, [e.clientX, e.clientY]); if (pinch && touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, r = vp.getBoundingClientRect(); const f = d / pinch.d; const wx = (pinch.cx - r.left - pinch.px) / pinch.z, wy = (pinch.cy - r.top - pinch.py) / pinch.z; zoom = H.clamp(pinch.z * f, 0.1, 8); px = cx - r.left - wx * zoom; py = cy - r.top - wy * zoom; changed(); return; } }
      const [x, y] = evPt(e); hoverPt = [x, y];
      if (cur) { addPts(e); return; }
      const t = tool();
      if (!drag) { if (t.id === 'eraser' && (t.eraseMode || 'stroke') !== 'area') { const p = page(), r = eraserRadius(); hoverHits = (t.eraseMode === 'partial' ? items().filter(it => !it.lock && it.t !== 'stroke' && it.t !== 'fn' && H.hit(it, x, y, r, p)) : items().filter(it => !it.lock && it.t !== 'fn' && H.hit(it, x, y, r, p))).slice(-6); needLive = true; tick(); } else if (t.id === 'erasePix') { needLive = true; tick(); } else if (api.onHover && api.onHover(x, y)) { needLive = true; tick(); } return; }
      const p = page();
      if (drag.mode === 'pan') { px = drag.px + e.clientX - drag.sx; py = drag.py + e.clientY - drag.sy; changed(); return; }
      if (drag.mode === 'ruler-move') { drag.o.x = drag.ox + x - drag.a[0]; drag.o.y = drag.oy + y - drag.a[1]; needLive = true; tick(); return; }
      if (drag.mode === 'ruler-rot') { const side = toLocal({ x: drag.ox, y: drag.oy, ang: drag.ang }, drag.a[0], drag.a[1])[0] < 0 ? Math.PI : 0, a = Math.atan2(y - drag.o.y, x - drag.o.x) + side; const snap15 = Math.round(a / (Math.PI / 12)) * Math.PI / 12; drag.o.ang = Math.abs(a - snap15) < 0.04 || e.shiftKey ? snap15 : a; needLive = true; tick(); api.onRulers && api.onRulers(); return; }
      if (drag.mode === 'erase') { const [lx, ly] = drag.last, n = Math.max(1, Math.ceil(Math.hypot(x - lx, y - ly) / (4 / zoom))); for (let k = 1; k <= n; k++) eraseAt(lx + (x - lx) * k / n, ly + (y - ly) * k / n); drag.last = [x, y]; return; }
      if (drag.mode === 'areaErase' || drag.mode === 'lasso' || drag.mode === 'free') { drag.path.push([x, y]); if (drag.mode === 'free') drag.preview = { t: 'shape', id: 'tmp', k: 'free', pts: drag.path.slice(), color: t.color, w: Math.max(1.5, t.size * 0.9), fill: t.fill ? t.fillColor || t.color : null, fillA: t.fillA == null ? 0.25 : t.fillA }; needLive = true; tick(); return; }
      if (drag.mode === 'shape') { let b = [x, y]; const a = drag.a, square = e.shiftKey || t.shape === 'square' || t.shape === 'circle';
        if (square) { if (/line|arrow|leader/.test(t.shape)) { const ang = Math.round(Math.atan2(y - a[1], x - a[0]) / (Math.PI / 4)) * Math.PI / 4, L = Math.hypot(x - a[0], y - a[1]); b = [a[0] + Math.cos(ang) * L, a[1] + Math.sin(ang) * L]; } else { const s = Math.max(Math.abs(x - a[0]), Math.abs(y - a[1])); b = [a[0] + (Math.sign(x - a[0]) || 1) * s, a[1] + (Math.sign(y - a[1]) || 1) * s]; } }
        if (e.altKey && !/line|arrow|leader/.test(t.shape)) { drag.preview = shapeItem(t, [[2 * a[0] - b[0], 2 * a[1] - b[1]], b]); } else drag.preview = shapeItem(t, [a, b]); needLive = true; tick(); return; }
      if (drag.mode === 'curve2') { drag.preview = Object.assign({}, drag.preview, { pts: [drag.preview.pts[0], drag.preview.pts[1], [x, y]] }); needLive = true; tick(); return; }
      if (drag.mode === 'bez2') { const [a, b] = drag.preview.pts, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = x - mx, dy = y - my; drag.preview = Object.assign({}, drag.preview, { pts: [a, b, [a[0] + (b[0] - a[0]) / 3 + dx * 1.33, a[1] + (b[1] - a[1]) / 3 + dy * 1.33], [a[0] + (b[0] - a[0]) * 2 / 3 + dx * 1.33 * (e.shiftKey ? -1 : 1), a[1] + (b[1] - a[1]) * 2 / 3 + dy * 1.33 * (e.shiftKey ? -1 : 1)]] }); needLive = true; tick(); return; }
      if (drag.mode === 'ruler') { drag.preview = { t: 'measure', k: 'ruler', id: 'tmp', pts: [drag.a, [x, y]], color: t.color }; needLive = true; tick(); return; }
      if (drag.mode === 'compass') { drag.preview = { t: 'measure', k: 'compass', id: 'tmp', pts: [drag.a, [x, y]], color: t.color, w: Math.max(1.5, t.size * 0.7) }; needLive = true; tick(); return; }
      if (drag.mode === 'textbox') { drag.b = [x, y]; drag.preview = Math.abs(x - drag.a[0]) > 20 / zoom ? { t: 'shape', id: 'tmp', k: 'rect', pts: [drag.a, [x, drag.a[1] + 40]], color: ACC, w: 1, dash: true } : null; needLive = true; tick(); return; }
      if (drag.mode === 'angle') { drag.preview = drag.pts.length === 2 ? { t: 'measure', k: 'angle', id: 'tmp', pts: [drag.pts[0], drag.pts[1], [x, y]], color: t.color } : { t: 'shape', k: 'line', id: 'tmp', pts: [drag.pts[0], [x, y]], color: t.color, w: 2 }; needLive = true; tick(); return; }
      if (drag.mode === 'marquee') { drag.box[1] = [x, y]; needLive = true; tick(); return; }
      if (drag.mode === 'press') { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return; if (drag.orig.some(i => i && i.lock)) { drag = null; api.toast && api.toast(T('Locked items do not move. Unlock them in the inspector.', 'العناصر المقفلة لا تتحرك.')); return; } drag.mode = 'move'; needBase = true; }
      if (drag.mode === 'move') { const [dx, dy] = snapDelta(x - drag.a[0], y - drag.a[1], drag.bb); drag.ghost = drag.orig.map(it => H.transform(it, (a, b) => [a + dx, b + dy])); needLive = true; tick(); return; }
      if (drag.mode === 'vertex') { const o = drag.orig[0], n = JSON.parse(JSON.stringify(o)); n.pts[drag.vi] = [x, y].concat(o.pts[drag.vi].slice(2)); drag.ghost = [n]; needLive = true; tick(); return; }
      if (drag.mode === 'scale') { const b = drag.bb, ax = drag.h.includes('w') ? b[2] : b[0], ay = drag.h.includes('n') ? b[3] : b[1], s0 = Math.hypot(drag.a[0] - ax, drag.a[1] - ay), s1 = Math.hypot(x - ax, y - ay), k = H.clamp(s1 / (s0 || 1), 0.05, 20); drag.k = k; drag.ghost = drag.orig.map(it => H.transform(it, (a, c) => [ax + (a - ax) * k, ay + (c - ay) * k], k)); needLive = true; tick(); return; }
      if (drag.mode === 'rotate') { const b = drag.bb, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; let ang = Math.atan2(y - cy, x - cx) - Math.atan2(drag.a[1] - cy, drag.a[0] - cx); if (e.shiftKey) ang = Math.round(ang / (Math.PI / 12)) * Math.PI / 12; const c = Math.cos(ang), s = Math.sin(ang); drag.ghost = drag.orig.map(it => H.transform(it, (a, d) => [cx + (a - cx) * c - (d - cy) * s, cy + (a - cx) * s + (d - cy) * c], 1, ang)); drag.ang = ang; needLive = true; tick(); }
    });
    const up = e => {
      if (e.pointerType === 'touch') { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; }
      vp.classList.remove('is-panning'); pred = []; guides = [];
      if (cur) { const c = cur; cur = null; delete c.ruler; if (!c.tl) c.pts = c.pts.map(q => q.slice(0, 4)); delete c.tl; if (c.pts.length) { const fast = c.t === 'stroke' && isTopLayer(); commit(() => items().push(c), fast ? c : null); if (c.t === 'stroke' && api.onStrokeDone) api.onStrokeDone(c); } else { needLive = true; tick(); } return; }
      if (!drag) return; const d = drag, p = page(), t = tool();
      if (d.mode === 'pan' || d.mode === 'ruler-move' || d.mode === 'ruler-rot') { drag = null; needLive = true; tick(); return; }
      if (d.mode === 'press') { drag = null; return; }
      if (d.mode === 'erase') { drag = null; if (d.any) { needBase = true; tick(); api.onChange && api.onChange(); api.onErased && api.onErased(d.count || 0); } return; }
      if (d.mode === 'areaErase') { drag = null; const ids = inPath(d.path, p, 0.5); if (ids.length) { commit(() => { const L = H.layer(p); L.items = L.items.filter(i => !ids.includes(i.id)); }); api.onErased && api.onErased(ids.length); } else { needLive = true; tick(); } return; }
      if (d.mode === 'free') { drag = null; if (d.path.length < 3) { needLive = true; tick(); return; } const pts = HWSP.rdp(d.path, 1.2 / zoom); const it = Object.assign({}, d.preview, { id: H.uid('h'), pts }); commit(() => items().push(it)); return; }
      if (d.mode === 'shape') { if (!d.preview) { drag = null; return; } const it = Object.assign({}, d.preview, { id: H.uid('h') });
        if (t.shape === 'curve') { drag = { mode: 'curve2', preview: Object.assign(it, { pts: [it.pts[0], it.pts[1], [(it.pts[0][0] + it.pts[1][0]) / 2, (it.pts[0][1] + it.pts[1][1]) / 2 - 60]] }) }; needLive = true; tick(); return; }
        if (t.shape === 'bezier') { const [a, b] = it.pts; drag = { mode: 'bez2', preview: Object.assign(it, { pts: [a, b, [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3 - 60], [a[0] + (b[0] - a[0]) * 2 / 3, a[1] + (b[1] - a[1]) * 2 / 3 - 60]] }) }; needLive = true; tick(); return; }
        drag = null; if (Math.hypot(it.pts[1][0] - it.pts[0][0], it.pts[1][1] - it.pts[0][1]) < 3) { needLive = true; tick(); return; }
        commit(() => items().push(it), isTopLayer() ? it : null); if (it.k === 'callout' && api.editCallout) api.editCallout(it); return; }
      if (d.mode === 'ruler') { drag = null; if (d.preview) commit(() => items().push(Object.assign({}, d.preview, { id: H.uid('m') }))); return; }
      if (d.mode === 'compass') { drag = null; if (d.preview && Math.hypot(d.preview.pts[1][0] - d.preview.pts[0][0], d.preview.pts[1][1] - d.preview.pts[0][1]) > 4) commit(() => items().push(Object.assign({}, d.preview, { id: H.uid('m') }))); else { needLive = true; tick(); } return; }
      if (d.mode === 'textbox') { drag = null; needLive = true; tick(); const w = Math.abs(d.b[0] - d.a[0]); textAt(Math.min(d.a[0], d.b[0]), d.a[1], null, w > 20 / zoom ? w : null); return; }
      if (d.mode === 'marquee') { const [a, b] = d.box, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]); drag = null; const ids = items().filter(it => { if (it.lock || it.t === 'fn') return false; const bb = H.bbox(it, p); return bb[0] >= x0 && bb[2] <= x1 && bb[1] >= y0 && bb[3] <= y1; }).map(i => i.id); setSel(d.add ? sel.concat(ids) : ids); return; }
      if (d.mode === 'lasso') { drag = null; const ids = inPath(d.path, p, 0.6); setSel(d.add ? sel.concat(ids) : ids); return; }
      if ((d.mode === 'move' || d.mode === 'scale' || d.mode === 'rotate' || d.mode === 'vertex') && d.ghost) { const g = d.ghost; drag = null; commit(() => { const L = H.layer(p); L.items = L.items.map(it => g.find(n => n.id === it.id) || it); }); setSel(g.map(i => i.id)); return; }
      drag = d.mode === 'angle' || d.mode === 'curve2' || d.mode === 'bez2' || d.mode === 'poly' ? d : null; needBase = needLive = true; tick();
    };
    function inPath(poly, p, frac) { const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
      return items().filter(it => { if (it.lock || it.t === 'fn') return false; if (it.t === 'stroke' || it.t === 'erase') { const n = it.pts.filter(q => inside(q[0], q[1])).length; return n / it.pts.length > frac; } const bb = H.bbox(it, p); return inside((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2); }).map(i => i.id); }
    vp.addEventListener('pointerup', up); vp.addEventListener('pointercancel', e => { if (cur && !(cur.t === 'stroke' && cur.pts.length >= 2)) { cur = null; pred = []; needLive = true; tick(); } up(e); });
    vp.addEventListener('pointerleave', () => { hoverPt = null; hoverHits = []; needLive = true; tick(); });
    vp.addEventListener('wheel', e => { e.preventDefault(); const r = vp.getBoundingClientRect(); if (api.onWheel && api.onWheel(e, S2W(e.clientX - r.left, e.clientY - r.top))) return; if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top); else { px -= e.deltaX; py -= e.deltaY; clampView(); changed(); } }, { passive: false });
    vp.addEventListener('contextmenu', e => e.preventDefault());
    function cancelCur() { cur = null; pred = []; needLive = true; tick(); }

    function shapeItem(t, [a, b]) { const k = t.shape === 'square' ? 'rect' : t.shape === 'circle' ? 'ellipse' : t.shape;
      const it = { t: 'shape', id: 'tmp', k, pts: [a, b], color: t.color, w: Math.max(1, t.size * 0.9), fill: t.fill ? t.fillColor || t.color : null, fillA: t.fillA == null ? 0.25 : t.fillA, dash: t.dash || false, op: t.opacity < 1 ? t.opacity : undefined, label: /arrow/.test(k) ? t.label || '' : '' };
      if (k === 'npoly' || k === 'star') it.n = t.sides || 5; if (k === 'arc') { it.sweep = t.sweep || 90; it.a0 = -90; } if (k === 'grid') it.cell = t.cell || 40; if (k === 'leader') { it.text = t.label || T('label', 'تسمية'); }
      if (k === 'callout') { it.text = ''; it.fill = t.fillColor || '#fffbe6'; it.fillA = 0.96; } return it; }
    function polyClick(x, y, clicks) { const t = tool(); if (!drag || drag.mode !== 'poly') drag = { mode: 'poly', pts: [] }; const st = drag.pts[0]; if (drag.pts.length > 2 && (clicks >= 2 || Math.hypot(x - st[0], y - st[1]) < 12 / zoom)) { const it = Object.assign(shapeItem(t, [st, st]), { id: H.uid('h'), k: 'poly', pts: drag.pts.slice(), closed: Math.hypot(x - st[0], y - st[1]) < 12 / zoom || clicks >= 2 }); drag = null; commit(() => items().push(it)); return; } drag.pts.push([x, y]); drag.preview = Object.assign(shapeItem(t, [st || [x, y], [x, y]]), { k: 'poly', pts: drag.pts.slice() }); needLive = true; tick(); }
    function finishCurve() { const it = Object.assign({}, drag.preview, { id: H.uid('h') }); drag = null; commit(() => items().push(it)); }
    /* erasers. stroke/object: removes whole items it touches. partial: cuts strokes where it passes (shape-aware: shapes,
       text and objects are removed whole, because half a circle is not what anyone means). pixel: rubs out ink on this
       layer only (erasePix tool). area: drag a loop; everything mostly inside it is removed. All undo in one step. */
    function eraseAt(x, y) { const p = page(), L = H.layer(p), r = eraserRadius(), mode = drag.m;
      const touched = L.items.filter(it => !it.lock && it.t !== 'fn' && H.hit(it, x, y, r, p)); if (!touched.length) return;
      if (!drag.any) { H.checkpoint(p); drag.any = true; drag.count = 0; }
      if (mode === 'partial') { let next = []; L.items.forEach(it => { if (!touched.includes(it)) { next.push(it); return; } if (it.t !== 'stroke') { drag.count++; return; }
          const w = it.size * ((H.BRUSHES[it.brush] || {}).w || 1) / 2 + r, runs = []; let curRun = []; it.pts.forEach(q => { if (Math.hypot(q[0] - x, q[1] - y) < w) { if (curRun.length) runs.push(curRun); curRun = []; } else curRun.push(q); }); if (curRun.length) runs.push(curRun);
          runs.filter(rn => rn.length > 1).forEach((rn, k) => next.push(Object.assign({}, it, { id: k ? H.uid('s') : it.id + '_' + Math.random().toString(36).slice(2, 5), pts: rn }))); drag.count++; }); L.items = next; }
      else { drag.count += touched.length; L.items = L.items.filter(it => !touched.includes(it)); }
      hoverHits = []; needBase = true; tick(); }
    function textAt(x, y, existing, boxW) {
      const t = tool(), [sx, sy] = W2S(x, y); over.innerHTML = ''; const ta = document.createElement('textarea'); ta.className = 'hws-text'; ta.value = existing ? existing.text : ''; ta.setAttribute('aria-label', T('Type your text. Ctrl+Enter to place it, Escape to cancel.', 'اكتب نصك'));
      const st = existing || { size: Math.max(14, t.size * 7), font: t.font || 'sans', bold: t.bold, italic: t.italic, underline: t.underline, align: t.align, color: t.color, box: boxW || null, list: t.list };
      Object.assign(ta.style, { left: sx + 'px', top: sy + 'px', font: H.fontOf(Object.assign({}, st, { size: st.size * zoom })), color: st.color, textAlign: st.align || 'left', textDecoration: st.underline ? 'underline' : 'none', width: st.box ? st.box * zoom + 'px' : '' });
      over.appendChild(ta); ta.focus(); requestAnimationFrame(() => { if (document.activeElement !== ta) ta.focus(); }); let done = false;
      const fin = ok => { if (done) return; done = true; const v = ta.value; over.innerHTML = ''; vp.focus({ preventScroll: true }); if (!ok) return; if (!v.trim()) { if (existing) commit(() => { const L = H.layer(page()); L.items = L.items.filter(i => i.id !== existing.id); }); return; }
        const it = existing ? Object.assign({}, existing, { text: v }) : Object.assign({ t: 'text', id: H.uid('t'), x, y, text: v }, st);
        commit(() => { const L = H.layer(page()); if (existing) L.items = L.items.map(i => (i.id === existing.id ? it : i)); else L.items.push(it); }); if (!existing) setSel([it.id]); };
      ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') fin(false); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) fin(true); }); ta.addEventListener('blur', () => fin(true));
    }
    function editInline(it, field, opts) { // notes and callouts: edit their text in place
      const bb = H.bbox(it, page()), [sx, sy] = W2S(bb[0] + (opts.dx || 0), bb[1] + (opts.dy || 0)); over.innerHTML = ''; const ta = document.createElement('textarea'); ta.className = 'hws-text hws-text--note'; ta.value = it[field] || ''; ta.setAttribute('aria-label', opts.label);
      Object.assign(ta.style, { left: sx + 'px', top: sy + 'px', width: (opts.w || 200) * zoom + 'px', height: (opts.h || 100) * zoom + 'px', font: H.fontOf({ size: (opts.size || 20) * zoom, font: opts.font || 'sans' }) });
      over.appendChild(ta); ta.focus(); let done = false;
      const fin = ok => { if (done) return; done = true; const v = ta.value; over.innerHTML = ''; vp.focus({ preventScroll: true }); if (!ok) return; commit(() => { const L = H.layer(page()); L.items = L.items.map(i => (i.id === it.id ? Object.assign({}, i, { [field]: v }) : i)); }); };
      ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') fin(false); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) fin(true); }); ta.addEventListener('blur', () => fin(true)); }
    const editNote = it => editInline(it, 'text', { dx: 10, dy: 24, w: (it.w || 220) - 20, h: (it.h || 150) - 34, size: it.size || 22, font: it.font || 'hand', label: T('Note text. Ctrl+Enter to finish.', 'نص الملاحظة') });
    const editCallout = it => { const b = H.bbox(it, page()); editInline(it, 'text', { dx: 12, dy: 10, w: Math.abs(it.pts[1][0] - it.pts[0][0]) - 24, h: Math.abs(it.pts[1][1] - it.pts[0][1]) - 20, size: it.fs || 22, label: T('Callout text. Ctrl+Enter to finish.', 'نص التعليق') }); };
    vp.addEventListener('dblclick', e => { if (tool().id !== 'select') return; const [x, y] = evPt(e), hit = items().slice().reverse().find(it => (it.t === 'text' || it.t === 'note' || (it.t === 'shape' && it.k === 'callout')) && H.hit(it, x, y, 4, page())); if (!hit || hit.lock) return; if (hit.t === 'text') textAt(hit.x, hit.y, hit); else if (hit.t === 'note') editNote(hit); else editCallout(hit); });
    function pickColour(e) { const r = vp.getBoundingClientRect(), x = Math.round((e.clientX - r.left) * dpr), y = Math.round((e.clientY - r.top) * dpr), d = bg.getImageData(x, y, 1, 1).data; api.onPick && api.onPick('#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('')); }
    function floodFill(x, y) {
      const p = page(), sc = 1, W = Math.ceil(p.w * sc), Hh = Math.ceil(p.h * sc), c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d');
      p.layers.forEach(L => L.visible && L.items.forEach(it => { if (it.t !== 'fn') H.render(g, it, p, {}); }));
      const d = g.getImageData(0, 0, W, Hh).data, sx = Math.floor(x * sc), sy = Math.floor(y * sc); if (sx < 0 || sy < 0 || sx >= W || sy >= Hh || d[(sy * W + sx) * 4 + 3] > 90) { api.toast && api.toast(T('Click inside an empty area enclosed by ink.', 'انقر داخل منطقة مغلقة.')); return; }
      const mask = new Uint8Array(W * Hh), stack = [sx + sy * W]; let leak = false, x0 = sx, x1 = sx, y0 = sy, y1 = sy;
      while (stack.length) { const i = stack.pop(); if (mask[i]) continue; const a = d[i * 4 + 3]; if (a > 90) continue; mask[i] = 1; const xx = i % W, yy = (i / W) | 0; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; if (xx === 0 || yy === 0 || xx === W - 1 || yy === Hh - 1) leak = true; if (xx > 0) stack.push(i - 1); if (xx < W - 1) stack.push(i + 1); if (yy > 0) stack.push(i - W); if (yy < Hh - 1) stack.push(i + W); }
      const out = document.createElement('canvas'); out.width = x1 - x0 + 3; out.height = y1 - y0 + 3; const og = out.getContext('2d'), od = og.createImageData(out.width, out.height), num = parseInt(tool().color.replace('#', ''), 16);
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const i = yy * W + xx; if (!mask[i]) continue; for (let oy = 0; oy <= 2; oy++) for (let ox = 0; ox <= 2; ox++) { const k = ((yy - y0 + oy) * out.width + (xx - x0 + ox)) * 4; od.data[k] = num >> 16 & 255; od.data[k + 1] = num >> 8 & 255; od.data[k + 2] = num & 255; od.data[k + 3] = Math.round(255 * (tool().opacity || 1)); } }
      og.putImageData(od, 0, 0);
      const it = { t: 'image', id: H.uid('f'), x: (x0 - 1) / sc, y: (y0 - 1) / sc, w: out.width / sc, h: out.height / sc, src: out.toDataURL('image/png'), fill: true };
      c.width = c.height = 0; const L = H.layer(p); commit(() => L.items.unshift(it)); if (leak) api.toast && api.toast(T('That area was not closed, so the fill reached the page edge. Undo if that was not intended.', 'المنطقة غير مغلقة؛ يمكنك التراجع.'));
    }

    /* ---------- keyboard ---------- */
    vp.addEventListener('keydown', e => {
      if (e.target !== vp) return; const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
      if (k === ' ') { spaceDown = true; vp.classList.add('is-hand'); e.preventDefault(); return; }
      if ((k === 'delete' || k === 'backspace') && sel.length) { e.preventDefault(); deleteSel(); return; }
      if (k === 'escape') { if (drag && drag.mode === 'poly' && drag.pts.length > 2) { polyClick(drag.pts[0][0], drag.pts[0][1], 2); } drag = null; preview = []; setSel([]); needLive = true; tick(); api.onEscape && api.onEscape(); return; }
      if (k === 'enter' && drag && drag.mode === 'poly' && drag.pts.length > 1) { const it = Object.assign(shapeItem(tool(), [drag.pts[0], drag.pts[0]]), { id: H.uid('h'), k: 'poly', pts: drag.pts.slice(), closed: false }); drag = null; commit(() => items().push(it)); return; }
      if (/^arrow/.test(k) && !mod) { e.preventDefault(); const st = e.shiftKey ? 10 : 1, dx = k === 'arrowleft' ? -1 : k === 'arrowright' ? 1 : 0, dy = k === 'arrowup' ? -1 : k === 'arrowdown' ? 1 : 0;
        if (sel.length) { if (sel.map(byId).some(i => i && i.lock)) return; commit(() => { const L = H.layer(page()); L.items = L.items.map(it => (sel.includes(it.id) ? H.transform(it, (a, b) => [a + dx * st, b + dy * st]) : it)); }); return; }
        px -= dx * (e.shiftKey ? 200 : 60); py -= dy * (e.shiftKey ? 200 : 60); clampView(); changed(); return; } // keyboard panning
      if (api.onKey && api.onKey(e)) e.preventDefault();
    });
    vp.addEventListener('keyup', e => { if (e.key === ' ') { spaceDown = false; vp.classList.remove('is-hand'); } });

    /* ---------- selection operations ---------- */
    const selItems = () => sel.map(byId).filter(Boolean);
    function deleteSel() { const ids = selItems().filter(i => !i.lock).map(i => i.id); if (!ids.length) return; commit(() => { const L = H.layer(page()); L.items = L.items.filter(i => !ids.includes(i.id)); }); setSel([]); }
    function dupSel(off = 24) { const map = {}; const copies = selItems().map(it => { const n = H.transform(it, (a, b) => [a + off, b + off]); n.id = H.uid('d'); if (n.g) n.g = map[n.g] || (map[n.g] = H.uid('g')); delete n.lock; return n; }); if (!copies.length) return []; commit(() => H.layer(page()).items.push(...copies)); setSel(copies.map(i => i.id)); return copies; }
    function order(dir) { commit(() => { const L = H.layer(page()), pick = L.items.filter(i => sel.includes(i.id)), rest = L.items.filter(i => !sel.includes(i.id)); if (dir === 2 || dir === -2) { L.items = dir > 0 ? rest.concat(pick) : pick.concat(rest); return; }
        // one step: swap with the neighbour
        const arr = L.items.slice(); if (dir > 0) { for (let i = arr.length - 2; i >= 0; i--) if (sel.includes(arr[i].id) && !sel.includes(arr[i + 1].id)) [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]]; } else { for (let i = 1; i < arr.length; i++) if (sel.includes(arr[i].id) && !sel.includes(arr[i - 1].id)) [arr[i], arr[i - 1]] = [arr[i - 1], arr[i]]; } L.items = arr; }); }
    function updateSel(fn) { const ids = sel.slice(); commit(() => { const L = H.layer(page()); L.items = L.items.map(i => (ids.includes(i.id) ? fn(i) : i)); }); setSel(ids); }
    function group() { const g = H.uid('g'); updateSel(i => Object.assign({}, i, { g })); }
    function ungroup() { updateSel(i => { const n = Object.assign({}, i); delete n.g; return n; }); }
    function lock(on) { updateSel(i => { const n = Object.assign({}, i); if (on) n.lock = true; else delete n.lock; return n; }); }
    function align(how) { const its = selItems().filter(i => !i.lock); if (its.length < 2) return; const p = page(), bbs = its.map(i => H.bbox(i, p)), B = [Math.min(...bbs.map(b => b[0])), Math.min(...bbs.map(b => b[1])), Math.max(...bbs.map(b => b[2])), Math.max(...bbs.map(b => b[3]))];
      const moves = its.map((it, k) => { const b = bbs[k]; let dx = 0, dy = 0; if (how === 'left') dx = B[0] - b[0]; if (how === 'right') dx = B[2] - b[2]; if (how === 'hcenter') dx = (B[0] + B[2]) / 2 - (b[0] + b[2]) / 2; if (how === 'top') dy = B[1] - b[1]; if (how === 'bottom') dy = B[3] - b[3]; if (how === 'vcenter') dy = (B[1] + B[3]) / 2 - (b[1] + b[3]) / 2; return [dx, dy]; });
      if (how === 'hdist' || how === 'vdist') { const ax = how === 'hdist' ? 0 : 1, ord = its.map((it, k) => k).sort((a, b) => bbs[a][ax] - bbs[b][ax]), total = bbs.reduce((s, b) => s + (b[ax + 2] - b[ax]), 0), gap = ((B[ax + 2] - B[ax]) - total) / (its.length - 1); let pos = B[ax]; ord.forEach(k => { const d = pos - bbs[k][ax]; moves[k] = ax ? [0, d] : [d, 0]; pos += bbs[k][ax + 2] - bbs[k][ax] + gap; }); }
      const m = new Map(its.map((it, k) => [it.id, moves[k]])); commit(() => { const L = H.layer(p); L.items = L.items.map(i => { const d = m.get(i.id); return d ? H.transform(i, (a, b) => [a + d[0], b + d[1]]) : i; }); }); setSel(sel); }
    function insertItems(arr, select = true) { const copies = arr.map(it => Object.assign(JSON.parse(JSON.stringify(it)), { id: H.uid('i') })); const gm = {}; copies.forEach(c => { if (c.g) c.g = gm[c.g] || (gm[c.g] = H.uid('g')); }); commit(() => H.layer(page()).items.push(...copies)); if (select) setSel(copies.map(c => c.id)); return copies; }

    size(); setTimeout(fit, 0);
    return { el: vp, fit, fitWidth, actual, zoomAt, zoom: () => zoom, render() { needBase = needLive = true; tick(); }, renderLive() { needLive = true; tick(); }, setSel, sel: selItems, deleteSel, dupSel, order, updateSel, group, ungroup, lock, align, insertItems,
      cancel() { drag = null; cur = null; preview = []; hoverHits = []; needLive = true; tick(); }, setPreview(arr) { preview = arr || []; needLive = true; tick(); }, editNote, editCallout,
      rulers, toggleRuler(k) { const p = page(), [cx, cy] = S2W(VW / 2, VH / 2); if (rulers[k]) rulers[k] = null; else rulers[k] = k === 'ruler' ? { x: cx, y: cy, ang: 0, len: Math.min(p.w * 0.8, 160 * H.PX_PER_MM) } : { x: cx, y: cy + 100, ang: 0, r: 60 * H.PX_PER_MM }; needLive = true; tick(); return !!rulers[k]; },
      w2s: W2S, s2w: S2W, stats: () => Object.assign({}, stats),
      destroy() { ro.disconnect(); cancelAnimationFrame(raf); vp.remove(); lay.width = lay.height = 0; }, _state: () => ({ zoom, px, py, VW, VH }) };
  };
})();
