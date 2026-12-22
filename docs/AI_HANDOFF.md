# Fight maps that look like the place · 22 December 2026

- claude/quirky-thompson-6irlym from main 72f1476. The owner published and played a fight at
  Air: "I'm impressed!", but the graphics did not match the bar. Offered a five-step plan,
  they chose: "Only Air and Bear's but also do step 1 for the 44 too".
- Built: [own walls, floors, furniture, lamps and light](place-looks.md) for all 44 bars,
  clubs and restaurants, and Air's masks and the bear at Bear's. Paint only. No migration,
  no saved map or rule changed, no paid AI call.
- Checked: all 44 rendered beside their paintings; people, wreckage and a phone width at a
  few; ordinary rooms and the street pixel-identical to main; load time unchanged; a fight
  started from Life carries its place's look (`gmFight.test.ts`); 40 public browser tests.
- NOT checked: a signed-in fight on the hosted site.
- Not chosen yet, so do not start: special objects elsewhere, room shapes, varied bystanders,
  outdoor places, the other interiors.
- Next: the owner looks through the 44 (`/scene-review`, "Bar or club") and plays a fight.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/place-looks.md. Here is my feedback on how
  the places look."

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
- Built, the end of step 2 (claude/evenings-go, contains everything above): evening mode is
  deleted, with its switch, docs, evals and database tests. Three hand-written places live on
  in `engine/venueProfile.ts`. No migration; the unused table is ROADMAP debt 29.
- Also checked: a fight at every place, smallest and fullest, staged, entered, saved and ended
  in a real local Postgres, then another in the same room. CI runs a sample of it.
- NOT checked: a live GM using any of it (prompt one-3.1.0), a signed-in
  game, whether the losses in life-fight.json feel fair. The owner has not yet played #521.
- Next: the owner merges, plays about fifteen minutes and picks a fight. Fix what they hit
  first. Then ROADMAP item 7, or whatever they ask for.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/one-gm.md. Here is my feedback on fights
  in Life."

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
  mode, no migration. Also fixed: asking for "the Club Atlantis bar" inside Club Atlantis took a cab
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

# Creator on wide screens · 21 December 2026 · 16:35 UTC

- Finished and merged as #513, #514 and #515. Layout only. Handle suggestions,
  weaving the story, saving and Enter Night City were not run in a browser.
