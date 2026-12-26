# 2026-12-26 · City map milestone 4 · six information layers

- [PR #584](https://github.com/LeviJohnsonNC/nightcitytales/pull/584) · `codex/map-layers` on merged #583 (`849cd1a4`), separate worktree `/private/tmp/nct-city-map-01a2af4d`. Leave the original checkout and its assets untouched.
- Goal and verification in [map-layers.md](map-layers.md). Show only public and player-known facts. Keep the existing map, travel authority and campaign save shape.
- 22:44 UTC. Handles filtered coverage on both maps, dense pins, responsive controls and duplicate holds in src/features/atlas and e2e/city-map.spec.ts. 61 atlas tests, typecheck, lint (16 warnings), formatting and 26/26 city-map browser tests passed. Earlier width checks, two-leg Life trip and read-only Opera lead used local campaigns. Draft #584 holds 21f5f398 and 3bad8a03. Checkpoint this batch next. Full Vitest running under load flagged slow careerSim/outdoorPaint tests. Inspect and retry with fewer workers before build, screenshots and final review.
- Resume with “Read docs/AI_HANDOFF.md and docs/map-layers.md. Check current main and PR #584 before continuing the six city map layers.”

# Night City map · 26 December 2026

- Levi approved milestones 1–3. [PR #583](https://github.com/LeviJohnsonNC/nightcitytales/pull/583) on `codex/night-city-map`, based on merged main 2bc4e822 (#582). The working tree is /private/tmp/nct-city-map-01a2af4d. Local checks are under /private/tmp/nct-map-logs-01a2af4d.
- Implementation e11d2ffe includes the city scene, directory and trip planner in `src/features/atlas`, Life and play headers, `src/engine/mapTravel.ts`, the baked model, importer and map tests. f5fec8c9 adds the [controls, review guide and screenshots](city-map.md), README and roadmap.
- The owner's source GLB is untracked in the original checkout at `public/models/night-city/night-city-complete.glb`. That checkout is untouched. Keep atlas coordinates authoritative. No changes to printed data, prompts, save schema or travel prices.
- 21:50 UTC. Implementation, guide and screenshots pushed. Additional review of the full Life screen, 454 address panels, the production build and all 14 map cases passed. CI green through f5fec8c9 including 8,143 tests and migrations. The broad Chromium run is advisory. Five combat-acting failures per profile reproduced identically on main. Initial graphics timeouts passed individually on Metal. See #583 for final browser counts and head checks. Remaining gate is owner review and merge after the PR is ready. No hosted writes or physical phone test.
- Resume with “Read docs/AI_HANDOFF.md and docs/city-map.md. Check PR #583 and current main before following up on the city map.”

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

# The Standoff, part 3 · 26 December 2026

- claude/quirky-thompson-6irlym, on main 1b586dd. Parts 1 and 2 merged as #580 and #581; the owner: "Yes please start part 3".
- Built: fights on sabotage, protection and investigation jobs wait on [the same card](one-gm.md#before-the-first-blow).
  No migration, no prompt change, no paid call.
- Checked: see the PR for the suite. Through `/play` on a local copy of the database with a scripted Game Master: failing,
  running, paying, giving up, a typed idea, hitting first and fighting, on both boards; accessibility at both widths.
- Not checked: how a real model reads typed ideas, or how the Job GM tells the minute after. Ask the owner before a paid run.
- Next: the owner plays it. Home break-ins, bosses and other jobs run by Life's GM wait for their word.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/one-gm.md. Fix what the owner found in the Standoff."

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

Earlier work is in the history of this file.
