# Illustrated Life — wave five

Base revision `8e27348b` (GitHub main after wave four).

## Artwork

Wave five extends the dedicated Life illustration catalog from 592 to 792 paintings. It prioritizes complete public floor-plan coverage, dirty and ruined settings, familiar everyday faces, and new illustrated consequences.

- 80 remaining exact views of confirmed public floor-plan rooms across already illustrated venues. This completes every currently exposed public floor-plan area in the 71 venues.
- 48 additional reusable rooms, including harsh white or neon light over filthy interiors, selected derelict rooms under warm lamps, and additional clean rooms in dim light.
- 48 alternate conversation portraits for existing walk-on face identities across nine common roles, including street vendors, noodle cooks, clinic nurses, bouncers, receptionists, bartenders and clerks.
- 24 symbolic turning points. Six new completed-receipt categories have three illustrations each: debt settled, promise broken, lead uncovered, obstacle cleared, target lost and target sold. Cash gained and target recovered gain three further variants each.

[Browse all 200 images](wave-five/gallery.md) · [Direct style comparison](wave-five/style-comparison.jpg) · [Catalog and provenance](wave-five/catalog.json).

Every painting was generated offline with direct references to existing project art. The catalog records prompts, original master filenames and checksums, reference files, allowed selection conditions and responsive encoding sizes. The 400 new encoded files total 40,503,018 bytes (38.6 MiB). The largest 1024px asset is 215,602 bytes and the largest 512px asset is 62,538 bytes. Selected candidates were visually reviewed, with targeted revisions for composition or identity continuity. The original masters remain in the generation output directory.

## Presentation

Named rooms use the pre-existing validated saved area reference. Reusable rooms gain additional matching light and condition combinations. An even-day conversation can show a new framing of an already resolved walk-on face, using its existing portrait ID. The deterministic face picker and original contact thumbnail remain stable.

Turning points require a saved ledger receipt in the active, completed exchange. Job step and memory outcome illustrations use the existing receipt reader and daily rotation limits, and the images are visibly captioned as moment illustrations. All art is selected locally from the existing manifest.

## Verification

- Initial typecheck and production build passed. Prior catalog checks and 46 focused scene and GM reply tests passed, including new walk-on continuity and saved-receipt selection.
- Desktop and mobile browser fixture passed for Short Circuit's back room, an older noodle cook's alternate conversation portrait, and the debt-settled illustration.
- [Desktop fixture screenshots](wave-five/desktop-fixture.jpg) · [Mobile fixture screenshots](wave-five/mobile-fixture.jpg).
- Final asset audit passed for 200 unique source masters, 400 responsive files, 792 cumulative dedicated slots, all confirmed public floor-plan room views and all prior manifest entries.
- Full suite passed with 6,821 tests across 473 files. Lint passed with zero errors and 11 existing Fast Refresh warnings. Typecheck and production build passed, including all 400 new responsive files. Live campaign and player review follow merge.
