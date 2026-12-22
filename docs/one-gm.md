# One GM in Life

Since 22 December 2026, at **Xanadu, Club Atlantis and Woodland Park**, whatever
the player types in ordinary Life goes to one Game Master. There is no button, no
mode and nothing to confirm. The owner picked it blind over evenings and ordinary
Life on two nights of three ([results](../evals/oneGm/RESULTS.md)). Everywhere else
is ordinary Life until they have played it.

## A turn

1. **They type.** `gmTakes` (`life/gm/gmTurnOps.ts`) says whether it is the GM's: one
   of the three places, Life phase, no job offer open, no live Agent call.
2. **The GM hears all of it at once** (`answer.server.ts`): the people, rooms and
   prices written for the place, the character, their contacts, the last ten
   exchanges, and everything it made up before that still matters (`tonight.ts`).
3. **It answers with a scene,** or says `elsewhere`: travel, shops, rent, repairs and
   sleep need the game's own hands. Nothing is written, and ordinary Life takes the
   same words.
4. **When something is at stake** it stops on the instant before, and names the Skill,
   who resists, what winning gets and what losing costs. The player rolls on Life's own
   card, Luck and odds included.
5. **What was won is settled first,** then a second call writes what came of it from
   what is really in their pocket. If that call fails, the roll and winnings are kept.

## Who owns what

| The GM                                     | The engine                                                              |
| ------------------------------------------ | ----------------------------------------------------------------------- |
| Scenes, strangers, opinions, plans, gossip | Prices, always off the menu                                             |
| Which Skill, what winning and losing mean  | The dice, the odds, who is good at resisting                            |
| "small" or "decent" money in a won roll    | How much, and a limit per day                                           |
| That the player put money on it            | The figure they typed, won or lost                                      |
| The name of a small thing changing hands   | Whether it may be kept: never a weapon, armour, chrome or anything dear |
| "moments", "a while", "an hour"            | Minutes                                                                 |

The figures are in `src/data/rules/life-gm.json` (`houseRule: true`). They are guesses
and nobody has playtested them. Money leaves the character only at a menu price or an
amount the player typed, apart from a small tip.

What it makes up about somebody is stored on the narration that made it true
(`gmNotesEventData`) and folded back out on every later turn. There is no table and no
migration. The private profiles stay on the server: only the answer reaches the browser.

## Not yet

- No fight can start this way. The fight at Xanadu belonged to evenings.
- It does not know what happened in evenings played before it.
- Job offers and trouble that comes looking for the player still arrive in ordinary Life,
  which at these places means a typed turn never draws one.
- People do not yet act on what they remember between visits.

## Changing it

The rules it writes by are in `life/gm/prompt.ts`; raise `ONE_GM_VERSION` with them.
Check with practice material and never with the three scored nights:

```sh
OUT=$PWD/evals/results/oneGm ONE_GM=live VISIT=practice GMS=life \
  bunx vitest run --config vitest.evals.config.ts oneGm
```

`VISIT=hands` covers stealing a named thing, paying, handing something over and leaving.
`ONE_GM=offline` checks the wiring for nothing.

`VITE_LIFE_ONE_GM=0` and a rebuild puts evenings and their button back. The evening code
stays until the owner has played this and says it can go.
