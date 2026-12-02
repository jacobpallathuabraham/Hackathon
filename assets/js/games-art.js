/* ERLY Learning Games — shared art (v50): one harmonised palette and one set of line icons, used by the game hall
   (games.js) and the dashboard portal (games-home.js), so the two always match.

   Palette: every category has the same perceived lightness and colourfulness (OKLCH L 0.76 / C 0.135 for the light
   tone, L 0.56 / C 0.15 for the deep tone) and differs only in hue — no colour shouts louder than another. */
(function () {
  'use strict';
  // [ink on cream paper (light theme), tone on warm charcoal (dark theme)] — OKLCH L .52/.78, C .10/.085, hue only differs;
  // the hues are anchored on the site's own terracotta, teal, ochre and plum (v51: a print palette, not neon)
  const PAL = {
    reading: ['#985438', '#e7a68d'], vocab: ['#994f59', '#e8a1a9'], memory: ['#725b9a', '#bfabe6'], planning: ['#397949', '#90c79b'],
    attention: ['#876114', '#d4b278'], listening: ['#934f71', '#e2a1bf'], writing: ['#007b76', '#72c9c3'], spatial: ['#27709c', '#84bfe9'],
    pattern: ['#5365a3', '#a2b5ef'], problem: ['#676f22', '#b5be7f'],
    // v52 subjects
    maths: ['#5365a3', '#a2b5ef'], physics: ['#27709c', '#84bfe9'], chemistry: ['#007b76', '#72c9c3'], biology: ['#397949', '#90c79b'], cs: ['#876114', '#d4b278']
  };
  // 24 × 24 line icons, drawn with currentColor (stroke 1.8, round joins)
  const P = {
    reading: '<path d="M3 5.5c3-1.2 6-1 9 1 3-2 6-2.2 9-1V19c-3-1.2-6-1-9 1-3-2-6-2.2-9-1z"/><path d="M12 6.5V20"/><path d="M6 9.5c1.6-.4 2.8-.3 4 .3M6 12.5c1.6-.4 2.8-.3 4 .3M14 9.8c1.2-.6 2.4-.7 4-.3"/>',
    vocab: '<path d="M4 18 8.5 6h1L14 18"/><path d="M5.7 14h6.6"/><circle cx="17.5" cy="15" r="2.8"/><path d="M20.3 12.2V18"/>',
    memory: '<circle cx="5" cy="17" r="1.8"/><circle cx="10.5" cy="12" r="2.3"/><circle cx="17" cy="6.5" r="3"/><path d="M6.4 15.8l2.4-2.3M12.3 10.5l2.5-2.2" stroke-dasharray="1.5 2"/>',
    planning: '<path d="M3 6.5 8.5 4l7 2.5L21 4v13.5L15.5 20l-7-2.5L3 20z"/><path d="M8.5 4v13.5M15.5 6.5V20" opacity=".45"/><path d="M6 14.5c2-3 4.5 1.5 7-1.5s3.2-4 5-4.5" stroke-dasharray="1.6 1.9"/>',
    attention: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
    listening: '<path d="M4.5 15v-3a7.5 7.5 0 0 1 15 0v3"/><rect x="3" y="14" width="4.2" height="6.5" rx="1.6"/><rect x="16.8" y="14" width="4.2" height="6.5" rx="1.6"/>',
    writing: '<path d="M14.5 4.5 19.5 9.5 9 20H4v-5z"/><path d="M12.5 6.5l5 5"/><path d="M4 20l3.2-3.2"/>',
    spatial: '<path d="M12 2.8 20 7.2v9.6L12 21.2 4 16.8V7.2z"/><path d="M4 7.2 12 11.6l8-4.4M12 11.6v9.6"/>',
    pattern: '<path d="M12 3 16.5 7.5 12 12 7.5 7.5z"/><path d="M12 12 16.5 16.5 12 21 7.5 16.5z" opacity=".6"/><path d="M3 12 7.5 7.5 12 12 7.5 16.5z" opacity=".8"/><path d="M21 12 16.5 7.5 12 12 16.5 16.5z" opacity=".4"/>',
    problem: '<path d="M5 8h3.2a2.3 2.3 0 1 1 4.6 0H16v3.2a2.3 2.3 0 1 1 0 4.6V19H12.8a2.3 2.3 0 1 0-4.6 0H5v-3.2a2.3 2.3 0 1 0 0-4.6z"/>',
    // achievements
    sprout: '<path d="M12 20v-8"/><path d="M12 12c0-4 3-6.5 7.5-6.5 0 4.5-3 6.5-7.5 6.5z"/><path d="M12 14c0-3.2-2.4-5.2-6-5.2 0 3.6 2.4 5.2 6 5.2z"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.8 8.2 13.4 13.4 8.2 15.8 10.6 10.6z"/>',
    rainbow: '<path d="M3 17a9 9 0 0 1 18 0"/><path d="M6.5 17a5.5 5.5 0 0 1 11 0"/><path d="M10 17a2 2 0 0 1 4 0"/>',
    repeat: '<path d="M4 11V9a3 3 0 0 1 3-3h11l-3-3"/><path d="M20 13v2a3 3 0 0 1-3 3H6l3 3"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.5h5M12 2.5V6"/>',
    quill: '<path d="M20 4C11 4 6 9.5 5 20"/><path d="M20 4c0 7-4.5 11-10.5 11.5"/><path d="M8.5 15.5 5 20"/>',
    tower: '<path d="M4 20h16"/><rect x="9" y="5" width="6" height="3.2" rx="1"/><rect x="7.5" y="9.6" width="9" height="3.6" rx="1"/><rect x="6" y="14.6" width="12" height="3.8" rx="1"/>',
    maths: '<path d="M18 4H6l7 8-7 8h12"/>',
    physics: '<circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>',
    chemistry: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
    biology: '<path d="M12 21c-5-3-8-7-8-11a5 5 0 0 1 8-4 5 5 0 0 1 8 4c0 4-3 8-8 11z"/><path d="M12 6v15"/>',
    cs: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
    cube: '<path d="M12 2.8 20 7.2v9.6L12 21.2 4 16.8V7.2z"/><path d="M4 7.2 12 11.6l8-4.4M12 11.6v9.6"/>',
    atom: '<circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
    star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    medal: '<circle cx="12" cy="14" r="6"/><path d="M8.5 9.2 6 3h4l2 4 2-4h4l-2.5 6.2"/><path d="M12 11.5v5M10 13.5h4"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
    pad: '<rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.5" cy="11.5" r=".9" fill="currentColor"/><circle cx="17.8" cy="13.8" r=".9" fill="currentColor"/>'
  };
  const icon = (k, cls) => `<svg class="${cls || 'gx-ic'}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[k] || P.pad}</svg>`;
  // the category's colour as CSS variables: --cl (light theme) and --cd (dark theme); .gx-c picks the right one
  const cv = cat => { const c = PAL[cat] || PAL.pattern; return `--cl:${c[0]};--cd:${c[1]}`; };
  // a flat, print-like mark: a soft tinted square with the category's line icon (CSS: .gx-mark)
  const mark = (cat, extra) => `<span class="gx-mark gx-c${extra ? ' ' + extra : ''}" style="${cv(cat)}" aria-hidden="true">${icon(cat)}</span>`;
  /* a small geometric poster, one form per category (Bauhaus-like: circles, quarters, bars, triangles) on a 5 × 2 grid */
  const FORMS = {
    reading: '<rect x="8" y="8" width="84" height="84" rx="4"/><rect x="8" y="50" width="84" height="42" rx="4" class="o"/>',
    vocab: '<circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="20" class="o"/>',
    memory: '<path d="M8 92V8a84 84 0 0 1 84 84z"/>',
    planning: '<path d="M8 92 50 8 92 92z"/>',
    attention: '<circle cx="50" cy="50" r="42" class="o"/><circle cx="50" cy="50" r="16"/>',
    listening: '<path d="M8 50a42 42 0 0 1 84 0z"/><path d="M8 58h84v8H8zM8 74h84v8H8z"/>',
    writing: '<rect x="8" y="8" width="26" height="84" rx="3"/><rect x="40" y="30" width="26" height="62" rx="3" class="o"/><rect x="72" y="52" width="20" height="40" rx="3"/>',
    spatial: '<path d="M50 6 92 28v44L50 94 8 72V28z" class="o"/><path d="M50 6 92 28 50 50 8 28z"/>',
    pattern: '<path d="M50 6 94 50 50 94 6 50z"/><path d="M50 30 70 50 50 70 30 50z" class="o"/>',
    problem: '<path d="M8 8h50v34H8z"/><path d="M42 58h50v34H42z" class="o"/><circle cx="74" cy="25" r="17"/>'
  };
  const poster = (order, cols = 5) => { const rows = Math.ceil(order.length / cols); return `<svg class="gx-poster" viewBox="0 0 ${cols * 110 + 10} ${rows * 110 + 10}" role="img" aria-label="Ten areas of play">${order.map((cat, i) => `<g transform="translate(${10 + (i % cols) * 110} ${10 + Math.floor(i / cols) * 110})"><g class="gx-form gx-c" data-cat="${cat}" style="${cv(cat)};--i:${i}">${FORMS[cat]}</g></g>`).join('')}</svg>`; };
  window.GMART = { PAL, icon, mark, cv, poster };
  // games.html: the hero's emoji orbit becomes the same geometric poster (v51 — one visual language with the dashboard)
  const hero = () => { const o = document.querySelector('.games-page .gm-hero .gm-orbit'); if (!o || o.dataset.gx) return; o.dataset.gx = '1'; o.classList.add('gx-hero-art'); o.innerHTML = poster(['reading', 'vocab', 'memory', 'planning', 'attention', 'listening', 'writing', 'spatial', 'pattern', 'problem'], 5); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hero); else hero();
})();
