# Your Choices Matter · 2026-12-13 09:55 CST

[Draft PR #481](https://github.com/LeviJohnsonNC/nightcitytales/pull/481) · [verification and hosted checklist](your-choices-matter.md) · [published #480 findings](combat-trust.md#published-results).

## Current work

- LeviJohnsonNC/nightcitytales at `/workspace/nightcitytales`. Task branch `codex/your-choices-matter` from verified `origin/main` `5dbd4c98` (#480 merged and published). User reviews, merges and publishes. No database deployment. Leave the user’s untracked `attachments/` alone.
- The branch includes planning `5fbf4b55`, controls and interpretation `1a911ad6`, attribution and refresh `906388a1` and final gameplay `8ba47741`. The closing commit updates docs and replaces one locally understood prompt in the provider evaluation. Check the latest PR head and CI on resume.
- `src/engine`, `src/features/{campaign,gm,play}`, `src/lib/backend`, the authenticated play route and the Life and opening reads now preserve movement choice, the intended creative action, personal vs scene activity and the timing of a confirmed save. See the regression cases under `e2e` and `src`. README, ROADMAP, combat-direction and combat-trust point to the evidence.
- The [club example](combat-direction.md#from-life-to-the-same-room) is a future design test. Preserve the bouncer, bartender, Muses, Danger’s unresolved choice and the room’s knowledge when a Life scene eventually becomes tactical. No Life combat entry or split movement in this PR.

## Local evidence through 8ba47741

- Typecheck, 5,387 tests across 412 files, code lint (10 existing warnings) and production build passed. All 28 targeted Chromium cases passed across runs after correcting one test expectation. Scenic and Diagram, desktop and emulated touch, shared amber stop, Dispatch revisions, saved crew replies and timing. All 30 supplied ideas and eleven extra cases passed locally.
- Disposable Pier Nine tests used local Postgres and PostgREST, test auth and scripted narration. Opponents were marked withdrawn to reach Walk out. Separate exits, 500 to 1,500 eb, one 40 IP award and no invented personal attacks survived refresh. Lost responses after the signal and closing save recovered once each. Final fresh signal and End turn each issued 23 distinct GETs. Local test services stopped.
- The 17 evaluation inputs in `evals/dispatch.eval.ts` all reached fallback in a routing check. The live evaluation stopped with no provider key. There is no model score.

## Next action

Review #481, then after merge and publication run the [hosted checklist](your-choices-matter.md#after-publishing) on disposable saves. Collect end-to-end timing, a natural Walk out if available, real phone coverage, independent first ideas and ratings, and a configured provider evaluation. Keep simulated failures in disposable local environments. Reassess Tactical Freedom after the hosted checks.
