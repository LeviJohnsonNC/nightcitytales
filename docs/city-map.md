# Night City on your Agent

![Explore Night City from Heywood Docks after dark](city-map/city-night.webp)

## Take it for a spin

Open **Map** in Life or the location pin in play. The clock in the header belongs to the campaign. Moving the camera, looking up a service and planning a route leave the clock alone.

1. Drag to pan. Use the wheel or pinch to zoom at a point. Double-tap open ground to zoom in. Hold the second tap and drag vertically for one-thumb zoom. Hold Shift while dragging to orbit and tilt, or twist two fingers to turn. The compass opens discrete steps and a north reset. With the map focused, use arrows, Shift with arrows, plus, minus and Home.
2. **City** frames the atlas and **Here** goes to your position. Pick a district to see its addresses. Select a venue, read its activities and open **Full dossier**. The eye hides secondary labels. The pause button stops ambient motion and camera flights. Reduced motion starts paused.
3. Try **Ammo**, **Repairs** or **Cyberware**. Tap a time label or use the directory. A single matching address comes into view. **Results** frames a broader search. The directory keeps every match even where labels would collide. Use **Surprise me** to pick an open candidate from the results.
4. Pick a destination and compare **Cab**, **Walk** and your available Motorpool vehicle. Set **Arrive by**. Select **Stop on the way** and allow time at the stop. The directory checks the whole trip against your deadline. **Add stop** extends a trip after the last address. **Route** shows the crossings.
5. The large button names the next destination and the time the trip will spend. Confirm only if you want to leave. The next visit estimate is for planning. Spend the actual time there through play. Reopen the map to check the remaining route against the new clock.
6. **Skip** ends the travel animation. For instant travel, turn off **Cinematic travel** in **Map settings**. Use the same panel to turn on location sound or adjust 3D detail. The map remembers an explicit **2D** selection.

![A Nomad plans a 15-minute visit to Club Atlantis before Totentanz, crossing San Morro Bridge](city-map/city-meeting.webp)

[Totentanz](city-map/totentanz.webp) · [Club Atlantis](city-map/atlantis.webp) · [Xanadu](city-map/xanadu.webp) · [Daytime phone itinerary](city-map/route-phone.webp)

These are captures of the shipping map component in Chromium. The in-memory campaign fixes the time and location and supplies a sample meeting for the route view.

## Scope

Map milestones 1–3 cover the 3D view, venue exploration and trip planning. [Milestone 4](map-layers.md) adds six information layers to the same controls. [Milestone 5](your-night-city.md) adds suggested trips, favorites, personal history, earned intel and an apartment hologram. [Milestone 6](city-in-motion.md) adds optional cinematic travel, local sound, adaptive detail and a read-only map during combat. The directory includes 24 districts and 203 venues, including house-rule addresses. They use the original atlas coordinates and existing artwork. The earlier stand-alone design study is separate from the game.

## How it works

### Trip accounting

`src/engine/mapTravel.ts` calls the atlas once per leg with the preceding stop as the origin. A time set before the current hour and minute means tomorrow. A visit allowance affects the forecast alone. `src/features/life/mapDeparture.ts` prices the first leg again from the current clock, position and Motorpool. If those change, or a new event or phase landed, a map quote needs review. Existing one-tap trips continue to use the current default. Arrival at a Life job still goes through the job handler. This does not make the existing multi-write travel operation atomic.

Initial checks passed (23 focused tests, scoped lint and typecheck).

### The relief

The owner's baked model (`night-city-complete.glb`, 90,673,864 bytes) includes a tabletop, decorative structures and offset hero buildings. Never use the mesh as an address database. Only the 360,082-byte derived asset ships. A clean checkout can load it without the source GLB, Python or a model viewer.

To regenerate against that exact export, run `python3 tools/atlas/build_relief.py /path/to/night-city-complete.glb`. The importer checks the source fingerprint because its strip layout and material numbers are specific to this export. It keeps the 24 district surfaces, structure silhouettes and lit windows, removes subpixel detail, and stores the traced ribbons as line segments. A versioned gzip stream in `public/models/atlas/relief-v1.bin` holds column deltas for quantized vertices, distances to previously seen indices and segment endpoints. A revised format should change both the magic and asset URL.

The model uses 50 neon-print pixels per world unit. `mapPointOf` determines the address and `placeOnMap` warps it once. Playland by the Sea uses the engine's Pacifica approach, since the boundary excludes the spit of land under the printed pin. Projection and picking share a basis with the 3D renderer and a north-up orthographic mode for the original illustration.

### City rendering

The map loads a WebGL 2 canvas and compressed mesh on demand. One mesh, a batch of detailed structures and AVs, and a light pass draw the city. The close view reflects the geometry and the final pass blends light at three scales. Daylight and sunset are visual interpolations of the campaign minute. City motion uses elapsed screen time only. The active camera also works with motion paused.

Totentanz (`d4`) has a broken red crown. Club Atlantis (`g6`) has blue stepped floors and a rotating prism. Xanadu (`t10`) has the nested ovals of a skating rink and a suspended mirror ball. The structures occupy small adjacent parcels where the source mesh would obscure them. The point of arrival never moves to match a prop. The buildings and traffic are scenic. They confer no information about mission state.

Initial local evidence for this batch includes ten geometry and clock tests, scoped lint and typecheck. Chromium on an Apple M1 Pro rendered day and night, with a first Totentanz view blocked by a tower. Nine tested angles led to the new framing. The next pass verified all three signs and entrances at Club Atlantis and Xanadu, with no WebGL errors. These are isolated scene checks, before the map interface.

### Finding places and framing trips

The directory uses address names, district and venue codes, authored tags, shop categories, known contacts’ permitted signals and home. It does not guess stock, unlock doors or claim every ripperdoc can install implants. Shut addresses remain searchable by name. Life can patch armor without travel, so the armor and repair leads are paired with that reminder.

Use a new stop before the destination to keep a meeting fixed. A reachable result must fit _both_ legs and the proposed pause. An appended stop leaves the existing route intact. A player can return to an earlier address. Removing an intermediate stop collapses consecutive repeats. The line is a district overview through real bridge centers. It is not turn-by-turn routing.

The scene, route and labels all follow the same camera. Mouse-wheel and pinch zoom are anchored to the pointer. The keyboard, touch controls and search are alternatives to drag. Only the original image gets its muted filter in 2D. The clinic at The Precipice requires a lease. Campaign signals are still chosen by the engine.

Before integrating the dialog, 46 atlas tests passed along with scoped lint and typecheck.

### Campaign dialog

The map opens lazily through MapButton in both headers. CampaignMap gathers one read model from the campaign, physical address, clock, Motorpool, known places, lease, contacts, place actions and ledger. Both screens retain the full dossier. Only Life has a departure callback and it is disabled while held or busy. The itinerary lives with this campaign’s mounted map. Closing and reopening it keeps the plan. Refreshing the page or leaving the campaign can discard it. Nothing is stored in another save or player’s preferences.

The first browser pass found a half-screen offset from the inherited dialog translation, header overflow on phones, a time picker below the scrollport, a duplicate Strict Mode fetch and a test configuration that did not set reduced motion. Each was corrected. In Chromium the integrated dialog measured 1440×900 on desktop, and a 390×844 viewport had exactly 390 CSS pixels of scroll width. Ten desktop and phone cases passed across the corrected runs. The tests use the real header and map with an in-memory test campaign via Playwright's existing scene-review substitution, not a new public game route. Database writes remain outside this fixture. The departure unit tests exercise the live trip code against the Life in-memory backend.

### Closeups and the directory

Each ordinary address now has an illuminated marker projected onto its atlas location, with a callout for the name and code. Home has a shortcut in search. Enter opens a single matching result. Filtering or making a plan does not spend time. The map can be expanded and the extra advertising can be paused with the rest of the motion. A phone layout keeps the next leg within reach.

All 57 focused unit tests and all 12 Chromium map cases passed together after this pass. The browser tests cover both a desktop and a phone layout, include a narrow 320-pixel check, and exercise a failed mesh request, travel refusal, a return trip, nightly rollover, the clinic, keyboard access, focus return and a scoped accessibility scan.

### Search and recovery

Filtered pins show the minutes for the current trip. With a stop in progress this includes the onward leg and any pause. The display gives the faster choices priority where there is room for only a few names. Tap **Results** to frame the matches. A sole result comes into view automatically. The address list keeps every match even where pins overlap.

A narrow layout originally left Playland by the Sea offscreen when it was the only match. The regression case now tests that pin in both layouts, changes travel mode and opens the venue from the label. A separate Chromium test uses the WebGL context-loss extension on the phone profile. The 2D fallback and the restored 3D preview must both keep the next leg. The gesture check also exercised a two-finger pinch and twist in a touch viewport. Projected distance increased by a factor of 1.95, then the point rotated without opening a place or issuing a trip.

A separate bake of the owner’s export byte-matched the shipped asset (199,295 vertices, 275,043 triangles and 13,399 strips). The gzip writer closes the underlying file before reporting its size.

### Rendering checks

The scene limits pixel count, lowers resolution and drops the extra reflection pass on sustained slow frames. At the lowest setting, continued delays suspend ambient draws while leaving navigation active. Hiding the tab or closing the dialog stops the loop. The 2D button works with the same camera projection and travel plan. If WebGL 2, decompression, drawing or loading fails, the original illustration takes over.

On an M1 Pro using Chromium with ANGLE Metal, instrumenting the final draw call measured about 30 ambient frame submissions per second at 1440×900, and 29 in a 390×844 touch viewport. The idle skyline and venue each measured a median interval of 33.4 ms. Pausing and closing each produced zero additional frames once settled. Four closes released four contexts. After removing a dialog size transition, rotating the layout caused a single target resize. These short samples measure submissions on this laptop. They do not establish frame delivery on a phone.

### Repeatable checks

Use `bunx vitest run src/features/atlas src/engine/__tests__/mapTravel.test.ts src/features/life/__tests__/mapDeparture.test.ts` for the map, itinerary and departure logic. Run `bun run test:browser e2e/city-map.spec.ts --workers=2` with Playwright Chromium installed to exercise the real component in a test campaign on desktop and phone layouts. No account is required. The tests substitute the fixture only inside the test browser. They issue no hosted campaign writes.

### Integrated review of e11d2ffe

In an additional local Chromium pass the actual 3D dialog opened all 203 venues and 24 districts on both 390×844 and 1360×840 layouts. All 454 visits matched the address title, decoded art, retained the dossier control and stayed within the horizontal scroll limits. Every venue listed activities. Two hundred displayed their address plate and the other three used the custom buildings. There were no page exceptions or trip receipts from browsing. This was an automated panel and asset check. The screenshots above are a smaller visual sample.

A separate local check mounted the full Life screen with its normal query client, travel mutation and ledger writer. It used the existing in-memory Life backend for reads and writes, with outside requests blocked. A fresh campaign opening a turn prevented departure. With an existing passage, a plan to visit Xanadu before Totentanz left the clock and ledger untouched. The cab from Heywood Docks took 9 minutes, 20:30 to 20:39. Opening the map again showed only Totentanz ahead. Switching to walking on the phone layout took 52 minutes, arriving at 21:31. There were exactly two travel receipts. The 15-minute visit allowance was never spent by the map. A hosted save and physical phone GPU remain outside this evidence.

### Release checks

Both GitHub jobs passed on the gameplay revision and on f5fec8c9. The latter ran 8,143 tests in 543 files and the migration replay. Local typecheck, formatting of changed files, lint and production build passed. Lint reports 16 existing Fast Refresh warnings outside this change. The production output contained the same 360,082-byte relief as the checked source artifact. The separate map dialog and renderer JavaScript chunks measured about 16.3 KB and 6.8 KB gzipped, respectively.

All 14 map cases passed in the repository-wide Chromium run. Five unrelated combat-acting cases in both profiles had identical errors on a separate checkout of main at 2bc4e822. They cover the decoy exit, alarm alternatives, private listener, assisted interpretation and cancellation of a pending reply. The equipment and appearance timeouts checked separately passed on Chromium with ANGLE Metal and one worker, without changing assertions or time limits. See the [PR verification notes](https://github.com/LeviJohnsonNC/nightcitytales/pull/583) for final project-wide results.
