# Night City on your Agent

## Scope and implementation record

The owner approved three map milestones together. This change is for the map opened from Life and play. It does not change the printed atlas, invent a road network, or grant new ways to bypass a turn.

- [x] A 3D city that a player can orbit, pan and zoom. Day and night, moving traffic, aircraft, illuminated signs, smoke and water. Keep a flat option.
- [x] Distinct landmark silhouettes, illuminated entrances, venue art, business, familiar faces and a camera that can move between city, district and venue.
- [x] Find somewhere useful by time or service, compare travel with the current character’s options, plan multiple stops and depart one leg at a time.

Initial inspection at 2bc4e822 found 24 districts and 203 named venues. All have atlas coordinates and artwork. The owner's detailed local model has 45 landmark anchors. At that revision the game used the flat illustration. Life can write travel. Play can open the map without a travel handler. Time and place are read again before a move. Keep those distinctions.

## Verification

Integration in place. Final review in progress. The earlier interactive design study is separate from the game. Local development uses the same map component and rules as the header. No hosted data is needed for the review.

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

Use a new stop before the destination to keep a meeting fixed. A reachable result must fit *both* legs and the proposed pause. An appended stop leaves the existing route intact. A player can return to an earlier address. Removing an intermediate stop collapses consecutive repeats. The line is a district overview through real bridge centers. It is not turn-by-turn routing.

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
