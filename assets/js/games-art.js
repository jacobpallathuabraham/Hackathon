/* ERLY Learning Games — shared art (v50): one harmonised palette and one set of line icons, used by the game hall
   (games.js) and the dashboard portal (games-home.js), so the two always match.

   Palette: every category has the same perceived lightness and colourfulness (OKLCH L 0.76 / C 0.135 for the light
   tone, L 0.56 / C 0.15 for the deep tone) and differs only in hue — no colour shouts louder than another. */
(function () {
  'use strict';
  const PAL = {
    reading: ['#ef9b50', '#b25900'], vocab: ['#fb8c90', '#bc4852'], memory: ['#c59af6', '#8959ba'], planning: ['#61ca8b', '#008d4b'],
    attention: ['#d5ab3a', '#996c00'], listening: ['#ed8cc5', '#af4a88'], writing: ['#00ccc4', '#008e88'], spatial: ['#48befa', '#007fbf'],
    pattern: ['#98a9ff', '#5d69cb'], problem: ['#98c15f', '#5a8400']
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
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
    pad: '<rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.5" cy="11.5" r=".9" fill="currentColor"/><circle cx="17.8" cy="13.8" r=".9" fill="currentColor"/>'
  };
  const icon = (k, cls) => `<svg class="${cls || 'gx-ic'}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[k] || P.pad}</svg>`;
  // a glossy orb in the category's two tones with its icon (CSS: .gx-orb)
  const orb = (cat, extra) => { const c = PAL[cat] || PAL.pattern; return `<span class="gx-orb${extra ? ' ' + extra : ''}" style="--c1:${c[0]};--c2:${c[1]}" aria-hidden="true">${icon(cat)}</span>`; };
  window.GMART = { PAL, icon, orb };
})();
