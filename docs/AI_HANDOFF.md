# Player motion and style · 26 December 2026 08:47 UTC

- LeviJohnsonNC/nightcitytales · codex/player-style-motion from main cffc5baa. [Cyberware #575](https://github.com/LeviJohnsonNC/nightcitytales/pull/575) tested well and merged. [Prior guide](player-cyberware.md).
- Milestones 5 and 6 together. Role gestures, physical motion, apartment wardrobe and mirror, cinematic materials and lighting. Keep gear, chrome, saves and actions truthful.
- [PR #577](https://github.com/LeviJohnsonNC/nightcitytales/pull/577) open. Implementation 3f74ca2e and review guide 9ae4dd97 pushed. [Guide, sample URLs and in-game captures](player-style.md). See src/features/likeness, home/stage, skirmish, engine/homeRoom, tools/art/people, e2e.
- Verified 7,897 tests in 518 files, typecheck, production build, lint with 16 existing warnings. GitHub CI passed at 9ae4dd97. Keyboard fight and replay passed after 74ac1a0f. Mirror phone, landscape, furniture undo/redo, autonomous walk, axe and three scene comparisons checked locally. 87–90% fewer player shadow triangles.
- Test-only follow-up in this commit. e2e/life-fight.spec.ts steps the playback clock so tracing a click cannot miss the swing. The bar and alley tests passed on desktop and emulated phone. File formatting, lint and typecheck passed.
- Local 26.3 s mirror reel verified. The final browser pass is in progress, including retries after a host clock jump and a desktop firing timeout during encoding. See the PR for final browser counts and CI. No hosted saves or physical device timings.
- Next finish verification on #577, then owner review and merge. Try a long coat and a weapon change with the same character.
- Resume with “Read docs/AI_HANDOFF.md and continue the player motion and style milestones from the latest verified revision.”

# Reasons to go home · 26 December 2026

- claude/quirky-thompson-6irlym from main fe639cb. Step 3 part 1 of the home; the owner approved the plan: "Yes please".
- Built: [Humanity back at home, and one preparation before a job](home.md#reasons-to-go-home). No migration, prompt
  change or paid call.
- Checked: the suite, types, lint, build and browser tests; cooking, sleeping, taking a job and a whole fight on it
  played through `/play` on a local copy of the database with a scripted Game Master.
- Next: the owner plays it. Then part 2, a pet, on their word.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/home.md. Fix what the owner found, or start step 3 part 2."

# Trophies, Role pieces and a gun rack · 26 December 2026

- Merged as #572, not yet played by the owner: [what nobody can buy](home.md#what-nobody-can-buy). Never tell the owner
  what the trophies are for ("Surprise me!"): not in chat, a PR or a doc.

# Furniture shops · 26 December 2026

- Merged as #567, not yet played by the owner: [42 pieces only the city's shops have](home.md#furniture-from-the-city).
  Six keeper portraits are open (prompts in [art-style](art-style.md)); initials until then.

# Every home, moving and first homes · 26 December 2026

- Merged as #564, not yet played by the owner: [seven homes, moving, buying, and a first home to
  pick](home.md#every-home-and-moving).

# Heywood Docks · 25 December 2026 23:50 UTC

- [PR #563](https://github.com/LeviJohnsonNC/nightcitytales/pull/563) merged. The owner tested [Heywood](heywood.md) and liked it.
- fe87b983 passed 7,514 tests, typecheck, build and lint (16 warnings). Seed 3, narrow view, reduced motion and venue isolation checked.
- Captures at 2d1f5c3a. Rain heard separately. Hosted play and physical phone unverified here.

# Home in the game, part 1 · 25 December 2026

- Merged as #562: [the container in the real game](home.md#in-the-game). Real money, saved with the campaign,
  own character, real nights, and a line for the Game Master.

# Previous combat art · 25 December 2026

- [Continental](continental.md) merged in [#561](https://github.com/LeviJohnsonNC/nightcitytales/pull/561). Takeover and expiry checked at 3142e562.
- [Totentanz](totentanz.md) merged in [#560](https://github.com/LeviJohnsonNC/nightcitytales/pull/560). Lighting and playback checked through 997d6a9f.
- Both passed typecheck, build, lint and tests. Hosted play, physical phone and full mix unverified.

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

- Merged as #533: [promises, debts, favours and slights last](one-gm.md), and strangers become contacts.
  Not checked: a live GM recording or settling a promise.

Earlier work is in the history of this file.
