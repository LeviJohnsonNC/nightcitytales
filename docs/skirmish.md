# The fight

The owner, 24 December 2026: combat "just feels clunky and not fun yet". The aim is 10 out of 10,
like XCOM ("tense turn-based tactics collide with painful long-term trade-offs") and Syndicate
("the corporate-dystopia vibe, and the brutal attacks"), and the rules may change to get there.

After the first version: "the first combat I actually wanted to play again". After the second:
"love it!", go on to more toys and more enemies, gorier ("all the way, no settings to tone it down
needed"), grittier, and with injuries that last. That came in two halves: **the player's side** (ten
characters), and **theirs** (six new enemies and three places to meet them).

Then, with nobody playing yet, "I'm leaning towards you putting this into the main game". So **every
fight in the game is this one**, in Life and on jobs. [In the game](#in-the-game) says what that joins
up. The older board, with its own rules, was taken out in December 2026 at the owner's word. `/test-fight`
is still there: three places, no account, nothing saved.

Open the gauge beside sound to choose [Graphics](mobile-performance/REVIEW.md).
Auto reduces the work after a run of slow frames. Performance starts with a
lighter board and simpler shadows. Quality keeps the full budget. The apartment
shares this device preference. All three use the same combat results and controls.

See [Physical combat](physical-combat.md) for recoil, cover impacts, sprint trails and the injured stride.
[Combat gear](combat-gear.md) shows the new figures from both sides and how to replay the changes.
[Reading a fight](cinematic-combat.md) covers the threat markers, phone framing and
a repeatable check of the time from firing to choosing the next action.

## How it plays

- **Two actions a turn:** move, shoot, overwatch, hunker, reload, grenade. Swapping guns is free.
  Nobody shoots before the player has had a turn. Dropping somebody gives one action back.
- **Cover is half or full, and going round it beats it.** Somebody with nothing in the way takes a
  critical from an 8. Cover breaks.
- **Cover agrees with the eye.** Tall things stop a shot, and somebody beside one leans past it by a
  head (`sight.lean`) and no more. Something off the corner is half cover when the shot really
  crosses it. Whatever can be hidden behind is solid: nobody stands in a planter.
- **Pointing at an enemy says what a click will do:** the chance and damage, or what is in the way.
- **Every hit that lands hurts.** Armor takes its number off, never more than three quarters.
- **What they mean to do is on the board,** and changes as you point at a square. The rusher wants
  to be next to you, the gunner pins you, the flanker goes round.
- **The chance is shown before the shot,** the die as it fires, and the sum only under "Why 60%?".
- A hurt or staggered enemy beside you can be finished, with no roll.
- "One team" is three or four of them. "A bad night" is three, a warning at round 3 and two more at
  round 5.

Desktop: point and click, or keys (1 to 7, arrows, W and S for where to aim, Enter, Backspace, F, X),
and hold Space to hurry. Phone: tap a square once to see and again to go; tap a person, then the button.

## When it is about something

Winning is not always being the last one standing. A fight can have a goal (`engine/skirmish/goals.ts`,
`goals` in `skirmish.json`), shown at the top of the screen with what is left of it:

| Goal               | What it asks                                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------------------------- |
| Hold out           | Last a number of rounds.                                                                                    |
| Get something done | Reach a thing and work on it in time. A Netrunner or a Tech is quicker. Some can be shot to pieces instead. |
| Stop somebody      | They run for the way out, a little later than you would like.                                               |
| Get somebody out   | Both of you, to the way out. They follow by themselves.                                                     |
| A boss             | Three bars of Hit Points, and worse with each one gone.                                                     |

- **Done is done:** the fight ends there, whoever is still up. Too late is never the end of it. There is
  still getting out.
- **More of them may be on the way,** heard a round before they come in.
- **Somebody who came in person** (`until`) is a harder Stop somebody: they stay and fight till half of it is gone or they are
  the last one up, and then run. They take `tough` times what their sort can, more when the player isn't alone.
- **When it is the friend they came for** (`wanted`), it is the friend they go for before the player, and the top of the screen says so.
- **What a boss is about to do is marked on the floor** a turn ahead (`bosses.ts`). One comes down on
  where you were standing. The other runs everybody in the room off a box on their back, and gets them up
  again until somebody gets behind it.
- **Somebody who came with you** (`mate.ts`) has two actions of their own every turn. Tab, their picture or a
  click on them, and the buttons are theirs. Down is [not dead yet](#people-beside-you).
  No more than one, and never more than you can keep in your head.
- Six of the fights on `/test-fight` are these.

## People beside you

Whoever came along and whoever stepped in, the same way (`mate.ts`, `bleeding` in `skirmish.json`).

- **Nobody is lost to one roll.** Whoever goes down has three of the player's turns, shown over them on the board, and two the next
  time. The count is the only thing that kills them. It is in the saved fight.
- **Getting them up costs a turn:** both actions, or one from a medic. The second time they stay down, and live.
- **Walking out on somebody who is bleeding** asks once more first, and they die of it.
- **A move for two** (`pairs.ts`), once a fight, with somebody who would bleed for the player: both fire at one person, one holds
  them still, somebody's gun goes dead, or somebody gets to the player and patches both up. The chances are on the panel first.
- **A move of theirs** (`learned.ts`, `learned` in `skirmish.json`), once a fight, for a player who was there on a friend's own
  night. It is the friend's half of the move for two in the player's own hands, with nobody beside them: a free shot already
  lined up, a blow that takes somebody off their feet and ends the turn, HP back, or two guns stopped. Which one goes by what the
  friend is good at (`leftBy`). In 1,200 hard fights played alone by the computer it was worth 5 to 10 more wins in a hundred.
  `/test-fight?at=g2&learned=wirehead:Sam` tries one.
- **A ripperdoc's work** (`kick` in `skirmish.json`, `Turn.hurt`), for a player who was there on their ripperdoc's own night.
  Once a fight, what should have put the player down leaves them on their feet on 1 HP, and nothing puts them down before
  they have had another turn, with one action in it. A heart beside their HP says it is there. A Pain Editor goes first, and then this. Over 1,200
  ordinary fights played alone by the computer it won about 8 more in a hundred (the first version, with more HP and a whole turn, won 16).
  `/test-fight?at=g2&kick=Ana&hp=3` tries it.
- **They talk** (`banter.ts`, `people-fight-talk.json`): about this fight, and about what the two have been through.
- `/test-fight?at=g6&beside=Sam:trigger&told=1&knows=trouble,word&bleeding=2` shows all of it.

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
  standing ruins an arm, a leg or an eye three times in ten, after the book's Critical Injuries. It
  costs you for the rest of the fight and is on the report. On `/test-fight` it goes no further. In the
  game it lasts until your ripperdoc sees to it: 500eb and four hours, in the chair.

## What the room does

The owner: "Start on places that fight back now". What is standing about can be used, by either side.
What each kind is made of is `dangers` in `skirmish.json`, by how the thing is drawn, so every place
has whatever its own map has: 200 of the 203 there are have something.

| Kind     | What does it                                    | What happens                                                                     |
| -------- | ----------------------------------------------- | -------------------------------------------------------------------------------- |
| `blows`  | oil drums, a fuel pump, a generator, a stove    | goes up there and then, sets off what is near, and leaves fire                   |
| `cooks`  | a car, a motorbike, a camper, a boat, an engine | burns, and goes up as the next turn of whoever shot it begins: time to get clear |
| `burns`  | a fire drum, a stall, a back bar, a tent        | fire over the squares round it                                                   |
| `sparks` | a server, a vending machine, a wall screen      | jumps to everybody beside it, further in the wet, twice as bad for metal         |
| `tips`   | a shelf, a locker, a bookcase, a rack           | pushed over onto whoever is behind it, who loses their turn                      |

- **Shooting one takes an action and a round, and never misses.** Pushing one over takes an action and
  standing beside it.
- **Fire** burns for three rounds, two in the rain. Whoever stands in it or runs through it is alight:
  4 to 7 a turn whatever they are wearing, until they spend an action putting it out. It lights cars.
- **How to use it:** click on the thing, or press R ("Surroundings") for the next one that would catch
  somebody. The board shows every square it would reach and who is in it, yourself included, and a
  second click does it. Something nobody is near is not offered.
- **They use it too.** Somebody whose best shot is poor would sooner shoot what the player is beside, or
  push it over on them. It is over their head like any other plan ("Shoots the fire drum by you"), with
  the squares marked, so there is always a turn to move. They get out from beside something burning,
  go round fire, and put themselves out.
- **What it would do is worked out once,** by `falloutOf`, which the board shows and `fallout` in
  `room.ts` then makes happen. A test holds the two together over every danger at eight places.
- **In the campaign** it is written down as attacks by whoever set it off, with the thing as the weapon.
  Somebody caught by their own is put down to the thing itself. Shooting up the furniture is loud, and
  the city hears it.

## What you own

The owner asked what the fights did not support, and agreed to four steps. The first is **what you buy
works**: a box of ammunition was one bullet, a grenade from a shop was a bullet, and a shield, armor under
the skin and a Pain Editor did nothing at all.

- **Ammunition** is sold, packed and counted in the book's tens (`ammoTypes.ts`), everywhere it can be
  bought, made or found. A grenade or a rocket is one.
- **Nine kinds of grenade,** each what its box says (`grenades.kinds` in `skirmish.json`):

  | Kind             | What it does                                                                    |
  | ---------------- | ------------------------------------------------------------------------------- |
  | Frag             | hurts, and takes cover to pieces                                                |
  | Fire             | sets the floor and whoever is on it alight                                      |
  | Flashbang        | blinds, and stops anybody beside it                                             |
  | Smoke            | two rounds of it: 40 points harder to shoot into, out of or through             |
  | Teargas          | two rounds of it: blinds whoever is in it                                       |
  | EMP              | stops machines and the heavily chromed, jams everybody else's gun               |
  | Sleep            | anybody with four fifths of their Hit Points or less goes to sleep, others reel |
  | Poison, Biotoxin | straight past armor; nobody a Biotoxin finishes can be got back up              |

  With more than one kind, the Grenade button asks which (W and S, or a tap). `clouds.ts` is what hangs in
  the air, `grenades.ts` is what each does to somebody, and their plans allow for both.

- **A shield** takes whatever would have hit you, all of it, for its printed 10 HP. The blow that breaks it
  goes no further. Grenades and fire go round it, and it is out of the way while a gun or a blade takes both
  hands (`kit.ward`). Its Hit Points are beside yours. One you carried and lost is gone from your kit; a
  Popup Shield is there again next fight.
- **A stun gun** puts people out and leaves them breathing, like fists, clubs and batons.
- **What you swing is up to you.** The strike card lists every blade you brought and your fists, with the
  chance and the damage of each. Changing costs nothing.
- **Implants count everywhere,** old fights included: `bodyChrome.ts` over `body-chrome.json`, which is the
  book's own numbers. Skin Weave (SP 7) and Subdermal Armor (SP 11) stop shots by themselves, and add half
  as much again under a coat, which the book does not give. Grafted Muscle and the linear frames raise BODY, and so Hit Points and fists. With a Pain Editor
  nothing makes you reel, a ruined arm or leg costs you nothing, and once a fight what should have put you
  down leaves you on 1 Hit Point until you have had another turn.
- **Heavier armor is a bigger step each time** (`kit.armor`): a jacket takes 3 off a hit, a heavy armorjack 5,
  flak 7, Metalgear 10. All but the jacket cost REF, DEX and MOVE, as the book has it.
- **Being badly equipped is meant to be hard.** The owner, 25 December 2026: "I want the player to be
  motivated to buy gear and augments etc, so I don't mind if they feel weak in combat without this stuff."
  So the fights are not softened for somebody without it; what is bought has to be felt.

What is in a pocket, and the rest of the chrome, is [what you carry](#what-you-carry). INT, WILL and EMP
still change nothing here, nor does any Skill but the ones for attacking and those in
[what you know](#what-you-know).

## What a gun does

The second step: weapons and ammunition with character.

**What is in it.** A magazine is all of one kind. Press Reload and, with more than one kind in the bag, the
card asks which; what was in there goes back in the box. The numbers are `rounds` in `skirmish.json`, and
`rounds.ts` is what is loose, what is loaded and what a reload would be of.

| Round            | What it does                                                                          |
| ---------------- | ------------------------------------------------------------------------------------- |
| Armor-piercing   | armor does nothing, and cover comes apart twice as fast                               |
| Expansive        | half as much again to bare skin; armor counts double                                  |
| Incendiary       | sets alight whoever it hits, and does a little less by itself                         |
| Rubber           | puts people out and leaves them breathing                                             |
| Smart            | bends round cover and smoke, up to 30 points back; needs a Targeting Scope in the eye |
| Poison, Biotoxin | works on them for three turns, straight past armor (arrows and darts only)            |
| Sleep            | the wounded sleep, the rest reel (arrows and darts only)                              |

What each of the player's guns is loaded with outlasts the fight: `gunLoads.ts`, a campaign flag beside
the number the gun's own row already holds, so no migration. Life and the Counter reload with more of the
same first.

**The odd ones.** Each has a rule of its own (`guns` in `skirmish.json`, `streams.ts`):

| Gun                | What it does                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| Flamethrower       | never misses: everybody within 7 m down a widening line, whatever they are behind, and the floor |
| Rocket launcher    | a straight line, any distance, the biggest blast there is; the whole turn                        |
| Grenade launchers  | throw twice as far; the Cowboy U-56 puts the first one out for nothing                           |
| Railgun            | armor, cover and shields do nothing about it, and it goes through to whoever is behind; slow     |
| Malorian Arms 3516 | the hardest hit a hand can hold, and a second shot is as good as the first                       |
| Hurricane          | a shotgun that fires twice; reloading it is the whole turn                                       |
| Tsunami Arms Helix | five at a time, and it chews cover up                                                            |
| Crossbow, dartgun  | the only way to use poison, Biotoxin and sleep from a distance                                   |
| Microwaver         | cooks a machine or somebody full of chrome, and jams anybody else's gun; armor is no help        |
| Shrieker           | takes the next turn off whoever it hits, deafens everybody round them; armor is no help          |
| Air pistol         | acid: takes armor off them for the rest of the fight                                             |

Before the shot the card says what it would do ("Jams it", "Eats armor") and who else would have some of it.

**They have some of it too** (`lobs.ts`, `tactics.ts`):

- A gunner, a scavver, a cop, an enforcer or a pro may have one grenade: frag, fire, teargas or EMP. Two of
  them in a fight at most, never before the second round, and only when they have no better shot. It is over
  their head first, with the squares marked. It lands, lies there blinking, and goes off as their next turn
  begins, so there is always a turn to get clear. **Within a few steps of it, "Throw it back" (T)** sends it
  to whoever threw it.
- **The burner** walks up and sets fire to whatever you are behind. They are the one with a tank on their
  back: from behind, "Tank" is one of the places to aim, and it is the end of them and whoever is beside them.
  They are at the docks on a bad night.

**To try any of it:** `/test-fight` has a "Try something else" list under the ten people: any gun in the
city, with every round that fits it and one of every grenade. `?gun=railgun` does the same.

## What you know

The third step: Skills, Luck and Rank. Most of it happens by itself, inside the chance you already see.

- **Luck** goes on a shot, a blow or something said, before the die: a point is 10%, chosen on the corner of
  the card (`−`, `+`, or U) and only as far as it does any good. It is the same Luck the rest of the game
  spends, so what goes here is gone until a job is behind them.
- **Evasion** makes you harder to hit, by gun or by hand: 10% off for every 3 of DEX + Evasion past 9, up to
  30%. **Autofire** is what a burst is held steady with, not the gun's own Skill.
- **Hiding** (H) is one action, wherever none of them would notice. The button is there only when it would
  work, and pointing at a square says "You could hide here". How near somebody has to be to notice depends
  on what is between you and on DEX + Stealth: with none it takes a wall or a long way, and a good Stealth can
  do it behind a sofa. Then:
  - they go and look where one of them **last had eyes on you**, marked in violet, at a walk. Finding you is
    their whole turn, and the squares where they would are red;
  - what you do next is 20% surer and hits half as hard again, and gives you away;
  - or put somebody down by hand from within reach, if they have no more than 30 Hit Points left. Nobody
    hears it, and you are still out of sight.
- **Talking somebody down** (Y) is for the last of them standing, or anybody whose gun is on the floor. One
  go at each, by COOL and the better of Persuasion and Interrogation. It is easier when they are hurt, when
  they are looking down a barrel and when their friends are on the floor, and harder with people paid to stay.
  Whoever gives up kneels there with their hands behind their head, and the Game Master is told so.
- **Rank** makes the Role move grow at 5, 6, 8 and 10 (`roleMoves.ranks`), and its tooltip says what the next
  one adds:

  | Role      | 5                             | 6                          | 8                        | 10             |
  | --------- | ----------------------------- | -------------------------- | ------------------------ | -------------- |
  | Solo      | nothing off the aim           | each shot hits for 2 more  | twice a fight            | 5 more         |
  | Netrunner | five in the tank              | six, from 30 m             | turning somebody costs 1 | nine           |
  | Tech      | a tougher, straighter turret  | set down 7 squares off     | two turrets              | plated         |
  | Medtech   | a dose does more              | three doses                | more again               | four doses     |
  | Rockerboy | louder                        | twice a fight              | louder again             | three times    |
  | Media     | lit for 4 turns               | 10% surer of them          | 6 turns                  | 20% surer      |
  | Lawman    | better officers               | three of them              | in heavy vests           | four           |
  | Exec      | one action, not the turn      | somebody you have hurt too | two of them              | three          |
  | Fixer     | something bigger in the stash | a wider blast              | two shots in it          | bigger again   |
  | Nomad     | something heavier             | no action                  | heavier again            | nobody gets up |

`stealth.ts` is who would notice and where they look, `talk.ts` is what makes somebody listen, `knows` in
`skirmish.json` is what a Skill is worth, and `stage/unseen.ts` tells all three. To try it with a sheet of
your own: `/test-fight?at=g6&fight=The bouncer:pistol&stealth=8&evasion=8&persuasion=8&luck=5&rank=8`.

## What you carry

The fourth step: gear that did nothing, and the rest of the chrome that belongs in a fight. What has to be
used is under one button, Items (I), which is only there for somebody who has any of it. The rest just works.

| Under the button       | What it does                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------- |
| Airhypo                | 10 HP back for an action, once a fight                                             |
| Medtech bag            | the whole turn, 12 HP back, and up to 12 more in trained hands                     |
| Road flare             | 3 turns: whoever is in the light is 20% easier to hit and 10% worse at hitting out |
| Grapple gun            | up a line and down anywhere within 20 m, over people and furniture                 |
| Vials                  | free: poison or biotoxin on whatever you cut people with, for 3 cuts               |
| Popup Ranged Weapon    | a shot out of the arm, free, once a turn, three times a fight                      |
| Cybereye Dartgun       | one quiet dart, and the poison does the rest                                       |
| Popup Grenade Launcher | a frag grenade that does not come out of the bag                                   |
| Grapple Hand           | brings somebody out of cover to right beside you, reeling                          |

Flares and vials are spent. The others are there again next fight. Something that needs nobody pointed at
is used with one click.

**In a hand's place:** a Cybersnake strikes from three squares off with nothing in between, Vampyres stay
poisoned, and a Talon Foot kicks somebody back a square. All three are on the strike card.

**Always working** (`kit.traits`, `traits`):

- **Aiming:** a Targeting Scope on an aimed shot, TeleOptics a long way off, Image Enhance at somebody in
  cover. A shoulder mount keeps a shield up whatever is in your hands, and makes a ruined arm one of four.
- **Knowing:** Amplified Hearing or a Tactile Boost makes Overwatch surer, Radar and Sonar more so,
  and theirs at you worse.
- **Not caring:** Anti-Dazzle for flashes; a Level Damper or ear protectors for noise; Nasal Filters, an air
  supply or a mask for gas; Hardened Shielding for EMPs and netrunners; low-light eyes for the dark and smoke.
- **The rest:** Enhanced Antibodies heal half as much again, a Medscanner looks after wounds better, Skate
  Feet go two squares further, and a Voice Stress Analyzer helps to talk somebody down.

**The dark** is new with it: where the light really is `dark`, shots past 8 m lose 10%. Cops may now throw
flashbangs and gas, and the professionals flashbangs, so there is something for all that to be proof against.

`items.ts` is the button, `dim.ts` the dark and what lights it, `enlist.ts` what comes along, and
`stage/pockets.ts` tells it. A new item is a row in `items` and `kit.items`, a case in `items.ts`, its words
in `skirmishGear.ts` and its picture in `pockets.ts`; something always on is a row in `kit.traits` and one
line where it counts. Left out because they would do nothing in a fight: Toxin Binders, Olfactory Boost, Grip
Feet, Subdermal Grip, Interface Plugs, a Hidden Holster, Skill Chips, smart glasses, handcuffs, a flashlight
and glow sticks. To try it: `/test-fight?at=g6&fight=The bouncer:pistol&carry=airhypo,road_flare:3,grapple_gun
&chrome=popup_ranged,grapple_hand,cybersnake`.

### Two things to look for while shopping

[The shopping pilot](shopping-pilot/REVIEW.md) adds two single-use items to the ordinary
pockets. Both cost one action. A refused target costs nothing.

- **Rabbit** breaks a gunner’s pin on you or one visible companion. Everybody stays in place.
  It leaves other pins and Overwatch alone. The grapple gun still moves only its user.
- **Last Stop** braces thin steel cover on a free adjacent square. Either side can use or
  destroy it. `panels.ts` keeps exits and objectives accessible, and the saved board keeps
  placement and damage. On a saved win the player may recover surviving panels. Each one
  can be made into a table at Steve’s Shed once. A clean escape yields no panel.

The range at Toggle’s reuses `enlist` and `shotOdds` with the player's skills. The screen
uses the same cover as Last Stop. No campaign roll, shot, or inventory change occurs.

## In the game

| What                      | How                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------ |
| The player                | `enlist.ts` reads the character's own guns, armor, chrome, Skills, HP, injury and loose rounds   |
| A Solo's Combat Awareness | Precision is on every attack; Spot Weakness and Deflection are the first hit each way in a round |
| Everybody else            | `theOthers`, from the kind the GM or the job gave them. Bystanders run, hide or freeze as before |
| The place                 | the same saved map, with the ways out as squares (`exits.ts`)                                    |
| Their looks               | `lifeCast.ts`: dressed as the GM described them, in the outfits of [people.md](people.md)        |
| Keeping it                | `fightOps.ts`. Every turn is saved as it is decided, on the encounter's existing rows            |
| What the ledger says      | `fightLedger.ts` writes the `attack` and `death_save` rows settlement and the GM read            |
| The screen                | `CampaignFight.tsx`, over the page on `/play/:id`; `fightReport.ts` is the card after            |

- **It can be left and come back to.** The whole fight is on the player's own combatant row
  (`data.skirmish`), beside rows that say the same thing in the game's own terms, so no migration.
- **A save that will not go says so and waits.** Three tries, then "Try again". Sending the same turn
  twice is one turn. A fight that has gone on in another window offers to load it.
- **What is used up is settled once,** before the fight is closed: rounds, grenades, armor, injury.
- **Losing in Life** costs what it always did, and the Game Master says where they come round. **On a
  job** they come round on 1 HP with the job still to finish. **Dying** needs somebody who means to
  kill, and one roll of a d10 against BODY.
- **A fight saved on the old board** is let go of when it is opened: it blows over, whoever was playing is
  on their feet with at least 1 HP, nothing is charged, and one line in the story says so (`letGo`).
- `/test-fight?at=g2&fight=the bouncer:fists&crowd=few` puts any place's fight on that page, with no
  account.

## Who they are

Three places, each with an ordinary fight and a harder one. What is said of an enemy on the board is
what the engine has already decided they will do.

| Place                            | What is in it                                          | Who                                                       |
| -------------------------------- | ------------------------------------------------------ | --------------------------------------------------------- |
| Totentanz, a club                | booths, speakers, a bar; close                         | a gang: a blade, a rifle, a medic                         |
| Continental Brands, office tower | rows of desks, low; servers, a glass front; cold light | corporate security: a shield, two drones, and a netrunner |
| Heywood Docks, container yard    | tall containers and long lanes, at night in the rain   | bounty hunters: a sniper, a heavy, a flanker              |

Six of them do something nobody else does, and each has something that beats it:

| Enemy     | What they do                                                                 | What beats it                                                                                                        |
| --------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Sniper    | a red line on you this turn, the shot the next                               | getting out of the line, or hitting them                                                                             |
| Shield    | stops every shot from the front, walks up and knocks you out of your cover   | the legs, going round, a grenade, making them reel                                                                   |
| Heavy     | shoots what you are behind to pieces: the piece it will be is marked         | they are slow, and the turn after, the gun is too hot to fire                                                        |
| Netrunner | through any wall within 20 m: empties your gun, burns you, locks your chrome | finding them: they hide, and are weak                                                                                |
| Drone     | flies over the furniture, and what you hide behind counts for one step less  | one good hit                                                                                                         |
| Medic     | gets somebody back up, once each, and patches the others                     | killing them first, or leaving nobody to get up: the head, a sniper, a close shotgun, a blade, a grenade, a finisher |

Nothing comes off somebody who can still be got back up while a medic is there to do it. That, too, is
only the picture agreeing with the engine (`keep` in `director.ts`).

## Where it lives

| What                 | Where                                                                                                                             |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Numbers              | `src/data/rules/skirmish.json`, `houseRule: true`. None comes from the book.                                                      |
| Rules, dice, enemies | `src/engine/skirmish/`: `act(state, action, rng)` gives the new state and what happened, in order                                 |
| What a gun does      | `rounds.ts` (what is in it), `streams.ts` (a line of fire), `lobs.ts` (theirs, and sending it back)                               |
| The room             | `dangers.ts` says what would happen, `room.ts` does it, `schemes.ts` is them using it                                             |
| Chrome, Role moves   | `kit.ts`: what stops one (`chromeRefusal`, `roleRefusal`) and what it does                                                        |
| Hiding, talking      | `stealth.ts` and `talk.ts`; told by `stage/unseen.ts`                                                                             |
| What an enemy wants  | `foes.ts` for the ordinary ones, `tactics.ts` for the six above (`tricks` in the numbers)                                         |
| The places           | `clubFloor.ts`, `towerFloor.ts`, `yardFloor.ts`, each drawn as a map in text                                                      |
| What is said of them | `skirmishPlaces.ts`                                                                                                               |
| Telling it           | `src/features/skirmish/stage/`: `director.ts` plays the events, `troupe.ts` has the people                                        |
| Telling those        | `stage/special.ts` for yours, `stage/theirs.ts` for the six, `stage/hazards.ts` for the room, `stage/arsenal.ts` for the odd guns |
| Using the room       | `roomModel.ts` (what is worth pointing at), `SkirmishThings.tsx` (its marks and card)                                             |
| Who they are         | `skirmishCast.ts` (looks), `skirmishGear.ts` (words and buttons)                                                                  |
| The screen           | `src/features/skirmish/`                                                                                                          |
| Sounds               | [fight-sounds.md](fight-sounds.md)                                                                                                |
| People               | `src/features/skirmish/figures/`, see below                                                                                       |

The board, the lighting and the clothes are the game's own. A scene that gives the board a `stage`
moves its own people and camera.

## The people move

The [cast](character-models/REVIEW.md) uses the same fitted 3D figures as the apartment.
The smaller board meshes and closer camera angles share a skeleton.

- **The model comes from the look.** `likeness/models/design.ts` fits the head, hair, outfit and
  equipment. `tools/art/models/bake.ts` builds the meshes. The smaller `.fig` files still supply
  some props and markers and can cover a missing model.
- **The selected target** gets a portrait from the figure loaded into the fight. A hacked drone
  keeps its new colors. Short landscape screens keep the room for the commands.
- **`body.ts` is one person:** where each hand and foot wants to be (`moves.ts`, `gait.ts`), pulled
  there by springs, so they carry weight and overshoot. Feet stay where they were put.
- **`ragdoll.ts` takes over when they die.** They fall as they were hit, over what is there.
- **Limbs come off.** `stage/torn.ts` says what, from what hit them and where it was aimed, and
  `gore.ts` cuts the figure there, caps both ends and throws the piece. It is a picture only: the
  engine has already said that they are down.
- **Getting up again** is `rise.ts`: from however they fell to how they stand, one joint at a time.
- **The turret, the car and the drones** are figures too (`thing.ts`). The one that is an enemy flies
  by itself (`flying.ts`).
- **The ten faces** on the page are pictures of the same figures:
  `node tools/scenes/skirmish-faces.mjs` takes them again after a look changes.
- **`studio.ts` draws them all** on a picture of its own with WebGL 2, shadows included, and the board
  stands them up in the room, so sorting and lighting are still the board's.

Blood and fire are `stage/effects.ts` (flames are painted once by `stains.ts`, 16 frames of two kinds,
and stand among the furniture like people do), furniture in pieces is `shatter.ts`, and the blur and tilt of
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
- **How far somebody can get is `reach.ts`,** a quicker way to the answer `reachableTiles`
  (`engine/grid.ts`) gives. A test holds the two together. Every plan is made again whenever the pointer
  moves, so this has to stay quick.

## Checked

- Balance, by playing it with two simple scripted players, all ten characters in turn, 25 to 60
  fights for each number (so good to about 10 either way). Share won:

  | Player                              | Club | Club, bad night | Tower | Tower, bad night | Yard | Yard, bad night |
  | ----------------------------------- | ---- | --------------- | ----- | ---------------- | ---- | --------------- |
  | looks one step ahead                | 82%  | 70%             | 92%   | 58%              | 93%  | 95%             |
  | runs, shoots, wrong a third of time | 62%  | 19%             | 72%   | 24%              | 49%  | 28%             |

- In the game, the second of those players, at four places, 40 to 80 fights each. "New" is a
  character with one pistol, light armor and average Skills, alone:

  | Against                 | New  | A Solo with a rifle | New, left with an injury |
  | ----------------------- | ---- | ------------------- | ------------------------ |
  | one, bare hands         | 100% | 100%                | 0%                       |
  | bare hands and a pistol | 94%  | 100%                | not measured since       |
  | two pistols             | 85%  | 98%                 | 15%                      |
  | two pistols and an SMG  | 56%  | 93%                 | 21%                      |
  | three chromed boosters  | 40%  | not measured        | 16%                      |

- Again with things that burn and blow up in the room, 100 to 320 fights each: bare hands and a pistol
  98%, two pistols 90%, two pistols and an SMG 61%. No different, within what that many can tell.
- What buying something is worth: the second player again, alone against two pistols and an SMG with a
  heavy pistol and a light armorjack, and one thing changed. 45 to 170 fights each, so good to about 12
  either way. A few were measured before the last change to armor.

  | With                               | Won |     | With one grenade | Won |
  | ---------------------------------- | --- | --- | ---------------- | --- |
  | a medium pistol instead            | 27% |     | Flashbang        | 56% |
  | no armor                           | 43% |     | Poison           | 64% |
  | **nothing extra**                  | 58% |     | EMP              | 66% |
  | Skin Weave, and no jacket          | 59% |     | Sleep            | 72% |
  | heavy armorjack                    | 60% |     | Frag             | 81% |
  | stun gun                           | 64% |     | Biotoxin         | 82% |
  | Pain Editor                        | 65% |     | Fire             | 91% |
  | flak, Sandevistan                  | 69% |     |                  |     |
  | shotgun, shield, very heavy pistol | 74% |     |                  |     |
  | Subdermal Armor under the jacket   | 77% |     |                  |     |
  | implanted linear frame, Metalgear  | 80% |     |                  |     |
  | Wolvers                            | 82% |     |                  |     |
  | assault rifle                      | 86% |     |                  |     |

  Smoke and teargas are for somebody who thinks two turns ahead, which that player does not. A Fire
  grenade is the one to watch: it may be too good for 100eb.

- Rounds and odd guns, the same way, 83 to 113 fights each. Each gun is the only one they have, but for
  the air pistol, which goes with a heavy pistol. The player here gets things wrong as often as before,
  but no longer more often with a gun that has only one way to fire:

  | With                          | Won |     | With                | Won |
  | ----------------------------- | --- | --- | ------------------- | --- |
  | **heavy pistol, basic**       | 58% |     | air pistol as well  | 55% |
  | armor-piercing                | 71% |     | microwaver          | 65% |
  | smart, with a Targeting Scope | 76% |     | one rocket as well  | 80% |
  | expansive, incendiary         | 80% |     | shrieker            | 85% |
  | crossbow, basic               | 66% |     | flamethrower        | 86% |
  | crossbow, poison or sleep     | 68% |     | dartgun, every dart | 87% |
  | crossbow, Biotoxin            | 77% |     | Hurricane           | 90% |
  |                               |     |     | Malorian, railgun   | 95% |
  |                               |     |     | Tsunami Arms Helix  | 98% |

  Against three chromed boosters the microwaver takes 28% to 50%. The air pistol pays off a turn later,
  which that player does not think about. On the test page with the grenades and the burner in: club 91%,
  tower 93%, yard 58%, and on a bad night 43%, 55% and 30% (23 to 42 fights each).

- Skills, Luck and Rank, the same way again, 40 to 75 fights each unless it says otherwise, against 56% to
  69% with nothing extra:

  | With                         | Won |     | Rank                 | 4   | 8    |
  | ---------------------------- | --- | --- | -------------------- | --- | ---- |
  | 3 Luck, 6 Luck               | 82% |     | Solo                 | 78% | 96%  |
  | DEX + Evasion 18 (19 fights) | 95% |     | Rockerboy            | 61% | 100% |
  | hiding, DEX + Stealth 9, 12  | 68% |     | Lawman (19 fights)   | 42% | 58%  |
  | hiding, DEX + Stealth 15, 18 | 66% |     | Tech, Fixer (21, 29) | 48% | 52%  |
  | COOL + Persuasion 10, 14     | 55% |     | Medtech (16)         | -   | 94%  |

  Talking somebody down ends a fight sooner more than it wins one. That player gets little out of hiding
  whatever their Stealth, and less out of a turret or a stash than a person would. Rank 8 is meant to walk
  over three ordinary people with guns; it is what the bosses will be for.

- On a local copy of the whole game, with its real database functions and a scripted Game Master:
  won, lost, killed, walked out of, reloaded halfway, with saves refused and with replies lost; an
  injury mended; a job fight won and paid for, and one lost and carried on from; a car set alight, the
  page refreshed while it burned, and the blast after. Then two fights with a shield,
  smoke, a sword, a stun gun, Skin Weave and a Pain Editor from the character's own kit, one won and one
  lost, with a refresh halfway: what was used up came off the real rows. Then one with Luck on a shot, a
  refresh, and somebody told to give up who would not: the Luck came off the character once.
- Every aimed shot, piece of chrome and Role move by test, and whole fights by all ten doing anything
  at all, through the engine and through the director.
- Each of the six enemies' moves by eye, frame by frame, in a local browser.
- Desktop and phone by eye, an accessibility scan, and a whole fight by keyboard in a browser.
- Every shot anybody can take in the club: none goes through a tall thing or a wall.

NOT checked: whether this pass is fun, how smooth it is on a real graphics card or phone, and how the
new sounds sound.

Chrome's own software graphics (SwiftShader) leaves bites out of large pictures while the camera is
tilted. It is not the game: Mesa draws the same frames whole. Take pictures with Mesa
(`--use-angle=gl` under `xvfb-run`).

## Next

The owner plays it in the game. Typed ideas the fight reacts to are wanted, after the first cut.
