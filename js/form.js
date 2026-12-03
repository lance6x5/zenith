/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */
/* Form check, pure maths: no DOM and no camera, so it can be unit-tested in Node (tests/form.test.js).
   Input is MediaPipe pose landmarks: normalised image coordinates (0..1), y pointing down the screen.
   A coaching aid only: not medical advice, and it counts nothing and records nothing. */

const Form = (() => {
  /* STARTING VALUES. These are not validated on real people. Tune them on real footage (side view,
     several bodies, several cameras) before trusting any cue. Angles are in degrees. */
  const config = {
    visibilityMin: 0.5,      // a landmark below this visibility score is treated as missing
    smoothFrames: 5,         // median over the last N frames, so one noisy frame cannot flip a cue
    cueHoldMs: 1000,         // a cue must stay true this long before it is shown
    cueReleaseMs: 600,       // a shown cue stays until it has been false this long (hysteresis)
    facingRatio: 0.5,        // shoulder width / torso length above this means facing the camera
    pushup: {
      sagDeg: 10,            // hip bent this far from a straight body line, hips below it: sagging
      pikeDeg: 15            // same, hips above the line: piking up
    },
    squat: {
      descendDeg: 150,       // knee angle below this: the descent has started
      standDeg: 160,         // knee angle above this: standing again
      depthDeg: 100,         // knee angle at the bottom above this: not deep enough
      turnMarginDeg: 5,      // the knee must rise this far off the bottom to count as turning around
      clearAfterMs: 2000     // a depth cue clears after standing this long
    }
  };

  // MediaPipe pose landmark indices, left and right.
  const L = { shoulder: [11, 12], elbow: [13, 14], wrist: [15, 16], hip: [23, 24], knee: [25, 26], ankle: [27, 28] };
  // Bones to draw on the skeleton (indices into the 33 landmarks).
  const SKELETON = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];

  const deg = r => (r * 180) / Math.PI;

  /* Angle in degrees at point b, between the rays b->a and b->c. 180 means a, b and c are in a straight line. */
  function angle(a, b, c) {
    const v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
    const m = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
    if (!m) return NaN;
    const cos = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / m));
    return deg(Math.acos(cos));
  }

  /* One body point from a left/right landmark pair. The more visible side wins; the two are averaged
     when both are clearly visible and about equally so. x is scaled by the frame's aspect ratio
     (width / height) so angles are true rather than squashed. */
  function sidePoint(lm, pair, aspect = 1) {
    const l = lm[pair[0]], r = lm[pair[1]];
    const vl = l ? (l.visibility ?? 0) : 0, vr = r ? (r.visibility ?? 0) : 0;
    const min = config.visibilityMin;
    if (Math.max(vl, vr) < min) return null;
    if (vl >= min && vr >= min && Math.abs(vl - vr) <= 0.1) {
      return { x: ((l.x + r.x) / 2) * aspect, y: (l.y + r.y) / 2 };
    }
    const best = vl >= vr ? l : r;
    return { x: best.x * aspect, y: best.y };
  }

  function bodyPoints(lm, aspect = 1) {
    if (!lm || lm.length < 29) return null;
    const p = {};
    for (const k of Object.keys(L)) p[k] = sidePoint(lm, L[k], aspect);
    return p;
  }

  /* Side-on body line for a push-up or plank. Returns the hip angle deviation from straight (0 = straight)
     and the side the hips are on: offset > 0 means the hips are below the shoulder-ankle line (sagging),
     offset < 0 means above it (piking). Null when the body is not roughly horizontal in the frame. */
  function bodyLine(p) {
    const S = p.shoulder, H = p.hip, A = p.ankle;
    if (!S || !H || !A) return null;
    const dx = A.x - S.x, dy = A.y - S.y;
    const len = Math.hypot(dx, dy);
    if (!len || Math.abs(dx) < Math.abs(dy)) return null; // upright or vertical: no plank line to judge
    let nx = -dy / len, ny = dx / len;                    // unit normal to shoulder->ankle
    if (ny < 0) { nx = -nx; ny = -ny; }                    // make it point down the screen
    const hipAngle = angle(S, H, A);
    const offset = ((H.x - S.x) * nx + (H.y - S.y) * ny) / len; // in body-length units
    return { hipAngle, deviation: 180 - hipAngle, offset };
  }

  function pushupCues(line) {
    if (!line) return [];
    const out = [];
    if (line.deviation > config.pushup.sagDeg && line.offset > 0) {
      out.push({ id: 'hips-sag', text: 'Hips are sagging: squeeze your glutes and brace' });
    }
    if (line.deviation > config.pushup.pikeDeg && line.offset < 0) {
      out.push({ id: 'hips-pike', text: 'Hips are too high: lower them into one straight line' });
    }
    return out;
  }

  /* Squat depth as a small state machine on the knee angle: top -> down -> up -> top.
     The depth cue is latched on the turn-around if the bottom was not deep enough. */
  function createSquat() {
    return { phase: 'top', bottom: null, flagged: false, flaggedAt: 0, depth: null };
  }

  function squatStep(prev, knee, now, cfg = config.squat) {
    const s = { ...prev };
    if (knee == null || Number.isNaN(knee)) return s;
    if (s.phase === 'top') {
      if (knee < cfg.descendDeg) {
        s.phase = 'down';
        s.bottom = knee;
        s.flagged = false; // a new rep clears the last rep's cue
      } else if (s.flagged && now - s.flaggedAt >= cfg.clearAfterMs) {
        s.flagged = false;
      }
      return s;
    }
    if (s.phase === 'down') {
      if (knee < s.bottom) s.bottom = knee;
      if (knee > s.bottom + cfg.turnMarginDeg) {
        s.phase = 'up';
        if (s.bottom > cfg.depthDeg) {
          s.flagged = true;
          s.flaggedAt = now;
          s.depth = s.bottom;
        }
      }
      return s;
    }
    // up: the rep ends when the knee is straight enough to count as standing
    if (knee > cfg.standDeg) s.phase = 'top';
    return s;
  }

  function squatCues(s) {
    if (!s.flagged) return [];
    return [{
      id: 'squat-deeper',
      text: `Go a little deeper: your knee angle at the bottom is about ${Math.round(s.depth)}°. Aim for ${config.squat.depthDeg}° or less.`
    }];
  }

  function median(arr) {
    const a = arr.filter(Number.isFinite).sort((x, y) => x - y);
    if (!a.length) return null;
    const m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  function pushWindow(win, v) {
    if (!Number.isFinite(v)) return;
    win.push(v);
    if (win.length > config.smoothFrames) win.shift();
  }

  /* Hysteresis for cues. A cue appears only after it has held for cueHoldMs, and once shown it stays
     until it has been absent for cueReleaseMs. When several are ready, the first in the list wins. */
  function createGate() {
    return { start: {}, off: {}, shown: null, text: {} };
  }

  function gateUpdate(g, now, cues) {
    const ids = new Set(cues.map(c => c.id));
    for (const c of cues) {
      g.text[c.id] = c.text;
      if (g.start[c.id] === undefined) g.start[c.id] = now;
      delete g.off[c.id];
    }
    for (const id of Object.keys(g.start)) {
      if (!ids.has(id)) {
        delete g.start[id];
        if (g.off[id] === undefined) g.off[id] = now;
      }
    }
    const ready = cues.find(c => g.start[c.id] !== undefined && now - g.start[c.id] >= config.cueHoldMs);
    if (ready) {
      g.shown = ready.id;
    } else if (g.shown && g.off[g.shown] !== undefined && now - g.off[g.shown] >= config.cueReleaseMs) {
      g.shown = null;
    }
    return g.shown ? { id: g.shown, text: g.text[g.shown] } : null;
  }

  /* True when the person is facing the camera rather than side-on: shoulders far apart compared with the torso. */
  function facingCamera(lm, aspect = 1) {
    if (!lm || lm.length < 25) return false;
    const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
    const ok = [ls, rs, lh, rh].every(p => p && (p.visibility ?? 0) >= config.visibilityMin);
    if (!ok) return false;
    const shoulderW = Math.abs(ls.x - rs.x) * aspect;
    const torso = Math.hypot(((ls.x + rs.x) - (lh.x + rh.x)) / 2 * aspect, ((ls.y + rs.y) - (lh.y + rh.y)) / 2);
    return torso > 0 && shoulderW / torso > config.facingRatio;
  }

  /* Which analysis to run for an exercise, or null when there is none. Holds, mobility and
     variations with a different body line or a split stance are left out. */
  function kindFor(ex) {
    if (!ex || ex.type === 'hold' || ex.movement_pattern === 'mobility') return null;
    const n = ex.name || '';
    if (/handstand|pike|scapular|max clean/i.test(n)) return null;
    if (/push-?ups?/i.test(n)) return 'pushup';
    if (/squats?/i.test(n) && !/split|bulgarian|pistol|shrimp|cossack|assisted/i.test(n)) return 'squat';
    return null;
  }

  function createState(kind) {
    return { kind, win: { dev: [], off: [], knee: [] }, squat: createSquat(), gate: createGate() };
  }

  /* One analysed frame. lm = landmarks for one person, now = ms, aspect = video width / height.
     Returns { status: 'ok' | 'not-visible', facing, cue: {id, text} | null }. */
  function step(state, lm, now, aspect = 1) {
    const p = bodyPoints(lm, aspect);
    const needed = state.kind === 'squat' ? ['hip', 'knee', 'ankle'] : ['shoulder', 'hip', 'ankle'];
    const visible = !!p && needed.every(k => p[k]);
    const facing = facingCamera(lm, aspect);
    let cues = [];
    if (visible) {
      if (state.kind === 'squat') {
        pushWindow(state.win.knee, angle(p.hip, p.knee, p.ankle));
        state.squat = squatStep(state.squat, median(state.win.knee), now);
        cues = squatCues(state.squat);
      } else {
        const line = bodyLine(p);
        if (line) {
          pushWindow(state.win.dev, line.deviation);
          pushWindow(state.win.off, line.offset);
          cues = pushupCues({ deviation: median(state.win.dev), offset: median(state.win.off) });
        }
      }
    }
    const cue = gateUpdate(state.gate, now, cues);
    return { status: visible ? 'ok' : 'not-visible', facing, cue };
  }

  return {
    config, L, SKELETON,
    angle, sidePoint, bodyPoints, bodyLine, pushupCues,
    createSquat, squatStep, squatCues,
    median, createGate, gateUpdate,
    facingCamera, kindFor, createState, step
  };
})();
