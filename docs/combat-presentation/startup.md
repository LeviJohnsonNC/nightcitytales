# A playable board while scenery loads

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](../skirmish.md)). The code is in the history of this repository.

[Review #474](https://github.com/LeviJohnsonNC/nightcitytales/pull/474) · [Published report for #473](README.md#published-retest) · [Hosted recheck](#hosted-recheck)

The tactical diagram takes input as soon as the board is available. **Loading art…** appears under the camera switch. Use **Diagram view** to stop the build and stay on the diagram. **Scenic view** starts it again. If an essential sheet fails, the diagram stays available and the same button retries. The diagram and scenery share one camera, selection and turn. A completed scene sleeps while hidden and resumes on return. Leaving the board releases it. A page reload still requires a fresh build.

## Matched local comparison

Main `37d63ce9` and implementation `1bf00c24`. Chromium, software WebGL (SwiftShader), accelerated 2D canvas off, reduced motion, 1382 × 721, DPR 1. Same local Vite server, seed 4, actors on, one navigation per scene in the same order per revision. An observer timed the interval from the SVG appearing in the DOM to two animation frames after the scenic class appeared. The diagram column uses the second frame callback after mount, an opportunity to paint. These are estimates, measured from board insertion. Page navigation, campaign loading and login are outside these intervals.

| Venue         | Diagram now | Full art before | Full art now | 2D pixels read before → now |
| ------------- | ----------: | --------------: | -----------: | --------------------------: |
| Intersection  |      211 ms |         18.45 s |      11.53 s |              376.9 → 71.4 M |
| Service alley |      102 ms |          8.77 s |       6.40 s |              204.3 → 45.8 M |
| Residential   |      111 ms |         10.99 s |       6.80 s |              286.2 → 59.1 M |
| Warehouse     |      144 ms |          3.52 s |       2.77 s |               29.1 → 14.8 M |
| Garage        |      129 ms |          3.62 s |       2.57 s |               54.3 → 19.4 M |
| Office        |      173 ms |          2.72 s |       2.34 s |               27.7 → 11.8 M |
| Nightclub     |      156 ms |          2.22 s |       2.50 s |               23.0 → 10.5 M |

All four interior captures matched pixel for pixel. Intersection, alley and residential differed at 23, 8 and 13 pixels respectively, with the largest channel shifts 3, 1 and 2 out of 255. Resolution, room lights, damage states, wet surfaces, reflections and character poses are retained. The biggest scene still exceeded the 10 s outdoor goal. Nightclub took 0.28 s longer in this sample. One run per scene with instrumentation and varying cache warmth cannot establish typical player timings. The original tester's 182–246 s outdoor waits need a repeat on their system.

The renderer decodes each requested image once per build alongside the Phaser import. It prepares only relevant prop orientations and paint variants, preserves fallback art, crops wall paint on the original pixel grid and uploads finished static canvases once. Intersection used 606 WebGL texture image calls, down from 1,450. Reflection sampling reuses the same lattice values and keeps the existing rounding order. The browser can process input between batches. A long individual draw, upload or shader compilation can still stall input.

## Checks on disposable campaigns

Local PostgREST, a disposable test session and Chromium touch emulation at DPR 3. At 390 × 844, the Pier Nine board, SVG and canvas each occupied 390 × 353 CSS pixels on entry and reload. The backing buffer was 780 × 706. On reload the diagram mark arrived 2.44 s after navigation and the first render at 5.25 s. Rotation to 844 × 390 gave a 608 × 227 board, beside the readout. Returning restored the original dimensions with one build and no save. The small upper-left view did not recur here. A physical phone remains untested.

[Portrait immediately after reload](startup-portrait.png) · [Landscape with readout](startup-landscape.png)

In a second local campaign at Redline Motors the browser withheld the player animation sheet. With the download still blocked, the regular Shop bench preview and **Confirm move** took the player from (17,21) to (25,17) in round 1. The single request to `record_combat_move` returned 200. Releasing the sheet showed the updated position in the finished garage. Refresh kept the same square and round, Move spent, Action ready, and exactly one player move receipt. No second request.

![The garage diagram with a six-square preview while the animation sheet is withheld](startup-preview.png)

![The same garage after confirming and allowing the download to finish](startup-committed.png)

## Regression checks

- `1bf00c24` passed typecheck, code lint with 10 existing warnings, build and 5,019 tests. The six focused suites passed 75 cases.
- Playwright passed all 16 desktop and phone cases in `combat-presentation`, `manifest-routes` and `scenic-camera`. The new cases withhold or reject an image, preserve the chosen destination and zoom, retry after failure and check that a completed scene uses the same canvas when switching views.
- The synthetic reflection check initially failed. Its historic opaque wall used channels 62–72, which exceed the 0.18 threshold in main since `bf74a1aa`. The earlier material pilot used 0.30. Tool correction `26cb34ce` keeps the original swatch as a positive control and tests overlapping opaque walls at 36–45. At 2, 8, 24, 96 and 400 samples the control reached the expected 73.54 combined intensity, both wall layers gave zero in the test region and windows and signs remained visible. No threshold or lighting tuning changed.
- The shadow check covered three intersection layouts and four live changes to mixed, destroyed, restored and destroyed cover. Each of the four rendered frames matched a direct load in that state exactly.
- The new diagnostics caught a second image preparation attempt during React's development remount. Follow-up `2b17dc31` checks cancellation before asking for any images. The Residential timing line then showed one build on first visit, one after a full reload and still one after two view switches and a zoom. [Example timing line](startup-timing.png). The seven-scene table above was captured before this guard.

## Reading the timings

Append `&timings=1` to a public scene review with actors enabled. The line appears above the board. The browser keeps the measurements locally. Diagram and art are times from navigation for the latest build. Build counts starts on this page, including retries. Total covers art startup to two frame callbacks after the first render. Assets includes decoding and the source module import. Atlases covers prop and character sheets. Environment includes creation of the wet surface. Reflections is the separate initial reflected-image pass where present. Durations can overlap and do not account for every part of startup. Use the camera to verify responsiveness.

For a repeatable local profile with Vite on port 5183, run

```sh
node tools/scenes/scene-perf.mjs 5183 perf.json --chrome --headed --place residential --seeds 4 --runs 3 --viewport 1382x721 --dpr 1 --startup
```

Omit `--startup` for idle and zoom frame statistics. The tool uses the existing review framing with reveal disabled. Its `renderedMs` records Phaser's first completed render. The timing line's art value includes the two additional frame callbacks. For DevTools, the main marks are `courtyard-start`, `courtyard-diagram`, `courtyard-environment-start`, `courtyard-ready` and `courtyard-rendered`. The overall measure is `courtyard-start-to-display`.

## Hosted recheck

After #474 is merged and published, give the following instructions to the tester.

> Test the published Night City Tales combat loading changes in Chrome. Use the same computer that saw the very long loads if available. Record browser, operating system, actual viewport, zoom, device scale and whether hardware acceleration is enabled if known. Use normal cache settings with throttling off. Keep the test tab foregrounded. Use only the public fixtures and a fresh disposable Last Call campaign. Do not edit saves, override the game, replay requests or use an existing player's campaign. Keep private headers and tokens out of the report.
>
> **1. Public outdoor timing.** At 1382 × 721 and 100% zoom, visit [Intersection](https://nightcitytales.lovable.app/scene-review?place=intersection&seed=4&actors=1&timings=1), [Service alley](https://nightcitytales.lovable.app/scene-review?place=alley&seed=4&actors=1&timings=1) and [Residential](https://nightcitytales.lovable.app/scene-review?place=residential&seed=4&actors=1&timings=1). Use one tab at a time. For each, copy the complete timing line above the board on the first visit and after one ordinary reload. Separately time the first usable diagram and full art. During loading try Zoom in, then verify the zoom is retained when the scenery appears. If it finishes too quickly, record that. Check that the characters, building cutaways, lighting and reflections are present. Take a screenshot if anything appears blank or gets stuck.
>
> **2. Reuse.** Once full art is visible, select Diagram view and then Scenic view twice. The scene should return without a fresh loading wait. The Build count should stay the same. Check Reset camera still works. If the timings line is absent, report that and the exact URL. If the wait exceeds 30 s, record which controls respond and which intervals are still blank, then record the final time or stop after five minutes. Flag any automatic fallback, lost WebGL context, failed assets or freezes.
>
> **3. Signed-in Pier Nine reload.** Open Network with Preserve log. Use [Last Call](https://nightcitytales.lovable.app/combat?playtest=last-call), select the warehouse and create a disposable test campaign. Accept the listed fee and enter with normal dice and zero Luck. At the start of a player turn with Move and Action ready, set 390 × 844 touch emulation and refresh. Record time to controls, usable map and full art. Capture the full viewport before rotating, especially if it looks reduced in the upper-left corner. Open the tactical readout, select Your Move and preview Receiving or Loading dock without confirming. Rotate to 844 × 390 and back. Check the stage, pins, preview, starting ring and controls remain visible and aligned. Camera, view switches and previews must produce no movement or signal saves. Repeat the reload and rotation on a physical phone if available. Identify emulation separately.
>
> **4. One Move.** Dismiss the preview. Record round, player position, Move, Action and the player's movement receipt count. Reload and, if practical, preview a reachable non-exit tile on the diagram while the art loads. Confirm that Move once, even if the art has finished by then. Let playback finish. Expect one successful `record_combat_move`, the selected position, one new player move receipt, Move spent and Action still available. Refresh before any further action. Expect the same position, round, budgets and receipt count with no second request. Leave the campaign there.
>
> **Report** PASS, FAIL or unverified for each check. Include the six timing lines, observed waits, camera response, any unexpected builds, phone screenshots, disposable campaign link and Move results before, after and after refresh. Report sub-five-second indoor and sub-ten-second outdoor art from board startup as goals. Keep slow full art separate from a blocked or unusable diagram.
