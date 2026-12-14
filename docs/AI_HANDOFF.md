# Office plays deployed · 2026-12-14 17:36 UTC

Applied `20261214020000_gm_office_plays.sql` unchanged to production as
Drizzle 0035. Checkout `/dev-server`, main `383626b7` with #489 merged.
Live `record_scene_interaction(jsonb)` matches the source body exactly:
MD5 `96170643a3918acfbad4c262029a36c9`, 21,250 bytes. It returns jsonb,
uses invoker security and `search_path=public`; authenticated can execute,
anon cannot. Generated types were refreshed by the migration tool.

## Start here

- [Release order](think-like-a-gm-ii.md#release-order) · the office SQL is
  applied. The five endpoint checks in `verify-combat-deployment.sql` pass,
  evaluated through an equivalent read-only SELECT rather than its DO wrapper.
  Eight focused test files passed: 219 tests, exit 0
  (`/tmp/gm-office-plays-tests.log`). Publish the client and server functions
  together, then follow the [hosted playtest](think-like-a-gm-ii.md#hosted-playtest).
- Fresh-database replay, signed-in API exposure and hosted gameplay were not
  tested in this session. `supabase/migrations/APPLIED.md` remains Pending:
  that directory is edit-protected, so this handoff records deployment.
- For an independent sample give the tester the blind step before examples.
- [Published #488](make-your-own-play.md#published-results) completed 8 Jobs,
  12 rescues and 2 courier escapes. All 10 social attempts with base 5
  were resisted. None of 3 original ideas received a useful response.

## What changed

- src/engine/{creativePlan,officeIdeas,dispatch*,protectionIntent} and
  src/features/{gm,play} preserve actor, receiver and listeners. Follow-up
  replies propose previews. The model cannot execute a plan. A staged report,
  an under-desk transfer to the player and a one-use Staff threshold chime
  use the existing versioned scene transaction and Journal.
- src/data/rules, evidenceObjective, evacuationOpposition, combatFlow,
  crewRoute and combatBoard cover the first crossing, visible route changes,
  abandoned pickups, shorter protective moves and landscape controls.
  Quick pacing, injury copy and IP presentation changed. No odds or payout
  rebalance. src/features/dev and playtestProfiles add Solo, Fixer, Tech
  and Balanced Edgerunner options to both disposable launchers.
- Regression deck, server fixtures, evals/dispatch.eval.ts, e2e/combat-*,
  SQL replay and five screenshots. User attachments were kept out of Git.

## Checks and limits

- Implementation 8378c5be passed GitHub CI including migration replay.
  Typecheck, build, lint (10 existing warnings) and 419 files / 5,592
  tests passed locally. Under concurrent Chromium load one warehouse test
  exceeded five seconds. The complete isolated run passed unchanged.
- Chromium combat specs 36/36 during development, plus 4/4 relevant desktop
  and emulated phone reruns after the final reply changes. PostgreSQL 16
  clean replay passed baseline + 41 migrations, deployment verification,
  25 SQL regressions and both generated interior suites.
- Disposable Chromium with PostgREST. Two of the three original proposals
  got direct previews. The chair got an explicit alternative at a different
  door. Fixer received the original 20 vs 13, staged a report 21 vs 13
  and failed the chime 8 vs 9. Two deliberately lost success responses,
  identical retries, one receipt per action after refresh. The office was
  staged at the climax and the last check at the controls. A successful
  threshold crossing was verified deterministically, not in hosted play.
- Last Call Fixer lost a 10–10 tie, won 34 vs 15 to release a staged
  interception and won 20 vs 15 in a fresh fight. Stepped out and back.
  One saved answer aimed at the original call square survived refresh.
- No local OPENAI_API_KEY. The live evaluation stopped before requests.
  Run `REPEAT=3 bun run eval evals/dispatch.eval.ts evals/protection.eval.ts`
  where configured. Local music asset missing. No audio verdict.

## Next

User review, SQL and publish, then the hosted guide above. Verify ordinary
GM entry, unseen creative ideas, natural chime, a winning intervention,
adaptation, settlement and Quick medians. Independent human and physical
phone evidence remain open. Life-to-combat continuity remains future work.
