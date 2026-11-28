/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */

/* Program content. TRACKS are authored compactly as ordered progressions; js/catalog.js compiles them
   into the exercise graph (EX) with explicit ids, prerequisite_ids, next_progression_ids, etc.

   Track fields:  name, label, movement_pattern (push|pull|legs|core|mobility), joints (default joint_stress),
                  equipment (default required_equipment), rest (s), sets (optional override)
   Step fields:   name, type ('reps'|'hold'), min, max (target range per set; seconds for holds), perSide,
                  equipment / joints (overrides), cues (2–3 joint-safety bullets), mistakes,
                  alt (alternative exercise ids when equipment is missing),
                  placement (any-of list of {m: testId, min} — placement test results that prove mastery) */

const JOINTS = { wrists: 'Wrists', shoulders: 'Shoulders', elbows: 'Elbows', lower_back: 'Lower back', hips: 'Hips', knees: 'Knees' };

const EQUIPMENT = {
  pullup_bar: { name: 'Pull-up bar', hint: 'Doorway bar, park bar or sturdy branch. Strongly recommended.' },
  dip_bars: { name: 'Dip bars or two sturdy chairs', hint: 'Parallel bars, a dip station, or two solid chairs back-to-back.' },
  rings: { name: 'Gymnastic rings', hint: 'Optional — unlocks ring variations later on.' },
  bands: { name: 'Resistance bands', hint: 'Loop bands for warm-ups and shoulder mobility.' },
  parallettes: { name: 'Parallettes', hint: 'Easier on the wrists; needed for deficit handstand push-ups.' },
};

/* Training setups. "Home" assumes only ordinary household things: floor, a wall, a sturdy table,
   two solid chairs and a towel — no specialised equipment. */
const SETUPS = {
  home: {
    name: 'Home — no equipment', icon: '🏠',
    desc: 'Floor, a wall, a sturdy table, two solid chairs and a towel. Pulling uses table rows and towel / floor-slide pulls.',
    equipment: { pullup_bar: false, dip_bars: true, rings: false, bands: false, parallettes: false },
  },
  home_bar: {
    name: 'Home + pull-up bar', icon: '🏠',
    desc: 'Everything above plus a doorway pull-up bar (about $25) — unlocks pull-ups, muscle-ups and levers.',
    equipment: { pullup_bar: true, dip_bars: true, rings: false, bands: false, parallettes: false },
  },
  gym: {
    name: 'Gym or park', icon: '🏋️',
    desc: 'Pull-up bar, dip bars, rings, resistance bands and parallettes.',
    equipment: { pullup_bar: true, dip_bars: true, rings: true, bands: true, parallettes: true },
  },
};

/* Household items an exercise uses at home (matched against exercise ids). */
const HOUSEHOLD = [
  [/^row-/, 'a sturdy table (or low bar)'],
  [/^dips-(support|negative-dip|dip$|pause|weighted)/, 'two solid chairs'],
  [/^push-(high-incline|low-incline|decline|incline-one)/, 'a table, step or chair'],
  [/^(handstand-(chest|wall|toe)|vpush-(wall|partial|deficit))/, 'a clear wall'],
  [/^handstand-pike|^vpush-elevated/, 'a chair or step'],
  [/^vpush-deficit/, 'two stacks of sturdy books'],
  [/^squat-(box|bulgarian|box-pistol)/, 'a chair or step'],
  [/^squat-assisted|^mob_squat-assisted/, 'a door frame to hold'],
  [/^hinge-(single-leg-hip-thrust)/, 'a sofa or bench'],
  [/^hinge-sliding/, 'a towel on a smooth floor'],
  [/^hinge-nordic/, 'a sofa to anchor your feet'],
  [/^core-dragon/, 'a bench or sturdy sofa'],
  [/^home_pull-(towel|floor|archer)/, 'a towel'],
  [/^mob_shoulder-band/, 'a towel'],
  [/^mob_shoulder-(wall|overhead)/, 'a clear wall'],
  [/^lsit-/, 'two chairs or books (optional)'],
];

const TRACKS = {
  push: {
    name: 'Push-up', label: 'Horizontal push', movement_pattern: 'push', joints: ['wrists', 'shoulders', 'elbows'], rest: 90,
    steps: [
      { name: 'Wall push-up', type: 'reps', min: 10, max: 20, placement: [{ m: 'pushups', min: 1 }],
        cues: ['Hands at shoulder height, fingers spread to share load across the wrist', 'Elbows about 45° from the body to protect the shoulders', 'Body in one straight line — squeeze glutes'],
        mistakes: ['Hips sagging toward the wall', 'Only bending the elbows a few centimetres'] },
      { name: 'High incline push-up', type: 'reps', min: 8, max: 15, placement: [{ m: 'pushups', min: 3 }],
        cues: ['Hands on a sturdy counter or table edge', 'Elbows track back at 45°, not flared to 90°', 'Push the floor away at the top to keep shoulders healthy'],
        mistakes: ['Flaring elbows straight out', 'Head dropping before the chest'] },
      { name: 'Low incline push-up', type: 'reps', min: 8, max: 15, placement: [{ m: 'pushups', min: 6 }],
        cues: ['Hands on a bench or step, directly under the shoulders', 'Lower in 2 seconds — control protects the elbows', 'Full range, chest to the edge'],
        mistakes: ['Shortening the range as you tire', 'Hands too far forward of the shoulders'] },
      { name: 'Push-up', type: 'reps', min: 5, max: 15, placement: [{ m: 'pushups', min: 15 }],
        cues: ['Hands under shoulders, fingers spread, press through the whole palm', 'Elbows 30–45° from your sides', 'Chest to a fist-height from the floor, then push fully away'],
        mistakes: ['Sagging hips or piked bum', 'Elbows flared to 90°', 'Half reps that never reach the bottom'] },
      { name: 'Decline push-up', type: 'reps', min: 6, max: 12, placement: [{ m: 'pushups', min: 25 }],
        cues: ['Feet on a chair, hands on the floor', 'Keep the neck neutral — look slightly ahead of the hands', 'More shoulder load: stop if the front of the shoulder pinches'],
        mistakes: ['Hips piking up to make it easier', 'Neck craning toward the floor'] },
      { name: 'Diamond push-up', type: 'reps', min: 5, max: 12, placement: [{ m: 'pushups', min: 35 }], joints: ['wrists', 'elbows'],
        cues: ['Hands together under the chest, thumbs and index fingers touching', 'Elbows travel back along the ribs — not out', 'Warm up wrists first; widen the hands slightly if they ache'],
        mistakes: ['Elbows flaring wide', 'Wrists collapsing — weight only on the heel of the hand'] },
      { name: 'Archer push-up', type: 'reps', min: 3, max: 8, perSide: true,
        cues: ['Very wide hands; bend one arm while the other stays straight', 'Turn the straight-arm fingers out to protect the elbow', 'Alternate sides — count reps per side'],
        mistakes: ['Bending the "straight" arm', 'Rotating the hips toward the working side'] },
      { name: 'Pseudo planche push-up', type: 'reps', min: 5, max: 10,
        cues: ['Hands by the waist, fingers turned out', 'Lean so shoulders stay ahead of the hands; push the upper back up (protract)', 'Heavy wrist load — always do the full wrist warm-up first'],
        mistakes: ['Losing the forward lean at the bottom', 'Shoulder blades pinching together'] },
      { name: 'Incline one-arm push-up', type: 'reps', min: 3, max: 8, perSide: true,
        cues: ['One hand on a bench, feet wide, free arm behind your back', 'Working elbow stays close to the body', 'Hips square to the floor'],
        mistakes: ['Twisting the torso', 'Feet too narrow'] },
      { name: 'One-arm push-up', type: 'reps', min: 1, max: 5, perSide: true,
        cues: ['Feet wide, working hand under the chest', 'Squeeze glutes, abs and grip to stay rigid', 'Slow, controlled reps — quality over quantity'],
        mistakes: ['Rotating the hips', 'Elbow flaring out to the side'] },
    ],
  },

  pull: {
    name: 'Pull-up', label: 'Vertical pull', movement_pattern: 'pull', joints: ['shoulders', 'elbows'], equipment: ['pullup_bar'], rest: 120,
    steps: [
      { name: 'Dead hang', type: 'hold', min: 15, max: 40, placement: [{ m: 'deadhang', min: 30 }, { m: 'pullups', min: 1 }],
        cues: ['Full grip, thumbs around the bar', 'Relax into the hang but keep a slight shoulder engagement', 'Step down rather than dropping'],
        mistakes: ['Holding your breath', 'Gripping only with the fingertips'] },
      { name: 'Scapular pull-up', type: 'reps', min: 6, max: 12, placement: [{ m: 'pullups', min: 1 }],
        cues: ['From a dead hang, pull shoulder blades down and back — arms stay straight', 'Pause 1 second at the top', 'Lower slowly to a full hang'],
        mistakes: ['Bending the elbows', 'Swinging the legs to get up'] },
      { name: 'Flexed-arm hang', type: 'hold', min: 10, max: 30, placement: [{ m: 'pullups', min: 2 }],
        cues: ['Step up so the chin is over the bar', 'Chest up, shoulders pulled down away from the ears', 'Lower slowly when you can no longer hold'],
        mistakes: ['Chin poking forward over the bar', 'Dropping fast at the end'] },
      { name: 'Negative pull-up', type: 'reps', min: 3, max: 6, placement: [{ m: 'pullups', min: 3 }],
        cues: ['Step up to the top position', 'Lower for a full 5 seconds to a dead hang', 'Keep shoulders engaged all the way down to protect the joint'],
        mistakes: ['Dropping through the bottom half', 'Jumping so high you skip the top'] },
      { name: 'Chin-up', type: 'reps', min: 3, max: 8, placement: [{ m: 'pullups', min: 6 }],
        cues: ['Palms facing you, shoulder-width', 'Start each rep from a full hang', 'Lower in 2–3 seconds — easy on the elbows'],
        mistakes: ['Kipping or swinging', 'Not reaching a full dead hang'] },
      { name: 'Pull-up', type: 'reps', min: 4, max: 12, placement: [{ m: 'pullups', min: 12 }],
        cues: ['Palms away, slightly wider than shoulders', 'Drive elbows down toward your back pockets', 'Full hang between reps, no bouncing'],
        mistakes: ['Reaching with the chin instead of pulling the chest up', 'Half reps from bent arms'] },
      { name: 'Chest-to-bar pull-up', type: 'reps', min: 3, max: 8,
        cues: ['Pull higher: upper chest touches the bar', 'Lean back slightly at the top', 'Keep elbows in line with the wrists'],
        mistakes: ['Kicking the legs to get higher', 'Pulling with the neck'] },
      { name: 'L-sit pull-up', type: 'reps', min: 3, max: 8,
        cues: ['Legs straight out at 90° for every rep', 'Tuck the knees if you cannot hold the L', 'Control the descent'],
        mistakes: ['Legs drooping mid-rep', 'Rounding the back to cheat the L'] },
      { name: 'Archer pull-up', type: 'reps', min: 2, max: 6, perSide: true,
        cues: ['Wide grip; pull toward one hand, the other arm straightens', 'Straight-arm elbow soft, not hyperextended', 'Alternate sides'],
        mistakes: ['Using the straight arm to help pull', 'Rushing the descent'] },
      { name: 'One-arm negative', type: 'reps', min: 1, max: 4, perSide: true,
        cues: ['Pull up with both arms, release one', 'Lower as slowly as possible (5s+)', 'Max 2–3 sessions a week — elbows need recovery'],
        mistakes: ['Free-falling the last third', 'Doing too much volume'] },
    ],
  },

  row: {
    name: 'Row', label: 'Horizontal pull', movement_pattern: 'pull', joints: ['shoulders', 'elbows'], rest: 90,
    steps: [
      { name: 'High incline row', type: 'reps', min: 8, max: 15, placement: [{ m: 'pullups', min: 1 }, { m: 'deadhang', min: 30 }],
        cues: ['Grip a sturdy bar, rings, or the edge of a fixed kitchen counter at chest height', 'Body straight, leaning back 30–45°', 'Squeeze shoulder blades together — not up to the ears'],
        mistakes: ['Hips sagging', 'Shrugging the shoulders'] },
      { name: 'Bent-knee inverted row', type: 'reps', min: 8, max: 15, placement: [{ m: 'pullups', min: 2 }],
        cues: ['Bar at waist height, knees bent, feet flat', 'No bar? Lie under a sturdy table and grip its edge', 'Pull chest to the bar with hips up'],
        mistakes: ['Pulling with the neck', 'Hips dropping on the way up'] },
      { name: 'Inverted row', type: 'reps', min: 8, max: 15, placement: [{ m: 'pullups', min: 5 }],
        cues: ['Under a low bar or a sturdy table, legs straight, body like a plank', 'Elbows about 45° from the body; pull your chest to the bar or table edge', 'Lower in 2 seconds to straight arms'],
        mistakes: ['Chest not reaching the bar / table edge', 'Elbows flared to 90°'] },
      { name: 'Feet-elevated inverted row', type: 'reps', min: 6, max: 12, placement: [{ m: 'pullups', min: 12 }],
        cues: ['Under the table or bar with your feet up on a chair, body horizontal', 'Glutes squeezed so hips stay level', 'Pause with chest at the bar or table edge'],
        mistakes: ['Hips sagging', 'Bouncing out of the bottom'] },
      { name: 'Archer row', type: 'reps', min: 4, max: 8, perSide: true,
        cues: ['Pull toward one hand while the other arm extends', 'Keep the straight elbow soft', 'Alternate sides'],
        mistakes: ['Pulling with the extended arm', 'Rotating the torso'] },
      { name: 'One-arm inverted row', type: 'reps', min: 3, max: 8, perSide: true,
        cues: ['Feet wide, one hand on the bar', 'Stay square to the bar', 'Raise the bar to make it easier'],
        mistakes: ['Twisting toward the bar', 'Pulling with the hips'] },
    ],
  },

  home_pull: {
    name: 'Home pull', label: 'Bar-free vertical pull', movement_pattern: 'pull', joints: ['shoulders', 'elbows'], rest: 75, homeOnly: true,
    steps: [
      { name: 'Prone Y-raise', type: 'reps', min: 8, max: 15,
        cues: ['Lie face down, arms overhead in a Y, thumbs up', 'Lift the arms by squeezing the shoulder blades down and back', 'Keep the neck long — forehead just off the floor'],
        mistakes: ['Shrugging toward the ears', 'Arching the lower back to lift higher'] },
      { name: 'Towel pulldown isometric', type: 'hold', min: 10, max: 30,
        cues: ['Kneel tall, hold a towel overhead with straight arms, hands wide', 'Pull it hard apart and down toward your upper chest, elbows to your ribs', 'Hold the squeeze — lats and mid-back working, shoulders down'],
        mistakes: ['Shrugging', 'Letting the towel go slack'] },
      { name: 'Floor slide pulldown', type: 'reps', min: 5, max: 12,
        cues: ['Lie face down on a smooth floor, hands forward on a towel or socks', 'Press the hands down and pull your body forward to them', 'Elbows drive toward the hips; reset and repeat'],
        mistakes: ['Pushing with the feet', 'Bending at the hips instead of pulling'] },
      { name: 'Archer floor slide', type: 'reps', min: 3, max: 8, perSide: true,
        cues: ['Same as the floor slide, but one arm pulls while the other stays straight', 'Alternate sides', 'Builds toward one-arm pulling strength'],
        mistakes: ['Both arms pulling', 'Rotating the hips'] },
    ],
  },

  dips: {
    name: 'Dip', label: 'Vertical push (down)', movement_pattern: 'push', joints: ['shoulders', 'elbows', 'wrists'], equipment: ['dip_bars'], rest: 120,
    steps: [
      { name: 'Support hold', type: 'hold', min: 15, max: 40, placement: [{ m: 'pushups', min: 10 }],
        cues: ['Arms locked, shoulders pushed down away from the ears', 'Slight forward lean, body tight', 'Wrists stacked under the elbows'],
        mistakes: ['Shoulders shrugged up', 'Elbows unlocked'] },
      { name: 'Negative dip', type: 'reps', min: 3, max: 6, placement: [{ m: 'pushups', min: 20 }],
        cues: ['Lower for 4–5 seconds', 'Only as deep as your shoulders are comfortable — never force depth', 'Step back to the top'],
        mistakes: ['Relaxing at the bottom and hanging on the shoulders', 'Speeding up at the bottom'] },
      { name: 'Dip', type: 'reps', min: 4, max: 12, placement: [{ m: 'pushups', min: 35 }],
        cues: ['Lower until upper arms are parallel to the floor', 'Elbows travel back, not out', 'Shoulders stay down throughout'],
        mistakes: ['Going too deep too soon', 'Elbows flaring wide'] },
      { name: 'Pause dip', type: 'reps', min: 5, max: 10,
        cues: ['Hold the bottom 2–3 seconds while staying tight', 'Keep the chest proud', 'Stop if the front of the shoulder hurts'],
        mistakes: ['Relaxing at the bottom', 'Rounding the shoulders forward'] },
      { name: 'Ring support hold', type: 'hold', min: 15, max: 40, equipment: ['rings'],
        cues: ['Rings close to the hips, arms locked', 'Turn the rings out slightly', 'Shoulders down'],
        mistakes: ['Rings drifting away from the body', 'Bent elbows'] },
      { name: 'Ring dip', type: 'reps', min: 3, max: 10, equipment: ['rings'],
        cues: ['Rings stay close to the body', 'Lower to upper arms parallel', 'Turn out at the top'],
        mistakes: ['Rings flaring out at the bottom', 'Skipping the lockout'] },
      { name: 'Weighted dip', type: 'reps', min: 5, max: 8,
        cues: ['Backpack with ~5–10% of bodyweight to start', 'Same strict depth as bodyweight dips', 'Add weight only in small jumps'],
        mistakes: ['Adding load before bodyweight reps are clean', 'Cutting depth with load'] },
    ],
  },

  squat: {
    name: 'Squat', label: 'Knee-dominant legs', movement_pattern: 'legs', joints: ['hips', 'knees'], rest: 90,
    steps: [
      { name: 'Box squat', type: 'reps', min: 10, max: 20, placement: [{ m: 'squats', min: 10 }],
        cues: ['Sit back to a chair, stand without using hands', 'Knees track over the toes', 'Control the descent'],
        mistakes: ['Plopping onto the box', 'Knees caving in'] },
      { name: 'Bodyweight squat', type: 'reps', min: 15, max: 25, placement: [{ m: 'squats', min: 30 }],
        cues: ['Feet shoulder-width, toes slightly out', 'Heels down, knees pushed out over the toes', 'At least thighs parallel'],
        mistakes: ['Heels lifting', 'Knees caving inward'] },
      { name: 'Split squat', type: 'reps', min: 8, max: 15, perSide: true, placement: [{ m: 'squats', min: 50 }],
        cues: ['Staggered stance, drop the back knee gently', 'Front heel planted, knee over the middle toes', 'Torso tall'],
        mistakes: ['Front heel lifting', 'Slamming the back knee down'] },
      { name: 'Bulgarian split squat', type: 'reps', min: 8, max: 15, perSide: true,
        cues: ['Back foot on a bench', 'Front knee tracks over the toes', 'Slight forward lean is fine'],
        mistakes: ['Back foot too close to the bench', 'Bouncing off the back knee'] },
      { name: 'Assisted pistol squat', type: 'reps', min: 5, max: 10, perSide: true,
        cues: ['Hold a door frame, squat on one leg', 'Knee stays in line with the toes', 'Use the arms as little as possible'],
        mistakes: ['Pulling hard with the arms', 'Heel lifting at depth'] },
      { name: 'Box pistol', type: 'reps', min: 5, max: 10, perSide: true,
        cues: ['One-leg squat to a box, touch and stand', 'Knee does not cave inward', 'Lower the box over time'],
        mistakes: ['Crashing onto the box', 'Knee collapsing inward'] },
      { name: 'Pistol squat', type: 'reps', min: 3, max: 8, perSide: true,
        cues: ['Full depth, free leg straight out', 'Heel down, knee tracks the toes', 'Reach arms forward for balance'],
        mistakes: ['Heel lifting', 'Collapsing at the bottom'] },
      { name: 'Shrimp squat', type: 'reps', min: 3, max: 8, perSide: true,
        cues: ['Hold the rear foot behind you', 'Lower the back knee softly to the floor', 'Front knee stays in line'],
        mistakes: ['Slamming the knee into the floor', 'Leaning way forward'] },
    ],
  },

  hinge: {
    name: 'Posterior chain', label: 'Glutes & hamstrings', movement_pattern: 'legs', joints: ['hips', 'lower_back'], rest: 75,
    steps: [
      { name: 'Glute bridge', type: 'reps', min: 12, max: 20, placement: [{ m: 'squats', min: 30 }],
        cues: ['Drive through the heels, squeeze glutes at the top', 'Ribs down — the lower back should not arch', 'Pause 1 second at the top'],
        mistakes: ['Arching the lower back instead of using the glutes', 'Pushing through the toes'] },
      { name: 'Single-leg glute bridge', type: 'reps', min: 8, max: 15, perSide: true,
        cues: ['Hips stay level as you lift', 'Ribs down', 'Pause at the top'],
        mistakes: ['Hips tilting to one side', 'Overarching the lower back'] },
      { name: 'Single-leg hip thrust', type: 'reps', min: 8, max: 15, perSide: true,
        cues: ['Upper back on a bench or sofa', 'Chin tucked, ribs down', 'Full hip extension, no lumbar arch'],
        mistakes: ['Hyperextending the lower back at the top', 'Pushing through the toes'] },
      { name: 'Sliding hamstring curl', type: 'reps', min: 6, max: 12, joints: ['hips', 'knees'],
        cues: ['Heels on a towel, hips up', 'Curl heels in without letting hips drop', 'Extend slowly'],
        mistakes: ['Hips dropping', 'Curling too fast'] },
      { name: 'Nordic curl negative', type: 'reps', min: 3, max: 6, joints: ['knees', 'hips'],
        cues: ['Kneel on a cushion, anchor the heels', 'Lower as slowly as possible with hips straight', 'Catch yourself with the hands'],
        mistakes: ['Bending at the hips', 'Dropping fast at the end'] },
      { name: 'Nordic curl', type: 'reps', min: 2, max: 6, joints: ['knees', 'hips'],
        cues: ['Cushion under the knees', 'Lower and curl back up with the hamstrings', 'Small hand push allowed at first'],
        mistakes: ['Too much hand push', 'Hips flexing'] },
    ],
  },

  core: {
    name: 'Core', label: 'Anti-extension & stability', movement_pattern: 'core', joints: ['lower_back', 'hips'], rest: 60,
    steps: [
      { name: 'Dead bug', type: 'reps', min: 8, max: 12, perSide: true, placement: [{ m: 'hollow', min: 10 }],
        cues: ['Lower back pressed into the floor the whole time', 'Extend opposite arm and leg slowly', 'Exhale as you extend'],
        mistakes: ['Lower back arching off the floor', 'Rushing the reps'] },
      { name: 'Plank', type: 'hold', min: 20, max: 60, placement: [{ m: 'hollow', min: 20 }],
        cues: ['Forearms under the shoulders', 'Squeeze glutes and brace — no sagging into the lower back', 'Breathe normally'],
        mistakes: ['Hips sagging', 'Holding your breath'] },
      { name: 'Tuck hollow hold', type: 'hold', min: 15, max: 30, placement: [{ m: 'hollow', min: 30 }],
        cues: ['Lower back glued to the floor', 'Knees toward chest, arms forward', 'Chin slightly tucked, neck relaxed'],
        mistakes: ['Lower back lifting', 'Straining the neck'] },
      { name: 'Hollow body hold', type: 'hold', min: 20, max: 45, placement: [{ m: 'hollow', min: 45 }],
        cues: ['Arms overhead, legs straight, just off the floor', 'If the lower back lifts, raise the legs higher', 'The base shape for almost every skill'],
        mistakes: ['Lower back lifting off the floor', 'Bending the knees without noticing'] },
      { name: 'Hanging knee raise', type: 'reps', min: 8, max: 15, equipment: ['pullup_bar'], joints: ['lower_back', 'hips', 'shoulders'], alt: ['alt-lying-leg-raise'],
        cues: ['Active shoulders — slight pull down on the bar', 'Curl the pelvis up, knees to chest', 'Lower slowly, no swing'],
        mistakes: ['Swinging', 'Knees only reaching hip height'] },
      { name: 'Hanging leg raise', type: 'reps', min: 6, max: 12, equipment: ['pullup_bar'], joints: ['lower_back', 'hips', 'shoulders'], alt: ['alt-lying-leg-raise'],
        cues: ['Straight legs to at least horizontal', 'Shoulders active', '3-second lowering'],
        mistakes: ['Using momentum', 'Shrugging into the ears'] },
      { name: 'Toes-to-bar', type: 'reps', min: 5, max: 10, equipment: ['pullup_bar'], joints: ['lower_back', 'hips', 'shoulders'], alt: ['alt-v-up'],
        cues: ['Push the bar down with straight arms as you lift', 'Legs straight all the way', 'Control the swing between reps'],
        mistakes: ['Kipping wildly', 'Bending the knees'] },
      { name: 'Dragon flag negative', type: 'reps', min: 3, max: 6, joints: ['lower_back', 'shoulders'],
        cues: ['Grip behind the head on a sturdy bench', 'Weight on the upper back, never on the neck', 'Lower as one rigid unit'],
        mistakes: ['Bending at the hips', 'Rolling onto the neck'] },
      { name: 'Dragon flag', type: 'reps', min: 3, max: 8, joints: ['lower_back', 'shoulders'],
        cues: ['Only shoulders touch the bench', 'Body stays straight up and down', 'Slow both ways'],
        mistakes: ['Hips piking', 'Neck taking the load'] },
    ],
  },

  vpush: {
    name: 'Handstand push-up', label: 'Overhead push', movement_pattern: 'push', joints: ['wrists', 'shoulders', 'elbows'], rest: 120,
    steps: [
      { name: 'Pike push-up', type: 'reps', min: 5, max: 12,
        cues: ['Hips high in an upside-down V', 'Head travels in front of the hands (a triangle)', 'Elbows about 45°, not flared'],
        mistakes: ['Hips too low — it becomes a push-up', 'Head going straight down between the hands'] },
      { name: 'Elevated pike push-up', type: 'reps', min: 5, max: 10,
        cues: ['Feet on a box so hips stack over shoulders', 'Keep the triangle', 'Press to locked arms'],
        mistakes: ['Elbows flaring', 'Hips drifting behind the hands'] },
      { name: 'Wall HSPU negative', type: 'reps', min: 3, max: 5,
        cues: ['Kick up facing away from the wall', 'Lower to a cushion in 4–5 seconds', 'Ribs in — avoid a big arch against the wall'],
        mistakes: ['Collapsing onto the head', 'Arching the lower back'] },
      { name: 'Partial wall HSPU', type: 'reps', min: 3, max: 8,
        cues: ['Lower to a folded mat, press back up', 'Reduce the stack height over time', 'Elbows stay over the wrists'],
        mistakes: ['Elbows flaring', 'Kicking off the wall'] },
      { name: 'Wall HSPU', type: 'reps', min: 3, max: 8,
        cues: ['Head lightly touches the floor in front of the hands', 'Hands shoulder-width, a hand-length from the wall', 'Push tall through the shoulders at the top'],
        mistakes: ['Head landing under the hands', 'Banana back'] },
      { name: 'Deficit wall HSPU', type: 'reps', min: 3, max: 6,
        cues: ['Hands on parallettes or two stacks of sturdy books', 'Only as deep as you control', 'Keep the triangle'],
        mistakes: ['Going deeper than your shoulders can control', 'Losing the triangle'] },
      { name: 'Freestanding HSPU', type: 'reps', min: 1, max: 5,
        cues: ['Needs a solid freestanding handstand', 'Lower slowly, stay stacked', 'Bail safely if you lose balance'],
        mistakes: ['Lowering fast', 'Overarching'] },
    ],
  },

  handstand: {
    name: 'Handstand', label: 'Balance', movement_pattern: 'push', joints: ['wrists', 'shoulders'], rest: 90, sets: 4,
    steps: [
      { name: 'Pike hold on box', type: 'hold', min: 15, max: 40,
        cues: ['Hands on the floor, feet on a chair', 'Walk hands in until hips are over shoulders', 'Push tall — open the shoulders'],
        mistakes: ['Shrugged, closed shoulders', 'Hands too far from the box'] },
      { name: 'Wall walk', type: 'reps', min: 3, max: 6,
        cues: ['Walk feet up and hands in, only as close as feels safe', 'Ribs in, arms locked', 'Walk out with control'],
        mistakes: ['Walking in too close too soon', 'Sagging the lower back'] },
      { name: 'Chest-to-wall handstand', type: 'hold', min: 20, max: 60,
        cues: ['Hands a few inches from the wall', 'Ears covered by the arms, ribs in, legs squeezed', 'Spread fingers and grip the floor'],
        mistakes: ['Banana back', 'Bent arms'] },
      { name: 'Wall toe pulls', type: 'hold', min: 10, max: 30,
        cues: ['Back to the wall, kick up', 'Pull feet off the wall and balance', 'Balance through the fingertips'],
        mistakes: ['Pulling off with a big arch', 'Looking at the floor'] },
      { name: 'Freestanding kick-up practice', type: 'hold', min: 5, max: 20, sets: 6,
        cues: ['Learn to bail first: turn out with a cartwheel step', 'Kick up softly, find the stack', 'Press the fingers to stop over-balancing'],
        mistakes: ['Kicking too hard and falling over', 'No bail plan'] },
      { name: 'Freestanding handstand', type: 'hold', min: 20, max: 45, sets: 5,
        cues: ['Stacked straight line', 'Small finger and wrist corrections', 'Practise a little often'],
        mistakes: ['Bent arms', 'Arched back'] },
      { name: 'Long handstand hold', type: 'hold', min: 45, max: 90,
        cues: ['Stay relaxed and breathe', 'Fully open shoulders', 'Try shapes once you hit 60s'],
        mistakes: ['Tensing everything', 'Shoulders closing'] },
    ],
  },

  lsit: {
    name: 'L-sit', label: 'Compression', movement_pattern: 'core', joints: ['wrists', 'hips'], rest: 90, sets: 4,
    steps: [
      { name: 'Foot-supported L-sit', type: 'hold', min: 10, max: 30,
        cues: ['Hands beside the hips on the floor, parallettes or chairs', 'Push shoulders down, lift the hips', 'Fingers forward or turned out — whatever the wrists prefer'],
        mistakes: ['Shoulders shrugged', 'Elbows bent'] },
      { name: 'Tuck L-sit', type: 'hold', min: 10, max: 30,
        cues: ['Knees tucked to chest, feet off the floor', 'Lock the elbows', 'Elevate the hands if they are too far down'],
        mistakes: ['Leaning back on the arms', 'Rounding forward'] },
      { name: 'One-leg L-sit', type: 'hold', min: 10, max: 20, perSide: true,
        cues: ['From tuck, straighten one leg', 'Point toes, squeeze the quad', 'Alternate legs'],
        mistakes: ['Straight leg drooping', 'Hips dropping'] },
      { name: 'L-sit', type: 'hold', min: 10, max: 30,
        cues: ['Both legs straight, parallel to the floor', 'Shoulders down, chest up', 'Squeeze quads, point toes'],
        mistakes: ['Bent knees', 'Shoulders up'] },
      { name: 'V-sit progression', type: 'hold', min: 5, max: 15,
        cues: ['Lean back, lift legs above horizontal', 'Push hips forward between the hands', 'Needs hamstring flexibility'],
        mistakes: ['Rounding the back', 'Forcing range with momentum'] },
    ],
  },

  muscleup: {
    name: 'Muscle-up', label: 'Skill', movement_pattern: 'pull', joints: ['shoulders', 'elbows', 'wrists'], equipment: ['pullup_bar'], rest: 150,
    steps: [
      { name: 'Explosive pull-up', type: 'reps', min: 3, max: 6,
        cues: ['Pull as fast and high as possible', 'Aim for the bar to reach your lower chest', 'Full rest — quality over fatigue'],
        mistakes: ['Slow grinding reps', 'Kipping wildly'] },
      { name: 'Straight bar dip', type: 'reps', min: 5, max: 12,
        cues: ['Hands shoulder-width on a straight bar, lean over it', 'Elbows back, not flared', 'The top half of the muscle-up'],
        mistakes: ['Elbows flaring', 'Shoulders rolling forward at the bottom'] },
      { name: 'Muscle-up negative', type: 'reps', min: 2, max: 5,
        cues: ['Jump to the top, lower slowly', 'Stay close to the bar through the transition', 'Finish with a slow pull-up negative'],
        mistakes: ['Dropping through the transition', 'Letting the elbows flare'] },
      { name: 'Jumping muscle-up', type: 'reps', min: 3, max: 5,
        cues: ['Small jump or band assistance', 'Pull high, whip the chest over the bar', 'Lean into the bar'],
        mistakes: ['Jumping too much', 'Pushing away from the bar'] },
      { name: 'Kipping muscle-up', type: 'reps', min: 1, max: 3,
        cues: ['Controlled hollow–arch swing', 'Pull to the hips, turn the wrists over', 'Both arms go over together'],
        mistakes: ['Chicken-winging one arm over', 'Uncontrolled swing'] },
      { name: 'Strict muscle-up', type: 'reps', min: 1, max: 5,
        cues: ['From a dead hang, minimal swing', 'False grip helps on rings', 'Pull high, tight transition'],
        mistakes: ['Hidden kip', 'Chicken-winging'] },
    ],
  },

  frontlever: {
    name: 'Front lever', label: 'Skill', movement_pattern: 'pull', joints: ['shoulders', 'elbows', 'lower_back'], equipment: ['pullup_bar'], rest: 150, sets: 4,
    steps: [
      { name: 'Inverted tuck hang', type: 'hold', min: 10, max: 20,
        cues: ['Hang upside down, knees tucked, back rounded', 'Arms straight, shoulders pulled down', 'Come down slowly'],
        mistakes: ['Bent arms', 'Losing the tuck'] },
      { name: 'Tuck front lever', type: 'hold', min: 8, max: 15,
        cues: ['Arms straight — bent arms stress the elbows', 'Press the bar toward the hips', 'Hips level with the shoulders'],
        mistakes: ['Bending the arms', 'Hips below the shoulders'] },
      { name: 'Advanced tuck front lever', type: 'hold', min: 8, max: 15,
        cues: ['Flat back, thighs at 90°', 'Hips up', 'Squeeze the lats'],
        mistakes: ['Rounding back into a tuck', 'Bent elbows'] },
      { name: 'One-leg front lever', type: 'hold', min: 5, max: 12, perSide: true,
        cues: ['One leg straight, one tucked', 'Alternate legs', 'Body horizontal'],
        mistakes: ['Hips twisting', 'Straight leg dropping'] },
      { name: 'Straddle front lever', type: 'hold', min: 5, max: 10,
        cues: ['Legs straight and wide', 'Glutes squeezed, slight posterior tilt', 'Narrow the straddle over time'],
        mistakes: ['Piked hips', 'Arched lower back'] },
      { name: 'Full front lever', type: 'hold', min: 3, max: 10,
        cues: ['Legs together, body straight', 'Arms locked', 'An advanced milestone'],
        mistakes: ['Piking at the hips', 'Bent arms'] },
    ],
  },

  backlever: {
    name: 'Back lever', label: 'Skill', movement_pattern: 'pull', joints: ['shoulders', 'elbows'], equipment: ['pullup_bar'], rest: 150, sets: 4,
    steps: [
      { name: 'German hang', type: 'hold', min: 10, max: 20,
        cues: ['Skin the cat slowly into the hang', 'Only as deep as is comfortable — it stretches the shoulders', 'Exit the way you entered'],
        mistakes: ['Forcing depth', 'Dropping in quickly'] },
      { name: 'Tuck back lever', type: 'hold', min: 8, max: 15,
        cues: ['Face down, knees tucked, body horizontal', 'Arms straight — protects the biceps tendon', 'Slight forward lean'],
        mistakes: ['Bent arms', 'Hips too high'] },
      { name: 'Advanced tuck back lever', type: 'hold', min: 8, max: 15,
        cues: ['Flat back, hips at 90°', 'Squeeze glutes', 'Arms locked'],
        mistakes: ['Bent arms', 'Piked hips'] },
      { name: 'Straddle back lever', type: 'hold', min: 5, max: 10,
        cues: ['Legs straight and wide', 'Body horizontal', 'Neck neutral'],
        mistakes: ['Arched back', 'Head lifted'] },
      { name: 'Full back lever', type: 'hold', min: 3, max: 10,
        cues: ['Legs together, body straight', 'Hold horizontal facing the floor', 'Elbows locked'],
        mistakes: ['Bent arms', 'Arching'] },
    ],
  },

  planche: {
    name: 'Planche', label: 'Skill', movement_pattern: 'push', joints: ['wrists', 'shoulders', 'elbows'], rest: 120, sets: 4,
    steps: [
      { name: 'Planche lean', type: 'hold', min: 15, max: 30,
        cues: ['Push-up position, lean shoulders past the wrists', 'Arms locked, upper back pushed up (protracted)', 'Fingers turned out if the wrists complain'],
        mistakes: ['Bent elbows', 'Shoulders retracted'] },
      { name: 'Frog stand', type: 'hold', min: 15, max: 30,
        cues: ['Knees on the backs of the elbows', 'Lean until the feet float', 'Spread the fingers'],
        mistakes: ['Looking straight down', 'Too little lean'] },
      { name: 'Tuck planche', type: 'hold', min: 5, max: 15,
        cues: ['Straight arms, knees tucked', 'Hips at shoulder height', 'Parallettes are kinder to the wrists'],
        mistakes: ['Bent arms', 'Hips low'] },
      { name: 'Advanced tuck planche', type: 'hold', min: 5, max: 12,
        cues: ['Flat back, hips open to 90°', 'Heavy lean, protracted', 'Be patient — long-term goal'],
        mistakes: ['Hips sagging', 'Bent elbows'] },
      { name: 'Straddle planche', type: 'hold', min: 3, max: 8,
        cues: ['Legs straight and wide', 'Horizontal on straight arms', 'Years of work'],
        mistakes: ['Piked hips', 'Bent arms'] },
    ],
  },

  mob_shoulder: {
    name: 'Shoulder mobility', label: 'Active mobility', movement_pattern: 'mobility', joints: ['shoulders'], rest: 45,
    steps: [
      { name: 'Wall slides', type: 'reps', min: 8, max: 12, placement: [{ m: 'mob_overhead', min: 1 }],
        cues: ['Back, head and arms against the wall', 'Slide up only as far as everything stays touching', 'Ribs down'],
        mistakes: ['Lower back arching off the wall', 'Shrugging'] },
      { name: 'Band or towel pass-through', type: 'reps', min: 8, max: 15, placement: [{ m: 'mob_overhead', min: 2 }],
        cues: ['Straight arms, wide grip on a band or towel', 'Pass overhead and behind slowly', 'Narrow the grip over the weeks'],
        mistakes: ['Bending the elbows', 'Forcing a grip that is too narrow'] },
      { name: 'Overhead wall reach', type: 'hold', min: 20, max: 45,
        cues: ['Face the wall, slide the hands up', 'Ease the chest toward the wall, ribs tucked', 'Breathe into it — never into pain'],
        mistakes: ['Arching the lower back', 'Forcing into pain'] },
      { name: 'Bridge hold', type: 'hold', min: 10, max: 30, joints: ['shoulders', 'lower_back', 'wrists'],
        cues: ['Hands by the ears, push up into a bridge', 'Push the shoulders over the hands', 'Straighten the arms as mobility allows'],
        mistakes: ['All the bend in the lower back', 'Head resting on the floor'] },
    ],
  },

  mob_hip: {
    name: 'Hamstring & compression', label: 'Active mobility', movement_pattern: 'mobility', joints: ['hips', 'lower_back'], rest: 45,
    steps: [
      { name: 'Active straight-leg raise', type: 'reps', min: 8, max: 12, perSide: true, placement: [{ m: 'mob_toe', min: 1 }],
        cues: ['On your back, lift one straight leg high', 'Other leg pressed into the floor', 'Lower slowly'],
        mistakes: ['Bending the knee', 'Lower back lifting'] },
      { name: 'Seated pike fold', type: 'hold', min: 30, max: 60, placement: [{ m: 'mob_toe', min: 2 }],
        cues: ['Sit tall, legs straight, hinge from the hips', 'Chest toward the thighs', 'Relax and breathe'],
        mistakes: ['Rounding the upper back to fake depth', 'Bouncing'] },
      { name: 'Pike leg lifts', type: 'reps', min: 6, max: 15,
        cues: ['Seated pike, hands beside the knees', 'Lift both heels off the floor', 'Builds compression for the L-sit'],
        mistakes: ['Leaning back', 'Bending the knees'] },
      { name: 'Pancake fold', type: 'hold', min: 30, max: 60,
        cues: ['Legs wide, hinge forward from the hips', 'Knees and toes point up', 'Back flat'],
        mistakes: ['Rounding the back', 'Knees rolling in'] },
    ],
  },

  mob_squat: {
    name: 'Squat mobility', label: 'Active mobility', movement_pattern: 'mobility', joints: ['hips', 'knees'], rest: 45,
    steps: [
      { name: 'Assisted deep squat hold', type: 'hold', min: 30, max: 60, placement: [{ m: 'mob_squat', min: 1 }],
        cues: ['Hold a door frame, sit into a deep squat', 'Heels flat, chest up', 'Shift gently side to side'],
        mistakes: ['Heels lifting', 'Knees collapsing inward'] },
      { name: 'Deep squat hold', type: 'hold', min: 30, max: 90, placement: [{ m: 'mob_squat', min: 2 }],
        cues: ['No support, heels down', 'Elbows push the knees out', 'Breathe and relax'],
        mistakes: ['Heels lifting', 'Collapsing the chest'] },
      { name: 'Cossack squat', type: 'reps', min: 5, max: 10, perSide: true,
        cues: ['Wide stance, sit to one side', 'Straight-leg toes point up', 'Bent-leg heel stays down'],
        mistakes: ['Heel lifting', 'Torso folding forward'] },
    ],
  },
};

const TRACK_ORDER = ['push', 'pull', 'row', 'home_pull', 'dips', 'squat', 'hinge', 'core', 'vpush', 'handstand', 'lsit', 'muscleup', 'frontlever', 'backlever', 'planche', 'mob_shoulder', 'mob_hip', 'mob_squat'];
const MOBILITY_TRACKS = ['mob_shoulder', 'mob_hip', 'mob_squat'];

/* Standalone exercises used as equipment swaps (not part of a progression track). */
const ALT_EXERCISES = [
  { id: 'alt-lying-leg-raise', name: 'Lying leg raise', type: 'reps', min: 8, max: 15, movement_pattern: 'core', joints: ['lower_back', 'hips'],
    cues: ['Hands under the hips, lower back pressed down', 'Legs straight, lower slowly', 'Stop the range where the back starts to lift'],
    mistakes: ['Lower back arching', 'Dropping the legs fast'] },
  { id: 'alt-v-up', name: 'V-up', type: 'reps', min: 6, max: 12, movement_pattern: 'core', joints: ['lower_back', 'hips'],
    cues: ['From a hollow, reach hands to toes', 'Keep legs straight', 'Lower with control back to the hollow'],
    mistakes: ['Using momentum', 'Bending the knees'] },
];

/* Cross-track dependencies: [prerequisite id, unlocked id]. Ids are `${track}-${slug(name)}`. */
const CROSS_LINKS = [
  ['pull-pull-up', 'muscleup-explosive-pull-up'],
  ['dips-dip', 'muscleup-straight-bar-dip'],
  ['row-inverted-row', 'frontlever-inverted-tuck-hang'],
  ['pull-pull-up', 'frontlever-tuck-front-lever'],
  ['mob_shoulder-band-or-towel-pass-through', 'backlever-german-hang'],
  ['pull-chin-up', 'backlever-tuck-back-lever'],
  ['push-push-up', 'planche-planche-lean'],
  ['push-pseudo-planche-push-up', 'planche-tuck-planche'],
  ['push-push-up', 'vpush-pike-push-up'],
  ['handstand-chest-to-wall-handstand', 'vpush-wall-hspu-negative'],
  ['push-low-incline-push-up', 'handstand-pike-hold-on-box'],
  ['mob_shoulder-wall-slides', 'handstand-chest-to-wall-handstand'],
  ['core-tuck-hollow-hold', 'lsit-tuck-l-sit'],
  ['mob_hip-pike-leg-lifts', 'lsit-l-sit'],
  ['pull-dead-hang', 'core-hanging-knee-raise'],
  ['lsit-l-sit', 'pull-l-sit-pull-up'],
  ['mob_squat-deep-squat-hold', 'squat-pistol-squat'],
  ['push-push-up', 'dips-negative-dip'],
];

/* When a whole track is unavailable (equipment), train the first of these that's available and not already in the session. */
const TRACK_SUBS = { pull: ['home_pull', 'row'], frontlever: ['row', 'home_pull'], muscleup: ['pull', 'home_pull', 'row'], backlever: ['home_pull'] };

/* ---------- Placement test (≈5 minutes) ---------- */
const PLACEMENT_TESTS = [
  { id: 'pushups', name: 'Max clean push-ups', unit: 'reps', hint: 'Chest to a fist from the floor, body straight. Stop when form breaks — 0 is fine.' },
  { id: 'pullups', name: 'Max strict pull-ups', unit: 'reps', requires: 'pullup_bar', hint: 'From a dead hang, chin over the bar. 0 if none yet.' },
  { id: 'deadhang', name: 'Dead hang', unit: 's', requires: 'pullup_bar', hint: 'Hang from the bar as long as you can.' },
  { id: 'hollow', name: 'Hollow body hold', unit: 's', hint: 'Arms overhead, legs straight, lower back pressed down. Stop when the back lifts.' },
  { id: 'squats', name: 'Bodyweight squats', unit: 'reps', hint: 'Thighs to parallel, heels down, without stopping.' },
];

const MOBILITY_CHECKS = [
  { id: 'mob_squat', name: 'Deep squat', hint: 'Feet shoulder-width, sit as deep as you can with heels flat for 30 s.', options: ['Heels lift', 'Just about', 'Easily'], joint: 'hips' },
  { id: 'mob_overhead', name: 'Overhead reach', hint: 'Back and head against a wall, raise straight arms overhead. Can your thumbs touch the wall without your lower back arching?', options: ['No', 'Just about', 'Easily'], joint: 'shoulders' },
  { id: 'mob_toe', name: 'Toe touch', hint: 'Stand with straight legs and reach down.', options: ['Shins only', 'Fingertips to toes', 'Palms flat'], joint: 'lower_back' },
  { id: 'mob_wrist', name: 'Wrist extension', hint: 'On hands and knees, palms flat, fingers forward. Lean your shoulders past your wrists.', options: ['Painful / very stiff', 'Some tightness', 'Comfortable'], joint: 'wrists' },
];

/* ---------- Warm-up drills (by joint) & cool-down stretches ---------- */
const WARMUP_GENERAL = { name: 'Pulse raiser — jumping jacks or march in place', joint: 'general', secs: 60, cue: 'Get warm and slightly out of breath' };

const WARMUP_DRILLS = [
  { name: 'Wrist circles', joint: 'wrists', secs: 30, cue: 'Interlace the fingers and roll both directions' },
  { name: 'Wrist rocks — palms down', joint: 'wrists', secs: 45, cue: 'On hands and knees, gently rock the shoulders over the wrists' },
  { name: 'Wrist rocks — backs of hands', joint: 'wrists', secs: 30, cue: 'Fingers toward the knees, light pressure only' },
  { name: 'Arm circles', joint: 'shoulders', secs: 30, cue: 'Small to big, forwards then backwards' },
  { name: 'Scapular push-ups', joint: 'shoulders', secs: 40, cue: '10 slow reps — straight arms, move only the shoulder blades' },
  { name: 'Band pull-aparts', joint: 'shoulders', secs: 40, equipment: 'bands', cue: '15 reps with straight arms' },
  { name: 'Wall slides', joint: 'shoulders', secs: 40, cue: '8 slow reps, back flat on the wall' },
  { name: 'Elbow pit rotations', joint: 'elbows', secs: 30, cue: 'On hands and knees, rotate the elbow pits forward and back' },
  { name: 'Biceps & triceps pumps', joint: 'elbows', secs: 30, cue: 'Fast, light, unloaded curls and extensions' },
  { name: 'Cat–cow', joint: 'lower_back', secs: 40, cue: '8 slow reps, one vertebra at a time' },
  { name: 'Bird dog', joint: 'lower_back', secs: 40, cue: 'Opposite arm and leg, 5 per side' },
  { name: 'Leg swings', joint: 'hips', secs: 40, cue: '10 front-to-back and 10 side-to-side each leg' },
  { name: '90/90 hip switches', joint: 'hips', secs: 40, cue: 'Seated, rotate the knees side to side slowly' },
  { name: 'Ankle rocks', joint: 'knees', secs: 30, cue: 'Half-kneeling, drive the knee over the toes' },
  { name: 'Slow bodyweight squats', joint: 'knees', secs: 40, cue: '10 reps with a pause at the bottom' },
];

const COOLDOWN_STRETCHES = [
  { name: 'Child’s pose lat stretch', secs: 45, targets: ['shoulders', 'lower_back'], cue: 'Walk the hands to one side, then the other' },
  { name: 'Doorway chest stretch', secs: 30, perSide: true, targets: ['shoulders', 'elbows'], cue: 'Forearm on the frame, step through gently' },
  { name: 'Wrist flexor & extensor stretch', secs: 40, targets: ['wrists', 'elbows'], cue: 'Arm straight; ease the fingers back, then down' },
  { name: 'Overhead triceps stretch', secs: 30, perSide: true, targets: ['elbows', 'shoulders'], cue: 'Elbow up, hand down the back' },
  { name: 'Thread the needle', secs: 30, perSide: true, targets: ['shoulders', 'lower_back'], cue: 'On hands and knees, slide one arm under the other' },
  { name: 'Hip-flexor lunge stretch', secs: 30, perSide: true, targets: ['hips', 'lower_back'], cue: 'Squeeze the back glute, tuck the pelvis' },
  { name: 'Pigeon stretch', secs: 40, perSide: true, targets: ['hips'], cue: 'Front shin across, hips square, fold forward' },
  { name: 'Seated pike stretch', secs: 45, targets: ['hips', 'lower_back'], cue: 'Hinge from the hips, relax the neck' },
  { name: 'Standing quad stretch', secs: 30, perSide: true, targets: ['knees', 'hips'], cue: 'Knees together, push the hips forward' },
];

/* ---------- 2-year phases ---------- */
const PHASES = [
  {
    id: 1, name: 'Foundation', start: 1, end: 8, split: 'Full body', recDays: 3, sets: 3, startSets: 2, rampWeeks: 4,
    focus: 'Learn the movements, build the habit and prepare your joints and tendons. Aim for 2 reps in reserve on every set.',
    templates: [
      { name: 'Full Body A', slots: ['push', 'row', 'squat'] },
      { name: 'Full Body B', slots: ['pull', 'push', 'hinge'] },
    ],
    milestones: [
      { text: 'One full floor push-up', track: 'push', step: 3 },
      { text: 'Dead hang for 30 seconds', bench: 'deadhang', value: 30 },
      { text: '30 bodyweight squats', bench: 'squats', value: 30 },
      { text: '30 second hollow body hold', bench: 'hollow', value: 30 },
    ],
  },
  {
    id: 2, name: 'Base Strength', start: 9, end: 20, split: 'Full body', recDays: 3, sets: 3,
    focus: 'Add overhead pressing, dips and handstand basics. Chase your first strict pull-up.',
    templates: [
      { name: 'Full Body A', slots: ['pull', 'push', 'squat', 'vpush'] },
      { name: 'Full Body B', slots: ['handstand', 'dips', 'row', 'hinge'] },
    ],
    milestones: [
      { text: 'First strict pull-up', bench: 'pullups', value: 1 },
      { text: '20 push-ups in a row', bench: 'pushups', value: 20 },
      { text: 'First full dip', track: 'dips', step: 2 },
      { text: 'Hold a chest-to-wall handstand', track: 'handstand', step: 2 },
    ],
  },
  {
    id: 3, name: 'Strength & Control', start: 21, end: 32, split: 'Full body', recDays: 3, sets: 3,
    focus: 'Build reps on the basics. Start compression work (L-sit) and longer wall handstands.',
    templates: [
      { name: 'Full Body A', slots: ['handstand', 'pull', 'push', 'squat', 'lsit'] },
      { name: 'Full Body B', slots: ['vpush', 'dips', 'row', 'hinge'] },
    ],
    milestones: [
      { text: '5 strict pull-ups', bench: 'pullups', value: 5 },
      { text: '10 dips', bench: 'dips', value: 10 },
      { text: 'Tuck L-sit', track: 'lsit', step: 1 },
      { text: '45 second wall handstand', bench: 'handstand', value: 45 },
      { text: 'Bulgarian split squats', track: 'squat', step: 3 },
    ],
  },
  {
    id: 4, name: 'Intermediate', start: 33, end: 48, split: 'Upper / Lower', recDays: 4, sets: 3,
    focus: 'Switch to an upper/lower split. Start muscle-up prep, planche leans and front lever basics.',
    templates: [
      { name: 'Upper A', slots: ['handstand', 'pull', 'dips', 'row', 'vpush'] },
      { name: 'Lower A', slots: ['squat', 'hinge', 'lsit'] },
      { name: 'Upper B', slots: ['muscleup', 'planche', 'push', 'pull', 'frontlever'] },
      { name: 'Lower B', slots: ['squat', 'hinge', 'lsit'] },
    ],
    milestones: [
      { text: '10 strict pull-ups', bench: 'pullups', value: 10 },
      { text: '15 dips', bench: 'dips', value: 15 },
      { text: 'Archer push-ups', track: 'push', step: 6 },
      { text: 'Box pistol squats', track: 'squat', step: 5 },
      { text: 'Full L-sit', track: 'lsit', step: 3 },
    ],
  },
  {
    id: 5, name: 'Skill Acquisition', start: 49, end: 64, split: 'Upper / Lower', recDays: 4, sets: 3,
    focus: 'Skills first while you are fresh. Chase your first muscle-up, a tuck front lever and a freestanding handstand.',
    templates: [
      { name: 'Upper A — Pull skills', slots: ['muscleup', 'frontlever', 'pull', 'dips', 'row'] },
      { name: 'Lower A', slots: ['squat', 'hinge', 'lsit'] },
      { name: 'Upper B — Push skills', slots: ['handstand', 'planche', 'vpush', 'push', 'row'] },
      { name: 'Lower B', slots: ['squat', 'hinge', 'lsit'] },
    ],
    milestones: [
      { text: 'First muscle-up', track: 'muscleup', step: 4 },
      { text: 'Tuck front lever', track: 'frontlever', step: 1 },
      { text: 'Freestanding handstand practice', track: 'handstand', step: 4 },
      { text: 'Full pistol squat', track: 'squat', step: 6 },
    ],
  },
  {
    id: 6, name: 'Advanced Strength', start: 65, end: 80, split: 'Push / Pull / Legs', recDays: 6, sets: 4,
    focus: 'Push/Pull/Legs for more volume. Build serious strength: handstand push-ups, harder levers, one-arm work.',
    templates: [
      { name: 'Push', slots: ['handstand', 'planche', 'vpush', 'dips', 'push'] },
      { name: 'Pull', slots: ['muscleup', 'frontlever', 'pull', 'row'] },
      { name: 'Legs & Core', slots: ['squat', 'hinge', 'lsit'] },
    ],
    milestones: [
      { text: '15 strict pull-ups', bench: 'pullups', value: 15 },
      { text: 'Wall handstand push-up', track: 'vpush', step: 4 },
      { text: 'Advanced tuck front lever', track: 'frontlever', step: 2 },
      { text: 'Strict muscle-up', track: 'muscleup', step: 5 },
      { text: 'Tuck planche', track: 'planche', step: 2 },
    ],
  },
  {
    id: 7, name: 'Advanced Skills', start: 81, end: 96, split: 'Push / Pull / Legs', recDays: 6, sets: 4,
    focus: 'Add the back lever, push lever and planche progressions, and work toward one-arm skills.',
    templates: [
      { name: 'Push', slots: ['handstand', 'planche', 'vpush', 'dips', 'push'] },
      { name: 'Pull', slots: ['frontlever', 'backlever', 'muscleup', 'pull', 'row'] },
      { name: 'Legs & Core', slots: ['squat', 'hinge', 'lsit'] },
    ],
    milestones: [
      { text: 'One-leg front lever', track: 'frontlever', step: 3 },
      { text: 'Advanced tuck back lever', track: 'backlever', step: 2 },
      { text: 'Freestanding handstand (20s+)', track: 'handstand', step: 5 },
      { text: 'One-arm push-up', track: 'push', step: 9 },
      { text: 'Archer pull-ups', track: 'pull', step: 8 },
    ],
  },
  {
    id: 8, name: 'Peak & Mastery', start: 97, end: 104, split: 'Push / Pull / Legs', recDays: 5, sets: 3,
    focus: 'Consolidate, peak and test everything. Then pick your goals for the next two years.',
    templates: [
      { name: 'Push', slots: ['handstand', 'planche', 'vpush', 'dips', 'push'] },
      { name: 'Pull', slots: ['frontlever', 'backlever', 'muscleup', 'pull', 'row'] },
      { name: 'Legs & Core', slots: ['squat', 'hinge', 'lsit'] },
    ],
    milestones: [
      { text: 'Straddle front lever', track: 'frontlever', step: 4 },
      { text: 'Advanced tuck planche', track: 'planche', step: 3 },
      { text: 'Shrimp squats', track: 'squat', step: 7 },
      { text: '20 strict pull-ups', bench: 'pullups', value: 20 },
    ],
  },
];

const TOTAL_WEEKS = 104;

const BENCHMARKS = [
  { id: 'pushups', name: 'Push-ups', unit: 'reps', hint: 'Max strict push-ups, chest to a fist from the floor' },
  { id: 'pullups', name: 'Pull-ups', unit: 'reps', hint: 'Max strict pull-ups from a dead hang (0 if none yet)' },
  { id: 'dips', name: 'Dips', unit: 'reps', hint: 'Max dips to upper arms parallel (0 if none yet)' },
  { id: 'squats', name: 'Squats', unit: 'reps', hint: 'Max bodyweight squats to parallel without stopping' },
  { id: 'hollow', name: 'Hollow hold', unit: 's', hint: 'Longest hollow body hold, lower back down' },
  { id: 'deadhang', name: 'Dead hang', unit: 's', hint: 'Longest hang from a bar' },
  { id: 'plank', name: 'Plank', unit: 's', hint: 'Longest forearm plank with good form' },
  { id: 'lsit', name: 'L-sit', unit: 's', hint: 'Longest L-sit (any version)' },
  { id: 'handstand', name: 'Handstand', unit: 's', hint: 'Longest handstand (wall or freestanding)' },
];

/* Body measurements. kind 'mass'/'length' are stored in kg/cm and converted for display. */
const BODY_METRICS = [
  { id: 'weight', name: 'Body weight', kind: 'mass', step: 0.1, hint: 'Same time of day, ideally on waking before eating', why: 'In calisthenics you lift your own body — every kg changes how hard each exercise is.' },
  { id: 'waist', name: 'Waist', kind: 'length', step: 0.5, hint: 'Around the navel, relaxed, after breathing out', why: 'The best simple fat-loss signal — weight can stay flat while you gain muscle.' },
  { id: 'bodyfat', name: 'Body fat', unit: '%', step: 0.1, hint: 'Smart scale or calipers — use the same method every time', why: 'Lower body fat makes levers, planche and L-sits noticeably easier.' },
  { id: 'arm', name: 'Upper arm', kind: 'length', step: 0.5, hint: 'Flexed, at the biggest point', why: 'A simple muscle-growth marker for pushing and pulling work.' },
  { id: 'rhr', name: 'Resting heart rate', unit: 'bpm', step: 1, hint: 'Measured on waking, before getting up', why: 'Trends down as fitness improves; a sudden rise can mean you need more recovery.' },
  { id: 'sleep', name: 'Sleep', unit: 'h', step: 0.5, hint: 'Average hours per night over the last week', why: 'Recovery is when you get stronger — 7–9 hours makes a real difference.' },
];

const EFFORT = ['Easy', 'Solid', 'Hard', 'All-out'];
const RIR_OPTIONS = [{ v: 0, label: '0', sub: 'failure' }, { v: 1, label: '1' }, { v: 2, label: '2' }, { v: 3, label: '3' }, { v: 4, label: '4+', sub: 'easy' }];

/* Avatar colours (dark-surface steps of the categorical palette). */
const AVATAR_COLORS = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#9085e9', '#e66767', '#008300'];

const TIPS = [
  { title: 'Reps in reserve (RIR)', text: 'After each set, rate how many more clean reps you could have done: 0 means you couldn’t do another. Aim for 1–3. The app uses it to raise your targets and decide when you’re ready for the next exercise.' },
  { title: 'Mastery unlocks progressions', text: 'Hit the top of the range on every set with at least 1 rep in reserve, two sessions in a row, and the next exercise unlocks. Some skills also need prerequisites from other movements — e.g. strict pull-ups before muscle-ups.' },
  { title: 'Deload & retest', text: 'The last week of every phase is a deload: fewer sets, stop 2–3 reps short of failure. Use it to retest your benchmarks.' },
  { title: 'Listen to your joints', text: 'Log joint discomfort when it happens. The app eases that movement back for a few days, extends your warm-up for that joint, and suggests a mobility day if it keeps happening.' },
  { title: 'Recovery', text: 'Sleep 7–9 hours. Eat enough protein (roughly 1.6 g per kg of bodyweight). Walk or do light mobility on rest days.' },
];
