# Dispatch — The Switch · 2026-12-12 15:22 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. [PR #476](https://github.com/LeviJohnsonNC/nightcitytales/pull/476), codex/dispatch-the-switch from verified main ab1f8b5d. Leave attachments/ untracked. User reviews, merges and publishes. [#475 hosted results](last-call-opposition.md#published-results) passed gameplay and persistence. Landscape and copy issues deferred by request.

Pushed a0c7381b (Last Call closeout), be27061b (database), c95d5910 and f41b30cb (office encounter and presentation), e8a0d089 (preserve ordinary GM, Skills and kit). See src/engine, src/data/rules, src/features/play, src/features/gm, src/features/scenes, src/lib/backend, supabase and .github/workflows/ci.yml. This docs checkpoint covers README.md, ROADMAP.md, adventure-composition.md, combat-direction.md, this index and [playtest, evidence and screenshots](dispatch-switch.md).

Implementation e8a0d089 passed typecheck, 5,198 tests in 407 files, scoped formatting, lint with ten existing warnings and production build. PostgreSQL 16 baseline plus 36 migrations, scene interaction, crew signals, combat check and Dispatch SQL all passed. No hosted edits. Six desktop/phone presentation browser cases and 16 CI checks passed on f41b30cb. Check latest CI on the PR.

Local signed-in Chromium used a disposable backend, scripted Life and Job setup and normal combat dice. Before the final GM routing change, Luz took the original R2, Ganger 2 chased the empty folder R3, Luz exited Staff R4, player left via Reception. One settlement, 500 → 1,750 eb, matching Life report. Also checked interrupted HTTP 200 replay, witnessed refusal to follow a bluff, natural 1 recovery, blackout, Bureaucracy, ordinary pickup and peaceful settlement. Final editor check routed regular GM and Athletics actions, then a free handoff preview. Phones emulated.

640 simulations across 128 matched openings. Every desk reachable on first player turn. After a player stepped aside as requested, 76 courier exits and 52 recoveries at victory, zero unresolved. Waiting left six unresolved. Early morale endings may crowd out second tactics. Ten independent AI ideas informed the feature. Two exact previews, two partials, six free refusals on replay. This needs a blind human run. Live classifier eval blocked by absent OPENAI_API_KEY.

Applied 20261212030000_dispatch_switch.sql to production 2026-12-12 21:45 UTC on main 27728a64 (drizzle 0030; body MD5 4225e2b0 exact, invoker, search_path=public, anon no, authenticated yes). APPLIED.md not updated. Next: Publish then follow the [hosted checks](dispatch-switch.md#hosted-playtest). Run REPEAT=3 bun run eval evals/dispatch.eval.ts with a configured model. Use player feedback to guide the next combat step. Other game tracks remain deferred.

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

# Published Last Call retest · 2026-12-12 11:06 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. Verified #473 merged to main 37d63ce9, same tree as e20e6fdb (implementation ab186318). All 16 checks passed. Documentation checkpoint incorporated into #474. No app or database edits. Leave user attachments untracked.

[Hosted evidence](combat-presentation/README.md#published-retest) closes the four earlier defects. Both moves persisted once. Performance failed. Pier Nine took 54.9 s to clear the feed and appeared scaled down on reload. Outdoor scenes took the tester 182–246 s. Nine independent public fixture loads with Chromium and SwiftShader completed with working zoom. The six matched outdoor visits cleared the feed in 9.5–23.1 s. External font stylesheets failed through the tunnel. Public warehouse checks cannot stand in for a signed-in reload. No campaign changes.

The follow-up implementation and outstanding hosted checks are above. Expanded roll details remain unverified on hosted.

# Combat presentation · 2026-12-12 08:51 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. Branch codex/combat-presentation from verified main 739f48a2. [#472](https://github.com/LeviJohnsonNC/nightcitytales/pull/472) merged and published. Hosted checks passed seven venues, lighting, cover restoration, crew labels and movement saves. The tester found a collapsed landscape board, portrait and garage preview overlaps and a marker jumping ahead of the player.

[PR #473](https://github.com/LeviJohnsonNC/nightcitytales/pull/473) addresses all four, adds zoom after Focus, figure contrast and faster scene construction. Implementation 297a5e4d and ab186318 in src/features/play, e2e and tsconfig. Pushed with [screenshots and test evidence](combat-presentation/README.md) and ROADMAP update. No rules, persistence or SQL change. Leave the user's attachments untracked.

ab186318 passed 5,012 tests, typecheck, lint with 10 existing warnings, build and both final browser layout cases. Camera and Manifest preview checks passed on desktop and phone. All 2,885 layer bounds matched an exhaustive scan. Four local signed-in moves persisted once each. The reported 11 m walk held the ring within 0.06 CSS px. The local landscape map grew from 4 to 232 px. Test sessions, emulated touch and software rendering limit the comparison.

The hosted verdict is recorded above. Further character and residential art remain separate.

# Combat lighting · 2026-12-12 10:52 UTC

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. [Combined graphics PR #472](https://github.com/LeviJohnsonNC/nightcitytales/pull/472) on codex/combat-lighting targets verified main 32f490cf. #471 landed in #470's old task branch 17 seconds after #470 merged to main. Merge 4991ac9a preserves the exact #471 tree at 844f3a21. Review #472 for both. No changes to game rules, persistence or SQL. Leave user attachments untracked.

a85a4e4d lights walls and props from saved fixtures, adds light to street windows and refines venue materials. All 16 GitHub checks passed at that checkpoint. Final implementation d45074ce carries light and texture over unobstructed wide passages. Renderer in src/features/play/courtyard, tests in src/features/play/**tests**/scenicLighting.test.ts. [Lighting review](combat-scenery/lighting.md) and ROADMAP updated in the final push.

d45074ce passed 162 focused checks, 5,005 full tests, typecheck, lint with 10 existing warnings, production build and the two desktop and phone camera cases. Chromium verified night, local lights and restoration across seven scenes, rerunning all three affected scenes after the last adjustment. The shadow check passed including four exact live versus fresh frame matches. The final gallery loads all 63 images on desktop and phone. Next check latest CI, review, merge and publish #472, then run the [hosted recheck](combat-scenery/lighting.md#after-publication), including a physical phone.

# Scenic combat upgrade · 2026-12-12 01:09 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. Verified main eef43584. [#470](https://github.com/LeviJohnsonNC/nightcitytales/pull/470) ready with green CI. [Graphics #471](https://github.com/LeviJohnsonNC/nightcitytales/pull/471) on codex/combat-scenic-detail starts at #470 tip b5afd388. Both merged, but #471 merged into #470’s branch after #470 had already gone to main. See the lighting update above. Leave user attachments untracked.

Camera a6b757a8 and renderer 7c4719a6 in CombatBoard, combatBoard, courtyard and SceneReview. CSS 4b2ec3dd keeps the toolbar in bounds at 320–390 px. Final implementation 3d79c47a measures controls and labels in useBoardAnchor, calloutPlacement and EvacuationControls to prevent close-up collisions. Tests in src/features/play and e2e. [Matched review](combat-scenery/README.md) contains 42 images, interactive comparison and five campaign screenshots. Updated ROADMAP.md and last-call.md. No rule, save or SQL changes.

3d79c47a passed 4,993 tests, typecheck, code lint (10 existing warnings) and build. 77 focused Vitest checks passed. Local Chromium verified eight signed-in desktop/phone previews across three disposable campaigns. Another fresh campaign held focus through one move with expanded feedback checked, one HTTP 200 response and position kept after refresh. The earlier renderer and CSS passed 13 garage, route and camera browser checks. All 16 checks passed on #471. After publication run the [hosted recheck](combat-scenery/README.md#hosted-check-after-publication) including a physical phone.

# Last Call hosted results and board readability · 2026-12-12 00:34 CST

Repo LeviJohnsonNC/nightcitytales, /workspace/nightcitytales. Branch codex/last-call-board-readability from verified main eef43584. [#469](https://github.com/LeviJohnsonNC/nightcitytales/pull/469) merged at 4e1393b0. The production migration recorded in drizzle/migrations/0028_crew_signals.sql matches the source. The signed-in hosted report passed all four gameplay scenarios. It flagged overlapping route labels, obscured movement cards and rescued crew labeled Withdrew in initiative.

[PR #470](https://github.com/LeviJohnsonNC/nightcitytales/pull/470) on the review branch. Implementation in src/features/play and tests. One pin per destination, measured preview placement, narrower desktop feedback and saved arrival labels. The [hosted gameplay report](last-call.md#published-results) is distinct from local UI checks. Updated ROADMAP.md and supabase/migrations/APPLIED.md. No database or game rule changes. Leave user attachments untracked.

cb436c49 passed 70 focused and 4,977 full tests, lint:code (10 existing warnings), typecheck and build. Signed-in disposable Chromium checked route placement at 1382 × 721 and 390 × 844 and two refreshed Safe · R4 labels. Two phone tests exposed a hidden Move budget and an offscreen hit-test. 7dc1d106 fixed both. Typecheck, production build, 23 board tests and the four affected desktop/phone cases passed. [Evidence and remaining hosted UI check](last-call.md#board-readability-recheck). Review, merge and publish before rechecking. Separate combat graphics build authorized.

[Dispatch office published verification](adventure-composition.md#published-interactive-office-results) passed all seven checks for #467 and closed in #468.

# Warehouse Manifest hosted verification complete — 2026-12-11 CST

Main `49382d73` records production deployment at 16:10 CST as `drizzle/migrations/0026_warehouse_manifest_pickup.sql`, with its Drizzle journal and snapshot. The SQL matches the source migration. The deployment verified the function body, enabled trigger, invoker security, public search path and execution privileges. The deployment's 27 focused tests and preview build passed.

Published #461 (`e6fded28`, merged at `ff2b5b78`) passed the ordinary fixer offer, guarded entry, pickup state, one 500 eb payment, 20 IP and the return to the same recap. That run exposed the missing pickup receipt. After the migration, a fresh hosted **Cross aisle stockrooms** pickup returned HTTP 204 and kept round 2, position `(9,9)`, the manifest and spent Action after refresh. The Journal and saved events each kept one receipt for the same encounter and round. Refresh sent zero pickup saves. [Ordinary Job](https://nightcitytales.lovable.app/play/35584ccf-9241-438e-8378-b5d6adf1fb7d) · [Pickup retest](https://nightcitytales.lovable.app/play/ff7772d8-da00-44b9-a4a8-8fbc0e340926)

Regression `1e31e561` reproduces the zero-receipt save with the other 31 migrations. Applying `20261205010000_warehouse_manifest_pickup.sql` (`ec1c3e8e`) restores one receipt. The Warehouse SQL regression verified rollback after receipt rejection and one receipt on exact replay. Disposable Chromium, both GitHub checks, five schema tests and formatting passed on #462, merged at `55a0e889`. This docs closeout is on `codex/close-warehouse-pickup-playtest` in `/workspace/nightcitytales`, based on `55a0e889`. [PR #462](https://github.com/LeviJohnsonNC/nightcitytales/pull/462)

Fresh-chat prompt — “Run a normal Phase 3 Job whose battlefield uses structured scene facts. Compare the briefing's named people, object and entrance with the board, then refresh and revisit the saved scene.” [Adventure composition](adventure-composition.md)

# Retry-safe combat movement complete — 2026-12-11 CST

Implementation `c448625d` merged at `7d746e8e`. Main `400f9aec` records production deployment of `20261211060000_combat_move.sql` at 14:35 CST as `drizzle/migrations/0025_combat_move.sql` with regenerated types. The SQL copy matches the source migration. Live deployment checks confirmed the function body, JSONB return, invoker security, public search path and signed-in execution. [Implementation PR #459](https://github.com/LeviJohnsonNC/nightcitytales/pull/459)

Hosted acceptance passed in signed-in desktop Chrome on macOS. All three `record_combat_move` requests returned HTTP 200 with zero extra movement requests on refresh and one saved receipt per Move. The board Move went 2 m from `(5,5)` to `(3,5)` and the typed Move toward Street Thug went 10 m to `(11,13)`. Both retained the player's round 1 turn and ready Action with Move spent after refresh. Spending the Action via Reload before the board Move advanced once to round 2. The destination, ready Action and six squares of Move persisted after refresh. [Board campaign](https://nightcitytales.lovable.app/play/93abe3cf-9df5-46da-9573-c400922f2ce9) · [Typed campaign](https://nightcitytales.lovable.app/play/498c42c4-b259-454a-8638-a31fb22a9983) · [Automatic handover campaign](https://nightcitytales.lovable.app/play/3aeb144e-7d2c-4f67-b02b-1c28a9b7a0e7)

Disposable Chromium verified rollback after a rejected Journal insert, identical Retry, replay after a lost response, HTTP 409 for a competing destination, and automatic handover. The turn harness verified typed movement and replay. The implementation passed all 4,936 tests, typecheck, build, lint, formatting and both GitHub checks. PostgreSQL 16 replay applied 32 migrations and passed legacy and scene-backed Move regressions plus adjacent combat SQL suites. [Movement SQL regression](../supabase/replay/combat-move.test.sql)

Hosted movement acceptance is complete. All five backend schema tests and both closeout GitHub checks passed. [Docs PR #460](https://github.com/LeviJohnsonNC/nightcitytales/pull/460)
