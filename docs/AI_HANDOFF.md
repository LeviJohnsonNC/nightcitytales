# Illustrated Life outdoor artwork · 23 December 2026

- Goal: keep the illustration on the player’s position when they look outside, and show outdoor locations in the light that belongs there.
- Branch `codex/life-outdoor-art` from GitHub main `f25313a9` after #544. Commit subject: “Match Life outdoor art to location and time of day.”
- Location continuity and art selection share a conservative outdoor-position reader. The resolver supports day and night variants of named areas and reusable illustrations of confirmed outdoor ground.
- Reviewed all 21 new paintings in pairs. Daylight views carry visible Night City infrastructure, and the night views preserve the corresponding locations. [Selection and artwork references](life-screen/outdoor-art.md).
- Verified 6,837 tests, typecheck, lint, a production build, and 42 responsive image files in that build. Both the outdoor artwork and standard Life browser fixtures passed on desktop and mobile with scripted replies.
- Next: review the pull request and try the updated outdoor art with a live GM after merge.

# Illustrated Life room continuity · 23 December 2026

- Goal: keep the last confirmed room through ordinary Life dialogue, and return to the room when the player looks around.
- Branch `codex/life-room-continuity` from GitHub main `42c286a3`. The implementation is in the branch commit `Keep Life room art through dialogue`.
- Room selection now follows confirmed whereabouts across saved turns. The Life writer carries the room in presentation metadata. Speaker portraits belong to the current exchange.
- Verified 6,832 tests, typecheck, lint and a production build. The scripted Club Atlantis desktop and mobile fixture passed through entry, dialogue, observation, refresh and departure. Hosted play depends on the merge.

# The same GM on Jobs, one kind first · 23 December 2026

- claude/quirky-thompson-6irlym from main 0349976. The owner chose this together with people who
  remember, which is merged as #533.
- Built: [one kind of job played in Life](one-gm.md), from the offer to the payout: get something
  out of a place and bring it back. Prompt one-3.7.0. No migration, no paid call.
- Checked: the suite, types, lint, build; every kind of ground fought on in phase `job` through a
  real Postgres; one whole job in a local browser at desktop and phone, with SCRIPTED replies and
  an in-memory save. In that run the fight was ended by hand and the I.P. tally was skipped.
- NOT checked: a live GM running a job, or a signed-in hosted game. What to watch is in one-gm.md,
  "Not yet".
- Next: the owner plays one. Then the other kinds of job, one at a time.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/one-gm.md. Here is my feedback on the job."

# People who remember · 23 December 2026

- claude/quirky-thompson-6irlym from main b91a48f. The owner chose this and the same GM on Jobs:
  "can we do both 1 and 2? I'm fine with multiple PRs."
- Built: [promises, debts, favours and slights last](one-gm.md), strangers become contacts, one
  person a day is in touch about what was said. Prompt one-3.6.0. No migration, no paid call.
- Checked: the suite, types, lint, build; a promise, a loan and a new contact over three days in
  a local browser at desktop and phone, with SCRIPTED replies and an in-memory save.
- NOT checked: a live GM recording or settling a promise, or a signed-in hosted game.
- Next: the owner plays it.

# Step 4, outdoors · 23 December 2026

- claude/quirky-thompson-6irlym-outdoors from main 18cc67f. Asked for by the owner while away.
- Built: seven kinds of [open ground](place-looks.md), the 42 named places with no roof on them,
  fourteen more pieces of cover, and looks for the last six named places. Prompt one-3.5.0 (only
  its closed lists grew). No migration, no paid call.
- Checked: the suite, types, lint and build; the smallest and fullest fight on every ground through
  a real Postgres; every ground and the named places by eye; browser specs, SCRIPTED replies only.
- NOT checked: a live GM choosing one of the new grounds, or a signed-in hosted game.
- `combat-acting.spec.ts` fails 5 of 12, and fails the same 5 on main: typed plans, paused.
- Next: the owner plays an alley, a roof and a park. Then ROADMAP "Now", item 8.

# People, and fixes from the owner's playtest · 23 December 2026

- Merged as #531: [everybody drawn as they were written](people.md), faces in the turn order,
  people beside what they were using, furnished rooms in the cut-down building, a closer picture
  outside. Prompt one-3.4.0. NOT checked with a live GM. Later: the player's own likeness.

# Where a fight is, steps 1 to 3 of 5 · 22 December 2026

- Merged: #527 [own look](place-looks.md) for the 44 bars, clubs and restaurants, #528 alleys and
  streets, #529 everywhere else indoors, #530 [rooms the GM makes up](one-gm.md). The five
  steps are ROADMAP "Now", item 7. Checked with scripted replies only.
- Not yet seen: a live GM making a room up. The risk to watch is it going too far: rooms nobody
  asked for, or grander than a flat ("THE CITY AROUND THEM" in `gm/prompt.ts`).
- Waiting on: a bear painted for this angle (prompt in art-style.md).

# From Life to a fight and back · 22 December 2026

- Merged as #522 to #526: fights start anywhere in Life and hand back to the GM, bystanders act,
  what a fight did lasts, evening mode is gone. [How](one-gm.md), "When it turns violent".
- Agreed limits: improvised things are not on the map, figures are stock characters, one floor.
- The owner has played two of them and was impressed. Whether the losses in life-fight.json feel
  fair is still open.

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

- Merged as #520. [How it works](one-gm.md). The numbers in life-gm.json are guesses. Seen, not
  fixed: "head home and sleep" slept in one live run and only travelled in the other.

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
