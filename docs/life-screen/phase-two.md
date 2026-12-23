# Illustrated Life — Phase 2

Built from GitHub main at `53210abf`, the merge of #535.

## Implementation

- The One GM records a small presentation reference beside each saved
  narration. Named areas are resolved against the venue or visible floor plan.
  The speaker is a stable ID from present contacts, people or the walk-on
  tags. Unknown IDs, remote speech, travel and fight starts do not select a
  local portrait. The old attribution rule still works for earlier saves.
- The Life hero uses the current saved narration, and the player can continue a
  conversation by pronoun. Known walk-on faces follow a contact from the
  meeting to the phone and to subsequent visits. The same face is used in
  Contacts. The selection is deterministic.
- The hero can show an item following a saved, single-item transfer tied to
  the current player request or a recent local purchase. The item must have
  its own catalog art. Pending checks, combat handoffs, calls and newer
  requests take precedence.
- Rooms use their saved public names. Missing illustrations use the place or
  district painting, with the actual view named. If an image fails to load
  the hero can fall back through its available illustrations and finally the
  title. A short opacity transition respects reduced-motion settings.
- Everything reads from the existing catalog and campaign ledger. There are
  no new image requests during play, database migrations or mechanical effects.

## Asset slots for Phase 3

The established `sceneArt` section of
[`src/data/art/manifest.json`](../../src/data/art/manifest.json) accepts an exact
area slot `life.area.<place-key>.<area-id>` (for example
`life.area.t10.rail`) and a general room illustration slot
`life.room.<room-kind>` (for example `life.room.workshop`). General room art
is identified as an illustration; named area art can depict the exact place.
The existing responsive WebP and focal-point conventions apply. The item
slots remain `itemArt.<kind>.<item-id>`. Contact and walk-on art use the cast,
flavor and keeper catalogs already in the game.

Phase 2 introduces these destinations without generating a new illustration
batch. Phase 3 is the artwork pilot.

## Rendered comparisons

| Desktop, 1366 × 768 | Phone, 390 × 844 |
| --- | --- |
| [Speaker follow-up](scene-moments/speaker-followup-1366.webp) | [Speaker follow-up](scene-moments/speaker-followup-390.webp) |
| [Saved item acquisition](scene-moments/item-moment-1366.webp) | [Saved item acquisition](scene-moments/item-moment-390.webp) |
| [Room with venue-art fallback](scene-moments/room-fallback-1366.webp) | [Room with venue-art fallback](scene-moments/room-fallback-390.webp) |

The captures use the real Life components, repository artwork, deterministic
saved records and scripted GM responses. No production campaign was changed.
Hosted GM behavior and the software keyboard on a physical phone remain to be
verified.

## Verification

- First complete Vitest run: 472 files, 6,794 tests passed.
- Production builds and typecheck passed. Lint had 11 existing Fast Refresh warnings.
- Final desktop and phone scene captures passed, including follow-up speaker,
  item receipt, room label, image loading, layout, suggestions and counter navigation.
- Agent call and roll browser checks passed, including the isolated roll retry.
- GitHub CI passed lint, typecheck, tests and migration replay on the implementation
  commit (`c53380bd`). A local repeat while build and browser checks ran had four
  timeouts in unrelated city/place tests. All 209 tests in those three files passed
  when rerun in isolation.
