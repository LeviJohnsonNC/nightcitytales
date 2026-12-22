# What a place looks like when a fight breaks out there

The owner, fighting at Air on 22 December 2026: "it correctly gave me the location,
however, I was in a fancy bar called 'Air' and the graphics didn't match." Every bar,
club and restaurant was drawn in one purple nightclub finish, whatever its description said.

Each of the 44 now has its own walls, floors, furniture, lamps and light. Air and Bear's are
finished in full: the masks hang over Air's bar, and the bear is over the back bar at Bear's.

## See them

`/scene-review?at=g2` draws one place as a fight there is drawn, or pick it under "Bar or
club". It needs no account and writes nothing. Add `&actors=1` for people and
`&damage=destroyed` for the wreckage.

## How it works

- `src/data/atlas/place-looks.json` (`houseRule: true`) has one row a place. `why` says what
  was read from its dossier and painting. Colours are what the surface is painted, before
  the room's light.
- `courtyard/placeLook.ts` holds the closed lists of finishes, and `lookFor(arena, origin)`,
  the one question the board asks. The answer comes from where the fight is
  (`origin.source.manifest.scene.locationKey`), only for a bar, club or restaurant's own inside.
- `roomWalls`, `roomFloors`, `roomLamps`, `roomFurniture` and `roomSignatures` paint it. They
  are called from the ordinary painters, which take the look as an optional last argument.
- Nothing is saved. A fight already in progress gets its place's look too.

## Rules

- **It is a picture and nothing else.** No wall, prop, door, route, cover, HP, sight line or
  roll changes, and no saved map is rewritten.
- **No look means no change.** Offices, streets, warehouses and generated clubs were compared
  with main pixel by pixel: none differed.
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
- Sofas are `sofaArt.ts`: padded parts sorted back to front, in the place's own seat colour.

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

`/scene-review?at=g2&outside=alley&light=neon&walls=brick&state=filthy&weather=rain&things=fire,bags`
draws one. `outside=street` and `hour=day` work too; the words are the ones in the data file.

## Not done

- Signature objects anywhere but Air and Bear's: the owner chose these two first.
- Room shapes. The walls still stand where the seven ordinary plans put them, so Air has no
  curved bar and Delirium has one floor, not three.
- The people: bystanders are the same few stock figures everywhere.
- The other 105 interiors, and outdoor places that are not an alley or a street.
