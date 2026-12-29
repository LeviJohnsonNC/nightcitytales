# Two Fingers of Chrome

Open `/test-fight?standoff=totentanz` on this branch. The review starts at
23:48 at the bar in Totentanz, D4. No sign-in, saved character or campaign
is needed. This is the only venue with the new staging.

## The walk and the close-ups

Start with **01 · Both walk**. Pin moves first. Watch Krail shift his weight
before he turns, then look at where each boot takes the load. On **02 · One
stays**, follow Pin and check that only Krail remains. On **03 · They draw**,
watch the grip as the gun leaves the belt. Check the opposite handoff by
choosing **Draw first** in free play.

<details>
<summary>Play the matched walk-away (2.93 seconds, looping, 30 fps)</summary>

![Old walk above the new walk, from the same cut until the reverse shot](Walk-before-after.webp)

</details>

The left frame is `247f0092`. The right frame is `05c1fd42`. The WebGL stage
rendered the same moment at 1728 × 972 in each version. The crop is identical
within each pair. The motion comparison samples the two game cameras at the
same times, starting 2.683 seconds into the win. Labels sit outside the scene.
These captures omit the interface. The stills and animation live in docs only.

![Ember at the title hold before and after the braid, skin and eye changes](Ember-before-after.webp)

![Krail at 4.53 seconds before and after the jaw, beard and optical assembly changes](Krail-before-after.webp)

The heads use the same underlying measurements as the ordinary cast. Their
extra geometry belongs to this scene. Wide shots and the bar reflection
use lighter meshes. Detail switches at cuts, so a zoom cannot swap faces
mid-shot. Close shots can use multisampling when the color and depth
formats agree and the frame budget allows it. If the extra heads fail to
load, the ordinary portrait assets can still cover the cast.

`bun tools/art/models/bake.ts totentanz` rebuilds the four scene meshes.
The command writes the two `totentanz` and two `board-totentanz`
packs under `public/images/people/models`. To verify boot contact, hand
travel, take framing and the model names, run the tests below. The contact
test inspects the posed soles in world space at 120 Hz. It checks that at
least one heel or toe stays grounded during each sampled step, including
the pivot. Scrub the walk as well to judge timing and body weight.

## Watch the room

Pick a numbered take. The cast, lighting, location and opening stay the same.
The takes supply actions and repeatable dice to the game's standoff checks.
The last column is what the player can do once the camera settles.

| Take               | Checks in this fixture                      | Where control returns                                                                                                                                                 |
| ------------------ | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **01 · Both walk** | Facedown 13 vs 5                            | Krail calls Pin off. They turn and walk, leaving Ember at the rail. Replay or pick another take.                                                                      |
| **02 · One stays** | Facedown 16 vs 14                           | Pin leaves. Watch Krail turn to him, hesitate and look back. Choose a fresh move against Krail. If this becomes a fight, Pin stays gone.                              |
| **03 · They draw** | Facedown 17 vs 18, then Persuasion 13 vs 16 | Two failures spend the last of their patience. Krail draws. Both opponents get the opening turn in the playable Totentanz fight. The player has control in round two. |

![Original pilot layout for the three outcomes. Each pair shows the scene and its consequence](outcomes.webp)

## Play it yourself

Choose **Play as Ember** for fresh rolls. Try staring Krail down, talking,
drawing first or making a break for it. Read the live chance on each button.
**Skip** jumps past the current shot. **Escape** or the clapperboard pauses
the scene and opens the takes. The speaker controls the scene and combat.
Use **Back to takes** to leave the unsaved fight.

Listen for the movement behind the bar, the stop in Krail’s lens and the ring
of the glass after Ember’s hand lands. Dialogue is captioned. The sound uses
the game's unscored club recording and combat effects with local mechanical
sounds. There is no voice or music track in this case.

The original pilot's [rail](rail.webp) and [portrait layout](portrait.webp)
are retained for reference. The matched pairs above show the current faces.

## Boundaries

- `src/features/skirmish/totentanz/` contains the case, actors, camera, set,
  sound and review controls. The route loads it on demand. There are no
  campaign hooks, save writes, migrations, paid services or new outcome rules.
- The bar uses the regular rigs and two dedicated head models. The rail,
  reflection, hands, fitted lens, weapon and glass are drawn live. The distant
  views reuse the game's painted Totentanz art. The portrait opening starts
  farther back so all three actors fit.
- The pilot uses four moves. Life keeps its own complete card, including
  payment, Luck and freeform ideas. The cast and gear here are a single local
  fixture. The pilot does not change the appearance of other characters.
- The scene releases its graphics context at the cut. The final frame covers
  the load into the normal combat room. Reduced motion presents held shots
  and an explicit **Enter combat**. If the scene cannot draw, choices remain
  available over the bar art. The combat board itself requires WebGL.
- The shared fight banner and its live region now respect an enemy opening
  during the initial camera move. No initiative or damage calculation changed.

## Repeat the review

Run the app with Bun and use its local address. The browser check drives
the actual route, waits for the visible turn banner, ends Ember's turn and
returns to the title. It exercises desktop and phone widths in sequence.
The `--metal` option requires the full Chromium browser on macOS.
Use `--webkit` with Playwright WebKit.

```sh
bun run test src/features/skirmish/totentanz
node tools/scenes/totentanz-standoff.mjs http://localhost:3000 --metal
node tools/scenes/totentanz-standoff.mjs http://localhost:3000 --webkit
```

## What ran locally

At `05c1fd42` the built route passed all three takes, reached the player’s turn
in rounds two and three, and returned to the title in both Playwright browsers
on an Apple M1 Pro. Values below are milliseconds between submissions of the
last WebGL pass in each moving clip. The table excludes load, holds and combat.

| Browser  | Viewport and pixel ratio | Opening median / p95 | Both leave median / p95 | Draw median / p95 |
| -------- | ------------------------ | -------------------- | ----------------------- | ----------------- |
| Chromium | 1440 × 900 at 1×         | 8.7 / 14.9           | 10.0 / 13.7             | 9.7 / 12.6        |
| Chromium | 390 × 844 at 2×          | 12.0 / 14.9          | 11.2 / 13.9             | 11.0 / 14.7       |
| WebKit   | 1440 × 900 at 1×         | 13 / 16              | 14 / 17                 | 13 / 16           |
| WebKit   | 390 × 844 at 2×          | 15 / 17              | 15 / 17                 | 14 / 16           |

There is a tradeoff. In a separate local 1680 × 945 Chromium test, sampling
each shot for 2.55 seconds, the wider walk averaged 80 fps versus 67 before.
The extra facial work reduced Krail’s close-up from 96 to 80 fps and Ember’s
from 82 to 69. These are short local samples. They do not measure GPU
completion, input latency or physical phone performance.

The build-only change at `ab07e2a9` regenerated all four scene packs and
the 11 ordinary Kaia and Rusk packs byte for byte. See [the performance
record](PERFORMANCE.md) for the route checks and [the original pilot
record](PROGRESS.md) for the first version. Deployment, a signed-in campaign
and a physical phone were outside this review.
