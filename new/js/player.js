/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */

/* Hands-free workout player.
   The active session is flattened into a queue of steps (warm-up intervals, sets, rests, cool-down stretches).
   Each step runs through phases:
     interval : prep 3s → work → [switch 5s → work]            (warm-up / cool-down, per-side stretches)
     hold set : prep 5s "get into position" → hold (auto-stops at target, or tap Stop) → [switch → hold] → log
     reps set : work (count reps, tap Done) → log
     rest     : countdown, auto-advances
   log = reps-in-reserve + joint check; auto-advances after 12 s so you never have to touch the screen. */

const PREP_HOLD_MS = 5000, PREP_INTERVAL_MS = 3000, SWITCH_MS = 5000, LOG_MS = 12000;

/* ---------- Audio / haptic / voice cues ---------- */
const Cue = {
  ctx: null,
  init() {
    if (!this.ctx && window.AudioContext) this.ctx = new AudioContext();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(freq, dur, delay = 0, vol = 0.25) {
    if (!state?.profile.sound || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur);
  },
  buzz(p) { if (navigator.vibrate) navigator.vibrate(p); },
  tick() { this.tone(660, 0.09); this.buzz(40); },
  go() { this.tone(880, 0.3); this.buzz(160); },
  done() { this.tone(660, 0.14); this.tone(990, 0.28, 0.16); this.buzz([120, 60, 220]); },
  say(text, force) {
    if ((!state?.profile.voice && !force) || !window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = Voice.pick();
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = state?.profile.voiceRate || 1;
    u.pitch = 1;
    speechSynthesis.speak(u);
  },
};

/* ---------- Voice selection ----------
   Browsers expose very different voices. The old built-in Windows voices (David, Zira, Mark) sound robotic;
   neural "Natural"/"Online" voices (Edge), Google voices (Chrome) and Apple's enhanced voices sound human.
   Rank what's available and pick the best English voice unless the person chose one in Settings. */
const Voice = {
  list: [],
  load() { this.list = window.speechSynthesis ? speechSynthesis.getVoices() : []; },
  score(v) {
    const n = v.name;
    let s = 0;
    if (/natural|neural/i.test(n)) s += 100;
    if (/premium|enhanced/i.test(n)) s += 70;
    if (/online/i.test(n)) s += 40;
    if (/google/i.test(n)) s += 50;
    if (/(aria|jenny|guy|ava|andrew|emma|brian|sonia|ryan|libby|natasha|william|samantha|daniel|karen|moira|serena)/i.test(n)) s += 15;
    if (/(david|zira|mark|hazel|george|susan)\b/i.test(n) && !/natural|online/i.test(n)) s -= 30; // legacy SAPI voices
    if (/compact|espeak/i.test(n)) s -= 60;
    const lang = (navigator.language || 'en-US').toLowerCase();
    if (v.lang.toLowerCase() === lang) s += 12;
    else if (v.lang.toLowerCase().startsWith(lang.slice(0, 2))) s += 6;
    if (!/^en/i.test(v.lang)) s -= 200;
    return s;
  },
  ranked() { return this.list.slice().sort((a, b) => this.score(b) - this.score(a)); },
  isNatural(v) { return !!v && this.score(v) >= 60; },
  best() { return this.ranked()[0] || null; },
  pick() {
    const name = state?.profile.voiceName;
    return (name && this.list.find(v => v.name === name)) || this.best();
  },
};
if (window.speechSynthesis) {
  Voice.load();
  // Voices can arrive before app.js (which declares state) has run.
  speechSynthesis.onvoiceschanged = () => {
    Voice.load();
    if (typeof state !== 'undefined' && state && route() === 'settings') render();
  };
}

const PRAISE = ['Nice work.', 'Good set.', 'Well done.', 'That’s it.', 'Strong.', 'Great job.'];
const praise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];

/* ---------- Queue ---------- */
function buildQueue(a) {
  const q = [];
  a.warmup.forEach((d, k) => q.push({ kind: 'interval', section: 'Warm-up', name: d.name, cue: d.cue, secs: d.secs, perSide: false, ref: ['warmDone', k] }));

  a.entries.forEach((e, i) => {
    if (e.block !== 'main') return;
    e.sets.forEach((_, j) => {
      q.push({ kind: 'set', section: 'Main', i, j });
      q.push({ kind: 'rest', secs: restFor(EX[e.ex]) });
    });
  });

  const groups = [...new Set(a.entries.filter(e => e.block === 'superset').map(e => e.group))];
  for (const g of groups) {
    const members = a.entries.map((e, i) => ({ e, i })).filter(x => x.e.block === 'superset' && x.e.group === g);
    const rounds = Math.max(...members.map(m => m.e.sets.length));
    for (let j = 0; j < rounds; j++) {
      members.forEach((m, k) => {
        if (j >= m.e.sets.length) return;
        q.push({ kind: 'set', section: `Superset ${g}`, i: m.i, j });
        const transition = k < members.length - 1;
        q.push({ kind: 'rest', secs: transition ? 15 : 60, transition });
      });
    }
  }
  while (q.length && q[q.length - 1].kind === 'rest') q.pop();

  a.cooldown.forEach((c, k) => q.push({ kind: 'interval', section: 'Cool-down', name: c.name, cue: c.cue, secs: c.secs, perSide: !!c.perSide, ref: ['coolDone', k] }));
  return q;
}

function stepLabel(step) {
  if (!step) return 'Finish';
  if (step.kind === 'interval') return step.name;
  if (step.kind === 'set') return EX[state.active.entries[step.i].ex].name;
  return 'Rest';
}

function phasesFor(step) {
  if (step.kind === 'rest') return [{ name: 'rest', dur: step.secs * 1000 }];
  if (step.kind === 'interval') {
    const p = [{ name: 'prep', dur: PREP_INTERVAL_MS }, { name: 'work', dur: step.secs * 1000 }];
    if (step.perSide) p.push({ name: 'switch', dur: SWITCH_MS }, { name: 'work', dur: step.secs * 1000, side: 1 });
    return p;
  }
  const e = state.active.entries[step.i];
  const ex = EX[e.ex];
  if (ex.type === 'hold') {
    const p = [{ name: 'prep', dur: PREP_HOLD_MS }, { name: 'hold', dur: e.target * 1000 }];
    if (ex.target.perSide) p.push({ name: 'switch', dur: SWITCH_MS }, { name: 'hold', dur: e.target * 1000, side: 1 });
    p.push({ name: 'log', dur: LOG_MS });
    return p;
  }
  return [{ name: 'work', dur: null }, { name: 'log', dur: LOG_MS }];
}

/* ---------- State machine ---------- */
const Player = {
  open: false, q: [], idx: 0, phases: [], p: 0, start: 0, paused: false, pausedElapsed: 0,
  holdVals: [], reps: 0, rir: null, pain: [], lastSec: null, iv: null, wake: null, logTimer: null,

  launch(startIdx) {
    Cue.init();
    this.q = buildQueue(state.active);
    this.idx = Math.min(startIdx ?? state.active.playerIdx ?? 0, Math.max(0, this.q.length - 1));
    this.open = true;
    const el = document.getElementById('player');
    el.hidden = false;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Hands-free workout');
    this.returnFocus = document.activeElement;
    document.body.classList.add('player-open');
    stopRest();
    this.requestWake();
    clearInterval(this.iv);
    this.iv = setInterval(() => this.tick(), 200);
    this.startStep();
  },

  close() {
    this.open = false;
    clearInterval(this.iv);
    clearTimeout(this.logTimer);
    if (window.speechSynthesis) speechSynthesis.cancel();
    document.getElementById('player').hidden = true;
    document.body.classList.remove('player-open');
    this.wake?.release?.(); this.wake = null;
    render();
    const back = document.querySelector('[data-act="guided"], [data-act="start-guided"]');
    (this.returnFocus?.isConnected ? this.returnFocus : back)?.focus({ preventScroll: true });
  },

  /* Keyboard shortcuts for a kiosk keyboard or a laptop: Space pauses, arrows step, + and − count reps,
     Enter presses the main button, 0 to 4 log reps in reserve, Esc leaves the player. */
  key(ev) {
    if (!this.open || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
    const ph = this.phase;
    const press = act => { const b = document.querySelector(`#player [data-act="${act}"]`); if (b) { ev.preventDefault(); b.click(); } };
    switch (ev.key) {
      case ' ': if (ev.target.tagName !== 'BUTTON') press('pl-pause'); break;
      case 'ArrowRight': press('pl-skip'); break;
      case 'ArrowLeft': press('pl-back'); break;
      case '+': case '=': press('pl-plus'); break;
      case '-': case '_': press('pl-minus'); break;
      case 'Escape': press('pl-exit'); break;
      case 'Enter':
        if (ev.target.tagName === 'BUTTON') return;
        press(['pl-done', 'pl-stop', 'pl-next', 'pl-finish'].find(a => document.querySelector(`#player [data-act="${a}"]`)) || '');
        break;
      default:
        if (ph && ph.name === 'log' && /^[0-4]$/.test(ev.key)) {
          const b = document.querySelector(`#player [data-act="pl-rir"][data-v="${ev.key}"]`);
          if (b) { ev.preventDefault(); b.click(); }
        }
    }
  },

  async requestWake() {
    try { if (navigator.wakeLock) this.wake = await navigator.wakeLock.request('screen'); } catch (e) { /* not available */ }
  },

  get step() { return this.q[this.idx]; },
  get phase() { return this.phases[this.p]; },

  startStep() {
    clearTimeout(this.logTimer);
    if (this.idx >= this.q.length) { this.phases = []; this.renderDone(); return; }
    state.active.playerIdx = this.idx;
    persist();
    const step = this.step;
    this.phases = phasesFor(step);
    this.p = 0;
    this.holdVals = [];
    this.rir = null;
    if (step.kind === 'set') {
      const e = state.active.entries[step.i];
      this.reps = e.target;
      this.pain = [...e.pain];
    }
    this.enterPhase();
  },

  enterPhase() {
    this.start = Date.now();
    this.paused = false;
    this.lastSec = null;
    if (this.phase.name === 'log') this.armLogTimer(LOG_MS);
    this.announce();
    this.render();
  },

  nextPhase() {
    this.p++;
    if (this.p >= this.phases.length) { this.completeStep(); this.idx++; this.startStep(); return; }
    this.enterPhase();
  },

  completeStep() {
    const step = this.step;
    if (step.kind === 'interval') {
      const [key, k] = step.ref;
      if (!state.active[key].includes(k)) state.active[key].push(k);
    } else if (step.kind === 'set') {
      const e = state.active.entries[step.i];
      const ex = EX[e.ex];
      const value = ex.type === 'hold' ? Math.min(...this.holdVals) : this.reps;
      e.sets[step.j] = { value: Math.max(0, value), done: value > 0, rir: this.rir };
      e.pain = [...this.pain];
    }
    persist();
  },

  elapsed() { return this.paused ? this.pausedElapsed : Date.now() - this.start; },

  tick() {
    if (!this.open || this.paused || !this.phase || this.phase.dur === null) return;
    const ph = this.phase;
    if (ph.name === 'log') { this.updateClock(); return; } // advanced by armLogTimer, not the clock
    const el = this.elapsed();
    const left = ph.dur - el;
    const sec = Math.ceil(left / 1000);
    if (sec !== this.lastSec) {
      this.lastSec = sec;
      if (['prep', 'switch', 'rest', 'work'].includes(ph.name) && sec <= 3 && sec > 0) Cue.tick();
      this.midCue(sec);
    }
    this.updateClock();
    if (left <= 0) this.timeout();
  },

  timeout() {
    const ph = this.phase.name;
    if (ph === 'hold') { this.holdVals.push(Math.round(this.phase.dur / 1000)); Cue.done(); }
    else if (ph === 'prep' || ph === 'switch' || ph === 'rest') Cue.go();
    else if (ph === 'work') Cue.done();
    this.nextPhase();
  },

  armLogTimer(ms) {
    clearTimeout(this.logTimer);
    this.logDeadline = Date.now() + ms;
    this.logTimer = setTimeout(() => { if (this.open && this.phase?.name === 'log') this.nextPhase(); }, ms);
  },

  /* Short, conversational lines read more naturally than long robotic sentences. */
  announce() {
    const step = this.step, ph = this.phase;
    const spoken = s => s.replace(/—/g, ',').replace(/\s*\(.*?\)/g, '');
    if (step.kind === 'rest') {
      const next = spoken(stepLabel(this.q[this.idx + 1]));
      Cue.say(step.transition ? `Straight into ${next}.` : `${praise()} Rest ${step.secs} seconds. Up next, ${next}.`);
      return;
    }
    if (ph.name === 'switch') { Cue.say('Switch sides.'); return; }
    if (step.kind === 'interval') {
      if (ph.name === 'prep') Cue.say(`${spoken(step.name)}, ${step.secs} seconds${step.perSide ? ' each side' : ''}.`);
      return;
    }
    const e = state.active.entries[step.i], ex = EX[e.ex];
    const set = e.sets.length > 1 ? `, set ${step.j + 1} of ${e.sets.length}` : '';
    const side = ex.target.perSide ? ' each side' : '';
    if (ph.name === 'prep') Cue.say(`${ex.name}${set}. Get into position, ${e.target} second hold${side}.`);
    else if (ph.name === 'hold' && !ph.side) Cue.say('Go.');
    else if (ph.name === 'work') Cue.say(`${ex.name}${set}. Aim for ${e.target}${side}.`);
  },

  /* Spoken mid-phase cues: halfway through longer holds, 10 seconds left on longer rests. */
  midCue(sec) {
    const ph = this.phase;
    if (ph.name === 'hold' && ph.dur >= 20000 && sec === Math.ceil(ph.dur / 2000)) Cue.say('Halfway.');
    if (ph.name === 'rest' && ph.dur >= 30000 && sec === 10) Cue.say('Ten seconds.');
  },

  /* ---------- user actions ---------- */
  handle(act, el) {
    switch (act) {
      case 'pl-exit': this.close(); break;
      case 'pl-pause':
        if (this.paused) { this.start = Date.now() - this.pausedElapsed; this.paused = false; if (this.phase.name === 'log') this.armLogTimer(LOG_MS); }
        else { this.pausedElapsed = Date.now() - this.start; this.paused = true; clearTimeout(this.logTimer); }
        this.render();
        break;
      case 'pl-skip': clearTimeout(this.logTimer); this.idx++; this.startStep(); break;
      case 'pl-back': clearTimeout(this.logTimer); this.idx = Math.max(0, this.idx - 1); this.startStep(); break;
      case 'pl-stop':
        if (this.phase.name === 'hold') { this.holdVals.push(Math.floor(this.elapsed() / 1000)); Cue.done(); this.nextPhase(); }
        break;
      case 'pl-minus': this.reps = Math.max(0, this.reps - 1); this.updateReps(); break;
      case 'pl-plus': this.reps += 1; this.updateReps(); break;
      case 'pl-done': Cue.go(); this.nextPhase(); break;
      case 'pl-rir':
        this.rir = +el.dataset.v;
        document.querySelectorAll('[data-act="pl-rir"]').forEach(b => b.classList.toggle('on', b === el));
        this.armLogTimer(1500);
        break;
      case 'pl-pain': {
        const j = el.dataset.j;
        this.pain = this.pain.includes(j) ? this.pain.filter(x => x !== j) : [...this.pain, j];
        el.classList.toggle('on');
        this.armLogTimer(LOG_MS);
        break;
      }
      case 'pl-next': clearTimeout(this.logTimer); this.nextPhase(); break;
      case 'pl-add15': this.phases[this.p].dur += 15000; this.updateClock(); break;
      case 'pl-finish': this.close(); finishWorkout(true); break;
    }
  },

  /* ---------- rendering ---------- */
  render() {
    const step = this.step, ph = this.phase;
    const el = document.getElementById('player');
    const total = this.q.length;
    const head = `<div class="pl-top"><span class="pl-section">${step.kind === 'rest' ? 'Rest' : esc(step.section)} · step ${this.idx + 1} of ${total}</span>
      <button class="pl-x" data-act="pl-exit" aria-label="Exit player">${icon('close')}</button></div>
      <div class="pl-progress" role="progressbar" aria-label="Workout progress" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${this.idx}"><span style="width:${(this.idx / total) * 100}%"></span></div>`;
    let body = '';

    if (step.kind === 'rest') {
      const nx = this.q[this.idx + 1];
      const nxId = !nx ? null : nx.kind === 'set' ? state.active.entries[nx.i].ex : nx.kind === 'interval' ? drillAnimId(nx.name) : null;
      body = `<div class="pl-eyebrow">${step.transition ? 'Switch exercise' : 'Rest'}</div>
        ${this.ring()}
        <div class="pl-next">${nxId ? animHTML(nxId) : ''}<div style="text-align:left"><small class="muted">Up next</small><br><strong>${esc(stepLabel(nx))}</strong></div></div>
        <div class="row" style="justify-content:center"><button class="btn ghost" data-act="pl-add15" aria-label="Add 15 seconds">+15s</button><button class="btn" data-act="pl-skip">Skip rest</button></div>`;
    } else if (step.kind === 'interval') {
      const dId = drillAnimId(step.name);
      body = `<div class="pl-eyebrow">${ph.name === 'prep' ? 'Get ready' : ph.name === 'switch' ? 'Switch sides' : step.perSide ? (ph.side ? 'Second side' : 'First side') : 'Go'}</div>
        <h1 class="pl-name">${esc(step.name)}</h1>
        <p class="pl-sub">${esc(step.cue || '')}</p>
        ${dId ? `<div class="pl-anim">${animHTML(dId, 'essential', step.name, ph.name === 'work' && ENTRY[dId] ? 'hold' : '')}</div>` : ''}
        ${this.ring(false, !!dId)}`;
    } else {
      const e = state.active.entries[step.i], ex = EX[e.ex];
      const setInfo = `Set ${step.j + 1} of ${e.sets.length}`;
      const name = `<h1 class="pl-name">${esc(ex.name)}</h1>`;
      const fig = ANIM[ex.id] ? `<div class="pl-anim">${animHTML(ex.id, 'essential', ex.name, ph.name === 'hold' ? 'hold' : '')}</div>` : '';
      if (ph.name === 'prep' || ph.name === 'switch') {
        body = `<div class="pl-eyebrow">${ph.name === 'prep' ? 'Get into position' : 'Switch sides'}</div>${name}
          <p class="pl-sub">${setInfo} · hold ${e.target}s${ex.target.perSide ? ' per side' : ''}</p>
          ${fig}${this.ring(false, !!fig)}`;
      } else if (ph.name === 'hold') {
        body = `<div class="pl-eyebrow">Hold${ex.target.perSide ? (ph.side ? ' · second side' : ' · first side') : ''}</div>${name}
          <p class="pl-sub">${setInfo} · target ${e.target}s</p>
          ${fig}${this.ring(true, !!fig)}
          <button class="btn lg block pl-big" data-act="pl-stop">I'm down: stop</button>`;
      } else if (ph.name === 'work') {
        body = `<div class="pl-eyebrow">${setInfo}${e.block === 'superset' ? ' · ' + esc(step.section) : ''}</div>${name}
          <p class="pl-sub">Target ${e.target} reps${ex.target.perSide ? ' per side' : ''}</p>
          ${fig || `<ul class="pl-cues">${ex.cues.slice(0, 2).map(c => `<li>${esc(c)}</li>`).join('')}</ul>`}
          <div class="pl-counter"><button data-act="pl-minus" aria-label="One rep less">${icon('minus')}</button><div id="pl-reps" aria-live="polite" aria-label="Reps">${this.reps}</div><button data-act="pl-plus" aria-label="One rep more">${icon('plus')}</button></div>
          <button class="btn lg block pl-big" data-act="pl-done">Done</button>`;
      } else if (ph.name === 'log') {
        const result = ex.type === 'hold' ? `${Math.min(...this.holdVals)}s` : `${this.reps} reps`;
        body = `<div class="pl-eyebrow">${setInfo} · ${result}</div>${name}
          <p class="pl-sub" style="margin-top:14px">${ex.type === 'hold'
            ? '<strong>How much was left in the tank?</strong> 0 = couldn’t hold a second longer · 4+ = plenty left'
            : '<strong>Reps in reserve?</strong> How many more clean reps could you have done?'}</p>
          <div class="pl-rir" role="group" aria-label="Reps in reserve">${RIR_OPTIONS.map(o => `<button data-act="pl-rir" data-v="${o.v}" class="${this.rir === o.v ? 'on' : ''}" aria-pressed="${this.rir === o.v}">${o.label}${o.sub ? `<small>${o.sub}</small>` : ''}</button>`).join('')}</div>
          <p class="pl-sub" style="margin-top:14px">Any joint discomfort?</p>
          <div class="chips" style="justify-content:center">${ex.joint_stress.map(j => `<button class="pain-chip ${this.pain.includes(j) ? 'on' : ''}" data-act="pl-pain" data-j="${j}" aria-pressed="${this.pain.includes(j)}">${JOINTS[j]}</button>`).join('')}</div>
          <button class="btn lg block pl-big" data-act="pl-next">Next <span id="pl-auto" class="muted"></span></button>`;
      }
    }

    const ctrl = `<div><div class="pl-controls">
      <button data-act="pl-back" aria-label="Previous step">${icon('prev')}</button>
      <button class="pl-main-btn" data-act="pl-pause" aria-label="${this.paused ? 'Resume' : 'Pause'}">${icon(this.paused ? 'play' : 'pause')}</button>
      <button data-act="pl-skip" aria-label="Skip step">${icon('next')}</button></div>
      <p class="pl-keys">Keys: <kbd>Space</kbd> pause · <kbd>←</kbd> <kbd>→</kbd> step · <kbd>+</kbd> <kbd>−</kbd> reps · <kbd>Enter</kbd> main button · <kbd>0</kbd>–<kbd>4</kbd> reps left · <kbd>Esc</kbd> exit</p></div>`;
    const cat = step.kind === 'set' ? EX[state.active.entries[step.i].ex].movement_pattern : step.kind === 'interval' ? 'mobility' : null;
    const focused = el.contains(document.activeElement) ? document.activeElement.dataset.act : null;
    el.className = `player ${cat ? 's-' + PATTERN_STRIPE[cat] : 's-silver'}`;
    el.innerHTML = `${head}<div class="pl-main">${this.paused ? '<div class="pill warn" style="justify-self:center" role="status">Paused</div>' : ''}${body}</div>${ctrl}`;
    // Keep focus where it was; otherwise on the player itself, so Space and Enter work as shortcuts.
    el.tabIndex = -1;
    const again = (focused && el.querySelector(`[data-act="${focused}"]`)) || el;
    if (document.activeElement !== again) again.focus({ preventScroll: true });
    bindAnims(el);
    this.updateClock();
  },

  ring(countUp, small) {
    const C = 2 * Math.PI * 88;
    return `<div class="pl-ring ${countUp ? 'up' : ''} ${small ? 'sm' : ''}"><svg viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="88" class="pl-ring-bg"/>
      <circle cx="100" cy="100" r="88" class="pl-ring-fg" id="pl-arc" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>
      <div class="pl-clock" id="pl-clock"></div></div>`;
  },

  updateClock() {
    const ph = this.phase;
    if (!ph) return;
    if (ph.name === 'log') {
      const s = document.getElementById('pl-auto');
      if (s) s.textContent = this.paused ? '' : `(auto in ${Math.max(0, Math.ceil((this.logDeadline - Date.now()) / 1000))}s)`;
      return;
    }
    const clock = document.getElementById('pl-clock'), arc = document.getElementById('pl-arc');
    if (!clock || ph.dur === null) return;
    const el = Math.min(this.elapsed(), ph.dur);
    const C = 2 * Math.PI * 88;
    const frac = ph.dur ? el / ph.dur : 0;
    if (ph.name === 'hold') {
      clock.textContent = Math.floor(el / 1000);
      arc.style.strokeDashoffset = C * (1 - frac);
    } else {
      const left = Math.max(0, Math.ceil((ph.dur - el) / 1000));
      clock.textContent = left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : left;
      arc.style.strokeDashoffset = C * frac;
    }
  },

  updateReps() {
    const r = document.getElementById('pl-reps');
    if (r) r.textContent = this.reps;
  },

  renderDone() {
    Cue.done();
    Cue.say('That’s the session done. One step closer to the zenith.');
    const a = state.active;
    const sets = a.entries.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
    document.getElementById('player').innerHTML = `
      <div class="pl-top"><span class="pl-section">Complete</span><button class="pl-x" data-act="pl-exit" aria-label="Exit player">${icon('close')}</button></div>
      <div class="pl-main">
        <div class="celebrate"><span class="tile xl s-lime">${picto('cheer')}</span></div>
        <h1 class="pl-name">Session complete</h1>
        <p class="pl-sub">${sets} sets logged: one step closer to the zenith. Save it to update your targets and progressions.</p>
        <button class="btn lg block pl-big" data-act="pl-finish">Finish & save</button>
        <button class="btn ghost block" data-act="pl-exit">Review sets first</button>
      </div>`;
  },
};

document.addEventListener('keydown', ev => Player.key(ev));

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Player.open) Player.requestWake();
});
