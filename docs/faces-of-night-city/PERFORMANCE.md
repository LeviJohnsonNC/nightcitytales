# Conversation camera checks

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](../one-gm.md)). The code is in the history of this repository.

The Life screen can cut between the room, the speaker and an item while a player is typing. These checks use the normal client with a local, invented campaign. They don't exercise an account, a hosted turn or physical phone hardware.

[Desktop clip](conversations.mp4) · [Phone clip](conversations-phone.mp4) · [Portrait variants](README.md#what-performs) · [Source and export sizes](ASSETS.md)

The two films, lighting review, timing and caption checks used the implementation at `15cb477c`. The PR records the revision used for release checks.

## First paint and repeated changes

| Metric                                 | Desktop before | Desktop with Faces | Phone before |        Phone with Faces |
| -------------------------------------- | -------------: | -----------------: | -----------: | ----------------------: |
| Page first contentful paint            |        64.0 ms |            60.0 ms |      56.0 ms |                 48.0 ms |
| Portrait decoded, next animation frame |        45.7 ms |            28.0 ms |      35.4 ms |                 23.5 ms |
| First painted portrait                 |        58.1 ms |            36.4 ms |      50.9 ms | 42.4 ms (2 of 5 visits) |
| First submitted video frame            |              — |            21.2 ms |            — |                 18.1 ms |
| Browser frame interval, median         |        16.7 ms |            16.7 ms |      16.7 ms |                 16.7 ms |
| Browser frame interval, p95            |        16.7 ms |            16.7 ms |      16.7 ms |                 16.7 ms |
| Intervals over 34 ms                   |       0 / 1489 |           0 / 1490 |     0 / 1487 |                0 / 1489 |
| Dropped video frames                   |              — |            5 / 570 |            — |                 2 / 570 |
| Speaker change, median                 |        34.3 ms |            34.3 ms |      34.3 ms |                 34.3 ms |
| Speaker change, p95                    |        35.8 ms |            36.1 ms |      36.1 ms |                 36.2 ms |
| Unreleased old videos                  |              — |            0 / 120 |            — |                 0 / 120 |

## What the numbers measure

All times use local Chromium 141, Playwright 1.56.1 on macOS 15.5 arm64. One worker, one review process holding the shared graphics lock. Desktop was 1366 × 768 and touch was an emulated Pixel 7 at 390 × 844 CSS pixels. No network or CPU throttling. These are local rendering measurements. Vite startup and development middleware make the absolute page times unsuitable as a production forecast.

The paired comparison serves the original SceneHero from bfc761da7f3c027c9b8a586f9db05f9d76a8bda3 and the new one in the same Life application with the same local ledger. It resolves relative imports from the old file in its temporary location. The original camera has no video element. The separate [desktop](before-1366-gio.webp) and [phone](before-390-gio.webp) captures at the start of development show the original screen before the feature was added.

- Each column summarizes five independent page visits. Times are medians of the individual runs. First contentful paint starts at navigation and can be the shell. The three portrait times start when the original image enters the DOM. The decode proxy uses the next animation frame after decode. The painted image uses Chromium element timing. Video timing uses the first expected display time from requestVideoFrameCallback. This can precede the recorded image paint. It does not include the full 140 ms reveal.
- Frame intervals come from requestAnimationFrame over 4.95 seconds, including Gio’s complete 4.75 second shot. The p95 shown is the median of the runs’ 95th percentiles. Media drops come from getVideoPlaybackQuality. Frame counts are sums. Recording is off during this measurement.
- Each visit switches speakers 24 times, alternating between Gio and Tavi. The timer starts just before changing the synthetic exchange and stops on the first frame with the correct loaded picture. The next change follows 130 ms later. The median and p95 pool all 120 changes in each column. Each old movie was checked for detachment, pause and removal of its source. The last switch returns to the unoccupied camera.

### When the face appeared on screen

Chromium reported the portrait’s element timing in only two of the five phone visits with Faces. The other three columns have five readings each. To check the visible change directly, I repeated the same five pairs on each layout, this time with a separate Chromium screencast. The times below run from insertion of the original portrait to the first sampled browser frame showing Gio. They include capture overhead and can miss a frame between samples. They are separate from the unobstructed browser measurements above.

| Layout             | First visible samples (ms)   |  Median |
| ------------------ | ---------------------------- | ------: |
| Desktop before     | 48.6, 46.8, 46.4, 48.7, 45.4 | 46.8 ms |
| Desktop with Faces | 45.3, 48.7, 42.3, 47.6, 45.4 | 45.4 ms |
| Phone before       | 39.0, 35.2, 34.9, 36.2, 35.9 | 35.9 ms |
| Phone with Faces   | 29.0, 35.5, 33.0, 42.3, 40.0 | 35.5 ms |

I read the first five successive frames of each visit and used the browser timestamps relative to insertion. A visible painting counts even partway through the original fade. The new camera waits for the full painting before displaying it. I excluded frames showing only a caption over the room or its light. A first attempt using correlation with a later frame mistook the change in head angle for a delayed appearance, so I used the visible picture itself on all 20 visits.

Across iterations the order changed. At `116fbd08`, the medians for the first visible painting were 46.3 ms before and 66.2 ms with Faces on desktop, 36.4 and 54.0 ms on the phone. At `4e4589d7` those pairs were 48.0 and 47.3 ms on desktop, 35.8 and 31.9 ms on the phone. Five samples and the recording overhead don't support a claim that this version paints faster.

## What loads

The original Gio portrait accounted for 179,636 bytes on each test device. A visit that starts directly on his closeup adds the 437,975-byte WebM and, on the phone, the 56,732-byte image of the downstairs bar. That gives a total of 617,611 bytes on desktop and 674,343 on the phone for the art in that shot. These are encoded body sizes, excluding the rest of the page, transport headers and cache savings. When the bar was already on screen, a separate delayed-load check verified that the same room image stayed mounted through the cut and return, without another request.

The thirty silent clips total 8,657,493 bytes in the distribution. They range from 145,439 to 437,975 bytes, with a median of 294,248. Only the selected clip can load. The offline source plates and the movies in this guide aren't runtime dependencies.

The current frame stays up at the end of the take. Changing speakers or leaving the shot pauses the old video, clears the source and asks the browser to release it. The tests check those operations directly. They do not measure the browser’s internal GPU memory. No motion asset is requested on a reduced-motion visit. A blocked play request, a missing video, or a browser that can't play VP9 leaves the original picture available.

## What the clips show

Both recordings use real-time browser screencasts, without seeking during the takes. Gio looks up while the player types. Kit interrupts, the room returns and the full draft remains. Merle leans into the light at the rink. Harlan plucks the bell in daylight. Mama Ishii is the static fallback. The artificial jumps between locations exercise interruption and skip normal travel time.

The captures preserve the browser timestamps and hold the final painting for 1.75 seconds. The silent H.264 exports run at 60 fps to carry the browser’s timing. The actual performance assets are 24 fps. Chromium reported 4 dropped frames out of 400 during the desktop recording and 3 of 401 on the phone. The measurements above were taken separately, without the recorder.

## Browser coverage

All browser runs used Playwright on loopback port 5814 with one worker. Builds, full suites and visual checks took the shared review lock one at a time. Each Faces run uses the real Life screen with controlled local turns. It blocks remote requests and rejects writes over the network. The captured role, names, conversation and inventory come from the fixture.

- The 38 standard cases cover both viewports. They test all thirty files, rotation by campaign day, an anonymous bartender, a caller, a foreground item, an ambiguous speaker, a mere mention, a dead contact, an absent contact and an explicit look around. They also exercise a submitted turn and a reload.
- Playback tests cover slow and interrupted transfers, missing art, denied playback, unsupported video, reduced motion, an offscreen picture, page suspension, the map and the picture viewer. The composer checks include a short keyboard viewport, caret position and the same text across a change of speaker.
- The additional lighting run compares 90 scene crops. Desktop sizes are 1366 × 768, 1440 × 640, 1024 × 1366 and 768 × 1024. Touch sizes are 390 × 844, 320 × 568, 430 × 932 and 844 × 390. The test compares height with the room, checks for horizontal overflow and measures where the lettering falls relative to the hands in the three low Xanadu gestures.
- The reference board exercises the existing contact picture, guest card data, apartment drawing and encounter drawing. The unit tests cover campaign and directory keys for all 36 standing characters, 32 shopkeepers and the ten regulars. No character is invited or added to an encounter in a real campaign.

I also ran a separate local layout check on all 335 wider-cast paintings, using the actual Life hero with a test-only list of the output from the portrait selectors. That covers 102 standing-cast, 78 keeper and 155 walk-on pictures. At 320 × 568, 320 × 481 with the composer focused at keyboard height, 390 × 844 and 1366 × 768, every picture decoded and every name and alt matched. None started a movie, changed the height of the shot within its layout or overflowed the page. This checked presentation only. It didn't select speakers for a campaign.

The first reduced-motion inspection found a CSS transition still running just after image decode in 133 of 1,340 samples. Even the global 0.01 ms duration could leave the portrait transparent until the next few frames. The portrait now explicitly has no transition property. I repeated the [four-layout check](wider.webp) with the same images and required full opacity and zero running animations at the first check after load and decode.

### When the header covers a face

A viewport test alone missed the opaque header. On a short screen the browser can scroll the reply into view while the header hides a person's eyes. Playback now waits until at least three quarters of the portrait are visible below the header. The page keeps its ordinary scroll and keyboard behaviour. If another speaker arrives while the shot is hidden, their video will wait too.

In a separate Playwright WebKit 26.0 run, all 30 shots played on desktop and with an emulated touch screen. The two reduced-motion cases stayed still. On the touch-only pass at 390 × 664 and 390 × 481 I tapped the composer, kept a draft, scrolled the picture behind the header, switched speakers and scrolled back. The first clip paused and the new one made no request until it came back into view. This was a local WebKit run. I didn't test a physical iPhone.

A supplemental Chromium axe check covered the painted room, hidden name, expanded illustration, Olin, Merle, Harlan and a shopkeeper on both layouts. The open picture and its accessible tree said **Bartender**. With the original 200 ms dialog transition settled, these checks reported no violations. The first contrast scan of the dialog caught it partway through its fade. Contrast on top of the paintings also required a visual check.

### Reading the place name

[Two views of Gio and one of Harlan](lettering.webp) show the small place name before the last lettering pass on the left and with the new shadow on the right. These paired crops are from the local style trial. The underlying faces match in each pair. The colour and shadow apply only to those letters. The shirt and the chrome still catch the light.

To check the labels over a changing picture, I paused each of the 30 files at 1.26 seconds and included two static portraits. I repeated those 32 shots at 1366 × 768, 1440 × 640, 768 × 1024, 390 × 844, 320 × 568 and 844 × 390. In each shot I measured the background, including text shadow, directly under the letters with a separate mask of the rendered glyphs. I compared the foreground colour with that background at pixels with over 42% letter coverage. My targets were 4.5 for small type and 3 for large bold names.

In 19 of 192 shots the small place name had one or more pixels below its target. The lowest contrast ratio was 2.09, on a lit sleeve. The repeated check on the committed style found none below target. The lowest ratio under the place name was 7.05. These measurements sample specific moments in Chromium. They don't certify every frame or every browser.

## From the bar to the map

[Desktop sequence](together-desktop.webp) · [Phone sequence](together-phone.webp)

After [Broadcast](https://github.com/LeviJohnsonNC/nightcitytales/pull/591) reached main, I merged `4117a2c9f1158f079c570bf5e498f676908985e1` into Faces. At `de5d8f23caecb3ccd5686dceff7a746eaae1961f` the two browser suites passed all 38 Faces and 36 Broadcast cases. I also exercised the following sequence in one Life session, without a reload or a test jump between locations.

The local Playwright setup used the Broadcast fixture’s furnished apartment and mixed paper. I set its opening location to Club Atlantis at 21:55 on day nine and appended an arrival, a question and an attributed reply from Gio in the downstairs bar. The fixture already had a public story about Club Atlantis on day eight. These are synthetic events. The bar conversation does not create a headline.

1. Type “I keep my voice low. Who else knows?” while Gio looks up. On a short phone, scroll up for his eyes. Opening status pauses him. Choose **Home**. The ordinary Life travel action takes 19 minutes in this example. The previous movie is paused, detached and has no source.
2. Choose **Watch TV**. Hide the page and show it again, pause the broadcast and tune to **City desk**. Open the cutting and close it. The receiver stays still behind the cutting. Focus returns to its opener and then to **Watch TV**. No listener stays attached to the closed viewer.
3. Leave the room, open status and expand **More status and tools** if needed. Open **Screamsheet** and read the first cutting. Its text matches the TV cutting. Both show the published day, place, headline and deck. Neither includes private notes. The TV does not mark the paper read. Only closing the paper advances the local read marker.
4. Close status, open the map and wait for the 3D city. Close it and check focus on the map button. Return to the composer and append “ Still there?” to the original draft.

I ran that sequence on desktop at 1280 × 800 and on emulated touch at 412 × 839 with motion and Life and map sound on, then with reduced motion and sound off. I repeated the four visits with Web Audio analysers connected in parallel to the output paths. On all eight visits, after initial campaign setup only the deliberate trip changed the campaign. The three calls set the clock, updated the location and appended one travel event. The TV, paper and map added no writes. Cash, inventory and the saved apartment matched throughout. No requests went to hosted game services.

The apartment can keep an ambient loop running behind its mute. In both active visits with analysers I turned the room sound on, measured a signal, muted it and checked the level again. The muted TV and cutting samples measured zero. Life sound suspended in the apartment, the room context closed on exit, the map had the sole active signal while open and its context closed on return. In the two quiet visits with analysers all samples were silent and no performance movie loaded. These were signal and playback checks, without a headphone or physical-device listening test.

The following command runs the two committed suites. The additional walkthrough used a local fixture and is described above.

```sh
PW_PORT=5814 bunx playwright test e2e/faces-of-night-city.spec.ts \
  e2e/night-city-broadcast.spec.ts --workers=1
```

## Existing suites

| Browser spec        | Passed | Total |
| ------------------- | -----: | ----: |
| Counter entry       |      2 |     2 |
| Life fight          |      4 |     4 |
| Home camera         |      6 |     6 |
| Home map            |     10 |    10 |
| Combat presentation |     32 |    32 |
| Combat acting       |     14 |    24 |

At `de5d8f23caecb3ccd5686dceff7a746eaae1961f`, 68 of 78 existing cases passed. The five Dispatch office preview cases below failed on both layouts. I ran just those ten cases in a separate archive of main `4117a2c9f1158f079c570bf5e498f676908985e1`, which included Broadcast and no Faces changes. I checked 6,421 files against Git, including the source, assets, tests and build configuration, then installed the frozen dependencies separately. All ten failed at the same assertion or timed out at the same request. The actions, reported mismatches and page snapshots matched after removing generated element references. The desktop control sampled the interim “Reading…” label on line 500 where the Faces run sampled “Preview changes” twice. Both ended at the identical dialog without “AI assisted”. These existing failures remain open.

| Dispatch test source              | Same observation on both branches                                    |
| --------------------------------- | -------------------------------------------------------------------- |
| Decoy refinement, line 169        | Staff entrance remained unselected after the dummy envelope request. |
| Improvised alarm, line 229        | The preview had zero alternatives where two were expected.           |
| Private listener, line 389        | No Ganger 1 alternatives appeared where two were expected.           |
| Improvised method, line 500       | The dialog did not show the expected “AI assisted” label.            |
| Closing on a slow reply, line 614 | The test timed out waiting for its local deferred review request.    |

```sh
PW_PORT=5814 bunx playwright test e2e/life-fight.spec.ts e2e/map-home.spec.ts \
  e2e/counter-entry.spec.ts e2e/home-camera.spec.ts e2e/combat-presentation.spec.ts \
  e2e/combat-acting.spec.ts --workers=1
```

[Reproduce the camera comparisons](README.md#reproduce-the-review)
