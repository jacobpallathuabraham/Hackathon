/* ERLY — the gate into the Learning Games Studio (v52). Loaded on the pages that link to games.html (and on games.html).
   Entering: any link to games.html opens an iris from the point you pressed, filled with the studio's own night (or day)
   colour; the studio's constellation emblem draws itself, then games.html loads already inside the same iris
   (its <head> sets html.gs-arrive) and the iris opens onto the studio. Leaving the studio: its Dashboard links play the
   reverse — the page closes into the site's paper colour — and, when you came from the dashboard, go back through the
   browser's history so the dashboard returns exactly where you left it (bfcache / ls-nav restoration), then the iris
   opens on it. Modified clicks, reduced motion and the "still" setting skip the animation. */
(function () {
  'use strict';
  const root = document.documentElement, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || root.classList.contains('a11y-still');
  const T = (en, ar) => (window.I18N && I18N.t ? I18N.t(en, ar) : en);
  const dark = () => root.dataset.theme !== 'light';
  const STUDIO = () => (dark() ? '#080d1c' : '#f6f8fd'), PAPER = () => (dark() ? '#121110' : '#F4EFE6');
  const emblem = `<svg class="gs-gate__mark" viewBox="0 0 200 120" aria-hidden="true"><path class="gs-gate__route" d="M14 96 C 44 60 62 40 86 52 S 120 92 140 64 S 176 30 188 42" fill="none"/>${[[14, 96], [52, 58], [86, 52], [114, 80], [140, 64], [166, 38], [188, 42]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="7" style="--i:${i}"/>`).join('')}</svg>`;
  function cover(x, y, col, label, cls) {
    const el = document.createElement('div'); el.className = 'gs-gate ' + (cls || ''); el.setAttribute('aria-hidden', 'true');
    const d = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 2.1);
    el.style.cssText = `--x:${x}px;--y:${y}px;--d:${d}px;--col:${col}`;
    el.innerHTML = `<div class="gs-gate__iris"></div>${label ? `<div class="gs-gate__label">${emblem}<span class="gs-gate__k">ERLY</span><span class="gs-gate__t">${label}</span></div>` : ''}`;
    document.body.appendChild(el); return el;
  }
  let going = false;
  // ---------- entering (links to games.html) ----------
  const warm = () => { if (warm.done) return; warm.done = true; try { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = 'games.html'; document.head.appendChild(l); } catch (e) { /* */ } };
  document.addEventListener('pointerover', e => { if (e.target.closest && e.target.closest('a[href^="games.html"]')) warm(); }, { passive: true });
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="games.html"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
    if (document.body.classList.contains('games-page')) return; // inside the studio its own links handle themselves
    e.preventDefault(); if (going) return; going = true;
    const href = a.getAttribute('href');
    try { sessionStorage.setItem('gs-gate', String(Date.now())); } catch (err) { /* private mode: the studio opens without the arrival half */ }
    // remember WHERE on this page you were — the section around the link and its distance from the top of the screen —
    // so coming back restores the same view even if content above it loads late and changes height
    try { const sec = a.closest('section[id], [id]'); if (sec) sessionStorage.setItem('gs-gate-anchor', JSON.stringify({ path: location.pathname, id: sec.id, top: Math.round(sec.getBoundingClientRect().top), y: Math.round(scrollY) })); } catch (err) { /* */ }
    if (still()) { location.href = href; return; }
    a.classList.add('gs-gate-pressed');
    const r = a.getBoundingClientRect(), x = Math.round(e.clientX || r.left + r.width / 2), y = Math.round(e.clientY || r.top + r.height / 2);
    const el = cover(x, y, STUDIO(), T('Learning Games Studio', 'استوديو ألعاب التعلّم'), 'gs-gate--in');
    const live = document.createElement('p'); live.className = 'sr-only'; live.setAttribute('role', 'status'); live.textContent = T('Opening the Learning Games Studio…', 'جارٍ فتح استوديو الألعاب…'); document.body.appendChild(live);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-go')));
    setTimeout(() => { location.href = href; }, 720);
  });
  // ---------- leaving the studio (its Dashboard links) ----------
  if (document.body.classList.contains('games-page')) {
    document.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a.q-back, a.gm-hero__dash'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (document.querySelector('.gm-player')) return; // a game is open: its own Back handles it
      e.preventDefault(); if (going) return; going = true;
      let fromDash = false; try { fromDash = document.referrer && new URL(document.referrer).pathname.endsWith('/student.html') && history.length > 1; } catch (err) { /* */ }
      try { sessionStorage.setItem('gs-gate-out', String(Date.now())); } catch (err) { /* */ }
      const go = () => { if (fromDash) history.back(); else location.href = a.getAttribute('href'); };
      if (still()) return go();
      const r = a.getBoundingClientRect(), el = cover(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2), PAPER(), '', 'gs-gate--out');
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-go')));
      setTimeout(go, 480);
    });
  }
  // ---------- arriving back on the dashboard from the studio: the iris opens on it ----------
  function arriveBack() { let t = 0; try { t = +sessionStorage.getItem('gs-gate-out'); sessionStorage.removeItem('gs-gate-out'); } catch (e) { /* */ }
    if (!t || Date.now() - t > 15000 || still() || document.body.classList.contains('games-page')) return;
    const el = cover(innerWidth / 2, innerHeight * 0.45, PAPER(), '', 'gs-gate--back is-go'); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-open'))); setTimeout(() => el.remove(), 900); }
  // back on the page you left for the studio: put the remembered section back at the same height on screen; keep it
  // there for a few seconds while late content settles, and stop the moment you scroll yourself
  function restoreAnchor() { let A = null; try { A = JSON.parse(sessionStorage.getItem('gs-gate-anchor') || 'null'); sessionStorage.removeItem('gs-gate-anchor'); } catch (e) { /* */ }
    if (!A || A.path !== location.pathname || document.body.classList.contains('games-page')) return; const el = document.getElementById(A.id); if (!el) return;
    let stop = false; const quit = () => { stop = true; }; ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(k => addEventListener(k, quit, { once: true, passive: true }));
    const fix = () => { if (stop) return; const d = Math.round(el.getBoundingClientRect().top) - A.top; if (Math.abs(d) > 1) { const r = document.documentElement, sb = r.style.scrollBehavior; r.style.scrollBehavior = 'auto'; scrollBy(0, d); r.style.scrollBehavior = sb; } };
    const t0 = performance.now(); const tick = () => { fix(); if (!stop && performance.now() - t0 < 4000) setTimeout(tick, 120); }; requestAnimationFrame(tick); }
  addEventListener('pageshow', e => { going = false; restoreAnchor(); document.querySelectorAll('.gs-gate--in, .gs-gate--out').forEach(n => n.remove()); document.querySelectorAll('.gs-gate-pressed').forEach(n => n.classList.remove('gs-gate-pressed')); arriveBack(); });
  // the gate is its own transition: skip the default cross-page fade so it does not freeze a snapshot of it
  addEventListener('pageswap', e => { if (going && e.viewTransition) e.viewTransition.skipTransition(); });
})();
