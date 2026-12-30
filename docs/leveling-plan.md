# Leveling up, all the way up

A plan, written 2026-12-30 at the owner's request. **Nothing here is built.** Checked against the code at `c4b4b8f5`.

## What it is for

Of the game's reward loops, leveling up is the weakest of the main ones: a 4 out of 10 today. The aim is that a player finishes
a job, picks one of two things to be better at, and takes the next job because they want to use it.

You do things. You get better at the way you do them. You choose how. The next job is where you try it.

## What is wrong with it today

| Found                                                                                                                                                                                                                              | So                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| **It is far too slow.** Saving every point for it, Rank 5 comes after about 9 jobs and Rank 10 after about 80.                                                                                                                     | Rank 5 after the first job, Rank 10 after about 17.                  |
| **Half of all Skill raises do nothing when shooting.** A fight counts half of what a character is above or below 12, and rounds it. With REF 8, Handgun 6 to 7 is 10% surer, 7 to 8 is nothing, 8 to 9 is 10%, 9 to 10 is nothing. | Every Level does something the player can point to.                  |
| **A Netrunner can't go up at all.** Their Rank is "not for sale yet", though their move in a fight already has four better versions waiting.                                                                                       | Everybody goes up.                                                   |
| **There is nothing to choose.** Each Role's move gets better at Ranks 5, 6, 8 and 10, in one order. Two Solos of the same Rank have the same one.                                                                                  | Two cards at every Rank, and you take one.                           |
| **Many Ranks change nothing outside a fight.** An Exec gets something at two of the six, a Fixer at three.                                                                                                                         | A Rank always has something in it.                                   |
| **Ranks and Skills fight over the same points.** Saving for one means going without the other for months.                                                                                                                          | Ranks come by themselves. Points are for Skills.                     |
| **The reward is a form.** After a job the player says how they played, from two lists, and presses a button. A paid model gives a number from a printed table. Then the number waits on another screen.                            | It is counted for them, from what happened, and they see it at once. |

What is good and stays: a Skill Level is worth 10% on every roll outside a fight, and any Skill can be learned.

## The climb

**Rank comes by itself,** from all the Improvement Points a character has ever earned. Spending them doesn't slow it down.

| Rank | Points earned in all | About which job | In the book |
| ---- | -------------------- | --------------- | ----------- |
| 5    | 20                   | 1               | 9           |
| 6    | 80                   | 3               | 20          |
| 7    | 160                  | 5               | 32          |
| 8    | 260                  | 8               | 46          |
| 9    | 390                  | 12              | 62          |
| 10   | 550                  | 17              | 80          |

The jobs are worked out from the awards the pacing simulator assumes, 20 to 50 a job, with nothing for quiet weeks. With Skill
raises beside them, that is about ten new things in seventeen jobs. Today it is four or five.

**At every Rank there are two cards, and you take one:**

- **One from your Role.** More of what only you can do.
- **One from how you've been playing** since the last one. The game already reads this off your fights, because the enemy uses it.

| How you play        | A card, for example | What it does                                                         |
| ------------------- | ------------------- | -------------------------------------------------------------------- |
| From a distance     | **Both eyes open**  | An Overwatch shot is as good as any other                            |
| Up close            | **Next**            | Put somebody down by hand, and you get that action back, once a turn |
| Things that blow up | **Easy throw**      | The first grenade in a fight costs no action                         |
| Never alone         | **Hold on**         | Whoever is with you has a turn longer on the floor                   |
| Talking             | **One more word**   | The first time talking fails before a fight, it doesn't count        |
| Not being seen      | **Never here**      | The first thing on a job that would have been noticed isn't          |

**What makes it a choice.** Both cards say exactly what they do before you take one. The one you turn down is gone until you are past
Rank 10. From there you go on, about every four jobs, and get back what you turned down. There is no last reward.

**It is a scene.** After the job, over their own picture: what they did, the bar filling, then the two cards. It waits if they
close the game. Nothing covers it with numbers.

**What points are for.** Skills, at today's prices. Next to each: what the next Level does for this character, in a fight and out
of one, before they pay.

**How points are earned.** Finishing the job, and then what really happened on it, each kind once a job: a fight won, a fight talked
down, nobody ever knew, a word kept, everybody brought home, something hidden found out, an idea of their own that worked. Loud and
quiet are worth the same. The list is shown, so they know what counted.

## Rules for the cards

1. **A new thing to do, or a rule bent. Never just a bigger number,** apart from the Role upgrades that exist already.
2. **It uses something the game already does,** checked in the code before it is written. No card promises what the Game Master would
   have to make true.
3. **At most two cards add a button in a fight.** A Solo with one piece of chrome can already have a dozen across the screen. The
   rest change a button that is there, or always work.
4. **One good sentence each.** If it needs two, it is the wrong card.
5. **Same picture, same name, everywhere:** the scene, the fight, their sheet.
6. **The game deals them.** The Game Master can't give one, take one or hint at one that isn't there.

## The parts

### Part 1: three Ranks that matter

Everybody, up to Rank 7. The Role cards here are the upgrades each move already has, so nothing new is written for Roles yet.

- Rank by itself. Points counted by the game. The form goes, and with it one paid call a job.
- The scene with the two cards.
- Twelve cards for the six ways to play, two each. Somebody who only ever does one thing gets their second most used way third.
- Every Skill Level counts in a fight. The Level that doesn't make you surer makes a good hit more likely instead, past the top of
  the scale as well.
- Every raise says what it does, before it is bought.
- Points already earned count. Whoever has some gets their cards one after another. Ranks already bought are kept.

**Done when**

- Played 600 times with the game's own numbers, the first card comes after the first finished job every time, and the third by job 6 in
  nine out of ten.
- Every Skill used in a fight changes something at every Level from 1 to 10, for every STAT.
- No card wins more than 10 in 100 more fights than the card it is dealt against, over a few hundred made-up fights. One that does is
  changed.
- At Rank 4, fights are exactly as hard as now. At Rank 7 they are won no more than 10 in 100 more often against the same people.
- Two tabs or a reload give nothing twice. A campaign from before opens as it was.
- The cards fit a phone, in the scene and in a fight.
- **The owner plays three jobs and says whether they stopped to think about a card, and whether they wanted the next one.** If not, it is
  fixed here, before sixty cards are written.

### Part 2: only you

Two new cards for each of the ten Roles, five Roles to a pull request, starting with whichever the owner plays.

- **One that splits the move in two.** The Solo's shot at everybody could become three shots at one person. After this, two of the same
  Role stop looking alike.
- **One for outside a fight,** through something the game already has: a way round known when a job starts, an edge or another try before
  a fight, something nobody noticed.

**Done when**

- Each Role's two paths both win, within 10 in 100 of each other, and need different places to stand and different things in the bag.
- Each outside card changes something the player can see on a job, tested in the real turns.

### Part 3: the top, and past it

- Ranks 8 to 10. A third card for each way to play, the biggest one.
- Past Rank 10, what was turned down.
- **The city notices.** What they are known for is on the Rap Sheet, and the enemy gets ready for it. The Game Master is told, so people
  can mention it.
- Work gets harder with them, so a Rank 10 fight can still be lost.

**Done when**

- A career of 40 jobs always has another card less than six jobs away.
- Against the hardest work, a Rank 10 character on their own still loses some, measured.
- No mix of cards wins everything. A few thousand made-up characters with random cards are played to look for one.

## What could go wrong

| Risk                                          | What is done about it                                                                                                                                                 |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fights get easy                               | Measured at every part, before and after. The computer plays worse than a person, so its numbers are only good for comparing                                          |
| One card is always right                      | The same measuring, and one of each pair is always outside the Role                                                                                                   |
| A shotgun up close already beats almost all   | Looked at in part 1. No card can be judged while one gun wins 99 fights in 100                                                                                        |
| Sixty cards nobody notices                    | Twelve first. The rest only if those work                                                                                                                             |
| People play for the points                    | Each kind counts once a job, and quiet pays what loud does                                                                                                            |
| The game counts worse than a model reading it | It can't tell a clever line from a dull one. It can tell that an idea of the player's own worked. If the owner misses being told how they did, one line can come back |

## Kept out

- Streaks, daily rewards, and anything that is lost by staying away.
- Skills that rise by using them. That rewards doing the same thing a hundred times.
- More Hit Points, or better STATs. A shotgun should stay frightening.
- Levels for other people. How close they are is their climb.
- A skill tree. Two cards, one choice.

## For the owner to settle

1. **Much faster than the book, and Ranks for free?** `PRODUCT.md` says growth is "real, slow", so this changes it. Recommended: yes.
2. **The game counts the points, and the form goes?** Recommended: yes.
3. **Is a card you turn down gone until past Rank 10?** Recommended: yes. If it comes straight back, it was never a choice.
4. **Which Role first in part 2?** Recommended: the one you play.

## How we will know

1. **Free, every part:** the checks above, a run through the real turns with written replies, and screenshots at desktop and phone width.
2. **No paid runs in parts 1 and 2.** Part 3 tells the Game Master something new. One check there, only if the owner agrees to a price.
3. **The owner's play:** did you take a job to try a card? Can you say what your character is good at without looking?
4. **Other people,** after part 2. Whether it brings anybody back can't be shown by tests.

## How it is made

- The deal is decided in `src/engine/` from plain rows, over one data file (`houseRule: true`). What was taken is one ledger row. What is
  owed is worked out from the `ip_awarded` rows and never stored.
- **No migration.** `spend_ip_on_role_rank` takes a cost of 0, one Rank at a time, and `award_improvement_points` takes any ten from 10
  to 80, which is what the game's own count gives.
- Ranks live on the character and cards on the campaign. A character who starts a second campaign at Rank 7 picks their three again.
- Ways to play come from `habitOf` (`engine/feud.ts`), with not being seen added. It looks at a stretch of play instead of five fights.
- Role upgrades are `roleMoves.ranks` in `skirmish.json`. `roleMoveOf` asks which were taken instead of what Rank somebody is.
- A fight takes its cards in through `pocketsOf` and keeps them with the fight, as it does what a friend taught them (`learned.ts`).
- Skill Levels in a fight are `skilled` (`skirmish/enlist.ts`). `careerSim.ts` learns the new climb, so the pacing stays tested.
