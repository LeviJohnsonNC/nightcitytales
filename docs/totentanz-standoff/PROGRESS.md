# Two Fingers of Chrome · Totentanz

Milestone 1 only. Ember, the veteran and the lookout at the bar in D4. A local, playable case with three performances and a handoff to the real fight. Keep all campaign rolls, rewards, opponents and saves authoritative. No model calls, paid services or live writes. No further rollout without review.

## 29 December 2026

- 01:01 UTC. Verified main and the approved cast PR. Read the product, handoff, current standoff rules and combat fixture. The main checkout contains unrelated work. The task branch starts clean in a separate worktree. Installed frozen dependencies offline.

- 01:08 UTC. Extracted the existing unsaved fight fixture for reuse. Three seeded takes use Life’s actual checks. Four branch tests, targeted lint and typecheck passed, including removal of the second fighter and initiative. Checkpoint on the task branch for a draft PR.

- 01:17 UTC. Pushed 73ee63e0 to draft PR #605. First set, lighting, camera and performances local in src/features/skirmish/totentanz. Passed typecheck and focused lint. Independent test canvas needs the TanStack client environment.

- 01:24 UTC. Local second checkpoint. Built and inspected the metre-scale club, reflections, fitted optic, asymmetric character lighting and six performance clips on Metal at desktop and phone widths. Reframed Pin’s exit and the optional player-first draw. Verified 53 targeted case, model and blocking tests, lint on changed files, and full typecheck. Last lens refinements still need in-game inspection.

- 01:37 UTC. Added the isolated /test-fight?standoff=totentanz route, title, free decisions, seeded screenings, club sound, mute, skip and handoff into SkirmishFight. Typecheck, targeted lint and 110 relevant tests passed. All three completed on the desktop Chromium development route and the draw reached combat at phone width in WebKit. Found and corrected a context disposal race and a loading gap. GPU frame timing and visual verification pending on the final build.

- 01:42 UTC. Playable checkpoint 16e38d6c pushed on #605. Verified a standalone HTML build in Chromium with one local file request, both nonviolent branches, enemy-first transition and a further player turn. Tested reduced motion and missing 3D scene as separate routes. Reviewed 52 shot samples.

- 01:51 UTC. Refined the eye exchange, reflective chrome hand and glass, contact shadows, the two distinct retreats and the room mix. Inspected the new close-ups on the development renderer. Focused lint, 53 tests and typecheck passed. GitHub passed both jobs on 16e38d6c.

- 02:03 UTC. 0c9506b5 pushed to #605. The private Krail fitting now survives the switch to combat. Verified the fitted and ordinary portraits side by side. The phone-width WebKit route ran all three branches. A Chromium timeline exposed a 2.7 second false player-turn label. Corrected both visible and spoken turn announcements and checked the sequence from first board frame through round 2. Idle rendering capped at 30 Hz, offscreen rail reflections culled. Typecheck and 95 focused tests passed. Lint had only existing refresh warnings.

- 02:14 UTC. Pushed a9bacd90. Locally reframed the portrait opening to include Pin and the full sign. Retuned the sound after listening to the recording, using the existing unscored club ambience, close foley and a short motor sound. Fixed a short landscape menu after measuring 14 viewport sizes across four screens. New shot test and 55 focused checks passed. Verified fresh choices and a lost context in a local build. Desktop recordings complete. Corrected the motor helper’s input from AudioContext to BaseAudioContext after a typecheck diagnostic, pending another check.

- 02:16 UTC. Confirmed the motor type fix with full typecheck. Added the local Playwright check in tools/scenes/totentanz-standoff.mjs. Six real-time captures used the disconnected preview, three desktop and three in a 414 × 896 CSS viewport at 2×. Inspected the same three transitions in the portrait material. The new framing keeps the full group in the first phone shot. Full suite and built-browser checks outstanding.

- 02:28 UTC. ed61309a pushed. Full suite passed with 7,055 tests across 497 files. Build, typecheck and lint passed with 21 existing warnings. Chromium and WebKit both played the three takes and advanced combat to the third round on the local production build at 1440 × 900 and 390 × 844. Corrected an instrumentation race on the retired canvas. Owner requested a more distinctive title. Replaced the lettering with Two Fingers of Chrome, updated the menu, browser title and PR, and rechecked the title, menu and choices at 14 sizes. Re-recording all six views from the renamed build.

- 02:36 UTC. 7eff0b9b pushed. The renamed playable preview and six new real-time captures were produced offline. All five exported films decoded and matched the captured shots at 492 sample points. Verified a complete unsaved loss, return from the result screen and title reload. A targeted axe scan flagged the patience pips, now labeled as a grouped indicator. Rechecked five views with zero reported violations in that scan. Final production build, typecheck, 7,055 tests, changed-file lint and Chromium desktop and phone-width walkthroughs passed. Full lint previously reported 21 refresh warnings, zero errors.

- 02:39 UTC. Confirmed 7eff0b9b on #605. The final local implementation at 2a3c9148 also passed the production WebKit walkthroughs at 1440 × 900 and 390 × 844, including visible initiative and a playable third round. Added frame intervals, three in-game panels and replay instructions in [the review guide](REVIEW.md). The playable offline copy and captioned recordings are local review files. No physical phone, signed-in campaign or hosted preview tested.

## Next

Check the latest jobs on [#605](https://github.com/LeviJohnsonNC/nightcitytales/pull/605). Owner to review Both walk, One stays and They draw before any expansion or merge. No other venue or campaign integration in this milestone.
