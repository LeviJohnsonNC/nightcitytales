# Night City Tales · character models

The owner approved [the Solo in #595](https://github.com/LeviJohnsonNC/nightcitytales/pull/595) and authorized the full cast, including enemies. Work from main e1928373 in /private/tmp/nct-character-art-01a2af4d. The owner’s checkout stays untouched. Earlier prototype #594 remains superseded. Keep campaign data, mechanics, descriptions, equipment and the existing owner-led PR process intact. Local evidence and logs live under /private/tmp/nct-character-evidence-01a2af4d/cast. No hosted saves or paid game requests.

## 2026-12-28 00:57:04 UTC · codex/night-city-character-models at e1928373

Approved target 6fc50f8d and its offline viewer are preserved in #595. Full-cast work starts independently on current main, including the recently merged Life faces. Mapped the shared Studio used by the editor, apartment, visitors, skirmish and cinematic inserts, role portraits, plus the older peopleAtlas path. Initial source plates for new heads are in progress. No production changes yet.

Next — Bake shared textured geometry and fit multiple faces to the existing skeleton. Keep the Solo standard through clothing, chrome and injuries, then check each view, including hostile actors and the fixed-pose fallback.

## 2026-12-28 01:05:28 UTC · codex/night-city-character-models at e1928373

Prepared the original Solo surfaces and eight new bare heads for production. Split clothing, shadows, palms and visible chrome by side. The offline packer in tools/art/models round-tripped both meshes (162,793 bytes board and 706,538 detail). Scoped Prettier/ESLint, three decoding/coverage tests and project typecheck passed, exit 0. The first checkpoint adds assets and tools only. No live Studio wiring yet. #595 finished 2/2 jobs.

Next — Wire the new materials and packed meshes to Studio. Verify Vex under the game's own lights before adding cut and wardrobe variants.

## 2026-12-28 01:10:56 UTC · codex/night-city-character-models at 01a6cc49

Draft [#597](https://github.com/LeviJohnsonNC/nightcitytales/pull/597) pushed at 01a6cc49. Local wiring in Studio, clothing, person, portraits, preview, Troupe and skirmishCast now uses a shared GPU library and reuses the regular actor bones, layer list, shadow transform, wounds and cut state. Only stock Vex has the signature Solo. Initial scoped lint flagged a helper named use, now renamed. Checks underway. Hair, outfit families, cyberware fit and visual parity remain in development.

Next — Exercise the live draw path in the apartment and a local model grid. Check Vex against the study and tune before reviewing the whole cast.

## 2026-12-28 01:25:19 UTC · codex/night-city-character-models at 01a6cc49

The preview rendered Vex, Ember, Rook and Echo on Chromium Metal. Reviewed front, side and rear, separated the bare cranium from the hero haircut, removed the duplicate throat and adjusted the lip mask. Also exercised all 14 haircut choices. Early integration passed typecheck, scoped lint and 336 focused tests before adding the remaining hair, mask and optics geometry. These edits are still local. Old class clothing and occupational headgear still need their distinct forms. Captures and logs include first, heads1/2, hair1–4, cuts1.

Next — Check the current face and hand pass in both browser engines, preserve the approved stance, then checkpoint it in #597. Continue with stock headgear, wardrobe and equipment rather than treating a face-only review as the full cast.

## 2026-12-28 01:32:25 UTC · codex/night-city-character-models at 01a6cc49

Local live Studio integration in src/features/{home/stage,skirmish,likeness}, tools/art/models, tools/scenes/cast-{home,study}.mjs and public/images/people/models. Chromium Metal and WebKit previews show four pilots (portWeb), plus all hair choices on Chromium. Fixed a conflict with the apartment's texture units. Vex reached both day and night floor targets without GL errors (vexRoom2). Passed scoped lint, 568 tests in 33 files and typecheck after correcting a test fixture to use the suit outfit. Reran all six model tests on the corrected fixture. Generator checkpoint 01a6cc49 passed its two CI jobs.

Next — Push the live integration to draft #597. Replace the shared test jacket with fitted wardrobes and headgear, verify armor, chrome and the full cast, then review motion and performance. Hold for full verification.

## 2026-12-28 01:43:37 UTC · codex/night-city-character-models at 33451ef5

Pushed live Studio at 33451ef5, draft PR #597. Local wardrobe pass in models/{wardrobe,textiles,renderer}, tools/art/models and public/images/people/models adds nine player cuts, a mechanic jacket, pressed trousers, separated sleeves, moving coat panels and atlas prints. Covered all named cast and tiers in the new asset test. It caught close-only beards, now also built at distance. Scoped lint, typecheck and 340 tests in 28 files passed. Chromium Metal sew and coat tests (sewn1–4, tails1a, tailor3body) found protruding forearms and unwanted holster straps. Corrected them, then WebKit rendered six subjects in clothWeb. Reviewed three beard lengths and the stock Deacon at close range (beardValidation). Remaining polish includes the transition from cheek to beard, shaved temples and selected necklines.

Next — Checkpoint the first fitted patterns. Finish headwear and armor, refine occupational silhouettes, then test all real views and performance. The draft remains in progress.

## 2026-12-28 01:53:51 UTC · codex/night-city-character-models at a094647b

Pushed clothing checkpoint a094647b and verified its two GitHub CI jobs. Local headgear pass covers fitted helmets, visors, masks, work helmets, hats with tucked hair, glasses, jaws and optical units. New tools/art/models/{ballistic,millinery,headgear}.ts and src/features/likeness/models/{headwear,enamel}.ts, with the legacy armor renderer retaining its original helmet for fallback. Full named and generated head coverage, actual armor IDs and both model banks validated. Scoped lint, project typecheck, 341 tests across 28 files, Chromium Metal (caps3, helm1) and WebKit (headsetWK) passed. Reviewed and corrected protruding shell liner, brims and hood opening.

Next — Checkpoint in #597. Widen face variety, fit the eight armor types and hardware, occupational details and remaining paths. Verify real gameplay and performance before handoff.

## 2026-12-28 02:04:30 UTC · codex/night-city-character-models at 932172d5

Pushed helmet work at 932172d5, two draft checks passed. Extended the source set from nine to fifteen registered faces. The stock role id follows copied looks and explicit player likeness takes precedence. Refined cheek, jaw, nose, facial hair, neck binding, collars and sleeve seams after front, quarter, side and back inspection (named1, named2, relief2, sewnSides). Scoped lint, project typecheck, 571 focused tests across 33 files and nine model checks on the final rebake passed. Body review (bodyCurrent) showed legacy torso and shoulder plates cutting into the new outfits. Three original ballistic plates generated for the next pass.

Next — Checkpoint faces in #597. Replace legacy body protection on fitted characters, then hardware, job outfits, remaining paths and gameplay checks.

## 2026-12-28 02:15:57 UTC · codex/night-city-character-models at 3abaa362

Pushed distinct faces as 3abaa362. The two draft checks passed. Added fitted two-sided protection, eight upper-arm patterns, straps cut from each jacket and vest, articulated knees and powered forearm/shin panels. The fitted path now applies actual remaining body SP to damage, keeps the emblems in the cloth, shares the rifle between the hand and the back and connects the boot at a full lunge. The .fig backup retains its own armor. Checked 573 focused tests, scoped lint and typecheck. Inspected plate1, plate2, bend2 and strapped in Chromium Metal. The new tools/scenes/cast-fight.mjs test captured the real 1280x720 unsaved club fixture (club1), the original shot after close-up hit Saint for 6, with no GL errors or compact-figure warning. The ten static role thumbnails still need a final rebake.

Next — Checkpoint armor in #597. Fit remaining chrome and occupational clothing, verify other character paths and weapons, then regenerate portraits, test mobile gameplay, budget, build and CI.

## 2026-12-28 02:27:42 UTC · codex/night-city-character-models at 8647af72

Pushed armor as 8647af72. Both draft checks passed. Added independent articulated limbs, moving fingers, knee, cyberfoot and leg variations, original hardware and sleeve textures. Realskinn and limb sides follow equipment, accessories and deployed devices still use their existing mounts. Verified 574 focused tests, types, scoped lint, Chromium Metal (metal2, ink1) and WebKit (deployed1) with eight deployed devices.

Next — Checkpoint cyberware in #597. Fit stock cast hardware and occupation-specific outfits, remaining render paths and weapon detail. Then regenerate portraits, verify mobile gameplay, budgets, build and CI.

## 2026-12-28 02:33:03 UTC · codex/night-city-character-models at 05964150

Pushed cyberware as 05964150. The atlas, compact figures and fitted characters now use one costume book. Added seven new original jackets, vests and uniforms, with separate fitted sleeves, short cuts, rolled cuffs, and authored stock prostheses down to individual hands. The civilian fitting exposed three disconnected ankle seams in the dress shoes. Closed them and checked at a crouch (sock2), alongside gang1, uniform1 and 575 passing focused tests, typecheck and scoped lint.

Next — Checkpoint costume book in #597. Next fit signature accessories and silhouettes, check remaining paths, portraits and weapon detail. Then verify mobile gameplay, budgets, build and CI.

## 2026-12-28 02:43:37 UTC · codex/night-city-character-models at c5915156

Pushed shared costumes as c5915156 and verified both draft jobs. Added three more tailored plates, lit occupational props, armor silhouettes and unit colors, physical jewelry, identity marks, bags, work tools, medical wear, gloves and cloth draped over shoulders and legs. Fixed the first fitting’s skirt UVs, stretched apron panels and hood hotspot. Checked all roles and job groups on Metal, including 37 named humans, revised panels and close-ups in job4, packs4 and seams5. Verified eight crouches on WebKit in motion4. Types, scoped lint and 576 tests passed. Still to verify legacy saved board and life cuts. Magpie stays a drone.

Next — Checkpoint #597. Fit the older board and its shared face crops from the same models. Next finish held weapons and portraits, optimize memory, verify actual scenes, full local checks and CI.

## 2026-12-28 02:56:24 UTC · codex/night-city-character-models at 90d8126d

Replaced the older board stamps, turn heads and Life contact crops with shared live wardrobe renders. Verified 202 views including both headings, a change of weapon, a bystander and a shopkeeper. Verified fallback to the existing sheets. All ten weapon effect markers match the old placements. Player-only projection preserves the equipped kit and remaining SP. Types, scoped lint and 2,324 tests passed.

Next — Checkpoint cards in #597. Fit all held props, regenerate thumbnails, measure and optimize, verify play and document the review, then run full checks and CI.

## 2026-12-28 03:04:53 UTC · codex/night-city-character-models at 5723d450

Fit all 20 held parts on both tiers including both blades on their correct hands, Kiln’s tanks, Aegis’s shield, loose and stowed weapons. Reused the rider’s hardware sheet. Verified corrected shield UVs (carriers4), checked 16 props in WebKit (weaponswk) and both body frames on Metal. Types, scoped lint and 2,324 tests passed. Holding this checkpoint locally while fixing garage readiness on 5723d450. The GitHub software renderer spent 61 s assembling seed 9. Local smaller fixture cardsSwiftBefore spent 14.615 s preparing four sheets.

Next — Optimize sheet generation on software graphics without changing deadlines. Recheck the real garage workflow, portrait art, memory, scene review, full tests and CI on #597.

## 2026-12-28 03:13:06 UTC · codex/night-city-character-models at dacdbcab

Local dacdbcab plus sheet fix in src/features/likeness/models/cards.ts, Studio and portrait.ts. Render the fixed grid and enlarged badges directly, with one 2× sampling pass. Retained the board mesh after comparing a coarser one. Corrected the stow pose and restored eyelid motion on the board and in rooms. For four characters on SwiftShader, cardsSwiftBefore was 14.615 s and swiftGrid 6.333 s. Local Playwright with the original limits passed all 3 garage seeds and 3 city block seeds (garage1 and blocks1). Scoped lint, typecheck and 2,324 focused tests passed.

Next — Push dacdbcab and the loading fix to #597. Verify GitHub garage and city block. Review the remaining face similarities in faceAuditA, optimize mobile resources, regenerate role art and complete visual, local and remote verification.

## 2026-12-28 03:25:09 UTC · codex/night-city-character-models at f21ee5b9

In addition to f21ee5b9, 18 new front/profile pairs, individually fitted bridge, chin, mouth and eye spacing, and expanded player casting. All 33 visibly faced named humans now have separate sources, four completely covered characters reuse underlying sources, Magpie is a drone. All 32 non-Solo sources are reachable through existing player choices. Scoped lint and 17 model and card tests passed, Mac Chromium checked volumes1, crew01, crew02. 15/16 draft jobs passed at f21ee5b9, including all garage and city block seeds. Service alley seed 4 missed the 60s first board visibility limit in job 161468136993.

Next — Reduce time to first board and GL memory, check service alley under SwiftShader, polish hair and enemy machines, refresh role badges, finish local, visual and GitHub verification.

## 2026-12-28 03:32:40 UTC · codex/night-city-character-models at 41d9903a

Local 41d9903a plus board work. Service alley took 42.5s just for assets on the slowest Actions runner, versus 4.3s before. The old campaign board now prepares only opening poses, reuses one scratch studio for the mount and caches additional views per direction and weapon. Three local service alley seeds passed with original timeouts (alleyFast, 8.9–12.3 s ready). WebKit showed different filtering when resolving a single view. After resolving the same four samples per pixel directly, 200 views on each of Chromium Metal, WebKit and SwiftShader matched the full pose sheets with no trim differences (lazy3, lazyWK3, swift3). First use p95 4/4/23.3 ms on this Mac. Guard response playback passed desktop and phone-width (guard33). 2,325 focused tests passed before final pixel resolve. Typecheck and scoped lint passed after, 15 model tests passed, corrected the mock half sheet and all 3 card tests passed (fixedCard).

Next — Push #597 for alley CI. Separate optional close-up parts and reduce texture memory. Polish hair, nonhuman enemies and portraits, then verify fresh local, visual and Actions evidence.

## 2026-12-28 03:40:25 UTC · codex/night-city-character-models at aab8b02b

Pushed aab8b02b to #597. Locally split detailed mesh into 26 optional files using packs.ts and bake.ts, keep the shared compact shadow mesh, downsample room inputs and release inactive portrait resources. Replaced unbounded restoration look references with file ids. Verified 37 named humans, 3 examples and 2 repeat selections (trimLoad). 12.53 MB detailed geometry for Solo vs 52.04 before, 14.28 MB for Media at the end. Real Solo room pixels 11.01M to 3.30M, night/day walk passed at 390 CSS px DPR 2 on M1 Pro, p95 9.4 ms (smallVex, no GL errors). Club aim/shot passed (packClub, before room downsample). Scoped lint, typecheck and 18 model/card tests passed (memoryOK). 15/16 CI jobs passed including alley with final CI still running on aab8b02b.

Next — Improve hair and collar fit per hairIssue. Review nonhuman combatants and portraits, verify local build, tests, visual evidence and GitHub jobs.

## 2026-12-28 03:55:09 UTC · codex/night-city-character-models at fea84fad

All 16 GitHub jobs on aab8b02b passed. On fea84fad plus local hair, neck, shoulder and sleeve changes in tools/art/models and src/features/likeness/models, rebuilt both tiers and checked 14 cuts plus five roles on WebKit (hairFinalWeb). Compared front/profile/back of long hair, tied hair and uniforms (tieBase through tieC2). The long locks share shoulder motion, clear raised collars and keep sharper tips. Scoped lint, typecheck and 18 tests passed (hairFinalVerify). Echo room walk, 390 CSS px DPR 2, reached both destinations with p95 10 ms before the last fit edits. Her fixture thumbnail still uses stock art.

Next — Cover Magpie, recon drone and turret with their existing bone motion. Replace old skirmish thumbnails and custom model fallbacks, then recheck scenes, tests, CI and review assets for #597.

## 2026-12-28 04:07:21 UTC · codex/night-city-character-models at 40832fe5

Pushed 40832fe5 to #597. All 16 checks passed after retrying Migration replay on a fresh runner when Docker reported a registry data limit. Locally added an independent geometry file for each combat machine (40–56 KB compressed), using the existing head, visor, swivel, recoil and rotor transforms. Kept the non-combat car intact. First inventory test caught a missing file mapping, corrected it and added joint and muzzle checks. Lint, typecheck and 19 tests passed (machinePacks). After final light placement and fixture additions, scoped lint and 19 tests passed (machineCheck). Checked old and new rigs in Chromium and WebKit, both drone identities and the moving pivots (legacyThings, mainRigs). The first attempt to click a moving target in the Tower fixture was hidden. The usable target selector reached Magpie. Replayed that input in cast-fight tower. Chromium captured exactly one of two Magpies, WebKit at 390×760 also passed with the hunter file deliberately missing (turnFinal and turnWk).

Next — Replace old skirmish role portraits. Show the active model in the unsaved apartment and the fight’s empty portrait slots while preserving chosen pictures. Then verify role coverage, procedural residents, CI and owner review evidence.

## 2026-12-28 04:15:07 UTC · codex/night-city-character-models at 5b438e4b

Local 5b438e4b contains the machine rigs. Re-rendered all ten stock skirmish WebPs and reframed the small portraits (roleTwo). No replacement of custom or selected art. The local portrait cache is bounded and invalidated by identity or outfit changes. The unsaved apartment now shows the current model, including a wardrobe edit. Empty campaign fight slots for player and companion use the matching game actor. Compared equipped, home clothes, switched role and a local game-style encounter. Echo on Chromium and Ember on WebKit produced identical equipped images across scenes, changed on removing armor and selected the first stock role successfully (cardHomeOne and badgesWeb). Typecheck and 19 focused tests passed. Only the pre-existing Fast Refresh warning on SkirmishHud.tsx (portraitsTS).

Next — Inspect the city’s existing 49 directory portraits, 32 counter drawings and ten regulars against their characters. Carry familiar features, age and unique identity into procedural castings, add variation to enemy and visitor movements, verify both rigs and badges, and finish evidence and CI.

## 2026-12-28 04:30:59 UTC · codex/night-city-character-models at 68069b90

Portrait checkpoint 68069b90 passed 15 GitHub jobs. Base city-block checkout was cancelled and retried. Inspected all 91 residents with cast-study (cityA–G, fittedA–G). 49 directory, 26 shops and 10 regulars have art, six home sellers use the drawn specification. Added 11 original front/profile scans to 44 total, 43 reachable through player controls. Identity now travels on Appearance. Stable traits for strangers, 91 distinct combinations of registration, jaw, eyes, brow and bridge for residents, custom nonplayer likeness respected, zero change to traits of 37 combatants in an independent comparison. All 38 model, card and identity tests, project typecheck passed (cast91b, cast91ts). Visual issues still include too many set hairstyles, uniform expressions, and costume mismatches such as the bartender’s spikes.

Next — Refine expressions, hair, eyewear and costumes on the resident pass, then independent motion for enemies and guests. Recheck visuals, performance, full suite and create the review gallery and reel for #597.

## 2026-12-28 04:40:22 UTC · codex/night-city-character-models at fd2f0270

All 16 GitHub checks passed on 68069b90 after the base checkout retry. Committed the 91 identities as fd2f0270. Added seven alternate styles including a shoulder braid that blends head and chest, swept back and longer loose crops, two sizes of asymmetric curls, high side sweep and a low knot. Five are reached with the mirror’s length controls. Real Studio checks in wave3, coil2, tie1, after adjusting the nape and hairlines. Typecheck and 39 focused tests passed (hairAdvanced). Existing Fast Refresh warning only. Small mesh is 992,118 compressed bytes with the new hairstyles.

Next — Dress the regulars and shopkeepers, close shoulder seams across poses, check the faces as they turn, then movement for enemies and guests. Complete the broader scene, performance, documentation and PR review passes.

## 2026-12-28 04:53:33 UTC · codex/night-city-character-models at 6cc3e658

All 16 jobs passed on 6cc3e658 after retrying a container registry limit on the migration job. Six new textile cuts in tools/art/models, resident-specific selection plus eyewear in likeness/models, and shoulder binding corrections. The eyeglass preview and 91 portrait comparisons are in specAfter, specCheck and finishCityA through G. jointWide and joinAim are posed stress checks only. Corrected a nullable test fixture and verified project typecheck, scoped lint (one pre-existing Fast Refresh warning) and 40 focused tests in eyewearKit. Changes local until next checkpoint.

Next — Match directory opponent paintings to actual default force members. Preserve authored overrides and variation, then finish movement, guest and enemy scenes, performance checks and the review package.

## 2026-12-28 05:01:43 UTC · codex/night-city-character-models at 2401e4a3

Checkpoint 2401e4a3 saved costumes locally. Matched the seven illustrated default opponents to the force factory, including its separate lone / numbered thug and previously unused second Scavver. Player or authored details and later crew members stay independent. Separate plated jaw, better studs, clippered hair. Inspected paintedCrew, paintedCrewB, chromeTeeth2 and the high magnification refBar, faceStart and barEye1 studies. Scoped ESLint (existing Fast Refresh warning), project typecheck and 2,695 tests passed (wardsReady). Separate offline generator check found explicit inherited joints missing from the optional type. Corrected it, added tools/art/models to the normal typecheck and verified modelsTypesChecked. Ready to push these two commits to draft #597.

Next — Keep the approved Solo as a direct comparator. Refine facial materials, roots, shaped clothing, posture, expressions and movement. Verify the real rooms and fighters, phone performance, fallbacks and review package before readying the PR.

## 2026-12-28 05:12:04 UTC · codex/night-city-character-models at 230b92e3

Pushed 2401e4a3 and 230b92e3 to #597 (15 GitHub jobs green, migration in progress at last check). Compared Vex, role and custom heads at high zoom. New eye optics, tapered liner and scars, ear texture, short and full beard geometry and finish. Added 16 front and side measurements per non-Solo plate with a byte-identical rebuild via bun tools/art/models/measure.ts. Applied them before skinning, keeping the approved Solo on his original surface. profileMatch passed scoped lint (existing Fast Refresh warning), typecheck and 43 tests. See barEye2, earD, profilesWk (WebKit neon), roomProfile (390x688 Chromium Metal at DPR2, zoomed Rook followed day/night, route out/back, gl=0, sampled rAF p95 9.7ms, not device performance). The newer artwork lives locally until the next push.

Next — Close the remaining gap with Vex on hair, jackets and the lighting on the smaller poses, then cast movement, expression, actor shadows, phone checks, full suites, gallery and PR. Keep the outfit and appearance choices independent.

## 2026-12-28 05:23:54 UTC · codex/night-city-character-models at 19232124

Local 19232124 for head shape and local hair refinement. Rebuilt the fade and crop with overlapping locks, broke up the perimeter on both densities of curls, added scalp and strand shading and lightweight hair wisps. Split the close files (a buzz cut now uses about 94 KB). shortPass passed tsc, scoped lint (one existing warning) and 43 tests. Chromium orbit captures hairSet1, earCurl3 and crew1. Matching plates to the street figures in who exposed the need for a longer asymmetric cut and slimmer patch. Production is still the independent draft #597.

Next — Refine the distinctive longer cuts and outerwear at combat, portrait and room distances. Then control personality and movement, shadows and phone performance. Full local and remote verification and visual review pack still due.

## 2026-12-28 05:32:17 UTC · codex/night-city-character-models at 92a82e84

92a82e84 pushed and all 16 GitHub checks passed. New local side-part cuts fitted in both directions to seven illustrated characters, new eyepatch and storm collar with rolled edge and dye, hair clearance and spine casing following the back. Chromium captures slashMacro4, storm1 and backs1. cutPass passed scoped ESLint (existing SkirmishHud warning), tsc, 44 tests including parting, patch and player override checks. No changes to game state.

Next — Continue fabric, sleeves and hardware on the street jacket and tailored outfits, then personality and movement, shadows and phone checks. Rebuild the ten role stills, run the full checks, finish review gallery and footage, and ready #597 for owner review.

## 2026-12-28 05:37:30 UTC · codex/night-city-character-models at 93575995

Local 93575995 for the new partings, patch and duster. Local follow-on street jacket has an inset knit layer, folded leather, stitched shoulder panels and a separate zipper/pull. Checked still and combat-ready (zip2Inspect, allRolesCheck and allEnemies0). panelPerf passed tsc, scoped eslint (existing SkirmishHud warning) and 44 tests. The prior pushed 92a82e84 remains all green in #597.

Next — Differentiate Rivet’s and Zero’s goggles, soften the spiked cut and refine the visibly weakest clothing combinations in leadCheck. Then cast motion, room shadows, phone checks, review pack and full validation before owner review.

## 2026-12-28 05:52:02 UTC · codex/night-city-character-models at 4f74adc4

4f74adc4 pushed with all 16 GitHub checks passing. Local follow-on adds mirrored goggle glass and standalone visor loading, spiky and tied hair, a separated suit scarf and tie, workwear and vest. Checked screenFixChk, leadDye, pressedB, collars2, scarves1. finishes found TS2554 in headgear earpiece, restored thicker visor support, regenerated and finishesB passed tsc, scoped ESLint (existing warning) and 45 tests.

Next — Give human cast and guests distinct bearing, expressions and safe motion. Address apartment shadows and camera scale, phone checks, final model review, ten fresh role stills, full local and remote validation, gallery and films. Ready #597 for owner review.

## 2026-12-28 05:58:15 UTC · codex/night-city-character-models at 786b7aa4

786b7aa4 local lenses, hair and tailoring. The local follow-on now animates unarmed residents and all human combatants. Individual clocks drive glances, blink, breathing, brows, cheek and lip shapes, with a focus lock on shots and independent hurt. A fight regression verifies personal injuries, reduced motion and drones. Removed two nonexistent street costume ids after castStride typechecking. castStep 87 passed, then castStrideB typecheck, scoped ESLint (one pre-existing warning) and all 2,703 relevant tests passed. Checked castEyes1, castShiftA, unarm01 and fist0.

Next — Separate a bare fist from a grip, improve contact and silhouette shadows in the apartment, inspect footwear and the remaining weak combinations, review the real phone layouts and scenes, regenerate portraits, run full verification and finish #597 gallery, film and owner review.

## 2026-12-28 06:05:33 UTC · codex/night-city-character-models at 631321f3

631321f3 pushed on #597. Local hand follow-on now opposes both thumbs, articulates a fist independently of a weapon grip and shows the raised fingers on a frightened or yielding rig. Packed the in-plane curl in two spare bytes, retaining 32 bytes per vertex. Reframed real rig joints for inspection in cast-study. First compression pinched the tips; final fistDetail3, fingersOpen, yieldScene and fistAimed checked. flexB passed typecheck, scoped lint (existing warning) and 89 tests.

Next — Fit trainers, heels and raised soles from the costume book, refine boot ground contact, then the apartment shadows. Final mobile and desktop review, new portraits, full validation and #597 owner gallery and film.

## 2026-12-28 06:10:17 UTC · codex/night-city-character-models at 5cbc2dfd

5cbc2dfd local hand work compared with #597 at 631321f3 (15/16 checks passed, service alley before canceled in actions/checkout; after passed). Local footwear follow-on fits boots, flats, heels, trainers and platforms. Authored lights are now attached to each shoe and removed under its own prosthesis. Checked the five looks and full bodies (treads1, treads2, runway1). shoesCheck passed typecheck, scoped lint (existing warning) and 89 tests. nightshoes preloads only with those outfits.

Next — Push both checkpoints, verify the service alley jobs at the new head. Refine softness and contact in the apartment and check real performance. Revisit stance, the fur collar and weak looks, regenerate the role badges and finish the testing, film and gallery for owner review.

## 2026-12-28 06:25:00 UTC · codex/night-city-character-models at 798641be

798641be pushed, all 16 GitHub jobs passed including both Service Alley checks. Local apartment shadows use a two-channel 256² RG8 target, at most two projections instead of ten and separate boot contact. softShadow passed typecheck, scoped lint (existing warning) and 2,709 tests. roomBefore and softA on M1 Pro Chromium Retina both median 8.3ms, shadowWK 13ms, GL0. Phone follow tightened with space for dialogue. lensSuite 323 passed. visitorA/visitorWK revealed a collision so the camera now accounts for dialogue height. Fixers and ripperdocs take their own habits. lensVisitor passed typecheck, scoped lint (existing warning) and 325 tests. visitorB WebKit and visitorSmall Chromium kept heads clear. No physical phone, campaign writes or paid game calls.

Next — Commit apartment and visitor improvements for #597. Exercise appearance, camera, wardrobe, chrome and equipment on both layouts. Review stance, fur and weaker combinations, regenerate the role portraits and complete full checks, gallery and footage for owner review.

## 2026-12-28 06:39:33 UTC · codex/night-city-character-models at d3e90433

d3e90433 pushed to #597, pending CI. lookLive ran 18 local browser checks, 13 passed. Equipment and standalone appearance controls on both layouts ran over 60 seconds. Phone wardrobe missed the 10-second Leave wait but the link is present in the failure snapshot. Saved traces in lookLive/. Real hardware pixelsFast samples after load took 4–6ms for an 800 × 900 close-up. SwiftShader pixelsSlow recorded 562–746ms, including a readback. The original wardrobe holds the room still but equipment and appearance do not. Offline gallery source in /private/tmp/nct-character-evidence-01a2af4d/cast-source, albumLook loaded Vex with zero network requests and indexed 142 entries. No live campaign.

Next — Reduce software rendering cost while preserving full detail. Rerun the failed browser flows and check live playback. Finish collar and stance, then the full cast gallery, portrait refresh, footage, local and CI verification for review.

## 2026-12-28 06:47:17 UTC · codex/night-city-character-models at d3e90433

d3e90433 on #597. Warehouse comparison timed out on main and passed after retry. City block comparison on main was canceled during checkout and is rerunning, both changed legs passed. New preview uses the room's existing mirror pause for all fitting panels and scales to live dimensions. On very slow devices it can rest passive editor motion after three frames below 5 fps until Play. previewSize passed typecheck, scoped lint with the same existing warning and 328 tests. fastPreview passed desktop and phone older-character save/edit/cancel (23.2s and 21.7s). panelPace passed all six Chrome checks across desktop and phone for the inspector, cyberware side and wardrobe, with no changes to timeouts. Together with the unchanged home camera and weapon tests that clears all five earlier misses. Offline castAlbumB rendered 556 pose checks over 142 entries after correcting the drone camera. reviewTouch2 passed offline phone interaction including search, lights and outfit changes. More visual checks remain.

Next — Commit preview performance. Improve pelt and posture, verify the roster and room, then refresh role portraits, finish the gallery and clips and validate #597 for owner review.

## 2026-12-28 06:51:48 UTC · codex/night-city-character-models at b11757ba

b11757ba local responsive panels. d3e90433 all 16 GitHub jobs passed. Rebaked the rolled collars, narrowed the fibre strips and divided their bright tips. Compared furBefore, pileA0, pileB0, pileC0, pileStreet and pileCwk (real WebKit). pileChecks typecheck, scoped lint with existing warning and 90 tests passed. stances shows repetitive resting foot placement across roles. No changes to saves, rules or content.

Next — Push the collar and editor updates. Vary role silhouettes, test movement transitions and regenerate role badges. Complete final gallery, clips, all checks and owner review on #597.

## 2026-12-28 07:03:18 UTC · codex/night-city-character-models at d87715c5

d87715c5 passed all 16 GitHub jobs. Local role posture pass adds ten resting silhouettes, clearance for the Exec’s cuffs and Lawman’s folded arms, planted feet and injury/load checks. Compare stances, postures1, poseWristA/B and poseArcC. contact-all.ts sampled 585 frames in each of 160 combinations with no deep wrist or forearm crossings. weightTests found an unsafe constructed mesh key in a new test, switched to figureOf. weightFix passed typecheck, scoped lint (existing warning) and 94 tests. emberWeight checked phone follow and walk at 8.3 ms median frame interval on M1 Pro.

Next — Commit posture changes. Calibrate pale braid and dyed hair colors against samples, address weaker looks, regenerate role badges, finish offline gallery, films and full tests before readying #597 for owner review.

## 2026-12-28 07:05:51 UTC · codex/night-city-character-models at e9fdb794

e9fdb794 records role postures. The strand shader now preserves light pigment above dark roots and carries contrasting accents through minification. Look at pigment vs pig3 (WebKit), neutralBase/neutralA, emberWeight vs emberShade day, night and walk (Metal), latestE and closeNow. pigCheck scoped lint (existing warning), typecheck and 94 tests passed. The wide inspection also revealed abrupt hairline joins in the two swept styles.

Next — Push stance and pigment changes. Feather abrupt mohawk and undercut hairlines, examine outfits and equipment in the game, rebuild role badges, finish gallery, films, full validations and #597 review.

## 2026-12-28 07:14:26 UTC · codex/night-city-character-models at 90e83069

90e83069 pushed, 15 jobs green and one still running. Local groom update adds combed banks to the two swept cuts and blends the nape, scalp, buzz dye and shading from every angle. Compare fringeBefore, fringeC, napeA through D, buzzE through buzzGt (WebKit). The compact board grew by 15,154 compressed bytes. fringeCheck scoped lint (one existing warning), typecheck and all 94 focused tests passed. Latest lineup also shows similar headgear on two pairs of enemies.

Next — Commit the groom and nape pass. Check Bulwark, Aegis, Ox and Kiln with their equipment, refine their silhouette and run the relevant scene and model checks. Complete badges, gallery, footage, wider checks and #597.

## 2026-12-28 07:23:36 UTC · codex/night-city-character-models at 94654d10

94654d10 local groom. 90e83069 green 16/16 after retry of a 10-minute git fetch timeout on Office before. The masked fighters now have four fitted silhouettes on both tiers. Bulwark wears an offset sight, Aegis a split brow, Ox a welding shutter and Kiln dual filters. Compare helmetsFirst to helmetsC, helmRig (WebKit), plateGuns and plateProps. The board adds 21,584 compressed bytes with separate close-up geometry. helmsCheck found an optional equipment field in the new override test. Guarding the fixture fixed it. helmsFix lint, types and 95 tests passed. platesQuiet 200 card poses, trim unchanged, max error .0121/255, p95 8.2 ms on M1 Pro, versus 4 ms earlier in the project.

Next — Push the helmet fittings to #597. Profile the warm and cold views, including shader and scene load costs. Check gallery framing and combat equipment in real scenes. Finish badges, footage, wider checks and owner handoff.

## 2026-12-28 07:33:54 UTC · codex/night-city-character-models at 8ace99ba

8ace99ba pushed, 16/16 passing. Local Studio and Models changes skip obsolete body and head downloads when the replacement art is complete. netA vs netB cold transfer saved 1.23 MB in club, 1 MB in tower, 1.92 MB with Lawman, 279–313 kB in two apartments. Portrait canvases now also skip board.bin (1.33 MB) unless a detail pack is missing. New tools/scenes/cast-recovery.mjs exercised one missing face, one missing mesh tier, both missing for a single actor, retry isolation and context restoration on Metal and WebKit in drawRestoreB and drawRestoreBWK. lazyLoadChecksB types, lint and 330 tests passed. Two E2E tests waited specifically for legacy clothing requests and now check the actual newer asset paths.

Next — Finish warmLooks on both layouts for equipment and wardrobe. Profile smaller derived texture files and verify image quality against full-source downsamples. Remaining work on gallery framing, badges, films, complete checks and #597 owner review.

## 2026-12-28 07:39:29 UTC · codex/night-city-character-models at 8ace99ba

The wardrobe and equipment browser checks passed on desktop and phone (warmLooks 6/6). Compact texture evaluation measured <0.53/255 mean error for the higher quality setting in both views on Metal Chromium and WebKit, with 95% of channels within 2/255 of the reference.

Next — Compile the most common room surfaces, verify fallback behavior and transfer cost, finish the offline gallery, film the game and check the final build before marking #597 ready.

## 2026-12-28 07:41:30 UTC · codex/night-city-character-models at 04fe9a6c

Nine optional room textures fit the actual GPU cap (compile with bun tools/art/models/room.ts). Measured unique cold character asset bytes in two local phone apartments from netA to netC fell from 3,662,328 to 2,120,632 and 4,331,835 to 2,213,918. Combat uses originals. roomMipChecks passed types, 331 tests and lint with one Fast Refresh warning. WebKit initially served a previously decoded image in missing-small, so cast-recovery isolates fixture URLs and retains the retry URL. drawRestoreDwk and drawRestoreD passed missing small file → full source, missing face, missing tiers, per-person fallback and WebGL restoration.

Next — Inspect the latest close-up faces and silhouettes and address visible weak spots, then update the interactive gallery, film actual scenes and run the full review gates on #597.

## 2026-12-28 07:48:02 UTC · codex/night-city-character-models at b541f5c2

Moved from twisted tubes to three actual crossing bundles on the detailed braids. The scalp now carries the roots. Board braids keep the silhouette and metal bands, +4,576 B in board.bin and +36,701 B in braids.bin. Checked Ember and a dark-haired second face on Chromium and WebKit (plaitFinalWK). braidChecks lint/typecheck and 96 focused tests passed. b541f5c2 is pushed.

Next — Refit the tucked layer to stop hair coming through ears and flaring out over short hats. Base the visible tail on the actual cut. Follow with the gallery, footage and full verification.

## 2026-12-28 07:54:57 UTC · codex/night-city-character-models at 2c8611f3

napeFinal passed types, scoped lint and 97 tests. Durable local fixture checks include all 14 haircuts with Kevlar on both builds and in both geometry tiers. Rider collars no longer lift the cropped layer away from the neck, the hairline follows the ear, and the chosen cut supplies short coils, braids, a bob, long locks or a ponytail under hats. See hatAnglesA/F, curlRearB, rearHeadsA and lengthRear. b541f5c2 16/16 remote jobs passed.

Next — Refine construction, surface and fit of lighter headgear. Finish review footage, the offline cast viewer and full QA before moving #597 out of draft.

## 2026-12-28 08:01:34 UTC · codex/night-city-character-models at 50c1ced4

Leather and Kevlar have distinct fitted crowns and pads, chin straps and condition-linked wear. The engine lists the Bodyweight Suit for the body only. Its existing spine ports remain, its unused cap was removed and the test now checks this explicitly. capChecksA type checking, scoped lint (one pre-existing HMR warning) and 332 tests passed. Chromium inspection in headAnglesB/C and headAnglesDworn, WebKit with smart glasses in headWebKit. 50c1ced4 pushed.

Next — Inspect the shoulder overlap and strap attachment on light armor and finish the hat construction before the remaining cast gallery and footage. Complete browser, build and CI gates on #597.

## 2026-12-28 08:09:51 UTC · codex/night-city-character-models at e634b692

The upper garment now accounts for the actual rest shoulder offset. Soft armor uses the sleeve's surface and joint weights. Leather leaves the existing quilt exposed, Kevlar gains a flexible pad and stitched retention rows. Compared idle, aiming and crouched (armA, armAimB, armFitC, armFitCrouch and vestLookB). Zero changed pixels in Solo's three shoulder crops. guardFit caught two widened joint types in the extracted sleeve builder. Corrected and guardFit2 passed 333 tests, lint with one HMR warning, and types. 50c1ced4 green 16/16.

Next — Finish the unarmored headwear variations against the cast art, then check the hand and prop close-ups, gallery, actual scenes, complete local gates and CI on #597.

## 2026-12-28 08:18:53 UTC · codex/night-city-character-models at 17c2be19

Replaced Ayu’s generic western hat with woven straw, a sun-bleached edge, loose locks and a low shoulder braid from the T9 venue art. Compared ayuLookB–E across the full turn. Tuned shoulder overlap for hide, shirts and tailored coats in yokeScaleA–C, with zero changed Solo pixels across three crops. yokeFit exposed five missing final texture components in the generator. Fixed them and yokeFit2 passed 333 tests, types and lint with the one existing HMR warning.

Next — Refine uniform and street hats, check hands in motion, gallery, in-game films, full local and PR #597 gates.

## 2026-12-28 08:21:57 UTC · codex/night-city-character-models at fcf6c4ac

Fitted a folded olive knit cap to the M6 armorer, shaded silver through his lower beard to match the keeper portrait, and explicitly kept that setting out of player traits. Compared armorerA/B at three angles. Separated the occasional garden hat from the common hat download. knitFit passed 99 tests, types and lint with the existing HMR warning. 17c2be19 passed all 16 GitHub jobs.

Next — Refine movement at the beard and lip, street and uniform headwear and equipment grips. Then finish the gallery, gameplay review, full checks and PR #597.

## 2026-12-28 08:26:38 UTC · codex/night-city-character-models at d398ed72

The beard follows the mouth and cheek deformation. The hairs share a curved growth line, continuous chin dyes and a separate sweep across the upper lip. Rechecked beardBefore, beardAfterA–C and the synchronized expression study beardMotionA. whiskerFit passed 99 tests, typecheck and lint with the same one HMR warning.

Next — Fit Harker, Officer Boyd, Coyote, Diesel and Mercy's headwear and inspect hands, small screens, gallery, actual scene motion and remaining CI on #597.

## 2026-12-28 08:31:16 UTC · codex/night-city-character-models at 9b5a9263

Harker and Officer Boyd now share a small shield motif, on a pressed western hat with stitched brim and a peaked uniform cap. Improved the lens in cast-study to inspect the underside of a moving attachment. Adjusted texture seams and visor seating after serviceA/B, checked from below and above in serviceLow, boydUnder and serviceHigh. serviceFit passed 99 tests, types and lint with the known HMR warning.

Next — Refine Coyote, Diesel and Mercy, then finish grip checks, the interactive gallery, gameplay films, local gates and PR #597.

## 2026-12-28 08:37:28 UTC · codex/night-city-character-models at c08e2be9

Replaced the racing cap and tied cloth silhouettes, added pleats and a pulse to Mercy's fitted mask, and limited the mask shadow to the jaw. Checked wrapViewA/B, mercyC/D and napePre/napeFixed, correcting the chin and hair clearances. Moved glasses to a 124,294-byte file, separate from the 239,794-byte protective headwear. headwearFit passed 335 tests, typecheck and lint with the existing HMR warning. 9b5a9263 passed all 16 GitHub jobs.

Next — Inspect hands next. gripRP1 shows the support hand landing past the pistol grip. Then finish the gallery and gameplay films, full checks and CI on #597.

## 2026-12-28 08:49:01 UTC · codex/night-city-character-models at c98f5f05

Reused the original two-bone solver to fit the drawing pose to a pistol, SMG and long arms. The heel of the palm blends into the sleeve and the thumb moves around the handle. gripFit1 exposed widened test keys. Fixed types and ensured the cast-study prop override replaces a default ready weapon. gripFit2 passed 131 tests, types and lint with the HMR warning. Measured both wrists across five modes and styles including shields and sampled two reloads and finishers. Compared gripL1, gripRP1 and contactA–J. The pushed c98f5f05 passed 16 jobs.

Next — Finish heavy weapons, blades, bow and hand finishes, review actual gameplay and the gallery, run full local checks and CI on #597.

## 2026-12-28 08:58:03 UTC · codex/night-city-character-models at 5b4ff522

Fitted the support and leading hands to the two carrying bars, a bow, hilt and knife, leaving a shielded arm free. Kept the aim axis and solved the overhead roll continuously. In the 16 ms stance probe the SMG's peak single-step palm roll fell from 144° to 32° (snapsA/D). The authored CUT still moves quickly at its first key. Reviewed hiltD and rearD, including thumb placement and sleeve contact. gripFit3 passed 371 tests in 30 files, typecheck and targeted lint with the existing hot-reload warning. No campaign logic or shot timing changed.

Next — Inspect close detail on bare hands and carried props, refresh the offline cast gallery, capture play footage and run the full local and GitHub checks on #597.

## 2026-12-28 09:04:53 UTC · codex/night-city-character-models at 9e18c968

The close camera exposed thin pads on half-open fingers. The original interpolation flattened the curved tips. The hand shader now rotates around each shaft and both sets of knuckles carry the moving surfaces, including a close-only nail bed on bare skin. The vertex stride stays at 32 and the combined packed board and hand models are smaller. Compared tipsA–F, hiltN, handsUpA/B and handIcons on Metal. knuckleFit passed 133 tests, types and targeted lint with one existing warning. Full review of the 37 outfits (garbA–C) showed repeated cargo pouches and boots.

Next — Check lower-body variation against the actual outfit descriptions, refine equipment, then refresh gallery, film play and run final gates for #597.

## 2026-12-28 09:14:42 UTC · codex/night-city-character-models at 3bed676d

Resolved the ten fashion lines into separate top, lower, hat and shoe choices, using the outfit book when there is no purchase. Bodyweight and Metalgear keep their own silhouette. Canonical rows and all ten printed starter packages now work, including Urbanflash, singular Bottom, Tops and the missing separator. No save or rules changes. Shop eyewear has clear frames and the bought brim no longer includes Harker’s shield. Checked mixed purchases and a prosthesis (garbMix/Heavy), street defaults and jewelry (accA–C, chainA). garment1 passed 157. garment2 caught map access in a test. garment3 passed 159 tests plus types and targeted lint (one warning). 9e18c968 passed all 16 GitHub jobs.

Next — Finish lower-body differentiation and prop detail, refresh badges and gallery, capture the actual apartment and combat and run the final local and remote gates on #597.

## 2026-12-28 09:23:27 UTC · codex/night-city-character-models at bc1d5ce8

Added curved thigh plates to heavier shells, split the cargo attachments to clear sheaths and holsters, and fitted boot gaiters or reflective canvas to the appropriate costumes. armLegA–G included crouches, asymmetrical buckles and sleeve contact. gaitersA–C replaced rigid bands with tape attached to the trouser folds. sheathsA exposed the old player gear-case shapes. fieldKit passed types and lint, then exposed an incorrect test assumption (Bulwark carries a holster). Fixed that test, distinguished Ox, and passed 160 focused checks in fieldKit2.

Next — Reuse the fitted pack meshes and replace the ordinary player hip pouch, deck, belt tools, radio and carried shield. Verify mount separation, style details and actual play, then finish photos, films, gallery and PR #597.

## 2026-12-28 09:33:57 UTC · codex/night-city-character-models at ee9fe9aa

Pushed ee9fe9aa. In the worktree, moved player cases, belt devices, sidearms and the stowed home shield onto the fitted mesh. Added a distinct medscanner, contoured uniform holsters, and shared chest and belt clearances. rack1 baked a 52,493-byte detail pack. This is a local cut pending visual and automated verification.

Next — Inspect gear fit all round, check contact on the move, add coverage and verify both renderers before committing to #597. Then review weapon finishes, badges, gallery, video and checks.

## 2026-12-28 09:38:54 UTC · codex/night-city-character-models at ee9fe9aa

rack1–3 and pouchC–L moved all six legacy player attachments to the fitted renderer and the old uniform holster to a leather socket. Switched hard case edges to a second fabric projection, added separate medscanner, belt and magnetic retainers. The overhanging shield splays the sheath out on a walk. Inspected the load in front, rear, profile, walking and crouch cuts. rackSim passed typecheck, lint (one existing Fast Refresh warning) and 400 tests across 32 files. No change to equipment rules or campaign storage.

Next — Resolve weapon edge streaking and check narrow crops including the new splayed scabbard. Then complete gallery, films, final badges, performance, full validation and #597.

## 2026-12-28 09:46:31 UTC · codex/night-city-character-models at 959bd5b8

weapA–D showed smeared weapon tops. Recut the UVs on all bevelled caps and narrow faces, added worn rails, inset ticks and sight glass. The 8:9 mirror clipped the sniper and railgun on the largest example (framingB). It now centres on the projected reach while keeping scale and closeups steady. framingD measured 3 examples × 17 poses × 24 angles on Metal, framingWeb checked 17 × 8 on WebKit. Zero edge hits in either. armsMirror passed 404 tests, types and scoped lint (one warning). The previous push ee9fe9aa passed 16/16 GitHub checks.

Next — Compare the trainers, sleeves and street cloth with the approved Solo and audit body reads at the actual game camera. Then finish badges, gallery, films, validation and #597.

## 2026-12-28 09:56:07 UTC · codex/night-city-character-models at 703fd832

703fd832 is on #597, 16/16 green. sneakA–E showed the old laces and a shin gap. Built two fitted lasts against an original boot and dress-shoe sheet, added raised lacing and a contoured calf join. Room texture 128,774 bytes, omitted for boots, heels and paired replacements. dressWeb verified a cyberleg alongside a moving dress shoe on WebKit. soleFit passed types and lint, 404/405 tests, then soleFit2 passed all 39 model checks after fixing a test that assumed the two styles were in one geometry file.

Next — hipCheck1 shows the hand tucking through the plain fabric on wide frames. Fit pocket openings beyond the cargo cut, improve trouser and sleeve silhouettes, then check roles at room and combat scale. Complete final badges, performance, gallery, films and #597.

## 2026-12-28 10:01:29 UTC · codex/night-city-character-models at 854eb3d5

Fixed the missing hip opening in plain, slim and pressed trousers. The resting wrist in preview and apartment accounts for frame and build, and clears occupied belt mounts on both sides. hipCheck2–8 compared Ember, Rook and Echo in Solo and Nomad rests and with occupied mounts. hemChecks passed lint (one existing warning), typecheck and 407 targeted tests.

Next — Replace the shared suit texture on everyday trousers with dedicated cuts and review the shoulder and elbow in motion. Follow up with phone and room checks, gallery, final badges, films, full local gates and #597.

## 2026-12-28 10:10:19 UTC · codex/night-city-character-models at 0eb249c4

Pushed through 0eb249c4. Migration replay on 52271649828 hit a registry data limit before startup. Local-only carbon and denim WebPs calibrated in tools/art/models/cargo.ts with per-cut trouser materials and separate skirt and footwear draws. Compared jeansA–D on Metal. Corrected a stretched zipper by rolling the fabric around the side of the thigh and moved both knee panels into the bend. Final welt and new coverage test await verification.

Next — Check the latest cuffs at rest and in stride. Validate and commit, then inspect the shoulder and elbow, phone scenes, gallery and films. Final badges, full checks and #597 remain.

## 2026-12-28 10:11:27 UTC · codex/night-city-character-models at 0eb249c4

Jean tests passed with 408 checks across 33 files, typecheck and scoped lint (one existing warning). matchC and jeansE show distinct knees, dark stretch side seam, correct skirt and cyberleg, and no smeared pull in stride. Retried the failed registry pull alone on 0eb249c4.

Next — Review the shoulder, sleeve pocket, rifle carry and exposed ankle in close-up. Recheck phones and rooms and produce gallery, badges and footage before final gates and PR review.

## 2026-12-28 10:17:36 UTC · codex/night-city-character-models at 73bc8f34

Pushed revision 0eb249c4 reached 16/16 after a fresh migration runner. Local 73bc8f34 fits denim and carbon. On top of that, tools/art/models now cuts a shoulder saddle, recessed sleeve pocket, fitted sling and lower cuff. In skirmish moves the two lowered rifle elbow directions clear the stock without moving the grip. Compared shoulderA–B, elbowA–B, holdNew1/3/4/5, holdTop. All six hand checks passed including a new stock-distance test. Awaiting wider tests on this batch.

Next — Verify the sleeve and shoe line across outfit cuts, run scoped checks, commit and push. Finish the downloadable cast viewer, battle and apartment reviews, footage, badges and full checks before marking #597 ready.

## 2026-12-28 10:19:42 UTC · codex/night-city-character-models at 73bc8f34

The shoulder and clearance pass cleared typecheck, scoped lint (one existing Fast Refresh warning) and all 2,744 tests in 178 files (shoulderTests). matchD, cuffD/E compared trainers with tall boots on both frames in stride. The private offline viewer rendered all 556 pose combinations for 142 entries without a failed part, page error or network request (castAlbumC).

Next — Visually audit the 142 portraits and phone framing, then the two real scenes. Finalize the review package, refresh badges, run full local and CI gates, and ready #597.

## 2026-12-28 10:29:40 UTC · codex/night-city-character-models at 8e2445b8

Pushed through 8e2445b8, green on 16/16 GitHub jobs. The available opening sizes in the private viewer showed edge clipping on machines and five overlong silhouettes. The revised short-edge machine projection and inventory framing kept all 142 entries in bounds over 1,464 phone-sized views (albumFramesD). Locally, overhauled long hair, the bob and highlights. Packed interpolated fibre tangents into the existing stride, limited to broad locks. Board growth 13,334 bytes. The first hand test treated all tangent bytes as fingers. Updated its discriminator and added packed-strand coverage. Typecheck and lint passed (one existing warning), all 410 focused tests passed after the correction. Inspected sheenBefore through E and aptCheckA/B (Ember and Rook followed on Chromium/Metal in a 390×765 view, both times of day and return walk).

Next — Compare the default room entrance against Follow and check real combat at phone width, then finish gallery, close-up and live film, role badges and full local and CI gates. Leave #597 for owner review.

## 2026-12-28 10:43:54 UTC · codex/night-city-character-models at c331fc87

Compared aptOpen1 entrance and Follow at night, clubPhoneD and fixed-frame texture trials duelDiffB and duelClothB. Reducing everything softened the jacket. Keep the full face, jacket and weapon in the phone insert and share six small trims with its picker. Added lossless 16-bit windows for triangle and shadow indices, with a wide fallback for an indivisible piece. Local checks in gpuChecks (2,747 passed) and briefChecks (412 passed including the picker), lint and types passed with one existing warning. Chromium/Metal and WebKit simulated missing textures and geometry, retries, phone picker and context loss in recoverTrim and recoverTrimWebKit. Five 390×764 local fixtures in netTrim had no reported GL errors. Club character file sizes 9,386,504 → 8,452,378 bytes and index uploads 28,324,332 → 14,293,680 bytes vs netE. These are request-path sizes and instrumented buffer uploads, not measured phone VRAM or hosted transfer.

Next — Push to #597, check the gallery and phone frames, review current assets at game scale, record studio and gameplay film, refresh badges, then full local and GitHub gates. Owner decides merge.

## 2026-12-28 10:52:04 UTC · codex/night-city-character-models at 33b9c5cc

33b9c5cc is pushed to #597. Local cranial hardware in models/{casting,design,packs} and tools/art/models/{bake,inlays} adds the original combat casting's optics, jaw braces, terminal plates, cheek seams and comms. Boyd gets a radio boom, Deacon a salt-and-pepper beard and asymmetric eye rail. Inspected facesK1–K4 turns, smile and blink. Fixed a test fixture that passed absent gear as explicit undefined. Typecheck, touched lint and 413 targeted tests passed. GPU cards passed with p95 5.5 ms Chromium/Metal, 10 WebKit, 68.5 SwiftShader for uncached poses. GitHub marked #597 conflicting against fresh origin/main f908d0fb (merged #596, #598), so no newer CI result yet.

Next — Integrate main by merge, preserve its retirement of the old fighting board and its new portrait identities. Revalidate the surviving campaign path. Then refine blinks, review all gallery angles, footage and badges. Full local and GitHub gates, owner decides merge.

## 2026-12-28 10:58:55 UTC · codex/night-city-character-models at d77c184c

Resolved all 12 paths in the ordinary merge of main f908d0fb (#596, #598) into d77c184c. Main retired the earlier combat board. Kept it retired, removed its card sheet, adapters and old-board-only tests, and moved portrait verification to lifeCast, the current saved-fight path. Kept both the updated player appearance and the chosen companion art. Preserved main's new contact paintings and tested the numbered profiles without reintroducing the removed generic matcher. Corrected the standing pose to start from REST after the typecheck caught a partial pose. Scoped lint 0 errors, typecheck and 1,909 tests in 129 files passed (integrateB). Six portraits in Chromium, WebKit and Chromium without WebGL. Both engines passed recovery and context loss. postMergeCards verified a wardrobe change and an exact match for Ember across apartment and combat at phone width.

Next — Push merge to #597 and check GitHub. Finish eyelid detail, portraits, gallery and gameplay evidence on the current game. Full checks and owner review.

## 2026-12-28 11:08:08 UTC · codex/night-city-character-models at f367c398

Reproduced an end-of-throw pop while testing the updated hand animation. In a 17 ms frame a late tween could restore the grenade to 97.6% flight after the director had placed it. throw17 failed as expected. Scoped the three handoff samples to their beat without changing timing, landing or outcome. Added the 17 ms case. throwAndBlink passed lint, typecheck and 407 tests across 34 files including this and the eyelid work. GitHub passed 2/2 on f367c398 after retrying a Docker download limit.

Next — Commit the isolated handoff fix and the verified blink, refresh portraits, check apartment controls at phone widths, build review footage and finish the suite.

## 2026-12-28 11:09:50 UTC · codex/night-city-character-models at 42f39721

Gave the upper lids a softer moving fold with lashes on the detail mesh. Both eyes close over luminous optics on either mesh. Rebuilt ten role cards and inspected their crops. BlinkC and blinkSafari show closure. WebKit roleFilmWK matched Rook's equipped portrait in the room and combat, with a different home shirt. throwAndBlink typecheck, scoped lint and 407 tests passed. Private castAlbumK drew 556 configurations, 142 thumbnails, albumFramesK 1,464 full poses at phone aspect with no clipping. controlDeskK and controlPhoneK exercised offline selection, wardrobe, optics, poses and lighting in Chromium and WebKit. The ready gallery and movie still need final review.

Next — Push the new portraits, check the space available to the actor on narrow phones, finish the film and gallery, run complete tests and CI, then leave #597 to the owner.

## 2026-12-28 11:22:48 UTC · codex/night-city-character-models at 0db4cf8b

Pushed 0db4cf8b to #597, 2/2 green. At home the resident finishes the first walk with a planted turn, cleared by a new route or task. Small screens share the walking hint strip with temporary messages, the local preview keeps its extra buttons clear and Follow can show the actor's face. homeLook1 passed scoped lint, typecheck and 403 tests. Inspected the entrance and layout at 14 sizes in Chromium and WebKit (hudE and hudESafari). All six desktop and phone camera cases passed in closeComfort. Moved the phone assertions into parallel reads, verified the updated phone case in closeLayout. The 33-shot reel proof revealed a shirt collar crossing the chest texels in a close-up.

Next — Fit the two short shirt collars and inspect the rolled seams. Refresh the private viewer and footage from the verified meshes, then review game captures, complete regression checks and leave #597 ready.

## 2026-12-28 11:31:44 UTC · codex/night-city-character-models at 0fde34dc

The home changes at 0fde34dc are on #597 with both jobs green. Rebuilt the two crew necks so the collar and skin meet above the shirt. Bound the sleeveless openings, rounded the shoulders in aim, and raised the two steel tags and chains off the ribbed shirt. Compared topsBefore, shirtA–E, shirtD and tagRaisedE on the two frames in rest and aim. shirtSweep passed typecheck, scoped lint and 408 tests including both levels of detail and the collar UV boundary. The extra chain geometry stays off the board.

Next — Try a small matching face in the existing aiming panel using only already loaded assets. Keep the current controls and measure at phone width before accepting. Refresh gallery and film, full checks and owner review.

## 2026-12-28 11:42:50 UTC · codex/night-city-character-models at 32ce1c40

Both jobs passed for 32ce1c40 on draft #597. The selected target now gets a detail from the live wardrobe or the machine's visor, cached in the current troupe between frames. The actor follows trueId during squad control. Reproduced a 61 px WebKit pan of the HUD on the Magpie target and removed the fixed screen's scroll range. targetNarrowB (WebKit, seven sizes) and targetWideC (Metal, five sizes) round-tripped Saint → Bulwark → Saint with identical pixels on return, no added character requests or WebGL surfaces, and the same six damage. targetApple verified the two Magpies and one capture with the HUD anchored. No portrait in short landscape. targetCheckB passed typecheck, scoped lint with one existing Fast Refresh warning and all 408 tests. New cast-fight.mjs option targets reproduces the checks.

Next — Refresh the owner’s offline cast study and record the fitted characters in action. Finish local checks, add PR images and verify #597 against main before owner review.

## 2026-12-28 11:48:05 UTC · codex/night-city-character-models at ccf1917e

ccf1917e is on #597. Owner files Cast.html and Cast.mp4 are local only. castAlbumM drew 556 configurations and 142 thumbnails. albumFramesM checked the silhouettes of all 142 entries through 1,464 phone arrangements, no edge cuts. Controls passed in desktop Chromium and in reduced-motion phone Chromium and WebKit (releaseDesk, releaseMobile, releaseWK), offline. Reviewed proofC, corrected Mercy, Rook and Zero in proofD. filmCast produced 1,839 frames at 1920 × 1080, 30 fps. ffprobe confirmed 61.3 seconds, H.264. GitHub migration job 161703533194 failed before SQL at Docker pull due to the registry data limit. Wait for its companion and retry on a fresh runner.

Next — Run the local desktop and phone regression suite, inspect game captures, check recovery and asset cost, finish the review notes and validate CI on #597.

## 2026-12-28 12:02:50 UTC · codex/night-city-character-models at ccf1917e

The failed migration job passed on a fresh runner. Both checks green on ccf1917e. Local lookFull is still running the 78 desktop/phone cases in seven suites with one worker at port 5837. The first 35 passed including axe, reduced motion and cutting out of the insert. Desktop wardrobe took 1.9 minutes and the rifle case nearly two minutes under SwiftShader. A trace showed repeated multi-second interactions on the picker. The role portrait and board currently animate together behind the file. No code edits during this run. Prepared local-only matched comparison bundles from the actual main f908d0fb and this PR under cast-source.

Next — Finish lookFull, measure simultaneous picker and board work, verify any improvements on both renderers and check the three unsaved player demonstrations. Finish imagery, the gameplay film, full build and test gates and mark #597 ready for the owner.

## 2026-12-28 12:18:55 UTC · codex/night-city-character-models at ccf1917e

lookFull passed all 39 desktop checks through the keyboard ending. Phone cases for implants, weapon swaps and all 23 Life portrait tests passed through 66. No runtime edits during the run. Captured matched day views at 22 degrees from f908d0fb and the working branch plus both sides of all 14 cuts. Verified and shared Daylight.webp. The first unshared picker comparison selected the named fighter Rook instead of the player example Rook. Changed the capture script to use the player’s own example first, pending recapture. The standalone gallery handles the two through separate IDs. Preparing context recovery and GPU checks for the role picker and the apartment mirror.

Next — Finish phone checks. Recapture player Rook in all three sets. Measure the role picker, test WebGL loss in the mirror and confirm improvements. Finish gameplay footage, working links and docs. Complete local and remote checks before marking #597 ready.

## 2026-12-28 12:25:19 UTC · codex/night-city-character-models at ccf1917e

Phone cases through 70 passed. Phone wardrobe case 71 exceeded its 120s test budget on reopen after saving and reloading. Trace shows 13.2s and 12.9s to press Wardrobe at the two cold room starts, 13.7s to pause the walk, 16.7s to press Wear this with live combat motion, then another 7.1s to mount the second canvas. Desktop passed narrowly. Phone shot and accessibility case 72 passed. No game edits during the run. The remote has two passing CI jobs at ccf1917e.

Next — Save the failed trace when lookFull finishes. Cover the room during lazy import and keep animations from starving controls. Rerun both wardrobe projects with the same timeouts. Measure picker and lost context behavior before and after, retest the touched screens, finish game film and PR.

## 2026-12-28 12:36:34 UTC · codex/night-city-character-models at ccf1917e

lookFull on ccf1917e exited 1 in 44.9m with 76 passes, one phone keyboard skip, and one timeout during Reset on the phone wardrobe after reload. Copied its trace before the next run. The role menu paints the full board and copies a 1024 square figure sheet 183 times in a two-second Metal sample. lostOld reproduced a mirror that cannot recover WebGL. Matched comparison checks cover 27 pairs across 12 people and six widths. Confirmed the Rook example uses the saved player traits. A local documentation refresh is in progress. The owner moved #597 out of draft during this run.

Next — Apply menu and mirror performance work and check recovery, rotation, pause and swaps. Recheck both projects with the original limits. Finish evidence, broad regressions, local game clips and verify the remote PR. Keep the owner’s merge separate.

## 2026-12-28 12:49:21 UTC · codex/night-city-character-models at ccf1917e

Recovered lost GPU surfaces in both Chromium with Metal and WebKit, including switching roles while lost. The mirror pauses the room during its load and leaves time for UI on very slow renderers. Both original 120 s wardrobe scenarios passed on rerun. The role picker draws directly at display density and pauses the board between changes. Captured all 640 samples of ten role flourishes at four widths with no edges cut. Typecheck, lint on the edits, 409 likeness and related tests and the final 290 skirmish checks passed. Eight gear and gesture panels are local. In the home capture, the hand height assertion had mistaken two stationary role gestures for a guard. The probe now checks walking mode throughout and hand swing during sustained movement. Two round trips passed.

Next — Finish the play footage and review boards, rerun affected flows and repository checks and verify GitHub on #597. Owner controls the merge.
