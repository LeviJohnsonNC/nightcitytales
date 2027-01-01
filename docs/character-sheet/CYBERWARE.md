# Before you go under

Open **Cyberware** on the character sheet. Pick a free square on an installed
foundation or choose **Preview cyberware**. Hold **Compare** for the current
scan. Use the expand button to inspect both states with a divider. On phones,
**Details** jumps straight to the item, requirements and price.

![Zero previews a Chipware Socket next to installed speedware](fitting/socket.webp)

Zero has a Neural Link with a Sandevistan in one slot. The socket fits in a
second slot. It costs 500 eb and rolls 2d6 Humanity loss. With 36 Humanity,
Zero loses a point of Empathy on a 7 or higher. That happens on 21 of the 36
possible rolls. Open the odds and move the slider to see exactly where it
happens. Try Kerenzikov to see which installed piece blocks it.

![An example roll takes Zero across the Empathy threshold](fitting/forecast.webp)

**Pin for clinic** keeps one choice per character and player on this device.
Turn the slip over. If storage is unavailable the choice lasts for the
session. Browsing, comparing and pinning spend nothing, advance no time and
roll no dice.

## The same lenses at two points in a character's life

In **character creation**, open **Eyes** in the first-night chair. A character
starting without optics needs two Cybereyes and two Virtuality options.
**Add set** puts all four pieces in the draft together for 400 eb and 18
Humanity. The available budget leaves room for essential equipment.
**Your build** shows what else would come out when removing a foundation.

![The creator prices both eyes with the flat Humanity cost](fitting/creation.webp)

In **Life**, open **Ripperdoc**. The clinic starts on the pin and prices it
from the current adventure. Zero already has a scope in one eye. The other eye
costs 100 eb and the pair of options costs 200 eb. The scope stays. Tap the
missing eye to preview it, or look through the lenses to try Virtuality.
Off site, use **Get directions** to find the doctor's practice.

![Zero already has the right eye and needs the left](fitting/clinic.webp)

![The divider reveals a koi above the street](fitting/lenses.webp)

**Review install** shows the next operation, including any wait, recovery,
cash, possible Humanity loss and the consequence for a pending job offer.
Go back to cancel. Confirm the eye and the receipt shows the roll and actual
balance. Return to Virtuality from that receipt and review the pair together.
The pin clears when the requested option is installed. Treatment for an injury
is available from the top of the clinic.

![The pair is installed and the clinic shows both rolls](fitting/installed.webp)

## How it works

- `src/engine/cyberwarePreview.ts` builds the parts list from `fitChrome`, keeps
  the two sides of a pair distinct and counts loose inventory once. With no
  limb installed, choose which compatible limb to buy. If one fits already,
  the estimate uses it. A frame still requires its grafts first. Loose chipware
  can point to a missing socket but has no surgery of its own.
- `src/engine/humanityForecast.ts` enumerates the possible losses. The chair uses
  fixed losses. In Life, the steady-hand benefit applies to each piece.
- `src/features/cyberware/` renders all three views. A pin saves just the item
  and optional mount. An adventure copy can resolve the starting mount by its
  source row. The picture never determines what fits.
- All 96 catalog entries have [dedicated illustrations](../cyberware-art-needed.md).
  Search and keyboard navigation include the entire list. The scroll pane loads
  the artwork just before a row comes into view.
- `quoteInstallation` in `src/engine/cyberwareInstall.ts` runs the same checks
  used to prepare a real install. The campaign adapter submits one operation
  through the existing transaction. Retrying a lost response reuses the prepared
  payload and request ID. No database changes are required.

## Checking the flow

Use `bun run test src/engine/__tests__/cyberwarePreview.test.ts src/features/creator/__tests__/street.test.ts src/features/life/__tests__/clinicQuote.test.ts`
to compare estimates with the installation engine and the first-night budget.

Use `bun run test:browser e2e/cyberware-studio.spec.ts e2e/clinic.spec.ts --workers=1`
against the development server. The clinic spec intercepts the backend in Vite
and exercises the real sheet, clinic, placement and receipt logic against an
in-memory campaign. The creator walk uses the figure fallback so its assertions
do not depend on a GPU.

Before release, try the two-operation visit with a signed-in character on a
physical phone. Reopen Life after the first operation. Check that the pin
reopens the pair at its new price and that the new eye and the original scope
are both present on the installed scan.
