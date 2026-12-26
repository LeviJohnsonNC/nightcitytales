# Night City After Dark · 26 December 2026 17:48 UTC

- [PR #578](https://github.com/LeviJohnsonNC/nightcitytales/pull/578) · LeviJohnsonNC/nightcitytales · codex/night-city-after-dark. Started at 1c450d3e and merged main d4a693ed (visitors #579) at 31825901. Worktree /private/tmp/nct-totentanz-01a2af4d. Leave the root checkout alone.
- Owner approved all six stages through review and checks. The lighting, materials, atmosphere, props, camera, city coverage and performance work is complete for the moving combat board and all seven homes. The engine and saves are unchanged.
- [Review guide and timings](after-dark.md) · [skyline art and prompts](after-dark/exteriors.json) · logs in /private/tmp/nct-ad. See src/features/{home,play/courtyard,play/people,skirmish}, public/images/after-dark, e2e and tools/scenes. README and ROADMAP updated.
- Lighting c2f899df, district windows 36a53c4d, materials a4ecaf9d and motion 3ab9e2f6. Fittings, gear, freight and interiors 738f1cf2 through baa03382. Home camera, photos and gifts 5fbbe726. Combat camera, wet tracks and WebGL1 fix 27f02484.
- 8da1142e kept skylines continuous and restored sunlight. c9acdb7a through d2e9abb7 covered the atlas, weather, damage text and four redundant texture uploads. f4e10528 fixed landscape aim. f3ee0a6d kept the shooter behind a container on zoom (depthFixed6, 19 frames).
- Last application change 157df85d pushed. Eight GitHub workflows passed on it. The M1 Pro caught a slowdown from 115 to 60 figure updates/s in Totentanz. Drawing lights with their props restored about 118. Three pairs per setup, shot to control within 2 ms of d4a693ed across two widths and pixel ratios (metalFinal6, metalHi6). First home frame +7–171 ms. The software comparison at f4e10528 added about 0.6 s (bench6).
- Reviewed seven homes, visitors, weather, damage and power. All 203 starts on SwiftShader, 46 exteriors in rain and 16 touch starts with reduced motion across all 13 settings (world6All, dayrain6, mobile6). Paired views in aligned6, before6 and after6.
- All 203 starts on Metal passed at 157df85d (worldMetal6). Inspected all 203. Both opponents reachable at every start. No WebGL errors. All 168 starts with active prop lights matched the previous blend in the normal camera.
- A barrel filter exposed 21 differences. lensActual6 checked them with the shot filter. The old blend darkened unlit edges at 20 locations. All 30,947 changed pixels matched the background on the new path. Air and flashes retain separate blending.
- 157df85d passed scoped formatting, typecheck (targetGL6), 8,037 tests in 533 files, lint (16 Fast Refresh warnings, no errors) and production build (releaseGL6). Playwright 45 passed at f4e10528 (pwFinal), 31 affected tests passed at 157df85d (pwFinalGL6). Both intentionally skip keyboard on mobile. That test passed on desktop.
- prodFinal6 verified both production photos. Its offline check flagged the hosted audio URL. prodFight6 blocked that exact request and verified all local fight files and both shots. Both timing scripts also passed on their default settings (defaultTools6). Stopped both local servers. No hosted campaign, audio check or physical phone.
- 835772b3 added six review images and updated the guide. Prettier flagged only the tables and the source size array in the changed files. Aligned both and checked that the content is identical. The local gallery has 219 pages and 246 bookmarks (pdfGpu6). The silent preview has 740 fixed-step frames (cut6). Verify all eight workflows and mergeability on the latest head of #578. If still a draft, mark ready once green. Owner reviews and merges.
- Resume with “Read docs/AI_HANDOFF.md and check PR #578 against main.”

# Player motion and style · 26 December 2026 11:12 UTC

- LeviJohnsonNC/nightcitytales · codex/player-style-motion merged with main 36d7322e. [Cyberware #575](https://github.com/LeviJohnsonNC/nightcitytales/pull/575) tested well and merged. [Prior guide](player-cyberware.md).
- Resolved the overlap with pets #576 in src/engine/homeRoom/index.ts by exporting both modules. Typecheck, focused lint and 361 tests passed on the combined tree. See #577 for the post-merge browser and CI results.
- Milestones 5 and 6 together. Role gestures, physical motion, apartment wardrobe and mirror, cinematic materials and lighting. Keep gear, chrome, saves and actions truthful.
- [PR #577 and latest browser/CI results](https://github.com/LeviJohnsonNC/nightcitytales/pull/577) · [Guide, local paths and captures](player-style.md). Implementation 3f74ca2e, guide 9ae4dd97 and playback checks 4a0e0f1b pushed. See src/features/likeness, home/stage, skirmish, engine/homeRoom, tools/art/people, e2e.
- This follow-up fits each long-coat panel to the moving thigh and shin in skirmish/figures/{body,drape}.ts. Both new coat mesh tests caught the knee clipping on 4a0e0f1b and pass with the fix. Refreshed the guide and captures. Reviewed Rook and Echo in guard, cover and aim and the same Nomad walking at home and changing weapons at Club Atlantis.
- Local gates passed on the coat change. 7,899 tests in 519 files, typecheck, production build, lint with 16 existing warnings and changed-file formatting. Axe on the mirror passed. Earlier checks covered furniture undo/redo, free walking, landscape and all 37 applicable desktop and phone cases across the run and retries. See the PR for the combined browser pass on the coat change and its head SHA. The only skipped case is the keyboard-only fight on a phone.
- Measured 87–90% fewer projected player shadow triangles across three apartment fixtures. No hosted saves, physical-phone timings or changes to portraits and the fixed-pose board.
- Next confirm the final checks on #577 and let the owner review and merge. Try the shirt button at home, save a coat, then inspect that character in a fight.
- Resume with “Read docs/AI_HANDOFF.md and continue the player motion and style milestones from the latest verified revision.”

# The Standoff · 26 December 2026

- claude/quirky-thompson-6irlym, on main dd6f5b7. Part 1 of three merged as #580. Part 2 is this branch; the owner:
  "You can proceed with the next step please".
- Built in part 2: [a move for each Role, friends, things in the room and gear on show](one-gm.md#before-the-first-blow).
  No migration, no change to any prompt's rules, no paid call. The idea reader is now told their chrome and what is there.
- Checked: all ten Role moves, a friend, two things in the room and a called-in officer, through `/play` on a local copy
  of the database with a scripted Game Master; accessibility of the card at desktop and phone width.
- Not checked: how a real model reads typed ideas. Ask the owner before a small paid run.
- Next, on the owner's word: part 3 (the other kinds of job, whose fights start with no confirmation: `playTurnOps.ts`).
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/one-gm.md. Fix what the owner found in the Standoff, or start part 3."

# Visitors at home · 26 December 2026

- claude/quirky-thompson-6irlym, #579, with main 1c450d3a (#577) merged in. Step 3 part 3 of the home; the owner: "Sure start on visitors please".
- Built: [who comes over](home.md#who-comes-over). No migration, prompt change or paid call.
- Checked: 7,942 tests, types, lint (16 warnings), build, browser tests and accessibility of the four new cards at desktop and phone width; a knock,
  letting in, a talk, asking a second person over by typing, leaving the room and coming back, and going to bed, all through
  `/play` on a local copy of the database with a scripted Game Master.
- Not checked: what a real Game Master does with a guest (played with a scripted one), a physical phone, sounds by ear.
- Next: the owner plays it. Then step 4, break-ins, on their word (waiting behind the Standoff). Keep the surprises in pets and visitors out of chat, PRs and docs.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/home.md. Fix what the owner found, or plan step 4."

# The home so far · 26 December 2026

All merged, none of it played in the game by the owner yet:

- #576 [a cat and a robot dog](home.md#who-else-lives-there); #574 [Humanity back at home, and one preparation before a
  job](home.md#reasons-to-go-home).
- #572 [trophies, Role pieces and a gun rack](home.md#what-nobody-can-buy). Never tell the owner what the trophies are for
  ("Surprise me!"): not in chat, a PR or a doc.
- #567 [42 pieces only the city's shops have](home.md#furniture-from-the-city). Six keeper portraits are open (prompts in
  [art-style](art-style.md)); initials until then.
- #564 [seven homes, moving, buying, and a first home to pick](home.md#every-home-and-moving).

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

# The player's side of a fight · 25 December 2026

- Merged: #557 [what you carry](skirmish.md#what-you-carry), #556 [what you know](skirmish.md#what-you-know) and #555
  [what a gun does](skirmish.md#what-a-gun-does). Not yet played. Bosses and crew are off until the owner says. The owner is
  to say whether hiding is worth an action, and the gun sounds have not been judged by ear.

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

Earlier work is in the history of this file.
