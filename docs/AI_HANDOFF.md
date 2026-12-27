# Combat cinematography · 27 December 2026 01:09 UTC

- [PR #587](https://github.com/LeviJohnsonNC/nightcitytales/pull/587) · `codex/combat-cinematography` from b1070ea0 in /private/tmp/nct-combat-01a2b4df. Keep the owner's original checkout untouched. Combat presentation only. Preserve rules, actions, rolls and saves.
- Pushed shoulder camera and impact tracking through 2918b13b. Next checkpoint adds defender view, katana grip, current-frame trails, contact timing and browser checks in src/features/skirmish, e2e/test-fight.spec.ts. Next track grenade throws, movement and the hydraulic toss (the target leaves frame). Full gates pending. No blockers.
- 249 skirmish tests, typecheck and scoped lint (5 existing warnings) passed on that batch. 6/6 camera browser checks passed before blade work. Metal rifle 1376/1378 ms vs 1382/1381 baseline. Unsaved desktop and phone frames and logs in /Users/levijohnson/.codex/visualizations/2026/12/27/01a2b4df-94b5-7052-ad1e-93aa34cd283d (duel5, duel-verify, camera-browser, impact-profile).

# 2026-12-26 · City map milestone 4 · six information layers

- [PR #584](https://github.com/LeviJohnsonNC/nightcitytales/pull/584) · `codex/map-layers` on merged #583 (`849cd1a4`), separate worktree `/private/tmp/nct-city-map-01a2af4d`. Leave the original checkout and its assets untouched.
- Goal and verification in [map-layers.md](map-layers.md). Show only public and player-known facts. Keep the existing map, travel authority and campaign save shape.
- Implementation through 12f06c13 is pushed. Campaign data and layers in `src/features/atlas`, stock in `src/engine/shopStock.ts`, Life and job display in `src/features/life`, fixtures and 26 Chromium cases in `e2e`. No new migrations, model downloads or gameplay rules.
- Both projections use the same pins and security ground. The live signal cap stays at three. A regular haunt is a routine. Personal reads existing home, regulars, open matters in Life and active holds. The map never infers an undisclosed job site.
- Checks on the implementation included production build, typecheck, 61 atlas tests and 26 browser cases, with the affected 12 repeated after seller-label cleanup. Lint had 16 existing warnings and no errors. All 8,157 local tests passed at three workers on 71a529ea after competing runs triggered six five-second timeouts. GitHub results are in #584.
- Local Chromium review on 12f06c13 covered 42 layout states and the full Life and Play screens with a test backend. No hosted save or physical device. Logs under /private/tmp/nct-layers-01a2af4d. The 31-second preview was shared separately.
- 22:54 UTC. The guide and three screenshots are in this documentation change with README and ROADMAP. No known blockers. Before merge, check final CI on the PR head. The owner reviews and merges. Manual bookmarks and personal history remain for milestone 5.
- Resume with “Read docs/AI_HANDOFF.md and docs/map-layers.md. Verify #584 and current main. After merge, continue city map milestone 5 when requested.”

# Earlier map work · milestones 1–3 merged in #583

- [PR #583](https://github.com/LeviJohnsonNC/nightcitytales/pull/583) merged at 849cd1a4. Its 3D map, directory and trip planner are in `src/features/atlas`. See [controls, testing and screenshots](city-map.md).
- The original checkout contains the owner's untracked `public/models/night-city/night-city-complete.glb`. Leave it alone. The optimized scene and importer are in the repository. The atlas determines actual addresses.
- Earlier browser review limitations, including unrelated combat-acting cases reproduced on the #583 base, are recorded in the guide.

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

# The big jobs, part 1 · 26 December 2026

- claude/quirky-thompson-6irlym, on main 849cd1a (the new map included). The owner approved a [five-part plan](../ROADMAP.md) and said "Please proceed".
- Built: [an engine for jobs that are small worlds](one-gm.md#the-big-jobs), run by Life's GM, and the first, "Staying Vigilant".
  Prompt one-3.9.0. No migration, no paid call. The owner plays unspoiled: nothing of the plot in chat, PRs or docs.
- Checked: see the PR for the suite and local play with a scripted Game Master.
- Not checked: how a real model runs a whole mission. Ask the owner before a paid run.
- Next: the owner plays it. Then part 2: fights with goals, one partner, a second mission.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/one-gm.md. Fix what the owner found in Staying Vigilant, or start part 2."

# The Standoff, part 3 · 26 December 2026

- claude/quirky-thompson-6irlym, on main 1b586dd. Parts 1 and 2 merged as #580 and #581; the owner: "Yes please start part 3".
- Built: fights on sabotage, protection and investigation jobs wait on [the same card](one-gm.md#before-the-first-blow).
  No migration, no prompt change, no paid call.
- Checked: see the PR for the suite. Through `/play` on a local copy of the database with a scripted Game Master: failing,
  running, paying, giving up, a typed idea, hitting first and fighting, on both boards; accessibility at both widths.
- Not checked: how a real model reads typed ideas, or how the Job GM tells the minute after. Ask the owner before a paid run.
- Next: the owner plays it. Home break-ins, bosses and other jobs run by Life's GM wait for their word.
- Fresh prompt: "Read docs/AI_HANDOFF.md and docs/one-gm.md. Fix what the owner found in the Standoff."

# The home so far · 26 December 2026

All merged, none of it played in the game by the owner yet:

- #579 [who comes over](home.md#who-comes-over). Step 4, break-ins, waits for the owner’s word. Keep the surprises in pets
  and visitors out of chat, PRs and docs.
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
