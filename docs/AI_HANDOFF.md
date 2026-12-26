# Physical combat · 26 December 2026 00:40 UTC

- LeviJohnsonNC/nightcitytales · codex/physical-combat from main 8a3c2132. Heywood #563 merged and tested well.
- Solo seed 5 sprint and Tech seed 25 planter baselines captured locally. Local recoil, gait, sprint and material effects.
- Eleven physical playback tests passed. Rechecking captures and running the full suite before the PR. Local music 404.
- Resume with “Read docs/AI_HANDOFF.md and finish the physical combat pass.”

# Every home, moving and first homes · 26 December 2026

- claude/quirky-thompson-6irlym from main f769f08. #562 merged; the owner said "Start part 2 now".
- Built: [seven homes, moving, buying, and a first home to pick](home.md#every-home-and-moving). No migration, no
  prompt change, no paid call.
- Checked: the suite, types, lint, build and browser tests; creation, unpacking, buying, selling and moving played
  through `/create` and `/play` on a local copy of the database, at desk and phone size.
- Next: the owner plays it. Then part 3: furniture shops in the city, when they say so.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/home.md. Fix what the owner found, or build part 3."

# Heywood Docks · 25 December 2026 23:50 UTC

- LeviJohnsonNC/nightcitytales · codex/heywood-docks from af8e3aee, including main f769f08d · [PR #563](https://github.com/LeviJohnsonNC/nightcitytales/pull/563) merged.
- Pushed implementation fa716072 in courtyard, skirmish and public/images/combat/heywood. [Guide and captures](heywood.md).
- Combined revision fe87b983 passed all 7,514 tests, typecheck, build and lint (16 warnings).
- Local Chromium seed 3 through round four, narrow framing, reduced motion fallback and venue isolation checked. Rain heard separately.
- Captures pushed at 2d1f5c3a. Confirmed reduced motion move preview and cancellation keep the mark at fe87b983.
- Next check on a physical phone with music. Local soundtrack 404. Hosted signed-in play unverified.
- Resume with “Read docs/AI_HANDOFF.md and docs/heywood.md. Review PR #563 against my playtest notes.”

# Home in the game, part 1 · 25 December 2026

- Merged as #562: [the container in the real game](home.md#in-the-game). Real money, saved with the campaign,
  own character, real nights, and a line for the Game Master.

# Continental Brands combat art · 25 December 2026 23:27 UTC

- LeviJohnsonNC/nightcitytales · codex/continental-after-hours from main 15e38559 · [PR #561](https://github.com/LeviJohnsonNC/nightcitytales/pull/561) merged.
- Pushed implementation 3142e562. [Tower and Magpie](continental.md) in public, place looks, courtyard, skirmish and tools/art.
- Typecheck, build, lint (16 warnings) and 7,486 tests passed. Seed 12 takeover and expiry, fallback, venue isolation and narrow layout checked.
- Physical phone, signed-in campaign and audio unverified. Existing local music 404.

# Totentanz combat art · 25 December 2026 22:53 UTC

- LeviJohnsonNC/nightcitytales · codex/totentanz-lighting from main 0f6caac6 · [PR #560](https://github.com/LeviJohnsonNC/nightcitytales/pull/560) merged.
- Pushed through 997d6a9f. [Lighting rack, playback and captures](totentanz.md) in courtyard, skirmish, place looks and public/images/combat/totentanz.
- At 997d6a9f typecheck, build, lint (16 warnings) and 7,482 tests passed. Seed 12 desktop and narrow view inspected.
- Seed 5 shock and missing-image fallback checked at 6297618c. Existing music 404 locally. Signed-in play and physical phone unverified.

# Items and the rest of the chrome · 25 December 2026

- Merged as #557: [what you carry](skirmish.md#what-you-carry). One Items button, three blades that are
  in nobody's hand, twenty implants and bits of gear that just work, dark places, and a line in the shop
  on what something does in a fight. Not yet played. Bosses and crew are off until the owner says.

# Skills, Luck and Rank · 25 December 2026

- Merged as #556: [what you know](skirmish.md#what-you-know). Luck, Evasion, Autofire, hiding, talking the
  last one down, and Role moves that grow with Rank. The owner is to say whether hiding is worth an action.

# Weapons and ammunition with character · 25 December 2026

- Merged as #555: [what a gun does](skirmish.md#what-a-gun-does). Eight special rounds, a dozen odd guns
  with a rule each, enemies who throw grenades you can throw back, and one with a flamethrower. The
  sounds have not been judged by ear.

# What you buy works · 25 December 2026

- Merged as #554: [what you own](skirmish.md#what-you-own). Ammunition in tens, grenades, shields, a stun
  gun, a choice of blade, implants that count everywhere. The owner wants somebody without gear to feel
  it. Ammunition bought before this cannot be topped up.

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
  and [everyday](life-screen/art-refresh.md) paintings. Room art follows confirmed whereabouts and is kept
  through ordinary dialogue. See the shipped catalogs for provenance.

# The same GM on Jobs, one kind first · 23 December 2026

- Merged as #534: [one kind of job played in Life](one-gm.md), from the offer to the payout: get something
  out of a place and bring it back. Prompt one-3.7.0. No migration, no paid call.
- Checked: the suite, types, lint, build; every kind of ground fought on in phase `job` through a
  real Postgres; one whole job in a local browser at desktop and phone, with SCRIPTED replies and
  an in-memory save. In that run the fight was ended by hand and the I.P. tally was skipped.
- NOT checked: a live GM running a job, or a signed-in hosted game. What to watch is in one-gm.md,
  "Not yet".
- Next: the owner plays one. Then the other kinds of job, one at a time.

# People who remember · 23 December 2026

- Merged as #533: [promises, debts, favours and slights last](one-gm.md), strangers become contacts, one
  person a day is in touch about what was said. Prompt one-3.6.0. No migration, no paid call.
- Checked: the suite, types, lint, build; a promise, a loan and a new contact over three days in
  a local browser at desktop and phone, with SCRIPTED replies and an in-memory save.
- NOT checked: a live GM recording or settling a promise, or a signed-in hosted game.
- Next: the owner plays it.

Earlier work is in the history of this file.
