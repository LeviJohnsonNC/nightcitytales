# The Warehouse Manifest playtest

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

For a campaign playtest, sign in and open `/combat?playtest=warehouse`. Select **Create test campaign** to open a fresh **The Warehouse Manifest** offer for **500 eb**. Each run creates a separate **Warehouse Playtest** character and campaign. Select **Take the job** and **Enter warehouse** in the normal game. Use the resulting `/play/…` URL to resume that run. The launcher uses the same acceptance, encounter and settlement paths as an offer from the fixer's wire. After **Take manifest**, check **Manifest in hand** and **Action spent** on the current round. Refresh before choosing **End turn** or spending an unused Move.

For route inspection, open `/scene-review?job=manifest&seed=1`. Select a pickup approach, inspect the destination, then use **Variation** to try another opening. Scene Review uses the Job's saved-layout format and the regular board with a MOVE 6 character. It previews moves without writing a campaign.

For a first play, try the board before reading the table. Where did you expect the guard to see you? Could you take the manifest on arrival? On the second layout, what made you keep or change your plan?

## Ordinary fixer offer and return visit

1. Sign in and start a disposable campaign in Life. Use the normal dice and ask the fixer for work. Accept **The Warehouse Manifest** when it comes up through the wire. Record the accepted fee and your balance. If another offer comes up, continue through the normal offer cycle. Use the ordinary campaign screen for this check.
2. Read **The receiving floor** briefing and choose **Enter warehouse**. With Preserve log enabled, record the status of `stage_adventure_scene` and `start_adventure_scene_encounter`. Check that the board shows the depot guard, manifest rack and loading exit. Record the floor plan. On **Cross aisle stockrooms**, also check the shutter and control beside the rack.
3. Move to the rack and **Take manifest**. Refresh and confirm the pawn positions, round, **Manifest in hand**, spent Action and one pickup receipt. On the shutter layout, try the Basic Tech check from beside the control on a fresh Action if you can. Refresh and record the saved roll and whether the passage opened. The western lane is available if the roll fails.
4. At the loading exit, choose **Extract**, then **Confirm extraction**. Choose **Deliver the manifest** once. Refresh in Aftermath and confirm there is one delivery payment at the agreed fee. Tally IP, then choose **Back to the street**.
5. In Life, check **Warehouse Manifest aftermath**. Travel from North Heywood to another district and verify the recap disappears. Return to North Heywood and refresh. Confirm the same recap has returned, the guard encounter has stayed closed, and there is still one settlement and the same balance. Record the campaign link and mark any skipped step separately.

This route uses the existing [guarded adventure-scene entry migration](adventure-composition.md#deployment).

### Pickup receipt deployment and retest

The signed-in ordinary Job on the published build accepted Ilsa's 500 eb offer.
Both guarded entry requests returned HTTP 200. In **Receiving and rack hall**,
round 1 preserved the player at `(13,5)`, the guard at `(13,9)`, the manifest and
the spent Action after refresh. The Journal and saved event response had zero
pickup receipts. Extraction in round 4 paid once, raising the balance to 1,000 eb.
The recap disappeared in Heywood Docks and returned in North Heywood after
refresh. The shutter check did not apply to this floor plan.
[Published campaign](https://nightcitytales.lovable.app/play/35584ccf-9241-438e-8378-b5d6adf1fb7d)

Production received `20261205010000_warehouse_manifest_pickup.sql` at 16:10 CST
on December 11. The `warehouse_manifest_pickup` trigger on
`public.encounter_combatants` writes `manifest_taken` in the same versioned save
as custody and the Action when the character first picks up the manifest.
[Production migration](../drizzle/migrations/0026_warehouse_manifest_pickup.sql)

The signed-in desktop Chrome retest passed in **Cross aisle stockrooms**.
**Take manifest** sent `save_encounter_state` once and returned HTTP 204.
The player stayed at `(9,9)` in round 2. The manifest, spent Action and one
Journal line reading “You took the warehouse manifest.” survived refresh.
The one saved `manifest_taken` row recorded encounter
`dcee504f-858b-44b1-9f1d-ad9953c7d85e` and round 2. Refresh sent zero additional
pickup saves. The run stopped before moving, ending the turn or extracting.
[Hosted retest campaign](https://nightcitytales.lovable.app/play/ff7772d8-da00-44b9-a4a8-8fbc0e340926)

Retest with a fresh Warehouse Job. The `/combat?playtest=warehouse` launcher can
provide a fresh offer for this focused check. Enter the warehouse, move to the
rack, click **Take manifest** once and refresh before any other action. Verify
**Manifest in hand**, **Action spent**, the same round, and exactly one Journal
line reading “You took the warehouse manifest.” If inspecting saved events,
verify exactly one `manifest_taken` row with the same encounter ID and round.

## Opening measurements

These are the lowest walking costs from the Job's spawn to a rack-side square, with intact cover and the guard at their original post. A diagonal costs 1.5 squares. The sight columns refer only to the pickup square. The move preview reports sight at the square the character can reach **this turn**. The guard can move before a later pickup.

On seed 1, **Closest pickup** takes 6 squares and is exposed on arrival. **Pickup out of sight** takes 8 squares and says **First stop exposed**. Both routes stop at the same exposed square this Move, where you can spend an Action to take the manifest. The dashed gold line leads two more squares around the rack to the out-of-sight pickup. The preview evaluates the guard's current position. Check the route again after the guard moves.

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
- **Signed-in Lovable on #412.** The desktop run entered the warehouse, collected the manifest in round 2, received one 500 eb payment, tallied 20 IP, and reloaded in Life with 1,000 eb and 36/40 HP. Aftermath showed **Light** and Life showed **Wounded**. Pickup saved custody, then immediately advanced initiative because the Move was spent. The tester also reported that **Screened pickup** initially sounded like the first stop would be protected.
- **Signed-in Lovable after #413.** In a fresh desktop campaign, the tester took the manifest in round 2 after spending their Move. Refresh preserved the rack-side position, 40/40 HP, custody and spent Action. The guard moved toward the loading door and fired once after **End turn**. Control returned in round 3 with Move and Action ready.

## Desktop route comparison

The updated board opens with the guard, rack and loading exit in frame. The pickup buttons report sight at the first stopping square. When the guard spots the manifest, enemy playback explains why the guard shifts to the exit. The objective strip reads the saved sighting, so the reason remains available after refresh.

A controlled replay through the campaign handlers used identical starting gear and dice across the three runs.

| Seed and route         | Pickup  | Extraction | Tactical consequence                                                                                                                                                      |
| ---------------------- | ------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1, closest pickup      | Round 1 | Round 4    | The guard spotted the carrier and moved toward the exit. The first escape stop broke sight, then the guard covered the loading aisle.                                     |
| 1, pickup out of sight | Round 2 | Round 5    | The player spent the second Move rounding the rack. The guard stayed on the rack and never spotted the carrier.                                                           |
| 3, closest pickup      | Round 2 | Round 4    | All pickup squares started screened. The guard moved during the longer approach and could see the pickup by round 2. Both tested escape stops were in sight of the guard. |

Each run earned the 500 eb fee. The two seed 1 routes trade one round for a different guard response. Seed 3 rewards reconsidering the next stopping square after the guard moves. The layouts supported those choices with the existing terrain. Signed-in Chromium runs against disposable local PostgreSQL and PostgREST confirmed the same pickup and extraction rounds, one 500 eb payment per delivery, and the saved sighting after reload. An uncoached desktop comparison is the remaining check on whether a player notices the distinction without the table.

## Loading shutter

The hosted desktop test after #414 found the rack, guard and exit on both layouts. The guard switched to the exit after seeing the carrier on the cross-aisle layout, and the cue survived refresh. The tester kept the direct route and adjusted their risk assessment. On seed 1 the longer route now says **Pickup available** when its exposed first stop is beside the rack and an Action remains.

The cross-aisle Warehouse Manifest layouts, seeds 3 and 7, have a jammed shutter across three squares of the loading aisle. The western lane is two squares wide so a guard on one square leaves a route past it. The control is beside the rack and works within 2 m. Inspect **Shutter control** on the map or type **open the shutter** in **Try something…** to see the shared preview. The attempt costs one Action. A Basic Tech success opens the passage for both combatants. After a failure the western lane is available. The board and roll log show the saved receipt. With the guard at the loading lane in the tested seed 3 campaign, the shortest path from the rack was 14.5 squares closed and 11 open. The test character previewed a 60% chance at Basic Tech DV 13.

With the same MOVE 6 character and guard dice, the campaign handlers delivered in round 5 via the western lane and in round 4 with a successful shutter check. Failing the check spent the Action and left the western lane available for a round 5 extraction. Signed-in Chromium runs against disposable PostgreSQL and PostgREST verified the typed and map entry points, the saved roll and Action after refresh, and the 500 eb delivery along both lanes.

The test launcher gives new Warehouse Playtest characters Basic Tech 3. Enter a campaign that shows **Cross aisle stockrooms**. After pickup and End turn, inspect the control from beside the rack, confirm the check, and refresh before moving. Verify the roll, spent Action, and opening state. Then preview the exit and compare the expected distance and exposure with the preview from before the check. The replay migration must be applied before publishing the new build.

The hosted desktop failure run after #415 showed the same 60% Basic Tech DV 13 preview from the map and typed command. A 12 left the shutter closed and spent the Action. Refresh preserved the result in round 3, with Move ready and the manifest in hand. The western lane led to round 5 extraction. Balance was 500 eb before the job and 1,000 eb after payment and refresh. A successful opening still needs a hosted check.

The failure run also found two 5.5-square Move previews that showed different rounded metre distances. Diagonal steps cost 1.5 squares in the Move allowance. The Move button, destination preview and tactical readout now present that allowance and cost in squares.
