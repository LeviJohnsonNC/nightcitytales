# Play Your Way · 2026-12-13 12:51 CST

[PR #482](https://github.com/LeviJohnsonNC/nightcitytales/pull/482) for review. LeviJohnsonNC/nightcitytales at /workspace/nightcitytales, branch codex/play-your-way, verified merged #481 at origin/main 718c29fb. User reviews, merges and publishes. Leave attachments/ untracked.

Read the [#481 findings](your-choices-matter.md#published-results) and [Play Your Way](play-your-way.md). No split movement or direct Life entry yet. No migration.

## Changes

- 45df0992 in src/features/play and e2e/combat-presentation.spec.ts protects movement cancellation, reselects after changing views, frees space during previews and keeps the Aftermath tally reachable.
- 4f5049f5 in src/engine, src/features/{gm,play,scenes,campaign} and e2e/combat-acting.spec.ts groups matching pretexts or warning gestures within one decision, records explicit evidence for unseen handoffs, credits diversions and emits one presentation duration at control return.
- 98207b21 narrowed the compact CSS. 50ffb038 updated README, ROADMAP and docs.
- f9621123 in `src/engine/dispatchIntent.ts`, `src/features/gm/dispatchIdea.ts` and their tests separates physical escorts and follow-up movement from conversation. It clarifies delayed departures and keeps a warning or remote alarm from silently selecting an intercom page. 65960b1f clarifies the clerk's role in the same prompt. Only docs/AI_HANDOFF.md and docs/play-your-way.md change after that implementation.

## Verification

- Typecheck, lint (10 warnings in unchanged files), 5,421 tests in 413 files and GitHub CI including migration replay passed on 4f5049f5. Production build passed on 98207b21. The initial browser pass was 29/30. The CSS also hid a static Warehouse hint. Narrowing it to old feedback passed all three affected phone checks. All 30 distinct desktop and emulated touch checks passed across runs.
- [Local evidence](play-your-way.md#local-evidence) covers actual Postgres/PostgREST saves, the 11 m Pier Nine route, zero writes on two cancellations, refresh, Instant and a separate 844 × 390 tally. Temporary services stopped. The original 30 ideas, two reported misses and twelve new authored examples passed locally. These are regression cases, not independent player scores.
- Resumed at verified PR head `50ffb038` with green CI. Cloud reports OPENAI_API_KEY ready for api.openai.com and the host allowed. An authenticated models request returned 200 and listed the default GM model. See the [live evaluation](play-your-way.md#live-dispatch-evaluation) for results on unchanged inputs.
- `REPEAT=3 bun run eval evals/dispatch.eval.ts` on `gpt-5.6-sol` went from 47/51 to 49/51 to 51/51 matching attempts. The final run at `65960b1f` passed all 17 cases three times, exit 0. This measures normalized proposals on authored examples.
- Seven new cases reproduced failures before the fixes. At f9621123 all 255 focused tests, 5,431 unit tests in 413 files, typecheck, lint (10 existing warnings) and build passed. The final prompt at 65960b1f passed 21 GM Dispatch tests, formatting and production build.
- Six targeted Chromium checks passed across desktop and emulated touch. System Chromium replaced the missing Playwright binary. The desktop cancellation case exceeded 60 seconds under concurrent load after cancellation. In isolation with a longer timeout it finished in 37 seconds, including the final intentional confirmation.

## Next action

The review fixes and evidence are on the existing PR branch. Check the [latest CI results](https://github.com/LeviJohnsonNC/nightcitytales/pull/482/checks) and review #482. After user merge and publication run the [hosted playtest](play-your-way.md#published-playtest-after-review) on disposable saves, including fresh independent ideas, physical phones, multi-save timing and the shared marker if available. Reassess Tactical Freedom after the results.
