# The cast of Night City

Compare the [approved pilot](../character-pilot/REVIEW.md) at `487d3933` with milestone 6 at `c63a4f56`. Each pair puts the pilot on the left. The pictures come from the game and its 3D preview. Click through to the full-size sheets to inspect eyes, fingers and small fittings.

## The player

Look at the line from Howl's cheek to his chin, the distance between Suture's frames and eyes, Flash's expression and where the goggles sit on Rivet's nose. The six remaining stock Roles and two custom looks are below. Null, Sterling, Diesel and Ember keep their pilot fittings. Vex keeps his original head.

![Before and after pairs for Flash, Howl, Suture, Rivet, Harker, Penny, Rook and Echo](Players.webp)

Each of 44 face sources has its own head at both levels of detail. The four pilot pairs keep their original measurements. The offline tool uses the front and profile plates to fit the other 39 pairs. The appearance controls make changes relative to that anatomy. A shared source can still give Flash and Ember different cheeks, eyes, hair, skin and posture. The face, its shading, eyelids, facial hair, piercings and fitted hardware move together. The reference for the clothing, hands, armor and equipment is the [original 3D cast study](../character-models/REVIEW.md).

## Allies, opponents and visitors

Inspect the eyes under Boyd's cap and Reyes's helmet. Compare the people with short cuts and exposed temples. The body uses the wearer's Role, kit, build and attitude. Armored patrols, street crews and visitors keep their own balance and habits.

![Saint, Wisp, Boyd, Reyes, a street opponent, Marrow, Two-Thumbs and Sunny in matched studio views](City.webp)

## Apartment

Rivet hooks a hand at the apron. Penny catches the lapel. Harker's listening hand follows his weight up to the ear. The last two pairs show live visits. Gesture timing, incidental objects and conversation can vary. The stills are crops of 390 × 764 CSS pixel views at 2× density. The two at-rest pairs start at the same idle time and facing.

![Four players and two visits in the cargo container, before and after](Apartment.webp)

## Combat

The first four pairs use **the same firing camera** on the opening close-up frame. For this control the local browser selected `portraitAngle` for the pilot too. Saint shows the two-handed sword windup from the duel camera. Look at the left elbow and both hands. Harker shows the changed firing angle as played. The attack line, damage rules, turn order and saved state are unchanged.

![Four matched firing angles, Saint's sword and Harker's in-game firing camera](Combat.webp)

## Coverage

- The 142-view gallery includes ten stock Roles, three custom players, 27 named combatants, seven street variants, 91 residents and four existing machine views. Captured front, three-quarter and profile in daylight, with a neon full-body idle and a turn to the opposite side. The machine views are controls.
- Rendered all 2,304 combinations of frame, age, face, nose, brow and eye shape through the saved-appearance reader and player preview. Checked the decoded traits, selected plate, required art and WebGL errors. Reviewed samples visually. A separate 84-pair study compares both frames, 14 hair choices and three lengths. Color, injury, cyberware, gear and armor combinations were sampled.
- Checked the picker, players in both scenes, five invitations, the backup call, enemy turn, targeted gear swaps, concealed blades, armor and damage, quiet playback, missing art and WebGL recovery. The appearance cases use local fixtures. No paid generation or live campaign writes.
- Typecheck, production build, lint (21 warnings, no errors) and 6,869 tests passed on the reviewed build. With #604 integrated, the checks passed again with 7,046 tests. Across the initial production and corrected browser runs, 53 targeted Playwright cases passed and seven were skipped by layout. The four camera cases with a development-only hook passed under Vite. Tested the production camera through the player controls in Chromium and WebKit on both layouts.
- [Implementation and verification log](PROGRESS.md). The next device check is a saved player in a real signed-in campaign on a physical phone. Inspect the picker, turn from daylight to neon, invite a visitor, then resume a crowded fight and compare the face and equipment through a shot.

## Cost of the moving cast

Same local production builds and scenarios on an M1 Pro, Chromium with Metal. Desktop is 1440 × 900 at 1×. Phone is a 390 × 765 touch viewport at 2× on the same Mac. Values run from pilot to milestone 6. Transfer counts each distinct mesh and texture file under `/images/people/models/` once at its encoded size. Requests include repeat resource entries. Geometry counts uploaded vertex and element buffers. Texture is the base RGBA level, identical between builds. These figures exclude mipmaps, program and driver overhead, scenery and other process memory. Frame columns are milliseconds between browser animation frames over 240 intervals after warm-up.

| Scene and layout             | Transfer MiB | Requests |  Geometry MiB | Texture MiB |   Median ms |      p95 ms |
| ---------------------------- | -----------: | -------: | ------------: | ----------: | ----------: | ----------: |
| Rivet at home, desktop       |  2.61 → 2.14 |   9 → 11 |  10.56 → 7.86 |       14.50 |   8.3 → 8.3 |   8.9 → 9.7 |
| Rivet at home, phone         |  2.61 → 2.14 |   9 → 11 |  10.56 → 7.86 |       14.50 |   8.3 → 8.3 |   9.1 → 9.9 |
| Rivet in the club, desktop   |  8.42 → 7.40 |  54 → 65 | 43.28 → 36.26 |       72.67 |   8.4 → 8.4 | 16.7 → 17.0 |
| Rivet in the club, phone     |  7.74 → 6.71 |  54 → 65 | 43.28 → 36.26 |       61.36 |   8.3 → 8.3 |  9.2 → 10.2 |
| Suture in the tower, desktop |  8.03 → 6.52 |  54 → 59 | 42.25 → 30.64 |       71.29 | 16.7 → 16.7 | 25.0 → 24.7 |
| Suture in the tower, phone   |  7.18 → 5.68 |  54 → 59 | 42.25 → 30.64 |       53.81 | 16.7 → 17.4 | 25.1 → 26.5 |
| Harker in the yard, desktop  |  8.49 → 7.81 |  56 → 70 | 40.22 → 37.28 |       90.76 |   8.4 → 8.4 | 17.2 → 17.0 |
| Harker in the yard, phone    |  7.75 → 7.07 |  56 → 70 | 40.22 → 37.28 |       77.25 |   8.4 → 8.4 | 16.9 → 16.8 |

The model catalog grew by 11.96 MiB, from 26.20 to 38.15 MiB. All 408 meshes and textures, including ten smaller room sheets, matched the production build byte for byte. Selecting only the pieces in use costs extra requests. With a 60 ms delay per model request, four alternating cold loads per build gave median model transfer windows of 222 → 233 ms in the club and 236 → 242 ms in the yard. Time from first model request to enabled combat controls was 2.14 → 2.07 s and 3.11 → 3.13 s respectively. These are local experiments with latency and no bandwidth cap.

The two noisier cases got three additional runs per build of 350 intervals each. The median of the mean frame intervals was 10.10 → 11.57 ms in the desktop club and 19.57 → 19.92 ms in the phone-sized tower. The median p95 moved by +0.1 ms in each. The smaller footprint comes with a little more rendering work.

Across all ten Roles and twelve seed-5 encounters, unique compressed mesh savings ranged from 418,420 to 1,711,043 bytes per fight. Geometry savings ranged from 329,960 to 12,389,008 bytes. The ten single-player apartment samples saved 460,561 to 575,290 encoded bytes. The file audit counts 3–27 more mesh files per fight and 0–2 more per apartment. These are file and buffer comparisons. The table above uses actual scene loads.

## Repeat the checks

Run the regular tests and the file audit from the repository. The audit reports every Role in each setup, including reinforcements. To compare with the pilot, run the same audit source against a checkout of `487d3933` with its own runtime modules and assets.

```sh
bun run typecheck
bun run lint
bun run test
bun run build
bun tools/art/models/sceneCost.ts
```

Use a local Vite server at port 5837 for preview and camera inspection. The camera spec uses the development-only `homeStage` handle. The interactive tests mock storage and portrait calls.

```sh
bun run dev --host 127.0.0.1 --port 5837
```

In another shell on a Mac with Metal, run the studio, recovery check and focused Playwright specs.

```sh
node tools/scenes/cast-study.mjs http://127.0.0.1:5837 /tmp/cast-faces --metal list=media,rockerboy,medtech,tech,lawman,fixer,saint,boyd,reyes,resident:kit-mwangi size=384 angles=0,30,90 focus=head span=.39
node tools/scenes/cast-recovery.mjs http://127.0.0.1:5837 /tmp/cast-recovery --metal
PW_PORT=5837 bun run test:browser e2e/{likeness,home-camera,cyberware,equipment,wardrobe,portrait,test-create,test-fight}.spec.ts --workers=1
```

Try `/test-home` and `/test-fight?seed=5&fight=club&who=lawman` for the room and backup. Use the [pilot fixture instructions](../character-pilot/REVIEW.md#repeatable-checks) for custom gear. The local review viewer and motion reels stay outside the game download.
