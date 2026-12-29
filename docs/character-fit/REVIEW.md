# Character model review · Shoulders and neck

Each pair shows the original game on the **left** (`25cefd80`) and the refit on the
**right** (`d7e75c0d`). Both sides use the same character choices, pose, camera
and light in the live 3D preview. The two people approximate the supplied
screenshots. No save was needed. The later renderer optimization (`3a523452`)
changed 60 pixels across 18 comparison renders. In 58 of them the largest
channel difference was one step out of 255.

## Where the collar meets the jaw

![Three-quarter portrait with the original collar rings on the left and the fitted stand collar on the right](portrait.webp)

Follow the edge from behind the ear to the middle of the throat. The lined collar
sits higher at the back and folds down under the chin as the head moves. Its front
fastens above the zip. The vest carries the weight of the straps and clasp. A darker
hair root and smaller highlights keep the cyan bun and metal pins distinct.

## From the neck to the arm

![Front view comparing the armhole, upper arm and shoulder line](shoulders.webp)

The cloth now runs down the slope of the shoulder. A bound opening wraps around
the deltoid, with a softer crease where the arm moves forward. Both natural and
cybernetic arms share that opening on all six sleeveless cuts. Short sleeves cover
the top of the arm while keeping the elbow visible.

![Side view comparing the nape, throat, armhole binding and deltoid](profile.webp)

## At playing distance

![Full figures in the Tech stance showing the clothing, arm proportions and hand at the waist](full.webp)

The free hand in the relaxed Tech stance sits closer to the belt. Watch the wrist
cross the body when the character checks it. A load, injury or prop can change the
stance. The shoulder has to travel with that motion without opening a gap in the vest.

## Try it

Run `bun run dev` and use the local routes below.

1. In `/test-create`, pick Tech and continue to the look. Try Asia Pop with a high
   cyan bun. The two renders use a straight, regular frame and steady manner. For
   the close-up, start with a square jaw, heavy brow and cheek scar. For the full
   figure, try an angular face, arched brows and a narrow nose.
2. Drag from face-on to profile. Inspect both sides in the close view, then zoom
   out. Change build, frame, hair and outfit. Check the arm that moves toward the belt.
3. In `/test-home?model=ember&wear=street&cut=racer&chrome=cyberarm`, inspect the
   arm under the room light and as the character walks. Compare equipment in the
   [cast review scenes](../character-models/REVIEW.md).

The comparison uses a quiet backdrop to show the silhouette. The creator keeps
its room, controls and live lighting. The models still have smoother faces and
more grouped hair strands than the reference paintings. Temple or ear hardware
depends on the chosen appearance and equipment. No implant is added to a save
to reproduce an illustration.

## Implementation and checks

- The common mesh bake lives in `tools/art/models`. The arm and armhole share
  40 points in close view and 16 on the smaller mesh. The four lined cuts are
  `clubber`, `field`, `shell` and `splice`. Shirt, neck and hand motion use
  the existing skeleton.
- `src/features/likeness/__tests__/modelFit.test.ts` reads the compressed meshes
  and checks the joins, weights and coverage after packing. Rebuild with
  `bun tools/art/models/bake.ts common`. The standalone outfit and skirmish
  stills come from `node tools/creator/outfits.mjs` and
  `node tools/scenes/skirmish-faces.mjs`. Pass the local server URL to each
  script as its first argument.
- `node tools/scenes/cast-recovery.mjs http://127.0.0.1:5173 /tmp/recovery`
  checks missing assets, WebGL recovery and adding armor to a portrait, then
  switching back. Use the port reported by the local dev server.
- `bun tools/art/models/sceneCost.ts` compared 10 apartment and 120 combat
  setups. The mesh request counts were unchanged. Apartments added 49,080
  compressed bytes and 295,528 bytes of geometry buffers each. The largest
  combat increases were 205,832 and 1,317,820 bytes respectively. These figures
  exclude textures and driver allocations.
- See the [verification log](PROGRESS.md) for the tested revisions, browser
  coverage and limitations. Physical phones and an existing signed-in campaign
  still need a playthrough.
