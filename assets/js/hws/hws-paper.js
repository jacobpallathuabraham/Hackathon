/* ERLY Handwriting Studio (v53) — the paper library.
   Paper is drawn as vectors in page units (1 mm = H.PX_PER_MM units), every frame, so lines stay sharp at any zoom and
   export exactly. drawPaper(g, page, px) receives the device pixels per page unit: hairlines never drop below ~1
   device pixel, and fine grids that would be closer than 4 device pixels are left out at that zoom (level of detail)
   instead of turning into a grey smear. Spacing is in millimetres, so a printed page has real ruling. */
(function () {
  'use strict';
  const H = window.HWS, T = H.T, MM = H.PX_PER_MM;
  // [name, group, defaults]
  H.PAPERS = {
    blank: [['Blank', 'فارغ'], 'basic'], ruled: [['Ruled', 'مسطر'], 'basic', { spacing: 8, margin: 30 }], wide: [['Wide ruled', 'مسطر واسع'], 'basic', { spacing: 8.7, margin: 32 }],
    college: [['College ruled', 'مسطر جامعي'], 'basic', { spacing: 7.1, margin: 32 }], narrow: [['Narrow ruled', 'مسطر ضيق'], 'basic', { spacing: 6, margin: 25 }],
    dotted: [['Dotted', 'منقط'], 'basic', { spacing: 7 }], grid: [['Grid', 'مربعات'], 'basic', { spacing: 7 }], graph: [['Graph (mm)', 'ورق ملّيمتري'], 'basic', { spacing: 10 }],
    coord: [['Coordinate plane', 'مستوى إحداثي'], 'basic', { spacing: 7.43 }],
    maths: [['Mathematics (5 mm squares)', 'رياضيات'], 'academic', { spacing: 5, margin: 25 }], physics: [['Physics (graph + margin)', 'فيزياء'], 'academic', { spacing: 10, margin: 25 }],
    chemistry: [['Chemistry (hexagonal)', 'كيمياء (سداسي)'], 'academic', { spacing: 8 }], biology: [['Biology (drawing + labels)', 'أحياء'], 'academic', {}],
    engineering: [['Engineering', 'هندسي'], 'academic', { spacing: 10 }], music: [['Music staves', 'مدرج موسيقي'], 'academic', { spacing: 2.2 }],
    language: [['Language practice', 'تدريب اللغة'], 'academic', { spacing: 9 }], guide: [['Handwriting practice', 'تدريب الكتابة'], 'academic', {}], slant: [['Calligraphy slant', 'خط مائل'], 'academic', {}],
    cornell: [['Cornell notes', 'ملاحظات كورنيل'], 'academic', { spacing: 8 }], planner: [['Study planner', 'مخطط الدراسة'], 'academic', {}],
    sketch: [['Sketch', 'رسم'], 'creative', {}], storyboard: [['Storyboard', 'لوحة القصة'], 'creative', {}], iso: [['Isometric grid', 'متساوي القياس'], 'creative', { spacing: 8 }],
    perspective: [['Perspective grid', 'منظور'], 'creative', {}], dotjournal: [['Dot-grid journal', 'دفتر منقط'], 'creative', { spacing: 5 }], bullet: [['Bullet journal', 'مذكرة نقطية'], 'creative', { spacing: 5 }],
    chalk: [['Chalkboard', 'سبورة'], 'creative', {}]
  };
  H.PAPER_GROUPS = [['basic', T('Basic', 'أساسي')], ['academic', T('Academic', 'أكاديمي')], ['creative', T('Creative', 'إبداعي')]];
  H.paperName = k => T(...(H.PAPERS[k] || H.PAPERS.blank)[0]);
  H.paperDark = p => p === 'chalk';
  H.paperBg = (p, o) => (o && o.bg) || (p === 'chalk' ? '#23362c' : p === 'engineering' ? '#f3f8ef' : p === 'sketch' ? '#f7f1e3' : '#fffdf8');
  const opt = page => Object.assign({}, (H.PAPERS[page.paper] || [])[2] || {}, page.paperOpt || {});
  H.paperOptOf = opt;
  const rgba = (hex, a) => { const h = String(hex).replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };

  H.drawPaper = (g, page, px) => {
    px = px || 1; const p = page.paper, W = page.w, Hh = page.h, o = opt(page), op = o.opacity == null ? 1 : o.opacity, lc = o.line || null;
    const hair = Math.max(1, 0.9 / px), sp = (o.spacing || 8) * MM, mg = o.margin != null ? o.margin * MM : null;
    const col = (def, a) => (lc ? rgba(lc, a * op) : def.replace(/[\d.]+\)$/, m => (parseFloat(m) * op) + ')'));
    const blue = a => col(`rgba(70,120,200,${a})`, a), grey = a => col(`rgba(120,120,120,${a})`, a), red = a => `rgba(220,80,80,${a * op})`;
    const visible = s => s * px >= 4; // level of detail: skip lines closer than 4 device px
    const line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    const hlines = (y0, y1, s, x0 = 0, x1 = W) => { if (!visible(s)) return; for (let y = y0; y < y1; y += s) line(x0, y, x1, y); };
    const vlines = (x0, x1, s, y0 = 0, y1 = Hh) => { if (!visible(s)) return; for (let x = x0; x < x1; x += s) line(x, y0, x, y1); };
    const dots = (s, r, x0 = s, y0 = s, x1 = W, y1 = Hh) => { if (!visible(s)) return; g.beginPath(); for (let y = y0; y < y1; y += s) for (let x = x0; x < x1; x += s) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.fill(); };
    const label = (s, x, y, size = 15) => { g.fillStyle = `rgba(60,60,70,${0.55 * op})`; g.font = `600 ${size}px ui-sans-serif, system-ui, sans-serif`; g.fillText(s, x, y); };
    g.save(); g.fillStyle = H.paperBg(p, o); g.fillRect(0, 0, W, Hh); g.lineWidth = hair;
    if (o.texture || p === 'sketch') { // a fixed fibre texture (seeded), identical every time it is drawn
      let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = `rgba(120,100,60,${0.05 * op})`; for (let i = 0; i < 900; i++) g.fillRect(r() * W, r() * Hh, 1 + r() * 3, 0.6 + r()); }
    const top = 28 * MM;
    if (['ruled', 'wide', 'college', 'narrow', 'cornell', 'language'].includes(p)) {
      g.strokeStyle = blue(0.32); const s = p === 'language' ? sp : sp;
      if (p === 'cornell') { const cue = W * 0.28, sum = Hh - 50 * MM; hlines(top, sum - 2, s); g.strokeStyle = red(0.5); line(cue, 0, cue, sum); line(0, sum, W, sum); label(T('Cues', 'إشارات'), 20, top - 14); label(T('Notes', 'ملاحظات'), cue + 20, top - 14); label(T('Summary', 'ملخص'), 20, sum + 28); }
      else if (p === 'language') { // a box for a picture or vocabulary at the top, then lines with a dashed midline for letter height
        g.strokeStyle = blue(0.4); g.strokeRect(14 * MM, 12 * MM, W - 28 * MM, 60 * MM); label(T('Picture / vocabulary', 'صورة / مفردات'), 18 * MM, 20 * MM);
        for (let y = 90 * MM; y < Hh - 12 * MM; y += s * 2) { g.strokeStyle = blue(0.45); line(14 * MM, y + s, W - 14 * MM, y + s); g.setLineDash([6, 6]); g.strokeStyle = blue(0.25); line(14 * MM, y + s / 2, W - 14 * MM, y + s / 2); g.setLineDash([]); } }
      else { hlines(top, Hh - 8 * MM, s); g.strokeStyle = red(0.45); line(mg, 0, mg, Hh); }
    }
    if (p === 'dotted' || p === 'dotjournal' || p === 'bullet') { g.fillStyle = grey(0.55); dots(sp, Math.max(1.4, 0.9 / px), p === 'bullet' ? sp * 2 : sp, p === 'bullet' ? 24 * MM : sp);
      if (p === 'bullet') { g.strokeStyle = grey(0.5); g.lineWidth = hair * 1.4; line(sp * 2, 18 * MM, W - sp * 2, 18 * MM); label(T('Date · Title', 'التاريخ · العنوان'), sp * 2, 13 * MM, 14); label('•  ' + T('task', 'مهمة') + '    ×  ' + T('done', 'تم') + '    >  ' + T('moved', 'نُقل') + '    –  ' + T('note', 'ملاحظة') + '    ○  ' + T('event', 'حدث'), W - 120 * MM, 13 * MM, 13); } }
    if (p === 'grid') { g.strokeStyle = grey(0.2); vlines(0, W + 1, sp); hlines(0, Hh + 1, sp); }
    if (p === 'maths' || p === 'physics') { g.strokeStyle = blue(0.2); vlines(mg, W, sp); hlines(top - 10 * MM, Hh - 6 * MM, sp); if (p === 'physics') { g.strokeStyle = blue(0.4); g.lineWidth = hair * 1.3; vlines(mg, W, sp * 5); hlines(top - 10 * MM, Hh - 6 * MM, sp * 5); g.lineWidth = hair; } g.strokeStyle = red(0.45); line(mg, 0, mg, Hh); }
    if (p === 'graph' || p === 'coord') { const unit = p === 'coord' ? sp : sp, ox = W / 2, oy = Hh / 2;
      const off = (o0, s) => ((o0 % s) + s) % s;
      if (p === 'graph') { g.strokeStyle = blue(0.14); vlines(off(ox, unit / 5), W, unit / 5); hlines(off(oy, unit / 5), Hh, unit / 5); g.strokeStyle = blue(0.36); vlines(off(ox, unit), W, unit); hlines(off(oy, unit), Hh, unit); }
      else { g.strokeStyle = blue(0.16); vlines(off(ox, unit), W, unit); hlines(off(oy, unit), Hh, unit); g.strokeStyle = blue(0.34); vlines(off(ox, unit * 5), W, unit * 5); hlines(off(oy, unit * 5), Hh, unit * 5);
        g.strokeStyle = `rgba(30,30,30,${0.8 * op})`; g.lineWidth = Math.max(2, 1.4 / px); line(0, oy, W, oy); line(ox, 0, ox, Hh); g.fillStyle = `rgba(30,30,30,${0.75 * op})`; g.font = '13px ui-sans-serif, system-ui'; g.textAlign = 'center';
        const n = Math.floor(ox / unit); for (let i = -n; i <= n; i++) if (i && i % 2 === 0) g.fillText(String(i), ox + i * unit, oy + 18); g.textAlign = 'right'; const m = Math.floor(oy / unit); for (let j = -m; j <= m; j++) if (j && j % 2 === 0) g.fillText(String(-j), ox - 6, oy + j * unit + 4);
        g.font = 'italic 700 18px Georgia, serif'; g.fillText('x', W - 14, oy - 10); g.textAlign = 'left'; g.fillText('y', ox + 10, 22); } }
    if (p === 'engineering') { g.strokeStyle = 'rgba(70,150,90,' + 0.22 * op + ')'; vlines(0, W + 1, sp / 5 * 1); hlines(0, Hh + 1, sp / 5); g.strokeStyle = 'rgba(70,150,90,' + 0.5 * op + ')'; vlines(0, W + 1, sp); hlines(0, Hh + 1, sp);
      // title block, as on real engineering sheets
      g.strokeStyle = 'rgba(40,110,60,' + 0.8 * op + ')'; g.lineWidth = hair * 1.6; const bw = 120 * MM, bh = 24 * MM; g.strokeRect(W - bw - 8 * MM, Hh - bh - 8 * MM, bw, bh); line(W - bw - 8 * MM, Hh - bh / 2 - 8 * MM, W - 8 * MM, Hh - bh / 2 - 8 * MM); label(T('Title', 'العنوان'), W - bw - 6 * MM, Hh - bh - 2 * MM, 12); label(T('Name · Date · Scale', 'الاسم · التاريخ · المقياس'), W - bw - 6 * MM, Hh - bh / 2 - 2 * MM, 12); g.lineWidth = hair; }
    if (p === 'chemistry') { g.strokeStyle = grey(0.22); const a = sp, h = a * Math.sqrt(3) / 2; if (visible(a)) { g.beginPath(); for (let row = 0, y = 0; y < Hh + a; row++, y += a * 1.5) for (let x = (row % 2) * h; x < W + h * 2; x += h * 2) { for (let k = 0; k < 6; k++) { const a0 = Math.PI / 6 + k * Math.PI / 3, a1 = a0 + Math.PI / 3; g.moveTo(x + a * Math.cos(a0), y + a * Math.sin(a0)); g.lineTo(x + a * Math.cos(a1), y + a * Math.sin(a1)); } } g.stroke(); } }
    if (p === 'biology') { const bx = W * 0.64; g.strokeStyle = grey(0.35); g.setLineDash([6, 6]); g.strokeRect(14 * MM, 22 * MM, bx - 22 * MM, Hh - 36 * MM); g.setLineDash([]); label(T('Drawing — use a sharp pencil, no shading', 'الرسم'), 16 * MM, 18 * MM, 13); label(T('Labels', 'التسميات'), bx, 18 * MM, 13); g.strokeStyle = blue(0.3); hlines(30 * MM, Hh - 40 * MM, 12 * MM, bx, W - 14 * MM); g.strokeStyle = blue(0.3); line(14 * MM, Hh - 22 * MM, bx - 8 * MM, Hh - 22 * MM); label(T('Title · magnification ×', 'العنوان · التكبير ×'), 16 * MM, Hh - 10 * MM, 13); }
    if (p === 'iso') { g.strokeStyle = grey(0.25); const s = sp, k = Math.tan(Math.PI / 6); if (visible(s)) { const dx = s / Math.cos(Math.PI / 6); for (let x = -Hh / k; x < W + Hh / k; x += dx) { line(x, 0, x + Hh / k, Hh); line(x, 0, x - Hh / k, Hh); } vlines(0, W + 1, s * Math.cos(Math.PI / 6)); } }
    if (p === 'perspective') { const hy = Hh * 0.42, v1 = [W * 0.12, hy], v2 = [W * 0.88, hy]; g.strokeStyle = `rgba(200,80,60,${0.6 * op})`; g.lineWidth = hair * 1.5; line(0, hy, W, hy); g.lineWidth = hair; g.strokeStyle = grey(0.2);
      for (let k = -18; k <= 18; k++) { const a = k * Math.PI / 40; [v1, v2].forEach(v => line(v[0], v[1], v[0] + Math.cos(a + (v === v1 ? 0 : Math.PI)) * W * 2, v[1] + Math.sin(a + (v === v1 ? 0 : Math.PI)) * W * 2)); }
      g.fillStyle = `rgba(200,80,60,${0.8 * op})`; [v1, v2].forEach(v => { g.beginPath(); g.arc(v[0], v[1], 5, 0, 7); g.fill(); }); label(T('horizon', 'الأفق'), W * 0.45, hy - 8, 13); }
    if (p === 'storyboard') { const cols = 3, rows = 2, mgx = 14 * MM, gap = 8 * MM, fw = (W - mgx * 2 - gap * (cols - 1)) / cols, fh = fw * 9 / 16; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = mgx + c * (fw + gap), y = 18 * MM + r * (fh + 34 * MM); g.strokeStyle = grey(0.7); g.lineWidth = hair * 1.5; g.strokeRect(x, y, fw, fh); g.lineWidth = hair; g.strokeStyle = blue(0.3); line(x, y + fh + 11 * MM, x + fw, y + fh + 11 * MM); line(x, y + fh + 20 * MM, x + fw, y + fh + 20 * MM); label(String(r * cols + c + 1), x + 6, y + 18, 13); } }
    if (p === 'planner') { const days = [T('Mon', 'الإثنين'), T('Tue', 'الثلاثاء'), T('Wed', 'الأربعاء'), T('Thu', 'الخميس'), T('Fri', 'الجمعة'), T('Sat', 'السبت'), T('Sun', 'الأحد')], x0 = 14 * MM, y0 = 26 * MM, cw = (W - x0 * 2) / 7, chh = Hh - y0 - 60 * MM;
      label(T('Week of', 'أسبوع') + ' ________', x0, 16 * MM, 16); g.strokeStyle = grey(0.5); days.forEach((d, i) => { g.strokeRect(x0 + i * cw, y0, cw, chh); label(d, x0 + i * cw + 8, y0 + 18, 14); }); g.strokeStyle = blue(0.22); for (let i = 0; i < 7; i++) hlines(y0 + 30, y0 + chh, 8 * MM, x0 + i * cw + 6, x0 + (i + 1) * cw - 6);
      g.strokeStyle = grey(0.5); g.strokeRect(x0, Hh - 50 * MM, W / 2 - x0 - 6, 40 * MM); g.strokeRect(W / 2 + 6, Hh - 50 * MM, W / 2 - x0 - 6, 40 * MM); label(T('Goals this week', 'أهداف الأسبوع'), x0 + 8, Hh - 50 * MM + 18, 14); label(T('Tests & deadlines', 'اختبارات ومواعيد'), W / 2 + 14, Hh - 50 * MM + 18, 14); }
    if (p === 'music') { g.strokeStyle = `rgba(40,40,40,${0.45 * op})`; const s = sp; for (let y0 = 24 * MM; y0 < Hh - 20 * MM; y0 += s * 4 + 14 * MM) for (let k = 0; k < 5; k++) line(12 * MM, y0 + k * s, W - 12 * MM, y0 + k * s); }
    if (p === 'guide') { for (let y0 = 22 * MM; y0 < Hh - 22 * MM; y0 += 24.5 * MM) { g.strokeStyle = blue(0.45); line(8 * MM, y0, W - 8 * MM, y0); g.strokeStyle = red(0.55); g.lineWidth = hair * 1.6; line(8 * MM, y0 + 14.85 * MM, W - 8 * MM, y0 + 14.85 * MM); g.lineWidth = hair; g.strokeStyle = blue(0.5); g.setLineDash([8, 7]); line(8 * MM, y0 + 7.4 * MM, W - 8 * MM, y0 + 7.4 * MM); g.setLineDash([]); g.strokeStyle = blue(0.2); line(8 * MM, y0 + 21 * MM, W - 8 * MM, y0 + 21 * MM); } }
    if (p === 'slant') { for (let y0 = 22 * MM; y0 < Hh - 12 * MM; y0 += 20 * MM) { g.strokeStyle = blue(0.38); line(8 * MM, y0, W - 8 * MM, y0); line(8 * MM, y0 + 13 * MM, W - 8 * MM, y0 + 13 * MM); g.setLineDash([5, 6]); line(8 * MM, y0 + 6.5 * MM, W - 8 * MM, y0 + 6.5 * MM); g.setLineDash([]); g.strokeStyle = blue(0.16); for (let x = 8 * MM; x < W - 8 * MM; x += 6.3 * MM) line(x, y0 + 13 * MM, x + 13 * MM * Math.tan(Math.PI / 180 * 35), y0); } }
    if (p === 'chalk') { g.strokeStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 60; i++) { g.lineWidth = 20 + (i % 7) * 6; line((i * 97) % W, (i * 61) % Hh, ((i * 97) % W) + 200, ((i * 61) % Hh) + 40); } g.lineWidth = hair; }
    g.restore();
  };
  // the coordinate frame of a page for plotted functions and points: origin at the centre, one unit = one grid square
  H.frame = page => ({ ox: page.w / 2, oy: page.h / 2, u: ((opt(page).spacing) || 7.43) * MM });
})();
