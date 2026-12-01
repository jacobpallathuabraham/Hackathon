/* ERLY Learning Studio v49 — proportion, percentages, patterns and waves in real situations.
     ratio-lab      recipe scaling · map scale · similar shapes (×k, ×k², ×k³) · direct and inverse proportion
     percent-lab    stacked discounts and tax · percentage change and percentage points · inflation and purchasing power
     sequence-lab   growing patterns · arithmetic and geometric sequences · Fibonacci (honestly stated)
     sound-waves    amplitude, frequency, phase, two waves adding; an optional quiet tone (off until you turn it on) */
(function () {
  'use strict';
  const LS = window.LS, T = LS.T, D = LS.exp.DEFS, K = LS.kit, MX = LS.MX, C = MX.C, f2 = MX.fmt, IL = LS.inline;
  const q = (id, prompt, options, answer, explain) => ({ id, type: 'mcq', difficulty: 1, prompt, options, answer, explain });
  const panel = (host, cls) => { const el = document.createElement('div'); el.className = cls; host.appendChild(el); return el; };
  const money = v => '$' + (Math.round(v * 100) / 100).toFixed(2);
  const rr = (G, x, y, w, h, r, col) => { G.fillStyle = col; G.beginPath(); G.roundRect ? G.roundRect(x, y, Math.max(0, w), h, r) : G.rect(x, y, Math.max(0, w), h); G.fill(); };
  /* hide/show controls by id for the active tab */
  const showOnly = (ctl, ids) => ctl.box.querySelectorAll('[data-k]').forEach(el => { el.closest('.kx-range').hidden = !ids.includes(el.dataset.k); });

  /* ================================================================ ratios & proportions */
  const RECIPE = [['flour', 200, 'g'], ['milk', 300, 'ml'], ['eggs', 2, ''], ['sugar', 30, 'g'], ['butter', 40, 'g']];
  const MAPSC = [25000, 50000, 100000, 250000];
  D['ratio-lab'] = { wide: true,
    intro: 'A ratio compares quantities: **how much of one for every so much of another**. Keep the ratio and you keep the thing: the same pancakes for 2 people or 12, the same map at any size, the same shape bigger or smaller.\n\nFour rooms: a **recipe** to scale, a **map** to measure, **similar shapes** to enlarge, and two **proportions** — one direct, one inverse.',
    predict: { q: 'A shape is enlarged so every length is **3 times** as long. Its **area** becomes…', options: ['3 times as big', '6 times as big', '9 times as big', '27 times as big'] },
    explore: '- **Recipe**: from 4 servings to 10. What single number multiplies every ingredient?\n- **Map**: drag town B. Change the scale from 1 : 25 000 to 1 : 100 000 — same line on paper, how far on the ground?\n- **Similar shapes**: set k = 2. Compare the length, area and volume ratios.\n- **Proportion**: double the speed; double the workers. Which doubles the answer and which halves it?',
    explain: 'Scaling a recipe from n to m servings multiplies **every** quantity by the same **scale factor** m ÷ n, so all the ratios between ingredients stay the same (200 g flour : 300 ml milk is 2 : 3 at any size).\n\nA map scale 1 : N means 1 cm on paper is N cm on the ground: **real distance = map distance × N**.\n\nEnlarging by k multiplies every **length** by k, every **area** by **k²** (two lengths multiplied) and every **volume** by **k³** (three).\n\n**Direct proportion** y = kx: double one, double the other — a straight line through the origin. **Inverse proportion** y = k ÷ x: double one, halve the other — a curve that never meets the axes (x × y stays the same).',
    apply: [q('x-rt1', 'A recipe for 4 uses 300 ml of milk. For 6 people you need…', ['400 ml', '450 ml', '500 ml', '600 ml'], 1, 'Scale factor 6/4 = 1.5: 300 × 1.5 = 450 ml.'),
      q('x-rt2', 'On a 1 : 50 000 map, 4 cm represents…', ['200 m', '2 km', '20 km', '50 km'], 1, '4 × 50 000 = 200 000 cm = 2 km.'),
      q('x-rt3', '6 workers take 4 days. At the same rate, 8 workers take…', ['3 days', '5⅓ days', '2 days', '6 days'], 0, '24 worker-days ÷ 8 = 3 days.')],
    summary: ['Scaling multiplies every quantity by the same factor, so ratios stay the same.', 'Map: real = map × N for a scale 1 : N.', 'Lengths ×k, areas ×k², volumes ×k³.', 'Direct: y = kx (line through the origin); inverse: xy = k.'],
    connect: [{ label: 'Fraction visualizer', href: '#/exp/fractions' }, { label: 'Percentage lab', href: '#/exp/percent-lab' }],
    simplified: 'Workers are assumed to work at the same constant rate and never get in each other\'s way.',
    build(host, c) {
      const S = K.stage(host, 800, 430, 'mx-stage'); const st = { tab: 'recipe', serv: 4, sc: 50000, bx: 560, by: 120, k: 2, v: 60, w: 6 }; const g = K.spring(4, 7), kk = K.spring(2, 7);
      const ctl = K.controls(host, [{ k: 'chips', id: 'tab', label: T('Room', 'الغرفة'), opts: [['recipe', T('Recipe', 'وصفة')], ['map', T('Map scale', 'مقياس الخريطة')], ['similar', T('Similar shapes', 'أشكال متشابهة')], ['propor', T('Proportion', 'التناسب')]], val: 'recipe' },
        { k: 'range', id: 'serv', label: T('Servings', 'عدد الحصص'), min: 1, max: 16, step: 1, val: 4 }, { k: 'chips', id: 'sc', label: T('Map scale 1 :', 'مقياس 1 :'), opts: MAPSC.map(n => [n, n.toLocaleString('en')]), val: 50000 }, { k: 'range', id: 'k', label: T('Scale factor k', 'معامل التكبير k'), min: 0.5, max: 3, step: 0.25, val: 2, d: 2 },
        { k: 'range', id: 'v', label: T('Speed (km/h)', 'السرعة'), min: 20, max: 120, step: 10, val: 60 }, { k: 'range', id: 'w', label: T('Workers', 'العمال'), min: 1, max: 12, step: 1, val: 6 }], (id, v) => { st[id] = v; if (id === 'serv') g.set(v); if (id === 'k') kk.set(v); if (id === 'tab') vis(); M.kick(); c.onChange(); });
      const vis = () => { showOnly(ctl, { recipe: ['serv'], map: [], similar: ['k'], propor: ['v', 'w'] }[st.tab]); ctl.box.querySelector('[data-kc="sc"]').closest('.kx-chips').hidden = st.tab !== 'map'; };
      const eqEl = panel(host, 'mx-eqbar'), read = panel(host, 'kx-read'); read.setAttribute('aria-live', 'polite');
      const A0 = [150, 300]; // town A on the map (stage units); 40 stage units = 1 cm of map
      K.drag(S, () => (st.tab === 'map' ? [{ id: 'b', x: st.bx, y: st.by, r: 18 }] : []), (id, x, y) => { st.bx = K.clamp(x, 40, 760); st.by = K.clamp(y, 40, 390); M.kick(); c.onChange(); });
      const mapCm = () => Math.hypot(st.bx - A0[0], st.by - A0[1]) / 40, realKm = () => mapCm() * st.sc / 100000;
      const M = K.motor(c, host, () => { const G = S.g, W = 800; MX.lab(G, W, 430, 'rgba(244,114,182,.12)');
        if (st.tab === 'recipe') { const k = g.v / 4; MX.text(G, `${T('Pancakes', 'فطائر')} — ${T('recipe for 4, scaled to', 'وصفة لـ٤، مكبّرة إلى')} ${Math.round(g.v)}`, 40, 40, { s: 18, w: 700 }); MX.text(G, `${T('scale factor', 'معامل القياس')} ${st.serv} ÷ 4 = ${f2(st.serv / 4, 3)}`, 40, 66, { s: 14, c: C.slope, w: 650 });
          RECIPE.forEach(([n, q0, u], i) => { const y = 100 + i * 60, max = 300 * 4 * 1.0, sc = 520 / (q0 * 4); rr(G, 170, y, q0 * sc, 14, 4, 'rgba(160,175,255,.35)'); rr(G, 170, y + 18, q0 * k * sc, 18, 5, ['#fbbf24', '#93c5fd', '#fde68a', '#f9a8d4', '#fcd34d'][i]); void max;
            MX.text(G, n, 40, y + 22, { s: 15, w: 650 }); MX.text(G, `${f2(q0, 0)}${u} → ${f2(q0 * k, 2)}${u}`, 175 + Math.max(q0 * k * sc, q0 * sc) + 10, y + 30, { s: 13, c: C.ink, w: 650 }); });
          MX.text(G, `flour : milk = 200 : 300 = 2 : 3  →  ${f2(200 * k, 1)} : ${f2(300 * k, 1)} = 2 : 3`, 40, 410, { s: 13, c: C.ok });
          eqEl.innerHTML = MX.eq([T('new amount = old × ', 'الجديد = القديم × '), [`${st.serv} ÷ 4`, 'slope'], ' = old × ', [f2(st.serv / 4, 3), 'model']]);
          read.innerHTML = IL(`For **${st.serv}** servings every ingredient is multiplied by **${f2(st.serv / 4, 3)}** — the ratios between them do not change.` + (Number.isInteger(2 * st.serv / 4) ? '' : ` Eggs: ${f2(2 * st.serv / 4, 2)} — in a real kitchen you would round.`)); }
        if (st.tab === 'map') { // a small illustrative terrain with a river and a road
          G.fillStyle = '#123224'; G.fillRect(20, 20, 760, 390); G.strokeStyle = '#1d4ed8'; G.lineWidth = 10; G.beginPath(); G.moveTo(20, 200); G.bezierCurveTo(250, 120, 420, 320, 780, 230); G.stroke(); G.strokeStyle = 'rgba(253,230,138,.5)'; G.lineWidth = 3; G.setLineDash([8, 6]); G.beginPath(); G.moveTo(60, 380); G.lineTo(740, 60); G.stroke(); G.setLineDash([]);
          for (let x = 60; x < 780; x += 40) for (let y = 40; y < 400; y += 40) { G.fillStyle = 'rgba(52,211,153,.08)'; G.fillRect(x, y, 2, 2); }
          G.strokeStyle = C.y; G.lineWidth = 3; G.beginPath(); G.moveTo(...A0); G.lineTo(st.bx, st.by); G.stroke(); MX.point(G, ...A0, C.x, 8); MX.text(G, 'A', A0[0] - 22, A0[1] + 5, { s: 15, w: 700 }); MX.point(G, st.bx, st.by, C.real, 9, true); MX.text(G, 'B', st.bx + 14, st.by + 5, { s: 15, w: 700 });
          MX.tag(G, `${f2(mapCm(), 2)} cm on the map`, (A0[0] + st.bx) / 2, (A0[1] + st.by) / 2, C.y, W);
          // scale bar: 2 cm of map
          G.fillStyle = 'rgba(9,13,32,.8)'; G.fillRect(520, 350, 250, 50); G.fillStyle = '#fff'; G.fillRect(540, 372, 80, 6); G.fillStyle = '#0b1020'; G.fillRect(580, 372, 40, 6); MX.text(G, `2 cm = ${f2(2 * st.sc / 100000, 2)} km`, 630, 380, { s: 12, c: C.ink }); MX.text(G, `1 : ${st.sc.toLocaleString('en')}`, 540, 395, { s: 11, c: C.muted });
          eqEl.innerHTML = MX.eq([T('real = ', 'الحقيقي = '), [f2(mapCm(), 2) + ' cm', 'x'], ' × ', [st.sc.toLocaleString('en'), 'slope'], ' = ', [f2(mapCm() * st.sc, 0) + ' cm', 'y'], ' = ', [f2(realKm(), 3) + ' km', 'model']]);
          read.innerHTML = IL(`Drag **B**. On a 1 : ${st.sc.toLocaleString('en')} map, ${f2(mapCm(), 2)} cm on paper is **${f2(realKm(), 3)} km** on the ground (straight line).`); }
        if (st.tab === 'similar') { const k = kk.v, s0 = 60; G.fillStyle = 'rgba(167,139,250,.35)'; G.fillRect(60, 300 - s0, s0, s0); G.strokeStyle = C.model; G.lineWidth = 2; G.strokeRect(60, 300 - s0, s0, s0); MX.text(G, T('original: side 1', 'الأصلي: ضلع 1'), 60, 320, { s: 12, c: C.muted });
          G.fillStyle = 'rgba(251,191,36,.28)'; G.fillRect(170, 300 - s0 * k, s0 * k, s0 * k); G.strokeStyle = C.y; G.strokeRect(170, 300 - s0 * k, s0 * k, s0 * k); for (let i = 1; i < Math.floor(k); i++) { G.strokeStyle = 'rgba(251,191,36,.35)'; G.beginPath(); G.moveTo(170 + s0 * i, 300); G.lineTo(170 + s0 * i, 300 - s0 * k); G.moveTo(170, 300 - s0 * i); G.lineTo(170 + s0 * k, 300 - s0 * i); G.stroke(); }
          MX.text(G, `${T('enlarged', 'مكبّر')}: side ${f2(k, 2)}`, 170, 320, { s: 12, c: C.muted });
          // a cube drawn in oblique projection
          const cube = (x, y, a, col) => { const o = a * 0.45; G.strokeStyle = col; G.lineWidth = 2; G.strokeRect(x, y - a, a, a); G.beginPath(); G.moveTo(x, y - a); G.lineTo(x + o, y - a - o); G.lineTo(x + a + o, y - a - o); G.lineTo(x + a, y - a); G.moveTo(x + a + o, y - a - o); G.lineTo(x + a + o, y - o); G.lineTo(x + a, y); G.stroke(); };
          cube(470, 300, 40, C.model); cube(560, 300, 40 * k, C.y);
          [[T('side', 'الضلع'), k, 'k'], [T('perimeter', 'المحيط'), k, 'k'], [T('area', 'المساحة'), k * k, 'k²'], [T('volume', 'الحجم'), k * k * k, 'k³']].forEach(([n, v, p], i) => { MX.text(G, `${n} × ${p} = × ${f2(v, 3)}`, 470, 330 + i * 22, { s: 14, w: 650, c: [C.x, C.slope, C.area, C.y][i] }); });
          MX.text(G, `${T('perimeter', 'المحيط')} 4 → ${f2(4 * k, 2)}`, 170, 340, { s: 12, c: C.slope });
          eqEl.innerHTML = MX.eq(['k = ', [f2(st.k, 2), 'slope'], ': ', T('lengths ×', 'الأطوال ×'), [f2(st.k, 2), 'x'], ', ', T('areas ×', 'المساحات ×'), [f2(st.k ** 2, 3), 'area'], ', ', T('volumes ×', 'الأحجام ×'), [f2(st.k ** 3, 3), 'y']]);
          read.innerHTML = IL(`Scale factor **${f2(st.k, 2)}**: every length — and so the perimeter — ×${f2(st.k, 2)}, every area ×**${f2(st.k ** 2, 3)}** (the big square holds ${f2(st.k ** 2, 3)} of the small ones), every volume ×**${f2(st.k ** 3, 3)}**.`); }
        if (st.tab === 'propor') { const A = MX.axes(G, [70, 40, 300, 330], [0, 5], [0, 600], { xl: T('time (h)', 'الزمن'), yl: T('distance (km)', 'المسافة'), xstep: 1, ystep: 100 }); MX.curve(G, A, t => st.v * t, 0, 5, C.model, 3); MX.point(G, A.X(2), A.Y(2 * st.v), C.model, 6, true); MX.tag(G, `2 h → ${2 * st.v} km`, A.X(2), A.Y(2 * st.v), C.model, W);
          const B = MX.axes(G, [460, 40, 300, 330], [0, 12], [0, 26], { xl: T('workers', 'العمال'), yl: T('days', 'الأيام'), xstep: 2, ystep: 4 }); MX.curve(G, B, w => 24 / w, 0.9, 12, C.y, 3); MX.point(G, B.X(st.w), B.Y(24 / st.w), C.y, 6, true); MX.tag(G, `${st.w} × ${f2(24 / st.w, 2)} = 24`, B.X(st.w), B.Y(24 / st.w), C.y, W);
          eqEl.innerHTML = MX.eq([T('direct', 'طردي'), ': d = ', [st.v, 'slope'], ' × t', '   ·   ', T('inverse', 'عكسي'), ': days = 24 ÷ ', [st.w, 'x'], ' = ', [f2(24 / st.w, 3), 'y']]);
          read.innerHTML = IL(`**Direct**: at ${st.v} km/h the distance is ${st.v} × time — a straight line through (0, 0). **Inverse**: a job of 24 worker-days takes **${f2(24 / st.w, 3)} days** with ${st.w} workers; workers × days stays 24.`); }
      }).add(g, kk);
      vis(); M.draw();
      MX.guide(host, [{ k: 'discover', t: 'The recipe serves 4. You need it for 10. What do you multiply by?', act: () => { st.serv = 10; ctl.set('serv', 10); g.set(10); M.kick(); }, actLabel: T('Scale to 10', 'كبّر إلى ١٠') },
        { k: 'experiment', t: 'Move to the **map**, drag B, then change the scale. The line on paper stays; the real distance changes.', act: () => ctl.box.querySelector('[data-kc="tab"][data-v="map"]').click(), actLabel: T('Open the map', 'افتح الخريطة') },
        { k: 'observe', t: 'Similar shapes: set k = 2 — lengths double, areas ×4, volumes ×8.', act: () => { ctl.box.querySelector('[data-kc="tab"][data-v="similar"]').click(); st.k = 2; ctl.set('k', 2); kk.set(2); M.kick(); }, actLabel: T('Show k = 2', 'أرني k = ٢') },
        { k: 'understand', t: 'Direct proportion keeps the **ratio** y ÷ x; inverse proportion keeps the **product** x × y.' },
        { k: 'apply', t: '6 workers take 4 days. **Predict** 8 workers, then check on the inverse graph.', act: () => { ctl.box.querySelector('[data-kc="tab"][data-v="propor"]').click(); st.w = 8; ctl.set('w', 8); M.kick(); }, actLabel: T('Check 8 workers', 'تحقق من ٨ عمال') }]);
      return { destroy() { S.destroy(); }, reset() { Object.assign(st, { tab: 'recipe', serv: 4, sc: 50000, bx: 560, by: 120, k: 2, v: 60, w: 6 }); ctl.reset(); g.set(4, true); kk.set(2, true); vis(); M.draw(); },
        observe() { return { text: `Recipe for ${st.serv}: ×${f2(st.serv / 4, 3)}. Map: ${f2(mapCm(), 2)} cm at 1 : ${st.sc} = ${f2(realKm(), 3)} km. k = ${st.k}: area ×${f2(st.k ** 2, 3)}.`, predOk: p => p === 2 }; },
        _state: () => ({ perim: 4 * st.k, tab: st.tab, serv: st.serv, factor: st.serv / 4, amounts: RECIPE.map(([n, q0]) => q0 * st.serv / 4), mapCm: mapCm(), realKm: realKm(), sc: st.sc, k: st.k, area: st.k ** 2, vol: st.k ** 3, days: 24 / st.w, dist2h: 2 * st.v }), _setB: (x, y) => { st.bx = x; st.by = y; M.draw(); } };
    }
  };

  /* ================================================================ percentages & money */
  D['percent-lab'] = { wide: true,
    intro: 'Percent means **per hundred**: 20 % is 20/100 = 0.2. Every percentage change is a **multiplication**: 20 % off multiplies by 0.8; 5 % tax multiplies by 1.05.\n\nThree rooms: a **shop** with stacked discounts and tax, **percentage change** (and the trap of percentage points), and **inflation** eating the value of money.',
    predict: { q: 'A jacket is 20 % off, then a further 10 % off the sale price. The total saving is…', options: ['30 %', '28 %', '32 %', '2 %'] },
    explore: '- **Shop**: 20 % then 10 % off. Compare the final price with a single 30 % discount.\n- **Change**: increase by 25 %, then decrease by 25 %. Are you back where you started?\n- **Points**: an interest rate goes from 2 % to 3 %. Is that 1 % more or 50 % more?\n- **Inflation**: at 4 % a year, what does $100 buy after 18 years?',
    explain: 'A percentage change multiplies by a **multiplier**: +p % → × (1 + p/100), −p % → × (1 − p/100). Changes one after another **multiply**: 20 % off then 10 % off is × 0.8 × 0.9 = × 0.72 — a 28 % discount, not 30 %. An increase and an equal decrease do not cancel: × 1.25 × 0.75 = × 0.9375.\n\n**Percentage points** measure the gap between two percentages (3 % − 2 % = 1 point); the **percentage change** compares it to the start (1 ÷ 2 = 50 % more).\n\n**Inflation** at i % a year multiplies prices by (1 + i/100) each year, so the same money buys **1 ÷ (1 + i/100)ⁿ** as much after n years.',
    apply: [q('x-pc1', 'A $80 item is 25 % off. It costs…', ['$55', '$60', '$20', '$64'], 1, '80 × 0.75 = 60.'),
      q('x-pc2', 'A price rises 10 % then falls 10 %. Compared with the start it is…', ['the same', '1 % lower', '1 % higher', '10 % lower'], 1, '1.1 × 0.9 = 0.99.'),
      q('x-pc3', 'Unemployment goes from 4 % to 5 %. That is…', ['a 1 % increase', 'a 1 percentage-point increase, or 25 % more', 'a 5 % increase', 'a 20 % increase'], 1, '5 − 4 = 1 point; 1 ÷ 4 = 25 %.')],
    summary: ['p % of x = (p ÷ 100) × x; a percentage change is a multiplier.', 'Successive changes multiply — they do not add.', 'Percentage points (a difference) ≠ percentage change (a ratio).'],
    connect: [{ label: 'Growth lab (interest)', href: '#/exp/growth-lab' }, { label: 'Ratio lab', href: '#/exp/ratio-lab' }],
    simplified: 'Tax is applied after discounts; inflation is a constant illustrative rate, not a forecast.',
    build(host, c) {
      const S = K.stage(host, 800, 400, 'mx-stage'); const st = { tab: 'shop', P: 120, d1: 20, d2: 10, tx: 5, V: 200, pc: 25, r1: 2, r2: 3, inf: 4, n: 18 };
      const ctl = K.controls(host, [{ k: 'chips', id: 'tab', label: T('Room', 'الغرفة'), opts: [['shop', T('Shop', 'متجر')], ['change', T('Percentage change', 'التغير المئوي')], ['infl', T('Inflation', 'التضخم')]], val: 'shop' },
        { k: 'range', id: 'P', label: T('Price', 'السعر'), min: 10, max: 400, step: 5, val: 120, unit: ' $' }, { k: 'range', id: 'd1', label: T('Discount', 'الخصم'), min: 0, max: 80, step: 5, val: 20, unit: ' %' }, { k: 'range', id: 'd2', label: T('Extra discount', 'خصم إضافي'), min: 0, max: 50, step: 5, val: 10, unit: ' %' }, { k: 'range', id: 'tx', label: T('Tax added', 'الضريبة'), min: 0, max: 20, step: 1, val: 5, unit: ' %' },
        { k: 'range', id: 'V', label: T('Start value', 'القيمة الأولى'), min: 50, max: 1000, step: 10, val: 200 }, { k: 'range', id: 'pc', label: T('Change', 'التغير'), min: -90, max: 200, step: 5, val: 25, unit: ' %' }, { k: 'range', id: 'r1', label: T('Rate before', 'المعدل قبل'), min: 0.5, max: 10, step: 0.5, val: 2, d: 1, unit: ' %' }, { k: 'range', id: 'r2', label: T('Rate after', 'المعدل بعد'), min: 0.5, max: 10, step: 0.5, val: 3, d: 1, unit: ' %' },
        { k: 'range', id: 'inf', label: T('Inflation per year', 'التضخم السنوي'), min: 0, max: 15, step: 0.5, val: 4, d: 1, unit: ' %' }, { k: 'range', id: 'n', label: T('Years', 'السنوات'), min: 1, max: 40, step: 1, val: 18 }], (id, v) => { st[id] = v; if (id === 'tab') vis(); M.draw(); c.onChange(); });
      const vis = () => showOnly(ctl, { shop: ['P', 'd1', 'd2', 'tx'], change: ['V', 'pc', 'r1', 'r2'], infl: ['inf', 'n'] }[st.tab]);
      const eqEl = panel(host, 'mx-eqbar'), read = panel(host, 'kx-read'); read.setAttribute('aria-live', 'polite');
      const shop = () => { const a = st.P * (1 - st.d1 / 100), b = a * (1 - st.d2 / 100), f = b * (1 + st.tx / 100), comb = 1 - (1 - st.d1 / 100) * (1 - st.d2 / 100); return { a, b, f, comb }; };
      const M = K.motor(c, host, () => { const G = S.g, W = 800; MX.lab(G, W, 400, 'rgba(52,211,153,.12)');
        if (st.tab === 'shop') { const s = shop(), mx = st.P * 1.25, sc = 560 / mx, bar = (y, v, lab, col) => { rr(G, 180, y, v * sc, 34, 7, col); MX.text(G, lab, 40, y + 22, { s: 14, w: 650 }); MX.text(G, money(v), 190 + v * sc, y + 22, { s: 14, w: 700 }); };
          bar(40, st.P, T('Price', 'السعر'), 'rgba(160,175,255,.55)'); bar(110, s.a, `−${st.d1} %`, '#f472b6'); bar(180, s.b, `−${st.d2} % ${T('more', 'إضافي')}`, '#fb7185'); bar(250, s.f, `+${st.tx} % ${T('tax', 'ضريبة')}`, '#fbbf24');
          MX.text(G, `${T('You save', 'توفّر')} ${money(st.P - s.b)} ${T('before tax', 'قبل الضريبة')} — ${f2(s.comb * 100, 2)} %, ${T('not', 'وليس')} ${st.d1 + st.d2} %`, 40, 330, { s: 15, w: 700, c: C.ok });
          eqEl.innerHTML = MX.eq([money(st.P), ' × ', [f2(1 - st.d1 / 100, 2), 'slope'], ' × ', [f2(1 - st.d2 / 100, 2), 'slope'], ' × ', [f2(1 + st.tx / 100, 2), 'y'], ' = ', [money(s.f), 'model']]);
          read.innerHTML = IL(`Each change multiplies: ${money(st.P)} × ${f2(1 - st.d1 / 100, 2)} × ${f2(1 - st.d2 / 100, 2)} × ${f2(1 + st.tx / 100, 2)} = **${money(s.f)}**. The two discounts together are **${f2(s.comb * 100, 2)} %** off.`); }
        if (st.tab === 'change') { const nv = st.V * (1 + st.pc / 100), back = nv > 0 ? (st.V / nv - 1) * 100 : NaN, sc = 260 / Math.max(st.V, nv);
          rr(G, 60, 300 - st.V * sc, 90, st.V * sc, 8, 'rgba(160,175,255,.6)'); rr(G, 190, 300 - nv * sc, 90, nv * sc, 8, st.pc >= 0 ? '#34d399' : '#f472b6'); MX.text(G, f2(st.V, 2), 105, 320, { a: 'center', s: 14, w: 700 }); MX.text(G, f2(nv, 2), 235, 320, { a: 'center', s: 14, w: 700 }); MX.text(G, `${st.pc >= 0 ? '+' : ''}${st.pc} %`, 170, 30, { a: 'center', s: 16, w: 700, c: st.pc >= 0 ? C.ok : C.slope });
          MX.text(G, `${T('to get back', 'للعودة')}: ${back >= 0 ? '+' : ''}${f2(back, 2)} %`, 60, 360, { s: 14, c: C.y, w: 650 });
          const pts = st.r2 - st.r1, rel = (st.r2 - st.r1) / st.r1 * 100; MX.text(G, T('Percentage points vs percentage change', 'النقاط المئوية مقابل التغير المئوي'), 400, 60, { s: 15, w: 700 });
          rr(G, 420, 300 - st.r1 * 24, 70, st.r1 * 24, 6, 'rgba(160,175,255,.6)'); rr(G, 520, 300 - st.r2 * 24, 70, st.r2 * 24, 6, C.real); MX.text(G, st.r1 + ' %', 455, 320, { a: 'center', s: 13 }); MX.text(G, st.r2 + ' %', 555, 320, { a: 'center', s: 13 });
          MX.text(G, `${pts >= 0 ? '+' : ''}${f2(pts, 2)} ${T('percentage points', 'نقطة مئوية')}`, 620, 200, { s: 14, w: 700, c: C.x }); MX.text(G, `${rel >= 0 ? '+' : ''}${f2(rel, 2)} % ${T('change', 'تغير')}`, 620, 228, { s: 14, w: 700, c: C.y });
          eqEl.innerHTML = MX.eq([f2(st.V, 2), ' × ', [f2(1 + st.pc / 100, 3), 'slope'], ' = ', [f2(nv, 2), 'model']]);
          read.innerHTML = IL(`A **${st.pc} %** change multiplies by ${f2(1 + st.pc / 100, 3)}: ${f2(st.V, 2)} → **${f2(nv, 2)}**. Getting back needs **${f2(back, 2)} %**, not ${-st.pc} %. Rates ${st.r1} % → ${st.r2} %: **${f2(pts, 2)} points**, but a **${f2(rel, 2)} %** change.`); }
        if (st.tab === 'infl') { const i = st.inf / 100, A = MX.axes(G, [80, 30, 680, 320], [0, st.n], [0, Math.max(200, 100 * (1 + i) ** st.n * 1.1)], { xl: T('years', 'السنوات'), yl: '$', xstep: st.n > 20 ? 5 : 2 });
          MX.curve(G, A, t => 100 * (1 + i) ** t, 0, st.n, C.real, 3); MX.curve(G, A, t => 100 / (1 + i) ** t, 0, st.n, C.x, 3);
          const p = 100 * (1 + i) ** st.n, pw = 100 / (1 + i) ** st.n; MX.point(G, A.X(st.n), A.Y(p), C.real, 6, true); MX.tag(G, `${T('basket costs', 'السلة تكلف')} ${money(p)}`, A.X(st.n), A.Y(p), C.real, W); MX.point(G, A.X(st.n), A.Y(pw), C.x, 6, true); MX.tag(G, `$100 ${T('buys', 'تشتري')} ${f2(pw, 1)} % ${T('of it', 'منها')}`, A.X(st.n), A.Y(pw), C.x, W);
          eqEl.innerHTML = MX.eq(['$100 × ', [f2(1 + i, 3), 'slope'], '^', [st.n, 'x'], ' = ', [money(p), 'y'], '   ·   ', T('buys', 'تشتري'), ' 1 ÷ ', [f2((1 + i) ** st.n, 4), 'model'], ' = ', [f2(pw, 2) + ' %', 'model']]);
          read.innerHTML = IL(`At **${st.inf} %** a year, a $100 basket costs **${money(p)}** after ${st.n} years, so $100 buys only **${f2(pw, 2)} %** of what it did. Illustrative constant rate.`); }
      });
      vis(); M.draw();
      MX.guide(host, [{ k: 'discover', t: '20 % off, then another 10 % off: is that 30 % off?' }, { k: 'experiment', t: 'Set both discounts and compare the saving with their sum.' },
        { k: 'observe', t: 'Discounts **multiply**: × 0.8 × 0.9 = × 0.72 — a 28 % saving.' }, { k: 'understand', t: 'Every percentage change is a multiplier. Up 25 % then down 25 % is × 1.25 × 0.75 = × 0.9375.', act: () => { ctl.box.querySelector('[data-kc="tab"][data-v="change"]').click(); }, actLabel: T('Try it', 'جرّب') },
        { k: 'apply', t: 'Inflation 4 %: **predict** what $100 buys after 18 years (rule of 72 → prices double), then check.', act: () => { ctl.box.querySelector('[data-kc="tab"][data-v="infl"]').click(); }, actLabel: T('Check', 'تحقق') }]);
      return { destroy() { S.destroy(); }, reset() { Object.assign(st, { tab: 'shop', P: 120, d1: 20, d2: 10, tx: 5, V: 200, pc: 25, r1: 2, r2: 3, inf: 4, n: 18 }); ctl.reset(); vis(); M.draw(); },
        observe() { const s = shop(); return { text: `${money(st.P)} with ${st.d1} % and ${st.d2} % off and ${st.tx} % tax: **${money(s.f)}** (combined discount ${f2(s.comb * 100, 2)} %).`, predOk: p => p === 1 }; },
        _state: () => { const s = shop(); return Object.assign({ final: s.f, combined: s.comb, newV: st.V * (1 + st.pc / 100), back: (1 / (1 + st.pc / 100) - 1) * 100, points: st.r2 - st.r1, rel: (st.r2 - st.r1) / st.r1 * 100, price: 100 * (1 + st.inf / 100) ** st.n, power: 100 / (1 + st.inf / 100) ** st.n }, st); } };
    }
  };

  /* ================================================================ sequences & patterns */
  const PATS = { odd: { n: T('L-shapes', 'أشكال L'), f: n => 2 * n - 1, rule: '2n − 1' }, sq: { n: T('Squares', 'مربعات'), f: n => n * n, rule: 'n²' }, tri: { n: T('Triangles', 'مثلثات'), f: n => n * (n + 1) / 2, rule: 'n(n + 1) ÷ 2' }, match: { n: T('Matchstick squares', 'مربعات أعواد'), f: n => 3 * n + 1, rule: '3n + 1' } };
  D['sequence-lab'] = { wide: true,
    intro: 'A sequence is a list made by a rule. Look at a **growing pattern**, count, and find the rule — then see the two great families: **arithmetic** (add the same amount) and **geometric** (multiply by the same amount). And the famous **Fibonacci** numbers, each the sum of the two before.',
    predict: { q: 'A pattern goes 4, 7, 10, 13, … The 10th term is…', options: ['28', '31', '30', '40'] },
    explore: '- **Patterns**: build stage 6 of the matchstick squares. How many sticks does each new square add?\n- **Arithmetic**: start 4, difference 3. Find the 10th term from the rule, then check.\n- **Geometric**: start 1, ratio 2 — then ratio 0.5. What happens to the bars?\n- **Fibonacci**: watch the squares spiral, and the ratio of neighbours.',
    explain: 'An **arithmetic** sequence adds a common difference d: **uₙ = a + (n − 1)d**, so its graph is a set of points on a **straight line** (gradient d). A **geometric** sequence multiplies by a common ratio r: **uₙ = a·rⁿ⁻¹** — exponential growth when r > 1, decay towards 0 when 0 < r < 1.\n\nA growing pattern tells you its rule if you look at **what each stage adds**: matchstick squares add 3 sticks each time (3n + 1); squares add the next odd number (n²).\n\n**Fibonacci**: 1, 1, 2, 3, 5, 8, … each term is the sum of the two before. The ratio of neighbours gets closer and closer to φ ≈ 1.618. Squares with Fibonacci sides tile a rectangle and their quarter-circles make a spiral — some plants show Fibonacci counts, but by no means every pattern in nature does.',
    apply: [q('x-sq1', 'The nth term of 5, 9, 13, 17, … is…', ['4n + 1', '5n', 'n + 4', '4n + 5'], 0, 'Difference 4: 4n + 1 (check n = 1 → 5).'),
      q('x-sq2', '3, 6, 12, 24, … is…', ['arithmetic, d = 3', 'geometric, r = 2', 'neither', 'Fibonacci'], 1, 'Each term is twice the one before.'),
      q('x-sq3', 'After 1, 1, 2, 3, 5, 8, 13 comes…', ['18', '20', '21', '26'], 2, '8 + 13 = 21.')],
    summary: ['Arithmetic: add d each time, uₙ = a + (n − 1)d — points on a line.', 'Geometric: multiply by r, uₙ = a rⁿ⁻¹ — exponential.', 'Find a pattern\'s rule from what each stage adds.'],
    connect: [{ label: 'Growth lab', href: '#/exp/growth-lab' }, { label: 'Discrete mathematics chapter', href: '#/chapter/m-discrete' }],
    simplified: 'The golden-ratio spiral is drawn from quarter circles in Fibonacci squares; it is an approximation of a logarithmic spiral.',
    build(host, c) {
      const S = K.stage(host, 800, 420, 'mx-stage'); const st = { tab: 'pattern', pat: 'match', stage: 4, a: 4, d: 3, N: 10, ga: 1, r: 2, fn: 8 }; const grow = K.spring(4, 6);
      const ctl = K.controls(host, [{ k: 'chips', id: 'tab', label: T('Room', 'الغرفة'), opts: [['pattern', T('Patterns', 'أنماط')], ['arith', T('Arithmetic', 'حسابية')], ['geo', T('Geometric', 'هندسية')], ['fib', 'Fibonacci']], val: 'pattern' }, { k: 'chips', id: 'pat', label: T('Pattern', 'النمط'), opts: Object.keys(PATS).map(k => [k, PATS[k].n]), val: 'match' },
        { k: 'range', id: 'stage', label: T('Stage n', 'المرحلة n'), min: 1, max: 8, step: 1, val: 4 }, { k: 'range', id: 'a', label: T('First term a', 'الحد الأول'), min: -10, max: 10, step: 1, val: 4 }, { k: 'range', id: 'd', label: T('Common difference d', 'الفرق المشترك'), min: -5, max: 5, step: 1, val: 3 }, { k: 'range', id: 'N', label: T('Terms shown', 'عدد الحدود'), min: 3, max: 15, step: 1, val: 10 },
        { k: 'range', id: 'ga', label: T('First term a', 'الحد الأول'), min: 1, max: 10, step: 1, val: 1 }, { k: 'range', id: 'r', label: T('Common ratio r', 'النسبة المشتركة'), min: 0.5, max: 3, step: 0.25, val: 2, d: 2 }, { k: 'range', id: 'fn', label: T('Fibonacci terms', 'حدود فيبوناتشي'), min: 3, max: 10, step: 1, val: 8 }], (id, v) => { st[id] = v; if (id === 'stage') grow.set(v); if (id === 'tab' || id === 'pat') vis(); M.kick(); c.onChange(); });
      const vis = () => { showOnly(ctl, { pattern: ['stage'], arith: ['a', 'd', 'N'], geo: ['ga', 'r', 'N'], fib: ['fn'] }[st.tab]); ctl.box.querySelector('[data-kc="pat"]').closest('.kx-chips').hidden = st.tab !== 'pattern'; };
      const eqEl = panel(host, 'mx-eqbar'), read = panel(host, 'kx-read'); read.setAttribute('aria-live', 'polite');
      const fib = n => { const f = [1, 1]; while (f.length < n) f.push(f[f.length - 1] + f[f.length - 2]); return f.slice(0, n); };
      const drawPat = (G, k, n, x0, y0, u) => { // stage n of pattern k at (x0, y0 = bottom-left), unit u
        if (k === 'odd') { for (let i = 0; i < n; i++) { rr(G, x0, y0 - (i + 1) * u, u - 2, u - 2, 3, C.model); if (i) rr(G, x0 + i * u, y0 - u, u - 2, u - 2, 3, C.model); } }
        if (k === 'sq') for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) rr(G, x0 + i * u, y0 - (j + 1) * u, u - 2, u - 2, 3, (i === n - 1 || j === n - 1) ? C.y : C.model);
        if (k === 'tri') for (let r = 0; r < n; r++) for (let i = 0; i <= r; i++) rr(G, x0 + i * u, y0 - (n - r) * u, u - 2, u - 2, 3, r === n - 1 ? C.y : C.model);
        if (k === 'match') { G.strokeStyle = C.y; G.lineWidth = 3; G.lineCap = 'round'; for (let i = 0; i < n; i++) { G.beginPath(); G.moveTo(x0 + i * u, y0); G.lineTo(x0 + (i + 1) * u, y0); G.moveTo(x0 + i * u, y0 - u); G.lineTo(x0 + (i + 1) * u, y0 - u); G.moveTo(x0 + (i + 1) * u, y0); G.lineTo(x0 + (i + 1) * u, y0 - u); if (!i) { G.moveTo(x0, y0); G.lineTo(x0, y0 - u); } G.stroke(); } } };
      const M = K.motor(c, host, () => { const G = S.g, W = 800; MX.lab(G, W, 420, 'rgba(167,139,250,.14)');
        if (st.tab === 'pattern') { const P = PATS[st.pat], n = Math.round(grow.v); for (let s = 1; s <= Math.min(n, 4); s++) { const show = n <= 4 ? s : n - 4 + s, u = st.pat === 'match' ? 26 : 16; drawPat(G, st.pat, show, 30 + (s - 1) * 190, 230, u); MX.text(G, `${T('stage', 'مرحلة')} ${show}: ${P.f(show)}`, 30 + (s - 1) * 190, 255, { s: 13, w: 650 }); }
          const A = MX.axes(G, [70, 280, 680, 120], [0, 9], [0, Math.max(...[1, 2, 3, 4, 5, 6, 7, 8].map(P.f)) * 1.1], { xl: T('stage n', 'المرحلة'), yl: T('count', 'العدد'), xstep: 1 });
          for (let s = 1; s <= 8; s++) { const on = s <= n; MX.point(G, A.X(s), A.Y(P.f(s)), on ? C.model : 'rgba(160,175,255,.25)', on ? 5 : 3); }
          eqEl.innerHTML = MX.eq([T('stage n has ', 'المرحلة n فيها '), [P.rule, 'model'], T(' pieces → stage ', ' قطعة ← المرحلة '), [n, 'x'], ': ', [P.f(n), 'y']]);
          const diffs = [2, 3, 4, 5].map(s => P.f(s) - P.f(s - 1)); read.innerHTML = IL(`Stage ${n} has **${P.f(n)}**. Each new stage adds ${diffs.join(', ')}… ${new Set(diffs).size === 1 ? `— always **${diffs[0]}**, so the rule is linear: **${P.rule}**.` : `— the additions grow, so the rule is not linear: **${P.rule}**.`}`); }
        if (st.tab === 'arith' || st.tab === 'geo') { const ar = st.tab === 'arith', N = st.N, u = n => (ar ? st.a + (n - 1) * st.d : st.ga * st.r ** (n - 1)), vals = Array.from({ length: N }, (_, i) => u(i + 1)), lo = Math.min(0, ...vals), hi = Math.max(1, ...vals);
          const A = MX.axes(G, [70, 30, 680, 320], [0, N + 1], [lo - (hi - lo) * 0.08, hi * 1.1], { xl: T('term number n', 'رقم الحد'), yl: T('term uₙ', 'الحد'), xstep: N > 10 ? 2 : 1 });
          vals.forEach((v, i) => { G.fillStyle = ar ? 'rgba(96,165,250,.35)' : 'rgba(251,191,36,.3)'; const x = A.X(i + 1); G.fillRect(x - 9, Math.min(A.Y(0), A.Y(v)), 18, Math.abs(A.Y(v) - A.Y(0))); MX.point(G, x, A.Y(v), ar ? C.x : C.y, 5); if (N <= 12) MX.text(G, f2(v, 2), x, A.Y(v) - 10, { a: 'center', s: 11, c: C.ink }); });
          if (ar) MX.curve(G, A, x => st.a + (x - 1) * st.d, 0.5, N + 0.5, C.model, 1.5, { dash: [6, 6], alpha: 0.7 });
          eqEl.innerHTML = ar ? MX.eq(['uₙ = ', [st.a, 'y'], ' + (n − 1) × ', [st.d, 'slope'], ' → u', [N, 'x'], ' = ', [f2(u(N), 2), 'model']]) + `<span class="mx-eq__k">${T('sum of the first', 'مجموع أول')} ${N}: ${f2(N / 2 * (2 * st.a + (N - 1) * st.d), 2)}</span>` : MX.eq(['uₙ = ', [st.ga, 'y'], ' × ', [st.r, 'slope'], '^(n − 1) → u', [N, 'x'], ' = ', [f2(u(N), 4), 'model']]);
          read.innerHTML = IL(ar ? `Start ${st.a}, add ${st.d} each time: ${vals.slice(0, 6).map(v => f2(v, 2)).join(', ')}, … The points lie on a **straight line** with gradient ${st.d}.` : `Start ${st.ga}, multiply by ${st.r}: ${vals.slice(0, 6).map(v => f2(v, 3)).join(', ')}, … ${st.r > 1 ? 'Each step is bigger than the last: **exponential growth**.' : st.r < 1 ? 'The terms shrink towards 0: **exponential decay**.' : 'Ratio 1: constant.'}`); }
        if (st.tab === 'fib') { const F = fib(st.fn), u = Math.min(300 / F[F.length - 1], 26); let x = 400, y = 210, dir = 0; const sq = []; let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
          // squares placed in a spiral: right, up, left, down …
          let bx = 0, by = 0, bw = F[0], bh = F[0]; sq.push([0, 0, F[0]]); for (let i = 1; i < F.length; i++) { const s = F[i]; let px, py; if (dir === 0) { px = bx + bw; py = by; bw += s; bh = Math.max(bh, s); } else if (dir === 1) { px = bx; py = by - s; by -= s; bh += s; } else if (dir === 2) { px = bx - s; py = by; bx -= s; bw += s; } else { px = bx; py = by + bh; bh += s; } sq.push([px, py, s]); dir = (dir + 1) % 4; }
          sq.forEach(([px, py, s]) => { minX = Math.min(minX, px); minY = Math.min(minY, py); maxX = Math.max(maxX, px + s); maxY = Math.max(maxY, py + s); }); const ox = 230 - (minX + maxX) / 2 * u, oy = 210 - (minY + maxY) / 2 * u;
          sq.forEach(([px, py, s], i) => { G.strokeStyle = 'rgba(200,210,255,.6)'; G.lineWidth = 1.5; G.strokeRect(ox + px * u, oy + py * u, s * u, s * u); if (s * u > 16) MX.text(G, s, ox + (px + s / 2) * u, oy + (py + s / 2) * u + 4, { a: 'center', s: Math.min(16, 8 + s * u / 12), c: C.muted }); void i; void x; void y; });
          const RAT = F.slice(1).map((v, i) => v / F[i]); const A = MX.axes(G, [480, 40, 290, 300], [0, F.length], [0.8, 2.2], { xl: 'n', yl: T('ratio Fₙ₊₁ ÷ Fₙ', 'النسبة'), xstep: 2, ystep: 0.2 });
          G.strokeStyle = 'rgba(251,191,36,.5)'; G.setLineDash([5, 5]); G.beginPath(); G.moveTo(A.X(0), A.Y(1.6180339887)); G.lineTo(A.X(F.length), A.Y(1.6180339887)); G.stroke(); G.setLineDash([]); MX.text(G, 'φ ≈ 1.618', A.X(F.length) - 4, A.Y(1.618) - 6, { a: 'right', s: 11, c: C.y });
          RAT.forEach((r, i) => MX.point(G, A.X(i + 1), A.Y(r), C.model, 5));
          eqEl.innerHTML = MX.eq(['Fₙ = Fₙ₋₁ + Fₙ₋₂: ', [F.join(', '), 'model']]) + `<span class="mx-eq__k">${T('last ratio', 'آخر نسبة')} ${F[F.length - 1]} ÷ ${F[F.length - 2]} = ${f2(RAT[RAT.length - 1], 5)} (φ = 1.61803…)</span>`;
          read.innerHTML = IL(`Each term is the sum of the two before. The squares with these sides tile a rectangle; the ratios of neighbours **${RAT.slice(-3).map(r => f2(r, 4)).join(', ')}** close in on **φ ≈ 1.618** from both sides.`); }
      }).add(grow);
      vis(); M.draw();
      MX.guide(host, [{ k: 'discover', t: 'Matchstick squares: how many sticks for 4 squares? For 10?' }, { k: 'experiment', t: 'Move the stage one at a time and watch **what each new stage adds**.' },
        { k: 'observe', t: 'The sticks go up by **3** every time — a constant difference, so the points lie on a straight line.' }, { k: 'understand', t: 'Constant difference → arithmetic, uₙ = a + (n − 1)d. Constant ratio → geometric, uₙ = a rⁿ⁻¹.', act: () => ctl.box.querySelector('[data-kc="tab"][data-v="arith"]').click(), actLabel: T('Show arithmetic', 'أرني الحسابية') },
        { k: 'apply', t: '4, 7, 10, 13, … **Predict** the 10th term from the rule, then check with a = 4, d = 3, 10 terms.', act: () => { ctl.box.querySelector('[data-kc="tab"][data-v="arith"]').click(); Object.assign(st, { a: 4, d: 3, N: 10 }); ['a', 'd', 'N'].forEach(k => ctl.set(k, st[k])); M.draw(); }, actLabel: T('Check', 'تحقق') }]);
      return { destroy() { S.destroy(); }, reset() { Object.assign(st, { tab: 'pattern', pat: 'match', stage: 4, a: 4, d: 3, N: 10, ga: 1, r: 2, fn: 8 }); ctl.reset(); grow.set(4, true); vis(); M.draw(); },
        observe() { return { text: `Arithmetic a = ${st.a}, d = ${st.d}: u${st.N} = ${st.a + (st.N - 1) * st.d}. Pattern ${PATS[st.pat].n}, stage ${st.stage}: ${PATS[st.pat].f(st.stage)}.`, predOk: p => p === 1 }; },
        _state: () => ({ tab: st.tab, pattern: PATS[st.pat].f(st.stage), arithN: st.a + (st.N - 1) * st.d, arithSum: st.N / 2 * (2 * st.a + (st.N - 1) * st.d), geoN: st.ga * st.r ** (st.N - 1), fib: fib(st.fn), st: Object.assign({}, st) }) };
    }
  };

  /* ================================================================ sound waves */
  D['sound-waves'] = { wide: true,
    intro: 'A pure musical note is a **sine wave**: the air pressure goes up and down **f** times a second. Its **amplitude** is how big the swing is (loudness), its **frequency** how fast (pitch), its **phase** where in the cycle it starts.\n\nChange each and watch the wave — add a second note and see two waves **add up** point by point. You can listen too, quietly, if you switch the sound on.',
    predict: { q: 'You double the frequency of a note. On the graph against time, the waves…', options: ['get taller', 'get twice as close together', 'move to the right', 'get flatter'] },
    explore: '- Change only the **amplitude**: what changes on the graph, and what stays?\n- Double the **frequency** from 220 to 440 Hz: count the waves in the window.\n- Turn on the **second note** at the same frequency with phase 180°: what happens?\n- Set 440 and 444 Hz: the sum swells and fades — **beats**.',
    explain: 'The displacement is **y = A·sin(2πft + φ)**. **A** sets the height of the wave (a louder sound); **f** sets how many cycles fit in one second, so the **period** is **T = 1 ÷ f** (440 Hz → about 2.27 ms per cycle); **φ** shifts the wave along. In air (≈ 343 m/s) one wave is **λ = v ÷ f** long.\n\nTwo sounds at the same place simply **add**: in phase they reinforce, 180° apart they cancel (that is how noise-cancelling headphones work). Two close frequencies drift in and out of step, so the sum swells and fades **f₁ − f₂** times a second — **beats**.',
    apply: [q('x-sw1', 'The period of a 500 Hz note is…', ['0.5 s', '2 ms', '500 ms', '0.2 ms'], 1, 'T = 1 ÷ 500 s, which is 0.002 s = 2 ms.'),
      q('x-sw2', 'Two identical waves 180° out of phase add to…', ['twice the amplitude', 'zero', 'the same wave', 'a wave of double frequency'], 1, 'Every crest meets a trough.'),
      q('x-sw3', '440 Hz and 446 Hz together beat…', ['6 times a second', '886 times a second', '443 times a second', 'not at all'], 0, 'Beat frequency = |f₁ − f₂|.')],
    summary: ['y = A sin(2πft + φ): amplitude, frequency, phase.', 'Period T = 1/f; wavelength λ = v/f.', 'Waves add: in phase they reinforce, out of phase they cancel; close frequencies beat.'],
    connect: [{ label: 'Ferris wheel (rotation → wave)', href: '#/exp/ferris-wheel' }, { label: 'Unit circle', href: '#/exp/unit-circle' }],
    simplified: 'Pure tones only; the speed of sound is taken as 343 m/s (air at about 20 °C). The tone is played quietly and stops when you leave.',
    build(host, c) {
      const S = K.stage(host, 800, 380, 'mx-stage'); const st = { A: 1, f: 220, ph: 0, two: false, f2: 220, ph2: 180, win: 20, snd: false }; let ac = null, nodes = [];
      const ctl = K.controls(host, [{ k: 'range', id: 'A', label: T('Amplitude A', 'السعة'), min: 0.1, max: 1, step: 0.05, val: 1, d: 2 }, { k: 'range', id: 'f', label: T('Frequency f', 'التردد'), min: 110, max: 880, step: 1, val: 220, unit: ' Hz' }, { k: 'range', id: 'ph', label: T('Phase φ', 'الطور'), min: 0, max: 360, step: 15, val: 0, unit: '°' },
        { k: 'row' }, { k: 'toggle', id: 'two', label: T('Add a second note', 'أضف نغمة ثانية'), val: false }, { k: 'toggle', id: 'snd', label: T('Sound on (quiet)', 'الصوت (هادئ)'), val: false }, { k: 'end' },
        { k: 'range', id: 'f2', label: T('Second frequency', 'التردد الثاني'), min: 110, max: 880, step: 1, val: 220, unit: ' Hz' }, { k: 'range', id: 'ph2', label: T('Second phase', 'الطور الثاني'), min: 0, max: 360, step: 15, val: 180, unit: '°' }, { k: 'range', id: 'win', label: T('Time window', 'نافذة الزمن'), min: 5, max: 400, step: 5, val: 20, unit: ' ms' }], (id, v) => { st[id] = v; vis(); sound(); M.draw(); c.onChange(); });
      const vis = () => ['f2', 'ph2'].forEach(id => { ctl.box.querySelector(`[data-k="${id}"]`).closest('.kx-range').hidden = !st.two; });
      const eqEl = panel(host, 'mx-eqbar'), read = panel(host, 'kx-read'); read.setAttribute('aria-live', 'polite');
      const y1 = t => st.A * Math.sin(2 * Math.PI * st.f * t + st.ph * Math.PI / 180), y2 = t => st.A * Math.sin(2 * Math.PI * st.f2 * t + st.ph2 * Math.PI / 180);
      // quiet audio: gain ≤ 0.06, created only after the student turns sound on (a user gesture); stopped on leave
      const stopSnd = () => { nodes.forEach(n => { try { n.stop ? n.stop() : n.disconnect(); } catch (e) { /* gone */ } }); nodes = []; };
      function sound() { stopSnd(); if (!st.snd) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const g = ac.createGain(); g.gain.value = 0.06 * st.A; g.connect(ac.destination); nodes.push(g);
        [[st.f, st.ph], st.two ? [st.f2, st.ph2] : null].filter(Boolean).forEach(([f]) => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(); nodes.push(o); }); } catch (e) { /* no audio */ } }
      const M = K.motor(c, host, () => { const G = S.g, W = 800, w = st.win / 1000; MX.lab(G, W, 380, 'rgba(96,165,250,.14)');
        const A = MX.axes(G, [70, 30, 680, 300], [0, st.win], [st.two ? -2.2 : -1.2, st.two ? 2.2 : 1.2], { xl: T('time (ms)', 'الزمن (مللي ثانية)'), yl: T('displacement', 'الإزاحة'), ystep: st.two ? 1 : 0.5 });
        const per = 1000 / st.f; if (per < st.win) { G.strokeStyle = C.slope; G.lineWidth = 2; G.beginPath(); G.moveTo(A.X(0), A.Y(st.two ? -2 : -1.1)); G.lineTo(A.X(per), A.Y(st.two ? -2 : -1.1)); G.stroke(); MX.text(G, `T = ${f2(per, 3)} ms`, A.X(per / 2), A.Y(st.two ? -2 : -1.1) - 6, { a: 'center', s: 11, c: C.slope, w: 650 }); }
        MX.curve(G, A, t => y1(t / 1000), 0, st.win, C.x, st.two ? 1.6 : 3, { alpha: st.two ? 0.6 : 1 });
        if (st.two) { MX.curve(G, A, t => y2(t / 1000), 0, st.win, C.real, 1.6, { alpha: 0.6 }); MX.curve(G, A, t => y1(t / 1000) + y2(t / 1000), 0, st.win, C.y, 3); }
        eqEl.innerHTML = MX.eq(['y = ', [f2(st.A, 2), 'y'], ' sin(2π·', [st.f, 'x'], '·t + ', [st.ph + '°', 'slope'], ')']) + (st.two ? `<span class="mx-eq__k"> + ${f2(st.A, 2)} sin(2π·${st.f2}·t + ${st.ph2}°)${st.f !== st.f2 ? ` · ${T('beats', 'خفقان')} ${Math.abs(st.f - st.f2)} /s` : ''}</span>` : '') + `<span class="mx-eq__k">T = ${f2(1000 / st.f, 3)} ms · λ = 343 ÷ ${st.f} = ${f2(343 / st.f, 3)} m</span>`;
        const cancel = st.two && st.f === st.f2 && Math.abs(((st.ph2 - st.ph) % 360 + 360) % 360 - 180) < 1e-9;
        read.innerHTML = IL(`**${st.f} Hz**: one cycle every **${f2(1000 / st.f, 3)} ms**, ${f2(st.win * st.f / 1000, 2)} cycles in this ${st.win} ms window; one wavelength in air is **${f2(343 / st.f, 3)} m**.` + (st.two ? (cancel ? ' The two notes are exactly opposite: they **cancel** to silence.' : st.f === st.f2 ? ` Same frequency, ${Math.abs(st.ph2 - st.ph)}° apart: they add to another ${st.f} Hz wave.` : ` Different frequencies: the sum swells and fades **${Math.abs(st.f - st.f2)} times a second** (widen the window to see the beats).`) : '')); });
      vis(); M.draw();
      MX.guide(host, [{ k: 'discover', t: 'Pitch and loudness are two different numbers. Which slider is which?' }, { k: 'experiment', t: 'Double the frequency: count the waves in the window before and after.' },
        { k: 'observe', t: 'Amplitude changes only the **height**; frequency only the **spacing**; phase slides the wave along.' }, { k: 'understand', t: 'Add a second identical note 180° out of phase: every crest meets a trough.', act: () => { Object.assign(st, { two: true, f2: st.f, ph2: (st.ph + 180) % 360 }); ctl.set('two', true); ctl.set('f2', st.f); ctl.set('ph2', st.ph2); vis(); M.draw(); }, actLabel: T('Cancel the note', 'ألغِ النغمة') },
        { k: 'apply', t: '440 Hz and 444 Hz: **predict** how many beats per second, then widen the window to 400 ms and count.', act: () => { Object.assign(st, { two: true, f: 440, f2: 444, ph2: 0, win: 400 }); ['two', 'f', 'f2', 'ph2', 'win'].forEach(k => ctl.set(k, st[k])); vis(); M.draw(); }, actLabel: T('Show the beats', 'أرني الخفقان') }]);
      return { destroy() { stopSnd(); if (ac) ac.close().catch(() => {}); S.destroy(); }, reset() { Object.assign(st, { A: 1, f: 220, ph: 0, two: false, f2: 220, ph2: 180, win: 20, snd: false }); ctl.reset(); stopSnd(); vis(); M.draw(); },
        observe() { return { text: `${st.f} Hz: period ${f2(1000 / st.f, 3)} ms, wavelength ${f2(343 / st.f, 3)} m.`, predOk: p => p === 1 }; },
        _state: () => ({ f: st.f, period: 1000 / st.f, lambda: 343 / st.f, beats: st.two ? Math.abs(st.f - st.f2) : 0, sumAt: t => y1(t) + y2(t), two: st.two, peakSum: st.two ? Math.max(...Array.from({ length: 2000 }, (_, i) => Math.abs(y1(i / 2000 * st.win / 1000) + y2(i / 2000 * st.win / 1000)))) : st.A, sound: st.snd }) };
    }
  };
})();
