/* ERLY — Learning Games on the student dashboard (v51: "the games index").
   Designed to sit in the page like the rest of the dashboard — the page's own paper, ink and hairlines in both themes:
   on the left a typeset index of the ten areas (number, mark, area, game — each row starts its game); on the right a
   small geometric poster (one form per area; the row you point at lights its form), the student's own numbers and
   the "Open Learning Games" button. Motion is limited to a one-time settle as it scrolls into view and hover states.
   Reads only the games' own local record ("erly-games-v1"); nothing is measured, scored or inferred. */
(function () {
  'use strict';
  const box = document.getElementById('lgHome'); if (!box || !window.GMART) return;
  const T = (en, ar) => (window.I18N ? I18N.t(en, ar) : en);
  const A = window.GMART;
  // [game id, category, game title, area name]
  const G = [
    ['comprehend', 'reading', ['Read & Reason', 'اقرأ واستنتج'], ['Reading', 'القراءة']],
    ['words', 'vocab', ['Word Builder', 'بنّاء الكلمات'], ['Vocabulary', 'المفردات']],
    ['sequence', 'memory', ['Glow Sequence', 'تسلسل الضوء'], ['Memory', 'الذاكرة']],
    ['plan', 'planning', ['Plan It', 'خطّط لها'], ['Planning', 'التخطيط']],
    ['switch', 'attention', ['Switch!', 'بدّل!'], ['Focus', 'التركيز']],
    ['listen', 'listening', ['Listen & Tap', 'استمع واضغط'], ['Listening', 'الاستماع']],
    ['spark', 'writing', ['Story Spark', 'شرارة القصة'], ['Writing', 'الكتابة']],
    ['rotate', 'spatial', ['Rotate 3D', 'تدوير ثلاثي الأبعاد'], ['Spatial thinking', 'التفكير المكاني']],
    ['pattern', 'pattern', ['Pattern Seeker', 'باحث الأنماط'], ['Patterns', 'الأنماط']],
    ['hanoi', 'problem', ['Tower Shift', 'نقل البرج'], ['Problem-solving', 'حل المشكلات']]
  ];
  const EXTRA = { order: ['reading', ['Sentence Flow', 'تسلسل الجمل']], chunk: ['memory', ['Chunk It', 'جزّئها']] };
  const L = p => T(p[0], p[1]);
  function sessions() { try { const s = JSON.parse(localStorage.getItem('erly-games-v1') || 'null'); return s && Array.isArray(s.sessions) ? s.sessions : []; } catch (e) { return []; } }
  const info = id => { const g = G.find(x => x[0] === id); if (g) return { cat: g[1], title: L(g[2]) }; const e = EXTRA[id]; return e ? { cat: e[0], title: L(e[1]) } : null; };
  const pad = n => String(n).padStart(2, '0');

  let io = null;
  function render() {
    if (io) io.disconnect();
    const S = sessions(), tried = new Set(S.map(x => x.g)), cats = new Set(S.map(x => (info(x.g) || {}).cat).filter(Boolean));
    const lastId = S.length ? S[S.length - 1].g : null, last = lastId ? info(lastId) : null, fresh = G.find(g => !tried.has(g[0])) || G[0];
    const stat = (n, of, lab) => `<div class="gx-stat"><b>${n}${of ? `<i>/${of}</i>` : ''}</b><span>${lab}</span></div>`;
    box.innerHTML = `<div class="gx-desk">
      <div class="gx-index">
        <p class="gx-label"><span>${T('Index', 'الفهرس')}</span><span>${T('10 skill areas · + 7 subject games', '١٠ مهارات · + ٧ ألعاب مواد')}</span></p>
        <ol class="gx-rows">${G.map((g, i) => `<li><a class="gx-row gx-c" href="games.html?play=${g[0]}" data-cat="${g[1]}" style="${A.cv(g[1])}"><span class="gx-no">${pad(i + 1)}</span>${A.mark(g[1])}<span class="gx-name"><b>${L(g[3])}</b><small>${L(g[2])}${tried.has(g[0]) ? ` <em>· ${T('played', 'لعبتها')}</em>` : ''}</small></span><span class="gx-arrow" aria-hidden="true">→</span></a></li>`).join('')}</ol>
      </div>
      <aside class="gx-panel" aria-label="${T('Your games', 'ألعابك')}">
        <div class="gx-art">${A.poster(G.map(g => g[1]))}</div>
        <div class="gx-stats">${stat(S.length, 0, T('sessions', 'جلسات'))}${stat(tried.size, 12, T('games tried', 'ألعاب جرّبتها'))}${stat(cats.size, 10, T('areas explored', 'مجالات'))}</div>
        <a class="btn btn--accent gx-open" href="games.html">${T('Open Learning Games', 'افتح ألعاب التعلّم')} <span aria-hidden="true">→</span></a>
        ${last ? `<a class="gx-next" href="games.html?play=${lastId}">${A.mark(last.cat, 'gx-mark--sm')}<span><small>${T('Pick up where you left off', 'تابع من حيث توقفت')}</small>${last.title}</span></a>`
          : `<a class="gx-next" href="games.html?play=${fresh[0]}">${A.mark(fresh[1], 'gx-mark--sm')}<span><small>${T('A good first game', 'لعبة أولى جيدة')}</small>${L(fresh[2])}</span></a>`}
      </aside>
    </div>`;
    const desk = box.querySelector('.gx-desk'), art = box.querySelector('.gx-art');
    // pointing at (or focusing) a row lights its form in the poster
    const lit = cat => { art.classList.toggle('is-lit', !!cat); art.querySelectorAll('.gx-form').forEach(f => f.classList.toggle('is-on', f.dataset.cat === cat)); };
    desk.querySelectorAll('.gx-row').forEach(r => { r.addEventListener('pointerenter', () => lit(r.dataset.cat)); r.addEventListener('pointerleave', () => lit(null)); r.addEventListener('focus', () => lit(r.dataset.cat)); r.addEventListener('blur', () => lit(null)); });
    io = new IntersectionObserver(es => { if (es[0].isIntersecting) { desk.classList.add('is-in'); io.disconnect(); } }, { threshold: 0.2 }); io.observe(desk);
  }

  render();
  if (window.I18N && I18N.onChange) I18N.onChange(render);
  window.addEventListener('storage', e => { if (e.key === 'erly-games-v1') render(); });
  window.addEventListener('pageshow', e => { if (e.persisted) render(); });
})();
