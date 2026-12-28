# Last Call · Keeping the battlefield in view

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](../skirmish.md)). The code is in the history of this repository.

[Startup and hosted recheck for #474](startup.md) · [Review #473](https://github.com/LeviJohnsonNC/nightcitytales/pull/473) · [Hosted recheck](#hosted-recheck) · [Previous lighting gallery](../combat-scenery/lighting.md)

The published #472 test passed all seven scenery checks, 14 lighting cycles, three cover restorations, crew arrival labels and movement persistence. It also caught four problems during play. These screenshots come from local disposable campaigns in Chromium. Open an image for the full frame.

## Pier Nine · D01 and D02

With **Tactical readout** open and **Receiving** selected, the hosted phone test had no battlefield in landscape and 166 pixels in portrait. The same local campaign was used on both sides of the comparisons below. The player is at (23,3). The earlier build used a desktop pointer and the new captures used emulated touch at device scale 1.25. Dimensions refer to CSS pixels.

### Landscape at 844 × 390

**Before** · The local map was 4 pixels tall.

![The old controls consume the landscape viewport](before-landscape.jpg)

**After** · The 608 × 232 battlefield keeps the preview and confirmation in a separate right column. [Expand the crew list](warehouse-crew.jpg) to check individual routes. The map stays 192 pixels tall with the full list open.

![Receiving preview and confirmation beside the warehouse](warehouse-landscape.jpg)

### Portrait at 390 × 844

| Before · 142 px of map                                                                            | After · 355 px of map                                                                                              |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| <img src="before-portrait.jpg" width="300" alt="The old preview covers the map and route labels"> | <img src="warehouse-portrait.jpg" width="300" alt="The new preview sits below the warehouse and its three labels"> |

Closing the readout left 453 pixels of map in portrait. **Confirm move** remains available in the preview when the readout is closed. **Tools** opens locations, sheet and sound controls. Rotation and route previews made no move or signal requests. The short 568 × 320 and narrow 320 × 568 checks retained 162 and 231 pixels of map respectively.

## Redline Motors · D04 and D03

**Default camera** · Split routes, then Shop bench. The card avoids the starting ring at Reception, the next stop, the labels and the movement hint. The browser test also expands roll details. Focus now leaves four more zoom steps on composed scenes.

![One Shop bench pin with the starting ring visible to the left of the preview](garage-preview.jpg)

**During an 11 m move** · The figure, foot ring and chevron follow the same point in playback. The figure gets a modest increase in size at distance, stronger edges and light from the scene. The crew's jacket colors follow the radio key using the existing character art.

![The player, cyan ring and chevron crossing the workshop together](garage-walk.jpg)

## Local verification

Implementation `ab186318` on `739f48a2`. The gallery and campaign runs were captured during development. The final short-screen adjustment was checked again with the desktop and phone Playwright cases in [combat-presentation.spec.ts](../../e2e/combat-presentation.spec.ts). That fixture renders the shipping board with a fixed Job and no persistence. The separate signed-in campaign runs below used local test sessions, stubbed narration, real PostgREST and disposable PostgreSQL.

| Normal control                              | Player position   | Observed playback                     |
| ------------------------------------------- | ----------------- | ------------------------------------- |
| Garage · Confirm move                       | (3,3) → (7,11)    | 11 m, 11 in-motion samples            |
| Garage · Shop bench, Enter                  | (3,3) → (7,13)    | 12 m, 13 in-motion samples            |
| Warehouse · portrait touch, readout closed  | (17,21) → (13,17) | Reduced motion, no walking animation  |
| Warehouse · landscape touch, readout closed | (23,3) → (19,11)  | Skip playback finished the move early |

Each run had one successful `record_combat_move`, one player movement receipt, Move spent, Action ready and the same destination after refresh in round 1. No refresh repeated the request. A temporary observer compared the projected Phaser container with the on-screen SVG ring and chevron during both garage walks. Maximum ring center error and horizontal chevron error were under **0.06 CSS pixels** in those samples. The hosted tester had observed about 187 pixels of separation.

### Outdoor rendering

The renderer now finds the edges of painted rows without scanning their entire interior. Texture resolution stays the same. A temporary browser observer checked 1,732 base layers and 1,153 glow layers against an exhaustive scan of the same pixels. All 2,885 crop bounds matched across the seven venues. Lights off and on, Focus, Zoom in, Overview and Reset worked on all seven with no observed page errors or failed image responses.

A local Chromium CPU profile measured scene construction from `courtyard-environment-start` to `courtyard-ready` on the same seed 4 review layouts with actors. Each cell is **one** software-rendered sample. These numbers exclude page startup, campaign loading and sign-in.

| Scene         | Original scan | New scan |
| ------------- | ------------: | -------: |
| Intersection  |       19.06 s |   9.63 s |
| Service alley |       10.37 s |   4.37 s |
| Residential   |       14.24 s |   7.01 s |
| Garage        |        0.72 s |   0.54 s |

## Published retest

[PR #473](https://github.com/LeviJohnsonNC/nightcitytales/pull/473) merged to main at `37d63ce9`. The published December 12 retest passed the four earlier defects. **Loading performance failed.** The following observations come from the tester's report in signed-in macOS Chrome with normal dice, normal motion and zero Luck.

- **Garage** · Both 1382 × 721 at 100% and 1105 × 577 at 125% left the starting ring and Shop bench preview readable. Focus, further zoom, Overview and Reset worked. The tester reported that the ring and chevron followed the figure around the turns in the 206-frame capture.
- **Pier Nine** · Emulated portrait at 390 × 844 kept 355 px of map above the preview. In 844 × 390 landscape the map retained 192–232 px across radio, roster and readout states. Invalid and valid selections, rotation, Tools and touch confirmation worked. Preview and camera changes sent zero moves or signals.
- **Movement** · Garage (17,21) → (25,17) and warehouse (17,21) → (17,15) each produced one HTTP 200, one player receipt, Move spent, Action ready and no repeat on refresh. Both stayed in round 1. The warehouse state held through two reloads.
- **Reload** · At 390 × 844 the turn controls appeared at 3.6 s. Establishing feed cleared at 54.9 s, a further 51.3 s. The interface appeared small in the upper left despite the reported viewport size. Rotation restored it. Distinguish the captured image from the actual layout by comparing visual viewport scale, stage, canvas and SVG bounds before rotating. Physical phone and expanded Roll details were untested in the hosted run.

### Where the wait occurs

Two visits per public seed 4 scene, 1382 × 721, actors on. All times in seconds. The tester timed usability in macOS Chrome. The independent run used a single fresh Linux Chromium 156 session with SwiftShader, device scale 1, normal motion and network recording. It measured from navigation until the loading overlay became hidden and verified that Zoom in changed the SVG view. These are different machines and endpoints for timing. The first visit to each venue shared the session's asset cache.

| Scene         | Tester first / repeat | Independent feed hidden | Environment construction within those loads |
| ------------- | --------------------: | ----------------------: | ------------------------------------------: |
| Intersection  |         190.7 / 192.8 |             23.1 / 18.2 |                                 10.4 / 10.7 |
| Service alley |         186.7 / 182.4 |              10.7 / 9.5 |                                   4.3 / 4.2 |
| Residential   |         246.1 / 245.5 |             11.9 / 11.5 |                                   6.7 / 6.0 |

All six independent visits recorded one environment build and a working zoom. Two external font stylesheets failed through the test environment's network tunnel. The minutes-long delay needs a trace from an affected session. The earlier local crop measurements do not establish end-to-end performance.

An additional Residential run at device scale 2 cleared the feed in 15.2 s. On the public warehouse fixture at 390 × 844 with touch emulation and device scale 3, the feed cleared in 5.5 s and in 3.9 s on reload. The stage, canvas and overlay bounds agreed, with visual viewport scale 1 on both loads. This fixture omits the signed-in Last Call campaign and cannot resolve the Pier Nine scaling report.

### Original diagnostic for #473

Use a single affected [Residential review](https://nightcitytales.lovable.app/scene-review?place=residential&seed=4&actors=1) tab. If it is still open, preserve its timing evidence before reloading. In DevTools Performance, look for these existing entries under Timings. Record the device pixel ratio, hardware acceleration, CPU and network throttling settings and whether screen recording was active. If a fresh measurement is needed, time one ordinary reload without recording and one with a short performance trace. No campaign actions are required.

1. Navigation to `courtyard-environment-start` includes page startup, assets and atlas preparation.
2. `courtyard-environment` measures the synchronous scene build. `ground-reflection-build`, when present, is **inside** that interval. Count repeated starts and ready marks.
3. `courtyard-ready` follows reconciliation and resize. It precedes removal of the loading overlay. Record the first visible board and first responsive camera change separately.

Compare these intervals in the same browser before choosing an optimization. For a recurrence on the phone, capture the scaled view and bounds before rotating, then compare them after rotation. Keep the movement checkpoints intact.

## Hosted recheck

Run this after #473 is merged and published. Use signed-in Chrome, normal controls, normal dice and zero Luck. Open DevTools Network with Preserve log on. Use only fresh disposable campaigns at [Last Call](https://nightcitytales.lovable.app/combat?playtest=last-call). Choose the venue, click **Create test campaign**, take the Job at the listed fee and enter. Wait for your turn with Move and Action ready. Record browser, device, actual content viewport and browser zoom. Keep private headers and tokens out of the report.

1. **Garage, default view.** Start at 100% zoom near 1382 × 721 with Tactical readout open. Choose Split routes, then preview Shop bench without sending a signal. Before touching the camera, capture the starting ring, stop, continuation, bench pin, preview and movement hint. All should remain readable. Expand Roll details if present. Repeat the preview at 125% if available. Check Focus, Zoom in, Overview and Reset. Focus should allow further enlargement. No preview or camera change should save.
2. **Garage, normal motion.** With reduced motion off, select a long legal move away from exits. Record the start, destination, round, Move, Action and player move receipt count. Confirm once. Capture a short recording or several frames mid-walk. The ring should stay at the feet and the chevron above the figure throughout. Expect one successful `record_combat_move`, one new player move receipt, Move spent and Action ready. Refresh before taking another action. Check the same position, round, budgets and receipt, with no repeat request.
3. **Warehouse, touch.** In a fresh Pier Nine run at 390 × 844, open the readout. Use Your Move to preview Receiving and Loading dock. The player, pins and controls should remain visible above the preview. Rotate with the preview active to 844 × 390. Check both Crew radio and Your Move, expand and collapse Crew, toggle the readout, then rotate back. The map should stay visible and selectable throughout. Check Tools opens and closes. Dismiss the preview. No move or signal request should have fired.
4. **Warehouse, confirmation.** Close the readout and choose a legal non-exit square. Confirm once using the docked button. Check the same budgets, request count and refresh behavior as in the garage. Record approximate time from reload to a usable battlefield. If available, repeat the rotation and readability checks on a physical phone and note any browser bar or safe-area clipping.
5. **Optional timing comparison.** Open [Intersection](https://nightcitytales.lovable.app/scene-review?place=intersection&seed=4&actors=1), [Service alley](https://nightcitytales.lovable.app/scene-review?place=alley&seed=4&actors=1) and [Residential](https://nightcitytales.lovable.app/scene-review?place=residential&seed=4&actors=1). Record first and repeat time to usable scenery on the same machine. Check figure contrast, lighting and working zoom. Report any missing layers, unexpected Diagram fallback or WebGL errors.

Return PASS, FAIL or NOT TESTED per check, campaign links, screenshots and the garage playback evidence. Include observed values before, after and after refresh, request counts and any errors. Leave both campaigns at their refreshed checkpoints. No rescue, settlement or database access is needed.
