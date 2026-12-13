# Tactical Freedom · 2026-12-13 13:29 CST

[PR #483](https://github.com/LeviJohnsonNC/nightcitytales/pull/483) targets main from codex/tactical-freedom. LeviJohnsonNC/nightcitytales in /workspace/nightcitytales. Fetched and verified origin/main 14d8a29f with [#482](https://github.com/LeviJohnsonNC/nightcitytales/pull/482) merged. User deferred its extra [published checks](play-your-way.md#published-playtest-after-review). Leave attachments/ untracked. User reviews, merges and publishes.

## Scope and revisions

- da5ba5fa split a single Move across confirmed stops before, between and after attacks or an Action. src/engine/{legality,combatPreview,capability,ledger}, src/features/{play,gm}, e2e, associated tests and supabase/{migrations,replay}. One grid cost goes to the turn, actual rounded distance to the Journal. Board and typed requests share the allowance. Return previews the previous stop if still reachable, including after a refresh.
- 59a40031 is the implementation checked and pushed. It focuses the board for keyboard confirmation, shows the return cost and remaining squares, warns before automatic handover, and shares the free exit rule in src/features/play/combatTurn.ts with combatOps. It also updates APPLIED.md and the GM prompt version. The documentation follow-up on this branch changes README, ROADMAP, this handoff and docs/{combat-direction,tactical-freedom}. No held actions or direct combat from Life.
- **Apply [20261213010000_split_movement.sql](../supabase/migrations/20261213010000_split_movement.sql) before publishing.** It replaces record_combat_move(jsonb) in place and accepts the prior single-stop client. No hosted changes made.

## Evidence

- New regression tests reproduced the old refusal. Eleven old turn tests treated short moves as exhausted and now use the actual full cost. An initial full run caught two failures for the missing migration ledger entry. All five schema checks passed after adding it. On 59a40031 all 5,439 tests in 413 files, typecheck, formatting and production build passed. Lint passed with 10 existing warnings.
- Fresh disposable Postgres passed the baseline, all 38 subsequent migrations and supabase/replay/combat-move.test.sql. Includes failure on the second receipt, retry, competing saves, counter reset, excess cost, late replay and new-round reset.
- All 16 focused Playwright checks passed on 59a40031 with system Chromium on desktop and emulated phone. The cases in e2e/{combat-presentation,manifest-routes}.spec.ts cover return/cancel, amber stops, view changes and pickup and exit routes. Temporary services stopped.
- [Browser and database proof](tactical-freedom.md#local-proof) used the shipping controls and a disposable campaign. On 59a40031 the stale tab returned 409. A dropped 200 on Return triggered the same-ID automatic retry. Verified 3 Move receipts for 3 confirmed stops, 1 Reload, no duplicate spend, 1 handover and refreshed round 2. The first scripts assumed a desktop Confirm button with the readout closed, then a manual retry. Verified Enter and automatic recovery instead.
- GM 2.28.0 describes the remaining allowance. The local provider check returned “No eval key” and this Cloud instance had no secret binding. Stopped the unconfigured narrator run (exit 143). Typed tests use controlled proposals. Rerun `REPEAT=3 bun run eval evals/narrator.eval.ts` with the provider configured.

## Next action

Review the [PR checks](https://github.com/LeviJohnsonNC/nightcitytales/pull/483/checks). After user merge, migration and publication, run the [hosted playtest](tactical-freedom.md#published-playtest). Physical phones, independent human readability, live interpretation and whether repeated trips out of cover dominate remain open. Let that feedback guide held actions.
