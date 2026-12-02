/* ERLY — Learning Games on the student dashboard (v50: "the arcade portal").
   A dark stage that previews the game hall it opens: a living starfield, the ten game worlds orbiting a glowing core
   (each one a link that starts its game), the student's own numbers, and one big "Open Learning Games" button.
   Reads only the games' own local record ("erly-games-v1"). Nothing here measures, scores or infers anything.
   Motion: one requestAnimationFrame loop, paused when the portal is off-screen or the tab is hidden; reduced motion →
   a still, complete picture. */
(function () {
  'use strict';
  const box = document.getElementById('lgHome'); if (!box || !window.GMART) return;
  const T = (en, ar) => (window.I18N ? I18N.t(en, ar) : en);
  const A = window.GMART;
  // [game id, category, game title, category name]
  const G = [
    ['comprehend', 'reading', ['Read & Reason', 'اقرأ واستنتج'], ['Reading', 'القراءة']],
    ['words', 'vocab', ['Word Builder', 'بنّاء الكلمات'], ['Vocabulary', 'المفردات']],
    ['sequence', 'memory', ['Glow Sequence', 'تسلسل الضوء'], ['Memory', 'الذاكرة']],
    ['plan', 'planning', ['Plan It', 'خطّط لها'], ['Planning', 'التخطيط']],
    ['switch', 'attention', ['Switch!', 'بدّل!'], ['Focus', 'التركيز']],
    ['listen', 'listening', ['Listen & Tap', 'استمع واضغط'], ['Listening', 'الاستماع']],
    ['spark', 'writing', ['Story Spark', 'شرارة القصة'], ['Writing', 'الكتابة']],
    ['rotate', 'spatial', ['Rotate 3D', 'تدوير ثلاثي الأبعاد'], ['Spatial 3D', 'المكاني']],
    ['pattern', 'pattern', ['Pattern Seeker', 'باحث الأنماط'], ['Patterns', 'الأنماط']],
    ['hanoi', 'problem', ['Tower Shift', 'نقل البرج'], ['Problem-solving', 'حل المشكلات']]
  ];
  const EXTRA = { order: ['reading', ['Sentence Flow', 'تسلسل الجمل']], chunk: ['memory', ['Chunk It', 'جزّئها']] };
  const L = p => T(p[0], p[1]);
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('a11y-still');
  function sessions() { try { const s = JSON.parse(localStorage.getItem('erly-games-v1') || 'null'); return s && Array.isArray(s.sessions) ? s.sessions : []; } catch (e) { return []; } }
  const info = id => { const g = G.find(x => x[0] === id); if (g) return { cat: g[1], title: L(g[2]) }; const e = EXTRA[id]; return e ? { cat: e[0], title: L(e[1]) } : null; };

  let loop = null;
  function render() {
    if (loop) loop.stop();
    const S = sessions(), tried = new Set(S.map(x => x.g)), cats = new Set(S.map(x => (info(x.g) || {}).cat).filter(Boolean));
    const last = S.length ? info(S[S.length - 1].g) : null, lastId = S.length ? S[S.length - 1].g : null;
    const fresh = G.find(g => !tried.has(g[0])) || G[0];
    const stat = (n, of, lab) => `<li><b data-count="${n}">${reduced() ? n : 0}</b>${of ? `<i>/${of}</i>` : ''}<span>${lab}</span></li>`;
    box.innerHTML = `<div class="gx-portal" aria-labelledby="gxTitle">
      <canvas class="gx-sky" aria-hidden="true"></canvas>
      <div class="gx-copy">
        <p class="gx-k"><span class="gx-live" aria-hidden="true"></span>${T('The game hall is open', 'قاعة الألعاب مفتوحة')}</p>
        <h3 class="gx-title" id="gxTitle">${T('Ten worlds', 'عشرة عوالم')} <em>${T('of play', 'للعب')}</em></h3>
        <p class="gx-lead">${T('Twelve short games — reading, words, memory, planning, focus, listening, writing, 3D thinking, patterns and puzzles. Practice, not a test: nothing is scored or shared.', 'اثنتا عشرة لعبة قصيرة. تدريب لا اختبار: لا شيء يُقيَّم أو يُشارك.')}</p>
        <ul class="gx-stats" aria-label="${T('Your games so far', 'ألعابك حتى الآن')}">${stat(S.length, 0, T('sessions played', 'جلسات'))}${stat(tried.size, 12, T('games tried', 'ألعاب جرّبتها'))}${stat(cats.size, 10, T('worlds explored', 'عوالم استكشفتها'))}</ul>
        <div class="gx-actions">
          <a class="gx-go" href="games.html"><span class="gx-go__ic">${A.icon('pad')}</span><span class="gx-go__t">${T('Open Learning Games', 'افتح ألعاب التعلّم')}</span><span class="gx-go__arrow" aria-hidden="true">→</span><span class="gx-go__shine" aria-hidden="true"></span></a>
          ${last ? `<a class="gx-cont" href="games.html?play=${lastId}">${A.orb(last.cat, 'gx-orb--sm')}<span><small>${T('Continue', 'تابع')}</small>${last.title}</span></a>`
            : `<a class="gx-cont" href="games.html?play=${fresh[0]}">${A.orb(fresh[1], 'gx-orb--sm')}<span><small>${T('Quick start', 'ابدأ سريعًا')}</small>${L(fresh[2])}</span></a>`}
        </div>
      </div>
      <div class="gx-orbit" role="list" aria-label="${T('The ten game worlds', 'عوالم الألعاب العشرة')}">
        <div class="gx-ring gx-ring--a" aria-hidden="true"></div><div class="gx-ring gx-ring--b" aria-hidden="true"></div>
        <div class="gx-core" aria-hidden="true"><span class="gx-core__glow"></span>${A.icon('pad', 'gx-core__ic')}</div>
        ${G.map(g => `<a class="gx-world${tried.has(g[0]) ? ' is-played' : ''}" role="listitem" href="games.html?play=${g[0]}" style="--c1:${A.PAL[g[1]][0]};--c2:${A.PAL[g[1]][1]}" aria-label="${L(g[3])}: ${T('play', 'العب')} ${L(g[2])}">${A.orb(g[1])}<span class="gx-tag"><b>${L(g[2])}</b><small>${L(g[3])}${tried.has(g[0]) ? ' · ' + T('played', 'لعبتها') : ''}</small></span></a>`).join('')}
      </div>
    </div>`;
    loop = animate(box.querySelector('.gx-portal'));
  }

  function animate(root) {
    const cv = root.querySelector('.gx-sky'), g = cv.getContext('2d'), orbit = root.querySelector('.gx-orbit'), worlds = [...root.querySelectorAll('.gx-world')];
    let W = 0, H = 0, dpr = 1, raf = 0, on = false, vis = true, t0 = performance.now(), spin = 0, hover = false, lastT = 0, counted = false;
    const N = 160, stars = Array.from({ length: N }, (_, i) => ({ x: Math.random(), y: Math.random(), z: 0.25 + Math.random() * 0.75, p: Math.random() * 6.28, hue: [228, 260, 300, 190][i % 4] }));
    let shoot = null;
    const fit = () => { const r = root.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); };
    function sky(t) {
      g.clearRect(0, 0, W, H);
      // two slow nebula clouds in the palette's violet and teal
      const n1 = g.createRadialGradient(W * (0.72 + 0.03 * Math.sin(t * 0.07)), H * 0.38, 10, W * 0.72, H * 0.38, W * 0.5); n1.addColorStop(0, 'rgba(152,169,255,.22)'); n1.addColorStop(0.5, 'rgba(197,154,246,.08)'); n1.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = n1; g.fillRect(0, 0, W, H);
      const n2 = g.createRadialGradient(W * 0.12, H * (0.9 + 0.03 * Math.cos(t * 0.05)), 10, W * 0.12, H * 0.9, W * 0.45); n2.addColorStop(0, 'rgba(0,204,196,.13)'); n2.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = n2; g.fillRect(0, 0, W, H);
      for (const s of stars) { const x = ((s.x * W - t * 6 * s.z) % W + W) % W, y = s.y * H, a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.8 + s.z) + s.p)) * s.z;
        g.fillStyle = `hsla(${s.hue}, 90%, 88%, ${a})`; g.beginPath(); g.arc(x, y, 0.5 + s.z * 1.1, 0, 6.29); g.fill(); }
      // an occasional shooting star
      if (!shoot && Math.random() < 0.004) shoot = { x: Math.random() * W * 0.7, y: Math.random() * H * 0.4, life: 0 };
      if (shoot) { shoot.life += 0.016; const k = shoot.life / 0.9, x = shoot.x + k * 260, y = shoot.y + k * 90; const lg = g.createLinearGradient(x - 90, y - 31, x, y); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, `rgba(255,255,255,${0.85 * (1 - k)})`); g.strokeStyle = lg; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 90, y - 31); g.lineTo(x, y); g.stroke(); if (k >= 1) shoot = null; }
    }
    // the worlds ride a tilted ellipse; depth sets size, brightness and stacking, so they pass in front of and behind the core
    function place(a) {
      const r = orbit.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2, rx = r.width * 0.43, ry = r.height * 0.3;
      worlds.forEach((w, i) => { const th = a + i / worlds.length * Math.PI * 2, d = (Math.sin(th) + 1) / 2, s = 0.62 + d * 0.5;
        w.style.transform = `translate(${(cx + Math.cos(th) * rx).toFixed(1)}px, ${(cy + Math.sin(th) * ry).toFixed(1)}px) translate(-50%, -50%) scale(${s.toFixed(3)})`;
        w.style.zIndex = String(10 + Math.round(d * 20)); w.style.setProperty('--d', d.toFixed(3)); });
    }
    function count() { if (counted) return; counted = true; root.querySelectorAll('[data-count]').forEach(el => { const n = +el.dataset.count, st = performance.now(); if (reduced() || !n) { el.textContent = n; return; } const step = now => { const k = Math.min(1, (now - st) / 1100), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(n * e); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }); }
    function frame(now) { raf = 0; const t = (now - t0) / 1000, dt = Math.min(0.05, (now - (lastT || now)) / 1000); lastT = now;
      if (!hover) spin += dt * 0.16; sky(t); place(spin); if (on && vis) raf = requestAnimationFrame(frame); }
    const start = () => { if (raf || reduced()) return; lastT = 0; raf = requestAnimationFrame(frame); };
    const still = () => { fit(); sky(4); place(0.35); };
    fit(); still();
    const ro = new ResizeObserver(() => { fit(); if (!raf) still(); }); ro.observe(root);
    const io = new IntersectionObserver(es => { on = es[0].isIntersecting; if (on) { root.classList.add('is-in'); count(); start(); } }, { threshold: 0.15 }); io.observe(root);
    const onVis = () => { vis = !document.hidden; if (vis && on) start(); }; document.addEventListener('visibilitychange', onVis);
    // pointing at a world (or focusing it with the keyboard) pauses the orbit so it can be clicked
    orbit.addEventListener('pointerover', e => { if (e.target.closest('.gx-world')) hover = true; }); orbit.addEventListener('pointerout', e => { if (e.target.closest('.gx-world')) hover = false; });
    orbit.addEventListener('focusin', () => { hover = true; }); orbit.addEventListener('focusout', () => { hover = false; });
    // a gentle parallax tilt of the whole orbit with the pointer (fine pointers only)
    if (matchMedia('(pointer: fine)').matches) root.addEventListener('pointermove', e => { if (reduced()) return; const r = root.getBoundingClientRect(); orbit.style.setProperty('--tx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3)); orbit.style.setProperty('--ty', ((e.clientY - r.top) / r.height - 0.5).toFixed(3)); });
    return { stop() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); } };
  }

  render();
  if (window.I18N && I18N.onChange) I18N.onChange(render);
  window.addEventListener('storage', e => { if (e.key === 'erly-games-v1') render(); });
  window.addEventListener('pageshow', e => { if (e.persisted) render(); });
})();
