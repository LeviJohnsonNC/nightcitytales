# Heywood Docks

Look down the length of the pier. A dashed warning means Vesper intends to line up a shot.
Once she has you, the red line runs from her muzzle to your chest. The rain falls quiet.
You can still move the camera and weigh your next action.

## Play the exchange

Open `/test-fight?seed=3&fight=yard&who=solo` and choose **One team**. This fight saves nothing.

1. End the first turn. Find **Marked** above your health bar in round two.
   Preview a move. The solid beam stays on the player while you consider it.
2. Press **1** to aim. Cycle targets with **E** until you see Vesper. Fire at her body.
   Her aim breaks, the rain comes back, and you have one action left.
3. End the turn. Ox fires. In round three look for an orange barrel, steam and **Gun too hot**.
4. End the turn again. Ox vents the gun as the glow retreats toward the muzzle.
   In round four Vesper has you lined up again.

For the other outcome, use seed 12 and end two turns in a row. The beam cuts on discharge.

## Art and playback

- The [three WebPs](../public/images/combat/heywood) load only for the yard. The
  [generation prompts and export settings](heywood-prompts.json) travel with them. Three panels
  share a freight face. Lamp positions and wetness determine the broken reflections.
  Water surrounds the pier outside the last playable row. Cover and movement are unchanged.
- The camera holds both ends of the warning in its default view. The laser, health label and
  [rain level](fight-sounds.md) follow the mark in playback. Looking at a possible move
  cannot clear it. A confirmed interruption or discharge can.
- Ox uses the existing braced stance. The first burst builds recoil. His weapon shows heat
  while the engine reports it spent. Reduced motion removes falling rain, moving glints
  and the extra idle steam. The warning and orange barrel stay legible.
- No rules, saves, campaign data or routes change.

## Browser captures

[Opening on desktop](heywood/02-Desktop.webp) · [Opening at phone width](heywood/04-Phone.webp)

![The beam between Vesper and the player](heywood/05-Marked.webp)

[Marked at phone width](heywood/06-Marked-Phone.webp) · [Aim broken](heywood/07-Interrupted.webp) · [Ox overheats](heywood/08-Hot.webp) · [Ox cools and Vesper marks again](heywood/09-Cooled.webp)

Local Chromium used software WebGL at 1440 × 900 and 390 × 844. The openings use seed 12.
The warning and its aftermath use seed 3. In a separate reduced motion check the yard reached
the first turn with all three new images blocked. The club and tower requested none of them.
