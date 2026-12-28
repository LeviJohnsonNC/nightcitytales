# Four faces at play distance

Each pair shows the merged game at `2beabe3d` on the left and the four-character pilot at `e663ae54` on the right. Compare the same rig, hour, outfit, device scale and action. The firing close-up has its own camera study below. Vex is the control. Further casting waits for the owner's visual review.

| Player           | Source | Watch on the turn                                                                                  |
| ---------------- | ------ | -------------------------------------------------------------------------------------------------- |
| Null · Netrunner | nia    | Cheek volume, brow and lip width, septum and swept fringe                                          |
| Sterling · Exec  | ren    | Bridge and chin in profile, eye depth, plum lip line, temple hair                                  |
| Diesel · Nomad   | canyon | Jaw hinge, chin and moustache in three-quarter view                                                |
| Ember · custom   | kaia   | Angular face, dark brown skin in both lights, cheek scar, amber eyes, silver braids with cyan tips |
| Vex · Solo       | vex    | Red lapel, shades, whiskers and signature stance stay intact                                       |

## Apartment

The cargo container at night, using Follow in a 390 × 764 phone viewport at 2×. Both games look in the same direction at the same instant in the idle. These crops keep the original pixels and framing. Watch Null's hanging hand, Sterling's lapel, Diesel's low shoulder and Ember's thumb at the belt.

![Four before and after pairs in the apartment](Apartment.webp)

## Combat

The opening firing frame as played. The camera starts beside the attack line for the four models, then swings toward profile. Check how the eyes, grip and muzzle read together. Null uses the SMG, Sterling a heavy pistol, Diesel the sniper rifle and Ember an assault rifle.

![Before and after in the live firing close-up](Combat.webp)

### Same camera on both sides

For this comparison alone the browser fed the pilot's shooter through the original firing angle. Everything else, including the new geometry and lighting, stayed live. Both sets of combat pictures are from the same first firing frame in the seeded encounters, cropped equally.

![Both sides through the original camera](Same-camera.webp)

## Studio

Thirty degrees in the game's 3D portrait viewer. All stills are game captures. Cropping, scaling, encoding and titles are the only postproduction.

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

## Starting point

Chromium on Apple M1 Pro via ANGLE Metal, local fixtures. The baseline produced 20 studio views and five pairs of apartment and fight captures. All five home checks reported the expected plate and GL error 0. All five fights recorded the action insert with no page errors. Over 120 live refresh intervals per apartment, medians were 8.3 ms and p95 ranged from 8.5 to 9.2 ms. This measures browser refresh cadence on this Mac. Physical phone GPU cost and a signed-in campaign are outside that measurement.
