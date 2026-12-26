# What a place looks like when a fight breaks out there

The owner, fighting at Air on 22 December 2026: "it correctly gave me the location,
however, I was in a fancy bar called 'Air' and the graphics didn't match." Every bar,
club and restaurant was drawn in one purple nightclub finish, whatever its description said.

Each of the 157 named places with rooms now has its own walls, floors, furniture, lamps and
light: the 44 bars, clubs and restaurants first, then 107 more (see "Everywhere else indoors"), then
the last six, which are warehouses, a garage and two places that had the wrong kind of room.
Air and Bear's are finished in full: the masks hang over Air's bar, and the bear is over the
back bar at Bear's. [Fighting across Night City](city-combat.md) shows how those rooms and
153 others use their dossier paintings, textured surfaces and reflected light. Totentanz
and Continental Brands Offices retain their bespoke finishes.

## See them

`/scene-review?at=g2` draws one place as a fight there is drawn, or pick it under "Named
place". It needs no account and writes nothing. Add `&actors=1` for people and
`&damage=destroyed` for the wreckage.

## How it works

- `src/data/atlas/place-looks.json` (`houseRule: true`) has one row a place. `why` says what
  was read from its dossier and painting. Colours are what the surface is painted, before
  the room's light.
- `courtyard/placeLook.ts` holds the closed lists of finishes, and `lookFor(arena, origin)`,
  the one question the board asks. The answer comes from where the fight is
  (`origin.source.manifest.scene.locationKey`), only for a place's own inside.
- `roomWalls`, `roomFloors`, `roomLamps`, `roomFurniture` and `roomSignatures` paint it. They
  are called from the ordinary painters, which take the look as an optional last argument.
- Nothing is saved. A fight already in progress gets its place's look too.

## Rules

- **It is a picture and nothing else.** No wall, prop, door, route, cover, HP, sight line or
  roll changes, and no saved map is rewritten.
- **No look means no change.** Generated offices, clubs, warehouses, garages, streets and alleys
  were compared with main pixel by pixel, twice: none differed.
- **A finish is a name on a list, with a painter.** A new one needs both.
- **Judge a look against the place's painting** (`public/images/places`) and its dossier.
- **Keep people readable.** `placeLook.test.ts` bounds how dark a room and how pale a floor
  may be. A pale floor turns its own lamps down (`lampStrength`).
- **Neon is a shape, never letters.** A sign nobody can read is worse than none.
- **Wreckage keeps the colours of what it was.**
- **A signature hangs over cover that already exists**, higher than anything on it, and goes
  when that cover is destroyed. It adds no cover of its own.
- The bear is cut from its own painting by `tools/art/place-signatures.mjs` (`--check` in the
  same file), then aged, sewn up and hung on a shield between two posts by `roomSignatures.ts`.
  Without the picture a plain bear is drawn. A bear painted for this angle would be better:
  its prompt is in [`art-style.md`](art-style.md), "The bear at Bear's".
- A lamp is hung where nobody has to look past it at a tall shelf (`clearOfTall`).
- Sofas are `sofaArt.ts`: padded parts sorted back to front, in the place's own seat colour.

## Everywhere else indoors

The owner, 22 December 2026: "I'd like most locations to be this quality, both our named ones
and then the more generic ones."

- **Nineteen more kinds of building** (`engine/publicRoomPlans.ts`): police station, fire hall,
  hospital, capsule hotel, lecture hall, crematorium, lab, studio, gallery, bank, courthouse,
  boutique, counter shop, lobby, spa, back-room clinic, villa, kennels, ambulance depot. Each
  place says which it is in `place-layouts.json`. Kinds many places share have two or three plans.
- **Twenty-six more things to stand in them** (`battlefield-props.json`), all real cover: beds,
  cookers, lockers, servers, vending machines, a fire engine, a furnace. `indoorPropArt.ts`
  draws each whole and wrecked, in the place's own colours.
- **Every front faces the room.** The camera sees two sides of a thing, so a fridge on the near
  wall was a blank box. The plan moves it to a wall where its front shows.
- **A row in the data file also says** what is on the shelves (`goods`: guns, books, food, plants),
  what is on the plinths (`exhibit`), the bedding (`linen`), a second lamp colour for work rooms
  (`workLight`), and what hangs on the walls (`decor`, painted by `wallHangings.ts`).
- **What glows lights the floor by it:** a furnace, a screen, a vending machine, a hot tub.
- **Cell bars** are the map's own fence: they stop a person and not a bullet, or a look.
- The GM is told the rooms of 71 places, up from 57, each read against its dossier first.

Maps changed for 95 of the 107, all of them places that had been using the nearest ordinary plan.
A fight already saved keeps the map it started on.

## Outside: the alley and the street by a place

The owner, 22 December 2026: "For a lot of not-named locations I'm guessing we'll have to
generate the location on the fly, depending on how the GM has created and described it. I
don't want to pre-model all possible spots in Night city."

So nothing here is a drawing of one alley. When a fight starts outside, the GM says what it is
like by picking from closed lists (`src/data/rules/life-outdoors.json`, `houseRule: true`):
the light, the walls, the state of it, the weather, and what is standing about.
What it leaves out, the game decides from the place.

- `engine/outdoors.ts` holds the lists, reads them (`readGround`), and hears "out the back" or
  "on the pavement" in the player's own words (`groundIn`).
- `engine/outdoorScene.ts` makes the map (`composeOutdoors`): walls, ways through and cover are
  the game's. What was said to be there is stood where the fight can see it, and is left out
  if it does not fit.
- The map is saved with the fight, and the next fight at that spot starts from the same words
  (`sameSpot`), so an alley is the same alley when you come back.
- `courtyard/backWalls.ts` works out what is on each wall from the wall's own position,
  `backFittings.ts` hangs it, `backLane.ts` lays the ground, `outdoorLight.ts` sets the hour and
  the lamps, `outdoorPropArt.ts` draws the new things and `fallingRain.ts` the rain.
- Every light comes from something drawn: a lamp, a sign, a fire, a machine. "The streetlights
  are out" puts them out. No door is drawn that the map does not have.
- The nearest building is cut down to see past it, and has rooms in it: somebody's store, a
  kitchen, a flat with the lamp on (`courtyard/cutRooms.ts`). They are paint, on ground nobody
  can stand on, and fade out away from the fight. No room there matters to anybody.
- The picture is of the fight. Out here a crowd is scattered down the block, so only the people
  fighting, and whoever is close to them, decide how far back it stands (`framedActors`).
- The board is headed with the GM's own words for the spot ("The alley, three blocks from Air").

`/scene-review?at=g2&outside=alley&light=neon&walls=brick&state=filthy&weather=rain&things=fire,bags`
draws one. `outside=street` and `hour=day` work too; the words are the ones in the data file.

## Open ground

A park is not an alley with trees in it. Seven more kinds of ground come out of the same
`composeOutdoors`, the same closed lists and the same rule that nothing is pre-drawn:
**park, market, camp, containers, waterfront, rooftop, lot**. "Up on the roof" or "among the
stalls" in the player's own words is heard too, and `OUT_THERE` is how the GM is told of it later.

- `engine/openGround.ts` has a plan for each, worked out from a seed: what the ground is, what
  closes in the two far sides, and the few things that make it that place (rows of stalls, cars
  in their bays, a fire with tents round it). Those go down first, then what the GM said.
- **42 named places have no roof on them** and are drawn this way on every visit. Each has a row in
  `place-layouts.json`, `outside`, read from its dossier: ground, light, walls, state, floor, things.
- **Fourteen more things to stand behind** (`battlefield-props.json`): tree, bench, fountain,
  garden bed, graves, tent, camper, campfire, water tank, market stall, scrap, boat, fuel pump,
  skylight. `openPropArt.ts` draws each whole, damaged and wrecked.
- `openFloor.ts` and `openGroundArt.ts` lay the ground: grass, dirt, sand, planks, paving, roof
  felt, tarmac, water past the edge of a dock, and the city far below the edge of a roof.
- `openMasses.ts` draws what stands round it that is not a building: stacked containers people
  live in, parked rigs, and lit advertising screens, which are pictures and never words.
- `openTops.ts` hangs what is overhead: tree crowns and strings of bulbs. They are over people's
  heads, give no cover, thin out over anybody under them, and go with what holds them up.
- You leave where the ground carries on, or by the stairs off a roof (`engine/waysOut.ts`). The
  harbor and the drop are the edge of the map and not a way out.
- Dead things give no light: a ruined park's fountain is dry and dark.

`/scene-review?at=g2&outside=park&light=lamps&state=ruined&things=campfire,graves` draws one, and
`?at=g11` a named one.

## Rooms the GM makes up

A flat up the stairs, a cellar with a card game in it, the noodle counter next door: nobody
drew these either. The GM picks what the room is like from closed lists
([how it decides](one-gm.md), "Rooms it makes up"), and that is drawn from the same kit.

- `engine/indoors.ts` holds the lists. `engine/indoorScene.ts` (`composeIndoors`) takes the
  ordinary plan for that kind of room, stands the things it said where they fit, and leaves out
  one that does not. The room's name and its place decide which of the plans it gets, so it is
  the same room every time.
- `engine/smallRoomPlans.ts` has nine small plans, two shapes each, because a bar somebody makes
  up next door is one room and a counter: a bedsit, a landing, a cellar, a lock-up, an office
  over a shop, a small bar, a lunch counter, a corner shop and a chapel.
- The look is saved with the map (`environment.indoors`) and `courtyard/madeUpLook.ts` turns it
  into the same finishes the named places use. Every combination is held to the same limits on
  how dark a room and how pale a floor may be.
- Dirt shows: stains on the floor, litter, graffiti, and plaster off the walls in a ruin.

`/scene-review?at=g2&inside=flat&light=dark&walls=plaster&color=green&state=filthy&things=books,arcade`
draws one. The words are the ones in `life-rooms.json`; `called=` names it.

## Not done

- Signature objects anywhere but Air and Bear's: the owner chose these two first.
- Room shapes. The walls still stand where the plans put them, so Air has no curved bar,
  Delirium has one floor, not three, and a tower is one storey of itself.
- A big room is the size of an ordinary one: a fire hall's bay holds two engines and no more.
- Open ground is flat: no steps, hills or upper decks, and nobody can swim or fall off a roof.
- Water, crowds and traffic do not move.
