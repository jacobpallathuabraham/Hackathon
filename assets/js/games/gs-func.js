/* Function Runner — the graph IS the track. The runner rides y = f(x) from x = 0 to x = 10; the student shapes the track
   with the function's parameters (m, c for a line; a, h, k for a parabola in vertex form) so it passes through every
   star and stays clear of the walls. What the student changes is exactly what the runner follows — there is no
   separate "illustration": the same f(x) draws the track, moves the runner and decides every hit. */
(function () {
  'use strict';
  const { T, esc, colors, canvas, slider, bindSliders, fmt, result, tween } = window.GSTUDIO.kit;
  const X0 = 0, X1 = 10, Y0 = -4, Y1 = 10, TOL = 0.3;
  const F = { line: p => x => p.m * x + p.c, quad: p => x => p.a * (x - p.h) * (x - p.h) + p.k };
  const SPEC = {
    line: [{ id: 'm', label: T('gradient m', 'الميل m'), min: -3, max: 3, step: 0.25, val: 1 }, { id: 'c', label: T('intercept c', 'المقطع c'), min: -4, max: 8, step: 0.5, val: 0 }],
    quad: [{ id: 'a', label: T('stretch a', 'التمدد a'), min: -1.5, max: 1.5, step: 0.05, val: 0.3, dp: 2 }, { id: 'h', label: T('shift right h', 'الإزاحة h'), min: 0, max: 10, step: 0.5, val: 3 }, { id: 'k', label: T('shift up k', 'الإزاحة k'), min: -4, max: 10, step: 0.5, val: 0 }]
  };
  const eq = (kind, p) => kind === 'line' ? `y = ${fmt(p.m)}x ${p.c < 0 ? '−' : '+'} ${fmt(Math.abs(p.c))}` : `y = ${fmt(p.a, 2)}(x ${p.h < 0 ? '+' : '−'} ${fmt(Math.abs(p.h))})² ${p.k < 0 ? '−' : '+'} ${fmt(Math.abs(p.k))}`;

  function play(stage, M, ctx) {
    return new Promise(done => {
      const spec = SPEC[M.kind].map(s => Object.assign({}, s)), p = {}; spec.forEach(s => { p[s.id] = s.val; });
      let runs = 0, busy = false, runner = null, trail = [], got = new Set(), crash = null, finished = false;
      stage.innerHTML = `<div class="gp-q"><b>${esc(M.prompt)}</b><small>${T('Shape the track, then press Run. The runner follows exactly the graph you set.', 'شكّل المسار ثم اضغط انطلق. يتبع العدّاء الرسم الذي تضبطه تمامًا.')}</small></div>
        <div class="gs-world gs-func"></div>
        <div class="gs-eq" aria-live="polite"></div>
        <div class="gs-ctl">${spec.map(slider).join('')}</div>
        <div class="gp-row gp-row--c"><button type="button" class="gp-btn" data-run>${T('Run', 'انطلق')} <span aria-hidden="true">▶</span></button><button type="button" class="gp-btn gp-btn--ghost" data-hint>${T('Hint', 'تلميح')}</button><button type="button" class="gp-btn gp-btn--ghost" data-give>${T('Show me', 'أرني')}</button></div>
        <p class="gp-explain gs-msg" hidden></p>`;
      const host = stage.querySelector('.gs-world'), eqEl = stage.querySelector('.gs-eq'), msg = stage.querySelector('.gs-msg');
      const S = canvas(host, 800, 420, T('The track: the graph of your function, with stars and walls', 'المسار: رسم دالتك مع النجوم والجدران'));
      const C = colors(stage), pad = { l: 44, r: 16, t: 16, b: 30 }, sx = x => pad.l + (x - X0) / (X1 - X0) * (800 - pad.l - pad.r), sy = y => 420 - pad.b - (y - Y0) / (Y1 - Y0) * (420 - pad.t - pad.b);
      const f = () => F[M.kind](p);
      const say = (html, cls) => { msg.hidden = false; msg.innerHTML = html; msg.className = 'gp-explain gs-msg ' + (cls || ''); };
      function draw() {
        const g = S.g, fn = f();
        // sky and ground
        const sky = g.createLinearGradient(0, 0, 0, 420); sky.addColorStop(0, C.dark ? '#0d1530' : '#eaf2fd'); sky.addColorStop(1, C.dark ? '#080d1c' : '#f8fbff'); g.fillStyle = sky; g.fillRect(0, 0, 800, 420);
        g.strokeStyle = C.line; g.lineWidth = 1; for (let x = 0; x <= 10; x++) { g.beginPath(); g.moveTo(sx(x), sy(Y0)); g.lineTo(sx(x), sy(Y1)); g.stroke(); } for (let y = Y0; y <= Y1; y += 2) { g.beginPath(); g.moveTo(sx(X0), sy(y)); g.lineTo(sx(X1), sy(y)); g.stroke(); }
        g.strokeStyle = C.mut; g.lineWidth = 1.5; g.beginPath(); g.moveTo(sx(X0), sy(0)); g.lineTo(sx(X1), sy(0)); g.moveTo(sx(0), sy(Y0)); g.lineTo(sx(0), sy(Y1)); g.stroke();
        g.fillStyle = C.mut; g.font = '500 11px ui-monospace, monospace'; g.textAlign = 'center'; for (let x = 2; x <= 10; x += 2) g.fillText(x, sx(x), sy(0) + 14); g.textAlign = 'right'; for (let y = -4; y <= 10; y += 2) if (y) g.fillText(y, sx(0) - 6, sy(y) + 4);
        // walls: blocked vertical segments
        (M.walls || []).forEach(([x, a, b]) => { const top = sy(Math.min(Y1, b)), bot = sy(Math.max(Y0, a)), hit = crash && Math.abs(crash.x - x) < 0.01; const gr = g.createLinearGradient(sx(x) - 10, 0, sx(x) + 10, 0); gr.addColorStop(0, C.dark ? '#26324f' : '#c9d5e8'); gr.addColorStop(1, C.dark ? '#1a2440' : '#b3c2db'); g.fillStyle = hit ? C.bad : gr; g.fillRect(sx(x) - 9, top, 18, bot - top); g.strokeStyle = hit ? C.bad : C.mut; g.strokeRect(sx(x) - 9, top, 18, bot - top); });
        // the track: the function itself
        g.save(); g.beginPath(); g.rect(pad.l, pad.t, 800 - pad.l - pad.r, 420 - pad.t - pad.b); g.clip();
        g.strokeStyle = C.a1; g.lineWidth = 4; g.lineCap = 'round'; g.shadowColor = C.a1; g.shadowBlur = C.dark ? 10 : 0; g.beginPath(); for (let i = 0; i <= 300; i++) { const x = X0 + (X1 - X0) * i / 300, y = fn(x); i ? g.lineTo(sx(x), sy(y)) : g.moveTo(sx(x), sy(y)); } g.stroke(); g.restore();
        // stars
        M.stars.forEach(([x, y], i) => { const on = got.has(i); star(g, sx(x), sy(y), on ? 13 : 11, on ? C.gold : 'transparent', C.gold); if (on) { g.strokeStyle = C.gold; g.globalAlpha = .35; g.beginPath(); g.arc(sx(x), sy(y), 20, 0, 7); g.stroke(); g.globalAlpha = 1; } });
        // runner + its trail
        if (trail.length > 1) { g.strokeStyle = C.a2; g.lineWidth = 3; g.globalAlpha = .55; g.beginPath(); trail.forEach(([x, y], i) => (i ? g.lineTo(sx(x), sy(y)) : g.moveTo(sx(x), sy(y)))); g.stroke(); g.globalAlpha = 1; }
        const rx = runner ? runner[0] : 0, ry = runner ? runner[1] : fn(0);
        if (ry >= Y0 && ry <= Y1) { g.fillStyle = crash ? C.bad : C.a2; g.beginPath(); g.arc(sx(rx), sy(ry), 9, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(sx(rx) + 3, sy(ry) - 3, 2.6, 0, 7); g.fill(); }
        eqEl.innerHTML = `<b>${esc(eq(M.kind, p))}</b><span>${T('runs', 'محاولات')}: ${runs}</span>`;
      }
      function star(g, x, y, r, fill, stroke) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); } g.closePath(); g.fillStyle = fill; g.fill(); g.lineWidth = 2; g.strokeStyle = stroke; g.stroke(); }
      S.redraw = draw; draw();
      bindSliders(stage, spec, (id, v) => { if (busy || finished) return; p[id] = v; got = new Set(); trail = []; runner = null; crash = null; draw(); });
      // check a whole run analytically (the same test the animation shows)
      function judge() { const fn = f(), stars = M.stars.map(([x, y]) => Math.abs(fn(x) - y) <= TOL), wall = (M.walls || []).find(([x, a, b]) => { const y = fn(x); return y >= a && y <= b; }); return { stars, wall, off: null }; } // the track may rise above or dip below the view: the runner simply follows it
      async function run() {
        if (busy || finished) return; busy = true; runs++; got = new Set(); trail = []; crash = null; msg.hidden = true;
        const J = judge(), stopX = Math.min(J.wall ? J.wall[0] : 10, J.off != null ? J.off : 10), fn = f();
        stage.querySelectorAll('button, input').forEach(b => { b.disabled = true; });
        await tween(2000 * stopX / 10 + 200, k => { const xx = stopX * k; runner = [xx, fn(xx)]; trail.push(runner); M.stars.forEach(([sx0], i) => { if (xx >= sx0 && J.stars[i]) { if (!got.has(i)) ctx.sound && ctx.sound(880 + i * 120); got.add(i); } }); draw(); }, ctx);
        if (J.wall) crash = { x: J.wall[0] }; draw();
        stage.querySelectorAll('button, input').forEach(b => { b.disabled = false; }); busy = false;
        const all = J.stars.every(Boolean) && !J.wall && J.off == null;
        if (all) return win();
        const missed = J.stars.filter(s => !s).length;
        say(J.wall ? T(`The runner hit the wall at x = ${J.wall[0]}: there the track is at y = ${fmt(fn(J.wall[0]), 2)}, inside the wall (${J.wall[1]} to ${J.wall[2]}).`, 'اصطدم العدّاء بالجدار.') : J.off != null ? T(`The track leaves the world near x = ${fmt(J.off, 1)} — it gets too ${fn(J.off) > Y1 ? 'high' : 'low'}.`, 'خرج المسار من العالم.') : T(`${missed} star${missed > 1 ? 's' : ''} missed. Check the value of your function at each star's x.`, 'فاتتك نجوم.'), 'is-no');
      }
      function win() { finished = true; const part = Math.max(0.5, 1 - 0.15 * (runs - 1)); say(`<b>${T('Every star collected!', 'جمعت كل النجوم!')}</b> ${M.why}`, 'is-ok'); stage.querySelectorAll('[data-run],[data-hint],[data-give],input').forEach(b => { b.disabled = true; }); done(result(ctx, true, part, M.concept, M.learned)); }
      stage.querySelector('[data-run]').onclick = run;
      stage.querySelector('[data-hint]').onclick = () => say(M.hint);
      stage.querySelector('[data-give]').onclick = async () => { if (busy || finished) return; Object.assign(p, M.sol); spec.forEach(s => { const r = stage.querySelector(`[data-r="${s.id}"]`); r.value = p[s.id]; stage.querySelector(`[data-out="${s.id}"]`).textContent = fmt(p[s.id], s.dp); }); draw(); finished = true; busy = true; runs++;
        const fn = f(); await tween(2000, k => { runner = [10 * k, fn(10 * k)]; trail.push(runner); M.stars.forEach(([x0], i) => { if (10 * k >= x0) got.add(i); }); draw(); }, ctx);
        say(`${T('One track that works', 'مسار ينجح')}: <b>${esc(eq(M.kind, p))}</b>. ${M.why}`); done(result(ctx, false, 0.2, M.concept, M.learned)); };
      ctx.cleanup(() => S.destroy());
      // exposed for the end-to-end tests: set parameters and judge without animating
      stage.__gs = { set: q => { Object.assign(p, q); draw(); }, judge, run };
    });
  }
  window.GSTUDIO.register('func', { play });
})();
