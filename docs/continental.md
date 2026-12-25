# Continental Brands after hours

A perfect orange drink stays on sale while the office comes apart. The first trip across
reception leaves bright stone for dark carpet. The drone Null takes should stand out
from its twin, even from across the room.

## Play the exchange

Open `/test-fight?seed=12&fight=tower&who=netrunner` and choose **One team**.
Choose **Hack** (7), then **Turn them**. Cycle to the **Magpie** 12 metres away if needed.
Click **Do it**. Watch the visor close, the fans slow and the drone dip, then look for the
two cyan lights and **Yours**. One action and two Hack charges remain. End the turn.
The drone acts against its own side. In round two check that it has lost **Yours**.

## How it works

- Only the Continental Brands office look requests the [three WebPs](../public/images/combat/continental).
  [Prompts and export settings](continental-prompts.json) document the built-in image generation.
  The office uses the same wall and surface painters as the club. Nothing changes the layout.
  The ceiling strips are visible in the polished stone. The tower starts clean. Damage, brass
  and stains still accumulate in combat.
- The Magpie's visor lights are separate mesh parts. To regenerate just this figure, run
  `bun tools/art/people/bakeMesh.ts thing-hunter`. The two visor parts use the unused forearm
  bones. They keep the same frame as the body while its fans rotate independently.
- The control change follows the engine's turned flag. The bank and rotor slowdown only play
  on a new takeover at normal speed. Resuming a captured drone shows the new visor immediately.
  It follows the engine's shot plan while waiting. The plan can change before the enemy acts.
  The UI does not roll, choose a victim or persist any animation state.

## Browser captures

[Opening at 1440 × 900](continental/02-Desktop.webp) · [Opening at 390 × 844](continental/04-Phone.webp) · [Taking control](continental/07-Takeover.webp) · [Next action](continental/09-Yours.webp)

These came from Chromium with software WebGL. The phone view was a resized browser.
The tower reached the first turn under reduced motion with all three new images blocked.
Neither the club nor the yard requested those images.
