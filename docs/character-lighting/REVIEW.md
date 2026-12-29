# Character lighting review

Each pair shows the original lighting on the left and the new lighting on the right. The first three comparisons are matching crops of local game scenes. Look at the lit side of the face, the shadow under the collar and the detail that survives in bright metal.

## Creator · Koa

![Koa wearing the same teal bun and club vest before and after the light changes](creator.webp)

The cheek picks up a soft key. Narrow reflections run along the locks and turn with the camera. The shadow under the fringe follows the selected haircut. With a shaved head there is no fringe to cast it. The cloth, leather trim and metal catches have different highlight widths.

## Apartment · Ember

![Ember at home in the evening before and after the apartment shading changes](apartment.webp)

The elevated camera sees more reflected light on Ember’s face, braids and jacket. Her hand shades the clothes under it. The small dark patch under each boot follows the heel and ball of the foot as it lifts and lands. The existing long shadows still come from the apartment lights.

## Combat · Echo

![Echo gripping the rifle in the blue club before and after the light changes](combat.webp)

The club’s spotlight used to push every color channel to the ceiling. The brightest channel now sets exposure for the group, keeping the color and the change in light from head to feet. Compare the elbow, front of the shoulder and fingers around the grip.

## A harder test

![Three rows of two comparisons in the same strong simulated muzzle flash](flash.webp)

Each pair is before and after. From left to right, the rows show Rivet and Suture, Penny and Aegis, then Saint and the Maestro. This deliberately strong flash is a controlled renderer test. The median share of solid character pixels near saturation fell from **16.26% to 0.04%**. That counts any channel at 254 or 255 among pixels with alpha of at least 220 in the raw canvas, before image compression. The test measures highlight loss. Check the expressions, cloth folds, optics and metal rims visually.

## What was compared

- The baseline is `1ff038cc`. The human renderer was captured at `a1c1c059`. Revision `de2414fb` also keeps the original visor masks on machine portraits. The 30 menu images were refreshed in `6ba03932`. No model geometry, texture downloads, additional draw passes, save data or combat rules were added to the live scenes.
- **966 matched model pairs** cover 138 human looks. Those are three player examples, ten Roles, 27 named cast members, 91 residents and seven opponents. They span all 44 registered head plates, 14 hair choices, 36 skin colors and 37 clothing sets. A local capture harness drove the game’s WebGL renderer at fixed angles and lighting. It checked the portrait and full creator figure, day and night on the apartment model, and the combat close-up, board and flash. Every pair kept the same alpha silhouette and the same face, frame, skin, hair and clothing choices.
- Additional checks covered both frames of all ten outfit choices, 16 held weapons at two angles and all 44 heads across the seven views on WebKit. The eight machine controls cover Magpie, the captured drone, the turret and the recon drone from two angles. The standoff at Totentanz keeps its separate lighting direction.
- **18 matched scene pairs** use Koa, Ember and Echo in the local creator, apartment and club fixtures. The same three characters appear in two views per scene. These checks use the actual UI with temporary local character selections. They complement the isolated renders, where every look can be compared under the same light.

## See it in motion

Start the local app with `bun run dev`. These fixtures run without a campaign.

1. Open `/test-create`, pick Tech and try Asia Pop. Turn a high bun through a profile, change to cropped hair, then try a shaved head. Watch the temples and collar. Compare the face and full-body framing.
2. Open `/test-home?model=ember&who=solo&chrome=cybereye,cyberarm`. Follow the character, cross a lit patch of floor and open the mirror. Look at the shadow under a lifting heel and the difference between the metal arm and the jacket.
3. In `/test-fight?seed=5&fight=club&who=solo`, select a target, fire and watch the return to the board. In `/test-fight?standoff=totentanz`, check the light on the optic and the hand at the glass.

For a fixed set of portraits, substitute the local server URL in the following commands. The first two use the same subjects and views. The last command checks the renderer after a graphics reset.

```sh
node tools/scenes/cast-study.mjs http://127.0.0.1:5173 /tmp/nct-cast-neon list=solo,ember,rook,echo angles=0,38,92 size=440 light=neon
node tools/scenes/cast-study.mjs http://127.0.0.1:5173 /tmp/nct-cast-amber list=solo,ember,rook,echo angles=0,38,92 size=440 light=amber
node tools/scenes/cast-recovery.mjs http://127.0.0.1:5173 /tmp/nct-cast-recovery
```

## Cost on this Mac

Chromium on an Apple M1 Pro with ANGLE Metal, local development server, 2× pixel density in the club. The timings below are browser frame intervals. Two desktop runs per version used the same Solo and shot at Saint. One run per version used a 390 × 760 phone viewport on the same machine.

| View                 | Earlier median (ms) | New median (ms) | New 95th percentile (ms) |
| -------------------- | ------------------: | --------------: | -----------------------: |
| Desktop board        |                 8.4 |             8.4 |                16.8–16.9 |
| Desktop close-up     |           15.9–16.7 |            16.6 |                24.9–25.0 |
| Phone-width board    |                 8.3 |             8.3 |                      9.3 |
| Phone-width close-up |                 9.2 |             8.8 |                     17.5 |

Both versions had occasional intervals over 50 ms. The close-ups were short, with 33 to 44 intervals per run. A separate probe waited on the GPU after each rotating preview, with ten warm-ups and 50 timed samples. Five consecutive compact board draws took 15.0–15.1 ms at the median, up from 13.5–13.6 ms. A single close combat figure took 10.0 ms, up from 8.5–8.9 ms. The equivalent creator and apartment probes stayed close to baseline. Those forced readbacks help isolate cost and are absent in normal play.

## Verification

- The lighting branch at `6ba03932` passed 7,237 tests. After merging `ff8837c7` from main, the combined tree at `7f4eb6a3` passed all **7,288 tests in 508 files**, TypeScript and lint. The 16 Fast Refresh warnings are in unchanged files.
- Local browser checks covered the creator, a simulated older appearance edit, the apartment mirror, walking and camera controls, targets, weapons, graphics loss and recovery, and all three standoff outcomes. The creator, apartment and combat fixtures ran in Chromium and WebKit at phone width.
- Each of the 20 outfit previews and ten skirmish portraits reproduced byte for byte across two exports. Their original dimensions and alpha channels are intact.
- The standard `bun run build` passed from a clean output directory. All 4,846 public files matched their sources byte for byte, including 412 model files and 30 previews. After an initial disk-space failure, an intermediate build used macOS copy-on-write for larger public files. The clean standard build produced the same 5,313 browser files. The generated Nitro metadata and server entry differed.
- **27 production browser checks passed.** Eighteen ran against the intermediate build, including the creator with and without WebGL, the apartment mirror and inspector, weapon swaps and club shooting. Nine more ran against the clean standard build. Those covered the apartment camera and full-resolution pictures, blocked model downloads, Continental Brands, Heywood Docks and a keyboard-driven fight to the incident report and restart. All used desktop and phone-width layouts except the desktop keyboard run.
- The integrated tree also drew 48 additional portraits at three angles in neon, amber and cool light. Check how the hairline shades the temples in profile, especially under close braids.

All walkthroughs used local fixtures. A physical phone and a resumed signed-in campaign remain unverified. On a phone, check the creator portrait, step into window light at home, then watch a rifle shot and the return to the board with the same character.

[Progress and revisions](PROGRESS.md)
