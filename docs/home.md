# Home

The owner, 25 December 2026: a "sims" style home base, "for their apartment or wherever they live",
that starts "pretty bare" and that the player "can wander around... and add things to it, paint it".
It is there to "give them more of a reason to earn eddies", and should be "maximally fun and
addictive". Asked which part of The Sims they love most: decorating. No hunger or tiredness bars.

Four steps, each on the owner's word:

1. **The test home.** One container at `/test-home`, play money, no account. Built.
2. Into the game: real money, saved with the campaign, moving house, furniture shops, trophies,
   things for a Role, and a Game Master who knows what the place looks like.
3. A home that lives: some Humanity back at home up to a limit, one preparation before a job
   (never stacking), furniture that helps, a pet, visitors who react.
4. Break-ins, fought in the player's own room. Things may be destroyed, but only after the player
   has made an enemy and had a warning, and trophies always survive.

We go on from the first only if the owner wants to keep playing.

## What is there

- A cargo container with a mattress, a crate, a bulb, a sink and somebody else's trash. 71 things to
  buy, 21 finishes for walls and floors, by the wall, the strip or the square. "+ a job's pay" is
  900eb, and there is always more.
- **Living in it:** click the floor to walk, a thing to use it, trash to pick it up. Left alone they
  find something to do. Sleeping turns night to day.
- **Decorating:** pick something, see it in the room in its real light, click to buy. Drag what is
  there; R turns; colors change for nothing. What stands on a table moves with it. Selling pays half.
  Undo gives the whole price back.
- **A next thing to want:** a rank from "A metal box" up, read off the room, and the kinds of thing it
  has none of, each a link to the shelf that sells it.
- Keys: B decorate, Q and E look round, plus and minus, Ctrl+Z, Esc, Delete. Phone: drag to place,
  pinch to look closer.

## How it is made

- `src/engine/homeRoom/` is every rule and every eurobuck, over `src/data/rules/home-goods.json`
  (`houseRule: true`, prices on the book's price steps). `room.ts` says what fits where, `change.ts`
  is everything that can be done (a new room, or a reason it can't be), `walk.ts` finds the way to
  something, `worth.ts` is the rank. A room is plain data: `readHome` takes a saved one back and
  leaves out anything it doesn't know.
- `src/features/home/stage/` draws it. `painter.ts` is its own renderer: a still picture of the
  room that gets better for a second or so (soft shadows from every lamp), with what moves drawn over
  it, so looking about costs little. `models/` is every piece of furniture, in code. The person is the
  same figure the new fight uses, with poses in `acts.ts`. Here they walk
  (`figures/stroll.ts`, whenever `body.strolls` is set) and never use the fight's run (`gait.ts`).
  `stage.ts` is what the player is doing.
- `HomeScreen`, `HomeCatalog` and `HomeCard` are the page; words are in `homeWords.ts`.
- `sound/homeSound.ts` is mostly made on the spot. A boombox plays the game's own radio playlist.

**A new thing to buy** is a row in the data, a shape in `models/` under its id, and, for a new use, a
pose in `acts.ts` and lines in `homeWords.ts`. `home.test.ts` fails if one is missing, if a shape is
bigger than the row says, or if a color has no name.

**Kept in the browser.** The room is remembered in that browser only (`test-home`), so a reload is not
the end of it. "Start over" is under the face at the top.

## Not checked

- How smooth it is on many machines. The owner has played it on a phone; the rest was Chromium with
  software graphics.
- The sounds have not been judged by ear.
- Furniture effects, money and saving in the game: that is step 2 on.
