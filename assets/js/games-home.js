/* ERLY — Learning Games on the student dashboard (v55: "the game deck").
   Left: ten game tiles (one per skill area). Each tile has a pointer-following spotlight in its own colour, a lifting
   icon and a sliding "play" arrow; pressing a tile starts its game.
   Right: a stage that shows one game at a time — its geometric form, area, game, what you do and how long it takes.
   The stage follows the tile you point at or focus, and otherwise turns slowly through the ten areas on its own
   (paused while you are inside the deck, when the tab is hidden, and never with reduced motion). Each change is a
   real transition: the old scene leaves (scale + blur), the new one arrives, and the stage colour glides between
   the two areas' colours. Below: your own numbers (they count up once) and the Open Learning Games button.
   Reads only the games' own local record ("erly-games-v1"); nothing is measured, scored or inferred. */
(function () {
  'use strict';
  const box = document.getElementById('lgHome'); if (!box || !window.GMART) return;
  const T = (en, ar) => (window.I18N ? I18N.t(en, ar) : en);
  const A = window.GMART;
  const RM = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // [game id, category, game title, area name, minutes, what you do]
  const G = [
    ['comprehend', 'reading', ['Read & Reason', 'اقرأ واستنتج'], ['Reading', 'القراءة'], 5, ['Read a short academic passage, then find the answer and the evidence for it.', 'اقرأ نصاً أكاديمياً قصيراً ثم جد الإجابة ودليلها.']],
    ['words', 'vocab', ['Word Builder', 'بنّاء الكلمات'], ['Vocabulary', 'المفردات'], 4, ['Build academic words from their parts — prefixes, roots and suffixes.', 'ابنِ كلمات أكاديمية من أجزائها: السوابق والجذور واللواحق.']],
    ['sequence', 'memory', ['Glow Sequence', 'تسلسل الضوء'], ['Memory', 'الذاكرة'], 3, ['Watch the pads light up, then repeat the sequence.', 'شاهد الأزرار تضيء ثم كرّر التسلسل.']],
    ['plan', 'planning', ['Plan It', 'خطّط لها'], ['Planning', 'التخطيط'], 5, ['Put real study tasks in a workable order — some depend on others.', 'رتّب مهام دراسية حقيقية بترتيب عملي، فبعضها يعتمد على غيره.']],
    ['switch', 'attention', ['Switch!', 'بدّل!'], ['Focus', 'التركيز'], 3, ['Sort by shape or by colour — the rule changes as you go.', 'صنّف حسب الشكل أو اللون — القاعدة تتغيّر.']],
    ['listen', 'listening', ['Listen & Tap', 'استمع واضغط'], ['Listening', 'الاستماع'], 4, ['Follow spoken multi-step instructions. With sound off, they appear as text.', 'اتبع تعليمات من عدة خطوات. عند إيقاف الصوت تظهر نصاً.']],
    ['spark', 'writing', ['Story Spark', 'شرارة القصة'], ['Writing', 'الكتابة'], 6, ['A picture prompt and three spark words — plan quickly, then write a mini-story. No marking.', 'فكرة مصوّرة وثلاث كلمات محفّزة — خطّط بسرعة ثم اكتب قصة قصيرة. بلا تقييم.']],
    ['rotate', 'spatial', ['Rotate 3D', 'تدوير ثلاثي الأبعاد'], ['Spatial thinking', 'التفكير المكاني'], 4, ['Two 3D block shapes: the same shape turned, or its mirror image?', 'شكلان ثلاثيا الأبعاد: نفس الشكل مُداراً أم صورته في المرآة؟']],
    ['pattern', 'pattern', ['Pattern Seeker', 'باحث الأنماط'], ['Patterns', 'الأنماط'], 4, ['Spot the rule in a sequence of numbers or shapes and pick what comes next.', 'اكتشف القاعدة في تسلسل أرقام أو أشكال واختر التالي.']],
    ['hanoi', 'problem', ['Tower Shift', 'نقل البرج'], ['Problem-solving', 'حل المشكلات'], 6, ['Move a tower of discs peg by peg — break a big problem into smaller ones.', 'انقل برجاً من الأقراص عموداً بعد عمود — قسّم المشكلة الكبيرة إلى أصغر.']]
  ];
  const EXTRA = { order: ['reading', ['Sentence Flow', 'تسلسل الجمل']], chunk: ['memory', ['Chunk It', 'جزّئها']] };
  const L = p => T(p[0], p[1]);
  function sessions() { try { const s = JSON.parse(localStorage.getItem('erly-games-v1') || 'null'); return s && Array.isArray(s.sessions) ? s.sessions : []; } catch (e) { return []; } }
  const info = id => { const g = G.find(x => x[0] === id); if (g) return { cat: g[1], title: L(g[2]) }; const e = EXTRA[id]; return e ? { cat: e[0], title: L(e[1]) } : null; };
  const pad = n => String(n).padStart(2, '0');
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CYCLE = 4200;

  let cleanup = () => {};
  function render() {
    cleanup();
    const S = sessions(), tried = new Set(S.map(x => x.g)), cats = new Set(S.map(x => (info(x.g) || {}).cat).filter(Boolean));
    // v55: the deck counts only its own twelve skill games and ten areas — subject-game sessions are not part of "/ 12"
    const skillIds = new Set(G.map(g => g[0]).concat(Object.keys(EXTRA))), triedSkill = [...tried].filter(id => skillIds.has(id)).length;
    const lastId = S.length ? S[S.length - 1].g : null, last = lastId ? info(lastId) : null, fresh = G.find(g => !tried.has(g[0])) || G[0];
    const stat = (n, of, lab) => `<div class="gd-stat"><b><span data-count="${n}">${n}</span>${of ? `<i>/${of}</i>` : ''}</b><span>${lab}</span></div>`;
    const tile = (g, i) => `<li style="--d:${i}"><a class="gd-tile gx-c" href="games.html?play=${g[0]}" data-i="${i}" style="${A.cv(g[1])}">
        <span class="gd-no">${pad(i + 1)}</span><span class="gd-icw">${A.mark(g[1], 'gd-ico')}${tried.has(g[0]) ? `<span class="gd-done" title="${T('Played', 'لعبتها')}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.3 5 8.6l4.5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="sr-only">${T('played', 'لعبتها')}</span></span>` : ''}</span>
        <span class="gd-txt"><b>${L(g[3])}</b><small>${L(g[2])}</small></span>
        <span class="gd-go" aria-hidden="true">${arrow}</span></a></li>`;
    box.innerHTML = `<div class="gd">
      <div class="gd-deck">
        <p class="gd-head"><span>${T('Index', 'الفهرس')}</span><i aria-hidden="true"></i><span>${T('10 skill areas · + 7 subject games', '١٠ مهارات · + ٧ ألعاب مواد')}</span></p>
        <ol class="gd-grid">${G.map(tile).join('')}</ol>
        <div class="gd-stats">${stat(S.length, 0, T('sessions', 'جلسات'))}${stat(triedSkill, skillIds.size, T('games tried', 'ألعاب جرّبتها'))}${stat(cats.size, 10, T('areas explored', 'مجالات'))}</div>
      </div>
      <aside class="gd-side" aria-label="${T('Your games', 'ألعابك')}">
        <div class="gd-stage gx-c" style="${A.cv(G[0][1])}">
          <div class="gd-aura" aria-hidden="true"></div><div class="gd-grain" aria-hidden="true"></div>
          <div class="gd-slot"></div>
          <div class="gd-pager" role="tablist" aria-label="${T('Skill areas', 'المجالات')}">${G.map((g, i) => `<button type="button" role="tab" class="gx-c" style="${A.cv(g[1])}" data-i="${i}" aria-label="${L(g[3])}"><span></span></button>`).join('')}</div>
        </div>
        <a class="btn btn--accent gx-open gd-open" href="games.html"><span class="gd-open__t">${T('Open Learning Games', 'افتح ألعاب التعلّم')}</span> <span class="gd-open__a" aria-hidden="true">→</span></a>
        ${last ? `<a class="gd-next" href="games.html?play=${lastId}">${A.mark(last.cat, 'gx-mark--sm')}<span><small>${T('Pick up where you left off', 'تابع من حيث توقفت')}</small>${last.title}</span></a>`
          : `<a class="gd-next" href="games.html?play=${fresh[0]}">${A.mark(fresh[1], 'gx-mark--sm')}<span><small>${T('A good first game', 'لعبة أولى جيدة')}</small>${L(fresh[2])}</span></a>`}
      </aside>
    </div>`;

    const root = box.querySelector('.gd'), stage = root.querySelector('.gd-stage'), slot = stage.querySelector('.gd-slot'), tiles = [...root.querySelectorAll('.gd-tile')], dots = [...stage.querySelectorAll('.gd-pager button')];
    const scene = i => { const g = G[i]; return `<div class="gd-scene">
        <div class="gd-form">${A.poster([g[1]], 1)}</div>
        <div class="gd-meta">
          <p class="gd-kick"><span>${pad(i + 1)}</span> / 10 · ${g[4]} ${T('min', 'د')}${tried.has(g[0]) ? ` · <em>${T('played', 'لعبتها')}</em>` : ''}</p>
          <h3>${L(g[3])}</h3><p class="gd-game">${L(g[2])}</p><p class="gd-desc">${L(g[5])}</p>
          <a class="gd-play" href="games.html?play=${g[0]}" tabindex="-1">${T('Play', 'العب')} ${L(g[2])} ${arrow}</a>
        </div></div>`; };

    // ---- the stage: one scene at a time, with a leave / enter transition ----
    let cur = -1, timer = 0, inside = false, inView = false, hoverT = 0, holdUntil = 0;
    const start = G.indexOf(last ? (G.find(g => g[1] === last.cat) || fresh) : fresh);
    function show(i, why) {
      if (i === cur) return; const dir = cur < 0 ? 0 : (i > cur ? 1 : -1); cur = i;
      stage.setAttribute('style', A.cv(G[i][1])); stage.style.setProperty('--dir', dir);
      const old = slot.querySelector('.gd-scene:not(.is-leave)'); slot.insertAdjacentHTML('beforeend', scene(i)); const nu = slot.lastElementChild;
      if (old && !RM()) { old.classList.add('is-leave'); setTimeout(() => old.remove(), 520); } else if (old) old.remove();
      if (cur >= 0 && !RM()) nu.classList.add('is-enter');
      tiles.forEach((t, k) => t.classList.toggle('is-cur', k === i)); dots.forEach((d, k) => { d.setAttribute('aria-selected', String(k === i)); d.classList.toggle('is-on', k === i); });
      // restart the pager's progress fill only when the deck is turning on its own
      stage.classList.toggle('is-auto', why === 'auto' || why === 'init'); const on = dots[i]; on.classList.remove('is-run'); void on.offsetWidth; on.classList.add('is-run');
    }
    const auto = () => !RM() && inView && !inside && !document.hidden && Date.now() >= holdUntil;
    const tick = () => { if (auto()) show((cur + 1) % G.length, 'auto'); };
    const run = () => { clearInterval(timer); timer = setInterval(tick, CYCLE); };
    show(start < 0 ? 0 : start, 'init');

    // tiles: spotlight follows the pointer; pointing or focusing shows that game on the stage
    tiles.forEach(t => {
      const i = +t.dataset.i;
      t.addEventListener('pointermove', e => { const r = t.getBoundingClientRect(); t.style.setProperty('--mx', (e.clientX - r.left) + 'px'); t.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
      t.addEventListener('pointerenter', () => { clearTimeout(hoverT); hoverT = setTimeout(() => show(i, 'hover'), 70); });
      t.addEventListener('focus', () => show(i, 'focus'));
    });
    dots.forEach(d => d.addEventListener('click', () => { holdUntil = Date.now() + 9000; show(+d.dataset.i, 'pick'); run(); }));
    root.addEventListener('pointerenter', () => { inside = true; });
    root.addEventListener('pointerleave', () => { inside = false; clearTimeout(hoverT); holdUntil = Date.now() + 2500; run(); });
    root.addEventListener('focusin', () => { inside = true; }); root.addEventListener('focusout', e => { if (!root.contains(e.relatedTarget)) inside = false; });
    run();

    // first time in view: the deck settles in and the numbers count up
    const io = new IntersectionObserver(es => { inView = es[0].isIntersecting; if (inView && !root.classList.contains('is-in')) { root.classList.add('is-in'); countUp(); } }, { threshold: 0.18 }); io.observe(root);
    function countUp() { if (RM()) return; root.querySelectorAll('[data-count]').forEach((el, k) => { const n = +el.dataset.count; if (!n) return; const t0 = performance.now() + 250 + k * 120, D = 900;
      const f = now => { const u = Math.min(1, Math.max(0, (now - t0) / D)); el.textContent = Math.round(n * (1 - Math.pow(1 - u, 3))); if (u < 1) requestAnimationFrame(f); }; el.textContent = '0'; requestAnimationFrame(f); }); }
    cleanup = () => { clearInterval(timer); clearTimeout(hoverT); io.disconnect(); };
  }

  render();
  if (window.I18N && I18N.onChange) I18N.onChange(render);
  window.addEventListener('storage', e => { if (e.key === 'erly-games-v1') render(); });
  window.addEventListener('pageshow', e => { if (e.persisted) render(); });
})();
