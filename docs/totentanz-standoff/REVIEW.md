# Two Fingers of Chrome

Open `/test-fight?standoff=totentanz` on this branch. The review starts at
23:48 at the bar in Totentanz, D4. No sign-in, saved character or campaign
is needed. This is the only venue with the new staging.

![Ember, Krail and Pin at the rail. Krail’s implant, Ember’s chrome hand and her eyes in the same performance](rail.webp)

## Watch the room

Pick a numbered take. The cast, lighting, location and opening stay the same.
The takes supply actions and repeatable dice to the game's standoff checks.
The last column is what the player can do once the camera settles.

| Take               | Checks in this fixture                      | Where control returns                                                                                                                                                 |
| ------------------ | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **01 · Both walk** | Facedown 13 vs 5                            | Krail calls Pin off. They turn and walk, leaving Ember at the rail. Replay or pick another take.                                                                      |
| **02 · One stays** | Facedown 16 vs 14                           | Pin leaves. Watch Krail turn to him, hesitate and look back. Choose a fresh move against Krail. If this becomes a fight, Pin stays gone.                              |
| **03 · They draw** | Facedown 17 vs 18, then Persuasion 13 vs 16 | Two failures spend the last of their patience. Krail draws. Both opponents get the opening turn in the playable Totentanz fight. The player has control in round two. |

![Both leave, Pin leaves alone, and Krail draws. Each pair shows the performance and its consequence](outcomes.webp)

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

![The entrance, Ember facing Krail, control after Pin leaves and Krail drawing at portrait width](portrait.webp)

## Boundaries

- `src/features/skirmish/totentanz/` contains the case, actors, camera, set,
  sound and review controls. The route loads it on demand. There are no
  campaign hooks, save writes, migrations, paid services or new outcome rules.
- The bar uses the existing character models in a dedicated 3D set. The rail,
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

The production build at `2a3c9148` passed all three outcomes and reached
round three in both Playwright browsers on an Apple M1 Pro. The browser test
samples the interval in milliseconds between submissions of the scene's last
WebGL pass. Lower is better. These numbers cover the moving shots only.
They exclude loading, held shots and the separate combat renderer.

| Browser  | Viewport and pixel ratio | Opening median / p95 | Draw median / p95 |
| -------- | ------------------------ | -------------------- | ----------------- |
| Chromium | 1440 × 900 at 1×         | 9.2 / 14.8 ms        | 8.4 / 18.1 ms     |
| Chromium | 390 × 844 at 2×          | 9.4 / 19.2 ms        | 8.4 / 15.7 ms     |
| WebKit   | 1440 × 900 at 1×         | 15 / 20 ms           | 17 / 26 ms        |
| WebKit   | 390 × 844 at 2×          | 17 / 25 ms           | 17 / 23 ms        |

This measures submission cadence. GPU completion, input latency, physical
phones, a deployed build and signed-in play were outside this check.

See [the verification record](PROGRESS.md). The next decision is the owner's
review of these three outcomes. Campaign integration and additional scenes
remain out of scope for this pilot.
