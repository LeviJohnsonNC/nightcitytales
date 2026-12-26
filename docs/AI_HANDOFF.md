# Night City After Dark · 26 December 2026 17:12 UTC

- LeviJohnsonNC/nightcitytales · codex/night-city-after-dark from main 1c450d3e with d4a693ed (visitors #579). Worktree /private/tmp/nct-totentanz-01a2af4d. Leave the root checkout alone. [Draft #578](https://github.com/LeviJohnsonNC/nightcitytales/pull/578).
- Owner approved all six stages together, through PR and checks. Presentation in the moving combat board and home. Keep the rules, controls, campaign, reduced motion, pets and readability intact.
- Plan 1 light and contact, 2 materials, 3 atmosphere, 4 objects, 5 camera and personal details, 6 city coverage and performance. Start with Totentanz, Heywood Docks and the apartment. No hosted writes.
- [Review guide](after-dark.md) and [art and prompts](after-dark/exteriors.json). Stages 1–4 pushed. Light c2f899df, windows 36a53c4d, materials a4ecaf9d, motion 3ab9e2f6, fittings 738f1cf2, gear 74d93473, #579 merge 31825901, containers and street hardware 917132da and interiors baa03382. Inspected seven homes, power, weather, reduced motion, gear, damage, undo and visitors. Proof under /private/tmp/nct-ad. 12 car pieces matched original alpha.
- Stage 5, home camera, PNG, gifts and landscape in src/features/home at 5fbbe726. 513 tests, browser checks on desktop and phone including guests in shot. Combat 27f02484 in skirmish and courtyard. Fixed missing texture with WebGL1 tilt. 12 camera angles, wet/dry/limited/reduced turns {roll5,expose5,expose5p}. 1,957 tests then 219 targeted. All 8 GitHub workflows passed.
- Stage 6, 8da1142e continuity and shadow budget in home/stage, tools/scenes/home-view.mjs and e2e/home-camera.spec.ts. Restored missing sunlight at 28 refinements. E2E day photos, 249 targeted tests passed. budget6.cjs measured 3 moving shadow samples under load and 5 for photos. c9acdb7a roof heights and start tests across the atlas. c83e281d fabric, emblems, gauges, damaged vehicles. goodsSheet6b.cjs inspected 72 combinations. 8,024 tests passed. Totentanz at both atlas and fixed starts 4714d91b, 15 targeted tests and eight workflows green, PR mergeable.
- 203/203 starts in Chromium, all 46 outdoor fights in rain (44 day plus L4 and Q4 with fixed night) and 16 reduced motion touch across all 13 settings passed and inspected. No GL failures. Logs world6All, dayrain6 and mobile6 under /private/tmp/nct-ad. before6 has 13 matched shots from main. No campaign writes.
- d2e9abb7 pushed, eight workflows green. Fixed park rain, window uploads and the long-shot result arriving too early. profile6final confirmed 4 redundant full-sheet uploads went to 0 in a plain room with a ready skyline, late and missing tests passed. pass6 verified motion, still and missing art. revisit6 checked D4, F6, the seven parks by day and night and G11 on touch. Six frame-stepped attacks in edgeCheck6. Reduced motion holds the HP result and keeps the die clear of the target. Scoped checks including 262 tests passed.
- f4e10528 pushed. All 8 GitHub workflows green including migration replay. Phone card with Back, odds tags in crowded shots, and handoff after damage fixed in SkirmishHud, SkirmishPlates, skirmish.css, stage/{camera,director,words}. 227 tests (shortUnitLast6), typecheck and scoped lint passed. shortInspect6 found odds and the actual target offscreen at 568×320. shortRefit6 and shortEnough6 show both fighters and controls in view. Checked 320 portrait, 568 landscape, 667, 700, 844 and standard viewports. postRefit6 now shows damage above health and intent when the bars lift.
- At f4e10528 pwFinal.log passed 45 with one intentional phone keyboard skip, including desktop keyboard. bench6 measured three paired runs per viewport with SwiftShader, d4a693ed then f4e10528, alternating first version. First frame cost +603/+550ms. wall6 trace placed the difference after first submission. Settled room updates/s 6.57→6.64 and 7.76→8.41. Shot to control 4.52→4.61s and 2.24→2.23s.
- Review guide docs/after-dark.md with six comparison and action images under docs/after-dark. after6 captured 19 scenes, aligned6 held both home versions to the same camera and cat. cinemaFinal passed both club shots and both F-camera walks. The 219-page local gallery and 246 bookmarks were verified. H.264 reel 740 frames at fixed steps.
- The original zoomed shot from (3,5) briefly drew the Solo over the top of a container (depthYard6). Corrected the sort cache when units or dropped gear are created in src/features/play/courtyard/createCourtyard.ts. depthFixed6 saw a sheet resize 512×256→512×512 at frame 166. In all 19 sampled frames depth stayed 16 behind 18 and both cargo pieces stayed at alpha 0.4. releaseDepth6 passed lint (16 warnings, 0 errors), scoped Prettier, typecheck and 8,034 tests in 532 files. Source f3ee0a6d pushed. Production build passed, skyline images match, review images excluded. shotDepth6 4.469/2.181s, pwAfterDepth6 passed 31 with the same phone skip. All eight workflows green after the migration job retried a registry download limit on a fresh runner.
- M1 Pro via Metal (metalBench6) found a loss at f3ee0a6d that software rendering missed. A shot went from 115 to 60 figure updates/s at desktop size, 118 to 76 at phone size. mLight6 isolated the extra switches to ADD for each stage prop. Batching prop lights preserves their depth. lensColors6 caught changes to dust through a camera filter. Air and flashes keep ADD. propPIX6 compared 17 visible outputs across four fixtures including the atlas and fixed club, mixed alpha, aim and filter. All RGB pixels identical. singleSampler6 did four more on SwiftShader with one sampler, also identical. This checkpoint updates play/courtyard/{spriteLight,createCourtyard}, spriteLight.test and tools/scenes/{timing-browser,home-view,skirmish-shot}. targetGL6 passed scoped lint, format, typecheck and 215 tests. metalFinal6 and metalHi6 measured three pairs per width and pixel ratio. 117.9 → 117.9 figure updates/s on desktop at 1×, 118.0 → 115.8 at 2×. Shot to control within 2 ms of d4a693ed across all four. First home frame +7–171 ms. These are Mac GPU callbacks at two widths. Main :5226 stopped.
- Local guide and six plates still to publish. Verify the latest prop lights across town on Metal, then run remaining gates, including the affected Playwright set on :5218, and review CI before marking ready. No real phone or signed-in campaign test. Owner reviews and merges.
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
