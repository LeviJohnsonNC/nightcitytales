# Four characters · milestones 1–5

Base `2beabe3d` on `codex/character-likeness-pilot`. The task is to improve three roles and one fully customized player to the standard of the Solo or better. Compare the real apartment and combat at the original framing. Vex is the control. Hold wider use for the owner’s visual approval. Preserve the shared rig, gameplay, saves and portrait service.

Use only local test scenes for the review. The isolated checkout is /private/tmp/nct-likeness-pilot-01a2af4d and logs live under /private/tmp/nct-look-01a2af4d. No user checkout or campaign writes.

## 2026-12-28 16:12:34 UTC · 2beabe3d

Inspected #597 and main. The GitHub ref matches the local merge. The same role can resolve to its signature or a personal face. Ember goes through the existing custom appearance route, with silver braids, amber optics and a cheek scar. Local-only preparation. No changes to the game yet.

Next — Collect matched baseline captures before code edits, then check the face fit in daylight.

## 2026-12-28 16:18:37 UTC · 2beabe3d

M1 · Baseline verified on 2beabe3d. [Review cases and timing](REVIEW.md). Chromium Metal captured the four angles, cargo apartment and live action insert for each player and control. Before captures are in cast/baseline-angles and cast/pre under the local logs. The motion comparison still needs both takes. No game edits at this checkpoint.

Next — Sculpt the four heads and inspect the first real fit before work on movement.

## 2026-12-28 16:31:00 UTC · 04efb453

[Draft #601](https://github.com/LeviJohnsonNC/nightcitytales/pull/601) has M1 at 04efb453. Local work includes measured front and side profiles in tools/art/models/sittings.ts, crown continuity, a shared fitting for lids and skin mounts, and selection in src/features/likeness/models. The custom face is gated to the exact bone and age choices of Ember independently of cosmetics. Changed the angle study to check the actual mounted surfaces. The first bake passed its binary round trip. On visual inspection the first study had horizontal lip creases extending into the cheek. Blending depth instead of texture rows removed them in study2. Working on jaw, nose and lip contours. No readiness claim. No wider use.

Next — Check the revised sculpt from multiple angles, both mesh tiers and the edge of the beard. Add scope and geometry tests before the M2 checkpoint.

## 2026-12-28 16:34:58 UTC · 04efb453

M2 · Code and baked surfaces ready for a checkpoint. The day study from four angles is cast/study3. All eight local Metal scene checks completed under cast/fit, including the expected face and shot results. The first blink grid, cast/blink2, exposes visible edges at the lid and a fading pupil. The current board is 1,594,113 bytes vs 1,504,416. Only the chosen close-up packs are loaded at portrait size. Likeness tests passed 128/128 and targeted lint passed. Fixed two missing returns in the fit selector, then typecheck, its lint and 6 scope and mesh tests passed. No full run yet. PR #601 remains a draft.

Next — M3 — compare modeled eyes, verify blinks on both sides, style the facial hair, wisps and hardware. M4 needs a camera comparison, body, clothing and stance. Leave wider use on hold.

## 2026-12-28 16:44:36 UTC · 05da2634

M2 pushed at 05da2634. M3 eye and skin pass ready locally. The first full-white eye shell in cast/blink3a looked too wide and lost the lash shadow. The curved cornea now retains the original pigment, and the moving lid occludes the pupil. See cast/blink3b, blink3c, skin3 and eyesBoard. Neutral, partial and full blink assessed in detail and room meshes. Targeted lint, typecheck and six mesh tests passed including closed-lid positions on both tiers. Board 1,597,036 bytes. Test forces eye phases only for these diagnostic stills. Motion and final normal scenes remain.

Next — M3 continues with the hairline, beard and hardware, then the M4 body and in-game shots. Keep #601 a draft through review.

## 2026-12-28 16:58:02 UTC · d9138c3a

M3. Added curved eyes with a fitted aperture and moving lids at both distances. Tuned eye motion, makeup, facial tension and the skin highlight. Shaped the undercut and gathered twist, refitted Diesel’s facial hair and mounted the different cheek rails on Sterling and Diesel. The personal player keeps independently selected hair, optics, skin, scar, tattoo, implants and armor. Rejected the first pale iris, a hard rear hairline and a heavy bar over the mouth after real renders. The portrait-only twist weighs 299 kB and the board now 1,643,256 bytes compressed. Ran the offline cutter, 129 likeness tests, targeted lint and typecheck. Six Metal sheets cover daylight angles, board, stagger under neon, smile, aim and body. Ember in hardware was also checked under neon. One new test incorrectly passed a partial player input as a resolved Look. Corrected it to use playerAppearance and reran the suite. Full gameplay with the final fitted hair, complete suite, performance review and owner review remain.

Next — M4. Compare bodies in the shipping rooms and fights, tailor the silhouettes and motion, then test the firing angle. Keep Vex and the rest of the cast unchanged.

## 2026-12-28 17:06:27 UTC · 18e21fae

M4 movement. Applied four resting poses before character gestures, injuries and hand IK, with a small chest and head turn only in an unobstructed guard. Kept the personal player's Role, attitude, gear, finger gestures and injury handling. Compared live apartment idles and wrist transitions at the two orientations. Reworked the lapel, free wrist and belt poses. A wrist test exposed a floating-point residue on an injured gesture. Kept that hand out of all the new grips while it is injured. Typecheck, focused lint and 59 movement tests pass, including still mode, planted feet, occupied belt, guard, injury and unaltered aim.

Next — M4 garments, material and lighting, then measure the live firing camera. Leave all four behind the existing appearance and rig selection.

## 2026-12-28 17:15:56 UTC · caf7bccc

M4 clothing. Added segmented close-fitting knees, the small lead and jacks on Null’s coat, Sterling’s folded peak lapels, pressed trousers and cuffs, the raised back of Diesel’s single messenger strap and two trims for the riding jackets. The player keeps their own print, dyes, armor, sleeves and hardware. Calibrated skin and material reflections with the room and weapon lighting. Reviewed turns, crouch, gesture, street and equipped looks and both sides of the full figure. Reran the offline bake, typecheck, focused lint, 139 likeness tests and eight Chromium Metal checks at 390 × 764 @2x. Each fight with the standard lens matched its earlier action summary and insert frame count. The compressed board is now 1,684,545 bytes.

Next — M4 firing angle study on the four only. Keep the original perspective captures from look4 for the direct comparison. M5 review remains.

## 2026-12-28 17:24:55 UTC · 61e48380

M4C · Separate camera path for the four fitted players during the brief firing insert. The original stays intact on other rigs and the duel is unchanged. Compared three arcs. Cast/desk3 checks all five at 1366 × 810 with the original results. Prior phone trials in cast/lens1 and lens2. Typecheck, focused lint, 12 projection and charge tests passed. First comparisons use cast/look4 for unchanged firing angle and cast/oldHome for unchanged apartment conditions. Recording the merged build from a local archive on port 5887. No timing changes. Measured insert length varies by a couple of video frames between captures. Compare against the same action landmarks.

Next — Check the selection portraits and go over the four full figures once more, especially the two leather outfits and Sterling’s lapel hand. M5 proof and owner approval still needed.

## 2026-12-28 17:34:41 UTC · fd2cdc04

M4D · An extra check at player distance and in profile caught the right wrists disappearing into the jackets. Diesel rests the right hand at his pouch and Ember braces against the belt. Adjusted Sterling’s grip and separated a single fitted scarf and the two street cuts. See cast/style4d, gt4c and spinStudy. All five checks in the apartment passed, along with 139 likeness tests, typecheck, focused lint and a full art round trip. Board 1,695,370 bytes. Merged game’s before footage and 60-angle head and body sequences are captured for all five including Vex. Investigating the straight row of cuffs on Ember’s braids and the even spacing around the twist. No expansion.

Next — Check the rotating hair and refresh the stock picker portraits before the final footage and verification. Keep Vex, the rest of the cast and combat results as controls.

## 2026-12-28 17:42:46 UTC · d6f07835

D6f07835 staggered the fitted braids and swept the fine hair at the nape. Verified 139 likeness tests and checked both hairstyles in the room and both mesh tiers. Split the additional room meshes by wearer. The original board.bin is byte identical to 2beabe3d. Each pilot adds 48,352 to 81,493 compressed bytes to it. Typecheck, focused lint and 430 tests passed. The recovery tool’s stale sitterForCard import was corrected. Chromium Metal and WebKit passed the extended file failure, repeat retry and context restoration cases (cast/fallback2).

Next — Refresh only Null, Sterling and Diesel’s stock picker thumbnails. Capture M5 comparison and verification from these exact assets. No wider rollout.

## 2026-12-28 17:56:07 UTC · e663ae54

E663ae54 updated only the three stock role thumbnails. The game’s Ember card was identical between the two equipped scenes, distinct on changing to streetwear. The offline review now has 60 angles per head and body per side plus both phone recordings and fixed-camera comparisons. All five paired walks arrived at frames 75 and 135. All opening shots start on frame 48. Vex’s two complete rotations differ by at most one channel level. The stock cards and four side-by-side boards were inspected. Software Chromium timed out late in two checks while processing the recordings. Investigation is open. New main 86af701a adds a separate character creator. The only overlapping file is docs/AI_HANDOFF.md.

Next — Complete the owner gallery and rerun timed-out Playwright checks, then merge origin/main’s creator handoff with the pilot record and test the combination. Hold expansion.

## 2026-12-28 18:10:30 UTC · 00d0a86a

The offline gallery passed Chromium Metal and WebKit. Both engines decoded all 1,200 angles and 15 clips. Compared the four desktop firing poses and Vex. Confirmed Diesel’s shot left Saint staggered at 8 of 22 HP in both builds. Badges, cards, no-GL, restored surfaces and role checks passed on both engines. A side view showed Null’s left hand hovering as she turned. A local wrist test tracks her fastener and Sterling’s lapel through both glances. Current main 86af701a overlapped only in the handoff. Kept all of main’s handoff and prepended this record. The combined checkout is /private/tmp/nct-four-integration-01a2af4d on port 5874. The earlier software run continues separately on the unchanged build.

Next — Check the combined creator, finish two finer hand placements and rerun the comparison and browser checks. [PR #601](https://github.com/LeviJohnsonNC/nightcitytales/pull/601) remains a four-character review.
