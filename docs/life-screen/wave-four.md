# Illustrated Life — wave four

Base revision `0e541c3a` (GitHub main after wave three).

## Artwork

This wave closes the largest remaining venue and identity gaps while continuing to broaden the reusable interior library. It extends the dedicated Life catalog from 392 to 592 paintings.

- 120 exact views covering all confirmed areas across the 26 public floor-plan venues that previously lacked dedicated Life area paintings. All 71 public floor-plan venues now have dedicated area art. Highlights include Network 54, City Hall, the Hall of Justice, Militech, the Quartermaster, Nana Meow’s Nursery, Vargtimmen, Bella Mia and MetalStorm.
- 40 reusable room illustrations for all 16 room kinds. These cover 16 neon-lit kept rooms, 16 filthy rooms under ordinary lamps and eight dim but maintained residential, nightlife or lodging spaces.
- 40 additional conversation framings across 20 identities. The ten remaining standing cast and ten remaining illustrated shopkeepers now have two alternate portraits each, completing alternate coverage for all 36 standing cast members and 26 illustrated shopkeepers.

[Browse all 200 images](wave-four/gallery.md) · [Direct style comparison](wave-four/style-comparison.jpg) · [Catalog and provenance](wave-four/catalog.json).

Each image was generated offline using direct references to existing Night City Tales art. The catalog records prompts, source master filenames and checksums, reference files, selection eligibility, and responsive WebP sizes. The 400 new files total 42,024,526 bytes (40.1 MiB). Largest full-width image: 238,226 bytes; largest narrow image: 69,412 bytes. Selected candidates were visually reviewed and a small number revised for distinct room contents or landscape framing. The source masters remain in the generation output directory.

## Presentation

Named room art is selected through the existing validated area reference and public floor plan. Newly supported room conditions match the saved light and condition, while the original room priority remains in use for unspecified description fields. Alternate conversation portraits preserve the existing characters’ established identities and use the existing day-based selection. Gameplay loads responsive local files as needed.

## Verification

- Initial typecheck, production build and local browser fixture passed. New examples include the Network 54 studio floor, Willy Maze on day two at Dock 13, and a dim maintained flat.
- Coverage checks passed for every public floor-plan venue, all standing cast, and every illustrated keeper. Previous catalog and scene-area/speaker regression checks passed.
- [Desktop fixture screenshots](wave-four/desktop-fixture.jpg) · [Mobile fixture screenshots](wave-four/mobile-fixture.jpg).
- Final catalog and file audit passed for all 200 unique master checksums, 400 responsive files and 592 cumulative illustration slots. All earlier manifest entries are preserved.
- Full suite passed: 6,816 tests in 473 files. Lint passed with 11 existing Fast Refresh warnings and no errors. Typecheck and production build passed, including all 400 new responsive files. Live campaign and player review follow merge.
