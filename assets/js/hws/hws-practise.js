/* ERLY Handwriting Studio (v53) — Practise: a handwriting tutor.
   Letters and numbers (A–Z, a–z, 0–9) have stroke-order models (hws-pure.js — one common school print model; schools
   differ, and the page says so): guides show numbered starting dots and direction arrows, “Show me” animates the strokes,
   and “Check my writing” compares the learner's strokes with the model — how many strokes, their order and direction,
   how much of the letter is covered, its size and its sitting on the baseline — in kind, specific words. Symbols,
   words and sentences use font guides and the honest coverage check (how much of the shape the ink covered and how
   much strayed outside). Results are kept on this device only, and only real results are kept. */
(function () {
  'use strict';
  const H = window.HWS, T = H.T, esc = H.esc, P = window.HWSP, MM = H.PX_PER_MM;
  const FONT = f => (f === 'serif' ? 'Georgia, "Times New Roman", serif' : f === 'maths' ? '"Cambria Math", "STIX Two Math", Georgia, serif' : '"Andika", "Century Gothic", "Trebuchet MS", ui-sans-serif, system-ui, sans-serif');
  const ROW0 = 22 * MM, ROWH = 24.5 * MM, XH = 14.85 * MM, K = XH / 100; // matches the 'guide' paper: cap line, dashed midline, red baseline, descender line
  const SETS = {
    upper: [T('Capital letters', 'الحروف الكبيرة'), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')], lower: [T('Small letters', 'الحروف الصغيرة'), 'abcdefghijklmnopqrstuvwxyz'.split('')],
    digits: [T('Numbers', 'الأرقام'), '0123456789'.split('')], symbols: [T('Maths symbols', 'رموز رياضية'), ['+', '−', '×', '÷', '=', '≠', '<', '>', '≤', '≥', '√', 'π', '%', '½', '²', '°', '∞', '∑', '∫', 'θ', 'Δ', 'α', 'β', 'λ', 'μ']],
    punct: [T('Punctuation', 'علامات الترقيم'), ['.', ',', '?', '!', ':', ';', '\'', '"', '(', ')', '-', '&']],
    joins: [T('Letter pairs', 'أزواج الحروف'), ['th', 'he', 'in', 'er', 'an', 're', 'on', 'at', 'en', 'nd', 'ti', 'es', 'or', 'te', 'ou', 'ch', 'sh', 'ing']],
    words: [T('Words', 'كلمات'), ['because', 'friend', 'people', 'through', 'thought', 'science', 'energy', 'equation', 'between', 'answer', 'library', 'February', 'photosynthesis', 'necessary', 'separate', 'rhythm', 'definitely', 'neighbour']],
    sentences: [T('Sentences', 'جمل'), ['The quick brown fox jumps over the lazy dog.', 'Pack my box with five dozen liquor jugs.', 'Sphinx of black quartz, judge my vow.', 'Light travels faster than sound.', 'Plants make their food by photosynthesis.', 'Every force has an equal and opposite reaction.', 'My handwriting improves with practice.']],
    maths: [T('Maths notation', 'كتابة رياضية'), ['x² + 2x − 3 = 0', 'y = mx + c', '√(x + 1)', '¾ + ⅛ = ⅞', 'sin²θ + cos²θ = 1', 'a² + b² = c²', 'Δy / Δx', '∑ n = n(n+1)/2']],
    science: [T('Scientific notation', 'كتابة علمية'), ['6.02 × 10²³', '3.0 × 10⁸ m/s', 'H₂O', 'CO₂', 'C₆H₁₂O₆', '9.81 m/s²', 'F = ma', 'E = mc²', 'Na⁺ + Cl⁻ → NaCl']],
    custom: [T('My own text', 'نصي الخاص'), []]
  };
  const LEVELS = [['trace', T('1 · Trace the dashed letter', '1 · تتبع الحرف')], ['fade', T('2 · Faint letter', '2 · حرف باهت')], ['dots', T('3 · Starting dots only', '3 · نقاط البداية فقط')], ['free', T('4 · On your own (model at the start)', '4 · بنفسك')]];
  const PR = H.PR = { set: 'lower', picked: new Set(['a', 'c', 'd', 'g']), level: 'trace', reps: 5, font: 'sans', custom: '', results: null, demo: null, lastCheck: null };
  // practice history: only real results, on this device
  const HK = 'erly-hws-practice';
  const hist = () => { try { return Object.assign({ chars: {}, sets: [], favs: [] }, JSON.parse(localStorage.getItem(HK) || '{}')); } catch (e) { return { chars: {}, sets: [], favs: [] }; } };
  const saveHist = h => { try { localStorage.setItem(HK, JSON.stringify(h)); } catch (e) { /* history is optional */ } };
  H.practiceHistory = hist;

  /* ---------- guide items ---------- */
  const mc = document.createElement('canvas').getContext('2d'); const measure = it => { mc.font = `500 ${it.size}px ${FONT(it.font)}`; return mc.measureText(it.text).width; };
  function drawStrokeGuide(g, it) { const G = P.glyph(it.text); if (!G) return; const k = it.k || K, x0 = it.x, y0 = it.top, st = it.style;
    if (st === 'hide') return; g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    if (st === 'model') { g.strokeStyle = 'rgba(30,30,40,.88)'; g.lineWidth = 6; G.strokes.forEach(s => { g.beginPath(); s.forEach((q, i) => (i ? g.lineTo(x0 + q[0] * k, y0 + q[1] * k) : g.moveTo(x0 + q[0] * k, y0 + q[1] * k))); g.stroke(); }); }
    else if (st === 'trace' || st === 'fade') { g.strokeStyle = st === 'trace' ? 'rgba(40,70,150,.55)' : 'rgba(40,70,150,.17)'; g.lineWidth = st === 'trace' ? 2.2 : 7; if (st === 'trace') g.setLineDash([7, 7]); G.strokes.forEach(s => { g.beginPath(); s.forEach((q, i) => (i ? g.lineTo(x0 + q[0] * k, y0 + q[1] * k) : g.moveTo(x0 + q[0] * k, y0 + q[1] * k))); g.stroke(); }); g.setLineDash([]); }
    if (st !== 'model' && st !== 'free') G.strokes.forEach((s, i) => { const a = s[0], b = s[Math.min(s.length - 1, 6)], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), ax = x0 + a[0] * k, ay = y0 + a[1] * k;
        g.fillStyle = 'rgba(29,122,70,.95)'; g.beginPath(); g.arc(ax, ay, 9, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 11px ui-sans-serif, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), ax, ay + 0.5);
        if (st === 'trace') { const ex = ax + Math.cos(ang) * 26, ey = ay + Math.sin(ang) * 26; g.strokeStyle = 'rgba(29,122,70,.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(ax + Math.cos(ang) * 12, ay + Math.sin(ang) * 12); g.lineTo(ex, ey); g.stroke(); g.fillStyle = 'rgba(29,122,70,.75)'; g.beginPath(); g.moveTo(ex + Math.cos(ang) * 6, ey + Math.sin(ang) * 6); g.lineTo(ex - Math.sin(ang) * 4, ey + Math.cos(ang) * 4); g.lineTo(ex + Math.sin(ang) * 4, ey - Math.cos(ang) * 4); g.closePath(); g.fill(); } });
    g.restore(); }
  function drawFontGuide(g, it) { if (it.style === 'hide') return; g.save(); g.font = `500 ${it.size}px ${FONT(it.font)}`; g.textBaseline = 'alphabetic';
    if (it.style === 'model') { g.fillStyle = 'rgba(30,30,40,.82)'; g.fillText(it.text, it.x, it.base); }
    else if (it.style === 'fade' || it.style === 'free') { g.fillStyle = it.style === 'free' ? 'rgba(40,60,120,.0)' : 'rgba(40,60,120,.16)'; g.fillText(it.text, it.x, it.base); }
    else { g.strokeStyle = 'rgba(40,70,150,.55)'; g.lineWidth = it.style === 'dot' || it.style === 'dots' ? 3.2 : 1.8; g.lineCap = 'round'; g.setLineDash(it.style === 'dot' || it.style === 'dots' ? [0.1, 7] : [9, 7]); g.strokeText(it.text, it.x, it.base); }
    if (it.start && it.style !== 'model') { g.fillStyle = 'rgba(29,122,70,.85)'; g.beginPath(); g.arc(it.x - 10, it.base - it.size * 0.72, 5, 0, 7); g.fill(); } g.restore(); }
  H.renderExtra = H.renderExtra || {}; H.bboxExtra = H.bboxExtra || {};
  H.renderExtra.guide = (g, it) => (it.mode === 'strokes' ? drawStrokeGuide(g, it) : drawFontGuide(g, it));
  H.bboxExtra.guide = it => { if (it.mode === 'strokes') { const G = P.glyph(it.text), k = it.k || K; return [it.x - 12, it.top - 12, it.x + (G ? G.w : 60) * k + 12, it.top + 142 * k]; } const w = measure(it); return [it.x, it.base - it.size * 0.8, it.x + w, it.base + it.size * 0.28]; };

  /* ---------- making sheets ---------- */
  function listFor() { return PR.set === 'custom' ? PR.custom.split(/\n+/).map(s => s.trim()).filter(Boolean) : [...PR.picked].sort((a, b) => SETS[PR.set][1].indexOf(a) - SETS[PR.set][1].indexOf(b)); }
  function makeSheet(list) {
    list = list || listFor(); if (!list.length) return H.toast(T('Pick at least one thing to practise.', 'اختر شيئاً واحداً على الأقل.'));
    const strokes = list.every(c => P.hasGlyph(c)), long = !strokes && list.some(s => s.length > 4), perPage = long ? 3 : 7, pages = [], nb = H.nb;
    for (let i = 0; i < list.length; i += perPage) pages.push(list.slice(i, i + perPage));
    H.checkpointPages(); const first = nb.pages.length;
    pages.forEach((chunk, pi) => { const p = H.newPage('guide', 'a4', T('Practice', 'تدريب') + ' ' + (pi + 1), 'landscape'); const Gl = { id: H.uid('l'), name: T('Guides (locked)', 'الأدلة (مقفلة)'), visible: true, locked: true, opacity: 1, items: [] }; p.layers.unshift(Gl); p.active = p.layers[1].id; p.layers[1].name = T('My writing', 'كتابتي');
      chunk.forEach((txt, r) => { const row = long ? r * 2 : r, top = ROW0 + row * ROWH, base = top + XH;
        if (strokes) { const G = P.glyph(txt), w = G.w * K, gap = 18 * MM / 2; let x = 12 * MM; Gl.items.push({ t: 'guide', mode: 'strokes', id: H.uid('g'), text: txt, x, top, k: K, style: 'model' }); x += w + gap;
          for (let k = 0; k < PR.reps && x + w < p.w - 10 * MM; k++) { const st = PR.level === 'free' ? 'free' : PR.level === 'dots' ? 'dots' : k === 0 || PR.level === 'trace' ? (PR.level === 'fade' ? 'fade' : 'trace') : PR.level; Gl.items.push({ t: 'guide', mode: 'strokes', id: H.uid('g'), text: txt, x, top, k: K, style: st }); x += w + gap; } }
        else { const size = XH * 1.32, font = PR.set === 'maths' || PR.set === 'science' ? 'maths' : PR.font, w = measure({ text: txt, size, font });
          if (long) Gl.items.push({ t: 'guide', id: H.uid('g'), text: txt, x: 12 * MM, base, size: Math.min(size, (p.w - 24 * MM) / (w / size)), font, style: PR.level === 'trace' ? 'dash' : PR.level === 'dots' ? 'dots' : PR.level, start: false });
          else { let x = 12 * MM; Gl.items.push({ t: 'guide', id: H.uid('g'), text: txt, x, base, size, font, style: 'model' }); x += w + 40; for (let k = 0; k < PR.reps && x + w < p.w - 40; k++) { Gl.items.push({ t: 'guide', id: H.uid('g'), text: txt, x, base, size, font, style: PR.level === 'trace' ? 'dash' : PR.level === 'dots' ? 'dots' : PR.level, start: k === 0 }); x += w + 40; } } } });
      nb.pages.push(p); });
    H.changed(); H.renderPages(); H.goPage(first); PR.results = null; PR.lastCheck = null; H.setTool('pen');
    H.toast(strokes ? T('Start at the green dot numbered 1 and follow the arrow. Press “Show me” to watch.', 'ابدأ عند النقطة الخضراء 1 واتبع السهم.') : T('Trace each letter, then write your own in the space after it.', 'تتبع ثم اكتب بنفسك.'));
  }
  H.practiceMake = makeSheet;

  /* ---------- “Show me”: an animated stroke-order demonstration ---------- */
  function demo() { const p = H.page(), gs = p.layers.flatMap(L => L.items).filter(i => i.t === 'guide' && i.mode === 'strokes' && i.style === 'model'); if (!gs.length) return H.toast(T('Make a letters or numbers sheet first — the demonstration needs a stroke-order model.', 'أنشئ ورقة حروف أو أرقام أولاً.'));
    PR.demo = { gs, t0: performance.now(), still: H.reduced() }; if (PR.demo.still) H.toast(T('Reduced motion is on, so the stroke order is shown all at once, numbered.', 'تقليل الحركة مفعل: يُعرض الترتيب دفعة واحدة.'));
    const tick = () => { if (!PR.demo) return; H.cv.renderLive(); if (!PR.demo.still && performance.now() - PR.demo.t0 < PR.demo.gs.length * 0 + 6000) requestAnimationFrame(tick); else if (!PR.demo.still) { PR.demo.done = true; H.cv.renderLive(); } }; requestAnimationFrame(tick); }
  function demoOverlay(g, z) { const D = PR.demo; if (!D) return; const el = D.still ? 1e9 : performance.now() - D.t0;
    D.gs.forEach(gd => { const G = P.glyph(gd.text), k = gd.k || K, total = G.strokes.reduce((s, st) => s + P.pathLen(st), 0), speed = total / 2.6 /* the whole letter in ~2.6 s */, drawn = el / 1000 * speed; let left = drawn;
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 7;
      G.strokes.forEach((s, i) => { if (left <= 0) return; const L = P.pathLen(s), show = Math.min(L, left); left -= L + speed * 0.35; g.strokeStyle = ['#1f4fd1', '#c8341f', '#1d7a46', '#6b3fd1'][i % 4]; g.beginPath(); let acc = 0, last = null; for (let j = 0; j < s.length; j++) { const q = [gd.x + s[j][0] * k, gd.top + s[j][1] * k]; if (j) { const d = Math.hypot(s[j][0] - s[j - 1][0], s[j][1] - s[j - 1][1]); if (acc + d > show) { const tt = (show - acc) / d, pr = [gd.x + (s[j - 1][0] + (s[j][0] - s[j - 1][0]) * tt) * k, gd.top + (s[j - 1][1] + (s[j][1] - s[j - 1][1]) * tt) * k]; g.lineTo(pr[0], pr[1]); last = pr; break; } acc += d; g.lineTo(q[0], q[1]); last = q; } else g.moveTo(q[0], q[1]); } g.stroke();
        const a = [gd.x + s[0][0] * k, gd.top + s[0][1] * k]; g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(a[0], a[1] - 18, 11, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 13px ui-sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), a[0], a[1] - 17.5);
        if (last && show < L) { g.fillStyle = '#111'; g.beginPath(); g.arc(last[0], last[1], 5, 0, 7); g.fill(); } }); g.restore(); }); }

  /* ---------- checking ---------- */
  function inkNear(p, box) { return p.layers.filter(L => !L.locked && L.visible).flatMap(L => L.items).filter(i => i.t === 'stroke').filter(s => { const b = H.bbox(s, p); return b[2] > box[0] && b[0] < box[2] && b[3] > box[1] && b[1] < box[3] && (Math.min(b[2], box[2]) - Math.max(b[0], box[0])) > (b[2] - b[0]) * 0.5; }); }
  function check() {
    const p = H.page(), guides = p.layers.filter(L => L.locked).flatMap(L => L.items).filter(i => i.t === 'guide' && i.style !== 'model');
    if (!guides.length) return H.toast(T('This page has no practice guides. Make a practice sheet first.', 'لا أدلة في هذه الصفحة.'));
    const res = [], h = hist();
    guides.forEach(gd => { const box = H.bbox(gd, p);
      if (gd.mode === 'strokes') { const mine = inkNear(p, box).sort((a, b) => (a.pts[0][3] || 0) - (b.pts[0][3] || 0)); if (!mine.length) { res.push({ gd, n: 0 }); return; }
        const k = gd.k || K, ink = mine.map(s => s.pts.map(q => [(q[0] - gd.x) / k, (q[1] - gd.top) / k])), r = P.compareGlyph(gd.text, ink); res.push({ gd, n: mine.length, r });
        const c = h.chars[gd.text] || (h.chars[gd.text] = { n: 0, best: 0, scores: [] }); c.n++; c.best = Math.max(c.best, r.score); c.last = Date.now(); c.scores = c.scores.concat(r.score).slice(-10); return; }
      // font guides: coverage of the letter shape and ink outside it, measured in pixels
      const [x0, y0, x1, y1] = box, pad = 20, W = Math.ceil(x1 - x0 + pad * 2), Hh = Math.ceil(y1 - y0 + pad * 2), sc = 0.5, w = Math.ceil(W * sc), hh = Math.ceil(Hh * sc); const mine = inkNear(p, box); if (!mine.length) { res.push({ gd, n: 0 }); return; }
      const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d'); g.scale(sc, sc); g.translate(pad - x0, pad - y0); return g; };
      const gF = mk(); gF.font = `500 ${gd.size}px ${FONT(gd.font)}`; gF.fillStyle = '#000'; gF.fillText(gd.text, gd.x, gd.base); const gZ = mk(); gZ.font = gF.font; gZ.fillStyle = gZ.strokeStyle = '#000'; gZ.lineWidth = 18; gZ.lineJoin = 'round'; gZ.fillText(gd.text, gd.x, gd.base); gZ.strokeText(gd.text, gd.x, gd.base);
      const iW = mk(), iT = mk(); mine.forEach(s => { [[iW, 14], [iT, 0]].forEach(([g, extra]) => { g.strokeStyle = '#000'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = Math.max(2, s.size * 1.2) + extra; g.beginPath(); s.pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); }); });
      const A = gF.getImageData(0, 0, w, hh).data, Z = gZ.getImageData(0, 0, w, hh).data, Wd = iW.getImageData(0, 0, w, hh).data, Tr = iT.getImageData(0, 0, w, hh).data; let gp = 0, cov = 0, ip = 0, out = 0; for (let i = 3; i < A.length; i += 4) { if (A[i] > 100) { gp++; if (Wd[i] > 60) cov++; } if (Tr[i] > 100) { ip++; if (Z[i] < 60) out++; } }
      [gF, gZ, iW, iT].forEach(g => { g.canvas.width = g.canvas.height = 0; });
      res.push({ gd, n: mine.length, cov: gp ? cov / gp : 0, out: ip ? out / ip : 0 }); });
    saveHist(h); PR.lastCheck = { page: p.id, res };
    const done = res.filter(r => r.n), sg = done.filter(r => r.r), fg = done.filter(r => !r.r);
    let html = `<p><b>${T('Checked', 'تم فحص')} ${done.length} ${T('of', 'من')} ${res.length}</b> ${T('guides you wrote on.', 'أدلة كتبت عليها.')}</p>`;
    if (sg.length) { const byCh = {}; sg.forEach(r => { (byCh[r.gd.text] = byCh[r.gd.text] || []).push(r.r); }); html += Object.entries(byCh).map(([ch, rs]) => { const avg = Math.round(rs.reduce((s, r) => s + r.score, 0) / rs.length), best = rs.slice().sort((a, b) => b.score - a.score)[0], worst = rs.slice().sort((a, b) => a.score - b.score)[0];
        return `<div class="hws-fb"><span class="hws-fb__ch">${esc(ch)}</span><div><b>${T('Match with the model', 'التطابق مع النموذج')}: ${avg}%</b> <small>(${rs.length} ${T('tries', 'محاولات')}${rs.length > 1 ? `, ${T('best', 'الأفضل')} ${best.score}%` : ''})</small><ul>${[...new Set(worst.notes)].slice(0, 3).map(n => `<li>${esc(n)}</li>`).join('')}</ul></div></div>`; }).join(''); }
    if (fg.length) { const avgC = fg.reduce((s, r) => s + r.cov, 0) / fg.length, avgO = fg.reduce((s, r) => s + r.out, 0) / fg.length; html += `<p>${T('Shape coverage', 'تغطية الشكل')} <b>${Math.round(avgC * 100)}%</b>; ${T('ink outside the shapes', 'الحبر خارج الأشكال')} <b>${Math.round(avgO * 100)}%</b>.</p><p class="hws-mini">${avgC < 0.6 ? T('Tip: follow the whole outline — look for the parts marked on the page.', 'نصيحة: اتبع الشكل كاملاً.') : avgO > 0.25 ? T('Tip: slow down a little to stay inside the shapes.', 'نصيحة: أبطئ قليلاً.') : T('You are following the shapes closely. Try the next level.', 'جرّب المستوى التالي.')}</p>`; }
    if (!done.length) html = `<p>${T('No writing found on the guides yet.', 'لا توجد كتابة على الأدلة بعد.')}</p>`;
    PR.results = html; H.renderProps(); if (H.cv) H.cv.renderLive();
  }
  H.practiceCheck = check;
  function checkOverlay(g, z, p) { const c = PR.lastCheck; if (!c || c.page !== p.id) return; c.res.forEach(r => { const [x0, , x1, y1] = H.bbox(r.gd, p), cx = (x0 + x1) / 2; g.font = `700 ${Math.max(11, 13 / z)}px ui-sans-serif, system-ui`; g.textAlign = 'center'; g.textBaseline = 'top';
      if (!r.n) { g.fillStyle = 'rgba(120,120,120,.8)'; g.fillText(T('not written yet', 'لم يُكتب بعد'), cx, y1 + 2); return; }
      const good = r.r ? r.r.score >= 75 : r.cov > 0.75 && r.out < 0.2, s = r.r ? `${r.r.score}%` : `${Math.round(r.cov * 100)}% · ${Math.round(r.out * 100)}% ${T('out', 'خارج')}`; const w = g.measureText(s).width + 12 / z; g.fillStyle = good ? 'rgba(23,138,74,.95)' : 'rgba(196,122,0,.95)'; g.beginPath(); g.roundRect ? g.roundRect(cx - w / 2, y1 + 2, w, 18 / z + 4, 6 / z) : g.rect(cx - w / 2, y1 + 2, w, 18 / z + 4); g.fill(); g.fillStyle = '#fff'; g.fillText(s, cx, y1 + 4); }); }

  /* ---------- inspector ---------- */
  function inspector(S, page) { const sec = H.sec, [name, items] = SETS[PR.set], h = hist(), favs = h.favs || [], strokesSet = ['upper', 'lower', 'digits'].includes(PR.set);
    const weak = Object.entries(h.chars).filter(([, c]) => c.scores.length >= 2).map(([ch, c]) => [ch, c.scores.slice(-3).reduce((s, v) => s + v, 0) / Math.min(3, c.scores.length)]).sort((a, b) => a[1] - b[1]).slice(0, 6);
    let out = sec('pwhat', T('What to practise', 'ماذا تتدرب'), `<label class="hws-field"><span class="sr-only">${T('Set', 'المجموعة')}</span><select data-pset>${Object.entries(SETS).map(([k, v]) => `<option value="${k}" ${PR.set === k ? 'selected' : ''}>${v[0]}</option>`).join('')}${(h.sets || []).length ? `<optgroup label="${T('My saved sets', 'مجموعاتي')}">${h.sets.map((s, i) => `<option value="saved:${i}">${esc(s.name)}</option>`).join('')}</optgroup>` : ''}</select></label>
      ${PR.set === 'custom' ? `<label class="hws-field">${T('One line per row: words, sentences or letters', 'سطر لكل صف')}<textarea data-pcustom rows="3" maxlength="300">${esc(PR.custom)}</textarea></label>` : `<div class="hws-pick" role="group" aria-label="${esc(name)}">${items.map(x => `<button type="button" data-pitem="${esc(x)}" aria-pressed="${PR.picked.has(x)}" class="${favs.includes(x) ? 'is-fav' : ''}">${esc(x)}</button>`).join('')}</div><p class="hws-mini"><button type="button" class="hws-link" data-pall>${T('All', 'الكل')}</button> · <button type="button" class="hws-link" data-pnone>${T('None', 'لا شيء')}</button>${favs.length ? ` · <button type="button" class="hws-link" data-pfavs>★ ${T('My favourites', 'مفضلتي')}</button>` : ''} · <button type="button" class="hws-link" data-pfav>☆ ${T('Favourite the picked', 'فضّل المحدد')}</button> · <button type="button" class="hws-link" data-psave>${T('Save as a set', 'احفظ كمجموعة')}</button></p>`}
      <p class="hws-mini">${strokesSet ? T('Letters and numbers come with numbered stroke order, direction arrows and an animated demonstration. The model is one common school print style — follow your school’s if it differs.', 'الحروف والأرقام مع ترتيب الضربات.') : T('These use letter-shape guides; stroke order is not modelled for them.', 'تستخدم أدلة شكلية.')}</p>`)
      + sec('plevel', T('Difficulty', 'الصعوبة'), `<div class="hws-levels" role="radiogroup" aria-label="${T('Level', 'المستوى')}">${LEVELS.map(([k, n]) => `<button type="button" role="radio" data-plevel="${k}" aria-checked="${PR.level === k}">${n}</button>`).join('')}</div>${H.range('preps', T('Copies per row', 'نسخ لكل صف'), 1, 8, 1, PR.reps)}${!strokesSet && PR.set !== 'maths' && PR.set !== 'science' ? `<label class="hws-field">${T('Letter style', 'نمط الحرف')}<select data-pfont><option value="sans" ${PR.font === 'sans' ? 'selected' : ''}>${T('Print (sans)', 'طباعة')}</option><option value="serif" ${PR.font === 'serif' ? 'selected' : ''}>${T('Book (serif)', 'كتاب')}</option></select></label>` : ''}
        <button type="button" class="hws-btn hws-btn--accent hws-btn--wide" data-pmake>${T('Make practice sheet', 'أنشئ ورقة التدريب')}</button>`)
      + sec('pcheck', T('Practise and check', 'تدرّب وتحقق'), `<div class="hws-row"><button type="button" class="hws-btn" data-pdemo>▶ ${T('Show me how', 'أرني الطريقة')}</button><button type="button" class="hws-btn hws-btn--accent" data-pcheck>${T('Check my writing', 'تحقق من كتابتي')}</button></div><div class="hws-row"><button type="button" class="hws-btn" data-pclear>${T('Clear my writing on this page', 'امسح كتابتي')}</button><button type="button" class="hws-btn" data-phide>${T('Hide / show guides', 'إخفاء/إظهار الأدلة')}</button></div>
        ${PR.results ? `<div class="hws-res" aria-live="polite">${PR.results}</div>` : ''}<details class="hws-mini"><summary>${T('How is my writing checked?', 'كيف تُفحص كتابتي؟')}</summary><p>${T('For letters and numbers, ERLY compares your strokes with the model on this device: how many strokes you used, their order and direction (from where each stroke starts and ends), how much of the letter you covered, its height and width, and whether it sits on the baseline. For other shapes it measures coverage and ink outside the shape. It does not judge neatness, style or ability, and it can be wrong — for example, if you join letters.', 'يقارن ضرباتك بالنموذج على هذا الجهاز.')}</p></details>`);
    out += sec('phist', T('My progress', 'تقدمي'), Object.keys(h.chars).length ? `<p class="hws-mini">${T('Recorded on this device from your checks.', 'مسجل على هذا الجهاز.')}</p><div class="hws-hist">${Object.entries(h.chars).sort((a, b) => b[1].last - a[1].last).slice(0, 24).map(([ch, c]) => `<span class="hws-hchip" title="${c.n} ${T('checks', 'فحوص')}, ${T('best', 'الأفضل')} ${c.best}%"><b>${esc(ch)}</b><i style="--v:${c.scores[c.scores.length - 1]}%"></i><small>${c.scores[c.scores.length - 1]}%${c.scores.length > 1 ? (c.scores[c.scores.length - 1] >= c.scores[c.scores.length - 2] ? ' ↑' : ' ↓') : ''}</small></span>`).join('')}</div>${weak.length ? `<p class="hws-mini">${T('Worth more practice (lowest recent average)', 'تحتاج تدريباً أكثر')}: <b>${weak.map(w => esc(w[0])).join(' ')}</b></p><button type="button" class="hws-btn" data-pweak="${esc(weak.map(w => w[0]).join(''))}">${T('Make a sheet of these', 'أنشئ ورقة لها')}</button>` : ''}<p class="hws-mini"><button type="button" class="hws-link" data-phreset>${T('Clear my practice history', 'امسح سجل التدريب')}</button></p>` : `<p class="hws-mini">${T('Check your writing to start a record of your progress. Nothing is recorded until you do.', 'تحقق من كتابتك لبدء السجل.')}</p>`);
    return out; }
  function onClick(b, S, page) { const d = b.dataset;
    if (d.pitem != null) { PR.picked.has(d.pitem) ? PR.picked.delete(d.pitem) : PR.picked.add(d.pitem); b.setAttribute('aria-pressed', String(PR.picked.has(d.pitem))); return; }
    if ('pall' in d) { PR.picked = new Set(SETS[PR.set][1]); H.renderProps(); return; } if ('pnone' in d) { PR.picked = new Set(); H.renderProps(); return; }
    if ('pfav' in d) { const h = hist(); h.favs = [...new Set((h.favs || []).concat([...PR.picked]))].slice(0, 60); saveHist(h); H.toast(T('Added to favourites.', 'أضيفت إلى المفضلة.')); H.renderProps(); return; }
    if ('pfavs' in d) { const h = hist(), all = SETS[PR.set][1]; PR.picked = new Set(h.favs.filter(c => all.includes(c))); if (!PR.picked.size) H.toast(T('No favourites in this set yet.', 'لا مفضلات في هذه المجموعة.')); H.renderProps(); return; }
    if ('psave' in d) { const n = prompt(T('Name this practice set', 'اسم المجموعة'), SETS[PR.set][0]); if (!n) return; const h = hist(); h.sets = (h.sets || []).concat({ name: n.slice(0, 30), items: listFor() }).slice(-20); saveHist(h); H.toast(T('Practice set saved on this device.', 'حُفظت المجموعة.')); H.renderProps(); return; }
    if (d.plevel) { PR.level = d.plevel; H.renderProps(); return; }
    if ('pmake' in d) return makeSheet(); if ('pcheck' in d) return check(); if ('pdemo' in d) return demo();
    if (d.pweak) return makeSheet([...d.pweak]);
    if ('phreset' in d) { if (!confirm(T('Clear your practice history on this device?', 'مسح سجل التدريب؟'))) return; saveHist({ chars: {}, sets: hist().sets, favs: hist().favs }); H.renderProps(); return; }
    if ('pclear' in d) { const p = page; H.checkpoint(p); p.layers.filter(L => !L.locked).forEach(L => { L.items = L.items.filter(i => i.t !== 'stroke'); }); PR.lastCheck = null; PR.results = null; H.changed(); H.renderProps(); H.notify(T('Your writing on this page was cleared.', 'مُسحت كتابتك.'), { action: T('Undo', 'تراجع'), fn: H.doUndo }); return; }
    if ('phide' in d) { const p = page; H.checkpoint(p); p.layers.filter(L => L.locked).forEach(L => { L.items = L.items.map(i => i.t === 'guide' && i.style !== 'model' ? Object.assign({}, i, i.style === 'hide' ? { style: i.prev || 'trace' } : { prev: i.style, style: 'hide' }) : i); }); H.changed(); return; } }
  function onInput(el) { const d = el.dataset;
    if ('pset' in d) { const v = el.value; if (v.startsWith('saved:')) { const s = hist().sets[+v.slice(6)]; if (s) { const all = Object.entries(SETS).find(([, x]) => s.items.every(c => x[1].includes(c))); if (all) { PR.set = all[0]; PR.picked = new Set(s.items); } else { PR.set = 'custom'; PR.custom = s.items.join('\n'); } } } else { PR.set = v; PR.picked = new Set((SETS[v][1] || []).slice(0, v === 'sentences' || v === 'maths' || v === 'science' ? 2 : v === 'words' ? 4 : 5)); } H.renderProps(); return; }
    if ('pcustom' in d) PR.custom = el.value; else if ('pfont' in d) PR.font = el.value; else if (d.r === 'preps') { PR.reps = +el.value; el.closest('label').querySelector('output').textContent = el.value; } }
  H.MODE = H.MODE || {};
  H.MODE.practise = { firstTool: 'pen', inspectorTop: inspector, onClick, onInput, overlay(g, z, p) { checkOverlay(g, z, p); demoOverlay(g, z); },
    enter() { if (!H.page().layers.some(L => L.locked && L.items.some(i => i.t === 'guide'))) H.toast(T('Choose what to practise on the right, then “Make practice sheet”.', 'اختر ما تتدرب عليه ثم أنشئ الورقة.')); },
    leave() { PR.demo = null; } };
  H.on('page', () => { PR.demo = null; });
  H._learn = { makeSheet, check, PR, demo };
})();
