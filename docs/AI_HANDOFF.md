# Make Your Own Play · 2026-12-14 06:02 UTC

LeviJohnsonNC/nightcitytales · /workspace/nightcitytales
`codex/make-your-own-play` from verified origin/main `2336a077` (#487 merged).
Implementation `a233aff5` includes the planner at `d2ef28f3`, an extra
occupied-exit regression and the single-publication timing fix.
Review branch only. No merge, publication, schema changes or hosted writes.
Unrelated attachments/ left untracked.

## Goal and changes

[Published #485–487 results](close-contact.md#published-retest) closed the
Shove regression. Creative freedom was the lowest score. The next test is
whether protecting a named person feels like the player's own idea.

- [Design and hosted test](make-your-own-play.md) · [direction](combat-direction.md#make-your-own-play)
  · [roadmap](../ROADMAP.md). All new screenshots are under
  `docs/evidence/make-your-own-play/`.
- `src/engine/intervention.ts`, `protectionIntent.ts`, rule data, ledger and
  jobApproach. A house rule using a full Action and a normal opposed check.
  Win or lose, one attempt per opponent.
- `src/features/play` planner, board, routes, turn response, state and Retry.
  Type a protective idea or choose **Try something → Protect someone**.
  Preview an ordinary Move, then choose whether to roll at the new stop.
  No invented orders, automatic exits or erased guard memories.
- `src/features/gm/protectionIdea*` optional roster-only suggestion with
  original text. The engine and explicit player review determine the choice.
  `evals/protection.eval.ts`, engine, controller and e2e regression coverage.
- Existing versioned scene save stores the Action, guard and one skill_check
  receipt in the same transaction. No additional migration. Deploy application
  and server functions together on a database current through #487.

## Verification

- On `d2ef28f3`, 418 suites / 5,535 tests passed. 42/44 Chromium checks
  passed in a parallel desktop and phone run. Both failures concerned Instant
  timings. See [evidence and timings](make-your-own-play.md#local-evidence).
- On `a233aff5`, 89 focused tests including the added regressions passed,
  plus 4/4 isolated Instant runs with the original 300 ms budget. Typecheck
  and production build passed. Lint passed with ten existing warnings, then
  the changed timing files and regression tests also passed lint.
- PostgreSQL 16 baseline and 40 migrations, deployment contract, 25 SQL scripts
  and both generated interior harnesses passed on a fresh disposable database.
- Local Chromium with PostgREST. Normal dice in the garage and a staged
  office both resisted. Verified interrupted submission, a lost success,
  same-command Retry, rollback at Journal insertion, competing tab and
  refresh. A seeded garage success released Reception on the guard's turn.
  Ren, Kit and Val got out in rounds 4, 7 and 8. With no player attacks, the
  runner exited, reported once and refreshed. 500 → 1,500 eb. One protective
  receipt, ending and settlement. The nine other attacks included three on cover.
  The music asset was unavailable locally. No audio verdict.
- No eval key in this environment. Six live classifier cases could not run.
  Run `REPEAT=3 bun run eval evals/protection.eval.ts` where configured.
  Offline parser and mocked fallback tests passed.

## Next

User review and publication, then the [combined hosted playtest](make-your-own-play.md#hosted-playtest).
Test the ordinary GM entry, witnessed handoff, competing routes, watch
controls, grip warning and settlement. Physical phone and independent players
remain pending. Keep the future Life-to-combat transition on the roadmap.
