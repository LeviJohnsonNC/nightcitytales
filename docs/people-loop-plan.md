# People, all the way up

A plan, written 2026-12-29 at the owner's request. **Nothing here is built.** Each part is its own pull request and
waits for the owner to have played the one before.

## What it is for

Of the game's reward loops, people have the most room left: about a 5 out of 10 today, and the one most able to be a 10.
The aim is that a player closes the game thinking about somebody, and opens it to see how they are.

You do things with somebody. They let you further in. That changes what the two of you can do. Then they need
something bigger.

## What is wrong today

Read from the code on 2026-12-29 at `1cbc5ef8`. The parts are good. The climb between them is missing.

- **It is nearly over on day one.** Feelings run from -3 to 3 and most of what they open is open at 2. A friend starts at 2
  (`STARTING_DISPOSITION`), so they already come on big jobs for free (`crew.free`) and step into fights (`life-fight.json`).
- **Help earns a feeling and little else.** Each of the six has one story of three stages (`arcs.json`). Seeing it through
  moves how they feel. Nothing new opens that the player can use.
- **One story, then none.** After it, somebody goes back to single moves off the world tick.
- **Little is at stake.** Somebody who comes on a job and goes down is carried home.
- **What is waiting is easy to miss.** Promises and plans with a day on them are kept, but nothing shows them as the player
  stops for the night.

## The climb

Four steps, in words. The enemy has their own (part 4).

| Step                     | How it is reached                                    | What it opens                                     |
| ------------------------ | ---------------------------------------------------- | ------------------------------------------------- |
| **You know them**        | You have met                                         | What they do today, unchanged                     |
| **They trust you**       | Two different moments together                       | One thing they do for you, theirs alone           |
| **They'd bleed for you** | Four different moments, their own trouble among them | A move the two of you have in a fight, and an ask |
| **Family**               | You were there on their night (part 3)               | Something of theirs that stays with you for good  |

**A moment** is something that happened, and each kind counts once for each person. So the way up is doing different
things together, and doing one thing twenty times gets nobody anywhere.

| Moment                            | Where it is already written down                                                |
| --------------------------------- | ------------------------------------------------------------------------------- |
| You saw their trouble through     | Their story, on their own row                                                   |
| You kept your word to them        | `people_remember`                                                               |
| You found out something they hide | What is known of them, on their own row                                         |
| They had a good evening at yours  | `home_visit`                                                                    |
| You stood in the same fight       | The fight's own record                                                          |
| You finished a job together       | Partly: the job knows, but its receipt does not name them. Part 1 adds the name |

**Nothing anybody has today is taken away.** The friend picked at creation still comes along and still fights.

**It is not a second dial for feelings.** `PRODUCT.md` forbids one, and it is right. Feelings stay the only measure of how
somebody feels, and still go up and down. A step is history: what the two of you have been through. It is worked out from
the rows above, never handed out by the Game Master, and written down once when reached. If somebody goes cold on
you, what they opened is shut until you put it right. The step is not lost.

**A step is a scene.** Nobody gets a bar filling up. Once it is earned, the next time you are with them they say or do
something that shows it, the Game Master plays it, and the card arrives after.

## What they open

The city's rule for favors holds: access, time and a hand. Never money off, and never a die the Game Master can give.

| Who          | When they trust you                                                                     |
| ------------ | --------------------------------------------------------------------------------------- |
| Friend       | What they are good at, once a week, outside a fight: patched up, let in, a lock seen to |
| Fixer        | One true thing about a job before you say yes                                           |
| Ripperdoc    | Opens the door to you at any hour                                                       |
| Landlord     | A week's grace on the rent, when it is needed                                           |
| Old flame    | Where somebody you are looking for will be                                              |
| Somebody met | A way in at the place they belong to                                                    |

## The four parts

### Part 1: the climb

- The four steps, counted from what is already recorded, so campaigns already going start where they should.
- The scene when somebody reaches one, and the first thing each of them opens.
- **A page for each person:** their face, what the two of you have been through as a short list of real moments, what they do for
  you, and a hint at what would bring you closer. It replaces the bare number.
- **"Tomorrow":** when the character goes to bed, or a job is wrapped up, one line about the nearest real thing waiting:
  somebody expecting you, a promise coming due. Only what is already on the books. If there is nothing, it says nothing.
- Third step shown as there, and not yet reachable. No step a player can reach may open nothing.

Done when: a new campaign's friend can be brought to "They trust you" inside about three jobs, using at least two
routes that need no fight.

### Part 2: side by side

- The third step, and with it a move for two, once a fight, for each of the four things people are good at.
- They talk in fights, about this fight and about you.
- They can be hurt so that it lasts: out for some days, somewhere you can visit. What you do about it is remembered.
- They can die for good, if the owner says so (below). Never from one unlucky roll: they go down first, and there is time
  to reach them.

Done when: losing a turn to save somebody is a real choice, and a fight with them feels different from one alone.

### Part 3: their night

- A big job about one of them, for each of the five who aren't the enemy. They bring it to you and they come along. It is
  built on the engine every big job uses, with several truths and several endings, some of them bad.
- Family, and what they leave you: something you learned from them that is yours even when they are not there, and
  something for the home.
- A second story for everybody, so nobody runs dry after the first.

Done when: every ending can be reached, by the same random play the big jobs are held to. Secrets stay out of docs, chat and
pull requests, because the owner plays these fresh.

### Part 4: the one who wants you dead, and everybody else

- The enemy climbs too. They learn how you fight and what you care about, and come better each time. It ends one of three
  ways: beaten, at peace, or on your side.
- People met by chance can go up the first two steps, so a bartender the player liked can end up mattering.
- People know each other: what you do for one gets round to another.

## Kept out

- **Streaks, daily rewards, timers on real days, and people hurt because the player stayed away.** The pull is wanting to know.
  In-world days only pass when the player plays.
- **More of everybody.** The city still moves one person a day at most.
- **A crew to manage.** One person at a time comes along, as now.
- **Romance.** A good idea for later, with its own plan. It would be thin squeezed in here.

## How we will know

1. **The owner plays it.** After each part: who did you think about after you closed it? Did you do something for somebody that
   was not for the reward?
2. **Free checks.** Every step can be reached by every kind of character. Nothing is given twice. A step that opens nothing
   fails the tests. A run of made-up campaigns says how many jobs each step takes: about 3, 7 and 12 to aim for. Those
   three are guesses until somebody has played.
3. **One small paid check** after part 1, only if the owner says yes to the price first: whether the Game Master plays the
   scene when somebody lets the player in.

## How it is made

- `src/engine/` decides steps from plain rows, over one data file (`houseRule: true`). Reached steps are ledger rows, as
  `want_reached` is. Part 1 needs no migration.
- What somebody opens goes through the function that already moves that thing (rent, healing, appointments, jobs).
- The Game Master is told the step in words, what was shared, and that it can give neither. The packet has a hard
  ceiling (`packetBudget.ts`), so this replaces lines rather than adding to them.
- Fights read it through `pocketsOf` and `lend`, as everything else about the player and their partner is read.
- Biggest risk: a lot of writing. Six people for each of six roles is 36 voices. Part 1 writes by what somebody is, with a
  line of their own only where a scene turns on it.

## For the owner to decide

1. **Can people on your side die for good in your fights?** Suggested: yes, after they go down and nobody reaches them. It is
   what makes the rest matter.
2. **Steps in words, and no number?** Suggested: yes. Show what you have been through, and hint at the next thing.
3. **Can everybody reach the top?** Suggested: yes, with no cap. Time already makes the player choose.
4. **Can somebody on your side turn on you?** Suggested: yes, but only over things you did, and with a warning you could have
   answered.
