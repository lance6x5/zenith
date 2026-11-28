/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */

/* Compiles TRACKS + ALT_EXERCISES + CROSS_LINKS into the exercise graph.

   EX[id] = {
     id, name, type: 'reps' | 'hold',
     track, level,                       // position in its progression track (null for standalone alternatives)
     movement_pattern,                   // push | pull | legs | core | mobility
     required_equipment: [...],          // 'none' or keys of EQUIPMENT
     joint_stress: [...],                // keys of JOINTS
     prerequisite_ids: [...],            // all must be mastered before this exercise unlocks
     next_progression_ids: [...],        // exercises this one helps unlock
     regression_ids: [...],              // easier options in the same track
     alternative_ids: [...],             // equipment swaps
     target: { min, max, perSide },      // per-set range (reps, or seconds for holds)
     sets, cues, common_mistakes, video_url
   } */

const VIDEO_DIR = 'media/';
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const EX = {};
const TRACK_EX = {}; // track -> [ids in order]

(function buildCatalog() {
  for (const [track, T] of Object.entries(TRACKS)) {
    TRACK_EX[track] = [];
    T.steps.forEach((st, level) => {
      const id = `${track}-${slugify(st.name)}`;
      const eq = st.equipment || T.equipment || [];
      EX[id] = {
        id, name: st.name, type: st.type, track, level,
        movement_pattern: T.movement_pattern,
        required_equipment: eq.length ? eq : ['none'],
        joint_stress: st.joints || T.joints,
        prerequisite_ids: [], next_progression_ids: [], regression_ids: [], alternative_ids: st.alt || [],
        target: { min: st.min, max: st.max, perSide: !!st.perSide },
        sets: st.sets || null,
        cues: st.cues, common_mistakes: st.mistakes || [],
        placement: st.placement || [],
        video_url: `${VIDEO_DIR}${id}.mp4`,
      };
      TRACK_EX[track].push(id);
    });
    // linear links inside the track
    TRACK_EX[track].forEach((id, i, arr) => {
      if (i > 0) { EX[id].prerequisite_ids.push(arr[i - 1]); EX[id].regression_ids.push(arr[i - 1]); }
      if (i < arr.length - 1) EX[id].next_progression_ids.push(arr[i + 1]);
    });
  }

  for (const a of ALT_EXERCISES) {
    EX[a.id] = {
      id: a.id, name: a.name, type: a.type, track: null, level: null,
      movement_pattern: a.movement_pattern, required_equipment: ['none'], joint_stress: a.joints,
      prerequisite_ids: [], next_progression_ids: [], regression_ids: [], alternative_ids: [],
      target: { min: a.min, max: a.max, perSide: !!a.perSide }, sets: null,
      cues: a.cues, common_mistakes: a.mistakes, placement: [], video_url: `${VIDEO_DIR}${a.id}.mp4`,
    };
  }

  for (const [pre, post] of CROSS_LINKS) {
    if (!EX[pre] || !EX[post]) { console.warn('Bad cross link', pre, post); continue; }
    EX[post].prerequisite_ids.push(pre);
    EX[pre].next_progression_ids.push(post);
  }
})();

const exAt = (track, level) => EX[TRACK_EX[track]?.[level]];

/* Sanity checks: every reference resolves and the prerequisite graph is acyclic. Returns a list of problems. */
function validateCatalog() {
  const problems = [];
  for (const e of Object.values(EX)) {
    for (const key of ['prerequisite_ids', 'next_progression_ids', 'regression_ids', 'alternative_ids']) {
      e[key].forEach(id => { if (!EX[id]) problems.push(`${e.id}.${key} → missing ${id}`); });
    }
    e.required_equipment.forEach(q => { if (q !== 'none' && !EQUIPMENT[q]) problems.push(`${e.id} needs unknown equipment ${q}`); });
    e.joint_stress.forEach(j => { if (!JOINTS[j]) problems.push(`${e.id} has unknown joint ${j}`); });
    if (e.cues.length < 2 || e.cues.length > 3) problems.push(`${e.id} should have 2–3 cues`);
  }
  const state = {};
  const visit = id => {
    if (state[id] === 1) { problems.push(`cycle through ${id}`); return; }
    if (state[id] === 2) return;
    state[id] = 1;
    EX[id].prerequisite_ids.forEach(visit);
    state[id] = 2;
  };
  Object.keys(EX).forEach(visit);
  return problems;
}

(() => { const p = validateCatalog(); if (p.length) console.warn('Exercise catalog problems:', p); })();
