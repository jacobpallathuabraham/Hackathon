/* ERLY Learning Studio v48 — Mathematics in the real world. Five experiences where a recognisable situation, its
   mathematical model, a graph and the equation are ONE linked system: every control changes the single state, and the
   scene, the graph, the coloured equation and the numbers are all drawn from it (no separate copies to drift apart).
     taxi-fares        straight lines: start fee = intercept, price per km = gradient; two plans and their break-even
     projectile-arc    quadratics: a thrown ball's path IS y = c + bx + ax²; vertex = highest point, root = landing
     ferris-wheel      trigonometry: a rider's height traces h = H − r cos(2πt/T); amplitude, midline, period
     growth-lab        exponential change: compound vs simple interest, doubling time, dP/dt = kP
     speed-distance    calculus: distance = area under the speed graph (rectangles → exact); speed = gradient of distance
   Every model states its assumptions on screen. Colours follow LS.MX.C (input blue, output amber, rate pink, area teal,
   model violet, real object orange). */
(function () {
  'use strict';
  const LS = window.LS, T = LS.T, D = LS.exp.DEFS, K = LS.kit, MX = LS.MX, C = MX.C, f2 = MX.fmt, IL = LS.inline, esc = LS.esc;
  const q = (id, prompt, options, answer, explain) => ({ id, type: 'mcq', difficulty: 1, prompt, options, answer, explain });
  const panel = (host, cls) => { const el = document.createElement('div'); el.className = cls; host.appendChild(el); return el; };
  const money = v => '$' + (Math.round(v * 100) / 100).toFixed(2);

  /* ================================================================ 1 · taxi fares — straight lines */
  D['taxi-fares'] = { wide: true,
    intro: 'A taxi charges a **starting fee** the moment you get in, then the **same price for every kilometre**. That single rule — a fixed amount plus a constant rate — is exactly what a **straight-line graph** describes.\n\nChange the fee and the price per km, then drive: watch the meter, the point on the graph and the equation move together.',
    predict: { q: 'The company **doubles the price per kilometre** but keeps the same starting fee. On the graph, the fare line…', options: ['moves up but stays parallel', 'becomes twice as steep and still starts at the same fee', 'becomes twice as steep and starts twice as high', 'does not change'] },
    explore: '- Drive to **10 km** with a $3 fee and $1.50/km. Read the fare from the graph, then check it with the equation.\n- Change only the **fee**: what happens to the line? Change only the **price per km**: what happens now?\n- Switch on **Compare a second plan**. For which trips is each plan cheaper? Find the **break-even** distance.',
    explain: 'The fare is **F = m × d + c**. The starting fee **c** is the fare at 0 km — where the line meets the vertical axis (the **intercept**). The price per km **m** is how much the fare rises for **each extra kilometre** — the rise over a run of 1, the **gradient**. A constant rate gives a straight line; a bigger rate gives a steeper line.\n\nTwo plans cost the same where their lines **cross**: m₁d + c₁ = m₂d + c₂, so **d = (c₂ − c₁) ÷ (m₁ − m₂)**. Before that distance the line that starts lower is cheaper; after it, the line with the smaller gradient is.',
    apply: [q('x-tx1', 'Fee $3, $1.50 per km. A 10 km trip costs…', ['$13.00', '$15.00', '$18.00', '$45.00'], 2, '1.50 × 10 + 3 = 15 + 3 = $18.00.'),
      q('x-tx2', 'On a fare graph, the starting fee is…', ['the gradient', 'where the line meets the vertical (fare) axis', 'where the line meets the distance axis', 'the area under the line'], 1, 'At d = 0 the fare is c: the intercept.'),
      q('x-tx3', 'Plan A: $2 + $2/km. Plan B: $8 + $1/km. They cost the same at…', ['3 km', '6 km', '8 km', '10 km'], 1, '2d + 2 = d + 8 → d = 6 km (both $14).')],
    summary: ['A fixed amount plus a constant rate is a straight line: y = mx + c.', 'c (intercept) is the value at x = 0; m (gradient) is the change for each 1 unit of x.', 'Two lines cross where both models give the same value: the break-even point.'],
    connect: [{ label: 'Line builder', href: '#/exp/line-builder' }, { label: 'Straight lines chapter', href: '#/chapter/m-linear' }],
    simplified: 'Real meters charge in small steps (e.g. every 200 m) and may add waiting time; here the fare grows continuously.',
    build(host, c) {
      const S = K.stage(host, 800, 470, 'mx-stage'); const st = { scn: 'taxi', c: 3, m: 1.5, d: 8, cmp: false, c2: 8, m2: 0.9 }; const dd = K.spring(8, 5);
      // v49: the same straight-line model in three situations: a taxi, a mobile phone plan, a gym (fixed + variable cost)
      const SCN = { taxi: { n: T('Taxi', 'سيارة أجرة'), u: 'km', fee: T('Starting fee c ($)', 'رسوم البدء c'), rate: T('Price per km m ($/km)', 'السعر لكل كم m'), amt: T('Distance driven d (km)', 'المسافة d'), fee2: T('Plan B fee ($)', 'رسوم الخطة ب'), rate2: T('Plan B per km ($/km)', 'الخطة ب لكل كم'), xl: T('distance d (km)', 'المسافة (كم)'), yl: T('fare F ($)', 'الأجرة ($)'), def: { c: 3, m: 1.5, d: 8, c2: 8, m2: 0.9 } },
        phone: { n: T('Mobile plan', 'باقة الجوال'), u: 'GB', fee: T('Monthly charge c ($)', 'الرسم الشهري c'), rate: T('Price per GB m ($/GB)', 'السعر لكل جيجابايت m'), amt: T('Data used d (GB)', 'البيانات المستخدمة'), fee2: T('Plan B monthly charge ($)', 'رسم الخطة ب'), rate2: T('Plan B per GB ($/GB)', 'الخطة ب لكل جيجابايت'), xl: T('data used (GB)', 'البيانات (جيجابايت)'), yl: T('monthly bill ($)', 'الفاتورة الشهرية ($)'), def: { c: 10, m: 2, d: 8, c2: 25, m2: 0.5 } },
        gym: { n: T('Gym: fixed + variable cost', 'نادٍ: تكلفة ثابتة + متغيرة'), u: T('visits', 'زيارات'), fee: T('Membership fee c ($)', 'رسوم العضوية c'), rate: T('Price per visit m ($)', 'السعر لكل زيارة m'), amt: T('Visits this month d', 'الزيارات هذا الشهر'), fee2: T('Pay-as-you-go fee ($)', 'رسوم الدفع حسب الاستخدام'), rate2: T('Pay-as-you-go per visit ($)', 'لكل زيارة'), xl: T('visits per month', 'الزيارات في الشهر'), yl: T('monthly cost ($)', 'التكلفة الشهرية ($)'), def: { c: 20, m: 3, d: 8, c2: 5, m2: 5 } } };
      const U = () => SCN[st.scn].u;
      const eqEl = panel(host, 'mx-eqbar');
      const ctl = K.controls(host, [{ k: 'chips', id: 'scn', label: T('Situation', 'الموقف'), opts: Object.keys(SCN).map(k => [k, SCN[k].n]), val: 'taxi' }, { k: 'range', id: 'c', label: SCN.taxi.fee, min: 0, max: 30, step: 0.5, val: 3, d: 2 }, { k: 'range', id: 'm', label: SCN.taxi.rate, min: 0.5, max: 6, step: 0.1, val: 1.5, d: 2 }, { k: 'range', id: 'd', label: SCN.taxi.amt, min: 0, max: 30, step: 0.5, val: 8, d: 1 },
        { k: 'row' }, { k: 'toggle', id: 'cmp', label: T('Compare a second plan', 'قارن بخطة ثانية'), val: false }, { k: 'end' },
        { k: 'range', id: 'c2', label: SCN.taxi.fee2, min: 0, max: 30, step: 0.5, val: 8, d: 2 }, { k: 'range', id: 'm2', label: SCN.taxi.rate2, min: 0.2, max: 6, step: 0.1, val: 0.9, d: 2 }], (id, v) => { st[id] = v; if (id === 'scn') { Object.assign(st, SCN[v].def); Object.keys(SCN[v].def).forEach(k => ctl.set(k, st[k])); dd.set(st.d, true); relabel(); } if (id === 'd') dd.set(v); vis(); M.kick(); c.onChange(); });
      const relabel = () => { const sc = SCN[st.scn]; [['c', sc.fee], ['m', sc.rate], ['d', sc.amt], ['c2', sc.fee2], ['m2', sc.rate2]].forEach(([k, l]) => { const r = ctl.box.querySelector(`[data-k="${k}"]`); r.closest('.kx-range').querySelector('.kx-range__t').firstChild.textContent = l; r.setAttribute('aria-label', l); }); };
      const vis = () => ['c2', 'm2'].forEach(id => { const el = ctl.box.querySelector(`[data-k="${id}"]`); if (el) el.closest('.kx-range').hidden = !st.cmp; });
      const read = panel(host, 'kx-read'); read.setAttribute('aria-live', 'polite');
      const F = (d, m, cc) => m * d + cc;
      const be = () => (Math.abs(st.m - st.m2) < 1e-9 ? null : (st.c2 - st.c) / (st.m - st.m2));
      let A = null;
      K.drag(S, () => A ? [{ id: 'p', x: A.X(dd.v), y: A.Y(F(dd.v, st.m, st.c)), r: 16 }] : [], (id, x) => { const d = K.clamp(Math.round(A.ix(x) * 2) / 2, 0, 30); st.d = d; dd.set(d, true); ctl.set('d', d); M.kick(); c.onChange(); });
      const M = K.motor(c, host, () => {
        const G = S.g, W = 800; MX.lab(G, W, 470, 'rgba(251,146,60,.18)');
        // the road: 0–30 km, the taxi at the (eased) distance with its meter
        const rx = d => 70 + d / 30 * 670, ry = 78, d = dd.v, fare = F(d, st.m, st.c);
        if (st.scn !== 'taxi') { for (let k = 0; k < 30; k++) { const part = Math.max(0, Math.min(1, d - k)); G.fillStyle = 'rgba(160,175,255,.12)'; G.fillRect(rx(k) + 2, ry - 14, rx(1) - rx(0) - 4, 28); if (part > 0) { G.fillStyle = st.scn === 'phone' ? 'rgba(96,165,250,.85)' : 'rgba(52,211,153,.85)'; G.fillRect(rx(k) + 2, ry - 14, (rx(1) - rx(0) - 4) * part, 28); } }
          for (let k = 0; k <= 30; k += 5) MX.text(G, k + ' ' + U(), rx(k), ry + 40, { a: 'center', s: 11, c: C.muted }); MX.tag(G, `${f2(d, 1)} ${U()} · ${money(fare)}`, rx(d), ry - 18, C.real, W); }
        else {
        G.fillStyle = '#1b2244'; G.fillRect(40, ry - 20, 730, 40); G.strokeStyle = 'rgba(255,255,255,.35)'; G.setLineDash([16, 14]); G.lineWidth = 2; G.beginPath(); G.moveTo(40, ry); G.lineTo(770, ry); G.stroke(); G.setLineDash([]);
        for (let k = 0; k <= 30; k += 5) { G.fillStyle = C.muted; G.fillRect(rx(k) - 1, ry + 20, 2, 7); MX.text(G, k + ' km', rx(k), ry + 40, { a: 'center', s: 11, c: C.muted }); }
        G.fillStyle = C.x; G.globalAlpha = 0.35; G.fillRect(rx(0), ry - 3, rx(d) - rx(0), 6); G.globalAlpha = 1;
        const tx = rx(d); G.save(); G.translate(tx, ry - 4); G.fillStyle = '#facc15'; G.beginPath(); G.roundRect ? G.roundRect(-26, -14, 52, 20, 6) : G.rect(-26, -14, 52, 20); G.fill(); G.fillStyle = '#fde68a'; G.fillRect(-12, -22, 24, 10); G.fillStyle = '#111827'; G.fillRect(-8, -20, 7, 7); G.fillRect(2, -20, 7, 7); G.fillStyle = '#0f172a'; [-16, 16].forEach(x => { G.beginPath(); G.arc(x, 7, 5, 0, 7); G.fill(); }); G.fillStyle = '#111'; MX.text(G, 'TAXI', 0, -1, { a: 'center', s: 9, w: 800, c: '#111' }); G.restore();
        MX.tag(G, `${f2(d, 1)} km · ${money(fare)}`, tx, ry - 26, C.real, W); }
        // the graph
        const yMax = Math.max(20, Math.ceil(Math.max(F(30, st.m, st.c), st.cmp ? F(30, st.m2, st.c2) : 0) / 10) * 10);
        A = MX.axes(G, [70, 150, 680, 280], [0, 30], [0, yMax], { xl: SCN[st.scn].xl, yl: SCN[st.scn].yl, xstep: 5 });
        MX.curve(G, A, x => F(x, st.m, st.c), 0, 30, C.model, 3);
        if (st.cmp) { MX.curve(G, A, x => F(x, st.m2, st.c2), 0, 30, C.real, 3, { dash: [8, 6] }); const b = be(); if (b != null && b > 0 && b <= 30) { const y = F(b, st.m, st.c); MX.point(G, A.X(b), A.Y(y), C.ok, 6, true); MX.tag(G, `${T('break-even', 'التعادل')} at ${f2(b, 2)} ${U()} (${money(y)})`, A.X(b), A.Y(y), C.ok, W); } }
        // intercept and the gradient triangle (run 1 km, rise m)
        MX.point(G, A.X(0), A.Y(st.c), C.y, 5); MX.tag(G, `${T('fee', 'الرسوم')} c = ${money(st.c)}`, A.X(0), A.Y(st.c), C.y, W);
        const d0 = Math.min(d, 29); if (d0 >= 0) { const x0 = A.X(d0), y0 = A.Y(F(d0, st.m, st.c)), x1 = A.X(d0 + 1), y1 = A.Y(F(d0 + 1, st.m, st.c)); G.strokeStyle = C.slope; G.lineWidth = 2; G.beginPath(); G.moveTo(x0, y0); G.lineTo(x1, y0); G.lineTo(x1, y1); G.stroke(); MX.text(G, `+1 ${U()}`, (x0 + x1) / 2, y0 + 14, { a: 'center', s: 11, c: C.slope }); MX.text(G, `+${money(st.m)}`, x1 + 5, (y0 + y1) / 2 + 4, { s: 11, c: C.slope, w: 650 }); }
        G.strokeStyle = C.x; G.setLineDash([4, 4]); G.lineWidth = 1.5; G.beginPath(); G.moveTo(A.X(d), A.Y(0)); G.lineTo(A.X(d), A.Y(fare)); G.lineTo(A.X(0), A.Y(fare)); G.stroke(); G.setLineDash([]);
        MX.point(G, A.X(d), A.Y(fare), C.model, 7, true);
        eqEl.innerHTML = MX.eq(['F', ' = ', [f2(st.m), 'slope'], ' × ', [f2(d, 1), 'x'], ' + ', [f2(st.c), 'y'], ' = ', [money(fare), 'model']]) + `<span class="mx-eq__k"><i style="background:${C.slope}"></i>${T('price per km (gradient)', 'السعر لكل كم (الميل)')} <i style="background:${C.x}"></i>${T('distance', 'المسافة')} <i style="background:${C.y}"></i>${T('starting fee (intercept)', 'رسوم البدء (المقطع)')}</span>`;
        const b = be(); read.innerHTML = IL(`${st.scn === 'taxi' ? `A **${f2(st.d, 1)} km** trip costs` : `**${f2(st.d, 1)} ${U()}** this month cost`} **${money(F(st.d, st.m, st.c))}**: ${money(st.m)} × ${f2(st.d, 1)} + ${money(st.c)}. Every extra ${st.scn === 'taxi' ? 'km' : st.scn === 'phone' ? 'GB' : 'visit'} adds **${money(st.m)}** (the variable cost); ${money(st.c)} is paid anyway (the fixed cost).` + (st.cmp ? (b == null ? ` The plans have the **same gradient**, so the lines never cross: the one with the lower fee is always cheaper.` : b > 0 ? ` Both plans cost the same at **${f2(b, 2)} ${U()}** (break-even); below that, ${st.c <= st.c2 ? 'plan A' : 'plan B'} is cheaper, above it ${st.m <= st.m2 ? 'plan A' : 'plan B'}.` : ` The lines cross before 0 km, so ${F(1, st.m, st.c) < F(1, st.m2, st.c2) ? 'plan A' : 'plan B'} is cheaper for every trip.`) : ''));
      }).add(dd);
      vis(); M.draw();
      MX.guide(host, [{ k: 'discover', t: 'Why is a taxi fare a **straight line**? Because every kilometre costs **the same**. Drive the taxi and watch the fare grow by equal steps.', act: () => { st.d = 0; dd.set(0, true); ctl.set('d', 0); M.draw(); setTimeout(() => { st.d = 20; dd.set(20); ctl.set('d', 20); M.kick(); }, 60); }, actLabel: T('Drive 20 km', 'قُد ٢٠ كم') },
        { k: 'experiment', t: 'Change **only the fee**, then **only the price per km**. Which one moves the line up, and which one tilts it?' },
        { k: 'observe', t: 'The pink triangle: a run of **1 km** always gives the same rise — the price per km. That rise per unit is the **gradient**.' },
        { k: 'understand', t: 'F = **m**·d + **c**: m is the gradient (rate), c the intercept (the value at 0). Any situation with a fixed part and a constant rate has this shape.' },
        { k: 'apply', t: 'Plan B: $8 fee but only $0.90/km. **Predict** the trip length where both plans cost the same, then switch the plan on and check.', act: () => { st.cmp = true; ctl.set('cmp', true); vis(); M.draw(); c.onChange(); }, actLabel: T('Show plan B', 'اعرض الخطة ب') }]);
      return { destroy() { S.destroy(); }, reset() { Object.assign(st, { scn: 'taxi', c: 3, m: 1.5, d: 8, cmp: false, c2: 8, m2: 0.9 }); ctl.reset(); relabel(); dd.set(8, true); vis(); M.draw(); },
        observe() { const b = be(); return { text: `Fee ${money(st.c)}, ${money(st.m)}/km: a ${f2(st.d, 1)} km trip costs **${money(F(st.d, st.m, st.c))}**.` + (st.cmp && b != null && b > 0 ? ` Break-even at **${f2(b, 2)} km**.` : ''), predOk: p => p === 1 }; },
        _state: () => Object.assign({ fare: F(st.d, st.m, st.c), breakEven: be() }, st) };
    }
  };

  /* ================================================================ 2 · projectile — quadratics */
  const G0 = 9.81;
  const proj = (v, deg, h0, g = G0) => { const th = deg * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th); const a = -g / (2 * v * v * cs * cs), b = Math.tan(th), c0 = h0, disc = b * b - 4 * a * c0;
    const xr = (-b - Math.sqrt(disc)) / (2 * a), xv = -b / (2 * a), yv = c0 - b * b / (4 * a), tf = xr / (v * cs); return { th, a, b, c: c0, disc, xr, xv, yv, tf, vx: v * cs, vy: v * sn, y: x => a * x * x + b * x + c0 }; };
  D['projectile-arc'] = { wide: true,
    intro: 'Throw a ball and its path is a **parabola**. In the ideal model (no air resistance) its height y after travelling x metres sideways is a **quadratic**:\n\n**y = c + b·x + a·x²**, where c is the launch height, b = tan(angle) and a = −g ÷ (2v²cos²(angle)).\n\nLaunch it, then read the **vertex** (the highest point), the **root** (where it lands) and the **axis of symmetry** straight from the picture.',
    predict: { q: 'Thrown from the ground at the same speed, which angle sends the ball **furthest**?', options: ['30°', '45°', '60°', '80°'] },
    explore: '- Launch at **45°**, then at **30°** and **60°**. Which two land at the same place? (Switch on the comparison.)\n- Raise the **launch height**: the parabola is no longer symmetric about the landing points — why?\n- Watch the **vertex**: at the top the ball is not stopped; only its vertical speed is zero.',
    explain: 'With no air resistance the sideways speed v·cos θ never changes, while gravity steadily reduces the upward speed. Eliminating time gives **y = h₀ + x·tan θ − g·x² ÷ (2v²cos²θ)**: a quadratic with a **negative** x² coefficient, so it opens **downwards**.\n\nThe **vertex** is at x = −b ÷ 2a = v²·sin θ·cos θ ÷ g, height h₀ + v²sin²θ ÷ 2g. It lands at the positive **root**. The **discriminant** b² − 4ac is always positive here (a < 0, c ≥ 0), so the ball always reaches the ground. From the ground, the range is **v²·sin 2θ ÷ g**: largest at 45°, and equal for complementary angles (30° and 60°).',
    apply: [q('x-pj1', 'In y = c + bx + ax² for a thrown ball, a is negative because…', ['the ball is heavy', 'gravity pulls down, so the curve opens downwards', 'the angle is less than 90°', 'the ball slows sideways'], 1, 'The −g term makes the x² coefficient negative.'),
      q('x-pj2', 'From the ground, 30° and 60° at the same speed…', ['land at the same distance', '60° always goes twice as far', '30° goes higher', 'neither leaves the ground'], 0, 'Range = v²sin2θ/g and sin 60° = sin 120°.'),
      q('x-pj3', 'At the vertex of the path, the ball’s vertical speed is…', ['maximum', 'zero', 'equal to g', 'negative'], 1, 'It stops rising and starts falling; its sideways speed is unchanged.')],
    summary: ['Ideal projectile paths are parabolas: y = c + bx + ax² with a < 0.', 'Vertex = highest point, at x = −b/2a; positive root = landing point.', 'From the ground the range v²sin2θ/g is greatest at 45°.'],
    connect: [{ label: 'Quadratic lab', href: '#/exp/quad-lab' }, { label: 'Quadratic functions chapter', href: '#/chapter/m-quadratics' }],
    simplified: 'No air resistance, no spin, flat ground, g = 9.81 m/s². A real ball lands shorter and its path is not exactly a parabola.',
    build(host, c) {
      const S = K.stage(host, 800, 440, 'mx-stage'); const ST0 = { v: 14, deg: 50, h0: 0, cmp: false, g: 9.81, inp: 'polar', vx: 9, vy: 10.7, chal: false, pred: 15, tgt: 18 }; const st = Object.assign({}, ST0); let tt = 0, flying = false, first = true, launched = false, tries = 0;
      // v49: the throw can be set by speed and angle or by its horizontal and vertical velocity; gravity of Earth, Moon or Mars; a landing-prediction challenge
      const E = () => (st.inp === 'comp' ? { v: Math.hypot(st.vx, st.vy), deg: Math.atan2(st.vy, st.vx) * 180 / Math.PI } : { v: st.v, deg: st.deg }), PJ = (dg) => { const e = E(); return proj(e.v, dg == null ? e.deg : dg, st.h0, st.g); };
      const newT = () => { const P = PJ(); let t; do { t = Math.round((4 + Math.random() * Math.max(8, P.xr * 1.6)) * 2) / 2; } while (Math.abs(t - P.xr) < 2); st.tgt = t; }; const sc = K.spring(1, 4); // the scale eases between throws; the first frame uses the real one
      const eqEl = panel(host, 'mx-eqbar');
      const ctl = K.controls(host, [{ k: 'range', id: 'v', label: T('Launch speed v', 'سرعة الإطلاق'), min: 5, max: 30, step: 0.5, val: 14, d: 1, unit: ' m/s' }, { k: 'range', id: 'deg', label: T('Angle θ', 'الزاوية'), min: 10, max: 80, step: 1, val: 50, unit: '°' }, { k: 'range', id: 'h0', label: T('Launch height c', 'ارتفاع الإطلاق'), min: 0, max: 20, step: 0.5, val: 0, d: 1, unit: ' m' },
        { k: 'range', id: 'vx', label: T('Horizontal velocity vₓ', 'السرعة الأفقية'), min: 1, max: 25, step: 0.5, val: 9, d: 1, unit: ' m/s' }, { k: 'range', id: 'vy', label: T('Vertical velocity v_y', 'السرعة الرأسية'), min: 0.5, max: 25, step: 0.5, val: 10.7, d: 1, unit: ' m/s' }, { k: 'range', id: 'pred', label: T('Your landing prediction', 'توقعك لمكان الهبوط'), min: 0, max: 120, step: 0.5, val: 15, d: 1, unit: ' m' },
        { k: 'chips', id: 'inp', label: T('Set the throw by', 'حدد الرمية بـ'), opts: [['polar', T('speed and angle', 'السرعة والزاوية')], ['comp', T('vₓ and v_y', 'المركبتين')]], val: 'polar' }, { k: 'chips', id: 'g', label: T('Gravity', 'الجاذبية'), opts: [[9.81, T('Earth 9.81', 'الأرض 9.81')], [1.62, T('Moon 1.62', 'القمر 1.62')], [3.71, T('Mars 3.71', 'المريخ 3.71')]], val: 9.81 },
        { k: 'row' }, { k: 'btn', id: 'go', label: T('Launch', 'أطلق'), accent: true }, { k: 'toggle', id: 'cmp', label: T('Compare 90° − θ', 'قارن ٩٠° − θ'), val: false }, { k: 'toggle', id: 'chal', label: T('Landing challenge', 'تحدي الهبوط'), val: false }, { k: 'btn', id: 'newt', label: T('New target', 'هدف جديد') }, { k: 'end' }], (id, v) => { if (id === 'go') { tt = 0; flying = true; launched = true; if (st.chal) tries++; M.play(); return; } if (id === 'newt') { newT(); tries = 0; launched = false; tt = 0; M.draw(); c.onChange(); return; } st[id] = v; if (id === 'chal' && v) { newT(); tries = 0; } if (id === 'inp' || id === 'chal') vis(); tt = 0; flying = false; launched = false; M.kick(); c.onChange(); });
      const vis = () => { const show = { v: st.inp === 'polar', deg: st.inp === 'polar', vx: st.inp === 'comp', vy: st.inp === 'comp', pred: st.chal }; Object.keys(show).forEach(k => { ctl.box.querySelector(`[data-k="${k}"]`).closest('.kx-range').hidden = !show[k]; }); ctl.box.querySelector('[data-kb="newt"]').hidden = !st.chal; };
      const read = panel(host, 'kx-read'); read.setAttribute('aria-live', 'polite');
      const M = K.motor(c, host, (dt, sim) => {
        const P = PJ(), e = E(), G = S.g, W = 800; if (sim && flying) { tt += dt; if (tt >= P.tf) { tt = P.tf; flying = false; M.pause(); } }
        MX.lab(G, W, 440, 'rgba(96,165,250,.16)');
        // scale: equal units on both axes, eased when the throw changes size
        const P2 = st.cmp ? PJ(90 - e.deg) : null, need = Math.max(P.xr, P2 ? P2.xr : 0, st.chal ? Math.max(st.tgt, st.pred) : 0) * 1.12, needY = Math.max(P.yv, P2 ? P2.yv : 0) * 1.25;
        const bw = 690, bh = 330, scale = Math.min(bw / Math.max(10, need), bh / Math.max(5, needY)); sc.set(scale, first); first = false; const s = sc.v || scale;
        const A = MX.axes(G, [70, 40, bw, bh], [0, bw / s], [0, bh / s], { xl: T('horizontal distance x (m)', 'المسافة الأفقية (م)'), yl: T('height y (m)', 'الارتفاع (م)') });
        G.fillStyle = 'rgba(52,211,153,.12)'; G.fillRect(70, A.Y(0), bw, 440 - A.Y(0)); // ground
        if (st.h0 > 0) { G.fillStyle = '#3b3f6b'; G.fillRect(A.X(0) - 14, A.Y(st.h0), 14, A.Y(0) - A.Y(st.h0)); }
        if (P2) { MX.curve(G, A, P2.y, 0, P2.xr, C.real, 2.5, { dash: [7, 6] }); MX.tag(G, `${f2(90 - e.deg, 1)}°: ${f2(P2.xr, 1)} m`, A.X(P2.xv), A.Y(P2.yv), C.real, W); }
        G.strokeStyle = 'rgba(167,139,250,.55)'; G.setLineDash([5, 6]); G.lineWidth = 1.5; G.beginPath(); G.moveTo(A.X(P.xv), A.Y(0)); G.lineTo(A.X(P.xv), A.Y(P.yv)); G.stroke(); G.setLineDash([]);
        MX.curve(G, A, P.y, 0, P.xr, C.model, 2, { alpha: 0.35 });
        const xNow = flying || tt > 0 ? Math.min(P.xr, P.vx * tt) : P.xr; MX.curve(G, A, P.y, 0, P.xr, C.model, 3.5, { to: xNow });
        MX.point(G, A.X(P.xv), A.Y(P.yv), C.y, 6, true); MX.tag(G, `${T('vertex', 'الرأس')} (${f2(P.xv, 1)}, ${f2(P.yv, 1)}) m`, A.X(P.xv), A.Y(P.yv), C.y, W);
        MX.point(G, A.X(P.xr), A.Y(0), C.x, 6, true); MX.tag(G, `${T('lands', 'يهبط')} x = ${f2(P.xr, 1)} m`, A.X(P.xr), A.Y(0) - 4, C.x, W);
        const landed = launched && !flying && tt >= P.tf - 1e-9, hit = landed && Math.abs(P.xr - st.tgt) <= 0.75;
        if (st.chal) { const bxT = A.X(st.tgt), by0 = A.Y(0); G.strokeStyle = hit ? C.ok : '#fb923c'; G.lineWidth = 3; G.beginPath(); G.moveTo(bxT - 14, by0 - 18); G.lineTo(bxT - 10, by0); G.lineTo(bxT + 10, by0); G.lineTo(bxT + 14, by0 - 18); G.stroke(); MX.tag(G, `${T('target', 'الهدف')} ${f2(st.tgt, 1)} m`, bxT, by0 - 62, hit ? C.ok : C.real, W);
          const px = A.X(st.pred); G.strokeStyle = C.y; G.lineWidth = 2; G.setLineDash([4, 4]); G.beginPath(); G.moveTo(px, by0); G.lineTo(px, by0 - 46); G.stroke(); G.setLineDash([]); G.fillStyle = C.y; G.beginPath(); G.moveTo(px, by0 - 46); G.lineTo(px + 16, by0 - 40); G.lineTo(px, by0 - 34); G.fill(); MX.text(G, T('your prediction', 'توقعك'), px + 4, by0 - 52, { s: 11, c: C.y, w: 650 }); }
        // the ball, with its velocity (sideways part constant, upward part shrinking)
        const tb = flying || tt > 0 ? tt : 0, bx = P.vx * tb, by = P.y(bx), vy = P.vy - st.g * tb;
        if (flying || tt > 0) { MX.arrow(G, A.X(bx), A.Y(by), A.X(bx) + P.vx * 2.2, A.Y(by), C.x, 2); MX.arrow(G, A.X(bx), A.Y(by), A.X(bx), A.Y(by) - vy * 2.2, C.slope, 2); }
        G.save(); G.fillStyle = '#fb923c'; G.shadowColor = 'rgba(251,146,60,.7)'; G.shadowBlur = 14; G.beginPath(); G.arc(A.X(bx), A.Y(by), 8, 0, 7); G.fill(); G.restore();
        eqEl.innerHTML = MX.eq(['y = ', [f2(P.c, 2), 'y'], ' + ', [f2(P.b, 3), 'slope'], 'x − ', [f2(-P.a, 4), 'model'], 'x²']) + `<span class="mx-eq__k">a = −g ÷ (2v²cos²θ) · ${T('discriminant', 'المميز')} b² − 4ac = ${f2(P.disc, 3)} &gt; 0</span>`;
        read.innerHTML = IL(`Highest point **${f2(P.yv, 2)} m** at x = ${f2(P.xv, 2)} m (vertex, −b ÷ 2a); lands at **x = ${f2(P.xr, 2)} m** after **${f2(P.tf, 2)} s**.` + (flying || tt > 0 ? ` Now: x = ${f2(bx, 1)} m, y = ${f2(by, 1)} m, upward speed ${f2(vy, 1)} m/s.` : '') + (st.h0 === 0 ? ` From the ground, range = v²·sin 2θ ÷ g = ${f2(e.v * e.v * Math.sin(2 * P.th) / st.g, 2)} m.` : '') + (st.g !== 9.81 ? ` With g = ${st.g} m/s² the same throw goes ${f2(9.81 / st.g, 2)}× as far as on Earth (from the ground).` : '') + (st.chal ? (landed ? ` **Landing challenge**: you predicted ${f2(st.pred, 1)} m; it landed at ${f2(P.xr, 2)} m — ${f2(Math.abs(P.xr - st.pred), 2)} m off. ${hit ? `**Target hit** in ${tries} ${tries === 1 ? 'try' : 'tries'}!` : `The target is at ${f2(st.tgt, 1)} m: ${P.xr < st.tgt ? 'too short' : 'too long'} by ${f2(Math.abs(P.xr - st.tgt), 2)} m.`}` : ` **Landing challenge**: hit the basket at **${f2(st.tgt, 1)} m**. Set the throw, **predict** where it lands, then launch.`) : ''));
      }).add(sc);
      M.draw();
      MX.guide(host, [{ k: 'discover', t: 'Every thrown ball follows a curve. Launch it and look at the shape: it is the graph of a **quadratic**.', act: () => { tt = 0; flying = true; M.play(); }, actLabel: T('Launch', 'أطلق') },
        { k: 'experiment', t: 'Try 30°, 45° and 60° at the same speed. **Predict** first: which goes furthest?' },
        { k: 'observe', t: 'The yellow **vertex** sits on the dashed **axis of symmetry**; the blue **root** is where y = 0. Raise the launch height and watch the landing root move right.' },
        { k: 'understand', t: 'The x² coefficient −g ÷ (2v²cos²θ) is negative: the parabola opens downwards. Faster throws make it **wider** (a closer to 0).' },
        { k: 'apply', t: 'Show the **complementary angle**: from the ground, θ and 90° − θ land in the same place. Then try the **landing challenge**: predict, launch, adjust.', act: () => { st.cmp = true; ctl.set('cmp', true); M.draw(); }, actLabel: T('Compare angles', 'قارن الزوايا') }]);
      vis();
      return { play() { tt = 0; flying = true; M.play(); }, pause() { flying = false; M.pause(); }, running: () => flying, destroy() { S.destroy(); },
        reset() { Object.assign(st, ST0); ctl.reset(); tt = 0; flying = false; launched = false; tries = 0; vis(); M.pause(); },
        observe() { const P = PJ(), e = E(); return { text: `At **${f2(e.deg, 1)}°** and ${f2(e.v, 1)} m/s the ball peaks at ${f2(P.yv, 2)} m and lands at **${f2(P.xr, 2)} m**.`, predOk: p => p === 1 }; },
        _state: () => { const P = PJ(); return Object.assign({}, st, P, { eff: E(), landed: launched && !flying && tt >= P.tf - 1e-9, hit: launched && !flying && tt >= P.tf - 1e-9 && Math.abs(P.xr - st.tgt) <= 0.75, tries }); }, _land: () => { const P = PJ(); launched = true; flying = false; tt = P.tf; if (st.chal) tries++; M.draw(); } };
    }
  };

  /* ================================================================ 3 · Ferris wheel — trigonometry */
  D['ferris-wheel'] = { wide: true,
    intro: 'A Ferris wheel turns at a steady speed. Follow one cabin: it rises, peaks, falls and repeats. Plot its **height against time** and you get a **cosine wave** — because the cabin is a point moving round a **circle**.\n\n**h = H − r·cos(2πt ÷ T)**, starting at the bottom: H is the hub height, r the radius, T the time for one turn.',
    predict: { q: 'The wheel turns **twice as fast**. The height-against-time graph…', options: ['gets twice as tall', 'repeats twice as often — the period halves', 'moves up', 'does not change'] },
    explore: '- Watch one full turn. Read the **highest** and **lowest** heights from the graph and compare them with H + r and H − r.\n- Make the wheel **bigger**: which feature of the wave changes? Raise the **hub**: which changes now?\n- Change the **time per turn** and watch the waves squeeze or stretch.',
    explain: 'The cabin is at angle θ = 2πt ÷ T round the hub (measured from the bottom). Its height above the hub is −r·cos θ, so above the ground **h = H − r·cos θ**.\n\nThat is a cosine wave with **amplitude r** (half the distance from lowest to highest), **midline H** (the hub height) and **period T** (one revolution). A bigger wheel makes the wave taller; a higher hub lifts the whole wave; a faster wheel squeezes it in time. The same three numbers describe tides, sound, alternating current and the seasons.',
    apply: [q('x-fw1', 'A wheel with r = 20 m and hub 23 m high: the lowest cabin height is…', ['0 m', '3 m', '20 m', '43 m'], 1, 'H − r = 23 − 20 = 3 m.'),
      q('x-fw2', 'In h = H − r cos(2πt/T), the amplitude of the wave is…', ['H', 'r', 'T', '2π'], 1, 'The height swings r above and below the midline H.'),
      q('x-fw3', 'One turn takes 60 s. After 15 s a cabin that started at the bottom is…', ['at the top', 'level with the hub, rising', 'back at the bottom', 'level with the hub, falling'], 1, 'A quarter turn: θ = 90°, cos 90° = 0, so h = H, and it is still rising.')],
    summary: ['Steady circular motion seen from the side is a sine/cosine wave.', 'Amplitude = radius, midline = hub height, period = time per turn.', 'h = H − r cos(2πt/T) for a cabin that starts at the bottom.'],
    connect: [{ label: 'Unit circle', href: '#/exp/unit-circle' }, { label: 'Trigonometry chapter', href: '#/chapter/m-trig' }],
    simplified: 'The wheel turns at a constant speed and the cabin is treated as a point on the rim.',
    build(host, c) {
      const ST0 = { r: 20, clr: 3, T: 60, p0: 0, v3: false }; const st = Object.assign({}, ST0); let t = 0; const rs = K.spring(20, 6); let W3 = null; // v49: starting position and an optional 3D wheel
      const S = K.stage(host, 800, 420, 'mx-stage');
      const eqEl = panel(host, 'mx-eqbar');
      const ctl = K.controls(host, [{ k: 'range', id: 'r', label: T('Radius r', 'نصف القطر r'), min: 5, max: 40, step: 1, val: 20, unit: ' m' }, { k: 'range', id: 'clr', label: T('Clearance at the bottom', 'الخلوص عند الأسفل'), min: 1, max: 10, step: 0.5, val: 3, d: 1, unit: ' m' }, { k: 'range', id: 'T', label: T('Time per turn T', 'زمن الدورة T'), min: 20, max: 120, step: 5, val: 60, unit: ' s' },
        { k: 'row' }, { k: 'btn', id: 'play', label: T('Turn / stop', 'دوّر / أوقف'), accent: true }, { k: 'btn', id: 'zero', label: T('Back to t = 0', 'إلى t = ٠') }, { k: 'end' },
        { k: 'range', id: 't', label: T('Time t', 'الزمن t'), min: 0, max: 240, step: 1, val: 0, unit: ' s' }, { k: 'chips', id: 'p0', label: T('Cabin starts', 'تبدأ المقصورة'), opts: [[0, T('at the bottom', 'في الأسفل')], [90, T('level with the hub, rising', 'بمستوى المحور، صاعدة')], [180, T('at the top', 'في الأعلى')], [270, T('level, falling', 'بمستوى المحور، هابطة')]], val: 0 }, { k: 'row' }, { k: 'toggle', id: 'v3', label: T('3D wheel', 'عجلة ثلاثية الأبعاد'), val: false }, { k: 'end' }], (id, v) => {
        if (id === 'v3') { st.v3 = v; if (v) open3(); else close3(); return; }
        if (id === 'play') { if (M.playing()) M.pause(); else M.play(); return; } if (id === 'zero') { t = 0; ctl.set('t', 0); M.draw(); c.onChange(); return; }
        if (id === 't') { t = v; M.draw(); c.onChange(); return; } st[id] = v; if (id === 'r') rs.set(v); if (id === 'r' || id === 'clr') build3(); M.kick(); c.onChange(); });
      const read = panel(host, 'kx-read'); read.setAttribute('aria-live', 'polite');
      const H = () => st.r + st.clr, ph = () => st.p0 * Math.PI / 180, h = (tt, r = st.r) => (r + st.clr) - r * Math.cos(2 * Math.PI * tt / st.T + ph());
      /* the 3D wheel (three.js), built only when switched on; it turns with the same t as the 2D model */
      function open3() { if (W3) return; const view = document.createElement('div'); view.className = 'mx3-stage'; view.style.minHeight = '340px'; view.innerHTML = `<p class="ls-loading" role="status">${T('Building the 3D wheel…', 'نبني العجلة…')}</p>`; S.wrap.before(view); W3 = { view, S: null, dead: false };
        const me = W3; LS.scene3d(view, { bg: 0x0b1026, cam: [4.2, 3.4, 6.2], target: [0, 2.7, 0], minDist: 3, maxDist: 40, label: T('Ferris wheel in 3D', 'عجلة دوارة ثلاثية'), height: w => Math.max(320, Math.round(w * 0.46)) }).then(s3 => { if (me.dead) { s3.destroy(); return; } me.S = s3; view.querySelector('.ls-loading')?.remove(); const TH = s3.THREE;
          const ground = new TH.Mesh(new TH.CircleGeometry(14, 48), new TH.MeshStandardMaterial({ color: 0x14352a, roughness: 1 })); ground.rotation.x = -Math.PI / 2; s3.scene.add(ground);
          me.wheel = new TH.Group(); me.frame = new TH.Group(); s3.scene.add(me.frame); s3.scene.add(me.wheel); me.cabins = []; me.TH = TH; me.mat = { steel: new TH.MeshStandardMaterial({ color: 0xc7d2fe, metalness: 0.4, roughness: 0.45 }), cab: new TH.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 }), ours: new TH.MeshStandardMaterial({ color: 0xfb923c, emissive: 0x7c2d12, roughness: 0.4 }) };
          me.hline = new TH.Line(new TH.BufferGeometry().setFromPoints([new TH.Vector3(), new TH.Vector3()]), new TH.LineBasicMaterial({ color: 0xfbbf24 })); s3.scene.add(me.hline); build3(); sync3(); }).catch(() => { view.innerHTML = `<p class="kx-read">${T('3D is not available on this device; the side view below shows the same wheel.', 'الأبعاد الثلاثية غير متاحة.')}</p>`; }); }
      function close3() { if (!W3) return; W3.dead = true; if (W3.S) W3.S.destroy(); W3.view.remove(); W3 = null; }
      function build3() { const me = W3; if (!me || !me.S) return; const TH = me.TH, k = 0.12, R = st.r * k, Hh = H() * k; [me.wheel, me.frame].forEach(g => { g.children.slice().forEach(o => { g.remove(o); if (o.geometry) o.geometry.dispose(); }); }); me.cabins = [];
        me.wheel.position.set(0, Hh, 0); [-0.35, 0.35].forEach(z => { const ring = new TH.Mesh(new TH.TorusGeometry(R, 0.05, 8, 72), me.mat.steel); ring.position.z = z; me.wheel.add(ring); });
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; [-0.35, 0.35].forEach(z => { const sp = new TH.Mesh(new TH.CylinderGeometry(0.02, 0.02, R, 6), me.mat.steel); sp.position.set(Math.sin(a) * R / 2, -Math.cos(a) * R / 2, z); sp.rotation.z = a; me.wheel.add(sp); });
          const cab = new TH.Mesh(new TH.BoxGeometry(0.42, 0.36, 0.5), i ? me.mat.cab : me.mat.ours); me.frame.add(cab); me.cabins.push([cab, a]); }
        const hub = new TH.Mesh(new TH.CylinderGeometry(0.16, 0.16, 1, 16), me.mat.steel); hub.rotation.x = Math.PI / 2; hub.position.set(0, Hh, 0); me.frame.add(hub);
        [-0.55, 0.55].forEach(z => [-1, 1].forEach(sx => { const L = Math.hypot(R * 0.55, Hh), leg = new TH.Mesh(new TH.CylinderGeometry(0.05, 0.07, L, 8), me.mat.steel); leg.position.set(sx * R * 0.275, Hh / 2, z); leg.rotation.z = sx * Math.atan2(R * 0.55, Hh); me.frame.add(leg); })); me.k = k; }
      function sync3() { const me = W3; if (!me || !me.S || !me.cabins.length) return; const k = me.k, R = st.r * k, Hh = H() * k, th = 2 * Math.PI * t / st.T + ph(); me.wheel.rotation.z = th;
        me.cabins.forEach(([cab, a]) => { const q = th + a; cab.position.set(Math.sin(q) * R, Hh - Math.cos(q) * R - 0.22, 0); });
        const ours = me.cabins[0][0].position; me.hline.geometry.setFromPoints([new me.TH.Vector3(ours.x, 0, 0.3), new me.TH.Vector3(ours.x, ours.y, 0.3)]); me.S.render(); }
      const M = K.motor(c, host, (dt, sim) => {
        if (sim) { t = (t + dt * 6) % (st.T * 4); ctl.set('t', Math.round(t) > 240 ? 240 : Math.round(t)); } // 6× real time
        const G = S.g, W = 800, r = rs.v, Hh = r + st.clr; MX.lab(G, W, 420, 'rgba(244,114,182,.14)');
        // the wheel: scale so the tallest wheel fits; same metres-per-pixel as the graph's height axis
        const hMax = 55, gy = 380, pxm = 330 / hMax, cx = 165, cy = gy - Hh * pxm, R = r * pxm, th = 2 * Math.PI * t / st.T;
        G.fillStyle = 'rgba(52,211,153,.12)'; G.fillRect(0, gy, 330, 40); G.strokeStyle = 'rgba(200,210,255,.35)'; G.lineWidth = 3; G.beginPath(); G.moveTo(cx - R * 0.55, gy); G.lineTo(cx, cy); G.lineTo(cx + R * 0.55, gy); G.stroke();
        G.strokeStyle = 'rgba(200,210,255,.5)'; G.lineWidth = 2; G.beginPath(); G.arc(cx, cy, R, 0, 7); G.stroke();
        for (let k = 0; k < 12; k++) { const a = th + ph() + k * Math.PI / 6; const x = cx + R * Math.sin(a), y = cy + R * Math.cos(a); G.strokeStyle = 'rgba(200,210,255,.18)'; G.lineWidth = 1; G.beginPath(); G.moveTo(cx, cy); G.lineTo(x, y); G.stroke(); if (k) { G.fillStyle = 'rgba(200,210,255,.45)'; G.fillRect(x - 5, y - 2, 10, 9); } }
        // our cabin (k = 0) starts at the bottom: position (cx + R sin θ, cy + R cos θ) on screen = height H − r cos θ
        const px = cx + R * Math.sin(th + ph()), py = cy + R * Math.cos(th + ph()), hh = h(t, r); sync3();
        G.strokeStyle = C.slope; G.lineWidth = 2.5; G.beginPath(); G.moveTo(cx, cy); G.lineTo(px, py); G.stroke();
        { const tq = (((th + ph()) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); if (tq > 0.02) { G.strokeStyle = C.y; G.lineWidth = 2; G.beginPath(); G.arc(cx, cy, Math.min(26, R * 0.45), Math.PI / 2 - tq, Math.PI / 2); G.stroke(); MX.text(G, `${f2(tq * 180 / Math.PI, 0)}°`, cx + 6, cy + Math.min(26, R * 0.45) + 14, { s: 11, c: C.y, w: 650 }); } } // v49: the angle turned, measured from the bottom
        G.save(); G.fillStyle = C.real; G.shadowColor = C.real; G.shadowBlur = 12; G.fillRect(px - 8, py - 3, 16, 13); G.restore();
        G.strokeStyle = C.y; G.setLineDash([4, 4]); G.lineWidth = 1.5; G.beginPath(); G.moveTo(px, py); G.lineTo(345, py); G.stroke(); G.setLineDash([]);
        G.strokeStyle = C.y; G.lineWidth = 3; G.beginPath(); G.moveTo(32, gy); G.lineTo(32, py); G.stroke(); MX.text(G, `${f2(hh, 1)} m`, 38, (gy + py) / 2, { s: 12, w: 650, c: C.y });
        MX.point(G, cx, cy, '#c7d2fe', 4); MX.text(G, `${T('hub', 'المحور')} H = ${f2(Hh, 1)} m`, cx + 8, cy - 8, { s: 11, c: C.muted });
        // the graph: h against t, drawn up to the current time
        const A = MX.axes(G, [370, 50, 400, 330], [0, Math.max(st.T * 2, 1)], [0, hMax], { xl: T('time t (s)', 'الزمن (ث)'), yl: T('height h (m)', 'الارتفاع (م)'), ystep: 10 });
        G.strokeStyle = 'rgba(167,139,250,.6)'; G.setLineDash([6, 5]); G.lineWidth = 1.5; G.beginPath(); G.moveTo(A.X(0), A.Y(Hh)); G.lineTo(A.X(st.T * 2), A.Y(Hh)); G.stroke(); G.setLineDash([]); MX.text(G, T('midline H', 'خط الوسط'), A.X(st.T * 2) - 4, A.Y(Hh) - 6, { a: 'right', s: 11, c: C.model });
        MX.curve(G, A, x => h(x, r), 0, st.T * 2, C.y, 2, { alpha: 0.25 });
        const tg = t % (st.T * 2); MX.curve(G, A, x => h(x, r), 0, st.T * 2, C.y, 3.5, { to: tg });
        MX.point(G, A.X(tg), A.Y(hh), C.real, 6, true);
        G.strokeStyle = C.slope; G.lineWidth = 1.5; const xa = A.X(st.T * 0.5); G.beginPath(); G.moveTo(xa + 10, A.Y(Hh)); G.lineTo(xa + 10, A.Y(Hh + r)); G.stroke(); MX.text(G, `r = ${f2(r, 0)}`, xa + 14, A.Y(Hh + r / 2), { s: 11, c: C.slope, w: 650 });
        G.strokeStyle = C.x; G.beginPath(); G.moveTo(A.X(0), A.Y(1)); G.lineTo(A.X(st.T), A.Y(1)); G.stroke(); MX.text(G, `${T('period', 'الدورة')} T = ${st.T} s`, A.X(st.T / 2), A.Y(1) - 6, { a: 'center', s: 11, c: C.x, w: 650 });
        eqEl.innerHTML = MX.eq(['h = ', [f2(Hh, 1), 'model'], ' − ', [f2(r, 0), 'slope'], '·cos(2π·', [f2(t, 0), 'x'], ' ÷ ', [st.T, 'x'], st.p0 ? ` + ${st.p0}°` : '', ') = ', [f2(hh, 2) + ' m', 'y']]);
        const deg = (((th + ph()) * 180 / Math.PI) % 360 + 360) % 360;
        read.innerHTML = IL(`t = **${f2(t, 0)} s**: the cabin has turned **${f2(deg, 0)}°** and is **${f2(hh, 2)} m** up. Lowest ${f2(Hh - r, 1)} m, highest ${f2(Hh + r, 1)} m, one turn every ${st.T} s.`);
      }).add(rs);
      M.draw();
      MX.guide(host, [{ k: 'discover', t: 'A wheel turns at a steady speed. What does the **height of one cabin** look like over time?', act: () => { if (!M.playing()) M.play(); }, actLabel: T('Turn the wheel', 'دوّر العجلة') },
        { k: 'experiment', t: 'Change the **radius**, then the **clearance**, then the **time per turn**. Which part of the wave does each one change?' },
        { k: 'observe', t: 'Radius → how far the wave swings (**amplitude**). Hub height → where it is centred (**midline**). Time per turn → how long one wave lasts (**period**).' },
        { k: 'understand', t: 'Height = hub − r·cos(angle): the cabin is a point on a circle, and its vertical position is a **cosine** of its angle. That is why every steady rotation makes a wave.' },
        { k: 'apply', t: 'A wheel with r = 20 m, 3 m clearance, one turn per minute: **when** is the cabin first 23 m up? (Hint: level with the hub.) Then check with the time slider.', act: () => { t = 15; ctl.set('t', 15); M.draw(); }, actLabel: T('Check at t = 15 s', 'تحقق عند ١٥ ث') }]);
      return { play() { M.play(); }, pause() { M.pause(); }, running: () => M.playing(), destroy() { close3(); S.destroy(); }, reset() { Object.assign(st, ST0); ctl.reset(); close3(); rs.set(20, true); t = 0; M.pause(); },
        observe() { return { text: `r = ${st.r} m, hub ${f2(H(), 1)} m, ${st.T} s per turn: heights from **${f2(H() - st.r, 1)}** to **${f2(H() + st.r, 1)} m**; at t = ${f2(t, 0)} s the cabin is ${f2(h(t), 2)} m up.`, predOk: p => p === 1 }; },
        _state: () => ({ r: st.r, clearance: st.clr, period: st.T, p0: st.p0, t, H: H(), h: h(t), v3: !!(W3 && W3.S), cabin3: W3 && W3.S && W3.cabins.length ? [W3.cabins[0][0].position.x / W3.k, (W3.cabins[0][0].position.y + 0.22) / W3.k] : null }) };
    }
  };

  /* ================================================================ 4 · growth lab — exponential change */
  const growth = (P0, r, k, t) => (k === 'cont' ? P0 * Math.exp(r * t) : P0 * Math.pow(1 + r / k, k * t));
  const dbl = (r, k) => (k === 'cont' ? Math.LN2 / r : Math.LN2 / (k * Math.log(1 + r / k)));
  D['growth-lab'] = { wide: true,
    intro: 'Money in a savings account, a population of bacteria, a rumour spreading: when growth is **proportional to the amount already there**, it is **exponential**.\n\nCompare **simple** interest (the same amount added every year — a straight line) with **compound** interest (a percentage of the growing total — a curve that keeps steepening). Watch the **doubling time**, and the **slope** of the curve: it is always r × the amount.',
    predict: { q: '$1000 at 7 % a year, compounded yearly. Roughly how long until it **doubles**?', options: ['about 5 years', 'about 10 years', 'about 14 years', 'about 20 years'] },
    explore: '- Read the doubling time, then the time to quadruple. What do you notice?\n- Switch compounding from **yearly** to **monthly** to **continuous**: how much difference does it make?\n- Switch on **simple interest**: when does the gap between the two become large?',
    explain: 'Compound growth multiplies by the same factor each period: **A = P₀(1 + r ÷ k)^(k·t)** for k compoundings a year, and **A = P₀·e^(r·t)** for continuous compounding. Simple interest adds the same amount: **A = P₀(1 + r·t)** — a straight line.\n\nBecause the factor is the same every period, the time to **double** is always the same: **ln 2 ÷ (k·ln(1 + r ÷ k))** (≈ 72 ÷ the percentage, the "rule of 72"). Four times takes two doubling times. In the continuous model the rate of growth is **dA/dt = r·A** — the steeper slope at larger amounts is this differential equation.',
    apply: [q('x-gw1', 'Something doubles every 10 years. After 30 years it is…', ['3 times as big', '6 times as big', '8 times as big', '30 times as big'], 2, 'Three doublings: 2 × 2 × 2 = 8.'),
      q('x-gw2', 'Simple interest on a graph of amount against time is…', ['a straight line', 'an exponential curve', 'a parabola', 'a horizontal line'], 0, 'The same amount is added each year: constant rate.'),
      q('x-gw3', 'For continuous growth dA/dt = rA. Where is the graph steepest?', ['at the start', 'where A is largest', 'it is equally steep everywhere', 'where A is smallest'], 1, 'The slope is proportional to A itself.')],
    summary: ['Exponential growth multiplies by the same factor each period.', 'Doubling time is constant: ≈ 72 ÷ (rate in %).', 'Continuous growth obeys dA/dt = rA: the bigger it is, the faster it grows.'],
    connect: [{ label: 'Differential equations chapter', href: '#/chapter/m-odes' }, { label: 'Function playground', href: '#/exp/fn-play' }],
    simplified: 'A constant rate, no withdrawals, taxes or inflation; populations eventually run out of room, so exponential growth never lasts for ever.',
    build(host, c) {
      const S = K.stage(host, 800, 430, 'mx-stage'); const st = { P0: 1000, rp: 7, n: 30, k: '1', simple: true, t: 10 }; const tt = K.spring(10, 6);
      const eqEl = panel(host, 'mx-eqbar');
      const ctl = K.controls(host, [{ k: 'range', id: 'P0', label: T('Starting amount P₀', 'المبلغ الأولي'), min: 100, max: 5000, step: 100, val: 1000, unit: ' $' }, { k: 'range', id: 'rp', label: T('Rate r', 'المعدل'), min: 1, max: 20, step: 0.5, val: 7, d: 1, unit: ' %' }, { k: 'range', id: 't', label: T('Year t', 'السنة t'), min: 0, max: 40, step: 0.5, val: 10, d: 1, unit: '' }, { k: 'range', id: 'n', label: T('Years shown', 'السنوات المعروضة'), min: 10, max: 40, step: 5, val: 30, unit: '' },
        { k: 'chips', id: 'k', label: T('Compounding', 'التركيب'), opts: [['1', T('yearly', 'سنوي')], ['12', T('monthly', 'شهري')], ['cont', T('continuous', 'مستمر')]], val: '1' }, { k: 'row' }, { k: 'toggle', id: 'simple', label: T('Show simple interest', 'اعرض الفائدة البسيطة'), val: true }, { k: 'end' }], (id, v) => { st[id] = v; if (id === 't') tt.set(v); M.kick(); c.onChange(); });
      const read = panel(host, 'kx-read'); read.setAttribute('aria-live', 'polite');
      const kk = () => (st.k === 'cont' ? 'cont' : +st.k), A0 = x => growth(st.P0, st.rp / 100, kk(), x), Sm = x => st.P0 * (1 + st.rp / 100 * x);
      const M = K.motor(c, host, () => {
        const G = S.g, W = 800; MX.lab(G, W, 430, 'rgba(45,212,191,.14)'); const r = st.rp / 100, n = st.n, tv = Math.min(tt.v, n), top = A0(n) * 1.08;
        const A = MX.axes(G, [80, 30, 690, 340], [0, n], [0, top], { xl: T('time t (years)', 'الزمن (سنوات)'), yl: T('amount A ($)', 'المبلغ ($)'), xstep: n > 20 ? 5 : 2, yfmt: v => v >= 10000 ? f2(v / 1000, 0) + 'k' : f2(v, 0) });
        // doubling levels: 2P₀, 4P₀, 8P₀… with the time each is reached
        const td = dbl(r, kk()); for (let j = 1, lv = 2; lv * st.P0 <= top; j++, lv *= 2) { const y = A.Y(lv * st.P0), x = A.X(j * td); G.strokeStyle = 'rgba(45,212,191,.35)'; G.setLineDash([4, 6]); G.lineWidth = 1; G.beginPath(); G.moveTo(A.X(0), y); G.lineTo(x, y); G.lineTo(x, A.Y(0)); G.stroke(); G.setLineDash([]); MX.text(G, `×${lv}`, A.X(0) + 6, y - 5, { s: 11, c: C.area, w: 650 }); MX.text(G, `${f2(j * td, 1)} y`, x, A.Y(0) - 6, { a: 'center', s: 10.5, c: C.area }); }
        if (st.simple) MX.curve(G, A, Sm, 0, n, C.real, 2.5, { dash: [8, 6] });
        MX.curve(G, A, A0, 0, n, C.model, 2, { alpha: 0.3 }); MX.curve(G, A, A0, 0, n, C.model, 3.5, { to: tv });
        // the slope at t: dA/dt (continuous: r·A; otherwise the instantaneous rate of the stepped model's smooth curve, ln(1+r/k)·k·A)
        const Av = A0(tv), rate = (kk() === 'cont' ? r : kk() * Math.log(1 + r / kk())) * Av, dx = n * 0.08;
        G.strokeStyle = C.slope; G.lineWidth = 2.5; G.beginPath(); G.moveTo(A.X(tv - dx), A.Y(Av - rate * dx)); G.lineTo(A.X(tv + dx), A.Y(Av + rate * dx)); G.stroke();
        MX.point(G, A.X(tv), A.Y(Av), C.model, 7, true); MX.tag(G, `t = ${f2(tv, 1)}: ${money(Av)} · ${T('growing', 'ينمو')} ${money(rate)}/${T('yr', 'سنة')}`, A.X(tv), A.Y(Av), C.model, W);
        if (st.simple) { MX.point(G, A.X(tv), A.Y(Sm(tv)), C.real, 5); }
        eqEl.innerHTML = (kk() === 'cont' ? MX.eq(['A = ', [st.P0, 'y'], ' · e^(', [f2(r, 3), 'slope'], ' × ', [f2(tv, 1), 'x'], ') = ', [money(Av), 'model']]) : MX.eq(['A = ', [st.P0, 'y'], ' · (1 + ', [f2(r, 3), 'slope'], ' ÷ ' + kk() + ')^(' + kk() + ' × ', [f2(tv, 1), 'x'], ') = ', [money(Av), 'model']])) + `<span class="mx-eq__k">dA/dt = ${f2(rate / Av, 4)} × A · ${T('doubling time', 'زمن المضاعفة')} ${f2(td, 2)} ${T('years', 'سنوات')} (${T('rule of 72', 'قاعدة ٧٢')}: ${f2(72 / st.rp, 1)})</span>`;
        read.innerHTML = IL(`After **${f2(tv, 1)} years**: **${money(Av)}** compound` + (st.simple ? ` vs **${money(Sm(tv))}** simple (difference ${money(Av - Sm(tv))})` : '') + `. It doubles every **${f2(td, 2)} years**, whatever the amount.`);
      }).add(tt);
      M.draw();
      MX.guide(host, [{ k: 'discover', t: 'Interest that earns interest. Move the **year** and watch the violet curve pull away from the straight dashed line.', act: () => { st.t = 0; tt.set(0, true); ctl.set('t', 0); M.draw(); setTimeout(() => { st.t = 30; tt.set(30); ctl.set('t', 30); M.kick(); }, 60); }, actLabel: T('Run 30 years', 'شغّل ٣٠ سنة') },
        { k: 'experiment', t: 'Change the rate: the **doubling** markers (×2, ×4, ×8) are always the **same distance apart** in time. Check it.' },
        { k: 'observe', t: 'The pink tangent is the **growth rate**: it gets steeper as the amount grows — at any moment it equals r × A.' },
        { k: 'understand', t: 'Same factor every period → constant doubling time → a curve that keeps steepening. That is what "exponential" means — and dA/dt = rA is the differential equation behind it.' },
        { k: 'apply', t: 'At 6 %, how long to double? Use the rule of 72, then set the rate and read the first ×2 marker.', act: () => { st.rp = 6; ctl.set('rp', 6); M.draw(); }, actLabel: T('Set 6 %', 'اضبط ٦٪') }]);
      return { destroy() { S.destroy(); }, reset() { Object.assign(st, { P0: 1000, rp: 7, n: 30, k: '1', simple: true, t: 10 }); ctl.reset(); tt.set(10, true); M.draw(); },
        observe() { return { text: `At ${st.rp} % ${st.k === 'cont' ? 'continuously' : st.k === '12' ? 'monthly' : 'yearly'}: doubles every **${f2(dbl(st.rp / 100, kk()), 2)} years**; after ${f2(st.t, 1)} years ${money(A0(st.t))}.`, predOk: p => p === 1 }; },
        _state: () => ({ amount: A0(st.t), simple: Sm(st.t), doubling: dbl(st.rp / 100, kk()), st: Object.assign({}, st) }) };
    }
  };

  /* ================================================================ 5 · speed → distance — calculus */
  const PROF = {
    steady: { v: t => 20, s: t => 20 * t, n: T('steady 20 m/s', 'ثابتة ٢٠ م/ث') },
    accel: { v: t => 2 + 3 * t, s: t => 2 * t + 1.5 * t * t, n: T('speeding up', 'تتسارع') },
    brake: { v: t => Math.max(0, 30 - 3 * t), s: t => (t <= 10 ? 30 * t - 1.5 * t * t : 150), n: T('braking', 'تكبح') },
    trip: { v: t => (t <= 4 ? 5 * t : t <= 10 ? 20 : Math.max(0, 20 - 5 * (t - 10))), s: t => (t <= 4 ? 2.5 * t * t : t <= 10 ? 40 + 20 * (t - 4) : 160 + 20 * (t - 10) - 2.5 * (t - 10) ** 2), n: T('a short trip', 'رحلة قصيرة') }
  };
  D['speed-distance'] = { wide: true,
    intro: 'A car\'s speedometer shows speed; its trip meter shows distance. Calculus connects them in both directions:\n\n- the **distance travelled** is the **area under the speed–time graph**, and\n- the **speed** is the **gradient of the distance–time graph**.\n\nDrive, then cover the area with rectangles: as they get thinner, their total approaches the exact area — that limit is the **integral**.',
    predict: { q: 'For 5 seconds a car keeps a steady 20 m/s. On the speed–time graph, the distance it covers is…', options: ['the height of the line: 20', 'the area of a 5 × 20 rectangle: 100 m', 'the gradient of the line: 0', 'the time: 5'] },
    explore: '- With **steady** speed, check that the area is speed × time.\n- Choose **speeding up**. Increase the **rectangles** from 4 to 40: how close does the sum get to the exact distance?\n- Look at the lower graph: where is the distance graph **steepest**? Compare with the speed at that moment.',
    explain: 'Over a tiny time Δt the car covers about **v·Δt** — a thin rectangle under the speed graph. Adding them up approximates the distance; making them thinner makes the error vanish, and the limit is the **integral**: **s(t) = ∫₀ᵗ v dt**, the exact area.\n\nGoing the other way, the speed at an instant is how fast the distance changes: the **gradient of the tangent** to the distance–time graph, **v = ds/dt**. Integration (area) and differentiation (gradient) undo each other — the **fundamental theorem of calculus**.',
    apply: [q('x-sd1', 'A car speeds up steadily from 0 to 20 m/s in 4 s. It travels…', ['20 m', '40 m', '80 m', '5 m'], 1, 'The area is a triangle: ½ × 4 × 20 = 40 m.'),
      q('x-sd2', 'On a distance–time graph, a steeper section means…', ['the car is further away', 'the car is moving faster', 'the car is slowing down', 'the car has stopped'], 1, 'The gradient is the speed.'),
      q('x-sd3', 'Using more, thinner rectangles under a curve…', ['always gives a worse estimate', 'gets closer to the exact area', 'changes the exact area', 'makes no difference'], 1, 'The error shrinks towards zero: that limit is the integral.')],
    summary: ['Distance = area under the speed–time graph (the integral).', 'Speed = gradient of the distance–time graph (the derivative).', 'More, thinner rectangles → the sum approaches the exact area.'],
    connect: [{ label: 'Integration explorer', href: '#/exp/integral-lab' }, { label: 'Differentiation explorer', href: '#/exp/derivative-lab' }, { label: 'Integration chapter', href: '#/chapter/m-int' }],
    simplified: 'Speed in a straight line (no reversing), so distance and displacement are the same. Rectangles use the speed at the left end of each strip.',
    build(host, c) {
      const S = K.stage(host, 800, 540, 'mx-stage'); const st = { p: 'trip', t: 8, rect: true, N: 6 }; const ts = K.spring(8, 6); const TM = 14;
      const eqEl = panel(host, 'mx-eqbar');
      const ctl = K.controls(host, [{ k: 'chips', id: 'p', label: T('Journey', 'الرحلة'), opts: Object.keys(PROF).map(k => [k, PROF[k].n]), val: 'trip' }, { k: 'range', id: 't', label: T('Time t', 'الزمن t'), min: 0, max: TM, step: 0.1, val: 8, d: 1, unit: ' s' },
        { k: 'row' }, { k: 'toggle', id: 'rect', label: T('Approximate with rectangles', 'قرّب بالمستطيلات'), val: true }, { k: 'btn', id: 'drive', label: T('Drive', 'قُد'), accent: true }, { k: 'end' }, { k: 'range', id: 'N', label: T('Number of rectangles', 'عدد المستطيلات'), min: 1, max: 60, step: 1, val: 6, unit: '' }], (id, v) => {
        if (id === 'drive') { st.t = 0; ts.set(0, true); M.play(); return; } st[id] = v; if (id === 't') ts.set(v); M.kick(); c.onChange(); });
      const read = panel(host, 'kx-read'); read.setAttribute('aria-live', 'polite');
      const riemann = (P, t, N) => { if (t <= 0) return 0; const h = t / N; let s = 0; for (let i = 0; i < N; i++) s += P.v(i * h) * h; return s; };
      const M = K.motor(c, host, (dt, sim) => {
        if (sim) { st.t = Math.min(TM, st.t + dt * 2); ts.set(st.t, true); ctl.set('t', +st.t.toFixed(1)); if (st.t >= TM) M.pause(); }
        const G = S.g, W = 800, P = PROF[st.p], t = ts.v; MX.lab(G, W, 540, 'rgba(45,212,191,.12)');
        // the road: the car at s(t) out of the trip's total
        const sMax = Math.max(P.s(TM), 1), rx = s => 60 + s / sMax * 680; G.fillStyle = '#1b2244'; G.fillRect(40, 22, 730, 26); G.strokeStyle = 'rgba(255,255,255,.3)'; G.setLineDash([14, 12]); G.beginPath(); G.moveTo(40, 35); G.lineTo(770, 35); G.stroke(); G.setLineDash([]);
        G.fillStyle = C.area; G.globalAlpha = 0.35; G.fillRect(60, 32, rx(P.s(t)) - 60, 6); G.globalAlpha = 1; G.save(); G.translate(rx(P.s(t)), 33); G.fillStyle = C.real; G.beginPath(); G.roundRect ? G.roundRect(-18, -9, 36, 14, 5) : G.rect(-18, -9, 36, 14); G.fill(); G.fillStyle = '#0f172a'; [-10, 10].forEach(x => { G.beginPath(); G.arc(x, 6, 4, 0, 7); G.fill(); }); G.restore();
        MX.text(G, `${f2(P.s(t), 1)} m`, rx(P.s(t)), 64, { a: 'center', s: 11.5, c: C.area, w: 650 });
        // upper graph: speed v(t), area = distance, rectangles
        const vTop = Math.ceil(Math.max(...Array.from({ length: 29 }, (_, i) => P.v(i * 0.5))) / 10) * 10 + 5;
        const A = MX.axes(G, [70, 84, 690, 190], [0, TM], [0, vTop], { xl: T('time t (s)', 'الزمن (ث)'), yl: T('speed v (m/s)', 'السرعة (م/ث)'), xstep: 2 });
        MX.fill(G, A, P.v, 0, t, 'rgba(45,212,191,.28)');
        if (st.rect && t > 0) { const h = t / st.N; G.save(); for (let i = 0; i < st.N; i++) { const x0 = i * h, v = P.v(x0); G.fillStyle = 'rgba(251,191,36,.16)'; G.strokeStyle = 'rgba(251,191,36,.85)'; G.lineWidth = 1; G.fillRect(A.X(x0), A.Y(v), A.X(x0 + h) - A.X(x0), A.Y(0) - A.Y(v)); G.strokeRect(A.X(x0), A.Y(v), A.X(x0 + h) - A.X(x0), A.Y(0) - A.Y(v)); } G.restore(); }
        MX.curve(G, A, P.v, 0, TM, C.x, 3); MX.point(G, A.X(t), A.Y(P.v(t)), C.x, 6, true);
        // lower graph: distance s(t) and its tangent (gradient = speed)
        const B = MX.axes(G, [70, 310, 690, 180], [0, TM], [0, Math.ceil(sMax / 50) * 50], { xl: T('time t (s)', 'الزمن (ث)'), yl: T('distance s (m)', 'المسافة (م)'), xstep: 2 });
        MX.curve(G, B, P.s, 0, TM, C.area, 2, { alpha: 0.3 }); MX.curve(G, B, P.s, 0, TM, C.area, 3.5, { to: t });
        const v = P.v(t), dx = 1.2; G.strokeStyle = C.slope; G.lineWidth = 2.5; G.beginPath(); G.moveTo(B.X(t - dx), B.Y(P.s(t) - v * dx)); G.lineTo(B.X(t + dx), B.Y(P.s(t) + v * dx)); G.stroke();
        MX.point(G, B.X(t), B.Y(P.s(t)), C.area, 6, true); MX.tag(G, `${T('gradient', 'الميل')} = ${f2(v, 1)} m/s`, B.X(t), B.Y(P.s(t)), C.slope, W);
        const R = riemann(P, t, st.N), ex = P.s(t);
        eqEl.innerHTML = MX.eq(['s = ∫₀', [f2(t, 1), 'x'], ' v dt = ', [f2(ex, 2) + ' m', 'area']]) + (st.rect ? `<span class="mx-eq__k"><i style="background:${C.y}"></i>${st.N} ${T('rectangles', 'مستطيلات')}: ${f2(R, 2)} m · ${T('error', 'الخطأ')} ${f2(Math.abs(R - ex), 2)} m${ex > 0 ? ` (${f2(Math.abs(R - ex) / ex * 100, 1)} %)` : ''}</span>` : '');
        read.innerHTML = IL(`At **t = ${f2(t, 1)} s** the speed is **${f2(v, 1)} m/s** and the car has gone **${f2(ex, 1)} m** — the shaded area. ${st.rect ? `${st.N} rectangles give ${f2(R, 2)} m.` : ''} On the lower graph the tangent's gradient is the same ${f2(v, 1)} m/s.`);
      }).add(ts);
      M.draw();
      MX.guide(host, [{ k: 'discover', t: 'How far has the car gone? Not the speed\'s **height** — the **area** under it.', act: () => { st.t = 0; ts.set(0, true); M.play(); }, actLabel: T('Drive', 'قُد') },
        { k: 'experiment', t: 'Turn the rectangles up from **1** to **60**. Watch the error in the equation bar shrink.', act: () => { st.N = 40; ctl.set('N', 40); M.draw(); }, actLabel: T('40 rectangles', '٤٠ مستطيلاً') },
        { k: 'observe', t: 'Where the speed graph is high, the distance graph is **steep**; where the car stops (speed 0), the distance graph goes **flat**.' },
        { k: 'understand', t: 'Area under v gives s (integration); gradient of s gives v (differentiation). Each undoes the other.' },
        { k: 'apply', t: 'Choose **braking** (30 m/s, slowing by 3 m/s each second). Predict the stopping distance from the triangle, then check.', act: () => { st.p = 'brake'; ctl.set('p', 'brake'); st.t = 14; ts.set(14, true); ctl.set('t', 14); M.draw(); }, actLabel: T('Show braking', 'اعرض الكبح') }]);
      return { play() { st.t = 0; ts.set(0, true); M.play(); }, pause() { M.pause(); }, running: () => M.playing(), destroy() { S.destroy(); }, reset() { Object.assign(st, { p: 'trip', t: 8, rect: true, N: 6 }); ctl.reset(); ts.set(8, true); M.pause(); },
        observe() { const P = PROF[st.p]; return { text: `${P.n}: at t = ${f2(st.t, 1)} s, speed ${f2(P.v(st.t), 1)} m/s, distance **${f2(P.s(st.t), 1)} m**.`, predOk: p => p === 1 }; },
        _state: () => { const P = PROF[st.p]; return { p: st.p, t: st.t, v: P.v(st.t), s: P.s(st.t), riemann: riemann(P, st.t, st.N), N: st.N }; } };
    }
  };
})();
