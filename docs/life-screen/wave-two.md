# Illustrated Life — wave two

Base revision `4b994321` (GitHub main, including the venue-recognition fix).

## Artwork

The second wave adds 144 paintings to the original 48, for 192 dedicated Life illustrations. Each was generated offline with direct existing Night City Tales art references, reviewed on contact sheets and converted to responsive 1024px and 512px WebP assets. There are 288 new derivatives totaling 24,983,226 bytes (23.8 MiB). Only the current illustration loads during play.

- 48 exact views across 16 authored venues, using their actual floor-plan rooms.
- 36 reusable interiors covering the 12 remaining room kinds in three compatible light and condition combinations.
- 36 character framings for 18 identities. Four previously unillustrated authored venue characters have two images each, and 14 already illustrated keepers and cast members have two additional views of the same face.
- 24 turning-point illustrations. The four existing receipt categories each gain three images, and four new receipt categories each get three.

[Browse all 144 images](wave-two/gallery.md). [Direct style comparison](wave-two/style-comparison.jpg). [Catalog and generation provenance](wave-two/catalog.json).

The original PNGs remain in the generation output directory. The catalog records master filenames and checksums, generation prompts, direct references, selection eligibility, and encoded sizes. Seven candidate turning-point paintings were revised for composition diversity before selection.

## Presentation

The GM packet supplies IDs for real floor-plan rooms. Validated saved area references, including legacy qualified whereabouts, can select an exact painting. A new illustrated area gets the first turn of visual focus, followed by the confirmed speaker on subsequent dialogue. The generic room selector matches known light and condition. Existing character identities stay recognizable across their alternate framings. Turning points require completed active-exchange ledger receipts and retain the original cap of three illustrations per receipt category per day. All images are static local assets, selected without an image-generation request during gameplay.

## Verification

- Visual review complete for all 144 final paintings, including paired character comparisons against existing portraits.
- Targeted regression suite passed (47 tests), including full asset and manifest coverage, floor-plan IDs and arrival/speaker ordering.
- Full suite passed: 6,811 tests in 473 files. A subsequent focused check passed all 16 scene-moment tests, including the completed-plan case.
- Typecheck and production build passed. Lint passed with 11 existing Fast Refresh warnings and no errors.
- Browser rendering fixture passed at 1366px and 390px, plus existing short/narrow viewport layout checks. The Afterlife snug, Lenora Winn and a condition-matched clinic all displayed their new assets. Club Atlantis area-entry regression and subsequent named speaker selection also passed.
- [Desktop screenshots](wave-two/desktop-fixture.jpg) and [mobile screenshots](wave-two/mobile-fixture.jpg) show the new assets within the actual Life screen backed by a local deterministic campaign fixture.
- Live deployed campaign verification follows merge and deployment.
