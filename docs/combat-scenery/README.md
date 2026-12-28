# Combat scenery

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](../skirmish.md)). The code is in the history of this repository.

**[Latest lighting comparison and review](lighting.md)** includes these camera changes. The gallery below records the earlier #471 pass.

[Review #471](https://github.com/LeviJohnsonNC/nightcitytales/pull/471) follows [the Last Call readability fixes](../last-call.md#board-readability-recheck). Start with **Play** to see the view a player gets. Use **Overview** to compare the same whole floor at the same scale. The **Phone** images show the portrait layout.

For a movable comparison, open [compare.html](compare.html) from a checkout with its `before`, `after` and `lit` folders. The slider now compares the latest lighting with either earlier version. Drag across the picture or use the arrow keys on the slider. A static server rooted at this folder also works. GitHub shows the HTML source, so the pairs below can be viewed directly on the PR.

## Seven locations

Both columns show the same seed, people and geometry through the shipping renderer. Click a picture for the full size.

| Location          | Before                                                                                                                                                                 | After                                                                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Garage**        | [![Garage before](before/garage-play.jpg)](before/garage-play.jpg) [Overview](before/garage-wide.jpg) · [Phone](before/garage-phone.jpg)                               | [![Garage after](after/garage-play.jpg)](after/garage-play.jpg) [Overview](after/garage-wide.jpg) · [Phone](after/garage-phone.jpg)                               |
| **Warehouse**     | [![Warehouse before](before/warehouse-play.jpg)](before/warehouse-play.jpg) [Overview](before/warehouse-wide.jpg) · [Phone](before/warehouse-phone.jpg)                | [![Warehouse after](after/warehouse-play.jpg)](after/warehouse-play.jpg) [Overview](after/warehouse-wide.jpg) · [Phone](after/warehouse-phone.jpg)                |
| **Nightclub**     | [![Nightclub before](before/nightclub-play.jpg)](before/nightclub-play.jpg) [Overview](before/nightclub-wide.jpg) · [Phone](before/nightclub-phone.jpg)                | [![Nightclub after](after/nightclub-play.jpg)](after/nightclub-play.jpg) [Overview](after/nightclub-wide.jpg) · [Phone](after/nightclub-phone.jpg)                |
| **Office**        | [![Office before](before/office-play.jpg)](before/office-play.jpg) [Overview](before/office-wide.jpg) · [Phone](before/office-phone.jpg)                               | [![Office after](after/office-play.jpg)](after/office-play.jpg) [Overview](after/office-wide.jpg) · [Phone](after/office-phone.jpg)                               |
| **Intersection**  | [![Intersection before](before/intersection-play.jpg)](before/intersection-play.jpg) [Overview](before/intersection-wide.jpg) · [Phone](before/intersection-phone.jpg) | [![Intersection after](after/intersection-play.jpg)](after/intersection-play.jpg) [Overview](after/intersection-wide.jpg) · [Phone](after/intersection-phone.jpg) |
| **Service alley** | [![Service alley before](before/alley-play.jpg)](before/alley-play.jpg) [Overview](before/alley-wide.jpg) · [Phone](before/alley-phone.jpg)                            | [![Service alley after](after/alley-play.jpg)](after/alley-play.jpg) [Overview](after/alley-wide.jpg) · [Phone](after/alley-phone.jpg)                            |
| **Residential**   | [![Residential before](before/residential-play.jpg)](before/residential-play.jpg) [Overview](before/residential-wide.jpg) · [Phone](before/residential-phone.jpg)      | [![Residential after](after/residential-play.jpg)](after/residential-play.jpg) [Overview](after/residential-wide.jpg) · [Phone](after/residential-phone.jpg)      |

## At the controls

[Redline Motors, split routes](play/garage.jpg) · [Player focus](play/garage-focus.jpg) · [Expanded Roll details](play/garage-expanded.jpg) · [Pier Nine, Receiving](play/warehouse.jpg) · [Loading dock on a phone](play/warehouse-phone.jpg)

- On entry, **Play** fits the participants and saved objectives. A spread-out rescue can still open wide. **Focus on your character** takes you straight to your end of the floor. Pan and zoom stay put during movement and playback. **Overview** shows the site. **Reset camera** fits the current group.
- Comparing evacuation and evidence routes keeps the other exits in frame. The garage holdout, manifest retrieval and intersection retain their existing camera margins. Unrecognized older arenas still use the Diagram. No new layout, prop placement, line of sight or save data is needed.
- Garage and warehouse share a concrete finish with handling lanes, drains, track wear and stronger pools of task light. Service bays have rails and painted numbers. The club has a patterned glass floor, light channels, turntables and speaker grilles. The office shares the new check-in screens, cabinets and wall sections.
- The four cutaway interiors now show the slab edge and the contact of walls with the floor. Light from a door header is clipped to its landing and room. Workbench, rack and console details follow the projection and rotation of the existing prop, under the damage marks.
- All seven scenes use the existing figure atlases with a narrow rim and a short shadow that follows the pose and nearby light. The street scenes keep their existing painted architecture and reflections. The scenic canvas can render at up to 2× density, with a 2.1-million-pixel budget for supersampling. It never drops below 1×. Text, targeting and input stay in CSS pixels.

## Evidence and limits

The pairs compare `b5afd388` and `7c4719a6` in local Chromium with reduced motion. Open `/scene-review?place=garage&seed=4&actors=1&reveal=0` and substitute the recipe name from the image filename. The intersection uses seed 8. Capture the board at 1382 × 721, click Overview, then Reset camera and resize to 390 × 844. The crops are 1382 × 506 and 390 × 630 at 1×. The review page uses fixtures. The five full-screen links above show actual campaign controls at `3d79c47a`.

- All 4,993 tests passed on `3d79c47a`, including two new regressions for pin placement at close zoom. Typecheck, production build and code lint passed with ten existing lint warnings.
- Chromium checked Focus, Overview, Reset, lights, overlay alignment and resolution on desktop and emulated Pixel 7. A separate check on the intersection caught a clipped control at 320 px. The CSS fix in `4b2ec3dd` left 10 px of clearance at 320, 340, 360, 375 and 390 px.
- The local garage browser suite passed all three seeds, including the lighting controls, cover destruction, restored geometry, camera clearance and SVG registration. Both desktop and phone gallery checks loaded all 42 images and exercised the comparison slider.
- Eight normal-control previews in three signed-in disposable local campaigns covered Shop bench in two layouts, Receiving and Loading dock on both desktop and phone. The three pins stayed in bounds, with no duplicate destination text or card collisions. No movement or signal was submitted. These used a local session fixture, PostgREST, fixed dice and scripted Life narration.
- A close-up uncovered the Shop bench pin under a camera button. The final pass measures the toolbar, details and fixed labels before placing the pins. A marker whose anchor has left the view disappears until it returns. The three campaign rechecks included Focus and Reset. In a further fresh garage campaign, Focus, pan, Overview, Reset and switching to Diagram and back kept the turn unchanged. Expanded Roll details and the preview stayed clear. Confirming one Move kept the camera in place and saved `(3,3) → (7,11)` with one HTTP 200 response. Refresh kept that position and sent no further Move.
- A single software-rendered pass measured interior environment construction at 0.43–0.63 seconds before and 0.47–0.82 seconds after. Exterior times were 5.61–13.88 and 5.89–13.23 seconds. These are individual construction measurements, sensitive to CPU load. They exclude asset loading and cannot establish frame rate or phone GPU cost. External font requests were unavailable locally. No new remote art requests are required.

## Hosted check after publication

Use a fresh [Last Call campaign](https://nightcitytales.lovable.app/combat?playtest=last-call) on signed-in Chrome. Use normal dice and zero Luck. No migration is required. Record the browser, device, viewport, campaign and screenshots. Stop if the page drops into Diagram unprompted, loses an actor, or shows an error.

1. Enter Redline Motors. Check the numbered service bays, cooler work lights and warmer reception. Try **Focus on your character**, pan, **Overview** and **Reset camera**. Check that people stay inside their rings. Toggle Diagram and back. The same actor, Action and Move should remain. These controls should send no combat writes.
2. Run the [Last Call recheck](../last-call.md#board-readability-recheck) for the Shop bench, Receiving, Loading dock and rescued crew. Include an expanded roll message if one is available. Check that each named destination is readable once, including at phone width.
3. With a legal move previewed, confirm once. Watch the figure, route and destination during movement. Refresh and compare the saved square, turn and receipts. A fresh camera fit on reload is expected.
4. If available, repeat focus, pan and reset on a physical high-density phone. Report any stutter, clipped control, blurry text, or drift between art and targets. A hosted run and physical device performance are still pending.
