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

/* Each person picks a light or dark look and an accent colour. Signed out: the defaults. */
const ACCENTS = { blue: '#3987e5', gold: '#f2c45a', green: '#199e70', coral: '#e0655b', violet: '#8b6cf0' };
/* The New design adds an Automatic theme (saved as 'auto'): here it follows the device, and Settings marks
   whichever of Dark or Light that is until the person picks one. */
function themeOf(p) {
  const t = p && p.theme;
  if (t === 'auto') return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  return t === 'light' ? 'light' : 'dark';
}
function applyTheme(p) {
  const root = document.documentElement;
  root.dataset.theme = themeOf(p);
  root.style.setProperty('--accent', ACCENTS[p && p.accent] || ACCENTS.blue);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', root.dataset.theme === 'light' ? '#f4f4f1' : '#0f0f0e');
}

function render() {
  document.body.classList.toggle('signed-out', !state);
  applyTheme(state && state.profile);
  renderTop();
  if (!state) {
    FormUI.close();
    $view.innerHTML = route() === 'new' ? viewOnboarding() : viewPicker();
    return;
  }
  let r = route();
  if (r === 'workout' && !state.active) r = 'today';
  const views = { today: viewToday, workout: viewWorkout, plan: viewPlan, skills: viewSkills, progress: viewProgress, body: viewBody, settings: viewSettings };
  $view.innerHTML = (views[r] || viewToday)();
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === r || (r === 'workout' && a.dataset.tab === 'today')));
  bindCharts($view);
  bindAnims($view);
  FormUI.afterRender($view, r === 'workout');
}

function renderTop() {
  const el = document.getElementById('top-right');
  if (!state) {
    el.innerHTML = `<button class="btn sm ghost" data-act="fullscreen">⛶ Full screen</button>`;
    return;
  }
  const w = state.progress.week;
  el.innerHTML = `<span class="pill week-pill">${w > TOTAL_WEEKS ? 'Program complete' : `Week ${w}`}</span>
    <button class="user-chip" data-act="switch" title="Switch person">${avatar(state.profile, 'sm')}<span class="uc-name">${esc(state.profile.name)}</span><small>Switch</small></button>`;
}

function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, ms);
}

function openModal(html) { $modalBody.innerHTML = html; $modal.hidden = false; bindAnims($modalBody); }
function closeModal() { $modal.hidden = true; $modalBody.innerHTML = ''; }

/* ---------- Onboarding: profile + 5-minute placement test ---------- */

function colorChips(name, selected) {
  return AVATAR_COLORS.map(c => `<label class="chip swatch"><input type="radio" name="${name}" value="${c}" ${c === selected ? 'checked' : ''} ${name === 'color-setting' ? 'data-setting="color"' : ''}>
    <span style="background:${c}" aria-label="colour ${c}"></span></label>`).join('');
}

/* Home / gym preset cards. In Settings they carry data-setting="setup". */
function setupCards(name, selected) {
  return `<div class="setups">${Object.entries(SETUPS).map(([k, s]) => `
    <label class="setup-card"><input type="radio" name="${name}" value="${k}" ${k === selected ? 'checked' : ''} ${name === 'setup-setting' ? 'data-setting="setup"' : ''}>
      <span><span class="setup-icon">${s.icon}</span><strong>${s.name}</strong><small>${s.desc}</small></span></label>`).join('')}</div>`;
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
  <section class="card hero">
    <div class="eyebrow">Zenith · new person · personal plan</div>
    <h1 style="margin-top:6px">From zero to zenith — your first push-up to front levers.</h1>
    <p class="sub">A 5-minute test finds your exact starting exercise for every movement. After that, the app adapts every session to how hard each set felt.</p>
  </section>
  <form id="onboard" class="stack">
    <section class="card stack">
      <h2>1 · About you</h2>
      <label class="field"><span>Name</span><input type="text" name="name" maxlength="30" placeholder="e.g. Alex" required autocomplete="off"></label>
      <div class="field"><span>Your colour</span><div class="chips">${colorChips('color', AVATAR_COLORS[registry.ids.length % AVATAR_COLORS.length])}</div></div>
      <label class="field"><span>4-digit PIN <small>(optional)</small></span>
        <input type="password" name="pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" placeholder="Leave blank for no PIN" style="max-width:200px">
        <small>Stops others on this kiosk from logging workouts as you. A simple lock, not real security.</small></label>
      <div class="field"><span>How many days a week can you train?</span><div class="chips">${days}</div>
        <small>3 is perfect to start. Weeks advance when you finish your sessions, not by the calendar.</small></div>
    </section>
    <section class="card stack">
      <h2>2 · Body <small class="muted">(optional)</small></h2>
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
      <h2>3 · Where will you train?</h2>
      <p class="sub">Every exercise is matched to your setup. A home plan needs nothing specialised — just a floor, a wall, a sturdy table, two chairs and a towel. Change it any time.</p>
      ${setupCards('setup', 'home')}
      <details><summary class="btn link" style="padding-left:0">Customise equipment ▸</summary>${equip}</details>
    </section>
    <section class="card stack">
      <h2>4 · Strength test <small class="muted">(~3 min)</small></h2>
      <p class="sub">One max effort each, clean form only. Rest about a minute between tests. 0 is a perfectly good answer.</p>
      <div class="grid2">${tests}</div>
    </section>
    <section class="card stack">
      <h2>5 · Mobility check <small class="muted">(~2 min)</small></h2>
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
  if (pin && !/^\d{4}$/.test(pin)) { toast('PIN must be exactly 4 digits.'); return; }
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
    sound: true, voice: true,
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
    `<div class="row spread"><span class="sub">${TRACKS[t].name}</span><strong>${currentEx(state, t).name}</strong></div>`).join('');
  openModal(`
    <div class="celebrate">💪</div>
    <h2 style="text-align:center">Your plan is ready, ${esc(profile.name)}!</h2>
    <p class="sub" style="text-align:center">Your starting point on each progression:</p>
    <div class="card stack">${rows}</div>
    ${profile.limited.length ? `<div class="note info">Extra warm-up focus on: <strong>${jointList(profile.limited)}</strong>, based on your mobility check.</div>` : ''}
    ${!equipment.pullup_bar ? '<div class="note info">🏠 No pull-up bar: your pulling work uses table rows and the bar-free home pull progression. If you add a doorway bar later (Settings → Training setup), pull-ups, muscle-ups and levers unlock.</div>' : ''}
    <button class="btn lg block" data-act="close">Let's go</button>`);
}

/* ---------- Profiles: picker, PIN, sign in/out ---------- */

function viewPicker() {
  const people = registry.ids.map(id => ({ id, s: loadProfileState(id) })).filter(p => p.s);
  const tiles = people.map(({ id, s }) => {
    const ph = phaseForWeek(s.progress.week);
    const streak = weekStreak(s);
    return `<button class="person" data-act="pick" data-id="${id}">
      ${avatar(s.profile, 'lg')}
      <strong class="p-name">${esc(s.profile.name)}${s.profile.pin ? ' <span class="muted" aria-label="PIN protected">🔒</span>' : ''}</strong>
      <small>${s.progress.week > TOTAL_WEEKS ? 'Program complete' : `Week ${s.progress.week} · ${ph.name}`}</small>
      ${s.active ? '<span class="pill warn">Workout in progress</span>' : streak ? `<span class="pill">🔥 ${streak} week streak</span>` : '<span class="pill">Ready to start</span>'}
    </button>`;
  }).join('');

  return `
  <section class="zenith-hero">
    <svg class="logo-mark" viewBox="0 0 64 44" aria-hidden="true"><path d="M2 42 L22 8 L31 23 L38 14 L62 42 Z" fill="url(#peak)"/><circle cx="38" cy="5" r="3.5" fill="#f2c45a"/></svg>
    <h1 class="zenith-title">ZENITH</h1>
    <div class="zenith-tag">Zero to Zenith · personal calisthenics</div>
  </section>
  <section class="picker-head">
    <h1>${people.length ? 'Who’s training?' : 'Welcome!'}</h1>
    <p class="sub">${people.length ? 'Tap your name to start your session.' : 'Add the first person to build their personal plan.'}</p>
  </section>
  <div class="people">
    ${tiles}
    <a class="person add" href="#/new"><span class="avatar lg add-av">+</span><strong>Add person</strong><small>Takes 5 minutes</small></a>
  </div>
  <div class="row" style="justify-content:center;margin-top:8px">
    <button class="btn link" data-act="kiosk-settings">⚙ Kiosk settings</button>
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
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>'
    : `<button data-act="pin-key" data-k="${k}">${k}</button>`).join('');
  openModal(`
    <div style="display:grid;justify-items:center;gap:8px">${avatar(profile, 'lg')}<h2>Hi ${esc(profile.name)}</h2><p class="sub" style="margin:0">Enter your PIN</p></div>
    <div class="pin-dots" id="pin-dots">${'<i></i>'.repeat(4)}</div>
    <div class="pinpad">${keys}</div>`);
}

function pinKey(k) {
  const p = ui.pin;
  if (!p) return;
  if (k === '⌫') p.entered = p.entered.slice(0, -1);
  else if (p.entered.length < 4) p.entered += k;
  document.querySelectorAll('#pin-dots i').forEach((d, i) => d.classList.toggle('on', i < p.entered.length));
  if (p.entered.length === 4) {
    const s = loadProfileState(p.id);
    if (s && s.profile.pin === p.entered) {
      ui.pin = null; closeModal(); signIn(p.id);
    } else {
      p.entered = '';
      const dots = document.getElementById('pin-dots');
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
  toast(state.active ? `Welcome back, ${state.profile.name} — your workout is waiting.` : `Hi ${state.profile.name}! 💪`);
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
    <button class="btn ghost block" data-act="fullscreen">⛶ Toggle full screen</button>
    <div class="card stack">
      <h3>Backup</h3>
      <p class="sub" style="margin:0">All data lives in this browser only. Export regularly.</p>
      <div class="row"><button class="btn ghost" data-act="export-all">⬇ Export everyone</button><button class="btn ghost" data-act="import">⬆ Import backup</button></div>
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
  return `<button class="plan-line" data-act="info" data-ex="${ex.id}" aria-label="How to do ${esc(ex.name)}">
    <span class="plan-thumb">${animHTML(ex.id)}</span>
    <span class="plan-name">${ex.name}</span><small>${fmtTarget(ex, e.sets, stat(state, ex.id).target)}</small></button>`;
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
      <span class="tn-values">${first}${unit} <span class="arrow">→</span> <b>${last}${unit}</b></span>
      <span class="pill ${tone}">${sign}${diff}${unit}</span></li>`;
  }).filter(Boolean);
  if (!rows.length) return '';
  return `<section class="card">
    <div class="card-head"><h3>Then and now</h3><small>first retest → latest</small></div>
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
  const accent = ACCENTS[state.profile.accent] || ACCENTS.blue;

  g.fillStyle = '#0f0f0e';
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.2, H * 0.15, 40, W * 0.2, H * 0.15, 760);
  glow.addColorStop(0, accent + '55');
  glow.addColorStop(1, '#0f0f0e00');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  g.fillStyle = '#f2c45a';
  g.font = '600 46px system-ui, sans-serif';
  g.fillText('ZENITH', 90, 130);
  g.fillStyle = '#ffffff';
  g.font = '700 110px system-ui, sans-serif';
  g.fillText(state.profile.name.slice(0, 18), 90, 320);
  g.fillStyle = '#8f8e85';
  g.font = '400 42px system-ui, sans-serif';
  g.fillText('Training progress', 90, 390);

  const stats = [
    [t.sessions, 'workouts'], [t.reps.toLocaleString(), 'reps'],
    [Math.round(t.seconds / 60), 'minutes of holds'], [streak, 'week streak'],
  ];
  stats.forEach(([v, label], i) => {
    const x = 90 + (i % 2) * 470, y = 500 + Math.floor(i / 2) * 230;
    g.fillStyle = '#1a1a19';
    g.beginPath(); g.roundRect(x, y, 420, 190, 28); g.fill();
    g.fillStyle = accent;
    g.font = '700 84px system-ui, sans-serif';
    g.fillText(String(v), x + 36, y + 110);
    g.fillStyle = '#c9c8bf';
    g.font = '400 32px system-ui, sans-serif';
    g.fillText(label, x + 36, y + 160);
  });

  g.fillStyle = '#ffffff';
  g.font = '600 48px system-ui, sans-serif';
  g.fillText(`${earned.length} of ${BADGES.length} badges`, 90, 1030);
  g.fillStyle = '#c9c8bf';
  g.font = '400 34px system-ui, sans-serif';
  const names = earned.slice(0, 4).map(b => `${b.icon} ${b.name}`).join('   ');
  if (names) g.fillText(names, 90, 1090);

  g.fillStyle = '#8f8e85';
  g.font = '400 30px system-ui, sans-serif';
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
  const scale = (k, label) => `<div class="field"><span>${label}</span><div class="chips">${[1, 2, 3, 4, 5].map(v =>
    `<button class="btn sm ghost ${c[k] === v ? 'on' : ''}" data-act="checkin" data-k="${k}" data-v="${v}" aria-pressed="${c[k] === v}" aria-label="${label}: ${v}">${v}</button>`).join('')}</div></div>`;
  const gentle = (c.energy && c.energy <= 2) || (c.sore && c.sore >= 4);
  const note = gentle
    ? `<div class="note info">Take it gently today: add 3 minutes of easy movement to your warm-up, and stop each set 2 reps short of your target. Your plan itself is unchanged.</div>`
    : '';
  return `<section class="card stack">
    <div class="card-head"><h3>How are you today?</h3><small>Optional, just for you</small></div>
    ${scale('energy', 'Energy (1 drained, 5 fresh)')}
    ${scale('sore', 'Soreness (1 none, 5 very sore)')}
    ${note}
  </section>`;
}

/* Last seven days at a glance, with the next focus. */
function weeklyCard() {
  const w = weeklySummary(state);
  if (!w.sessions && !w.reps && !w.minutesHeld) {
    return `<section class="card"><div class="card-head"><h3>This week</h3></div><p class="sub">Your weekly summary appears here after your first workout.</p></section>`;
  }
  const s = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  return `<section class="card">
    <div class="card-head"><h3>Last 7 days</h3><small>${s(w.activeDays, 'active day', 'active days')} · ${s(w.restDays, 'rest day', 'rest days')}</small></div>
    <ul class="weekly">
      <li><strong>${s(w.sessions, 'workout', 'workouts')}</strong> finished</li>
      <li><strong>${w.reps.toLocaleString()}</strong> reps${w.minutesHeld ? ` and <strong>${w.minutesHeld}</strong> minutes of holds` : ''}</li>
      ${w.levelUps ? `<li><strong>${s(w.levelUps, 'level up', 'level ups')}</strong> 🚀</li>` : ''}
      ${w.focus ? `<li>Next focus: <strong>${w.focus.name}</strong> (level ${w.focus.level} of ${w.focus.of})</li>` : ''}
    </ul>
  </section>`;
}

function viewToday() {
  const p = state.progress;
  const phase = phaseForWeek(p.week);
  const done = p.week > TOTAL_WEEKS;
  const pct = Math.min(100, ((Math.min(p.week, TOTAL_WEEKS + 1) - 1) / TOTAL_WEEKS) * 100);
  const plan = planSession(state);
  const t = totals(state);
  const tip = TIPS[Math.floor(Date.now() / DAY) % TIPS.length];
  const benchThisWeek = state.benchmarks.some(b => b.week === p.week);
  const lastWeigh = daysSinceMetric(state, 'weight');
  const checkInDue = lastWeigh === null || lastWeigh >= 7;
  const main = plan.entries.filter(e => e.block === 'main');
  const ss = plan.entries.filter(e => e.block === 'superset');

  const milestones = phase.milestones.map(m => {
    const ok = milestoneDone(state, m);
    return `<li class="${ok ? 'done' : ''}"><span class="tick">${ok ? '✓' : ''}</span><span class="m-text">${m.text}</span></li>`;
  }).join('');

  const actions = state.active
    ? `<button class="btn lg block" data-act="guided">▶ Resume hands-free</button><a class="btn ghost block" href="#/workout">Resume — log manually</a>`
    : `<button class="btn lg block" data-act="start-guided">▶ Start hands-free workout</button>
       <div class="row"><button class="btn ghost" style="flex:1" data-act="start">Log manually</button><button class="btn ghost" style="flex:1" data-act="start-mobility">Mobility session</button></div>`;

  return `
  <section class="card hero stack">
    <div class="row spread"><span class="eyebrow">Hey ${esc(state.profile.name)} 👋</span>
      ${plan.deload ? '<span class="pill warn">Deload week</span>' : ''}</div>
    <div>
      <h1>${done ? 'Program complete 🏆' : `Week ${p.week}`}</h1>
      <p class="sub">Phase ${phase.id} of ${PHASES.length} · <strong>${phase.name}</strong> · ${phase.split}</p>
    </div>
    <div class="bar"><span style="width:${pct}%"></span></div>
    <p class="sub" style="font-size:.92rem">${done ? 'You’ve finished every phase of your plan. Keep training on the Peak phase, retest often, and set new goals.' : phase.focus}</p>
  </section>

  ${state.recovery && !state.active ? `
  <section class="card stack" style="border-color:var(--warn)">
    <div><div class="eyebrow">Recovery suggested</div><h3 style="margin-top:4px">${esc(state.recovery.reason)}</h3>
      <p class="sub" style="margin:4px 0 0">A mobility day keeps you moving while your joints recover. It doesn't count toward your program week.</p></div>
    <div class="row"><button class="btn" data-act="start-mobility">Start mobility day</button><button class="btn ghost" data-act="dismiss-recovery">Train anyway</button></div>
  </section>` : ''}

  <section class="card stack">
    <div class="card-head" style="margin:0">
      <div><div class="eyebrow">Next session · ${p.sessionInWeek + 1} of ${state.profile.daysPerWeek} this week</div>
      <h2 style="margin-top:4px">${plan.template.name}</h2></div>
      <span class="pill">~${Math.round(estimateMinutes(plan))} min</span>
    </div>
    <small class="muted">5-min warm-up · focus ${jointList(plan.focusJoints).toLowerCase()} · tap an exercise to see how it's done</small>
    ${state.profile.setup !== 'gym' ? `<div class="kit-line">${SETUPS[state.profile.setup]?.icon || '🧰'} <span><strong>${SETUPS[state.profile.setup]?.name || 'Custom setup'}</strong>${(() => { const items = householdItems(plan.entries); return items.length ? ` · you'll need ${items.join(', ')}` : ' · no equipment needed today'; })()}</span></div>` : ''}
    ${main.map(planLine).join('')}
    ${ss.length ? `<div class="eyebrow" style="margin-top:4px">Superset · core + mobility</div>${ss.map(planLine).join('')}` : ''}
    <small class="muted">Cool-down: ${plan.cooldown.map(c => c.name.toLowerCase()).join(', ')}</small>
    ${plan.notes.map(n => `<div class="note">${esc(n)}</div>`).join('')}
    ${plan.deload ? '<div class="note info">Deload: fewer sets and stop 2–3 reps short of failure. Targets and levels don’t change this week.</div>' : ''}
    ${actions}
  </section>

  ${plan.deload && !benchThisWeek ? `
  <section class="card row spread">
    <div><h3>Retest time</h3><p class="sub" style="margin:2px 0 0">End of phase — record your benchmarks to see how far you've come.</p></div>
    <button class="btn ghost" data-act="retest">Record retest</button>
  </section>` : ''}

  ${checkInDue ? `
  <section class="card row spread">
    <div><h3>Weekly check-in</h3><p class="sub" style="margin:2px 0 0">${lastWeigh === null ? 'Log your body weight and waist to track changes over time.' : `It's been ${lastWeigh} days since your last weigh-in.`}</p></div>
    <button class="btn ghost" data-act="log-body">Log body</button>
  </section>` : ''}

  <section class="grid2">
    <div class="stat"><b>${weekStreak(state)}</b><span>week streak</span></div>
    <div class="stat"><b>${sessionsThisCalendarWeek(state)}<small style="font-size:1rem"> / ${state.profile.daysPerWeek}</small></b><span>sessions this week</span></div>
    <div class="stat"><b>${t.sessions}</b><span>total sessions</span></div>
    <div class="stat"><b>${t.reps.toLocaleString()}</b><span>total reps</span></div>
  </section>

  ${checkinCard()}

  ${weeklyCard()}

  <section class="card">
    <div class="card-head"><h3>Phase ${phase.id} milestones</h3><a href="#/plan" class="btn link">See roadmap →</a></div>
    <ul class="milestones">${milestones}</ul>
  </section>

  <section class="card">
    <div class="eyebrow">Coach's tip</div>
    <h3 style="margin-top:4px">${tip.title}</h3>
    <p class="sub">${tip.text}</p>
  </section>`;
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
  return `<div class="rir-row"><span>RIR</span>${RIR_OPTIONS.map(o =>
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
          ? `<button class="btn sm ghost hold" data-act="guided-set" data-i="${i}" data-j="${j}" title="Timed hold with 5s countdown">⏱ Timer</button>`
          : `<span class="set-n" style="width:76px;text-align:center">${unit}</span>`}
        <button class="check" data-act="set" data-i="${i}" data-j="${j}" aria-label="Mark set ${j + 1} done">${s.done ? '✓' : ''}</button>
      </div>
      ${s.done ? rirChips(i, j, s) : ''}
    </div>`).join('');

  const formKind = state.profile.formCheck ? Form.kindFor(ex) : null;
  return `<section class="card ex ${complete ? 'complete' : ''}">
    <div class="ex-top">
      <div class="ex-head">
      ${ANIM[ex.id] ? `<button class="ex-thumb" data-act="info" data-ex="${ex.id}" aria-label="Show how to do ${esc(ex.name)}">${animHTML(ex.id)}</button>` : ''}
      <div>
        <div class="eyebrow">${T ? `${T.name} · Level ${ex.level + 1}/${T.steps.length}` : 'Alternative'}${T?.name === PATTERN_NAMES[ex.movement_pattern] ? '' : ' · ' + PATTERN_NAMES[ex.movement_pattern]}</div>
        <div class="ex-name">${ex.name}</div>
        <div class="ex-meta">Target <strong>${e.target}${unitWord(ex)}</strong>${ex.target.perSide ? ' / side' : ''} × ${e.sets.length} · range ${ex.target.min}–${ex.target.max} · rest ${e.block === 'superset' ? 'after pair' : restFor(ex) + 's'}</div>
        <div class="ex-meta">${last ? `Last time: ${last.values.map((v, k) => fmtValue(v, ex.type) + (last.rir[k] != null ? ` @${last.rir[k]}` : '')).join(', ')}` : 'First time at this level'}</div>
        ${state.profile.tempo && ex.type !== 'hold' ? '<div class="ex-meta tempo">Tempo 3‑1‑1: lower over 3 seconds, pause 1, lift in 1.</div>' : ''}
      </div>
      </div>
      <button class="icon-btn" data-act="info" data-ex="${ex.id}" aria-label="How to do ${esc(ex.name)}">i</button>
    </div>
    <div class="sets">${sets}</div>
    <div class="pain-row"><small>Joint discomfort?</small>${ex.joint_stress.map(j => `<button class="pain-chip ${e.pain.includes(j) ? 'on' : ''}" data-act="pain" data-i="${i}" data-j="${j}">${JOINTS[j]}</button>`).join('')}</div>
    ${formKind ? `<div class="ex-actions">
      <button class="btn sm ghost fc-open" data-act="form-check" data-ex="${ex.id}" aria-label="Open form check with the camera for ${esc(ex.name)}">Form check (camera)</button>
    </div>` : ''}
    ${ex.track ? `<div class="ex-actions">
      <button class="btn sm ghost" data-act="easier" data-i="${i}" ${canEasier ? '' : 'disabled'}>↓ Too hard</button>
      <button class="btn sm ghost" data-act="harder" data-i="${i}" ${canHarder ? '' : 'disabled'}>↑ Too easy</button>
    </div>` : ''}
  </section>`;
}

function drillList(items, doneKey, label) {
  const a = state.active;
  return items.map((d, k) => `<label class="check-row"><input type="checkbox" data-drill="${doneKey}" data-k="${k}" ${a[doneKey].includes(k) ? 'checked' : ''}>
    ${drillAnimId(d.name) ? `<span class="plan-thumb">${animHTML(drillAnimId(d.name), '', d.name)}</span>` : ''}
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
  <section class="card stack">
    <div class="row spread">
      <div><div class="eyebrow">${a.kind === 'mobility' ? 'Recovery' : `Week ${a.week} · Phase ${a.phaseId}`}</div><h2 style="margin-top:4px">${a.template}</h2></div>
      ${a.deload ? '<span class="pill warn">Deload</span>' : ''}
    </div>
    <div class="bar"><span style="width:${total ? (done / total) * 100 : 0}%"></span></div>
    <small>${done} of ${total} sets done. Log reps in reserve (RIR) after each set — it drives your next targets.</small>
    <button class="btn lg block" data-act="guided">▶ Hands-free mode</button>
    ${a.notes.map(n => `<div class="note">${esc(n)}</div>`).join('')}
  </section>

  <details class="card" ${a.warmDone.length < a.warmup.length ? 'open' : ''}>
    <summary class="row spread"><h3><span class="chev">▸</span> Warm-up <small>(5 min · ${jointList(a.focusJoints || []).toLowerCase()})</small></h3>
      <span class="pill ${a.warmDone.length === a.warmup.length ? 'good' : ''}" data-count="warmDone">${a.warmDone.length}/${a.warmup.length}</span></summary>
    <div style="margin-top:6px">${drillList(a.warmup, 'warmDone')}</div>
  </details>

  ${main.length ? '<h3 style="margin:4px 2px 0">Main strength</h3>' : ''}
  ${main.map(c => exCard(c.e, c.i)).join('')}

  ${groups.map(g => `<div class="superset">
    <div class="ss-head"><h3>Superset ${g}</h3><small>Alternate one set of each · 15 s between · 60 s after each round</small></div>
    ${cards.filter(c => c.e.group === g).map(c => exCard(c.e, c.i)).join('')}
  </div>`).join('')}

  <details class="card">
    <summary class="row spread"><h3><span class="chev">▸</span> Cool-down stretches</h3>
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
  if (fresh.length) toast('🏅 New badge: ' + fresh.map(b => b.name).join(', '), 4000);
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
  const ups = res.levelUps.map(u => `<div class="levelup"><span>🎉</span><div><strong>${TRACKS[u.track].name} level up!</strong><br>
    <small>${n(u.from)} <span class="arrow">→</span> ${n(u.to)}</small></div></div>`).join('');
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
    <div class="celebrate">${res.levelUps.length ? '🚀' : '✅'}</div>
    <h2 style="text-align:center">${r.kind === 'mobility' ? 'Mobility session complete' : 'Workout complete'}</h2>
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
      <div class="chips" id="effort">${EFFORT.map((e, k) => `<button class="btn sm ghost" data-act="effort" data-v="${k}">${e}</button>`).join('')}</div></div>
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
  return `<div class="chips">${ids.map(id => `<button class="pill-btn" data-act="info" data-ex="${id}">${mark ? (isMastered(state, id) ? '✓ ' : '🔒 ') : ''}${EX[id].name}</button>`).join('')}</div>`;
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
    <div class="eyebrow">${T ? `${T.name} · Level ${ex.level + 1} of ${T.steps.length}` : 'Alternative exercise'} · ${PATTERN_NAMES[ex.movement_pattern]}</div>
    <h2>${ex.name}</h2>
    <div class="video-box">
      ${animHTML(ex.id, 'essential') || '<div class="video-fallback"><span>No animation for this exercise yet</span></div>'}
      <video class="ex-video" src="${ex.video_url}" autoplay loop muted playsinline hidden onloadeddata="this.hidden=false"></video>
    </div>
    <a class="btn sm link" style="justify-self:start" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">▶ Watch real demos on YouTube</a>
    <div class="row">
      <span class="pill accent">${ex.target.min}–${ex.target.max}${ex.type === 'hold' ? 's hold' : ' reps'}${ex.target.perSide ? ' / side' : ''}</span>
      ${st ? `<span class="pill">Your target: ${st.target}${unitWord(ex)}</span>` : ''}
      ${cur ? '<span class="pill good">✓ Current level</span>' : ''}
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
      return `<li class="${ok ? 'done' : ''}"><span class="tick">${ok ? '✓' : ''}</span><span class="m-text">${m.text}</span></li>`;
    }).join('');
    const templates = p.templates.map(t => `<div style="margin-top:6px"><strong style="font-size:.9rem">${t.name}</strong><br><small>${t.slots.map(s => TRACKS[s].name).join(' · ')} · core + mobility superset</small></div>`).join('');
    const doneCount = p.milestones.filter(m => milestoneDone(state, m)).length;
    return `<details class="card ${isCur ? 'current' : ''} ${!isCur && !past ? 'dim' : ''}" ${isCur ? 'open' : ''}>
      <summary>
        <div class="row spread">
          <div><div class="eyebrow">Phase ${p.id} · Weeks ${p.start}–${p.end}</div><h2 style="margin-top:3px"><span class="chev">▸</span> ${p.name}</h2></div>
          ${isCur ? '<span class="pill accent">You are here</span>' : past ? `<span class="pill good">✓ ${doneCount}/${p.milestones.length}</span>` : `<span class="pill">${p.split}</span>`}
        </div>
      </summary>
      <p class="sub">${p.focus}</p>
      <p><small>${p.split} · designed for ${p.recDays} days/week · ${p.sets} working sets · last week is a deload</small></p>
      ${templates}
      <h3 style="margin-top:12px">Milestones</h3>
      <ul class="milestones">${ms}</ul>
      ${isCur && w > p.start ? `<button class="btn sm ghost" style="margin-top:12px" data-act="repeat-phase" data-p="${p.id}">↺ Restart this phase</button>` : ''}
    </details>`;
  }).join('');

  return `
  <section class="card">
    <div class="eyebrow">Your weekly rhythm</div>
    <h2 style="margin-top:4px">${state.profile.daysPerWeek} training days a week</h2>
    <div class="week-days">${DAYS.map(d => `<div class="${sched.includes(d) ? 'on' : ''}">${d}</div>`).join('')}</div>
    <p class="sub" style="font-size:.9rem;margin-top:10px">Every session: a 5-minute warm-up matched to the joints you'll load, main strength work, a core + mobility superset, and a targeted cool-down.</p>
    ${cur.recDays !== state.profile.daysPerWeek ? `<div class="note info">Phase ${cur.id} is designed for ${cur.recDays} days/week. You can change your days in <a href="#/settings">Settings</a> — either way works.</div>` : ''}
  </section>
  <section class="card stack"><h2>How the program works</h2>${how}</section>
  <h2 style="margin:6px 2px 0">Your roadmap</h2>
  <div class="timeline">${phases}</div>`;
}

/* ---------- Skills (progression graph) ---------- */

/* What's next on a track: the next move, or what it still needs (another track's move). */
function nextUnlockLine(track, lvl) {
  const nx = nextIndex(state, track, lvl);
  if (nx === null) return 'Top of this track 🏆';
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
    const status = T.homeOnly ? (trackUsable(state, 'pull') ? '<span class="pill">Home alternative</span>' : '<span class="pill accent">In your plan 🏠</span>')
      : !anyAvail ? `<span class="pill warn">Needs ${equipNames(EX[ids[0]])}</span>`
      : !accessible ? '<span class="pill">🔒 Locked</span>'
      : scheduled ? '<span class="pill accent">In your plan</span>'
      : unlock > phaseForWeek(w).id ? `<span class="pill">Phase ${unlock}</span>` : '<span class="pill">Resting</span>';
    const segs = ids.map((_, i) => `<i class="${i < lvl ? 'on' : i === lvl ? 'cur' : ''}"></i>`).join('');
    const steps = ids.map((id, i) => {
      const ex = EX[id];
      const na = !hasEquipment(state, ex);
      const cross = unmetPrereqs(state, id);
      const cls = i === lvl ? 'cur' : i < lvl ? 'done' : '';
      return `<li class="${cls} ${na ? 'na' : ''}" data-act="info-skill" data-ex="${id}">
        <span class="mark">${i < lvl ? '✓' : i + 1}</span>
        <span class="s-name">${ex.name}${cross.length && i >= lvl ? `<br><small class="muted">🔒 needs ${cross.map(c => EX[c].name).join(', ')}</small>` : ''}</span>
        <span class="s-target">${ex.target.min}–${ex.target.max}${ex.type === 'hold' ? 's' : ''}${ex.target.perSide ? '/side' : ''}</span></li>`;
    }).join('');
    return `<details class="card">
      <summary>
        <div class="skill-head"><span class="plan-thumb lg">${animHTML(ids[lvl])}</span>
          <div class="row spread" style="flex:1"><div><div class="eyebrow">${T.label}</div><h3 style="margin-top:3px"><span class="chev">▸</span> ${T.name}</h3></div>${status}</div></div>
        <div class="row spread" style="margin-top:8px"><small>Now: <strong style="color:var(--text)">${EX[ids[lvl]].name}</strong> · target ${stat(state, ids[lvl]).target}${unitWord(EX[ids[lvl]])}</small><small>Level ${lvl + 1}/${ids.length}</small></div>
        <div class="segs" style="margin-top:6px">${segs}</div>
        <small class="muted" style="display:block;margin-top:6px">${nextUnlockLine(track, lvl)}</small>
      </summary>
      <ul class="steps">${steps}</ul>
    </details>`;
  };
  const sections = groups.map(g => {
    const tracks = TRACK_ORDER.filter(t => TRACKS[t].movement_pattern === g);
    return `<h2 style="margin:6px 2px 0">${PATTERN_NAMES[g]}</h2>${tracks.map(cards).join('')}`;
  }).join('');
  const links = Object.values(EX).reduce((a, e) => a + e.prerequisite_ids.length, 0);

  return `<section class="card"><h2>Progression graph</h2>
    <p class="sub">${Object.keys(EX).length} exercises connected by ${links} prerequisite links. Master an exercise (top of the range, 1+ rep in reserve, two sessions running) to unlock the next. Some skills need prerequisites from other movements. Tap any exercise for form cues, mistakes and its links.</p></section>
    ${sections}`;
}

/* ---------- Progress ---------- */

function viewProgress() {
  const t = totals(state);
  const charts = BENCHMARKS.map(b => {
    const pts = state.benchmarks.filter(x => x.values[b.id] !== undefined && x.values[b.id] !== null && x.values[b.id] !== '')
      .map(x => ({ t: new Date(x.date).getTime(), v: Number(x.values[b.id]), w: x.week }));
    if (!pts.length) return '';
    const best = Math.max(...pts.map(p => p.v));
    const delta = best - pts[0].v;
    return `<div class="card">
      <div class="row spread"><h3>${b.name}</h3><small>best <strong style="color:var(--text)">${best}${b.unit === 's' ? 's' : ''}</strong>${pts.length > 1 && delta > 0 ? ` · +${delta} since start` : ''}</small></div>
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
        ${h.levelUps.length ? `<span class="pill good">↑ ${h.levelUps.length} level${h.levelUps.length > 1 ? 's' : ''}</span>` : ''}</summary>
      <div class="hist-body">${lines}
        <button class="btn sm link" style="justify-self:start;color:#e88" data-act="del-hist" data-id="${h.id}">Delete this session</button></div>
    </details>`;
  }).join('');

  return `
  <section class="grid2">
    <div class="stat"><b>${t.sessions}</b><span>sessions</span></div>
    <div class="stat"><b>${t.reps.toLocaleString()}</b><span>reps logged</span></div>
    <div class="stat"><b>${Math.round(t.seconds / 60)}</b><span>minutes of holds</span></div>
    <div class="stat"><b>${weekStreak(state)}</b><span>week streak</span></div>
  </section>

  <section class="card">
    <div class="card-head"><h3>Badges</h3><div class="row"><small>${badgesFor(state).filter(b => b.earned).length} of ${BADGES.length} earned</small><button class="btn sm ghost" data-act="share-card">Share progress</button></div></div>
    <div class="badge-grid">${badgesFor(state).map(b => `<div class="badge ${b.earned ? 'earned' : ''}" title="${b.hint}">
      <span class="b-ic" aria-hidden="true">${b.earned ? b.icon : '🔒'}</span><strong>${b.name}</strong><small>${b.earned ? 'Earned' : b.hint}</small></div>`).join('')}</div>
  </section>

  ${thenAndNowCard()}

  <section class="row spread">
    <h2>Benchmarks</h2>
    <div class="row">
      <button class="btn sm ghost" data-act="toggle-table">${ui.showTable ? 'Show charts' : 'Show table'}</button>
      <button class="btn sm" data-act="retest">+ Record retest</button>
    </div>
  </section>
  ${ui.showTable ? table : `<div class="grid-charts">${charts}</div>`}

  <h2 style="margin:6px 2px 0">Workout history</h2>
  ${hist || '<div class="card sub">No workouts yet. Your first one is waiting on the Today tab.</div>'}`;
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
  toast(improved.length ? `New bests: ${improved.join(', ')} 🎉` : 'Retest saved.');
}

/* ---------- Body ---------- */

function viewBody() {
  const u = state.profile.units;
  const tracked = BODY_METRICS.filter(m => metricSeries(state, m.id).length);

  const tiles = tracked.map(m => {
    const s = metricSeries(state, m.id);
    const cur = toDisplay(s[s.length - 1].values[m.id], m, u);
    const d = fmtNum(cur - toDisplay(s[0].values[m.id], m, u));
    return `<div class="stat"><b>${cur}<small style="font-size:.9rem"> ${metricUnit(m, u)}</small></b>
      <span>${m.name}${s.length > 1 ? ` · ${d > 0 ? '+' : ''}${d} since start` : ''}</span></div>`;
  });
  const b = bmi(state);
  if (b) tiles.push(`<div class="stat"><b>${b}</b><span>BMI · rough guide only</span></div>`);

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
      <button class="icon-btn" data-act="del-metric" data-date="${x.date}" aria-label="Delete entry">×</button>
    </div>`).join('');

  const why = BODY_METRICS.map(m => `<li><strong>${m.name}</strong> — <span class="sub">${m.why}</span></li>`).join('');

  return `
  <section class="row spread"><h2>Body metrics</h2><button class="btn" data-act="log-body">+ Log measurements</button></section>
  ${tiles.length ? `<section class="grid2">${tiles.join('')}</section>` : ''}
  ${charts ? `<div class="grid-charts">${charts}</div>` : ''}
  ${log ? `<section class="card"><h3>Log</h3>${log}</section>` : ''}
  <details class="card" ${tracked.length ? '' : 'open'}>
    <summary><h3><span class="chev">▸</span> What to track and why</h3></summary>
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
  <section class="card stack">
    <div class="row">${avatar(p, 'lg')}<div><h2>${esc(p.name)}</h2><small>Member since ${new Date(state.createdAt).toLocaleDateString()}</small></div></div>
    <label class="field"><span>Name</span><input type="text" maxlength="30" data-setting="name" value="${esc(p.name)}"></label>
    <div class="field"><span>Colour</span><div class="chips">${colorChips('color-setting', p.color)}</div></div>
    <div class="field"><span>PIN ${p.pin ? '<span class="pill good">🔒 set</span>' : '<span class="pill">none</span>'}</span>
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
    <div class="field"><span>Theme</span><div class="chips">${['dark', 'light'].map(v => `<label class="chip"><input type="radio" name="theme-setting" value="${v}" data-setting="theme" ${themeOf(p) === v ? 'checked' : ''}><span>${v === 'dark' ? 'Dark' : 'Light'}</span></label>`).join('')}</div></div>
    <div class="field"><span>Accent colour</span><div class="chips">${Object.keys(ACCENTS).map(v => `<label class="chip swatch" title="${v}"><input type="radio" name="accent-setting" value="${v}" data-setting="accent" ${(p.accent || 'blue') === v ? 'checked' : ''}><span style="background:${ACCENTS[v]}"><span class="sr">${v}</span></span></label>`).join('')}</div></div>
  </section>
  <section class="card stack">
    <h2>Body</h2>
    <div class="field"><span>Units</span><div class="chips">${units}</div></div>
    <label class="field"><span>Height (${lenUnit})</span><input type="number" step="0.5" min="0" inputmode="decimal" data-setting="height" value="${p.height ? toDisplay(p.height, { kind: 'length' }, p.units) : ''}" style="max-width:160px"><small>Used for BMI on the Body tab.</small></label>
  </section>
  <section class="card stack"><h2>Training setup</h2>
    <p class="sub">Sessions filter and swap exercises to match. Your levels are kept when you switch — e.g. train at home on weekdays, then switch to Gym for a park session.</p>
    ${setupCards('setup-setting', p.setup)}
    <details ${p.setup === 'custom' ? 'open' : ''}><summary class="btn link" style="padding-left:0">${p.setup === 'custom' ? 'Custom equipment' : 'Customise equipment'} ▸</summary>${equip}</details>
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
    <button class="btn ghost" data-act="export" style="justify-self:start">⬇ Export my data</button>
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
    .concat(ranked.map(v => `<option value="${esc(v.name)}" ${p.voiceName === v.name ? 'selected' : ''}>${Voice.isNatural(v) ? '★ ' : ''}${esc(v.name)} (${v.lang})</option>`)).join('');
  const rates = [[0.9, 'Calm'], [1, 'Normal'], [1.1, 'Brisk']].map(([r, l]) =>
    `<label class="chip"><input type="radio" name="voice-rate" value="${r}" data-setting="voiceRate" ${(p.voiceRate || 1) === r ? 'checked' : ''}><span>${l}</span></label>`).join('');
  return `
    <div class="field" style="margin-top:10px"><span>Voice</span>
      <div class="row"><select data-setting="voiceName" style="flex:1;min-width:0">${opts}</select>
        <button class="btn ghost" data-act="test-voice">▶ Test</button></div>
      ${ranked.length ? '<small>★ = natural-sounding neural voice</small>' : ''}</div>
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
      document.querySelectorAll('#effort button').forEach(b => b.classList.toggle('ghost', b !== t));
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
  if (ev.key === 'Escape' && !$modal.hidden) closeModal();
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
  navigator.serviceWorker.register('sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => caches.open('zenith-offline-2'))
    .then(cache => {
      // This first page load happened before the worker was running, so cache what it fetched.
      const urls = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.startsWith(location.origin));
      ['./', ...urls].forEach(u => cache.add(u).catch(() => {}));
    })
    .catch(() => {});
}
