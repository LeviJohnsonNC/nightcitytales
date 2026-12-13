# Held actions deployed · 2026-12-13 23:34 UTC

- Applied `supabase/migrations/20261213020000_held_actions.sql` unchanged to Lovable Cloud as `drizzle/migrations/0033_held_actions.sql`, after split movement 0032.
- Checkout: `/dev-server`, main, base `d1b8ef47`; local history confirms #484 merged at `a4e125e3`. No unrelated working-tree changes existed. Remote PR state was not queried.
- Live `record_combat_hold` and `resolve_held_attack` bodies match source exactly (MD5 `352ce21d4f18f98e62bb0653401b8354` and `7b4cfcd977d0cae3a2497d88b8852819`). Both return jsonb, use invoker security and `search_path=public`; authenticated execution allowed, anonymous execution denied.
- Generated types refreshed; preview build OK at 23:34:14 UTC. Five focused held-action, turn-flow, evacuation and schema files passed 110/110 tests, exit 0 (`/tmp/held-actions-tests.log`). Source and deployed SQL compare byte-for-byte.
- Changed paths: deployment SQL/journal/snapshot, generated types, this handoff and `docs/enemy-is-watching.md`. This note precedes the deployment commit; platform handles pushing after the turn. No merge or publish performed here.
- Limits: no disposable `PGURL`, so baseline replay and SQL regressions were not rerun here. No hosted gameplay exercised. The protected `supabase/migrations/APPLIED.md` still lists the migration as pending; this handoff records its application.
- Next action / fresh-chat prompt: “Publish The Enemy Is Watching, refresh open tabs, then run `docs/enemy-is-watching.md#published-playtest`, checking reservation, release, watched movement and retry recovery after refresh.” Physical-phone and unfamiliar-player gates remain open.

## Implementation handoff · 2026-12-13 14:39 CST

[PR #484](https://github.com/LeviJohnsonNC/nightcitytales/pull/484) targets main from codex/enemy-is-watching. LeviJohnsonNC/nightcitytales in /workspace/nightcitytales. Verified #483 merged and fetched origin/main 1431d667, including split movement applied as Drizzle 0032. User reviews, merges and publishes. Leave attachments/ untracked. The user deferred extra provider checks for #482.

## Revisions and scope

- [Published Tactical Freedom](tactical-freedom.md#published-results) passed observed gameplay with 18 Move receipts, a stale rejection and zero unintended executions. The tester could not verify the exact published revision or four intermediate POST statuses.
- 1f4ceeaa introduced one held attack against a later opponent and a visible enemy watch. src/engine/{heldAction,ledger,encounter}, src/data/rules/held-actions.json, src/features/{campaign,play}, src/lib/backend/encounters.ts, generated RPC signatures and supabase/{migrations,replay}. Includes Move back, diagonal cost, stale-save messaging and e2e fixtures.
- 4c2a53e6 is the tested implementation revision. It strengthens map contrast, uses engine odds at the first crossing, expires a stale reservation after kit changes and tests rollback of an enemy hit. Both implementation commits are on the PR branch. The accompanying documentation commit updates README, ROADMAP, docs/{combat-direction,tactical-freedom,enemy-is-watching}, screenshots and this handoff.
- [Rules and proof](enemy-is-watching.md). One automatic standard attack, no Luck, triggers on movement only and expires at the round boundary. The player still spends their own Move. Only selected objective defenders can declare a watch. Existing attack rolls, defenses and attribution apply. No GM prompt changes, general reaction system or direct Life escalation.

## Verification

- On 4c2a53e6 all 5,453 tests in 414 files, typecheck, changed-source formatting, production build and lint passed. Lint has 10 existing warnings. Initial type and browser fixture errors were corrected. A manual retry comparison caught a different roll timestamp. Board and typed Move now keep the original submission clock.
- Disposable PostgreSQL 16 passed the baseline and 39 migrations. supabase/replay/combat-move.test.sql passed with both encounter protocols, failed reservations and releases, competing writes, magazine changes and a rejected Move receipt after an enemy hit. Regenerated with postgres-meta v0.95.2 using only the two new signatures due to unrelated schema drift.
- All 28 desktop and phone Chromium checks in e2e/{combat-presentation,manifest-routes}.spec.ts passed at 1f4ceeaa. All four affected tests passed again on 4c2a53e6. Inspected [desktop and emulated phone captures](enemy-is-watching.md).
- On 4c2a53e6 signed-in local browser controls with disposable campaigns passed both [lost-response runs](enemy-is-watching.md#local-proof). The reservation, release and watched Move each retried the identical payload. Verified each outcome after refresh. Enemy crossing used a seeded watch. A separate feature test verified actual lookout turn selection. Test servers and containers stopped.

## Next action

#484 is merged locally and the migration is now applied (deployment evidence above). Publish, refresh open tabs, and run the [published playtest](enemy-is-watching.md#published-playtest). Record natural initiative opportunities, whether the warning changes a decision, and any unintended action. Physical phones, unfamiliar players and longer stationary fights remain open. Use that evidence before taking on close contact.
