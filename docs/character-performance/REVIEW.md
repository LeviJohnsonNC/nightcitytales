# Koa, Echo and Ember

**Before is on the left. The proposed performance is on the right.** Each pair uses the same camera, light, wardrobe and clock. These are unsaved 3D scenes for review. The creator, roster, campaigns and painted portraits keep their current performances.

[Watch Koa](koa-motion.webp) · [Watch Echo](echo-motion.webp) · [Watch Ember](ember-motion.webp)

![Koa checks his cuff, Echo carries the rifle and Ember sizes up Krail. The original is on the left in every pair.](comparison.webp)

For the first Role change, see the [Netrunner in character creation and at home](NETRUNNER.md).

## Try the three performances

Run `bun run dev` on this branch. Open one of these paths on that server. No sign-in or save is required.

| Character | Path                            | What to watch                                                                                                                                     |
| --------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Koa       | `/test-fight?performance=koa`   | Start at **Rest**. Follow the eyes, elbow and wrist into **Cuff**. Does the other hand still feel supported by the pocket when his weight shifts? |
| Echo      | `/test-fight?performance=echo`  | Play **Carry → Raise → Aim** at half speed. Does the stock meet her face without the grip sliding? The shot is at 1.50 s on both sides.           |
| Ember     | `/test-fight?performance=ember` | Watch **Challenge → Read → Release**. Can you see the instant she starts to believe Krail will back down?                                         |

Play at 1× first. Use 0.5×, the slider or the frame buttons for a closer look. On a narrow screen tap **Before** or **After** to enlarge either side at the same instant. Turn Koa or Echo around using **Angle**. **Full body** shows the weight on the boots.

Ember's short comparison cuts between three synchronized moments at the rail. For the uninterrupted scene, choose **Original scene** or **New performance** below her controls. Only `/test-fight?standoff=totentanz&performance=ember` uses the new face in the full standoff. The three outcomes still lead to the original choices or fight.

### Koa · 8.00 s

<details>
<summary>Play the weight shift and wrist check</summary>

![Koa at rest, checking his cuff and looking up again](koa-motion.webp)

</details>

[Full body](koa-stance.webp) · [Wrist from the side](koa-side.webp)

Koa uses the Tech in Asia Pop from the [body language review](../character-poses/REVIEW.md). The earlier hands reached toward each other and missed. One hand now stays hooked into the pocket while the opposite shoulder comes forward and the forearm turns toward his eyes. He looks away before his fingers finish settling.

### Echo · 3.13 s

<details>
<summary>Play the carry, raise, shot and recovery</summary>

![Echo brings the rifle up and lowers it after firing](echo-motion.webp)

</details>

[Hold](echo-aim.webp) · [Opposite side of the grip](echo-grip.webp)

Echo carries the rifle diagonally across her body. The hands follow the same prop throughout the lift, with independent elbow directions. The cheek and loose hair give a little as the stock meets her face. The existing recoil drives her shoulder and head together.

### Ember · 4.15 s

<details>
<summary>Play the challenge, reaction and exhale</summary>

![Ember looks up at Krail, holds his gaze and lets her expression soften](ember-motion.webp)

</details>

[Challenge](ember-challenge.webp) · [Exhale](ember-release.webp)

A separate neutral head softens the set of the brow, cheek and jaw. The eyes track Krail independently of the camera. Her lids, brows, lips and chin move at different times. In the full scene she blinks on the warning and lets out a breath on the win.

## How the performances were made

The actions were keyed by hand. Photographs and video frames informed the [wrist turn](https://www.storyblocks.com/video/stock/impatient-man-waiting-and-checking-time-in-wristwatch-352251467), [pocket posture](https://www.taskrabbit.ca/locations/montreal/furniture-removal), [low carry](https://www.dvidshub.net/image/9754875/commstrat-marines-conduct-field-training-exercise-camp-pendleton), [shoulder contact](https://www.dvidshub.net/image/7406124/clr-37-marines-conduct-table-3-6-combat-marksmanship-range), [uneven brow](https://www.glam.com/1238826/your-eyebrows-can-change-in-poor-ways-as-you-age-heres-how-to-deal-with-them/) and [side glance](https://kurier.at/wissen/welche-gesichtszuege-vertrauen-wecken/212.324.447). The project supplies the models, materials, costumes and sets. No outside character assets or captured motion are bundled.

From the repository root, use Blender 5.2.1 LTS to make a working file and export into a temporary directory. The second invocation reads the saved actions. It also accepts an artist-edited file.

```sh
study=$(mktemp -d)
blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/art/performance/bake.py -- \
  --save "$study/Three.blend" --out "$study/takes.json" --models "$study/first"
blender -b "$study/Three.blend" -t 4 --python-exit-code 1 -P tools/art/performance/bake.py -- \
  --edited --out "$study/edited.json" --models "$study/second"
cmp "$study/takes.json" "$study/edited.json"
diff -r "$study/first" "$study/second"
```

- The Blender scene contains ten pose assets, editable actions and stand-ins for timing. Koa's free arm uses forward kinematics. The pocket and rifle use wrist targets and elbow poles. Scrub frames 0–240 for Koa and 0–30 for Echo's lift. Playback adds breathing, the shot and the return.
- Ember's shape keys and gaze controls start at frame 250. The exporter writes the **Rested** shape into two alternate head meshes. The other keys supply weights to the game's existing facial controls. Changing a key's shape alone will only transfer for **Rested**.
- The real WebGL view is the reference for fingers, eyes, hair, clothing and lighting. Omitting `--out` and `--models` writes the pilot data into the checkout. Ordinary use needs no Blender installation or new web dependency.

## Evidence and limits

The [progress record](PROGRESS.md) covers the bake, matched captures and checks. The loops here sample the 60 fps recordings at 20 fps. Use the live controls for the original frame timing. To exercise the two layouts on a local Mac with Playwright browsers installed, substitute the address of the running local server.

```sh
site=http://localhost:3000
node tools/scenes/character-performance.mjs "$site" --metal --out=/tmp/desktop-study
node tools/scenes/character-performance.mjs "$site" --webkit --phone --out=/tmp/phone-study
node tools/scenes/totentanz-standoff.mjs "$site" --webkit --ember
```

The phone check used Mac WebKit at 390 × 844 with 2× pixel density. Physical phone behavior and signed-in saves remain untested. The hand fits are specific to these bodies, clothing and prop. A shared face, outfit or Role never selects a performance. Review each take separately before deciding whether to adapt it to other characters.
