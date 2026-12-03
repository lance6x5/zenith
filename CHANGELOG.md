# Changelog

All notable changes to this project. Format based on [Keep a Changelog](https://keepachangelog.com/);
versions follow [Semantic Versioning](https://semver.org/): a minor version (0.x.0) for new features,
a patch version (0.x.y) for fixes and small changes. Every version is tagged in git (`v0.8.0`) and the
running version shows in the app's footer. Every commit is also listed in [COMMIT_LOG.md](COMMIT_LOG.md).

Hand edits are released automatically: the autosync watcher adds a new patch version with a
"Manual edits" section, or adds to today's one if it is still the latest.

## [0.15.1] - 2026-12-03
### Manual edits
- 17:47 - edited `tools/sync.ps1`

## [0.15.0] - 2026-12-03
### Added
- Form check is optional and off by default. Turn it on in Settings > Workout player, then tap Form check on a push-up or squat during a workout.
- Video stays on this device: frames are analysed in memory and nothing is recorded, stored or sent anywhere. The camera starts only when you press Start and stops when you press Stop, close the panel or leave the workout.
- It's a coaching aid, not medical advice. Accuracy depends on the camera angle, and a side view works best.
- The cues are starting values that haven't been tested on real people yet.

## [0.14.3] - 2026-12-03
### Manual edits
- 14:51 - edited `js/form.js`, `tests/`
- 14:48 - edited `models/`, `vendor/`

## [0.14.2] - 2026-12-03
### Added
- A small Offline badge appears in the top bar when the connection drops, so it's clear the workouts, progress and demos still work. It goes away when you're back online.
- Online-only voices need a connection; the badge doesn't change what the app does.

## [0.14.1] - 2026-12-03
### Added
- A Share progress button on Progress makes a picture of your totals, streak and badges, in your accent colour. It's drawn on your device: the system share sheet opens where it's available, otherwise the picture downloads.
- Nothing is uploaded, and only the picture is shared, not your workout history.

## [0.14.0] - 2026-12-03
### Added
- Set a time for a daily reminder in Settings > Daily reminder. It shows a notification at that time while Zenith is open, and an in-app message if notifications are off.
- Zenith is a web app, so the reminder works while the app is open and someone is signed in; the settings screen says so. Notifications need your permission, which the browser asks for when you set a time.

## [0.13.1] - 2026-12-03
### Added
- A quick, optional How are you today? check on Today: energy and soreness from 1 to 5. A low energy or high soreness score suggests a gentler session (a little more warm-up, two reps short of target). The plan itself never changes, and the check-in is kept with your history.

## [0.13.0] - 2026-12-03
### Added
- Adaptive rest: after a hard set (one rep or less in reserve) the rest is 30 seconds longer; after an easy set (three or more in reserve) it's 15 seconds shorter. If the rest is already running, it adjusts as you log the effort.
- Tempo cue: an optional slow 3-1-1 tempo line under rep exercises, for controlled reps. Both are switched on in Settings > Workout player.

## [0.12.1] - 2026-12-03
### Added
- Progress shows each benchmark's first retest against the latest, with the change in green or amber, so the progress is easy to see at a glance.
- Shows only once a benchmark has at least two results.

## [0.12.0] - 2026-12-03
### Added
- A Last 7 days card on Today: workouts, active and rest days, reps and minutes of holds, level-ups, and your next focus. It's worked out from your workout history, so it's always kept with it.
- Works straight away for existing profiles, with no setup and nothing new stored.

## [0.11.1] - 2026-12-03
### Added
- Each track in Skills now says what's next: the next move, or the move it's waiting on in another track. Tracks at the top say so.

## [0.11.0] - 2026-12-03
### Added
- Eleven badges, worked out from each person's history: first session, 10, 50 and 100 sessions, 1,000 and 10,000 reps, 10 minutes of holds, four- and twelve-week streaks, a first level-up, and reaching the top of a track.
- Locked badges show how to earn them. A new badge is announced after the workout, with a celebration.

## [0.10.3] - 2026-12-03
### Fixed
- The ambient glow listed under 0.10.2 was left out of that release. It is included now.
- The changelog entries are back in version order.

## [0.10.2] - 2026-12-03
### Added
- A slow, soft glow in your accent colour drifts behind each screen. Turned off automatically when reduced motion is on in your device settings.

## [0.10.1] - 2026-12-03
### Added
- Light or dark theme and five accent colours, chosen per person in Settings > Look & feel. Each person's look follows them, so the kiosk can show different colours for each person.

## [0.10.0] - 2026-12-03
### Added
- **Celebrations.** Levelling up or topping out a move now bursts into colour with a soft chime,
  and a ticked-off set gives a small pop. Turn it off with *Celebrations* in Settings › Workout player.
  Reduced-motion settings skip the animation, and the text always says what happened.

## [0.9.2] - 2026-12-01
### Changed
- The public site repo (`lance6x5/zenith`) now includes this changelog, and its README links to it,
  so the version history can be read next to the published app. The commit log, tools and hooks
  still stay in this source repo.

## [0.9.1] - 2026-11-27
### Changed
- Zenith is presented as a **personal plan**, no longer a "2-year" program: the tagline is now
  "Zero to Zenith · personal calisthenics", the week counter shows "Week 12" instead of "Week 12 / 104",
  and the roadmap, sign-in, onboarding, check-in and finish messages no longer mention two years.
  The plan's phases and saved data are unchanged.

## [0.9.0] - 2026-11-27
### Added
- Runs on the web from GitHub Pages: **https://lance6x5.github.io/zenith/**. Every sync also
  publishes the app files (no tools, hooks or history) to the public `lance6x5/zenith` repo;
  this source repo stays private. See `tools/publish-site.ps1`.
- Installable app (web manifest, app icons for phones, tablets and desktops) and offline support:
  after the first visit it keeps working without a connection. Updates still load straight away.
### Fixed
- A console error when the browser's voices loaded before the app had finished starting.

## [0.8.3] - 2026-11-27
### Manual edits
- 09:57 - edited `.codex/`

## [0.8.2] - 2026-11-26
### Changed
- Company name corrected to **Silverlight DevTech** (est. 2007), the founder's studio name since
  June 2007. The mark reads SILVERLIGHT with "DEVTECH · EST. 2007" beneath it.

## [0.8.1] - 2026-11-26
### Changed
- Company is now **Silverling DevTech** (est. 2007), replacing Argentry. It builds on the founder's
  studio name in use since June 2007 (SilverLight DevTech), with "Silverling" (an old silver coin)
  in place of "Silverlight", which is a Microsoft trademark. The Ag 47 tile stays; the mark reads
  SILVERLING with "DEVTECH · EST. 2007" beneath it.

## [0.8.0] - 2026-11-26
### Added
- Versioned releases: every change is posted under a version number instead of "Unreleased", each
  version gets a git tag, and the app footer shows the version (e.g. "Zenith v0.8.0").
- Hand edits picked up by the autosync watcher become their own patch version automatically.

## [0.7.1] - 2026-11-26
### Changed
- Company renamed from Argentum Labs to **Argentry** (an English word for silverware), because
  Argentum was already used by several companies. The Ag 47 tile stays; the wordmark reads ARGENTRY.
### Fixed
- Page description grammar ("An Argentry project").

## [0.7.0] - 2026-11-26
### Changed
- The app is now **Zenith** ("Zero to Zenith"): gradient wordmark and summit-peak logo in the header,
  a branded sign-in screen, an SVG favicon, renamed launchers and server, `zenith-` backup file names,
  and a "one step closer to the zenith" sign-off after each session. Saved data is unaffected.
  (Briefly branded "R2Z · Zenith"; that name was dropped.)
### Added
- Company branding: the silver Ag 47 periodic-table tile and copyright footer on the sign-in,
  onboarding and Settings screens, copyright headers in the source files, author/copyright page
  metadata, and a proprietary `LICENSE` (All rights reserved). (Briefly "Rajata Labs", then
  "Aurelian Labs", then "Argentum Labs".)

## [0.6.0] - 2026-11-26
### Added
- Git sync: automatic commit + push for Claude's changes (Claude Code hook) and for manual edits
  (background watcher, `tools/autosync.ps1`), with this changelog and an auto-generated commit log.

## [0.5.3] - 2026-11-26
### Changed
- Home setups draw household objects instead of boxes: table for high-incline push-ups, stair step for
  low-incline and one-arm incline push-ups, chairs for decline push-ups, box squats, box pistols,
  Bulgarian split squats, elevated pike push-ups, pike holds and feet-elevated rows.
- Generic boxes (gym setups) are lighter with a highlighted top edge so they're visible.

## [0.5.2] - 2026-11-26
### Changed
- Home dip animations show two chairs instead of dip bars.

## [0.5.1] - 2026-11-26
### Changed
- Home row animations show a sturdy table (kitchen counter for high-incline rows); row cues mention
  the table edge.

## [0.5.0] - 2026-11-26
### Added
- Training setups per person: Home (no equipment), Home + pull-up bar, Gym or park, or Custom.
- Bar-free "Home pull" progression: prone Y-raise → towel pulldown isometric → floor slide pulldown →
  archer floor slide, with animations.
- "You'll need…" household-items line on the Today screen.
### Changed
- Equipment swaps try a list of substitutes (e.g. pull-up → home pull → rows).
- Deficit handstand push-ups work with stacks of books; placement test hides bar tests at home.

## [0.4.2] - 2026-11-26
### Fixed
- Drills that barely moved (elbow-pit rotations, cat–cow, wrist rocks, scapular push-ups, toe pulls,
  ankle rocks…) now have clearly visible motion.
### Changed
- All 45 static holds animate getting into position → hold → release; the player shows the held
  position during the hold timer.

## [0.4.1] - 2026-11-26
### Added
- Animations for all 25 warm-up drills and cool-down stretches, in the player and checklists.
- `serve.py` (no-cache server), `start-kiosk.bat` and `start.bat` launchers; versioned asset URLs.
### Fixed
- Animations frozen by the OS "reduce motion" setting (demos are instructional; toggle in Settings).
- Player layout overflowing on short screens.

## [0.4.0] - 2026-11-26
### Added
- Animated side-view demos for all exercises (inverse-kinematics mannequin, keyframes, props).
- Natural-voice selection: ranks available voices (Edge "Natural", Google, Apple Enhanced), voice
  picker, test button, speaking pace; more conversational spoken cues.

## [0.3.0] - 2026-11-26
### Added
- Exercise dependency graph (prerequisites, next progressions, movement pattern, equipment, joint
  stress, joint-safety cues, common mistakes, video loop slots) with validation.
- 5-minute placement test (strength + mobility checks) that walks the graph to find starting points.
- RIR-based adaptive progression, mastery across sessions, cross-track unlocks, regressions, joint
  easing and mobility-day suggestions.
- Session generator: joint-matched 5-minute warm-up, main work, core + mobility superset, targeted
  cool-down, equipment swaps.
- Hands-free workout player: hold timers with a 5-second get-into-position countdown, interval and
  rest timers, beeps, haptics, voice cues and screen wake lock.

## [0.2.0] - 2026-11-26
### Added
- Multiple profiles for kiosk use: "Who's training?" picker, optional PINs, idle auto sign-out,
  full screen, export/import of everyone.
- Body metrics: weight, waist, body fat, upper arm, resting heart rate, sleep, BMI, trend charts.
- Post-workout effort rating.

## [0.1.0] - 2026-11-26
### Added
- 104-week, 8-phase calisthenics program with 14 progression ladders, workout logging, rest timer,
  level-ups, benchmarks with charts, roadmap and settings.

[0.15.1]: https://github.com/lance6x5/calisthenics-2-year-program/compare/v0.15.0...v0.15.1
[0.14.3]: https://github.com/lance6x5/calisthenics-2-year-program/compare/v0.14.2...v0.14.3
[0.9.1]: https://github.com/lance6x5/calisthenics-2-year-program/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/lance6x5/calisthenics-2-year-program/compare/v0.8.3...v0.9.0
[0.8.3]: https://github.com/lance6x5/calisthenics-2-year-program/compare/v0.8.2...v0.8.3
[0.8.2]: https://github.com/lance6x5/calisthenics-2-year-program/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/lance6x5/calisthenics-2-year-program/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/lance6x5/calisthenics-2-year-program/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/lance6x5/calisthenics-2-year-program/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/lance6x5/calisthenics-2-year-program/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/lance6x5/calisthenics-2-year-program/compare/v0.5.3...v0.6.0
[0.5.3]: https://github.com/lance6x5/calisthenics-2-year-program/releases/tag/v0.5.3
