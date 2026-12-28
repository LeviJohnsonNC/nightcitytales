# Playback and validation

[Watch the performances](README.md) · [Individual export sizes](ASSETS.md) · [Checkpoints](PROGRESS.md)

## What changed on the wire

Wave 2 adds 30 one-shot silent VP9 files under `public/images/faces-of-night-city`. They total **8,135,244 bytes**. Median file size is 234,293 bytes, with a range of 181,155 to 504,816. Each lasts 4.000 to 4.959 seconds at 24 fps. The production build was checked against each source file byte for byte.

Yuri’s first portrait is the largest new take. A direct arrival requested the existing 177,968-byte portrait, a 44,252-byte room image and the selected 504,816-byte film. On this direct arrival the old desktop camera fetched only the portrait. The phone already used the small room image. The added desktop view keeps the chain in frame. These are file sizes, excluding transport headers, browser cache effects and unrelated page resources. The other 29 movies stayed unloaded.

## Matched camera runs

Five paired visits per viewport, **20 visits** in total, comparing the published camera at `e19283738b76` with the contact camera at `b3cb569bbab8`. Both ran against one local Vite server, at the same module depth, with the same Life fixture, Yuri portrait and room. Subsequent runtime changes were a reduced-motion transition rule and Dinh’s third clip. Neither is active in these timing runs.

Values are in milliseconds. The first five rows are medians across five visits. Browser frame intervals were sampled for 4.95 seconds per visit. Cut percentiles pool all 120 changes for each column.

| Metric                                                | Desktop before | Desktop Wave 2 | Phone before | Phone Wave 2 |
| ----------------------------------------------------- | -------------: | -------------: | -----------: | -----------: |
| First contentful paint, whole page                    |             68 |             72 |           60 |           52 |
| Portrait inserted to decode plus next animation frame |           57.7 |           27.4 |         46.4 |         26.0 |
| Portrait inserted to Element Timing paint             |           78.9 |           52.8 |            — |            — |
| Portrait inserted to first expected video display     |              — |           33.1 |            — |         22.7 |
| Browser frame interval, median / 95th percentile      |    16.7 / 16.7 |    16.7 / 16.7 |  16.7 / 16.8 |  16.7 / 16.7 |
| Browser frame intervals over 34 ms                    |      0 / 1,489 |      0 / 1,488 |    0 / 1,489 |    0 / 1,490 |
| Yuri video frames marked dropped by Chromium          |              — |        4 / 505 |            — |      1 / 505 |
| Speaker to complete portrait, median                  |           35.4 |           38.7 |         34.7 |         34.5 |
| Speaker to complete portrait, 95th percentile         |           47.4 |           59.7 |         52.0 |         50.4 |
| Slowest of 120 cuts                                   |           65.1 |           77.6 |         54.2 |         55.9 |

Only four of five visits per desktop version returned an Element Timing entry. The emulated phone returned none. Decode plus the next animation frame is a readiness estimate. A video callback reports expected presentation time. Neither measures pixels on a physical screen. Page FCP varied with dev-server warmup, including a 356 ms first baseline visit. Treat the numbers as a local responsiveness check. The sample is too small to infer a speedup.

Each visit also alternated Tally and Yuri 24 times, allowing 130 ms after the new image was complete. The measured interval ends on the first animation frame observing the intended loaded portrait. Desktop’s 95th percentile rose 12.3 ms, while the phone’s fell 1.6 ms. Every outgoing video checked after the **240 candidate cuts** was paused, disconnected and had its source removed. The last look around restored the room.

## Normal playback and reduced motion

A separate local probe let every take finish at normal speed in the actual Life screen, keeping the reply focused. It checked the chosen media path, duration, one-shot playback, silence, height, draft, focus and final release. It collected media timestamps with `requestVideoFrameCallback` and counted dropped frames independently using `getVideoPlaybackQuality`.

| Final media set           | Files played | Presentation timestamps | Browser-reported drops |
| ------------------------- | -----------: | ----------------------: | ---------------------: |
| Desktop, 1366 × 768       |           30 |           3,241 / 3,241 |              8 / 3,241 |
| Emulated touch, 390 × 844 |           30 |           3,241 / 3,241 |              1 / 3,241 |

The initial full run on `b3cb569b` reported seven desktop drops and one phone drop. Dinh’s third take was the only media file replaced. At `f37b3e13` it was played again on both devices and its 108-frame measurements substituted in the table. All its timestamps appeared on each device. Chromium counted one desktop drop and zero phone drops for that clip. The callback and quality counters measure different aspects of presentation. The screen recordings have their own capture overhead and are excluded from this table.

With reduced motion, the local catalog probe exercised **361 paintings at seven settings**, including 56 distinct paintings with a take and 305 stills. Desktop used 1366 × 768, 1024 × 1366 and 1440 × 640. Touch used 320 × 568, 320 × 481, 390 × 844 and 844 × 390, with both resting and focused layouts represented. In 2,527 views no video was requested. The alt text, caption and decoded still matched the selection, and the height remained stable. This check caught an 8.14 px first-frame shift on Boro’s long name with a focused reply. Removing the caption transition in reduced motion fixed it. The catalog count excludes extra day encodes of an identical painting.

## Release checks

The tested implementation is [`f37b3e138b8fd1cfdee532c92a14380291935e5a`](https://github.com/LeviJohnsonNC/nightcitytales/commit/f37b3e138b8fd1cfdee532c92a14380291935e5a) on [`e19283738b76`](https://github.com/LeviJohnsonNC/nightcitytales/commit/e19283738b76d8bda2977c617af5a8a2a7801551). The later review files are documentation and evidence.

| Check                                                 | Result                                                                                                                                                                                         |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript and scoped lint                            | Passed, including strict compilation of the offline tool and the focused ESLint run                                                                                                            |
| Repository lint                                       | Exit 0, 17 existing warnings in other files                                                                                                                                                    |
| Focused tests                                         | 39 passed                                                                                                                                                                                      |
| Full suite, two workers                               | 8,515 tests in 567 files passed                                                                                                                                                                |
| Production build                                      | Passed, with the existing bundle-size advisory. All 60 clips present, all 30 new files matched.                                                                                                |
| Faces                                                 | 46 passed across desktop Chromium and emulated touch                                                                                                                                           |
| Broadcast                                             | 36 passed in the same one-worker run as Faces                                                                                                                                                  |
| Combined conversation to apartment, TV, paper and map | 4 passed across two layouts and two motion and sound settings                                                                                                                                  |
| Adjacent browser cases                                | 54 passed, covering 32 combat presentation, two counter entry, six home camera, four Life fight and ten map and home cases                                                                     |
| Browser release total                                 | 140 passed with one worker and no retries. Optional film, catalog and timing runs are counted separately.                                                                                      |
| Lighting and gesture review                           | Compared all 30 choices at matching playback times by day and night on desktop and phone. Checked a representative gesture for each actor at 320 × 568, 844 × 390, 1024 × 1366 and 1440 × 640. |

## From Dinh to the paper

[Desktop walkthrough](walk-desktop.webp) · [Emulated touch walkthrough](walk-phone.webp)

[Broadcast #591](https://github.com/LeviJohnsonNC/nightcitytales/pull/591) was already on the base branch. Both features ran together on `f37b3e13` with the furnished apartment and mixed paper in the local Broadcast fixture. An attributed reply from Dinh in the Velvet alcove begins on day nine at 21:55. The story on TV comes from an earlier public event on day eight.

The boards read across each row. The walkthrough ran four times, with ordinary motion and enabled Life and map sound, then reduced motion and sound off, on desktop at 1280 × 800 and emulated touch at 412 × 839.

1. Type “I keep my voice low. Who else knows?” Open status while Dinh’s third sitting plays. The picture pauses under the overlay. Choose **Home**. The 19-minute trip releases the portrait. It is now detached, paused and has no source.
2. In the room, check mute, enable and mute again on the active pass. Choose **Watch TV**, hide and restore the tab, pause the broadcast and select **City desk**. Open **Read cutting** and close it. The frozen report stays behind the cutting. Focus returns to the opener and then to **Watch TV**. The viewer releases its listeners.
3. Leave the apartment view, open status and choose **Screamsheet**. The first cutting has the same headline, date, place and body as the TV cutting. Watching TV left the local read marker untouched. Closing the paper advances it.
4. Open the map and wait for the 3D city, then close it. Focus returns to the map button. The draft is intact. Append “ Still there?” in the same reply field.

All four runs began with the fixture’s 15 normal setup writes, including cast and situation seeding. Once the conversation was ready, only the requested trip changed campaign data. It set the clock, updated location and appended one event. Inventory, money, furnishings and paper stories stayed fixed. TV, the paper and map caused no further campaign writes.

Web Audio analysers saw the active signal move from Life to the unmuted room and later to the map, then back to Life. A running room loop under mute had no measured output. The muted TV and its cutting were quiet, and the quiet runs requested no WebM and measured no signal. The room and map contexts closed on exit. This checks routing and levels programmatically. Listening on speakers or headphones, physical phone behavior, other browser engines and a signed-in campaign remain unverified. No hosted campaign or paid game endpoint was used.

## Reproduce locally

Use the isolated checkout with a frozen Bun install, local Playwright Chromium and a free loopback port. For concurrent Night City visual work, serialize full tests, builds, browser work and graphics measurements with the shared advisory lock at `/private/tmp/nct-visual-review-bfc761da.lock`. All checks here used one Playwright worker on 5814.

```sh
bun run lint
bun run typecheck
bun run test --maxWorkers=2
bun run build
PW_PORT=5814 bunx playwright test e2e/faces-of-night-city.spec.ts e2e/night-city-broadcast.spec.ts --workers=1 --retries=0
PW_PORT=5814 bunx playwright test e2e/counter-entry.spec.ts e2e/life-fight.spec.ts e2e/home-camera.spec.ts e2e/map-home.spec.ts e2e/combat-presentation.spec.ts --workers=1 --retries=0
```

The optional [Playwright review fixture](../../../e2e/faces-of-night-city.spec.ts) uses invented exchanges on the existing scene-review route. It substitutes local campaign and turn adapters in the browser. To capture the cast, run the same spec with the settings below. The timing comparison needs the baseline commit available in Git history.

```sh
PW_PORT=5814 FACES_CAST=faces.local/frames bunx playwright test e2e/faces-of-night-city.spec.ts --workers=1 -g 'Fixer portraits|Ripperdoc portraits'
PW_PORT=5814 FACES_CONTACTS=1 FACES_BOARD=faces.local/likeness.png bunx playwright test e2e/faces-of-night-city.spec.ts --workers=1 --project=desktop -g 'reference board'
PW_PORT=5814 FACES_CONTACTS=1 FACES_REEL=faces.local/reel bunx playwright test e2e/faces-of-night-city.spec.ts --workers=1 -g 'record the conversation reel'
PW_PORT=5814 FACES_COMPARE=contacts FACES_REVIEW=faces.local/bench bunx playwright test e2e/faces-of-night-city.spec.ts --workers=1 --repeat-each=5 -g 'review the conversation camera'
```

[Encode the recorder output with FFmpeg](../README.md#reproduce-the-review). The smaller films included here preserve capture timing at 30 fps. The separate detail cut uses the source frames at 24 fps. No audio track is included. Extra catalog, continuous playback and combined walkthrough probes were local review aids. The committed suites exercise the shipping camera and Broadcast independently.
