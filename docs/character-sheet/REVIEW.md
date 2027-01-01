# Saved character sheet

This is the original review of the saved view. See the
[living character sheet](LIVING.md) for the current roster, Life and Aftermath
views. Choose a character on the roster and open the sheet from the menu beside Play.

[Cyberware](#cyberware) · [Other tabs and phone views](#more-views) · [Verification](#verification)

![Overview with the saved portrait, vitals, stats, pinned skills, equipment and home](overview.webp)

## What to try

- Select a stat for its explanation. Open a pinned skill to see its level and base.
  The first five pins come from the highest bases. A new sixth pin replaces the
  last one. Pins are local to this player, character and browser.
- Open the armor from Overview to inspect its stopping power. Choose the weapon
  to see its damage, rate of fire and magazine. On a phone the details open in the list.
- Open Cyberware. Select a name, a hotspot or an occupied slot. Every mapped item
  is also available from the list beside the rotation controls, including items
  that share a site. Selecting the parent returns to its sockets.
- Drag to turn the scan. Try the arrows, zoom, reset and expand controls. Escape
  leaves the expanded view. With reduced motion the camera moves immediately.
- Select Home for Lifepath and its people. In Rap sheet, switch between Post and
  Story and save a PNG. The image is made locally. Sharing is a separate action
  on devices that support sharing files.
- The menu next to Start Adventure holds Print, Export JSON, Duplicate and Make
  them over. Appearance edits the existing character. Make them over opens a copy.

## Cyberware

Choose an empty slot for a [preview of the next implant](CYBERWARE.md).
Compare the scans, check the cost and pin the estimate for a visit in Life.
The first-night chair uses the same parts list with the creator's fixed costs.

[Watch the scan rotate and zoom between Sandevistan and Neural Link](cyberware.mp4)

The nine-second clip uses the running sheet and a controlled browser clock.
It shows the camera path and controls. Actual frame rate depends on the device.

![Neural Link and its occupied option slot](cyberware.webp)

![Sandevistan selected, with the spinal unit and the attached Neural Link](sandevistan.webp)

The primary description uses the move the game runs in a fight. For example,
Sandevistan grants two more actions. Its printed +3 to Initiative appears under
**Tabletop rules**. The scan is illustrative. Position, zoom and appearance have
no effect on rules or saves.

The Cyberware tab loads its own code and the compressed anatomy model on demand.
It projects the bone and skin meshes, hair and hotspots through the same camera.
WebGL 2 and the software renderer share the model. See
[the geometry attribution and source](../../public/models/scan.txt) and
[the packing script](../../tools/art/scan.mjs).

## More views

[Skills](skills.webp) · [Gear](gear.webp) · [Lifepath](lifepath.webp) ·
[Rap sheet](rap-sheet.webp) · [Phone overview](phone.webp) ·
[Phone close-up](phone-scan.webp)

## Verification

The captures use the production route with intercepted authentication and a
local example of Zero. The portrait is an existing cast illustration used by the
fixture. A player's own photo, preset or Role art appears on their sheet.

### What was checked

The production screenshots and the following checks cover `1642ee97` except
where a previous revision is named.

- Production build, typecheck and formatting passed. Lint reported 14 existing
  warnings and no errors. All 7,798 unit tests passed across runs. The first
  run had 7,761 passes and 37 timeouts under load. A single worker with a
  45-second default cleared 36 of those. The remaining Maestro simulation
  passed alone in 11.58 seconds under its own 20-second limit.
- The desktop screenshots show WebGL 2 in Chromium with SwiftShader. The phone
  screenshots show the software renderer at 390 × 844 CSS pixels. For the phone
  Overview the capture continues below the fold.
- Six Chromium tests passed on the desktop and phone layouts. They include
  keyboard navigation, accessibility scans of the six tabs, touch selection,
  pin persistence, print mode, downloads, missing data and recovery after a
  failed model request. The two roster checks also passed on `62d144d4`.
- Dropping the WebGL context while inspecting Sandevistan kept the selected
  implant centered. The software renderer reused the downloaded scan.
- In a synthetic file with all 96 catalog entries on `62d144d4`, every item opened
  from the installed list and centered in the scan. There are 93 illustrations. The three
  items without art use the scan icon. The icons and nine other entries were
  checked again at 320 pixels wide.
- The crowded scan kept labels separate in 21 viewport sizes from 320 to 2,450
  pixels wide. The print version of the example fits on one A4 page.
- A simulated Handgun purchase in the phone layout sent a single request for
  60 IP. The balance fell from 160 to 100. Skills and Overview both showed the
  new base of 9 after the saved character refreshed.
- Firefox was also reviewed on `62d144d4`. A real account, a physical phone and
  Safari still need a check before release.

### Checks to repeat

Run the signed-in fixtures with Playwright Chromium installed.

```sh
bun run test:browser e2e/character-sheet.spec.ts e2e/roster.spec.ts
```

The unit coverage in
[savedSheet.test.ts](../../src/features/roster/__tests__/savedSheet.test.ts)
includes all ten Roles' fixed packages, stored values of zero, older printed
labels, attachment sides, decoding the shipped geometry and dense callouts.
