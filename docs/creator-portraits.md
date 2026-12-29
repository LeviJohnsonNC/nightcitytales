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
- Integrated main d9bd4cdc with the creator motion from #610 in 797d1ebc.
  The handoff header was the only conflict. Compared the same choices in the
  original and revised cards at eight sizes after integration. Both GitHub jobs
  passed. Local runs initially timed out under concurrent load, including tests
  before these questions. The serial run passed all 6,995 unit tests. The
  creator passed its 23 applicable browser cases in Chromium with one worker,
  hardware rendering and tracing off. The existing timeouts stayed in place.
- Additional short-window checks found a supplier reduced to zero height and
  a clipped name at 320 × 568. Allowing the choices to scroll inside the scene
  keeps the dock fixed. Tested all 39 options at 46 sizes per browser, including
  the 360 × 640 and 1280 × 720 layouts that must still fit without scrolling.
  Every picture decoded and matched. The last card was reachable, with no
  clipped text or portrait overlap in Chromium or WebKit.
- Tapping the bottom choice left the next question above the visible area.
  The chair now scrolls to the top when the pin changes without changing the
  press delay. Both engines passed all four taps through to the board at
  320 × 568, 375 × 556, 844 × 390, 360 × 640 and 390 × 664.
- The new 320 × 568 regression test passed in the real creator. All 73 creator
  tests, typecheck, lint and repository formatting passed, with the same 17
  Fast Refresh warnings.
- Implementation 408cf651 passed all 24 applicable creator browser
  cases, including accessibility checks. Playwright skipped the ten cases
  assigned to the other screen size. The production build passed. All 72 new
  files, 54 city images and three item pictures matched their sources byte for
  byte.
- The stock preview looked for `dist/server/server.js`. The build emits a
  Nitro worker in `.output/server/index.mjs`. Served its fetch handler and
  `.output/public` on loopback. Chromium and WebKit each played the packaged
  creator at 1280 × 720 (1×) and 390 × 844 (3×). Every run showed 12 matching
  portraits, carried four selected images to the board and kept the button
  fixed. No accounts, hosted saves or paid endpoints were used.
- Main advanced through #612 and #614 while the checks were running. Merged
  3d115586. The only conflict was in `People.tsx`. Preserved main’s description
  and benefit for friends, both costs for enemies, and the original business
  terms. The portrait lookup and responsive sources remain local to the creator.
  All 158 targeted creator, past and starting Life tests passed.
- Compared an isolated 3d115586 creator with the integrated branch at eight
  sizes. The same names appeared in the same order across all 32 screens.
  The longer costs could run off an enemy card at 390 × 676. Kept the larger
  picture and tightened the text on narrow phones.
- On the combined code Chromium and WebKit each checked 70 viewport sizes,
  with 4,550 card appearances per engine. Covered the 39 options and all 18
  enemy and danger combinations. Matched the benefit and cost counts as well
  as the pictures. No clipping or overlap. All 234 round trips through the
  board and read-back passed again. Typecheck, formatting and lint passed with
  16 Fast Refresh warnings.
- Published the combined implementation as 790e52b4. GitHub reported it
  mergeable against 3d115586. [PR #613](https://github.com/LeviJohnsonNC/nightcitytales/pull/613)
  carries the final results for that revision, including the complete creator
  walkthrough, packaged images and CI. Check those results and review the
  portraits before merging. The owner makes the merge decision. The browser
  checks use local characters, with no physical device or signed-in campaign.
