# More toys for the test fight, first half · 24 December 2026

- claude/quirky-thompson-6irlym from main ebeea52. The owner after the second pass (#548): "love it!",
  go on to the next phase, gore "all the way", an injury may last, "the running, the death animations,
  the limbs seem a bit strange too".
- Built, only at `/test-fight`: [ten characters](skirmish.md), one for each Role, with two guns, a
  piece of chrome and a Role move each; aiming for the head, arm or leg, bursts, pinning fire; one
  injury a fight; new running, falls and limbs; limbs that come off; a dirtier room; 25 new sounds.
  No account, nothing saved, no migration, no paid call.
- Checked: the suite, types, lint, build; simulated fights for balance; every move by eye in a local
  browser; desktop and phone; a whole fight by keyboard.
- NOT checked: whether it is fun, how smooth it is on a real graphics card or phone, how the new
  sounds sound.
- Next: the second half. Six enemies, each beaten a different way (sniper, shield, heavy, netrunner,
  drone, medic), and three fights (the club, an office tower, a container yard). Then into the game.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/skirmish.md. Build the second half."

# The test fight, second pass · 24 December 2026

- Merged as #548 (the first one was #546): moving figures, blood, blasts that throw furniture, honest
  cover, a clear target on mouse-over, tooltips, a closer camera.

# Illustrated Life art refresh · 24 December 2026

- Goal: replace the twelve priority illustrations flagged in the Life cyberpunk art audit.
- Branch `codex/life-art-refresh` from GitHub main `5b4f39ec` after #546. Commit subject: “Refresh frequently seen Life artwork.”
- Generated and reviewed twelve final paintings against the existing Night City Tales art. The same slots serve 24 versioned WebPs from `public/images/life-refresh-v1`. [Scene list and artwork references](life-screen/art-refresh.md).
- Verified 6,866 tests, typecheck, lint, a production build, and all 24 images in that build. The Life fixture selected every replacement at desktop and mobile widths. The cab fare units were repositioned after inspecting the mobile crop. Standard Life, outdoor artwork and wave-six browser checks also passed with scripted replies.
- Next: review the pull request and see the artwork in a hosted campaign after merge.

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

- Merged as #520 and #521: [the same GM for every typed turn in Life](one-gm.md), with trips, sleep,
  shops, calls, job offers and arriving trouble. The owner played it: "I LOVE it... it always went
  just far enough." Saying yes out loud takes a job, only if the player's own words say it.
- The blind comparison behind it is in [evals/oneGm](../evals/oneGm/RESULTS.md). Paid practice so
  far: $4.48 of $5. Seen, not fixed: "head home and sleep" once slept and once only travelled.

Earlier work is in the history of this file.
