# Think Like a Game Master

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

The Dispatch office tests a specific promise. When a player says “I slip Luz the signed original and ask her to get it out through Staff while the guards are distracted,” the response should tell them what Luz would do, which exit she would try, and whether the guards are actually distracted.

## What changed

**The Switch** reads the courier, object and intended exit together. A direction to the courier can finish the same thought. A separate order for the player still needs a separate decision. If the exchange is visible, the player can preview a way to hide it first. The preview checks the people and geometry in the room. It cannot guarantee that anybody will still be there on the next turn.

**Refine idea** reopens the player's own words. Changing a draft resets unspent Luck and the preview. Editing a draft into a regular Move keeps the regular command out of the preview. Pinning keeps a suggestion locally across movement. Refresh discards unconfirmed suggestions. A successful check may tee up the next step. Nothing rolls automatically. The server still checks the encounter version and command ID.

**Alternative previews** separate a goal from an unavailable method. If the player suggests an outgoing mail tube, the room can offer a real courier. The two exits are separate choices. If the player wants Luz to hide the original in payroll envelopes, the room offers the player a plain sleeve and Luz a separate handoff. No invented props, remote sounds, automatic transport or forced deals.

| When the game hears                     | What the player gets                                                   |
| --------------------------------------- | ---------------------------------------------------------------------- |
| A supported plan                        | The actual method, target, stakes, odds and cost                       |
| An unavailable method with a clear goal | An explanation and previews to choose from, with no roll selected      |
| A blocked tactic                        | The reason near the top and alternatives that work here when available |
| A question or conflicting exits         | A free clarification and the original text to edit                     |
| A failed save with an outstanding die   | Retry the same roll, with editing locked                               |

The local rules cover familiar language. The authenticated classifier can propose a plan, mark unresolved parts, decline, or identify one of five goals for an unavailable method. Only the player's words supply a direction. A goal cannot supply an action, prose, an outcome or a new rule. The engine builds the choices, checks their requirements and rechecks the selected step at commit. The classifier still receives only the idea and the witness name. The wider GM path remains available via **Skip The Switch**.

![Two real courier routes for an unavailable delivery method, phone](think-like-a-game-master/routes.jpg)

## Reading the outcome

**Quick** is the default. It shortens routine movement, uses one camera composition for a crew arrival and reply, and keeps impacts and named reactions. **Full** gives them the longer timings. **Instant** goes to the last saved frame, as does reduced motion. Playback speed lives in this browser. On a phone open **Tools**. Skip and speed changes never resolve a command or unlock a stale board.

A character keeps their coat, head and colours through a four-pose walk. The more specialized impact and combat poses still use the existing art. A courier who escaped with the file is marked **File outside**. A safe crew member has a round and pickup. Other withdrawals keep their original reason. The settlement's loudness line says **shots at people** because it has always excluded cover damage and melee. No change to standing or pay.

![Luz made it out through Reception in round two](think-like-a-game-master/exit.jpg)

Once every Last Call arrival is recorded, no hostile remains and a living player has the turn, **Walk out** can finish the rescue. It shows a path to the nearest reachable pickup on the saved map. This is an uncontested scene exit, outside tactical movement. It saves the final square and the normal terminal report in a single versioned save. An early departure, a blocked path, a pending Death Save or a remaining hostile cannot take this shortcut. No SQL change.

## Local evidence

In a disposable campaign on PostgreSQL 16 and PostgREST, Chromium ran the normal player controls with local authentication and scripted Life and Job narration. Combat used ordinary dice. The initial pass on d97fae72 tried the eight reported ideas and a rewrite into Move, checked unchanged encounter rows and zero checks, changed playback speed and refreshed, then pinned the distraction and Staff handoff. The player reached the desk in one Move.

The test replaced a committed HTTP 200 with a 502. Retry posted the identical payload. One Conversation check, natural 6 with 3 Luck, caught both guards. A natural 2 with 2 Luck got the order to Luz in round two with no witnesses. Refresh preserved both rolls, Luck and the board. On 92f96293 Luz reported that Staff was blocked and got out via Reception in round two. The player followed in round three. One encounter ending, one settlement, 1,250 eb paid, 1,750 eb after refresh and the correct report back in Life.

The full suite passed on 92f96293 (5,287 tests, 408 files). The last change on f71ca8da groups three arrivals at one pickup and keeps the clear path visible. Both updated walk-out tests passed, for twelve desktop and phone Playwright cases across runs. The final revision also passed 61 focused tests, typecheck, scoped code formatting, lint with ten existing warnings and the production build with a chunk-size warning.

The live classifier evaluation stopped before any provider call because this environment has no OPENAI_API_KEY. Run `REPEAT=3 bun run eval evals/dispatch.eval.ts` with the provider configured. The browser pass above exercises local interpretation. It cannot establish the live model's accuracy.

### Playback timing

One local Chromium sample per setting with a 1382 × 721 viewport, software WebGL and no competing test workers. Each run published the same synthetic frames to the shipping queue and board. The timer ran from publication to the React layout with playback finished. The routine exchange had two moves and two misses. The rescue had three approaches and three spoken arrivals.

| View and sequence |    Full |  Quick | Instant |
| ----------------- | ------: | -----: | ------: |
| Scenic, routine   |  5.30 s | 3.87 s |  0.12 s |
| Scenic, rescue    | 10.39 s | 5.71 s |  0.14 s |
| Diagram, routine  |  5.00 s | 3.44 s |  0.05 s |
| Diagram, rescue   |  9.74 s | 5.07 s |  0.05 s |

These timings exclude the save, fetching current rows and input automation. One busy end-to-end turn in the disposable campaign took **21.6 seconds** under simultaneous typecheck and test workers. That turn included a reroute, an escape and two enemy moves and attacks. The hosted test still needs to time the wait the player experiences.

## Hosted playtest

After merge and publication, use new disposable campaigns, ordinary dice and the normal controls. Leave personal saves alone. Keep the Network log through refresh. Report what actually happened, including failed rolls and blocked routes. Do not force outcomes.

1. Start Quiet Inquiry, follow either lead, enter combat in the Dispatch office and open **Try something**. Leave **Skip The Switch** off. Before seeing suggestions, have a new player improvise an approach. Save the original wording, their intended effect and the first answer. Score exact matches, useful alternatives and clarification separately.
2. Preview the three examples below. Use **Refine idea** between them. Check the selected tactic and exit. No check, Luck, turn or position should change. A destination can be correct while the attempt is unavailable from this square.
   - “I quietly slip the signed original to Luz and ask her to get it out through the staff entrance while the guards are distracted.” Expect a Staff handoff. Check who can see it.
   - “I make a big show of grabbing an empty folder and heading toward Reception, hoping the guards will chase me instead of Luz.” Expect an empty folder toward Reception.
   - “I loudly announce that corporate security is coming through Reception and tell the guards they had better cover that entrance.” Expect fake backup at Reception. No real call.
3. Try a ringing Agent under the reception counter to divert attention, a courier via pneumatic tube, payroll envelopes through Staff, and a dispute over signing for a lost exhibit. Check limits and choices before selecting a substitute. Also try an escrow deal conditional on a notary, conflicting exits, a negation and a regular Move in the editor. No automatic substitutions. Include five new paraphrases and three ideas nobody gave you. Record which needed the classifier.
4. At the desk try a handoff when guards are watching. Inspect any proposed setup. Pin a distraction and handoff, move as needed, then confirm one step at a time. Allow up to 3 Luck for the distraction and 2 for the handoff. Verify the original destination and who can see the exchange at each step. If a bluff is blocked, try an available alternative. Watch each eligible guard. Check whether the actual exit or inside recovery matches the board, Journal and report. Refresh after a committed step. Finish and settle once.
5. Run Last Call. Compare the named crew with the pickups, roster and initiative. With a hostile present, leaving still takes normal movement. If all three get out and all opponents leave first, follow the clear route with **Walk out**. Verify one ending, pickup, fee and a clean refresh. If already at a pickup use the normal exit. Mark any branch you did not reach pending.
6. Time input to control return on routine and busy turns. Record save latency separately where possible. Try **Quick**, **Full**, **Instant**, Skip and reduced motion. Refresh to verify the preference. Check portrait 390 × 844 and landscape 844 × 390, then a real phone when available. Include the guard numbers, exit labels, reaction, Continue combat and preview footer in screenshots.

Return campaign links, exact wording, first interpretations, dice, timing, endpoint statuses, before/after/refresh values and any console errors. Which idea made you feel clever? Where did you have to translate it into the game's words?
