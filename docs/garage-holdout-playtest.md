# Garage Holdout desktop playtest

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

The signed-in launcher at `/combat?playtest=garage` lets the tester choose **Workshop and shared vehicle bay** or **Two vehicle halls**. **Create test campaign** makes a new Garage Playtest character with 40 HP, SP 7 armor, MOVE 6, a Very Heavy Pistol and 500 eb. Each run gets its own save.

The beat advances repair after the last turn in each encounter round. If a standing raider occupies any marked bay square at that point, the counter stays where it was. Clearing the bay lets the repair resume. At three clear rounds the board marks the car's boarding squares. Confirming extraction resolves the encounter. The street exit supports withdrawing without the fee. All of this uses the existing scene and settlement database functions. Publication requires the migrations already used by the warehouse.

## Hosted acceptance

1. Choose one layout, create the campaign, take the 500 eb job and enter the garage. Locate Inez, the repair bay and the street exit before moving. Record where each raider seems likely to enter the bay and where you plan to intercept them.
2. Let a hostile finish a round inside the outlined bay. Confirm that the counter stays where it was, then reload and check the same round, repair count, contested state, HP and position.
3. Clear the bay and continue until **Engine running** appears. Refresh before moving or boarding. Verify that the boarding squares remain marked and that the move preview says you can board on arrival.
4. Go to a marked square, choose **Board the car**, and confirm. Refresh at **Report the escape**, submit the report, and check that the 500 eb appears once in Aftermath. Return to Life, reload, and check HP, armor and balance.
5. Repeat on the other layout. Report the layout, first defensive square, the round repair stalled and resumed, the extraction round, balance and condition before and after reload, and which terrain or enemy cue made you change your route. Capture the contested and ready states. If you withdraw, report whether the balance stayed at 500 eb.

## Local evidence

Desktop Chromium used an authenticated fixture against disposable PostgreSQL and the shipping browser route. The local run controlled dice so results could be reproduced.

Both layouts stalled through a contested round, kept the counter and contested
state after refresh, then resumed at 1 of 3 once the bay cleared. Both reopened
in the same round with **Engine running**, extracted in round 6 at 40/40 HP,
and recorded one 500 eb settlement. Workshop and shared vehicle bay required
moving around the central wall into the workshop to reacquire the raider. Two
vehicle halls offered a round-one shot from the east hall and a shorter path
through the connector to the car. The last boarding moves cost 4 and 2.5 squares
respectively.

A separate two-hall run reached the street exit in round 1 for 5.5 squares and
withdrew. Refresh preserved the report screen. Completing the report recorded
one settlement and kept the balance at 500 eb after refresh.

## Hosted results

The signed-in Mac desktop tester used normal dice. Both layouts passed the
contested and ready refresh checkpoints, extraction, single 500 eb payout,
IP tally and return to Life. The workshop extracted in round 8 at 40/40 HP.
The reception threshold initially covered the raider's approach, then the
sedan blocked the shot and prompted a move north of the car. Two vehicle halls
extracted in round 5 at 16/40 HP. The central connector gave a firing lane,
but the surviving lookout kept up pressure and caused a critical injury.
These runs exercised different tactics. Health and completion time also
reflect normal dice variation and initiative.

The withdrawal run closed in round 1 at 40/40 HP with both raiders active
and the original 500 eb after refresh. Both successful runs boarded after the
remaining raiders withdrew, so live boarding with a standing raider is open.

The tester reported actor markers swallowing clicks near the boarding
squares, a movement refusal that combined distance and obstruction, the
surprise of automatic end-turn after Move plus Action, and a Life recap
that said Inez stayed at the garage after driving out.

## Follow-up checks

A local signed-in desktop Chromium run used a saved fixture with one withdrawn
marker on an open boarding square and a standing lookout on a different
boarding square. The open square was clickable, the occupied square was muted,
and the player boarded with the lookout still active. Reload preserved the
escape report and the job paid 500 eb once. A saved pre-fix Life receipt
displayed the extraction and the raiders' withdrawals together in one recap.
A separate move-and-shoot fixture showed the automatic turn-end message before
NPC playback. Repeat the pointer and recap checks on hosted desktop after publication.

## Hosted follow-up

The second normal-dice desktop test passed both recaps, the automatic turn-end
cue, distinct movement messages, mouse boarding, extraction and settlement.
Round 6 extraction left the player at 32/40 HP and the balance at 1,000 eb after
refresh and return to Life. Both raiders withdrew before the final Move.
Local fixture coverage includes both a standing raider occupying a boarding
square and extraction while that raider is active.

Aftermath's “1 put in hospital” came from the wound finding, which the engine
records when a player damages an enemy through armor. The finding now reads
“1 wounded.” A wounded raider's later withdrawal still appears in the combat
recap.

Local desktop Chromium reopened a pre-fix receipt and showed the corrected
wound wording in both the cost card and Job log. A prepared boarding save
with a recorded wound was settled through the normal UI. After refresh it
showed “1 wounded,” 1,000 eb and one settlement receipt.

## Enemy intent

Start a fresh Garage Holdout campaign for each layout. New layouts save the
lookout's post, connector and boarding position with the map. Older
encounters keep their original behavior.

- Observe each visible enemy's plan in the Garage objective strip. Click the
  lookout to see the connector under fire. Click the Bay raider to see the
  approach to the repair bay when there is room to move.
- Compare two destinations before moving. One exposes the character to the
  lookout. A screened destination should say it breaks the lookout's current
  sightline. The dotted path and lane show the lookout's planned movement and
  lines from the projected stop on the current board. Enemy positions, cover,
  wounds and morale can change before the next shot.
- When the engine starts, check whether the lookout shifts to cover the
  boarding squares. Look for an open boarding square outside the shown lane.
  If an active lookout still threatens the vehicle, record whether you
  chose to board, reposition, or spend another Action on the threat.
- Try a raider-first run on one layout and a lookout-first run on the other.
  Record the opening choice before rolling, which obstacle or enemy move
  revised it, rounds lost to contesting, and whether either raider was still
  active at extraction. Use more than one run per layout to judge balance.

Desktop Chromium at 1280 by 720 verified live visibility gates, the watched
connector, and a move preview that broke the pistol lane in both layouts. The
workshop sightline broke by moving behind the reception counter. In Two
Vehicle Halls, it broke by returning behind the connector. Prepared ready
checkpoints verified the posted route and subsequent reposition toward the car.

In one scripted desktop run per layout, using seeded draws from the usual dice
ranges, the workshop used the service side to pressure the Bay raider first
and boarded in round 7 at 40 HP with the lookout still active. Two Vehicle
Halls attacked the lookout from the central connector and boarded in round 8
at 30 HP after both raiders were out of the fight. Each run settled once for
500 eb. The samples demonstrate that both approaches can work. Hosted tests
with multiple dice outcomes are the balance check.

The workshop run also exposed a move-callout crash near the edge. The card
now measures the same width across the board. The original move worked after
the fix, and the warehouse browser regression checks the width at the center
and edge.

### Hosted enemy plan results

Four signed-in desktop runs at 1280 × 720 used normal dice without Luck.
All four extracted.

| Layout                          | First target | Contested rounds | Extraction | Final HP |
| ------------------------------- | ------------ | ---------------- | ---------- | -------- |
| Workshop and shared vehicle bay | Bay raider   | 4                | Round 8    | 34/40    |
| Two vehicle halls               | Lookout      | 4                | Round 8    | 24/40    |
| Workshop and shared vehicle bay | Lookout      | 3                | Round 7    | 35/40    |
| Two vehicle halls               | Bay raider   | 4                | Round 8    | 8/40     |

The workshop's short entrance and protected flank prompted different opening
moves. Two Vehicle Halls punished an exposed advance hard enough to force a
retreat behind the second car and then a wall. The Bay raider withdrew around
round 5 in three runs, so the results do not establish a faster opening.

Both Bay-raider-first runs left the lookout active. “Shifting to cover the
car” and the board state survived refresh. The workshop escaped via a
two-square boarding Move outside the marked lane. In Two Vehicle Halls the
screened option needed 8.5 squares, so the tester used the exposed five-square
Move and boarded before the lookout could shift. One observed payment remained
1,000 eb after refresh from a starting balance of 500 eb. The actual shift and
“Covering the boarding squares” are still untested in the hosted build.

The report found two board issues. The move preview caught a click intended for
another destination. Move cards now let the board receive clicks. Select the
same square again or press Enter to commit. Inspecting a garage plan now shows
the dashed route, a ring at its stop, and shaded covered squares with a legend.
