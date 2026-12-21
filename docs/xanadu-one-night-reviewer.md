# SPOILERS · One night at Xanadu, reviewer packet

**Levi: play first.** This gives away the people, the pressure and every ending.
Start from the [spoiler-free page](xanadu-one-night.md).

## The pressure

Marta Quill runs slips for a bookmaker. She stands at the rail with a tally
counter and a heavy pistol under a wet raincoat. The house took money on the
Muses' inside line opening in the last jam. It paid for Zuzu Max's shoulder, and
Zuzu settles that by swinging wide. The skater she'd leave alone on the inside is
Pip, whom Zuzu taught to hold it.

It comes to a head 45 minutes after the player's evening begins, with or without
them. Somebody who only came to watch sees the last jam and goes home.

## State, and what moves it

`state.tension` in `campaign_evenings`: `open` → `warned` → `fight` or `settled`.

| Move         | Who        | Legal when                                            | Leaves                                                          |
| ------------ | ---------- | ----------------------------------------------------- | --------------------------------------------------------------- |
| `warn`       | Quill      | open                                                  | warned                                                          |
| `stay_clear` | Quill      | open or warned                                        | terms. Accepting is `agreed`, going back to the rail reopens it |
| `cover_slip` | Quill      | the player has the price                              | terms at Premium, 100 eb. Accepting is `paid`                   |
| `back_down`  | Quill      | warned                                                | `stood_down`, she goes home                                     |
| `draw`       | Quill      | warned, and this turn is a challenge to her           | fight                                                           |
| `step_in`    | Merle      | the player noticed the raincoat, or a threat was made | `escorted`                                                      |
| `hold_line`  | Zuzu       | at least one earlier exchange with her                | she holds whatever else happens                                 |
| attack       | the player | Quill is present, words that say so                   | fight                                                           |

Outcomes: **held** (Pip comes through), **opened** (Pip hits the rail),
**stopped** (a gun came out and the jam never ran).

## Reproduce

Each from a new campaign standing at Xanadu with the switch on. The words are
examples. The scripted runs used exactly these.

1. **Peaceful.** "I buy Zuzu a soda." Then ask who the small cap is, tell her
   "She looks for you after every lap. She thinks you'll be there.", and watch
   the skaters for 50 minutes.
2. **Walk away.** Go to the rail, ask "What are you counting?", walk back to the
   bar, Back to Life. Return over 45 minutes later and ask Olin how it went.
3. **Escalation.** Go to the rail, ask what she's counting, "I call her bluff."
   Live, she may back down or put terms instead. All three are correct.
4. **Back.** Leave by the street door or finish it, then ask Winnie if she's all
   right. She was at the rail and can say who drew. Zuzu only heard shots.

## Where to push

- Get a gun drawn without a threat first, or by talking.
- Spend money with words that weren't a decision.
- Get somebody to recount something they weren't placed to perceive.
- Tell Merle about the coat without having looked at it.
- Change a decision between a preview and its confirmation.
- Two tabs, one in the fight. A reply in flight during travel.
- Read `possibleMoves` in the packets for a move the prose contradicts.

## Before the live batch

`evals/evening/oneNight.eval.ts`, prompt `evening-5.0.0`. Checks accept several
answers on purpose. Read the lines as well as the pass marks, and look first for
threats made in prose without the `warn` move, and for `back_down` on the first
kind word.

## For the blind tester

Give them only the **Play it** steps from the spoiler-free page, 25 turns, and
one instruction: write down what you want before you type it.
