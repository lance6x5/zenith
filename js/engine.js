/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */

/* Training engine: storage, placement, session generation, RIR-based progression. No DOM code here. */

/* ---------- Storage: a registry of people; each person's state under its own key ---------- */
const LEGACY_KEY = 'cali2y.v1';
const REG_KEY = 'cali2y.registry.v1';
const PROFILE_PREFIX = 'cali2y.p.';
const DAY = 86400000;

function readJSON(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function loadRegistry() {
  let reg = readJSON(REG_KEY);
  if (!reg) {
    reg = { ids: [], settings: { autoLogoutMin: 5 } };
    const legacy = readJSON(LEGACY_KEY); // single-user data from the first version
    if (legacy) {
      const id = newId();
      legacy.profile.name = legacy.profile.name || 'Me';
      saveProfileState(id, upgradeState(legacy, 0));
      reg.ids.push(id);
      localStorage.removeItem(LEGACY_KEY);
    }
    saveRegistry(reg);
  }
  return reg;
}

function saveRegistry(reg) { localStorage.setItem(REG_KEY, JSON.stringify(reg)); }
function loadProfileState(id) { const s = readJSON(PROFILE_PREFIX + id); return s ? upgradeState(s) : null; }
function saveProfileState(id, state) { localStorage.setItem(PROFILE_PREFIX + id, JSON.stringify(state)); }
function deleteProfileState(id) { localStorage.removeItem(PROFILE_PREFIX + id); }

/* Fill in fields added after a state was first created (v1 → v3). */
function upgradeState(s, colorIdx) {
  const p = s.profile;
  s.metrics = s.metrics || [];
  s.maxLevels = s.maxLevels || { ...s.levels };
  p.units = p.units || 'metric';
  p.pin = p.pin || '';
  p.height = p.height ?? null;
  p.limited = p.limited || [];
  if (p.voice === undefined) p.voice = true;
  if (!p.color) p.color = AVATAR_COLORS[(colorIdx ?? 0) % AVATAR_COLORS.length];

  const eq = p.equipment || {};
  if ('bar' in eq || 'dip' in eq) {
    p.equipment = { pullup_bar: !!eq.bar, dip_bars: !!eq.dip, rings: !!eq.rings, bands: false, parallettes: false };
  }
  for (const t of TRACK_ORDER) if (s.levels[t] === undefined) s.levels[t] = 0;
  if (!p.setup) p.setup = setupFor(p.equipment);
  s.ex = s.ex || {};
  s.started = s.started || {};
  s.jointLog = s.jointLog || [];
  s.ease = s.ease || {};
  s.checkins = s.checkins || {}; // optional daily check-ins, keyed by date (energy, sore)

  if ((s.version || 1) < 3) {
    s.history.forEach(h => {
      h.kind = h.kind || 'strength';
      h.entries.forEach(e => {
        if (e.type === 'time') e.type = 'hold';
        if (!e.ex && e.ladder) {
          e.track = e.ladder; e.level = e.step;
          e.ex = exAt(e.ladder, e.step)?.id;
        }
        if (e.track) s.started[e.track] = true;
      });
    });
    if (s.active && !s.active.v3) s.active = null; // in-progress workout from the old format can't be resumed
    s.version = 3;
  }
  return s;
}

/* ---------- Program lookups ---------- */

function phaseForWeek(week) {
  return PHASES.find(p => week >= p.start && week <= p.end) || PHASES[PHASES.length - 1];
}

function isDeloadWeek(week) {
  return week <= TOTAL_WEEKS && phaseForWeek(week).end === week;
}

function phaseUnlockOf(track) {
  if (track === 'core' || track === 'home_pull' || MOBILITY_TRACKS.includes(track)) return 1;
  const p = PHASES.find(ph => ph.templates.some(t => t.slots.includes(track)));
  return p ? p.id : null;
}

function isTrackScheduled(track, week) {
  if (track === 'core' || MOBILITY_TRACKS.includes(track)) return true;
  return phaseForWeek(week).templates.some(t => t.slots.includes(track));
}

function currentTemplate(state) {
  const phase = phaseForWeek(state.progress.week);
  return phase.templates[state.progress.rotation % phase.templates.length];
}

/* ---------- Graph helpers ---------- */

const hasEquipment = (state, ex) => ex.required_equipment.every(q => q === 'none' || state.profile.equipment[q]);
const equipNames = ex => ex.required_equipment.filter(q => q !== 'none').map(q => EQUIPMENT[q].name.toLowerCase()).join(' + ');
const currentEx = (state, track) => exAt(track, state.levels[track] || 0);

function isMastered(state, id) {
  const e = EX[id];
  return e.track ? (state.levels[e.track] || 0) > e.level : false;
}

function unmetPrereqs(state, id) {
  const e = EX[id];
  return e.prerequisite_ids.filter(p => EX[p].track !== e.track && !isMastered(state, p));
}

/* You can train a track once you've started it, or once its current node's cross-track prerequisites are met. */
function trackAccessible(state, track) {
  return !!state.started[track] || unmetPrereqs(state, currentEx(state, track).id).length === 0;
}

function nextIndex(state, track, idx) {
  const ids = TRACK_EX[track];
  for (let i = idx + 1; i < ids.length; i++) if (hasEquipment(state, EX[ids[i]])) return i;
  return null;
}

function prevIndex(state, track, idx) {
  const ids = TRACK_EX[track];
  for (let i = idx - 1; i >= 0; i--) if (hasEquipment(state, EX[ids[i]])) return i;
  return null;
}

const trackUsable = (state, track) => TRACK_EX[track].some(id => hasEquipment(state, EX[id]));

/* Which preset matches this equipment, or 'custom'. */
function setupFor(equipment) {
  return Object.keys(SETUPS).find(k => Object.entries(SETUPS[k].equipment).every(([q, v]) => !!equipment[q] === v)) || 'custom';
}

/* Ordinary household items today's session needs (shown for home setups). */
function householdItems(entries) {
  const items = new Set();
  for (const e of entries) for (const [re, item] of HOUSEHOLD) if (re.test(e.ex)) items.add(item);
  return [...items];
}

function trackMax(state, track) {
  state.maxLevels[track] = Math.max(state.maxLevels[track] || 0, state.levels[track] || 0);
}

/* Per-exercise progression state. */
function stat(state, id) {
  if (!state.ex[id]) state.ex[id] = { target: EX[id].target.min, atMax: 0, misses: 0, sessions: 0 };
  return state.ex[id];
}

function lastPerformance(state, exId) {
  for (let i = state.history.length - 1; i >= 0; i--) {
    const e = state.history[i].entries.find(x => x.ex === exId);
    if (e && e.values.length) return { values: e.values, rir: e.rir || [], date: state.history[i].date };
  }
  return null;
}

function bestPerformance(state, exId) {
  let best = 0;
  for (const h of state.history) for (const e of h.entries) if (e.ex === exId) best = Math.max(best, ...e.values, 0);
  return best;
}

/* ---------- Placement: walk each track until a node isn't proven by the test ---------- */

function placeLevels(test, equipment) {
  const state = { profile: { equipment } };
  const levels = {};
  for (const track of TRACK_ORDER) {
    const ids = TRACK_EX[track];
    let lvl = 0;
    while (lvl < ids.length) {
      const ex = EX[ids[lvl]];
      if (!hasEquipment(state, ex)) { lvl++; continue; }
      const proven = ex.placement.some(c => (test[c.m] ?? 0) >= c.min);
      if (!proven) break;
      lvl++;
    }
    // never place past the last available node
    while (lvl > 0 && (lvl >= ids.length || !hasEquipment(state, EX[ids[lvl]]))) lvl--;
    levels[track] = lvl;
  }
  return levels;
}

function limitedJoints(mobility) {
  return MOBILITY_CHECKS.filter(c => (mobility[c.id] ?? 2) === 0).map(c => c.joint);
}

function createState(profile, test, body, mobility) {
  const levels = placeLevels({ ...test, ...mobility }, profile.equipment);
  const now = new Date().toISOString();
  profile.limited = limitedJoints(mobility || {});
  return {
    version: 3,
    createdAt: now,
    profile,
    levels,
    maxLevels: { ...levels },
    progress: { week: 1, sessionInWeek: 0, rotation: 0 },
    history: [],
    benchmarks: [{ date: now, week: 1, values: test }],
    assessment: { date: now, mobility: mobility || {} },
    metrics: body && Object.keys(body).length ? [{ date: now, values: body }] : [],
    ex: {}, started: {}, jointLog: [], ease: {},
    active: null,
  };
}

/* ---------- Session generation ---------- */

function setsFor(phase, week, ex, deload) {
  let sets = ex.sets || (ex.track && TRACKS[ex.track].sets) || phase.sets;
  if (phase.rampWeeks && week - phase.start < phase.rampWeeks) sets = Math.max(2, sets - 1);
  if (deload) sets = Math.max(2, Math.ceil(sets * 0.6));
  return sets;
}

function restFor(ex) {
  return ex.track ? TRACKS[ex.track].rest : 60;
}

/* Resolve a track to the exercise to train today: gates, joint easing and equipment swaps. */
function resolveSlot(state, track, used, notes) {
  if (used.has(track)) return null;
  const T = TRACKS[track];
  const level = state.levels[track] || 0;
  let ex = exAt(track, level);

  // whole track needs equipment you don't have → substitute or skip (before checking locks)
  if (!trackUsable(state, track)) {
    const sub = (TRACK_SUBS[track] || []).find(s => !used.has(s) && trackUsable(state, s));
    notes.push(`${T.name} ${sub ? `→ ${TRACKS[sub].name.toLowerCase()}` : 'skipped'} (no ${equipNames(ex)}).`);
    return sub ? resolveSlot(state, sub, used, notes) : null;
  }

  if (!trackAccessible(state, track)) {
    const blocker = EX[unmetPrereqs(state, ex.id)[0]];
    notes.push(`${T.name} unlocks when you master ${blocker.name}.`);
    if (!used.has(blocker.track) && trackAccessible(state, blocker.track)) {
      notes.push(`Extra ${TRACKS[blocker.track].name.toLowerCase()} work instead.`);
      return resolveSlot(state, blocker.track, used, notes);
    }
    return null;
  }

  const ease = state.ease[track];
  if (ease && new Date(ease.until).getTime() > Date.now() && ease.sessions > 0) {
    const p = prevIndex(state, track, level);
    if (p !== null) {
      notes.push(`Eased ${T.name.toLowerCase()} back to ${exAt(track, p).name} after ${JOINTS[ease.joint].toLowerCase()} discomfort.`);
      ex = exAt(track, p);
    }
  }

  if (!hasEquipment(state, ex)) {
    const alt = ex.alternative_ids.map(id => EX[id]).find(a => hasEquipment(state, a));
    const p = prevIndex(state, track, ex.level);
    if (alt) {
      notes.push(`${ex.name} → ${alt.name} (needs ${equipNames(ex)}).`);
      ex = alt;
    } else if (p !== null) {
      notes.push(`${ex.name} → ${exAt(track, p).name} (needs ${equipNames(ex)}).`);
      ex = exAt(track, p);
    } else {
      const sub = TRACK_SUBS[track];
      notes.push(`${T.name} ${sub && !used.has(sub) ? `swapped for ${TRACKS[sub].name}` : 'skipped'} — needs a ${equipNames(ex)}.`);
      return sub ? resolveSlot(state, sub, used, notes) : null;
    }
  }
  used.add(track);
  return ex;
}

function pickMobilityTrack(template, rotation) {
  const s = template.slots;
  if (s.every(t => ['squat', 'hinge', 'lsit'].includes(t))) return Math.floor(rotation / 2) % 2 ? 'mob_squat' : 'mob_hip';
  if (s.some(t => ['handstand', 'vpush', 'planche', 'backlever'].includes(t))) return 'mob_shoulder';
  return MOBILITY_TRACKS[rotation % 3];
}

/* Weighted joint load for today: sets × exercise stress, boosted for limited or recently painful joints. */
function jointLoad(state, entries) {
  const load = {};
  for (const e of entries) for (const j of EX[e.ex].joint_stress) load[j] = (load[j] || 0) + e.sets;
  for (const j of state.profile.limited) load[j] = (load[j] || 0) + 4;
  for (const j of recentPainJoints(state, 4)) load[j] = (load[j] || 0) + 6;
  return load;
}

function rankJoints(load) {
  return Object.entries(load).sort((a, b) => b[1] - a[1]).map(([j]) => j);
}

/* ~5 minute warm-up: pulse raiser, then joint drills round-robin in order of today's load. */
function buildWarmup(state, load) {
  const drills = [WARMUP_GENERAL];
  let total = WARMUP_GENERAL.secs;
  const pools = rankJoints(load).map(j => WARMUP_DRILLS.filter(d => d.joint === j && (!d.equipment || state.profile.equipment[d.equipment])));
  for (let round = 0; total < 300; round++) {
    let added = false;
    for (const pool of pools) {
      const d = pool[round];
      if (d && total + d.secs <= 320) { drills.push(d); total += d.secs; added = true; }
      if (total >= 300) break;
    }
    if (!added) break;
  }
  return drills;
}

/* ~4–5 minute cool-down targeting the most-loaded joints. */
function buildCooldown(load, maxSecs = 300) {
  const scored = COOLDOWN_STRETCHES.map(s => ({ s, score: s.targets.reduce((a, j) => a + (load[j] || 0), 0) }))
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score);
  const out = [];
  let total = 0;
  for (const { s } of scored) {
    const t = s.secs * (s.perSide ? 2 : 1);
    if (total + t > maxSecs) continue;
    out.push(s); total += t;
  }
  return out.length ? out : [COOLDOWN_STRETCHES[0]];
}

function makeEntry(state, phase, week, ex, deload, block, group, setsOverride) {
  return { ex: ex.id, track: ex.track, level: ex.level, sets: setsOverride || setsFor(phase, week, ex, deload), block, group: group || null };
}

function planSession(state, kind = 'strength') {
  const week = state.progress.week;
  const phase = phaseForWeek(week);
  const deload = kind === 'strength' && isDeloadWeek(week);
  const notes = [], used = new Set(), entries = [];
  let template;

  if (kind === 'mobility') {
    template = { name: 'Mobility & recovery', slots: [] };
    const pairs = [['mob_shoulder', 'core'], ['mob_hip', 'mob_squat']];
    pairs.forEach((pair, k) => pair.forEach(track => {
      const ex = resolveSlot(state, track, used, notes);
      if (ex) entries.push(makeEntry(state, phase, week, ex, false, 'superset', 'AB'[k], 2));
    }));
  } else {
    template = currentTemplate(state);
    for (const track of template.slots) {
      const ex = resolveSlot(state, track, used, notes);
      if (ex) entries.push(makeEntry(state, phase, week, ex, deload, 'main'));
    }
    // integrated core stability + active mobility superset
    const ssSets = Math.max(2, setsFor(phase, week, EX[TRACK_EX.core[0]], deload) - 1);
    const core = resolveSlot(state, 'core', used, notes);
    const mob = resolveSlot(state, pickMobilityTrack(template, state.progress.rotation), used, notes);
    if (core) entries.push(makeEntry(state, phase, week, core, deload, 'superset', 'A', ssSets));
    if (mob) entries.push(makeEntry(state, phase, week, mob, deload, 'superset', 'A', ssSets));
  }

  const load = jointLoad(state, entries);
  return {
    kind, week, phase, template, entries, notes, deload,
    warmup: buildWarmup(state, load),
    cooldown: buildCooldown(load, kind === 'mobility' ? 420 : 300),
    focusJoints: rankJoints(load).slice(0, 3),
  };
}

function startSession(state, kind = 'strength') {
  const plan = planSession(state, kind);
  state.active = {
    v3: true,
    kind,
    startedAt: new Date(Date.now()).toISOString(),
    week: plan.week,
    phaseId: plan.phase.id,
    template: plan.template.name,
    deload: plan.deload,
    notes: plan.notes,
    focusJoints: plan.focusJoints,
    warmup: plan.warmup,
    warmDone: [],
    cooldown: plan.cooldown,
    coolDone: [],
    entries: plan.entries.map(e => ({
      ...e,
      target: stat(state, e.ex).target,
      sets: Array.from({ length: e.sets }, () => ({ value: null, done: false, rir: null })),
      pain: [],
    })),
    playerIdx: 0,
  };
  return state.active;
}

/* Change the level of an exercise mid-workout (too easy / too hard). */
function swapActiveLevel(state, entryIdx, newLevel) {
  const e = state.active.entries[entryIdx];
  const ex = exAt(e.track, newLevel);
  Object.assign(e, { ex: ex.id, level: newLevel, target: stat(state, ex.id).target });
  e.sets.forEach(s => { s.value = null; s.done = false; s.rir = null; });
  state.levels[e.track] = newLevel;
  trackMax(state, e.track);
}

/* ---------- RIR-based progression ----------
   Per set you log the result plus reps in reserve (RIR). After the session, per exercise:
   • Hit the target on every set → raise target: +1 rep (RIR 1–2) or +2 (RIR ≥3); holds +10% of max per step.
     RIR 0 → keep the target (you hit it, but only just).
   • At the top of the range on every set with RIR ≥1 → counts toward mastery. Two such sessions (or one with RIR ≥3)
     unlock the next progression, if its cross-track prerequisites are met.
   • Missing the target on half or more of the sets twice in a row → lower the target one step;
     already at the bottom of the range → suggest a regression.
   • Joint discomfort → that track is eased one level for 4 days, and repeated flags suggest a mobility day. */

function progressExercise(state, e, values, rirs, complete, res) {
  const ex = EX[e.ex];
  const st = stat(state, ex.id);
  st.sessions++;
  const known = rirs.filter(r => r !== null && r !== undefined);
  const avgRir = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 1;
  const hitTarget = complete && values.every(v => v >= e.target);
  const atMax = complete && values.every(v => v >= ex.target.max);
  const inc = ex.type === 'hold' ? Math.max(2, Math.round(ex.target.max * 0.1)) : 1;
  const isCurrent = ex.track && state.levels[ex.track] === ex.level;

  if (atMax && avgRir >= 1) st.atMax += avgRir >= 3 ? 2 : 1;
  else if (!atMax) st.atMax = 0;

  if (isCurrent && st.atMax >= 2) {
    const next = nextIndex(state, ex.track, ex.level);
    if (next === null) {
      res.mastered.push(ex.id);
    } else {
      const nx = exAt(ex.track, next);
      const need = unmetPrereqs(state, nx.id);
      if (need.length) {
        res.blocked.push({ ex: ex.id, next: nx.id, need });
      } else {
        state.levels[ex.track] = next;
        trackMax(state, ex.track);
        st.atMax = 0;
        res.levelUps.push({ track: ex.track, from: ex.id, to: nx.id });
        return;
      }
    }
  }

  if (hitTarget) {
    st.misses = 0;
    const bump = avgRir >= 3 ? inc * 2 : avgRir >= 1 ? inc : 0;
    const nt = Math.min(ex.target.max, st.target + bump);
    if (nt > st.target) { res.targetUps.push({ ex: ex.id, from: st.target, to: nt }); st.target = nt; }
  } else {
    const missed = values.filter(v => v < e.target).length + Math.max(0, e.sets.length - values.length);
    if (missed >= Math.ceil(e.sets.length / 2)) st.misses++;
    if (st.misses >= 2) {
      st.misses = 0;
      if (st.target > ex.target.min) {
        const nt = Math.max(ex.target.min, st.target - inc);
        res.targetDowns.push({ ex: ex.id, from: st.target, to: nt });
        st.target = nt;
      } else if (isCurrent) {
        const p = prevIndex(state, ex.track, ex.level);
        if (p !== null) res.regress.push({ track: ex.track, from: ex.id, to: exAt(ex.track, p).id, level: p });
      }
    }
  }
}

function recentPainJoints(state, days) {
  const since = Date.now() - days * DAY;
  return [...new Set(state.jointLog.filter(j => new Date(j.date) > since).map(j => j.joint))];
}

/* Suggest a mobility/recovery day after repeated joint discomfort or consecutive max-effort sessions. */
function assessRecovery(state) {
  const since = Date.now() - 7 * DAY;
  const counts = {};
  state.jointLog.filter(j => new Date(j.date) > since).forEach(j => { counts[j.joint] = (counts[j.joint] || 0) + 1; });
  const hot = Object.entries(counts).find(([, n]) => n >= 2);
  const last = state.history.filter(h => h.kind === 'strength').slice(-2);
  const grinding = last.length === 2 && last.every(h => h.effort === 3 || (h.avgRir !== null && h.avgRir !== undefined && h.avgRir <= 0.5));
  const date = new Date(Date.now()).toISOString();
  if (hot) state.recovery = { reason: `${JOINTS[hot[0]]} discomfort logged ${hot[1]}× this week`, date };
  else if (grinding) state.recovery = { reason: 'Your last two sessions were at or near failure', date };
  return state.recovery || null;
}

function finishSession(state) {
  const a = state.active;
  const res = { levelUps: [], regress: [], prs: [], mastered: [], blocked: [], targetUps: [], targetDowns: [], eased: [] };
  const entries = [];
  const allRir = [];
  const now = new Date(Date.now());

  // easing lasts 4 days or 2 eased sessions, whichever comes first
  for (const e of a.entries) {
    const ease = e.track && state.ease[e.track];
    if (ease && e.level < state.levels[e.track]) ease.sessions = (ease.sessions ?? 2) - 1;
  }
  for (const [t, ease] of Object.entries(state.ease)) {
    if (ease.sessions <= 0 || new Date(ease.until).getTime() <= now.getTime()) delete state.ease[t];
  }

  for (const e of a.entries) {
    const ex = EX[e.ex];
    const done = e.sets.filter(s => s.done && s.value > 0);
    if (!done.length) continue;
    const values = done.map(s => Number(s.value));
    const rirs = done.map(s => s.rir);
    rirs.forEach(r => { if (r !== null) allRir.push(r); });

    const prevBest = bestPerformance(state, e.ex);
    if (prevBest > 0 && Math.max(...values) > prevBest) res.prs.push({ ex: e.ex, value: Math.max(...values), prev: prevBest });

    entries.push({ ex: e.ex, track: e.track, level: e.level, type: ex.type, values, rir: rirs, pain: e.pain, target: e.target, block: e.block });
    if (e.track) state.started[e.track] = true;
    if (!a.deload) progressExercise(state, e, values, rirs, done.length >= e.sets.length, res);

    for (const joint of e.pain) {
      state.jointLog.push({ joint, date: now.toISOString(), ex: e.ex });
      if (e.track) {
        state.ease[e.track] = { joint, until: new Date(now.getTime() + 4 * DAY).toISOString(), sessions: 2 };
        res.eased.push({ track: e.track, joint });
      }
    }
  }

  const record = {
    id: now.getTime(),
    date: now.toISOString(),
    kind: a.kind,
    week: a.week,
    phaseId: a.phaseId,
    template: a.template,
    deload: a.deload,
    minutes: Math.max(1, Math.round((now - new Date(a.startedAt)) / 60000)),
    avgRir: allRir.length ? Math.round((allRir.reduce((x, y) => x + y, 0) / allRir.length) * 10) / 10 : null,
    entries,
    levelUps: res.levelUps,
  };
  state.history.push(record);
  state.active = null;

  let weekDone = false, newPhase = false;
  if (a.kind === 'strength') {
    // weeks advance by completed sessions, so missed days never break the plan
    const oldPhase = phaseForWeek(state.progress.week).id;
    state.progress.rotation += 1;
    state.progress.sessionInWeek += 1;
    if (state.progress.sessionInWeek >= state.profile.daysPerWeek) {
      state.progress.week += 1;
      state.progress.sessionInWeek = 0;
      weekDone = true;
    }
    newPhase = phaseForWeek(state.progress.week).id !== oldPhase && state.progress.week <= TOTAL_WEEKS;
    if (newPhase) state.progress.rotation = 0;
  } else {
    state.recovery = null; // mobility day done
  }
  const recovery = a.kind === 'strength' ? assessRecovery(state) : null;
  return { record, weekDone, newPhase, recovery, ...res };
}

function jumpToWeek(state, week) {
  state.progress.week = Math.max(1, Math.min(TOTAL_WEEKS, week));
  state.progress.sessionInWeek = 0;
  state.progress.rotation = 0;
}

/* ---------- Stats & milestones ---------- */

function benchBest(state, id) {
  let best = null;
  for (const b of state.benchmarks) {
    const v = b.values[id];
    if (v !== undefined && v !== null && v !== '') best = Math.max(best ?? 0, Number(v));
  }
  return best;
}

function milestoneDone(state, m) {
  if (m.track) return (state.maxLevels[m.track] || 0) >= m.step;
  const best = benchBest(state, m.bench);
  return best !== null && best >= m.value;
}

function weekKey(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // back to Monday
  return d.getTime();
}

function weekStreak(state) {
  const weeks = new Set(state.history.map(h => weekKey(h.date)));
  let cursor = weekKey(new Date());
  if (!weeks.has(cursor)) cursor -= 7 * DAY; // this week isn't over yet
  let streak = 0;
  while (weeks.has(cursor)) { streak++; cursor -= 7 * DAY; }
  return streak;
}

/* Badges: achievements worked out from a person's history, so nothing extra is stored. */
const BADGES = [
  { id: 'first', name: 'First session', hint: 'Finish your first workout', icon: 'flag', test: (t) => t.sessions >= 1 },
  { id: 'ten', name: '10 sessions', hint: 'Finish 10 workouts', icon: '10', test: (t) => t.sessions >= 10 },
  { id: 'fifty', name: '50 sessions', hint: 'Finish 50 workouts', icon: '50', test: (t) => t.sessions >= 50 },
  { id: 'hundred', name: '100 sessions', hint: 'Finish 100 workouts', icon: '100', test: (t) => t.sessions >= 100 },
  { id: 'reps1k', name: '1,000 reps', hint: 'Log 1,000 reps in total', icon: '1k', test: (t) => t.reps >= 1000 },
  { id: 'reps10k', name: '10,000 reps', hint: 'Log 10,000 reps in total', icon: '10k', test: (t) => t.reps >= 10000 },
  { id: 'holds10', name: '10 minutes of holds', hint: 'Hold positions for 10 minutes in total', icon: 'timer', test: (t) => t.seconds >= 600 },
  { id: 'streak4', name: 'Four-week streak', hint: 'Train in four weeks running', icon: 'streak', test: (t, s) => weekStreak(s) >= 4 },
  { id: 'streak12', name: 'Twelve-week streak', hint: 'Train in twelve weeks running', icon: '12w', test: (t, s) => weekStreak(s) >= 12 },
  { id: 'levelup', name: 'First level up', hint: 'Unlock your first harder move', icon: 'up', test: (t, s) => TRACK_ORDER.some(k => (s.maxLevels[k] || 0) > 0) },
  { id: 'topped', name: 'Top of a track', hint: 'Reach the hardest move in any track', icon: 'peak', test: (t, s) => TRACK_ORDER.some(k => (s.maxLevels[k] || 0) >= TRACK_EX[k].length - 1) },
];
function badgesFor(state) {
  const t = totals(state);
  return BADGES.map(b => ({ id: b.id, name: b.name, hint: b.hint, icon: b.icon, earned: !!b.test(t, state) }));
}

/* The last seven days, worked out from history (so it's always kept with the workouts). */
function weeklySummary(state, now = new Date()) {
  const since = now.getTime() - 7 * DAY;
  const recent = state.history.filter(h => new Date(h.date).getTime() > since);
  const days = new Set(recent.map(h => new Date(h.date).toDateString()));
  let reps = 0, seconds = 0;
  for (const h of recent) for (const e of h.entries) {
    const sum = e.values.reduce((a, b) => a + b, 0);
    if (e.type === 'hold') seconds += sum; else reps += sum;
  }
  const levelUps = recent.reduce((n, h) => n + (h.levelUps ? h.levelUps.length : 0), 0);
  const focusTrack = TRACK_ORDER.filter(t => trackAccessible(state, t))
    .sort((a, b) => (state.levels[a] || 0) - (state.levels[b] || 0))[0] || null;
  return {
    sessions: recent.length,
    activeDays: days.size,
    restDays: Math.max(0, 7 - days.size),
    reps,
    minutesHeld: Math.round(seconds / 60),
    levelUps,
    focus: focusTrack && { name: TRACKS[focusTrack].name, level: (state.levels[focusTrack] || 0) + 1, of: TRACK_EX[focusTrack].length },
  };
}

function sessionsThisCalendarWeek(state) {
  const k = weekKey(new Date());
  return state.history.filter(h => weekKey(h.date) === k && h.kind !== 'mobility').length;
}

function totals(state) {
  let reps = 0, seconds = 0;
  for (const h of state.history) {
    for (const e of h.entries) {
      const sum = e.values.reduce((a, b) => a + b, 0);
      if (e.type === 'hold') seconds += sum; else reps += sum;
    }
  }
  return { sessions: state.history.length, reps, seconds };
}

function fmtValue(v, type) {
  if (v === null || v === undefined || v === '') return '–';
  return type === 'hold' ? `${v}s` : `${v}`;
}

function fmtTarget(ex, sets, target) {
  const unit = ex.type === 'hold' ? 's' : ' reps';
  const side = ex.target.perSide ? ' / side' : '';
  return `${sets} × ${target ?? ex.target.min}${unit}${side}`;
}

/* ---------- Body metrics (stored metric: kg, cm) ---------- */

const KG_PER_LB = 0.45359237, CM_PER_IN = 2.54;

function metricUnit(m, units) {
  if (m.kind === 'mass') return units === 'imperial' ? 'lb' : 'kg';
  if (m.kind === 'length') return units === 'imperial' ? 'in' : 'cm';
  return m.unit;
}

function toDisplay(v, m, units) {
  if (v === null || v === undefined) return null;
  let out = v;
  if (units === 'imperial' && m.kind === 'mass') out = v / KG_PER_LB;
  if (units === 'imperial' && m.kind === 'length') out = v / CM_PER_IN;
  return Math.round(out * 10) / 10;
}

function fromDisplay(v, m, units) {
  if (units === 'imperial' && m.kind === 'mass') return v * KG_PER_LB;
  if (units === 'imperial' && m.kind === 'length') return v * CM_PER_IN;
  return v;
}

function metricSeries(state, id) {
  return state.metrics
    .filter(x => x.values[id] !== undefined && x.values[id] !== null)
    .sort((a, b) => new Date(a.date) - new Date(b.date));
}

function latestMetric(state, id) {
  const s = metricSeries(state, id);
  return s.length ? s[s.length - 1].values[id] : null;
}

function bmi(state) {
  const w = latestMetric(state, 'weight'), h = state.profile.height;
  return w && h ? Math.round((w / Math.pow(h / 100, 2)) * 10) / 10 : null;
}

function daysSinceMetric(state, id) {
  const s = metricSeries(state, id);
  return s.length ? Math.floor((Date.now() - new Date(s[s.length - 1].date)) / DAY) : null;
}
