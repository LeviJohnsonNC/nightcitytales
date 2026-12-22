# One GM in Life

Since 22 December 2026 whatever the player types in Life goes to one Game Master,
wherever they are standing. There is no button, no mode and nothing to confirm. The
owner picked it blind over evenings and the old Life narrator on two nights of three
([results](../evals/oneGm/RESULTS.md)), then played it at three places: "I LOVE it. [...] I'm
ready to commit to this."

## A turn

1. **They type.** `liveTurn` rolls whatever the city rolls first (somebody coming over,
   work on the wire, whether their name means anything) and gathers what is true.
2. **The GM hears all of it at once** (`askFor` in `life/gm/gmTurnOps.ts`, `gmPacket` in
   `answer.server.ts`): the place and its people, what is around, the character, their
   contacts, what is arriving tonight, the last ten exchanges, and everything it made up
   before that still matters (`tonight.ts`). Xanadu, Club Atlantis and Woodland Park
   also have written people, rooms and a menu. Everywhere else has its keepers,
   walk-ons and everyday prices, and 57 of them have a real floor plan (`placeLayout.ts`):
   its rooms, what stands in each and which opens onto which.
3. **It answers with a scene and what that scene needs done.** `asLifeTurn` puts that in
   Life's own terms and `applyResponse` settles it, so a trip, a night's sleep, a shop or
   a call works the way it always has.
4. **A trip is two scenes.** It writes the leaving, the engine moves them, and it is asked
   again on the other side with the rest of what they typed. Both halves stay on screen.
5. **When something is at stake** it stops on the instant before, and names the Skill,
   who resists, what winning gets and what losing costs. The player rolls on Life's own
   card, Luck and odds included.
6. **What was won is settled first,** then a second call writes what came of it from
   what is really in their pocket. If that call fails, the roll and winnings are kept.

## Who owns what

| The GM                                     | The engine                                                              |
| ------------------------------------------ | ----------------------------------------------------------------------- |
| Scenes, strangers, opinions, plans, gossip | Prices, off the menu or the everyday list                               |
| Which Skill, what winning and losing mean  | The dice, the odds, who is good at resisting                            |
| "small" or "decent" money in a won roll    | How much, and a limit per day                                           |
| That the player put money on it            | The figure they typed, won or lost                                      |
| The name of a small thing changing hands   | Whether it may be kept: never a weapon, armour, chrome or anything dear |
| Where the player said they are going       | Whether there is a way there, how long it takes, where it ends          |
| When tonight's job gets mentioned          | Whether there is one, what it is, what it pays                          |
| That the player took it, or pushed on it   | That their own words say so (`saidYes`); every roll and new term        |
| How somebody's trouble walks in            | Whose, what is behind it, and that it walks in once a day               |
| "moments", "a while", "an hour"            | Minutes                                                                 |
| Which room they are in                     | Which rooms there are, and the doors between them                       |

The figures are in `src/data/rules/life-gm.json` (`houseRule: true`). They are guesses
and nobody has playtested them. Money leaves the character only at a menu price or an
amount the player typed, apart from a small tip.

What it makes up about somebody is stored on the narration that made it true
(`gmNotesEventData`) and folded back out on every later turn. There is no table and no
migration. The private profiles stay on the server: only the answer reaches the browser.

What is really behind a contact's trouble (`reveal` in `arcs.ts`) is shown to it on one
kind of turn only: the player typed something while that trouble is the current one.
Dealing with them is also what puts the fact on their dossier, so the two agree.

## Not yet

- No fight can start this way. The fight at Xanadu belonged to evenings.
- It does not know what happened in evenings played before it.
- People do not yet act on what they remember between visits.
- "Suggest actions" is still written by the old narrator (`lifeSystemPrompt.ts`).

## Changing it

The rules it writes by are in `life/gm/prompt.ts`; raise `ONE_GM_VERSION` with them.
Check with practice material and never with the three scored nights:

```sh
OUT=$PWD/evals/results/oneGm ONE_GM=live VISIT=practice GMS=life \
  bunx vitest run --config vitest.evals.config.ts oneGm
```

`VISIT=hands` covers stealing a named thing, paying, handing something over and leaving.
`market`, `job`, `trouble`, `truth` and `standoff` are ordinary places: shops and trips, a
job offered and taken, a friend's trouble, and staring somebody down.
`ONE_GM=offline` checks the wiring for nothing.

`VITE_LIFE_ONE_GM=0` and a rebuild puts evenings and the old narrator back. That goes
once fights can start here.
