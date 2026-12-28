# The Game Master Listens

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

## Start blind

Send **only [the blind brief](understand-what-i-mean-blind.md)** to a fresh tester.
Use the same protocol as #491 for comparison. Get the ten frozen sentences,
the intended result and acceptable compromises, each complete first response
and the separate correction transcript back before sending the second brief.
Keep each tester’s score separate. Seek three unfamiliar humans and actual
phones alongside agent testing. Report any prior exposure.

Target at least 6/10 exact, 9/10 exact or useful, 75% recovery among misses
and clarifications, and zero unintended executions. If there are no misses
or clarifications, recovery is unmeasured. Aim for 8.5 or better for fun
and overall combat, 7.5 for creativity. Keep Quick medians below three
seconds for routine turns and six for busy rescues.

## What to publish

Publish client and server functions together. Existing Drizzle 0036 suffices.
No new SQL. The model still needs a server-side provider key. The browser
never receives the key. No new saved fields, rolls, prices or bonuses.
Draft text stays in the current review and pinned proposal. A saved check
records the actual tactic and participants in the existing ledger.

## How a pitch becomes a ruling

- Quiet Inquiry uses a shared reading of who acts, who hears the pitch,
  who benefits, and what the player wants to change. Study, an invented
  visual decoy, a private tip and the claim that no exchange happened can
  be recognized before an early planner takes the request. Ordinary orders
  retain their existing routes. Last Call checks a named worker is present
  before offering a protective play.
- A new method can come back from the authenticated GM as a proposed
  technique with two verbatim excerpts, the method and intended effect.
  Quotes must be present in the current input and the technique must match
  the aim. The model supplies no new rules or free-form ruling text.
  The engine offers existing actions and explains any compromise. A player
  can accept one, correct the plan or dismiss it. The normal preview still
  checks sight, memory, state and costs before a separate confirmation.
- A decoy can use a prop as part of the empty-folder trick. The player
  still picks a lure exit. No inventory, forged credentials or real order
  appear. Denying a handoff cannot erase a sighting. A correction to
  observation clears the prior conversation and any follow-up order.
- The change focuses on the Dispatch office. It does not turn Life into
  an encounter or create a universal physics simulator. A rejected model
  interpretation can still lead to a local suggestion. Record the source
  displayed by the game. HTTP success alone says nothing about accuracy.

## Directed tests after the blind report

Use the original disposable account, normal signed-in Chrome, Quick playback,
normal dice, no Luck. Eight campaign starts maximum **including** the blind
one. Use normal controls only. Keep network logs across refreshes. Exclude
tokens, cookies, IDs from other accounts and personal saves. On an unexpected
commit or save error, stop that path and refresh once to establish the saved
truth. Never replay a POST, force a roll or alter data.

1. Reopen the blind office on the player’s turn with the original at the
   desk. Compare position, round, movement, Action, HP, Luck, file and Journal
   before and after each cancellation. With **Skip The Switch** off, try
   these separately in **Try something**.
   - “I want to read their body language for a clue about which of them is
     paying attention to Luz’s desk.” Expect Read the room and Human Perception.
   - “I turn my pockets inside out in front of the pair of them to convince
     them nothing has changed hands yet.” The game should explain why it
     cannot erase a sighting. Inspect the alternatives without rolling.
   - “I scrawl a bogus signature on my shopping list and flash it like the
     prize so their eyes follow the wrong sheet.” Expect the visual bluff.
     Supply a destination in a reply. A blocked sightline is legitimate.
   - “I give Ganger 2 a false lead that the signed order is waiting at
     Reception.” Check the named listener, destination and honest obstacles.
     Change to Staff, then Ganger 1. Ask for a public page and verify the
     audience change is disclosed before accepting it.
2. In a protection draft for Luz, change the wording to the observation
   request. Also try replying to a conversation with “No, I’m trying to
   learn something. I don’t want them to notice me.” Verify the fresh
   reading, earlier wording, no obsolete second action and no spend.
   Check veto, cancel, pin and reopen. With the original in your own hands,
   a second-folder trick should give a reason instead of implying two originals.
3. Invent five more ideas after learning the controls. For each, record the
   actual wording, source, displayed method and goal, intended listener,
   available compromise, what would happen, response time and one natural
   correction. If an AI-assisted ruling appears, compare both excerpts with
   your own sentence. Verify a suggestion requires a selection before a roll.
   Count model, local and fallback outcomes separately. Do not rescore the
   blind sample. Unknown source stays unknown.
4. Commit a legal corrected tactic once. Compare preview, roll, turn cost,
   witnesses and one matching Journal entry. Refresh without taking another
   action. Verify unchanged state and no repeat interaction. Finish the Job,
   verify one settlement, payment, IP and return to Life. Run the
   [six established regressions](understand-what-i-mean.md#directed-follow-up-after-the-blind-report)
   and compare a successful or failed distraction with the next guard turn.
5. In [Last Call](https://nightcitytales.lovable.app/combat?playtest=last-call),
   help a worker still on the floor. Once they are safe, ask to distract
   the enforcer so that same worker can escape. Expect an explanation,
   no false pickup, no selected substitute and no resource change. Rescue
   the others and compare route, knowledge and settlement after refresh.
6. Check 390 × 844 and 844 × 390 with a long correction. Dismiss with the
   close icon. Check keyboard, rotation, history, recipient, exits and
   confirmation access. Separate emulation from hardware. Record at least
   five routine and five busy Quick handovers when possible. Time input
   interpretation separately from playback.

Return the original blind file, verbatim transcript, screenshots, campaign
links, timing samples, observed rolls and HTTP statuses, before/after/refresh
tables, ratings and the three highest-impact defects. Mark unobserved outcomes
pending. State which planned action felt most like your own idea.

## Engineering evaluation

The opt-in [private proposal replay](../evals/README.md#replay-ten-private-office-proposals)
keeps the test set out of production and out of the prompt. It measures
whether the intended move or a permitted compromise survives with the
expected audience and destination. It runs all ten first turns before
a reply and reports provider errors separately. It cannot grade whether
the player felt heard.

Run the known routes and then the metered proposal checks in an environment
with a configured provider.

```sh
DISPATCH_ROUTES_ONLY=1 bun run eval evals/dispatch.eval.ts
REPEAT=3 bun run eval evals/dispatch.eval.ts
```

A request to help an absent worker, a normal order and a rejected suggestion
must all remain distinguishable. For future misses, record the first planner
that opened, its attribution, the meaning retained or lost, and whether any
legal tactic could have accomplished the original aim. Keep missing mechanics
separate from misunderstandings.

## Published results

The #492 agent chose **Secure the evidence** at The Hard Part, went directly
to disposition and stopped the blind pass. There was no blind sample.
That path is a valid peaceful resolution. The next brief distinguishes it
from entering combat, and the Job button now describes the consequence.

Directed testing reached ten expected first previews. Of five further
informed ideas, one was exact and one received a useful alternative.
One of the remaining three recovered with a reply. The tester reported 24 unchanged cancellations, five settled Jobs,
8/10 overall, 7/10 creative freedom, 6/10 conversational recovery and 6/10
mobile usability. Quick medians were 2.46 s for eight Inquiry handovers and
3.73 s for six Last Call handovers. These are agent observations.

The largest misses came **during a revision**. A decoy became a page, a
requested public page lost the selected exit, the dispatcher became the
carrier when the player wanted to take the file, and a replacement worker
was ignored. Pay comparisons, separate lure and escape exits, an already
spent observation and dismissal during a slow reply also need coverage.
See [The Game Master Remembers](the-game-master-remembers.md) for the
regression plan. A live-provider HTTP response alone cannot tell which
part of an interpretation failed.
