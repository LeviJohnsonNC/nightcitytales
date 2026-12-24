# Illustrated Life — wave three

Base revision `69e30de2` (GitHub main after wave two).

## Artwork

Wave three extends the dedicated Life illustration library from 192 to 392 paintings. The new wave gives priority to widely encountered venues, more accurately illustrated room conditions, and recognizable recurring contacts.

- 80 exact views across 29 additional named venues. Highlights include Chopper’s, Holy Angels Church, City Medical Center, the Co-Op, The Slammer, Smash/Cut and the Night City Animal Shelter.
- 64 reusable interiors across all 16 room types, with additional warmly lit kept spaces, neon-lit worn rooms, white-lit worn rooms and dark ruined or filthy spaces according to room type.
- 56 additional conversation framings for 28 existing identities. This includes 20 standing cast members and eight shopkeepers, with the same faces, clothing and cyberware as the canonical portraits.

[View all 200 images](wave-three/gallery.md) · [Direct style comparison](wave-three/style-comparison.jpg) · [Catalog and provenance](wave-three/catalog.json).

All paintings were created offline using direct references to existing game paintings. The catalog records prompts, original master filenames and checksums, reference sources, the exact selection eligibility and both WebP derivative sizes. The 400 new WebP files total 37,307,244 bytes (35.6 MiB); the largest 1024px image is 213,566 bytes and largest 512px image is 62,328 bytes. Some candidates were revised to make neighboring rooms, darker conditions and character poses more distinct. The originals remain in the generation output directory.

## Presentation

The existing saved scene reference and floor-plan validation select the named interior at the correct venue. The new room condition variants use the existing room selector, which matches the saved light and condition and checks whether the corresponding asset is present. Established character identity and day-based framing selection use the current portrait selector. Only the currently selected responsive image loads in Life.

## Verification

- Visual review and responsive encoding for the complete wave. All 200 catalog slots, master checksums and 400 responsive files verified. Earlier manifest entries are intact.
- Existing scene, area and catalog regressions passed. Browser rendering fixture passed at 1366px and 390px, and the existing short and narrow viewport layout checks passed. Co-Op workroom arrival, Theo Vance on day two and a neon-lit workshop all displayed their intended wave-three images.
- [Desktop screenshots](wave-three/desktop-fixture.jpg) and [mobile screenshots](wave-three/mobile-fixture.jpg) show the new paintings within the actual Life screen using local deterministic fixtures.
- Full suite passed: 6,813 tests across 473 files. Lint passed with 11 existing Fast Refresh warnings and no errors. Typecheck and production build passed, and the build contains all 400 new responsive files. Live deployment and player review follow merge.
