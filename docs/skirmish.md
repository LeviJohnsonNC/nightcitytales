# The new fight

The owner, 24 December 2026: combat "just feels clunky and not fun yet". The aim is 10 out of 10,
like XCOM ("tense turn-based tactics collide with painful long-term trade-offs") and Syndicate
("the corporate-dystopia vibe, and the brutal attacks"), and the rules may change to get there.

After the first version: "the first combat I actually wanted to play again". After the second:
"love it!", go on to more toys and more enemies, gorier ("all the way, no settings to tone it down
needed"), grittier, and with injuries that last. This is the first half of that: **the player's
side**. Six new enemies and two more places are the second.

So this is a new fight beside the old one, not a repair of it. It is one page, `/test-fight`: a
club, no account, no campaign, no model call and nothing saved. **Every other fight in the game
still runs on the old rules.** Nothing moves into the game until the owner says this one is fun.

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
- A hurt or staggered enemy beside you can be finished, with no roll.
- "One team" is four of them. "A bad night" is three, a warning at round 3 and two more at round 5.

Desktop: point and click, or keys (1 to 7, arrows, W and S for where to aim, Enter, Backspace, F, X),
and hold Space to hurry. Phone: tap a square once to see and again to go; tap a person, then the button.

## Who you are

Ten people, one for each Role. Each has two guns, one piece of chrome and one thing only their Role
can do. The button bar is the same for everybody; the last two buttons are theirs.

| Role      | Guns                        | Chrome              | Their own move                                             |
| --------- | --------------------------- | ------------------- | ---------------------------------------------------------- |
| Solo      | assault rifle, heavy pistol | Sandevistan         | a shot at everybody in view, as one action                 |
| Netrunner | SMG, heavy pistol           | Reflex co-processor | jam a gun, blind them, or turn one on their own side       |
| Tech      | shotgun, SMG                | Hydraulic arm       | a turret                                                   |
| Medtech   | heavy pistol, shotgun       | Reflex co-processor | patch yourself up, or overdose somebody beside you         |
| Rockerboy | shotgun, heavy pistol       | Wolvers             | a wall of noise that shoves them out from behind things    |
| Media     | heavy pistol, SMG           | Jump boosters       | a drone with a light: nobody has cover from you            |
| Lawman    | assault rifle, shotgun      | Sandevistan         | two officers through the street door                       |
| Exec      | heavy pistol, SMG           | Wolvers             | pay somebody you have not hurt to go home: your whole turn |
| Fixer     | heavy pistol, assault rifle | Jump boosters       | a launcher hidden across the room, one shot                |
| Nomad     | sniper rifle, shotgun       | Hydraulic arm       | the car, through the wall and along a row                  |

- **Where to aim** depends on the gun: the body, the head (twice the damage, a much longer shot), an
  arm (they drop what they hold), a leg (they are lame). An automatic can fire a burst of three, or
  pin somebody down. The arm, the head and the leg are the book's Aimed Shot at half its price.
- **What is wrong with somebody is written under them:** Jammed, No gun, Blind, Deaf, One arm, Lame,
  and Yours for one who has been turned.
- **One injury a fight, at most.** A critical worth a quarter of your Hit Points that leaves you
  standing ruins an arm, a leg or an eye, after the book's Critical Injuries. It costs you for the rest
  of the fight and is on the report. Here it goes no further; in the game it is meant to last until a
  ripperdoc sees to it.

## Where it lives

| What                 | Where                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| Numbers              | `src/data/rules/skirmish.json`, `houseRule: true`. None comes from the book.                      |
| Rules, dice, enemies | `src/engine/skirmish/`: `act(state, action, rng)` gives the new state and what happened, in order |
| Chrome, Role moves   | `kit.ts`: what stops one (`chromeRefusal`, `roleRefusal`) and what it does                        |
| The room             | `clubFloor.ts`, drawn as a map in text                                                            |
| Telling it           | `src/features/skirmish/stage/`: `director.ts` plays the events, `troupe.ts` has the people        |
| Telling those        | `stage/special.ts`                                                                                |
| Who they are         | `skirmishCast.ts` (looks), `skirmishGear.ts` (words and buttons)                                  |
| The screen           | `src/features/skirmish/`                                                                          |
| Sounds               | [fight-sounds.md](fight-sounds.md)                                                                |
| People               | `src/features/skirmish/figures/`, see below                                                       |

The board, the lighting and the clothes are the game's own. A scene that gives the board a `stage`
moves its own people and camera.

## The people move

Everywhere else people are drawings, 25 poses each. Here they are figures with 20 bones, posed every
frame, so nothing they do is one of a few pictures.

- **The same sculptor makes them.** `bun tools/art/people/bakeMesh.ts` cuts an outfit, a head or a
  weapon into a `.fig` file (`public/images/people/figures`; a fight loads only what the people in it wear). A new one is a row
  in `figureParts.ts`.
- **`body.ts` is one person:** where each hand and foot wants to be (`moves.ts`, `gait.ts`), pulled
  there by springs, so they carry weight and overshoot. Feet stay where they were put.
- **`ragdoll.ts` takes over when they die.** They fall as they were hit, over what is there.
- **Limbs come off.** `stage/torn.ts` says what, from what hit them and where it was aimed, and
  `gore.ts` cuts the figure there, caps both ends and throws the piece. It is a picture only: the
  engine has already said that they are down.
- **The turret, the car and the drone** are figures too (`thing.ts`).
- **The ten faces** on the page are pictures of the same figures:
  `node tools/scenes/skirmish-faces.mjs` takes them again after a look changes.
- **`studio.ts` draws them all** on a picture of its own with WebGL 2, shadows included, and the board
  stands them up in the room, so sorting and lighting are still the board's.

Blood and fire are `stage/effects.ts`, furniture in pieces is `shatter.ts`, and the blur and tilt of
the picture are `lens.ts`. `grime.ts` paints the floor's cracks, spills and litter once, when the room
opens. None of it decides anything: the engine has already said who was hit and
who is dead.

## Rules to keep

- **The engine decides everything before a frame is drawn.** The director only tells it, and a test
  plays whole fights through the director and holds the picture to the engine's state.
- **The number shown is the number rolled.** `shotOdds` is the only place a chance is made.
- **`plans` is what they then do.** If an enemy's thinking changes, it changes there.
- **Actions are a closed list** (`SkirmishAction`). That is on purpose: later a typed idea is read
  into these, and the engine still decides what happens.

- **A piece of kit is offered only where it would work.** The buttons ask `refusal`, the same
  question `act` asks, and say its answer when they cannot be pressed.
- **How far somebody can get is `reach.ts`,** a quicker way to the answer the old board's
  `reachableTiles` gives. A test holds the two together. Every plan is made again whenever the pointer
  moves, so this has to stay quick.

## Checked

- Balance, by playing it with simple scripted players, 16 to 130 fights for each: a careful one wins
  "A bad night" 64% (Netrunner) to 95% (Lawman) of the time, and one who mostly runs and shoots wins
  "One team" 20% (Tech) to 71% (Solo). An injury comes in about one bad night in four.
- Every aimed shot, piece of chrome and Role move by test, and whole fights by all ten doing anything
  at all, through the engine and through the director.
- Desktop and phone by eye, an accessibility scan, and a whole fight by keyboard in a browser.
- Every shot anybody can take in the room: none goes through a tall thing or a wall.

NOT checked: whether this pass is fun, how smooth it is on a real graphics card or phone, and how the
new sounds sound.

Chrome's own software graphics (SwiftShader) leaves bites out of large pictures while the camera is
tilted. It is not the game: Mesa draws the same frames whole. Take pictures with Mesa
(`--use-angle=gl` under `xvfb-run`).

## Next

The second half: a sniper, a shield, a heavy, a netrunner, a drone and a medic, each beaten a different
way, and two more fights, in an office tower and a container yard. Then into the game in place of
every fight; places that fight back; bosses, bigger jobs and a crew. Typed ideas the fight reacts to are
wanted, after the first cut.
