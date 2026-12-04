/* ERLY Handwriting Studio (v54) — the ink engine and item renderer.
   Strokes keep their raw input [x, y, pressure, time, tilt, azimuth] plus whether the pressure is REAL (a stylus
   reporting it) and the zoom they were written at. Rendering (identical for the live stroke, the saved stroke,
   thumbnails and exports) goes through hws-stroke.js — see the instrument notes below. Shapes, text, notes, images,
   plotted functions, science components and measurements are drawn here too, so exports use exactly what is on screen. */
(function () {
  'use strict';
  const H = window.HWS, T = H.T;

  /* ---------- v54 “Silk Ink” — instruments ----------
     Every stroke goes through HWSS.prepare (clean → denoise → windowed speed → centripetal Catmull–Rom → arc-length
     filters), then its instrument turns the samples into marks:
       pen         variable-width round tip: a union of circle–circle hulls in ONE fill (smooth edges, round joins,
                   no spikes at tight turns, no overlap darkening inside a stroke) — fountain, ballpoint, ink brush, custom;
       line        constant width, stroked along the resampled centreline — fine liner (round), technical pen (square
                   caps, mitred joins);
       nib         a flat nib swept along the path (convex hulls of consecutive nib positions) — calligraphy: width
                   depends on direction relative to the fixed nib angle, and never falls below the nib's thickness;
       graphite    rendered offscreen at device resolution: a soft halo, then pressure-graded darkness (24 levels,
                   painted so the firmest pressure wins — no banding, no accumulation), then a page-anchored graphite
                   grain, composited with multiply so writing underneath stays visible — pencil grades, mechanical
                   pencil, charcoal;
       marker      round, chisel or broad felt tip in one fill, multiplied like dye;
       highlighter a chisel tip in one translucent fill, blended with “darken” (light paper) so text underneath stays
                   black and repeated highlighting does not turn muddy, or “screen” on a chalkboard;
       soft        the stroke's shape blurred by the canvas shadow (GPU), so there are no dab spacings at all;
       wash        watercolour: a body with a slightly irregular (noise-driven, deterministic) edge, a pigment rim and
                   granulation, multiplied so layers deepen. */
  const TAU = Math.PI * 2, SS = window.HWSS;
  const B = {
    fountain: { name: ['Fountain pen', 'قلم حبر'], kind: 'pen', w: 1.15, min: 0.34, press: 1, gamma: 1.35, speed: 0.16, taper: [1, 1.8], nib: 0.3, nibAngle: 35, desc: ['Flowing ink from a slightly italic nib: swells with pressure, fine on cross-strokes, tapered ends.', 'حبر متدفق من سن مائل قليلاً.'] },
    ballpoint: { name: ['Ballpoint', 'قلم جاف'], kind: 'pen', w: 0.62, min: 0.84, press: 0.3, gamma: 1, speed: 0.04, taper: [0.3, 0.6], density: true, desc: ['Even, controlled line with clean edges; firm pressure gives slightly richer ink.', 'خط منتظم بحواف نظيفة.'] },
    fineliner: { name: ['Fine liner', 'قلم رفيع'], kind: 'line', w: 0.72, cap: 'round', desc: ['Perfectly even width with round ends — for notes and labels.', 'عرض ثابت تماماً.'] },
    technical: { name: ['Technical pen', 'قلم فني'], kind: 'line', w: 0.55, cap: 'butt', join: 'miter', desc: ['Exact constant width, square ends and sharp corners — for diagrams.', 'عرض دقيق وزوايا حادة.'] },
    pencil: { name: ['Pencil', 'قلم رصاص'], kind: 'graphite', w: 1.05, grade: 'HB', desc: ['Graphite with real tooth: darker with pressure; tilt the stylus to shade. Grades HB, 2B, 4B and sketch.', 'جرافيت بملمس حقيقي.'] },
    mechanical: { name: ['Mechanical pencil', 'قلم رصاص ميكانيكي'], kind: 'graphite', w: 0.58, grade: 'mech', desc: ['A thin, even, precise graphite line for working out.', 'خط رصاص رفيع ودقيق.'] },
    calligraphy: { name: ['Calligraphy pen', 'قلم خط'], kind: 'nib', w: 2.3, thick: 0.11, press: 0.25, nibAngle: 45, desc: ['A flat nib at a fixed angle: thick and thin come from the direction of each stroke.', 'سن مسطح بزاوية ثابتة.'] },
    marker: { name: ['Marker', 'قلم عريض'], kind: 'marker', w: 2.8, alpha: 0.86, desc: ['Felt tip with even, saturated colour — round, chisel or broad.', 'رأس لباد بلون مشبع.'] },
    highlighter: { name: ['Highlighter', 'قلم تمييز'], kind: 'highlighter', w: 6, alpha: 0.4, desc: ['A translucent chisel tip that keeps the writing underneath crisp and readable.', 'رأس شفاف يحافظ على وضوح الكتابة.'] },
    brush: { name: ['Ink brush', 'فرشاة حبر'], kind: 'pen', w: 2.3, min: 0.1, press: 1.4, gamma: 1.15, speed: 0.45, taper: [2.4, 4], desc: ['Expressive width from pressure and speed, with long natural tapers.', 'عرض معبر وأطراف مستدقة.'] },
    airbrush: { name: ['Soft brush', 'فرشاة ناعمة'], kind: 'soft', w: 4, alpha: 0.55, desc: ['Continuous soft edges with no dab marks; colour builds where strokes overlap.', 'حواف ناعمة متصلة.'] },
    watercolour: { name: ['Watercolour', 'ألوان مائية'], kind: 'wash', w: 3.4, alpha: 0.68, desc: ['A translucent wash with a pigment rim and soft granulation; layers deepen.', 'غسلة شفافة بحافة صبغية.'] },
    charcoal: { name: ['Charcoal', 'فحم'], kind: 'graphite', w: 2.4, grade: 'charcoal', desc: ['Rich, dark, streaky marks for sketching.', 'علامات داكنة خشنة.'] },
    custom: { name: ['Custom pen', 'قلم مخصص'], kind: 'pen', w: 1, min: 0.4, press: 0.8, gamma: 1.2, speed: 0.3, taper: [1.2, 1.8], desc: ['Your own width, pressure, speed response, taper and nib.', 'قلمك الخاص.'] }
  };
  H.BRUSHES = B;
  H.brushName = k => T(...B[k].name); H.brushDesc = k => T(...(B[k].desc || ['', '']));
  // graphite grades: darkness range, grain (page units per texture pixel, amount of paper tooth), halo, width, pressure range
  const GRADES = {
    HB: { name: 'HB', d: [0.5, 0.78], grain: [0.34, 0.42, 11], halo: 0.18, haloA: 0.3, w: 1, press: 0.6 },
    '2B': { name: '2B', d: [0.62, 0.88], grain: [0.42, 0.36, 12], halo: 0.28, haloA: 0.34, w: 1.15, press: 0.75 },
    '4B': { name: '4B', d: [0.74, 0.97], grain: [0.6, 0.32, 13], halo: 0.4, haloA: 0.4, w: 1.4, press: 0.85 },
    sketch: { name: T('Sketch', 'رسم'), d: [0.42, 0.8], grain: [0.7, 0.46, 14], halo: 0.7, haloA: 0.26, w: 1.9, press: 0.9 },
    mech: { name: 'mech', d: [0.56, 0.8], grain: [0.24, 0.3, 15], halo: 0.05, haloA: 0.25, w: 1, press: 0.35 },
    charcoal: { name: 'charcoal', d: [0.76, 0.98], grain: [1, 0.5, 16, 1], halo: 0.5, haloA: 0.45, w: 1, press: 0.9 }
  };
  H.GRADES = GRADES;
  const rgb = hex => { const h = String(hex || '#000').replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const tint = (c, d) => `rgb(${Math.round(255 - d * (255 - c[0]))},${Math.round(255 - d * (255 - c[1]))},${Math.round(255 - d * (255 - c[2]))})`; // white → colour, for multiply compositing
  const scaleOf = g => { const m = g.getTransform ? g.getTransform() : null; return m ? Math.hypot(m.a, m.b) || 1 : 1; };
  const nominal = (it, b) => it.size * b.w;

  // the prepared geometry of an item, cached per item object (items are immutable; the live stroke is re-prepared each frame)
  const prepCache = new WeakMap();
  function geom(it, b) { let G = prepCache.get(it); if (G && G.n0 === it.pts.length) return G;
    const W = nominal(it, b) * (b.kind === 'graphite' ? (GRADES[(it.opt && it.opt.grade) || b.grade] || GRADES.HB).w : 1);
    G = SS.prepare(it.pts, { step: b.kind === 'pen' || b.kind === 'nib' || b.kind === 'line' ? SS.clamp(W * 0.3, 0.4, 2) : SS.clamp(W * 0.5, 0.5, 3), /* wide, soft-edged instruments: capsule hulls keep the outline exact at a coarser spacing */ zoom: it.z || 1, sigma: (1.1 + (it.sm || 0) * 5) / Math.sqrt(it.z || 1), pL: Math.max(4, W * 1.4), vL: Math.max(8, W * 2.5) }); G.n0 = it.pts.length; G.W = W; prepCache.set(it, G); return G; }
  // simulated pressure for devices without it — clearly a function of speed, never presented as real
  const simP = v => 0.62 - 0.26 * SS.smooth((v - 0.15) / 1.7);
  function radii(it, b, G, sc) {
    const o = it.opt || {}, W = G.W, min = o.min != null ? o.min : b.min, press = o.press != null ? o.press : b.press, gamma = b.gamma || 1, sp = o.speed != null ? o.speed : b.speed || 0;
    const nib = b.nib || (o.nib != null ? 0.3 : 0), nibA = ((o.nib != null ? o.nib : b.nibAngle) || 0) * Math.PI / 180, A = nib ? SS.tangents(G, W * 1.5) : null;
    const t0 = (o.taper != null ? o.taper : (b.taper || [0, 0])[0] * W), t1 = (o.taper != null ? o.taper * 1.6 : (b.taper || [0, 0])[1] * W), R = new Array(G.n);
    for (let i = 0; i < G.n; i++) { const p = it.pr ? G.p[i] : simP(G.v[i]), pe = SS.clamp(p * press + (1 - press) * 0.5, 0, 1);
      let w = W * (min + (1 - min) * Math.pow(pe, gamma)) * (1 - sp * SS.smooth((G.v[i] - 0.4) / 2.6));
      if (nib) w *= 1 - nib + nib * (0.55 + 0.45 * Math.abs(Math.sin(A[i] - nibA)));
      w *= SS.taper(G.s[i], G.len, t0, t1, 0.16); R[i] = w / 2; }
    SS.slopeLimit(R, G.s, 0.22); const rmin = 0.42 / sc; for (let i = 0; i < G.n; i++) if (R[i] < rmin) R[i] = rmin; // never thinner than ~1 device pixel
    return R; }
  // round-tip geometry: circles + circle–circle hulls, appended to the current path (one fill = a clean union)
  function capsules(g, X, Y, R, n) { for (let i = 0; i < n; i++) { g.moveTo(X[i] + R[i], Y[i]); g.arc(X[i], Y[i], R[i], 0, TAU); }
    for (let i = 0; i < n - 1; i++) { const q = SS.hull2(X[i], Y[i], R[i], X[i + 1], Y[i + 1], R[i + 1]); if (q) { g.moveTo(q[0][0], q[0][1]); g.lineTo(q[1][0], q[1][1]); g.lineTo(q[2][0], q[2][1]); g.lineTo(q[3][0], q[3][1]); } } }
  // flat-nib geometry: the convex hull of the nib at consecutive positions
  function nibSweep(g, X, Y, Hl, Wt, ang, n, round) { let prev = SS.nibPoly(X[0], Y[0], Hl[0], Wt, ang, round); if (n === 1) { poly(g, SS.convexHull(prev)); return; }
    for (let i = 1; i < n; i++) { const cur = SS.nibPoly(X[i], Y[i], Hl[i], Wt, ang, round); poly(g, SS.convexHull(prev.concat(cur))); prev = cur; } }
  const poly = (g, P) => { if (!P.length) return; g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); }; // no closePath: fill() closes every subpath, and closePath is O(path) in Chromium (quadratic over thousands of subpaths)
  // a reusable scratch canvas for offscreen instruments (graphite, watercolour) — never reallocated per stroke
  const scratch = document.createElement('canvas'), sx = scratch.getContext('2d');
  function offscreen(g, bb) { const m = g.getTransform(), sc = Math.hypot(m.a, m.b), cw = g.canvas.width, ch = g.canvas.height;
    let x0 = Math.floor(bb[0] * m.a + m.e), y0 = Math.floor(bb[1] * m.d + m.f), x1 = Math.ceil(bb[2] * m.a + m.e), y1 = Math.ceil(bb[3] * m.d + m.f);
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(cw, x1); y1 = Math.min(ch, y1); const w = x1 - x0, h = y1 - y0; if (w <= 0 || h <= 0) return null;
    if (scratch.width < w || scratch.height < h) { scratch.width = Math.max(scratch.width, w); scratch.height = Math.max(scratch.height, h); }
    sx.setTransform(1, 0, 0, 1, 0, 0); sx.globalCompositeOperation = 'source-over'; sx.globalAlpha = 1; sx.clearRect(0, 0, w, h); sx.setTransform(m.a, m.b, m.c, m.d, m.e - x0, m.f - y0); return { x0, y0, w, h, sc }; }
  function blit(g, o, op, mode) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = op; g.globalCompositeOperation = mode; g.drawImage(scratch, 0, 0, o.w, o.h, o.x0, o.y0, o.w, o.h); g.restore(); }
  // deterministic texture tiles (generated once), applied anchored to the PAGE so they never shift between live, final and zoom
  const tiles = {};
  function tile(key, make) { if (tiles[key]) return tiles[key]; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), im = x.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let xx = 0; xx < 128; xx++) { const a = make(xx, y), k = (y * 128 + xx) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = Math.round(SS.clamp(a, 0, 1) * 255); }
    x.putImageData(im, 0, 0); return (tiles[key] = c); }
  // graphite tooth: where the paper's grain stays white — fine and medium octaves of tileable noise plus per-pixel tooth
  const grainTile = (amt, seed, streak) => tile('g' + amt + seed + (streak ? 's' : ''), (x, y) => { const k = streak ? 0.25 : 1, h = SS.hash(x, y, seed + 3), n1 = SS.tileNoise(x / 4 * k, y / 4, 32 * k, seed), n2 = SS.tileNoise(x / 16 * k, y / 16, 8 * k, seed + 7); const v = 0.45 * h + 0.35 * n1 + 0.2 * n2; return SS.smooth((v - (1 - amt)) / 0.35) * 0.75; });
  const pattern = (ctx, tileCanvas, unit) => { const pt = ctx.createPattern(tileCanvas, 'repeat'); if (pt.setTransform && window.DOMMatrix) pt.setTransform(new DOMMatrix([unit, 0, 0, unit, 0, 0])); return pt; };

  function strokeItem(g, item, dark) {
    const b = B[item.brush] || B.fountain, col = item.color || '#1c1b19', op = item.opacity == null ? 1 : item.opacity, o = item.opt || {};
    if (!item.pts || !item.pts.length) return;
    const G = geom(item, b), sc = scaleOf(g), X = G.x, Y = G.y, n = G.n;
    g.save();
    if (b.kind === 'pen') { const R = radii(item, b, G, sc); let a = op;
      if (b.density && item.pr) { let m = 0; for (let i = 0; i < n; i++) m += G.p[i]; a *= 0.84 + 0.16 * SS.clamp(m / n * 1.6, 0, 1); } // ballpoint: firmer writing deposits richer ink
      g.fillStyle = hexA(col, a); g.beginPath(); capsules(g, X, Y, R, n); g.fill('nonzero'); }
    else if (b.kind === 'line') { const w = Math.max(nominal(item, b), 0.9 / sc); g.strokeStyle = hexA(col, op); g.lineWidth = w; g.lineCap = b.cap; g.lineJoin = b.join || 'round'; g.miterLimit = 2.5;
      if (n === 1) { g.fillStyle = hexA(col, op); g.beginPath(); if (b.cap === 'round') g.arc(X[0], Y[0], w / 2, 0, TAU); else g.rect(X[0] - w / 2, Y[0] - w / 2, w, w); g.fill(); }
      else { g.beginPath(); g.moveTo(X[0], Y[0]); for (let i = 1; i < n; i++) g.lineTo(X[i], Y[i]); g.stroke(); } }
    else if (b.kind === 'nib') { const W = nominal(item, b), ang = -((o.nib != null ? o.nib : b.nibAngle) * Math.PI / 180), press = o.press != null ? o.press : b.press, Hl = new Array(n);
      for (let i = 0; i < n; i++) { const p = item.pr ? G.p[i] : simP(G.v[i]); Hl[i] = W / 2 * (1 - press + press * SS.clamp(p * 1.6, 0.3, 1.3)) * SS.taper(G.s[i], G.len, W * 0.4, W * 0.6, 0.55); }
      SS.slopeLimit(Hl, G.s, 0.3); g.fillStyle = hexA(col, op); g.beginPath(); nibSweep(g, X, Y, Hl, Math.max(W * b.thick / 2, 0.45 / sc), ang, n, false); g.fill('nonzero'); }
    else if (b.kind === 'marker') { const tip = o.tip || 'round', W = nominal(item, b) * (tip === 'broad' ? 1.7 : 1), ang = -((o.angle != null ? o.angle : 35) * Math.PI / 180), Wt = W * 0.17;
      const Rr = X.map((_, i) => W / 2 * (item.pr ? 0.93 + 0.07 * G.p[i] : 1)), shape = (c, k) => { c.beginPath(); if (tip === 'chisel') nibSweep(c, X, Y, Rr.map(r => r * k), Wt * k, ang, n, true); else capsules(c, X, Y, Rr.map(r => r * k), n); };
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < n; i++) { x0 = Math.min(x0, X[i] - W); y0 = Math.min(y0, Y[i] - W); x1 = Math.max(x1, X[i] + W); y1 = Math.max(y1, Y[i] + W); }
      const os = offscreen(g, [x0, y0, x1, y1]); if (os) { sx.fillStyle = hexA(col, 1); shape(sx, 1); sx.fill('nonzero'); // felt tip: ink pools slightly at the edges, so the centre is a touch lighter
        sx.globalCompositeOperation = 'destination-out'; sx.globalAlpha = 0.09; shape(sx, 0.72); sx.fill('nonzero'); blit(g, os, op * b.alpha, dark ? 'source-over' : 'multiply'); } }
    else if (b.kind === 'highlighter') { const W = nominal(item, b), Hl = X.map(() => W / 2); g.fillStyle = hexA(col, 1); g.beginPath(); nibSweep(g, X, Y, Hl, W * 0.16, -((o.angle != null ? o.angle : 90) * Math.PI / 180), n, true);
      g.globalAlpha = op * (dark ? 0.55 : b.alpha); g.globalCompositeOperation = dark ? 'screen' : 'darken'; g.fill('nonzero'); }
    else if (b.kind === 'soft') { const R = radii(item, Object.assign({}, b, { min: 0.5, press: 0.6, gamma: 1, taper: [0.6, 0.8] }), G, sc), OFF = 1e5, dx = OFF / sc; let mr = 0; for (let i = 0; i < n; i++) mr += R[i]; mr /= n;
      g.shadowColor = hexA(col, op * b.alpha); g.shadowBlur = Math.max(1, mr * sc * 0.95); g.shadowOffsetX = OFF; g.shadowOffsetY = 0; g.fillStyle = '#000'; g.beginPath(); capsules(g, X.map(x => x - dx), Y, R.map(r => r * 0.72), n); g.fill('nonzero'); }
    else if (b.kind === 'wash') { const R0 = radii(item, Object.assign({}, b, { min: 0.55, press: 0.7, gamma: 1, taper: [0.5, 0.7] }), G, sc), R = R0.map((r, i) => r * (0.9 + 0.22 * SS.fbm1(G.s[i] / 22, (item.id || 'w').length * 31 + 7)));
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < n; i++) { x0 = Math.min(x0, X[i] - R[i]); y0 = Math.min(y0, Y[i] - R[i]); x1 = Math.max(x1, X[i] + R[i]); y1 = Math.max(y1, Y[i] + R[i]); }
      const os = offscreen(g, [x0 - 2, y0 - 2, x1 + 2, y1 + 2]); if (os) { sx.fillStyle = hexA(col, 1); sx.beginPath(); capsules(sx, X, Y, R, n); sx.fill();
        sx.globalCompositeOperation = 'destination-out'; sx.globalAlpha = 0.32; sx.beginPath(); capsules(sx, X, Y, R.map(r => r * 0.74), n); sx.fill(); // the pigment rim
        sx.globalAlpha = 0.5; sx.fillStyle = pattern(sx, grainTile(0.35, 21, false), 0.9); sx.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4); // granulation
        blit(g, os, op * b.alpha, dark ? 'source-over' : 'multiply'); } }
    else if (b.kind === 'graphite') graphite(g, item, b, G, sc, col, op, dark);
    g.restore();
  }
  function graphite(g, item, b, G, sc, col, op, dark) {
    const o = item.opt || {}, gr = GRADES[o.grade || b.grade] || GRADES.HB, X = G.x, Y = G.y, n = G.n, c = rgb(col), W = G.W, R = new Array(n), D = new Array(n);
    for (let i = 0; i < n; i++) { const p = item.pr ? G.p[i] : simP(G.v[i]), tilt = G.tilt[i] || 0, pe = SS.clamp(p * gr.press + (1 - gr.press) * 0.5, 0, 1);
      R[i] = W / 2 * (0.72 + 0.42 * pe) * (1 + 2.2 * tilt) * SS.taper(G.s[i], G.len, W * 0.6, W * 1.2, 0.35); D[i] = (gr.d[0] + (gr.d[1] - gr.d[0]) * pe) * (1 - 0.42 * tilt); }
    SS.slopeLimit(R, G.s, 0.25); const rmin = 0.45 / sc; for (let i = 0; i < n; i++) if (R[i] < rmin) R[i] = rmin;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, md = 0; const hf = 1 + gr.halo; for (let i = 0; i < n; i++) { const r = R[i] * hf; x0 = Math.min(x0, X[i] - r); y0 = Math.min(y0, Y[i] - r); x1 = Math.max(x1, X[i] + r); y1 = Math.max(y1, Y[i] + r); md += D[i]; } md /= n;
    const os = offscreen(g, [x0 - 1, y0 - 1, x1 + 1, y1 + 1]); if (!os) return;
    // 1 · a soft halo where the side of the lead brushes the paper
    if (gr.halo > 0.05) { let mr = 0; for (let i = 0; i < n; i++) mr += R[i]; mr /= n; const OFF = 1e5, dx = OFF / sc; // one blurred pass (the shape is drawn far away; only its blurred shadow lands here): a true soft falloff, never a band
      sx.save(); sx.shadowColor = tint(c, Math.min(1, md * gr.haloA * 1.6)); sx.shadowBlur = Math.max(1, mr * gr.halo * sc * 1.6); sx.shadowOffsetX = OFF; sx.shadowOffsetY = 0; sx.fillStyle = '#000'; sx.beginPath(); capsules(sx, X.map(x => x - dx), Y, R.map(r => r * (1 + gr.halo * 0.35)), n); sx.fill(); sx.restore(); }
    // 2 · pressure-graded darkness: 24 levels painted lightest first, so each pixel keeps the firmest pressure that passed over it
    const LV = 24, lv = D.map(d => Math.round(SS.clamp(d, 0, 1) * LV)), used = [...new Set(lv)].sort((a, b2) => a - b2);
    for (const q of used) { sx.fillStyle = tint(c, q / LV); sx.beginPath(); for (let i = 0; i < n; i++) { if (lv[i] !== q) continue; sx.moveTo(X[i] + R[i], Y[i]); sx.arc(X[i], Y[i], R[i], 0, TAU); if (i < n - 1 && lv[i + 1] <= q) { const h = SS.hull2(X[i], Y[i], R[i], X[i + 1], Y[i + 1], R[i + 1]); if (h) poly(sx, h); } if (i > 0 && lv[i - 1] < q) { const h = SS.hull2(X[i - 1], Y[i - 1], R[i - 1], X[i], Y[i], R[i]); if (h) poly(sx, h); } } sx.fill(); }
    // 3 · the paper's tooth shows through the graphite (page-anchored texture), more so for light pressure
    sx.globalCompositeOperation = 'source-atop'; sx.globalAlpha = 0.9 - md * 0.45; sx.fillStyle = pattern(sx, grainTile(gr.grain[1], gr.grain[2], gr.grain[3]), gr.grain[0]); sx.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
    blit(g, os, item.opacity == null ? 1 : item.opacity, dark ? 'source-over' : 'multiply');
  }
  H.strokeItem = strokeItem;
  H.strokeBlend = (item, dark) => { const b = B[item.brush] || {}; if (dark) return b.kind === 'highlighter' ? 'screen' : 'normal'; return b.kind === 'highlighter' ? 'darken' : (b.kind === 'graphite' || b.kind === 'marker' || b.kind === 'wash') ? 'multiply' : 'normal'; };
  // vector export of the same geometry (SVG): round-tip and nib instruments as filled paths, line instruments as
  // stroked polylines; graphite, soft brush and watercolour return null (they are embedded as images)
  H.strokeSVG = (it, fmt) => { const b = B[it.brush] || B.fountain, f = v => v.toFixed(2), op = it.opacity == null ? 1 : it.opacity; if (!it.pts || !it.pts.length) return '';
    const G = geom(it, b), X = G.x, Y = G.y, n = G.n, d = [];
    const circ = (x, y, r) => d.push(`M${f(x + r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(x - r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(x + r)} ${f(y)}Z`), pl = P => d.push('M' + P.map(q => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z');
    if (b.kind === 'pen' || (b.kind === 'marker' && (it.opt || {}).tip !== 'chisel')) { const R = b.kind === 'pen' ? radii(it, b, G, 3) : X.map(() => nominal(it, b) * ((it.opt || {}).tip === 'broad' ? 1.7 : 1) / 2); for (let i = 0; i < n; i++) circ(X[i], Y[i], R[i]); for (let i = 0; i < n - 1; i++) { const q = SS.hull2(X[i], Y[i], R[i], X[i + 1], Y[i + 1], R[i + 1]); if (q) pl(q); }
      const a = b.kind === 'marker' ? op * b.alpha : op; return `<path d="${d.join('')}" fill="${it.color}" fill-opacity="${a.toFixed(3)}" fill-rule="nonzero"${b.kind === 'marker' ? ' style="mix-blend-mode:multiply"' : ''}/>`; }
    if (b.kind === 'line') return `<polyline points="${X.map((x, i) => f(x) + ',' + f(Y[i])).join(' ')}" fill="none" stroke="${it.color}" stroke-opacity="${op}" stroke-width="${f(nominal(it, b))}" stroke-linecap="${b.cap === 'butt' ? 'butt' : 'round'}" stroke-linejoin="${b.join || 'round'}" stroke-miterlimit="2.5"/>`;
    return null; };
  // resampled centreline [x, y, p, t] — used by exports and analysis
  function resample(pts) { const G = SS.prepare(pts, { step: 1.5 }); return G.x.map((x, i) => [x, G.y[i], G.p[i], G.t[i]]); }
  function smoothPath(g, pts) { if (pts.length < 3) { g.moveTo(pts[0][0], pts[0][1]); g.lineTo((pts[1] || pts[0])[0] + 0.01, (pts[1] || pts[0])[1]); return; } g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } const l = pts[pts.length - 1]; g.lineTo(l[0], l[1]); }
  const hexA = (hex, a) => { const c = rgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  H.hexA = hexA;

  /* ---------- the safe expression compiler (hws-pure.js; never eval) ---------- */
  H.expr = src => { const c = HWSP.fx(src); return c.f; };

  /* ---------- science components (drawn in a local box ~ 100 × 100 around 0,0) ---------- */
  const ST = {
    block: (g, it) => { g.fillStyle = H.hexA(it.color, 0.12); g.fillRect(-40, -30, 80, 60); g.strokeRect(-40, -30, 80, 60); if (it.props && it.props.label) txt(g, it.props.label, 0, 5, 18); },
    cart: (g) => { g.strokeRect(-50, -30, 100, 40); [-28, 28].forEach(x => { g.beginPath(); g.arc(x, 18, 12, 0, 7); g.stroke(); }); },
    ball: (g, it) => { g.fillStyle = H.hexA(it.color, 0.15); g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); g.stroke(); },
    incline: (g, it) => { const a = ((it.props && it.props.angle) || 30) * Math.PI / 180, L = 220; g.beginPath(); g.moveTo(-L / 2, 50); g.lineTo(L / 2, 50); g.lineTo(L / 2, 50 - Math.tan(a) * L); g.closePath(); g.fillStyle = H.hexA(it.color, 0.08); g.fill(); g.stroke(); g.beginPath(); g.arc(-L / 2, 50, 34, -a, 0); g.stroke(); txt(g, Math.round(a * 180 / Math.PI) + '°', -L / 2 + 52, 42, 15); },
    pulley: (g) => { g.beginPath(); g.arc(0, 0, 28, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill(); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -55); g.stroke(); g.beginPath(); g.moveTo(-20, -55); g.lineTo(20, -55); g.stroke(); },
    spring: (g) => { g.beginPath(); g.moveTo(-60, 0); for (let i = 0; i <= 12; i++) g.lineTo(-45 + i * 7.5, i % 2 ? -14 : 14); g.lineTo(60, 0); g.stroke(); },
    pendulum: (g) => { g.beginPath(); g.moveTo(-30, -60); g.lineTo(30, -60); g.stroke(); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, -60); g.lineTo(0, 40); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(0, -60); g.lineTo(30, 30); g.stroke(); g.beginPath(); g.arc(30, 30, 12, 0, 7); g.stroke(); },
    cell: (g) => { g.beginPath(); g.moveTo(-50, 0); g.lineTo(-6, 0); g.moveTo(-6, -24); g.lineTo(-6, 24); g.moveTo(6, -12); g.lineTo(6, 12); g.moveTo(6, 0); g.lineTo(50, 0); g.stroke(); txt(g, '+', -14, -28, 14); },
    battery: (g) => { g.beginPath(); g.moveTo(-60, 0); g.lineTo(-22, 0); [-22, -6, 10].forEach((x, i) => { g.moveTo(x, -22); g.lineTo(x, 22); g.moveTo(x + 8, -11); g.lineTo(x + 8, 11); }); g.moveTo(18, 0); g.lineTo(60, 0); g.stroke(); },
    resistor: (g) => { g.beginPath(); g.moveTo(-60, 0); g.lineTo(-30, 0); g.moveTo(30, 0); g.lineTo(60, 0); g.stroke(); g.strokeRect(-30, -12, 60, 24); },
    bulb: (g) => { g.beginPath(); g.moveTo(-60, 0); g.lineTo(-20, 0); g.moveTo(20, 0); g.lineTo(60, 0); g.stroke(); g.beginPath(); g.arc(0, 0, 20, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-14, -14); g.lineTo(14, 14); g.moveTo(14, -14); g.lineTo(-14, 14); g.stroke(); },
    switch: (g) => { g.beginPath(); g.moveTo(-60, 0); g.lineTo(-20, 0); g.lineTo(18, -20); g.moveTo(20, 0); g.lineTo(60, 0); g.stroke(); g.beginPath(); g.arc(-20, 0, 3, 0, 7); g.arc(20, 0, 3, 0, 7); g.fill(); },
    ammeter: (g) => { meter(g, 'A'); }, voltmeter: (g) => { meter(g, 'V'); },
    capacitor: (g) => { g.beginPath(); g.moveTo(-60, 0); g.lineTo(-6, 0); g.moveTo(-6, -22); g.lineTo(-6, 22); g.moveTo(6, -22); g.lineTo(6, 22); g.moveTo(6, 0); g.lineTo(60, 0); g.stroke(); },
    lens: (g) => { g.beginPath(); g.ellipse(0, 0, 12, 70, 0, 0, 7); g.stroke(); g.setLineDash([5, 5]); g.beginPath(); g.moveTo(-120, 0); g.lineTo(120, 0); g.stroke(); g.setLineDash([]); [-70, 70].forEach(x => { g.beginPath(); g.arc(x, 0, 3, 0, 7); g.fill(); txt(g, 'F', x, 18, 13); }); },
    concave: (g) => { g.beginPath(); g.moveTo(-14, -70); g.quadraticCurveTo(4, 0, -14, 70); g.lineTo(14, 70); g.quadraticCurveTo(-4, 0, 14, -70); g.closePath(); g.stroke(); },
    mirror: (g) => { g.beginPath(); g.moveTo(0, -70); g.lineTo(0, 70); g.stroke(); for (let y = -66; y <= 66; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(10, y + 8); g.stroke(); } },
    prism: (g, it) => { g.beginPath(); g.moveTo(0, -60); g.lineTo(55, 40); g.lineTo(-55, 40); g.closePath(); g.fillStyle = H.hexA(it.color, 0.08); g.fill(); g.stroke(); },
    beaker: (g) => { g.beginPath(); g.moveTo(-40, -55); g.lineTo(-40, 50); g.lineTo(40, 50); g.lineTo(40, -55); g.stroke(); for (let y = -30; y <= 30; y += 20) { g.beginPath(); g.moveTo(-40, y); g.lineTo(-28, y); g.stroke(); } },
    flask: (g) => { g.beginPath(); g.moveTo(-12, -60); g.lineTo(-12, -20); g.lineTo(-45, 45); g.lineTo(45, 45); g.lineTo(12, -20); g.lineTo(12, -60); g.stroke(); },
    axes: (g) => { g.beginPath(); g.moveTo(-60, 50); g.lineTo(70, 50); g.moveTo(-60, 50); g.lineTo(-60, -70); g.stroke(); arrowHead(g, 70, 50, 0); arrowHead(g, -60, -70, -Math.PI / 2); txt(g, 'x', 76, 66, 13); txt(g, 'y', -48, -66, 13); },
    numberline: (g) => { g.beginPath(); g.moveTo(-110, 0); g.lineTo(110, 0); g.stroke(); arrowHead(g, 110, 0, 0); arrowHead(g, -110, 0, Math.PI); for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(i * 20, -6); g.lineTo(i * 20, 6); g.stroke(); txt(g, String(i), i * 20, 20, 11); } },
    protractor: (g) => { g.beginPath(); g.arc(0, 30, 90, Math.PI, 0); g.lineTo(-90, 30); g.stroke(); for (let d = 0; d <= 180; d += 10) { const a = Math.PI + d * Math.PI / 180, r1 = d % 30 ? 82 : 74; g.beginPath(); g.moveTo(Math.cos(a) * 90, 30 + Math.sin(a) * 90); g.lineTo(Math.cos(a) * r1, 30 + Math.sin(a) * r1); g.stroke(); if (!(d % 30)) txt(g, String(d), Math.cos(a) * 62, 34 + Math.sin(a) * 62, 10); } }
  };
  function meter(g, L) { g.beginPath(); g.moveTo(-60, 0); g.lineTo(-20, 0); g.moveTo(20, 0); g.lineTo(60, 0); g.stroke(); g.beginPath(); g.arc(0, 0, 20, 0, 7); g.stroke(); txt(g, L, 0, 6, 17); }
  function txt(g, s, x, y, size) { const f = g.fillStyle; g.fillStyle = g.strokeStyle; g.font = `600 ${size}px ui-sans-serif, system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(s, x, y); g.fillStyle = f; }
  function arrowHead(g, x, y, a, s = 12) { g.save(); g.fillStyle = g.strokeStyle; g.beginPath(); g.moveTo(x, y); g.lineTo(x - s * Math.cos(a - 0.4), y - s * Math.sin(a - 0.4)); g.lineTo(x - s * Math.cos(a + 0.4), y - s * Math.sin(a + 0.4)); g.closePath(); g.fill(); g.restore(); }
  H.STAMPS = { block: ['Block', 'كتلة'], cart: ['Cart', 'عربة'], ball: ['Ball', 'كرة'], incline: ['Inclined plane', 'مستوى مائل'], pulley: ['Pulley', 'بكرة'], spring: ['Spring', 'نابض'], pendulum: ['Pendulum', 'بندول'], cell: ['Cell', 'خلية كهربائية'], battery: ['Battery', 'بطارية'], resistor: ['Resistor', 'مقاومة'], bulb: ['Lamp', 'مصباح'], switch: ['Switch', 'مفتاح'], ammeter: ['Ammeter', 'أميتر'], voltmeter: ['Voltmeter', 'فولتميتر'], capacitor: ['Capacitor', 'مكثف'], lens: ['Converging lens', 'عدسة محدبة'], concave: ['Diverging lens', 'عدسة مقعرة'], mirror: ['Plane mirror', 'مرآة'], prism: ['Prism', 'منشور'], beaker: ['Beaker', 'كأس'], flask: ['Conical flask', 'دورق'], axes: ['Axes', 'محاور'], numberline: ['Number line', 'خط الأعداد'], protractor: ['Protractor', 'منقلة'] };
  H.stampBox = it => { const r = it.k === 'incline' ? 120 : it.k === 'lens' ? 125 : it.k === 'numberline' ? 118 : it.k === 'protractor' ? 95 : 72; return r * (it.s || 1); };

  /* ---------- items ---------- */
  const imgs = new Map();
  H.image = (it, redraw) => { let im = imgs.get(it.id + it.src.length); if (!im) { im = new Image(); im.onload = () => redraw && redraw(); im.src = it.src; imgs.set(it.id + it.src.length, im); } return im.complete && im.naturalWidth ? im : null; };
  H.forgetImages = () => imgs.clear();
  /* Shapes. “Box” shapes (rect, rrect, ellipse, tri, rtri, star, npoly, grid, arc) are stored UNROTATED as two corners
     plus it.rot about their centre, so rotating and scaling never distorts them; path shapes (line, arrow, darrow,
     poly, curve, bezier, free) store their points, which transform exactly. */
  const BOX = new Set(['rect', 'rrect', 'ellipse', 'tri', 'rtri', 'star', 'npoly', 'grid', 'arc', 'callout']);
  H.isBoxShape = it => it.t === 'shape' && BOX.has(it.k);
  const boxOf = p => [Math.min(p[0][0], p[1][0]), Math.min(p[0][1], p[1][1]), Math.max(p[0][0], p[1][0]), Math.max(p[0][1], p[1][1])];
  H.shapePath = (g, it) => { // builds the path in the shape's local frame (centre at 0,0 for box shapes)
    const p = it.pts;
    if (BOX.has(it.k)) { const [x0, y0, x1, y1] = boxOf(p), w = x1 - x0, h = y1 - y0, hx = w / 2, hy = h / 2;
      if (it.k === 'rect' || it.k === 'grid' || it.k === 'callout') g.rect(-hx, -hy, w, h);
      else if (it.k === 'rrect') { const r = Math.min(it.r != null ? it.r : 18, hx, hy); g.moveTo(-hx + r, -hy); g.arcTo(hx, -hy, hx, hy, r); g.arcTo(hx, hy, -hx, hy, r); g.arcTo(-hx, hy, -hx, -hy, r); g.arcTo(-hx, -hy, hx, -hy, r); g.closePath(); }
      else if (it.k === 'ellipse') g.ellipse(0, 0, hx + 0.01, hy + 0.01, 0, 0, Math.PI * 2);
      else if (it.k === 'tri') { g.moveTo(0, -hy); g.lineTo(hx, hy); g.lineTo(-hx, hy); g.closePath(); }
      else if (it.k === 'rtri') { g.moveTo(-hx, -hy); g.lineTo(-hx, hy); g.lineTo(hx, hy); g.closePath(); }
      else if (it.k === 'star' || it.k === 'npoly') { const n = it.n || 5, q = it.k === 'star' ? HWSP.star(0, 0, 1, it.inner || 0.42, n) : HWSP.regularPolygon(0, 0, 1, n); q.forEach((v, i) => (i ? g.lineTo(v[0] * hx, v[1] * hy) : g.moveTo(v[0] * hx, v[1] * hy))); g.closePath(); }
      else if (it.k === 'arc') { const a0 = (it.a0 != null ? it.a0 : -90) * Math.PI / 180, sw = (it.sweep != null ? it.sweep : 90) * Math.PI / 180; g.ellipse(0, 0, hx + 0.01, hy + 0.01, 0, a0, a0 + sw, sw < 0); if (it.sector) { g.lineTo(0, 0); g.closePath(); } }
      return; }
    if (it.k === 'curve') { g.moveTo(p[0][0], p[0][1]); g.quadraticCurveTo(p[2][0], p[2][1], p[1][0], p[1][1]); return; }
    if (it.k === 'bezier') { g.moveTo(p[0][0], p[0][1]); g.bezierCurveTo(p[2][0], p[2][1], p[3][0], p[3][1], p[1][0], p[1][1]); return; }
    p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (it.closed || it.k === 'free') g.closePath();
  };
  H.shapeCentre = it => { const b = boxOf(it.pts); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
  function shape(g, it) {
    const p = it.pts; g.lineWidth = it.w || 3; g.strokeStyle = it.color; g.lineCap = it.cap || 'round'; g.lineJoin = 'round'; if (it.op != null) g.globalAlpha = it.op;
    const dash = () => { if (it.dash) g.setLineDash(it.dash === 'dot' ? [0.1, it.w * 2.4] : [it.w * 3, it.w * 2.4]); };
    const fill = () => { if (it.fill) { g.fillStyle = H.hexA(it.fill, it.fillA == null ? 0.25 : it.fillA); g.fill(); } };
    if (BOX.has(it.k)) { const [cx, cy] = H.shapeCentre(it); g.translate(cx, cy); if (it.rot) g.rotate(it.rot);
      if (it.k === 'callout') { const [x0, y0, x1, y1] = boxOf(p), hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, tx = (it.tail ? it.tail[0] : -hx * 0.6) , ty = it.tail ? it.tail[1] : hy + 40; g.beginPath(); g.moveTo(-hx + 12, -hy); g.arcTo(hx, -hy, hx, hy, 12); g.arcTo(hx, hy, -hx, hy, 12); const bx = Math.max(-hx + 14, Math.min(hx - 40, tx)); g.lineTo(bx + 30, hy); g.lineTo(tx, ty); g.lineTo(bx + 6, hy); g.arcTo(-hx, hy, -hx, -hy, 12); g.arcTo(-hx, -hy, hx, -hy, 12); g.closePath(); g.fillStyle = H.hexA(it.fill || '#fffbe6', it.fillA == null ? 0.95 : it.fillA); g.fill(); g.stroke();
        if (it.text) { g.fillStyle = it.textColor || '#1c1b19'; textBlock(g, { text: it.text, size: it.fs || 22, font: it.font || 'sans', box: hx * 2 - 24 }, -hx + 12, -hy + 10); } return; }
      g.beginPath(); H.shapePath(g, it); if (it.k !== 'arc' || it.sector) fill(); dash(); g.stroke(); g.setLineDash([]);
      if (it.k === 'grid') { const [x0, y0, x1, y1] = boxOf(p), w = x1 - x0, h = y1 - y0, c = Math.max(6, it.cell || 40); g.lineWidth = Math.max(0.6, (it.w || 3) * 0.4); g.beginPath(); for (let x = -w / 2 + c; x < w / 2 - 0.5; x += c) { g.moveTo(x, -h / 2); g.lineTo(x, h / 2); } for (let y = -h / 2 + c; y < h / 2 - 0.5; y += c) { g.moveTo(-w / 2, y); g.lineTo(w / 2, y); } g.stroke(); }
      return; }
    g.beginPath(); H.shapePath(g, it); if (it.k === 'poly' || it.k === 'free') fill(); dash(); g.stroke(); g.setLineDash([]);
    if (it.k === 'line' || it.k === 'arrow' || it.k === 'darrow') { const a = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), hs = 8 + (it.w || 3) * 2.4; if (it.k !== 'line') arrowHead(g, p[1][0], p[1][1], a, hs); if (it.k === 'darrow') arrowHead(g, p[0][0], p[0][1], a + Math.PI, hs);
      if (it.label) { const mx = (p[0][0] + p[1][0]) / 2, my = (p[0][1] + p[1][1]) / 2; g.fillStyle = it.color; g.font = `italic 600 ${18 + (it.w || 3)}px Georgia, serif`; g.textAlign = 'center'; g.fillText(it.label, mx - Math.sin(a) * 20, my + Math.cos(a) * 20 + 6); } }
    if (it.k === 'leader') { g.fillStyle = it.color; g.beginPath(); g.arc(p[0][0], p[0][1], Math.max(3, (it.w || 2) * 1.4), 0, 7); g.fill(); const right = p[1][0] >= p[0][0]; g.font = `600 ${it.fs || 20}px ${FONTS[it.font] || FONTS.sans}`; g.textBaseline = 'middle'; g.textAlign = right ? 'left' : 'right'; g.fillText(it.text || '', p[1][0] + (right ? 8 : -8), p[1][1]); g.textBaseline = 'alphabetic'; }
    if (it.k === 'bezier' && it.arrow) { const a = Math.atan2(p[1][1] - p[3][1], p[1][0] - p[3][0]); arrowHead(g, p[1][0], p[1][1], a, 8 + (it.w || 3) * 2.4); }
  }
  H.drawShape = shape;

  /* ---------- text: fonts, bold / italic / underline, alignment, wrapping, bullet lists, simple maths (x^2, H_2O) ---------- */
  const FONTS = { sans: 'ui-sans-serif, system-ui, "Instrument Sans", sans-serif', serif: 'Fraunces, Georgia, serif', hand: 'Caveat, "Segoe Print", "Comic Sans MS", cursive', mono: 'ui-monospace, "JetBrains Mono", monospace', maths: '"Cambria Math", "STIX Two Math", Georgia, serif' };
  H.FONTS = FONTS;
  const fontOf = it => `${it.italic ? 'italic ' : ''}${it.bold ? 700 : it.weight || 500} ${it.size}px ${FONTS[it.font] || FONTS.sans}`;
  const mctx = document.createElement('canvas').getContext('2d');
  // a run of text with ^superscripts and _subscripts → [{s, dy, k}]
  function runs(str, math) { if (!math) return [{ s: str, dy: 0, k: 1 }]; const out = []; let i = 0; const rd = () => { if (str[i] === '{') { const j = str.indexOf('}', i); const s = str.slice(i + 1, j < 0 ? undefined : j); i = j < 0 ? str.length : j + 1; return s; } const m = /^[^\s^_]+?(?=[\s^_+\-=,)]|$)|^./.exec(str.slice(i)); i += m[0].length; return m[0]; };
    let cur = ''; while (i < str.length) { const c = str[i]; if (c === '^' || c === '_') { if (cur) out.push({ s: cur, dy: 0, k: 1 }); cur = ''; i++; out.push({ s: rd(), dy: c === '^' ? -0.38 : 0.22, k: 0.68 }); } else { cur += c; i++; } } if (cur) out.push({ s: cur, dy: 0, k: 1 }); return out; }
  function lineWidthOf(g, it, s) { return runs(s, it.font === 'maths').reduce((w, r) => { g.font = fontOf(Object.assign({}, it, { size: it.size * r.k })); return w + g.measureText(r.s).width; }, 0); }
  function wrapLines(g, it) { const raw = String(it.text).split('\n').map((l, i) => (it.list && l.trim() ? (it.list === 'num' ? (i + 1) + '. ' : '• ') + l : l)); if (!it.box) return raw; const out = []; raw.forEach(l => { const words = l.split(/(\s+)/); let cur = ''; words.forEach(w => { const t = cur + w; if (cur && lineWidthOf(g, it, t) > it.box) { out.push(cur.trimEnd()); cur = w.trimStart(); } else cur = t; }); out.push(cur); }); return out; }
  function textBlock(g, it, x, y) {
    g.textBaseline = 'top'; const lines = wrapLines(g, it), lh = it.size * 1.28, W = it.box || Math.max(...lines.map(l => lineWidthOf(g, it, l)), 1);
    lines.forEach((ln, i) => { const lw = lineWidthOf(g, it, ln); let cx = x + (it.align === 'center' ? (W - lw) / 2 : it.align === 'right' ? W - lw : 0); const y0 = y + i * lh;
      runs(ln, it.font === 'maths').forEach(r => { g.font = fontOf(Object.assign({}, it, { size: it.size * r.k })); g.fillText(r.s, cx, y0 + r.dy * it.size + (1 - r.k) * it.size * 0.2); const rw = g.measureText(r.s).width; if (it.underline) g.fillRect(cx, y0 + it.size * 1.02, rw, Math.max(1, it.size / 14)); cx += rw; }); });
    return [W, lines.length * lh];
  }
  H.textSize = it => textBlock(mctx, it, 0, 0); // measuring = laying out on a scratch context

  function fnItem(g, it, page) { let f; try { f = H.expr(it.expr); } catch (e) { return; } const F = H.frame(page); g.strokeStyle = it.color; g.lineWidth = it.w || 3; g.lineJoin = 'round'; g.beginPath(); let pen = false;
    for (let px = 0; px <= page.w; px += 1.5) { const x = (px - F.ox) / F.u, y = f(x); if (!isFinite(y) || Math.abs(y) > 1e4) { pen = false; continue; } const py = F.oy - y * F.u; if (py < -page.h || py > page.h * 2) { pen = false; continue; } if (pen) g.lineTo(px, py); else { g.moveTo(px, py); pen = true; } } g.stroke();
    g.fillStyle = it.color; g.font = 'italic 600 18px Georgia, serif'; g.textAlign = 'left'; g.fillText('y = ' + it.expr.replace(/^y=/, ''), (it.lx != null ? it.lx : 24), (it.ly != null ? it.ly : 40)); }
  // measurements carry their unit: on coordinate/graph paper, grid units; on any other paper, centimetres at print size
  H.measureUnit = page => (/^(coord|graph|maths|physics)$/.test(page.paper) ? 'grid' : 'cm');
  H.lengthLabel = (L, page) => { if (H.measureUnit(page) === 'grid') return (L / H.frame(page).u).toFixed(2) + ' ' + T('squares', 'مربع'); return (L / H.PX_PER_MM / 10).toFixed(2) + ' cm'; };
  function measure(g, it, page) { const p = it.pts; g.strokeStyle = it.color; g.fillStyle = it.color; g.lineWidth = 2;
    if (it.k === 'angle' && p.length === 3) { const [a, o, b] = p, a1 = Math.atan2(a[1] - o[1], a[0] - o[0]), a2 = Math.atan2(b[1] - o[1], b[0] - o[0]); let d = a2 - a1; while (d < -Math.PI) d += 2 * Math.PI; while (d > Math.PI) d -= 2 * Math.PI; const deg = Math.abs(d * 180 / Math.PI);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(o[0], o[1]); g.lineTo(b[0], b[1]); g.stroke(); g.beginPath(); g.arc(o[0], o[1], 36, a1, a1 + d, d < 0); g.stroke(); const m = a1 + d / 2; g.font = '700 17px ui-sans-serif, system-ui'; g.textAlign = 'center'; g.fillText(deg.toFixed(1) + '°', o[0] + Math.cos(m) * 58, o[1] + Math.sin(m) * 58 + 6); }
    if (it.k === 'ruler' && p.length === 2) { const L = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), a = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]); g.beginPath(); g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); g.stroke();
      [0, 1].forEach(i => { g.beginPath(); g.moveTo(p[i][0] - Math.sin(a) * 9, p[i][1] + Math.cos(a) * 9); g.lineTo(p[i][0] + Math.sin(a) * 9, p[i][1] - Math.cos(a) * 9); g.stroke(); });
      g.save(); g.translate((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2); g.rotate(Math.abs(a) > Math.PI / 2 ? a + Math.PI : a); g.font = '700 16px ui-sans-serif, system-ui'; g.textAlign = 'center'; g.fillText(H.lengthLabel(L, page), 0, -10); g.restore(); }
    if (it.k === 'point') { const F = H.frame(page), x = (p[0][0] - F.ox) / F.u, y = (F.oy - p[0][1]) / F.u; g.beginPath(); g.arc(p[0][0], p[0][1], 6, 0, 7); g.fill(); g.font = '600 15px ui-sans-serif, system-ui'; g.textAlign = 'left'; g.fillText(`${it.label ? it.label + ' ' : ''}(${+x.toFixed(2)}, ${+y.toFixed(2)})`, p[0][0] + 10, p[0][1] - 10); }
    if (it.k === 'compass' && p.length === 2) { const r = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), a0 = it.a0 != null ? it.a0 : 0, sw = it.sweep != null ? it.sweep : Math.PI * 2; g.lineWidth = it.w || 2; g.beginPath(); g.arc(p[0][0], p[0][1], r, a0, a0 + sw, sw < 0); g.stroke(); if (it.centre !== false) { g.beginPath(); g.moveTo(p[0][0] - 5, p[0][1]); g.lineTo(p[0][0] + 5, p[0][1]); g.moveTo(p[0][0], p[0][1] - 5); g.lineTo(p[0][0], p[0][1] + 5); g.stroke(); } } }
  function note(g, it) { const w = it.w || 220, h = it.h || 150; g.save(); g.translate(it.x, it.y); if (it.rot) g.rotate(it.rot); g.shadowColor = 'rgba(0,0,0,.18)'; g.shadowBlur = 10; g.shadowOffsetY = 4; g.fillStyle = it.fill || '#fff3a8'; g.fillRect(0, 0, w, h); g.shadowColor = 'transparent'; g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 0, w, 18);
    g.fillStyle = '#3a3320'; textBlock(g, { text: it.text || '', size: it.size || 20, font: it.font || 'hand', box: w - 20 }, 10, 26); if (it.author) { g.font = '600 11px ui-sans-serif, system-ui'; g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(it.author, 8, 4); } g.restore(); }
  H.render = (g, it, page, o = {}) => {
    g.save();
    if (it.t === 'stroke') strokeItem(g, it, o.dark);
    else if (it.t === 'erase') { g.globalCompositeOperation = 'destination-out'; g.strokeStyle = '#000'; g.lineWidth = it.size; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); smoothPath(g, it.pts); g.stroke(); }
    else if (it.t === 'shape') shape(g, it);
    else if (it.t === 'text') { g.translate(it.x, it.y); if (it.rot) g.rotate(it.rot); g.fillStyle = it.color; if (it.op != null) g.globalAlpha = it.op; textBlock(g, it, 0, 0); }
    else if (it.t === 'note') note(g, it);
    else if (it.t === 'image') { const im = H.image(it, o.redraw); g.translate(it.x + it.w / 2, it.y + it.h / 2); if (it.rot) g.rotate(it.rot); if (it.op != null) g.globalAlpha = it.op; if (im) g.drawImage(im, -it.w / 2, -it.h / 2, it.w, it.h); else { g.strokeStyle = '#999'; g.strokeRect(-it.w / 2, -it.h / 2, it.w, it.h); } }
    else if (it.t === 'fn') fnItem(g, it, page);
    else if (it.t === 'stamp') { g.translate(it.x, it.y); if (it.rot) g.rotate(it.rot); g.scale(it.s || 1, it.s || 1); g.strokeStyle = it.color; g.fillStyle = it.color; g.lineWidth = (it.w || 2.5) / (it.s || 1); g.lineCap = 'round'; g.lineJoin = 'round'; (ST[it.k] || ST.block)(g, it); }
    else if (it.t === 'measure') measure(g, it, page);
    else if (H.renderExtra && H.renderExtra[it.t]) H.renderExtra[it.t](g, it, page, o);
    g.restore();
  };

  /* ---------- bounds (cached: items are immutable), hit-testing and transforms ---------- */
  const bbCache = new WeakMap();
  const rotPts = (pts, c, a) => { const ca = Math.cos(a), sa = Math.sin(a); return pts.map(q => [c[0] + (q[0] - c[0]) * ca - (q[1] - c[1]) * sa, c[1] + (q[0] - c[0]) * sa + (q[1] - c[1]) * ca]); };
  function bboxRaw(it, page) {
    if (H.bboxExtra && H.bboxExtra[it.t]) return H.bboxExtra[it.t](it, page); // section objects (graphs, science diagrams, guides) know their own bounds
    if (H.isBoxShape(it)) { const [x0, y0, x1, y1] = boxOf(it.pts), c = [(x0 + x1) / 2, (y0 + y1) / 2], pad = (it.w || 3) / 2 + 2; let q = rotPts([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], c, it.rot || 0); if (it.k === 'callout') q = q.concat(rotPts([[c[0] + (it.tail ? it.tail[0] : -(x1 - x0) * 0.3), c[1] + (it.tail ? it.tail[1] : (y1 - y0) / 2 + 40)]], c, it.rot || 0)); const b = HWSP.bboxOf(q); return [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad]; }
    if (it.t === 'measure' && it.k === 'compass') { const r = Math.hypot(it.pts[1][0] - it.pts[0][0], it.pts[1][1] - it.pts[0][1]); return [it.pts[0][0] - r - 3, it.pts[0][1] - r - 3, it.pts[0][0] + r + 3, it.pts[0][1] + r + 3]; }
    if (it.t === 'shape' && it.k === 'leader') { mctx.font = `600 ${it.fs || 20}px ${FONTS[it.font] || FONTS.sans}`; const tw = mctx.measureText(it.text || '').width + 12, p = it.pts, right = p[1][0] >= p[0][0], fs = it.fs || 20; return HWSP.bboxOf([p[0], p[1], [p[1][0] + (right ? tw : -tw), p[1][1] - fs * 0.7], [p[1][0], p[1][1] + fs * 0.7]]).map((v, i) => v + (i < 2 ? -4 : 4)); }
    if (it.pts) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; it.pts.forEach(p => { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1]; }); const kd = it.t === 'stroke' ? (H.BRUSHES[it.brush] || {}).kind : '', tilt = kd === 'graphite' ? 4.8 : kd === 'soft' ? 2.4 : kd === 'wash' ? 1.4 : kd === 'marker' ? 1.8 : 1, pad = (it.size || it.w || 3) * ((H.BRUSHES[it.brush] || {}).w || 1) * tilt / 2 + (it.label ? 30 : 2) + (it.k === 'angle' ? 70 : 0); return [x0 - pad, y0 - pad, x1 + pad, y1 + pad]; }
    if (it.t === 'text') { const [w, h] = H.textSize(it), c = [it.x, it.y]; return HWSP.bboxOf(rotPts([[it.x, it.y], [it.x + w, it.y], [it.x + w, it.y + h], [it.x, it.y + h]], c, it.rot || 0)); }
    if (it.t === 'note') return [it.x - 4, it.y - 4, it.x + (it.w || 220) + 4, it.y + (it.h || 150) + 8];
    if (it.t === 'image') { const c = [it.x + it.w / 2, it.y + it.h / 2]; return HWSP.bboxOf(rotPts([[it.x, it.y], [it.x + it.w, it.y], [it.x + it.w, it.y + it.h], [it.x, it.y + it.h]], c, it.rot || 0)); }
    if (it.t === 'stamp') { const r = H.stampBox(it); return [it.x - r, it.y - r, it.x + r, it.y + r]; }
    if (it.t === 'fn') return [0, 0, page.w, page.h];
    return [0, 0, 0, 0];
  }
  H.bbox = (it, page) => { if (it.t === 'fn') return bboxRaw(it, page); let b = bbCache.get(it); if (!b) { b = bboxRaw(it, page); bbCache.set(it, b); } return b; };
  const segDist = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l)) : 0; return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
  H.hit = (it, x, y, tol, page) => {
    const bb = H.bbox(it, page); if (x < bb[0] - tol || x > bb[2] + tol || y < bb[1] - tol || y > bb[3] + tol) return false; // cheap reject first
    if (it.t === 'fn') { try { const f = H.expr(it.expr), F = H.frame(page), yy = F.oy - f((x - F.ox) / F.u) * F.u; return Math.abs(yy - y) < tol + 4; } catch (e) { return false; } }
    if ((it.t === 'stroke' || it.t === 'erase') && it.pts) { const w = it.size * ((H.BRUSHES[it.brush] || {}).w || 1) / 2; for (let i = 0; i < it.pts.length; i++) { if (segDist(x, y, it.pts[i], it.pts[Math.min(it.pts.length - 1, i + 1)]) < tol + w) return true; } return false; }
    if (it.t === 'shape' && (it.k === 'line' || it.k === 'arrow' || it.k === 'darrow')) return segDist(x, y, it.pts[0], it.pts[1]) < tol + (it.w || 3);
    if (it.t === 'shape' && !it.fill && (it.k === 'poly' || it.k === 'curve' || it.k === 'bezier')) { const R = it.k === 'poly' ? it.pts.concat(it.closed ? [it.pts[0]] : []) : bezPts(it); for (let i = 0; i < R.length - 1; i++) if (segDist(x, y, R[i], R[i + 1]) < tol + (it.w || 3)) return true; return false; }
    if (H.isBoxShape(it) && !it.fill && it.k !== 'callout' && it.k !== 'grid') { const c = H.shapeCentre(it), q = rotPts([[x, y]], c, -(it.rot || 0))[0], [x0, y0, x1, y1] = boxOf(it.pts), hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, u = q[0] - c[0], v = q[1] - c[1];
      if (it.k === 'ellipse') { const r = Math.hypot(u / Math.max(1, hx), v / Math.max(1, hy)); return Math.abs(r - 1) * Math.min(hx, hy) < tol + (it.w || 3) + 2; }
      const inO = Math.abs(u) <= hx + tol + 3 && Math.abs(v) <= hy + tol + 3, inI = Math.abs(u) < hx - tol - 4 && Math.abs(v) < hy - tol - 4; return inO && !inI; }
    return true; // inside the (rotated) bounds
  };
  function bezPts(it) { const p = it.pts, out = []; for (let k = 0; k <= 32; k++) { const t = k / 32, u = 1 - t; if (it.k === 'curve') out.push([u * u * p[0][0] + 2 * u * t * p[2][0] + t * t * p[1][0], u * u * p[0][1] + 2 * u * t * p[2][1] + t * t * p[1][1]]); else out.push([u * u * u * p[0][0] + 3 * u * u * t * p[2][0] + 3 * u * t * t * p[3][0] + t * t * t * p[1][0], u * u * u * p[0][1] + 3 * u * u * t * p[2][1] + 3 * u * t * t * p[3][1] + t * t * t * p[1][1]]); } return out; }
  H.bezPts = bezPts;
  /* apply a similarity transform — map(x, y) → [x', y'], uniform scale factor and added rotation — returning a NEW item */
  H.transform = (it, map, scale = 1, rot = 0) => {
    const n = JSON.parse(JSON.stringify(it)); n.id = it.id;
    if (H.transformExtra && H.transformExtra[n.t]) return H.transformExtra[n.t](n, map, scale, rot); // e.g. a graph's data points are maths coordinates, not page positions
    if (H.isBoxShape(n)) { const [x0, y0, x1, y1] = boxOf(n.pts), c = map((x0 + x1) / 2, (y0 + y1) / 2), hx = (x1 - x0) / 2 * scale, hy = (y1 - y0) / 2 * scale; n.pts = [[c[0] - hx, c[1] - hy], [c[0] + hx, c[1] + hy]]; n.rot = (n.rot || 0) + rot; if (n.tail) n.tail = [n.tail[0] * scale, n.tail[1] * scale]; if (n.fs) n.fs *= scale; if (n.cell) n.cell *= scale; return n; }
    if (n.pts) { n.pts = n.pts.map(p => { const q = map(p[0], p[1]); return [q[0], q[1]].concat(p.slice(2)); }); if (n.size) n.size *= scale; if (n.w && n.t === 'shape') n.w = Math.max(1, n.w * Math.sqrt(scale)); if (n.t === 'measure' && n.k === 'compass') n.a0 = (n.a0 || 0) + rot; }
    if (n.t === 'text') { const q = map(n.x, n.y); n.x = q[0]; n.y = q[1]; n.size *= scale; if (n.box) n.box *= scale; n.rot = (n.rot || 0) + rot; }
    if (n.t === 'note') { const q = map(n.x, n.y); n.x = q[0]; n.y = q[1]; n.w = (n.w || 220) * scale; n.h = (n.h || 150) * scale; n.size = (n.size || 20) * scale; n.rot = (n.rot || 0) + rot; }
    if (n.t === 'image') { const c = map(n.x + n.w / 2, n.y + n.h / 2); n.w *= scale; n.h *= scale; n.x = c[0] - n.w / 2; n.y = c[1] - n.h / 2; n.rot = (n.rot || 0) + rot; }
    if (n.t === 'stamp') { const q = map(n.x, n.y); n.x = q[0]; n.y = q[1]; n.s = (n.s || 1) * scale; n.rot = (n.rot || 0) + rot; }
    return n;
  };
  H.resample = resample; H.smoothPath = smoothPath; H.arrowHead = arrowHead; H.textBlock = textBlock; H.fontOf = fontOf;
})();
