# The Warehouse Manifest playtest

Open `/scene-review?job=manifest&seed=1` on the branch preview. Select a pickup approach, inspect the destination, then use **Variation** to try another opening. Scene Review uses the Job's saved-layout format and the regular board with a MOVE 6 character. It previews moves without writing a campaign. To commit moves and test the fee, accept **The Warehouse Manifest** from the fixer's wire in a test campaign.

For a first play, try the board before reading the table. Where did you expect the guard to see you? Could you take the manifest on arrival? On the second layout, what made you keep or change your plan?

## Opening measurements

These are the lowest walking costs from the Job's spawn to a rack-side square, with intact cover and the guard at their original post. A diagonal costs 1.5 squares. The sight columns refer only to the pickup square. The move preview reports sight at the square the character can reach **this turn**. The guard can move before a later pickup.

On variation 1, both buttons put a cyan dot on the same exposed square. You can spend one Action there to take the manifest now. Choose **Screened pickup** to see a dashed gold line continue two more squares around the rack to the labelled pickup. Those squares require another Move.

| Seed | In guard sight | Screened | What to compare                                                                       |
| ---: | -------------: | -------: | ------------------------------------------------------------------------------------- |
|    1 |              6 |        8 | MOVE 6 reaches the closest pickup this turn. Screening the pickup takes another Move. |
|    4 |              6 |        8 | Compare the return trip with seed 1 after the same opening choice.                    |
|    2 |           10.5 |       11 | With only half a square between destinations, check where the first Move ends.        |
|    5 |              9 |     12.5 | Compare exposure at the end of each Move on the longer approach.                      |
|    3 |              — |       11 | Every pickup square is screened at the start. Compare exposure on the way out.        |
|    7 |             11 |     11.5 | Compare the two approaches with seed 3 in the same floor-plan family.                 |

## Campaign evidence

- **PostgreSQL replay** exercises repeated pickup, terminal save and settlement calls, verifies one pickup receipt and Action, checks the fee, and closes the Job back to Life. See [the replay assertions](../supabase/replay/warehouse-manifest.test.sql).
- **Signed-in staging** still requires verification of `20261205010000_warehouse_manifest_pickup.sql`. In a test campaign, refresh after pickup, check custody, then compare the agreed fee and surviving character's condition through Aftermath into Life. Use separate runs for withdrawal and defeat.
