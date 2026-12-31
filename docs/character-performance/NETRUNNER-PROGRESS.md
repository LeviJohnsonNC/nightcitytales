# Netrunner in character creation and at home

Night City Tales · 31 December 2026 · `codex/netrunner-creator-home` over `6d8bd57a`

## 15:33 UTC · Matched baseline

- Owner requested the Netrunner in the creator and apartment after the Koa, Echo and Ember pilot. Keep this change confined to the two standing performances. Preserve combat, interactions, other Roles, saves, inspection and reduced motion. No deployment or live campaign writes.
- Verified merged #642 and current main. Isolated worktree in /private/tmp/nct-net-perform-01a2caa3, scratch and logs in /private/tmp/nct-net-lab-01a2caa3. Frozen Bun install passed. Captured main with the same unsaved player in both game views, plus side, stock and equipped studies. Overlapping wrists, splayed elbows and an unsupported projection are visible.
- Next fit the rest and reach, check palm direction and finger contact, then verify interruption, clothing and screen sizes. Publish matched views and motion alongside the PR for owner review. No current blocker.

## 15:37 UTC · Standing contacts

- Changed `src/features/likeness/models/stance.ts` and added Netrunner tests. The pocket follows the pelvis through turns. The drawing arm clears the belt with armor, deck or slung gear. Kept cast strap contact and eased chin angle.
- Checked real renders in both views and the side angles of two builds, a stock Role model and an equipped player. Moved the wrist back after a close view showed a fingertip beyond the pocket seam. Fixed the proportions argument in the new test fixture. All 68 tests in four focused suites now pass (`resttests.log`).
- Next animate the reach, key placement, gaze and release. The earlier typing motion is still present at this checkpoint.

## 15:52 UTC · Gesture and interruption

- Pushed the standing milestone `964e1e55` and opened [draft #643](https://github.com/LeviJohnsonNC/nightcitytales/pull/643). Follow-up work is local on that branch.
- Authored the panel and taps in Blender with planted feet and wrist controls. Reused the earlier sampler and palm orientation. The game's arm solve handles body dimensions and interrupted movement. A separate spring for each wrist lets the support hand arrive first. The fingertip drives the highlight. The head, brows and eyes settle on the working plane.
- First hardware renders showed a gap above the keys, then the other fingers intersecting them. Retuned the elbow, wrist and finger extension. The room view also showed the keyboard edge-on. Reduced the pitch and checked from both directions. Inspected all ten creator outfits, straight and curved frames, heavy plates, a deck, a slung gun and the stock Netrunner.
- Blender 5.2.1 round trip matched the 3,155 byte export. Scoped lint and 87 focused tests passed, including the apartment motion clock, a walk, sitting and changing clothes. A too-narrow look type in the new test needed correction after typechecking. Checking again. Main revision recorded at 30 fps. Next verify the revised frames, commit the code, run wider gates and prepare the review.

The corrected test helper accepts the full game Look including stock clothing. Scoped lint, 87 tests and typecheck passed on this batch (`testtypes.log`).
