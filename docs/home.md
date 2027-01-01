# Home

The owner, 25 December 2026: a "sims" style home base, "for their apartment or wherever they live",
that starts "pretty bare" and that the player "can wander around... and add things to it, paint it".
It is there to "give them more of a reason to earn eddies", and should be "maximally fun and
addictive". Asked which part of The Sims they love most: decorating. No hunger or tiredness bars.

You start in **Home** clothes. The shirt button opens the [wardrobe](player-style.md).
Choose **Wear this** to keep another outfit at home. The shield button lets you
[inspect equipment](player-equipment.md) in any outfit.

The gauge next to sound opens [Graphics](mobile-performance/REVIEW.md). Auto uses
smaller lighting layers while the room turns on a phone, then brings back the detail.
Performance keeps those layers smaller. Quality keeps the full lighting budget.
Changing this setting also changes combat on this device.

Four steps, each on the owner's word:

1. **The test home.** One container at `/test-home`, play money, no account. Played and liked.
2. **Into the game**, in four parts, each its own pull request:
   1. The container: real money, saved, the player's own character, real nights, a Game Master who
      knows what is in it. Merged ([below](#in-the-game)).
   2. Every other home, moving, buying one outright at the book's price, and a different first home
      for different choices at creation. Furniture moves with you; paint stays behind. Merged
      ([below](#every-home-and-moving)).
   3. Furniture worth hunting for, only in the city's shops. Ordinary things are always one tap away.
      Merged ([below](#furniture-from-the-city)).
   4. Trophies from what really happened, a piece for each Role, and a gun rack.
      Merged ([below](#what-nobody-can-buy)).
3. A home that lives, in three parts, each its own pull request:
   1. Reasons to go home: some Humanity back, up to a limit the home sets, and one preparation before a
      job, never two. Merged ([below](#reasons-to-go-home)).
   2. A pet: a stray cat first, and a robot dog from a shop. Merged ([below](#who-else-lives-there)).
   3. Visitors who sit down, use things and have opinions about the room. Built ([below](#who-comes-over)).
4. Break-ins, fought in the player's own room. Things may be destroyed, but only after the player
   has made an enemy and had a warning, and trophies always survive.

Each waits until the owner has played the one before.

## What is there

- A cargo container with a mattress, a crate, a bulb, a sink and somebody else's trash. 79 things to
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

Everybody has a room: `planFor` in `goods.ts` says which plan a home has.

- **Getting in:** When you're home, choose **Your place** above the narration to open the room.
  Choose **Scene** at the top of the room to switch back. Switching keeps the time and your
  unfinished scene reply. When you're out, **Home** on the character panel travels there first.
  Travelling elsewhere or getting into a fight returns you to the scene.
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
- **The picture in Life** uses the saved room, even before your first visit on a new device.
  `homePicture.ts` asks the apartment renderer for a still with the current layout, finishes,
  lights and time of day. It keeps one picture per campaign in the browser. The still leaves
  people and their activities out. While loading or without WebGL, **Example layout**
  identifies a reference picture for the same kind of home. The street outside and other
  people's rooms keep their own art.
- **Conversations** carry across the switch. The last paragraph sits above the reply box.
  Choose **More** for the full passage. Tap someone in the room or select their name to talk.
  `life/homeScene.ts` reads the current speaker, people present and clear placement cues.
  It shows up to four people from the scene, starting with the speaker. A neighbour at
  the door can appear without starting a social visit. Only the
  [usual visits](#who-comes-over) count toward a good evening.
- **Rest and washing** use the furniture you picked. The sleeper settles under the bed's
  own covers. Inside a shower or bath, the renderer draws a blurred figure from points
  that follow the pose. There is no detailed body behind the blur. Your outfit returns
  when you step out, including when you interrupt a wash.

**A new thing to buy** is a row in the data, a shape in `models/` under its id, and, for a new use, a
pose in `acts.ts` and lines in `homeWords.ts`. `home.test.ts` fails if one is missing, if a shape is
bigger than the row says, or if a color has no name.

**The test page** remembers its room in that browser only (`test-home`), so a reload is not
the end of it. "Start over" is under the face at the top.

## Every home, and moving

Seven, each a row in `homes` (`home-goods.json`) with a size, walls, windows, what comes with it and a
`shell`, which is what it stands on (`stage/shell.ts`):

| Home             | Size      | Rent          | To own  | Who can have it first    |
| ---------------- | --------- | ------------- | ------- | ------------------------ |
| Cube hotel       | 12 m²     | 500           | no      | anybody                  |
| Cargo container  | 45 m²     | 1,000         | 15,000  | anybody (the book's own) |
| Studio           | 48 m²     | 1,500         | 25,000  | anybody                  |
| Corporate conapt | furnished | the company's | no      | an Exec                  |
| Two-bedroom      | 96 m²     | 2,500         | 35,000  |                          |
| Upscale conapt   | 117 m²    | 7,500         | 85,000  |                          |
| Luxury penthouse | 160 m²    | 15,000        | 500,000 |                          |

- **The first home** is picked at creation (`FIRST_HOMES`, kept in the Lifepath under `firstHome`, so no
  migration). The first month is free in any of them. A few boxes are waiting in it, from the
  character's Role and what the Lifepath says they value most (`keepsakes`). They sell for nothing.
- **Inside walls** stand knee high so the room can be seen. They stop light, feet and furniture, and
  nobody uses a thing through one. `homeRoom.test.ts` walks every home from its door to everything in it.
- **The view** out of the window is the district's: five, by night and by day (`viewOver`, `pictures.ts`).
- **Moving** is the Home sheet: a kind of home, then a building. Everything they own goes into boxes on
  the step (`rehouse`); paint, floors and what came with the place stay. Unpacking is free.
- **Buying** ends the rent. The home is written `owned:studio_apartment` in the campaign's own column
  (`housingText`), so no migration. Leaving sells it for 80% of the price, which comes off the next one
  or into the purse. That money is a bill on the room's flag, paid once wherever the connection drops.
- The pictures on the cards are the rooms themselves: `tools/home/pictures.mjs` takes them again.

## Furniture from the city

46 pieces tied to six shops. You buy them in person and get a box by the door.

| Shop                        | Where                           | Sells                   | In the back    |
| --------------------------- | ------------------------------- | ----------------------- | -------------- |
| Greenbox Unclaimed          | Greenbox Storage Units, Heywood | Other people's lives    | Samurai armor  |
| The Playland Boneyard       | Playland by the Sea, Pacifica   | What rides leave behind | Carousel horse |
| Steve's Shed                | Honest Hiro's, Old Japantown    | Car parts, as furniture | A motorbike    |
| GraffitiX: the Loading Dock | GraffitiX, Upper Marina         | Art                     | A neon angel   |
| Nana Meow's Nursery         | Nana Meow's Nursery, Heywood    | Things that grow        | A cherry tree  |
| Oasis Home Gallery          | Executive Zone Oasis, Exec Zone | Money                   | A hot tub      |

- **They are ordinary shops** (`docs/shopping-discovery.md`): a `home` seller in `place-shops.json`, on the same
  Counter, with the same haggling and holds. A good says which shop has it with `shop` in `home-goods.json`.
- Each shop still rotates up to four ordinary pieces a week. Once a piece is home, even boxed, it leaves the rotation.
- [Steve’s Shed](shopping-pilot/REVIEW.md) has three additional offers. The 20eb cab light flips to HIRED for a cat
  or guest on a sofa, sectional or back seat. The manual setting returns when they get up. Borrowed Sun is an
  occasional 100eb lamp. The cat can sleep in the light. The 50eb Last Stop table needs a recovered panel. Its
  mark keeps the place, day and actual damage when the player packs the table or moves house.
- **The back room** opens once three of that shop's pieces are at home, or the place has taken to them.
- **See at home** runs the unpack and fit checks on a private copy of the player's room. Turn the view, change
  the light or wake the dog. If it needs space or a bigger home, the Counter warns
  the player before payment. The piece can stay boxed until it fits. Street housing has no delivery or deposit.
- The Counter calls `sendHome` to plan delivery. `apply_shop_deal` checks the old room and commits the new box,
  payment and receipt together. The room has no outstanding bill for that delivery. The player chooses the final spot.
- **Around town**, the last shelf at home, is the collection: what they have, and the shape of what they have not.
  On the test page all of it can be bought with play money.
- **Typed words** open one: asking for a couch goes to somebody who sells furniture, and asking for a shop never does
  (`browseIntent.ts`).
- The pictures are the models themselves: `tools/home/goods.mjs` takes them again after a model changes.
- Steve has a [portrait and two conversation paintings](shopping-art.json). The other five home sellers use initials.

## What nobody can buy

- **Trophies.** 28, each for one kind of thing the campaign's record says happened, with a plate that says
  the day, the place or the name off that record (`trophies.ts`, over `home-given.json`, `houseRule: true`). Which
  they are is a surprise: the shelf shows a shape and "Not yet", and no doc, card or test page says what for.
- **Nothing is stored for it.** `givenTo` works out what they have earned each time Life loads, and `withGiven` puts
  what is not at home yet in a box by the door. Somebody who has been playing for weeks comes home to a few boxes. Once it is
  in the room it stays, whatever happens to the rows it came from. A receipt in the scene says when one turns up.
- **What they wanted.** Somebody who said what they want, in the interview, has one more thing to put on a shelf once
  all three rungs of it are theirs. It is given the same way and kept by the same rules.
- **A Role's own piece** comes with the Role and gets better at Ranks 5, 7 and 9. A Tech's workbench opens the
  bench they already build at. All ten are the best thing to [get ready for a job](#reasons-to-go-home) with.
- **The gun rack** (500eb, ordered from home) shows up to seven weapons they really own, dearest first, each drawn as
  itself (`models/guns.ts`). Clicking it lists every one with where it came from and what it has been through
  (`kitRecord`, the same line the shop gives). It is a picture of their kit: they still carry all of it.
- **None of it** can be sold, thrown out or copied, or counts towards how good the home is. It can be put away.
- **The Game Master** is told of up to five of them before the furniture, inside the same cap as before.
- **On the test page** all ten Role pieces can be tried, with a button for the next Rank, and the rack has five guns lent to
  it. Trophies only come from playing.
- **A new trophy** is a row in `home-given.json`, a line in `trophiesFor`, a shape in `models/earned.ts` (and a picture
  in `papers.ts` if it has words on it). `trophies.test.ts` fails if one can't be earned.

## Reasons to go home

The numbers are `home-ready.json` (`houseRule: true`); the rules are `engine/homeRoom/ready.ts`.

- **Nights give Humanity back.** Only what chrome took, and only a share of it: a tenth in a bare
  container, half in the best home there is, at 1 to 3 a night. `humanityAt` works it out from the chrome fitted
  and the room's rank, so nothing about it is stored but the last morning that counted (`home_morning`): sleeping
  twice before noon is one night. A worse home takes nothing back off anybody. A night typed at home counts the same.
- **Get ready** beside Decorate and the actions on the furniture do the same thing. Spend an hour
  at home for one benefit on a job.

  | What                      | With                  | Does                                                                      |
  | ------------------------- | --------------------- | ------------------------------------------------------------------------- |
  | A proper meal             | Somewhere to cook     | Takes the first 6 damage of a fight                                       |
  | Clean guns                | A gun rack, and a gun | The first shot of a fight is 20% likelier                                 |
  | Read up                   | Books                 | A way round one thing on a job to go and get something. Else +2 on a roll |
  | Coffee, wash, bag, arcade | One of each           | +2 on the first roll of any of a few Skills                               |
  | The Role's own piece      | That piece            | The same kinds of thing, half as big again and more with Rank             |

- **Using the furniture.** Select a piece to see the time, benefit and any bonus it would replace.
  The menu picks the best available piece. Using a shower directly still works if you own a better
  bath. Both routes count when the character reaches the piece and starts. Closing the card,
  walking away before arrival, switching the power and idle animations cost nothing. Repeating
  a preparation you already have plays the action without charging again. At a Tech's bench,
  Workshop still opens fabrication separately.
- **Better furniture opens more choices, not bigger ones.** Each that can't be done yet says what it wants and links
  to the shelf. Skipping it costs nothing, and nothing anywhere is harder for not having done it.
- **One at a time.** One flag (`home_ready`): what it is and the job it helped with. Doing another replaces it, and
  once one has helped, that job has had its own. It waits for as long as no job calls for it.
- **Where it helps:** `checkSetup`, so the chance on the card and the die agree, and only on a roll the player makes;
  `shotOdds`, `strikeOdds` and `hurt` in the new fight (`theNewWay` hands it over, `FightKeeper` marks it used only if
  it was); `startTheClock` for reading up. Never in Life outside a job, a Facedown, or a fight on the old board.
- **It is told** on the job card, the check, the fight's HP and the report at the end. The Game Master is not told.
- **A new one** is a row in the data and nothing else, if it uses something in the room and does one of those things.

## Not checked

- Whether 1 to 3 a night and half at most feels right against what chrome costs. They are guesses.

- How smooth it is on many machines. The owner has played it on a phone; the rest was Chromium with
  software graphics.
- The sounds have not been judged by ear.
- What the real Game Master makes of the room. It was played with a scripted one.
- The biggest homes on a real phone. They were drawn at phone size with software graphics.
- The first-home and 80% numbers are guesses, in `chargen-house-rules.json` and `moving-house.json`.

## Who else lives there

A stray cat comes to the door by itself. A robot dog is a thing to buy (Steve's Shed). The numbers are
`home-pets.json` (`houseRule: true`); the rules are `engine/homeRoom/pets.ts`.

- **Nothing can hurt one, starve one or lose one.** Nobody has to feed it, a break-in may never touch it, and how it
  feels only ever goes up. The worst that happens is a sulk: away more than three days and it turns its back, until it has
  been made a fuss of a few times. It loses nothing by it.
- **The stray** comes from the second day, once somebody is at home to see it. It is the same one of six for that campaign.
  Naming it lets it stay; sent away, it tries again a few days later.
- **How fond it is** is a count, five stages and a row of paws, never a number on screen. Coming home, a fuss, food and a
  game each count once a day, and each thing bought for it counts once. Each cat likes one sort of place best (high, snug,
  soft or warm), and its card says which once it has settled in. It takes about two weeks to go all the way.
- **As it grows** it follows them about, sleeps on the bed, sits on their lap and comes to the door. Once it is fond enough,
  a night with it there gives one more Humanity back (`nightWith`), still never past what the home can do, and it sometimes brings
  something home. What it brings is a surprise, like the trophies.
- **The dog** is its dock: unpack the dock and there it is, in the dock's paint. In a box, it waits. It can't be sold.
- **What it does** is `stage/pets/animal.ts`: one list of steps (go, hop, face, be) that it makes up as it goes, on the same
  floor the person walks. `perchesOn` in the engine is every place one can lie. `company.ts` is who ought to be there and what
  is done with them. With reduced motion there are no leaps and no mad dashes.
- **How it is drawn:** `rig.ts` is the bones, `poses.ts` how it holds itself and walks, `cat.ts` and `dog.ts` the two bodies,
  `body.ts` the skin over them. Its mesh is written over each frame (`live.moving` in the painter), about 2 ms.
- **What is kept** is one flag (`home_pets`), written a moment after it changes by a `FlagKeeper` (`campaign/homePet.ts`, `flagKeeper.ts`). No migration.
  The Game Master is told its name and what it looks like in a few words, only while they are at home.
- **A new thing for it** is a row in `home-goods.json` with `pet` (its own, what sort of place it is, where on it one lies).

## A Home Together

[Watch one Life turn from the first keystroke to the second cup](home-together/coffee.mp4).
The clip uses a local campaign and a scripted reply. It shows the game at a fixed frame
rate with one turn of the camera for a view of both faces.

When someone is in the room with you, try “I make us both coffee and sit down with Yuri.”
Wait for the reply. A gold play mark on **Your place** means there's something to see.
Open it and watch the walk to the coffee maker, the second mug changing hands and the
two of you settling down. With no coffee maker you can make instant at a sink. Even a
bare container has space for a meal on the floor. Click or tap clear floor to take over.
The close camera gives way to manual controls and respects reduced motion.

- Type in either view. Dinner, sitting down, talking, TV and dancing can also involve
  another person. Try shorter actions on your own, like watering the plants or playing
  the guitar. The corresponding object has to be in the room.
- The person at the door stays at the door. Unclear company, a refused request, a
  phone call or the wrong address can leave a turn in words. A short, clearly attributed
  reply can appear above the speaker as they settle in.
- Select someone already inside and choose **Spend time together**. A guest can earn
  the usual good evening this way. A returning guest looks for a familiar seat.
  Their mug stays on a clear table or counter after a coffee together. The next Life
  turn knows what you did together. The room never charges for a second Life turn.
- One invited guest can stay through breakfast after you share time together, they have
  a good evening or they already trust you. A close friend who trusts you or has had a
  good evening can have the single spare key. They can visit on later evenings. A trusted
  key holder can move in on a later visit. **Ask for space** gives you time alone.
  Returning the key takes a separate confirmation, also available from the guest list.
  Rent and bills stay the same.
- In `/test-home`, invite Teo for a visit and give her the key. Sleep and switch to
  evening for the next visit. The campaign's GM and free text are only in Life.

### A Home Together, Part 2

[Watch Yuri offer coffee, pass the mug and save your spot on the couch](home-together/your-usual.mp4).
This 18-second clip uses the live room, a local campaign with a coffee tradition and a
scripted reply. The camera turns once and the game renders at a fixed frame rate.

[![Yuri hands Zero a mug beside the couch](home-together/your-usual.webp)](home-together/your-usual.mp4)

Once a friend has moved in, try coming home for breakfast. If Yuri is making coffee,
type “I'll join him on the couch.” Open **Your place** after his answer. This time
Yuri brings the mug to you. If more than one person is around, use a name, like
“I join Yuri on the couch.” Choosing a reply beside the scene just fills an empty
draft. You can edit it before you act.

- The campaign clock and the things in your room shape a housemate's day. You might
  catch them watering a plant, reading, making lunch, dancing, watching TV or asking
  about your day. Takeout needs no kitchen. A shower is private.
- In **Your place**, select their name or figure. Accept the invitation or choose
  **Not now**. You can also join a show by selecting the TV. They can finish
  alone. Take your time while the card is open or while you're typing.
  An unanswered invitation carries no penalty. The next part of the day brings
  something new.
- Try joining them in the apartment, then ask them about it in Life. The narrator
  knows what you did. Sharing the same activity on different days makes it one of
  your traditions. Listen for the invitation to change the next time around.
- Open **Life together** on their card to see what has become familiar. A jacket
  arrives with them. Books, a photo strip and a personal favorite find room as
  the days pass. Your purchases take priority. **Ask for space** leaves their things
  in place. Taking the key back sends them home with their belongings.

### A Home Together, Part 3

[Watch Sal come in for dinner and see the photo go up on the wall](home-together/pull-up-a-chair.mp4).
This 37-second clip uses the game screens, a local campaign, scripted replies and a fixed frame rate.

[![Zero and Yuri share the couch while Sal eats with them](home-together/pull-up-a-chair.webp)](home-together/pull-up-a-chair.mp4)

With Sal at the door, Yuri inside, a stove and the neon cat, try this in Life.

> Sal, come inside. Yuri, can you stretch dinner to three? I switch off the neon cat.

Open **Your place** after the reply. If Sal comes in, watch him cross the room.
Yuri makes dinner while you walk to the light. The three of you settle wherever
there's space. In a container, someone may sit on the floor. You can also type at
the bottom of the apartment or use **Together** to pick who's joining in.

- **Keep talking.** Try “I introduce Sal to Yuri.” Watch who turns, answers or
  laughs. A follow-up question can leave everyone seated. With one friend watching
  TV, try “I pause the show and ask him what’s been bothering him.” You can
  **Resume show** from **Together**, get up or click the floor to walk away.
- **Get closer.** Pick one person to see the gestures they welcome, from a
  handshake or fist bump to a hug or sitting closer. Try “I put my arm around
  Yuri and wait.” Give people room to say no. Name someone when it's unclear.
- **Share the work.** Cook together, wash dishes, water plants or play with a
  pet. What you can do depends on what's in the apartment. Deal cards after
  dinner. Mugs, bowls and the unfinished game can stay out where there's room.
  Washing clears the dishes. **Tidy up** puts the cards away too.
- **Celebrate.** Choose **Together** → **Celebrate** and pick up to three
  companions. You can include friends who are free to come over. **Invite and
  toast** waits for them to arrive. With everyone already there, **Raise a
  glass**. You can toast good company any time, or a move, a job or making it
  home when the campaign gives you a reason.
- **Keep a photograph.** Try “I take a photo of us.” Open **Your place** for
  the shutter to catch the people in the room. **Photo album** holds six
  pictures. Choose walnut, brass or graphite and hang one where there's room
  on either wall. In [this Life picture after a reload](home-together/on-the-wall.jpg),
  look above the netrunner chair for a brass frame. A returning friend can spot
  themselves in a picture. **Take down** keeps the photo. Download a copy
  before removing it from the album. The album camera stays off during a bath or shower.

### What makes the picture move

`life/homeScene.ts` pairs the current room and its people with the input that led to
this reply. `life/homeAction.ts` reads a limited set of actions for the picture.
`home/homeActivity.ts` checks the furniture, `engine/homeRoom/together.ts` finds places
to stand and sit, and `stage/guests/plan.ts` and `perform.ts` wait for both walkers before
advancing each step. `atTable.ts` keeps hands and props together. A session marker
per campaign suppresses repeat performances when switching views. An animation cannot
give away a key, write a second visit, turn on a saved appliance, spend time or earn
preparation or disposition.

The existing `home_guests` flag holds household choices and shared visits. A person
drawn from a passage alone has no invitation privileges. An activity you choose
with them in the room leaves a short journal entry once you both arrive.

For a resident, `engine/homeRoom/routines.ts` reads the same flag and the periods in
`home-guests.json`. `life/housemate.ts` describes the moment to Life. A confirmed
reply travels with the narration as `homeMoment`, tied to the person and visit.
A reply just before a change of hour still plays the right activity. Using the
controls records a shared activity only once both people reach the last step.
The guest flag holds the first and latest days they shared it and the period
they finished. These facts add no new relationship score.

`stage/guests/routine.ts` finds a fixture or seat. The director can continue an
activity that's already underway or stage it from the start when switching views.
`stage/guests/things.ts` places the personal items alongside the existing mugs
for both the interactive apartment and its unoccupied Life photograph.

`life/homeSequence.ts` reads up to six actions against the people, reply and
furniture. `life/homeEvening.ts` records the accepted sequence on the narration
and uses `engine/homeRoom/gather.ts` to settle the visit. The `home_guests`
flag remembers who's still seated, the paused show and what was left out.
`stage/guests/ensemble.ts` coordinates the walks and gestures. Watching a
turn can't earn another visit or meal. A control chosen in the room takes
effect when the group arrives.

The album lives with the room in `home_room`. A picture comes from the game
camera when the scene plays. A typed photo carries the turn's identity to
prevent duplicates. Life gets a short description of who's pictured, when
and where it's hanging, within the existing home text budget. Image data
stays out of the GM's input.

The character has a one-in-five chance of shouting as they get into bed. A direct
bed command rolls on arrival. For sleep typed in Life, the narration records the
result and wake time so the apartment can show the same night once.

## Who comes over

People who like the player come round: one of the six, or somebody met by chance. The numbers and tastes are
`home-guests.json` (`houseRule: true`); the rules are `engine/homeRoom/guests.ts`.

- **Two ways in.** "Ask somebody over" lists everybody at +1 or better, with what the player knows of their tastes, or why
  not today. Saying so in words does it too ("call Kit and ask them to come over"): `askedOver` reads only what can hardly
  mean anything else. Or they knock: every other day at the most, by day or evening, and never in the middle of a job, a
  roll or a fight. The stray has the door first.
- **What they do.** Three at the most. They look round, go to what they like, sit down, join in with whatever the player starts
  on (beside them on the couch, if it has room), make a fuss of the pet, and come over for a few words. They never break,
  move or take anything. Ordinary visits end after three hours, when the player goes out or at bedtime.
- **A good evening** is three different things they enjoyed: something they like, something done together, a talk, the pet.
  It counts the moment it happens. It makes them think one step better of the player, never past +2, and once in six days at the
  most for each person. That is disposition, the same one as everywhere. A dull evening costs nothing.
- **What they like.** Everybody has two tastes, and a room can have what pleases both. They are found out by watching, and the
  card remembers.
- **Talking** to one in the game puts the player in the talk box, and the Game Master answers as them: it is told they are a guest
  in this home (`guestsLine`, `hereTonight`), and `castHere` puts them in the scene's faces. No prompt was changed. On
  `/test-home` there is no Game Master, so they have a few short conversations of their own (`guestWords.ts`).
- **How it is made:** `stage/guests/guests.ts` is all of it on the page, with the same `Person` the player is, dressed by `friends.ts` as
  they are in a fight. `walk.ts` keeps them out of each other's seats (`taken`) and beside a person rather than in front (`upTo`).
- **What is kept** is one flag (`home_guests`), and a `home_visit` row when somebody comes and when it is a good evening
  (`campaign/homeGuests.ts`). No migration. Which of the player's times at home it is comes from the place's own visit count.
- **A new taste** is a row in `tastes`, with lines under it in `LIKED`. A new member of the cast needs a row in `people`, or
  gets two tastes from their name.
