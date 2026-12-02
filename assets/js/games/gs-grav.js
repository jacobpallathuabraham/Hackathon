/* Gravity Lab — four experiments on one consistent model (no air resistance; g on Earth 9.81, Moon 1.62, Mars 3.71 m/s²):
     launch   set speed and angle so a probe lands in the target zone (and clears a wall): x = v cosθ t, y = v sinθ t − ½gt²
     slide    give a block a push so friction stops it inside a zone: a = −μg, stopping distance d = v² ÷ (2μg)
     collide  choose the mass of a parked cart so the two carts move off together at a target speed (momentum: mAvA = (mA+mB)v)
     ramp     choose the height of a frictionless ramp to reach a target speed at the bottom (energy: mgh = ½mv² → v = √(2gh))
   The animation is driven by the same equations that decide success, so what you see is what is scored. */
(function () {
  'use strict';
  const { T, esc, colors, canvas, slider, bindSliders, fmt, result, tween } = window.GSTUDIO.kit;
  const PLANET = { earth: [9.81, T('Earth', 'الأرض')], moon: [1.62, T('Moon', 'القمر')], mars: [3.71, T('Mars', 'المريخ')] };

  function play(stage, M, ctx) {
    return new Promise(done => {
      const g0 = PLANET[M.planet || 'earth'][0];
      const SPECS = {
        launch: [{ id: 'v', label: T('launch speed v', 'سرعة الإطلاق'), min: 4, max: 30, step: 0.5, val: 12, unit: ' m/s', dp: 1 }, { id: 'th', label: T('angle θ', 'الزاوية'), min: 10, max: 80, step: 1, val: 30, unit: '°' }],
        slide: [{ id: 'v', label: T('push speed v₀', 'سرعة الدفع'), min: 1, max: 15, step: 0.25, val: 4, unit: ' m/s', dp: 2 }],
        collide: [{ id: 'mB', label: T('mass of the parked cart m_B', 'كتلة العربة المتوقفة'), min: 0.5, max: 10, step: 0.5, val: 1, unit: ' kg', dp: 1 }],
        ramp: [{ id: 'h', label: T('ramp height h', 'ارتفاع المنحدر'), min: 0.5, max: 10, step: 0.1, val: 1, unit: ' m', dp: 1 }]
      };
      const spec = SPECS[M.kind], p = {}; spec.forEach(s => { p[s.id] = s.val; });
      let tries = 0, busy = false, finished = false, anim = null;
      stage.innerHTML = `<div class="gp-q"><b>${esc(M.prompt)}</b><small>${esc(M.sub || '')} · ${T('model: no air resistance', 'النموذج: دون مقاومة هواء')}${M.kind === 'launch' || M.kind === 'ramp' ? `, g = ${g0} m/s² (${PLANET[M.planet || 'earth'][1]})` : M.kind === 'slide' ? `, μ = ${M.mu}, g = 9.81 m/s²` : ''}</small></div>
        <div class="gs-world gs-grav"></div><div class="gs-eq" aria-live="polite"></div>
        <div class="gs-ctl">${spec.map(slider).join('')}</div>
        <div class="gp-row gp-row--c"><button type="button" class="gp-btn" data-go>${{ launch: T('Launch', 'أطلق'), slide: T('Push', 'ادفع'), collide: T('Release cart A', 'أطلق العربة'), ramp: T('Let go', 'أفلت') }[M.kind]} <span aria-hidden="true">▶</span></button><button type="button" class="gp-btn gp-btn--ghost" data-hint>${T('Hint', 'تلميح')}</button><button type="button" class="gp-btn gp-btn--ghost" data-give>${T('Show me', 'أرني')}</button></div>
        <p class="gp-explain gs-msg" hidden></p>`;
      const S = canvas(stage.querySelector('.gs-world'), 800, 400, T('The experiment', 'التجربة')), C = colors(stage), msg = stage.querySelector('.gs-msg'), eqEl = stage.querySelector('.gs-eq');
      const say = (h, c) => { msg.hidden = false; msg.innerHTML = h; msg.className = 'gp-explain gs-msg ' + (c || ''); };
      const rad = d => d * Math.PI / 180;
      // ---------- the physics (also used to score) ----------
      const P = {
        launch: () => { const th = rad(p.th), vx = p.v * Math.cos(th), vy = p.v * Math.sin(th), tf = 2 * vy / g0, R = vx * tf; const yAt = x => { const t = x / vx; return vy * t - 0.5 * g0 * t * t; }; return { vx, vy, tf, R, yAt, hitWall: M.wall ? yAt(M.wall[0]) < M.wall[1] : false }; },
        slide: () => { const a = M.mu * 9.81, d = p.v * p.v / (2 * a); return { a, d, t: p.v / a }; },
        collide: () => ({ v: M.mA * M.vA / (M.mA + p.mB) }),
        ramp: () => ({ v: Math.sqrt(2 * g0 * p.h) })
      };
      const ok = () => { const r = P[M.kind](); if (M.kind === 'launch') return !r.hitWall && Math.abs(r.R - M.D) <= M.w; if (M.kind === 'slide') return r.d >= M.zone[0] && r.d <= M.zone[1]; return Math.abs(r.v - M.target) <= (M.tol || 0.05); };
      const span = M.kind === 'launch' ? Math.max(M.D * 1.45, 30) : M.kind === 'slide' ? Math.max(M.zone[1] * 1.5, 12) : 12;
      const X = x => 60 + x / span * 700, groundY = 340, Y = (y, sc) => groundY - y * sc;
      // ---------- drawing ----------
      function draw(st) {
        const g = S.g; st = st || {};
        const sky = g.createLinearGradient(0, 0, 0, 400), planet = M.planet || 'earth';
        const tops = { earth: C.dark ? ['#0f1d3a', '#18315a'] : ['#cfe6fb', '#eef6fe'], moon: C.dark ? ['#06080f', '#141826'] : ['#dfe3ec', '#f4f5f9'], mars: C.dark ? ['#2a1410', '#4a2418'] : ['#f6d9c8', '#fbeee5'] }[planet];
        sky.addColorStop(0, tops[0]); sky.addColorStop(1, tops[1]); g.fillStyle = sky; g.fillRect(0, 0, 800, 400);
        const ground = { earth: C.dark ? '#1d3b2c' : '#a7d3b5', moon: C.dark ? '#3a3f4f' : '#c4c8d2', mars: C.dark ? '#6b2f1f' : '#d9967a' }[planet];
        g.fillStyle = ground; g.fillRect(0, groundY, 800, 60);
        if (M.kind === 'launch') drawLaunch(g, st); else if (M.kind === 'slide') drawSlide(g, st); else if (M.kind === 'collide') drawCollide(g, st); else drawRamp(g, st);
        const r = P[M.kind]();
        eqEl.innerHTML = { launch: () => `<b>R = v² sin 2θ ÷ g = ${fmt(p.v, 1)}² × sin ${2 * p.th}° ÷ ${g0} = ${fmt(r.R, 2)} m</b><span>${T('target', 'الهدف')} ${M.D} ± ${M.w} m</span>`, slide: () => `<b>d = v₀² ÷ (2μg) = ${fmt(p.v, 2)}² ÷ (2 × ${M.mu} × 9.81) = ${fmt(r.d, 2)} m</b><span>${T('zone', 'المنطقة')} ${M.zone[0]}–${M.zone[1]} m</span>`,
          collide: () => `<b>v = m_A v_A ÷ (m_A + m_B) = ${M.mA} × ${M.vA} ÷ (${M.mA} + ${fmt(p.mB, 1)}) = ${fmt(r.v, 2)} m/s</b><span>${T('target', 'الهدف')} ${M.target} m/s</span>`, ramp: () => `<b>v = √(2gh) = √(2 × ${g0} × ${fmt(p.h, 1)}) = ${fmt(r.v, 2)} m/s</b><span>${T('target', 'الهدف')} ${M.target} m/s</span>` }[M.kind]();
      }
      function arrow(g, x0, y0, x1, y1, col, w) { const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0); if (L < 3) return; g.strokeStyle = col; g.fillStyle = col; g.lineWidth = w || 2.5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - 8 * Math.cos(a), y1 - 8 * Math.sin(a)); g.stroke(); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - 11 * Math.cos(a - .4), y1 - 11 * Math.sin(a - .4)); g.lineTo(x1 - 11 * Math.cos(a + .4), y1 - 11 * Math.sin(a + .4)); g.fill(); }
      function scaleBar(g) { g.fillStyle = C.mut; g.font = '500 11px ui-monospace, monospace'; g.textAlign = 'center'; const step = span > 60 ? 20 : span > 25 ? 10 : 2; for (let x = 0; x <= span; x += step) { g.fillRect(X(x) - .5, groundY, 1, 6); g.fillText(x + ' m', X(x), groundY + 20); } }
      function drawLaunch(g, st) {
        const r = P.launch(), sc = 700 / span; scaleBar(g);
        // target zone and wall
        g.fillStyle = C.gold; g.globalAlpha = .25; g.fillRect(X(M.D - M.w), groundY - 6, (2 * M.w) * sc, 6); g.globalAlpha = 1; g.fillStyle = C.gold; g.fillRect(X(M.D) - 1, groundY - 44, 2, 44); g.beginPath(); g.moveTo(X(M.D), groundY - 44); g.lineTo(X(M.D) + 22, groundY - 37); g.lineTo(X(M.D), groundY - 30); g.fill();
        if (M.wall) { g.fillStyle = C.dark ? '#36435f' : '#9fb0c8'; g.fillRect(X(M.wall[0]) - 6, Y(M.wall[1], sc), 12, M.wall[1] * sc); }
        // predicted path (faint) and the flight so far
        g.setLineDash([4, 6]); g.strokeStyle = C.mut; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i <= 80; i++) { const x = r.R * i / 80, y = r.yAt(x); i ? g.lineTo(X(x), Y(y, sc)) : g.moveTo(X(x), Y(y, sc)); } if (st.show) g.stroke(); g.setLineDash([]);
        // launcher
        g.save(); g.translate(X(0), groundY); g.rotate(-rad(p.th)); g.fillStyle = C.a2; g.fillRect(0, -7, 34, 14); g.restore(); g.fillStyle = C.ink; g.beginPath(); g.arc(X(0), groundY, 11, Math.PI, 0); g.fill();
        if (st.t != null) { const t = st.t, x = r.vx * t, y = Math.max(0, r.vy * t - 0.5 * g0 * t * t); g.strokeStyle = C.a1; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 60; i++) { const tt = t * i / 60; g.lineTo(X(r.vx * tt), Y(Math.max(0, r.vy * tt - .5 * g0 * tt * tt), sc)); } g.stroke();
          const px = X(x), py = Y(y, sc); g.fillStyle = st.bad ? C.bad : C.a1; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill(); if (!st.end) { arrow(g, px, py, px + r.vx * 3, py, C.ok); arrow(g, px, py, px, py - (r.vy - g0 * t) * 3, C.gold); } }
        g.fillStyle = C.mut; g.font = '600 12px ui-sans-serif, system-ui'; g.textAlign = 'left'; g.fillText(T('green: vₓ (constant) · gold: v_y (gravity changes it)', 'الأخضر: السرعة الأفقية · الذهبي: الرأسية'), 70, 26);
      }
      function block(g, x, col) { g.fillStyle = col; g.fillRect(x - 22, groundY - 34, 44, 34); g.strokeStyle = 'rgba(0,0,0,.25)'; g.strokeRect(x - 22, groundY - 34, 44, 34); }
      function drawSlide(g, st) {
        const r = P.slide(); scaleBar(g); g.fillStyle = C.gold; g.globalAlpha = .22; g.fillRect(X(M.zone[0]), groundY - 60, X(M.zone[1]) - X(M.zone[0]), 60); g.globalAlpha = 1; g.strokeStyle = C.gold; g.strokeRect(X(M.zone[0]), groundY - 60, X(M.zone[1]) - X(M.zone[0]), 60);
        const t = st.t || 0, d = Math.min(r.d, p.v * t - 0.5 * r.a * t * t), v = Math.max(0, p.v - r.a * t), bx = X(Math.max(0, d)) + 22; block(g, bx, st.bad ? C.bad : C.a2);
        if (v > 0.05) { arrow(g, bx, groundY - 48, bx + v * 10, groundY - 48, C.ok); arrow(g, bx - 24, groundY - 10, bx - 24 - 36, groundY - 10, C.bad); g.fillStyle = C.mut; g.font = '600 12px ui-sans-serif'; g.textAlign = 'left'; g.fillText(T('friction', 'الاحتكاك'), bx - 90, groundY - 18); }
        g.fillStyle = C.ink; g.font = '600 13px ui-monospace, monospace'; g.textAlign = 'left'; g.fillText(`v = ${fmt(v, 2)} m/s · d = ${fmt(Math.max(0, d), 2)} m`, 70, 30);
      }
      function cart(g, x, w, col, lab) { g.fillStyle = col; g.fillRect(x - w / 2, groundY - 40, w, 30); g.fillStyle = C.ink; [x - w / 3, x + w / 3].forEach(c => { g.beginPath(); g.arc(c, groundY - 8, 8, 0, 7); g.fill(); }); g.fillStyle = '#fff'; g.font = '700 12px ui-sans-serif'; g.textAlign = 'center'; g.fillText(lab, x, groundY - 21); }
      function drawCollide(g, st) {
        const r = P.collide(), wA = 40 + M.mA * 6, wB = 40 + p.mB * 6, xB0 = 420, t = st.t || 0, xA0 = 120, sc = 32; const tc = (xB0 - wB / 2 - (xA0 + wA / 2)) / (M.vA * sc);
        let xA, xB; if (t < tc) { xA = xA0 + M.vA * sc * t; xB = xB0; } else { const dx = r.v * sc * (t - tc); xA = xA0 + M.vA * sc * tc + dx; xB = xB0 + dx; }
        g.fillStyle = C.dark ? '#2c3655' : '#9aa9c2'; g.fillRect(0, groundY, 800, 4);
        cart(g, Math.min(xA, 780), wA, C.a2, `A ${M.mA} kg`); cart(g, Math.min(xB, 790), wB, C.a1, `B ${fmt(p.mB, 1)} kg`);
        const before = M.mA * M.vA, after = (M.mA + p.mB) * r.v; g.fillStyle = C.mut; g.font = '600 12px ui-sans-serif'; g.textAlign = 'left'; g.fillText(T('momentum before', 'الزخم قبل'), 60, 40); g.fillText(T('momentum after', 'الزخم بعد'), 60, 76);
        g.fillStyle = C.a2; g.fillRect(200, 30, before * 6, 12); g.fillStyle = C.a1; g.fillRect(200, 66, after * 6, 12); g.fillStyle = C.ink; g.fillText(`${fmt(before, 1)} kg·m/s`, 210 + before * 6, 41); g.fillText(`${fmt(after, 1)} kg·m/s`, 210 + after * 6, 77);
        if (t >= tc) { g.fillStyle = C.ink; g.font = '600 13px ui-monospace, monospace'; g.fillText(`${T('together', 'معًا')}: ${fmt(r.v, 2)} m/s`, 60, 120); }
      }
      function drawRamp(g, st) {
        const r = P.ramp(), sc = 24, top = Y(p.h, sc), L = 260; g.fillStyle = C.dark ? '#33405f' : '#a9b8cf'; g.beginPath(); g.moveTo(60, groundY); g.lineTo(60, top); g.lineTo(60 + L, groundY); g.closePath(); g.fill();
        const k = st.k || 0, bx = 60 + L * k, by = top + (groundY - top) * k, v = Math.sqrt(2 * g0 * p.h * k); g.fillStyle = C.a1; g.beginPath(); g.arc(bx + 6, by - 9, 9, 0, 7); g.fill();
        // energy bars: potential falls exactly as kinetic rises
        const PE = 1 - k, KE = k; g.fillStyle = C.mut; g.font = '600 12px ui-sans-serif'; g.textAlign = 'left'; g.fillText(T('potential mgh', 'طاقة الوضع'), 480, 60); g.fillText(T('kinetic ½mv²', 'الطاقة الحركية'), 480, 110);
        g.fillStyle = C.a2; g.fillRect(480, 68, 260 * PE, 14); g.fillStyle = C.gold; g.fillRect(480, 118, 260 * KE, 14); g.strokeStyle = C.line; g.strokeRect(480, 68, 260, 14); g.strokeRect(480, 118, 260, 14);
        g.fillStyle = C.ink; g.font = '600 13px ui-monospace, monospace'; g.fillText(`h = ${fmt(p.h, 1)} m · v = ${fmt(v, 2)} m/s`, 480, 170); g.fillStyle = C.mut; g.fillText(`${T('speed gate', 'بوابة السرعة')}: ${M.target} m/s`, 480, 196);
      }
      S.redraw = () => draw(anim); draw();
      bindSliders(stage, spec, (id, v) => { if (busy || finished) return; p[id] = v; anim = null; draw(); });
      async function go(show) {
        if (busy || (finished && !show)) return; busy = true; tries++; msg.hidden = true; stage.querySelectorAll('button, input').forEach(b => { b.disabled = true; });
        const r = P[M.kind](), good = ok();
        if (M.kind === 'launch') { const tEnd = r.hitWall ? M.wall[0] / r.vx : r.tf; await tween(Math.min(2600, 600 + tEnd * 260), k => { anim = { t: tEnd * k, show: !!show }; draw(anim); }, ctx); anim = { t: tEnd, end: true, bad: !good, show: true }; }
        else if (M.kind === 'slide') { await tween(Math.min(2600, 500 + r.t * 400), k => { anim = { t: r.t * k }; draw(anim); }, ctx); anim = { t: r.t, bad: !good }; }
        else if (M.kind === 'collide') { await tween(2400, k => { anim = { t: k * 9 }; draw(anim); }, ctx); }
        else { await tween(1600, k => { anim = { k: k * k }; draw(anim); }, ctx); anim = { k: 1 }; }
        draw(anim); busy = false; stage.querySelectorAll('button, input').forEach(b => { b.disabled = finished; });
        if (show) return;
        if (good) { finished = true; stage.querySelectorAll('button, input').forEach(b => { b.disabled = true; }); say(`<b>${T('Success!', 'نجحت!')}</b> ${M.why}`, 'is-ok'); return done(result(ctx, true, Math.max(0.5, 1 - 0.15 * (tries - 1)), M.concept, M.learned)); }
        say(M.kind === 'launch' ? (r.hitWall ? T(`The probe hit the wall: at x = ${M.wall[0]} m it was only ${fmt(r.yAt(M.wall[0]), 2)} m high (wall ${M.wall[1]} m). A steeper angle or more speed helps.`, 'اصطدم بالجدار.') : T(`It landed at ${fmt(r.R, 2)} m — ${r.R < M.D ? 'short' : 'long'} by ${fmt(Math.abs(r.R - M.D), 2)} m.`, 'هبط بعيدًا عن الهدف.'))
          : M.kind === 'slide' ? T(`It stopped after ${fmt(r.d, 2)} m — ${r.d < M.zone[0] ? 'before' : 'after'} the zone. Doubling the speed makes the stopping distance four times as long.`, 'توقف خارج المنطقة.')
          : T(`They move off at ${fmt(r.v, 2)} m/s; the target is ${M.target} m/s. ${r.v > M.target ? 'A heavier' : 'A lighter'} parked cart would ${r.v > M.target ? 'slow' : 'speed'} them.`, 'السرعة لا تساوي الهدف.'), 'is-no');
      }
      stage.querySelector('[data-go]').onclick = () => go(false);
      stage.querySelector('[data-hint]').onclick = () => say(M.hint);
      stage.querySelector('[data-give]').onclick = async () => { if (busy || finished) return; finished = true; Object.assign(p, M.sol); spec.forEach(s => { stage.querySelector(`[data-r="${s.id}"]`).value = p[s.id]; stage.querySelector(`[data-out="${s.id}"]`).textContent = fmt(p[s.id], s.dp) + (s.unit || ''); }); await go(true); say(`${T('A setting that works', 'إعداد ينجح')}: ${spec.map(s => `${s.label} = <b>${fmt(p[s.id], s.dp)}${s.unit || ''}</b>`).join(', ')}. ${M.why}`); done(result(ctx, false, 0.2, M.concept, M.learned)); };
      ctx.cleanup(() => S.destroy());
      stage.__gs = { set: q => { Object.assign(p, q); draw(); }, ok, phys: () => P[M.kind]() };
    });
  }
  window.GSTUDIO.register('grav', { play });
})();
