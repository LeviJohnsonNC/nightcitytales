# Tactical Freedom

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

A runner with six squares can step out two, use an Action, return two and
still have two to reach a door. They can change their mind after seeing the
result. Every stop is a separate decision and leaves a trace in the Journal.

## Publishing

[20261213010000_split_movement.sql](../supabase/migrations/20261213010000_split_movement.sql)
was applied to production on 2026-12-13 at 19:42 UTC as
`drizzle/migrations/0032_split_movement.sql`, before publishing the client. The
live `record_combat_move(jsonb)` body matches the source exactly; its caller
permissions and `public` search path are unchanged. No backfill or new
credentials are needed for movement. The old client can still save its single
stop. Refresh an open fight to pick up the new controls.

## What to expect

- The board and typed movement use the same remaining allowance. A typed
  closer or away request covers up to what is left. Each request can commit
  one stop. The player chooses the next step separately after a roll.
- The board shows the route cost and usable squares left. Cyan on the Move
  control stays available. Amber shows what the proposed stop would spend.
  A second selection or explicit confirmation commits. Escape or Cancel is free.
- **Move back** (originally **Return**) previews a trip to the previous stop if the current field can
  reach it. It checks the current position, current round, latest receipt,
  terrain and occupants. It works after refresh and after an Action. It
  does not rewind anything. Any other reachable square is still selectable.
- The engine still grants one Move and one Action. A legal second attack
  stays available after moving. **Ends turn** warns when confirming would
  leave no usable step, Action, further attack or free exit. End turn can
  give up the remainder at any time.
- Under the existing grid house rule for RED p. 168, a straight step costs one
  square and a diagonal costs one and a half. A half square can contribute
  to a diagonal. A lone half square cannot buy a step and won't hold up
  initiative. The Journal rounds distance travelled. Four diagonal steps
  travel about 11 m but always spend six squares, even across four saves.
- The turn counter holds cumulative grid cost in metre units. Each command
  carries the cost of this leg separately from its displayed distance. The
  database locks the encounter, checks version, turn, remaining allowance
  and path cost, and saves position, counters and one receipt together.
  An identical retry gets the original receipt, even after later stops.
  The engine owns terrain and route legality. NPC routing, held actions
  and direct combat from Life are outside this change.

## Local proof

Revision `59a40031` in desktop Chromium used normal board controls against
a disposable local Postgres/PostgREST campaign. The fixture opened on empty
ground. All coordinates below are metres. The developer-only fault was a
502 substituted for the successful server response to Return.

| Checkpoint                                                 | Round | Position | Usable squares | Action | Move receipts | Encounter version |
| ---------------------------------------------------------- | ----- | -------- | -------------- | ------ | ------------- | ----------------- |
| Open in two tabs                                           | 1     | (5,5)    | 6              | Ready  | 0             | 0                 |
| One step, competing tab rejected with 409, refresh         | 1     | (7,5)    | 5              | Ready  | 1             | 1                 |
| Reload, refresh, preview Return and cancel                 | 1     | (7,5)    | 5              | Spent  | 1             | 2                 |
| Confirm Return, automatic retry with identical ID, refresh | 1     | (5,5)    | 4              | Spent  | 2             | 3                 |
| Four squares with Ends turn warning, one handover, refresh | 2     | (5,13)   | 6              | Ready  | 3             | 5                 |

The saved Move rows recorded costs 2, 2 and 8 at versions 1, 3 and 4. One
Reload receipt persisted, with 8 loaded and 18 spare. The stale tab had
previewed another square before the first commit. No hosted data was used.

The [database test](../supabase/replay/combat-move.test.sql) injects a
receipt failure on the second stop and checks the entire first stop survives.
It covers both fight formats, changed and delayed commands, competing stops,
counter resets, underpriced diagonals, overspending and the next round.
The game tests also check moving between attacks, board then typed movement,
repeated paid returns and the free escape exception.

## Published playtest

Use fresh disposable fights, normal dice and Preserve log. Never disrupt
hosted requests. Record build, venue, round, actor, position, Move, Action,
attacks left, receipt count and movement POST statuses before and after each
step and refresh. A missing opportunity is pending. Stop on unintended execution.

1. Start on the player's turn with at least four squares. Preview a short
   step and cancel. Expect zero writes. Confirm one straight square, refresh,
   and check one fewer square, one receipt and Action ready.
2. Take a legal Action. Check the remaining movement and refresh. Preview
   Move back, cancel, then preview again and confirm. Expect one more receipt,
   movement charged both ways, no restored Action and no second execution
   on refresh. Try a different destination while Move back is available.
3. On another turn, take one of two legal attacks. Move and check that the
   second attack is still available when legal. Resolve it, then use the
   remaining distance. Expect one handover. If an exit offers a free choice,
   expect control to stay with the player. Try End turn with squares left.
4. In a fight with **Try something**, make a short board move and type
   “I move closer to [visible opponent] without attacking.” Check the stop
   stays within the remainder and spends no Action. Record the exact input,
   response and movement receipts. Separate interpretation from saved state.
5. Compare Scenic and Diagram. Test a diagonal, an unreachable stop, cancellation
   after switching views and touch confirmation in both orientations. Repeat a
   quick step out and back over two turns where possible. Which enemy action
   or objective made a different plan more attractive? Flag a dominant loop.
6. If possible, open a disposable fight in two tabs before moving. Preview
   different squares. Commit one and then try the stale preview only if
   the second tab has not already refreshed. Expect rejection and the same
   saved stop in both tabs on refresh.

Collect a first-time player's prediction of where their turn ends before
explaining the controls. Physical phones and whether repeated peeking
is fun in a long fight remain open.

## Published results

The desktop tester passed both disposable encounters on the published
`index-HdisngIJ.js` bundle. They verified 18 Move receipts, one stale-tab
HTTP 409 and zero unintended executions. Four intermediate Pier Nine network
statuses were missing, with all four receipts accounted for. A one-square
typed request kept the Action. Movement between attacks preserved the
second attack. The free exit remained available at zero movement and
zero attacks.

In the service alley, retreating to the same square did not keep the
opponent from catching up. At Pier Nine, a threatened interception made a
diversion worthwhile. Neither fight established a dominant loop. Longer
stationary fights, unfamiliar players, physical phones and the exact
published commit remain unverified. Touch checks used emulation.

[The Enemy Is Watching](enemy-is-watching.md) follows up with one paid,
predictable reaction. It also clarifies the cost of moving back and a
diagonal step, and separates a rejected save from a pending roll.
