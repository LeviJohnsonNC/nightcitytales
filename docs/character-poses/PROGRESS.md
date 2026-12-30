# Character posture and movement

`codex/cast-body-language` from main `c4896d2b`. Make the cast look confident and at home in their gear in the creator, apartment and fights. Preserve faces, saved appearances, authored interactions, hit timing and rules.

## 2026-12-30 00:24 UTC

- Captured the starting point in unsaved creator, home and fight fixtures on three custom characters. Checked standing, walking and armed studies. A hand can float over the fly, chins tip up, some feet barely take weight and long guns push the firing elbow out.
- Next, solve the weight shift, torso and arms together. Inspect gestures, locomotion and weapon handling through the same rigs. Compare the cast from matching views and verify the shipping screens, browser tests, unit suite, types, lint and build.
- No blockers. Review and merge stay with the owner.

## 2026-12-30 00:32 UTC

- Local rig pass in `play/people/skeleton`, `skirmish/figures`, `likeness/models` and `home/stage/person`. Opposing hip and shoulder tilt, height from leg reach, free elbows from shoulder width, jacket contacts and pocket hand rotation. The apartment Solo now uses the same stance and gesture timing as the preview.
- The initial radio pose missed the wrist clearance test. Releasing the pelvic tilt as the actor comes up to the earpiece fixed it. All 387 figure and likeness tests passed. Rendered 138 identities, 80 Role, frame and attitude combinations and 20 outfit examples in local Chromium. First inspection found high jacket hands still holding air on some outfits.
- Next, check joint travel through the cycle, refine contact and silhouette, then walk and combat. No hosted saves or deployment.

## 2026-12-30 00:38 UTC

- Standing checkpoint. The free boot steps in and forward. The hip over the resting leg drops and the shoulders stay open. The hand by the pocket follows the trousers. Folded arms, clasped wrists, lapels, a free holster and the apron each have different contacts.
- A 36 Hz sweep of the drawn joints found a nearly 180° forearm reversal during the Nomad's reach and an inherited combat bounce on four residents. The wrist now goes around the shoulder. Repeating the sweep over 135 human looks and 80 custom combinations gave a maximum Nomad frame turn under 23° and less than 0.1 mm ankle lift throughout the standing cycle.
- 649 tests passed across home, figures and likeness, including the new `posture.test.ts`. Typecheck passed before adding that test. Remaining checks include motion through starts and stops, armed stances, final local fixtures and the full gates.

## 2026-12-30 00:47 UTC

- The walk now transfers weight over the planted foot. Shoulders lead the arm swing. Hands let go of pockets as the forearm moves. The leg reach limit runs after the pose springs so both boots keep their intended contacts.
- Sampled 117 character variants starting, walking and stopping at four speeds up to 1.95 m/s, at 60 Hz. Worst planted pivot residual fell from about 49 mm to under 4 mm. Peak wrist turn during the first step fell from 82° to 23°. The 654 home, figure and likeness tests, targeted ESLint and typecheck passed.
- [Draft #628](https://github.com/LeviJohnsonNC/nightcitytales/pull/628). Next, combat guards, movement, expressive gestures, visual comparisons and full gates. No blockers.

## 2026-12-30 01:00 UTC

- Walking saved at `c2ccb8f6`. Reworked ready guards and the unarmed stand-down, including two-handed sidearms, rotary and blade grips, heavy carry, bow, claws and boxing. The target for a resting grip follows the jacket through a turn. The head counters that turn. Attack, aim, shield and hit clips remain intact.
- The first animated sweep found the stock crossing a sleeve during a glance. The next covered 171,200 samples of 214 unshielded variants across 15 weapon grips and bare hands. Minimum rifle clearance in that sampled check was 12 mm. Adjusted tight elbow positions for the sword and bare-handed guard after that sweep.
- The previous grip test relied on the old, fully extended arm. Kept that low pose as a separate regression case, also checking support and elbow bend on the raised carry. Skirmish, likeness and home passed 920 tests, plus typecheck and targeted lint. Next, running, cover, live close-ups, gesture review and final gates. No blockers.

## 2026-12-30 01:08 UTC

- Guards saved at `6bc868a5`. The aim spring now brings the fitted cheek towards the stock with separate scope, launcher and visor clearances. The trigger wrist pivots around the first knuckle while the elbow tucks. The action, recoil skeleton, muzzle, camera and hit coordinates keep their original frames.
- Checked local fight inserts on Koa and Ember, four study looks across eight weapon types, standing and half-cover, including helmets and close finger views. All 34 grip and physical tests, targeted lint and typecheck passed. A 60 Hz sprint probe caught elbow flips in lowered runs. Next, address the sprint and cover, then inspect the remaining gestures and rerun the full gates.

## 2026-12-30 01:21 UTC

- Sights saved at `5d83850a`. Sprinting now rolls through the soles and drives the shoulders over the front knee. The first step eases the guard open. The last one brakes the outswing. Both palms stay with a two-handed weapon. Blades clear the rim of a shield.
- Compared side and three-quarter renders. Sampled 631,040 frames at 60 Hz across 116 unshielded variants, 16 weapons and bare hands during launch, sprint and stop, including crouched travel. In steady running, the largest sampled turn of a wrist, elbow, shoulder or grip was under 15° per frame, with planted sole height within 2.5 mm. A further shield sweep caught an unarmed elbow flip. After revision, all seven tested shield holds passed a 22,400-frame sweep.
- 929 skirmish, likeness and home tests passed, then 56 affected tests after the shield adjustment. Targeted lint, typecheck and diff check passed. Next, cover, home gestures, comparisons and full gates. Watch local disk headroom during renders and builds.

## 2026-12-30 01:32 UTC

- Sprint saved at `6ddb8069`. Cover now keeps a hand on each required grip, the face above or beside the barrel and the blade in front of the wearer. A character without a weapon raises both palms over their head when hunkering. A lost shield releases the off hand. The raised knee lifts the duster.
- The first cover pass caught a rifle stock sweeping across a sleeve, and the duster test found a knee brushing a panel. Preserved the original clearance threshold, extended it to hunker, low aim and tall cover, and inspected both models. Fitted 60 Hz checks across 117 unshielded variants in nine successive states, 16 weapons and bare hands (716,040 samples) peaked below 24° per frame. A separate shield pass sampled 25,200 frames. The stock can still touch a padded shoulder on the lift. A short arc makes more room for the upper arm. Settled aim, authored attacks and shield marks keep their geometry.
- Typecheck, targeted ESLint, the 98 figure, hand and posture tests and the wider 931-test skirmish, likeness and home set passed. Next, role gestures, home activity, comparisons, browser checks and full gates.

## 2026-12-30 01:47 UTC

- Cover saved at `9f173ddc`. Reworked the Role gestures at hand level. The Tech releases the switch between taps. The Fixer supports the elbow, the Lawman's off hand clears the coat and the Nomad reaches around the shoulder. The Netrunner taps lit keys and the Media focuses a viewfinder between both hands. Each projection draws one depth-tested quad only during the gesture, with no combat, reduced-motion, injury or shadow pass.
- Inspected all ten Roles in Chromium and the foreground effects in WebKit. Repeated 842 standing frames at 36 Hz on each of 135 human looks and 80 custom combinations. No limb changed by more than 23° per frame. An existing test caught a finger overcurl on the Rockerboy, fixed in the gesture. All 1,030 focused tests, typecheck and touched ESLint passed.
- Next, check apartment actions against furniture and handheld props, capture the three surfaces, complete the wider checks and publish the review. No gameplay changes.

## 2026-12-30 01:57 UTC

- Gesture work saved at `e2563e43`. Replaced the identical chair pose and floating arm with a forward lean, a seated weight shift and a crossed ankle where there is room. High backs, desks, stools and the lounge chair need different clearances. Room height now accounts for the actor scale. Hands meet the keyboard and bike bars and release as the actor stands. Reclining head and hip motion now blends through the transition.
- Inspected local game renders with the actual furniture at two angles and repeated key shots on a second body. A 259,072-frame sweep at 60 Hz found a short rider using the wrong pose. After the fix, no seated activity loop exceeded 8° per sampled joint per frame. The entry and exit peaks were under 28°. Fourteen new tests at 155 and 200 cm passed. All 1,044 focused tests, typecheck and touched lint passed.
- Remaining work includes the standing actions. A second sweep found turns of over 140° in the hand or forearm entering and leaving the call and shower gestures. These require a path around the shoulder. Then verify props, run the full gates and prepare visual review.

## 2026-12-30 02:07 UTC

- Seating saved at `9bcd53c6`. Visitors fold their arms to listen and open a hand to talk. Calls, washing, work at the bench and kneeling use the eyes and shoulders. High reaches travel around the shoulder on the way in and out. The dance has three 16-beat phrases, with weight over a planted foot and the hands following the hips.
- Checked 163,744 standing activity frames across eight builds, plus 159,840 frames leaving at different times. No sampled joint turned more than 20° in 1/60 s. Inspected the visitor poses and dance in game. All 1,054 focused tests passed, including ten more pose checks. Types and targeted lint passed.
- Next, put props in contact with the fingers and align gaze and timing. Check the full cast, game views, repository gates and review assets.

## 2026-12-30 02:22 UTC

- Social gestures saved at `00e35de3`. Fitted both hands to the guitar, joined its loose hardware, and anchored a strap over the shoulder. The book comes up into view, the cup tips to the mouth and the picking, stirring and pouring hands follow arcs. Tracked finger extension through the end of a gesture.
- Inspected home renders from front, oblique and rear angles on two builds. Sampled 41,760 contact frames across eight builds at 155, 180 and 200 cm. The cup rim met the mouth target while held, with a small allowance for facial variation. Rechecked entries, loops and interrupted exits. All 1,058 focused tests passed, plus types and touched lint.
- Next, review the whole cast in context. Verify motion, browser fixtures, the full repository gates and the merge base before marking the draft ready.

## 2026-12-30 02:36 UTC

- Prop work saved at `71e6a31d`. Inspected the 138-look cast across seven views and three custom builds across all three game fixtures. Follow-up work brought the belt wrist onto the rotating pelvis and aligned the relaxed fingers along the pants.
- Repeated the 215-subject standing sweep with the updated hand anchors. Peak change was under 23° per frame at 36 Hz. All 424 targeted tests passed, plus typecheck and touched lint.
- The deltoid still pinches when aiming, particularly side-on. Next, address this in the shared mesh, repeat the visual checks, prepare a motion review and run the full gates.

## 2026-12-30 02:47 UTC

- Belt work saved at `77a6ee1e`. Fitted the raised shoulder over a rotating arc between vest and arm. Used two existing bytes per vertex and kept the sewn boundaries fixed. Rounded the elbow through a bend and joined both cuffs to the wrist. Reversed the inward-facing left leather band. Both delivered body files reproduced identically on a second bake.
- Compared the reach in Chromium and WebKit. Added mesh checks for both tiers, wrist weights and normals. The first focused run caught an expectation that only fingers could use those bytes on the body. The test now validates the shoulder tag and bone pair as well. The repeat passed all 1,061 tests in 59 files, typecheck and touched ESLint.
- Next, resolve abrupt rolls in combat actions. A 51,298-frame sample found several arm changes of over 170° in one frame, including the guard arm during a punch. Preserve impact timing, then finish the cast review, motion reel, full checks and PR.

## 2026-12-30 03:14 UTC

- Fitted shoulders and cuffs saved at `11a56332`. Kept one hinge for both halves of a folded arm and constrained the wrist at the inner reach limit. Reworked windups, hits and recoveries, including both hands on the sword through the cut. Carried the guard through jumps, slides, dodges and stumbles with weapons. Added tests for hand and hip travel, the guard, strike positions, elbow length and fitted grips.
- Replayed 47 action and loadout combinations over 215 looks at 60 Hz (848,390 frames), then the four evasive moves with 16 loadouts (946,000 frames). Largest sampled turn in each set was under 46° and 41° respectively. Pistol reloads were the fastest hand change. Existing hit tests passed.
- The first focused run caught four failures as sleepers sat up. The hand now goes over the chest. Reran 259,072 furniture frames and 305,532 interrupted exits. The next run passed 1,068 tests, typecheck and touched lint.
- Next, fix props in actions that need a free hand. A separate stress pass on utility actions found overlap and palm flips when gear is equipped. Then complete the review, full gates and PR.

## 2026-12-30 03:33 UTC

- Strikes and evasions saved at `388de19a`. Separated supporting palms from held gear during calls, field medicine and reaching. Gave the firing hand an outside carry, kept the elbow low at the earpiece and used the existing belt and back mounts during two-handed tasks. Mirrored devices clear the correct arm. The visual grip can travel independently of the director's marks.
- Reviewed the rifle, bow, rotary, knife, sword and sidearm in Chromium. A 4,723,120-frame utility sweep caught two abrupt knife turns as the hand released. Kept the blade upright and repeated the nine heaviest cases (193,285 frames, peak under 47°). All 1,072 focused tests, types and touched lint passed before the final release adjustment, then 47 direct tests and touched lint passed again.
- Next, smooth weapon exchanges. At 60 Hz a first check across weapon pairs and two looks found up to a 27 cm hand jump, with the rifle crossing the face during a draw. Finish the cast review, full gates and PR. Disk space fluctuates. Keep existing captures intact and encode new motion directly.

## 2026-12-30 03:47 UTC

- Utility actions saved at `1ce674c9`. The repeat over 4,723,120 utility frames stayed under 47° per 60 Hz sample. Weapon changes now share the belt, sling and sheath transfers in the creator and on both sides of a fight. The camera lets go of the empty hand. The shield stays up. The exchange still lands at 135 ms on the combat clock.
- The tests exposed a 5 cm shield excursion, then the cast sweep found a support hand pulling back during a launcher draw. Kept the height of the shield guard and gave every incoming two-handed grip its actual receiver as a hand target. Reviewed the draw from the side in Chromium. Temporary disk exhaustion interrupted one test pass. After space returned, all 1,075 focused tests passed. Preserved existing review images.
- Reran the 2,519,384-frame exchange sweep with the new wrist target. The largest end-of-draw step was 59 mm, down from 149 mm. At the exchange the largest turn was under 19° in a 60 Hz sample. Touched lint, types and all 1,075 focused tests passed again.
- Next, refine jacket and accessory contacts spotted in the close views. Finish the cast comparisons and full gates.

## 2026-12-30 04:06 UTC

- Shaped the upper arms and forearms to each build while leaving the wrist and armhole seams pinned. Eased the waist pinch on the fitted tops. Moved the Media hand up to the camera strap and the Tech hand to the tool pouch. The pouch test now follows the moving belt, while the lapels and strap still follow the chest.
- Rendered 168 frames in Chromium on Metal. Compared the posed vertex positions along 672 seam loops on eight builds in portrait, room and board views, including stride, sprint, cover and aim. Maximum opening under 0.001 mm. Formatting, lint on touched files and types passed. Disk pressure interrupted a forked test run. All 1,075 focused tests passed with two worker threads.
- Next, fit both trouser pocket openings, verify the free hands on wider builds and check the first step into a walk. Keep all review files intact. Finish the comparisons and full gates.

## 2026-12-30 04:22 UTC

- Arm and waist fit saved at `5c9eadcf`. Both trouser openings now move with the signed hand contact. The lining falls into the opening and the thumb stays outside. A hand on the tool apron leaves both trouser pockets closed. Both new model packs matched a second bake byte for byte.
- Checked the moving hand, belt, zipper and holster on Chromium's posed vertices. Adjusted the lean fits and brought the wrists back in line with the forearm. Two equipment tests then caught a loss of clearance on Solos and Nomads. Allowed for the full height of the pistol grip and reviewed 18 outfit combinations, with both equipment assertions intact.
- WebKit on Apple GPU passed all 672 seam loops in the same 168 poses. Reran 215 looks through idle and four walking speeds including starts and stops. Largest resting turn was 26.1° at 36 Hz and largest first-step turn was 22.7° at 60 Hz. Types, formatting and touched lint passed. 1,077 focused tests passed.
- Next, carry the role-specific silhouettes through worn armor. Finish live scene comparisons, motion review and full checks. Local disk pressure remains intermittent. All test images are preserved.

## 2026-12-30 04:35 UTC

- Fitted unarmed rests to sleeve and strap bulk, including loaded guests. Hands on gear roll onto their contact, then ease off on a gesture or first step. Techs check the opposite sleeve, Lawmen fold an arm and Solos keep the draw hand clear. Body, pocket contact and wrist position all follow the same spring.
- Reviewed equipped silhouettes in Chromium. Sampled ten roles, eight armor types and three builds through 202,080 resting poses and 345,600 walking poses including starts and stops. Largest wrist step at 60 Hz was 18.2° on departure and 22.6° stopping. Repeated rest cycles across all 215 variants. Largest turn at 36 Hz was 26.1°.
- Types, touched lint and formatting passed. All 1,078 focused tests passed. Next, inspect the paired motion reel, repeat the full cast and in-game captures, and run the full checks.

## 2026-12-30 04:42 UTC

- Sleeve and strap contacts saved at `8f00f31e`. Repeated 966 renders of 138 identities and all nine desktop fixture runs. First movement draft rendered. The creator view showed a step at mid-thigh on some physiques. The close combat camera also showed space behind the firing hand.
- Blended build fitting from the whole pelvis into each upper leg, with a matching change to the surface normal. Checked the old and new thigh silhouettes on eight builds. Inspected 20 outfits in standing and walking poses on Chromium and in low, hunkered and running poses on WebKit. Added both delivered mesh tiers to a regression check that the taper finishes before joint ownership changes. 372 likeness tests, types, touched lint and formatting passed.
- Next, inspect finger contact on the held weapons, then refresh the review and full checks.

## 2026-12-30 04:59 UTC

- Thigh fit saved at `7a17b9e3`. Reworked the support palm, thumb and firing grip. Reached forward on the short sights with both arms and kept the muzzle effects on the model. Removed the wrist collapse when a turned palm meets a leather band.
- Confirmed the changes in the actual local fight close-ups with rifles, both pistol sizes and an SMG. On 48 rendered wrist bands in WebKit the worst loss of radius was 2.37 mm. Checked 288 arm configurations and repeated the 60 Hz attack, movement, cover, utility and exchange sweeps. Largest sampled change on the 2,519,384 exchange frames was 51.8° on a draw, under 19° at the actual handoff. All 1,081 focused tests, types, touched lint and formatting passed.
- Next, review the full movement sequence and cast, then refresh the review and run final checks.

## 2026-12-30 05:06 UTC

- Saved the combat hands at `8d6f6743`. Reviewed the second motion draft. Close profile turns on eight builds exposed a round cap and a pinch before the biceps, most visible on the leanest arms. Fitted the sleeveless armhole to the shoulder and eased the transition down the arm to the elbow. Kept the crest and width on heavier builds.
- Compared four angles on the eight builds with skin and with a cyberarm. Repeated 168 posed smoke renders on Chromium with two natural arms and 168 in WebKit with a cyberarm. Largest gap in 1,344 seam checks across the three model tiers was below 0.001 mm. All 373 likeness tests, types, touched lint and formatting passed.
- Next, relax the elbow on the pocket side and review movement, then finish the comparisons and full checks.

## 2026-12-30 05:26 UTC

- Saved the armhole changes at `9f0bbf84`. Dropped the free elbow, angled the other elbow back and fitted cuff, pocket opening, thumb and fingertip to the wearer's waist. Jacket hems gather over the hand. Switched the bartender, shopkeeper, evening and Mercy to rests on the actual clothes.
- Checked 415 tagged finger views of 83 wearers, 600,600 frames at rest and 655,200 frames through starts, strides and stops. The new service and waist tests passed. The wider run caught an obsolete expectation for a flat index at the pocket. Updated it to check the hooked index and seam contact. All 29 tests in that file passed on the rerun. Types, touched lint and formatting passed.
- Next, anchor the skirt waistband through long steps, repeat the wider tests and finish the side-by-side captures and full checks.

## 2026-12-30 05:31 UTC

- Hand rests saved at `d0a254d9`. The skirt used to move its waistband with each leg. Fitted it to the pelvis and let the front and back of the hem follow opposite legs. Verified the weights in both delivered meshes and inspected 62 final walk and combat views of Noor and Meiling across Chromium and WebKit.
- All 1,085 focused tests, types, formatting and touched lint passed. Captured the seven studies for all 138 cast examples, plus the live creator, home and combat for three player looks. Some of the isolated studies need extra room around a boot or muzzle in both versions. Reframing those in the review camera.
- Next, integrate new main work without losing either handoff, check the shield carry, finish the review, and run full checks.

## 2026-12-30 05:41 UTC

- Skirt fit saved at `6763a64b`. Integrated main through `487101d5` in `87387817` and kept the current handoff from each branch. Separated the shield attachment from the live guard. Lowered the pistol elbow, moved the shoulders behind the panel and let a bent arm absorb the dip on a wounded sprint.
- All 1,088 focused tests passed with current main, plus types, touched lint and formatting. The board and detail bakes match byte for byte. Checked 264 shield views on twelve wearers in Chromium and WebKit and 304,800 frames at 60 Hz. The lowest estimated rim height during an injured run improved from 43 mm below the floor to 31 mm above it. Tests also check the actual delivered rim at both resolutions.
- Next, verify the final cast comparisons and movement reel, run full project and browser checks and update the review. Main stays with the owner.

## 2026-12-30 05:49 UTC

- Shield fit saved at `afce9783`. Full suite passed with 7,586 tests in 521 files. Types, changed formatting and lint passed with 16 existing warnings. Updated a stale browser assertion to expect the new cache keys on the three rebaked files and the existing versions on the others. All four desktop and phone equipment cases passed in isolation.
- Captured 966 matched studies for 138 characters and 27 pairs from the game. All studies differ and keep the figure inside the frame. Recorded 13 movement comparisons and both angles of 13 apartment activities on the three players.
- Next, finish the cast viewer, verify the browser suites and production build and give the owner the final comparison and PR.

## 2026-12-30 05:55 UTC

- Pushed the equipment assertions at `a7fd1b43`. Verified browsing, filtering, apartment actions, side-by-side and wipe, chapter jumps, half speed and phone sizes in Chromium and WebKit. The local gallery uses MP4 or WebM depending on the browser. The silent video decodes through all 1,669 frames.
- Main advanced through #629 and #630 to `cac972d7`. Preserved both handoff entries and verified the merged director still has the new cover and pin events as well as the pose branch’s weapon exchange. Stopped the superseded browser rerun so the combined code can be checked together.
- Next, verify the integrated tree including the new apartment and combat code, production build, review notes and final GitHub checks.

## 2026-12-30 06:05 UTC

- Main integration `270bcacb` pushed, conflict cleared. Its 7,648 tests, types, formatting, lint (14 unrelated warnings) and production build passed. Checked 5,459 public files against the output. The local production test host returned the whole movie for a byte range. Rechecking late fixer playback with correct partial responses. One short layout check also needs review.
- Added a reproduction of cancelling a sit or sleep during the approach. It jumped 59 cm on the crate or 139 cm on the mattress. The same clock now runs back along the unfinished movement and accepts a new destination, including in reduced motion. The 32 activity tests, lint, types and formatting passed. Switched from a partial sit to a partial sleep and back to sitting and standing in the live apartment. Largest return step was 34 mm across Chromium desktop and WebKit phone layout.
- Next, finish the repeat exports of the small wardrobe and combat pictures, verify the final builds and browser suites and put the comparison in the PR. Offline review stays local.

## 2026-12-30 06:24 UTC

- Pushed the apartment fix at `3c861441`. GitHub CI passed. The integrated tree passed 7,652 tests in 526 files, typecheck, formatting and lint with 14 existing warnings. The local Chromium run passed all 51 applicable tests across creator, likeness, equipment, wardrobe, home camera and combat. Eleven browser cases are explicitly limited to one project. The three earlier production failures passed with a range-capable host.
- Verified missing model and texture recovery, context restoration, portrait fallback and target changes. Checked the three players across the three live screens at a WebKit phone size. The second silent recording shows the UI in the creator, apartment, mirror and combat. All 711 frames decoded. The recordings and interactive cast viewer stay local. The compact comparison images and review instructions go in the repository.
- Both exports matched on all 30 WebPs. Five of ten combat portraits changed. In 60 more WebKit views, found the still editor, equipment viewer and outfit previews kept a straight-arm stance. Fit an open stance for inspection with the same weight and keep the hands clear of the gear. Then regenerate the 20 outfit pictures and finish performance, production and PR checks.

## 2026-12-30 06:39 UTC

- On top of `3c861441`, the editor and gear view now borrow the weight shift from each Role while leaving the hands clear of equipment and keeping the head facing the lens. Checked 201,465 frames across 1,815 looks and loads and 84 WebKit views including all eight deployed mechanisms. All 42 posture tests passed. Compared four stills on two frames and three outfits. Chose a relaxed pocket hand for the clothing cards. New exports pending.
- Two timing runs at phone width initially put the close-up median at 15 ms versus 10 ms. Repeats in both directions changed those numbers with very similar frame counts. Instrumenting joint and draw calls found small differences. Removing the arm corrections in an isolated run did not explain them. Kept the detail. A tall pose on desktop could grow the board upload to 1024 × 1024 for a patch 515 pixels tall. Added an intermediate step with space for motion. All 18 figure tests passed, including growth and cap tests. Checking the actual size change during return to the board.
- Next, finish exports and timing, save the changes, then check the complete suite, production, physical assets and PR. Local browser sizes only.

## 2026-12-30 06:51 UTC

- On `f116f625`, all 7,664 tests in 526 files passed, along with typecheck, formatting on the changed code, lint (14 existing warnings) and [CI](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/52696642855). Confirmed a real combat sheet at 1024 × 640 after a turn at 1389 × 812, with 37.5% fewer upload pixels than the previous 1024 × 1024 step. Watched the return to the board, sword and feet across four window sizes.
- Four saved appearance and four equipment checks passed locally across WebKit and Chromium, desktop and phone layouts. The first launch used the WebKit cache for both engines. Reran just the four missing Chromium cases with its own installation. Verified a changed look survives reopening against a simulated save. The reduced-motion equipment comparison found 76 silhouette pixels changed when deploying Wolvers and zero after retracting.
- Reproduced all 20 outfit cards (480 × 825) and ten combat portraits (168 × 192) twice byte for byte with alpha. All cards and five portraits changed. Together the pictures are 19,432 bytes smaller. The 94 tests in four related files passed after copying them. Added six [comparisons](REVIEW.md) and local directions.
- Next, compare frame intervals, build the final assets, verify the production fixtures, update #628 and leave visual acceptance and merge with the owner.

## 2026-12-30 07:04 UTC

- Pushed the outfit and comparison work at `597f477a`. CI passed. Eight local club runs with Chromium on Metal compared the baseline to that revision, alternating order. All eight resolved the same hit for 6. [Frame intervals and conditions](REVIEW.md#drawing-a-fight) include the slower board results at both widths.
- Isolated the two visible people and their shadows by replaying the draw calls and waiting for pixels. In this view the shadows took about 0.2 ms and the two visible people varied with their position in the shared image. Swapping the meshes or the original materials alone didn’t account for the difference. Discarded one experimental mix that passed a three-component shoulder uniform to an older two-component shader and repeated with the right layout. Shifting a person several pixels within the sheet moved the cost even with a frozen pose. Thirteen alternate packing choices were slower than the existing compact arrangement on the new cast. Kept the current packing and garment detail.
- The local volume is down to about 590 MiB free with 577 MiB of source assets. Use APFS copy-on-write for the larger static files in the isolated production build and verify every byte. Next, run the production fixtures and finish the review. No merge or deployment.

## 2026-12-30 07:12 UTC

- At `597f477a`, Vite ran out of space during SSR, ahead of the public copy. Cleared only the disposable output and Nitro cache for this build. Used Vite’s production builder with the project config and a temporary post-write hook that exchanged 502 freshly written local media copies for identical APFS clones. Verified the 571,976,840 bytes before and after. The public copy used the same native flag on 2,936 large files. The helper was local and didn't change any project build settings.
- The build passed. All 5,459 public files (594,051,792 bytes) matched the checkout. The 28 changed runtime files also matched the Git revision, and the six review images are linked. The GitHub file list matched the branch exactly. The standard `bun run build` also passed at `270bcacb` before the final changes.
- Added a second video to the local comparison so the creator, apartment, mirror and combat can be seen at play size. Both encodings of the shorter reel decoded all 711 frames. Caught a delay pausing when closing the player and fixed it. Tested switching, chapter seeks, half speed and closing in Chromium and WebKit down to 320 pixels. The gallery, 966 pairs, 105 scene comparisons and recordings remain local.
- Next, finish the final Chromium and WebKit production checks, update the PR and verify its checks. No signed-in, deployed or physical device testing.

## 2026-12-30 07:17 UTC

- Chromium ran the compiled creator, mirror, inspection and fight scenarios on two layouts. All 43 applicable cases passed (20 desktop, 23 phone). Playwright skipped 11 deliberate viewport or input exclusions. The local host supported byte-range requests. The late portrait and short-screen checks passed in this run.
- Six additional desktop and phone checks passed against the same build. The camera reproduced 1280 × 800 and 824 × 1678 room pictures at the game’s drawing resolution. Deploying Wolvers changed 80 and 74 silhouette pixels at the test resolution with motion reduced. Retracting changed zero on both. All 30 outfit and skirmish cutouts decoded at their original size with the expected transparent margins.
- Nine more checks passed on WebKit at 390 × 760 with touch emulation, including both creator paths, the mirror, inspector, three-weapon swap, a complete shot, reduced motion, exiting the close-up and an opponent's implant. Total on this production build was 58 passed. Removed the generated output and Nitro cache after verification to recover local space. All comparison files are intact.
- All implementation and picture changes are on [#628](https://github.com/LeviJohnsonNC/nightcitytales/pull/628). CI passed on [`597f477a`](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/52698067956). This last change records the results. Check the PR’s current status before merging. No known code blocker. The owner has the visual decision. Watch the return from a close-up on a physical phone and revisit an existing save when available. No deployment, signed-in play or physical phone was used.
