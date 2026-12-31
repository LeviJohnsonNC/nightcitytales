# Nine Roles in character creation and the apartment

**Before is on the left. After is on the right.** The top row shows the creator. The bottom row shows the apartment. Each still pairs the resting stance above with a moment of contact below. Each loop plays both cameras together, from the first glance through the return to rest.

[Open the full comparison sheet](roles/all.webp) · [See the earlier Netrunner](NETRUNNER.md) · [Verification record](ROLES-PROGRESS.md)

| Role          | Compare                                                              | What to watch                                                                                                 |
| ------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Rockerboy** | [Still](roles/rockerboy-still.webp) · [Motion](roles/rockerboy.webp) | The right thumb hooks over the belt. Watch the other wrist drop between beats as the head nods twice.         |
| **Solo**      | [Still](roles/solo-still.webp) · [Motion](roles/solo.webp)           | Both hands hang free. The eyes turn before the hand crosses to the opposite shoulder, elbow down.             |
| **Tech**      | [Still](roles/tech-still.webp) · [Motion](roles/tech.webp)           | The clasp opens. One hand rests at the pocket until the index finger makes two adjustments to the other cuff. |
| **Medtech**   | [Still](roles/medtech-still.webp) · [Motion](roles/medtech.webp)     | The left palm rolls up first. Two fingers find the inside of the wrist and pause to count the pulse.          |
| **Media**     | [Still](roles/media-still.webp) · [Motion](roles/media.webp)         | The hands frame a shot below the eyes. Watch the shutter finger curl while the subject stays in view.         |
| **Exec**      | [Still](roles/exec-still.webp) · [Motion](roles/exec.webp)           | One hand leaves the lapel to smooth the opposite cuff. The chin lifts before the hands drop.                  |
| **Lawman**    | [Still](roles/lawman-still.webp) · [Motion](roles/lawman.webp)       | The folded arms open. One thumb stays near the belt while the other hand follows the ear through a nod.       |
| **Fixer**     | [Still](roles/fixer-still.webp) · [Motion](roles/fixer.webp)         | One hand stays at the pocket. The other touches the jaw as the eyes return and one brow rises.                |
| **Nomad**     | [Still](roles/nomad-still.webp) · [Motion](roles/nomad.webp)         | The free elbow comes forward and stays low. The hand rests on the collar as the head tilts into a stretch.    |

[![All nine comparisons. Top row of cards shows Rockerboy, Solo and Tech. Middle shows Medtech, Media and Exec. Bottom shows Lawman, Fixer and Nomad.](roles/all.webp)](roles/all.webp)

## Look again in game

- On `/test-create`, choose a Role and reach the appearance screen. Turn the figure, change clothes as the hands lift, then take a picture. Check whether the eyes lead the action and the arm leaves the body without a jump.
- On `/test-home?who=lawman&model=rook&wear=street&guns=&attitude=steady`, follow the player. Walk away as the hand reaches the ear, then stop. Open the wardrobe. Switch between Home, Street and Gear, try Walk and Idle and change the attitude. With reduced motion on, start the preview manually.
- Swap `who` for the lower-case Role name in the table. Try `model=echo`, `model=ember` or `model=rook` for different builds. Add `&body=light_armorjack&chrome=cyberarm` for gear or `&injury=arm` to check the existing injury override. The test rooms use local examples and do not require a campaign.

### Matching the takes

These are game renders from the merged Netrunner tree (`08f3c018`) and the Role changes (`ccc19936`). Each pair uses the same unsaved character, clothes, camera, light and clock. The apartment capture puts the creator's appearance on the player at the entrance and fixes their heading under the follow camera. These controls live in the local capture session. The game still chooses the heading and timing during play.

| Role      | Handle | Clothes        | Manner   | Moment in the original clip |
| --------- | ------ | -------------- | -------- | --------------------------- |
| Rockerboy | Vox    | Urban Flash    | Loose    | 3.10 s                      |
| Solo      | Brick  | Gang Colors    | Watchful | 2.97 s                      |
| Tech      | Koa    | Leisurewear    | Restless | 2.40 s                      |
| Medtech   | Rue    | Generic Chic   | Steady   | 3.57 s                      |
| Media     | Mica   | Bohemian       | Watchful | 3.03 s                      |
| Exec      | Crisp  | Businesswear   | Steady   | 3.60 s                      |
| Lawman    | Hale   | Generic Chic   | Steady   | 3.37 s                      |
| Fixer     | Sable  | Urban Flash    | Loose    | 3.37 s                      |
| Nomad     | Dust   | Nomad Leathers | Loose    | 3.20 s                      |

The captures run at 30 fps. The smaller loops here run at 12 fps. The offline review also includes full desktop and phone layouts, half-speed playback and synchronized views around each character from the creator preview. The screens are local fixtures. A physical device and a signed-in campaign remain unverified.

## How the motion fits

[Blender](../../tools/art/performance/roles.py) supplies chest and head motion, wrist paths and a finger accent. The [standing pose](../../src/features/likeness/models/stance.ts) places a thumb against the moving belt or a hand against the outer garment. The [gesture](../../src/features/likeness/performance/roles.ts) releases that contact and uses the existing arm solver to reach the wrist, shoulder, collar or face. The eyes can track the working hand. The face and fingers share the wearer's timing. A walk or a seat can interrupt the action. There is no player input delay.

The change covers unarmed player idles in creation, in the wardrobe and at home. Visitors, injured arms, close inspection, weapon handling, the Netrunner and the three [opt-in studies](REVIEW.md) keep their existing performances. The poses have no effect on saved characters or rules.

### Edit a take

With Blender 5.2 on the path, run from the repository root. The scratch export lets you compare the baked curves without modifying the game.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/art/performance/roles.py -- --save /tmp/Roles.blend --out /tmp/roles.json
cmp /tmp/roles.json src/features/likeness/performance/roles.json
```

Open the Role's armature in `/tmp/Roles.blend`. The markers show lift, arrival, contact and release. Edit Chest, Head, the active Wrist controls and the Accent property. The bake samples frames 0–81 at 30 fps. It reads wrist orientation and elbow poles at frame 0. The runtime fits approach and release to the clothes and follows the ear and jaw through head movement.

Save the file, then export the edited take. The second command compares the new curves. Keep approved marks in the source script so a fresh bake reproduces the change.

```sh
blender -b /tmp/Roles.blend --python-exit-code 1 -P tools/art/performance/roles.py -- --edited --out /tmp/roles-edited.json
git diff --no-index -- src/features/likeness/performance/roles.json /tmp/roles-edited.json
```

After updating the source, regenerate the runtime file and check both sets of contacts.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/art/performance/roles.py
bun run test src/features/likeness/__tests__/roles.test.ts src/features/likeness/__tests__/netrunner.test.ts
```
