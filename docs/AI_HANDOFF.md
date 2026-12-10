# Live campaign continuity — 2026-12-10 20:49 UTC

`LeviJohnsonNC/nightcitytales`, branch `codex/live-campaign-continuity` in `/tmp/nct-melee`, based on merged #444 at `2e0274d`. The hosted ordinary campaign showed real recovery and resupply tradeoffs over eight days. No rent payment or expired offer was observed. [Roadmap evidence](../ROADMAP.md#hosted-pacing-sample)

Implementation `f4909c2` routes typed Life reloads through the Counter operation, shows the agreed inquiry fee in `JobCard.tsx` and resolves housing aliases through the current campaign home. All 387 focused tests passed, with typecheck, changed-code lint, formatting and the production build. Local Chromium on disposable PostgreSQL with scripted Life replies saved 8/8 loaded, 21 spare and one reload receipt. The Character drawer and typed home arrival survived refresh.

GitHub CI and a hosted spot check remain. Fresh-chat prompt: “On the published build, reload a partly spent pistol from Life, type a trip to your own home, and compare a Quiet Inquiry's Case file fee with the offer.”

# Mixed-career balance — 2026-12-10 17:42 UTC

`LeviJohnsonNC/nightcitytales`, branch `codex/mixed-career-balance` in `/tmp/nct-melee`, based on merged #443 at `69ee7e4`. The hosted rest check passed at 38/40 → 40/40 HP and stayed unwounded after refresh. [Hosted campaign](https://nightcitytales.lovable.app/play/7473f3b1-4d45-4859-9860-e5e3042beede)

Implementation `cef79ca` adds the seeded mixes in `careerCombat.ts`, `careerSim.ts` and `tools/pacing/soak.ts`. All 17 career tests passed, with typecheck including the CLI, lint, formatting, both original CLI modes and the 600-career comparison. The benchmark supports keeping current prices and recovery rates while measuring real offer spacing. [Assumptions and results](../ROADMAP.md#mixed-career-balance)

GitHub CI is the review gate. Fresh-chat prompt: “Use a longer Night City campaign to measure offer spacing, withdrawals and choices about taking work while injured, then compare it with the mixed career results.”

# Wound state after recovery — 2026-12-10 16:39 UTC

`LeviJohnsonNC/nightcitytales`, branch `codex/rest-wound-state` in `/tmp/nct-melee`, based on merged #442 at `5e7f72b`. Implementation `2f61579` updates `downtimeOps.ts`, `downtimeModel.ts`, `favours.ts` and the campaign adapter so recovery saves HP with wound state and older saves read their status from HP.

Four assertions reproduced the old behavior. All 60 focused tests, typecheck, changed-file lint, formatting and the production build passed. Local Chromium on disposable PostgreSQL read the old 40/40 Light save as unwounded. A fresh Office campaign used seeded combat, a seeded serious wound in Aftermath and fixture I.P. The regular Rest controls saved 14/40 Serious → 20/40 Light → 40/40 None. Life reload showed no wound badge and 3,000 eb. GitHub CI and the hosted spot check remain. Fresh-chat prompt after publication: “Use a wounded campaign, rest to full HP, and confirm the wound badge stays cleared after Life refreshes.”

# Career combat costs — 2026-12-10 16:27 UTC

`LeviJohnsonNC/nightcitytales`, branch `codex/career-combat-costs` in `/tmp/nct-melee`, based on merged #441 at `bcb2c8d`. Levi waived the hosted wording spot check. Implementation `8a050b8` adds scripted exposure and recovery to `careerCombat.ts`, optional combat progression to `careerSim.ts`, and `--combat` in `tools/pacing/soak.ts`. [Results and assumptions](../ROADMAP.md#combat-costs-in-the-career-soak)

All 93 focused tests passed, with typecheck, changed-code lint, formatting, production build, a baseline CLI smoke and the 600-career comparison. Local Chromium on disposable PostgreSQL used seeded encounter positions and dice, and a fixture I.P. award to leave Aftermath. The wound receipt, patch, ammo purchase, reload and day of rest agreed with the quote. Refreshed Life showed 2,985 eb and 40/40 HP. The saved wound state was still Light. GitHub CI is the review gate. Fresh-chat prompt: “Update the wound state when rest changes HP, then verify the Life state after full recovery.”

# Office extraction security door — 2026-12-10 15:53 UTC

`LeviJohnsonNC/nightcitytales`, branch `codex/office-door-sightline-feedback` in `/tmp/nct-melee`, based on `e66d486` after [PR #440](https://github.com/LeviJohnsonNC/nightcitytales/pull/440). Hosted normal dice verified screening both characters, waiting for Mara to clear the threshold, refresh with spent Action, typed reopening and a Service escape for 2,500 eb. The occupied-door refusal passed locally in #440. The hosted run did not encounter a standing actor in the doorway or an open Reception route for Mara. [Hosted campaign](https://nightcitytales.lovable.app/play/7473f3b1-4d45-4859-9860-e5e3042beede)

Implementation `76752c6` names the door when it is the only structural blocker and uses a general sightline line for other obstructions. The `sceneNpcCommit.test.ts` regression reproduced the old wording before the fix. All 90 focused tests passed, with typecheck, changed-code lint and formatting. The updated line remains for a hosted spot check. Fresh-chat prompt after publication: “Check the guard's Journal line in a fresh Office run with the closed door between guard and player.”

# Battlefield cover narration — 2026-12-10 02:13 UTC

`LeviJohnsonNC/nightcitytales`, branch `codex/battlefield-cover-narration` in `/tmp/nct-melee`, based on merged #438 (`2a55e5f`). The hosted Perception and Tactics retest passed skill selection, persistence and story isolation. Perception incorrectly denied the mapped dumpster and pallets could provide cover. [Hosted campaign](https://nightcitytales.lovable.app/play/9f8e1a60-85be-4c44-a596-3908949d5c1d)

Implementation `412d475` passes live cover and shot-blocking structures to the Job narrator through `battlefieldFor` and `coverStatuses`. The standalone fixture skips Job search directives. All 103 focused and packet-budget tests passed, with typecheck, changed-code lint, formatting and the production build. Local Chromium with scripted GM replies and disposable PostgreSQL verified the packets for intact cover and a refreshed encounter with seeded pallet damage. The live eval requires credentials unavailable in this environment.

Fresh-chat prompt after merge and publication: “In a fresh Close Quarters campaign, roll Perception to look for nearby cover and compare the narration with the dumpster and pallets on the board.”

# Combat Skill Check persistence — 2026-12-10 00:53 UTC

`LeviJohnsonNC/nightcitytales`, branch `codex/combat-check-recovery` in `/tmp/nct-melee`, based on `9c5bcc40`. Implementation `5a95d15` updates the existing Job check, encounter save and combat screen paths. The new migration commits the roll, Action and Luck together. The saved result can be narrated again from the combat screen.

Signed-in desktop Chromium with disposable PostgreSQL verified rejected-save retry with identical dice, refresh during a simulated narration outage, and successful narration retry with the same Action, roll and Luck. Migration replay and the combat, scene and Life SQL regressions passed. Build, typecheck, changed-code lint and 74 focused tests passed. The full run passed 4,892 of 4,894 tests. Both failures came from the missing APPLIED.md entry. The pending entry is now present and all five schema tests passed on rerun.

Applied `20261209120000_combat_check_record.sql` verbatim to the live project database from connected checkout `/dev-server`, branch `main`, base `3de1cc6b`, as `drizzle/migrations/0018_combat_check_record.sql`. Verified the live function body, boolean return, invoker security, public search path, authenticated-only execution and unique narration index. The generated types added only `record_combat_check`. Migration, generated metadata/types and this handoff are being committed locally; no manual push or publication was performed.

Migration commit `093ea799` is saved locally. Follow-up changes `src/lib/backend/types.ts` to expose non-null top-level application JSON, matching required generated JSONB fields while preserving nested nulls and explicitly nullable fields; generated files were not hand-edited. Backend schema, boundaries, encounterSchema, combatOps and checkPrompt tests passed 58/58 (exit 0), and the preview log reports `build OK` at 00:55:05 UTC. Fresh-database replay is blocked by unavailable disposable PGURL (exit 2); no signed-in live combat write was attempted.

Published normal-dice playtest passed roll, Action and Luck persistence in round 1. Exactly one roll survived refresh, six squares of Move remained, and Luck went from five to four. Neither retry appeared. [Campaign](https://nightcitytales.lovable.app/play/7c66495d-79c0-442c-b96f-571b52422eef)

# Close-quarters weapon refresh

[PR #436](https://github.com/LeviJohnsonNC/nightcitytales/pull/436) merged at `9c5bcc40`. The published normal-dice retest kept Brawling selected and showed one attack available immediately after refresh, with round, positions and HP unchanged.

# Office extraction Aftermath and cash display — 2026-12-09

Branch `codex/extraction-aftermath-display` in `/tmp/nct-warehouse-setup`, based on `ec3b0df`. The extraction job shipped in PR #431. Hosted runs passed joint escape and withdrawal with normal dice. Waiting at Reception from rounds 4 to 5 allowed Mara to catch up. Both Aftermath screens showed a briefing error after reload. The Character drawer in Life showed 60 eb alongside the actual 3,000 eb balance. [Extraction PR](https://github.com/LeviJohnsonNC/nightcitytales/pull/431)

Implementation `c73aacb` limits automatic scene opening to Job and passes the live balance to the Character drawer in Life, Job, combat, and Aftermath. The baseline failed three regression assertions. All 67 focused tests, typecheck, changed-code lint, formatting, and the production build passed. Desktop Chromium with disposable PostgreSQL exercised Tally IP using a fixed judgement and the actual award transaction. Both outcomes tallied once without a briefing banner, and the drawer showed 3,000 eb or 500 eb in Aftermath and Life after reload. [Review PR #432](https://github.com/LeviJohnsonNC/nightcitytales/pull/432)

Fresh-chat prompt after publication: “Reload Office extraction Aftermath, tally IP, and check the Character drawer against the balance in Life.”

# Generated Office extraction — 2026-12-09

[PR #431](https://github.com/LeviJohnsonNC/nightcitytales/pull/431), branch `codex/office-extraction` in `/tmp/nct-warehouse-setup`, includes main at `f2776de`. Implementation `9d6f4cc` with follow-ups `84d9fcf` and `6db5477` covers the generated offer, explicit travel, saved Office geometry, contact movement, outcome receipt and one settlement. No migration is required.

Signed-in desktop Chromium against disposable PostgreSQL verified acceptance, Follow and Wait after reload, movement on the contact’s turn, extraction through Service for 2,500 eb and withdrawal through Reception for zero. Aftermath and Life reloads retained balances of 3,000 and 500 eb. The fixture used controlled dice and a seeded IP award. A sweep composed 173 eligible jobs with reachable contacts and exits. The withdrawal retest verified the saved receipt names Mara Vale.

Build, typecheck, changed-code lint and 120 focused tests passed at `f5f49ab`. The full run before the merge passed 4,862 of 4,867 tests, with five timeouts. All 45 tests in those three files passed in isolation. The seed follow-up passed all 47 generator and extraction tests.

Fresh-chat prompt after publication: “Run joint extraction and withdrawal with normal dice from /combat?playtest=extraction. Report when the contact’s position changes the route.” The next implementation milestone is to let legwork change where you meet the contact.

# Hosted portrait model and refresh — 2026-12-09 16:48 UTC

Repository `LeviJohnsonNC/nightcitytales`, branch `codex/portrait-model-and-refresh` from merged [#429](https://github.com/LeviJohnsonNC/nightcitytales/pull/429) at `1bd84927`. The published wizard reported a configured-model access error on opening a Solo draft and repeated the POST on refresh. The Default project recorded zero images and lists `gpt-image-2.6-flare` as allowed. Its catalog search returned no match for the previous `gpt-image-1-mini`. The exact provider code remains unavailable.

Implementation `a8d47776` sets Flare as the default, supports server-only `OPENAI_IMAGE_MODEL`, and saves an attempt with the draft before sending a paid request. Opening or refreshing the same stage and appearance after failure waits for Retake. The deployed behavior failed the new refresh browser regression before the fix. Typecheck, changed-code lint, production build and all 18 focused tests passed. Desktop and phone Chromium each passed all three fixture scenarios, including an interrupted request, a failed draft save and a manual Retake followed by a persisted image. The [review branch](https://github.com/LeviJohnsonNC/nightcitytales/tree/codex/portrait-model-and-refresh) carries the code and regression tests. Hosted access, timing, portrait quality and billing await merge and publication.

The owner's text smoke test of [#427](https://github.com/LeviJohnsonNC/nightcitytales/pull/427) passed seven calls, 76,256 tokens and $0.34 in the Default project. Initial Life and Job replies took 11.0s and 8.1s. Fresh-chat prompt after publication: “Open the Solo draft for one portrait, refresh it without editing, and verify the POST count, portrait persistence and image usage in the Default project.”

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

Implementation `89dcbc2` corrected “put in hospital” to “wounded” on new and older combat receipts. Desktop Chromium verified an older receipt and a new payment. All 4,842 tests passed with two workers, and both GitHub checks passed before merge at `c694837`. [PR #419](https://github.com/LeviJohnsonNC/nightcitytales/pull/419) · [Hosted and local evidence](garage-holdout-playtest.md#hosted-follow-up)
