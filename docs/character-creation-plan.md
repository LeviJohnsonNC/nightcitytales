# Character creation, rebuilt

A plan, written 2026-12-28 at the owner's request, and revised the same day after checking its promises against the code
([what that changed](#what-a-second-look-changed)). **All four parts are built**: the first eleven scenes
([part 1](#part-1-as-built), [part 2](#part-2-as-built)), a game that acts on every answer ([part 3](#part-3-as-built)), and
the last four scenes with saving and the switch of `/create` ([part 4](#part-4-as-built)). The paste-ready image prompts are in [character-creation-art.md](character-creation-art.md).

## The idea

It stays an interview across a fixer's desk. What changes is what the player is doing in the chair.

1. **You are on screen from the second minute.** The game already draws the player as a moving 3D figure
   (`src/features/likeness`), free and instantly, wearing real clothes, chrome and guns. Today it hides behind a
   button on step ten. It becomes the center of the creator.
2. **Every choice is a picture, one line, one gain and one price.** No tables, no paragraphs, no rule text. Detail is
   always one tap away and never in the way.
3. **An answer that changes nothing in the game is cut.** Every one that stays is read by something afterwards.
4. **One button, always in the same place, that says what it does.**
5. **One way through.** Choose everything, or let the dice have any scene, or all the rest.

## What is wrong today

Measured on 2026-12-28 at `2beabe3d`, walking `/create` with a stubbed session, 1440×900 and 390×844. "Tall" is
how many screens a page is.

| Page                          | Words | Buttons | Pictures | Desktop tall | Phone tall |
| ----------------------------- | ----: | ------: | -------: | -----------: | ---------: |
| The Meet                      |   176 |         |          |          1.3 |        3.5 |
| What You Do                   |   342 |      38 |          |          1.9 |        3.5 |
| Who is still out there, dealt |   607 |      66 |          |          2.3 |        5.8 |
| What You've Got               |   154 |      47 |          |          1.3 |        3.5 |
| Night Market                  | 1,359 |     125 |        2 |          3.9 |        8.1 |
| Chrome                        |   310 |      36 |        2 |          1.5 |        3.9 |
| Where You Sleep               |   541 |     108 |          |          2.6 |        5.4 |

Button counts include about 13 for the music player and Back/Next.

### Found on top of the owner's notes

- **On a phone, every step opens on the list of steps.** The step itself starts about 790px down an 844px screen, so
  the first thing after every Next is a table of contents.
- **The work questions do nothing.** Clients, suppliers, partner, workspace and who is gunning for you are saved as
  `role_specific` and read by the sheet and the portrait prompt only. The game never sees them.
- **The woven story is thrown away.** It is a paid call, it is saved as `lifepath.narrative`, and nothing in the game
  reads it. The Game Master has never seen one.
- **The game forgets how you work.** The preset picked on the Skills step (Trauma Surgeon) sets numbers and is not
  saved.
- **The Game Master is told almost nothing about who you said you were.** Personality, values, goal, crisis and
  childhood reach the first scene and the Rap Sheet, never an ordinary turn.
- **Only the first friend, enemy and love are people.** "Add another" writes a line nobody reads.
- **Your own words lose.** Rewriting an answer with the pencil keeps the printed one too, and the cast and the opening
  read the printed one first.
- **The photo prompt guesses an age** ("early twenties" to "mid forties", `portraitStages.ts` `AGES`) and sends it next
  to the age the player typed.
- **The Role picker tells people not to pick the Netrunner** ("Not built yet… Pick another Role for now"), though they
  have had a signature move in fights and in a standoff for some time. The picker shows neither move for any Role.
- **Rule notes for us are on screen**: "No one Roll 1d10 or choose one.", "Do not roll HL during chargen.", "how the
  printed Streetrat/Edgerunner outfit strings decompose", "HOW A EXEC READS IT".
- **The shop has no pictures and we own the pictures**: 29 weapons, 16 armor, 48 gear, 30 chrome.
- "Who is still out there" shows a tick before it has been opened, so it can be missed entirely.

## What a second look changed

The shape held up: an interview, four acts, one button, one screen per scene, pictures that say what they give and what they
cost, points or dice, one purse, no migration. These were in the first version and did not hold up, or were missing.

| Found                                                                                                                                                                                                                     | Changed to                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The first version could only be judged late.** Part 1 put the old pages in a new frame: a 1,359-word market inside a one-screen shell. The look was not finished until part 5, and every part changed the live creator. | Build beside the old one at `/test-create`, as the home and the fights were. Part 1 is act one, finished. `/create` switches once, when all of it is good.                    |
| **Three generated photos would not be the same person.** The route only makes pictures from words (`images/generations`), and the prompt never sees the figure's face, skin or hair.                                      | The first two photos are taken of the live figure: the same face every time, at once, free. Only the file photo is generated.                                                 |
| **It dropped two things the owner likes.** The music player lives in the bar the plan replaced. "Your story so far" was kept only as an ending.                                                                           | The player stays in the bar. The file stays open beside the scene on a desktop and behind the corner photo on a phone, and every answer writes its line as it lands.          |
| **390×844 is not what a phone shows.** With the browser's own bars it is nearer 390×664. There the mock-up's people, wants, skills and home scenes overflow by 12 to 80px.                                                | 390×664 and 360×640 are the sizes to pass. Those scenes show less at once.                                                                                                    |
| **Rolled STATs would be refused.** New characters save as `complete_package`, and that check wants exactly 62 points.                                                                                                     | The save says the numbers were rolled, and the check asks whether each could have come off the Role's own table.                                                              |
| **There is no such thing as owing the ripperdoc money.** `people_remember` counts what the player lent, never what they owe. It also softened the trade the owner asked to see.                                           | No tab. Chrome costs Humanity and the money for guns, out of one purse, and the biggest job is cut from 2,400eb to 1,900 so that a kit still fits.                            |
| **Every friend is the same friend.** All six come along for nothing and are good at the same thing (`crew.as.friend`).                                                                                                    | Each friend gets one of the four things a partner can already be good at, and says so on the card.                                                                            |
| **Work only ever comes through one person**, whoever sits in the fixer's chair (`lifeBundleOps.ts`).                                                                                                                      | The offer is asked who is calling. Haggling and settling already work with any caller, so it is one file to change. Everybody who pays is a named person, not "a gang".       |
| **Only a Media can publish**, so nine Roles could never finish "the truth".                                                                                                                                               | Its last rung is what is hidden in three districts.                                                                                                                           |
| **Dressed wrong cost a point**, but clothes are changed at home, so it would punish somebody for being out.                                                                                                               | Clothes only ever help. Standing out is something people remark on.                                                                                                           |
| **"Weave my story" would have gone on being a paid call** that can contradict what the game knows.                                                                                                                        | The five cards are made from the lines already written for each answer. Free, instant and always true.                                                                        |
| **The thirty ways hold Skills and nothing else.** Numbers, kit and chrome for each would have been thirty sets to write by hand.                                                                                          | Numbers are worked out from the way's own Skills. The kit is the Role's printed one with the weapon its Skills use. Chrome is one ordered list per Role, cut at three depths. |

## The flow

Four acts, fifteen scenes, each made to fit one screen on a phone. (Today is eleven steps, which are fifteen pages once
the five story chapters are counted.) The target is 12 to 15 minutes for a first character and under a minute for all
dice. That target is a guess until somebody has played it.

**The chair** is what every scene shares: the place behind, the fixer's line at the top, the scene in the middle, the
photo clipped to the corner, and a bar along the bottom. The bar holds Back, how far through the four acts you are, the
music player (one small button on a phone), a die, and the one lit button. When something is missing the button says what ("Pick who wants you dead"). Enter presses it.
The step list and the second pair of buttons go; the acts on the bar open the list for jumping back.

**The file** is the photo and the story so far. Open beside the scene on a desktop; on a phone, tap the photo. Each answer
writes one line into it, and the line shows low on the scene for a moment as it lands. Dice are thrown where the player can see
them, with the tray and sounds the creator has now.

### Act one: the meet

| Scene           | What the player does                                                                                                                            | What it does in the game                                                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1 The meet      | Picks one of three fixers. As now, with the voice line louder and the button under it.                                                          | Your fixer, as now.                                                                                                                        |
| 2 Who's asking  | Handle (dice for ideas), gender, age. A real name is optional. The photo in the corner is a silhouette.                                         | Handle, `identity`. Everybody can use your name from here on, starting with the fixer.                                                     |
| 3 What you do   | The carousel stays. One moving picture, one line, and three things only this Role can do. "Tell me more" has the rest.                          | Role. The three are moves the engine already runs.                                                                                         |
| 4 How you do it | Three ways to be that Role, as full pictures (`skill-presets.json`, already written).                                                           | Saved. Suggests STATs, sets Skills, puts the right weapon in the kit, and the GM is told.                                                  |
| 5 How you look  | The figure, full height, turning. Ten complete outfits, hair, face and four ways to carry yourself. Then **take the picture**: the first photo. | Clothes on the figure everywhere. Where you fit and where you stand out (below). The way you carry yourself is told to the GM in one line. |

**The wow, per Role.** All of these exist today in `skirmish.json` `roleMoves`, `standoff.json` `roles` or
`roleOpening.ts`. The picker should be generated from them so it cannot promise what the game does not do.

| Role      | The line                                                           | In a fight                                               | Before one                            | In the city                        |
| --------- | ------------------------------------------------------------------ | -------------------------------------------------------- | ------------------------------------- | ---------------------------------- |
| Rockerboy | One voice at the back. Then the whole room picks a side: yours.    | Noise: throws them out from behind cover                 | Turn the crowd on them                | Doors open on your name            |
| Solo      | You had already decided who goes down first.                       | Everybody: one shot at every one of them you can see     | Tell them how it ends                 | The first shot is always yours     |
| Netrunner | They came with guns and chrome. Now the chrome is working for you. | Hack: jam a gun, blind an eye, turn one on their friends | Kill the lights, and be gone          | You find what the locks are hiding |
| Tech      | You built it, you broke it, and you know when theirs will jam.     | Turret                                                   | Their weapon jams, win or lose        | Build what the city won't sell you |
| Medtech   | You know exactly what keeps somebody alive. And what does not.     | Black case: patch yourself, or give them all of it       | Tell them what is wrong with them     | Your own pharmacy, faster healing  |
| Media     | Smile. You're live.                                                | Go live: nobody has cover from you                       | Go live, and it costs nothing to fail | One story can hurt a corporation   |
| Lawman    | You make one call, and the street door comes in.                   | Backup, through the door, on your side                   | Show the badge                        | The system, from the inside        |
| Exec      | Everybody in this room has a price. You brought a budget.          | Buy out: one of them takes the money and goes home       | Offer them a better job               | The company houses you             |
| Fixer     | You hid a gun in here three years ago. You hide one everywhere.    | Stash                                                    | Say who they answer to                | You can always get it, and cheaper |
| Nomad     | Family, and four tons of it, through the wall.                     | The car                                                  | Whistle up your ride                  | A machine of your own outside      |

Playing the NET itself is still not built. The Netrunner's "Tell me more" says so plainly, and the card stops telling
people to pick somebody else.

**Clothes that matter.** The 90 price buttons become ten outfits, all of which the figure can already wear.

- Eight of the ten cost under the book's 800eb clothing budget as a full outfit (jacket, top, bottoms, shoes: 70 to
  320eb), so the first one is simply yours. Businesswear is 1,550eb: the Exec's by right, anybody else pays from the
  purse. High Fashion is 7,500eb: shown, locked, something to want.
- Each outfit has two or three kinds of place where it belongs, read from the place tags the atlas already has. Dressed for
  the room is a named +1 on the check card when you talk to people there. Elsewhere there is no penalty; the GM is told
  you stand out and people remark on it. Before a fight, `standoff.json` `shows` already counts businesswear and High
  Fashion, and stays as it is. The two never count twice.
- Pieces and Fashionware are in "Change a piece", for whoever wants them.

### Act two: your past

| Scene               | What the player does                                                                                 | What it does in the game                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 6 Where you're from | One of eight pictures. Replaces cultural origin, language, family background and childhood.          | A home district you know, one Skill the street taught you, one organization that starts a step colder.                               |
| 7 Your people       | Four pins on the board, each a real face: **has your back, wants you dead, pays you, supplies you**. | Each is a person in the campaign with one benefit and one price (below).                                                             |
| 8 What you want     | One of six wants, each with three rungs.                                                             | Shown in Life, measured by the engine, told to the GM. Reaching the top one makes the Screamsheet and leaves something in your home. |

**Where you're from** is the book's ten family backgrounds with the three corporate ones made one: the towers, the convoy,
the gang block, the Combat Zone, no address, the stacks, the reclaimed ruins, the trade (edgerunner parents). The Skill is
two free levels, never past 6, and takes the place of the free Language 4, which is given quietly and can be changed in the
full Skill list.

**Your people.** Three faces to choose from for each pin, or the dice.

- **Has your back.** All six already start at +2, step into a fight (`stepsIn`) and come along on a big job for nothing.
  What differs is what each is good at: shooting, hitting, patching people up, or machines and locks (`crew.does`). The
  price is that they ask for things too: one promise on the books from the start (`people-remember`). The Role's old
  partner question is this person.
- **Wants you dead.** The enemy comes with a danger rating and **something you walked away with**. A grudge (●) leaves
  you 200eb. Somebody looking for you (●●) leaves you a real gun or a piece of chrome. Somebody who will come
  themselves (●●●) leaves you about 1,000eb of something good, and their first move is in the first ten days. It sets
  how far along their own story starts (`arcs.ts`) and how often they are in your jobs (`nextJob.ts` `tiesFrom`). The
  Role's "who's gunning for you" is folded in here.
- **Pays you.** The answer to "if local fixers send me clients, we should actually do this". Three named people: a second
  fixer, somebody in a gang, somebody inside a company. They start warm, and some of the work on offer is theirs: they are
  the one who calls, haggles and remembers how it went. The price: whoever they are against starts cold, and a second
  fixer is something your first one notices. What a job pays stays with the job tiers. (Whoever is calling must be kept out of
  the cast of their own job: `tiesFrom` would otherwise pick them as a friend who turns up in it.)
- **Supplies you.** A real shopkeeper, out of the 26 in the city who sell gear. You start as their regular, with the back room open
  (the `welcome` flag). The price: they expect a favor back, once. "Nobody. I scavenge" is
  a fourth choice: no shop, and one strange find to start with.

The tragic love question goes. The person does not: one of the city's old flames is still dealt, quietly, and the player
finds out in play.

**What you want.** A name (Reputation 3, 5, 7). A door that locks (move up, own it, own a good one). Blood (find them,
face them, end it). The inside (one organization, from stranger to one of theirs). The truth (one thing
hidden in a district, all of it, then three districts). Nobody left behind (somebody at their best with you, a big job where everybody
comes home, every debt paid). Rung one is meant to land in the first few evenings. The reward is never a bonus: it is a
headline, something for the wall, and people having something to say.

### Act three: what you're made of

| Scene                  | What the player does                                                                                                                                                                         | What it does in the game                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 9 Your numbers         | Two doors, both on screen: **hand out 62 points** or **throw all ten dice**. Ten dice land round the figure. Two big reroll chips work on any die, and the better one stays.                 | STATs. Both doors stay open and going back never gives a new throw.                                |
| 10 What you're good at | Your way already spent the points. Pick three things people say about you ("never misses a lie", "drives like it is stolen") and watch real odds move. **Every Skill** opens the full table. | The three become `support` in `presetEntries`, which already spends 86 points exactly and legally. |
| 11 The bad night       | A short scene that is played, not read: the night it went wrong with whoever wants you dead. Three beats, two or three choices in each, one or two real rolls with your real numbers.        | What you got out with, a scar or a debt, and who saw. All of it real afterwards.                   |

**The dice are fair.** Rolling each STAT on the Role's own table (the book's fast method) averages 60 to 61 points in
total. With two rerolls spent on the worst dice it averages 62 to 63, against 62 for handing points out. (20,000 rolls per
Role; keeping the better die rather than the new one moves that by less than 0.1.) So neither door is the smart one.

**The bad night** replaces the family crisis, what the enemy did, and "Weave my story". It is written by hand, costs
nothing to run, and doubles as the first lesson in how a roll works, before anything is at stake. Three of them, picked by
the enemy and by where you are from; more only if the owner wants more after playing them. It never says anything the
game's own facts about that enemy could contradict. Losing a roll never blocks it; it costs something and moves on. "Let the
dice tell it" skips to the outcome. What happened stays happened: changing your numbers afterwards does not replay it. The
second photo is taken the morning after.

**The story read back** is the end of the act. The fixer reads your file as five cards, one at a time, each with its picture
and under 25 words, made from the lines already written for each answer. Any line can be struck out or rewritten, and what
is on the cards goes to the GM. No AI call.

### Act four: the street

| Scene              | What the player does                                                                                                                                                                                          | What it does in the game                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 12 The chair       | Your campaign's real ripperdoc, with a face and a voice. Tap a part of the figure, or take one of three jobs: **keep your soul, some work, more metal than meat**. Chrome appears on the body as you pick it. | Chrome, Humanity, EMP, as the book has them. The doc is somebody you have met.                         |
| 13 What you carry  | Your kit is laid out already, as pictures. Tap a slot for three swaps. One purse. The full shelves are one tap away.                                                                                          | Gear, ammunition, cash. What is not spent is in your pocket.                                           |
| 14 Where you sleep | One question: which door is yours. Three addresses on a small map, one already picked. Then the first thing you put on the shelf.                                                                             | Home, rent, district. The thing on the shelf is in the room (`most_valued_possession`, already wired). |
| 15 The file        | The last photo, your board, the fixer's verdict, and one button: **Enter Night City**.                                                                                                                        | The save, as now.                                                                                      |

**The trade, made visible.** As Humanity goes, the figure gains metal, the light in the room goes colder,
and the numbers are said in human terms: "reading a liar: 7 in 10, now 3 in 10". Your friend has a line about it.
The other price is what you walk out carrying. For a Medtech the three jobs take 300, 1,300 and 1,900eb of the 2,550, and
the kit in the next scene packs itself to fit what is left. No job may take so much that a gun, armor and the tool of your
trade no longer fit. A Netrunner's lightest one still has what they need to work.

**One purse.** The book's 2,550eb for gear and chrome. The printed kits for the ten Roles, chrome and 500eb cash
included, come to 2,520 to 2,810eb, so starting from a laid-out kit is fair. (Five Netrunner programs were not priced in
that.) The separate clothing money and the "money about to evaporate" panel go with the 90 buttons.

**Homes** need new pictures: what you see when you open the door, painted, one for each. The 3D rooms stay in the game.

### The photo

Three pictures of the same person at three moments, where today there is one picture that gets less blurred. After playing
part 1 the owner asked for "an actual AI generated image, not a photo of the 3d model", so for somebody signed in every one
of them is painted: the figure's own shot goes with the request. (Since changed again: the figure is never shown on the
file. Until the painting arrives it is their outline. See [what playing it found](#what-playing-it-found).)

| When             | What it is                                                                  |
| ---------------- | --------------------------------------------------------------------------- |
| 2 Who's asking   | A silhouette against the door. Drawn by the page, costs nothing.            |
| 5 How you look   | **First photo:** off the camera over the fixer's door. Painted.             |
| 11 The bad night | **Second photo:** the morning after, hard light, whatever it cost. Painted. |
| 12 and 13        | The live figure, in what you just bought. Costs nothing.                    |
| 15 The file      | **The file photo:** generated. Chrome, clothes, kit, lit properly.          |

All three should be the same person. The way to do that is to send the figure's own picture with the request, and after the
first one the last painting. **Nobody has tried it on the image service this app uses** except by playing: a check of our own
costs money, a handful of pictures, asked for with a price first. If it does not work, the figure's face, skin and hair go into the prompt as words, which is already more
than it gets today. Today's guessed age goes either way.

**Nothing waits for one.** It is ordered by a press of the button and never by itself, it arrives wherever the player has got
to, and a character has six in all. If it is late or fails, or nobody is signed in, their outline is what the file
keeps, with Retake where it is now. The last one is ordered when the player leaves scene 13, so it has two scenes to arrive.

## What stays the book's

| Kept as printed                                                                                                                                | Bent, and why                                                                                                                                                                                         | Gone from creation                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ten Roles at Rank 4. 62 points, 2 to 8. Ten dice on the Role's own table. 86 Skill points, none past 6. 2,550eb. Humanity, HP and Death Saves. | Two rerolls (the book has none, we had one). Lifepath tables become pictures with effects. An outfit in place of 800eb. One street Skill in place of a free language. The enemy leaves you something. | Streetrat and Edgerunner as separate doors. Cultural origin. The language question. The tragic love question. Rolling how many friends you have. |

## How it is built

No migration is needed. New answers ride in the general Lifepath JSON the way `castPlan` and identity do.

- **A second creator, then a switch.** `/test-create` is public and saves nothing, like `/test-home`. The one paid thing on
  it is the picture, and only for somebody signed in who presses the button.
  It uses the real store, engine and figure, and a written list of handles where the real page asks for ideas. In part 4 the same scenes go behind `/create` and the old panels are deleted.
- **New answers also write the old rows.** The opening, the Rap Sheet, the character sheet, the cast, the portrait prompt,
  handle ideas, the home picker and the export all read today's Lifepath shape. Writing the matching old entry beside each
  new answer keeps every one of them working, and every saved character as it is.
- **A card and what it does are one row of data**, in `src/data/rules/origins.json` (`houseRule: true`), read by one pure
  module, `src/engine/origins.ts`. A row whose gain or price nothing reads fails a test.
- **What a campaign starts with is written once.** Standings, the `welcome` flag, the second person who pays, what the
  enemy left you and the first promise go in before the flag `ensureCast` sets last, each as a value and not a change, so a
  dropped connection or a second tab cannot pay anybody twice.
- **Legal characters** are the same check with two additions: numbers that were rolled, and two levels in the Skill the
  street taught you on top of the 86.
- **What the GM is told** is one line, "Who they are", under its own cap in `packetBudget.ts`. It changes the prompt, so
  `ONE_GM_VERSION` goes up.
- **The want** is measured in `engine/wants.ts`, off events that exist. Its neighbor `engine/goals.ts` says it is a price list
  and not a quest board. This bends that: the player picks it, once, and the engine only measures it. The owner said yes to
  that on purpose.
- **The figure** is up to 5 MB of models and pictures on top of the page (measured on a dev server, where some came down
  twice). It starts loading during scene 2, behind the silhouette. No 3D on the device, or a slow line, gets a still and
  every choice still works.
- **Reused as they are**: `presetEntries`, `checkOdds`, `loadoutHumanity`, `fixerCandidates`, `castCandidates`, the likeness
  editor and `Turntable`, the dice tray, `itemArt`, `suggestedHome`.
- **Old drafts** open on the first scene they have no answer for and keep rolled numbers. Saved characters are not touched.
- **Dice are never fished.** Rolls, rerolls spent and the bad night stay on the draft through every door.
- **To write by hand:** eight origins, six wants, three nights, ten chrome lists, one line for each friend, enemy and
  supplier, and what the six fixers and six ripperdocs say in the new scenes (about sixty short lines).

## In what order

Four parts, each its own pull request. The owner plays each one on a phone before the next starts.

**1. Act one, finished.** `/test-create` with the shell and scenes 1 to 5: the meet, who's asking, what you do, how you do it,
how you look, and the first photo. This is where the look, the button and the figure on a phone are proved or changed.

- _Done when_ the owner has played it on their phone and says the quality is right, and the checks below pass for five
  scenes.
- _Art first:_ one Role all the way (its moment, its loop and its three ways) before any of the others. The Medtech, say. If the
  owner likes that Role, the prompts are right and the rest can be made. If not, five were wasted and not a hundred. The other
  nine Roles use today's paintings until then.

**2. Your past, and what you're made of.** Scenes 6 to 11 on the same page, with the three bad nights and the read-back.

- _Done when_ every combination the page can produce is a legal character, and no scene is just a form.

**3. The game keeps its word.** Everything a card promises, working in Life, for characters that have the new answers. Nobody
has them yet, so nothing changes for anybody.

- _Done when_ every gain and every price in the data has a test that starts a campaign in memory and finds it there, and every
  rung of every want can be reached by all ten Roles.

**4. The street, and the switch.** Scenes 12 to 15, the file photo, saving, old drafts, `/create` on the new scenes, the old
panels deleted.

- _Done when_ the owner has made a character on the real site, played their first evening, and seen their fixer, friend,
  enemy, the person who pays and the shop all be who they picked.

The rest of the art lands whenever it is ready. Every picture has a named slot and a stand-in.

## How we will know it works

**Checked by machine, on every part**

- A browser walks every scene at 390×664, 360×640 and 1280×720: the button is in the same place, the page does not scroll,
  nothing is cut off, no script error, axe is clean. `e2e/create.spec.ts` does it with a pretend account.
- No scene shows more than 80 words before a tap (the mock-up's worst is 85, "Where you're from").
- All-dice from any scene, for ten Roles and thirty ways, ends in a character the save accepts.
- Reload, Back and a second tab: nothing lost, no roll given twice, nothing granted twice.
- With 3D off, and with the figure's files blocked, every scene can still be finished.
- Saved characters and drafts from before still open in the roster, the Rap Sheet, the opening and Life.
- No request to a paid route from `/test-create` for somebody who is not signed in, and otherwise only the pictures they
  press the button for. From `/create`, the same and handle ideas.
- Nothing the player sees is a rule note, or names a rule that is ours to follow.

**Judged by looking.** Every pull request has a picture of every scene at phone and desktop size, beside today's page.

**Judged by the owner, playing.** Did you ever look for the button? Did a Role make you want to be it? Was any scene a chore?
How long did it take? The target of 12 to 15 minutes is a guess until then.

**Still not known**

- How the figure runs on a real phone. Its own notes say nobody has checked. Part 1 answers it.
- Whether the image service can keep the figure's face. Part 4 answers it, with the owner's go-ahead.
- Whether the GM makes good use of who you said you were. A test can show it is told; only play shows it is used. The owner's
  own play comes first, and a paid check only if that is not enough.
- Whether the numbers feel right: what an enemy leaves you, how often the person who pays calls. They are data, to be tuned.

## Questions for the owner

Each has a recommendation, and silence can mean "go with it".

1. The tragic love question goes, and the old flame turns up as a surprise. **Yes.**
2. The bad night is played, with real rolls. **Yes.**
3. A reroll keeps the better die. **Yes**, and after playing it, no: the new number stands.
4. A more dangerous enemy leaves you with something better. **Yes.**
5. What you want is tracked in Life with three rungs. **Yes.**

The ripperdoc's tab was a sixth. It is gone.

## Part 1, as built

The owner said "Build part 1", with yes to all five questions. It is `src/features/creator`, on `/test-create`.
Pictures: [a phone](character-creation/part-1-phone.jpg), [a desktop](character-creation/part-1-desktop.jpg), and
[the same pages today](character-creation/before.jpg).

- **Pictures that stand in for better ones.** Each new file in [the art list](character-creation-art.md) drops into its slot.
  - Role cards are today's ten Role paintings, cropped to the person. They wait for `moment-<role>`, still or moving.
  - The three ways show places from the pictures we already have. They wait for `way-<role>-<way>`.
- **The photo** was a frame off the live figure, taken on the player's own device. Part 2 has it painted (below).
  Without 3D it is a dark shape against the light, and the scene says to pick by name.
- **Six fixers move** once picked, from the films we already had. Part 2 made each of them loop.
- **Ten whole faces** to pick by name, beside the full editor behind Fine-tune. New faces are dealt their own hair, skin and features.
- **The dice in "How you look"** throw clothes, hair, face and manner together.
- **On its side** a phone has no room for a scene, so that scene scrolls. Upright, nothing does.

## Part 2, as built

The owner played part 1 ("overall LOVE IT") and said to start part 2, with four things to put right. It is on the same page,
`/test-create`, which now runs from the fixer to the story read back. Pictures: [a phone](character-creation/part-2-phone.jpg)
and [a desktop](character-creation/part-2-desktop.jpg).

**The four things**

- The selected fixer stays in close-up. Each gesture resolves into the next breath. The card and the corner portrait come from the same [loop](../tools/creator/fixerLoops.ts).
- Male, female and nonbinary are three people to pick from, instead of three words in boxes.
- The picture is painted by the image service, from a shot of the figure (`camera.ts`). Signed out, it is their outline.
- The last page is gone. The story is read back one card at a time, large, on its own picture, and then all of it on one page.

**What each answer does.** Everything is an answer on the draft, and the old Lifepath rows are filed with it, so the save,
the cast and the prompts read a complete character. What the cards promise, [part 3](#part-3-as-built) keeps.

- **Where you're from**: eight, over `origins.json`. The street's Skill is two levels on top of the points, never past 6.
- **Your people**: `your-people.json`. A dangerous enemy leaves something better, picked for whoever lost it.
- **What you want**: six, with three rungs each.
- **Your numbers**: 62 points already where your way of working wants them, or ten dice with two throws again. The new
  throw stands, and the points and the dice are both kept.
- **What you're good at**: eight things people say (`sayings.json`), three of them true. "Every Skill" has all of it.
- **The bad night**: three of them (`bad-nights.json`), two real rolls each, and a last choice with none. Losing the
  first leaves a scar on the figure, losing the second leaves a debt. It is played once.
- **Read back**: five lines, each to be put another way or struck out. A line in the player's own words is dropped when the
  answer under it changes.

**Different from the plan**

- The pictures are painted from scene 5 on, and not only the last one.
- A bad night is two rolls and then a choice with none: who saw, and what you do about it.
- What somebody is never without is read off their own face (a tattoo, a ring, a scar) instead of being asked.
- The last page, with everything on it, may scroll on a phone. Nothing before it does.

**Stand-ins.** Eight pictures of where you're from, six of what you want and nine of the bad nights show places the game
already has. Their prompts are sets 4, 5 and 8 of [the art list](character-creation-art.md); the nine were rewritten to match
the nights as written.

## Part 3, as built

The game keeps what the cards say, for a character who has the answers. Nobody can save one yet, so **it is first played with
part 4**. Somebody made on `/create` plays exactly as before, but for the one rule at the end of this. Picture:
[what you want, on a phone](character-creation/part-3.jpg), with made-up progress.

| The card            | What a campaign does with it                                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Where you're from   | The district is on their map, the street's Skill is on their sheet, and one organization starts a step colder.                                                                       |
| Has your back       | In a fight, or on a big job, they do the thing they are good at.                                                                                                                     |
| Wants you dead      | What they left is in the character's pocket. The danger sets how soon they move, and how often they are in a job.                                                                    |
| Pays you            | In the phone and warm. Some of the work on offer is theirs: they ring, haggle and remember. Whoever they are against is colder. A second fixer costs something with the first, once. |
| Supplies you        | A regular at a real shop, back room open, and a favor owed. Or one strange find and no shop.                                                                                         |
| The bad night       | A debt with a price on it, whoever saw, and what the character did about it, as things people remember.                                                                              |
| How you look        | +1, by name on the check card, when they talk to people somewhere their clothes belong.                                                                                              |
| The story read back | The Game Master and the first screen know it, in the same words, less whatever was struck out.                                                                                       |
| What you want       | A strip under the character's face and a card in Within reach: three rungs, what is done, and the one thing next.                                                                    |

**What you want**, up close. Every rung is read off something the game already records, on every load, and written down
once. It stays theirs if the friend cools off or the home is given up. The Game Master is told what it is and how far along
they are, and can never hand one over. Who wants in somewhere is asked whose door it is, once, and good work near that
organization is noticed there. Who wants blood finds them by asking around and winning, and is then told where they will be.
The last rung is a headline, something for the home, and people who have heard.

**Different from the plan**

- The want is a file of its own, beside `goals.ts` and not in it.
- Whoever gives up in a fight counts as finished with, like whoever goes down. Whoever runs does not.
- **Reputation 7 can be reached now, by everybody.** One job still goes as far as 6. Somebody already there who has a second
  night nearly as big is at 7. Before this nothing earned it, and the last rung of "A name" is Reputation 7.

**Checked.** A campaign is started in memory for every origin, friend, enemy at every danger, payer, supplier and bad night,
and what the card said is looked for (`startingLife.test.ts`). Every rung of every want is reached by all ten Roles
(`wants.test.ts`). A write that fails halfway, a second tab and a second load give nothing twice. **Not checked:** the changed
prompts have not been run with a real model, which costs money.

## Part 4, as built

`/create` is the new chair, and the old wizard is gone. Pictures: [a phone](character-creation/part-4-phone.jpg) and
[a desktop](character-creation/part-4-desktop.jpg), beside [what it replaced](character-creation/before.jpg).

- **The chair**: the campaign's own ripperdoc. Three jobs for every Role, or a part of the figure and one piece at a time.
  What it costs is said in Humanity and in eurobucks, and once a lot of you has gone,
  your friend says something.
- **What you carry**: six places to put things, already full. It packs itself for the Role, the way they work and what the
  chair left. Three swaps a tap away, and everything else on the full shelves.
- **Where you sleep**: three doors on the city's own map, any other door for the asking, and the first thing on the shelf.
- **The file**: the picture as they walk out, their people, what is in them and on them, and **Enter Night City**. Every
  number is a tap away. Or save them for another night.

**Going on file.** One check stands in front of it, and it names the scene that is missing something. The draft and the
picture are kept on the account as they go. A picture still being painted when they walk out goes on their file when it
comes. A picture that will not save holds the door once, and then lets them through without it.

**From before.** A draft from the old creator opens on the first scene it has no answer for, with whatever was rolled,
bought or picked. "Make them over" on a saved character takes them apart into the answers that would make them; the saved
one is not touched. Old characters open everywhere they did.

**Different from the plan**

- The way out is one button on the account and none on `/test-create`, where the last scene only starts over.
- Handle ideas are on the file, on a press, rather than beside the first name.
- Clothes that are not the Role's own come out of the same purse as everything else. Most cost little.
- A Netrunner in expensive business clothes can price themselves out of all three jobs. One piece at a time still works.

**Checked.** Ten Roles, thirty ways of working and six throws of all the dice each: every one goes on file, and what the
page said was in their pocket is what the campaign opens with. Every one of them, saved and made over, comes back as the same
person. Two browser walks (`e2e/test-create.spec.ts`, `e2e/create.spec.ts`) hold the button, the fit, the scan for faults,
the way through without a figure, and an account that says no at every step.

**Not checked.** No picture was painted by the real service and nothing was saved to the real site: that is the owner's
first evening. Nor has any of it been on a real phone.

**Stand-ins.** Seven doors (set 6 of [the art list](character-creation-art.md)), the clinic (set 7), and the 63 pieces of
chrome with no picture of their own, which are drawn as the part of the body they go in.

## What playing it found

The owner's list after making a character on the finished thing, 29 December 2026, and what was done.
Pictures: [a phone](character-creation/fixes-phone.jpg) and [a desktop](character-creation/fixes-desktop.jpg).

1. **The three pictures on the gender buttons were bad.** They are gone. The buttons are words, on the same cut plates as
   the STATs.
2. **A new character came up as the last one.** `/create` opened the newest unfinished draft. Now it is always somebody new,
   and everybody unfinished waits on the roster with a way to finish them and a way to throw them away. Beginning somebody
   new never writes over them. `/test-create` forgets when its tab is closed.
3. **The photo never shows the 3D figure.** It is their outline against the light, with more of the room, their Role and
   their way of working coming up behind it as they answer, and then the painting. Signed out, or if the painter cannot be
   reached, the outline is what stays. The figure's shot still goes to the painter so the painting looks like them.
4. **Names on the photographs are in marker**, as big as they will go on one line.
5. **The board of people too**, and the photo in the middle has the player's own name on it.
6. **What you want says what it means.** Each one has a plain line ("Get famous."), and each rung says what to do for it
   ("Reach Reputation 3. Loud jobs, big pay."), with the numbers the game measures by (`plain` and `how` in `origins.json`,
   filled in from `wants.json` by `wantSteps`).
7. **The STATs are the plates in the owner's picture**: a cut corner, the icon, the name, the number, and eight slanted
   notches.
8. **No arithmetic under a throw in the bad night.** It says whether they made it.
9. **A name is never broken in the middle of a word**, however long it is.

Found on the way and mended: dice that had been read lay over the bottom of the picture, and on the shortest phones the
last two STATs sat on the panel under them.

### The second list

After playing it again the same day. Pictures: [a phone](character-creation/second-phone.jpg) and
[a desktop](character-creation/second-desktop.jpg).

1. **The Role details** open on the Role's own moment, cut so the face is above the name.
2. **"Take another" is gone** from the photos. "Have it painted" is still there for a picture that never came.
3. **Who has your back is all good, and who wants you dead is all bad.** Who pays you and who supplies you keep both. A
   friend no longer asks for a promise on day one: that was their price, and it is out of the game and not only off the card.
4. **The board's labels are tape**, bigger, green for a friend and red for an enemy.
5. **Points and dice are pictures** (set 10 of [the art list](character-creation-art.md), with stand-ins until they come).
6. **A STAT is thrown by pressing it.** The button throws whichever are left.
7. **A reroll is the number you get**, better or worse. Dice already kept under the old rule keep the number they had.
8. **The bad night says what it is first**: one night from your past, you decide what you did, the dice say how it went, and
   what goes wrong stays with you. Every choice says what is at stake, and every moment ends on what you kept or lost.
9. **The chair says what there is to spend**, in the biggest type on it, and that a gun and armor are set aside and the rest is
   for gear and for living on. The liar line is gone.
10. **The chair is laid out like the owner's mock-up**: cut plates with what is in each part, and a line from the one being
    pointed at to where it is on the body.
11. **Where you sleep asks for one thing to keep there**, says it is free, and ticks the one you picked.
12. **"Every number" and "Save for later"** are plates, with an icon each.
