# Character creation, rebuilt

A plan, written 2026-12-28 at the owner's request. **Nothing here is built.** It waits for the
owner's word. The clickable mock-up is linked from the pull request; the paste-ready image prompts are in
[character-creation-art.md](character-creation-art.md).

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

## The flow

Four acts, fifteen scenes, each made to fit one screen on a phone. (Today is eleven steps, which are fifteen pages once
the five story chapters are counted.) The target is 12 to 15 minutes for a first character and under a minute for all
dice. That target is a guess until somebody has played it.

**The chair** is what every scene shares: the place behind, the fixer's line at the top, the scene in the middle, the
photo clipped to the corner, and a bar along the bottom. The bar holds Back, how far through the four acts you are, a
die, and the one lit button. When something is missing the button says what ("Pick who wants you dead"). Enter presses it.
The step list and the second pair of buttons go; the acts on the bar open the list for jumping back.

### Act one: the meet

| Scene           | What the player does                                                                                                                                 | What it does in the game                                                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1 The meet      | Picks one of three fixers. As now, with the voice line louder and the button under it.                                                               | Your fixer, as now.                                                                                                                        |
| 2 Who's asking  | Handle (dice for ideas), gender, age. A real name is optional. The photo in the corner is a silhouette.                                              | Handle, `identity`. Everybody can use your name from here on, starting with the fixer.                                                     |
| 3 What you do   | The carousel stays. One moving picture, one line, and three things only this Role can do. "Tell me more" has the rest.                               | Role. The three are moves the engine already runs.                                                                                         |
| 4 How you do it | Three ways to be that Role, as full pictures (`skill-presets.json`, already written).                                                                | Saved. Suggests STATs, sets Skills, lays out the kit, suggests chrome, picks the first quick job's flavor, and the GM is told.             |
| 5 How you look  | The figure, full height, turning. Ten complete outfits, hair, face and four ways to carry yourself. Then **take the picture**: the first real photo. | Clothes on the figure everywhere. Where you fit and where you stand out (below). The way you carry yourself is told to the GM in one line. |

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
- Each outfit has two or three kinds of place where it belongs and as many where it does not, read from the place tags the
  atlas already has. Dressed for the room is a named edge on the check card when you talk to people there; dressed wrong is
  one against you, never more than one either way. `standoff.json` `shows` already does this for some styles
  before a fight; this is the same list, asked in more places.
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

- **Has your back.** Each friend brings one thing they can really do: come on a big job, talk somebody down, put you up,
  hear things first. They start at +2, so they step into a fight (`stepsIn`) and come along on a job for nothing. The
  price is that they ask for things too: one promise on the books from the start (`people-remember`). The Role's old
  partner question is this person.
- **Wants you dead.** The enemy comes with a danger rating and **something you walked away with**. A grudge (●) leaves
  you 200eb. Somebody looking for you (●●) leaves you a real gun or a piece of chrome. Somebody who will come
  themselves (●●●) leaves you about 1,000eb of something good, and their first move is in the first ten days. It sets
  how far along their own story starts (`arcs.ts`) and how often they are in your jobs (`nextJob.ts` `tiesFrom`). The
  Role's "who's gunning for you" is folded in here.
- **Pays you.** The answer to "if local fixers send me clients, we should actually do this". One of: a second fixer, a
  gang, a company on the quiet, or the neighborhood. They are the one who calls: their jobs come up in their part of town
  with their people in them, and they start warm. The price: whoever they are against starts cold, and a second fixer
  is something your first one notices. What a job pays stays with the job tiers.
- **Supplies you.** A real shopkeeper, out of the 26 in the city who sell gear. You start as their regular with the back room open and
  they will hold something for you without a deposit. The price: they expect a favor back, once. "Nobody. I scavenge" is
  a fourth choice: no shop, and one strange find to start with.

The tragic love question goes. The person does not: one of the city's old flames is still dealt, quietly, and the player
finds out in play.

**What you want.** A name (Reputation 3, 5, 7). A door that locks (move up, own it, own a good one). Blood (find them,
face them, end it). The inside (one organization, from stranger to one of theirs). The truth (what is hidden in one
district, all of it, then in print). Nobody left behind (somebody at their best with you, a big job where everybody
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
nothing to run, and doubles as the first lesson in how a roll works, before anything is at stake. Three to start with,
eight in the end, picked by the enemy and by where you are from. Losing a roll never blocks it; it costs something and
moves on. "Let the dice tell it" skips to the outcome. The second photo is taken the morning after.

**The story so far** stays, and becomes the ending of the act. The fixer reads your file back as five cards, one at a time,
each with its picture and under 25 words. Any line can be struck out or rewritten. The call that writes it is the one the
player has today, asked for five short beats rather than a page, and what is on the cards goes to the GM.

### Act four: the street

| Scene              | What the player does                                                                                                                                                                                          | What it does in the game                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 12 The chair       | Your campaign's real ripperdoc, with a face and a voice. Tap a part of the figure, or take one of three jobs: **keep your soul, some work, more metal than meat**. Chrome appears on the body as you pick it. | Chrome, Humanity, EMP, as the book has them. The doc is somebody you have met.                         |
| 13 What you carry  | Your kit is laid out already, as pictures. Tap a slot for three swaps. One purse. The full shelves are one tap away.                                                                                          | Gear, ammunition, cash. What is not spent is in your pocket.                                           |
| 14 Where you sleep | One question: which door is yours. Three addresses on a small map, one already picked. Then the first thing you put on the shelf.                                                                             | Home, rent, district. The thing on the shelf is in the room (`most_valued_possession`, already wired). |
| 15 The file        | The last photo, your board, the fixer's verdict, and one button: **Enter Night City**.                                                                                                                        | The save, as now.                                                                                      |

**The trade, made visible.** As Humanity goes, the figure gains metal, the light in the room goes colder, the photo loses
warmth, and the numbers are said in human terms: "reading a liar: 7 in 10, now 2 in 10". Your friend has a line about it.
A package worth more than the purse can be put on the doc's tab, up to 1,000eb: a debt to a person, held by
`people-remember`, not a loan with a rate.

**One purse.** The book's 2,550eb for gear and chrome. The printed kits for the ten Roles, chrome and 500eb cash
included, come to 2,520 to 2,810eb, so starting from a laid-out kit is fair. (Five Netrunner programs were not priced in
that.) The separate clothing money and the "money about to evaporate" panel go with the 90 buttons.

**Homes** need new pictures: what you see when you open the door, painted, one for each. The 3D rooms stay in the game.

### The photo

Three generated pictures, as today, out of the same budget of six, so it costs no more than now. They stop being one picture
that gets less blurred. They are three different photographs, and the earlier ones stay clipped behind.

| When             | What it is                                                             |
| ---------------- | ---------------------------------------------------------------------- |
| 2 Who's asking   | A silhouette against the door. Drawn by the page, costs nothing.       |
| 5 How you look   | **First photo:** a grab off the camera over the fixer's door.          |
| 11 The bad night | **Second photo:** the morning after, hard light, whatever it left you. |
| 12 and 13        | The live figure, in what you just bought. Costs nothing.               |
| 15 The file      | **Third photo:** the file picture. Chrome, clothes, kit, lit properly. |

All three come from the same face: the figure's own look is written into the prompt and the first photo is the reference for
the next two if the image service allows it. Today's guessed age goes.

## What stays the book's

| Kept as printed                                                                                                                                | Bent, and why                                                                                                                                                                                         | Gone from creation                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ten Roles at Rank 4. 62 points, 2 to 8. Ten dice on the Role's own table. 86 Skill points, none past 6. 2,550eb. Humanity, HP and Death Saves. | Two rerolls (the book has none, we had one). Lifepath tables become pictures with effects. An outfit in place of 800eb. One street Skill in place of a free language. The enemy leaves you something. | Streetrat and Edgerunner as separate doors. Cultural origin. The language question. The tragic love question. Rolling how many friends you have. |

## How it is built

No migration is needed. New answers ride in the general Lifepath JSON the way `castPlan` and identity do, and a new
character is saved as `complete_package`, which the database already allows.

- **Answers with effects** are one data file, `src/data/rules/origins.json` (`houseRule: true`), and one pure module,
  `src/engine/origins.ts`, that turns answers into what a new campaign starts with: standings, one flag at one shop, one
  or two `people_remember` rows, inventory lines, where an enemy's arc begins. `ensureCast` and `start_campaign`'s
  caller apply it. Nothing new is stored that can be worked out from the answers.
- **What the GM is told** is one line, "Who they are", built from the way, the bearing, the origin, the want and the five
  cards, under its own cap in `packetBudget.ts`. It changes the prompt, so `ONE_GM_VERSION` goes up. A real check of it is
  a paid run: ask first.
- **The want** is three more kinds of goal in `engine/goals.ts` read from events that exist. That file says it is a
  price list and not a quest board. This bends that: the player picks it, once, and the engine only measures it. The owner
  should say yes to that on purpose.
- **Reused as they are**: `presetEntries`, `checkOdds`, `deriveStats`, `loadoutHumanity`, `fixerCandidates`,
  `castCandidates`, the likeness editor, `Turntable`, `HaggleScene`'s dice, `itemArt`.
- **Goodwill still never buys a die, a DV or a price.** The clothes edge is not goodwill, and is capped at one.
- **Old drafts** open on the first scene they have no answer for. Rolled streetrat drafts keep their numbers. Saved
  characters are not touched; "edit as new" fills in what it can.
- **Dice are never fished.** Rolls, rerolls spent and the throw itself stay on the draft through every door.

## In what order

Five parts, each its own pull request, each playable and mergeable alone. The owner plays between them.

1. **The chair.** One way through, the new order, name and age early, the single button, one screen per scene on a phone,
   old drafts carried over, and every small thing in "Found on top" that is only a fix. Scenes not yet rebuilt keep their
   old insides.
2. **You.** The Role moments, the three ways as pictures, the look scene on the live figure, ten outfits and what they do,
   three different photographs.
3. **Your past, for real.** Eight origins, the four pins, the want, everything they do in the game, and the GM knowing.
4. **What you're made of.** Points or dice, the three things people say, three bad nights, the file read back.
5. **The street.** The ripperdoc's chair, the kit, the door, the file.

Art lands whenever it is ready. Every picture has a named slot and a stand-in, so nothing waits for it.

**Done means, for every part:** each scene fits 390×844 without the page scrolling except where a list is the point; the
button is in the same place on every scene; no more than about 80 words before anybody taps for more; every answer kept
has a test that shows what reads it; all-dice reaches a legal character from any scene; axe is clean; nothing the
player sees names a rule that is ours to follow.

## Questions for the owner

Each has a recommendation, and silence can mean "go with it".

1. The tragic love question goes, and the old flame turns up as a surprise. **Yes.**
2. The bad night is played, with real rolls. **Yes.**
3. A reroll keeps the better die. **Yes.**
4. A more dangerous enemy leaves you with something better. **Yes.**
5. The ripperdoc will put up to 1,000eb of chrome on the tab. **Yes.**
6. What you want is tracked in Life with three rungs. **Yes.**
