# Three performances for owner review

Night City Tales · `codex/character-performance-pilot` from `00b94904`. Keep the rest of the cast, saved characters, game rules and timing untouched. Approval of these comparisons precedes any wider work.

## 31 December 2026 · 05:58 UTC

- Isolated worktree /private/tmp/nct-perform-01a2caa3. Verified current main, Blender 5.2.1 LTS and the frozen Bun install. Prior 3D reference pairs are from #628 (Koa and Echo) and #612 (Ember). Koa is a creator recipe, not a saved player identifier. Echo and Ember are review examples.
- Plan to capture the same creator look, raise and recovery, and Totentanz takes before and after, with real human reference, a Blender source rig and reusable poses. Compare paused and moving shots at normal speed and half speed, protect nearby actions, check desktop and phone layouts, test, build, and open a PR. No deployment. Disk has about 3.6 GiB free. Keep uncompressed review frames temporary.
- Work so far is local. Next capture the main baseline. Scratch files and logs in /private/tmp/nct-perform-lab-01a2caa3.

## 06:04 UTC · Main baseline and references

- Captured 54 WebGL frames from the unmodified 00b94904 renderer at fixed times. Chromium verified the Apple M1 Pro Metal backend. Inspected front, profile and opposite views of the original Tech and rifle fixtures and six Totentanz shots. The left hand misses the wrist during Koa's gesture. The elbow and cheek lose their relationship to the stock during Echo's lift. Ember holds a similar brow and closed mouth through her challenge.
- Compared the poses with photographic references for relaxed weight, a wrist check, a low carry, a standing aim and asymmetrical doubt. Use them as observations only. Keep the original actors, costumes, skin, sets, lighting, shot clock and cameras.
- The pilot will run only through unsaved review fixtures. Continue to use the game's real solver and WebGL shaders. Authored action data stays outside the campaign. Work so far is local, pending first rig milestone.

## 06:10 UTC · Authored actions

- Added tools/art/performance for the Koa and Echo armatures, pole and wrist controls, a pose library, and Ember's editable shape keys built on the original fitted head. The two arms use fixed-length chains. The free arm is FK, the pocket and prop hands use targets. New 30 fps tracks are baked into src/features/likeness/performance/takes.json. The original NCM files are read-only.
- Blender 5.2.1 LTS in background mode, saved source, reopened the file and re-exported. Byte-identical 27,151-byte curves, all finite and strictly ordered. Corrected an overlap between two Ember reactions during this check.
- First checkpoint covers source and bake only. Next connect the review-only render paths, check skinning in motion, compare against the main baseline, then run the repository gates. Owner review still required.

## 06:25 UTC · Review integration in progress

- Draft [#642](https://github.com/LeviJohnsonNC/nightcitytales/pull/642) is open with Blender milestone 1fb35c0f. Current local work adds the lazy, unsaved /test-fight?performance=koa|echo|ember route, synchronized Preview and Totentanz render callbacks, a fitted neutral head for Ember at both model distances, gaze shading and final prop hand placement. No other review routes, saved actors or engine state select a pilot.
- Typecheck passed on the first connected pass. Desktop Chromium Metal and WebKit in a 390 × 844 phone layout loaded all three, sought to cues and played at half speed. The external font requests were blocked during checks. All 54 recaptured Before WebPs matched the original 00b94904 captures exactly. Added a larger view switch for narrow screens since then.
- Refining physical contact. Wrist bend at Echo's ready position fell from 80° in the first draft to 33°. Her eyeline came down to within 7 mm on the measured hold but geometric cross-checks show a conflict with the stock. Next correct cheek / hair clearance and verify the pocket seam, then checkpoint. Full gates pending.

## 06:32 UTC · First connected takes

- Review controls, two fitted head packs and scoped prop and eye shading are connected. Echo's hair now lifts over the stock, with about 12 mm between sight axis and eye centre in the hold. Reviewed front, side and rear renders. Koa's pocket stays fixed to the belt. All 668 frames of the body sequences now have automated checks on fixed lengths, planting and movement. Ember's camera and other actors are invariant.
- Corrected the chin relief after the existing profile test rejected the first bake. Re-baked in Blender. Passed 151 tests including both distances, typecheck and scoped ESLint. Next refine hand silhouettes, check Blender control fidelity, make matched motion comparisons and run mobile and desktop verification plus full gates. No widening beyond these review takes.

## 06:41 UTC · Rig and in-scene checks

- Previous checkpoint 83d04b22 reached [#642](https://github.com/LeviJohnsonNC/nightcitytales/pull/642). The next checkpoint moves the palm targets, neck offsets and prop roll into the .blend controls. Seeded Blender's IK hinges to prevent a straight-chain singularity. The bake now refuses a missed wrist. Added untextured stand-ins with the game head and prop silhouettes and planted foot controls. The shipping renderer owns the final fingers, skinning, eyes, cloth and light.
- Rendered two workbench frames. Opened the saved file and used --edited to bake again. All 32,505 bytes of curves and both model packs matched. Passed scoped ESLint, typecheck and the 151 tests. Reused the skeleton's arm dimensions.
- Ember's gaze follows the other actor before she looks away. Added full scene access only via /test-fight?standoff=totentanz&performance=ember. The real three-outcome test with --ember passed on Mac Chromium Metal at 1440 × 900 and 390 × 844 @2x, including play through the first combat handoff. WebKit in progress. The paired viewer, saved comparisons and complete project checks still need final verification. Approval remains with the owner.

## 06:54 UTC · Matched comparison capture

- Previous checkpoint 2e9537ae is on #642. Mac WebKit passed the three standoff outcomes at both sizes, with the expected Ember-specific packs and combat handoff. Review player checks on both browsers confirmed scrubbing back and forward, half and normal speeds, two views on desktop and the individual before and after switch on a narrow screen.
- Adjusted Koa's forearm contour, fingertip curl and gaze. Refit both of Echo's fixed palms to the real rifle and checked individual digits against its shape. Adjusted her gaze, camera margin and replay timing. Corrected shading normals for the neutral sculpt. Re-baked, reopened and independently exported the Blender file. Both alternate heads and 32,423 curve bytes matched exactly. The packing test initially compared the full backing buffer. Checking only the triangle indices verifies that topology is unchanged.
- 155 focused tests passed. A fresh check against 00b94904 again matched all 54 original frames. Captured 917 matched pairs from prepare() to three 60 fps clips at 1920 × 1080. Working evidence at /private/tmp/nct-perform-lab-01a2caa3/matched. Remaining work includes the offline review and compact repository evidence, verification of the adjusted player and final full gates. No changes to any live campaign or general cast selection.

## 07:08 UTC · Review package

- Implementation [122eac01](https://github.com/LeviJohnsonNC/nightcitytales/commit/122eac01f69e980d2928940a0d3bcc0d4134efe4) is pushed to [#642](https://github.com/LeviJohnsonNC/nightcitytales/pull/642). Frozen Bun install, full lint (0 errors, 14 existing warnings), typecheck, 535 files with 7,778 tests and production build passed. [CI](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/52919282812) passed both verification and migration replay.
- Original standoff passed on Chromium Metal, including the original two Ember packs. Final pilot passed on Mac WebKit, including the two pilot packs. Both sizes, all three outcomes and both sides of the first round handoff were exercised. CI and browser checks cannot judge the acting.
- [Owner review](REVIEW.md) has the before-and-after sheet, individual loops and other angles. Each compares the same WebGL output path used in the viewer. The local 1080p reel has 2,751 silent frames over 45.85 seconds, first at 1× then 0.5× per actor. The separate offline player and Blender source are local review files. The player passed Chrome, Chromium and phone-sized Mac WebKit with no external requests. Chromium without H.264 triggered a new VP9 fallback. The revised phone poster keeps the first frame visible during video startup.
- On the built 122eac01 bundle served locally, all three viewers passed frame steps, repeatable scrubbing, model selection, camera checks and both rates. Each two-second run observed 59 visible clock changes, with deliberately capped playback. At normal speed 95th-percentile update intervals for Koa / Echo / Ember were 35.4 / 35.3 / 49.2 ms on desktop Chromium (1440 × 900, Metal) and 41 / 40 / 41 ms in Mac WebKit (390 × 844, 2×). This measures the review clock on an M1 Pro, not GPU completion or physical iPhone performance.
- No deployment, campaign writes or general selection. Physical phone, signed-in play and listening remain unverified. Next review Koa, Echo and Ember with the owner before considering other actors. Confirm CI on the documentation commit separately.
