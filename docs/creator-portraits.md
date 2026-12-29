# The people in the chair

[Compare all 36 portraits](creator-portraits/README.md) · [References and prompts](creator-portraits/prompts.json)

The four questions on the creator’s People screen draw from 36 people. The three
things you can find for yourself under “Nobody” keep their item pictures. A new
character can still meet the same people in the city. Their names, likenesses,
choices and campaign portraits stay the same.

## Art files

Built-in ImageGen used the existing picture of each person as a likeness
reference. Each person gets a different action and setting. Teo saves a seat
in the van. Kanu watches through a monocular. Marrow prices a salvaged motor
by holding it up to his ear.

The creator loads `src/assets/creator/pin-<id>.webp` through `uploadedAsset`.
Use the cast ID for a friend, enemy or fixer, the payer ID for another client
and the keeper slug for a shop. Encode each approved master to WebP with
`cwebp -sharp_yuv -m 6`. Portraits are 1024 × 1536 at quality 82 and the square
shopkeepers are 1254 × 1254 at quality 80. The matching `-512.webp` comes
straight from the master with `-resize 512 0 -q 84`. Keep both source widths
in sync with `pictures.ts`. A new contact can still use the city portrait while
their creator picture is being made.

## Progress

- 29 December 2026 · Checked the old cards at eight browser sizes. Six of the
  payers were using 256 px face crops. The 18 cast portraits shared a skyline.
  On the short phone a supplier gets just 164 × 87 px.
- Painted all six friends using the matching cast portraits as likeness references.
  The creator reads `src/assets/creator/pin-*.webp` in two widths. It keeps the
  city picture for contacts without a new sitting. Cards, pins, the board and
  the read-back share one lookup.
- First check on `codex/creator-people-portraits` over 247f0092 passed 65 creator
  tests. Repeated the eight-size Chromium check with Nnamdi, Halima and Wren.
  Inspected their 1280 × 720 and 390 × 844 crops.
- Six enemies complete. Changed Kanu’s pose after seeing him alongside Ha-eun
  and Mirela. All 12 friend and enemy choices matched their pictures at 12 sizes
  in Chromium. A missing small painting now omits the optional source set.
  Typecheck, the portrait test and scoped formatting passed after the correction.
- Finished all twelve payers. Six use the familiar fixers and six replace street
  thumbnails. All twelve matched at twelve browser sizes. The read-back now
  shows people in pairs on tall screens so all four faces fit. Rechecked the
  board and read-back at 390 × 844. All 67 creator tests and scoped formatting
  passed.
- Painted the twelve shopkeepers square. Checked each one at four sizes, then
  reworked Toggle’s gaze, Mama Ishii’s hand and the framing of Inés Ruiz. The
  supplier test covers the twelve keepers and all three scavenged items. Inés’s
  two-line name left her eyes outside the picture at 1280 × 720. Her new
  composition and the compact laptop layout work together to keep her in shot.
  Portrait tablets keep the stacked choices and two-by-two supplier grid.
- Verified the revised pictures and layouts at 23 viewport sizes in Chromium
  and WebKit. Each of the 39 options matched the expected image and decoded
  without clipped text or scene overflow. The 72 WebPs have the expected
  dimensions. Typecheck and scoped formatting passed.
- The screenshots revealed a WebKit overlap that checking for clipped text
  missed. The photo now stretches to its own grid cell. Added a browser assertion
  that fails if a picture covers the words. The supplier master keeps its native
  width after measuring a 1076 px read-back crop at 2× density. All 39 choices
  passed the overlap and identity checks at 23 sizes per browser. All 234
  round trips passed across three viewport and density pairs in two browsers.
  Typecheck and lint passed with 17 existing Fast Refresh warnings.
- Next integrate main’s portrait motion update and run combined checks serially.
  Stopped the initial parallel run after timeouts in the outdoor tests and the
  creator before the four questions. Browser checks used local fixtures.
