# Character detail · Visual review

Each pair shows the earlier game on the **left** and the revised 3D model
(`f572a0f0`) on the **right**. The game rendered both sides. The supplied
paintings and suggested edits guided the work and stay outside the project.
The quiet background makes the silhouette easier to judge.

## The eight faces

![Cy and Koa, Sable and Nia, Morrow and Zuri, Kai and Ren at 34 degrees, with the earlier model beside each revised one](eight.webp)

Read each row as two pairs. The left sides here reproduce the review angles
from `b7223972`. Both sides use the same portrait camera, pose and light.

| Pair            | Follow the change                                                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cy and Koa      | On Cy, the bright line under the eye now rolls into the cheek. On Koa, look from the heavy brow to the far eye and the lower lip. His scar and temple rail still follow the turn. |
| Sable and Nia   | Sable keeps his age lines around the lids and mouth, with volume behind them. Nia has a softer lower cheek and a narrower, rounded chin.                                          |
| Morrow and Zuri | Morrow keeps a broad jaw without a second ledge above it. Zuri retains her full lips, with a softer fold beneath them.                                                            |
| Kai and Ren     | Follow the line from ear to chin. Both faces keep their high cheeks, with a gradual change of light across the middle of the face.                                                |

## How the same changes travel

![Matched views of Rusk, Iris, Nuri, Marc, Pia, Onyx, Alba and Vex before and after the face refit](cast.webp)

These left sides are from `0c4e059e`, before the changes to facial depth and
the close camera. Rusk and Iris show the turn of a broad and a narrower jaw.
Look along Nuri’s nose and Marc’s upper lip. The side trace used to pick up
eyelashes and insert a ridge across the bridge. Pia and Onyx show how the
mouth sits against a lifted cheek. Alba and Vex show the underside of the chin
in profile and the fit of a beard under the glasses.

- **Read the individual face.** The bake measures each portrait’s brow,
  eye openings, nose and mouth. The lids follow the eye, the lips meet along
  the sitter’s own line and the lower lip gives way to a rounded chin.
  The width control now takes account of the width already in the portrait.
- **Keep the bone under the cheek.** The cheek carries into the jaw. Where
  the original portrait already contains a dark hollow, the shader reduces
  some of that shadow before applying the room light. Fine pores, folds,
  freckles and scars stay visible in motion.
- **Check the silhouette in a turn.** Front, three-quarter, side and low
  views expose different errors. Inspect the untextured surface too.
  Watch both eyes, the soft edge of the nostril, the line under the chin
  and the point where the earlobe meets the jaw. Keep the brow line, lower
  face length and jaw breadth distinct across the cast.

The 43 fitted heads share a construction method. Vex keeps his own upper
face and glasses. Ember and Krail have dedicated Totentanz models. Tests read
all 46 pairs of close and board meshes after export. The head studies use
the game’s own portraits. [Blender Studio’s Human Base Meshes](https://www.blender.org/download/demo-files/)
(version 1.4.1, CC0) supplied proportion references for the eye socket and
ear. No external model files ship with the game.

## From portrait to full figure

These pairs start at the merged [shoulder and collar refit](../character-fit/REVIEW.md)
(`247f0092`). Each side uses the same character settings, pose and lighting.
The new close lens keeps the camera farther from the nose during a turn.

![Koa in the Tech stance, from the cheek scar to the collar and vest](koa.webp)

![Cy’s full figure with the free hand, belt hand, trouser knees and boots visible](full.webp)

![Hand resting at the belt, rifle grip, braided hair and business jacket in four pairs](details.webp)

The bend of each finger changes with the grip. Gloved and alloy hands
follow the same wrist. The roots of the hair follow the skull while loose
ends settle later. A raised zipper, bound openings and folds around the
elbows, knees and boot tops give the fabric weight. Watch a change of stance
to see the gaze lead the head, shoulders and weight shift. Try reduced motion
to check the resting pose.

## Try the game

Run `bun run dev` and open the local paths below. These checks use fixtures
without a signed-in campaign.

1. In `/test-create`, choose Tech and Asia Pop. Try the high cyan bun with
   a heavy brow, square jaw, wide nose and cheek scar. Use **Face** →
   **Fine-tune** to compare with an angular face and narrow nose. Change
   the frame, complexion and skin texture. Drag through a profile and back,
   then try a different **Manner**. Compare a portrait with a full figure.
   The creator keeps its room and live lighting.
2. In `/test-home?model=ember&wear=street&cut=racer&chrome=cyberarm`, check
   the temple and wrist in the room. Open the mirror and change coats.
3. In `/test-fight?seed=5&fight=club&who=solo`, compare a target with the
   same person on the floor and in the action close-up.
4. In `/test-fight?standoff=totentanz`, watch the light move across Krail’s
   optic, the hand at the glass and Ember’s face through the decision.

## Reproduce the checks

- `bun tools/art/models/bake.ts` rebuilds the model files. To limit a trial
  to a face, pass a sitting ID such as `cy`. Use `common` for the shared
  pieces and `totentanz` for the two scene-specific people. Check the
  generated diff before committing it.
- Run `bun run test src/features/likeness src/features/skirmish/totentanz`
  for the fitted heads, portrait tools, hands, wardrobe and standoff.
  The packed tests include the upper nose profile, cheek projection,
  lip-to-chin depth, underside seam and normal direction. They also verify
  that each triangle belongs to only one lid. This keeps the texture filter
  stable at the wet edge of the eye.
- With the local dev server running, pass its URL as the first argument to
  `node tools/creator/outfits.mjs` and `node tools/scenes/skirmish-faces.mjs`
  to refresh the 20 outfit stills and 10 combat portraits. The
  [cast walkthroughs](../character-models/REVIEW.md) cover the camera,
  changes of equipment and missing files. In `cast-recovery.mjs` two stills
  of the same pose must match. The test checks each thigh separately after
  loading the wardrobe because some panels share a name.

## Production build checks

The production build of `f43fd882` contained all 412 model files and the
30 creator and combat stills. Each matched its source byte for byte. Two
independent exports also reproduced all 315 mesh files and all 30 stills.
The 20 outfit previews kept their 480 × 825 dimensions and the ten combat
portraits kept theirs at 168 × 192. Both sets retain transparency.

Chromium loaded the local production build on desktop and at phone width.
The checks took a creator photo, changed outfits, inspected equipment,
swapped weapons during a fight and saved a room picture. In the apartment,
Ember loaded the shared board mesh and Kaia’s fitted mesh. The room camera
saved 1280 × 800 and 824 × 1678 PNGs. The development suite can inspect
`window.homeStage` directly. Use the on-screen controls and downloaded PNG
to check the built game, where that object is unavailable.

## Cost and limits

`bun tools/art/models/sceneCost.ts` compared ten apartment and 120 combat
setups with `247f0092`. All 130 request counts were unchanged. The largest
relative increases were 8.2% in compressed mesh bytes and 3.5% in geometry
buffers. The largest absolute increases were 412,731 and 1,500,240 bytes.
These figures exclude textures, browser and driver allocations.

On an M1 Pro with Chromium Metal, a 712 × 782 portrait rotating through
50 frames took a median 6.3 and 5.9 ms in two runs on #608 and 8.1 and 8.4 ms
in two runs on `d5500374`. This probe dropped six warmup frames and forced
completion with a pixel read on each frame. In the live apartment the median
interval between animation callbacks was 8.3 ms and the 95th percentile was
9.1 ms. These measure different workloads on a single computer.

The [progress record](PROGRESS.md) tracks verification and revisions. The
live models still have more grouped hair and simpler ear and skin detail than
the supplied illustrations. Check the familiar faces on a physical phone
and in a resumed campaign before drawing conclusions about those settings.
