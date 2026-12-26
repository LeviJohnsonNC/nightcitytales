# Night City on your Agent

## Scope and implementation record

The owner approved three map milestones together. This change is for the map opened from Life and play. It does not change the printed atlas, invent a road network, or grant new ways to bypass a turn.

- [ ] A 3D city that a player can orbit, pan and zoom. Day and night, moving traffic, aircraft, illuminated signs, smoke and water. Keep a flat option.
- [ ] Distinct landmark silhouettes, illuminated entrances, venue art, business, familiar faces and a camera that can move between city, district and venue.
- [ ] Find somewhere useful by time or service, compare travel with the current character’s options, plan multiple stops and depart one leg at a time.

Initial inspection at 2bc4e822 found 24 districts and 203 named venues. All have atlas coordinates and artwork. The owner's detailed local model has 45 landmark anchors. The map in the game still uses the flat illustration. Life can write travel. Play can open the map without a travel handler. Time and place are read again before a move. Keep those distinctions.

## Verification

Implementation and review in progress. The earlier interactive design study is separate from the game. Local development uses the same map component and rules as the header. No hosted data is needed for the review.

### Trip accounting

`src/engine/mapTravel.ts` calls the atlas once per leg with the preceding stop as the origin. A time set before the current hour and minute means tomorrow. A visit allowance affects the forecast alone. `src/features/life/mapDeparture.ts` prices the first leg again from the current clock, position and Motorpool. If those change, or a new event or phase landed, a map quote needs review. Existing one-tap trips continue to use the current default. Arrival at a Life job still goes through the job handler. This does not make the existing multi-write travel operation atomic.

Initial checks passed (23 focused tests, scoped lint and typecheck).

### The relief

The owner's baked model (`night-city-complete.glb`, 90,673,864 bytes) includes a tabletop, decorative structures and offset hero buildings. Never use the mesh as an address database. Only the 360,082-byte derived asset ships. A clean checkout can load it without the source GLB, Python or a model viewer.

To regenerate against that exact export, run `python3 tools/atlas/build_relief.py /path/to/night-city-complete.glb`. The importer checks the source fingerprint because its strip layout and material numbers are specific to this export. It keeps the 24 district surfaces, structure silhouettes and lit windows, removes subpixel detail, and stores the traced ribbons as line segments. A versioned gzip stream in `public/models/atlas/relief-v1.bin` holds column deltas for quantized vertices, distances to previously seen indices and segment endpoints. A revised format should change both the magic and asset URL.

The model uses 50 neon-print pixels per world unit. `mapPointOf` determines the address and `placeOnMap` warps it once. Playland by the Sea uses the engine's Pacifica approach, since the boundary excludes the spit of land under the printed pin. Projection and picking share a basis with the 3D renderer and a north-up orthographic mode for the original illustration.
