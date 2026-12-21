# Campaign milestone 1 · One night at Xanadu · 21 December 2026 · 03:45 UTC

- claude/xanadu-one-night from verified main 1c749f66. Source ID
  f69d0b40dab7d411. [Spoiler-free page](xanadu-one-night.md) with the start,
  switch, publication order and limits. Reviewer packet has SPOILERS.
- Built: visible prices and plain purchases, challenges and attacks, one
  authored pressure, commit_evening_fight, a way out of Life fights, and an
  evening that remembers the ending. Pilot only. Ordinary evenings unchanged.
- 21 Dec 05:25 UTC: 20261221010000_evening_fight.sql APPLIED to the hosted
  database, unchanged, as Drizzle 0039 (byte-identical). Live
  commit_evening_fight body MD5 07b25993…, invoker, search_path=public,
  returns uuid, service role only; anonymous call returns 401. Both scene
  functions it calls exist. Counts unchanged: 124 campaigns, 124 vitals,
  4,288 events, 4 evenings, 106 encounters. Not run against the hosted
  database: evening-fight.test.sql, any signed-in fight. Not yet published.
- Checked: 6,274 tests, types, lint, build, fresh replay and SQL regression,
  signed-in local browser play of all routes. Model replies were SCRIPTED and
  sign-in used a local stand-in. No provider call, no hosted access.
- Not done: any live GM run. evals/evening/oneNight.eval.ts is ready at a
  proposed ceiling of 30 calls. Owner has to agree it first.
- Raw evidence is in the owner's private package, not the repository.
- STOP HERE. Do not start milestone 2 until the owner has played and answered.
  Record the feedback in their words in this file first.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/xanadu-one-night.md. Here is
  my play feedback on milestone 1."

# Campaign GM roadmap · 21 December 2026 · 02:32 UTC

- Docs branch `docs/gm-campaign-roadmap` from verified main `4fcbbef8`.
  [Claude's assignment and milestone checks](gm-campaign-roadmap.md) are
  indexed in ROADMAP.md. Documentation only. Gameplay baseline is #510.
- Claude implements milestone 1 from current main. Owner plays every
  milestone and controls merge/publication. Codex evaluates the final build.
  OpenAI playtesting approved in principle, amount unspecified.
- Fresh prompt: "Read docs/gm-campaign-roadmap.md and docs/AI_HANDOFF.md.
  Deliver milestone 1 as a playable PR and give me the spoiler-free start."

# M5E · Publication preparation · 21 December 2026 · 02:25 UTC

- /dev-server · main, on top of 5f0eace2 (#510 merged). Not yet published.
- Hosted database: original evenings verified (campaign_evenings with RLS,
  read_evening 1f8796ae…, old writer 01bba42f…). Recovery was absent and is
  now applied as Drizzle 0038. The migration tool refuses BEGIN/COMMIT, so
  the statements between them ran unchanged inside the tool's transaction;
  0038 equals the source minus those two lines.
- Verified live: recover_evening 1323c65e…, public commit_evening
  b53fe4ba…, old writer moved to evening_internal with the same body. All
  invoker, search_path=public, service role only. evening_internal.retries
  has RLS, no policies, no anon/authenticated access. The API exposes only
  public and graphql_public (PGRST106 for evening_internal); anonymous
  calls to both writers return 401. Counts unchanged: 124 campaigns,
  124 vitals, 4,288 events, 4 evenings, 123 characters.
- 131 focused tests passed (/tmp/m5e-tests.log). Production build exit 0,
  source ID 81514e83b7f3ae54 on both halves, VITE_LIFE_EVENINGS=1 on both,
  V2 unset, EVENING_PREVIEW_USER_ID named only in the server bundle, no
  private key in client scripts.
- 02:35 UTC: owner chose everyone. previewAccess reads "_" as every
  signed-in player (ownership checks unchanged, one test added) and the
  runtime secret EVENING_PREVIEW_USER_ID is set to "_". Remove it to withdraw.
  CHECK THIS. The code accepts only `*`. The formatter turns a bare asterisk
  into an underscore, so this line may be misprinted. A real "_" shows nobody
  the switch.
- Not done: fresh-database replay (no disposable connection), hosted
  playtest, APPLIED.md (directory is edit-protected).
- Next: publish, then steps 3 and 4 of
  [evening-preview.md](evening-preview.md).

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
