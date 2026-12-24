# The new fight

The owner, 24 December 2026: combat "just feels clunky and not fun yet". The aim is 10 out of 10,
like XCOM ("tense turn-based tactics collide with painful long-term trade-offs") and Syndicate
("the corporate-dystopia vibe, and the brutal attacks"), and the rules may change to get there.

After playing the first version: "overall a massive step up in the right direction", "this was the
first combat I actually wanted to play again". The second pass answers the rest of what was said:
stiff people, blood, the grenade, cover that disagreed with the eye, unclear targets, plain tooltips.

So this is a new fight beside the old one, not a repair of it. It is one page, `/test-fight`: a
club, three enemies, no account, no campaign, no model call and nothing saved. **Every other fight
in the game still runs on the old rules.** Nothing moves into the game until the owner says this
one is fun.

## How it plays

- **Two actions a turn:** move, shoot, overwatch, hunker, reload, grenade. Swapping guns is free.
  Nobody shoots before the player has had a turn. Dropping somebody gives one action back.
- **Cover is half or full, and going round it beats it.** Somebody with nothing in the way takes a
  critical from an 8. Cover breaks.
- **Cover agrees with the eye.** Tall things stop a shot, and somebody beside one leans past it by a
  head (`sight.lean`) and no more. Something off the corner is half cover when the shot really
  crosses it. Whatever can be hidden behind is solid: nobody stands in a planter.
- **Pointing at an enemy says what a click will do:** the chance and damage, or what is in the way.
- **Every hit that lands hurts.** Armor takes its number off, never more than half.
- **What they mean to do is on the board,** and changes as you point at a square. The rusher wants
  to be next to you, the gunner pins you, the flanker goes round.
- **The chance is shown before the shot,** the die as it fires, and the sum only under "Why 60%?".
- **Sandevistan:** two more actions, once a fight. A hurt enemy beside you can be finished.
- "A bad night" adds a warning at round 3 and two more through the back at round 5.

Desktop: point and click, or keys (1 to 6, arrows, Enter, Backspace, F, X), and hold Space to hurry.
Phone: tap a square or a person, then the button.

## Where it lives

| What                 | Where                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| Numbers              | `src/data/rules/skirmish.json`, `houseRule: true`. None comes from the book.                      |
| Rules, dice, enemies | `src/engine/skirmish/`: `act(state, action, rng)` gives the new state and what happened, in order |
| The room             | `clubFloor.ts`, drawn as a map in text                                                            |
| Telling it           | `src/features/skirmish/stage/`: `director.ts` plays the events, `troupe.ts` has the people        |
| The screen           | `src/features/skirmish/`                                                                          |
| Sounds               | [fight-sounds.md](fight-sounds.md)                                                                |
| People               | `src/features/skirmish/figures/`, see below                                                       |

The board, the lighting and the clothes are the game's own. A scene that gives the board a `stage`
moves its own people and camera.

## The people move

Everywhere else people are drawings, 25 poses each. Here they are figures with 20 bones, posed every
frame, so nothing they do is one of a few pictures.

- **The same sculptor makes them.** `bun tools/art/people/bakeMesh.ts` cuts an outfit, a head or a
  weapon into a `.fig` file (`public/images/people/figures`, 1.5 MB for everybody). A new one is a row
  in `figureParts.ts`.
- **`body.ts` is one person:** where each hand and foot wants to be (`moves.ts`, `gait.ts`), pulled
  there by springs, so they carry weight and overshoot. Feet stay where they were put.
- **`ragdoll.ts` takes over when they die.** They fall as they were hit, over what is there.
- **`studio.ts` draws them all** on a picture of its own with WebGL 2, shadows included, and the board
  stands them up in the room, so sorting and lighting are still the board's.

Blood and fire are `stage/effects.ts`, furniture in pieces is `shatter.ts`, and the blur and tilt of
the picture are `lens.ts`. None of it decides anything: the engine has already said who was hit and
who is dead.

## Rules to keep

- **The engine decides everything before a frame is drawn.** The director only tells it, and a test
  plays whole fights through the director and holds the picture to the engine's state.
- **The number shown is the number rolled.** `shotOdds` is the only place a chance is made.
- **`plans` is what they then do.** If an enemy's thinking changes, it changes there.
- **Actions are a closed list** (`SkirmishAction`). That is on purpose: later a typed idea is read
  into these, and the engine still decides what happens.

## Checked

- Balance, by playing it with simple scripted players (80, 80 and 60 fights): a careful one wins
  89%, one who mostly runs and shoots 34%, and the careful one 60% of "A bad night".
- Pace, in the fight's own clock: about 1.4 seconds a shot, and 7 to 10 for all three of theirs.
- Desktop and phone by eye, an accessibility scan, and a whole fight by keyboard in a browser.
- Every shot anybody can take in the room: none goes through a tall thing or a wall.

NOT checked: whether the second pass is fun, and how smooth it is on a real graphics card or phone.

## Next

The owner plays it, and we stay here until it is fun. Then: more toys (bursts, Role and chrome
moves, more enemies); into the game in place of every fight; places that fight back; bosses, bigger
jobs and a crew. Typed ideas the fight reacts to are wanted, after the first cut.
