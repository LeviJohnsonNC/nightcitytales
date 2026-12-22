# One GM everywhere in Life · 22 December 2026

- claude/quirky-thompson-6irlym from main 2e08a55. The owner published and played
  the three places: "I LOVE it. We can make tweaks of course after, but I'm ready
  to commit to this. Didn't trip over anything obvious, and it always went just
  far enough."
- Built: [the same GM for every typed turn in Life](one-gm.md), wherever they stand.
  Trips, sleep, shops, calls, job offers and arriving trouble included. No migration.
- Changed on the way: saying yes out loud takes a job, and only if the player's own
  words say it (PRODUCT.md, "The loop"). The scene before a trip stays on screen
  above the arrival. Trouble walks in once a day.
- Checked: full suite, types, lint, build. Live model through the shipping turn on five
  ordinary practice visits, two of them twice, and `hands`. Only `truth` and `hands` ran
  on the final prompt. Spend is now $4.48 of $5. Local browser
  at desktop and phone with SCRIPTED replies, real dice, an in-memory save.
- NOT checked: a signed-in game on the hosted site, answer speed there, whether it is
  fun, and Xanadu or Woodland Park live on this prompt (one-2.0.0).
- Next: owner plays about fifteen minutes in ordinary places. Then fights the GM can
  start, then delete evening mode. `composeLifeConfrontation` and
  `start_persisted_scene_encounter` look like enough, with no migration.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/one-gm.md. Here is my feedback
  on the GM everywhere."

# One GM in Life, first three places · 22 December 2026

- claude/quirky-thompson-6irlym from main 42fafc2. Owner: "Yes I want to build it
  in". Agreed: the three evening places first, everywhere soon after.
- Built: [how it works, who owns what, what is missing](one-gm.md). No button, no
  mode, no migration. VITE_LIFE_ONE_GM=0 and a rebuild brings evenings back.
  Also fixed: asking for "the Club Atlantis bar" inside Club Atlantis took a cab
  to a shop.
- Checked: 6,290 tests, types, lint, build. Live model on four practice visits
  through the shipping turn, about 4 seconds a reply. Spend is now $3.46 of $5.
  Local browser at desktop and phone with SCRIPTED
  replies, real dice, an in-memory save.
- NOT checked: a signed-in game on the hosted site, answer speed there, and
  whether it is fun. The numbers in life-gm.json are guesses.
- Seen, not fixed: "head home and sleep" is ordinary Life's. It slept in one live
  run and only travelled in the other.
- Next: owner plays about fifteen minutes. Record what they say first. If it
  holds up, everywhere, then delete evening mode.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/one-gm.md. Here is my feedback
  on the new GM."

# Three GMs, compared blind · 21 December 2026

- claude/quirky-thompson-6irlym from main 318db9a. Owner approved up to $5.
  Decided: one GM for all of Life, no separate evening mode, typed plans in
  fights paused. Personal details may be invented; jobs, money, items and major
  secrets stay with the game.
- Built, evals only: `evals/oneGm`. Evenings, ordinary Life and a rough single
  GM play the same three nights. NOT part of the game.
- Owner picked blind: single GM 2 nights, Life 1, evenings 0.
  [Results, lessons and two live Life bugs](../evals/oneGm/RESULTS.md).
- Next, once the owner says go: the single GM in ordinary Life at the three
  evening places, no button, no mode. Then everywhere. Milestone 2 waits.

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
