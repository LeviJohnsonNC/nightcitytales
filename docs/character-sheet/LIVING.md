# Zero’s first key

Open **View character sheet** from the roster. With an adventure in progress,
the sheet opens on that run. In Life, open the character's status and choose
**Character**. In Aftermath, choose **Character sheet**. Both open the same
seven tabs without leaving the scene. The [second tab](ROLES.md) changes with
the character’s Role. The earlier captures below predate that addition.

## First night

![Zero before starting play, with full health, a Light Armorjack and a brass key](living/first.webp)

The yellow tag opens History. It starts with the first address on file.
The number 204 belongs to the illustration. The address, rent and available
cash come from the character.

## Day 63, after 20 jobs

![Zero with an injured arm, a damaged jacket, two raised skills and the same key](living/later.webp)

The fixture tells one possible story. A pistol has three rounds left.
Her jacket is down to 7 SP. She has 5 Luck available out of 7. The last
job cost 16 HP and 4 SP and paid 1,500 eb. The first key stays with her
even after she moves to the Port of Night City.

[First night on a phone](living/first-phone.webp) ·
[Day 63 on a phone](living/later-phone.webp) ·
[After a quiet job](living/quiet.webp)

## What to try

- **History** shows jobs newest first, with the place, closing moment, bill and
  open thread when recorded. Expand **What changed since day one** to see
  training, implants, moves and changes in the people and groups around you.
  A repair changes the jacket you wear today. The receipt keeps the original loss.
- Select **Ruined arm** to inspect the injured region and treatment. The save
  identifies a body part. The scan uses a representative limb when the side
  is unknown. The injury occupies no implant slot.
- Select **In person**, turn the figure, then switch between **Starting kit**
  and the current day. The player keeps their chosen portrait. The figure
  wears each set of gear, with the current chrome, wear and injury in today's view.
- Select the day above the name to switch to **Saved character**. The original
  kit, home and finances stay available. Skills, Role rank and edits to appearance
  belong to the character and carry across adventures.
- **Print** uses the visible view. **Duplicate**, **Make them over** and JSON
  export use the saved character. In play, training stays outside this sheet.
  Escape closes the innermost view first. On a phone the close button stays
  beside the tabs.

![Zero's first home, upgrades, move and most recent job](living/history.webp)

![A lasting arm injury on the scan, with the effect and cost to mend it](living/injury.webp)

[Starting kit](living/kit.webp) · [Current gear](living/today.webp) ·
[Implant close-up](living/implant.webp)

## Data and verification

The two examples use [local fixtures](../../e2e/savedCharacter.ts) that intercept
the backend and substitute a bundled portrait. The job, payment and day numbers
are examples. There is no preset progression or job threshold for these changes.

[The roster reader](../../src/features/roster/sheet/readAdventure.ts) checks
for an active run before reading it. It pages through job receipts, moves and
advancement records in sequence order. Opening the sheet never starts a run,
settles a bill, awards points or generates a portrait. If the adventure cannot
be read, the roster keeps the saved view available with a retry button.
In play the sheet uses the scene's own kit, vitals, people and progression,
with a separate query for older history.

[The view model](../../src/features/roster/sheet/living.ts) shares the game's
stat, equipment, home, injury, reputation and history readers. The only
illustrations specific to this feature are documented in the
[art guide](../art-style.md#the-first-key). No schema change or new AI call
is required.

[Projection and paging tests](../../src/features/roster/__tests__/livingSheet.test.ts) ·
[Browser checks](../../e2e/character-sheet.spec.ts) · [Original sheet](REVIEW.md)

## Review notes

The images above come from the production build of `d2aa48b4` with a local
Worker adapter. All 5,487 public assets matched the build byte for byte.
Chromium covered the Overview at widths from 320 to 1536 pixels. Firefox
also rendered the day 63 example, History, injury, implant, Gear and Lifepath
at 1366 × 768 using the scan fallback.

The final browser tests are at `0c478544`. Code lint, formatting, typecheck
and production build passed. The 14 lint warnings are in unchanged files.

- **7,863 unit tests passed across runs.** The full run passed 7,861 tests.
  Two combat animation tests exceeded 20 seconds under concurrent load. Both
  passed in isolation with their original limits. The 26 saved and living
  sheet tests also passed on the final code after the last refactor.
- **16 sheet and two roster browser cases passed across runs.** Chromium
  covered desktop and Pixel 7 emulation. Both roster cases passed on the
  production build after initial load timeouts. The combined phone test hit
  its time limit during software rendering, so History and the 3D comparison
  now have independent tests. Both pass on both layouts. The figure test
  checks that loading finishes, switches outfits and returns keyboard focus.

The phone captures use touch emulation. WebKit could not launch here because
its system libraries were unavailable. Before release, check the flow on a
signed-in phone. Revisit the key after a repair or treatment and compare the
original receipt with the updated gear and scan.
