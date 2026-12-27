# City in Motion

![The last leg across San Morro Bridge towards Totentanz](city-in-motion/crossing.webp)

## Take the midnight cab

From **Heywood Docks** in Life, open the map and pick **Cab**, then **Totentanz**. Choose **Show route** to see the crossing. Switch on **Map sound** before picking the destination to hear the machinery at the docks give way to the club's bass. At 23:50 this trip arrives at 00:08 the following day.

The yellow button confirms one leg. Once Life accepts it, the camera follows the same district hops and named crossings as the preview. A checkerboard marks the cab. A personal vehicle leaves twin exhaust streaks. A walk has a dotted trail and moving footprints. Watch for the name of the bridge. The last shot pairs the location with its Life artwork at the hour you arrive. Back in Life, the travel illustration can show the approach through that part of the city.

**Skip** or Escape returns straight to play. The trip has already happened. Reopen the map to see the next stop, priced from the new location and clock. If Life refuses a trip, the planner shows the error and stays open.

![The Totentanz sign, arrival time and location art](city-in-motion/arrival.webp)

## Set up your map

Use the sliders icon beside the eye. These preferences stay in this browser when local storage is available. The campaign's map pins are separate.

| Control          | What changes                                                                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cinematic travel | Switch off for instant arrivals. Pausing motion or enabling reduced motion on the device also makes travel instant.                                          |
| Map sound        | Starts off. Hear the district under the selected place, vehicle or foot travel and a short arrival cue. Control the volume separately from Life.             |
| 3D detail        | Auto adjusts to the screen and frame rate. High starts with a larger image budget. Saver leaves out rooftop details and reflections.                         |
| 2D               | Remembers the flat map in the planner and at home. An automatic fallback after a graphics failure leaves the saved preference alone. Choose 3D to try again. |

The 2D camera keeps the surrounding streets in view when it moves to an address. You can still zoom closer by hand.

![The flat map showing a drive across the water to Xanadu](city-in-motion/flat.webp)

Double-tap open ground to zoom at your thumb. To adjust continuously, hold the second tap and drag down to move closer or up to pull back. A pinch still zooms, and twisting two fingers turns the city in 3D. Keyboard and mouse controls are in the [map guide](city-map.md).

## From home or mid-fight

In your apartment, rotate the [hologram](your-night-city.md) toward a favorite and choose **Preview trip**. The place label moves around the title and close button as you rotate. The 3D map starts at the projector's bearing. A confirmed trip carries you out into Life.

During an available player turn in campaign combat, open **Map** from the board or **Field tools and locations**. Look up a place, inspect a crossing or plan a route. Travel and pin edits are unavailable here. Escape returns focus to the board's map button. The board pauses its rendering and yields its shortcuts while the map is on top.

![A campaign fight with the map available on the player's turn](city-in-motion/turn.webp)

## Keeping the map fast

- The planner passes the first quoted leg to the existing Life travel handler. Only a resolved save from the current map visit may start a shot. A late result cannot reopen a dismissed map. Neither a second destination nor a planned stay runs automatically.
- `journey.ts` samples the existing schematic by distance. A ground marker passes through the named crossings while the camera smooths the turns. The moving trail uses the same near-plane clipping as the planner. An off-center view keeps the destination in frame beside the arrival image.
- Travel lasts 3.6–5.85 seconds. The clock for playback is independent of the frame rate. A hidden tab ends the sequence. Context loss transfers the same shot to the flat view. The directory stays out of the render tree during the shot.
- `scene/rooftops.ts` derives cranes, fans, flues and warning lights from roof surfaces near the camera. It loads only for close, detailed 3D views. Nine tiles feed one replaceable GPU buffer, with at most 16 tiles cached per renderer. The projector, Saver and flat map avoid that work.
- `scene/frameBudget.ts` adjusts drawing resolution, reflections and detail in steps. Sustained slow frames can stop ambient redraws while preserving the controls and travel. A hidden tab suspends rendering. Closing the map releases its WebGL context.
- `mapSound.ts` pairs places and hours with recordings. The [sound catalog](city-in-motion/catalog.json) documents five original loops and four effects, 946,908 bytes in all. Selected sounds load on demand. The map also uses the game's Life recordings for some streets, venues and transport. Each map visit owns its own mixer. Closing or muting releases it.

## Verification

The screenshots use local test campaigns. The browser checks run in Chromium on desktop and emulated touch layouts. They do not establish performance on a physical phone or exercise hosted campaign writes.

The apartment tests rotate a long district name in portrait and Pleasant Valley Apartments in landscape. They also change the text size on a paused projector. The travel checks include a delayed save, midnight arrival, a second stop, reduced motion, a hidden tab, device rotation and graphics context loss.

Run the focused checks with Bun.

```sh
bun run test src/features/atlas
bunx playwright test e2e/city-map.spec.ts e2e/map-home.spec.ts e2e/home-camera.spec.ts --workers=2
```
