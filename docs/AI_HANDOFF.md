# What you buy works · 25 December 2026

- claude/quirky-thompson-6irlym from main f6113fb, after #553 merged. The owner asked what the fights
  did not support, got a list and four steps, and said "Yes please" to the first. Steps 2 to 4 wait.
- Built: [what you own](skirmish.md#what-you-own). Ammunition in tens, nine kinds of grenade, shields,
  a stun gun that spares, a choice of blade, and implants that count in every fight and on the sheet.
  What costs more now does more in a fight: heavy armor, plating under a coat, a Pain Editor, EMP and
  Sleep. The owner wants somebody without gear to feel it. Nothing migrated, no paid call. Ammunition bought before this cannot be topped up.
- Checked: the suite, types, lint, build, simulated fights with and without each thing, and two whole
  fights on a local copy of the game with its real database functions and a scripted Game Master.
- NOT checked: a live Game Master, the hosted site, a real graphics card or phone, whether it is fun.
- Next: the owner plays it, then step 2, weapons and ammunition with character.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/skirmish.md. Fix what the owner found."

# Places that fight back · 25 December 2026

- Merged as #553: [what the room does](skirmish.md#what-the-room-does), for the player and for whoever
  they are fighting. Not yet played by the owner; balance waits for that.

# Life sound · 25 December 2026 04:36 UTC

- Goal: opt-in non-combat room ambience and cues in Life. Branch `codex/life-sound` from
  GitHub main `be6812b4` after #551. [Cue list and review steps](life-sound.md).
- Implementation `1e97fb81` in `src/features/life/sound`, NCAmp, the Life fixture and `public/audio/life-v1`
  add six continuous backgrounds and ten effects. Club Atlantis and Xanadu keep a continuous
  source between areas. Local commit ready for the sound PR against main.
- All 7,032 tests, typecheck, lint (15 existing warnings) and production build passed.
  Desktop and phone Chromium fixtures confirmed continuity,
  filtering, credits, Agent hang-up, reload, mute, persistence and 16 browser decodes.
- Next: review GitHub checks and listen on headphones and a physical phone. Playback and file
  levels were checked programmatically. A listening pass and hosted play are outstanding.
- Fresh prompt: “Read docs/AI_HANDOFF.md and docs/life-sound.md. Tune Life sound from my listening notes.”

# The new fight, in the game · 25 December 2026

- Merged as #551: [every fight in Life and the ordinary ones on jobs](skirmish.md#in-the-game) on the
  new board, saved turn by turn on the existing rows. The old one is all still there: `?fights=old`, or
  `NEW_FIGHTS`. It still runs jobs with something of their own on the map and the handwritten ones.

# The test fight, first four passes · 24 December 2026

- Merged as #546, #548, #549 and #550: moving figures, blood, blasts that throw furniture, honest
  cover, a clear target on mouse-over, tooltips, a closer camera; ten characters with their own guns,
  chrome and Role moves, aimed shots, injuries, and limbs that come off; six harder enemies in an
  office tower and a container yard.

# Illustrated Life · December 2026

- Merged #544, #545 and #547 for room continuity and [outdoor](life-screen/outdoor-art.md)
  and [everyday](life-screen/art-refresh.md) paintings. See the shipped catalogs for provenance.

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

- Merged as #532: seven kinds of [open ground](place-looks.md), the 42 named places with no roof on
  them, and looks for the last six named places. Prompt one-3.5.0. NOT checked with a live GM.
- `combat-acting.spec.ts` fails 5 of 12, and fails the same 5 on main: typed plans, paused.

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

- Merged as #520 and #521: [the same GM for every typed turn in Life](one-gm.md), with trips, sleep,
  shops, calls, job offers and arriving trouble. The owner played it: "I LOVE it... it always went
  just far enough." Saying yes out loud takes a job, only if the player's own words say it.
- The blind comparison behind it is in [evals/oneGm](../evals/oneGm/RESULTS.md). Paid practice so
  far: $4.48 of $5. Seen, not fixed: "head home and sleep" once slept and once only travelled.

Earlier work is in the history of this file.
