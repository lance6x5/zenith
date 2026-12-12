/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */

/* The icon and pictogram system. Everything is drawn here as inline SVG, so there are no emoji or
   icon fonts anywhere in the app.
   - icon(name): interface glyphs on a 24-unit grid, one 2-unit stroke, lines at 0, 45 and 90 degrees.
   - picto(kind): sports pictograms on a 48-unit grid in the same system: a detached round head and
     limbs of one thick stroke, each limb at 0, 45 or 90 degrees. One per movement family. */

const ICONS = {
  today: '<rect x="4" y="5" width="16" height="15" rx="1"/><path d="M4 10h16M8 3v4M16 3v4"/><rect x="8" y="13" width="4" height="4" class="i-fill"/>',
  plan: '<path d="M4 6h16M4 12h11M4 18h7"/>',
  skills: '<path d="M3 20h5v-5h5v-5h5V5h3"/>',
  progress: '<path d="M3 18l6-6 4 4 7-7M15 9h5v5"/>',
  body: '<circle cx="12" cy="4.5" r="2"/><path d="M12 9v6M6 11h12M12 15l-5 5M12 15l5 5"/>',
  settings: '<path d="M4 6h16M4 12h16M4 18h16"/><rect x="13" y="4" width="4" height="4" class="i-knob"/><rect x="6" y="10" width="4" height="4" class="i-knob"/><rect x="11" y="16" width="4" height="4" class="i-knob"/>',
  play: '<path d="M8 5l11 7-11 7z" class="i-fill"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  next: '<path d="M5 5l9 7-9 7z" class="i-fill"/><path d="M18 5v14"/>',
  prev: '<path d="M19 5l-9 7 9 7z" class="i-fill"/><path d="M6 5v14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12l5 5 9-9"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  timer: '<circle cx="12" cy="13" r="7"/><path d="M12 13V9M10 3h4M12 3v3"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
  fullscreen: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  restart: '<path d="M5 12a7 7 0 1 0 2.05-4.95M5 4v4h4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  peak: '<path d="M2 20l8-8 4 4 2-2 6 6z"/><circle cx="17" cy="5.5" r="2" class="i-fill"/>',
  warning: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  backspace: '<path d="M9 6h11v12H9l-6-6z"/><path d="M12 10l4 4M16 10l-4 4"/>',
  flag: '<path d="M6 21V4M6 5h11l-3 4 3 4H6"/>',
  home: '<path d="M3 12l9-9 9 9M6 9v11h12V9"/>',
  home_bar: '<path d="M3 12l9-9 9 9M6 9v11h12V9M9 13h6M10 13v4M14 13v4"/>',
  gym: '<path d="M3 5h18M6 5v15M18 5v15M10 5v5M14 5v5"/><circle cx="10" cy="12.5" r="2"/><circle cx="14" cy="12.5" r="2"/>',
  streak: '<path d="M4 20v-5h4v5M10 20v-9h4v9M16 20V7h4v13"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="1"/><path d="M4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>',
  keyboard: '<rect x="3" y="6" width="18" height="12" rx="1"/><path d="M7 10h1M11 10h1M15 10h2M7 14h10"/>',
  share: '<path d="M12 15V4M7 9l5-5 5 5M5 13v7h14v-7"/>',
  camera: '<rect x="3" y="7" width="18" height="13" rx="1"/><path d="M8 7l2-3h4l2 3"/><circle cx="12" cy="13.5" r="3.5"/>',
  sound: '<path d="M4 9h4l5-5v16l-5-5H4z"/><path d="M16 9a4 4 0 0 1 0 6"/>',
};

function icon(name, cls = '', label = '') {
  const body = ICONS[name];
  if (!body) return '';
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true" focusable="false"';
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" ${a11y}>${body}</svg>`;
}

/* Pictograms: one figure per movement family, plus a cheer for finished sessions. */
const PICTOS = {
  // Incline push-up: the body on one 45-degree line, straight arms down to a block.
  push: '<path class="p-prop" d="M23 33h17v9H23z"/><path d="M6 42l22-22M28 20v12"/><circle cx="34.5" cy="13.5" r="4.2"/>',
  // Pull-up: hands on the bar, arms at 45 degrees, a straight hanging body.
  pull: '<path class="p-prop" d="M5 5h38"/><path d="M14 6l10 10M34 6L24 16M24 16v14M24 30v14"/><circle cx="24" cy="9.5" r="3.8"/>',
  // Squat: shin upright, thigh flat, torso leaning 45 degrees, arms forward.
  legs: '<path d="M16 29h14M30 29v13M30 42h6M16 29l9-9M24 21h16"/><circle cx="29.5" cy="14.5" r="4.2"/>',
  // V-up: legs and arms reaching on parallel 45-degree lines, torso the other way.
  core: '<path class="p-prop" d="M6 41h36"/><path d="M22 36l14-14M22 36L11 25M14 28l12-12"/><circle cx="7" cy="20.5" r="4.2"/>',
  // Lunge stretch: front shin upright, back leg at 45 degrees, torso tall, arm reaching up.
  mobility: '<path d="M22 28h10M32 28v13M22 28L10 40M22 28V15M22 16l9-9"/><circle cx="22" cy="8.2" r="4.2"/>',
  // Cheer: arms up in a V, feet apart, both at 45 degrees.
  cheer: '<path d="M24 16L14 6M24 16l10-10M24 16v14M24 30L13 41M24 30l11 11"/><circle cx="24" cy="8.5" r="4.2"/>',
};

const PATTERN_STRIPE = { push: 'blue', pull: 'green', legs: 'orange', core: 'silver', mobility: 'lime' };
const PHASE_STRIPES = ['blue', 'green', 'orange', 'lime', 'silver', 'blue', 'green', 'orange'];
const phaseStripe = id => PHASE_STRIPES[(id - 1) % PHASE_STRIPES.length];

function picto(kind, cls = '', label = '') {
  const body = PICTOS[kind];
  if (!body) return '';
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true" focusable="false"';
  return `<svg class="picto ${cls}" viewBox="0 0 48 48" ${a11y}>${body}</svg>`;
}

/* A pictogram on its family's colour tile. */
function pictoTile(pattern, cls = '') {
  return `<span class="tile s-${PATTERN_STRIPE[pattern] || 'silver'} ${cls}">${picto(pattern)}</span>`;
}
