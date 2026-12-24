# Illustrated Life — wave six

Base revision `ceb83354` (GitHub main after wave five).

## Artwork

Wave six extends the dedicated Life illustration catalog from 792 to 992 paintings. It prioritizes everyday movement, visibly different times of day, and consequential outcomes.

- 72 street-level paintings. Every one of the 24 districts has a day and night street view, and 12 districts have additional day and night alley views.
- 48 travel paintings. Walking and cab journeys each have three day and three night compositions for every one of the four atlas regions.
- 56 day/night views of 28 named venues, including Camden Court, City Medical Center, Redline, Woodland Park, Dock 13 and Playland by the Sea.
- 24 turning-point paintings. Job abandoned and complication resolved each gain three illustrations. Debt settled, promise broken, lead uncovered, obstacle cleared, target lost and target sold each gain three additional illustrations.

[Browse all 200 paintings](wave-six/gallery.md) · [Direct style comparison](wave-six/style-comparison.jpg) · [Catalog and provenance](wave-six/catalog.json).

Every painting was generated offline with a direct project artwork reference. The catalog captures prompts, master filenames and checksums, source artwork, eligibility and encoding sizes. All 200 accepted paintings were visually reviewed against their references, with targeted revisions for composition and location continuity. The 400 responsive files total 46,259,130 bytes (44.1 MiB). The largest 1024px asset is 249,568 bytes and the largest 512px asset is 70,974 bytes.

## Presentation

The current game clock supplies daylight or night. Confirmed street and alley descriptions use same-district paintings, with a labeled district fallback where necessary. A venue's own day/night view remains available beneath its exact room artwork. The new regional travel illustrations use the current destination and the saved travel receipt. Map trips recorded without a mode use the atlas default, and a stable variant is selected for each eligible trip. Travel art is available until the next player action or scene boundary, subject to exact areas and confirmed speakers.

Turning points use saved job and memory receipts in completed exchanges. The existing daily limits and alternate-day rotation select the new variants. All artwork is resolved locally through the existing manifest.

## Verification

- All 200 accepted paintings visually reviewed and encoded into 400 responsive files.
- Desktop and mobile browser fixture passed for Camden Court day and night, its street view, a cab arrival and a job-abandonment illustration. The 62 screenshots from the earlier Life browser scenarios also passed their checks.
- [Desktop fixture screenshots](wave-six/desktop-fixture.jpg) · [Mobile fixture screenshots](wave-six/mobile-fixture.jpg).
- Full suite passed with 6,827 tests across 473 files, including new environment, travel, receipt and catalog cases. Lint passed with zero errors and 11 existing Fast Refresh warnings. Typecheck and the production build passed. All 400 responsive images were verified byte-for-byte in the production output.
- Final audit verified 200 unique masters, 992 dedicated slots, matching responsive dimensions and sizes, and preservation of all previous manifest entries. Live campaign and player review follow merge.
