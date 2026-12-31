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

## 16:03 UTC · Matched views and full checks

- Pushed the gesture milestone `2802108e`. [CI](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/52994378179) passed. Full lint (14 existing warnings), typecheck, 7,789 tests in 536 files and production build passed. See `lint.log`, `testtypes.log`, `tests.log` and `build.log`.
- The 222-frame creator and home samples for each version agree on right wrist, keyboard cursor and clock to within 1e-9. All 30 control renders matched byte for byte across the nine other Roles and the injured Netrunner. Compared head and foot framing, facing and clothing across desktop and 390 × 844 phone previews.
- Stepping a paused apartment by hand under WebKit failed during the first draw on both revisions. Letting the normal walk finish before stepping fixed capture. Checked the unmodified WebKit loop at normal and reduced motion, both through a wardrobe change. The production build intentionally omits the development stage handle. Use the visible controls there.
- Local 20.1 s reel, gallery sources and logs are outside git. Next finish production browser checks and add the review to the PR. No physical phone, signed-in session or release.

## 16:09 UTC · Production and review

- The production bundle of `2802108e` passed nine Playwright checks for the creator and wardrobe. Three duplicate screen sizes were skipped by the existing project selectors (`pw.log`).
- Reopened a local Netrunner draft in the built creator. Changed the view, took and kept the unsigned preview, followed the Netrunner at home and changed their attitude through the wardrobe. Checked Chromium and WebKit on Mac at a phone viewport, including the equipped case, reduced motion and manual animation in WebKit. No errors or lost WebGL contexts (`release-*.log`). Unsigned previews show the usual outline when taking a photo.
- Added [the guide](NETRUNNER.md), full screens, cropped comparisons and three animated WebPs to this review checkpoint. The separate offline viewer passed playback, scrubbing, framing and moment checks in Chromium and WebKit. The local review also includes a 20.1 s MP4 and full-size screens. No external assets are needed by the viewer.
- Next check CI on the docs commit, then owner visual review of [#643](https://github.com/LeviJohnsonNC/nightcitytales/pull/643). No further Role rollout, merge or deployment. Physical iPhone and signed-in campaign checks remain open.
