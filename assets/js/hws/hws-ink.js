/* ERLY Handwriting Studio (v53) — the ink engine and item renderer.

   Strokes keep their raw input [x, y, pressure, time, tilt] plus whether the pressure was REAL (a stylus reporting it).
   tilt is 0 (pen upright) … 1 (pen lying flat), only when the device reports it. At draw time the points are resampled
   along a Catmull–Rom spline (smoothing is geometric, so no lag is added while writing unless the student turns the
   stabiliser on). Each brush turns the same points into a different mark:
     • outline brushes (fountain, ballpoint, ink brush, calligraphy, custom) build a filled polygon whose half-width at
       every point comes from pressure (real, or simulated from speed when the device has none — and labelled so),
       speed and taper; calligraphy uses a fixed, adjustable nib angle instead of the stroke normal;
     • line brushes (fine liner, technical pen, marker, highlighter) stroke a smoothed path with their own caps, joins,
       widths and blending (the highlighter multiplies, so the writing underneath stays readable);
     • grain brushes (pencil, mechanical pencil, charcoal) scatter seeded micro-marks, so a pencil stroke re-renders
       identically every time; tilting a real stylus widens and softens the pencil, like shading with the side of the lead;
     • stamp brushes (soft brush, watercolour) build colour from many translucent dabs; watercolour adds a darker
       pigment edge.
   Shapes, text, notes, images, plotted functions, science components and measurements are drawn here too, so export
   (PNG/SVG/PDF) uses exactly what is on screen. */
(function () {
  'use strict';
  const H = window.HWS, T = H.T;

  /* ---------- geometry ---------- */
  function resample(pts, step) {
    if (pts.length < 2) return pts.map(p => p.slice());
    const out = [], P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), d = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(1, Math.ceil(d / step));
      for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t;
        const cr = (a, b, c, d2) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d2) * t2 + (-a + 3 * b - 3 * c + d2) * t3);
        out.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1]), p1[2] + (p2[2] - p1[2]) * t, p1[3] + (p2[3] - p1[3]) * t, (p1[4] || 0) + ((p2[4] || 0) - (p1[4] || 0)) * t]); }
    }
    out.push(pts[pts.length - 1].slice()); return out;
  }
  function speeds(pts) { const v = []; let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 2)], b = pts[i], dt = Math.max(1, (b[3] - a[3])), raw = Math.hypot(b[0] - a[0], b[1] - a[1]) / dt; s = i ? s + (raw - s) * 0.3 : raw; v.push(s); } return v; }
  function rng(seed) { let s = 0; for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) | 0; return () => { s = (s * 1664525 + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; }; }
  const hexA = (hex, a) => { const h = String(hex || '#000').replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  H.hexA = hexA;

  /* ---------- brushes ---------- */
  // kind: outline | line | grain | stamp. press: how much pressure changes width. taper: [start, end] in px. desc: what makes it distinct.
  const B = {
    fountain: { name: ['Fountain pen', 'قلم حبر'], kind: 'outline', w: 1.1, min: 0.22, press: 1.15, speed: 0.35, taper: [6, 12], nib: 0.3, desc: ['Flowing ink: thicker when slow or pressed, fine on fast strokes, tapered ends.', 'حبر متدفق'] },
    ballpoint: { name: ['Ballpoint', 'قلم جاف'], kind: 'outline', w: 0.6, min: 0.85, press: 0.2, speed: 0.05, taper: [1, 3], alphaPress: 0.18, desc: ['Even, controlled line; light pressure gives slightly paler ink.', 'خط منتظم'] },
    fineliner: { name: ['Fine liner', 'قلم رفيع'], kind: 'line', w: 0.7, cap: 'round', desc: ['Uniform width and crisp edges for notes and labels.', 'عرض ثابت'] },
    technical: { name: ['Technical pen', 'قلم فني'], kind: 'line', w: 0.55, cap: 'butt', join: 'miter', desc: ['Exact constant width with square ends and sharp corners — for diagrams.', 'عرض دقيق'] },
    pencil: { name: ['Pencil', 'قلم رصاص'], kind: 'grain', w: 1.1, dens: 3, alpha: 0.28, tone: 0.82, desc: ['Graphite grain; tilt a stylus to shade with the side.', 'حبيبات الجرافيت'] },
    mechanical: { name: ['Mechanical pencil', 'قلم رصاص ميكانيكي'], kind: 'grain', w: 0.6, dens: 4, alpha: 0.38, tone: 0.75, desc: ['Fine, even graphite for working out — set the lead size with Size.', 'رصاص دقيق'] },
    calligraphy: { name: ['Calligraphy pen', 'قلم خط'], kind: 'outline', w: 2.2, min: 0.12, press: 0.3, speed: 0.1, taper: [2, 4], fixedNib: true, desc: ['A flat nib at a fixed angle: thick and thin depend on direction.', 'سن مسطح'] },
    marker: { name: ['Marker', 'قلم عريض'], kind: 'line', w: 2.8, cap: 'round', alpha: 0.9, desc: ['Bold, slightly translucent colour with even coverage.', 'لون عريض'] },
    highlighter: { name: ['Highlighter', 'قلم تمييز'], kind: 'line', w: 6, cap: 'butt', alpha: 0.36, blend: 'multiply', desc: ['Transparent and multiplied, so writing underneath stays readable.', 'شفاف'] },
    brush: { name: ['Ink brush', 'فرشاة حبر'], kind: 'outline', w: 2.2, min: 0.12, press: 1.5, speed: 0.55, taper: [14, 22], desc: ['Expressive width from pressure and speed, with long tapers.', 'فرشاة معبرة'] },
    airbrush: { name: ['Soft brush', 'فرشاة ناعمة'], kind: 'stamp', w: 4, alpha: 0.05, spacing: 0.25, soft: true, desc: ['Soft edges that build up gradually where strokes overlap.', 'حواف ناعمة'] },
    watercolour: { name: ['Watercolour', 'ألوان مائية'], kind: 'stamp', w: 3.2, alpha: 0.035, spacing: 0.18, blob: true, desc: ['Translucent washes with a darker pigment edge; layers deepen.', 'ألوان شفافة'] },
    charcoal: { name: ['Charcoal', 'فحم'], kind: 'grain', w: 2.4, dens: 5, alpha: 0.2, tone: 0.9, streak: true, desc: ['Rough, streaky dark marks for sketching.', 'خشن'] },
    custom: { name: ['Custom pen', 'قلم مخصص'], kind: 'outline', w: 1, min: 0.4, press: 0.8, speed: 0.3, taper: [6, 10], desc: ['Your own width, pressure, speed response, taper and nib.', 'قلمك الخاص'] }
  };
  H.BRUSHES = B;
  H.brushName = k => T(...B[k].name); H.brushDesc = k => T(...(B[k].desc || ['', '']));

  function widths(item, R, b) {
    const s = item.size, o = item.opt || {}, press = o.press != null ? o.press : b.press, min = o.min != null ? o.min : b.min, sp = o.speed != null ? o.speed : (b.speed || 0), V = speeds(R), n = R.length;
    let acc = 0; const lens = [0]; for (let i = 1; i < n; i++) { acc += Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]); lens.push(acc); }
    const [t0, t1] = (o.taper != null ? [o.taper, o.taper * 1.6] : b.taper || [0, 0]);
    return R.map((p, i) => { const pr = item.pr ? p[2] : 0.5 + 0.5 * (1 - Math.min(1, V[i] / 1.6)) * 0.6; // simulated: slower = heavier
      let w = s * b.w * (min + (1 - min) * Math.min(1, pr * press + (1 - press) * 0.5));
      w *= 1 - sp * Math.min(1, V[i] / 2.2);
      const ta = t0 ? Math.min(1, (lens[i] + 1) / t0) : 1, tb = t1 ? Math.min(1, (acc - lens[i] + 1) / t1) : 1; w *= Math.sqrt(Math.min(ta, tb));
      if (b.nib) { const a = Math.atan2(R[Math.min(n - 1, i + 1)][1] - R[Math.max(0, i - 1)][1], R[Math.min(n - 1, i + 1)][0] - R[Math.max(0, i - 1)][0]); w *= 1 - b.nib + b.nib * Math.abs(Math.sin(a - 0.6)) * 1.2; }
      return Math.max(0.35, w / 2); });
  }
  // the filled outline of an outline-brush stroke, as a closed polygon (used for drawing AND for vector SVG export)
  function outlinePoly(item, b) {
    const R = resample(item.pts, Math.max(0.8, item.size * 0.25)); if (!R.length) return null;
    const hw = widths(item, R, b), n = R.length;
    if (n === 1 || (n < 4 && Math.hypot(R[n - 1][0] - R[0][0], R[n - 1][1] - R[0][1]) < 1)) { const r = Math.max(hw[0], item.size * b.w * 0.45), out = []; for (let k = 0; k < 16; k++) out.push([R[0][0] + Math.cos(k * Math.PI / 8) * r, R[0][1] + Math.sin(k * Math.PI / 8) * r]); return out; }
    const nibA = b.fixedNib ? -((item.opt && item.opt.nib != null ? item.opt.nib : 45) * Math.PI / 180) : null;
    const L = [], Rt = [];
    for (let i = 0; i < n; i++) { let nx, ny;
      if (nibA != null) { nx = Math.cos(nibA); ny = Math.sin(nibA); }
      else { const a = R[Math.max(0, i - 1)], c = R[Math.min(n - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], d = Math.hypot(dx, dy) || 1; nx = -dy / d; ny = dx / d; }
      L.push([R[i][0] + nx * hw[i], R[i][1] + ny * hw[i]]); Rt.push([R[i][0] - nx * hw[i], R[i][1] - ny * hw[i]]); }
    const cap = (c, from, r, dir) => { const a0 = Math.atan2(from[1] - c[1], from[0] - c[0]), out = []; for (let k = 1; k < 8; k++) { const a = a0 - dir * k * Math.PI / 8; out.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); } return out; };
    let poly = L.slice(); if (nibA == null) poly = poly.concat(cap(R[n - 1], L[n - 1], hw[n - 1], 1));
    poly = poly.concat(Rt.slice().reverse()); if (nibA == null) poly = poly.concat(cap(R[0], Rt[0], hw[0], 1));
    return poly;
  }
  H.outlinePoly = (item) => { const b = B[item.brush]; return b && b.kind === 'outline' ? outlinePoly(item, b) : null; };
  function outline(g, item, b) { const poly = outlinePoly(item, b); if (!poly) return; g.beginPath(); poly.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); }
  function smoothPath(g, pts) { if (pts.length < 3) { g.moveTo(pts[0][0], pts[0][1]); g.lineTo((pts[1] || pts[0])[0] + 0.01, (pts[1] || pts[0])[1]); return; } g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } const l = pts[pts.length - 1]; g.lineTo(l[0], l[1]); }
  function strokeItem(g, item, dark) {
    const b = B[item.brush] || B.fountain, col = item.color, op = item.opacity == null ? 1 : item.opacity;
    g.save();
    if (b.kind === 'outline') { const alpha = b.alphaPress ? 1 - b.alphaPress * (1 - (item.pts[0] || [0, 0, 0.5])[2]) : 1; g.fillStyle = hexA(col, op * alpha); outline(g, item, b); }
    else if (b.kind === 'line') { g.strokeStyle = hexA(col, op * (b.alpha || 1)); g.lineWidth = item.size * b.w; g.lineCap = b.cap; g.lineJoin = b.join || 'round'; if (b.blend) g.globalCompositeOperation = dark ? 'screen' : b.blend; g.beginPath(); smoothPath(g, item.pts.length > 2 ? resample(item.pts, 2) : item.pts); g.stroke(); }
    else if (b.kind === 'grain') { const R = resample(item.pts, 0.7), r = rng(item.id), V = speeds(R); g.fillStyle = hexA(col, op * b.alpha * b.tone);
      R.forEach((p, i) => { const pr = item.pr ? p[2] : 0.55, tilt = p[4] || 0, w = item.size * b.w * (0.45 + 0.75 * pr) * (1 - 0.25 * Math.min(1, V[i] / 2)) * (1 + 1.6 * tilt), dens = Math.round(b.dens * (1 + tilt * 1.5)), soft = 1 - tilt * 0.45;
        for (let k = 0; k < dens; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * w * 0.6; if (b.streak) { g.save(); g.translate(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d); g.rotate(r() * 0.6); g.globalAlpha = (0.5 + r() * 0.5) * soft; g.fillRect(-w * 0.25, -0.45, w * 0.5, 0.9); g.restore(); } else { g.globalAlpha = (0.45 + r() * 0.55) * soft; g.fillRect(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d, 0.9 + r() * 0.8, 0.9 + r() * 0.8); } } }); }
    else if (b.kind === 'stamp') { const R = resample(item.pts, Math.max(1, item.size * b.w * b.spacing)), r = rng(item.id);
      R.forEach(p => { const pr = item.pr ? p[2] : 0.6, rad = item.size * b.w * (0.6 + 0.6 * pr);
        if (b.soft) { const gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad); gr.addColorStop(0, hexA(col, op * b.alpha * 1.6)); gr.addColorStop(1, hexA(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1], rad, 0, 7); g.fill(); }
        else { g.fillStyle = hexA(col, op * b.alpha); for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(p[0] + (r() - 0.5) * rad * 0.35, p[1] + (r() - 0.5) * rad * 0.35, rad * (0.75 + r() * 0.3), rad * (0.65 + r() * 0.3), r() * 3, 0, 7); g.fill(); } } });
      if (b.blob) { g.globalCompositeOperation = 'source-over'; g.strokeStyle = hexA(col, op * 0.08); g.lineWidth = Math.max(1, item.size * 0.4); g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); smoothPath(g, R); g.stroke(); } }
    g.restore();
  }
  H.strokeItem = strokeItem;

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
    if (it.pts) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; it.pts.forEach(p => { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1]; }); const tilt = it.t === 'stroke' && (H.BRUSHES[it.brush] || {}).kind === 'grain' ? 2.6 : 1, pad = (it.size || it.w || 3) * ((H.BRUSHES[it.brush] || {}).w || 1) * tilt / 2 + (it.label ? 30 : 2) + (it.k === 'angle' ? 70 : 0); return [x0 - pad, y0 - pad, x1 + pad, y1 + pad]; }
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
