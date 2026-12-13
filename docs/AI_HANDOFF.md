# Tactical Freedom · 2026-12-13 13:24 CST

LeviJohnsonNC/nightcitytales at /workspace/nightcitytales on codex/tactical-freedom. Fetched and verified origin/main 14d8a29f including merged [#482](https://github.com/LeviJohnsonNC/nightcitytales/pull/482). See [Play Your Way](play-your-way.md) for that work. User deferred its extra playtest. Leave attachments/ untracked. User reviews, merges and publishes.

## In progress

One Move pool across stops before, between and after Actions. Local edits in src/engine/{legality,combatPreview,capability,ledger}, src/features/play/{combatFlow,playTurnOps,capabilityModel}, src/features/gm/gmSystemPrompt and focused tests. Exact path cost goes to the budget, travelled distance to the Journal. No additional Life entry or held actions here.

New engine tests reproduced the spent-Move problem. Engine tests passed after the change. The initial turn-flow run exposed stale fixtures treating 1 m as exhausted. With actual full spends and new multiple-stop scenarios the focused combatMovement and combatTurnFlow rerun passed 115 tests. The client shows remaining squares, a preview meter and a Return shortcut that checks current terrain and occupants. The local typecheck passed before the final tests. Added coverage in e2e/{fixtures/combatShift.tsx,combat-presentation.spec.ts} and the ledger, movement and turn suites.

The new supabase/migrations/20261213010000_split_movement.sql replaces record_combat_move. The baseline and all 38 later migrations applied to a fresh disposable database. supabase/replay/combat-move.test.sql passed including receipt failure, retry, stale version, overdraw, protected Action, reset and legacy requests. Implementation da5ba5fa pushed in [draft #483](https://github.com/LeviJohnsonNC/nightcitytales/pull/483). No hosted changes. A first full run passed 5,435 cases and caught the missing APPLIED.md entry twice. All five schema checks passed after adding it. Typecheck and lint passed with 10 pre-existing warnings.

Local review fixes change the Return shortcut to focus the board for keyboard confirmation, hide unavailable follow-up attacks, flag automatic handover before moving and share the exit check with combatOps in combatTurn.ts. GM prompt version bumped. A desktop test incorrectly assumed a visible Confirm button with the readout closed. The keyboard correction and phone tap passed. Disposable Postgres/PostgREST in local Chromium passed one square, refresh, Action, refresh, cancel, confirmed return with a dropped 200 and same-ID automatic retry, refresh, final four squares, one handover and fresh six squares on round two. No credentials configured for live GM eval on this instance.

## Next action

Finish warning and exit checks, repeat affected checks on the updated tree, update docs and PR evidence, then mark ready. New SQL must precede publishing the client.
