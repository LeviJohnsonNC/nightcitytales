# Retry-safe Death Saves and fight endings — 2026-12-11 CST

Implementation `b0235710` on `codex/retry-safe-death-saves` in `/workspace/nightcitytales`, based on main `cc3f7149`. The task branch is pushed for review. The save keeps the original die and command through Retry. A fatal roll commits the Journal, encounter ending, scene result, campaign loss and active Job failure together. Surviving extraction keeps the fight active. Legacy terminal turns save their ending and queued NPC rolls together. [PR #453](https://github.com/LeviJohnsonNC/nightcitytales/pull/453)

Disposable Chromium passed a surviving save with Move retained, refresh and one receipt, plus a stale competing tab refused with HTTP 409. Rejecting the final Journal write rolled back a fatal Job save. Retry used the same natural 10 and saved the obituary and one of each receipt. A fatal Life save and a legacy NPC-turn win both recovered from a dropped HTTP 200 and persisted through refresh. The fixtures used deterministic dice and local authentication.

Typecheck, changed-code lint, formatting, build and all 4,933 tests passed with two workers and a 30-second timeout. Five unrelated simulation assertions exceeded the default five seconds on the first run. Clean PostgreSQL 16 replay applied all 29 migrations and passed the combat resolution, attack, Reload, combat check, combat state, scene receipt and Life check regressions. The generated RPC signature matched the replay schema. The resolution regression also runs in GitHub CI. [Resolution SQL regression](../supabase/replay/combat-resolution.test.sql)

Production received `20261211030000_combat_resolution.sql` at 15:18 UTC on December 11, recorded as `drizzle/migrations/0022_combat_resolution.sql`, with regenerated types. Deployment verification on main `cf7b19d9` plus these changes confirmed the exact function body, JSONB return, invoker security, public search path, authenticated execution and denied anonymous execution. All 47 focused combat flow, encounter state and backend schema tests passed; the preview reported build OK. Fresh PostgreSQL replay was unavailable without a disposable connection, and hosted gameplay was not exercised in this deployment session. This deployment batch is local until its ordinary commit is saved; publication remains separate.

Fresh-chat prompt after publication — "In signed-in /combat, choose a disposable character and the Mortally Wounded starting condition, then start the fight. Roll one natural Death Save and refresh before acting. Verify the original Journal die and one receipt, and check that the same turn resumes if they survive or that the Job failure and obituary persist if they die."

# Retry-safe combat attacks complete — 2026-12-11 CST

Implementation `e17670da` merged in [PR #452](https://github.com/LeviJohnsonNC/nightcitytales/pull/452). Production records `20261211020000_combat_attack.sql` as `drizzle/migrations/0021_combat_attack.sql` on main `cc3f7149`.

Both published tests used normal dice in signed-in desktop Chrome on macOS. Each posted `record_combat_attack` once with HTTP 200 and spent 2 Luck (5/5 to 3/5). The Very Heavy Pistol missed on a natural 1, went from 8/8 to 7/8, and spent its Action. Brawling hit but armor stopped the damage, one attack remained, and the pistol read 8/8 after refresh. In each run round 1, six squares of Move, target HP/SP at 25/25 and 4, and one player receipt persisted. [Pistol run](https://nightcitytales.lovable.app/play/a1860b2d-5e33-4c24-94ee-87665a8c7ed8) · [Brawling run](https://nightcitytales.lovable.app/play/f36647d0-446c-494f-bd3b-80acc01be861)

Local validation covered rollback, competing commands, lost responses, typed opening requests, and handover after the last shot. All 4,931 unit tests, typecheck, lint, build, formatting and PostgreSQL replay passed. [Attack SQL regression](../supabase/replay/combat-attack.test.sql)

# Retry-safe combat Reload complete — 2026-12-10 20:58 CST

Implementation `b85610d9` merged at `fba25910`. The combat control keeps the command ID and original snapshot for Retry. The versioned save commits the magazine, reserve stacks, Action and Journal receipt together. [PR #450](https://github.com/LeviJohnsonNC/nightcitytales/pull/450)

The published playtest passed in signed-in desktop Chrome on macOS. One click in round 2 returned HTTP 200 from `record_combat_reload`. The Very Heavy Pistol went from 7/8 to 8/8, reserves from 24 to 23, and Action from ready to spent. Six squares of Move remained. The Journal gained exactly one receipt, “Reloaded the Very Heavy Pistol — 1 round, 8/8.” Refreshing before moving or ending the turn preserved all five results in round 2. [Disposable campaign](https://nightcitytales.lovable.app/play/1ff83345-e993-4d21-b49a-46384b64db7e)

Chromium on disposable PostgreSQL also verified 5/8 and 21 spare → 8/8 and 18. Rejecting the final insert rolled back all four writes. Retry after rejection or a lost success response applied the reload once. A stale second tab received HTTP 409. With Move spent and two spare, the pistol reached 7/8 and initiative advanced once. Typecheck, changed-code lint, build, all 4,930 unit tests, replay of 27 migrations and the focused SQL regressions passed at the implementation revision. [SQL regression](../supabase/replay/combat-reload.test.sql)

Production received `20261211010000_combat_reload.sql` at 01:55 UTC on December 11. Commit `78d156da` records the deployed migration as `drizzle/migrations/0020_combat_reload.sql` and includes the generated types. The deployment check verified the exact function body, JSONB return, invoker security, public search path and authenticated-only execution. All 44 focused deployment tests passed.

# Expiring retrieval offer complete — 2026-12-11 01:02 UTC

`LeviJohnsonNC/nightcitytales`, branch `codex/close-expiring-offer` in `/tmp/nct-melee`, based on main at `c1eaf81`. Implementation `7fea73c` merged in [PR #448](https://github.com/LeviJohnsonNC/nightcitytales/pull/448). Main records the live migration as `drizzle/migrations/0019_timed_hook.sql` and includes regenerated types. Local validation at implementation included 332 focused tests, typecheck, lint, formatting, build, and replay of 26 migrations.

Hosted acceptance is complete. Normal dice verified expiry with stale-tab refusal, withdrawal for no fee, and a post-midnight delivery that paid 600eb once and kept 1,595eb after refresh. The documentation closeout passed formatting and all five migration ledger checks. [Runs and evidence](../ROADMAP.md#expiring-offer-playtest)

Recommended next slice is a retry-safe combat reload. Fresh-chat prompt: “Make the magazine, reserve ammo, spent Action, and reload receipt commit together. Verify rollback, retry, and refresh in an active encounter.”

# Aftermath rent summary — 2026-12-10 22:01 UTC

`LeviJohnsonNC/nightcitytales`, branch `codex/aftermath-rent-footer` in `/tmp/nct-melee`, based on merged #446 at `7f9c210`. The hosted normal-dice runs verified rent refusal, a successful payment and the offer surviving rest. Aftermath still said “Nothing owed” while the rent panel showed 1,100eb due. [Hosted evidence](../ROADMAP.md#rent-deadline-playtest)

Implementation `2390f62` shows current bills due in the status strip. The render regression reproduced the incorrect label before the fix. All 129 focused tests passed, with typecheck, changed-file lint, formatting and the build. Local Chromium with scripted narration and seeded dice displayed €1,100 due before payment and “Nothing owed” after one payment, with both checkpoints verified after refresh.

GitHub CI and the published footer spot check remain. Fresh-chat prompt: “Check that Aftermath shows the amount due before rent payment and clears it once the bill is paid.”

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

# Earlier checkpoints — December 8–9, 2026

- Portrait attempts save with the draft and survive refresh. Eighteen tests, desktop and phone Chromium, and seven direct OpenAI text calls passed. [Portrait work](https://github.com/LeviJohnsonNC/nightcitytales/tree/codex/portrait-model-and-refresh) · [OpenAI migration](https://github.com/LeviJohnsonNC/nightcitytales/pull/427)
- The Office retrieval narration gives the part of day and leaves precise time to the engine. Hosted arrival, five-minute casing, refresh and pickup passed with 64 focused tests. [PR #428](https://github.com/LeviJohnsonNC/nightcitytales/pull/428)
- The repeatable retrieval harness covers an Office or Warehouse offer on today's wire. Two scripted Life turns and Chromium reloads passed at `f7c7548`. [PR #423](https://github.com/LeviJohnsonNC/nightcitytales/pull/423)
