/* ERLY Learning Games — motion language (v48).

   One small set of movements, used everywhere on the Learning Games page:
   • REVEAL   cards rise into place as they come into view, a short stagger per row (transform + opacity only).
   • PORTAL   opening a game: a panel in the game's colour grows out of the chosen card into the game window, the
              room dims around it, and the window fades in as the panel arrives. RETURN is the exact reverse: the
              window shrinks back into the same card, which is still exactly where the student left it.
   • SWAP     changing category: the current cards step back, the new ones rise in.
   • TILT     a fine pointer leans the card under it a few degrees towards the cursor (only with a mouse/trackpad).
   Timing: entering ≈ 520 ms (decelerating), returning ≈ 420 ms (a little quicker — going back should feel instant),
   reveals ≈ 560 ms with a 45 ms stagger (capped), category swap 140 ms out. Nothing loops; nothing blocks input:
   the game is usable while the portal finishes, and every animation is transform/opacity on composited layers.
   Reduced motion (system setting or the site's "fewer distractions"): no movement at all — things simply appear. */
(function () {
  'use strict';
  const root = document.documentElement;
  const EASE = { enter: 'cubic-bezier(.16,1,.3,1)', back: 'cubic-bezier(.3,.7,.1,1)', out: 'cubic-bezier(.4,0,1,1)' };
  const DUR = { enter: 520, back: 420, reveal: 560, step: 45, swapOut: 140 };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || root.classList.contains('a11y-still');
  const anim = (el, kf, o) => (el && el.animate ? el.animate(kf, Object.assign({ fill: 'both' }, o)) : null);
  // an animation's end, but never later than its own length + 250 ms: a throttled or hidden tab may never report it, and
  // nothing (a category switch, closing a game) may ever wait on a transition that does not finish
  const done = a => { if (!a || !a.finished) return Promise.resolve(); const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null, ms = t && isFinite(t.endTime) ? t.endTime : 800; return Promise.race([a.finished.catch(() => {}), new Promise(r => setTimeout(r, ms + 250))]); };

  /* ---------- reveal ---------- */
  let io = null;
  function reveal(scope) {
    const cards = [...scope.querySelectorAll('.gm-card:not(.is-in)')];
    if (reduced() || !('IntersectionObserver' in window)) { cards.forEach(c => c.classList.add('is-in')); return; }
    if (!io) io = new IntersectionObserver(es => {
      const vis = es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
      vis.forEach((e, i) => { e.target.style.setProperty('--stag', Math.min(i, 8) * DUR.step + 'ms'); e.target.classList.add('is-in'); io.unobserve(e.target); });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    scope.classList.add('gm-reveal');
    // cards already on screen rise in now and cards above the screen are simply shown: neither waits for the observer
    // (which a busy or background tab may deliver late) — only cards further down reveal as they scroll into view
    let k = 0;
    cards.forEach(c => { const r = c.getBoundingClientRect();
      if (r.bottom <= 0) c.classList.add('is-in', 'is-quiet');
      else if (r.top < innerHeight) { c.style.setProperty('--stag', Math.min(k++, 8) * DUR.step + 'ms'); c.classList.add('is-in'); }
      else io.observe(c); });
  }
  /* mark everything already placed as revealed (a quiet re-render must not replay the entrance) */
  const settle = scope => scope.querySelectorAll('.gm-card').forEach(c => c.classList.add('is-in', 'is-quiet'));

  /* ---------- category swap ---------- */
  function swapOut(grid) {
    if (reduced() || !grid) return Promise.resolve();
    const cards = [...grid.querySelectorAll('.gm-card')].filter(c => { const r = c.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
    return Promise.all(cards.map((c, i) => done(anim(c, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(10px) scale(.97)' }], { duration: DUR.swapOut, delay: Math.min(i, 6) * 12, easing: EASE.out }))));
  }

  /* ---------- tilt (fine pointers only) ---------- */
  function tilt(scope) {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let card = null, raf = 0, ev = null;
    const apply = () => { raf = 0; if (!card || !ev || reduced()) return; const r = card.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5; card.style.setProperty('--ry', (x * 7).toFixed(2) + 'deg'); card.style.setProperty('--rx', (-y * 6).toFixed(2) + 'deg'); card.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(1) + '%'); card.style.setProperty('--gy', ((y + 0.5) * 100).toFixed(1) + '%'); };
    const clear = c => { if (c) { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); } };
    scope.addEventListener('pointermove', e => { const c = e.target.closest('.gm-card'); if (c !== card) { clear(card); card = c; } ev = e; if (card && !raf) raf = requestAnimationFrame(apply); }, { passive: true });
    scope.addEventListener('pointerleave', () => { clear(card); card = null; });
  }

  /* ---------- portal: card ⇄ game window ---------- */
  const rectOf = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const onScreen = el => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  function ghostFor(card, color, at) {
    const g = document.createElement('div'); g.className = 'gm-ghost'; g.setAttribute('aria-hidden', 'true'); g.style.setProperty('--c', color);
    const art = card && card.querySelector('.gm-art, .ax-art'); g.innerHTML = `<div class="gm-ghost__art">${art ? art.innerHTML : ''}</div>`;
    Object.assign(g.style, { left: at.x + 'px', top: at.y + 'px', width: at.w + 'px', height: at.h + 'px' });
    document.body.appendChild(g); return g;
  }
  const fromTo = (a, b) => `translate(${(a.x - b.x).toFixed(1)}px, ${(a.y - b.y).toFixed(1)}px) scale(${(a.w / b.w).toFixed(4)}, ${(a.h / b.h).toFixed(4)})`;

  /* opening: dlg is the full-screen player (already in the page), box its window, card the chosen card (may be null for a
     deep link — the window then simply rises from the centre). Resolves when the movement is over; the game itself is
     interactive from the first frame. */
  function enter(dlg, box, card, color) {
    const scrim = dlg.querySelector('.gm-scrim');
    if (reduced()) return Promise.resolve();
    const b = rectOf(box);
    if (card && onScreen(card)) dlg.style.setProperty('--ox', ((rectOf(card).x + rectOf(card).w / 2) / innerWidth * 100).toFixed(1) + '%'), dlg.style.setProperty('--oy', ((rectOf(card).y + rectOf(card).h / 2) / innerHeight * 100).toFixed(1) + '%');
    const sa = anim(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: DUR.enter * 0.75, easing: 'ease-out' });
    if (!card || !onScreen(card)) {
      const a = anim(box, [{ opacity: 0, transform: 'translateY(24px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: DUR.enter, easing: EASE.enter });
      return Promise.all([done(sa), done(a)]).then(() => { box.getAnimations().forEach(x => x.cancel()); });
    }
    const c = rectOf(card), g = ghostFor(card, color, b);
    card.classList.add('is-launching');
    // timing is linear and each segment carries its own easing, so the hand-over is exact: the panel reaches the window's
    // size at 62 %, the window is fully opaque by 82 %, and only then does the panel fade — the room never shows through
    const T = DUR.enter + 120;
    const ga = anim(g, [{ transform: fromTo(c, b), opacity: 1, borderRadius: '22px', easing: EASE.enter }, { transform: 'none', opacity: 1, borderRadius: '28px', offset: 0.62 }, { transform: 'none', opacity: 1, offset: 0.84, easing: 'ease-out' }, { transform: 'none', opacity: 0, borderRadius: '28px' }], { duration: T, easing: 'linear' });
    anim(g.firstElementChild, [{ opacity: 1, transform: 'scale(1)', easing: 'ease-out' }, { opacity: 0, transform: 'scale(1.2)', offset: 0.5 }, { opacity: 0, transform: 'scale(1.2)' }], { duration: T, easing: 'linear' });
    const ba = anim(box, [{ opacity: 0, transform: 'scale(.985)' }, { opacity: 0, transform: 'scale(.985)', offset: 0.5, easing: 'ease-out' }, { opacity: 1, transform: 'none', offset: 0.82 }, { opacity: 1, transform: 'none' }], { duration: T, easing: 'linear' });
    return Promise.all([done(ga), done(ba), done(sa)]).then(() => { g.remove(); card.classList.remove('is-launching'); box.getAnimations().forEach(x => x.cancel()); });
  }
  /* returning: the reverse. card is the same game's card in the list (already re-rendered in place). */
  function leave(dlg, box, card, color) {
    const scrim = dlg.querySelector('.gm-scrim');
    if (reduced()) return Promise.resolve();
    const b = rectOf(box), sa = anim(scrim, [{ opacity: 1 }, { opacity: 0 }], { duration: DUR.back, easing: 'ease-in' });
    if (!card || !onScreen(card)) return Promise.all([done(sa), done(anim(box, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(16px) scale(.97)' }], { duration: DUR.back * 0.8, easing: EASE.out }))]);
    const c = rectOf(card), g = ghostFor(card, color, b);
    g.firstElementChild.style.opacity = 0; card.classList.add('is-landing');
    // the panel appears over the window first (0–16 %), the window goes, then the panel shrinks into the card
    const T = DUR.back + 80;
    anim(box, [{ opacity: 1 }, { opacity: 1, offset: 0.14 }, { opacity: 0, offset: 0.3 }, { opacity: 0 }], { duration: T, easing: 'linear' });
    const ga = anim(g, [{ transform: 'none', opacity: 0, borderRadius: '28px', easing: 'ease-out' }, { transform: 'none', opacity: 1, borderRadius: '28px', offset: 0.16, easing: EASE.back }, { transform: fromTo(c, b), opacity: 1, borderRadius: '22px', offset: 0.88, easing: 'ease-in' }, { transform: fromTo(c, b), opacity: 0, borderRadius: '22px' }], { duration: T, easing: 'linear' });
    anim(g.firstElementChild, [{ opacity: 0 }, { opacity: 0, offset: 0.45, easing: 'ease-in' }, { opacity: 1, offset: 0.85 }, { opacity: 1 }], { duration: T, easing: 'linear' });
    return Promise.all([done(ga), done(sa)]).then(() => { g.remove(); card.classList.remove('is-landing'); });
  }
  /* a plain fade for the progress dialog and other panels */
  function fadeIn(dlg, box) { if (reduced()) return; anim(dlg.querySelector('.gm-scrim'), [{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); anim(box, [{ opacity: 0, transform: 'translateY(14px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: EASE.enter }).finished.then(() => box.getAnimations().forEach(x => x.cancel())).catch(() => {}); }
  function fadeOut(dlg, box) { if (reduced()) return Promise.resolve(); anim(dlg.querySelector('.gm-scrim'), [{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-in' }); return done(anim(box, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(10px) scale(.98)' }], { duration: 220, easing: EASE.out })); }

  window.GMFX = { reduced, reveal, settle, swapOut, tilt, enter, leave, fadeIn, fadeOut, onScreen, EASE, DUR };
})();
