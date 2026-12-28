# Night City Tales · hero study

Art review of a single man from the reference. No roster changes until the owner approves the proof. Start from 4117a2c9 in /private/tmp/nct-character-art-01a2af4d. Keep the primary checkout untouched. Local captures and logs under /private/tmp/nct-character-evidence-01a2af4d. The owner requested an isolated demonstration before going wide. Leave merging to them. No rules, model calls, saves or hosted campaign writes.

## Checkpoints

### 2026-12-27 15:19:28 UTC · 4117a2c9 · codex/hero-character-proof

Confirmed main at 4117a2c9. Paused #594 in draft at 7099654c. This clean branch excludes those changes. Generated a matching front and profile sheet and an outfit turnaround for the owner’s target character. Both source files and prompts are local in the Solo/art review folder. No in-engine evidence yet.

Next — Fit the head and clothing to the existing skeleton and inspect the real-time result, with and without eyewear, before any wider decision.

### 2026-12-27 15:25:38 UTC · 4117a2c9 · codex/hero-character-proof

Implemented single-character head topology, temple hardware, lid motion, removable eyewear and a skinned texture renderer in tools/art/hero. Compressed source art to WebP. The body is still to be built. First geometry check has finite positions across 35,643 vertices. Local only, no production imports or roster edits. #594 remains paused.

Next — Capture close-ups from multiple angles in Chromium. Correct alignment and light, sculpt the haircut, then make the clothing and review the silhouette in the real apartment.

### 2026-12-27 15:32:06 UTC · 4117a2c9 · codex/hero-character-proof

First playable face study. tools/art/hero holds a review-only WebGL mesh using the real Body and rest frames, three original texture sheets, a Bun offline builder and Chromium inspection tool. Aligned the brow implant to the profile, fitted lids, a removable pair of lenses, shaped locks and stubble. Reviewed front, profile, three-quarter, rear, overhead and blink in face01 to face06. Final head pass heroTs3 passes scoped tsc, ESLint and whitespace after fixing the local viewer declaration. Standalone first look exported. This is a high-detail prototype with 65,967 vertices before clothing. No runtime integration or performance claim. Local through this checkpoint.

Next — Create the matching layered jacket, prosthetic arm, cargo pants and boots on the game skeleton. Inspect again before showing this individual in the apartment.

### 2026-12-27 15:32:43 UTC · 88d9800e · codex/hero-character-proof

88d9800e pushed to the isolated study branch. Scoped TypeScript, ESLint and browser screenshots passed for that implementation. Staged whitespace check then flagged the extra terminal newline on this record. Corrected the record writer and added build instructions. No changes to the game or #594.

Next — Keep this draft isolated. Fit the costume and test at apartment size before the owner’s review.

### 2026-12-27 15:42:37 UTC · 7372dc4f · codex/hero-character-proof

Draft #595 confirmed at 7372dc4f. This checkpoint adds a higher-resolution jacket sheet, wrapped lapels, sleeve folds, strap, belt, two moving hands and a panelled left forearm. Reviewed chest1–2 and sleeve1–3 from elevated, back, front and both three-quarter angles. The upper body now has 103,178 vertices. Corrected the zipper’s joint type. Scoped tsc, ESLint and diff checks pass in heroTS6. Nothing from the study is imported by production.

Next — Fit cargo trousers and boots to the same skeleton. Then test the stance, motion, detailed and simplified renders and the real apartment lighting. Keep both drafts unmerged.

### 2026-12-27 15:50:21 UTC · a6f3e56f · codex/hero-character-proof

PR #595 holds the head, jacket and upper body through a6f3e56f. Full mesh now fitted locally with trouser folds, cargo pockets and straps, boots and a pocket-specific rest pose. Corrected the knee UV limits and wrist position in full2 and pocket. Added a smaller room cut and a shadow index set. Local probes report 20,001 room vertices, 33,598 triangles and 3,458 triangles per shadow versus 236,202 full-detail triangles. No timing claim yet. Standalone code through heroTs8 passed. The new room-only adapter is unverified.

Next — Inspect the one character in the local test apartment, compare actual framing and measure submission timings. Refine any gaps, then finish motion and the offline review.

### 2026-12-27 15:55:14 UTC · a6f3e56f · codex/hero-character-proof

Complete single-character model. Head through boots, a hand in the right pocket, anatomical left cyberarm, a textured role-switcher portrait and two geometry densities. Reviewed full1–2, hands1–2 and four apartment captures on Chromium/Metal. apt4 uses the same stock Solo location, pose framing and zoom for the comparison. Night and day both rendered. 20,001 room vertices, 33,598 triangles and 3,458 shadow triangles. Scoped tool tsc, ESLint and diff checks passed in heroTS10. Review only, not production. No physical device or campaign validation.

Next — Check this one man in motion and in the test fight. Test the viewer and collect comparison footage, then run repository checks. No changes to the rest of the cast.

### 2026-12-27 16:04:36 UTC · daca28dd · codex/hero-character-proof

Pushed through daca28dd on draft #595. Local explorer in tools/art/hero now uses the game’s Body for idle, walk and guard. Offline viewer-check on ui1 passed interaction and responsive geometry at 1280, 390, 320 and 832 px, including paused motion. The screenshots exposed square boot shadows and a clipping issue between the collar and shirt. Revised the floor scale and inspected collarA/B plus a diagnostic material pass. No changes outside the study. The moving hands, shoulder material and pocket still need attention.

Next — Finish those surfaces, repeat offline and local apartment checks on the changed implementation and test the same actor in the unsaved fight. Keep #594 paused.

### 2026-12-27 16:05:06 UTC · daca28dd · codex/hero-character-proof

ui2 corrected the floor shadow and shirt intersection. Scoped tsc, lint and diff checks passed in heroTS13. All four offline viewport checks passed with animation, rotation, glasses, lighting, pause with a frozen stride, reset, no network requests and no GL errors. Inspected the phone face, body and walking frames. This is an isolated art proof with a manually fitted garment.

Next — Refine the pocket, hands and shoulder visible during the walk. Then check the same actor on the combat board and capture the review reel.

### 2026-12-28 00:14:28 UTC · 88bf3abe · codex/hero-character-proof

88bf3abe pushed on #595. Added an original palm, knuckle and prosthetic atlas, improved the finger curl and linked the pocket opening to the actor’s actual wrist position. Inspected joints0–1. The local fight experiment used the stock gun and only replaced the single test player. Scoped checks passed in heroTS15. Club1 rendered 65 close-up frames without GL errors and produced the expected hit, but one more frame ran between two Playwright calls before teardown. Changed the test to uninstall and snapshot counts in the same browser task.

Next — Repeat the fight with the atomic teardown, inspect the pose during the insert, improve the shoulder and finish the visual comparison. No production changes or wider character work.

### 2026-12-28 00:16:52 UTC · 88bf3abe · codex/hero-character-proof

heroTS16 passed. The first attempt to drive the fight clock before page load timed out waiting for the board in club2. Installing it after aiming resolved that. Real-time phone clip club3 and frame-stepped desktop club4 both returned controls with ‘You hit Saint for 6’, no GL errors, gun and close-up submissions, and unchanged preview counters after teardown. Inspected the face, hands, rifle shot and HUD. Solo’s hands use their own new atlas. Background figures retain the game renderer.

Next — Bring the shoulder, pocket fabric and the single pictured rifle up to the same standard in close-up. Verify the final viewer, apartment and test-fight captures and publish the review on #595 only.

### 2026-12-28 00:25:47 UTC · e64fceea · codex/hero-character-proof

New detail atlas, shoulder padding, motion-responsive grip, rolled cuffs, cargo pocket texture, boots, eye closure, angular collar sampling and rifle pose in the explorer. Inspected aimA, club5, apt5, eye1–2, fitB, ui3 and collarFix. The matched shot returned the same recorded hit and GL checks passed. Desktop, landscape and two phone layouts passed offline including the added Aim control. Scoped tsc passed. Corrected the single Prettier space reported in heroTS18 and confirmed lint on that file plus git diff --check. Prior CI run 52193751554 on e64fceea reported a Docker registry data limit during Initialize containers, before SQL ran.

Next — Check motion in the local room and in the final combat scene. Finish the review media, estimate draw and memory costs for this one actor, verify the repository and watch current GitHub checks. No cast rollout.

### 2026-12-28 00:35:53 UTC · 488fa68e · codex/hero-character-proof

The 488fa68e checkpoint is pushed. CI run 52194839977 passed both applicable jobs including migrations. The local board now shares its shader and six textures with the denser firing insert. club6 captured a rifle attack, the same hit for six and a working return to the board. apt7 recorded the walk in both directions at phone width. Inspected tune1, portraitFinal and collar1–3, refined the cheek plane, articulated wrist band and folded lapel hardware. These follow-up changes are local until the next checkpoint.

Next — Validate the final actor in the fixtures and offline viewer. Save a comparison and motion reel, check geometry budgets and rerun the repo gates. Hold all work on other characters for the owner’s art review.

### 2026-12-28 00:38:33 UTC · 488fa68e · codex/hero-character-proof

Local final geometry, shader, fixture adapters and verification tool pass the focused TypeScript project, lint and whitespace (heroTS20). Bun verify checks topology, attributes, weights, arms meeting both grips and the source dimensions. aptFinal captured both lighting states, 136 frames and two arrivals on Metal. Its 120 live requestAnimationFrame intervals averaged 8.41 ms with the stock actor and 8.43 ms with the study at 390 × 688, 2×. clubFinal and clubPhoneFinal returned the same six-point result after a working firing insert at 1280 × 720 and 390 × 760, without GL errors. The refreshed Solo.html passed uiFinal in four offline sizes. Sent the private comparison to the owner.

Next — Checkpoint this single-actor implementation to draft #595. Prepare motion evidence, check full repository gates and gather CI results. No broader changes without art approval.

### 2026-12-28 00:48:08 UTC · 7985172a · codex/hero-character-proof

Pushed 7985172a. CI 52196408908 passed both jobs. Local heroAll passed 8,476 tests in 564 files, typecheck and lint with 17 existing Fast Refresh warnings. The first synchronized replay exposed a guard during the pivot. The local fixture adapter now uses relaxed hands and allows time for foot placement. aptReview verified 175 frames, with no hand reaching more than 6.5 cm above the pelvis. Scoped project check heroTS22 and lint passed. Captured the final 590-frame, silent 1080p Solo.mp4 locally, checked every frame decodes and inspected the cuts. Temporary WebKit 26 ran the same four viewer sizes and two unsaved scenes. Playwright offline initially refused the local file itself, so WebKit now blocks HTTP requests and allows file URLs.

Next — Finish repeatable WebKit checks on the review scripts, the production build and formatting. Commit review-only frames and instructions with the pivot fix and update draft #595. Keep #594 paused pending the owner’s review.

### 2026-12-28 00:53:08 UTC · c5b0e918 · codex/hero-character-proof

Implementation c5b0e918 on codex/hero-character-proof, based on 4117a2c9, with [review instructions and in-engine captures](REVIEW.md). Matches the same source tested in heroAll for the game. Only tools/art/hero, tools/scenes/hero-*.mjs and review documents changed. heroBuild and heroFormat passed, with no study shaders, adapters or WebPs found in the production artifacts. The focused TypeScript project passed after the pivot adjustment. Stage, body, pose, role image and GL checks passed. Corrected an out-of-scope variable in the real-time arrival log and ran the final scripts. Both WebKit 26 fixtures passed at phone width, viewer checks passed in Chromium and WebKit at all four sizes and the Chromium walk sequence passed all 175 recorded frames. Chromium uses its normal cache and the added WebKit browser was isolated in a temporary directory. A private 1080p reel, side-by-side with the supplied photos, and the offline viewer are local to the owner. No hosted campaign or physical handset was used. No game changes or merge. The implementation and this handoff go to draft [#595](https://github.com/LeviJohnsonNC/nightcitytales/pull/595) together.

Next — Owner art review of #595. Verify its latest CI before merging. Keep #594 paused. Only with approval, test a second contrasting character against this quality target before planning a cast rollout.
