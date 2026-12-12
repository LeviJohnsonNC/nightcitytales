# Combat lighting

[Review #472](https://github.com/LeviJohnsonNC/nightcitytales/pull/472) brings the closer camera from [#471](https://github.com/LeviJohnsonNC/nightcitytales/pull/471) to main with a second pass on the way materials catch light. #471 merged into the former #470 branch after #470 had already landed. The merge in `4991ac9a` preserves #471's exact tree on top of main at `32f490cf`.

**Start with the garage.** Compare the long work light above the red car, the wall beside reception and the cabinets under the amber strips. In the warehouse, follow the blue picking aisle toward the amber loading dock. Look for the change in reflected light between the club stage and the dance floor. In the office, compare the dividing wall with the monitors on the desks.

For the interactive comparison, open [compare.html](compare.html) from a checkout with its `before`, `after` and `lit` folders. Change the comparison menu to see the full jump from the #470 board. Choose **Split** and drag across a scene, or focus the slider and use the arrow keys. GitHub shows the HTML source. The pairs below are linked to the full-size images.

## Matched scenes

| Location          | Graphics in #471                                                                                                                                                    | New lighting                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Garage**        | [![Garage in #471](after/garage-play.jpg)](after/garage-play.jpg) [Overview](after/garage-wide.jpg) · [Phone](after/garage-phone.jpg)                               | [![Garage with the new lighting](lit/garage-play.jpg)](lit/garage-play.jpg) [Overview](lit/garage-wide.jpg) · [Phone](lit/garage-phone.jpg)                               |
| **Warehouse**     | [![Warehouse in #471](after/warehouse-play.jpg)](after/warehouse-play.jpg) [Overview](after/warehouse-wide.jpg) · [Phone](after/warehouse-phone.jpg)                | [![Warehouse with the new lighting](lit/warehouse-play.jpg)](lit/warehouse-play.jpg) [Overview](lit/warehouse-wide.jpg) · [Phone](lit/warehouse-phone.jpg)                |
| **Nightclub**     | [![Nightclub in #471](after/nightclub-play.jpg)](after/nightclub-play.jpg) [Overview](after/nightclub-wide.jpg) · [Phone](after/nightclub-phone.jpg)                | [![Nightclub with the new lighting](lit/nightclub-play.jpg)](lit/nightclub-play.jpg) [Overview](lit/nightclub-wide.jpg) · [Phone](lit/nightclub-phone.jpg)                |
| **Office**        | [![Office in #471](after/office-play.jpg)](after/office-play.jpg) [Overview](after/office-wide.jpg) · [Phone](after/office-phone.jpg)                               | [![Office with the new lighting](lit/office-play.jpg)](lit/office-play.jpg) [Overview](lit/office-wide.jpg) · [Phone](lit/office-phone.jpg)                               |
| **Intersection**  | [![Intersection in #471](after/intersection-play.jpg)](after/intersection-play.jpg) [Overview](after/intersection-wide.jpg) · [Phone](after/intersection-phone.jpg) | [![Intersection with the new lighting](lit/intersection-play.jpg)](lit/intersection-play.jpg) [Overview](lit/intersection-wide.jpg) · [Phone](lit/intersection-phone.jpg) |
| **Service alley** | [![Service alley in #471](after/alley-play.jpg)](after/alley-play.jpg) [Overview](after/alley-wide.jpg) · [Phone](after/alley-phone.jpg)                            | [![Service alley with the new lighting](lit/alley-play.jpg)](lit/alley-play.jpg) [Overview](lit/alley-wide.jpg) · [Phone](lit/alley-phone.jpg)                            |
| **Residential**   | [![Residential in #471](after/residential-play.jpg)](after/residential-play.jpg) [Overview](after/residential-wide.jpg) · [Phone](after/residential-phone.jpg)      | [![Residential with the new lighting](lit/residential-play.jpg)](lit/residential-play.jpg) [Overview](lit/residential-wide.jpg) · [Phone](lit/residential-phone.jpg)      |

## Reading the images

These are local Chromium captures of the shipping board inside `/scene-review` with reduced motion and software rendering. Use `/scene-review?place=garage&seed=4&actors=1&reveal=0` and replace the recipe name with the filename prefix. Intersection uses seed 8. All other scenes use seed 4. Play and Overview use a 1382 × 721 viewport. Phone is a 390 × 844 viewport. Each capture contains just the board. The prior images are from `7c4719a6` in #471. The new renders use `d45074ce` for the garage, nightclub and warehouse, with `a85a4e4d` for the other four layouts. The later change only affects wide interior passages, which the selected office layout lacks. [Earlier camera and signed-in campaign evidence](README.md) is separate.

- Lamps use saved room, opening and wall geometry. The wall wash stops at the edge of the room. A wide internal connection can take light across its floor when free of obstructions. Doorway lighting and decoration grant no new access.
- Light and color are baked into the existing layers or sampled when a prop is built. Characters still sample lighting as they move. The view keeps the tactical overlays separate. Fallback diagrams, legal moves, cover, rolls, storage and campaign history are unchanged.
- Surface detail uses existing tiles and deterministic drawing. The new material highlights approximate the light on a surface. The game does no additional real-time reflection tracing. A small number of ground-floor windows and high panes on the alley walls are lit. They add no characters or locations.

## Verification

The final implementation at `d45074ce` passed 162 focused tests, the full 5,005-test suite, typecheck, code lint with ten existing warnings, and the production build. The desktop and emulated Pixel 7 cases in `e2e/scenic-camera.spec.ts` checked Focus, lighting, Overview and Reset, including alignment of the canvas with the tactical overlay. Chromium decoded all 63 gallery images at desktop and phone widths, with the menu, slider and keyboard controls checked.

A separate local Chromium run captured the board with normal lighting, local lights disabled, neutral lighting, then normal lighting restored. All four states kept the same tactical view box. The table gives the percentage of the whole board crop where at least one color channel changed by more than 8 levels out of 255. This checks that the switches actually affect the image and that the light returns cleanly. It measures neither brightness nor speed. The first three scenes were rechecked after the passage adjustment.

| Scene        | Local light off | Night off after local light off | Restored compared with first frame |
| ------------ | --------------: | ------------------------------: | ---------------------------------: |
| Garage       |          56.68% |                          73.39% |                                 0% |
| Warehouse    |          49.60% |                          72.87% |                                 0% |
| Nightclub    |          51.58% |                          70.19% |                                 0% |
| Office       |          44.39% |                          69.22% |                                 0% |
| Intersection |          30.04% |                          94.48% |                                 0% |
| Alley        |          17.64% |                          95.43% |                                 0% |
| Residential  |          13.88% |                          94.09% |                                 0% |

The Chromium shadow check in `tools/scenes/shadow-state-check.mjs` passed. The overlap case and intersection seeds 7, 0 and 8 had no unexplained differences. In seed 7 the live changes to mixed, destroyed, intact and destroyed again each matched loading directly into that state with zero differing color channels.

## After publication

Run the [camera and Last Call recheck](README.md#hosted-check-after-publication) in a disposable signed-in campaign. Use the normal controls. Check the garage opening, room boundaries and warehouse dock at Play, at player focus and in Overview. Check that labels, figures, reachable tiles and cover targets remain readable in both bright and dark areas. Verify a move after refresh. Try a physical phone and report any slow first draw, flicker, offset hit targets, clipped controls or unreadable labels with the scene, browser, viewport and a screenshot. The local phone images and emulation cannot establish physical-device performance.
