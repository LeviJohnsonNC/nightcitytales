# The other nine Roles in creation and the apartment

Night City Tales · 31 December 2026 · `codex/role-performances-creator-home` from `08f3c018`

## 16:35 UTC · Scope and baseline

- Owner approved the remaining nine Roles in both character creation and the apartment after reviewing [the Netrunner](NETRUNNER.md). Compare each before and after. Preserve the approved performance, the three opt-in studies, combat, activities, interrupted motion, inspection, reduced motion and game state.
- Verified #643 merged and fetched main. Its tree matches the running baseline `e40b7721`. Isolated worktree in /private/tmp/nct-roles-01a2caa3, scratch and logs in /private/tmp/nct-roles-lab-01a2caa3. Frozen Bun install passed. No hosted campaign, merge or deployment.
- Next capture current poses on both screens, tune the standing contacts and gestures, then test and publish the comparison set.

## 16:47 UTC · Standing contacts and before captures

- Fitted nine different rests to the belt, lapel or thigh. Use the outer layer when gear occupies the waist. Kept the Netrunner, visitors, arm injuries and inspection on their existing paths. Inspected all nine in front and profile plus stock and armoured views.
- Captured 18 before clips on the merged tree. The 3,482 frames at 30 fps reproduce each performance across both views to within 3e-13 in the sampled wrist, eye, head and time channels. Saved 36 desktop and 36 phone-layout stills from the local creator and room. The apartment uses the same unsaved appearance as the creator. No account access or writes.
- Seven focused suites passed (134 tests), scoped ESLint and typecheck passed. Retired the two clean merged temporary checkouts after capture to recover disk space. Used two test workers after an initial temporary-space failure. Logs and before media are in the scratch directory above.
- Next author the moving gestures and facial cues, verify contact through interruptions, then cut matched comparisons and run the full gates. No merge or deployment.

## 16:59 UTC · [Draft #645](https://github.com/LeviJohnsonNC/nightcitytales/pull/645)

- Rest checkpoint pushed as `e3a04ae4`. Nine editable Blender actions, runtime fitting, eyelids, gaze and release into a walk now local. Controls live under tools/art/performance and src/features/likeness/performance, with hooks in stance, the player skeleton and the existing figure springs. No new runtime dependency.
- Early movement pass failed two Lawman ear distances. Resolved with a moving head landmark and index reach. Focused 134 passed after correction. Frame sampling revealed a Nomad palm reversal and a fast elbow swing on interrupt. Adjusted the path, forearm turn and departure springs. Inspected front, side, facial and armoured views. Continued fitting and regression tests are pending.
- Next verify the revised contacts, the unchanged controls and body handoffs, commit the movement checkpoint, then record final comparisons. Keep the PR unmerged.

## 17:04 UTC · Motion checkpoint

- Tested all nine through rest, lift, contact and return, plus actual Person walk and sit interruptions with a subsequent outfit update. Seven focused suites passed (152 tests), scoped ESLint and typecheck passed. Both Netrunner variants and four arm-injury controls match all 30 earlier renders and traces. Blender 5.2.1 re-exported the new file identically. Regenerated prior actions, Netrunner keys and both Ember head meshes also match byte for byte.
- Reviewed close, angled, stock and equipped views. Tuned the Tech switch, Medtech pulse, Exec cuff, Solo shoulder, Nomad collar and Media finder. Kept the mirrored earpiece and jaw gestures registered to the moving face. First-step elbow travel dropped in the 30 fps interruption probe.
- Capturing the revised local game on Chromium and phone-sized WebKit. Next verify paired clocks and outfits, finish the comparison gallery, run full local and production checks and review the PR. Physical devices and authenticated games remain untested.

## 17:18 UTC · Local visual review

- Pushed movement as `ccc19936` on #645. Audited the paired creator and room takes, 3,482 frames per revision. Compared desktop Chromium and phone-sized WebKit screens and captured 36 viewing angles per stance for both revisions.
- The local review includes nine stills, nine paired clips, the full reel, both screen sizes and the editable Blender source. Verified switching, playback, frame selection, rotation and full screens in both browsers. Full lint exited 0 with 14 existing Fast Refresh warnings. The full suite is running.
- Next check the production build and local routes, add the nine GitHub comparisons and finish CI. The migration service image hit a registry limit on the hosted runner before starting the database. No schema changes.

## 17:29 UTC · Production and review

- `ccc19936` passed the full local suite (7,816 tests, 537 files), typecheck, lint and a production build. The first asset copy ran out of temporary disk space. Cleared disposable build and capture buffers and rebuilt from the same source. [CI](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/53005009837) passed on retry after the registry limit and an unrelated five-second feud simulation timeout. No test limits or workflow changes.
- 19 production Playwright cases passed across desktop and touch Chromium, including creator fallback, photos, wardrobe, armor, cyberarms and switching weapons. The existing project filters skipped three duplicate viewport cases. Two more follow-camera cases passed with the development build, which exposes the stage handle those tests read. The mixed run was interrupted and split by build. Logs in the scratch directory include `tests-full.log`, `build2.log`, `pw.log`, `gear.log` and `camera.log`.
- In the production build, checked all nine local drafts separately in desktop Chromium and 390 × 844 WebKit. Took and kept pictures, entered the example room, followed each character, tried Walk and Idle and applied a wardrobe change. Also checked reduced motion and manual playback for Tech in WebKit. No page errors or lost WebGL contexts in the Role checks. See `prod-chrome.log`, `prod-webkit.log` and `prod-check.log`. A separate production pass used only the follow button and the normal apartment clock for ten seconds per Role. Reviewed five equipped and four street outfits through arrival, gesture and return (`live.log`).
- [Review guide](ROLES.md) includes a sheet, nine stills and nine loops. The local `Roles/Review.html` and `Role-review.zip` are under `~/.codex/visualizations/2026/12/31/01a2caa3-4ba8-7672-a3bc-dd71f6c71761/`. Verified both video formats, the 58 s reel, both browsers, all 242 files in the portable review and the editable Blender source. Logs include `share-chrome.log`, `share-webkit.log` and `verify-roles.log`. The review files stay outside the game bundle.
- Next check CI on the review commit, then owner visual review and merge decision for [#645](https://github.com/LeviJohnsonNC/nightcitytales/pull/645). No physical iPhone, signed-in campaign, hosted audio, merge or deployment.
