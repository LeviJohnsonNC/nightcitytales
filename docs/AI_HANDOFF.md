**Character poses · 2026-12-30 07:17 UTC** · Night City Tales, `codex/cast-body-language` from `c4896d2b`. [PR #628](https://github.com/LeviJohnsonNC/nightcitytales/pull/628) · [Progress](character-poses/PROGRESS.md). [Review](character-poses/REVIEW.md). Rendering through f116f625, assets and comparisons through 597f477a, integrated with cac972d7. All 7,664 tests, types, lint (14 existing warnings), CI on 597f477a, 94 asset tests and 5,459 production file comparisons passed. Production used APFS copies after a disk error. All 58 local production browser checks passed. This documentation update completes the branch. Next, owner reviews the motion and frame timings and merges when satisfied. Physical phone and signed-in play remain unverified.

**Shopping pilot · 2026-12-30 04:25 UTC** · [PR #630](https://github.com/LeviJohnsonNC/nightcitytales/pull/630) on `codex/shopping-pilot` over main `487101d5`. Game code `dc01775f` pushed and green on GitHub. [Review captures and player test](shopping-pilot/REVIEW.md) at `4a8364d9`, [rules](shopping-discovery.md) and [art](shopping-art.json) accompany the Counter, weekly finds, room, combat and checkout. This push adds local build evidence and the handoff. Local checks passed, including 7,547 tests across 522 files in four groups, typecheck, lint (14 existing warnings), production build with APFS copies, 5,059 matching assets and 12 compiled views. Across this pass 15 shopping cases ran in each Chromium size, 14 on phone WebKit and 17 adjacent checks passed. PostgreSQL replay covered retries, failure, a race and eight browser plans. Next, owner reviews #630, applies `20261230010000_shop_deal.sql` before publishing, verifies signed-in play and physical phone audio, and runs the five-player test before more sellers. No hosted changes, paid GM calls or human playtest.

**People loop, part 5, the enemy · 2026-12-30 00:32 UTC** · [PR #626](https://github.com/LeviJohnsonNC/nightcitytales/pull/626) (draft) · `claude/awesome-fermat-7z8p14` over main `c4896d2b` (parts 1 to 4 merged, last #625). [The plan](people-loop-plan.md#part-5-the-one-who-wants-you-dead) · [in Life](one-gm.md#somebody-who-wants-them-dead). Whoever wants the player dead comes up to three times with two days' warning, brings an answer to how the player fights, goes for a friend, then comes in person; the player decides about them on the floor; then a night of their own. Code in `engine/feud.ts`, `engine/theirs/foe*.ts`, `campaign/feud.ts`, `life/gm/{feudTurn,gmFightOps}.ts`, `life/FriendSection.tsx`, `skirmish/{fight,who,goals}.ts`; numbers in `people-enemy.json` and `goals.tough`. No migration. Full unit run 7,472 of 7,477, the five failures were older tests the enemy's day got in the way of, fixed and passing (115 in those files); build, types and lint (0 errors) passed. Browser runs are in the PR. GM prompt one-3.16.0 is new and not run with a real model (paid, so ask). Not checked: the signed-in game, a phone. Seen on the way and left alone: in the made-up fights a shotgun up close beats nearly everything. Never write down what is in that night. Next: the owner plays; nothing further is planned for people.

# Night One · 2026-12-29 22:48:15 UTC

- Night City Tales in `/workspace/nightcitytales`, `codex/night-one` from main `783881f3` with main through `d04024a1` (#619, #621, #622, #624) integrated. Enter Night City through the first reply in Life.
- [Draft PR #623](https://github.com/LeviJohnsonNC/nightcitytales/pull/623) on codex/night-one. Implementation 5514e51c and this handoff accompany the final push. [Design and review gates](night-one.md). Engine opening/ledger, night-one.json, campaign cast and art, backend starting/life, creator, play route, opening, Life, fixtures and tests.
- One light follows the address into the chosen room. A single skip survives navigation. The tab can resume the opening. Only the winning reply goes on file. No migration. 5514e51c passed build, types, code lint (16 warnings outside the diff), touched formatting and 7,355 unit tests.
- 5514e51c passed 22 desktop and phone Chromium checks and 11 touch WebKit. Ready actions at 6.919 s and 6.928 s. Late actions 18 and 15 ms after arrival. Reviewed playback in /workspace/output/night-one/night-one.mp4. Logs in /workspace/scratch/night-one/build. Local artifacts, outside Git.
- Checked choices and reply at 32 sizes per engine, nine simulated safe areas and six keyboard-sized views. No axe findings in the sampled scenes. Home switch integration at e3089788 kept the draft, clock and choice intact at desktop and phone widths.
- Earlier proof with unchanged SQL. PostgreSQL 17 baseline + 46 migrations and authenticated roster replay. Eight concurrent local writers left one opening, situation and marker. At 177118e5 six Life and five creator checks passed. Nine creator timeouts on headless software WebGL passed with the built-in still fallback.
- See PR for final CI. Next check the keyboard on a physical phone and play with five new players per the review guide. Writing used local fixtures only by request. Live prompt quality needs separate authorization for paid eval. No hosted game writes, merge to main or deployment. User reviews and merges.

**Home view switch · 2026-12-29 21:05 UTC** · [PR #622](https://github.com/LeviJohnsonNC/nightcitytales/pull/622) open for owner review · `codex/home-view-switch` in /workspace/nightcitytales, based on `8a56cd22` with main `ff8837c7` merged. [How it works](home.md#in-the-game) · [Scene](home-view-switch/scene.png) · [Your place](home-view-switch/room.png). Pushed through `0e7119bf` including LifeScreen, AtHome, HomeView, responsive CSS, broadcast tools, e2e specs, docs and ROADMAP. Local checks through implementation `2b525e07` covered the build, types, scoped lint and formatting, 698 unit tests including four timeout retries, desktop and phone keyboard tests, 12 layouts, the away state and a rendered apartment round trip. Chromium fixtures only. The merge changed only the handoff within this patch. Merged LifeScreen lint passed. See the PR for CI and limits. Next review the switch on a physical phone before merging.

**Life earnings migration applied · 2026-12-29 19:41 UTC** · production, from main `23649806` (#616). `20261229010000_life_income.sql` applied unchanged as `drizzle/migrations/0040_life_income.sql`; types regenerated. Both live bodies match the file (`life_income_day` `b5e6c1e3…`, `apply_life_income` `77b7cfe9…`): invoker, `search_path=public`, signed-in players only, anonymous calls 401. Row counts and total cash unchanged. 91 focused tests passed. Not run: a signed-in paid shift, or `life-check.test.sql` on the hosted database. `APPLIED.md` still says pending because it is edit-protected; this entry is the record. Next: publish, then play "What to verify" in [life-earnings.md](life-earnings.md).

**Life earnings · 2026-12-29 19:01 UTC** · [PR #616](https://github.com/LeviJohnsonNC/nightcitytales/pull/616) · `codex/life-earnings` in /workspace/nightcitytales over main `874e6755` (#611). [Rules, tests and balance](life-earnings.md) cover engine/lifeEarnings, features/life, backend/campaigns, rules, evals/oneGm, tools/pacing, e2e and the pending migration. Implementation `01e34845`, rollout tests `b800f8b8` pushed. Integrating #611 changed only the shared handoff within this PR. Build and types passed, 76 rollout and related cases, 6 browser cases, 27 PG17 checks and lock races, 192 matched seeds. All 49 local timeouts passed in isolation. The GM passed 10/10 fresh pitches then 4/4 after #615 with six new controls unpaid. Estimated $4.54 of $5 used. No more paid calls or hosted changes. See PR for final CI. Owner reviews and merges. Verify both RPCs after deploying the migration before hosted play.

**Character lighting · 2026-12-29 21:17 UTC** · [PR #619](https://github.com/LeviJohnsonNC/nightcitytales/pull/619) · `codex/character-lighting` over `1ff038cc`. [Progress](character-lighting/PROGRESS.md). Synced through `ff8837c7`. [Review](character-lighting/REVIEW.md) covers skin, hair, gear and contact shadows in creator, home and combat. Renderer `de2414fb`, previews `6ba03932`, integrated implementation `7f4eb6a3` pushed. 966 paired renders, 27 production browser checks, 7,288 tests, typecheck, lint and clean build passed. Combat draws cost more in isolation. Physical phone and hosted resumption unverified. Check final CI and compare the three scenes before owner merge.

**Character detail · 2026-12-29 18:48 UTC** · [PR #611](https://github.com/LeviJohnsonNC/nightcitytales/pull/611) · `codex/character-detail-and-motion` from `247f0092`. [Five passes and verification](character-detail/PROGRESS.md). The review branch at `f43fd882` includes #615, the `f572a0f0` renderer, model bakes and 30 repeatable stills. [Visual review and build checks](character-detail/REVIEW.md). All 7,160 tests passed. Production checks used local fixtures. Both GitHub jobs passed on the implementation after a registry retry. See #611 for the full browser results and latest checks. Owner liked the faces and will merge once cleared. No physical phone or signed-in campaign test yet.

**Life and Job art II · 2026-12-30 04:21 UTC** · `codex/life-jobs-200` from main `487101d5` in `/private/tmp/nct-creator-art-01a2c20a`. [Coverage, progress and next checks](life-screen/life-jobs-two/README.md). [PR #629](https://github.com/LeviJohnsonNC/nightcitytales/pull/629) adds 144 venue views and 56 room paintings. Both CI jobs passed on the implementation at `52aa6450`. All 7,501 tests, type checking, lint (16 existing warnings), 131 applicable Playwright checks, 5,472 fixture scenes, 400 failed-image checks and the production build passed. The build used disk clones and links only for unchanged media. Verified all 400 new files independently and served them from `.output/public`. Physical phones and signed-in hosted saves remain unverified. Check final CI and review the [gallery](life-screen/life-jobs-two/gallery.md) before the owner merges.

**Life and Job art · 2026-12-30 01:30 UTC** · `codex/life-and-job-art-direction` from main `c4896d2b` in `/private/tmp/nct-creator-art-01a2c20a`. [Coverage, progress and next checks](life-screen/life-jobs/README.md). [PR #627](https://github.com/LeviJohnsonNC/nightcitytales/pull/627) includes all 100 paintings and the [gallery](life-screen/life-jobs/gallery.md). The 7,428 tests and production build passed. Verified the paintings at four widths in Chromium and WebKit. Local fixtures only. See the PR for final browser and CI status. The owner decides on merging.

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

**Night City After Dark** · [#578](https://github.com/LeviJohnsonNC/nightcitytales/pull/578) · [Review](after-dark.md). Seven homes and combat rooms. No hosted campaign, audio check or physical phone.

# Faces of Night City · 27 December 2026

- [Wave 2 progress](faces-of-night-city/wave-two/PROGRESS.md) · codex/faces-of-night-city-wave-2 from e1928373. 28 Dec · 01:33 UTC · [Wave 2 review](faces-of-night-city/wave-two/README.md) · [#596](https://github.com/LeviJohnsonNC/nightcitytales/pull/596). Tested f37b3e13, 8,515 tests, build and all 140 release browser cases passed. Check the PR for final CI. Owner reviews and merges.

**Player motion and style** · [#577](https://github.com/LeviJohnsonNC/nightcitytales/pull/577) · [Review](player-style.md). Next check a character at the mirror and in a fight on a physical phone.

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

[Earlier verification, combat art and equipment notes](https://github.com/LeviJohnsonNC/nightcitytales/blob/8a56cd227f647a1543fb3b1e3730794b1b359280/docs/AI_HANDOFF.md).
