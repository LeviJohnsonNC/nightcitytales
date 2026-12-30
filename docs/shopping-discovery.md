# Shopping, strange gear, and discovery

The agreed design and its milestones. Levi's brief was the fantasy:

> Discover something strange → understand what it does → imagine a use → try
> something clever → it becomes part of your story.

This file records the first four passes and the three-shop pilot. `PRODUCT.md` sets
the direction and `AGENTS.md` defines the architecture. The Counter presents rules
owned by the game engine.

## The central decision: a tool is a permission, not a bonus

Night City Tales resolves the world through checks, oracles, clocks, closed
observations, truths and the combat board. There is no NPC hearing, no sound
propagation and no interactive scenery outside combat, so an item that "makes a
noise where you leave it" cannot be honest by simulating physics. It is honest
when it changes what the ENGINE resolves. Each strange item carries one (rarely
two) capabilities from a closed list, and each capability maps to a lever the
engine already owns:

| Capability | What the engine guarantees                                | Lever                      |
| ---------- | --------------------------------------------------------- | -------------------------- |
| Remote     | An approach may be made from elsewhere; no `seen` for it  | observations, clocks       |
| Watch      | Left at a place, it truthfully answers "did anyone come?" | oracles, place state       |
| Pass       | A route or approach becomes legal that otherwise is not   | legality, place approaches |
| Shield     | Deploys a section of cover with HP on the combat board    | cover, prop placement      |
| Quiet      | A `loud` act is not recorded as loud                      | observations               |
| Quick      | An activity takes less in-world time                      | clock                      |
| Reveal     | Opens one truth's approach                                | truths, Deduction          |

Limits come from a closed list too: charges, range, must be recovered,
conspicuous, unreliable (an oracle). Whether the clever plan works is still a
check or an oracle, so failure is the world answering, never the game ignoring
the player. The narrator is told the contract and may not exceed it.

## Three reasons to come back

The [three-shop pilot](shopping-pilot/REVIEW.md) shares its Counter with other Life
sellers. The player can follow one private tip, check visible stock for free, repeat the
last compatible ammunition purchase or ask the keeper about the object in front of them.
A tip shows the journey in minutes, the price and the restock day. The ordinary trip
confirmation and the arrival check still apply. A tip never sets anything aside.
Keep the existing Fixer phone order, Reach, Trading, Human Perception, Sell and Reload.

- Toggle’s Temple, The Swap and Steve’s Shed each get an independent one-in-three chance
  on an eligible game week. A successful draw sits the next week out. The campaign, seller
  and week fix the result. Closing and reopening, adding an interest and arriving late
  cannot roll it again. All three can be quiet. Missed finds can come back.
- A player might see a folding bus shelter, a wind-up decoy or a salvaged sunroof.
  Everyday stock, four rotating furniture slots, previous finds and back rooms keep their
  own rules. The 20eb cab light stays at the Shed until bought. Pieces at home count even
  in a box. Only the workshop conversion requires a particular recovered panel.
- The stock check matches names and categories, a price ceiling and a small set of needs
  such as helping a pinned friend. It is a free, local lookup. Talking to the GM remains
  optional. Neither the preview nor an interest can write a purchase. The seller gets
  one short greeting and optional scenes. Keep a dead keeper out of them.
- `engine/shopQuote.ts` prices purchases, deposits and pickup. `campaign/shopping.ts`
  rereads the shelf before payment. A paid hold fixes the agreed price and ammo form,
  with the deposit taken off once. Cancellation or expiry forfeits the deposit. A visit charges
  its time on the first purchase at each seller. Swapping worn armor is an explicit choice.
- `apply_shop_deal` compares the campaign under lock and writes the whole confirmed
  purchase or deposit, including a delivered box if needed. The request ID is the
  receipt ID. After a lost response, the current tab remembers it through reload when
  session storage is available. Only the player can resubmit a missing payment.
  Sell, Reload and bargaining keep their own existing paths.
- A win can turn a surviving [Last Stop panel](skirmish.md#two-things-to-look-for-while-shopping)
  into a [piece of home](home.md#furniture-from-the-city). The mark follows the table.
  The receipt uses the encounter and panel IDs, so packing or selling can never
  redeem it again.

## Milestones

**1. Honest shelves.** _Shipped in this pass._ Stock is derived
(`engine/shopStock.ts`): seed + seller + stock week, minus this week's purchases
from the ledger. Pressing Buy again can no longer reroll the stock die. Four
layers (staples, the shop's line, the week's unusual roll, a back room opened by
the place's `welcome` flag), “Back in stock”, "What's unusual?" and a
restock countdown. Each atlas shop has a `signature` and `backRoom` in
`place-shops.json`.

**2. Strange gear.** _Shipped: quiet, remote and quick finds (`engine/gadgets.ts`), one of each a week at shops that sell them, the kit bonuses on the roll, and each find's contract in the packet. No migration was needed after all: a find's item id is its whole identity. Watch, Pass and Reveal still need their effects. Last Stop now supplies the cover described under Shield._ Originally planned as: Item instances (a `data` jsonb on `campaign_inventory`: the
same per-row modification concept the Tech's Upgrade Expertise is blocked on),
the capability vocabulary as a house-rule data file, authored base objects ×
capability × limit with deterministic hashed names, finds in shop stock, each
capability wired to its lever, the item's contract in the narrator packet
(through `packetBudget.ts`), and the printed gear bonuses (Medscanner,
Techscanner, Agent…) applied to checks with their names in the odds chip.

**3. The city stocks the shops.** _Shipped: `engine/shopSupply.ts` (salvage flags and settled jobs lean nearby shops' and fences' finds and lend them provenance in the id; hot finds a ladder step cheaper and `seen` against the faction on purchase), selling at half price, sold finds back on the shelf for two weeks._ Originally planned as: Place flags (`raided`, `burned`…), settled jobs
and their factions weight what turns up where; provenance is a key into what the
ledger recorded, never prose. Selling at pawn and street shops; a unique item
sold stays on that shelf for a few weeks. Hot goods carry an observation risk.

**4. Merchants know you.** _Shipped: interests and word of mouth, one hold with a deposit, range trials, item records (`engine/merchantTies.ts`). Repair and restoration terms remain open._ Originally planned as: Up to two "keep an eye out for" needs from the
capability list; one hold citywide with a deposit and an expiry clock, shown in
Within reach; a find held for you ("saw this and thought of you"), told in
Aftermath or Life, never as a ping; trial at a range; repair and restoration
terms; an item's record ("Day 41, Dock 13: kept you alive") computed from the
checks it was part of. Shield cover in combat if it fits.

## Deliberately not built

A free-form combination engine (later, one shape: Watch output → Remote effect),
model-written provenance, an AI image per item, auctions, cyberware
demonstrations as scenes, the detachable Anchorhand (needs body-part state),
shopkeepers as cast members, stacked limited-time offers.
