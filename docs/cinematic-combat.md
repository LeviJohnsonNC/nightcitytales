# Reading a fight

## Two seconds at Totentanz

Open `/test-fight?seed=5&fight=club&who=solo` and choose **One team** with the sound off.
For a first-time check, let someone see the settled room for two seconds and cover it.
Ask them to point out their fighter, the enemy coming at them and something they could
shoot to change the room. Record their answers before explaining the colors. On a
narrow screen the rack starts outside the picture. Ask about it once it comes into view.

![The player at the left, Saint in the middle and a live rack at the right](cinematic-combat/floor.webp)

- The cyan corners mark your feet. Saint's crossed blades, **Melee** and double
  chevron follow the planned approach. A gunner closing the distance gets no melee warning.
  Edge arrows point toward fighters outside the frame.
- Press **1**. The rifle sight takes over from Saint's route. The camera leaves room for the
  card and its Luck and odds tabs. [Check the phone-width view](cinematic-combat/aim.webp).
  Press **Enter**. The hit holds for 460 ms, then controls return during the glide
  back to the room. The next input can interrupt that glide.
- Start again. Move five tiles right and two up with the arrow keys, press **Enter** and
  advance to round two. Open **Surroundings** and cycle to **Lighting rack**.
  The violet bolt marks live equipment. The amber button offers an interaction.
  [Check the damage and confirm button](cinematic-combat/rack.webp). Shoot it.
  The stage beams go dark, Bulwark goes blind and the rack loses its marker.

Also try [Vesper's laser at Heywood Docks](heywood.md) and [taking over Magpie](continental.md).
The camera keeps both ends of the lock visible even at phone width. The drone keeps
its moving shadow when the ground fighters switch to contact shadows.

## Cost of a shot

Run `node tools/scenes/skirmish-shot.mjs http://localhost:5199` against the dev server,
substituting its port. Append a directory for opening, aim and return screenshots.
The script uses a local, unsaved fight. It times the Enter keydown to the first enabled
enemy button after playback, counts figure updates during the shot and samples the
figure sheet after the return. Every run hit Saint for 6 and left one action.

| Viewport   | Enter to control, before → after | Figure updates/s, before → after | Sheet on return         | Triangles on return |
| ---------- | -------------------------------- | -------------------------------- | ----------------------- | ------------------- |
| 1440 × 900 | 6.19 → 4.02–4.16 s               | 4.21 → 5.50–5.70                 | 1024 × 1024 → 512 × 512 | 479,196 → 239,598   |
| 390 × 844  | 3.33 → 2.14–2.17 s               | 7.76 → 11.46–11.64               | 1024 × 1024 → 512 × 256 | 227,260 → 113,630   |

The baseline was `c4c3c937`. Each size had one baseline run and two final runs in headless Chromium
with SwiftShader, at pixel ratio 1. The update rate counts submitted figure frames,
so it can differ from displayed fps. Hardware, browser scheduling and shader startup
can all change the times. Phone width used the same computer. The sheet and triangle
counts cover figures only.

The sheet starts at 512 × 256 and grows as needed for close-ups. Sustained slow frames
reduce ground shadow detail, reflections, debris and lens samples. The rigs, impact
timing and forecast stay intact. A run of 90 healthy frames restores full detail.
The thresholds use 60 fps on desktop and 30 fps below 768 CSS pixels as targets.

Before sign-off, repeat on a physical phone and a hardware-accelerated desktop.
Check the two-second read with a new player, frame pacing through an enemy turn,
and how quickly a second action responds after the shot.
