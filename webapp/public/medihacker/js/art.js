/* Medihacker r4: art lookup. PLACEHOLDER art is drawn here as simple inline SVG (currentColor, 2px rounded stroke, 24-unit grid).
   When GPT's final SVGs arrive, drop them in assets/final/ and run:  python3 tools/inline_art.py
   That writes js/art-assets.js (window.MH_ART_ASSETS = { "<filename without .svg>": "<svg...>" }) and this file picks them up automatically.
   Final SVGs must use currentColor for strokes/fills they want themed (the app sets the colour per element type). */
(function (root) {
  'use strict';
  const FINAL = root.MH_ART_ASSETS || {};
  // key used by the app -> final asset file name (without .svg)
  const NAMES = {
    'retrieval': 'MH-ICO-DOM-04_retrieval', 'getting-started': 'MH-ICO-DOM-18_getting-started', 'energy': 'MH-ICO-DOM-09_energy',
    'overload': 'MH-ICO-DOM-16_overload', 'sleep': 'MH-ICO-DOM-11_sleep',
    'perk-environmental-adjustments': 'MH-ICO-PERK-01_environment', 'perk-music-dopamine-drop': 'MH-ICO-PERK-02_music-cue',
    'perk-meditative-introspection': 'MH-ICO-PERK-03_noticing', 'perk-circadian-timing': 'MH-ICO-AUG-01_circadian',
    'hub-areas': 'MH-ICO-HUB-01_areas', 'hub-loadout': 'MH-ICO-HUB-02_loadout', 'hub-first-step': 'MH-ICO-HUB-03_first-step',
    'hub-passport': 'MH-ICO-HUB-04_passport', 'hub-backup': 'MH-ICO-HUB-05_backup', 'emblem': 'MH-PROFILE-01_emblem'
  };
  const P = {
    'retrieval': '<circle cx="10" cy="10" r="5"/><path d="M14 14l5 5"/><path d="M15 5h5v4h-2l-2 2v-2h-1z"/>',
    'getting-started': '<path d="M12 3v6"/><path d="M8 9h8v4a4 4 0 0 1-8 0z"/><path d="M12 17v4"/><path d="M5 5l2 2M19 5l-2 2"/>',
    'energy': '<rect x="4" y="7" width="15" height="10" rx="2"/><path d="M21 10v4"/><path d="M12 8l-3 5h4l-2 4"/>',
    'overload': '<circle cx="12" cy="9" r="3"/><path d="M7 20c0-3 2-5 5-5s5 2 5 5"/><path d="M3 6c-1 2-1 4 0 6M21 6c1 2 1 4 0 6"/>',
    'sleep': '<path d="M19 14a8 8 0 1 1-9-10 6 6 0 0 0 9 10z"/><path d="M14 20h6"/>',
    'memory': '<rect x="4" y="4" width="16" height="4" rx="1"/><rect x="4" y="10" width="16" height="4" rx="1"/><rect x="4" y="16" width="10" height="4" rx="1"/>',
    'perk-environmental-adjustments': '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><rect x="10" y="13" width="4" height="7"/>',
    'perk-music-dopamine-drop': '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2.2"/><circle cx="17" cy="16" r="2.2"/>',
    'perk-meditative-introspection': '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    'perk-circadian-timing': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>',
    'hub-areas': '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    'hub-loadout': '<rect x="4" y="3" width="7" height="5" rx="1"/><rect x="13" y="3" width="7" height="5" rx="1"/><rect x="4" y="10" width="7" height="5" rx="1"/><rect x="13" y="10" width="7" height="5" rx="1"/><rect x="4" y="17" width="7" height="4" rx="1"/><rect x="13" y="17" width="7" height="4" rx="1"/>',
    'hub-first-step': '<path d="M4 20h5v-5h5v-5h6"/><path d="M17 6l3 4-4 1"/>',
    'hub-passport': '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/>',
    'hub-backup': '<path d="M12 4v10"/><path d="M8 10l4 4 4-4"/><path d="M4 18h16"/>',
    'emblem': '<path d="M12 2l8 4v6c0 5-3.500 8-8 10-4.500-2-8-5-8-10V6z"/><path d="M8 12h8M12 8v8"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>'
  };
  function icon(key, opts) {
    opts = opts || {};
    const cls = 'art' + (opts.className ? ' ' + opts.className : '');
    const size = opts.size || 28;
    const finalName = NAMES[key];
    if (finalName && FINAL[finalName]) {
      return '<span class="' + cls + ' art-final" aria-hidden="true" style="width:' + size + 'px;height:' + size + 'px">' + FINAL[finalName] + '</span>';
    }
    const body = P[key] || P['memory'];
    return '<svg class="' + cls + ' art-placeholder" aria-hidden="true" focusable="false" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  }
  /* r7 integrated: Monty's neon perk art (192px WebP). opts.dim picks the brightened dim file. Decorative: alt="" (the title is text). */
  function perkIcon(key, opts) {
    opts = opts || {};
    const C = root.MH_CONTENT || {};
    const c = (C.cards || []).find(x => x.id === key);
    if (!c || !c.perkArt) return null;
    const size = opts.size || 28;
    const src = opts.dim ? c.perkArt.dimSrc : c.perkArt.src;
    return '<img class="art art-neon' + (opts.className ? ' ' + opts.className : '') + '" src="' + src + '" alt="" width="' + size + '" height="' + size + '" decoding="async">';
  }
  const baseIcon = icon;
  function iconOrPerk(key, opts) { return perkIcon(key, opts) || baseIcon(key, opts); }
  root.MHArt = { icon: iconOrPerk, perkIcon, NAMES, hasFinal: key => !!(NAMES[key] && FINAL[NAMES[key]]) };
})(typeof window !== 'undefined' ? window : globalThis);
