# Four faces at play distance

Left is the game at `2beabe3d`. Right is the pilot through `41748142`, including the last adjustment to the hands at rest. The pairs share the same character choices, time of day, viewport, rig and action. Judge the shape of each face on the turn, then look at the character's weight and silhouette at play distance. The firing close-up has a second comparison through the old camera. Vex is the control. Further casting waits for the owner's visual review.

| Player           | Source | Watch on the turn                                                                                  |
| ---------------- | ------ | -------------------------------------------------------------------------------------------------- |
| Null · Netrunner | nia    | Cheek volume, brow and lip width, septum and swept fringe                                          |
| Sterling · Exec  | ren    | Bridge and chin in profile, eye depth, plum lip line, temple hair                                  |
| Diesel · Nomad   | canyon | Jaw hinge, chin and moustache in three-quarter view                                                |
| Ember · custom   | kaia   | Angular face, dark brown skin in both lights, cheek scar, amber eyes, silver braids with cyan tips |
| Vex · Solo       | vex    | Red lapel, shades, whiskers and signature stance stay intact                                       |

The matching is deliberate. Three fittings belong to the named stock looks. Ember uses the same appearance fields as a saved player on the Kaia plate with a curved frame, angular face, almond eyes, straight nose, natural brows and smooth skin. A different name, role, skin tone, hair, makeup or equipment keeps that fit. Different facial structures keep the existing renderer. The Media shares the source image and keeps her original model.

## Apartment

The cargo container at night, using Follow in a 390 × 764 phone viewport at 2×. Both games look in the same direction at the same instant in the idle. These crops keep the original pixels and framing. Watch Null's hand on the harness, Sterling's lapel, Diesel's low shoulder and Ember's thumb at the belt. The walk clips use the same path and clock. In both takes for every character they reach the two stops on frames 75 and 135. Ambient particles can vary.

![Four before and after pairs in the apartment](Apartment.webp)

## Combat

The opening firing frame as played. The camera starts beside the attack line for the four models, then swings toward profile. Check how the eyes, grip and muzzle read together. Null uses the SMG, Sterling a heavy pistol, Diesel the sniper rifle and Ember an assault rifle. All five pairs enter the close-up on frame 48 at 30 fps. The seeded outcomes agree. Null deals 20, Sterling 8, Ember 9 and Vex 6. Diesel leaves Saint staggered with 8 of 22 HP. The camera change affects the firing insert alone. The board, the duel and the reduced-motion path keep their usual framing.

![Before and after in the live firing close-up](Combat.webp)

### Same camera on both sides

For this comparison alone the browser fed the pilot's shooter through the original firing angle. Everything else, including the new geometry and lighting, stayed live. Both sets of combat pictures are from the same first firing frame in the seeded encounters, cropped equally.

![Both sides through the original camera](Same-camera.webp)

## Studio

Thirty degrees in the game's 3D portrait viewer. All stills are game captures. Cropping, scaling, encoding and titles are the only postproduction. The separate offline viewer includes the source plates, the picker, 60 synchronized angles for both head and body, and eight expression studies per character. The expressions hold the same pose controls on both sides for inspection. The game footage shows the live animation.

![Four faces seen at thirty degrees](Faces.webp)

## Repeatable checks

Use local unsaved fixtures. Studio uses each person's ordinary appearance without a helmet. Start the local server and run the angle study on a Mac with Metal.

```sh
bun run dev --host 127.0.0.1 --port 5837
node tools/scenes/cast-study.mjs http://127.0.0.1:5837 /tmp/four-angles --metal list=netrunner,exec,nomad,ember,solo size=346 angles=0,27,56,88 focus=head span=.344
```

1. Compare the actual small role picker as well as the front, three-quarter and profile. Check likeness against the paired front and side plates under `public/images/people/models/`.
2. At 390 × 764 CSS pixels and 2× density, open `/test-home` with the subject selected. Compare the opening, then Follow, walk away and return, in the cargo container. Inspect daylight and night. Check contact at collars, hands, straps, feet and shadows.
3. Run `/test-fight?seed=5&fight=club&who=netrunner`, then change the last value to `exec`, `nomad` and `solo`. Inspect board, aim, live insert, recovery and result. Use the same enabled shot per pair.
4. For Ember use `/test-home?` with the query below and `&wear=street`. In combat append the query to `/test-fight?seed=5&at=g2&fight=Door%20guard:pistol,Lookout:fists&crowd=few&`. Verify armor and cyberware across both views.

```text
model=ember&who=solo&guns=assault_rifle,heavy_pistol&chrome=cyberarm,superchrome_covering,wolvers,cybereye,cyberaudio_suite,light_tattoo&body=light_armorjack&carry=medtech_bag&cut=racer&dye=cinder&print=jackal&attitude=loose
```

## What the captures establish

The portrait and body rotations use 60 angles each. Across both Vex comparisons the largest pixel change was one level in one color channel. Indoor particles and the transient flash vary between takes. Null and Sterling's wrist tests sample both turns of the head. Drift from the chest anchor stays under 1 mm in the sampled poses. Earlier poses missed by about 17 and 6 mm.

The built Cloudflare worker was served with a local read-only HTTP adapter. All five room and five fight checks loaded the intended figures. Each fitted player requested only their own additional board file. The common `board.bin` is byte-identical to the baseline (1,504,416 bytes). High-resolution close-ups also use their own packs.

The figures below are milliseconds between browser refreshes at Follow distance on an M1 Pro with Chromium's Metal backend. Each entry uses 120 live intervals. The median was 8.3 ms for every row on both revisions. These are single runs on this Mac. They do not measure a phone's GPU cost.

| Character | Before p95 | After p95 | Additional board bytes |
| --------- | ---------: | --------: | ---------------------: |
| Null      |        9.2 |       8.4 |                 48,352 |
| Sterling  |        8.5 |       8.4 |                 73,078 |
| Diesel    |        9.1 |       8.5 |                 54,443 |
| Ember     |        8.5 |       9.2 |                 81,493 |
| Vex       |        8.5 |       9.2 |                      0 |

The offline review was checked in Chromium and WebKit, including all 1,200 rotation frames, 80 expression frames and 15 playable clips. WebKit also ran the four quiet apartment and eight normal and reduced-motion combat checks. The stock chooser, cards, missing geometry, retries and recovery from a lost WebGL context were checked on both engines. No hosted saves, paid services or physical phones were used. The miniature board view shows less facial detail than the firing close-up. The owner's visual decision is still open.
