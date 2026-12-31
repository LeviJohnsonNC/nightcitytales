# Glass rolls

[Watch a regular roll and a critical with sound](glass-rolls.mp4) · [Listen to the main throw](../../public/audio/dice/glass-roll.mp3)

The question stays in place. The odds, cost and roll button share one line on a wide screen. The die lands beside the total, and the next line tells you what happened. These two frames show the same service-gate check in Life, with a local save and a fixed roll of nine.

![Basic Tech with seven Luck left. A point would change the odds from 90% to 91%.](gate-ready.png)

![The nine and a modifier of thirteen beat DV 13 by nine.](gate-result.png)

## Try it

Open `/style#glass-rolls` in a local build. The examples use the game's check component, preview and roll functions. A selected case supplies the faces for review. Choose a random roll to play it without a preset.

1. Open **Roll details**, spend one Luck, then take it back. Press Enter to roll. A second press during the throw should leave the result alone.
2. Select the natural 10. Wait for the first die to land, then watch for the second and listen to the shorter contact. Try the natural 1 to see how a tied DV resolves.
3. Tap either landed die. Swipe or use the arrow keys to turn it and Escape to close. The saved result stays put.
4. Try the opposed check. Only your total is visible until you roll for Security. A tie goes to the defender.
5. Switch off dice sound or set reduced motion on the device and try again. In the damage example, tap any tumbling die to settle the whole handful.

## In the game

[Desktop Life scene](life.jpg) · [Phone Life scene with a payout](phone.png) · [Critical with Luck](critical.png) · [Inspect the die](inspect.png)

Life and standoffs share the check card. Roll details keep the stat, skill, wounds and situational terms together. Saved checks take their faces, Luck and verdict from the campaign ledger. Reopening the scene shows the landed dice silently.

Character creation, Role abilities, Trading and NET actions use the same glass d10, d8 and d6 wherever they show those rolls. Trading keeps the other die covered until the player asks. The combat director still sets the timing of each shot. It gets a single quiet contact on a player's impact. Hidden rolls and the record of earlier turns stay quiet. The change adds no dice rules or database migration.

## Light, movement and sound

The glass is ray traced offline. The d10 uses the approved study's facets, recessed numerals, moving reflections and pool of light. Each face has its own throw. The game fetches the selected ending on demand, using a smaller sheet during download or for small dice. The inspection views load when requested. When a frame takes more than 67 ms, the renderer simplifies live shadows and blur for the rest of that throw or inspection. The engraved glass keeps its full detail.

The throw lasts 700 ms. The key contacts fall at frames 19, 32 and 37 at 60 fps. A critical adds 380 ms. The original sound of glass landing on wood has three stereo variations. A separate, lighter sample follows the second die. Both sounds share one Web Audio clock, so a busy display can drop a frame without losing the second contact. The mix lowers successive contacts in a handful, briefly dips music and drops a cue that arrives too late. The dice switch in NC Amp persists in the browser. NET and combat also honor their own sound controls.

The clip above uses the game's style-guide component from `dc82b45b` with a scripted clock and the shipped cues mixed at their browser start times. The campaign images use intercepted, in-memory data. They require no live GM call or account.

## Verification

The production build for game revision `87d38ee7` passed and all 68 dice assets matched the files in public. For browser checks we served the generated Nitro handler and its public directory on loopback. The stock Vite preview looked for a different server entry.

- On `0d05a4a2` in Chromium the service-gate card matched the study's layout before and after the roll. We compared nine elements in each state at nine widths from 320 to 920 px. All 162 bounding boxes matched to a tenth of a CSS pixel at equal card width. The game packs frames into WebP sheets, so compression and subpixel rendering can change individual pixels.
- On that revision the compiled guide exercised 14 views in each of Chromium and Linux WebKit. The resting, landed and enlarged dice had matching sampled colors across both engines. Both handled a 320 px viewport, a natural 1, a 10 followed by 6, and a tied opposed check.
- The recording contains 42 distinct die positions during a regular throw and 65 during the critical. The game uses elapsed time, so actual frame counts vary by device.
- On `dc82b45b`, 128 focused tests and 16 desktop and phone Chromium checks passed. Those browser checks include keyboard inspection, a second Enter during a roll, critical order, opposed rolls at 320 px, muted playback with reduced motion, a d6 batch, Trading and the style guide's accessibility scan.
- Browser audio checks in both engines measured 700 ms between the two scheduled sounds on a natural 10 and a natural 1. Three consecutive throws used different stereo samples. Reduced motion gave one contact. Muting survived a reload. In Chromium, skipping stopped both scheduled sounds and settled the result once.
- The isolated Life campaign checks on `bc1ad26d` covered a paid success, a miss and reloading each on desktop and phone. The same revision passed the NET checks for playback, skipping, audio and actions. On `0d05a4a2` we rolled all ten creation stats, saved, reloaded and reached the portrait on desktop and phone. The desktop combat checks covered aiming, hurrying through a shot and damage with reduced motion. These graphics checks ran with software rendering.
- On a disposable local PostgreSQL 17 instance the baseline and 48 migrations applied without errors. All 27 follow-up SQL checks passed, including Life roll persistence.
- [GitHub CI on the sound and animation changes](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/53032883670) passed all 7,863 tests in 539 files, type checking, formatting, lint with 14 warnings and the PostgreSQL 16 migration replay. A fresh runner got past a registry download limit.
- The last game change, `87d38ee7`, opens the inspector before it attempts to blur the background. On this software WebKit renderer the first arrow-key turn took about one second, down from four in the previous build. Both directions showed the expected face. The four affected browser cases passed again on desktop and phone. These timings depend on the device.

## Release check

Use a real phone with its speakers on. Roll once after a cold launch, then roll a critical with NC Amp playing. Listen for a clear first tap, a lighter second die and a comfortable balance with the music. Open the inspector and swipe both ways. Software WebKit can be slow on the first turn. The desktop and phone-size checks above cannot measure the sound from a physical speaker or the feel of a handset.
