# M5D · 19 December 2026 · 22:17 UTC

- /workspace/phase-m5, codex/m5d-world-responds from verified d39a677e.
  Local implementation f5a04173. [Protocol and findings](evening-activities.md). Independent
  inputs frozen before engine changes. Private evidence /workspace/shared/M5D.
- src/engine/evening*.ts and src/features/life/evening. Local experiences,
  limited retrospective clarification, closing remarks and conversation.
  No new places, migrations, published builds or setting changes.
- 84 focused checks, 12 tactical. Restored consent for offers and kept
  out-of-sight attempts. All 44 control turns and 162 archived outcomes
  match #508 on commitment decisions. Full suite 6,200/6,200, lint and
  typecheck passed. Browser checks repeated for final engine revision.
  No paid requests so far. Cap 240 attempts total. No hosted access.
- Dry run of evals/evening/activities.ts passed all 108 observations.
  Next run the paired comparison and grade masked results before draft PR. User owns review, merge and deployment.

# M5C.1 · Ordinary conversation · 19 December 2026 20:45 UTC

- /workspace/phase-m5 · codex/m5c1-conversation from main 720926f2.
  Implementation 35f46ffd, expected build 0379646f4e3196e1. Draft for review.
  The published 1b13671919915460 reached Club Atlantis. The music question
  received a private refusal. No saved evening or receipt. One start used.
- src/features/life/evening, src/engine/evening.ts, evals/evening and docs.
  Separate talk from offer decisions, allow impressions and uncertainty,
  distinguish confirmation from a private hold. No database or activation change.
- [Findings](evening-offers.md) · 6188 tests, 12 tactical, typecheck and
  scoped lint passed. Chromium used simulated transport. 59/60 attempts.
  Live suite failed two Xanadu histories. Preserve the 10/12 original score.
  Private traces in /tmp/voice51 on the evaluation machine only.
- After review, merge and publication by owner, verify both IDs and repeat
  the smoke question on the existing save. No blind starts until a single
  saved reply survives reload. No new hosted actions or paid runs authorized here.
  Fresh prompt: "Verify the published M5C.1 build and resume the existing
  Club Atlantis smoke test before releasing independent visits."

# Life evenings activated · 19 December 2026 18:55 UTC

- /dev-server · main, on top of 06468488 (#507 merged). Activation was
  authorized by Levi in this session. Not yet published.
- Applied [20261219010000_life_evenings.sql](../supabase/migrations/20261219010000_life_evenings.sql)
  unchanged as Drizzle 0037; deployed copy byte-identical. Live bodies:
  read_evening 1f8796ae…, commit_evening 01bba42f…, both exact matches.
- Verified live: campaign_evenings exists with RLS on. authenticated has
  SELECT only through "read own evenings" (owns_campaign); anon has nothing.
  Both functions are invoker, search_path=public, EXECUTE for service_role
  only (not PUBLIC, anon or authenticated). The restrictive "server writes
  evening receipts" policy and the campaign_evening_turn_once index exist.
  service_role also holds DELETE and TRUNCATE on the table from the
  platform's default grants. The migration grants only SELECT, INSERT, UPDATE.
- Data unchanged by the migration: 120 campaigns, 120 vitals rows, 4239
  events (max seq 9182) before and after; 0 evening rows.
- VITE_LIFE_EVENINGS defaults to 1 in vite.config.ts, because .env is
  platform-generated and ignored by git. An explicit environment value
  wins; 0 and a rebuild withdraws it. A production build showed the value
  in dist/client and dist/server; no service or OpenAI key in the client.
- 98 focused tests passed (/tmp/life-evenings-tests.log). Types regenerated.
- Not done: fresh-database replay and evening.test.sql (no disposable
  PGURL), a signed-in evening in preview or published, physical devices.
  supabase/migrations/APPLIED.md still lists the file as Pending: that
  directory is edit-protected here.
- Next: publish, then play one hosted evening per venue and confirm the
  receipt, time and debit. Fresh-chat prompt: "Verify hosted Life evenings
  after Drizzle 0037 and record results in docs/evening-offers.md."

# M5C · NPCs who follow through · 19 December 2026 17:17 UTC

- [Draft #507](https://github.com/LeviJohnsonNC/nightcitytales/pull/507).
  Recommend merging with VITE_LIFE_EVENINGS off after user review and
  green CI. No merge, activation, hosted migration or publication here.
  Review 20261219010000_life_evenings.sql before any rollout.
- LeviJohnsonNC/nightcitytales · /workspace/phase-m5 · codex/m5-life-evening.
  Verified original head 64d087fd against main 620ee8fe. Implementation
  and frozen protocol 172178a2, corrected prompts 8a7d81f1, final game
  code under test 8c3dc545. Documentation follows in a separate commit.
  All target the same draft. Recheck GitHub head and CI before review.
  Research branch in /workspace/phase-m52 stays separate.
- Start with [M5C results and limits](evening-offers.md). Changes in
  src/engine/evening*, src/data/atlas/evenings.json, src/features/life/evening
  and evals/evening/. Existing approval and save boundaries. Only local
  offers and immediate actions. Older [broader results](evening-gate-one.md)
  stand. No combat integration.
- 95 attempts including one proxy failure. Revised direct requests
  4/4, voluntary help 4/4 on familiar material, one unrelated offer.
  6184 unit tests, 12 separate tactical checks, typecheck, lint, both
  builds, fresh SQL replay and races passed. All three local browser
  journeys passed with live interpretation after a club wording fix.
  Scripted withdrawal and three regression journeys passed too.
  Private evidence /workspace/shared/M5C. Local services stopped.
- Next verify #507 and review the migration. After a separately authorized
  activation verify the actual build, then test unfamiliar social situations
  and restraint. No outstanding authorization for further model calls.
