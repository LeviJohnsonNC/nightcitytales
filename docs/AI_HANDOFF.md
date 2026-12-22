# From Life to a fight and back · started 22 December 2026

- claude/quirky-thompson-6irlym from main 801fe63 (one GM everywhere, merged as #521).
  The owner approved this plan ("Plan is great") and asked for as much of it as possible
  overnight, in several PRs, with NO paid AI calls unless nothing free can settle it.
- The plan: 1. every place gets a fixed layout and the GM knows it. 2. a fight can start
  anywhere in Life, with the people who were there, where they were; you can leave by a
  door; the GM picks up from what happened; then evening mode is deleted. 3. bystanders
  act like people. 4. deaths, grudges, police and damage last. 5. missing maps.
- Agreed limits: improvised things are not on the map, figures are stock characters, one
  floor. Losing a Life fight usually costs something; death is still possible.
- Built, steps 1 and 5: seven ordinary floor plans, a ground for all 203 places, and the
  rooms of 57 of them in the GM's briefing. See AGENTS.md, "Every place has one inside".
- Built, step 2 (claude/life-fights-and-back, contains the first PR): fights start anywhere
  in Life and hand back to the GM. [How](one-gm.md), "When it turns violent". No migration.
- Built, step 3 (claude/bystanders-act, contains both): bystanders run, hide or freeze, a
  close friend steps in, portraits in the turn order, strangers folded into one entry.
  Going down ends the fight unless somebody means to kill. Simulated odds in the open at
  6 m: armoured with a pistol wins 84-100%; unarmoured with bare hands loses to two guns
  about two times in three.
- Built, step 4 (claude/fights-leave-marks, contains all three): the dead stay dead and a
  dead fixer, ripperdoc or landlord is replaced; grudges, memories, heat, headlines and
  wreckage last. [How](one-gm.md), "What it leaves behind". No migration.
- Checked: tests, types, lint, build, renders of every plan; club to fight to door to GM, and
  a killing to the next day, in a local browser at desktop and phone, with SCRIPTED replies
  and an in-memory save.
- Also checked: a fight at every place, smallest and fullest, staged, entered, saved and ended
  in a real local Postgres, then another in the same room. CI runs a sample of it.
- NOT checked: a live GM using any of it (prompt one-3.1.0), a signed-in
  game, whether the losses in life-fight.json feel fair. The owner has not yet played #521.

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
