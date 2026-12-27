# Conversation camera checks

The Life screen can cut between the room, the speaker and an item while a player is typing. These checks use the normal client with a local, invented campaign. They don't exercise an account, a hosted turn, WebKit or physical phone hardware.

[Desktop clip](conversations.mp4) · [Phone clip](conversations-phone.mp4) · [Portrait variants](README.md#what-performs) · [Source and export sizes](ASSETS.md)

The normal-motion recordings, timings and lighting checks used `116fbd08`. The subsequent change removes a residual transition on still portraits when reduced motion is on. The four-layout still check below covers that change. The PR records the revision used for release checks.

## First paint and repeated changes

| Metric                                 | Desktop before | Desktop with Faces | Phone before | Phone with Faces |
| -------------------------------------- | -------------: | -----------------: | -----------: | ---------------: |
| Page first contentful paint            |        64.0 ms |            60.0 ms |      56.0 ms |          52.0 ms |
| Portrait decoded, next animation frame |        40.4 ms |            43.4 ms |      34.2 ms |          51.5 ms |
| First painted portrait                 |        57.8 ms |            51.2 ms |      48.6 ms |                — |
| First submitted video frame            |              — |            44.2 ms |            — |          38.8 ms |
| Browser frame interval, median         |        16.7 ms |            16.7 ms |      16.7 ms |          16.7 ms |
| Browser frame interval, p95            |        16.7 ms |            16.8 ms |      16.7 ms |          16.7 ms |
| Intervals over 34 ms                   |       0 / 1489 |           0 / 1490 |     0 / 1491 |         0 / 1492 |
| Dropped video frames                   |              — |            4 / 570 |            — |          4 / 570 |
| Speaker change, median                 |        34.5 ms |            34.2 ms |      34.1 ms |          34.5 ms |
| Speaker change, p95                    |        36.5 ms |            36.1 ms |      36.3 ms |          36.0 ms |
| Unreleased old videos                  |              — |            0 / 120 |            — |          0 / 120 |

## What the numbers measure

All times use local Chromium 141, Playwright 1.56.1 on macOS 15.5 arm64. One worker, one review process holding the shared graphics lock. Desktop was 1366 × 768 and touch was an emulated Pixel 7 at 390 × 844 CSS pixels. No network or CPU throttling. These are local rendering measurements. Vite startup and development middleware make the absolute page times unsuitable as a production forecast.

The paired comparison serves the original SceneHero from bfc761da7f3c027c9b8a586f9db05f9d76a8bda3 and the new one in the same Life application with the same local ledger. It resolves relative imports from the old file in its temporary location. The original camera has no video element. The separate [desktop](before-1366-gio.webp) and [phone](before-390-gio.webp) captures at the start of development show the original screen before the feature was added.

- Each column summarizes five independent page visits. Times are medians of the individual runs. First contentful paint starts at navigation and can be the shell. The three portrait times start when the original image enters the DOM. The decode proxy uses the next animation frame after decode. The painted image uses Chromium element timing. Video timing uses the first expected display time from requestVideoFrameCallback. This can precede the recorded image paint. It does not include the full 140 ms reveal.
- Frame intervals come from requestAnimationFrame over 4.95 seconds, including Gio’s complete 4.75 second shot. The p95 shown is the median of the runs’ 95th percentiles. Media drops come from getVideoPlaybackQuality. Frame counts are sums. Recording is off during this measurement.
- Each visit switches speakers 24 times, alternating between Gio and Tavi. The timer starts just before changing the synthetic exchange and stops on the first frame with the correct loaded picture. The next change follows 130 ms later. The median and p95 pool all 120 changes in each column. Each old movie was checked for detachment, pause and removal of its source. The last switch returns to the unoccupied camera.

### When the face appeared on screen

Chromium supplied no image element timing for the five phone visits with Faces. The dash in that row means no reading. To check the visible change directly, I repeated the same five pairs on each layout, this time with a separate Chromium screencast. The times below run from insertion of the original portrait to the first sampled browser frame showing Gio. They include capture overhead and can miss a frame between samples. They are separate from the unobstructed browser measurements above.

| Layout             | First visible samples (ms)   |  Median |
| ------------------ | ---------------------------- | ------: |
| Desktop before     | 54.6, 46.5, 46.1, 45.0, 46.3 | 46.3 ms |
| Desktop with Faces | 65.4, 68.4, 66.2, 73.0, 63.6 | 66.2 ms |
| Phone before       | 34.8, 40.0, 35.1, 36.4, 36.4 | 36.4 ms |
| Phone with Faces   | 55.6, 54.0, 44.7, 43.5, 57.5 | 54.0 ms |

I read the first four successive frames of each visit and used the browser timestamps relative to insertion. A visible painting counts even partway through the original fade. The new camera waits for the full painting before displaying it. I excluded frames showing only a caption over the room or its light. A first attempt using correlation with a later frame mistook the change in head angle for a delayed appearance, so I used the visible picture itself on all 20 visits.

## What loads

The original Gio portrait accounted for 179,636 bytes on each test device. A visit that starts directly on his closeup adds the 437,975-byte WebM and, on the phone, the 56,732-byte image of the downstairs bar. That gives a total of 617,611 bytes on desktop and 674,343 on the phone for the art in that shot. These are encoded body sizes, excluding the rest of the page, transport headers and cache savings. When the bar was already on screen, a separate delayed-load check verified that the same room image stayed mounted through the cut and return, without another request.

The thirty silent clips total 8,657,493 bytes in the distribution. They range from 145,439 to 437,975 bytes, with a median of 294,248. Only the selected clip can load. The offline source plates and the movies in this guide aren't runtime dependencies.

The current frame stays up at the end of the take. Changing speakers or leaving the shot pauses the old video, clears the source and asks the browser to release it. The tests check those operations directly. They do not measure the browser’s internal GPU memory. No motion asset is requested on a reduced-motion visit. A blocked play request, a missing video, or a browser that can't play VP9 leaves the original picture available.

## What the clips show

Both recordings use real-time browser screencasts, without seeking during the takes. Gio looks up while the player types. Kit interrupts, the room returns and the full draft remains. Merle leans into the light at the rink. Harlan plucks the bell in daylight. Mama Ishii is the static fallback. The artificial jumps between locations exercise interruption and skip normal travel time.

The captures preserve the browser timestamps and hold the final painting for 1.75 seconds. The silent H.264 exports run at 60 fps to carry the browser’s timing. The actual performance assets are 24 fps. Chromium reported 2 dropped frames out of 401 during the desktop recording and 4 of 402 on the phone. The measurements above were taken separately, without the recorder.

## Browser coverage

All browser runs used Playwright on loopback port 5814 with one worker. Builds, full suites and visual checks took the shared review lock one at a time. Each Faces run uses the real Life screen with controlled local turns. It blocks remote requests and rejects writes over the network. The captured role, names, conversation and inventory come from the fixture.

- The 36 standard cases cover both viewports. They test all thirty files, rotation by campaign day, an anonymous bartender, a caller, a foreground item, an ambiguous speaker, a mere mention, a dead contact, an absent contact and an explicit look around. They also exercise a submitted turn and a reload.
- Playback tests cover slow and interrupted transfers, missing art, denied playback, unsupported video, reduced motion, an offscreen picture, page suspension, the map and the picture viewer. The composer checks include a short keyboard viewport, caret position and the same text across a change of speaker.
- The additional lighting run compares 90 scene crops. Desktop sizes are 1366 × 768, 1440 × 640, 1024 × 1366 and 768 × 1024. Touch sizes are 390 × 844, 320 × 568, 430 × 932 and 844 × 390. The test compares height with the room, checks for horizontal overflow and measures where the lettering falls relative to the hands in the three low Xanadu gestures.
- The reference board exercises the existing contact picture, guest card data, apartment drawing and encounter drawing. The unit tests cover campaign and directory keys for all 36 standing characters, 32 shopkeepers and the ten regulars. No character is invited or added to an encounter in a real campaign.

I also ran a separate local layout check on all 335 wider-cast paintings, using the actual Life hero with a test-only list of the output from the portrait selectors. That covers 102 standing-cast, 78 keeper and 155 walk-on pictures. At 320 × 568, 320 × 481 with the composer focused at keyboard height, 390 × 844 and 1366 × 768, every picture decoded and every name and alt matched. None started a movie, changed the height of the shot within its layout or overflowed the page. This checked presentation only. It didn't select speakers for a campaign.

The first reduced-motion inspection found a CSS transition still running just after image decode in 133 of 1,340 samples. Even the global 0.01 ms duration could leave the portrait transparent until the next few frames. The portrait now explicitly has no transition property. I repeated the [four-layout check](wider.webp) with the same images and required full opacity and zero running animations at the first check after load and decode.

## Existing suites

| Browser spec        | Passed | Total |
| ------------------- | -----: | ----: |
| Counter entry       |      2 |     2 |
| Life fight          |      4 |     4 |
| Home camera         |      6 |     6 |
| Home map            |     10 |    10 |
| Combat presentation |     32 |    32 |
| Combat acting       |     14 |    24 |

The five failures below occurred on both layouts. For a control, I ran the ten cases from a local archive of main `ad904c0437f86c963eee62999f576d2831c30185` with no Faces code, clips or changes to the tests. I checked 1,968 files against the archive and compared the Playwright assertion site, action, reported mismatch and page snapshot for each trace. All ten matched after removing the generated element reference numbers. These are failures in the existing Dispatch office preview tests and remain open.

| [Dispatch test source](../../e2e/combat-acting.spec.ts) | Same observation on both branches                                    |
| ------------------------------------------------------- | -------------------------------------------------------------------- |
| Decoy refinement, line 169                              | Staff entrance remained unselected after the dummy envelope request. |
| Improvised alarm, line 229                              | The preview had zero alternatives where two were expected.           |
| Private listener, line 389                              | No Ganger 1 alternatives appeared where two were expected.           |
| Improvised method, line 500                             | The dialog did not show the expected “AI assisted” label.            |
| Closing on a slow reply, line 614                       | The test timed out waiting for its local deferred review request.    |

```sh
PW_PORT=5814 bunx playwright test e2e/life-fight.spec.ts e2e/map-home.spec.ts \
  e2e/counter-entry.spec.ts e2e/home-camera.spec.ts e2e/combat-presentation.spec.ts \
  e2e/combat-acting.spec.ts --workers=1
```

[Reproduce the camera comparisons](README.md#reproduce-the-review)
