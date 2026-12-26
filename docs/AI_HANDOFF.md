# Night City After Dark · 26 December 2026 14:16 UTC

- LeviJohnsonNC/nightcitytales · codex/night-city-after-dark from main 1c450d3e with d4a693ed (visitors #579). Worktree /private/tmp/nct-totentanz-01a2af4d. Leave the root checkout alone. [Draft #578](https://github.com/LeviJohnsonNC/nightcitytales/pull/578).
- Owner approved all six stages together, through PR and checks. Presentation in the moving combat board and home. Keep the rules, controls, campaign, reduced motion, pets and readability intact.
- Plan 1 light and contact, 2 materials, 3 atmosphere, 4 objects, 5 camera and personal details, 6 city coverage and performance. Start with Totentanz, Heywood Docks and the apartment. No hosted writes.
- Stages 1–4 pushed. See [review guide](after-dark.md) and [original art and prompts](after-dark/exteriors.json). Contact and lighting c2f899df, five skylines 36a53c4d, materials a4ecaf9d, motion 3ab9e2f6. 8 workflows green at lighting, materials (Postgres retry) and motion. Chromium checks under /private/tmp/nct-ad/{pass2,passstill,passfallback,m2home,air1} for 7 rooms, weather, power, shots, lean mode and undo.
- Fittings 738f1cf2, gear 74d93473, merged visitors #579 in 31825901. Containers, hardware and fixes to CI's light-layer counts at 917132da, more interiors baa03382. 1,951 play and skirmish tests, 492 home tests passed at checkpoints. Inspected /private/tmp/nct-ad/{fixtures1,lab1,gear1,join1,dock4,city4,facets}. 12 car pieces matched original alpha.
- Home camera, PNG, gifts and landscape layout in src/features/home at 5fbbe726. 513 tests, typecheck, scoped lint passed and e2e/home-camera.spec.ts passed on desktop and reduced phone after removing a hidden 1ms transition. Verified two faces clear of bubbles, rotation, pan, PNG and decorating at /private/tmp/nct-ad/{visitcam2,focus3,layout1}. CI passed, warehouse comparison checkout stalled (before only).
- 27f02484 combat camera, wet slides and scuff marks. Fixed a disappearing crate under tilt by snapping Phaser's WebGL1 texture index in createCourtyard.ts. 12 angles and wet/dry/limited/reduced turns /private/tmp/nct-ad/{roll5,expose5,expose5p}. 1,957 tests passed, then 219 targeted after timing changes. Eight GitHub workflows passed.
- Stage 6 apartment 8da1142e, 8 workflows passed. Window continuity and frame budget in src/features/home/stage, tools/scenes/home-view.mjs and e2e/home-camera.spec.ts. Caught a missing daylight draw at 28 refinements. Restored in painter.ts. Visible in /private/tmp/nct-ad/lit6. New e2e checks the actual light on the floor on desktop and reduced phone. budget6.cjs verified three shadow samples instead of five for a host and guest, all five for a photo. Fixed TypeScript narrowing in that test. Typecheck, scoped lint and 249 tests passed. :5226 d4a693ed vs :5218 checkout logs /private/tmp/nct-ad/{homeBefore6,homeLit6,s6before,s6shot1}.log.
- c9acdb7a uses outside roof heights and tests all 203 starts plus rain and dry ground. Outdoor review out6 showed unfinished plain tanks and awnings. c83e281d updated openPropArt, outdoorPropArt, canopy and streetHardware with fabric, stall emblems, gauges, vehicles and damaged pieces. /private/tmp/nct-ad/goodsSheet6b.cjs checked 72 intact, damaged, wrecked and rotated drawings for repeatability and clipping, see goodsFinal6.png. 1,963 play and skirmish tests, typecheck and lint passed (street6.log). Chromium matches on the assembled camper at h3. Keep all eight contact samples in the apartment shader, the four-sample experiment saved little.
- All eight workflows passed c83e281d. Local /private/tmp/nct-ad/{releaseTests6,releaseCheck6}.log 8,024 tests, lint (16 warnings), format, typecheck. Reviewing all 203 starts with worldLite6.cjs (19 MiB max, 4 GiB reserve) at :5218, see world6All.log. First 53 visually inspected. No campaign writes. Matched the fixed and atlas versions of Totentanz in atmosphere.ts. 15 tests, types, lint passed. gobo6.log measured the same projected alpha in each. No centre stamp at Club Atlantis as intended.
- Next finish the sweep, compare footage via cinema6.cjs (the first clock experiment timed out, manually advancing browser frames in the temporary capture script worked). Finish desktop and touch checks, proof, build, gates and ready PR.
- Resume with “Read docs/AI_HANDOFF.md and continue Night City After Dark on the task branch.”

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

# Visitors at home · 26 December 2026

- claude/quirky-thompson-6irlym, #579, with main 1c450d3a (#577) merged in. Step 3 part 3 of the home; the owner: "Sure start on visitors please".
- Built: [who comes over](home.md#who-comes-over). No migration, prompt change or paid call.
- Checked: 7,942 tests, types, lint (16 warnings), build, browser tests and accessibility of the four new cards at desktop and phone width; a knock,
  letting in, a talk, asking a second person over by typing, leaving the room and coming back, and going to bed, all through
  `/play` on a local copy of the database with a scripted Game Master.
- Not checked: what a real Game Master does with a guest (played with a scripted one), a physical phone, sounds by ear.
- Next: the owner plays it. Then step 4, break-ins, on their word. Keep the surprises in pets and visitors out of chat, PRs and docs.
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

Earlier work is in the history of this file.
