# Three GMs, compared blind · 21 December 2026

- claude/quirky-thompson-6irlym from main 318db9a. Owner approved up to $5.
  Decided: one GM for all of Life, no separate evening mode, typed plans in
  fights paused. Personal details may be invented; jobs, money, items and major
  secrets stay with the game.
- Built, evals only: `evals/oneGm`. Evenings, ordinary Life and a rough single
  GM play the same three nights. NOT part of the game.
- Run live 21 Dec, $2.37 of $5. The owner is reading it blind. The nine nights
  and the key are in `evals/oneGm/sealed.txt` (gzip, base64). DON'T tell the
  owner which is which before they pick.
- The new GM's first run was thrown out: its instructions held examples from the
  test nights. Fixed, then replayed once.
- Next: the owner's picks. If the single GM doesn't clearly win, stop and
  rethink. Milestone 2 waits.

# Skill checks in evenings · 21 December 2026

- claude/evening-skill-checks from main a4aa729. Owner, after playing #516:
  "I did try to persuade the bartender to give me something for free, and was
  hoping to at least get a chance to use one of my skills to roll on it."
  They approved the plan, and chose: "roll automatically by default, but stop
  for a button when the stakes are high, like money changing hands or a tense
  situation."
- Built: [leaning on somebody](life-evenings.md#leaning-on-somebody).
  Persuade, deceive, bribe, intimidate. No migration. Prompt evening-6.1.0.
- Checked: 6,260 tests, types, lint, build. Signed-in local browser at desktop
  and phone with SCRIPTED replies and real dice: the owner's message, a free
  beer, no second try, a bribe's Roll button through a reload, reload after.
- NOT checked: the live AI choosing these approaches. No paid calls.
- Next: owner plays. Milestone 2 still waits.

# An evening just happens · 21 December 2026

- claude/evening-just-happens from main db5bf57. The owner played milestone 1.
  In their words: "It's asking for confirmation on everything", "I want this to
  just work, no confirmation, just combine everything into one response", "Just
  say it! Don't make me confirm", "this is a roleplaying game, I want flavor, I
  want style, I want interesting prose. This was a terrible response."
- Cause: fourteen separate approvals were written into the evening rules, a turn
  held one line of speech, one bad step refused the whole message, and fixed
  receipts were shown where nobody wrote a scene. The switch didn't change that.
- Built: [how an evening works now](life-evenings.md). Whole message, in order,
  no confirmations, one written scene. The Experimental GM, its secret, signed
  drafts and the old reader's scripts are gone. All three venues. No migration.
  Old saves load.
- Owner approved the tone sample in scene.ts and the three times play may stop.
- Checked: 6,235 tests, types, lint, build, fresh replay and the three evening
  SQL regressions. Signed-in local browser at desktop and phone with SCRIPTED
  replies: the owner's own messages, all three venues, reload, double click,
  resend, stale tab, a failed read, a failed scene, interruption, and a fight
  fought out and returned from. Real saves from the first build load.
- NOT checked: the live GM. No paid call was made, by agreement. How well it
  reads, writes and how fast it answers are for the owner to judge in play. The
  aim is a typical reply under 6 seconds. Two calls for most turns.
- STOP HERE. Milestone 2 waits for the owner's next feedback. Record it first.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/life-evenings.md. Here is my
  feedback on the new evenings."

# Creator on wide screens · 21 December 2026 · 16:35 UTC

- Finished and merged as #513, #514 and #515. Layout only. Handle suggestions,
  weaving the story, saving and Enter Night City were not run in a browser.

# Campaign milestone 1 · One night at Xanadu · 21 December 2026 · 03:45 UTC

- claude/xanadu-one-night from verified main 1c749f66. Source ID
  f69d0b40dab7d411. [Spoiler-free page](xanadu-one-night.md) with the start,
  switch, publication order and limits. Reviewer packet has SPOILERS.
- Built: visible prices and plain purchases, challenges and attacks, one
  authored pressure, commit_evening_fight, a way out of Life fights, and an
  evening that remembers the ending. Merged as #512.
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
- Raw evidence is in the owner's private package, not the repository.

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
- EVENING_PREVIEW_USER_ID is no longer read. Remove the runtime secret.
- Not done: fresh-database replay (no disposable connection), hosted
  playtest, APPLIED.md (directory is edit-protected).

# M5D.4 · Ordinary evening release · 21 December 2026 · 00:10 UTC

- Merged as #509. [Release findings and rollout](evening-candidate.md) hold the
  detail: ordinary evenings, their recovery migration and its checks.
- Experimental b3b9d347 stays disabled (VITE_LIFE_EVENINGS_V2=0). Live stopped
  at 8/72 attempts, no completed goal. Keep expressive mode off, and no
  additional paid validation of ordinary mode.
- Private evidence in /workspace/shared/M5D4 only.
