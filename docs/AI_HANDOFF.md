**People loop, part 3 · 2026-12-29** · [PR #621](https://github.com/LeviJohnsonNC/nightcitytales/pull/621) (draft) · `claude/awesome-fermat-7z8p14` with main `8a56cd22` merged in (parts 1 and 2, #615 and #617, are on main). [The plan](people-loop-plan.md) · [in Life](one-gm.md#somebody-who-trusts-them) · [in fights](skirmish.md#people-beside-you). Two nights of the friend's own, family, a learned move and something for the home. Code in `engine/theirs/`, `engine/skirmish/learned.ts`, `life/theirNight.ts`, `campaign/closer.ts`, `homeRoom/trophies.ts`. No migration. All 7,278 tests, types, lint and the build passed. GM prompt one-3.15.0 unchanged and still not run with a real model (paid, so ask). Not checked: the signed-in game, a phone. Never write down what is in those nights. Next: the owner plays the whole friend and decides whether to go on. Do not start part 4 before they say.

**Life earnings migration applied · 2026-12-29 19:41 UTC** · production, from main `23649806` (#616). `20261229010000_life_income.sql` applied unchanged as `drizzle/migrations/0040_life_income.sql`; types regenerated. Both live bodies match the file (`life_income_day` `b5e6c1e3…`, `apply_life_income` `77b7cfe9…`): invoker, `search_path=public`, signed-in players only, anonymous calls 401. Row counts and total cash unchanged. 91 focused tests passed. Not run: a signed-in paid shift, or `life-check.test.sql` on the hosted database. `APPLIED.md` still says pending because it is edit-protected; this entry is the record. Next: publish, then play "What to verify" in [life-earnings.md](life-earnings.md).

**Life earnings · 2026-12-29 19:01 UTC** · [PR #616](https://github.com/LeviJohnsonNC/nightcitytales/pull/616) · `codex/life-earnings` in /workspace/nightcitytales over main `874e6755` (#611). [Rules, tests and balance](life-earnings.md) cover engine/lifeEarnings, features/life, backend/campaigns, rules, evals/oneGm, tools/pacing, e2e and the pending migration. Implementation `01e34845`, rollout tests `b800f8b8` pushed. Integrating #611 changed only the shared handoff within this PR. Build and types passed, 76 rollout and related cases, 6 browser cases, 27 PG17 checks and lock races, 192 matched seeds. All 49 local timeouts passed in isolation. The GM passed 10/10 fresh pitches then 4/4 after #615 with six new controls unpaid. Estimated $4.54 of $5 used. No more paid calls or hosted changes. See PR for final CI. Owner reviews and merges. Verify both RPCs after deploying the migration before hosted play.

**Character lighting · 2026-12-29 21:17 UTC** · [PR #619](https://github.com/LeviJohnsonNC/nightcitytales/pull/619) · `codex/character-lighting` over `1ff038cc`. [Progress](character-lighting/PROGRESS.md). Synced through `ff8837c7`. [Review](character-lighting/REVIEW.md) covers skin, hair, gear and contact shadows in creator, home and combat. Renderer `de2414fb`, previews `6ba03932`, integrated implementation `7f4eb6a3` pushed. 966 paired renders, 27 production browser checks, 7,288 tests, typecheck, lint and clean build passed. Combat draws cost more in isolation. Physical phone and hosted resumption unverified. Check final CI and compare the three scenes before owner merge.

**Character detail · 2026-12-29 18:48 UTC** · [PR #611](https://github.com/LeviJohnsonNC/nightcitytales/pull/611) · `codex/character-detail-and-motion` from `247f0092`. [Five passes and verification](character-detail/PROGRESS.md). The review branch at `f43fd882` includes #615, the `f572a0f0` renderer, model bakes and 30 repeatable stills. [Visual review and build checks](character-detail/REVIEW.md). All 7,160 tests passed. Production checks used local fixtures. Both GitHub jobs passed on the implementation after a registry retry. See #611 for the full browser results and latest checks. Owner liked the faces and will merge once cleared. No physical phone or signed-in campaign test yet.

**Creator summary crops · 2026-12-29 20:22 UTC** · [PR #620](https://github.com/LeviJohnsonNC/nightcitytales/pull/620) · `codex/creator-summary-framing` over main `8a56cd22` in `/private/tmp/nct-creator-art-01a2c20a`. Pushed `9510549e` in `src/features/creator/ReadBack.tsx`. Reframed 14 portraits on the recap and final sheet. Checked all 39 options across both rows, story and pinboard at three sizes in Chromium. Passed 74 creator tests, lint, typecheck and formatting. Screenshots stay local. No physical phone or signed-in save tested. See #620 for the walkthroughs, build and CI results. Owner reviews and merges.

**Creator portraits · 2026-12-29 15:27 UTC** · [PR #613](https://github.com/LeviJohnsonNC/nightcitytales/pull/613) · `codex/creator-people-portraits` over 3d115586 in `/private/tmp/nct-creator-art-01a2c20a`. [Progress and verification](creator-portraits.md). [Compare all 36](creator-portraits/README.md). Published 790e52b4 including #612 and #614. Dedicated responsive art for all four questions, preserving main’s terms. Passed 158 tests, lint, formatting, types, all 70 sizes per browser and 234 selection round trips. See the PR for final suite, build and CI results. No physical phone or signed-in save tested. Owner reviews and merges.

**Portrait motion · 2026-12-29 14:19 UTC** · `codex/character-motion-continuity` over `247f0092`. [Progress](character-motion/PROGRESS.md). [PR #610](https://github.com/LeviJohnsonNC/nightcitytales/pull/610) · verified through `539c62d6`. 72 revised silent 2D clips. The selected close-up stays and the card follows the corner. No 3D changes. Lint, typecheck, build, 6,992 tests, 23 creator and 46 Life cases passed. Checked 48 restarts in Chromium and WebKit at two sizes. See progress for retries and limits, PR for final checks. Review on a physical phone next. No signed-in saves tested. Owner reviews and merges.

**Character fit · 2026-12-29 12:23 UTC** · [PR #608](https://github.com/LeviJohnsonNC/nightcitytales/pull/608) · `codex/character-shoulder-neck-fit` · [Progress](character-fit/PROGRESS.md) · [Matched views](character-fit/REVIEW.md). Shared shoulders, collar, pose, shaders and 30 stills through `3a523452`. Integrated main `16e78be7` with `6ae8ff4a` for #608. Only this handoff conflicted. The creator keeps the live preview and the new silhouette for unpainted photos. Combined lint, types, 6,979 tests, build, 51 browser checks and Chromium and WebKit retakes passed locally. See #608 for the final push and GitHub checks. Next check the collar in motion on a physical phone. Signed-in saves untested. Owner merges.

**Missing pictures · 2026-12-29 07:25 UTC** · [PR #607](https://github.com/LeviJohnsonNC/nightcitytales/pull/607) · `codex/medtech-chrome-first-seven` over 25cefd80. Finished the brief at 40707233. The seven approved illustrations are unchanged. Added 68 creator paintings, 63 transparent chrome pairs with matching catalog entries, then 11 silent loops. The 205 production assets matched their sources. Checked all 131 pictures and 11 loops in the local creator at three sizes, including reduced motion and playback across the seam. Lint (17 existing warnings), formatting, typecheck, 6,964 tests, build and both GitHub jobs passed on the artwork commit. No blockers. See the PR for final checks. Owner reviews and merges.

**Totentanz performance · 2026-12-29 14:59 UTC** · [PR #612](https://github.com/LeviJohnsonNC/nightcitytales/pull/612) · `codex/totentanz-performance` over 247f0092 (#608), /private/tmp/nct-standoff-01a2af4d. [Movement and close-up review](totentanz-standoff/PERFORMANCE.md). Verified movement, close-ups and the offline review. 05c1fd42 is the rendered scene. ab07e2a9 is the verified generator refactor. Check the PR and review all three takes. Keep the pilot unsaved and local to Totentanz. Owner reviews and merges.

**Totentanz standoff · 2026-12-29 02:39 UTC** · [PR #605](https://github.com/LeviJohnsonNC/nightcitytales/pull/605) · codex/totentanz-facedown over ccf43a7f (#603), isolated in /private/tmp/nct-standoff-01a2af4d. [Progress, checks and remaining work](totentanz-standoff/PROGRESS.md). Local implementation 2a3c9148 passed build, lint, typecheck, 7,055 tests and all three takes in Chromium and WebKit at two sizes, including round three after the draw. [Watch and verify](totentanz-standoff/REVIEW.md). Previous push 7eff0b9b. See #605 for the final push and checks. Offline playable and films stay local. No campaign writes. Owner reviews all three before expansion.

**Character cast · 2026-12-28 22:18 UTC** · [PR #603](https://github.com/LeviJohnsonNC/nightcitytales/pull/603) · codex/character-cast-fittings from the approved 487d3933 (#601), isolated checkout in /private/tmp/nct-four-integration-01a2af4d. [Milestone 6 progress, evidence and next steps](character-cast/PROGRESS.md). Integrated main 7691a08e (#604) with 76bd2cfe (both checks green). Combined typecheck, lint, build and 7,046 tests passed. [Review panels and measurements](character-cast/REVIEW.md). See #603 for the combined browser results and final CI. Owner merges.

# Character creation: the owner's second list · 29 December 2026

- claude/determined-bell-747kiy over main (#609 merged). [Twelve points and what was done](character-creation-plan.md#the-second-list) ·
  [two pictures it still needs](character-creation-art.md) (set 10).
- A reroll stands, better or worse (`asTheyStood` keeps older dice reading as they did). A STAT can be thrown on its own, so
  `numbers.dice` can be partly filled. A friend starts with no promise. The bad night opens on what it is. No migration.
- Not checked: the real image service, the changed prompts with a real model (both cost money, so ask first), the real
  site, a real phone.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/character-creation-plan.md. Fix what the owner found making a character."

**Four characters · 2026-12-28 18:51:19 UTC** · [PR #601](https://github.com/LeviJohnsonNC/nightcitytales/pull/601), codex/character-likeness-pilot over main 5649f76c. [Progress](character-pilot/PROGRESS.md) · [Comparisons](character-pilot/REVIEW.md). Verified 58f3d7c5 in the isolated checkout. The head, clothing, rest poses and firing camera are limited to Null, Sterling, Diesel and Ember’s fitted structure. The offline comparison and videos are separate. Check the PR for the final run. The owner approved these four and requested milestone 6.

**Models · 2026-12-28 13:32:47 UTC** · Night City Tales on codex/night-city-character-models over main f908d0fb. [PR #597](https://github.com/LeviJohnsonNC/nightcitytales/pull/597) includes the Solo and full cast. [Review the models](character-models/REVIEW.md) · [Checks through 9856e456](character-models/PROGRESS.md). Films and gallery stay local. Confirm the current PR checks and leave merging to the owner. Next, compare the same saved character at home and in a resumed fight on a phone.

# Night City map · milestone 6 · 2026-12-27 03:08:02 UTC

- [City in Motion](city-in-motion.md) · [PR #588](https://github.com/LeviJohnsonNC/nightcitytales/pull/588) · `codex/city-in-motion` from #586 (b013b84a) with #587 (5254bfd5). Worktree /private/tmp/nct-city-map-01a2af4d. Keep the original checkout and its unrelated changes untouched. Logs in /private/tmp/nct-journey-01a2af4d.
- Confirmed-leg travel, adaptive city detail, optional map sound, instant and 2D choices, apartment and combat transitions. Changes in src/features/{atlas,home,life,play,skirmish}, src/lib/sceneMixer.ts, public/audio/map-v1, e2e and docs. No rules, save or schema changes.
- Implementation e9efa35a on #588 passed [CI](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/52046596065) with 8,269 tests, formatting, lint (16 existing warnings), typecheck and migration replay (fresh runner after a registry limit before SQL). Local buildFinal6 passed. All 4,204 public files matched byte for byte. Across wideFinal6, roomsClear6, homeFinal6, boardIntegration6 and phoneRetry6, 99 distinct Chromium cases passed and one phone keyboard case was skipped. Two phone setup timeouts cleared with a single worker and unchanged tests. No known map blocker. Isolated campaigns and touch emulation only. Reviewed the 49-second clip with sound at /Users/levijohnson/.codex/visualizations/2026/12/25/01a2af4d-6307-7350-ac92-542a3d597ac4/City-in-Motion/City-in-Motion.mp4. Last change is this handoff only.
- Check #588 live for final CI and review. Leave merge to the owner. After merge, resume with “Review City in Motion in a hosted campaign and on a physical phone using my playback notes.”

# Combat cinematography merged in #587

- [Replay guide and frames](combat-cinematography.md) · [#587](https://github.com/LeviJohnsonNC/nightcitytales/pull/587). Both boards in src/features/{play,skirmish}, e2e and tools/scenes. Implementation 90eb348f passed [CI](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/52041032353), all 14 comparison jobs, 8,256 tests, build and 27 Chromium cases with one keyboard phone skip. Local silent reels and logs in /Users/levijohnson/.codex/visualizations/2026/12/27/01a2b4df-94b5-7052-ad1e-93aa34cd283d. Check live sound, physical phone and a signed-in fight before tuning.

# Night City map · milestones 4 and 5

- [Your Night City](your-night-city.md) in [#586](https://github.com/LeviJohnsonNC/nightcitytales/pull/586) shipped campaign stars, personal records, Surprise me and apartment holograms. Implementation 295aa057 passed 8,208 tests, build and 60 Chromium cases. Local campaigns only. CI passed on fd8af432 including migration replay on retry after a public registry limit.
- [Six layers](map-layers.md) shipped in [PR #584](https://github.com/LeviJohnsonNC/nightcitytales/pull/584). The first four milestones share the Life and Play map. All 8,157 tests, migration replay, production build and 26 map browser cases passed. Local campaigns and simulated phones only.

# Earlier map work · milestones 1–3 merged in #583

- [PR #583](https://github.com/LeviJohnsonNC/nightcitytales/pull/583) merged at 849cd1a4. Its 3D map, directory and trip planner are in `src/features/atlas`. See [controls, testing and screenshots](city-map.md).
- The original checkout contains the owner's untracked `public/models/night-city/night-city-complete.glb`. Leave it alone. The optimized scene and importer are in the repository. The atlas determines actual addresses.
- Earlier browser review limitations, including unrelated combat-acting cases reproduced on the #583 base, are recorded in the guide.

# Night City After Dark · 26 December 2026 17:48 UTC

- [PR #578](https://github.com/LeviJohnsonNC/nightcitytales/pull/578) · LeviJohnsonNC/nightcitytales · codex/night-city-after-dark. Started at 1c450d3e and merged main d4a693ed (visitors #579) at 31825901. Worktree /private/tmp/nct-totentanz-01a2af4d. Leave the root checkout alone.
- Owner approved all six stages through review and checks. The lighting, materials, atmosphere, props, camera, city coverage and performance work is complete for the moving combat board and all seven homes. The engine and saves are unchanged.
- [Review guide and timings](after-dark.md) · [skyline art and prompts](after-dark/exteriors.json) · logs in /private/tmp/nct-ad. See src/features/{home,play/courtyard,play/people,skirmish}, public/images/after-dark, e2e and tools/scenes. README and ROADMAP updated.
- Lighting c2f899df, district windows 36a53c4d, materials a4ecaf9d and motion 3ab9e2f6. Fittings, gear, freight and interiors 738f1cf2 through baa03382. Home camera, photos and gifts 5fbbe726. Combat camera, wet tracks and WebGL1 fix 27f02484.
- 8da1142e kept skylines continuous and restored sunlight. c9acdb7a through d2e9abb7 covered the atlas, weather, damage text and four redundant texture uploads. f4e10528 fixed landscape aim. f3ee0a6d kept the shooter behind a container on zoom (depthFixed6, 19 frames).
- Last application change 157df85d pushed. Eight GitHub workflows passed on it. The M1 Pro caught a slowdown from 115 to 60 figure updates/s in Totentanz. Drawing lights with their props restored about 118. Three pairs per setup, shot to control within 2 ms of d4a693ed across two widths and pixel ratios (metalFinal6, metalHi6). First home frame +7–171 ms. The software comparison at f4e10528 added about 0.6 s (bench6).
- Reviewed seven homes, visitors, weather, damage and power. All 203 starts on SwiftShader, 46 exteriors in rain and 16 touch starts with reduced motion across all 13 settings (world6All, dayrain6, mobile6). Paired views in aligned6, before6 and after6.
- All 203 starts on Metal passed at 157df85d (worldMetal6). Inspected all 203. Both opponents reachable at every start. No WebGL errors. All 168 starts with active prop lights matched the previous blend in the normal camera.
- A barrel filter exposed 21 differences. lensActual6 checked them with the shot filter. The old blend darkened unlit edges at 20 locations. All 30,947 changed pixels matched the background on the new path. Air and flashes retain separate blending.
- 157df85d passed scoped formatting, typecheck (targetGL6), 8,037 tests in 533 files, lint (16 Fast Refresh warnings, no errors) and production build (releaseGL6). Playwright 45 passed at f4e10528 (pwFinal), 31 affected tests passed at 157df85d (pwFinalGL6). Both intentionally skip keyboard on mobile. That test passed on desktop.
- prodFinal6 verified both production photos. Its offline check flagged the hosted audio URL. prodFight6 blocked that exact request and verified all local fight files and both shots. Both timing scripts also passed on their default settings (defaultTools6). Stopped both local servers. No hosted campaign, audio check or physical phone.
- 835772b3 added six review images and updated the guide. Prettier flagged only the tables and the source size array in the changed files. Aligned both and checked that the content is identical. The local gallery has 219 pages and 246 bookmarks (pdfGpu6). The silent preview has 740 fixed-step frames (cut6). Verify all eight workflows and mergeability on the latest head of #578. If still a draft, mark ready once green. Owner reviews and merges.
- Resume with “Read docs/AI_HANDOFF.md and check PR #578 against main.”

# Faces of Night City · 27 December 2026

- [Wave 2 progress](faces-of-night-city/wave-two/PROGRESS.md) · codex/faces-of-night-city-wave-2 from e1928373. 28 Dec · 01:33 UTC · [Wave 2 review](faces-of-night-city/wave-two/README.md) · [#596](https://github.com/LeviJohnsonNC/nightcitytales/pull/596). Tested f37b3e13, 8,515 tests, build and all 140 release browser cases passed. Check the PR for final CI. Owner reviews and merges.

# Player motion and style · 26 December 2026 11:12 UTC

- LeviJohnsonNC/nightcitytales · codex/player-style-motion merged with main 36d7322e. [Cyberware #575](https://github.com/LeviJohnsonNC/nightcitytales/pull/575) tested well and merged. [Prior guide](player-cyberware.md).
- Resolved the overlap with pets #576 in src/engine/homeRoom/index.ts by exporting both modules. Typecheck, focused lint and 361 tests passed on the combined tree. See #577 for the post-merge browser and CI results.
- Milestones 5 and 6 together. Role gestures, physical motion, apartment wardrobe and mirror, cinematic materials and lighting. Keep gear, chrome, saves and actions truthful.
- [PR #577 and latest browser/CI results](https://github.com/LeviJohnsonNC/nightcitytales/pull/577) · [Guide, local paths and captures](player-style.md). Implementation 3f74ca2e, guide 9ae4dd97 and playback checks 4a0e0f1b pushed. See src/features/likeness, home/stage, skirmish, engine/homeRoom, tools/art/people, e2e.
- This follow-up fits each long-coat panel to the moving thigh and shin in skirmish/figures/{body,drape}.ts. Both new coat mesh tests caught the knee clipping on 4a0e0f1b and pass with the fix. Refreshed the guide and captures. Reviewed Rook and Echo in guard, cover and aim and the same Nomad walking at home and changing weapons at Club Atlantis.
- Local gates passed on the coat change. 7,899 tests in 519 files, typecheck, production build, lint with 16 existing warnings and changed-file formatting. Axe on the mirror passed. Earlier checks covered furniture undo/redo, free walking, landscape and all 37 applicable desktop and phone cases across the run and retries. See the PR for the combined browser pass on the coat change and its head SHA. The only skipped case is the keyboard-only fight on a phone.
- Measured 87–90% fewer projected player shadow triangles across three apartment fixtures. No hosted saves, physical-phone timings or changes to portraits and the fixed-pose board.
- Next confirm the final checks on #577 and let the owner review and merge. Try the shirt button at home, save a coat, then inspect that character in a fight.
- Resume with “Read docs/AI_HANDOFF.md and continue the player motion and style milestones from the latest verified revision.”

# What a live run of a big job found · 28 December 2026

- claude/quirky-thompson-6irlym from f908d0f. [#598](https://github.com/LeviJohnsonNC/nightcitytales/pull/598) (only the new
  jobs, all nine missions, the old fight board out) is merged. None of [the big jobs](one-gm.md#the-big-jobs) played by the owner yet.
- With the owner's go-ahead (at most $4) a live model ran one mission to an ending: $3.43. Nothing more is approved.
- Fixed since: short and job-only place names, no invented work on a quiet night, a yes that also sets off, buying twice
  over a roll, being patched up heals, giving away the spare of two, a step told on a roll counts, a wrap-up that buried
  somebody alive, a goal done too fast, two pairs of people with one name, words typed as trouble walked in.
- `ONE_GM_VERSION` is one-3.10.0. **The changed prompt has not been run with a live model.** No migration.
- The owner plays unspoiled: nothing of what is true in the missions in chat, PRs or docs.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/one-gm.md. Fix what the owner found in the jobs."

# The Standoff · 26 December 2026

- Merged as #580, #581 and #582: [everything but fighting](one-gm.md#before-the-first-blow), in Life and on the older jobs. Not yet played by
  the owner. How a real model reads typed ideas is unchecked. Ask before a paid run.

# Night City Broadcast · 27 December 2026 06:57 UTC

- [Progress and next steps](night-city-broadcast/PROGRESS.md) · codex/night-city-broadcast from bfc761da. [PR #591](https://github.com/LeviJohnsonNC/nightcitytales/pull/591) · [Walkthrough, films and measurements](night-city-broadcast/REVIEW.md). All six milestones implemented. 36/36 Broadcast browser cases, 179 existing passes, one existing phone skip. Local fixtures only. Check both features together once one reaches main. Owner merges.

# The home so far · 26 December 2026

All merged, none of it played in the game by the owner yet:

- #579 [who comes over](home.md#who-comes-over). Step 4, break-ins, waits for the owner’s word. Keep the surprises in pets
  and visitors out of chat, PRs and docs.
- #576 [a cat and a robot dog](home.md#who-else-lives-there); #574 [Humanity back at home, and one preparation before a
  job](home.md#reasons-to-go-home).
- #572 [trophies, Role pieces and a gun rack](home.md#what-nobody-can-buy). Never tell the owner what the trophies are for
  ("Surprise me!"): not in chat, a PR or a doc.
- #567 [42 pieces only the city's shops have](home.md#furniture-from-the-city). Six keeper portraits are open (prompts in
  [art-style](art-style.md)); initials until then.
- #564 [seven homes, moving, buying, and a first home to pick](home.md#every-home-and-moving).
- #562 [the container in the real game](home.md#in-the-game).

# Combat art, merged · 25 December 2026

- [Heywood](heywood.md) (#563, tested and liked by the owner), [Continental](continental.md) (#561),
  [Totentanz](totentanz.md) (#560). Physical phone and full mix unverified.

# The player's side of a fight · 25 December 2026

- Merged: #557 [what you carry](skirmish.md#what-you-carry), #556 [what you know](skirmish.md#what-you-know) and #555
  [what a gun does](skirmish.md#what-a-gun-does). Not yet played. Bosses and crew are off until the owner says. The owner is
  to say whether hiding is worth an action, and the gun sounds have not been judged by ear.

# What you buy works · 25 December 2026

- Merged as #554: [what you own](skirmish.md#what-you-own). Ammunition in tens, grenades, shields, a stun
  gun, a choice of blade, implants that count everywhere. The owner wants somebody without gear to feel
  it. Ammunition bought before this cannot be topped up.

# Places that fight back · 25 December 2026

- Merged as #553: [what the room does](skirmish.md#what-the-room-does), for the player and for whoever
  they are fighting. Not yet played by the owner; balance waits for that.

Earlier work is in the history of this file.
