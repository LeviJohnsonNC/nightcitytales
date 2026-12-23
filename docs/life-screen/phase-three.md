# Illustrated Life — Phase 3 artwork pilot

Started from GitHub main at `6de6a865`, merged Phase 2. The later formatting-only main commit `d4318f7f` is included.

## The 48-image pilot

| Category         | Count | Coverage                                                                                                                     |
| ---------------- | ----: | ---------------------------------------------------------------------------------------------------------------------------- |
| Named locations  |    12 | Three views each of Xanadu, Club Atlantis and Woodland Park, plus Mama's stall, the Evergreen landing and the home workbench |
| Reusable rooms   |    12 | A flat, diner, workshop and den, each in worn lamplight, kept white light and worn darkness                                  |
| Recurring people |    12 | Olin, Merle, Gio, Tavi, Inez and Harlan in two identity-matched framings                                                     |
| Turning points   |    12 | Three views each of a repaid debt, handoff, repaired armor and kept promise                                                  |

[View all 48 illustrations](phase-three/gallery.md) · [Versioned catalog and full prompt set](phase-three/catalog.json)

## Art direction

The approved venue descriptions guided the original compositions. Character
framing alternatives used the corresponding primary portrait as their identity
reference. The composition review eliminated four candidates for distracting or
overly specific details. Four additional named-person candidates remain outside
the shipped pilot.

All 48 selected paintings received a second style-reference pass to align
the entire set with the game's existing rough-painted house style. The direct references are the repository's
atlas paintings, keeper and walk-on artwork, with the original compositions
held fixed. This treatment emphasizes broken-color oil brushwork, textured
surfaces and practical light. [See the original, initial draft and revised
style side by side](phase-three/style-comparison.webp).

The built-in image generator produced 104 candidates across composition and
style passes. The 48 final master IDs, hashes, direct style references, prompts,
allowed conditions and actual encoded sizes are recorded in the catalog. The game serves
two responsive derivatives per illustration under the immutable
`/images/life-pilot-v1/` directory. Masters stay outside the app. The 96 final derivatives total 10.2 MB; the largest
1024px derivative is 237 KB and the largest 512px derivative is 67 KB.

## How the artwork appears

- Exact areas match the saved venue and area IDs. Additional visual anchors
  use a confirmed where description at Ganymede or Evergreen. The workbench
  requires the character to be at home.
- Reusable rooms match established light and condition. If no compatible
  painting exists, Life uses its Phase 2 location fallback.
- Named people use the confirmed speaker ID. Names remain limited to what has
  already been spoken or learned, and the same identity follows contacts
  across visits and calls. Later days can use the alternate portrait.
- Special moments appear only after a matching saved receipt in the current
  exchange. Pending checks, calls and later requests take precedence. The
  first three eligible outcomes of each kind per evening use different
  illustrations. The receipt remains in the game, and the picture is
  explicitly labeled as an illustration.
- No on-demand generation, new image-service request, new game rule or
  database migration is introduced. Versioned asset paths remain stable;
  historical selections use the saved scene and the currently deployed catalog.

## Rendered device comparisons

| Desktop, 1366 × 768                                                      | Phone, 390 × 844                                                        |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| [Atlantis dance floor](phase-three/screenshots/pilot-atlantis-1366.webp) | [Atlantis dance floor](phase-three/screenshots/pilot-atlantis-390.webp) |
| [Gio Katz replying](phase-three/screenshots/pilot-gio-1366.webp)         | [Gio Katz replying](phase-three/screenshots/pilot-gio-390.webp)         |
| [Mama's stall](phase-three/screenshots/pilot-stall-1366.webp)            | [Mama's stall](phase-three/screenshots/pilot-stall-390.webp)            |
| [White-lit workshop](phase-three/screenshots/pilot-workshop-1366.webp)   | [White-lit workshop](phase-three/screenshots/pilot-workshop-390.webp)   |
| [Debt repayment](phase-three/screenshots/pilot-repayment-1366.webp)      | [Debt repayment](phase-three/screenshots/pilot-repayment-390.webp)      |

## Verification

- All 48 final masters visually reviewed alongside the original compositions
  and established art references. The six identity pairs were compared
  side by side.
- 96 WebP files decoded at the expected dimensions and met the 350 KB
  desktop / 150 KB phone limits. All 48 direct references exist in the
  repository and all 96 files are present in the production output.
- Final complete Vitest run: 473 files, 6,803 tests passed, including the
  catalog and saved scene selections. Typecheck and production build passed.
  Lint passed with 11 existing Fast Refresh warnings.
- Final Chromium fixtures passed on desktop and phone for exact venue art,
  named portrait, reusable room, debt receipt, incompatible-room fallback,
  composer navigation, Agent calls and dice checks.
- Fixtures use the actual React components with scripted local campaign
  data. Hosted GM behavior and a physical phone keyboard remain unverified.

## Player trial

The planned hosted comparison of the Phase 2 layout with and without the pilot
illustrations is a separate next gate before generating a larger batch. It
should rotate the order across eight players, including return visits, a new
room, a job handoff and the aftermath of combat. The original targets are seven
of eight players identifying place, speaker and action within five seconds,
six of eight preferring the illustrated version, no wrong identities or
spoilers, no lost drafts, and an accessible next action on 95% of ordinary
short turns. No hosted campaign, physical phone keyboard or human comparison
trial has been run.

## Live area recognition follow-up

A live Atlantis narration confirmed its whereabouts as "Club Atlantis, Velvet
alcove". The prior selector expected the area name at the start of the field
and consequently showed the club's wider painting, although the alcove asset
was already deployed.

The shared matcher now accepts a confirmed area with its exact venue-name
prefix or a leading locative. New GM responses also carry a validated authored
area ID, allowing the saved area reference to survive terse or varied location
descriptions. The client recovers omitted area references from confirmed
whereabouts in earlier saves for the three authored pilot venues. Unknown areas,
locations outside a venue, stale events and made-up rooms retain the existing
selection rules.

All nine authored areas in the pilot are covered by the qualified-name
regression tests. The reported saved area format was also reproduced in the
actual Life UI on [desktop](phase-three/screenshots/alcove-regression-1366.webp)
and [phone](phase-three/screenshots/alcove-regression-390.webp). The GM schema
now records area IDs under prompt version `one-3.8.1`. The fix has no new asset
generation, campaign writes or schema migration.

Verification: all 6,806 tests across 473 files passed, including 41 focused
scene and GM tests. Production build, typecheck, lint with 11 existing warnings
and the desktop/mobile capture passed.
