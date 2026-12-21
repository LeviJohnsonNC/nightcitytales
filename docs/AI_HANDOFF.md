# M5E · Personal campaign preview · 21 December 2026 · 01:58 UTC

- /workspace/m5e, codex/m5e-personal-preview from origin/main 51469d72
  after merged #509. Implementation 905eb226, source ID 81514e83b7f3ae54.
  [Personal preview, evaluation and rollout](evening-preview.md). Check
  GitHub for the review branch and CI. Owner handles merge and publication.
- src/features/life/evening, engine/evening*, venues and .env.example.
  Set EVENING_PREVIEW_USER_ID on the server for one Auth account. Replaces
  global V2. Opt in per campaign and browser. Private replies, spoken
  purchases, anonymous observation and narrow reports. No wider GM change.
- Types, changed-source lint, 6,224 tests including 108 evening tests,
  both builds, fresh local DB and ten authenticated local scripted browser
  campaigns passed. Six live synthetic examples completed in 10 of 24
  permitted attempts. Frozen known cases and variations, no generalization
  claim. All six also passed captured-response browser replay and fallback.
  Evidence private in /workspace/shared/M5E. No hosted writes.
- Hosted check before edits found 0379646f4e3196e1 and original evenings,
  missing 20261220010000_evening_recovery.sql. Apply unchanged once BEFORE
  publishing either side. No new M5E migration. Verify both IDs and switch
  after publication, then play one real evening. No extra paid study pending.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/evening-preview.md.
  Check the M5E PR and verify the published preview and recovery migration."

# M5D.4 · Ordinary evening release · 21 December 2026 · 00:10 UTC

- /workspace/m5d4 on codex/m5d-world-responds from verified draft #509
  0bf4ff63, main d39a677e. Research 96677a8f preserved separately.
  Release implementation ae6a53aa, browser/server ID d5bb519d67a17778.
  [Release findings and rollout](evening-candidate.md). User owns merge,
  hosted migration and publication. No deployment or hosted save changes.
- f26dc576 forward migration 20261220010000_evening_recovery.sql, client,
  writer, generated types and CI. Apply once after original evenings and
  BEFORE publishing either app half. Recovery markers survive abandoned
  attempts. Local fresh and seeded upgrade, 28 SQL checks, extra repair
  and six concurrency checks passed on PG17. CI uses PG16.
- Experimental b3b9d347 stays disabled (VITE_LIFE_EVENINGS_V2=0). Live
  stopped at 8/72 attempts including one DNS failure. Three returns, no
  completed goal. No resampling, tuning or spend from the unused budget.
  Keep expressive mode off. No additional paid validation of ordinary mode.
- ae6a53aa restored ordinary shared-audience review and literal text,
  blocked effects after an obstructed observation. Types, scoped lint,
  6,216 tests, both production builds, 44 controls and 162 archive rows
  checked. 10/10 authenticated local visits passed using scripted
  models (five ordinary, five experimental). Private evidence in /workspace/shared/M5D4 only.
- Next verify remote and CI, then after owner rollout check both IDs,
  ordinary article mode and one cancelled and one paid order after reload.
  Fresh prompt: "Read docs/AI_HANDOFF.md and docs/evening-candidate.md.
  Verify #509 and check the ordinary evening rollout before play."

# M5D · 19 December 2026 · 22:24 UTC

- /workspace/phase-m5, codex/m5d-world-responds from verified d39a677e
  (#508 merged). Implementation f5a04173, evaluation runner de9710dd.
  Expected build ebda35468687ba3f. Draft for review, hold merge and release.
- src/engine/evening*.ts, src/features/life/evening, evals/evening,
  ROADMAP and [findings](evening-activities.md). Local activity narration,
  limited retrospective clarification, closing remarks and audience checks.
  No new places, migrations, published builds or setting changes.
- Gate 1 offline passed. 6,200 tests including 84 focused, 12 separate
  tactical, lint on touched TypeScript, types, two builds and bundle checks.
  44 control turns and 162 archive observations matched #508 commitment.
  Fresh SQL replay and 28 Chromium checks against three authenticated
  disposable campaigns passed using simulated models. No hosted access.
- Gate 2 failed. 162/240 paid attempts, 108 verified observations. Unfamiliar
  goals 5/24 on both revisions. Planted repairs 7/12. Do not spend the
  balance. Raw traces, masked grades and evidence remain private under
  /workspace/shared/M5D on this machine only. M5D-private.zip includes
  the review, without the database or screenshots. Keep originals frozen.
- Gate 3 deferred. User owns merge and deployment. Seek approval before
  new implementation, evaluations or integration.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/evening-activities.md.
  Review M5D and propose an offline correction for failed prerequisites,
  contradictory observations and recovery before coding."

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
