# Would you go back?

A pilot at The Swap, Toggle’s Temple and Steve’s Shed. Will someone who came for ammunition spot something worth trying, use it and come back to browse?

## Five minutes at the counter

Run `bun run dev` and open these paths. The public review uses a sample character, the shipping Counter and actual weekly stock. It never spends campaign money or saves a purchase. The screenshots below come from separate isolated Life campaigns.

| Where to start         | What to try                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `/shop-review?shop=k3` | Tap Rabbit’s winding key or **Try it free**. Press `/` or open search and ask “Fifty eddies. What if a gunner pins my friend?”             |
| `/shop-review?shop=d3` | Try **Brace it**. Search for an assault rifle, choose **Try on range** and compare it with your pistol at 6 and 30 metres. Switch cover.   |
| `/shop-review?shop=h3` | Try **See at home** under Borrowed Sun. Turn off the light and pull back to see what the room looks like. Look for the 20eb cab light too. |
| All three              | Add `&day=16` to go past restock. Each of the three weekly specials sits out this week. Add `&known=0` to visit as a stranger.             |

## The Swap

At K3, try **Talk to Marrow**. Explore an alternative, ask him to watch for stock
and look around the shop. Start typing, check **Orders** and come back to your draft.
Try **Ask Marrow about this** from an item review. Quick questions are free.
In Life, sending your own words takes one turn. The static preview uses a sample reply.
Try **What would you recommend?** to switch between escape tools, compatible ammunition
and something for home. Open the **Mug**, **Bench lamp** and **Parts tray** details.
Compare the mug on the bench with the **For home** shelf. In Life its receipt should
send you to a box at home, where you can unpack it and set it on a surface.

Watch Rabbit run, then replay and step through the shots with reduced motion enabled.
Open **Haggle**, preview a pitch and edit it. Previewing leaves your daily attempt
available until you roll. Check the odds, dice and final terms at phone width.

Compare **Bookmark** with **Review purchase → Hold for me**. A bookmark
stays in this browser for this campaign. A deposit reserves one item at the agreed
price until the day on the ticket. The preview shows the terms and leaves the sample
campaign untouched.

Open `/shop-review?shop=k3&pickup=rabbit&day=12` for Zero’s return visit. Compare the
name and number on Rabbit’s key with the paper ticket. Check the balance, time, and
cancellation terms. Try **Keep browsing** and reopen the parcel from **Orders → Review hold**.
In Life, the character’s name and the original receipt supply the handwriting.
The short number is for display only. Checkout still checks the full hold.

In Life, check the receipt after a purchase and open **View inventory**. Return to
**Orders** to check the seller’s recent receipts. A repeat refill gets a smaller
confirmation so you can keep browsing. The static preview stamps its slips **Sample**.

Try a refill from the counter. Compare the weapon shown with the combat loadout,
change the pack count and check the total. Open **Sell** and back out of an offer.
Repeat at phone width and check that the purchase button leaves the last stock
row reachable.

## Bring It Home

Open `/shop-review?shop=h3` at Steve’s Shed. Compare **Available now**, **Rare stock**
and **Collection**. The collection shows what you own and what is off the floor.
The back room stays concealed until the seller opens it. At The Swap, use **For home**.
Look for Signal Glass on a week with a local find, and check that you cannot order
it from the catalogue at home.

Pick **See at home** and compare the current room with and without the piece.
Check the fit, turn the view and try daylight. In Life, finish the purchase, unpack
the delivery and inspect the piece. Its seller, purchase day and price should still
be there after packing it or moving house.

## From a counter to a fight and back home

| ![A 100eb portable bus shelter in Toggle’s Temple](last-stop.webp) | ![The purchased shelter gives half cover after reloading](cover.webp) | ![A survivor can be recovered or left behind](recover.webp) |
| ------------------------------------------------------------------ | --------------------------------------------------------------------- | ----------------------------------------------------------- |
| Toggle’s Temple                                                    | Totentanz                                                             | After the win                                               |

**Last Stop** costs one action. Both sides can use the cover. This character talked a hurt guard down and kept the panel. Steve’s Shed charges 50eb for the work. A destroyed panel, defeat or flight yields no part.

| ![A clean panel from Totentanz on day 9](conversion.webp) | ![The finished table in the studio on reload](unpacked.webp) |
| --------------------------------------------------------- | ------------------------------------------------------------ |
| A quote for this exact panel                              | At home with 950eb of the original 1,100eb                   |

This run left the paint intact. Only actual damage leaves scars. [Tests](../../src/engine/__tests__/counterFinds.test.ts) also check a damaged table, packing and moving house.

## The Swap in the original pilot

| ![Marrow offers Rabbit for 50eb](the-swap.webp) | ![Other choices on this shelf](ask-marrow.webp) | ![Rabbit runs into Marrow’s coffee](rabbit.webp) |
| ----------------------------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| First screen                                    | Ask Marrow                                      | Free demonstration                               |

**Rabbit** clears a pin on you or one visible companion. Spend one action and the crawler. Compare [pinned](pinned.webp) with [after release](released.webp). The camera moves while the character stays on the same square.

## Steve’s Shed

![The 100eb Borrowed Sun on the desktop counter](the-shed.webp)

See [the light in the studio after reload](morning.webp) or [the robot dog stepping off its dock](dog.webp). The cab light switches from VACANT to HIRED for a cat or visitor on the sofa. You can flip it yourself. Steve asks about the dog if you bought it. If a keeper dies, someone else minds the shop.

## The errand

Compare [the firing lane](range.webp) with [the held rifle](pickup.webp). A 500eb rifle with a 100eb deposit should refuse 399eb, collect exactly 400eb with 400 or 425 in hand and leave 0 or 25. The player can cancel a refill with Escape and stay at the counter.

## What changed on the shelves

Run `bun tools/shops/stock.ts`. The comparison used `shopping-review-0` through `shopping-review-99`, eight weeks starting day 1, no purchases or supply shocks. Across 32 sellers, the ordered ordinary rows matched main at `487101d5` in all 25,600 observations.

| Weekly special | Appearances / eligible weeks | Campaigns seeing one by week eight | First sightings in weeks 3–8 |
| -------------- | ---------------------------: | ---------------------------------: | ---------------------------: |
| Rabbit         |                    203 / 619 |                                 96 |                           39 |
| Last Stop      |                    224 / 600 |                                 95 |                           37 |
| Borrowed Sun   |                    203 / 619 |                                 97 |                           45 |

All three shops had no weekly special in 334 of the 800 campaign weeks. The 20eb light and Rabbit added 196 first sightings at 50eb or less. Steve’s ordinary rotation produced zero first sightings after week two. The study assumes a visit every week. It cannot tell us how often a person will choose to shop.

## Verification and limits

### The Swap on `25fab552`

The [Swap cases](../../e2e/swap.spec.ts) cover the free demo, deposit, matching
handwriting, collection after a lost reply, local bookmarks, refill quantities,
a quiet week and a stranger’s access. The [shopping journeys](../../e2e/shopping.spec.ts)
also check the trip from a stock tip, the replacement keeper and an armor purchase
at another shop. All 12 of those checks passed across desktop and phone-sized
Chromium with the Life fixture. Typecheck, touched lint, formatting, the production
build and 368 focused tests passed.

### Saved combat in `7945e56e`

The two Rabbit checks now pass on desktop and phone-sized Chromium. Each buys
Rabbit at The Swap, takes that inventory into Totentanz, and releases Rabbit
while pinned. The player stays on the same tile, loses the pin and spends one
action. Reloading restores the same encounter with Rabbit spent and Items
disabled. Talking the guard down leaves zero in inventory and returns to Life.

The turn banner can appear before WebGL has drawn the room. Both shopping
fights wait for **Items** on entry and reload. They use Performance graphics
and reduced motion, with EGL on headless Linux. Only these two journeys
use the new Playwright settings. Use
`bun run test:browser e2e/shopping.spec.ts --workers=1 -g 'carry the purchase'`
to exercise Rabbit and the Last Stop panel.

### Earlier three-shop review

- [Playwright journeys](../../e2e/shopping.spec.ts) start inside Life. A local adapter takes the place of sign-in, hosted saves and GM calls. The fight starts from a staged encounter with the bought inventory. The game resolves the turns, targets, outcome, delivery and apartment placement. The screenshots are browser captures, including phone-sized touch views.
- Run `bun run test:browser e2e/shopping.spec.ts --workers=1` with Chromium installed. Across the review, 15 cases passed on desktop and phone-sized Chromium. A separate phone-sized WebKit run covered 14. The last reduced-motion Escape regression ran in Chromium only. [Art and prompts](../shopping-art.json) cover the two paintings of gear and three portraits. The room models supply their own thumbnails.
- The built `/shop-review` served all three offers and their quiet weeks at 390×844 and 1366×768 in local Chromium. These 12 views used the compiled handler in Node and local assets, with network requests blocked. The first item’s action row ended within 473px on the phone layout and 403px on desktop. Closing each demo restored keyboard focus. The production build used APFS copies for unchanged media to fit the local disk. All 5,059 public files matched byte for byte.
- [Database checks](../../supabase/replay/README.md) use a disposable PostgreSQL database. The shop test covers seven write failures, stale input, retries and access. Separate local sessions raced checkouts, and eight purchase or hold plans captured in the browser were replayed twice each against PostgreSQL. No hosted campaign, paid GM or physical phone was used.
- Apply [the pending migration](../../supabase/migrations/APPLIED.md) before publishing the client. Check a signed-in test campaign, a physical phone and audio before release. The muted local fight requested a missing development music asset.

## The decision before adding sellers

Give five fresh players matched saves on the old and new builds. Alternate which build comes first. Start at the counter and ask them to repeat their last ammunition purchase. Then allow free play across a restock without naming any finds or suggesting a return. Record the time to the receipt, what they bought, what they actually used, any voluntary return and what drew them back.

Aim for **four of five** to refill unaided within 15 seconds and **three of five** to both use a find and return unprompted to browse. Exclude pickups and errands. Observe both apartment and combat use across the group. Stop on a price error, duplicate cost, lost item or unexpected armor swap. Revise and retest before expanding if either target slips.
