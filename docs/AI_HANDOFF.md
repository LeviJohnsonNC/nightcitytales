# Your Choices Matter · 2026-12-13 09:25 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. codex/your-choices-matter from verified origin/main 5dbd4c98. #480 merged and published. Leave attachments/ untracked. User reviews, merges and publishes.

First checkpoint covers ROADMAP.md, docs/combat-trust.md, docs/combat-direction.md and this handoff. [Published findings](combat-trust.md#published-results). The [club in Life](combat-direction.md#from-life-to-the-same-room) is a future continuity test. No runtime work on Life combat here.

Next reproduce route selection, IP attribution and interpretation cases. Check desktop and phone controls, playback, recovery and aftermath. No implementation verified yet.

# Combat You Can Trust · 2026-12-13 00:07 CST

LeviJohnsonNC/nightcitytales, branch codex/combat-trust from main 4adfa949 (#479).
Attached worktree ~/.codex/worktrees/combat-trust/nightcitytales. User reviews,
merges and publishes. [Draft PR #480](https://github.com/LeviJohnsonNC/nightcitytales/pull/480).
Original checkout and unrelated changes untouched.

Pushed a5213cea (strict DV checks, clues, previews and panel filename), 8b9e81da
(Dispatch, routes, crew, melee) and 992c0e10 (timing, camera, landscape and tests).
Changes in src/engine, src/data/rules, src/features, e2e. This docs checkpoint adds
[findings and follow-up](combat-trust.md), README, ROADMAP and combat direction.
No schema, deployment, live provider or production campaign changes.

5,330 tests passed in 411 files. Typecheck, production build, scoped formatting,
lint with existing Fast Refresh warnings. 16 Chromium passes including Walk out,
guarded refresh, two exit choices and Instant. Six office cases passed again after
fixture lint cleanup. Desktop clear-floor capture inspected. No physical phone.
The live eval has no provider key. Human recognition and hosted timings remain open.

Next check CI, then after user review, merge and publication run the linked
follow-up. Keep split movement separate until the playtest passes.

# Think Like a Game Master · 2026-12-12 21:00 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. Branch codex/think-like-a-game-master from verified main 7df8b504, merged #478. User reviews, merges and publishes. Leave attachments/ untracked.

Pushed 6996ee03 (roadmap and [published #478 results](combat-comes-alive.md#published-results)), a47af107 (interpretation, alternatives, editable previews), d97fae72 (pacing, departures and walk-out) and 92f96293 (initiative chronology, handoff setups). Final implementation f71ca8da shares one safe count per pickup. Changes in src/engine, src/features/gm, src/features/play, evals, tests and e2e. This checkpoint includes README.md, ROADMAP.md, docs/combat-direction.md, this handoff and [evidence, screenshots and hosted test](think-like-a-game-master.md). No migration or hosted changes.

92f96293 passed 5,287 tests in 408 files. Twelve Chromium cases passed across runs on desktop and phone, including both updated walk-outs on f71ca8da. That revision passed 61 focused tests, typecheck, scoped code formatting, lint (ten existing warnings) and production build (chunk warning). The live classifier evaluation stopped before any provider call because OPENAI_API_KEY is unavailable.

Disposable local PG16, scripted Life/Job narration, normal Chromium controls and unforced combat dice. Eight ideas, edit into Move, zero preview writes, preference persisted. A successful save returned a simulated 502. Identical retry kept one Conversation roll. Unseen handoff toward Staff, Luz rerouted to Reception R2, player out R3. One settlement, 500 → 1,750 eb through refresh and return to Life. [Timings](think-like-a-game-master.md#playback-timing) exclude saves. Profile the whole wait on hosted, especially busy turns.

Next: review CI and the PR. After user merge and publication run the [hosted playtest](think-like-a-game-master.md#hosted-playtest), including unfamiliar ideas, pacing, Last Call walk-out and real phone. Run REPEAT=3 bun run eval evals/dispatch.eval.ts with a configured key. Split movement follows if the new experience holds. Non-combat tracks remain deferred.

# Combat Comes Alive · 2026-12-12 18:47 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. Branch codex/combat-comes-alive from verified main 8814ca47. #477 merged and published with migration 0031. Leave attachments/ untracked. User reviews, merges and publishes.

Pushed 0becca45 (approach, Run, diversion audience, complaint and pin) and 1cf262ce (identity, acting, paths, camera, return and tests) in src/engine, src/data/rules, src/features/play and e2e. This documentation checkpoint covers README.md, ROADMAP.md, docs/combat-direction.md, docs/creative-openings.md, this handoff, [evidence and test guide](combat-comes-alive.md), screenshots and an engine comment. No new SQL, prompt, hosted or production changes.

Implementation 1cf262ce passed typecheck, 5,239 tests in 407 files, scoped Prettier, lint with ten existing warnings and production build. 768 simulations on 128 matched starts. MOVE 6 reached every desk in 1–2 Moves. With successful Conversation and Staff handoff, 58 courier exits (previously 32), 61 inside recoveries, nine active. Fixed player outcomes, real seeded NPC turns. See [timing](combat-comes-alive.md#timing).

Ten Chromium Playwright cases passed (acting, Last Call presentation and scenic camera on desktop and phone), plus an 844 × 390 response replay. Alternate recovery via fixture. Inspected desktop, 390 × 844 and 844 × 390. During development a disposable local PG16 campaign, scripted Life/Job entry and ordinary dice verified complaint, pin, two Moves, distraction R2 (10), hidden handoff R3 (4), refresh and blocked bluff. Luz out via Staff R6, player via Reception. Job report survived refresh. One 1,250 eb payment to 1,750 eb and return to Life.

Next: review the PR and check CI. After user merge and publication, [hosted playtest](combat-comes-alive.md#hosted-playtest) including Last Call. Check natural successes for inspector, fake backup and signal when possible. Physical phone and independent human pending. No live classifier eval. See [#477 results](creative-openings.md#published-results). If the playtest lands, evaluate split movement next. Other game tracks remain deferred.

# Creative combat — Make Your Own Opening · 2026-12-12 17:13 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. [PR #477](https://github.com/LeviJohnsonNC/nightcitytales/pull/477), codex/creative-combat-openings from verified main 6ecac13d. #477 merged at 8bfbef6f; #476 merged and published. Leave attachments/ untracked. User review, merge and publish only.

Pushed b88ab13a ([#476 closeout](dispatch-switch.md#published-results)), a35ce561 (supabase migration, APPLIED.md and replay), c6356d40 and 9dbabf0d (src/engine, src/data/rules, src/features/play, src/features/gm, src/features/scenes and evals). This docs checkpoint updates README.md, ROADMAP.md, the design brief, this handoff and [playtest guide with screenshots](creative-openings.md).

Dispatch now previews the tester’s exact plan. Six methods, timed guard attention and responses, Morale, witness deadline, partial-plan recovery, pinning across Move and debrief. One Action and receipt per confirmed attempt. Unconfirmed suggestions clear on refresh.

9dbabf0d passed typecheck, 220 focused tests, 5,230 total tests in 407 files, code lint with ten existing warnings, build, 768 simulations, six presentation browser cases and CI. PostgreSQL 16 baseline plus 37 migrations, scene interaction, crew signals, combat check and Dispatch SQL passed. See [evidence and timing tradeoff](creative-openings.md#local-evidence).

Disposable local Chromium, scripted Life and Job entry, ordinary dice. Exact input, preview, pinning, method swap, two distinct replies, unseen handoff, failed bluff, Staff courier exit R6, player Reception, Life report. One payment 500 → 1,750 eb. Earlier c6356d40 run covered lost HTTP 200 with identical retry and one receipt, recovery when both guards withdrew, unsupported photo and failed warning. Phone sizes emulated.

Applied 20261212040000_creative_openings.sql to production 2026-12-12 23:28 UTC on main 8bfbef6f (drizzle 0031; body MD5 f1f8b87b7298c6992860155d4ec7ac55; invoker security, search_path=public, anon execute false, authenticated true; 281 focused tests passed across 13 files; fresh-database replay not run, no disposable PGURL). supabase/migrations/APPLIED.md still lists this file as Pending: that whole directory is edit-protected, so the line cannot be moved up with the available tools. Publish then follow [release and hosted checks](creative-openings.md#release-order), including unfamiliar human and physical phone. Live classifier eval blocked by missing OPENAI_API_KEY, 12 cases skipped. Run REPEAT=3 bun run eval evals/dispatch.eval.ts with a configured provider. Revisit timing from player evidence before moving on to character art and motion. Other game tracks remain deferred.

# Dispatch — The Switch · 2026-12-12 15:22 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. [PR #476](https://github.com/LeviJohnsonNC/nightcitytales/pull/476), codex/dispatch-the-switch from verified main ab1f8b5d. Leave attachments/ untracked. User reviews, merges and publishes. [#475 hosted results](last-call-opposition.md#published-results) passed gameplay and persistence. Landscape and copy issues deferred by request.

Pushed a0c7381b (Last Call closeout), be27061b (database), c95d5910 and f41b30cb (office encounter and presentation), e8a0d089 (preserve ordinary GM, Skills and kit). See src/engine, src/data/rules, src/features/play, src/features/gm, src/features/scenes, src/lib/backend, supabase and .github/workflows/ci.yml. This docs checkpoint covers README.md, ROADMAP.md, adventure-composition.md, combat-direction.md, this index and [playtest, evidence and screenshots](dispatch-switch.md).

Implementation e8a0d089 passed typecheck, 5,198 tests in 407 files, scoped formatting, lint with ten existing warnings and production build. PostgreSQL 16 baseline plus 36 migrations, scene interaction, crew signals, combat check and Dispatch SQL all passed. No hosted edits. Six desktop/phone presentation browser cases and 16 CI checks passed on f41b30cb. Check latest CI on the PR.

Local signed-in Chromium used a disposable backend, scripted Life and Job setup and normal combat dice. Before the final GM routing change, Luz took the original R2, Ganger 2 chased the empty folder R3, Luz exited Staff R4, player left via Reception. One settlement, 500 → 1,750 eb, matching Life report. Also checked interrupted HTTP 200 replay, witnessed refusal to follow a bluff, natural 1 recovery, blackout, Bureaucracy, ordinary pickup and peaceful settlement. Final editor check routed regular GM and Athletics actions, then a free handoff preview. Phones emulated.

640 simulations across 128 matched openings. A route to every desk existed on the first player turn. Arrival distance was untested. After a player stepped aside as requested, 76 courier exits and 52 recoveries at victory, zero unresolved. Waiting left six unresolved. Early morale endings may crowd out second tactics. Ten independent AI ideas informed the feature. Two exact previews, two partials, six free refusals on replay. This needs a blind human run. Live classifier eval blocked by absent OPENAI_API_KEY.

Applied 20261212030000_dispatch_switch.sql to production 2026-12-12 21:45 UTC on main 27728a64 (drizzle 0030; body MD5 4225e2b0 exact, invoker, search_path=public, anon no, authenticated yes). See the published results above. Run REPEAT=3 bun run eval evals/dispatch.eval.ts with a configured model. Use player feedback to guide the next combat step. Other game tracks remain deferred.

# Last Call — The opposition fights back · 2026-12-12 13:00 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. [PR #475](https://github.com/LeviJohnsonNC/nightcitytales/pull/475) on codex/last-call-opposition from verified main e5963096. #474 merged and published. Its loading retest passed functional and timing goals on the tested configuration. Leave attachments/ untracked. User review, merge and publication only.

Plans 0ffefe7a pushed first. PRODUCT.md, ROADMAP.md, [combat direction](combat-direction.md) and the progression plan prioritize combat while keeping Life, character creation, city and narrator work for later.

Database 8e30530f pushed. Pending migration in supabase/migrations/APPLIED.md. See [release order](last-call-opposition.md#release-order). Existing record_scene_interaction gains a retry-safe relay bluff. Clean PostgreSQL 16 baseline plus 35 migrations, scene interaction, crew signal and combat check SQL tests and 16 adapter/schema tests passed. No hosted changes.

Implementation 9c292007 and 3d2066ad pushed in src/engine, src/data/rules, src/features/play, src/lib/backend and e2e. Real sightings, one pursuit, a viable fallback, two relay methods, typed previews, cast art, radio cues, initiative forecasts and a report read from the saved outcome. The bluff is a bounded local interpretation, no GM prompt changes. The enforcer uses driven morale and Run. Check the house rulings in the [playtest record](last-call-opposition.md).

3d2066ad passed typecheck, 78 focused and 5,070 total tests, lint with ten existing warnings, build, six desktop/phone Playwright cases and all 16 CI checks. 384 simulations across 128 matched openings gave 105 full crews waiting and 126 with conditional redirection. Two runs still incomplete at 15 handovers. No human fun verdict.

Local signed-in Chromium, disposable PostgreSQL, scripted Life and software rendering. DJ bluff failed and stayed failed on reload. Pier Nine survived a dropped HTTP 200 with one die, Luck spend and receipt. Midnight Market East held in round 4 and all escaped West. Both rescues settled once for 1,000 eb each. Garage guessed the wrong exit, then withdrew. Fresh run finished after an earlier timeout during hot updates. Phone sizes emulated.

This documentation checkpoint includes README.md, ROADMAP.md, docs/last-call.md, the design brief, this handoff and [evidence, screenshots and hosted instructions](last-call-opposition.md#hosted-playtest). Check final CI on the PR. After review and merge, the migration was applied to production (see the section above); publish, then run the hosted checks and ask a human to play one rescue blind. Record what changed their plan before expanding to Dispatch.

# Combat startup · 2026-12-12 11:45 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. [PR #474](https://github.com/LeviJohnsonNC/nightcitytales/pull/474) on codex/combat-load-time from verified main 37d63ce9 (#473 merged). Includes the hosted retest notes in 6c2cd322. Release through user review, merge and publish only. Leave user attachments untracked.

Implementation 159bace4, 5abcf56d and 1bf00c24 in src/features/play, src/features/dev, e2e and tools/scenes. Keep the diagram playable until the first render. Decode alongside Phaser, trim redundant texture and reflection work, yield between batches, reuse finished scenery and respond to viewport changes. Tool-only 26cb34ce checks both sides of the existing reflection threshold. This review push includes ROADMAP.md, [measurements and screenshots](combat-presentation/startup.md) and this handoff. No rules, persistence or database changes.

1bf00c24 passed 75 focused and 5,019 total tests, code lint (10 existing warnings), typecheck, build, and 16 desktop and phone Playwright cases. One Move saved during a blocked download in a disposable local garage persisted once after refresh. Emulated signed-in Pier Nine at 3× kept its canvas and SVG aligned after reload and rotation. Seven seed 4 comparisons against main stayed within 3/255 per channel. The updated reflection probe passed at all five sampling depths. See the PR for final shadow checks and CI.

All 16 CI checks passed at c3a65f86. Four live shadow frames exactly matched fresh loads. The timing line exposed two image attempts during a development remount. Final implementation 2b17dc31 in CourtyardLayer and the regression test stops retired effects before decoding. Typecheck, affected lint, build, four desktop/phone loading and recovery tests passed. The timing line on Residential showed one build after reload and still one after two view switches and zoom. Final check status belongs on the PR.

Published [retest](combat-presentation/startup.md#hosted-recheck) passed the stated goals on the tester's configuration. Physical phone still unverified. Intersection took 11.53 s to full art locally and nightclub was 0.28 s slower in one sample. The tester's multi-minute waits could not be reproduced locally.
