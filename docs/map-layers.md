# Night City map · Information layers

![District coverage on the 3D city map at night](map-layers/security.webp)

Open **Map** in Life or the location pin in Play. Pick any combination of **Street life**, **Contacts**, **Security**, **Business**, **Personal** and **Jobs**. The directory lists each matching address once, in travel-time order. Each entry explains why it appears.

## Three things to try

1. **Pack for a job.** Switch on **Security** and **Business**. Tap **Ammo**, then **Combat zone**. Pick **NCPD** to compare alternatives. Set **Arrive by** to see which shops fit your schedule. The shading follows the results in both 3D and 2D. Tap the same security category again to lift that restriction.
2. **Make good on a promise.** Combine **Contacts** with **Personal** and search for a name. Check whether a contact frequents the place where you made an arrangement. “Regular haunt” describes a routine. Only “Reported now” indicates a current sighting, and they could leave before you arrive.
3. **Follow a lead.** Open **Jobs** during an active job. You can see your objective before you know the address. Once you have a confirmed destination, compare routes. Life can confirm a departure. The read-only Play map can only preview it.

![One address connects a promise, a familiar venue and a contact’s regular haunt](map-layers/atlantis.webp)

**Explore** returns to the same search. Switching layers keeps your planned trip and arrival deadline. **Reset** clears the layers, search and deadline. You can still return to the trip. The directory retains matches when nearby pins would overlap.

## What each layer can show

| Layer       | Evidence                                                                                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Street life | Active markets, events and opportunities from the same budget the ordinary map uses. At most three live signals across town, one per district and at most one about a person.                                                         |
| Contacts    | A reported sighting, a living contact’s regular haunts at known addresses and your ripperdoc’s practice. Looking up distant dossiers cannot reveal everyone’s current position.                                                       |
| Security    | The public provider and combat zone designation. Familiarity with a venue or Local Expert can reveal the district’s turf and response. The map never turns those facts into a safety rating.                                          |
| Business    | Services, sellers and items they regularly carry. Check limited, rotating and back-room stock in person. Search for an item to highlight it under **Regular stock**.                                                                  |
| Personal    | Home, regular stops, holds and open matters. [Your Night City](your-night-city.md) adds favorites, personal history and intel. A conversation stays pinned where it took place.                                                       |
| Jobs        | The public job card or active objectives, with only disclosed addresses. Retrieval pins move to the arranged meeting after pickup. Each earned story destination gets a pin. An objective without a confirmed address stays readable. |

![Comparing ammunition suppliers in combat zones](map-layers/supplies.webp)

## Implementation notes

- `campaignAtlas.ts` builds the directory from the current campaign when the map opens. `placeSignals` budgets live situations, city beats and sightings together. Remote beats and sightings come from known districts. A closed market or haunt cannot advertise live activity.
- `mapLayers.ts` indexes player-visible facts on demand. Search only includes the terms for enabled layers. `effectiveRungs`, `regularOf`, `activeHold`, `openMatters` and the shop’s own staple classification supply the answers. Open matters require the memory records available in Life. `mapJob.ts` reads the same public pickup and story cards as the file. An unaccepted offer, a stale run and completed work show no pins.
- `mapSecurity.ts` warps the atlas district grid once on demand. The renderer recolors the matching districts when filters change. The camera transforms that plane during movement. It works without the 3D model, a second WebGL context or a new texture download.
- Browsing never advances time, rolls shop stock, calls the GM or writes events. Saving a favorite updates one campaign flag. [Trip planning and travel](city-map.md) use the same engine paths as before. No schema, save format, model or atlas change is required.

## Checks on the gameplay revision

`12f06c13` passed typecheck and a production build. The on-demand map dialog chunk is 21.94 KB gzipped, plus 6.87 KB of CSS. Full lint had 16 existing Fast Refresh warnings and zero errors. Checks on the changed files passed. The full suite passed 8,157 tests in 544 files with `bun run test --maxWorkers=3` on `71a529ea` after six unrelated tests exceeded five seconds during concurrent local checks. The limits were unchanged.

The 26 desktop and phone cases in `e2e/city-map.spec.ts` passed, including model failure, navigation with the keyboard, accessibility, read-only jobs, deadlines and travel receipts. All 12 cases that use the new controls passed again after the final seller-label correction. The atlas tests check all 24 district centers, camera projection, search scope, inactive jobs, private stock, haunts, promises and holds.

Additional local checks used Chromium with in-memory campaigns. No hosted saves or physical phones were used.

- Tested all layers together and an opened venue at 21 viewport sizes from 320×568 to 1440×900. The 42 checks found no clipped controls, overlapping clock and close button, or horizontal overflow.
- In Life, setting up a stop before Club Atlantis left the campaign unchanged. Traveling from Heywood Docks to Xanadu by cab advanced 20:30 to 20:39. The remaining leg reopened on a phone layout. Choosing to walk advanced the clock to 21:29. Each confirmation produced one travel receipt.
- In Play, the Opera objective was visible without an address at the start. The first lead revealed the hall and a nine-minute route preview. Neither screen offered a departure or wrote an event.
- In a local Chromium development run, the mounted coverage canvas received 24 camera transformations during a drag and zero new pixel writes. Across 15 search edits the median from the input event to submitting the updated field was 5 ms. These are observations on one machine.

For a focused rerun, use `bun run test src/features/atlas` and `bunx playwright test e2e/city-map.spec.ts --workers=2`. The [map guide](city-map.md) covers the underlying controls, city model and route tests.
