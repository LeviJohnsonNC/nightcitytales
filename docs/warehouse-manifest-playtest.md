# The Warehouse Manifest playtest

For a campaign playtest, sign in and open `/combat?playtest=warehouse`. Select **Create test campaign** to open a fresh **The Warehouse Manifest** offer for **500 eb**. Each run creates a separate **Warehouse Playtest** character and campaign. Select **Take the job** and **Enter warehouse** in the normal game. Use the resulting `/play/…` URL to resume that run. The launcher uses the same acceptance, encounter and settlement paths as an offer from the fixer's wire. After **Take manifest**, check **Manifest in hand** and **Action spent** on the current round. Refresh before choosing **End turn** or spending an unused Move.

For route inspection, open `/scene-review?job=manifest&seed=1`. Select a pickup approach, inspect the destination, then use **Variation** to try another opening. Scene Review uses the Job's saved-layout format and the regular board with a MOVE 6 character. It previews moves without writing a campaign.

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

On the merged #410 code, a local comparison used MOVE 6, 40 HP, SP 7, the authored depot guard, and the same dice sequence for each run. The player did not shoot. The shipping move, pickup, end-turn, guard and exit handlers ran against in-memory saves. Pickup survived serializing and reading back the encounter.

| Variation and choice        | Pickup  | Exit    | What the guard did                                                                                        |
| --------------------------- | ------- | ------- | --------------------------------------------------------------------------------------------------------- |
| 1, take it now              | Round 1 | Round 4 | Saw the carrier and moved toward the loading door.                                                        |
| 1, continue around the rack | Round 2 | Round 5 | Stayed near the rack and fired into cover. The guard never saw the character carrying the manifest.       |
| 3, closest pickup           | Round 2 | Round 4 | Moved while the player approached. The pickup became exposed, and the player reached the exit with 36 HP. |

In the second run on #410 the screened shortcut disappeared at the end of the first Move. The player could still select the destination square manually. The route fix keeps the shortcut available while the character stands at an exposed pickup and another valid square is screened. The same run reached extraction using the shortcut.

The fee calculation returned 500 eb for each delivery and zero for empty-handed withdrawal. A separate test started the second turn mortally wounded and verified the defeated outcome and zero delivery fee after a surviving Death Save. Those cases cover game behavior with a controlled save. Hosted login, database settlement and an uncoached player's experience require their own evidence.

- **PostgreSQL replay** exercises repeated pickup, terminal save and settlement calls, verifies one pickup receipt and Action, checks the fee, and closes the Job back to Life. See [the replay assertions](../supabase/replay/warehouse-manifest.test.sql).
- **Signed-in Lovable on #412.** The desktop run entered the warehouse, collected the manifest in round 2, received one 500 eb payment, tallied 20 IP, and reloaded in Life with 1,000 eb and 36/40 HP. Aftermath showed **Light** and Life showed **Wounded**. Pickup saved custody, then immediately advanced initiative because the Move was spent. The next hosted check should refresh immediately after pickup on a turn that also used its Move. The preview showed that the first stop on the screened route was still exposed.
