# Play Your Way · 2026-12-13 12:20 CST

[PR #482](https://github.com/LeviJohnsonNC/nightcitytales/pull/482) for review. LeviJohnsonNC/nightcitytales at /workspace/nightcitytales, branch codex/play-your-way, verified merged #481 at origin/main 718c29fb. User reviews, merges and publishes. Leave attachments/ untracked.

Read the [#481 findings](your-choices-matter.md#published-results) and [Play Your Way](play-your-way.md). No split movement or direct Life entry yet. No migration.

## Changes

- 45df0992 in src/features/play and e2e/combat-presentation.spec.ts protects movement cancellation, reselects after changing views, frees space during previews and keeps the Aftermath tally reachable.
- 4f5049f5 in src/engine, src/features/{gm,play,scenes,campaign} and e2e/combat-acting.spec.ts groups matching pretexts or warning gestures within one decision, records explicit evidence for unseen handoffs, credits diversions and emits one presentation duration at control return.
- 98207b21 is the verified implementation revision. Only compact CSS changed after 4f5049f5. This documentation commit updates README, ROADMAP and docs on the same branch.

## Verification

- Typecheck, lint (10 warnings in unchanged files), 5,421 tests in 413 files and GitHub CI including migration replay passed on 4f5049f5. Production build passed on 98207b21. The initial browser pass was 29/30. The CSS also hid a static Warehouse hint. Narrowing it to old feedback passed all three affected phone checks. All 30 distinct desktop and emulated touch checks passed across runs.
- [Local evidence](play-your-way.md#local-evidence) covers actual Postgres/PostgREST saves, the 11 m Pier Nine route, zero writes on two cancellations, refresh, Instant and a separate 844 × 390 tally. Temporary services stopped. The original 30 ideas, two reported misses and twelve new authored examples passed locally. These are regression cases, not independent player scores.
- All 17 provider cases reached fallback locally. The live command exited 1 at setup with 17 skipped. The owner published an updated Cloud configuration, but the running instance was still on the previous version without OPENAI_API_KEY or api.openai.com access. The host change request did not complete. No live score. Check both settings on an updated instance without printing credentials.

## Next action

Run `REPEAT=3 bun run eval evals/dispatch.eval.ts` on the PR branch with the configured provider. Review #482. After merge and publication run the [hosted playtest](play-your-way.md#published-playtest-after-review) on disposable saves, including fresh independent ideas, physical phones, multi-save timing and the shared marker if available. Reassess Tactical Freedom after the results.
