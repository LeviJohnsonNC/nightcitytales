# A City Worth Shopping In

## Selling at The Swap and Dragon’s Tooth Pawn

Allow about 10 minutes for the visual pass and 25–35 minutes for the live pass.
Start with desktop and repeat the primary sale and one cancel on a physical phone.
Use a throwaway campaign for the live pass.

### Setup

- Run `bun install --frozen-lockfile` and `bun run dev` from the repository root if running locally. Use the URL Vite prints.
- Open `/shop-review?shop=k3` for The Swap and `/shop-review?shop=e7` for Dragon’s Tooth Pawn. These are account-free previews with a sample 1,840 eb wallet.
- For a signed-in test, use a build with `20270103010000_shop_sale.sql` applied to its test database. That migration adds the sale transaction. The signed-in test needs a campaign in Life with a weapon, armor, miscellaneous gear, ammo, and ideally one unusual find such as a Hush Wrap. The sample preview already contains a loadout and a find.
- In Life, travel to **The Swap** or **Dragon’s Tooth Pawn** by name on the city map, open **Browse the counter**, and select **Sell**. Record the starting day, clock, wallet balance, item count, and equipped status.

### 1. Compare the counters with Zero

| Check               | The Swap                                                         | Dragon’s Tooth Pawn                                               |
| ------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------- |
| First impression    | **On the workbench**, in amber. Everyday gear and unusual finds. | **Across the glass**, in jade. Weapons, armor, and unusual finds. |
| Sample Hush Wrap    | 30 eb                                                            | 25 eb                                                             |
| Sample Heavy Pistol | Outside this buyer’s offers                                      | 60 eb, with an equipped warning                                   |
| Sample Kevlar       | Outside this buyer’s offers                                      | 25 eb, with an equipped warning                                   |
| Sample Medscanner   | 500 eb                                                           | Outside this buyer’s offers                                       |

1. At The Swap, open the Hush Wrap offer. Look for what you receive, what remains in your bag, the resulting wallet, and the item's past use.
2. Select **Keep it**, then open the offer again and press Escape on desktop. The same sale button should be available and the wallet should still be 1,840 eb. On phone, try the close control as well.
3. Confirm the sample sale. Expect a **Sample sale receipt** showing 30 eb and a sample wallet of 1,870 eb. Refresh. Zero still has the Hush Wrap and 1,840 eb.
4. At Dragon’s Tooth Pawn, open the **Heavy Pistol** appraisal. The warning should appear before **Confirm sale** and tell you it comes out of your loadout. Check that the item history remains readable. The sample wallet after this sale is 1,900 eb.
5. At phone width, check each modal can scroll, that its last action stays reachable, and that a long item name wraps without pushing the offer off the screen.

### 2. Sell a real find at The Swap

1. Carry a find, such as a Hush Wrap. If you need to acquire one, look under **Browse → Finds** at the street sellers. Weekly stock varies. The Swap offers 60% of the find’s current catalog value. A 50 eb Hush Wrap pays 30 eb.
2. Open its sale offer, note the details, and cancel. Verify your wallet, inventory, and clock match the values before opening it.
3. Open the same offer and confirm once. The receipt should show the exact cash added and the wallet after the sale. You should lose one unit, gain exactly the quote, and spend no additional Life time on the sale.
4. Close the receipt with **Keep shopping**, open **Orders**, and find one sale for this item. Refresh and reopen Orders. The sale should still be there once.
5. Go to **Browse → Finds** at The Swap. Look for the exact find marked **Previously sold**. Ordinary gear does not produce this same listing. If a weekly stock entry and your sold find have the same identity, expect one available card.
6. Buy that find back through the ordinary purchase review if you want to test the full return path. Check the buyback price before paying. You should gain one item and lose the purchase cost once. The **Previously sold** offer should clear. Purchase visit time and paid holds follow their existing rules.

### 3. Test the pawn appraisal in Life

1. Bring a spare weapon or equipped piece of armor you can afford to lose. For a clean benchmark, use a Heavy Pistol or Kevlar. You can take both to The Swap first to compare buyer eligibility, then travel to Dragon’s Tooth Pawn.
2. Review the offer for your equipped item. Check that the warning identifies the loadout consequence and **Keep it** leaves the item equipped.
3. Confirm one sale. Check the quoted cash, the receipt, and the item count. If the final unit was equipped, it should leave your loadout. Other inventory should stay as it was.
4. Go to **Sell → Recent sales** at the pawn counter. Check the item, seller, and amount after refreshing and re-entering the counter.
5. Open **Buy** and inspect an item. Check you can still cancel a purchase review normally. Then check a shop that is neither pilot counter, such as Toggle’s Temple, and confirm its existing sale prices still apply.

### 4. Try stale and interrupted sales

Use a test campaign only. Keep the confirmation panel open when following the first two scenarios.

| Scenario            | Steps                                                                                                                                                            | Expected                                                                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rapid confirm       | Activate **Confirm sale** twice quickly for an item with one unit.                                                                                               | One sale receipt, one payout, one item removed.                                                                                                    |
| Stale offer         | On the same test campaign in another tab, sell the same last unit or change the wallet. Return to the first tab and accept the old terms.                        | The stale offer is refused. Review the refreshed inventory and wallet. No second sale entry.                                                       |
| Connection lost     | On desktop, set the browser network to offline after opening a sale review. Confirm, wait for **Check and retry same sale**, then reconnect. Choose that action. | The original request is checked and retried at most once. A changed offer requires review. A saved sale shows its receipt instead of paying again. |
| Reload before retry | After the unconfirmed sale appears, reconnect and reload in the same tab. Reopen the counter before taking another Life action.                                  | An existing receipt appears without a second sale. If the sale never committed, use **Check and retry same sale** for the original offer.          |
| Sale of a stack     | If you have two or more of the same stackable gear, sell one unit.                                                                                               | The quote and receipt cover one unit. The stack drops by one and the remaining equipment state is preserved.                                       |

For any discrepancy, record the merchant, item, day/time, starting wallet and
quantity, displayed offer, resulting wallet and quantity, and whether a reload
or retry was involved. A lost item, duplicate payout, accepted stale quote, or
wrong receipt is a release blocker. For UX feedback, note the first step where
you hesitated, whether you spotted the equipped warning, and whether each
merchant gave you a reason to choose them.

### Automated checks

```sh
bun run test:browser e2e/shop-sale.spec.ts --workers=1
```

The browser tests use a disposable local campaign fixture. The SQL case
`supabase/replay/shop-sale.test.sql` runs from `supabase/replay/replay.sh` on an
empty disposable PostgreSQL database. It checks ownership, stale quotes,
rollback if any write fails, and receipt reuse after travel.
