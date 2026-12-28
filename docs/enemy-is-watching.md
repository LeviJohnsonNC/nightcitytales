# The Enemy Is Watching

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

The Night lookout has given up a turn to watch the shop bench. You can
make the crossing, but step four gives them a 70% chance to hit you.
**Stop short** previews step three. You still have your Action. What
would you do with it?

![A five-square route crosses the lookout's watch on step four at Redline Motors](enemy-is-watching/garage.jpg)

[Portrait](enemy-is-watching/portrait.jpg) · [Landscape](enemy-is-watching/landscape.jpg) · [Hold dialog](enemy-is-watching/hold.jpg)

These are local Chromium captures of the shipping controls. The garage
uses a fixed Last Call position for comparison. The dialog comes from a
disposable campaign. The chance depends on the actor and the crossing.

## What the choice buys

- **Hold** opens a preview. Pick a standing opponent who acts after you
  and choose **First clear step** or **Closes in**. The latter waits for a
  clear step closer to you than where that opponent began moving. A target
  can start out of sight. They must enter a qualifying square to trigger.
- Confirming spends the whole Action immediately. Keep any unspent Move.
  The reaction uses your final position and the chosen attack, even if
  you change the displayed selection. A stationary opponent, a withdrawal
  without a qualifying step or the end of the round can waste the Action.
- **Enemy watches** have a cost too. A Night lookout, a Dispatch Office
  guard or a warehouse manifest defender can spend their turn watching a
  public objective. Their decision uses current positions and available
  movement. They cannot see your planned path. Existing radio calls,
  interceptions and responses to an active Dispatch plan take priority.
  Other enemies can still approach, act or leave.
- Stripes show which squares can trigger the reaction. The first one you
  enter counts even on a route that ends in cover. Switching views is free.
  **Stop short** appears if the planned route has a safe first stretch.
  It only changes the preview. Confirm the shorter Move separately.
  A safe route here avoids this one watch. Other actors still take turns.
- A successful Last Call false lead or a successful distraction that reaches
  the watching Dispatch guard can spoil the watch. Another guard's reaction
  cannot clear it for them. A failed distraction leaves the threat in place.

## RED scope

Hold Action follows the same-round initiative window in Cyberpunk RED,
pp. 168–169. The [house adaptation](../src/data/rules/held-actions.json)
supports **one automatic standard attack**, including melee and Brawling.
No reserved movement, second attack, Luck prompt, arbitrary trigger or
reaction chain. A watcher gets one attempt, hit or miss. A defender can
declare once per encounter, at most one defender per round. The zone is
frozen at declaration and clipped to current clear lines. A later opening
cannot add an unannounced square.

The engine checks terrain, range, melee defense, wounds, armor and Role
effects at the crossing. The board prices the first crossing with the
same DV and attack odds. A legal Move finishes, with a new Mortal wound
checked at the mover's next turn start. The presentation splits movement
around the saved attack. Playback speed, skip and reload never resolve dice.
Typed movement uses the same route check when it commits. The interactive
preview and **Stop short** live on the board.

## Deployment and recovery

[20261213020000_held_actions.sql](../supabase/migrations/20261213020000_held_actions.sql)
was applied unchanged to Lovable Cloud on 2026-12-13 at 23:34 UTC as Drizzle 0033,
after split movement. Both live function bodies and execution permissions were verified;
110 focused tests passed. Hosted gameplay and fresh-database replay were not rerun.
Publish this client next. Refresh the
API schema cache if needed. No new table, data backfill or model setting.
Use the current client in every tab during the test.

| Boundary               | Commit and retry                                                                                                                                                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Player confirms Hold   | `record_combat_hold` saves the turn, the declaration and one `combat_held` receipt. A matching command recovers the receipt. Conflicting versions, altered commands, earlier targets and spent Actions are refused.                                                                                           |
| Opponent triggers it   | `resolve_held_attack` locks the reserved inventory row if needed and calls the existing resolution or Backup transaction. The roll, any ammo, consequences and spent hold share the exchange. A changed magazine rejects the save. A fresh handover can expire that hold without modifying the changed count. |
| Player crosses a watch | `record_combat_move` commits the complete path, movement price, spent watch, damage, vitals and enemy `attack` receipt in one scene save. A manual retry reuses the original command's randomness and submission time.                                                                                        |
| Nothing triggers       | The opportunity expires at round end. No attack receipt or ammo cost. A hold is an Action and earns no attack credit by itself.                                                                                                                                                                               |

The reservation and the later exchange are separate decisions. The usual
exchange recap is appended after the tactical save. The database guards
ownership, versions and costs. The client engine still resolves rules and
dice. Existing encounters load without any new fields.

## Local proof

On `4c2a53e6`, normal controls in signed-in local Chromium, disposable
PostgreSQL 16 and PostgREST. Only these local runs dropped HTTP responses.

| Run    | Observed                                                                                                                                                                                                                                                                                                                                   |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Player | Dropped the successful reservation and release responses. The two retries each sent identical payloads. First refresh showed Closes in and 5 loaded. The opponent advanced. The single reaction rolled 16 vs DV15. Second refresh showed round 2, 4 loaded, one reservation and one reaction.                                              |
| Enemy  | A seeded watch threatened step three. Stop short previewed two squares. Confirmed, reloaded and refreshed with Action spent. Crossing then triggered on step one. Dropped the successful Move response. The retry left two Moves and one enemy reaction. Moving back spent the last two squares, with no second reaction and one handover. |

[SQL checks](../supabase/replay/combat-move.test.sql) include rejecting the
last Move receipt after an enemy hit, rejecting a held attack receipt after
damage and ammo, changed inventory, same-ID retries and competing writes.
[Feature tests](../src/features/play/__tests__/heldAction.test.ts) include
a real lookout turn, an unreachable area, blocked sight, selective
distraction, different trigger choices, expiry and board/typed retries.
The [browser fixture](../e2e/combat-presentation.spec.ts) exercises both
views, touch, cancellation and initiative filtering.

## Published playtest

Use signed-in Chrome, normal dice, zero Luck and fresh disposable campaigns
only. Keep Network open with Preserve log. Record the build, campaign links,
venue, initiative, round, player location, movement, Action, relevant ammo,
HP, armor, receipt counts and POST statuses. Redact credentials. Do not
force dice, edit saves, replay requests or disrupt hosted traffic. Stop on
unintended execution. Use at most six fresh starts. Mark opportunities
that never arose **pending**.

1. **Choose a fight by initiative.** Start with [Last Call](https://nightcitytales.lovable.app/combat?playtest=last-call)
   at Redline Motors. Create a test campaign, accept the listed fee and
   enter. An opponent after you allows a player hold. A lookout before you
   may declare a watch when an objective comes within reach. These are
   independent checks. If no opponent acts later, open Hold and record
   the explanation. It should spend nothing.
2. **Hold and refresh.** With a later opponent, loaded attack and both
   budgets ready, open Hold, change the trigger and cancel. Expect no
   writes. Reopen, choose a likely mover, confirm First clear step once.
   Record `record_combat_hold`, one reservation, Action spent, unchanged
   Move and ammo, and the target. Refresh before ending. If you move now,
   the declaration should remain and the new square should govern.
3. **Watch the reply.** End turn. Note the first clear qualifying step.
   On a trigger expect `resolve_held_attack`, one player attack, at most
   one round spent and no extra player Action. Check the Journal die, HP,
   armor and counts again after refresh. If they stayed put or remained
   screened, check expiry with no ammo spent. Try Closes in or Brawling on
   another eligible turn. A moving opponent can still stay out of reach.
4. **Read the opposition.** For an earlier lookout, approach the station
   across turns if needed. Also try [the warehouse](https://nightcitytales.lovable.app/combat?playtest=warehouse)
   or [Quiet Inquiry](https://nightcitytales.lovable.app/combat?playtest=inquiry).
   A watch is conditional. When you see stripes, name the watcher and
   predict the first risky step. Compare Scenic and Diagram, including
   portrait and landscape if possible. Preview a detour and cancel.
   Stop short should only preview. After confirming a safe prefix and
   refreshing, the watch should remain. Check the remaining budget.
5. **Cross once.** Confirm a route through a stripe. Compare the predicted
   step and DV with playback and the receipt, including a miss. Expect one
   `record_combat_move`, one Move, one enemy reaction, unchanged player
   Action and no player ammo spent. Refresh. If movement remains, move back
   across the same area this round. No second reaction. Distinguish an
   ordinary later NPC attack from a reaction.
6. **Outsmart someone.** At another watch, try a false lead at the relay
   or distract the watching office guard. Verify who was affected and
   whether the warning changes consistently after refresh. Finish a rescue
   or delivery if practical. Check one payment and accurate credit for
   actions you personally took.
7. **Report the experience.** Record what you expected before confirming,
   what made you change plans and whether waiting felt worth the Action.
   Separate observed passes, failures, unavailable opportunities, real
   devices and emulation. An unfamiliar human's first prediction matters
   more than a tester who has already read the rules.

## Published results

The initial production run found a missing reservation RPC. Both enemy watches changed the plan. The tester stopped short, then accepted the predicted 30% risk in the warehouse. In Dispatch, a false page broke the watch and drew both guards to Reception. Three Jobs settled once. After Drizzle 0033 the retest saved five reservations, triggered three (including Brawling) and expired two. A player interrupted the enforcer before Val reached the pickup. The tester rated combat 8.4/10, up from 7.4. Untriggered enemy watch expiry, independent players and physical devices remain open.

### Release check

Run [verify-combat-deployment.sql](../supabase/replay/verify-combat-deployment.sql) against the release database before publishing. CI runs the same read-only check on a clean replay. This verifies signatures, invoker mode and grants. Check the actual API cache by reserving and triggering a Hold in a signed-in disposable fight. Expect one 200 per command and the same receipts after refresh.

### Make Every Reaction Count

- Test both orders of Move and Take manifest. Spending the last resource hands over once unless a free exit remains.
- Watch the amber square during the cut. Confirm the Journal names a spent watch. In Last Call check for a stopped interception only when the reacting attack actually removes the interceptor. An open route is a forecast.
- In Dispatch ask one guard to sign a parking notice, or address a lottery announcement to Ganger 2 alone. A private conversation is offered explicitly in place of a broad page. Check the audience, then confirm only if intended. A guard outside that audience keeps their watch. Check the larger Stop short control on a landscape phone.
