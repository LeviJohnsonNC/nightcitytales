# Four faces at play distance

Compare against `2beabe3d` with the same rig, camera, hour, outfit, device scale and action on both sides. Hold further casting until the owner sees the game in motion. Vex is the unchanged control.

| Player           | Source | Watch on the turn                                                                                  |
| ---------------- | ------ | -------------------------------------------------------------------------------------------------- |
| Null · Netrunner | nia    | Cheek volume, brow and lip width, septum and swept fringe                                          |
| Sterling · Exec  | ren    | Bridge and chin in profile, eye depth, plum lip line, temple hair                                  |
| Diesel · Nomad   | canyon | Jaw hinge, chin and moustache in three-quarter view                                                |
| Ember · custom   | kaia   | Angular face, dark brown skin in both lights, cheek scar, amber eyes, silver braids with cyan tips |
| Vex · Solo       | vex    | Red lapel, shades, whiskers and signature stance stay intact                                       |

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
