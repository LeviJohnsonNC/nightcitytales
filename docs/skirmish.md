# The new fight

The owner, 24 December 2026: combat "just feels clunky and not fun yet". The aim is 10 out of 10,
like XCOM ("tense turn-based tactics collide with painful long-term trade-offs") and Syndicate
("the corporate-dystopia vibe, and the brutal attacks"), and the rules may change to get there.

So this is a new fight beside the old one, not a repair of it. It is one page, `/test-fight`: a
club, three enemies, no account, no campaign, no model call and nothing saved. **Every other fight
in the game still runs on the old rules.** Nothing moves into the game until the owner says this
one is fun.

## How it plays

- **Two actions a turn:** move, shoot, overwatch, hunker, reload, grenade. Swapping guns is free.
  Nobody shoots before the player has had a turn. Dropping somebody gives one action back.
- **Cover is half or full, and going round it beats it.** Somebody with nothing in the way takes a
  critical from an 8. Cover breaks.
- **Every hit that lands hurts.** Armor takes its number off, never more than half.
- **What they mean to do is on the board,** and changes as you point at a square. The rusher wants
  to be next to you, the gunner pins you, the flanker goes round.
- **The chance is shown before the shot,** the die as it fires, and the sum only under "Why 60%?".
- **Sandevistan:** two more actions, once a fight. A hurt enemy beside you can be finished.
- "A bad night" adds a warning at round 2 and two more through the back at round 4.

Desktop: point and click, or keys (1 to 6, arrows, Enter, Backspace, F, X), and hold Space to hurry.
Phone: tap a square or a person, then the button.

## Where it lives

| What                 | Where                                                                                                            |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Numbers              | `src/data/rules/skirmish.json`, `houseRule: true`. None comes from the book.                                     |
| Rules, dice, enemies | `src/engine/skirmish/`: `act(state, action, rng)` gives the new state and what happened, in order                |
| The room             | `clubFloor.ts`, drawn as a map in text                                                                           |
| Telling it           | `src/features/skirmish/stage/`: `director.ts` plays the events, with `camera.ts`, `effects.ts` and `planning.ts` |
| The screen           | `src/features/skirmish/`                                                                                         |
| Sounds               | [fight-sounds.md](fight-sounds.md)                                                                               |
| People               | the usual parts, with a second sheet of poses for fights (`FIGHT_POSE_NAMES`)                                    |

The board, the lighting and the people are the game's own. `CourtyardLayer` takes an optional
`cast`, and a scene that gives the board a `stage` moves its own people and camera.

Rules to keep:

- **The engine decides everything before a frame is drawn.** The director only tells it, and a test
  plays whole fights through the director and holds the picture to the engine's state.
- **The number shown is the number rolled.** `shotOdds` is the only place a chance is made.
- **`plans` is what they then do.** If an enemy's thinking changes, it changes there.
- **Actions are a closed list** (`SkirmishAction`). That is on purpose: later a typed idea is read
  into these, and the engine still decides what happens.

## Checked

- Balance, by playing it with simple scripted players (80, 400 and 60 fights): a careful one wins
  85%, one who mostly runs and shoots 27%, and the careful one 40% of "A bad night".
- Pace, in the fight's own clock: about 1.4 seconds a shot, and 7 to 10 for all three of theirs.
- Desktop and phone by eye, an accessibility scan, and a whole fight by keyboard in a browser.

NOT checked: whether it is fun, how it sounds (nobody has heard it), and how smooth it is on a real
graphics card.

## Next

The owner plays it, and we stay here until it is fun. Then: more toys (bursts, Role and chrome
moves, more enemies); into the game in place of every fight; places that fight back; bosses, bigger
jobs and a crew. Typed ideas the fight reacts to are wanted, after the first cut.
