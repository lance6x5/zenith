/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */

/* Exercise animations: a side-view mannequin driven by keyframes.
   A pose = hip position + torso angle + 4 limbs. Limbs are either
     [x, y]                 an IK target (hand/foot stays planted there; elbow/knee solved),
     {to:[x,y], via:[x,y]}  IK target, choosing the elbow/knee side closest to `via`,
     {fk:[a1, a2]}          absolute segment angles (deg, SVG: 0 = right, 90 = down),
     {rfk:[a1, a2]}         angles relative to the torso: 0 = toward the head, 90 = chest side, 180 = toward the hips.
   Between keyframes, hip/torso/targets are interpolated and the IK is re-solved every frame,
   so contact points stay fixed (hands don't slide during a push-up). Facing right; f = 1 means chest-side is +90° from torso. */

const AF = 190; // floor y
const SEG = { torso: 50, neck: 15, head: 9, ua: 26, fa: 24, th: 33, sh: 32 };
const LEG = SEG.th + SEG.sh, ARM = SEG.ua + SEG.fa;

const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const dirv = a => [Math.cos(rad(a)), Math.sin(rad(a))];
const vadd = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const angTo = (a, b) => deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
const lerp = (a, b, k) => a + (b - a) * k;
const lerpPt = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const lerpAng = (a, b, k) => { const d = ((b - a + 540) % 360) - 180; return a + d * k; };
const ease = k => 0.5 - 0.5 * Math.cos(Math.PI * k);

function ik2(root, target, l1, l2, bend) {
  const d = Math.max(0.01, Math.min(dist(root, target), l1 + l2 - 0.01));
  const base = angTo(root, target);
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const a = deg(Math.acos(Math.max(-1, Math.min(1, c))));
  const joint = vadd(root, dirv(base + bend * a), l1);
  return [joint, vadd(joint, dirv(angTo(joint, target)), l2)];
}

function fkLimb(root, fk, l1, l2) {
  const joint = vadd(root, dirv(fk[0]), l1);
  return [joint, vadd(joint, dirv(fk[1]), l2)];
}

function bendToward(root, to, l1, l2, via) {
  const a = ik2(root, to, l1, l2, 1)[0], b = ik2(root, to, l1, l2, -1)[0];
  return dist(a, via) <= dist(b, via) ? 1 : -1;
}

/* ---------- pose normalisation, interpolation, solving ---------- */
function normLimb(s, root, l1, l2, defBend, t, f) {
  if (!s) s = { rfk: [180, 180] };
  if (s.rfk) s = { fk: s.rfk.map(r => t + r * f) };
  if (s.fk) {
    const [joint, end] = fkLimb(root, s.fk, l1, l2);
    return { fk: s.fk, to: end, bend: bendToward(root, end, l1, l2, joint) };
  }
  if (Array.isArray(s)) return { to: [s[0], s[1]], bend: s[2] ?? defBend };
  return { to: s.to, bend: s.via ? bendToward(root, s.to, l1, l2, s.via) : (s.bend ?? defBend) };
}

function farOf(s) {
  if (!s) return s;
  if (Array.isArray(s)) return [s[0] - 3, s[1], s[2]];
  if (s.to) return { ...s, to: [s.to[0] - 3, s.to[1]], via: s.via && [s.via[0] - 3, s.via[1]] };
  if (s.rfk) return { rfk: [s.rfk[0] + 4, s.rfk[1] + 4] };
  if (s.fk) return { fk: [s.fk[0] + 4, s.fk[1] + 4] };
  return s;
}

function norm(p) {
  const f = p.f ?? 1;
  const t = p.sh ? angTo(p.hip, p.sh) : p.t;
  const sh = vadd(p.hip, dirv(t), SEG.torso);
  const arms = p.a || [];
  const legs = p.l || [];
  return {
    hip: p.hip, t, f, sh, hd: p.hd || 0, pt: !!p.pt,
    arms: [arms[0], arms[1] ?? farOf(arms[0])].map(s => normLimb(s, sh, SEG.ua, SEG.fa, 1, t, f)),
    legs: [legs[0], legs[1] ?? farOf(legs[0])].map(s => normLimb(s, p.hip, SEG.th, SEG.sh, -1, t, f)),
  };
}

function lerpPose(A, B, k) {
  const t = lerpAng(A.t, B.t, k);
  const hip = lerpPt(A.hip, B.hip, k);
  const mix = (la, lb) => la.map((a, i) => {
    const b = lb[i];
    if (a.fk && b.fk) return { fk: [lerpAng(a.fk[0], b.fk[0], k), lerpAng(a.fk[1], b.fk[1], k)] };
    return { to: lerpPt(a.to, b.to, k), bend: k < 0.5 ? a.bend : b.bend };
  });
  return { hip, t, f: A.f, hd: lerp(A.hd, B.hd, k), pt: A.pt, sh: vadd(hip, dirv(t), SEG.torso), arms: mix(A.arms, B.arms), legs: mix(A.legs, B.legs) };
}

function solve(P) {
  const limb = (l, root, l1, l2) => l.fk ? fkLimb(root, l.fk, l1, l2) : ik2(root, l.to, l1, l2, l.bend);
  return {
    hip: P.hip, sh: P.sh, f: P.f, pt: P.pt,
    head: vadd(P.sh, dirv(P.t + P.hd), SEG.neck),
    arms: P.arms.map(l => [P.sh, ...limb(l, P.sh, SEG.ua, SEG.fa)]),
    legs: P.legs.map(l => [P.hip, ...limb(l, P.hip, SEG.th, SEG.sh)]),
  };
}

/* ---------- body-placement helpers ---------- */
function bodyLine(pivot, th, legLen = LEG) { return { hip: vadd(pivot, dirv(th), legLen), t: th }; }
/* Straight body from a pivot (ankle, or knee with legLen = thigh) — find the angle where the shoulder is `d` from `H`. */
function solveBody(pivot, H, d, legLen = LEG, lo = -89, hi = 10, prefer = 'steep') {
  // two solutions usually exist: 'steep' = shoulders above the hands (push-ups), 'shallow' = below the bar (rows)
  let best = null, fallback = lo, err = Infinity;
  const step = prefer === 'steep' ? 0.25 : -0.25;
  for (let th = prefer === 'steep' ? lo : hi; prefer === 'steep' ? th <= hi : th >= lo; th += step) {
    const e = Math.abs(dist(vadd(pivot, dirv(th), legLen + SEG.torso), H) - d);
    if (e < 0.6 && best === null) best = th;
    if (e < err) { err = e; fallback = th; }
  }
  return bodyLine(pivot, best ?? fallback, legLen);
}
/* Hand position directly below the shoulder when the body is straight and the arms locked. */
function handUnder(pivot, handY, legLen = LEG) {
  const th = deg(Math.asin((handY - ARM + 1 - pivot[1]) / (legLen + SEG.torso)));
  return [vadd(pivot, dirv(th), legLen + SEG.torso)[0], handY];
}

const k = (p, ms = 900, hold = 200) => ({ p, ms, hold });
const STAND = x => ({ hip: [x, AF - 64], t: -90, a: [{ rfk: [176, 180] }, { rfk: [184, 180] }], l: [[x + 3, AF], [x - 3, AF]] });

/* ---------- movement templates ---------- */
function pushupAnim({ A = [38, AF], hy = AF, H, far, props = [], top = ARM - 1, bottom = 13, down = 1100, up = 800, handBack = 0, range = [-89, 10] } = {}) {
  H = H || handUnder(A, hy);
  H = [H[0] - handBack, H[1]];
  const pose = d => ({ ...solveBody(A, H, d, LEG, ...range), a: [H, far], l: [A, A] });
  return { props, keys: [k(pose(top), up, 250), k(pose(bottom), down, 120)] };
}

function rowAnim({ A = [40, AF], B = [150, AF - 75], far, props, knee = false, up = 800, down = 1100, range = [-80, 10] } = {}) {
  const pivot = knee ? [A[0], A[1] - SEG.sh] : A;
  const legLen = knee ? SEG.th : LEG;
  const pose = d => ({ ...solveBody(pivot, B, d, legLen, range[0], range[1], 'shallow'), a: [B, far], l: [knee ? { to: A, via: [pivot[0], pivot[1] - 5] } : A] });
  return { props: props || [{ bar: B, stand: true }], keys: [k(pose(ARM - 1), down, 250), k(pose(12), up, 300)] };
}

const BAR = [125, 22];
const hang = (o = {}) => ({ hip: [BAR[0] - 2, BAR[1] + ARM - 1 + SEG.torso], t: -90, a: [BAR, [BAR[0] - 4, BAR[1]]], l: [{ rfk: [178, 180] }], pt: true, ...o });
const pullTop = (o = {}) => ({ hip: [BAR[0] - 3, BAR[1] + 63], t: -88, a: [BAR, [BAR[0] - 4, BAR[1]]], l: [{ rfk: [170, 182] }], pt: true, ...o });

function pullAnim({ top = {}, bottom = {}, up = 900, down = 1300, holdTop = 300, far } = {}) {
  const b = hang(bottom), t = pullTop(top);
  if (far) { b.a = [BAR, far]; t.a = [BAR, far]; }
  return { props: [{ bar: BAR }], keys: [k(b, down, 300), k(t, up, holdTop)] };
}

function squatAnim({ x = 120, bottomHip, t = -55, arms = [{ rfk: [80, 88] }], props = [], feet, far = null, topHip, topT = -90, topArms } = {}) {
  const f = feet || [[x + 3, AF], [x - 3, AF]];
  const top = { hip: topHip || [x, AF - 64], t: topT, a: topArms || arms, l: far ? [f[0], far.top] : f };
  const bot = { hip: bottomHip || [x - 24, AF - 34], t, a: arms, l: far ? [f[0], far.bottom] : f };
  return { props, keys: [k(top, 1000, 250), k(bot, 1100, 200)] };
}

function holdAnim(pose, props = []) { return { props, keys: [k(pose, 0, 0)] }; }

/* Inverted / handstand family. Hands at H, body stacked above. */
const HS = (hx, o = {}) => ({ hip: [hx + 2, AF - 99], t: 91, a: [[hx, AF], [hx - 3, AF]], l: [{ rfk: [180, 180] }], pt: true, ...o });

/* Lever family on the bar (horizontal body). */
const LBAR = [138, 22];
function lever(face, legs, o = {}) {
  const sh = face === 'up' ? [152, 69] : [146, 66];
  const t = 0;
  return { hip: vadd(sh, dirv(t + 180), SEG.torso), t, f: face === 'up' ? -1 : 1, a: [LBAR, [LBAR[0] - 4, LBAR[1]]], l: legs, pt: true, ...o };
}

/* ---------- per-exercise definitions ---------- */
const ANIM = {};
const def = (id, spec) => { ANIM[id] = spec; };

// Push-ups
def('push-wall-push-up', pushupAnim({ A: [70, AF], H: [176, AF - 112], top: ARM - 1, bottom: 16, range: [-89, -40], props: [{ wall: 180 }] }));
def('push-high-incline-push-up', pushupAnim({ A: [52, AF], H: [152, AF - 70], bottom: 14, props: [{ box: [140, AF - 68, 44, 68], home: 'table' }] }));
def('push-low-incline-push-up', pushupAnim({ A: [40, AF], H: [150, AF - 36], props: [{ box: [138, AF - 34, 44, 34], home: 'step' }] }));
def('push-push-up', pushupAnim());
def('push-decline-push-up', pushupAnim({ A: [40, AF - 40], props: [{ box: [16, AF - 40, 40, 40], home: 'chair' }] }));
def('push-diamond-push-up', pushupAnim({ handBack: -4 }));
def('push-archer-push-up', (() => { const H = handUnder([38, AF], AF); return pushupAnim({ far: [H[0] + 42, AF] }); })());
def('push-pseudo-planche-push-up', pushupAnim({ handBack: 26, top: ARM - 2, bottom: 20 }));
def('push-incline-one-arm-push-up', pushupAnim({ A: [46, AF], H: [152, AF - 50], bottom: 16, far: { rfk: [-120, -175] }, props: [{ box: [140, AF - 48, 44, 48], home: 'step' }] }));
def('push-one-arm-push-up', pushupAnim({ far: { rfk: [-120, -175] }, bottom: 18 }));

// Pull-ups
def('pull-dead-hang', holdAnim(hang(), [{ bar: BAR }]));
def('pull-scapular-pull-up', { props: [{ bar: BAR }], keys: [k(hang(), 700, 300), k(hang({ hip: [BAR[0] - 2, BAR[1] + ARM + SEG.torso - 9] }), 700, 500)] });
def('pull-flexed-arm-hang', holdAnim(pullTop(), [{ bar: BAR }]));
def('pull-negative-pull-up', { props: [{ bar: BAR }], keys: [k(pullTop(), 700, 400), k(hang(), 4000, 400)] });
def('pull-chin-up', pullAnim());
def('pull-pull-up', pullAnim());
def('pull-chest-to-bar-pull-up', pullAnim({ top: { hip: [134, 76], t: -100, l: [{ rfk: [160, 170] }] } }));
def('pull-l-sit-pull-up', pullAnim({ bottom: { l: [{ rfk: [90, 90] }] }, top: { l: [{ rfk: [90, 90] }] } }));
def('pull-archer-pull-up', pullAnim({ far: [BAR[0] + 40, BAR[1]], top: { hip: [BAR[0] - 8, BAR[1] + 66] } }));
def('pull-one-arm-negative', { props: [{ bar: BAR }], keys: [k(pullTop({ a: [BAR, { rfk: [150, 120] }] }), 700, 300), k(hang({ a: [BAR, { rfk: [160, 150] }] }), 4000, 300)] });

// Rows
def('row-high-incline-row', rowAnim({ A: [92, AF], B: [168, AF - 118], range: [-89, -20] }));
def('row-bent-knee-inverted-row', rowAnim({ A: [70, AF], B: [168, AF - 70], knee: true, range: [-70, 20] }));
def('row-inverted-row', rowAnim());
def('row-feet-elevated-inverted-row', rowAnim({ A: [36, AF - 40], B: [166, AF - 74], props: [{ bar: [166, AF - 74], stand: true }, { box: [12, AF - 40, 44, 40], home: 'chair' }] }));
def('row-archer-row', rowAnim({ far: [196, AF - 75] }));
def('row-one-arm-inverted-row', rowAnim({ far: { rfk: [100, 20] } }));

// Home pull (bar-free)
const prone = (o = {}) => ({ hip: [90, AF - 8], t: 0, f: 1, l: [{ fk: [180, 180] }], pt: true, ...o });
def('home_pull-prone-y-raise', { keys: [
  k(prone({ a: [{ fk: [2, 2] }], hd: 0 }), 900, 300),
  k(prone({ a: [{ fk: [-16, -16] }], hd: -10 }), 800, 700)] });
const kneelTall = (o = {}) => ({ hip: [112, AF - 37], t: -90, l: [{ to: [72, AF - 3], via: [114, AF - 4] }], ...o });
def('home_pull-towel-pulldown-isometric', holdAnim(kneelTall({ a: [{ rfk: [205, 340] }, { rfk: [200, 345] }] })));
def('home_pull-floor-slide-pulldown', { props: [{ towel: [178, AF] }], keys: [
  k(prone({ hip: [64, AF - 8], a: [{ to: [178, AF - 3], via: [150, AF - 20] }] }), 900, 300),
  k(prone({ hip: [100, AF - 8], a: [{ to: [178, AF - 3], via: [160, AF - 20] }] }), 1200, 400)] });
def('home_pull-archer-floor-slide', { props: [{ towel: [178, AF] }], keys: [
  k(prone({ hip: [64, AF - 8], a: [{ to: [178, AF - 3], via: [150, AF - 20] }, [196, AF - 3]] }), 900, 300),
  k(prone({ hip: [96, AF - 8], a: [{ to: [178, AF - 3], via: [158, AF - 20] }, [196, AF - 3]] }), 1200, 400)] });

// Dips
const DIP_H = [132, AF - 100];
const dipTop = (o = {}) => ({ hip: [124, AF - 100], t: -82, a: [DIP_H, [DIP_H[0] - 3, DIP_H[1]]], l: [{ rfk: [160, 245] }], ...o });
const dipBottom = (o = {}) => ({ hip: [112, AF - 76], t: -62, a: [DIP_H, [DIP_H[0] - 3, DIP_H[1]]], l: [{ rfk: [150, 245] }], ...o });
const DIP_PROPS = [{ post: DIP_H, dip: true }]; // drawn as two chairs at home
const RING_PROPS = [{ ring: DIP_H }];
def('dips-support-hold', holdAnim(dipTop(), DIP_PROPS));
def('dips-negative-dip', { props: DIP_PROPS, keys: [k(dipTop(), 700, 300), k(dipBottom(), 4000, 300)] });
def('dips-dip', { props: DIP_PROPS, keys: [k(dipTop(), 850, 250), k(dipBottom(), 1100, 150)] });
def('dips-pause-dip', { props: DIP_PROPS, keys: [k(dipTop(), 850, 250), k(dipBottom(), 1100, 2200)] });
def('dips-ring-support-hold', holdAnim(dipTop(), RING_PROPS));
def('dips-ring-dip', { props: RING_PROPS, keys: [k(dipTop(), 850, 250), k(dipBottom(), 1100, 150)] });
def('dips-weighted-dip', { props: [...DIP_PROPS, { pack: true }], keys: [k(dipTop(), 900, 250), k(dipBottom(), 1200, 150)] });

// Squats
def('squat-box-squat', squatAnim({ bottomHip: [92, AF - 48], t: -60, props: [{ box: [58, AF - 44, 44, 44], home: 'chair' }] }));
def('squat-bodyweight-squat', squatAnim());
def('squat-split-squat', squatAnim({ feet: [[152, AF], [78, AF]], topHip: [116, AF - 58], bottomHip: [114, AF - 38], t: -88, topT: -90, arms: [{ rfk: [170, 150] }] }));
def('squat-bulgarian-split-squat', squatAnim({ feet: [[150, AF], { to: [62, AF - 44], via: [92, AF - 30] }], topHip: [112, AF - 60], bottomHip: [108, AF - 38], t: -82, arms: [{ rfk: [170, 150] }], props: [{ box: [36, AF - 42, 44, 42], home: 'chair' }] }));
const pistolFar = { top: { fk: [72, 84] }, bottom: { fk: [-3, 0] } };
def('squat-assisted-pistol-squat', squatAnim({ feet: [[124, AF]], far: pistolFar, bottomHip: [104, AF - 30], t: -52, arms: [[188, AF - 96], [186, AF - 96]], props: [{ pole: 190 }] }));
def('squat-box-pistol', squatAnim({ feet: [[124, AF]], far: pistolFar, bottomHip: [100, AF - 44], t: -58, props: [{ box: [66, AF - 40, 42, 40], home: 'chair' }] }));
def('squat-pistol-squat', squatAnim({ feet: [[124, AF]], far: pistolFar, bottomHip: [104, AF - 28], t: -48, arms: [{ rfk: [75, 80] }] }));
def('squat-shrimp-squat', squatAnim({ feet: [[124, AF]], far: { top: { rfk: [190, 300] }, bottom: { rfk: [215, 300] } }, bottomHip: [108, AF - 36], t: -58, arms: [{ rfk: [80, 90] }, { rfk: [200, 190] }] }));

// Posterior chain
const bridge = (hip, sh = [62, AF - 8], o = {}) => ({ hip, sh, a: [[100, AF - 3]], l: [[150, AF]], ...o });
def('hinge-glute-bridge', { keys: [k(bridge([110, AF - 9]), 900, 200), k(bridge([106, AF - 42]), 800, 700)] });
def('hinge-single-leg-glute-bridge', { keys: [k(bridge([110, AF - 9], undefined, { l: [[150, AF], { rfk: [180, 170] }] }), 900, 200), k(bridge([106, AF - 40], undefined, { l: [[150, AF], { rfk: [180, 180] }] }), 800, 700)] });
def('hinge-single-leg-hip-thrust', { props: [{ box: [22, AF - 42, 44, 42] }], keys: [
  k({ hip: [94, AF - 14], sh: [60, AF - 46], a: [{ rfk: [200, 180] }], l: [[146, AF], { rfk: [160, 150] }] }, 900, 200),
  k({ hip: [110, AF - 46], sh: [60, AF - 48], a: [{ rfk: [200, 180] }], l: [[146, AF], { rfk: [180, 180] }] }, 800, 700)] });
def('hinge-sliding-hamstring-curl', { props: [{ towel: [150, 190] }], keys: [
  k({ hip: [102, AF - 20], sh: [56, AF - 7], a: [[96, AF - 3]], l: [[172, AF]] }, 1100, 200),
  k({ hip: [106, AF - 34], sh: [58, AF - 8], a: [[98, AF - 3]], l: [{ to: [140, AF], via: [128, AF - 60] }] }, 1100, 300)] });
const nordic = a => { const K = [110, AF - 5]; const hip = vadd(K, dirv(a), SEG.th); return { hip, t: a, a: [{ rfk: [80, 70] }], l: [{ to: [60, AF - 5], via: K }] }; };
def('hinge-nordic-curl-negative', { keys: [k(nordic(-90), 900, 400), k(nordic(-22), 3800, 300)] });
def('hinge-nordic-curl', { keys: [k(nordic(-90), 2600, 400), k(nordic(-28), 3000, 300)] });

// Core
const lying = (o = {}) => ({ hip: [118, AF - 8], t: 180, ...o });
def('core-dead-bug', { keys: [
  k(lying({ a: [{ fk: [-90, -90] }], l: [{ fk: [-90, 0] }] }), 900, 300),
  k(lying({ a: [{ fk: [190, 185] }, { fk: [-86, -86] }], l: [{ fk: [-90, 0] }, { fk: [-12, -10] }] }), 1100, 500)] });
def('core-plank', holdAnim({ ...bodyLine([42, AF], -14.6), a: [{ fk: [90, 0] }], l: [[42, AF]] }));
def('core-tuck-hollow-hold', holdAnim(lying({ hip: [118, AF - 6], t: 200, a: [{ fk: [-12, -4] }], l: [{ fk: [-122, 30] }], pt: true })));
def('core-hollow-body-hold', holdAnim(lying({ hip: [118, AF - 6], t: 196, hd: 8, a: [{ fk: [196, 196] }], l: [{ fk: [-12, -12] }], pt: true })));
def('core-hanging-knee-raise', { props: [{ bar: BAR }], keys: [k(hang(), 1100, 300), k(hang({ t: -96, l: [{ rfk: [90, 180] }] }), 900, 300)] });
def('core-hanging-leg-raise', { props: [{ bar: BAR }], keys: [k(hang(), 1300, 300), k(hang({ t: -98, l: [{ rfk: [92, 92] }] }), 1000, 300)] });
def('core-toes-to-bar', { props: [{ bar: BAR }], keys: [k(hang(), 1200, 250), k(hang({ hip: [158, 98], sh: [118, 70], l: [{ fk: [-104, -104] }] }), 1000, 200)] });
const flag = b => { const S = [56, AF - 30]; return { hip: vadd(S, dirv(b), SEG.torso), t: b + 180, a: [[34, AF - 24]], l: [{ rfk: [180, 180] }], pt: true }; };
def('core-dragon-flag-negative', { props: [{ box: [26, AF - 22, 120, 22] }], keys: [k(flag(-82), 900, 400), k(flag(-14), 3800, 300)] });
def('core-dragon-flag', { props: [{ box: [26, AF - 22, 120, 22] }], keys: [k(flag(-82), 2200, 400), k(flag(-18), 2400, 300)] });
def('alt-lying-leg-raise', { keys: [k(lying({ a: [{ fk: [4, 0] }], l: [{ fk: [-6, -6] }], pt: true }), 1300, 200), k(lying({ a: [{ fk: [4, 0] }], l: [{ fk: [-84, -84] }], pt: true }), 1100, 300)] });
def('alt-v-up', { keys: [
  k(lying({ hip: [118, AF - 6], t: 194, a: [{ fk: [194, 194] }], l: [{ fk: [-10, -10] }], pt: true }), 900, 250),
  k(lying({ hip: [118, AF - 6], t: 236, a: [{ fk: [-48, -48] }], l: [{ fk: [-58, -58] }], pt: true }), 800, 200)] });

// Handstand push-ups
def('vpush-pike-push-up', { keys: [
  k({ hip: [85, AF - 58], t: 12, hd: 10, a: [[140, AF]], l: [[60, AF]] }, 800, 250),
  k({ hip: [92, AF - 62], t: 40, hd: 10, a: [[140, AF]], l: [[60, AF]] }, 1100, 150)] });
def('vpush-elevated-pike-push-up', { props: [{ box: [30, AF - 45, 44, 45], home: 'chair' }], keys: [
  k({ hip: [100, AF - 100], t: 80, hd: 10, a: [[118, AF]], l: [[58, AF - 45]] }, 800, 250),
  k({ hip: [104, AF - 80], t: 75, hd: 10, a: [[118, AF]], l: [[58, AF - 45]] }, 1100, 150)] });
const hspu = (deep, o = {}) => [k(HS(145, o), 800, 300), k(HS(145, { hip: [146, AF - 99 + deep], ...o }), 1100, 150)];
def('vpush-wall-hspu-negative', { props: [{ wall: 172 }], keys: [k(HS(145), 700, 400), k(HS(145, { hip: [146, AF - 74] }), 4000, 300)] });
def('vpush-partial-wall-hspu', { props: [{ wall: 172 }, { box: [126, AF - 12, 34, 12] }], keys: hspu(16) });
def('vpush-wall-hspu', { props: [{ wall: 172 }], keys: hspu(25) });
def('vpush-deficit-wall-hspu', { props: [{ wall: 172 }, { post: [145, AF - 14], low: true }], keys: [
  k(HS(145, { hip: [147, AF - 113], a: [[145, AF - 14], [142, AF - 14]] }), 800, 300),
  k(HS(145, { hip: [146, AF - 80], a: [[145, AF - 14], [142, AF - 14]] }), 1200, 150)] });
def('vpush-freestanding-hspu', { keys: hspu(24) });

// Handstand balance
def('handstand-pike-hold-on-box', holdAnim({ hip: [114, AF - 100], t: 89, hd: 10, a: [[117, AF]], l: [[68, AF - 50]] }, [{ box: [40, AF - 50, 50, 50], home: 'chair' }]));
def('handstand-wall-walk', { props: [{ wall: 30 }], keys: [
  k({ ...solveBody([40, AF], [146, AF], ARM - 1), a: [[146, AF]], l: [[40, AF]] }, 1400, 400),
  k({ hip: [64, AF - 84], sh: [102, AF - 50], a: [[100, AF]], l: [{ to: [38, AF - 64], via: [52, AF - 50] }] }, 1500, 300),
  k({ hip: [46, AF - 99], t: 84, f: -1, a: [[52, AF]], l: [{ rfk: [180, 180] }], pt: true }, 1500, 900)] });
def('handstand-chest-to-wall-handstand', holdAnim(HS(150, { hip: [156, AF - 99], t: 95, f: -1 }), [{ wall: 167 }]));
def('handstand-wall-toe-pulls', { props: [{ wall: 167 }], keys: [
  k(HS(150, { hip: [156, AF - 99], t: 95, f: -1 }), 900, 600),
  k(HS(150, { hip: [154, AF - 99], t: 93, f: -1, l: [{ rfk: [176, 176] }] }), 900, 1400)] });
def('handstand-freestanding-kick-up-practice', { keys: [
  k({ ...STAND(70), a: [{ rfk: [0, 0] }], l: [[96, AF], [52, AF]] }, 900, 500),
  k({ hip: [116, AF - 92], t: 96, a: [[120, AF]], l: [{ rfk: [210, 220] }, { rfk: [176, 176] }], pt: true }, 700, 100),
  k(HS(120), 500, 1500),
  k({ hip: [116, AF - 92], t: 96, a: [[120, AF]], l: [{ rfk: [210, 220] }, { rfk: [176, 176] }], pt: true }, 700, 100)] });
def('handstand-freestanding-handstand', holdAnim(HS(120)));
def('handstand-long-handstand-hold', holdAnim(HS(120)));

// L-sit
const LH = [120, AF - 16];
const lsit = (legs, o = {}) => ({ hip: [116, AF - 18], t: -85, a: [LH, [LH[0] - 3, LH[1]]], l: legs, pt: true, ...o });
const PLT = [{ post: LH, low: true }];
def('lsit-foot-supported-l-sit', holdAnim(lsit([[184, AF]], { pt: false }), PLT));
def('lsit-tuck-l-sit', holdAnim(lsit([{ rfk: [40, 170] }]), PLT));
def('lsit-one-leg-l-sit', holdAnim(lsit([{ rfk: [90, 90] }, { rfk: [40, 170] }]), PLT));
def('lsit-l-sit', holdAnim(lsit([{ rfk: [90, 90] }]), PLT));
def('lsit-v-sit-progression', holdAnim(lsit([{ rfk: [42, 42] }], { hip: [126, AF - 18], t: -108, a: [[110, AF - 16], [107, AF - 16]] }), [{ post: [110, AF - 16], low: true }]));

// Muscle-up (taller view)
const MB = [120, 30];
const MV = null; // view is auto-fitted
const mHang = { hip: [122, MB[1] + 99], t: -90, a: [MB, [116, MB[1]]], l: [{ rfk: [172, 205] }], pt: true };
const mPull = { hip: [124, MB[1] + 58], t: -97, a: [MB, [116, MB[1]]], l: [{ rfk: [160, 175] }], pt: true };
const mTrans = { hip: [114, MB[1] + 38], t: -70, a: [{ to: MB, via: [100, MB[1] - 10] }, { to: [116, MB[1]], via: [96, MB[1] - 10] }], l: [{ rfk: [160, 190] }], pt: true };
const mTop = { hip: [116, MB[1] + 1], t: -84, a: [MB, [116, MB[1]]], l: [{ rfk: [172, 178] }], pt: true };
const mDip = { hip: [104, MB[1] + 26], t: -62, a: [{ to: MB, via: [100, MB[1] - 8] }, { to: [116, MB[1]], via: [96, MB[1] - 8] }], l: [{ rfk: [165, 185] }], pt: true };
const MPROPS = [{ bar: MB }];
def('muscleup-explosive-pull-up', { view: MV, props: MPROPS, keys: [k(mHang, 1100, 600), k(mPull, 380, 250)] });
def('muscleup-straight-bar-dip', { view: MV, props: MPROPS, keys: [k(mTop, 800, 300), k(mDip, 1100, 150)] });
def('muscleup-muscle-up-negative', { view: MV, props: MPROPS, keys: [k(mTop, 900, 500), k(mTrans, 1700, 0), k(mPull, 900, 0), k(mHang, 1800, 400)] });
def('muscleup-jumping-muscle-up', { view: MV, props: MPROPS, keys: [k(mHang, 900, 400), k(mPull, 450, 0), k(mTrans, 300, 0), k(mTop, 400, 700)] });
def('muscleup-kipping-muscle-up', { view: MV, props: MPROPS, keys: [k(mHang, 900, 200), k({ ...mHang, hip: [112, MB[1] + 97], l: [{ rfk: [195, 195] }] }, 500, 0), k(mPull, 450, 0), k(mTrans, 300, 0), k(mTop, 400, 700)] });
def('muscleup-strict-muscle-up', { view: MV, props: MPROPS, keys: [k(mHang, 1100, 400), k(mPull, 700, 0), k(mTrans, 500, 0), k(mTop, 600, 700)] });

// Front lever
const FL = [{ bar: LBAR }];
def('frontlever-inverted-tuck-hang', holdAnim({ hip: [146, 26], sh: [140, 74], f: -1, a: [LBAR, [LBAR[0] - 4, LBAR[1]]], l: [{ rfk: [30, 190] }], pt: true }, FL));
def('frontlever-tuck-front-lever', holdAnim(lever('up', [{ rfk: [40, -170] }]), FL));
def('frontlever-advanced-tuck-front-lever', holdAnim(lever('up', [{ rfk: [90, 180] }]), FL));
def('frontlever-one-leg-front-lever', holdAnim(lever('up', [{ rfk: [180, 180] }, { rfk: [40, -170] }]), FL));
def('frontlever-straddle-front-lever', holdAnim(lever('up', [{ rfk: [178, 178] }, { rfk: [186, 186] }]), FL));
def('frontlever-full-front-lever', holdAnim(lever('up', [{ rfk: [180, 180] }]), FL));

// Back lever
const BLB = [{ bar: [124, 22] }];
const back = (legs, o) => lever('down', legs, { a: [[124, 22], [120, 22]], ...o });
def('backlever-german-hang', holdAnim({ hip: [134, 120], t: -90, a: [[120, 22], [116, 22]], l: [{ rfk: [180, 180] }], pt: true }, [{ bar: [120, 22] }]));
def('backlever-tuck-back-lever', holdAnim(back([{ rfk: [40, 170] }]), BLB));
def('backlever-advanced-tuck-back-lever', holdAnim(back([{ rfk: [90, 180] }]), BLB));
def('backlever-straddle-back-lever', holdAnim(back([{ rfk: [178, 178] }, { rfk: [186, 186] }]), BLB));
def('backlever-full-back-lever', holdAnim(back([{ rfk: [180, 180] }]), BLB));

// Planche
const planche = (legs, o = {}) => ({ hip: [92, AF - 48], t: 0, a: [[132, AF], [129, AF]], l: legs, pt: true, ...o });
def('planche-planche-lean', holdAnim({ ...bodyLine([43, AF], angTo([43, AF], [150, AF - 45])), a: [[126, AF]], l: [[43, AF]] }));
def('planche-frog-stand', holdAnim({ hip: [98, AF - 62], sh: [140, AF - 40], hd: 10, a: [{ to: [130, AF], via: [120, AF - 22] }], l: [{ to: [100, AF - 34], via: [128, AF - 26] }] }));
def('planche-tuck-planche', holdAnim(planche([{ rfk: [40, 170] }])));
def('planche-advanced-tuck-planche', holdAnim(planche([{ rfk: [90, 180] }])));
def('planche-straddle-planche', holdAnim(planche([{ rfk: [178, 178] }, { rfk: [186, 186] }])));

// Mobility
def('mob_shoulder-wall-slides', { props: [{ wall: 92 }], keys: [
  k({ ...STAND(108), a: [{ fk: [110, -95] }, { fk: [114, -92] }] }, 1200, 300),
  k({ ...STAND(108), a: [{ fk: [-100, -98] }, { fk: [-104, -100] }] }, 1400, 400)] });
def('mob_shoulder-band-or-towel-pass-through', { props: [{ towel: 'hands' }], keys: [
  k({ ...STAND(120), a: [{ rfk: [120, 120] }] }, 1100, 150),
  k({ ...STAND(120), a: [{ rfk: [0, 0] }] }, 1000, 0),
  k({ ...STAND(120), a: [{ rfk: [-130, -130] }] }, 1000, 300),
  k({ ...STAND(120), a: [{ rfk: [0, 0] }] }, 1000, 0)] });
def('mob_shoulder-overhead-wall-reach', holdAnim({ hip: [140, AF - 64], t: -84, hd: -6, a: [{ fk: [-72, -76] }], l: [[142, AF], [138, AF]] }, [{ wall: 162 }]));
def('mob_shoulder-bridge-hold', holdAnim({ hip: [118, AF - 60], t: 155, a: [{ to: [66, AF], via: [60, AF - 40] }], l: [[150, AF]] }));
def('mob_hip-active-straight-leg-raise', { keys: [
  k(lying({ a: [{ fk: [4, 0] }], l: [{ fk: [-4, -4] }, { fk: [0, 0] }], pt: true }), 1200, 200),
  k(lying({ a: [{ fk: [4, 0] }], l: [{ fk: [-78, -78] }, { fk: [0, 0] }], pt: true }), 1000, 400)] });
def('mob_hip-seated-pike-fold', { keys: [
  k({ hip: [96, AF - 6], t: -80, a: [{ rfk: [110, 110] }], l: [{ fk: [0, 0] }], pt: true }, 2000, 300),
  k({ hip: [96, AF - 6], t: -24, hd: 20, a: [[160, AF - 8]], l: [{ fk: [0, 0] }], pt: true }, 2400, 1800)] });
def('mob_hip-pike-leg-lifts', { keys: [
  k({ hip: [96, AF - 6], t: -78, a: [[124, AF]], l: [{ fk: [0, 0] }], pt: true }, 800, 300),
  k({ hip: [96, AF - 6], t: -74, a: [[124, AF]], l: [{ fk: [-14, -14] }], pt: true }, 600, 500)] });
def('mob_hip-pancake-fold', holdAnim({ hip: [96, AF - 6], t: -14, hd: 20, a: [[162, AF - 4]], l: [{ fk: [2, 2] }], pt: true }));
def('mob_squat-assisted-deep-squat-hold', holdAnim({ hip: [96, AF - 28], t: -62, a: [[176, AF - 84], [174, AF - 84]], l: [[122, AF], [118, AF]] }, [{ pole: 178 }]));
def('mob_squat-deep-squat-hold', holdAnim({ hip: [98, AF - 26], t: -60, a: [{ rfk: [70, 40] }], l: [[122, AF], [118, AF]] }));
def('mob_squat-cossack-squat', { keys: [
  k({ hip: [102, AF - 34], t: -62, a: [{ rfk: [80, 88] }], l: [[120, AF], [162, AF]] }, 1200, 400),
  k({ hip: [138, AF - 50], t: -80, a: [{ rfk: [80, 88] }], l: [[120, AF], [162, AF]] }, 1000, 200),
  k({ hip: [152, AF - 34], t: -72, a: [{ rfk: [80, 88] }], l: [[120, AF], [164, AF]] }, 1000, 400),
  k({ hip: [138, AF - 50], t: -80, a: [{ rfk: [80, 88] }], l: [[120, AF], [162, AF]] }, 1000, 200)] });

/* ---------- Warm-up drills & cool-down stretches (keyed by `drill-<slug of name>`) ---------- */
const drill = (name, spec) => { ANIM[`drill-${slugify(name)}`] = typeof spec === 'string' ? ANIM[spec] : spec; };
const drillAnimId = name => (ANIM[`drill-${slugify(name)}`] ? `drill-${slugify(name)}` : null);

const quad = (o = {}) => ({ hip: [80, AF - 37], sh: [130, AF - 49], a: [[130, AF]], l: [{ to: [48, AF - 3], via: [80, AF - 4] }], ...o });
// back knee on the floor under/behind the hip, front foot planted ahead
const halfKneel = (hip, o = {}) => ({ hip, t: -88, a: [{ rfk: [160, 170] }], l: [{ to: [150, AF], via: [146, AF - 40] }, { to: [hip[0] - 36, AF - 3], via: [hip[0] - 6, AF - 4] }], ...o });

drill('Pulse raiser — jumping jacks or march in place', { keys: [
  k({ ...STAND(120), a: [{ rfk: [176, 180] }, { rfk: [184, 180] }], l: [[122, AF], [118, AF]] }, 260, 60),
  k({ hip: [120, AF - 72], t: -90, a: [{ rfk: [-8, -4] }, { rfk: [8, 4] }], l: [[132, AF - 7], [108, AF - 7]], pt: true }, 260, 60)] });
drill('Wrist circles', { keys: [
  k({ ...STAND(110), a: [{ fk: [70, -15] }, { fk: [74, -10] }] }, 350, 0),
  k({ ...STAND(110), a: [{ fk: [70, 25] }, { fk: [74, 30] }] }, 350, 0),
  k({ ...STAND(110), a: [{ fk: [70, 5] }, { fk: [74, 10] }] }, 350, 0)] });
drill('Wrist rocks — palms down', { keys: [k(quad(), 900, 300), k(quad({ hip: [90, AF - 38], sh: [142, AF - 46] }), 900, 400)] });
drill('Wrist rocks — backs of hands', { keys: [k(quad(), 900, 300), k(quad({ hip: [88, AF - 38], sh: [138, AF - 47] }), 900, 400)] });
drill('Arm circles', { keys: [
  k({ ...STAND(120), a: [{ rfk: [180, 180] }] }, 350, 0),
  k({ ...STAND(120), a: [{ rfk: [90, 90] }] }, 350, 0),
  k({ ...STAND(120), a: [{ rfk: [0, 0] }] }, 350, 0),
  k({ ...STAND(120), a: [{ rfk: [-90, -90] }] }, 350, 0)] });
drill('Scapular push-ups', (() => {
  const H = handUnder([38, AF], AF);
  const p = d => ({ ...solveBody([38, AF], H, d), a: [H], l: [[38, AF]] });
  return { keys: [k(p(ARM - 1), 700, 200), k(p(ARM - 7), 700, 300)] };
})());
drill('Band pull-aparts', { keys: [k({ ...STAND(120), a: [{ rfk: [90, 90] }] }, 700, 200), k({ ...STAND(120), a: [{ rfk: [-60, -60] }] }, 700, 400)] });
drill('Wall slides', 'mob_shoulder-wall-slides');
drill('Elbow pit rotations', { keys: [k(quad(), 700, 200), k(quad({ a: [{ to: [130, AF], via: [118, AF - 26] }] }), 700, 200)] });
drill('Biceps & triceps pumps', { keys: [k({ ...STAND(120), a: [{ fk: [92, 92] }, { fk: [96, 96] }] }, 400, 50), k({ ...STAND(120), a: [{ fk: [92, -60] }, { fk: [96, -55] }] }, 400, 50)] });
drill('Cat–cow', { keys: [k(quad({ hd: 28, hip: [80, AF - 34] }), 1300, 400), k(quad({ hd: -24, hip: [80, AF - 41], sh: [130, AF - 46] }), 1300, 400)] });
drill('Bird dog', { keys: [
  k(quad(), 1000, 300),
  k(quad({ a: [{ fk: [-4, -4] }, [130, AF]], l: [{ to: [48, AF - 3], via: [80, AF - 4] }, { fk: [180, 180] }] }), 1000, 900)] });
drill('Leg swings', { props: [{ pole: 172 }], keys: [
  k({ ...STAND(120), a: [[170, AF - 112], { rfk: [184, 180] }], l: [{ fk: [48, 54] }, [118, AF]] }, 650, 0),
  k({ ...STAND(120), a: [[170, AF - 112], { rfk: [184, 180] }], l: [{ fk: [124, 130] }, [118, AF]] }, 650, 0)] });
drill('90/90 hip switches', { keys: [
  k({ hip: [100, AF - 6], t: -86, a: [[80, AF]], l: [{ to: [146, AF], via: [128, AF - 36] }] }, 1100, 300),
  k({ hip: [100, AF - 6], t: -80, a: [[80, AF]], l: [{ to: [150, AF], via: [136, AF - 12] }] }, 1100, 300)] });
drill('Ankle rocks', { keys: [
  k(halfKneel([106, AF - 34]), 900, 200),
  k(halfKneel([114, AF - 33], { l: [{ to: [150, AF], via: [166, AF - 28] }, { to: [78, AF - 3], via: [108, AF - 4] }] }), 900, 400)] });
drill('Slow bodyweight squats', 'squat-bodyweight-squat');

drill('Child’s pose lat stretch', holdAnim({ hip: [72, AF - 26], sh: [118, AF - 18], hd: 15, a: [[168, AF - 2]], l: [{ to: [40, AF - 3], via: [98, AF - 4] }] }));
drill('Doorway chest stretch', holdAnim({ hip: [124, AF - 64], t: -80, a: [{ to: [94, AF - 116], via: [100, AF - 100] }, { rfk: [184, 180] }], l: [[140, AF], [112, AF]] }, [{ pole: 92 }]));
drill('Wrist flexor & extensor stretch', holdAnim({ ...STAND(110), a: [{ rfk: [90, 92] }, { rfk: [80, 40] }] }));
drill('Overhead triceps stretch', holdAnim({ ...STAND(120), a: [{ rfk: [8, 196] }, { rfk: [30, 150] }] }));
drill('Thread the needle', holdAnim(quad({ sh: [124, AF - 22], hd: 20, a: [{ fk: [160, 180] }, [132, AF]] })));
drill('Hip-flexor lunge stretch', holdAnim(halfKneel([112, AF - 33], { l: [{ to: [158, AF], via: [154, AF - 40] }, { to: [64, AF - 3], via: [96, AF - 4] }] })));
drill('Pigeon stretch', holdAnim({ hip: [96, AF - 22], t: -78, a: [[112, AF], [108, AF]], l: [{ to: [100, AF - 4], via: [136, AF - 6] }, { fk: [176, 180] }] }));
drill('Seated pike stretch', 'mob_hip-seated-pike-fold');
drill('Standing quad stretch', holdAnim({ ...STAND(120), a: [{ rfk: [200, 196] }, { rfk: [184, 180] }], l: [{ rfk: [178, -22] }, [118, AF]] }));

/* ---------- Clearer motion for subtle drills ---------- */
drill('Wrist circles', { keys: [
  k({ ...STAND(110), a: [{ fk: [70, -40] }, { fk: [74, -35] }] }, 380, 0),
  k({ ...STAND(110), a: [{ fk: [70, 40] }, { fk: [74, 45] }] }, 380, 0)] });
drill('Wrist rocks — palms down', { keys: [k(quad({ hip: [72, AF - 38], sh: [120, AF - 47] }), 900, 250), k(quad({ hip: [94, AF - 38], sh: [146, AF - 44] }), 900, 350)] });
drill('Wrist rocks — backs of hands', { keys: [k(quad({ hip: [72, AF - 38], sh: [120, AF - 47] }), 900, 250), k(quad({ hip: [92, AF - 38], sh: [144, AF - 45] }), 900, 350)] });
drill('Scapular push-ups', (() => {
  const H = handUnder([38, AF], AF);
  const p = d => ({ ...solveBody([38, AF], H, d), a: [H], l: [[38, AF]] });
  return { keys: [k(p(ARM - 1), 650, 200), k(p(ARM - 12), 650, 300)] };
})());
drill('Elbow pit rotations', { keys: [
  k(quad(), 600, 150),
  k(quad({ hip: [84, AF - 34], sh: [134, AF - 38], a: [{ to: [130, AF], via: [112, AF - 22] }] }), 700, 150),
  k(quad(), 600, 150),
  k(quad({ hip: [76, AF - 34], sh: [126, AF - 38], a: [{ to: [130, AF], via: [146, AF - 22] }] }), 700, 150)] });
drill('Cat–cow', { keys: [
  k(quad({ hip: [80, AF - 47], sh: [130, AF - 49], hd: 45 }), 1400, 500),
  k(quad({ hip: [80, AF - 30], sh: [130, AF - 42], hd: -40 }), 1400, 500)] });
drill('90/90 hip switches', { keys: [
  k({ hip: [100, AF - 6], t: -86, a: [[80, AF]], l: [{ to: [146, AF], via: [124, AF - 40] }] }, 1000, 300),
  k({ hip: [100, AF - 6], t: -72, a: [[80, AF]], l: [{ to: [128, AF], via: [146, AF - 6] }] }, 1000, 300)] });
drill('Ankle rocks', { keys: [
  k(halfKneel([104, AF - 34]), 900, 200),
  k(halfKneel([122, AF - 32], { l: [{ to: [150, AF], via: [174, AF - 26] }, { to: [86, AF - 3], via: [116, AF - 4] }] }), 900, 400)] });
def('pull-scapular-pull-up', { props: [{ bar: BAR }], keys: [k(hang(), 700, 300), k(hang({ hip: [BAR[0] - 2, BAR[1] + ARM + SEG.torso - 14] }), 700, 500)] });
def('handstand-wall-toe-pulls', { props: [{ wall: 167 }], keys: [
  k(HS(150, { hip: [156, AF - 99], t: 95, f: -1, l: [{ fk: [-84, -84] }] }), 900, 600),
  k(HS(150, { hip: [152, AF - 99], t: 92, f: -1, l: [{ fk: [-104, -104] }] }), 900, 1400)] });
def('mob_hip-pike-leg-lifts', { keys: [
  k({ hip: [96, AF - 6], t: -78, a: [[124, AF]], l: [{ fk: [0, 0] }], pt: true }, 800, 300),
  k({ hip: [96, AF - 6], t: -72, a: [[124, AF]], l: [{ fk: [-24, -24] }], pt: true }, 600, 500)] });

/* ---------- Holds: show getting into the position, holding it, and coming out ---------- */
const hangAt = bar => ({ hip: [bar[0] - 2, bar[1] + ARM - 1 + SEG.torso], t: -90, a: [bar, [bar[0] - 4, bar[1]]], l: [{ rfk: [178, 180] }], pt: true });
const pikeFloor = (hx, o = {}) => ({ hip: [hx - 14, AF - 60], sh: [hx, AF - 49], a: [[hx, AF], [hx - 3, AF]], l: [[hx - 40, AF], [hx - 43, AF]], ...o });
const lsitSeat = { hip: [116, AF - 6], t: -85, a: [LH, [LH[0] - 3, LH[1]]], l: [{ fk: [0, 0] }], pt: true };
const ENTRY = {
  'home_pull-towel-pulldown-isometric': kneelTall({ a: [{ rfk: [0, 0] }, { rfk: [-6, -6] }] }),
  'pull-dead-hang': { hip: [123, AF - 62], t: -90, a: [BAR, [BAR[0] - 4, BAR[1]]], l: [[126, AF], [120, AF]] },
  'pull-flexed-arm-hang': hang(),
  'dips-support-hold': dipBottom(),
  'dips-ring-support-hold': dipBottom(),
  'core-plank': { hip: [110, AF - 36], sh: [153, AF - 29], a: [{ fk: [90, 0] }], l: [{ to: [60, AF - 3], via: [105, AF - 4] }] },
  'core-tuck-hollow-hold': lying({ a: [{ fk: [4, 0] }], l: [{ fk: [0, 0] }] }),
  'core-hollow-body-hold': lying({ a: [{ fk: [4, 0] }], l: [{ fk: [0, 0] }] }),
  'handstand-pike-hold-on-box': { hip: [100, AF - 80], t: 60, a: [[117, AF]], l: [[68, AF - 50]] },
  'handstand-chest-to-wall-handstand': pikeFloor(150, { f: -1 }),
  'handstand-freestanding-handstand': pikeFloor(120),
  'handstand-long-handstand-hold': pikeFloor(120),
  'lsit-foot-supported-l-sit': lsitSeat,
  'lsit-tuck-l-sit': lsitSeat,
  'lsit-one-leg-l-sit': lsitSeat,
  'lsit-l-sit': lsitSeat,
  'lsit-v-sit-progression': { ...lsitSeat, hip: [126, AF - 6], a: [[110, AF - 16], [107, AF - 16]] },
  'frontlever-inverted-tuck-hang': hangAt(LBAR),
  'frontlever-tuck-front-lever': hangAt(LBAR),
  'frontlever-advanced-tuck-front-lever': hangAt(LBAR),
  'frontlever-one-leg-front-lever': hangAt(LBAR),
  'frontlever-straddle-front-lever': hangAt(LBAR),
  'frontlever-full-front-lever': hangAt(LBAR),
  'backlever-german-hang': hangAt([120, 22]),
  'backlever-tuck-back-lever': hangAt([124, 22]),
  'backlever-advanced-tuck-back-lever': hangAt([124, 22]),
  'backlever-straddle-back-lever': hangAt([124, 22]),
  'backlever-full-back-lever': hangAt([124, 22]),
  'planche-planche-lean': { ...solveBody([43, AF], [126, AF], ARM - 1), a: [[126, AF]], l: [[43, AF]] },
  'planche-frog-stand': { hip: [98, AF - 40], sh: [136, AF - 50], a: [[130, AF]], l: [[100, AF]] },
  'planche-tuck-planche': { hip: [98, AF - 62], sh: [140, AF - 40], hd: 10, a: [{ to: [132, AF], via: [120, AF - 22] }], l: [{ to: [100, AF - 34], via: [128, AF - 26] }] },
  'planche-advanced-tuck-planche': { hip: [98, AF - 62], sh: [140, AF - 40], hd: 10, a: [{ to: [132, AF], via: [120, AF - 22] }], l: [{ to: [100, AF - 34], via: [128, AF - 26] }] },
  'planche-straddle-planche': { ...solveBody([43, AF], [132, AF], ARM - 1), a: [[132, AF]], l: [[43, AF]] },
  'mob_shoulder-overhead-wall-reach': { hip: [140, AF - 64], t: -90, a: [{ rfk: [176, 180] }], l: [[142, AF], [138, AF]] },
  'mob_shoulder-bridge-hold': { hip: [118, AF - 8], t: 180, a: [{ to: [66, AF], via: [60, AF - 40] }], l: [[150, AF]] },
  'mob_hip-pancake-fold': { hip: [96, AF - 6], t: -86, a: [{ rfk: [150, 150] }], l: [{ fk: [2, 2] }], pt: true },
  'mob_squat-assisted-deep-squat-hold': { hip: [118, AF - 64], t: -90, a: [[176, AF - 112], [174, AF - 112]], l: [[122, AF], [118, AF]] },
  'mob_squat-deep-squat-hold': { ...STAND(118), a: [{ rfk: [90, 90] }], l: [[122, AF], [118, AF]] },
  'drill-child-s-pose-lat-stretch': quad(),
  'drill-doorway-chest-stretch': { hip: [118, AF - 64], t: -90, a: [{ to: [94, AF - 116], via: [100, AF - 100] }, { rfk: [184, 180] }], l: [[122, AF], [114, AF]] },
  'drill-wrist-flexor-extensor-stretch': STAND(110),
  'drill-overhead-triceps-stretch': STAND(120),
  'drill-thread-the-needle': quad(),
  'drill-hip-flexor-lunge-stretch': halfKneel([98, AF - 34], { l: [{ to: [158, AF], via: [150, AF - 44] }, { to: [62, AF - 3], via: [92, AF - 4] }] }),
  'drill-pigeon-stretch': { hip: [96, AF - 22], t: -92, a: [{ rfk: [170, 170] }], l: [{ to: [100, AF - 4], via: [136, AF - 6] }, { fk: [176, 180] }] },
  'drill-standing-quad-stretch': STAND(120),
};
ENTRY['planche-planche-lean'] = { hip: [96, AF - 40], sh: [126, AF - 49], a: [[126, AF]], l: [{ to: [43, AF], via: [70, AF - 34] }] };
ANIM['pull-dead-hang'].keys[0].p = hang({ l: [{ rfk: [172, 228] }] }); // knees bent so the feet clearly leave the floor
for (const [id, from] of Object.entries(ENTRY)) {
  const spec = ANIM[id];
  if (!spec || spec.keys.length !== 1) continue;
  const hold = spec.keys[0].p;
  // ease in (1.1 s) → hold (3 s) → ease out (0.9 s) → pause at the start (0.6 s)
  ANIM[id] = { ...spec, keys: [k(from, 900, 600), k(hold, 1100, 3000)] };
}
// The pigeon stretch reads better folding forward over the front leg.
ANIM['drill-pigeon-stretch'].keys[1] = k({ hip: [96, AF - 18], t: -40, hd: 20, a: [[150, AF], [146, AF]], l: [{ to: [100, AF - 4], via: [136, AF - 6] }, { fk: [176, 180] }] }, 1400, 3000);

/* ---------- compile & render ---------- */
const NS = 'http://www.w3.org/2000/svg';
const COMPILED = {};
function compiled(id) {
  if (COMPILED[id]) return COMPILED[id];
  const spec = ANIM[id];
  if (!spec) return null;
  const keys = spec.keys.map(x => ({ ...x, n: norm(x.p) }));
  const total = keys.length > 1 ? keys.reduce((a, x) => a + x.ms + x.hold, 0) : 0;
  const c = { ...spec, keys, total };
  c.view = fitView(c);
  return (COMPILED[id] = c);
}

/* Crop the view to the figure's full range of motion (+ props), keeping the floor at the bottom and a 6:5 frame. */
function fitView(c) {
  const pts = [];
  const poses = c.keys.length > 1 ? c.keys.flatMap((kk, i) => [kk.n, lerpPose(c.keys[(i - 1 + c.keys.length) % c.keys.length].n, kk.n, 0.5)]) : [c.keys[0].n];
  for (const P of poses) {
    const S = solve(P);
    pts.push(S.hip, S.sh, [S.head[0] - SEG.head, S.head[1] - SEG.head], [S.head[0] + SEG.head, S.head[1] + SEG.head]);
    [...S.arms, ...S.legs].forEach(l => pts.push(...l));
  }
  let x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0]));
  let y0 = Math.min(...pts.map(p => p[1]));
  for (const p of c.props || []) {
    if (p.bar) { x0 = Math.min(x0, p.bar[0] - 34); x1 = Math.max(x1, p.bar[0] + (p.stand ? 50 : 34)); y0 = Math.min(y0, p.bar[1] - 6); }
    if (p.box) {
      const top = p.home === 'chair' ? p.box[1] - 46 : p.home === 'step' ? p.box[1] - p.box[3] * 0.9 : p.box[1] - 4;
      const right = p.home === 'step' ? p.box[0] + p.box[2] * 1.35 : p.box[0] + p.box[2] + (p.home === 'table' ? 6 : 0);
      x0 = Math.min(x0, p.box[0] - (p.home === 'table' ? 6 : 0)); x1 = Math.max(x1, right); y0 = Math.min(y0, top);
    }
    if (p.wall !== undefined) { x0 = Math.min(x0, p.wall); x1 = Math.max(x1, p.wall + 6); }
    if (p.pole !== undefined) { x0 = Math.min(x0, p.pole - 3); x1 = Math.max(x1, p.pole + 3); }
    if (p.post) { x0 = Math.min(x0, p.post[0] - 12); x1 = Math.max(x1, p.post[0] + (p.dip ? 44 : 12)); }
    if (p.ring) { x0 = Math.min(x0, p.ring[0] - 8); x1 = Math.max(x1, p.ring[0] + 8); y0 = Math.min(y0, p.ring[1] - 30); }
  }
  const pad = 12;
  x0 -= pad; x1 += pad; y0 -= pad;
  const y1 = AF + 6;
  const MIN_W = 185; // don't over-zoom small poses (lying, seated)
  if (x1 - x0 < MIN_W) { const c0 = (x0 + x1) / 2; x0 = c0 - MIN_W / 2; x1 = c0 + MIN_W / 2; }
  let w = x1 - x0, h = y1 - y0;
  const ratio = 6 / 5;
  if (w / h < ratio) { const nw = h * ratio; x0 -= (nw - w) / 2; w = nw; }
  else { const nh = w / ratio; y0 -= nh - h; h = nh; }
  return [x0, y0, w, h];
}

function poseAt(c, ms) {
  if (c.keys.length === 1) {
    const base = c.keys[0].n;
    const b = Math.sin(ms / 1700 * Math.PI * 2) * 0.9; // breathing
    return { ...base, hip: [base.hip[0], base.hip[1] + b], sh: [base.sh[0], base.sh[1] + b] };
  }
  let t = ms % c.total;
  for (let i = 0; i < c.keys.length; i++) {
    const cur = c.keys[i], prev = c.keys[(i - 1 + c.keys.length) % c.keys.length];
    if (t < cur.ms) return lerpPose(prev.n, cur.n, ease(t / cur.ms));
    t -= cur.ms;
    if (t < cur.hold) return cur.n;
    t -= cur.hold;
  }
  return c.keys[0].n;
}

function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, v);
  if (parent) parent.appendChild(e);
  return e;
}

/* At home (or with no pull-up bar), rows are done under a sturdy table gripping its edge.
   Grip heights above table height (high incline row) use a kitchen counter instead. */
function homeRows() {
  if (typeof state === 'undefined' || !state) return false;
  return !state.profile.equipment.pullup_bar || homeSetup();
}

function homeSetup() {
  return typeof state !== 'undefined' && !!state && String(state.profile.setup).startsWith('home');
}

function drawHomeRowProp(g, [x, y]) {
  if (y < AF - 100) {
    // kitchen counter: cabinet with a slightly overhanging worktop; the person grips the front edge
    el('rect', { x: x + 6, y: y + 4, width: 70, height: AF - y - 4, rx: 2, class: 'a-cabinet' }, g);
    el('line', { x1: x + 14, x2: x + 14, y1: y + 18, y2: AF - 10, class: 'a-cabinet-line' }, g);
    el('rect', { x: x - 3, y: y - 4, width: 82, height: 8, rx: 2, class: 'a-tabletop' }, g);
    return;
  }
  // table: the near edge is the grip; the person's chest is under the edge, head under the table
  const w = 78;
  el('line', { x1: x + 10, x2: x + 10, y1: y + 2, y2: AF, class: 'a-tableleg' }, g);
  el('line', { x1: x + w - 8, x2: x + w - 8, y1: y + 2, y2: AF, class: 'a-tableleg' }, g);
  el('rect', { x: x - 4, y: y - 4, width: w + 2, height: 7, rx: 2, class: 'a-tabletop' }, g);
}

/* Two solid chairs, one either side of you, hands on top of the backrests.
   Seen from the side, the far chair sits just behind the near one. */
function drawChairs(g, [x, y]) {
  const seatY = AF - 46, seatW = 40;
  for (const [dx, cls] of [[-4, 'a-chair-far'], [0, 'a-chair']]) {
    const bx = x + dx;
    el('line', { x1: bx, x2: bx, y1: y + 2, y2: AF, class: cls }, g);                       // back post + rear leg
    el('line', { x1: bx - 3, x2: bx + 6, y1: y + 2, y2: y + 2, class: cls }, g);             // top rail (grip)
    el('line', { x1: bx, x2: bx + seatW, y1: seatY, y2: seatY, class: cls + ' a-chair-seat' }, g); // seat
    el('line', { x1: bx + seatW - 2, x2: bx + seatW - 2, y1: seatY, y2: AF, class: cls }, g); // front leg
    el('line', { x1: bx, x2: bx, y1: y + 14, y2: seatY - 6, class: cls + ' a-chair-slat' }, g);
  }
}

/* Household stand-ins for a box [x, y, w, h] (top surface at y). */
function drawHomeBox(g, [x, y, w, h], kind) {
  if (kind === 'table') {
    el('line', { x1: x + 6, x2: x + 6, y1: y + 2, y2: AF, class: 'a-tableleg' }, g);
    el('line', { x1: x + w - 6, x2: x + w - 6, y1: y + 2, y2: AF, class: 'a-tableleg' }, g);
    el('rect', { x: x - 6, y: y - 3, width: w + 12, height: 7, rx: 2, class: 'a-tabletop' }, g);
  } else if (kind === 'step') {
    // bottom stair with the next one rising behind it
    el('rect', { x: x + w * 0.45, y: y - h * 0.9, width: w * 0.9, height: AF - (y - h * 0.9), class: 'a-step-back' }, g);
    el('rect', { x, y, width: w, height: AF - y, class: 'a-step' }, g);
    el('line', { x1: x, x2: x + w, y1: y + 1.5, y2: y + 1.5, class: 'a-tread' }, g);
    el('line', { x1: x + w * 0.45, x2: x + w * 1.35, y1: y - h * 0.9 + 1.5, y2: y - h * 0.9 + 1.5, class: 'a-tread' }, g);
  } else if (kind === 'chair') {
    // side view, backrest on the far (left) side so it never blocks the person
    el('line', { x1: x + 3, x2: x + 3, y1: y - 44, y2: AF, class: 'a-chair' }, g);
    el('line', { x1: x + w - 3, x2: x + w - 3, y1: y, y2: AF, class: 'a-chair' }, g);
    el('line', { x1: x, x2: x + w, y1: y + 1, y2: y + 1, class: 'a-chair a-chair-seat' }, g);
    el('line', { x1: x + 3, x2: x + 3, y1: y - 40, y2: y - 6, class: 'a-chair a-chair-slat' }, g);
  }
}

function drawProps(svg, c) {
  const g = el('g', { class: 'a-props' }, svg);
  const [vx, vy, vw] = c.view || [0, 0, 240, 200];
  el('line', { x1: vx, x2: vx + vw, y1: AF + 1.5, y2: AF + 1.5, class: 'a-floor' }, g);
  for (const p of c.props || []) {
    if (p.bar && p.stand && homeRows()) { drawHomeRowProp(g, p.bar); continue; }
    if (p.post && p.dip && homeSetup()) { drawChairs(g, p.post); continue; }
    if (p.bar) {
      el('line', { x1: p.bar[0] - 34, x2: p.bar[0] + 34, y1: p.bar[1], y2: p.bar[1], class: 'a-bar' }, g);
      if (p.stand) {
        el('line', { x1: p.bar[0] + 30, x2: p.bar[0] + 30, y1: p.bar[1], y2: AF, class: 'a-post' }, g);
      }
    }
    if (p.box && p.home && homeSetup()) drawHomeBox(g, p.box, p.home);
    else if (p.box) {
      el('rect', { x: p.box[0], y: p.box[1], width: p.box[2], height: p.box[3], rx: 3, class: 'a-box' }, g);
      el('line', { x1: p.box[0] + 2, x2: p.box[0] + p.box[2] - 2, y1: p.box[1] + 1.5, y2: p.box[1] + 1.5, class: 'a-box-top' }, g);
    }
    if (p.wall !== undefined) el('rect', { x: p.wall, y: vy, width: 6, height: AF - vy, class: 'a-wall' }, g);
    if (p.pole !== undefined) el('line', { x1: p.pole, x2: p.pole, y1: vy, y2: AF, class: 'a-post' }, g);
    if (p.post) {
      el('line', { x1: p.post[0] - 10, x2: p.post[0] + 10, y1: p.post[1] + 2, y2: p.post[1] + 2, class: 'a-bar' }, g);
      el('line', { x1: p.post[0] + (p.low ? 8 : 0), x2: p.post[0] + (p.low ? 8 : 0), y1: p.post[1] + 2, y2: AF, class: 'a-post' }, g);
      if (p.low) el('line', { x1: p.post[0] - 8, x2: p.post[0] - 8, y1: p.post[1] + 2, y2: AF, class: 'a-post' }, g);
    }
    if (p.ring) {
      el('line', { x1: p.ring[0], x2: p.ring[0], y1: vy, y2: p.ring[1] - 6, class: 'a-strap' }, g);
      el('circle', { cx: p.ring[0], cy: p.ring[1], r: 6, class: 'a-ring' }, g);
    }
    if (p.towel && Array.isArray(p.towel)) el('rect', { x: p.towel[0] - 14, y: p.towel[1] - 3, width: 28, height: 3, rx: 1, class: 'a-towel' }, g);
  }
}

function buildFigure(svg) {
  const g = el('g', { class: 'a-fig' }, svg);
  const mk = cls => el('line', { class: cls }, g);
  return {
    farLeg: [mk('a-far a-th'), mk('a-far a-sh'), mk('a-far a-foot')],
    farArm: [mk('a-far a-ua'), mk('a-far a-fa')],
    torso: mk('a-torso'),
    neck: mk('a-neck'),
    head: el('circle', { class: 'a-head', r: SEG.head - 1.5 }, g), // a little smaller, so the head sits apart from the body
    nearLeg: [mk('a-th'), mk('a-sh'), mk('a-foot')],
    nearArm: [mk('a-ua'), mk('a-fa')],
    towel: null,
  };
}

const setLine = (ln, a, b) => {
  ln.setAttribute('x1', a[0].toFixed(1)); ln.setAttribute('y1', a[1].toFixed(1));
  ln.setAttribute('x2', b[0].toFixed(1)); ln.setAttribute('y2', b[1].toFixed(1));
};

function drawFigure(F, P, c) {
  const S = solve(P);
  const leg = (parts, [hip, knee, ankle]) => {
    setLine(parts[0], hip, knee);
    setLine(parts[1], knee, ankle);
    const sa = angTo(knee, ankle);
    setLine(parts[2], ankle, vadd(ankle, dirv(S.pt ? sa : sa - 90 * S.f), S.pt ? 6 : 9));
  };
  const arm = (parts, [s, e, h]) => { setLine(parts[0], s, e); setLine(parts[1], e, h); };
  leg(F.farLeg, S.legs[1]);
  arm(F.farArm, S.arms[1]);
  setLine(F.torso, S.hip, S.sh);
  setLine(F.neck, S.sh, vadd(S.sh, dirv(angTo(S.sh, S.head)), SEG.neck - SEG.head + 2));
  F.head.setAttribute('cx', S.head[0].toFixed(1));
  F.head.setAttribute('cy', S.head[1].toFixed(1));
  leg(F.nearLeg, S.legs[0]);
  arm(F.nearArm, S.arms[0]);
  if (F.towel) setLine(F.towel, S.arms[0][2], vadd(S.arms[0][2], [0, -1], 1));
  if (F.pack) {
    const mid = lerpPt(S.hip, S.sh, 0.55);
    const back = vadd(mid, dirv(angTo(S.hip, S.sh) - 90 * S.f), 7);
    F.pack.setAttribute('x', (back[0] - 6).toFixed(1));
    F.pack.setAttribute('y', (back[1] - 9).toFixed(1));
  }
}

const LIVE = new Set();

/* mode 'hold' = show only the final held position (used while the person is actually holding). */
function animHTML(id, cls = '', label, mode = '') {
  return id && ANIM[id] ? `<div class="anim ${cls}" data-anim="${id}" data-cat="${EX[id]?.movement_pattern || 'mobility'}" ${mode ? `data-mode="${mode}"` : ''} role="img" aria-label="Animation of ${esc(label || EX[id]?.name || id)}"></div>` : '';
}

function holdOnly(c) {
  const last = c.keys[c.keys.length - 1];
  return { ...c, keys: [{ ...last, ms: 0, hold: 0 }], total: 0 };
}

function bindAnims(root = document) {
  root.querySelectorAll('[data-anim]').forEach(box => {
    if (box._fig) return;
    let c = compiled(box.dataset.anim);
    if (!c) return;
    if (box.dataset.mode === 'hold') c = holdOnly(c);
    const [vx, vy, vw, vh] = c.view || [0, 0, 240, 200];
    const svg = el('svg', { viewBox: `${vx} ${vy} ${vw} ${vh}`, preserveAspectRatio: 'xMidYMax meet' });
    box.appendChild(svg);
    drawProps(svg, c);
    box._fig = buildFigure(svg);
    if ((c.props || []).some(p => p.pack)) box._fig.pack = el('rect', { width: 12, height: 18, rx: 3, class: 'a-packrect' }, svg.querySelector('.a-fig'));
    box._c = c;
    box._t0 = performance.now();
    // Demos are instructional, so they play even when the OS asks to reduce motion.
    // People can switch them to still images in Settings.
    const play = !(typeof state !== 'undefined' && state?.profile.animations === false);
    drawFigure(box._fig, !play && c.keys.length > 1 ? c.keys[1].n : poseAt(c, 0), c);
    if (play) LIVE.add(box);
  });
  if (LIVE.size && !bindAnims.raf) bindAnims.raf = requestAnimationFrame(animLoop);
}

let lastFrame = 0;
function drawAll(now) {
  lastFrame = now;
  for (const box of LIVE) {
    if (!box.isConnected) { LIVE.delete(box); continue; }
    drawFigure(box._fig, poseAt(box._c, now - box._t0), box._c);
  }
}

function animLoop(now) {
  drawAll(now);
  bindAnims.raf = LIVE.size ? requestAnimationFrame(animLoop) : null;
}

// Fallback for browsers/kiosk shells that throttle requestAnimationFrame: keep ~25 fps with a timer.
setInterval(() => {
  const now = performance.now();
  if (LIVE.size && now - lastFrame > 80) drawAll(now);
}, 40);
