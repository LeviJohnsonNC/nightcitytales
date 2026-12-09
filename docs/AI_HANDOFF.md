# Hosted portrait failure — 2026-12-09 16:16 UTC

[Review branch](https://github.com/LeviJohnsonNC/nightcitytales/tree/codex/portrait-generation-fix) from merged #428 (`cff44033`), implementation `79d3575c`. The owner verified seven text calls, 76,256 tokens and $0.34 in the OpenAI Default project. Initial Life and Job replies took 11.0s and 8.1s. The Solo portrait produced two HTTP 400s and zero images. Its reported inputs pass local validation. The original provider error code is unavailable.

The portrait client now requests a single completed PNG. The wizard exposes failures beside Retake and the server returns a support reference when available. Production build, typecheck, lint on edited code and 4,862 unit tests passed; the final reference assertion passed on a targeted rerun. Desktop and phone Chromium fixtures exercised an HTTP 400, the pause until Retake, one upload and refresh persistence. Hosted generation and image billing await publication. Fresh-chat prompt: “Retest one Solo portrait in the published app, refresh after it saves, and check image usage in the Default project.”

# Retrieval narration time of day — 2026-12-09

[PR #428](https://github.com/LeviJohnsonNC/nightcitytales/pull/428), branch `codex/retrieval-time-of-day` in `/tmp/nct-warehouse-setup`, now includes `main` at `8fe3e84`. The hosted Office run passed arrival, the five-minute casing roll, refresh, and the explicit pickup choice. The Legwork opening said “Six past six in Downtown” while the game showed 6:19 PM. Implementation `076a622` gives the narrator the part of day and leaves precise time to the engine clock.

The merge conflict was confined to this handoff. The combined checkout passed 64 focused tests covering the Legwork prompt and saved clock, direct OpenAI requests, portrait generation, and server boundaries. GitHub runs the full suite on the merge commit. Fresh-chat prompt after merge and publication: “Open Legwork in a fresh Office retrieval, compare the narration with the clock, and confirm the direct OpenAI turn in project usage.”

[PR #427](https://github.com/LeviJohnsonNC/nightcitytales/pull/427) merged direct OpenAI billing in `8fe3e84` (implementation `0c8736b5`). Its text handlers, portrait route, and narrator eval use the direct API. Defaults are GPT-5.6 Sol at low effort and GPT Image 1 Mini at low quality. Mock requests verified auth, JSON mode, model attribution and portrait upload. Build, typecheck, lint and 4,861 tests passed before integration. The owner reported adding the Lovable secret. The hosted results are recorded above.

# Repeatable retrieval offer playtest — 2026-12-08

Merged in [PR #423](https://github.com/LeviJohnsonNC/nightcitytales/pull/423) at `5edad49`. Implementation `f7c7548` gives a signed-in `/combat?playtest=retrieval` campaign an office or warehouse offer on today's wire. Two scripted Life turns verified the broker and offer. Chromium verified both seeded campaigns after reload. The hosted Office outcome above supersedes Parcel’s blocked offer run.

# Generated fixer retrieval — 2026-12-08

Repository `LeviJohnsonNC/nightcitytales`, branch `codex/generated-fixer-retrieval` in `/tmp/nct-warehouse-setup`, based on merged #421 (`f1cab8a`). Generated jobs can put the item named by the fixer into a warehouse or office. A Stealth check can recover the item before combat. Combat uses saved pickup and exit squares, the generated opposition, the player's gear and the agreed fee.

Implementation `f6f5a56` is pushed in [PR #422](https://github.com/LeviJohnsonNC/nightcitytales/pull/422). Typecheck, lint, build, 55 focused tests, and four warehouse Chromium regressions passed. Local signed-in Chromium used pistol and SMG loadouts to verify warehouse and office recovery, custody after reload, extraction and one settlement. The office run also returned to Life at the agreed 1,375 eb fee. The browser fixtures seed the offer and the beat before the tactical handoff. Further browser and CI evidence lives in the PR.

After review and publication, fresh-chat prompt: “Follow a generated fixer retrieval through the live narrator and combat. Check that the offered item, place and fee carry through to Life.”

# Tactical board clarity — 2026-12-08

Repository `LeviJohnsonNC/nightcitytales`, branch `codex/garage-board-clarity` in `/tmp/nct-warehouse-setup`, based on merged #420 (`072b60a`). Four hosted Garage Holdout runs extracted across both layouts with normal dice. Both active-lookout runs boarded before the lookout's next turn. The shift cue survived refresh. [Hosted evidence](garage-holdout-playtest.md#hosted-enemy-plan-results)

Implementation `1341d3f` lets board clicks pass through the movement preview and adds a legend and stop marker for inspected garage plans. Typecheck, code lint, build, 60 focused tests and all four desktop warehouse browser checks passed. The touch dismissal still works. The full suite passed 4,841 of 4,847 on its first run. The four affected files passed all 62 tests when rerun with one worker and a longer timeout. The branch is open in [PR #421](https://github.com/LeviJohnsonNC/nightcitytales/pull/421). Next after merge and publication: verify the actual lookout shift and the revised board in one live garage run.

# Garage enemy plans — 2026-12-08

Repository `LeviJohnsonNC/nightcitytales`, branch `codex/garage-enemy-intent` in `/tmp/nct-warehouse-setup`, based on merged #419 (`c694837`). The two new Garage Holdout layouts freeze a lookout post, connector and boarding post. The raider pressures the bay. The lookout changes position when the engine starts and uses the trained morale row with a later round trigger. The board reads the same paths as NPC turns and shows intent and lanes for enemies in sight.

Implementation `e59da59` and edge-callout fix `e1f814a` passed typecheck, code lint, production build and all 4,847 unit tests. Desktop Chromium tested visible plans, line breaks, and the ready-state shift on both layouts, then extracted for one fee on both seeded-dice routes. The workshop boarded with an active lookout. The width fix passed the original workshop move and three desktop warehouse regressions. [Desktop evidence and tester steps](garage-holdout-playtest.md#enemy-intent).

Next after merge and publication, use fresh garage campaigns to compare both opening priorities with normal dice. Fresh-chat prompt: “Test Garage Holdout enemy plans on both hosted layouts and report what made you switch targets or reposition.”

# Aftermath wound wording — 2026-12-08

Repository `LeviJohnsonNC/nightcitytales`, branch `codex/aftermath-wound-wording` in `/tmp/nct-warehouse-setup`, based on merged #418 (`edf2227`). The hosted retest exposed “put in hospital” in settlement after a wounded raider withdrew. The engine counts observed wounds from damage through armor, and the receipt now says “wounded.” Older receipts use the corrected words in the Job log and Aftermath.

Implementation `89dcbc2` passed typecheck, lint, production build and 110 focused tests. The full default run passed 4,840 of 4,842 with two unrelated five-second timeouts. Both timed-out tests passed with their files rerun in isolation (31/31). Desktop Chromium verified an older receipt and a new payment through the normal UI using a prepared boarding save. [Hosted and local evidence](garage-holdout-playtest.md#hosted-follow-up).

[PR #419](https://github.com/LeviJohnsonNC/nightcitytales/pull/419) merged at `c694837`. The full suite passed all 4,842 tests with two workers, and both GitHub checks passed.

# Garage Holdout playtest follow-up — 2026-12-07

Repository `LeviJohnsonNC/nightcitytales`, branch `codex/garage-playtest-polish` in `/tmp/nct-warehouse-setup`, based on merged #417 (`36aa073`). The hosted report verified the job loop and identified click interception, unclear move and turn feedback, and the Life recap contradicting extraction.

Implementation `c582e4f` passes ground input through non-target markers, distinguishes movement refusals, announces automatic turn end during playback, and re-renders garage recaps from the saved outcome. Typecheck, lint, build and all 4,840 tests passed. Desktop Chromium checked the scenic boarding pointer, extraction with a standing lookout, the automatic handover cue, a pre-fix Life receipt and all three warehouse route regressions. [Follow-up evidence](garage-holdout-playtest.md#follow-up-checks).

[PR #418](https://github.com/LeviJohnsonNC/nightcitytales/pull/418) merged at `edf2227` and was published. Hosted desktop confirmed the pointer, move feedback, turn cue and both recap checks. [Hosted retest](garage-holdout-playtest.md#hosted-follow-up)

# Garage Holdout — 2026-12-07

Repository `LeviJohnsonNC/nightcitytales`, branch `codex/garage-holdout` in `/tmp/nct-warehouse-setup`, based on merged #416 (`3a53a1f`). The signed-in launcher at `/combat?playtest=garage` selects either of two composed garage plans and opens the normal offer. The saved encounter advances repair at each clear round wrap, stalls while a raider contests the bay, and requires boarding to succeed. The encounter uses the existing scene lifecycle and settlement RPCs.

Implementation `ce82a8b` is pushed in [PR #417](https://github.com/LeviJohnsonNC/nightcitytales/pull/417). Typecheck, code lint, production build, all 4,837 tests, and PostgreSQL replay of all 23 migrations passed. Desktop Chromium passed stalled and ready refresh checkpoints and extraction with one fee on both layouts. A separate withdrawal kept the 500 eb starting balance. Both scenic opening views were inspected. [Playtest evidence and hosted instructions](garage-holdout-playtest.md).

The hosted normal-dice comparison passed both layouts and withdrawal. The workshop extracted in round 8 at 40 HP. Two vehicle halls extracted in round 5 at 16 HP with serious wounds. [Tester report summary](garage-holdout-playtest.md#hosted-results)

# Tactical movement distance — 2026-12-07

Repository `LeviJohnsonNC/nightcitytales`, branch `codex/combat-move-distance` in `/tmp/nct-warehouse-setup`, based on `a7f7fa7`. The hosted warehouse failure run verified the applied receipt migration, round and spent Action after refresh, western-lane extraction and one payment. It also reported 5.5-square previews with two different distances in metres. [Playtest evidence](warehouse-manifest-playtest.md#loading-shutter)

Implementation `60304ac` shows the Move cost in squares across the preview, tactical readout and Move button. The path's rounded physical length can differ for equal tactical costs because diagonal steps cost 1.5 squares. Focused engine and board tests passed 82/82, all three desktop route browser tests passed in diagram mode, and build, lint and typecheck passed.

A hosted desktop run then confirmed the successful shutter opening, spent Action, round and remaining Move after refresh. It extracted through the opening in round 4 with 36/40 HP and received one 500 eb payment.

# Combat skill-check receipt migration — 2026-12-07 15:35 UTC

Applied `20261207010000_combat_skill_check_receipt.sql` to the live Lovable database. `save_encounter_state(jsonb)` now accepts `skill_check` beside the existing combat receipt types; the old guard is absent and authenticated/service-role execution grants remain. No table or access-policy changes. Focused warehouse shutter and skill-check tests passed 10/10. No signed-in live combat write was attempted. The type generator's unrelated `NonNullable<Json>` churn was restored because this migration changes no data shapes.

# Warehouse shutter — 2026-12-06 20:06 CST

Repository `LeviJohnsonNC/nightcitytales`, branch `codex/warehouse-shutter` in `/tmp/nct-warehouse-setup`, based on merged #414 (`d3c2e82`). Hosted desktop review confirmed the guard cue after reload and found missing pickup availability before selecting the longer route.

Implementation `ad16840` adds the pickup cue and a loading shutter to cross-aisle seeds 3 and 7. The battlefield derives live movement and sight from the frozen layout and saved open flag. The board control and typed intent share a Basic Tech preview and versioned save. The roll, Action and flag commit together. `20261207010000_combat_skill_check_receipt.sql` is applied to the live database; publication remains.

TypeScript, lint, production build and the 23-migration PostgreSQL replay passed. Focused tests cover the guard occupying the closed lane, preview/roll agreement, refusal cases and both outcomes. Three local Chromium campaigns against disposable PostgreSQL verified both entry points, refreshed success and failure on the same round, and extracted for 500 eb. Matching dice across controlled engine runs gave a round 4 extraction with a successful check and round 5 via the western lane after skipping or failing the check. [Playtest evidence](warehouse-manifest-playtest.md#loading-shutter)

Fresh-chat prompt after review, merge, migration and publication: “Use a new Warehouse Playtest with Cross aisle stockrooms. Compare opening the shutter with staying in the western lane after the guard moves to cover the exit.”

# Warehouse tactical readability — 2026-12-06 17:00 CST

Repository `LeviJohnsonNC/nightcitytales`, branch `codex/warehouse-tactical-readability` in `/tmp/nct-warehouse-setup`, based on merged #413 (`8380d59`). The earlier hosted desktop runs verified pickup, turn control, extraction, settlement and Life persistence. Hosted phone playtesting is deferred.

Implementation `3e93eb1` updates the warehouse route engine, board, objective controls, camera and NPC playback. The pickup options report exposure at the stopping square. The guard's saved sighting explains the shift from rack to loading exit. The loading exit is in the initial frame with both combatants and the rack. [Desktop route comparison](warehouse-manifest-playtest.md#desktop-route-comparison)

All 4,825 unit tests passed, along with both desktop route browser checks, the production build, TypeScript, lint, changed-file formatting and PostgreSQL replay. In disposable desktop campaigns, both seed 1 approaches preserved custody and spent Action after refresh. The closest exit path took four rounds and triggered pursuit. The screened pickup took five rounds and kept the guard at the rack. Seed 3 required rechecking sight after the guard moved. All three runs extracted and paid 500 eb. Reload preserved the guard's sighting on both runs where the guard saw the carrier. The visual review used the scenic board at 1440 × 900.

Fresh-chat prompt after review, merge and publication: “Compare warehouse seeds 1 and 3 on desktop. See whether a first-time player notices the exposure cue and changes their route after the guard spots the manifest.”

# Job scene continuity — 2026-11-27 17:39 UTC

[PR #405](https://github.com/LeviJohnsonNC/nightcitytales/pull/405) merged into `codex/trim-ui-copy` at `aeda9769`. [PR #406](https://github.com/LeviJohnsonNC/nightcitytales/pull/406) carries it to `main` from that branch, based on `f89f2ecc`. Implementation `0c7f1f60` shares Life’s wait bar via `CityTurns`. `JobScene`, `PlayScreen` and `usePlay` put the current turn, receipts and saved roll results beside the decision. The Opera scene adds two ways to investigate the invitation.
Typecheck, changed-file lint, formatting, and build passed. The full suite passed 4,804 of 4,805 tests. The timed-out nightclub composition test passed with all 11 tests in its isolated rerun. Chromium at 1440 and 390 px verified the delayed wait, reduced motion, after-show transition and a generated Job through a check and Journal with fixture data. Reviewed after-show layouts at both widths.
The signed-in Lovable playthrough remains. Fresh-chat prompt after #406 lands: “Verify the wait bar and the transition out of Symphony Hall in my Lovable campaign.”

# Player-facing copy cleanup — 2026-11-27 16:41 UTC

[PR #404](https://github.com/LeviJohnsonNC/nightcitytales/pull/404) merged to `main` at `f89f2ecc`. Implementation `ad88f052` removes unset-value copy and repeated instructions across chargen, roster, sign-in, Opening, Life, shops, Job, downtime, and the Rap Sheet. Job sources and Lifepath errata are available on demand. Required warnings, retries, rules and suggestion announcements remain.
The exact “Card name not specified” string is absent from tracked source. The shared Lifepath “Not set” fallback is removed. Existing untracked `generated_images/` is unrelated.
Build, typecheck, changed-file lint, and 4,805 tests passed. Local Chromium checks at 1440 and 390 px verified sign-in and sign-up copy and Symphony Hall with fixture data, including the compact success feedback, visible no-result feedback, and preserved action draft and campaign state. The live campaign was outside this browser check.
Lovable smoke check: open an unselected Lifepath card and request Symphony Hall suggestions.

# Symphony Hall scene actions — 2026-11-27 16:14 UTC

[PR #403](https://github.com/LeviJohnsonNC/nightcitytales/pull/403), branch `codex/opera-scene-actions`, base `92a4c466`, implementation `6d3f872d` pushed. Opera scene typography, portrait selection and layout, and the open composer share a decision with three or four starting actions. The Job options path returns distinct ideas without writing a turn.
Build, typecheck, changed-file lint and 4,805 unit tests passed. Chromium ran at 1440 and 390 px with a fixture campaign and model. Checked repeated suggestions, draft and state preservation, confirmed and walk-on faces, camera availability, and the transition after the show. No provider credentials were available for the live narrator eval. Staging playthrough remains.
Fresh-chat prompt after merge: “Resume my save at Symphony Hall, try Suggest more actions, and check the next investigation scene.”

# Lucy’s investigation handoff — 2026-11-26 17:16 UTC

[PR #402](https://github.com/LeviJohnsonNC/nightcitytales/pull/402) from `codex/opera-investigation`, base `ec8d3bc8`, implementation `2548eb6c` pushed.
OperaOpening, PlayScreen, job loading and scene advancement, the authored mission, and the handbill WebP cover Getting Tickets and arrival at the show or the professor’s office. The case file uses the saved fee and offers keep their earned entry route.
Build, typecheck, changed-file lint and 4,802 tests passed. Chromium verified all three routes, a legacy save, both next scenes, fee and identity disclosure, Journal and Credibility dialogs, and focus on navigation and a resumed roll. Browser runs used a fixture backend and GM response at 390, 800, 1024 and 1440 px. Staging smoke test remains.
Fresh-chat prompt after merge: “Resume my staging campaign at Getting Tickets, then review how the next noncombat Job scenes could reuse this layout.”

Earlier Lucy and landing checkpoints are recorded in [PR #400](https://github.com/LeviJohnsonNC/nightcitytales/pull/400), [PR #399](https://github.com/LeviJohnsonNC/nightcitytales/pull/399), [PR #398](https://github.com/LeviJohnsonNC/nightcitytales/pull/398), and [PR #397](https://github.com/LeviJohnsonNC/nightcitytales/pull/397).
