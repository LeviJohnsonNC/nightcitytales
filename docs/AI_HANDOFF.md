# Published Last Call retest · 2026-12-12 11:06 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales. Verified #473 merged to main 37d63ce9, same tree as e20e6fdb (implementation ab186318). All 16 checks passed. Local-only documentation checkpoint on codex/last-call-retest in ROADMAP.md, docs/combat-presentation/README.md and docs/AI_HANDOFF.md. No app or database edits. Leave user attachments untracked.

[Hosted evidence](combat-presentation/README.md#published-retest) closes the four earlier defects. Both moves persisted once. Performance failed. Pier Nine took 54.9 s to clear the feed and appeared scaled down on reload. Outdoor scenes took the tester 182–246 s. Nine independent public fixture loads with Chromium and SwiftShader completed with working zoom. The six matched outdoor visits cleared the feed in 9.5–23.1 s. External font stylesheets failed through the tunnel. Public warehouse checks cannot stand in for a signed-in reload. No campaign changes.

Next isolate startup, synchronous scene construction and first usable frame using [the existing timing marks](combat-presentation/README.md#next-diagnostic). Investigate mobile scaling separately. A physical phone and expanded roll details remain unverified on hosted. Leave further art work for later.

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

# Retry-safe Lawman radio calls complete — 2026-12-11 CST

Implementation `e13d3cb5` merged in [PR #457](https://github.com/LeviJohnsonNC/nightcitytales/pull/457) at `f864f5f6`. The production deployment is recorded on main `f1f0d0d1` with regenerated types and `drizzle/migrations/0024_backup_call.sql`. The deployed SQL copy matches `20261211050000_backup_call.sql`. [Docs PR #458](https://github.com/LeviJohnsonNC/nightcitytales/pull/458)

Hosted acceptance passed in three fresh round 1 fights in signed-in desktop Chrome on macOS. All used normal dice and zero Luck. Each save returned HTTP 200 and refresh preserved the spent Action, five squares of Move, the player's turn, and exactly one `backup_called` receipt. Refresh sent no additional call requests. The unanswered dice were 5 and 8. Both kept the pending state empty and offered a fresh call in round 2. The answered die was 2 with an arrival die of 2, and four Local Beat Cops remained inbound for round 3. [Natural 5](https://nightcitytales.lovable.app/play/ae2a4224-c14d-47fa-9f2b-e86629c63bbe) · [Natural 8](https://nightcitytales.lovable.app/play/f9b28093-2204-4b50-bee3-4f5e1aeeaa87) · [Answered campaign](https://nightcitytales.lovable.app/play/b9a891c6-851a-4748-90f8-2b153f44d99a)

Disposable Chromium verified rollback and identical Retry after final Journal rejection, exact replay after a lost response, HTTP 409 from a competing tab, and automatic handover when Move was spent. All 4,933 tests, typecheck, build, lint, formatting and GitHub CI passed. PostgreSQL 16 replay applied all 31 migrations with radio, Backup arrival and adjacent combat regressions. [Radio SQL regression](../supabase/replay/backup-call.test.sql)

# Retry-safe Lawman Backup arrival complete — 2026-12-11 CST

Implementation `c070810f` merged in [PR #455](https://github.com/LeviJohnsonNC/nightcitytales/pull/455) at `7bd9cb51`. Production received `20261211040000_backup_arrival.sql` at 17:15 UTC, recorded as `drizzle/migrations/0023_backup_arrival.sql` on main `16412b23` with regenerated types. The deployment check confirmed the function body, JSONB return, invoker security, public search path and authenticated-only execution. [Docs PR #456](https://github.com/LeviJohnsonNC/nightcitytales/pull/456)

Hosted acceptance passed in signed-in desktop Chrome on macOS with normal dice and zero Luck. A natural 1 on the round 7 call reached Local Beat Cops. The arrival die was 3, and the group stayed inbound after refresh and through round 8. Round 10 sent one `record_backup_arrival` request with HTTP 200. Four allies joined, the inbound state cleared, and exactly one Journal receipt appeared. After refresh the player was still active at 40/40 HP with initiative 10. All allies retained their squares and initiative of 18, 16, 14 and 12. Refresh sent no further arrival request. [Completed campaign](https://nightcitytales.lovable.app/play/b9e6d6f1-f56a-499d-8491-57b7d326cf8e)

An earlier hosted fight verified the pending refresh. The thug fled before the due round and no arrival request was sent. [Earlier campaign](https://nightcitytales.lovable.app/play/2011fec9-b1db-4670-8b48-72702cd6d4f1)

Rollback and Retry after a final-receipt rejection, HTTP 409 for a competing tab, and exact replay after a lost success response passed in disposable Chromium. The hosted run exercised the normal arrival and refresh. All 4,933 tests, typecheck, build and GitHub CI passed. PostgreSQL 16 replay applied all 30 migrations, and 98 focused deployment tests passed. [Arrival SQL regression](../supabase/replay/backup-arrival.test.sql)

# Retry-safe Death Saves and fight endings complete — 2026-12-11 CST

Implementation `b0235710` merged in [PR #453](https://github.com/LeviJohnsonNC/nightcitytales/pull/453) at `f15a8cc5`. Production received `20261211030000_combat_resolution.sql` at 15:18 UTC, recorded as `drizzle/migrations/0022_combat_resolution.sql` on main `0c562360` with regenerated types. The deployment check confirmed the function body, JSONB return, invoker security, public search path and authenticated-only execution. [Docs PR #454](https://github.com/LeviJohnsonNC/nightcitytales/pull/454)

All three hosted checks passed in signed-in desktop Chrome on macOS with normal dice and zero Luck. Every closing request returned HTTP 200 from `record_combat_resolution`.

- **Survival.** Natural 3 against BODY 6. The round 1 player turn, 0/40 Mortal wound, cleared prompt, next penalty of +1, and one Death Save receipt with the original die persisted. [Surviving campaign](https://nightcitytales.lovable.app/play/eb8f4de5-e213-4068-8db4-2b3bacfbd3bf)
- **Fatal Job save.** A natural 10 automatically failed. The obituary, closed fight, lost campaign, failed Job, and one each of the Death Save, encounter ending and campaign ending receipts persisted. [Fatal campaign](https://nightcitytales.lovable.app/play/82330382-520e-4589-a004-95177b54801f)
- **Win with player alive.** The raider broke morale in round 2 at 3/25 HP. The fight stayed closed, the player stayed at 38/40 HP with a Light wound, the campaign and Job stayed active, and the ending appeared once. [Morale ending campaign](https://nightcitytales.lovable.app/play/3aeb144e-7d2c-4f67-b02b-1c28a9b7a0e7)

Rollback, stale-tab refusal, Retry with the same die, and recovery after lost success responses passed in local Chromium on disposable PostgreSQL. The hosted runs verified saved outcomes after refresh. GitHub CI passed. Local typecheck, changed-code lint, formatting, build, 4,933 tests on rerun, and 29 migrations passed at implementation. The deployment preview built and all 47 focused deployment tests passed. [Resolution SQL regression](../supabase/replay/combat-resolution.test.sql)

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
