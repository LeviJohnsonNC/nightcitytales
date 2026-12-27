# Your Night City

![The player projects Night City from their apartment and highlights a favorite](your-night-city/projection.webp)

## Start at home

Enter **Your place** in Life. While your character is awake, leave Decorate mode and choose **Map** (the cube icon on small screens). The city rises above the floor. Drag it, use the rotate buttons or focus the projection and press the left and right arrows. Pause freezes the rotation. Reduced motion starts paused.

Pick a favorite or a district in **Highlight a place** and choose **Preview trip**. To resume an existing route, leave the selector on Home and choose **Open city map**. Escape closes the current view. The apartment and the header open the same [trip planner](city-map.md). In Life, the yellow travel button confirms just the next leg. In a job you can browse and save places.

## Give yourself an hour

1. Open the directory. Pick **Arrive by** and **60m**, then choose a service such as **Nightlife**.
2. Hit **Surprise me**. Check the picture, arrival time and minutes to spare. Choose **Route** to see the whole suggestion as a cyan dashed line. **Another pick** tries a different address. Dismissing the card restores your original gold route.
3. Already heading to a meeting? Choose **Stop on the way**, allow time for your visit and try **Surprise me** there. The calculation includes the rest of the trip. **Add stop** accepts the suggestion. Time at the venue is an estimate. Spend it through play.

![A time-limited suggestion in the campaign map](your-night-city/discovery.webp)

The draw follows your current search, transport and [layers](map-layers.md). It prefers unfamiliar places and skips home, your current position, closed venues and stops already on the route. If nothing fits, try a later deadline or clear a filter. Browsing and previewing are free.

## Go back to what mattered

Choose **Your Night City** in Explore, or turn on the **Personal** layer. Other active layers still contribute their own results. Leave just Personal on to browse your collection alone.

| View          | What to try                                                                                                                                                                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **My stops**  | Find home, a regular hangout, an active hold or a place where you made a promise.                                                                                                                                                            |
| **Favorites** | Open any venue or district and press the star on its photo. Press **Saved** to remove it. Each campaign keeps its own list across reloads.                                                                                                   |
| **History**   | Look up a name or filter by **Fights**, **People**, **Decisions** or **Changes**. Open a place for the record, newest first. **Load earlier** adds older events to your search.                                                              |
| **Intel**     | Find an address by a detail you learned. Open it to see visits, the next threshold and what being a Local Expert taught you. A district specialist can know the streets before a first visit. Only repeat visits reveal the last venue tier. |

![A conversation and a decision remembered at Club Atlantis](your-night-city/history.webp)

History follows the address on the original record. A promise stays where it was made. A standoff settled peacefully is a decision. An undone fight or an event without a recorded place gets no pin. Old encounters and favorite stars never use any of the city's three live signal slots.

## Implementation and verification

- `campaign/mapRecord.ts` writes a boolean `map.favorite.<address>` using the existing campaign flags. The two play screens refresh their cached stars after the save succeeds. A failed save leaves the previous state visible. There is no migration.
- `atlas/personalMap.ts` combines current records with pages of 150 relevant events, keyed by campaign and deduplicated by sequence. History requests the archive on demand. The existing `placeIntel` and `effectiveRungs` functions determine the facts and visit thresholds. Suggestions use the planner’s existing route quotes.
- The apartment loads the city renderer on demand. The room holds one lit frame while the city turns. The projector draws up to 16 other stars for clarity. The selector lists all saved destinations. If WebGL 2 or the model is unavailable, the illustrated city still opens the planner.
- The screenshots use local test campaigns. `e2e/city-map.spec.ts` covers the directory and itinerary. `e2e/map-home.spec.ts` drives Life with an isolated in-memory backend through the room, planner and departure. The browser projects use desktop Chromium and a touch phone viewport. Physical devices and hosted saves remain untested.

### Local review

Tested the implementation at `295aa057`. The production build and typecheck passed. The full suite passed 8,208 tests. The browser review covered 42 map and apartment travel cases, six existing camera cases and 12 apartment checks for the wardrobe, cyberware, equipment, loading, overflow and accessibility. All 60 passed across the desktop and phone projects.

- The apartment journey starts at Evergreen at 18:00, highlights Club Atlantis, adds Xanadu and saves it. Closing and reopening from the room keeps both legs. The cab trip ends at 18:23 and the header reopens on the remaining leg to Club Atlantis.
- The Play check kept a past fight and earned intel available while a new lead's address was still undisclosed. Browsing and saving a star created no travel or clock change.
- Inspected the hologram in all seven housing layouts. Checked the map at 23 viewport sizes, a full rotation with a long label on a 320 px screen, and the suggestion controls in 20 combinations of screen size and itinerary.
- The lazy city dialog measured 25.75 kB of JavaScript and 8.32 kB of CSS gzipped. The apartment projection component measured 3.11 kB of JavaScript gzipped. These sizes exclude the shared renderer, model, art and other dependencies.

For focused checks run `bun run test src/features/atlas` and `bunx playwright test e2e/city-map.spec.ts e2e/map-home.spec.ts e2e/home-camera.spec.ts --workers=2`.
