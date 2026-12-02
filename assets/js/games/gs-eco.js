/* Ecosystem Builder — a living meadow of grass, rabbits and foxes. One season = one step of a simple predator–prey
   model with a renewable food supply (grass grows logistically towards a carrying capacity set by the rain; rabbits
   eat grass and are born in proportion to what they eat; foxes eat rabbits and are born in proportion to what they eat;
   both die at a steady rate). The same numbers drive the meadow animation, the population graph and every verdict.
   It is a teaching model: it shows how cause and effect ripple through a food web — not a prediction for a real field. */
(function () {
  'use strict';
  const { T, esc, colors, canvas, slider, bindSliders, fmt, result, still } = window.GSTUDIO.kit;
  const P = { g: 0.5, e: 3.5, b: 0.4, dr: 0.2, p: 0.8, c: 0.5, df: 0.2, hg: 250, hr: 40, K: 1000 };
  function sim(G, R, F, rain, N) { const out = [[G, R, F]];
    for (let t = 0; t < N; t++) { const fG = G / (G + P.hg), fR = R / (R + P.hr), eaten = P.e * R * fG, rBirth = P.b * R * fG, rDeath = P.dr * R, pred = P.p * F * fR, fBirth = P.c * pred, fDeath = P.df * F;
      G = Math.max(0, G + rain * P.g * G * (1 - G / P.K) - eaten); if (G < 20) G += 20 * rain; R = Math.max(0, R + rBirth - rDeath - pred); F = Math.max(0, F + fBirth - fDeath); if (R < 1) R = 0; if (F < 0.5) F = 0; out.push([G, R, F]); }
    return out; }
  const RAIN = { 0.45: T('drought', 'جفاف'), 1: T('normal rain', 'مطر عادي'), 1.4: T('wet year', 'سنة ممطرة') };

  function play(stage, M, ctx) { return M.kind === 'chain' ? chain(stage, M, ctx) : M.kind === 'predict' ? predict(stage, M, ctx) : manage(stage, M, ctx); }

  // a meadow + graph view shared by the missions
  function view(stage, host, label) {
    const S = canvas(host, 820, 360, label), C = colors(stage); let hist = null, upto = 0;
    const seeds = Array.from({ length: 220 }, (_, i) => [((i * 97) % 389) / 389, ((i * 53) % 211) / 211]);
    function draw() { const g = S.g; g.clearRect(0, 0, 820, 360);
      const [G, R, F] = hist ? hist[upto] : pre;
      // meadow
      const sky = g.createLinearGradient(0, 0, 0, 360); sky.addColorStop(0, C.dark ? '#13203a' : '#e4f1fb'); sky.addColorStop(1, C.dark ? '#0c1426' : '#f5f9fe'); g.fillStyle = sky; g.fillRect(0, 0, 400, 360);
      const soil = C.dark ? '#2b2418' : '#d9c7a3', lush = C.dark ? '#2f7a4c' : '#4fa36b'; g.fillStyle = soil; g.fillRect(0, 60, 400, 300);
      const n = Math.round(G / 1000 * seeds.length); for (let i = 0; i < n; i++) { const [a, b] = seeds[i], x = 10 + a * 380, y = 70 + b * 280; g.strokeStyle = lush; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x - 3, y - 4); g.moveTo(x, y + 6); g.lineTo(x + 3, y - 5); g.moveTo(x, y + 6); g.lineTo(x, y - 7); g.stroke(); }
      const t = performance.now() / 1000, drawA = (k, max, col, size, ear) => { for (let i = 0; i < Math.min(max, k); i++) { const a = seeds[(i * 7 + 3) % seeds.length], x = 20 + ((a[0] * 360 + (still() ? 0 : Math.sin(t * .6 + i) * 6)) % 360), y = 90 + a[1] * 250 + (still() ? 0 : Math.cos(t * .5 + i * 1.3) * 4);
        g.fillStyle = col; g.beginPath(); g.ellipse(x, y, size, size * .7, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + size * .9, y - size * .4, size * .5, 0, 7); g.fill(); if (ear) { g.fillRect(x + size * .8, y - size * 1.4, 2, size * .8); } } };
      drawA(Math.round(R / 2), 90, C.dark ? '#e9e4da' : '#8a7a68', 4, true); drawA(Math.round(F), 30, '#e0743c', 6, false);
      g.fillStyle = C.ink; g.font = '600 13px ui-sans-serif, system-ui'; g.textAlign = 'left'; g.fillText(hist ? `${T('Season', 'الموسم')} ${upto}` : T('Set up the meadow', 'جهّز المرج'), 14, 26);
      g.font = '500 12px ui-monospace, monospace'; g.fillStyle = C.mut; g.fillText(`🌿 ${Math.round(G)}  🐇 ${Math.round(R)}  🦊 ${fmt(F, 1)}`, 14, 46);
      // graph
      const gx = 430, gw = 370, gy0 = 30, gy1 = 320, N = hist ? hist.length - 1 : 40, mx = Math.max(150, ...(hist || [[0, 0, 0]]).map(h => Math.max(h[0] / 5, h[1], h[2] * 4))), X = i => gx + i / N * gw, Y = v => gy1 - v / mx * (gy1 - gy0);
      g.fillStyle = C.dark ? '#0d1530' : '#f2f6fd'; g.fillRect(gx - 10, 0, 400, 360); g.strokeStyle = C.line; g.lineWidth = 1; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(gx, gy0 + i * (gy1 - gy0) / 4); g.lineTo(gx + gw, gy0 + i * (gy1 - gy0) / 4); g.stroke(); }
      if (M_band) { g.fillStyle = C.gold; g.globalAlpha = .14; g.fillRect(X(M_band.from), Y(M_band.hi), X(M_band.to) - X(M_band.from), Y(M_band.lo) - Y(M_band.hi)); g.globalAlpha = 1; }
      if (hist) [[0, 1 / 5, lush, T('grass ÷ 5', 'العشب ÷ ٥')], [1, 1, C.dark ? '#e9e4da' : '#7a6a58', T('rabbits', 'الأرانب')], [2, 4, '#e0743c', T('foxes × 4', 'الثعالب × ٤')]].forEach(([k, s, col, lab], j) => { g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i <= upto; i++) { const v = hist[i][k] * s; i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)); } g.stroke(); g.fillStyle = col; g.font = '600 11px ui-sans-serif'; g.fillText(lab, gx + j * 120, 18); });
      g.fillStyle = C.mut; g.font = '500 10px ui-monospace'; g.textAlign = 'center'; for (let i = 0; i <= N; i += 10) g.fillText(i, X(i), gy1 + 14); g.fillText(T('seasons', 'المواسم'), gx + gw / 2, gy1 + 30); }
    let M_band = null, pre = [600, 0, 0];
    S.redraw = draw; draw();
    return { S, draw, preview(v) { pre = v; if (!hist) draw(); }, set(h) { hist = h; upto = 0; draw(); }, step(i) { upto = i; draw(); }, band(b) { M_band = b; draw(); } };
  }
  async function animate(V, hist, ctx) { V.set(hist); const per = still() ? 0 : 70; for (let i = 0; i < hist.length; i++) { V.step(i); if (per) await ctx.wait(per); if (ctx.gone()) return; } }

  function manage(stage, M, ctx) {
    return new Promise(done => {
      const spec = [{ id: 'R', label: T('rabbits to release', 'الأرانب'), min: 5, max: 150, step: 5, val: M.R0 || 80 }, { id: 'F', label: T('foxes to release', 'الثعالب'), min: 0, max: 30, step: 1, val: M.F0 != null ? M.F0 : 0 }];
      const p = { R: spec[0].val, F: spec[1].val }; let tries = 0, busy = false, finished = false;
      stage.innerHTML = `<div class="gp-q"><b>${esc(M.prompt)}</b><small>${T('Weather', 'الطقس')}: <b>${RAIN[M.rain]}</b> · ${T('the meadow starts with 600 units of grass', 'يبدأ المرج بـ٦٠٠ وحدة عشب')} · ${T('a simplified teaching model', 'نموذج تعليمي مبسّط')}</small></div>
        <div class="gs-world gs-eco"></div><div class="gs-ctl">${spec.map(slider).join('')}</div>
        <div class="gp-row gp-row--c"><button type="button" class="gp-btn" data-go>${T('Run', 'شغّل')} ${M.N} ${T('seasons', 'موسمًا')} <span aria-hidden="true">▶</span></button><button type="button" class="gp-btn gp-btn--ghost" data-hint>${T('Hint', 'تلميح')}</button><button type="button" class="gp-btn gp-btn--ghost" data-give>${T('Show me', 'أرني')}</button></div><p class="gp-explain gs-msg" hidden></p>`;
      const V = view(stage, stage.querySelector('.gs-eco'), T('The meadow and its population graph', 'المرج ورسم أعداده')), msg = stage.querySelector('.gs-msg');
      if (M.band) V.band(M.band); V.preview([600, p.R, p.F]);
      const say = (h, c) => { msg.hidden = false; msg.innerHTML = h; msg.className = 'gp-explain gs-msg ' + (c || ''); };
      const verdict = h => { if (M.band) { const bad = h.slice(M.band.from, M.band.to + 1).findIndex(x => x[1] < M.band.lo || x[1] > M.band.hi); return bad < 0 ? { ok: true } : { ok: false, why: T(`In season ${M.band.from + bad} the rabbits were ${Math.round(h[M.band.from + bad][1])} — outside ${M.band.lo}–${M.band.hi}.`, 'خرجت الأرانب عن النطاق.') }; }
        const i = h.findIndex(x => x[1] < 1 || x[2] < 0.5 || x[0] < 1); return i < 0 ? { ok: true } : { ok: false, why: h[i][2] < 0.5 && h[i][1] >= 1 ? T(`The foxes died out in season ${i}: there were not enough rabbits to feed them.`, 'انقرضت الثعالب.') : h[i][1] < 1 ? T(`The rabbits died out in season ${i} — ${h[Math.max(0, i - 3)][2] > 8 ? 'too many foxes hunted them' : 'the grass could not feed them'}.`, 'انقرضت الأرانب.') : T(`The grass was eaten bare in season ${i}.`, 'نفد العشب.') }; };
      bindSliders(stage, spec, (id, v) => { if (!busy && !finished) { p[id] = v; V.preview([600, p.R, p.F]); } });
      async function go(show) { if (busy || (finished && !show)) return; busy = true; tries++; msg.hidden = true; stage.querySelectorAll('button, input').forEach(b => { b.disabled = true; });
        const h = sim(600, p.R, p.F, M.rain, M.N), v = verdict(h); await animate(V, h, ctx); busy = false; stage.querySelectorAll('button, input').forEach(b => { b.disabled = finished; });
        if (show) return; if (v.ok) { finished = true; stage.querySelectorAll('button, input').forEach(b => { b.disabled = true; }); say(`<b>${T('The meadow is in balance!', 'المرج متوازن!')}</b> ${M.why}`, 'is-ok'); return done(result(ctx, true, Math.max(0.5, 1 - 0.15 * (tries - 1)), M.concept, M.learned)); }
        say(v.why + ' ' + T('Adjust and run again.', 'عدّل وأعد التشغيل.'), 'is-no'); }
      stage.querySelector('[data-go]').onclick = () => go(false);
      stage.querySelector('[data-hint]').onclick = () => say(M.hint);
      stage.querySelector('[data-give]').onclick = async () => { if (busy || finished) return; finished = true; Object.assign(p, M.sol); spec.forEach(s => { stage.querySelector(`[data-r="${s.id}"]`).value = p[s.id]; stage.querySelector(`[data-out="${s.id}"]`).textContent = p[s.id]; }); await go(true); say(`${T('One balance that works', 'توازن ينجح')}: ${p.R} ${T('rabbits and', 'أرانب و')} ${p.F} ${T('foxes', 'ثعالب')}. ${M.why}`); done(result(ctx, false, 0.2, M.concept, M.learned)); };
      ctx.cleanup(() => V.S.destroy());
      stage.__gs = { set: q => Object.assign(p, q), sim: () => sim(600, p.R, p.F, M.rain, M.N), verdict: () => verdict(sim(600, p.R, p.F, M.rain, M.N)), go };
    });
  }

  function predict(stage, M, ctx) {
    return new Promise(done => {
      let picked = null;
      stage.innerHTML = `<div class="gp-q"><b>${esc(M.prompt)}</b><small>${esc(M.q)}</small></div><div class="gs-opts">${M.opts.map((o, i) => `<button type="button" class="gs-opt" data-o="${i}">${esc(o)}</button>`).join('')}</div>
        <div class="gs-world gs-eco" hidden></div><p class="gp-explain gs-msg" hidden></p><div class="gp-row gp-row--c"><button type="button" class="gp-btn" data-next hidden>${T('Continue', 'متابعة')} →</button></div>`;
      const msg = stage.querySelector('.gs-msg'), host = stage.querySelector('.gs-eco'); let V = null;
      stage.addEventListener('click', async e => { const b = e.target.closest('[data-o]');
        if (b && picked == null) { picked = +b.dataset.o; const right = picked === M.ans; stage.querySelectorAll('[data-o]').forEach((x, i) => { x.disabled = true; x.classList.toggle('is-ok', i === M.ans); x.classList.toggle('is-no', i === picked && !right); }); ctx.feedback(right);
          host.hidden = false; V = view(stage, host, T('What actually happens', 'ما يحدث فعلًا')); ctx.cleanup(() => V.S.destroy()); await animate(V, sim(600, M.R, M.F, M.rain, M.N), ctx);
          msg.hidden = false; msg.className = 'gp-explain gs-msg ' + (right ? 'is-ok' : 'is-no'); msg.innerHTML = `<b>${right ? T('Your prediction matched the model.', 'توقعك طابق النموذج.') : T('The model shows something different.', 'النموذج يُظهر شيئًا مختلفًا.')}</b> ${M.why}`; const n = stage.querySelector('[data-next]'); n.hidden = false; n.focus({ preventScroll: true }); return; }
        if (e.target.closest('[data-next]')) done({ ok: picked === M.ans, part: picked === M.ans ? 1 : 0.3, concept: M.concept, learned: M.learned }); });
      stage.__gs = { pick: i => stage.querySelector(`[data-o="${i}"]`).click() };
    });
  }

  function chain(stage, M, ctx) {
    return new Promise(done => {
      const items = M.items.slice().sort(() => Math.random() - .5), order = []; let finished = false;
      stage.innerHTML = `<div class="gp-q"><b>${esc(M.prompt)}</b><small>${T('Tap them in order: what is eaten first, then what eats it… The arrows show where the energy goes.', 'اضغطها بالترتيب.')}</small></div><div class="gs-chain"></div><p class="gp-explain gs-msg" hidden></p><div class="gp-row gp-row--c"><button type="button" class="gp-btn gp-btn--ghost" data-undo>${T('Undo', 'تراجع')}</button></div>`;
      const box = stage.querySelector('.gs-chain'), msg = stage.querySelector('.gs-msg');
      function draw() { box.innerHTML = `<div class="gs-chain__pool">${items.map(it => `<button type="button" class="gs-org" data-it="${esc(it[0])}" ${order.includes(it[0]) || finished ? 'disabled' : ''}><span aria-hidden="true">${it[1]}</span>${esc(it[2])}</button>`).join('')}</div><ol class="gs-chain__line">${order.map(id => { const it = M.items.find(x => x[0] === id); return `<li><span aria-hidden="true">${it[1]}</span>${esc(it[2])}</li>`; }).join('<li class="gs-arrow" aria-hidden="true">→</li>')}</ol>`; }
      draw();
      stage.addEventListener('click', e => { if (finished) return; const b = e.target.closest('[data-it]'); if (b) { order.push(b.dataset.it); draw();
          if (order.length === M.items.length) { finished = true; const right = order.every((id, i) => id === M.items[i][0]); draw(); msg.hidden = false; msg.className = 'gp-explain gs-msg ' + (right ? 'is-ok' : 'is-no'); msg.innerHTML = `<b>${right ? T('That is the chain.', 'هذه هي السلسلة.') : T('Not quite — the correct chain is', 'ليس تمامًا — السلسلة الصحيحة') + ': ' + M.items.map(x => x[2]).join(' → ')}</b> ${M.why}`; done(result(ctx, right, right ? 1 : 0.3, M.concept, M.learned)); } return; }
        if (e.target.closest('[data-undo]')) { order.pop(); draw(); } });
      stage.__gs = { tap: id => box.querySelector(`[data-it="${id}"]`).click() };
    });
  }
  window.GSTUDIO.register('eco', { play, sim });
})();
