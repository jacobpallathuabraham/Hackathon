/* Chance Lab — predict, then experiment. Each mission asks for a theoretical probability, explains it, then lets the
   student run 10, 100 or 1000 real (pseudo-random) trials and watch two things side by side: the distribution of
   outcomes against the theoretical one, and the running relative frequency of the event settling towards the
   theoretical probability. Experimental and theoretical values are always labelled separately. No betting, no stakes. */
(function () {
  'use strict';
  const { T, esc, colors, canvas, fmt, result, still } = window.GSTUDIO.kit;
  const R = Math.random, d6 = () => 1 + Math.floor(R() * 6);
  const C2 = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
  // each experiment: outcome labels, theoretical distribution, one trial → outcome index, the event (set of indices)
  const EXP = {
    die1: { lab: ['1', '2', '3', '4', '5', '6'], th: Array(6).fill(1 / 6), trial: () => d6() - 1, ev: [1, 2, 4], evName: T('a prime (2, 3 or 5)', 'عدد أولي') },
    coin3: { lab: ['0H', '1H', '2H', '3H'], th: [1, 3, 3, 1].map(x => x / 8), trial: () => (R() < .5) + (R() < .5) + (R() < .5), ev: [2, 3], evName: T('at least 2 heads', 'وجهان على الأقل') },
    dice2: { lab: Array.from({ length: 11 }, (_, i) => String(i + 2)), th: Array.from({ length: 11 }, (_, i) => (6 - Math.abs(i + 2 - 7)) / 36), trial: () => d6() + d6() - 2, ev: [5], evName: T('a total of 7', 'مجموع ٧') },
    spin2: { lab: ['0 blue', '1 blue', '2 blue'], th: [0.5625, 0.375, 0.0625], trial: () => (R() < .25) + (R() < .25), ev: [2], evName: T('blue both times', 'أزرق في المرتين') },
    bag: { lab: ['0 red', '1 red', '2 red'], th: [C2(2, 2), C2(3, 1) * C2(2, 1), C2(3, 2)].map(x => x / C2(5, 2)), trial: () => { const b = ['r', 'r', 'r', 'b', 'b']; const i = Math.floor(R() * 5), a = b.splice(i, 1)[0], c = b[Math.floor(R() * 4)]; return (a === 'r') + (c === 'r'); }, ev: [2], evName: T('both red', 'كلتاهما حمراء') },
    cards: { lab: [T('heart or king', 'قلب أو ملك'), T('neither', 'لا هذا ولا ذاك')], th: [16 / 52, 36 / 52], trial: () => { const c = Math.floor(R() * 52), suit = Math.floor(c / 13), rank = c % 13; return suit === 0 || rank === 12 ? 0 : 1; }, ev: [0], evName: T('a heart or a king', 'قلب أو ملك') }
  };

  function play(stage, M, ctx) {
    return new Promise(done => {
      const E = EXP[M.exp], counts = Array(E.lab.length).fill(0), run = []; let n = 0, evN = 0, picked = null, last = null, finished = false;
      const theo = E.ev.reduce((s, i) => s + E.th[i], 0);
      stage.innerHTML = `<div class="gp-q"><b>${esc(M.prompt)}</b><small>${esc(M.q)}</small></div>
        <div class="gs-opts" role="group" aria-label="${T('Your prediction', 'توقعك')}">${M.opts.map((o, i) => `<button type="button" class="gs-opt" data-o="${i}">${esc(o)}</button>`).join('')}</div>
        <p class="gp-explain gs-msg" hidden></p>
        <div class="gs-lab" hidden><div class="gs-world gs-chance"></div>
          <div class="gp-row gp-row--c"><span class="gs-k">${T('Run the experiment', 'شغّل التجربة')}:</span><button type="button" class="gp-btn gp-btn--ghost" data-n="10">+10</button><button type="button" class="gp-btn gp-btn--ghost" data-n="100">+100</button><button type="button" class="gp-btn gp-btn--ghost" data-n="1000">+1000</button><button type="button" class="gp-btn gp-btn--ghost" data-reset>${T('Reset', 'إعادة')}</button></div>
          <div class="gs-eq" aria-live="polite"></div>
          <div class="gp-row gp-row--c"><button type="button" class="gp-btn" data-next disabled>${T('Continue', 'متابعة')} <span aria-hidden="true">→</span></button></div></div>`;
      const msg = stage.querySelector('.gs-msg'), lab = stage.querySelector('.gs-lab'), eqEl = stage.querySelector('.gs-eq');
      let S = null, C = null;
      stage.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
        if (picked != null) return; picked = +b.dataset.o; const right = picked === M.ans;
        stage.querySelectorAll('[data-o]').forEach((x, i) => { x.disabled = true; x.classList.toggle('is-ok', i === M.ans); x.classList.toggle('is-no', i === picked && !right); });
        msg.hidden = false; msg.className = 'gp-explain gs-msg ' + (right ? 'is-ok' : 'is-no'); msg.innerHTML = `<b>${right ? T('Correct.', 'صحيح.') : T('Not quite.', 'ليس تمامًا.')}</b> ${M.why} <br><small>${T('Theoretical probability', 'الاحتمال النظري')}: <b>${fmt(theo, 4)}</b>. ${T('Now test it: run at least 100 trials.', 'اختبره الآن: شغّل ١٠٠ محاولة على الأقل.')}</small>`;
        ctx.feedback(right); lab.hidden = false; S = canvas(stage.querySelector('.gs-chance'), 800, 360, T('Experimental results against theory', 'النتائج التجريبية مقابل النظرية')); C = colors(stage); S.redraw = draw; draw(); ctx.cleanup(() => S.destroy());
        setTimeout(() => stage.querySelector('[data-n="10"]').focus({ preventScroll: true }), 50);
      });
      function trials(k) { for (let i = 0; i < k; i++) { const o = E.trial(); counts[o]++; n++; if (E.ev.includes(o)) evN++; last = o; if (n <= 50 || n % Math.ceil(n / 300) === 0) run.push([n, evN / n]); } run.push([n, evN / n]); draw(); stage.querySelector('[data-next]').disabled = n < 100; }
      function draw() {
        const g = S.g; g.clearRect(0, 0, 800, 360); g.fillStyle = C.dark ? '#0d1530' : '#f2f6fd'; g.fillRect(0, 0, 800, 360);
        // left: distribution — bars = experiment, outlines = theory
        const k = E.lab.length, bx = 30, bw = 380, top = 40, base = 300, mx = Math.max(...E.th, ...counts.map(c => n ? c / n : 0)) * 1.15, w = bw / k;
        g.fillStyle = C.ink; g.font = '600 13px ui-sans-serif, system-ui'; g.textAlign = 'left'; g.fillText(T('Outcomes', 'النتائج'), bx, 24);
        for (let i = 0; i < k; i++) { const x = bx + i * w + 4, ex = n ? counts[i] / n : 0, inEv = E.ev.includes(i);
          g.fillStyle = inEv ? C.a1 : C.a2; g.globalAlpha = .85; g.fillRect(x, base - (ex / mx) * (base - top), w - 8, (ex / mx) * (base - top)); g.globalAlpha = 1;
          g.strokeStyle = C.gold; g.lineWidth = 2; g.setLineDash([5, 4]); g.strokeRect(x - 1, base - (E.th[i] / mx) * (base - top), w - 6, (E.th[i] / mx) * (base - top)); g.setLineDash([]);
          g.fillStyle = C.mut; g.font = '500 11px ui-monospace, monospace'; g.textAlign = 'center'; g.fillText(E.lab[i], x + (w - 8) / 2, base + 16); if (last === i && n) { g.fillStyle = C.ink; g.fillText('▲', x + (w - 8) / 2, base + 30); } }
        g.fillStyle = C.mut; g.font = '500 11px ui-sans-serif'; g.textAlign = 'left'; g.fillText(T('bars: experiment · dashed gold: theory · cyan: the event', 'الأعمدة: تجربة · الذهبي: نظري'), bx, 352);
        // right: running relative frequency of the event
        const rx = 450, rw = 320, ry0 = 40, ry1 = 300, Yp = v => ry1 - v * (ry1 - ry0), Xn = m => rx + Math.log10(Math.max(1, m)) / Math.log10(Math.max(1000, n)) * rw;
        g.fillStyle = C.ink; g.font = '600 13px ui-sans-serif'; g.textAlign = 'left'; g.fillText(T('Relative frequency of', 'التكرار النسبي لـ') + ' ' + E.evName, rx, 24);
        g.strokeStyle = C.line; g.lineWidth = 1; [0, .25, .5, .75, 1].forEach(v => { g.beginPath(); g.moveTo(rx, Yp(v)); g.lineTo(rx + rw, Yp(v)); g.stroke(); g.fillStyle = C.mut; g.font = '500 10px ui-monospace'; g.textAlign = 'right'; g.fillText(v, rx - 4, Yp(v) + 3); });
        g.strokeStyle = C.gold; g.setLineDash([6, 5]); g.lineWidth = 2; g.beginPath(); g.moveTo(rx, Yp(theo)); g.lineTo(rx + rw, Yp(theo)); g.stroke(); g.setLineDash([]); g.fillStyle = C.gold; g.textAlign = 'right'; g.font = '600 11px ui-monospace'; g.fillText(`${T('theory', 'النظري')} ${fmt(theo, 3)}`, rx + rw, Yp(theo) - 6);
        if (run.length > 1) { g.strokeStyle = C.a1; g.lineWidth = 2.5; g.beginPath(); run.forEach(([m, v], i) => (i ? g.lineTo(Xn(m), Yp(v)) : g.moveTo(Xn(m), Yp(v)))); g.stroke(); }
        g.fillStyle = C.mut; g.font = '500 10px ui-monospace'; g.textAlign = 'center'; [1, 10, 100, 1000].filter(m => m <= Math.max(1000, n)).forEach(m => g.fillText(m, Xn(m), ry1 + 14)); g.fillText(T('trials (log scale)', 'المحاولات'), rx + rw / 2, ry1 + 30);
        eqEl.innerHTML = `<b>${T('Experiment', 'التجربة')}: ${evN} / ${n} = ${n ? fmt(evN / n, 3) : '—'}</b><span>${T('Theory', 'النظرية')}: ${fmt(theo, 3)} · ${T('difference', 'الفرق')} ${n ? fmt(Math.abs(evN / n - theo), 3) : '—'}</span>`;
      }
      stage.addEventListener('click', e => {
        const b = e.target.closest('[data-n]'); if (b) { trials(+b.dataset.n); if (!still()) { b.classList.remove('gs-pulse'); void b.offsetWidth; b.classList.add('gs-pulse'); } return; }
        if (e.target.closest('[data-reset]')) { counts.fill(0); run.length = 0; n = 0; evN = 0; last = null; draw(); stage.querySelector('[data-next]').disabled = true; return; }
        if (e.target.closest('[data-next]') && !finished && n >= 100) { finished = true; const right = picked === M.ans;
          done({ ok: right, part: right ? 1 : 0.3, concept: M.concept, learned: `${M.learned} ${T('In your experiment', 'في تجربتك')}: ${evN}/${n} = ${fmt(evN / n, 3)} (${T('theory', 'النظري')} ${fmt(theo, 3)}).` }); }
      });
      stage.__gs = { pick: i => stage.querySelector(`[data-o="${i}"]`).click(), trials, stats: () => ({ n, evN, theo, counts: counts.slice(), th: E.th.slice() }) };
    });
  }
  window.GSTUDIO.register('chance', { play, EXP });
})();
