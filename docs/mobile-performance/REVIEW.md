# Mobile performance review

Start on **Auto**. Open the gauge beside sound in the apartment or a fight. **Performance** keeps the lighting and rendering resolution lower. **Quality** keeps full detail. The choice applies immediately in both scenes, stays in this browser when storage is available and never touches a save. Auto is the default, including when storage is unavailable.

## Review on the affected iPhone

Use the PR build and the same character, room and encounter as the comparison build. A hosted copy of main will only show the change after publication. Record phone model, iOS, build, Safari or Home Screen, orientation and Low Power Mode. Keep campaign text out of traces.

1. Enter the apartment cold. Walk, turn right, enable Follow and turn left. Stop and watch for detail to return. Check a daylight change, a picture, a chair move and the TV. Rotate the phone. Look for a blank frame, stale selection or a pause that eats a tap.
2. Open a busy fight. Tap Shoot immediately, change target, fire, hurry a second shot and end the turn. Check the portrait, gun in hand, muzzle, cover, impacts, aim percentages and return to control. Confirm health, ammo and positions after a saved turn and reload.
3. Repeat on Performance if Auto still stutters. Compare Quality at rest. Check mute, unmute, reduced motion and a brief app switch. Repeat after ten minutes of play to catch heat-related slowdown.
4. For timing, alternate the two builds at least three times. Separate loading, active movement, aiming and firing. Target 95% of active frame gaps at or below 35 ms, no recurring gaps over 100 ms, visible feedback within 100 ms on 95% of taps and ordinary shot duration within 10% for the same shot. Use Safari’s Frames timeline, then repeat with the inspector detached.

For local comparisons use `/test-home` in the studio and corporate apartment. For combat, use these paths on **each build**. Both use local game fixtures. Avoid the authenticated combat harness for timing because it writes to a real campaign.

```text
/test-fight?at=g2&seed=5&fight=Door%20guard:pistol,Lookout:fists&crowd=few&who=solo&model=ember&body=heavy_armorjack&head=kevlar&guns=heavy_pistol&chrome=cyberarm,popup_melee,cyberleg,cybereye,techhair,light_tattoo
/test-fight?at=d4&seed=5&fight=Guard:pistol,Bouncer:fists,Rook:enforcer,Reef:pistol&crowd=packed&who=solo&model=ember
```

## Local measurements

Production builds of `c4b4b8f5` and `83f02a80` on an M1 Pro Mac. Playwright WebKit 26, 390 × 844 CSS pixels, touch, 3× device scale, normal motion and muted sound. Local assets, fresh browser per run, external traffic blocked. The hosted-only soundtrack was unavailable on the reference server. No physical iPhone, signed-in campaign, speaker playback, heat or battery measurements. Browser animation callbacks can arrive before the display presents the image.

The [18 fight trials](fights.csv) and [12 room trials](rooms.csv) list each run in order within its scene. Base is the original build. Auto and Performance are the PR. The first 1,500 ms start with the enabled Follow control and sized canvas at home, or the first rendered board with Your turn in combat. Each percentile uses the nearest rank within that trial.

### Fights

Each cell is the median of three interleaved trials. The first three columns show the 95th percentile gap between animation callbacks in milliseconds. A smaller gap means less waiting for the next update. The last column measures ordinary time from Fire to one remaining action. All 18 runs showed the close-up, a loaded portrait and the expected action count.

| Scene and build                | Waiting | Aim | Shot | Time to regain control |
| ------------------------------ | ------: | --: | ---: | ---------------------: |
| Air · base                     |      39 |  42 |   55 |                 1.98 s |
| Air · Auto                     |      22 |  21 |   25 |                 1.93 s |
| Air · Performance              |      22 |  20 |   24 |                 1.94 s |
| Packed Totentanz · base        |      43 |  72 |   68 |                 1.44 s |
| Packed Totentanz · Auto        |      24 |  26 |   34 |                 1.41 s |
| Packed Totentanz · Performance |      27 |  29 |   35 |                 1.40 s |

- Waiting covers 1.85–5.55 s after the rendered board showed Your turn. Aim starts at Shoot and ends at Fire. The longest gap across these phases and playback on either new mode was 71 ms. One crowded Auto run reached 38 ms at the 95th percentile during firing. The return from a close-up can still take 57 ms. Performance spends fewer pixels and keeps simpler shadows. It did not always beat Auto here.
- As a proxy for feedback, the first callback after the aiming panel appeared or disappeared took 35–53 ms from pointer down on Auto and Performance. A physical display and real finger taps still need checking.
- The tradeoff for starting custom portraits earlier was a later first board in these local trials. Navigation to Your turn went from 3.08 to 3.20 s at Air and 3.07 to 3.28 s at Totentanz on Auto. Median worst gaps in the next 1.5 seconds dropped from 279 to 56 ms and 269 to 78 ms respectively. One shared body request replaced two. Muted fights made zero effect requests, down from 133.
- In a separate club stress test the harness withheld callbacks during the shot to simulate a badly stalled foreground tab. At roughly 115 ms intervals it took 3.08–3.14 s on base and 1.69–1.71 s after the clock change on `d05f07ab`. Ordinary runs took 1.38 s and 1.37 s. Catch-up preserves pacing through a stall without making every missing frame visible.

### Apartment

In 12 interleaved trials the original repeated model preparation pause disappeared from the same 2.5–4.3 second window after the room opened. Other pauses remain. The table gives medians across three runs per cell. The turn column uses the first 480 ms of the close left turn. The last column shows the **count** of gaps over 100 ms across all three runs, from room readiness through the day change.

| Room and build   | Worst preparation gap | Close turn p95 | Day change p95 | Gaps over 100 ms |
| ---------------- | --------------------: | -------------: | -------------: | ---------------: |
| Studio · base    |                157 ms |          16 ms |          18 ms |                6 |
| Studio · Auto    |                 22 ms |          18 ms |          20 ms |                2 |
| Corporate · base |                145 ms |          17 ms |          20 ms |                3 |
| Corporate · Auto |                 20 ms |          18 ms |          27 ms |                2 |

The median close turn stayed at 13 ms. The Mac showed no consistent turn timing gain. The studio opened in 778 ms on base and 802 ms on Auto. Corporate took 854 ms and 873 ms respectively. Muted effects requests fell from 12 to zero. In four Auto runs there was still one gap of 159–181 ms near entry or a camera change. That gap also appeared in a separate trial with no worker or model preparation. The old model task spent 141–152 ms in the game’s frame callback. The additional gaps occurred outside it, and a diagnostic GPU read sometimes blocked. The physical phone needs a trace here before attributing all of this to one cause.

Separate graphics counters on `75e39884` found about 60% less lighting work per close turning frame. Full-screen triangle passes covered 30.6 → 12.4 million pixels in the studio and 37.9 → 16.0 million in corporate. The counter sums viewport areas. It does not measure GPU time. Once settled, the room drew 30 times in a 1.2 s sample, down from 95–96. Walking, keys, touches, camera turns and photo capture wake it up.

## What changed and what to protect

- **Lighting.** Opaque WebGL board surfaces use the existing prop-light shader. Airborne light and the fallback retain their own blending. A frozen comparison on `d05f07ab` changed zero RGB pixels at Air and Totentanz. Turning off those same lights changed 158,221 and 39,326 pixels. The apartment reuses a smaller lighting layer through a phone turn. Auto restores the detailed layer and refines it when the view stops. Performance uses eight rounds. Photos finish the exposure with full shadows.
- **Animation.** Reuse a matching fighter image only on a fast resting frame. Always update movement, aim and shots. We discarded a one-frame pose delay that made the crowded fight worse. Pack tall fighters together while preserving the original draw order. The maximum transfer measured after the crowded close-up on `d05f07ab` fell from 2048 × 1024 before packing to 1024 × 768 on Auto and 1024 × 640 on Performance. The separate close-up keeps its own resolution.
- **Loading.** Prepare pet geometry in a cancellable worker with a time-sliced fallback. Share the decoded body between the combat badge and board briefly. Start with complete figures, then load optional close-up models in pairs. A shot can use the board figure if the extra files are late. Muted scenes skip effect downloads. Unmuting starts a queue with up to three concurrent fetches and decodes.
- **Clock.** On a small screen, Auto steps down after eight accumulated misses over 35 ms. It needs 90 consecutive frames of 27 ms or better to restore detail. Foreground catch-up stops at 120 ms. Subdivide motion and paint once. Reset after a tab switch. Only presentation changes. No engine, damage, position, save, database or migration changes.

## Regression checks

The [progress record](PROGRESS.md) separates prototype trials from the review build. The automated regression cases in [mobile-performance.spec.ts](../../e2e/mobile-performance.spec.ts) use local fixtures with the real renderers. Run `bun run test:browser e2e/mobile-performance.spec.ts --workers=1` to check the shared preference, room recovery, muted startup and firing while detail models are unavailable.

Across the selected desktop and phone cases, 36 passed on accelerated Chromium on the Mac. The camera and equipment flows, map transition, fight playback, keyboard, reduced motion, TV and Get Ready checks kept their original assertions and time limits. For tests that force SwiftShader we used local copies with Metal launch options and adjusted import paths. The keyboard case runs on desktop only and the phone turn probe runs on the phone layout only.

The original desktop run had three timeouts in the inspector, weapon swap and first shooting test. We stopped that run during the next case and switched to Metal. A separate default headless Chromium comparison on the two production builds also timed out on the swap. Main reached the rifle and stalled waiting for the button to re-enable. The PR missed the 30 s wait for the first rifle button. Software rendering remains a limitation. The earlier portrait work can add startup cost, so check time to the first usable control on the phone as well as smoothness after entry.
