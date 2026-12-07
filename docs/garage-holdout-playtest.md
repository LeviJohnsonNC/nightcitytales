# Garage Holdout desktop playtest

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
