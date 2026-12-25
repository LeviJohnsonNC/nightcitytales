# Home

The owner, 25 December 2026: a "sims" style home base, "for their apartment or wherever they live",
that starts "pretty bare" and that the player "can wander around... and add things to it, paint it".
It is there to "give them more of a reason to earn eddies", and should be "maximally fun and
addictive". Asked which part of The Sims they love most: decorating. No hunger or tiredness bars.

Four steps, each on the owner's word:

1. **The test home.** One container at `/test-home`, play money, no account. Played and liked.
2. **Into the game**, in four parts, each its own pull request:
   1. The container: real money, saved, the player's own character, real nights, a Game Master who
      knows what is in it. Built ([below](#in-the-game)).
   2. Every other home, moving, buying one outright at the book's price, and a different first home
      for different choices at creation. Furniture moves with you; paint stays behind.
   3. Furniture worth hunting for, only in the city's shops. Ordinary things are always one tap away.
   4. Trophies from what really happened, things for a Role, and a gun locker.
3. A home that lives: some Humanity back at home up to a limit, one preparation before a job
   (never stacking), furniture that helps, a pet, visitors who react.
4. Break-ins, fought in the player's own room. Things may be destroyed, but only after the player
   has made an enemy and had a warning, and trophies always survive.

Each waits until the owner has played the one before.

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
- `HomeView`, `HomeCatalog` and `HomeCard` are the room on a page; words are in `homeWords.ts`.
  `HomeScreen` is the test page, `life/AtHome.tsx` the game. Each hands the view its own buttons.
- `sound/homeSound.ts` is mostly made on the spot. A boombox plays the game's own radio playlist.

## In the game

Anybody who lives in a cargo container, which is everybody but an Exec at the start, has a room. A home
with no plan drawn yet has the old Home sheet (`planFor` in `goods.ts` says which plan a home has).

- **Getting in:** Home on the character panel, which travels there first if they are out, or "Your
  place" under the scene. It takes the whole screen, with the story's text box under it. Going
  somewhere, or a fight, puts them back in the scene.
- **Money and saving:** the room is one campaign flag (`home_room`), so no migration. It holds the
  room, a `rev` that a second device is caught by, and the `bill`: what the purse was and should be.
  The flag is written before the purse, and `settleHomeBill` finishes a payment that was cut off the next
  time Life loads (`engine/homeRoom/kept.ts`, `campaign/homeRoom.ts`). `homeKeeper.ts` saves a second or
  so after the last change, tries again when the connection drops, and says "Saving…" until it is safe.
- **The record** gets one line a visit (`home_furnished`: what was bought and what it came to).
- **A night** (`sleepAtHome`) is eight hours, or until 7 for somebody early to bed. Healing, bills and
  the morning go through the doors a night in the story does. The window follows the clock.
- **The Game Master** gets one short line of what is in the room, only while they are in it
  (`roomInWords`, capped by `PACKET_BUDGET.homeThings`). No prompt changed.
- **The scene** at home shows a picture of the room as they last left it, kept in that browser
  (`homePicture.ts`). Until they have been in, it shows the building.

**A new thing to buy** is a row in the data, a shape in `models/` under its id, and, for a new use, a
pose in `acts.ts` and lines in `homeWords.ts`. `home.test.ts` fails if one is missing, if a shape is
bigger than the row says, or if a color has no name.

**The test page** remembers its room in that browser only (`test-home`), so a reload is not
the end of it. "Start over" is under the face at the top.

## Not checked

- How smooth it is on many machines. The owner has played it on a phone; the rest was Chromium with
  software graphics.
- The sounds have not been judged by ear.
- What the real Game Master makes of the room. It was played with a scripted one.
- Somebody who moves out of a container before part 2 cannot see their room until they are back in one.
  Nothing in it is lost.
