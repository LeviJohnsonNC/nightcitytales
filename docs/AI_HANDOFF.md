# The Living Game Master · production deployment · 2026-12-14 19:12 UTC

## Latest deployment

- Applied `20261214030000_living_game_master.sql` unchanged on `/dev-server`,
  `main` at `e8db3c51` (merged #490), as Drizzle `0036_living_game_master`.
- Live `record_scene_interaction(jsonb)` body matches the source exactly:
  MD5 `66e5098b1bf78df75eb38962f28a9781`. Deployment copy is byte-identical.
- All five endpoint assertions and both tactic-marker assertions in
  `verify-combat-deployment.sql` pass through an equivalent read-only SELECT,
  not the file's DO wrapper. All five keep invoker security, public search path,
  authenticated execution and no anonymous execution.
- 342 focused tests in 11 files passed (exit 0; session log
  `/tmp/living-game-master-tests.log`). Fresh-database replay was not rerun:
  no disposable connection configured. Signed-in API exposure and hosted
  gameplay remain untested in this deployment session.
- `supabase/migrations/APPLIED.md` remains unchanged: the migration-history
  directory is edit-protected. This handoff records the applied state instead.
- Next: publish client and server functions together, then the first signed-in
  confirmation and independent hosted checklist below.
- Fresh-chat prompt: “Read the latest deployment in docs/AI_HANDOFF.md and
  verify the hosted Living Game Master checklist after publishing.”

## Implementation handoff · 2026-12-14 18:49 UTC

LeviJohnsonNC/nightcitytales · /workspace/nightcitytales · [PR #490](https://github.com/LeviJohnsonNC/nightcitytales/pull/490)
`codex/living-game-master` from verified origin/main d8006e4f after #489.
Implementation 36dc2f8e, final regression revision 0e409f02 and guide 4e62d7ec
pushed for review into main. This handoff follows those commits. Check the
latest PR and CI before resuming. No hosted changes or merge by the coding
agent. Preserve the user's untracked attachments.

## Start here

- [Published #489](think-like-a-gm-ii.md#published-results) passed deployment
  retest after Drizzle 0035. The ledger now records it. None of six original
  ideas had a useful first response. Those ideas are regressions now.
- **Before publishing #490**, review the verified deployment above.
  [20261214030000_living_game_master.sql](../supabase/migrations/20261214030000_living_game_master.sql)
  is applied after 0035 and the deployment assertions pass. Publish client
  and server functions together; signed-in hosted verification remains open.
- Send the tester [only the independent brief](living-game-master-blind.md)
  first. Save the six new ideas and first responses before showing any
  examples. Then use the [hosted checklist](living-game-master.md#hosted-playtest).
  Check the first signed-in save before widening to settlement and Last Call.
  Carry forward the first hostile chime crossing from #489. Independent
  human impressions and real phones remain separate from agent emulation.

## What changed

- src/engine/officePurpose, officeIdeas, dispatch*, protectionIntent,
  src/features/gm and play. A conversation can correct the listener, exit,
  method or purpose in Quiet Inquiry's Dispatch office. Explicit sequences
  stay separate decisions. Pin a draft and use Find a spot to reach a
  listener. A preview alone never spends a turn.
- src/data/rules/dispatch.json, dispatchTurns, heldAction, battlefieldResult
  and combatBoard. Alibis, suspicion, false leads and public sign-out change
  attention, actions, witnesses, custody and the closing account. A real door
  operation and Read can address two more goals. Life escalation remains future.
- supabase/migrations and replay extend the existing versioned
  record_scene_interaction. Rejected writes, retry, selective memory and
  competing custody covered in SQL. Added e2e, evals, tests and screenshots.

## Local checks and limits

- Typecheck, lint (10 existing warnings), changed-code Prettier and 5,631
  tests in 420 files passed on 0e409f02. Production build passed on the same
  runtime code with a chunk-size warning. Fixed the general odds fixture to
  assert missing listener and partner refusals before legal rolls.
- PostgreSQL 16 clean replay passed baseline + 42 migrations, deployment
  verification, 25 SQL scripts and both generated interior suites. The
  release check correctly rejected the previous body inside a rolled-back test.
- Chromium desktop and emulated phone passed 38/38 combat cases during
  development and 12/12 acting cases after the last gameplay edits. Reviewed
  desktop, portrait and landscape. [Local evidence](living-game-master.md#local-evidence)
  includes a staged disposable Fixer through PostgREST, a dropped alibi
  response, one saved roll per play, both signature outcomes and a charge
  of six Luck on a success. Hosted music returned 404 locally. No full
  Job settlement or physical phone claimed for this build.
- All 26 provider prompts reached the interpretation path offline. No
  OPENAI_API_KEY locally. The live eval stopped before requests. Rerun
  `REPEAT=3 bun run eval evals/dispatch.eval.ts` in a configured environment.
