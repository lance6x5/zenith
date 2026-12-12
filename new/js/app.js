/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */

/* UI layer: hash router, views, event handling. */

let registry = loadRegistry();
let currentId = null; // signed-in person
let state = null;     // signed-in person's training state
const $view = document.getElementById('view');
const $modal = document.getElementById('modal');
const $modalBody = document.getElementById('modal-body');
const ui = { showTable: false, pin: null };

const SCHEDULES = {
  3: ['Mon', 'Wed', 'Fri'],
  4: ['Mon', 'Tue', 'Thu', 'Fri'],
  5: ['Mon', 'Tue', 'Wed', 'Fri', 'Sat'],
  6: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PATTERN_NAMES = { push: 'Push', pull: 'Pull', legs: 'Legs', core: 'Core', mobility: 'Mobility' };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const persist = () => { if (state) saveProfileState(currentId, state); };
const route = () => (location.hash.replace(/^#\/?/, '') || 'today').split('?')[0];
const fmtDate = d => new Date(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const initial = name => esc((name || '?').trim().charAt(0).toUpperCase() || '?');
const avatar = (p, cls = '') => `<span class="avatar ${cls}" style="background:${p.color}">${initial(p.name)}</span>`;
const jointList = js => js.map(j => JOINTS[j]).join(', ');
const unitWord = ex => (ex.type === 'hold' ? 's' : ' reps');
const LOGO = '<svg class="logo-mark" viewBox="0 0 32 32" aria-hidden="true"><rect class="lm-tile" width="32" height="32" rx="3"/><path class="lm-peak" d="M4 25l9-9 4 4 3-3 8 8"/><circle class="lm-sun" cx="22" cy="9" r="3.5"/></svg>';
const chev = () => `<span class="chev">${icon('chevron')}</span>`;

/* Company mark used across Silverlight DevTech projects: a periodic-table tile for silver (Ag, element 47). */
const COMPANY = 'Silverlight DevTech';
const COMPANY_EST = 2007;
const COPYRIGHT_START = 2026;
function companyFooter() {
  const y = new Date().getFullYear();
  const years = y > COPYRIGHT_START ? `${COPYRIGHT_START}–${y}` : `${COPYRIGHT_START}`;
  return `<footer class="company-footer">
    <div class="company-row">
      <span class="ag-tile" aria-hidden="true"><span class="ag-num">47</span><span class="ag-sym">Ag</span></span>
      <span class="company-mark">SILVERLIGHT<span class="company-sub">DEVTECH · EST. ${COMPANY_EST}</span></span>
    </div>
    <small>Zenith v${APP_VERSION} is a ${COMPANY} project · © ${years} ${COMPANY}. All rights reserved.</small>
  </footer>`;
}

/* ---------- Render ---------- */

/* Each person picks a look (automatic, light or dark) and an accent colour. Signed out, the screen
   follows the device. The stored keys stay the same as before; each maps to a stripe colour, with a
   deeper shade for the light theme (white text on it) and a brighter one for the dark theme. */
const ACCENTS = {
  blue: { name: 'Blue', light: '#0b6bb0', dark: '#8fd0ff' },
  gold: { name: 'Orange', light: '#a65400', dark: '#ffb24d' },
  green: { name: 'Green', light: '#187a43', dark: '#63d18e' },
  coral: { name: 'Silver', light: '#4a5666', dark: '#c9ced6' },
  violet: { name: 'Light green', light: '#4d7a12', dark: '#c8ea7c' },
};
const systemDark = matchMedia('(prefers-color-scheme: dark)');
function themeFor(p) {
  const t = p ? (p.theme || 'dark') : 'auto'; // profiles from before the automatic option keep dark
  return t === 'auto' ? (systemDark.matches ? 'dark' : 'light') : t;
}
function applyTheme(p) {
  const root = document.documentElement;
  const theme = themeFor(p);
  root.dataset.theme = theme;
  root.style.setProperty('--accent', (ACCENTS[p && p.accent] || ACCENTS.blue)[theme]);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#ffffff' : '#0e1622');
}
systemDark.addEventListener?.('change', () => applyTheme(state && state.profile));

/* Re-rendering replaces the view's markup; put keyboard focus back on the same control afterwards. */
function focusKey(el) {
  if (!el || !$view.contains(el) || !el.matches('button, input, select, a, summary')) return null;
  const d = el.dataset;
  return [el.tagName, d.act, d.i, d.j, d.k, d.v, d.ex, d.setting, d.set, d.eq, el.type === 'radio' ? el.value : '', el.getAttribute('href') || ''].join('|');
}

function render() {
  const keep = focusKey(document.activeElement);
  const prevRoute = render.route;
  document.body.classList.toggle('signed-out', !state);
  applyTheme(state && state.profile);
  renderTop();
  if (!state) {
    FormUI.close();
    $view.classList.toggle('narrow', route() === 'new');
    $view.innerHTML = route() === 'new' ? viewOnboarding() : viewPicker();
    return;
  }
  let r = route();
  if (r === 'workout' && !state.active) r = 'today';
  const views = { today: viewToday, workout: viewWorkout, plan: viewPlan, skills: viewSkills, progress: viewProgress, body: viewBody, settings: viewSettings };
  if (!views[r]) r = 'today';
  $view.classList.toggle('narrow', !['today', 'progress'].includes(r));
  $view.innerHTML = views[r]();
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === r || (r === 'workout' && a.dataset.tab === 'today')));
  bindCharts($view);
  bindAnims($view);
  FormUI.afterRender($view, r === 'workout');
  render.route = r;
  if (prevRoute !== r) { $view.classList.remove('enter'); void $view.offsetWidth; $view.classList.add('enter'); }
  if (keep && prevRoute === r) {
    const again = [...$view.querySelectorAll('button, input, select, a, summary')].find(x => focusKey(x) === keep);
    if (again) again.focus({ preventScroll: true });
  }
}

function renderTop() {
  const el = document.getElementById('top-right');
  if (!state) {
    el.innerHTML = `<button class="btn sm ghost" data-act="fullscreen">${icon('fullscreen')}<span>Full screen</span></button>`;
    return;
  }
  const w = state.progress.week;
  el.innerHTML = `<span class="pill week-pill">${w > TOTAL_WEEKS ? 'Program complete' : `Week ${w}`}</span>
    <button class="user-chip" data-act="switch" title="Switch person">${avatar(state.profile, 'sm')}<span class="uc-name">${esc(state.profile.name)}</span><small>Switch</small></button>`;
}

function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = true;
  void t.offsetWidth; // restart the entrance for back-to-back messages
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, ms);
}

/* Dialog: focus moves in when it opens and back to where it was when it closes; Tab stays inside. */
let modalReturn = null;
function openModal(html) {
  if ($modal.hidden) modalReturn = document.activeElement;
  $modalBody.innerHTML = html;
  $modal.hidden = false;
  const card = $modal.querySelector('.modal-card');
  const title = $modalBody.querySelector('h2');
  card.setAttribute('aria-label', title ? title.textContent.trim() : 'Details');
  card.scrollTop = 0;
  card.focus({ preventScroll: true });
  bindAnims($modalBody);
}
function closeModal() {
  if ($modal.hidden) return;
  $modal.hidden = true;
  $modalBody.innerHTML = '';
  if (modalReturn && modalReturn.isConnected) modalReturn.focus({ preventScroll: true });
  modalReturn = null;
}

/* ---------- Onboarding: profile + 5-minute placement test ---------- */

function colorChips(name, selected) {
  return AVATAR_COLORS.map((c, i) => `<label class="chip swatch"><input type="radio" name="${name}" value="${c}" ${c === selected ? 'checked' : ''} ${name === 'color-setting' ? 'data-setting="color"' : ''}>
    <span style="background:${c}"><span class="sr">Colour ${i + 1}</span></span></label>`).join('');
}

/* Home / gym preset cards. In Settings they carry data-setting="setup". */
function setupCards(name, selected) {
  return `<div class="setups">${Object.entries(SETUPS).map(([k, s]) => `
    <label class="setup-card"><input type="radio" name="${name}" value="${k}" ${k === selected ? 'checked' : ''} ${name === 'setup-setting' ? 'data-setting="setup"' : ''}>
      <span><span class="setup-icon">${icon(s.icon)}</span><strong>${s.name}</strong><small>${s.desc}</small></span></label>`).join('')}</div>`;
}

function viewOnboarding() {
  const days = [3, 4, 5, 6].map(d => `<label class="chip"><input type="radio" name="days" value="${d}" ${d === 3 ? 'checked' : ''}><span>${d} days</span></label>`).join('');
  const preset = SETUPS.home.equipment;
  const equip = Object.entries(EQUIPMENT).map(([id, e]) => `
    <label class="check-row"><input type="checkbox" name="eq-${id}" data-eqbox="${id}" ${preset[id] ? 'checked' : ''}>
      <div><strong>${e.name}</strong><br><small>${e.hint}</small></div></label>`).join('');
  const tests = PLACEMENT_TESTS.map(t => `
    <label class="field" ${t.requires ? `data-needs="${t.requires}" ${preset[t.requires] ? '' : 'hidden'}` : ''}><span>${t.name} <small>(${t.unit === 's' ? 'seconds' : 'reps'})</small></span>
      <input type="number" inputmode="numeric" min="0" name="t-${t.id}" value="0">
      <small>${t.hint}</small></label>`).join('');
  const mob = MOBILITY_CHECKS.map(m => `
    <div class="field"><span>${m.name}</span><small>${m.hint}</small>
      <div class="chips">${m.options.map((o, v) => `<label class="chip"><input type="radio" name="m-${m.id}" value="${v}" ${v === 1 ? 'checked' : ''}><span>${o}</span></label>`).join('')}</div></div>`).join('');

  return `
  <section class="stack" style="gap:16px">
    <div class="row" style="gap:8px">${['push', 'pull', 'legs', 'core', 'mobility'].map(k => pictoTile(k, 'sm')).join('')}</div>
    <h1>From zero to zenith: your first push-up to front levers.</h1>
    <p class="sub">A 5-minute test finds your starting exercise for every movement. After that, each session adapts to how hard every set felt.</p>
  </section>
  <form id="onboard" class="stack">
    <section class="card stack">
      <div class="step-head s-blue"><span class="step-n">1</span><h2>About you</h2></div>
      <label class="field"><span>Name</span><input type="text" name="name" maxlength="30" placeholder="e.g. Alex" required autocomplete="off"></label>
      <div class="field"><span>Your colour</span><div class="chips">${colorChips('color', AVATAR_COLORS[registry.ids.length % AVATAR_COLORS.length])}</div></div>
      <label class="field"><span>4-digit PIN <small>(optional)</small></span>
        <input type="password" name="pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" placeholder="Leave blank for no PIN" style="max-width:200px">
        <small>Stops others on this kiosk from logging workouts as you. A simple lock, not real security.</small></label>
      <div class="field"><span>How many days a week can you train?</span><div class="chips">${days}</div>
        <small>3 is perfect to start. Weeks advance when you finish your sessions, not by the calendar.</small></div>
    </section>
    <section class="card stack">
      <div class="step-head s-green"><span class="step-n">2</span><h2>Body <small class="muted">(optional)</small></h2></div>
      <div class="field"><span>Units</span><div class="chips">
        <label class="chip"><input type="radio" name="units" value="metric" checked><span>kg / cm</span></label>
        <label class="chip"><input type="radio" name="units" value="imperial"><span>lb / in</span></label></div></div>
      <div class="grid2">
        <label class="field"><span>Height <small>(<span class="u-len">cm</span>)</small></span><input type="number" name="height" step="0.5" min="0" inputmode="decimal" placeholder="optional"><small class="u-len-hint">e.g. 175</small></label>
        <label class="field"><span>Body weight <small>(<span class="u-mass">kg</span>)</small></span><input type="number" name="weight" step="0.1" min="0" inputmode="decimal" placeholder="optional"></label>
        <label class="field"><span>Waist <small>(<span class="u-len">cm</span>)</small></span><input type="number" name="waist" step="0.5" min="0" inputmode="decimal" placeholder="optional"></label>
      </div>
    </section>
    <section class="card stack">
      <div class="step-head s-silver"><span class="step-n">3</span><h2>Where will you train?</h2></div>
      <p class="sub">Every exercise is matched to your setup. A home plan needs nothing specialised — just a floor, a wall, a sturdy table, two chairs and a towel. Change it any time.</p>
      ${setupCards('setup', 'home')}
      <details><summary class="btn link" style="padding-left:0">Customise equipment ${chev()}</summary>${equip}</details>
    </section>
    <section class="card stack">
      <div class="step-head s-orange"><span class="step-n">4</span><h2>Strength test <small class="muted">(about 3 min)</small></h2></div>
      <p class="sub">One max effort each, clean form only. Rest about a minute between tests. 0 is a perfectly good answer.</p>
      <div class="grid2">${tests}</div>
    </section>
    <section class="card stack">
      <div class="step-head s-lime"><span class="step-n">5</span><h2>Mobility check <small class="muted">(about 2 min)</small></h2></div>
      <p class="sub">Sets your starting mobility drills and which joints get extra warm-up attention.</p>
      ${mob}
    </section>
    <button class="btn lg block" type="submit">Build my plan</button>
    ${registry.ids.length ? '<a class="btn ghost block" href="#/">Cancel</a>' : ''}
  </form>
  ${companyFooter()}`;
}

function submitOnboarding(form) {
  const f = new FormData(form);
  const num = k => Math.max(0, parseInt(f.get(k), 10) || 0);
  const dec = k => { const v = parseFloat(f.get(k)); return v > 0 ? v : null; };
  const units = f.get('units') === 'imperial' ? 'imperial' : 'metric';
  const pin = (f.get('pin') || '').trim();
  if (pin && !/^\d{4}$/.test(pin)) { toast('The PIN needs exactly 4 digits, or leave it blank.'); form.elements.pin.focus(); return; }
  if (!(f.get('name') || '').trim()) { toast('Add a name so you can find yourself on the sign-in screen.'); form.elements.name.focus(); return; }
  const height = dec('height');
  const equipment = Object.fromEntries(Object.keys(EQUIPMENT).map(k => [k, !!f.get('eq-' + k)]));
  const profile = {
    name: (f.get('name') || '').trim(),
    color: f.get('color') || AVATAR_COLORS[0],
    pin, units,
    height: height ? fromDisplay(height, { kind: 'length' }, units) : null,
    daysPerWeek: parseInt(f.get('days'), 10) || 3,
    equipment,
    setup: setupFor(equipment),
    sound: true, voice: true, theme: 'auto',
  };
  const body = {};
  if (dec('weight')) body.weight = fromDisplay(dec('weight'), { kind: 'mass' }, units);
  if (dec('waist')) body.waist = fromDisplay(dec('waist'), { kind: 'length' }, units);
  const test = Object.fromEntries(PLACEMENT_TESTS.map(t => [t.id, num('t-' + t.id)]));
  const mobility = Object.fromEntries(MOBILITY_CHECKS.map(m => [m.id, parseInt(f.get('m-' + m.id), 10)]));

  currentId = newId();
  state = createState(profile, test, body, mobility);
  registry.ids.push(currentId);
  saveRegistry(registry);
  persist();
  location.hash = '#/today';
  render();

  const show = ['push', equipment.pullup_bar ? 'pull' : 'home_pull', 'row', 'dips', 'squat', 'hinge', 'core', 'mob_shoulder', 'mob_hip', 'mob_squat'];
  const rows = show.filter(t => hasEquipment(state, currentEx(state, t))).map(t =>
    `<div class="row spread" style="flex-wrap:nowrap">${pictoTile(TRACKS[t].movement_pattern, 'sm')}<span class="sub" style="flex:1">${TRACKS[t].name}</span><strong style="text-align:right">${currentEx(state, t).name}</strong></div>`).join('');
  openModal(`
    <div class="celebrate"><span class="tile xl s-lime">${picto('cheer')}</span></div>
    <h2 style="text-align:center;padding:0">Your plan is ready, ${esc(profile.name)}</h2>
    <p class="sub" style="text-align:center">Your starting point on each progression:</p>
    <div class="stack" style="gap:8px">${rows}</div>
    ${profile.limited.length ? `<div class="note info">Extra warm-up focus on <strong>${jointList(profile.limited).toLowerCase()}</strong>, based on your mobility check.</div>` : ''}
    ${!equipment.pullup_bar ? `<div class="note info">${icon('home')}<span>No pull-up bar: your pulling work uses table rows and the bar-free home pull progression. Add a doorway bar later in Settings, Training setup, to unlock pull-ups, muscle-ups and levers.</span></div>` : ''}
    <button class="btn lg block" data-act="close">Let's go</button>`);
}

/* ---------- Profiles: picker, PIN, sign in/out ---------- */

function viewPicker() {
  const people = registry.ids.map(id => ({ id, s: loadProfileState(id) })).filter(p => p.s);
  const tiles = people.map(({ id, s }) => {
    const ph = phaseForWeek(s.progress.week);
    const streak = weekStreak(s);
    return `<button class="person" data-act="pick" data-id="${id}" style="--pc:${s.profile.color}">
      ${avatar(s.profile, 'lg')}
      <strong class="p-name">${esc(s.profile.name)}${s.profile.pin ? icon('lock', '', 'PIN protected') : ''}</strong>
      <small>${s.progress.week > TOTAL_WEEKS ? 'Program complete' : `Week ${s.progress.week} · ${ph.name}`}</small>
      ${s.active ? '<span class="pill warn">Workout in progress</span>' : streak ? `<span class="pill">${icon('streak')}${streak} week streak</span>` : '<span class="pill">Ready to start</span>'}
    </button>`;
  }).join('');

  return `
  <section class="zenith-hero">
    ${LOGO}
    <p class="zenith-title" aria-label="Zenith">ZENITH</p>
    <div class="band" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="zenith-tag">Zero to Zenith · personal calisthenics</div>
  </section>
  <section class="picker-head">
    <h1>${people.length ? 'Who’s training?' : 'Welcome'}</h1>
    <p class="sub">${people.length ? 'Tap your name to start your session.' : 'Add the first person to build their personal plan. It takes about five minutes, with a short strength and mobility test.'}</p>
  </section>
  <div class="people">
    ${tiles}
    <a class="person add" href="#/new"><span class="avatar lg add-av">${icon('plus')}</span><strong>Add person</strong><small>Takes 5 minutes</small></a>
  </div>
  <div class="row picker-foot">
    <button class="btn link" data-act="kiosk-settings">${icon('settings')}Kiosk settings</button>
  </div>
  ${companyFooter()}`;
}

function pickPerson(id) {
  const s = loadProfileState(id);
  if (!s) return;
  if (s.profile.pin) { showPinPad(id, s.profile); return; }
  signIn(id);
}

function showPinPad(id, profile) {
  ui.pin = { id, entered: '' };
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'del'].map(k => k === '' ? '<span></span>'
    : k === 'del' ? `<button data-act="pin-key" data-k="del" aria-label="Delete last digit">${icon('backspace')}</button>`
    : `<button data-act="pin-key" data-k="${k}">${k}</button>`).join('');
  openModal(`
    <div style="display:grid;justify-items:center;gap:8px">${avatar(profile, 'lg')}<h2>Hi ${esc(profile.name)}</h2><p class="sub" style="margin:0">Enter your PIN</p></div>
    <div class="pin-dots" id="pin-dots" role="status" aria-label="0 of 4 digits entered">${'<i></i>'.repeat(4)}</div>
    <p class="sub" id="pin-msg" style="text-align:center;margin:0;min-height:1.5em" aria-live="assertive"></p>
    <div class="pinpad">${keys}</div>`);
}

function pinKey(k) {
  const p = ui.pin;
  if (!p) return;
  if (k === 'del') p.entered = p.entered.slice(0, -1);
  else if (p.entered.length < 4) p.entered += k;
  document.querySelectorAll('#pin-dots i').forEach((d, i) => d.classList.toggle('on', i < p.entered.length));
  document.getElementById('pin-dots')?.setAttribute('aria-label', `${p.entered.length} of 4 digits entered`);
  if (p.entered.length === 4) {
    const s = loadProfileState(p.id);
    if (s && s.profile.pin === p.entered) {
      ui.pin = null; closeModal(); signIn(p.id);
    } else {
      p.entered = '';
      const dots = document.getElementById('pin-dots');
      const msg = document.getElementById('pin-msg');
      if (msg) msg.textContent = 'That PIN didn’t match. Try again.';
      dots.classList.add('shake');
      setTimeout(() => { dots.classList.remove('shake'); dots.querySelectorAll('i').forEach(d => d.classList.remove('on')); }, 400);
    }
  }
}

function signIn(id) {
  currentId = id;
  state = loadProfileState(id);
  state.profile.lastActive = new Date().toISOString();
  persist();
  lastInteraction = Date.now();
  location.hash = state.active ? '#/workout' : '#/today';
  render();
  toast(state.active ? `Welcome back, ${state.profile.name}. Your workout is waiting.` : `Hi ${state.profile.name}`);
}

function signOut(msg) {
  if (Player.open) Player.close();
  FormUI.close();
  stopRest();
  closeModal();
  persist();
  state = null;
  currentId = null;
  location.hash = '#/';
  render();
  window.scrollTo(0, 0);
  if (msg) toast(msg, 4000);
}

/* Kiosk: sign out automatically when nobody has touched the screen for a while. */
let lastInteraction = Date.now();
['pointerdown', 'keydown', 'input', 'wheel'].forEach(t => document.addEventListener(t, () => { lastInteraction = Date.now(); }, true));
setInterval(() => {
  const min = registry.settings.autoLogoutMin;
  if (!state || !min) return;
  if (Player.open && !Player.paused) { lastInteraction = Date.now(); return; } // hands-free player counts as activity
  const limit = (state.active ? Math.max(min, 15) : min) * 60000; // longer grace mid-workout for rests
  if (Date.now() - lastInteraction > limit) signOut('Signed out after inactivity — progress saved.');
}, 10000);

function showKioskSettings() {
  const opts = [0, 2, 5, 10, 30].map(m => `<label class="chip"><input type="radio" name="autologout" value="${m}" data-kiosk="logout" ${registry.settings.autoLogoutMin === m ? 'checked' : ''}><span>${m ? m + ' min' : 'Never'}</span></label>`).join('');
  openModal(`
    <h2>Kiosk settings</h2>
    <div class="field"><span>Auto sign-out when idle</span><div class="chips">${opts}</div>
      <small>Returns to the "Who's training?" screen. Mid-workout it waits at least 15 minutes, and never while the hands-free player is running. Workouts are always saved.</small></div>
    <button class="btn ghost block" data-act="fullscreen">${icon('fullscreen')}Toggle full screen</button>
    <div class="card stack">
      <h3>Backup</h3>
      <p class="sub" style="margin:0">All data lives in this browser only. Export regularly.</p>
      <div class="row"><button class="btn ghost" data-act="export-all">${icon('download')}Export everyone</button><button class="btn ghost" data-act="import">${icon('upload')}Import backup</button></div>
      <small>Importing a single-person backup adds them as a new person. Importing an "everyone" backup replaces all data.</small>
    </div>
    <button class="btn danger" data-act="erase-all" style="justify-self:start">Erase all people</button>`);
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => toast('Full screen is not available in this browser.'));
}

/* ---------- Today ---------- */

function planLine(e) {
  const ex = EX[e.ex];
  const target = fmtTarget(ex, e.sets, stat(state, ex.id).target);
  const family = ex.track ? TRACKS[ex.track].name : PATTERN_NAMES[ex.movement_pattern];
  return `<button class="plan-line" data-act="info" data-ex="${ex.id}" aria-label="How to do ${esc(ex.name)}: ${target}">
    <span class="plan-thumb">${animHTML(ex.id) || pictoTile(ex.movement_pattern)}</span>
    <span class="plan-name">${ex.name}<small>${family}</small></span><small>${target}</small>${icon('chevron')}</button>`;
}

/* The whole programme as a row of phase stripes, each as wide as its weeks, with a marker for this week. */
function phaseStrip(week) {
  const w = Math.min(week, TOTAL_WEEKS);
  const cells = PHASES.map(p => {
    const len = p.end - p.start + 1;
    const cls = week > p.end ? 'past' : week >= p.start ? 'cur' : '';
    const at = cls === 'cur' ? ((week - p.start + 0.5) / len) * 100 : 0;
    return `<i class="s-${phaseStripe(p.id)} ${cls}" style="--w:${len};--p:${at.toFixed(1)}%" title="Phase ${p.id}: ${p.name}, weeks ${p.start}–${p.end}"></i>`;
  }).join('');
  return `<div class="phase-strip" role="img" aria-label="Week ${w} of ${TOTAL_WEEKS}, phase ${phaseForWeek(w).id} of ${PHASES.length}">${cells}</div>`;
}

/* Then and now: each benchmark's first result against the latest, with the change. */
function thenAndNowCard() {
  const rows = BENCHMARKS.map(b => {
    const pts = state.benchmarks
      .filter(x => x.values[b.id] !== undefined && x.values[b.id] !== null && x.values[b.id] !== '')
      .map(x => Number(x.values[b.id]));
    if (pts.length < 2) return null;
    const first = pts[0], last = pts[pts.length - 1];
    const diff = last - first;
    const sign = diff > 0 ? '+' : '';
    const unit = b.unit === 's' ? 's' : '';
    const tone = diff > 0 ? 'good' : diff < 0 ? 'warn' : '';
    return `<li class="then-now"><strong>${b.name}</strong>
      <span class="tn-values">${first}${unit} ${icon('arrow', '', 'to')} <b>${last}${unit}</b></span>
      <span class="pill ${tone}">${sign}${diff}${unit}</span></li>`;
  }).filter(Boolean);
  if (!rows.length) return '';
  return `<section class="card">
    <div class="card-head"><h2>Then and now</h2><small>First retest against the latest</small></div>
    <ul class="then-now-list">${rows.join('')}</ul>
  </section>`;
}

/* Progress card: a picture of this person's totals, drawn on the device (nothing is uploaded).
   Shared with the system share sheet where it exists; otherwise downloaded as a PNG. */
async function shareProgressCard() {
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const t = totals(state);
  const streak = weekStreak(state);
  const earned = badgesFor(state).filter(b => b.earned);
  const ink = '#14233a', soft = '#3b4a5c';
  const stripes = ['#7cc0ea', '#6dbe8a', '#bcc2c9', '#f5a642', '#b9db6e'];
  const font = (w, px) => `${w} ${px}px Sen, "Segoe UI", system-ui, sans-serif`;
  try { await document.fonts.load(font(800, 40)); } catch { /* the fallback face is fine */ }

  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  stripes.forEach((col, i) => { g.fillStyle = col; g.fillRect((W / 5) * i, 0, W / 5 + 1, 24); });

  g.fillStyle = ink;
  g.font = font(800, 44);
  g.fillText('Z E N I T H', 90, 140);
  g.font = font(800, 112);
  g.fillText(state.profile.name.slice(0, 16), 90, 320);
  g.fillStyle = soft;
  g.font = font(400, 40);
  g.fillText(`Training progress · week ${Math.min(state.progress.week, TOTAL_WEEKS)}`, 90, 390);

  const stats = [
    [t.sessions, 'workouts'], [t.reps.toLocaleString(), 'reps'],
    [Math.round(t.seconds / 60), 'minutes of holds'], [streak, 'week streak'],
  ];
  stats.forEach(([v, label], i) => {
    const x = 90 + (i % 2) * 470, y = 480 + Math.floor(i / 2) * 250;
    g.fillStyle = stripes[[0, 1, 3, 4][i]];
    g.fillRect(x, y, 420, 14);
    g.fillStyle = ink;
    g.font = font(800, 104);
    g.fillText(String(v), x, y + 130);
    g.fillStyle = soft;
    g.font = font(400, 34);
    g.fillText(label, x, y + 185);
  });

  g.fillStyle = ink;
  g.font = font(700, 48);
  g.fillText(`${earned.length} of ${BADGES.length} badges`, 90, 1060);
  g.fillStyle = soft;
  g.font = font(400, 34);
  const names = earned.slice(0, 3).map(b => b.name).join('  ·  ');
  if (names) g.fillText(names, 90, 1120);

  g.fillStyle = soft;
  g.font = font(400, 30);
  g.fillText('Zero to Zenith · a Silverlight DevTech project', 90, H - 90);

  const blob = await new Promise(res => c.toBlob(res, 'image/png'));
  const file = new File([blob], 'zenith-progress.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'My Zenith progress' }); return; } catch { /* cancelled: fall through */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'zenith-progress.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Progress card saved to your downloads');
}

/* Optional daily check-in. It only suggests a gentler session; the plan itself never changes. */
function checkinCard() {
  const c = (state.checkins || {})[today()] || {};
  const scale = (k, label, lo, hi) => `<div class="field"><span>${label} <small>(1 ${lo}, 5 ${hi})</small></span><div class="chips">${[1, 2, 3, 4, 5].map(v =>
    `<button class="btn sm ghost" style="min-width:44px" data-act="checkin" data-k="${k}" data-v="${v}" aria-pressed="${c[k] === v}" aria-label="${label}: ${v}">${v}</button>`).join('')}</div></div>`;
  const gentle = (c.energy && c.energy <= 2) || (c.sore && c.sore >= 4);
  const note = gentle
    ? `<div class="note info">Take it gently today: add 3 minutes of easy movement to your warm-up, and stop each set 2 reps short of your target. Your plan itself is unchanged.</div>`
    : '';
  return `<section class="card stack">
    <div class="card-head" style="margin:0"><h2>How are you today?</h2><small>Optional, just for you</small></div>
    ${scale('energy', 'Energy', 'drained', 'fresh')}
    ${scale('sore', 'Soreness', 'none', 'very sore')}
    ${note}
  </section>`;
}

/* Last seven days at a glance, with the next focus. */
function weeklyCard() {
  const w = weeklySummary(state);
  if (!w.sessions && !w.reps && !w.minutesHeld) {
    return `<section class="card"><div class="card-head"><h2>This week</h2></div><p class="sub">Your weekly summary appears here after your first workout: workouts, reps, holds and level-ups.</p></section>`;
  }
  const s = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  return `<section class="card">
    <div class="card-head"><h2>Last 7 days</h2><small>${s(w.activeDays, 'active day', 'active days')} · ${s(w.restDays, 'rest day', 'rest days')}</small></div>
    <ul class="weekly">
      <li><span><strong>${s(w.sessions, 'workout', 'workouts')}</strong> finished</span></li>
      <li><span><strong>${w.reps.toLocaleString()}</strong> reps${w.minutesHeld ? ` and <strong>${w.minutesHeld}</strong> minutes of holds` : ''}</span></li>
      ${w.levelUps ? `<li><span><strong>${s(w.levelUps, 'level up', 'level ups')}</strong></span></li>` : ''}
      ${w.focus ? `<li><span>Next focus: <strong>${w.focus.name}</strong> (level ${w.focus.level} of ${w.focus.of})</span></li>` : ''}
    </ul>
  </section>`;
}

function viewToday() {
  const p = state.progress;
  const phase = phaseForWeek(p.week);
  const done = p.week > TOTAL_WEEKS;
  const plan = planSession(state);
  const t = totals(state);
  const tip = TIPS[Math.floor(Date.now() / DAY) % TIPS.length];
  const benchThisWeek = state.benchmarks.some(b => b.week === p.week);
  const lastWeigh = daysSinceMetric(state, 'weight');
  const checkInDue = lastWeigh === null || lastWeigh >= 7;
  const main = plan.entries.filter(e => e.block === 'main');
  const ss = plan.entries.filter(e => e.block === 'superset');
  const minutes = Math.round(estimateMinutes(plan));
  const setup = SETUPS[state.profile.setup];

  const milestones = phase.milestones.map(m => {
    const ok = milestoneDone(state, m);
    return `<li class="${ok ? 'done' : ''}"><span class="tick">${ok ? icon('check', '', 'Done') : ''}</span><span class="m-text">${m.text}</span></li>`;
  }).join('');

  const actions = state.active
    ? `<button class="btn lg block" data-act="guided">${icon('play')}Resume hands-free</button><a class="btn ghost block" href="#/workout">Resume and log by hand</a>`
    : `<button class="btn lg block" data-act="start-guided">${icon('play')}Start hands-free workout</button>
       <div class="row"><button class="btn ghost" data-act="start">Log by hand</button><button class="btn ghost" data-act="start-mobility">Mobility session</button></div>`;

  const kit = state.profile.setup !== 'gym'
    ? `<div class="kit-line">${icon(setup?.icon || 'home')}<span><strong>${setup?.name || 'Custom setup'}</strong>${(() => { const items = householdItems(plan.entries); return items.length ? `: you'll need ${items.join(', ')}` : ': no equipment needed today'; })()}</span></div>`
    : '';

  return `
  <div class="today-grid">
  <div class="today-main">
    <section class="stack s-${phaseStripe(phase.id)}" style="gap:16px">
      <div class="week-hero">
        <div class="week-num">${done ? `<span>DONE</span><b>${icon('peak')}</b>` : `<span>WEEK</span><b>${p.week}</b>`}</div>
        <div>
          <h1>${done ? 'Program complete' : phase.name}</h1>
          <p class="sub">${done ? 'Every phase finished' : `Phase ${phase.id} of ${PHASES.length} · ${phase.split} · weeks ${phase.start}–${phase.end}`}</p>
          ${plan.deload ? '<p style="margin-top:8px"><span class="pill warn">Deload week</span></p>' : ''}
        </div>
      </div>
      <div>
        ${phaseStrip(p.week)}
        <div class="phase-legend"><span>Week ${Math.min(p.week, TOTAL_WEEKS)} of ${TOTAL_WEEKS}</span><span>${PHASES.length} phases</span></div>
      </div>
      <p class="sub">${done ? 'You’ve finished every phase of your plan. Keep training on the Peak phase, retest often, and set new goals.' : phase.focus}</p>
    </section>

    ${state.recovery && !state.active ? `
    <section class="card prompt warn">
      <div><h3>Recovery suggested: ${esc(state.recovery.reason)}</h3>
        <p class="sub" style="margin-top:4px">A mobility day keeps you moving while your joints recover. It doesn't count toward your program week.</p></div>
      <div class="row"><button class="btn" data-act="start-mobility">Start mobility day</button><button class="btn ghost" data-act="dismiss-recovery">Train anyway</button></div>
    </section>` : ''}

    <section class="card session">
      <div class="session-head">
        <div><h2>${state.active ? 'Workout in progress' : `Next: ${plan.template.name}`}</h2>
          <p class="meta">Session ${p.sessionInWeek + 1} of ${state.profile.daysPerWeek} this week · about ${minutes} min · warm-up focus on ${jointList(plan.focusJoints).toLowerCase()}</p></div>
      </div>
      <div class="session-actions">${actions}</div>
      ${kit}
      <div class="ex-list">
        <div class="list-label">Main strength <small>· tap an exercise to see how it's done</small></div>
        ${main.map(planLine).join('')}
        ${ss.length ? `<div class="list-label">Superset: core and mobility</div>${ss.map(planLine).join('')}` : ''}
      </div>
      <small>Cool-down: ${plan.cooldown.map(c => c.name.toLowerCase()).join(', ')}</small>
      ${plan.notes.map(n => `<div class="note">${esc(n)}</div>`).join('')}
      ${plan.deload ? '<div class="note info">Deload: fewer sets, and stop 2–3 reps short of failure. Targets and levels don’t change this week.</div>' : ''}
    </section>
  </div>

  <div class="today-side">
    ${plan.deload && !benchThisWeek ? `
    <section class="card prompt">
      <div><h3>Retest time</h3><p class="sub" style="margin-top:2px">End of phase: record your benchmarks to see how far you've come.</p></div>
      <button class="btn ghost" data-act="retest">Record retest</button>
    </section>` : ''}

    ${checkInDue ? `
    <section class="card prompt">
      <div><h3>Weekly check-in</h3><p class="sub" style="margin-top:2px">${lastWeigh === null ? 'Log your body weight and waist to track changes over time.' : `It's been ${lastWeigh} days since your last weigh-in.`}</p></div>
      <button class="btn ghost" data-act="log-body">Log body</button>
    </section>` : ''}

    <section class="stats" aria-label="Your numbers">
      <div class="stat s-blue"><b>${weekStreak(state)}</b><span>week streak</span></div>
      <div class="stat s-green"><b>${sessionsThisCalendarWeek(state)}<small> / ${state.profile.daysPerWeek}</small></b><span>sessions this week</span></div>
      <div class="stat s-orange"><b>${t.sessions}</b><span>total sessions</span></div>
      <div class="stat s-lime"><b>${t.reps.toLocaleString()}</b><span>total reps</span></div>
    </section>

    ${checkinCard()}

    ${weeklyCard()}

    <section class="card">
      <div class="card-head"><h2>Phase ${phase.id} milestones</h2><a href="#/plan" class="btn link">See roadmap</a></div>
      <ul class="milestones">${milestones}</ul>
    </section>

    <section class="card">
      <h3>${tip.title}</h3>
      <p class="meta" style="margin:2px 0 8px">Coach’s tip</p>
      <p class="sub">${tip.text}</p>
    </section>
  </div>
  </div>`;
}

function estimateMinutes(plan) {
  let s = plan.warmup.reduce((a, d) => a + d.secs, 0) + plan.cooldown.reduce((a, c) => a + c.secs * (c.perSide ? 2 : 1), 0);
  for (const e of plan.entries) {
    const ex = EX[e.ex];
    const work = ex.type === 'hold' ? stat(state, ex.id).target + 5 : 40;
    s += e.sets * (work * (ex.target.perSide ? 2 : 1) + (e.block === 'superset' ? 38 : restFor(ex)));
  }
  return s / 60;
}

function startWorkout(kind, guided) {
  startSession(state, kind);
  persist();
  location.hash = '#/workout';
  window.scrollTo(0, 0);
  if (guided) setTimeout(() => Player.launch(0), 0);
}

/* ---------- Workout (manual logging view) ---------- */

function rirChips(i, j, s) {
  return `<div class="rir-row" role="group" aria-label="Reps in reserve for set ${j + 1}"><span>Left in the tank</span>${RIR_OPTIONS.map(o =>
    `<button class="rir-chip ${s.rir === o.v ? 'on' : ''}" data-act="set-rir" data-i="${i}" data-j="${j}" data-v="${o.v}" aria-label="${o.label} reps in reserve">${o.label}</button>`).join('')}</div>`;
}

function exCard(e, i) {
  const ex = EX[e.ex];
  const T = ex.track ? TRACKS[ex.track] : null;
  const last = lastPerformance(state, ex.id);
  const complete = e.sets.every(s => s.done);
  const unit = ex.type === 'hold' ? 'sec' : 'reps';
  const canEasier = ex.track && prevIndex(state, ex.track, ex.level) !== null;
  const canHarder = ex.track && nextIndex(state, ex.track, ex.level) !== null;

  const sets = e.sets.map((s, j) => `
    <div class="set-wrap">
      <div class="set ${s.done ? 'done' : ''}">
        <span class="set-n">Set ${j + 1}</span>
        <input type="number" inputmode="numeric" min="0" data-set="${i}:${j}" value="${s.value ?? ''}" placeholder="${last?.values[j] ?? e.target}" aria-label="Set ${j + 1} ${unit}">
        ${ex.type === 'hold'
          ? `<button class="btn sm ghost hold" data-act="guided-set" data-i="${i}" data-j="${j}" title="Timed hold with a 5-second countdown">${icon('timer')}Timer</button>`
          : `<span class="set-unit">${unit}</span>`}
        <button class="check" data-act="set" data-i="${i}" data-j="${j}" aria-pressed="${s.done}" aria-label="Set ${j + 1} done">${icon('check')}</button>
      </div>
      ${s.done ? rirChips(i, j, s) : ''}
    </div>`).join('');

  const formKind = state.profile.formCheck ? Form.kindFor(ex) : null;
  return `<section class="card ex ${complete ? 'complete' : ''}">
    <div class="ex-top">
      <div class="ex-head">
      ${ANIM[ex.id] ? `<button class="ex-thumb" data-act="info" data-ex="${ex.id}" aria-label="Show how to do ${esc(ex.name)}">${animHTML(ex.id)}</button>` : pictoTile(ex.movement_pattern, 'lg')}
      <div>
        <h3 class="ex-name">${ex.name}</h3>
        <div class="eyebrow">${T ? `${T.name} · level ${ex.level + 1} of ${T.steps.length}` : 'Alternative'}${T?.name === PATTERN_NAMES[ex.movement_pattern] ? '' : ' · ' + PATTERN_NAMES[ex.movement_pattern]}</div>
        <div class="ex-meta">Target <strong>${e.target}${unitWord(ex)}</strong>${ex.target.perSide ? ' / side' : ''} × ${e.sets.length} · range ${ex.target.min}–${ex.target.max} · rest ${e.block === 'superset' ? 'after pair' : restFor(ex) + 's'}</div>
        <div class="ex-meta">${last ? `Last time: ${last.values.map((v, k) => fmtValue(v, ex.type) + (last.rir[k] != null ? ` @${last.rir[k]}` : '')).join(', ')}` : 'First time at this level'}</div>
        ${state.profile.tempo && ex.type !== 'hold' ? '<div class="ex-meta tempo">Tempo 3‑1‑1: lower over 3 seconds, pause 1, lift in 1.</div>' : ''}
      </div>
      </div>
      <button class="icon-btn" data-act="info" data-ex="${ex.id}" aria-label="How to do ${esc(ex.name)}">${icon('info')}</button>
    </div>
    <div class="sets">${sets}</div>
    <div class="pain-row" role="group" aria-label="Joint discomfort"><small>Joint discomfort?</small>${ex.joint_stress.map(j => `<button class="pain-chip ${e.pain.includes(j) ? 'on' : ''}" data-act="pain" data-i="${i}" data-j="${j}" aria-pressed="${e.pain.includes(j)}">${e.pain.includes(j) ? icon('warning') : ''}${JOINTS[j]}</button>`).join('')}</div>
    ${formKind ? `<div class="ex-actions">
      <button class="btn sm ghost fc-open" data-act="form-check" data-ex="${ex.id}" aria-label="Open form check with the camera for ${esc(ex.name)}">${icon('camera')}Form check</button>
    </div>` : ''}
    ${ex.track ? `<div class="ex-actions">
      <button class="btn sm ghost" data-act="easier" data-i="${i}" ${canEasier ? '' : 'disabled'}>${icon('down')}Too hard: easier move</button>
      <button class="btn sm ghost" data-act="harder" data-i="${i}" ${canHarder ? '' : 'disabled'}>${icon('up')}Too easy: harder move</button>
    </div>` : ''}
  </section>`;
}

function drillList(items, doneKey, label) {
  const a = state.active;
  return items.map((d, k) => `<label class="check-row"><input type="checkbox" data-drill="${doneKey}" data-k="${k}" ${a[doneKey].includes(k) ? 'checked' : ''}>
    <span class="plan-thumb">${drillAnimId(d.name) ? animHTML(drillAnimId(d.name), '', d.name) : pictoTile('mobility')}</span>
    <div><strong>${esc(d.name)}</strong> <small>${d.secs}s${d.perSide ? ' / side' : ''}${d.joint && d.joint !== 'general' ? ' · ' + JOINTS[d.joint].toLowerCase() : ''}</small><br><small>${esc(d.cue || '')}</small></div></label>`).join('');
}

function viewWorkout() {
  const a = state.active;
  const total = a.entries.reduce((n, e) => n + e.sets.length, 0);
  const done = a.entries.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
  const cards = a.entries.map((e, i) => ({ e, i }));
  const main = cards.filter(c => c.e.block === 'main');
  const groups = [...new Set(cards.filter(c => c.e.block === 'superset').map(c => c.e.group))];

  return `
  <section class="card stack s-${a.kind === 'mobility' ? 'lime' : phaseStripe(a.phaseId)}">
    <div class="row spread">
      <div><h1 style="font-size:1.5rem">${a.template}</h1><p class="meta">${a.kind === 'mobility' ? 'Recovery session' : `Week ${a.week} · phase ${a.phaseId}`}</p></div>
      ${a.deload ? '<span class="pill warn">Deload</span>' : ''}
    </div>
    <div class="segs" role="progressbar" aria-label="Sets done" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}">${Array.from({ length: total }, (_, k) => `<i class="${k < done ? 'on' : ''}"></i>`).join('')}</div>
    <small><strong style="color:var(--text)">${done} of ${total} sets done.</strong> After each set, tap how many more clean reps you had left (reps in reserve). It sets your next targets.</small>
    <button class="btn lg block" data-act="guided">${icon('play')}Hands-free mode</button>
    ${a.notes.map(n => `<div class="note">${esc(n)}</div>`).join('')}
  </section>

  <details class="card" ${a.warmDone.length < a.warmup.length ? 'open' : ''}>
    <summary class="row spread"><h3>${chev()} Warm-up <small>(5 min · ${jointList(a.focusJoints || []).toLowerCase()})</small></h3>
      <span class="pill ${a.warmDone.length === a.warmup.length ? 'good' : ''}" data-count="warmDone">${a.warmDone.length}/${a.warmup.length}</span></summary>
    <div style="margin-top:6px">${drillList(a.warmup, 'warmDone')}</div>
  </details>

  ${main.length ? '<h2 style="margin:8px 0 0">Main strength</h2>' : ''}
  ${main.map(c => exCard(c.e, c.i)).join('')}

  ${groups.map(g => `<div class="superset">
    <div class="ss-head"><span class="tile sm s-silver">${picto('core')}</span><div><h3>Superset ${g}</h3><small>Alternate one set of each · 15 s between · 60 s after each round</small></div></div>
    ${cards.filter(c => c.e.group === g).map(c => exCard(c.e, c.i)).join('')}
  </div>`).join('')}

  <details class="card">
    <summary class="row spread"><h3>${chev()} Cool-down stretches</h3>
      <span class="pill ${a.coolDone.length === a.cooldown.length ? 'good' : ''}" data-count="coolDone">${a.coolDone.length}/${a.cooldown.length}</span></summary>
    <div style="margin-top:6px">${drillList(a.cooldown, 'coolDone')}</div>
  </details>

  <button class="btn lg block" data-act="finish">Finish workout</button>
  <button class="btn ghost block" data-act="discard">Discard workout</button>`;
}

/* Harder set (1 rep or less in reserve): rest a bit longer. Easy set (3+ in reserve): a bit shorter. */
function restAdjustment(rir) {
  if (rir === null || rir === undefined) return 0;
  if (rir <= 1) return 30;
  if (rir >= 3) return -15;
  return 0;
}

function restAfter(i) {
  const e = state.active.entries[i];
  if (e.block !== 'superset') return restFor(EX[e.ex]);
  const members = state.active.entries.filter(x => x.block === 'superset' && x.group === e.group);
  return members[members.length - 1] === e ? 60 : 15;
}

function markSet(i, j) {
  const e = state.active.entries[i];
  const s = e.sets[j];
  if (!s.done && (s.value === null || s.value === '')) {
    const last = lastPerformance(state, e.ex);
    s.value = last?.values[j] ?? e.target;
  }
  s.done = !s.done;
  persist();
  render();
  if (s.done && state.profile.celebrate !== false) {
    Fx.pop(document.querySelector(`[data-act="set"][data-i="${i}"][data-j="${j}"]`)?.closest('.set'));
  }
  if (s.done) {
    const lastSet = i === state.active.entries.length - 1 && e.sets.every(x => x.done);
    if (!lastSet) startRest(restAfter(i));
  }
}

function finishWorkout(skipConfirm) {
  const a = state.active;
  const left = a.entries.reduce((n, e) => n + e.sets.filter(s => !s.done).length, 0);
  if (!a.entries.some(e => e.sets.some(s => s.done))) { toast('Log at least one set first — or discard the workout.'); return; }
  if (left && !skipConfirm && !confirm(`${left} set${left > 1 ? 's are' : ' is'} not marked done. Finish anyway?`)) return;
  stopRest();
  const earlier = new Set(badgesFor(state).filter(b => b.earned).map(b => b.id));
  const res = finishSession(state);
  persist();
  location.hash = '#/today';
  render();
  showSummary(res);
  const fresh = badgesFor(state).filter(b => b.earned && !earlier.has(b.id));
  celebrate(res, fresh);
  if (fresh.length) toast('New badge: ' + fresh.map(b => b.name).join(', '), 4000);
}

/* Celebrate level-ups after the summary opens. Text already says what happened. */
function celebrate(res, fresh = []) {
  if (state.profile.celebrate === false || !(res.levelUps.length || res.mastered.length || fresh.length)) return;
  setTimeout(() => {
    const target = $modalBody.querySelector('.levelup') || $modalBody;
    Fx.burst(target);
    Fx.chime(state.profile.sound !== false);
  }, 150);
}

function showSummary(res) {
  const r = res.record;
  const n = id => EX[id].name;
  const unitOf = id => unitWord(EX[id]);
  const ups = res.levelUps.map(u => `<div class="levelup">${pictoTile(TRACKS[u.track].movement_pattern)}<div><strong>${TRACKS[u.track].name} level up</strong><br>
    <small>${n(u.from)} ${icon('arrow', '', 'to')} ${n(u.to)}</small></div></div>`).join('');
  const targets = [
    ...res.targetUps.map(t => `<li>${n(t.ex)}: <strong>${t.from} → ${t.to}${unitOf(t.ex)}</strong></li>`),
    ...res.targetDowns.map(t => `<li>${n(t.ex)}: eased to <strong>${t.to}${unitOf(t.ex)}</strong> <small>(missed twice)</small></li>`),
  ].join('');
  const prs = res.prs.map(p => `<li>${n(p.ex)}: <strong>${fmtValue(p.value, EX[p.ex].type)}</strong> <small>(was ${fmtValue(p.prev, EX[p.ex].type)})</small></li>`).join('');
  const blocked = res.blocked.map(b => `<div class="note info">You've mastered ${n(b.ex)}! <strong>${n(b.next)}</strong> unlocks when you master ${b.need.map(n).join(' and ')}.</div>`).join('');
  const reg = res.regress.map(g => `<div class="note row spread"><span>${n(g.from)} has been tough twice. Step back to <strong>${n(g.to)}</strong>?</span>
    <button class="btn sm" data-act="regress" data-l="${g.track}" data-s="${g.level}">Step back</button></div>`).join('');
  const eased = res.eased.map(x => `<li>${TRACKS[x.track].name}: one level easier for 4 days (${JOINTS[x.joint].toLowerCase()})</li>`).join('');
  const mastered = res.mastered.map(id => `<li>You've topped out ${n(id)} — add reps, slow the tempo or add weight.</li>`).join('');
  const nextPhase = phaseForWeek(state.progress.week);

  openModal(`
    <div class="celebrate"><span class="tile xl s-${res.levelUps.length ? 'orange' : 'lime'}">${picto('cheer')}</span></div>
    <h2 style="text-align:center;padding:0">${r.kind === 'mobility' ? 'Mobility session complete' : 'Workout complete'}</h2>
    <p class="sub" style="text-align:center">${r.template} · ${r.minutes} min · ${r.entries.reduce((k, e) => k + e.values.length, 0)} sets${r.avgRir !== null ? ` · avg RIR ${r.avgRir}` : ''}</p>
    ${res.newPhase ? `<div class="note info"><strong>New phase unlocked: Phase ${nextPhase.id} — ${nextPhase.name}.</strong><br>${nextPhase.focus}</div>` : ''}
    ${res.weekDone && !res.newPhase ? `<div class="note info">Week ${state.progress.week - 1} done! On to week ${state.progress.week}.</div>` : ''}
    ${ups}${blocked}
    ${targets ? `<div><h3>Next session targets</h3><ul>${targets}</ul></div>` : ''}
    ${prs ? `<div><h3>Personal bests</h3><ul>${prs}</ul></div>` : ''}
    ${eased ? `<div><h3>Joint care</h3><ul>${eased}</ul></div>` : ''}
    ${mastered ? `<ul>${mastered}</ul>` : ''}
    ${reg}
    <div id="recovery-note">${res.recovery ? `<div class="note">Recovery suggested: ${esc(res.recovery.reason)}. A mobility day is ready on the Today screen.</div>` : ''}</div>
    <div class="field"><span>How hard did that feel overall?</span>
      <div class="chips" id="effort" role="group" aria-label="Overall effort">${EFFORT.map((e, k) => `<button class="btn sm ghost" data-act="effort" data-v="${k}" aria-pressed="false">${e}</button>`).join('')}</div></div>
    <button class="btn lg block" data-act="close">Done</button>`);
}

/* ---------- Rest timer (manual logging mode) ---------- */

const rest = { end: 0, iv: null };
const $rest = document.getElementById('rest');
const $restTime = document.getElementById('rest-time');

function startRest(sec) {
  Cue.init();
  rest.end = Date.now() + sec * 1000;
  rest.lastSec = null;
  $rest.hidden = false;
  $rest.classList.remove('go');
  clearInterval(rest.iv);
  tickRest();
  rest.iv = setInterval(tickRest, 250);
}

function tickRest() {
  const left = Math.ceil((rest.end - Date.now()) / 1000);
  if (left <= 0) {
    clearInterval(rest.iv);
    $restTime.textContent = 'Go!';
    $rest.classList.add('go');
    Cue.go();
    rest.iv = setTimeout(stopRest, 3000);
    return;
  }
  if (left !== rest.lastSec) { rest.lastSec = left; if (left <= 3) Cue.tick(); }
  $restTime.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

function stopRest() {
  clearInterval(rest.iv);
  clearTimeout(rest.iv);
  $rest.hidden = true;
}

/* ---------- Exercise info (graph node) ---------- */

function exLinkList(ids, mark) {
  if (!ids.length) return '<small class="muted">None</small>';
  return `<div class="chips">${ids.map(id => `<button class="pill-btn" data-act="info" data-ex="${id}">${mark ? (isMastered(state, id) ? icon('check', '', 'Mastered') : icon('lock', '', 'Not mastered yet')) : ''}${EX[id].name}</button>`).join('')}</div>`;
}

function showInfo(id, fromSkills) {
  const ex = EX[id];
  const T = ex.track ? TRACKS[ex.track] : null;
  const cur = ex.track && state.levels[ex.track] === ex.level;
  const st = state.ex[id];
  const unmet = ex.track ? unmetPrereqs(state, id) : [];
  const q = encodeURIComponent(`${ex.name} calisthenics tutorial`);
  const equip = ex.required_equipment.filter(x => x !== 'none');
  openModal(`
    <div class="row" style="flex-wrap:nowrap">${pictoTile(ex.movement_pattern)}<div><h2>${ex.name}</h2>
    <div class="eyebrow">${T ? `${T.name} · level ${ex.level + 1} of ${T.steps.length}` : 'Alternative exercise'} · ${PATTERN_NAMES[ex.movement_pattern]}</div></div></div>
    <div class="video-box">
      ${animHTML(ex.id, 'essential') || '<div class="video-fallback"><span>No animation for this exercise yet</span></div>'}
      <video class="ex-video" src="${ex.video_url}" autoplay loop muted playsinline hidden onloadeddata="this.hidden=false"></video>
    </div>
    <a class="btn sm link" style="justify-self:start" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">${icon('play')}Watch real demos on YouTube (opens a website)</a>
    <div class="row">
      <span class="pill accent">${ex.target.min}–${ex.target.max}${ex.type === 'hold' ? 's hold' : ' reps'}${ex.target.perSide ? ' / side' : ''}</span>
      ${st ? `<span class="pill">Your target: ${st.target}${unitWord(ex)}</span>` : ''}
      ${cur ? `<span class="pill good">${icon('check')}Current level</span>` : ''}
      ${equip.map(q2 => `<span class="pill ${state.profile.equipment[q2] ? '' : 'warn'}">${EQUIPMENT[q2].name}</span>`).join('') || '<span class="pill">No equipment</span>'}
    </div>
    <div class="row"><small class="muted">Joint stress:</small>${ex.joint_stress.map(j => `<span class="pill joint">${JOINTS[j]}</span>`).join('')}</div>
    <div><h3>Form & joint safety</h3><ul class="sub">${ex.cues.map(c => `<li>${c}</li>`).join('')}</ul></div>
    <div><h3>Common mistakes</h3><ul class="sub">${ex.common_mistakes.map(c => `<li>${c}</li>`).join('')}</ul></div>
    ${ex.track ? `
    <div class="grid2">
      <div><h3>Prerequisites</h3>${exLinkList(ex.prerequisite_ids, true)}</div>
      <div><h3>Unlocks</h3>${exLinkList(ex.next_progression_ids, false)}</div>
    </div>
    <p class="sub" style="font-size:.9rem">Mastery: every set at <strong>${ex.target.max}${unitWord(ex)}</strong> with at least 1 rep in reserve, two sessions in a row.</p>` : ''}
    ${fromSkills && ex.track && !cur ? `${unmet.length ? `<div class="note">Locked: master ${unmet.map(x => EX[x].name).join(' and ')} first. You can still set it manually if you already have the skill.</div>` : ''}
      <button class="btn block" data-act="setlevel" data-l="${ex.track}" data-s="${ex.level}">Set as my current level</button>` : ''}`);
}

/* ---------- Plan ---------- */

function viewPlan() {
  const w = state.progress.week;
  const cur = phaseForWeek(w);
  const sched = SCHEDULES[state.profile.daysPerWeek] || SCHEDULES[3];
  const how = TIPS.slice(0, 4).map(t => `<div><h3>${t.title}</h3><p class="sub">${t.text}</p></div>`).join('');

  const phases = PHASES.map(p => {
    const isCur = p.id === cur.id && w <= TOTAL_WEEKS;
    const past = w > p.end;
    const ms = p.milestones.map(m => {
      const ok = milestoneDone(state, m);
      return `<li class="${ok ? 'done' : ''}"><span class="tick">${ok ? icon('check', '', 'Done') : ''}</span><span class="m-text">${m.text}</span></li>`;
    }).join('');
    const templates = p.templates.map(t => `<div style="margin-top:6px"><strong style="font-size:.9rem">${t.name}</strong><br><small>${t.slots.map(s => TRACKS[s].name).join(' · ')} · core + mobility superset</small></div>`).join('');
    const doneCount = p.milestones.filter(m => milestoneDone(state, m)).length;
    return `<details class="card phase-card s-${phaseStripe(p.id)} ${isCur ? 'current' : ''} ${!isCur && !past ? 'dim' : ''}" ${isCur ? 'open' : ''}>
      <summary>
        <div class="row spread" style="flex-wrap:nowrap">
          <div class="row" style="flex-wrap:nowrap"><span class="phase-n">${p.id}</span><div><h2>${p.name} ${chev()}</h2><p class="meta">Weeks ${p.start}–${p.end}</p></div></div>
          ${isCur ? '<span class="pill stripe">You are here</span>' : past ? `<span class="pill good">${icon('check')}${doneCount}/${p.milestones.length}</span>` : `<span class="pill">${p.split}</span>`}
        </div>
      </summary>
      <p class="sub">${p.focus}</p>
      <p><small>${p.split} · designed for ${p.recDays} days/week · ${p.sets} working sets · last week is a deload</small></p>
      ${templates}
      <h3 style="margin-top:12px">Milestones</h3>
      <ul class="milestones">${ms}</ul>
      ${isCur && w > p.start ? `<button class="btn sm ghost" style="margin-top:12px" data-act="repeat-phase" data-p="${p.id}">${icon('restart')}Restart this phase</button>` : ''}
    </details>`;
  }).join('');

  return `
  <section class="card">
    <h1 style="font-size:1.5rem">${state.profile.daysPerWeek} training days a week</h1>
    <p class="meta">Your weekly rhythm</p>
    <div class="week-days">${DAYS.map(d => `<div class="${sched.includes(d) ? 'on' : ''}">${d}</div>`).join('')}</div>
    <p class="sub" style="font-size:.9rem;margin-top:10px">Every session: a 5-minute warm-up matched to the joints you'll load, main strength work, a core + mobility superset, and a targeted cool-down.</p>
    ${cur.recDays !== state.profile.daysPerWeek ? `<div class="note info">Phase ${cur.id} is designed for ${cur.recDays} days/week. You can change your days in <a href="#/settings">Settings</a> — either way works.</div>` : ''}
  </section>
  <section class="card stack"><h2>How the program works</h2>${how}</section>
  <h2 style="margin:8px 0 0">Your roadmap</h2>
  <div class="timeline">${phases}</div>`;
}

/* ---------- Skills (progression graph) ---------- */

/* What's next on a track: the next move, or what it still needs (another track's move). */
function nextUnlockLine(track, lvl) {
  const nx = nextIndex(state, track, lvl);
  if (nx === null) return 'Top of this track: well done';
  const next = exAt(track, nx);
  const need = unmetPrereqs(state, next.id);
  return need.length
    ? `Next: ${next.name} · unlocks once you master ${need.map(c => EX[c].name).join(' and ')}`
    : `Next: ${next.name}`;
}

function viewSkills() {
  const w = state.progress.week;
  const groups = ['push', 'pull', 'legs', 'core', 'mobility'];
  const cards = track => {
    const T = TRACKS[track];
    const ids = TRACK_EX[track];
    const lvl = state.levels[track] || 0;
    const scheduled = isTrackScheduled(track, Math.min(w, TOTAL_WEEKS));
    const unlock = phaseUnlockOf(track);
    const anyAvail = ids.some(id => hasEquipment(state, EX[id]));
    const accessible = trackAccessible(state, track);
    const status = T.homeOnly ? (trackUsable(state, 'pull') ? '<span class="pill">Home alternative</span>' : `<span class="pill stripe">${icon('home')}In your plan</span>`)
      : !anyAvail ? `<span class="pill warn">Needs ${equipNames(EX[ids[0]])}</span>`
      : !accessible ? `<span class="pill">${icon('lock')}Locked</span>`
      : scheduled ? '<span class="pill stripe">In your plan</span>'
      : unlock > phaseForWeek(w).id ? `<span class="pill">Phase ${unlock}</span>` : '<span class="pill">Resting</span>';
    const segs = ids.map((_, i) => `<i class="${i < lvl ? 'on' : i === lvl ? 'cur' : ''}"></i>`).join('');
    const steps = ids.map((id, i) => {
      const ex = EX[id];
      const na = !hasEquipment(state, ex);
      const cross = unmetPrereqs(state, id);
      const cls = i === lvl ? 'cur' : i < lvl ? 'done' : '';
      return `<li class="${cls} ${na ? 'na' : ''}" data-act="info-skill" data-ex="${id}">
        <span class="mark">${i < lvl ? icon('check', '', 'Done') : i + 1}</span>
        <span class="s-name">${ex.name}${cross.length && i >= lvl ? `<br><small class="muted">${icon('lock')} needs ${cross.map(c => EX[c].name).join(', ')}</small>` : ''}</span>
        <span class="s-target">${ex.target.min}–${ex.target.max}${ex.type === 'hold' ? 's' : ''}${ex.target.perSide ? '/side' : ''}</span></li>`;
    }).join('');
    return `<details class="card s-${PATTERN_STRIPE[T.movement_pattern]}">
      <summary>
        <div class="skill-head"><span class="plan-thumb lg">${animHTML(ids[lvl]) || pictoTile(T.movement_pattern)}</span>
          <div class="row spread" style="flex:1"><div><h3>${T.name} ${chev()}</h3><p class="meta">${T.label}</p></div>${status}</div></div>
        <div class="row spread" style="margin-top:12px"><small>Now: <strong style="color:var(--text)">${EX[ids[lvl]].name}</strong> · target ${stat(state, ids[lvl]).target}${unitWord(EX[ids[lvl]])}</small><small>Level ${lvl + 1} of ${ids.length}</small></div>
        <div class="segs" style="margin-top:8px" aria-hidden="true">${segs}</div>
        <small class="muted" style="display:block;margin-top:6px">${nextUnlockLine(track, lvl)}</small>
      </summary>
      <ul class="steps">${steps}</ul>
    </details>`;
  };
  const sections = groups.map(g => {
    const tracks = TRACK_ORDER.filter(t => TRACKS[t].movement_pattern === g);
    return `<div class="section-title">${pictoTile(g)}<h2>${PATTERN_NAMES[g]}</h2></div>${tracks.map(cards).join('')}`;
  }).join('');
  const links = Object.values(EX).reduce((a, e) => a + e.prerequisite_ids.length, 0);

  return `<section><h1 style="font-size:1.5rem">Skills</h1>
    <p class="sub" style="margin-top:6px">${Object.keys(EX).length} exercises connected by ${links} prerequisite links. Master an exercise (top of the range, 1+ rep in reserve, two sessions running) to unlock the next. Some skills need prerequisites from other movements. Tap any exercise for form cues, mistakes and its links.</p></section>
    ${sections}`;
}

/* ---------- Progress ---------- */

/* Training calendar: the last twelve weeks, one square per day, coloured by what was trained.
   Worked out from the history, so nothing new is stored. */
function trainingCalendar(weeks = 12) {
  const byDay = {};
  for (const h of state.history) {
    const k = new Date(h.date).toDateString();
    const d = byDay[k] || (byDay[k] = { strength: 0, mobility: 0 });
    d[h.kind === 'mobility' ? 'mobility' : 'strength']++;
  }
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * (weeks - 1));
  let trained = 0;
  const rows = DAYS.map((name, d) => {
    const cells = Array.from({ length: weeks }, (_, w) => {
      const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
      const k = day.toDateString();
      const rec = byDay[k];
      const label = day.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      if (day > now && k !== now.toDateString()) return '<i class="future"></i>';
      let cls = '', what = 'rest day';
      if (rec) {
        trained++;
        const n = rec.strength + rec.mobility;
        cls = n > 1 ? 'two' : rec.strength ? 's' : 'm';
        what = n > 1 ? `${n} sessions` : rec.strength ? 'strength session' : 'mobility session';
      }
      return `<i class="${cls} ${k === now.toDateString() ? 'today' : ''}" title="${label}: ${what}"></i>`;
    }).join('');
    return `<span class="cal-d">${d % 2 === 0 ? name : ''}</span>${cells}`;
  }).join('');
  return `<section class="card">
    <div class="card-head"><h2>Training calendar</h2><small>${trained} training ${trained === 1 ? 'day' : 'days'} in the last ${weeks} weeks</small></div>
    <div class="cal" role="img" aria-label="${trained} training days in the last ${weeks} weeks">${rows}</div>
    <div class="cal-legend" aria-hidden="true"><span><i style="background:var(--s-blue)"></i>Strength</span><span><i style="background:var(--s-lime)"></i>Mobility</span><span><i style="background:var(--s-green)"></i>Two sessions</span><span><i style="background:var(--surface-2)"></i>Rest</span></div>
  </section>`;
}

/* Badge face: a glyph from the icon set, or a short number set in type. */
const badgeFace = b => (ICONS[b.icon] ? icon(b.icon) : `<span>${esc(b.icon)}</span>`);
const BADGE_STRIPES = ['blue', 'green', 'orange', 'lime', 'silver'];

function viewProgress() {
  const t = totals(state);
  const charts = BENCHMARKS.map((b, bi) => {
    const pts = state.benchmarks.filter(x => x.values[b.id] !== undefined && x.values[b.id] !== null && x.values[b.id] !== '')
      .map(x => ({ t: new Date(x.date).getTime(), v: Number(x.values[b.id]), w: x.week }));
    if (!pts.length) return '';
    const best = Math.max(...pts.map(p => p.v));
    const delta = best - pts[0].v;
    return `<div class="card s-${BADGE_STRIPES[bi % BADGE_STRIPES.length]}">
      <div class="row spread"><h3>${b.name}</h3><small>Best <strong style="color:var(--text)">${best}${b.unit === 's' ? 's' : ''}</strong>${pts.length > 1 && delta > 0 ? ` · +${delta} since start` : ''}</small></div>
      <div class="chart" data-chart='${JSON.stringify(pts)}' data-unit="${b.unit}"></div>
      ${pts.length === 1 ? '<small>Record another retest to see your trend.</small>' : ''}
    </div>`;
  }).join('');

  const table = `<div class="card table-wrap"><table class="data">
    <thead><tr><th>Date</th><th>Wk</th>${BENCHMARKS.map(b => `<th>${b.name}</th>`).join('')}</tr></thead>
    <tbody>${state.benchmarks.slice().reverse().map(x => `<tr><td>${new Date(x.date).toLocaleDateString()}</td><td>${x.week}</td>
      ${BENCHMARKS.map(b => `<td>${x.values[b.id] ?? '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  const hist = state.history.slice().reverse().slice(0, 40).map(h => {
    const lines = h.entries.map(e => {
      const ex = EX[e.ex];
      const vals = e.values.map((v, k) => fmtValue(v, e.type) + (e.rir?.[k] != null ? `@${e.rir[k]}` : '')).join(' · ');
      return `<div class="row spread"><span>${ex ? ex.name : 'Exercise'}${e.pain?.length ? ` <span class="pill warn">${jointList(e.pain)}</span>` : ''}</span><span>${vals}</span></div>`;
    }).join('');
    const meta = [fmtDate(h.date), h.kind === 'mobility' ? 'Mobility' : `Week ${h.week}`, `${h.minutes} min`,
      h.avgRir != null ? `RIR ${h.avgRir}` : '', h.effort !== undefined ? 'felt ' + EFFORT[h.effort].toLowerCase() : ''].filter(Boolean).join(' · ');
    return `<details class="card hist-item">
      <summary><div><strong>${h.template}</strong><br><small>${meta}</small></div>
        ${h.levelUps.length ? `<span class="pill good">${icon('up')}${h.levelUps.length} level${h.levelUps.length > 1 ? 's' : ''}</span>` : ''}</summary>
      <div class="hist-body">${lines}
        <button class="btn sm link danger-link" style="justify-self:start" data-act="del-hist" data-id="${h.id}">Delete this session</button></div>
    </details>`;
  }).join('');

  return `
  <section class="row spread"><h1 style="font-size:1.5rem">Progress</h1><button class="btn ghost" data-act="share-card">${icon('share')}Share progress</button></section>
  <section class="stats" aria-label="Your totals">
    <div class="stat s-blue"><b>${t.sessions}</b><span>sessions</span></div>
    <div class="stat s-green"><b>${t.reps.toLocaleString()}</b><span>reps logged</span></div>
    <div class="stat s-orange"><b>${Math.round(t.seconds / 60)}</b><span>minutes of holds</span></div>
    <div class="stat s-lime"><b>${weekStreak(state)}</b><span>week streak</span></div>
  </section>

  <div class="today-grid">
    <div class="today-main">
      ${trainingCalendar()}
      ${thenAndNowCard()}
    </div>
    <section class="card">
      <div class="card-head"><h2>Badges</h2><small>${badgesFor(state).filter(b => b.earned).length} of ${BADGES.length} earned</small></div>
      <div class="badge-grid">${badgesFor(state).map((b, bi) => `<div class="badge s-${BADGE_STRIPES[bi % BADGE_STRIPES.length]} ${b.earned ? 'earned' : ''}" title="${b.hint}">
        <span class="b-ic" aria-hidden="true">${b.earned ? badgeFace(b) : icon('lock')}</span><strong>${b.name}</strong><small>${b.earned ? 'Earned' : b.hint}</small></div>`).join('')}</div>
    </section>
  </div>

  <section class="row spread">
    <h2>Benchmarks</h2>
    <div class="row">
      <button class="btn sm ghost" data-act="toggle-table" aria-pressed="${ui.showTable}">${ui.showTable ? 'Show charts' : 'Show table'}</button>
      <button class="btn sm" data-act="retest">${icon('plus')}Record retest</button>
    </div>
  </section>
  ${ui.showTable ? table : `<div class="grid-charts">${charts}</div>`}

  <h2 style="margin:8px 0 0">Workout history</h2>
  ${hist ? `<div class="timeline" style="gap:8px">${hist}</div>` : `<div class="card stack" style="justify-items:start"><p class="sub">No workouts yet. Your history, with every set and how hard it felt, builds up here.</p><a class="btn" href="#/today">Go to today’s session</a></div>`}`;
}

function showRetest() {
  const fields = BENCHMARKS.map(b => `<label class="field"><span>${b.name} <small>(${b.unit === 's' ? 'seconds' : 'reps'})</small></span>
    <input type="number" inputmode="numeric" min="0" name="${b.id}" placeholder="best: ${benchBest(state, b.id) ?? '–'}"><small>${b.hint}</small></label>`).join('');
  openModal(`<h2>Record a retest</h2>
    <p class="sub">Fresh, warmed up, 2–3 minutes rest between tests. Leave blank anything you didn't test.</p>
    <form id="retest" class="stack"><div class="grid2">${fields}</div><button class="btn lg block" type="submit">Save results</button></form>`);
}

function saveRetest(form) {
  const values = {};
  BENCHMARKS.forEach(b => {
    const v = form.elements[b.id].value;
    if (v !== '') values[b.id] = Math.max(0, parseInt(v, 10) || 0);
  });
  if (!Object.keys(values).length) { toast('Enter at least one result.'); return; }
  const prevBest = Object.fromEntries(BENCHMARKS.map(b => [b.id, benchBest(state, b.id)]));
  state.benchmarks.push({ date: new Date().toISOString(), week: state.progress.week, values });
  persist();
  closeModal();
  render();
  const improved = BENCHMARKS.filter(b => values[b.id] !== undefined && prevBest[b.id] !== null && values[b.id] > prevBest[b.id]).map(b => b.name);
  toast(improved.length ? `New bests: ${improved.join(', ')}` : 'Retest saved.');
}

/* ---------- Body ---------- */

function viewBody() {
  const u = state.profile.units;
  const tracked = BODY_METRICS.filter(m => metricSeries(state, m.id).length);

  const tiles = tracked.map((m, mi) => {
    const s = metricSeries(state, m.id);
    const cur = toDisplay(s[s.length - 1].values[m.id], m, u);
    const d = fmtNum(cur - toDisplay(s[0].values[m.id], m, u));
    return `<div class="stat s-${BADGE_STRIPES[mi % BADGE_STRIPES.length]}"><b>${cur}<small> ${metricUnit(m, u)}</small></b>
      <span>${m.name}${s.length > 1 ? ` · ${d > 0 ? '+' : ''}${d} since start` : ''}</span></div>`;
  });
  const b = bmi(state);
  if (b) tiles.push(`<div class="stat s-silver"><b>${b}</b><span>BMI · rough guide only</span></div>`);

  const charts = tracked.map(m => {
    const pts = metricSeries(state, m.id).map(x => ({ t: new Date(x.date).getTime(), v: toDisplay(x.values[m.id], m, u) }));
    return `<div class="card">
      <div class="row spread"><h3>${m.name}</h3><small>${metricUnit(m, u)}</small></div>
      <div class="chart" data-chart='${JSON.stringify(pts)}' data-unit="${metricUnit(m, u)}" data-zero="0"></div>
      ${pts.length === 1 ? '<small>Log again next week to see your trend.</small>' : ''}
    </div>`;
  }).join('');

  const log = state.metrics.slice().sort((a, c) => new Date(c.date) - new Date(a.date)).map(x => `
    <div class="row spread log-row">
      <div><strong>${fmtDate(x.date)}</strong><br><small>${BODY_METRICS.filter(m => x.values[m.id] != null).map(m => `${m.name}: ${toDisplay(x.values[m.id], m, u)}${metricUnit(m, u) === '%' ? '%' : ' ' + metricUnit(m, u)}`).join(' · ')}</small></div>
      <button class="icon-btn" data-act="del-metric" data-date="${x.date}" aria-label="Delete the entry from ${fmtDate(x.date)}">${icon('close')}</button>
    </div>`).join('');

  const why = BODY_METRICS.map(m => `<li><strong>${m.name}</strong> — <span class="sub">${m.why}</span></li>`).join('');

  return `
  <section class="row spread"><h1 style="font-size:1.5rem">Body</h1><button class="btn" data-act="log-body">${icon('plus')}Log measurements</button></section>
  ${tiles.length ? `<section class="stats">${tiles.join('')}</section>` : `<section class="card stack" style="justify-items:start"><div class="row" style="flex-wrap:nowrap"><span class="tile s-silver">${icon('body')}</span><p class="sub">Nothing logged yet. Weigh in once a week and measure your waist to see the trend, not the daily noise.</p></div></section>`}
  ${charts ? `<div class="grid-charts">${charts}</div>` : ''}
  ${log ? `<section class="card"><h3>Log</h3>${log}</section>` : ''}
  <details class="card" ${tracked.length ? '' : 'open'}>
    <summary><h3>${chev()} What to track and why</h3></summary>
    <ul class="stack" style="margin-top:10px;padding-left:1rem">${why}</ul>
    <p class="sub" style="font-size:.9rem">Weigh in once a week, same day and time. Day-to-day weight jumps 1–2 kg from water — look at the trend, not single readings.</p>
  </details>`;
}

function showLogBody() {
  const u = state.profile.units;
  const fields = BODY_METRICS.map(m => {
    const last = latestMetric(state, m.id);
    return `<label class="field"><span>${m.name} <small>(${metricUnit(m, u)})</small></span>
      <input type="number" step="${m.step}" min="0" inputmode="decimal" name="${m.id}" placeholder="${last !== null ? 'last: ' + toDisplay(last, m, u) : ''}">
      <small>${m.hint}</small></label>`;
  }).join('');
  openModal(`<h2>Log measurements</h2>
    <p class="sub">Fill in whatever you measured — leave the rest blank.</p>
    <form id="log-body" class="stack">
      <label class="field"><span>Date</span><input type="date" name="date" value="${today()}" max="${today()}"></label>
      <div class="grid2">${fields}</div>
      <button class="btn lg block" type="submit">Save</button>
    </form>`);
}

function saveLogBody(form) {
  const u = state.profile.units;
  const values = {};
  BODY_METRICS.forEach(m => {
    const v = parseFloat(form.elements[m.id].value);
    if (v > 0) values[m.id] = Math.round(fromDisplay(v, m, u) * 100) / 100;
  });
  if (!Object.keys(values).length) { toast('Enter at least one measurement.'); return; }
  const d = form.elements.date.value;
  const date = !d || d === today() ? new Date().toISOString() : new Date(d + 'T12:00:00').toISOString();
  state.metrics.push({ date, values });
  persist();
  closeModal();
  render();
  toast('Measurements saved');
}

/* ---------- Settings ---------- */

function viewSettings() {
  const p = state.profile;
  const days = [3, 4, 5, 6].map(d => `<label class="chip"><input type="radio" name="days" value="${d}" data-setting="days" ${p.daysPerWeek === d ? 'checked' : ''}><span>${d} days</span></label>`).join('');
  const equip = Object.entries(EQUIPMENT).map(([id, e]) => `
    <label class="check-row"><input type="checkbox" data-setting="eq" data-eq="${id}" ${p.equipment[id] ? 'checked' : ''}>
      <div><strong>${e.name}</strong><br><small>${e.hint}</small></div></label>`).join('');
  const units = ['metric', 'imperial'].map(x => `<label class="chip"><input type="radio" name="units-setting" value="${x}" data-setting="units" ${p.units === x ? 'checked' : ''}><span>${x === 'metric' ? 'kg / cm' : 'lb / in'}</span></label>`).join('');
  const lenUnit = metricUnit({ kind: 'length' }, p.units);
  return `
  <h1 style="font-size:1.5rem">Settings</h1>
  <section class="card stack">
    <div class="row">${avatar(p, 'lg')}<div><h2>${esc(p.name)}</h2><small>Member since ${new Date(state.createdAt).toLocaleDateString()}</small></div></div>
    <label class="field"><span>Name</span><input type="text" maxlength="30" data-setting="name" value="${esc(p.name)}"></label>
    <div class="field"><span>Colour</span><div class="chips">${colorChips('color-setting', p.color)}</div></div>
    <div class="field"><span>PIN ${p.pin ? `<span class="pill good">${icon('lock')}Set</span>` : '<span class="pill">None</span>'}</span>
      <div class="row"><input type="password" id="pin-new" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" placeholder="New 4-digit PIN" autocomplete="off" style="max-width:180px">
        <button class="btn ghost" data-act="save-pin">${p.pin ? 'Change' : 'Set PIN'}</button>
        ${p.pin ? '<button class="btn link" data-act="clear-pin">Remove</button>' : ''}</div></div>
    <div class="field"><span>Training days per week</span><div class="chips">${days}</div></div>
  </section>
  <section class="card">
    <h2>Workout player</h2>
    <label class="check-row"><input type="checkbox" data-setting="sound" ${p.sound ? 'checked' : ''}><div><strong>Sound & vibration</strong><br><small>Countdown beeps, "go" and "done" tones, haptic buzz on phones</small></div></label>
    <label class="check-row"><input type="checkbox" data-setting="voice" ${p.voice ? 'checked' : ''}><div><strong>Voice cues</strong><br><small>Announces each exercise, set, target and rest</small></div></label>
    ${voiceSettings(p)}
    <label class="check-row" style="margin-top:6px"><input type="checkbox" data-setting="celebrate" ${p.celebrate !== false ? 'checked' : ''}><div><strong>Celebrations</strong><br><small>A burst of colour and a chime when you level up or top out a move</small></div></label>
    <label class="check-row" style="margin-top:6px"><input type="checkbox" data-setting="adaptiveRest" ${p.adaptiveRest !== false ? 'checked' : ''}><div><strong>Adaptive rest</strong><br><small>Rest 30 seconds longer after a hard set (1 rep or less in reserve), 15 seconds less after an easy one</small></div></label>
    <label class="check-row" style="margin-top:6px"><input type="checkbox" data-setting="tempo" ${p.tempo ? 'checked' : ''}><div><strong>Tempo cue</strong><br><small>Shows a slow 3-1-1 tempo under rep exercises, for controlled reps</small></div></label>
    <label class="check-row" style="margin-top:6px"><input type="checkbox" data-setting="formCheck" ${p.formCheck ? 'checked' : ''}><div><strong>Form check (camera)</strong><br><small>Adds a Form check button to push-ups and squats. Your camera draws a skeleton and gives short cues. Video stays on this device and nothing is recorded. A coaching aid, not medical advice; side view works best.</small></div></label>
    <label class="check-row" style="margin-top:6px"><input type="checkbox" data-setting="animations" ${p.animations !== false ? 'checked' : ''}><div><strong>Animated exercise demos</strong><br><small>Turn off to show still figures instead</small></div></label>
  </section>
  <section class="card stack">
    <h2>Look &amp; feel</h2>
    <div class="field"><span>Theme</span><div class="chips">${[['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<label class="chip"><input type="radio" name="theme-setting" value="${v}" data-setting="theme" ${(p.theme || 'dark') === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <small>Automatic follows your device: light by day, dark when the device switches.</small></div>
    <div class="field"><span>Accent colour</span><div class="chips">${Object.keys(ACCENTS).map(v => `<label class="chip swatch" title="${ACCENTS[v].name}"><input type="radio" name="accent-setting" value="${v}" data-setting="accent" ${(p.accent || 'blue') === v ? 'checked' : ''}><span style="background:${ACCENTS[v][themeFor(p)]}"><span class="sr">${ACCENTS[v].name}</span></span></label>`).join('')}</div>
      <small>Used for buttons and your current selection.</small></div>
  </section>
  <section class="card stack">
    <h2>Body</h2>
    <div class="field"><span>Units</span><div class="chips">${units}</div></div>
    <label class="field"><span>Height (${lenUnit})</span><input type="number" step="0.5" min="0" inputmode="decimal" data-setting="height" value="${p.height ? toDisplay(p.height, { kind: 'length' }, p.units) : ''}" style="max-width:160px"><small>Used for BMI on the Body tab.</small></label>
  </section>
  <section class="card stack"><h2>Training setup</h2>
    <p class="sub">Sessions filter and swap exercises to match. Your levels are kept when you switch — e.g. train at home on weekdays, then switch to Gym for a park session.</p>
    ${setupCards('setup-setting', p.setup)}
    <details ${p.setup === 'custom' ? 'open' : ''}><summary class="btn link" style="padding-left:0">${p.setup === 'custom' ? 'Custom equipment' : 'Customise equipment'} ${chev()}</summary>${equip}</details>
  </section>
  <section class="card stack">
    <h2>Daily reminder</h2>
    <p class="sub">A notification at this time each day. Zenith is a web app, so it can only remind you while it's open in a browser or installed app, and only while someone is signed in.</p>
    <label class="field"><span>Time</span><input type="time" data-setting="reminder" value="${p.reminder || ''}" style="max-width:160px"></label>
    ${p.reminder ? `<button class="btn link" data-act="clear-reminder" style="justify-self:start;padding-left:0">Turn off reminder</button>` : ''}
    <small class="muted">${'Notification' in window ? `Notifications: ${Notification.permission}` : 'This browser does not support notifications.'}</small>
  </section>
  <section class="card stack">
    <h2>Program position</h2>
    <p class="sub">You're on week ${Math.min(state.progress.week, TOTAL_WEEKS)}. Already experienced? Jump ahead — your exercise levels stay the same (adjust them in Skills).</p>
    <div class="row"><input type="number" id="jump-week" min="1" max="${TOTAL_WEEKS}" value="${Math.min(state.progress.week, TOTAL_WEEKS)}" style="max-width:110px">
      <button class="btn ghost" data-act="jump">Go to week</button></div>
  </section>
  <section class="card stack">
    <h2>Your data</h2>
    <p class="sub">Saved in this browser only. Export a backup to move your profile to another device (import it from Kiosk settings on the sign-in screen).</p>
    <button class="btn ghost" data-act="export" style="justify-self:start">${icon('download')}Export my data</button>
    <button class="btn danger" data-act="delete-profile" style="justify-self:start">Delete my profile</button>
  </section>
  <p class="muted" style="text-align:center;font-size:.8rem">This program is general guidance, not medical advice. Check with a doctor before starting if you have injuries or health conditions.</p>
  ${companyFooter()}`;
}

function voiceSettings(p) {
  const ranked = Voice.ranked().filter(v => /^en/i.test(v.lang));
  const best = Voice.best();
  const current = Voice.pick();
  const opts = [`<option value="">Automatic — ${best ? esc(best.name) : 'system default'}</option>`]
    .concat(ranked.map(v => `<option value="${esc(v.name)}" ${p.voiceName === v.name ? 'selected' : ''}>${esc(v.name)} (${v.lang})${Voice.isNatural(v) ? ', natural' : ''}</option>`)).join('');
  const rates = [[0.9, 'Calm'], [1, 'Normal'], [1.1, 'Brisk']].map(([r, l]) =>
    `<label class="chip"><input type="radio" name="voice-rate" value="${r}" data-setting="voiceRate" ${(p.voiceRate || 1) === r ? 'checked' : ''}><span>${l}</span></label>`).join('');
  return `
    <div class="field" style="margin-top:10px"><span>Voice</span>
      <div class="row"><select data-setting="voiceName" style="flex:1;min-width:0">${opts}</select>
        <button class="btn ghost" data-act="test-voice">${icon('sound')}Test</button></div>
      ${ranked.length ? '<small>Voices marked natural sound the most human.</small>' : ''}</div>
    <div class="field" style="margin-top:10px"><span>Speaking pace</span><div class="chips">${rates}</div></div>
    ${!Voice.isNatural(current) ? `<div class="note info" style="margin-top:10px">This browser only offers basic, robotic-sounding voices. For a natural voice, open the app in
      <strong>Microsoft Edge</strong> (its "Natural" voices such as Aria, Jenny and Guy are excellent) or <strong>Google Chrome</strong> (Google voices). On a Mac or iPhone, Safari's "Enhanced" voices also sound great.</div>` : ''}`;
}

function onSetting(el) {
  const p = state.profile;
  switch (el.dataset.setting) {
    case 'name':
      if (!el.value.trim()) return;
      p.name = el.value.trim();
      persist(); renderTop();
      return;
    case 'color': p.color = el.value; break;
    case 'units': p.units = el.value; break;
    case 'height': {
      const v = parseFloat(el.value);
      p.height = v > 0 ? fromDisplay(v, { kind: 'length' }, p.units) : null;
      break;
    }
    case 'days': p.daysPerWeek = parseInt(el.value, 10); state.progress.sessionInWeek = Math.min(state.progress.sessionInWeek, p.daysPerWeek - 1); break;
    case 'sound': p.sound = el.checked; break;
    case 'voice': p.voice = el.checked; break;
    case 'animations': p.animations = el.checked; break;
    case 'celebrate': p.celebrate = el.checked; break;
    case 'adaptiveRest': p.adaptiveRest = el.checked; break;
    case 'clear-reminder': state.profile.reminder = null; persist(); render(); toast('Reminder off'); break;
    case 'reminder':
      p.reminder = el.value || null;
      if (p.reminder && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
      break;
    case 'tempo': p.tempo = el.checked; break;
    case 'formCheck': p.formCheck = el.checked; if (!el.checked) FormUI.close(); break;
    case 'theme': p.theme = el.value; break;
    case 'accent': p.accent = el.value; break;
    case 'voiceName': p.voiceName = el.value || null; persist(); Cue.say('Hi! This is how your coach will sound.', true); return;
    case 'voiceRate': p.voiceRate = parseFloat(el.value); persist(); Cue.say('Rest sixty seconds. Up next, push-ups.', true); return;
    case 'eq': p.equipment[el.dataset.eq] = el.checked; p.setup = setupFor(p.equipment); break;
    case 'setup': p.setup = el.value; p.equipment = { ...SETUPS[el.value].equipment }; break;
  }
  persist();
  if (['color', 'units', 'animations', 'setup', 'eq', 'theme', 'accent'].includes(el.dataset.setting)) render();
  toast('Saved');
}

/* ---------- Backup ---------- */

function download(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

const today = () => new Date().toISOString().slice(0, 10);
const slug = s => (s || 'person').toLowerCase().replace(/[^a-z0-9]+/g, '-');

function exportMine() {
  download(state, `zenith-${slug(state.profile.name)}-${today()}.json`);
}

function exportAll() {
  const profiles = {};
  registry.ids.forEach(id => { const s = loadProfileState(id); if (s) profiles[id] = s; });
  download({ type: 'cali2y-all', version: 3, registry, profiles }, `zenith-everyone-${today()}.json`);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (data.type === 'cali2y-all' && data.registry && data.profiles) {
        if (!confirm(`Replace ALL people on this kiosk with the ${Object.keys(data.profiles).length} in this backup?`)) return;
        registry.ids.forEach(deleteProfileState);
        Object.entries(data.profiles).forEach(([id, s]) => saveProfileState(id, s));
        registry = { ids: data.registry.ids.filter(id => data.profiles[id]), settings: data.registry.settings || { autoLogoutMin: 5 } };
        saveRegistry(registry);
        toast('Backup restored');
      } else if (data.profile && data.levels && data.progress && Array.isArray(data.history)) {
        const id = newId();
        saveProfileState(id, upgradeState(data, registry.ids.length));
        registry.ids.push(id);
        saveRegistry(registry);
        toast(`Added ${data.profile.name || 'person'}`);
      } else {
        throw new Error('bad file');
      }
      closeModal();
      render();
    } catch (e) {
      toast('That file is not a valid backup.');
    }
  };
  reader.readAsText(file);
}

/* ---------- Events ---------- */

function queueIndexOf(i, j) {
  const idx = buildQueue(state.active).findIndex(s => s.kind === 'set' && s.i === i && s.j === j);
  return idx < 0 ? 0 : idx;
}

document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-act]');
  if (!t) {
    if (ev.target === $modal) closeModal();
    return;
  }
  const act = t.dataset.act;
  if (act.startsWith('pl-')) { Player.handle(act, t); return; }
  const i = +t.dataset.i, j = +t.dataset.j;
  switch (act) {
    case 'close': closeModal(); break;
    case 'start': startWorkout('strength', false); break;
    case 'start-guided': startWorkout('strength', true); break;
    case 'start-mobility': if (!state.active) startWorkout('mobility', true); break;
    case 'dismiss-recovery': state.recovery = null; persist(); render(); break;
    case 'guided': if (!location.hash.includes('workout')) location.hash = '#/workout'; Player.launch(); break;
    case 'guided-set': Player.launch(queueIndexOf(i, j)); break;
    case 'set': markSet(i, j); break;
    case 'form-check': FormUI.open(t.dataset.ex); break;
    case 'form-start': FormUI.start(); break;
    case 'form-stop': FormUI.stop(); break;
    case 'form-close': FormUI.close(); break;
    case 'checkin': {
      state.checkins = state.checkins || {};
      const day = state.checkins[today()] || (state.checkins[today()] = {});
      const k = t.dataset.k, v = +t.dataset.v;
      day[k] = day[k] === v ? null : v; // tap again to clear
      persist(); render();
      break;
    }
    case 'set-rir': {
      const s = state.active.entries[i].sets[j];
      s.rir = s.rir === +t.dataset.v ? null : +t.dataset.v;
      persist(); render();
      // A rest already running? Adjust it to how hard the set was.
      if (rest.iv && state.profile.adaptiveRest !== false && Date.now() < rest.end) {
        const delta = restAdjustment(s.rir);
        if (delta) { rest.end = Math.max(rest.end + delta * 1000, Date.now() + 10000); tickRest(); }
      }
      break;
    }
    case 'pain': {
      const e = state.active.entries[i];
      const jt = t.dataset.j;
      e.pain = e.pain.includes(jt) ? e.pain.filter(x => x !== jt) : [...e.pain, jt];
      persist(); render();
      if (e.pain.includes(jt)) toast(`Noted — ${TRACKS[e.track]?.name || 'this movement'} will be eased for a few days.`);
      break;
    }
    case 'easier':
    case 'harder': {
      const e = state.active.entries[i];
      const to = act === 'easier' ? prevIndex(state, e.track, e.level) : nextIndex(state, e.track, e.level);
      if (to === null) break;
      swapActiveLevel(state, i, to); persist(); render();
      toast(`Switched to ${exAt(e.track, to).name}`);
      break;
    }
    case 'info': showInfo(t.dataset.ex, false); break;
    case 'info-skill': ev.preventDefault(); showInfo(t.dataset.ex, true); break;
    case 'setlevel':
    case 'regress':
      state.levels[t.dataset.l] = +t.dataset.s;
      state.started[t.dataset.l] = true;
      trackMax(state, t.dataset.l);
      persist(); closeModal(); render();
      toast(`${TRACKS[t.dataset.l].name}: now ${exAt(t.dataset.l, +t.dataset.s).name}`);
      break;
    case 'finish': finishWorkout(false); break;
    case 'discard':
      if (confirm('Discard this workout? Nothing will be saved.')) {
        state.active = null; persist(); stopRest();
        location.hash = '#/today';
      }
      break;
    case 'rest-add': startRest(Math.max(0, rest.end - Date.now()) / 1000 + 15); break;
    case 'rest-skip': stopRest(); break;
    case 'retest': showRetest(); break;
    case 'toggle-table': ui.showTable = !ui.showTable; render(); break;
    case 'share-card': shareProgressCard(); break;
    case 'del-hist':
      if (confirm('Delete this session from your history? (Levels and targets are not changed.)')) {
        state.history = state.history.filter(h => h.id !== +t.dataset.id);
        persist(); render();
      }
      break;
    case 'repeat-phase': {
      const p = PHASES.find(x => x.id === +t.dataset.p);
      if (confirm(`Go back to week ${p.start} and restart ${p.name}? Your levels and history are kept.`)) {
        jumpToWeek(state, p.start); persist(); render(); toast(`Restarted phase ${p.id}`);
      }
      break;
    }
    case 'jump': {
      const wk = parseInt(document.getElementById('jump-week').value, 10);
      if (wk >= 1 && wk <= TOTAL_WEEKS) { jumpToWeek(state, wk); persist(); render(); toast(`Moved to week ${wk}`); }
      break;
    }
    case 'export': exportMine(); break;
    case 'import': document.getElementById('import-file').click(); break;

    // profiles & kiosk
    case 'pick': pickPerson(t.dataset.id); break;
    case 'pin-key': pinKey(t.dataset.k); break;
    case 'switch': signOut(state?.active ? 'Your workout is saved — sign back in to resume.' : ''); break;
    case 'kiosk-settings': showKioskSettings(); break;
    case 'fullscreen': toggleFullscreen(); break;
    case 'export-all': exportAll(); break;
    case 'erase-all':
      if (confirm('Erase EVERY person and all their training data on this kiosk?') && confirm('Are you sure? This cannot be undone.')) {
        registry.ids.forEach(deleteProfileState);
        registry.ids = [];
        saveRegistry(registry);
        closeModal(); render();
        toast('All data erased');
      }
      break;
    case 'save-pin': {
      const v = document.getElementById('pin-new').value.trim();
      if (!/^\d{4}$/.test(v)) { toast('PIN must be exactly 4 digits.'); break; }
      state.profile.pin = v; persist(); render(); toast('PIN saved');
      break;
    }
    case 'clear-pin': state.profile.pin = ''; persist(); render(); toast('PIN removed'); break;
    case 'delete-profile':
      if (confirm(`Delete ${state.profile.name}'s profile and all training data? This cannot be undone.`)) {
        deleteProfileState(currentId);
        registry.ids = registry.ids.filter(id => id !== currentId);
        saveRegistry(registry);
        state = null;
        signOut('Profile deleted');
      }
      break;

    // body & effort
    case 'test-voice': Cue.say('Push-up, set one of three. Aim for ten. Nice work.', true); break;
    case 'log-body': showLogBody(); break;
    case 'del-metric':
      if (confirm('Delete this measurement entry?')) {
        state.metrics = state.metrics.filter(x => x.date !== t.dataset.date);
        persist(); render();
      }
      break;
    case 'effort': {
      const last = state.history[state.history.length - 1];
      last.effort = +t.dataset.v;
      const rec = last.kind === 'strength' ? assessRecovery(state) : null;
      persist();
      document.querySelectorAll('#effort button').forEach(b => b.setAttribute('aria-pressed', String(b === t)));
      if (rec) document.getElementById('recovery-note').innerHTML = `<div class="note">Recovery suggested: ${esc(rec.reason)}. A mobility day is ready on the Today screen.</div>`;
      render();
      break;
    }
  }
});

document.addEventListener('input', ev => {
  const el = ev.target;
  if (el.dataset.set && state?.active) {
    const [i, j] = el.dataset.set.split(':').map(Number);
    state.active.entries[i].sets[j].value = el.value === '' ? null : Math.max(0, parseInt(el.value, 10) || 0);
    persist();
  } else if (el.dataset.setting === 'name') {
    onSetting(el);
  }
});

document.addEventListener('change', ev => {
  const el = ev.target;
  if (el.dataset.drill && state?.active) {
    const key = el.dataset.drill, k = +el.dataset.k;
    const list = state.active[key];
    if (el.checked && !list.includes(k)) list.push(k);
    if (!el.checked) state.active[key] = list.filter(x => x !== k);
    persist();
    const pill = document.querySelector(`[data-count="${key}"]`);
    const total = state.active[key === 'warmDone' ? 'warmup' : 'cooldown'].length;
    pill.textContent = `${state.active[key].length}/${total}`;
    pill.classList.toggle('good', state.active[key].length === total);
  } else if (el.dataset.setting && el.dataset.setting !== 'name') {
    onSetting(el);
  } else if (el.id === 'import-file' && el.files[0]) {
    importData(el.files[0]);
    el.value = '';
  } else if (el.dataset.kiosk === 'logout') {
    registry.settings.autoLogoutMin = +el.value;
    saveRegistry(registry);
    toast('Saved');
  } else if (el.form?.id === 'onboard' && (el.name === 'setup' || el.dataset.eqbox)) {
    // keep preset cards and equipment checkboxes in sync, and only ask bar tests if there's a bar
    const form = el.form;
    if (el.name === 'setup') {
      Object.entries(SETUPS[el.value].equipment).forEach(([q, v]) => { form.elements['eq-' + q].checked = v; });
    } else {
      const eq = Object.fromEntries(Object.keys(EQUIPMENT).map(q => [q, form.elements['eq-' + q].checked]));
      const s = setupFor(eq);
      form.querySelectorAll('input[name="setup"]').forEach(r => { r.checked = r.value === s; });
    }
    form.querySelectorAll('[data-needs]').forEach(f => { f.hidden = !form.elements['eq-' + f.dataset.needs].checked; });
  } else if (el.name === 'units' && el.form?.id === 'onboard') {
    const imp = el.value === 'imperial';
    document.querySelectorAll('.u-mass').forEach(s => { s.textContent = imp ? 'lb' : 'kg'; });
    document.querySelectorAll('.u-len').forEach(s => { s.textContent = imp ? 'in' : 'cm'; });
    document.querySelector('.u-len-hint').textContent = imp ? 'e.g. 5′10″ = 70' : 'e.g. 175';
  }
});

document.addEventListener('submit', ev => {
  ev.preventDefault();
  if (ev.target.id === 'onboard') submitOnboarding(ev.target);
  if (ev.target.id === 'retest') saveRetest(ev.target);
  if (ev.target.id === 'log-body') saveLogBody(ev.target);
});

document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && !$modal.hidden) { closeModal(); return; }
  // Keep Tab inside an open dialog.
  if (ev.key === 'Tab' && !$modal.hidden) {
    const items = [...$modal.querySelectorAll('button, a[href], input, select, textarea, summary')].filter(x => !x.disabled && x.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (ev.shiftKey && (document.activeElement === first || document.activeElement === $modal.querySelector('.modal-card'))) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  }
});

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

/* Design switch (js/design.js): save before leaving, and stay signed in on the other design. */
Design.onLeave = () => { persist(); return currentId; };
{
  const id = Design.takeResume();
  const s = id && registry.ids.includes(id) ? loadProfileState(id) : null;
  if (s) { currentId = id; state = s; lastInteraction = Date.now(); }
}
render();

/* Daily reminder: checked once every 20 seconds while the app is open. Best effort: browsers may
   pause background tabs, so the reminder is most reliable with the app open on screen. */
let lastReminderDay = null;
setInterval(() => {
  if (!state || !state.profile.reminder) return;
  const now = new Date();
  const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  if (hhmm !== state.profile.reminder || lastReminderDay === now.toDateString()) return;
  lastReminderDay = now.toDateString();
  const body = `Time for ${state.profile.name}'s workout. Your next session is ready.`;
  if ('Notification' in window && Notification.permission === 'granted') new Notification('Zenith', { body, tag: 'zenith-daily' });
  toast(body, 5000);
}, 20000);

/* Connection status: workouts, progress and demos all work offline; only the online voices need a connection. */
function syncConnection() {
  const net = document.getElementById('net');
  if (net) net.hidden = navigator.onLine !== false;
}
window.addEventListener('online', syncConnection);
window.addEventListener('offline', syncConnection);
syncConnection();

// Offline + install support when served over http(s) (GitHub Pages, serve.py); skipped on file://.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('../sw.js') // one worker for both designs
    .then(() => navigator.serviceWorker.ready)
    .then(() => caches.open('zenith-offline-2'))
    .then(cache => {
      // This first page load happened before the worker was running, so cache what it fetched.
      const urls = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.startsWith(location.origin));
      ['./', ...urls].forEach(u => cache.add(u).catch(() => {}));
    })
    .catch(() => {});
}
