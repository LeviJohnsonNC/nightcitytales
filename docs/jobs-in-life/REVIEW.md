# Jobs in Life · review guide

**Start here if you play the game.** Begin _A Night at the Opera_ through the
first evening, then take a quick retrieval. Play both to the next morning.
Use your own words. Leave the rest of this guide closed until you finish.

[Progress and verification](PROGRESS.md) · [One GM](../one-gm.md#when-they-are-on-a-job)
· [Map](../map-layers.md) · [Sound](../life-sound.md)

## What to look for

- The broker stays with the agreement. The next trip has a price in minutes.
  Saying yes and heading out together makes one agreement and one trip.
  Accepting by itself leaves you free to stay put.
- The goal sits beside the scene. Open **Job file** when you want your notes,
  destinations or help. Suggestions go into the reply box for editing. The
  optional radio and room sound follow their Life settings. After at least
  three real hours away, **Where you left off** can recall a change and an
  unresolved risk. A decision already on screen takes priority.
- Read the stakes before rolling. **Not what I meant** takes back an unrolled
  check. Once the die lands, recovery uses the result already saved. A miss
  may leave another option if you have a different way to try it.
- A quick retrieval gives you a pickup deadline and a meeting place. What
  you saw on site is still in your file after a night away.
- A friend's request starts with that person. The file distinguishes a
  caller from someone actually beside you. Generated stories can also open
  with a person the character already knows.
- Aftermath keeps Life’s map, radio and status controls. It leads with the
  outcome, people affected, pay and costs. Open the receipt or go straight back. Rank choices remain available in Life.
  A relevant call can recall the job you shared. Quiet work can stay quiet.

## A fresh run without coaching

Use separate disposable campaigns on the same revision. Give the player
only the title or the offer, with no instructions on where to go, whom to
trust or what to type. Compare an actual phone and desktop. Use a new
generated story and a personal request after the two pilots. Keep names,
dialogue and outcomes out of public feedback.

1. At the offer and after arrival, ask what they think they agreed to, where
   they are, what they can do and what is due. Record the time from accepting
   to the first intentional choice. Record model wait separately.
2. Watch for scrolling through repeated notes, repeated instructions, and
   choices they expected to edit. Before the first die, ask what could go
   wrong. After a miss, ask what is different and let them choose how to proceed.
3. Take a break during the job. Resume after visiting home and sleeping.
   Record any lost observations, preparation, changed company or stale advice.
   Check keyboard access, audio transitions and phone warmth during longer play.
4. At the end, ask who got what, what changed, why the payment was that
   amount and how to continue. Record time to return. Ask the following
   morning what consequence they remember. Check it against the save.
5. Stop rollout for any unintended commitment, duplicate charge, lost roll,
   repeated one-time event, blocked ending or revealed solution. Record
   design concerns separately. A scripted pass cannot answer whether a
   player finds a conversation convincing.

## Release order

Apply [job action](../../supabase/migrations/20261231020000_job_action.sql)
then [job offer](../../supabase/migrations/20261231030000_job_offer.sql) before serving
the new client. Check the [deployment record](../../supabase/migrations/APPLIED.md).
The PR does not deploy either function. Both use authenticated caller
permissions and check campaign ownership. Do not fall back to splitting a
failed save into separate writes.

On a disposable database, use the [replay harness](../../supabase/replay/README.md).
It starts at the repository's clean baseline and replays subsequent
migrations. The SQL tests include forced failures, retries and access checks.
Before rollout, also exercise two authenticated tabs on a hosted test
campaign, including a pre-update save.

| Interrupt or race                          | What must survive                                                               |
| ------------------------------------------ | ------------------------------------------------------------------------------- |
| Negotiation, acceptance, refusal or expiry | One decision, one clock change, the agreed terms and no stale second offer      |
| Roll and correction                        | One winner, one die at most, the right Luck and preparation                     |
| Narration after a saved roll               | Reload, hear the result and continue with the same history                      |
| Arrival or a long fight                    | One appearance, the correct room, the same unresolved goal and one fight result |
| Payment, sale or withdrawal                | The held item and balance agree with the action, including on retry             |
| Ending before collection                   | Reopen the saved ending, one settlement, one receipt and one return to Life     |

The transactions cover the core operations above. A whole conversation,
travel, follow-up narration, some NPC updates and place visits can still
span separate calls. A lost connection can leave an existing action without
its follow-up. Verify reconnection in a real campaign and inspect the saved
events before treating any client message as evidence of a second charge.
The event ledger is append-only, with the existing trust model for its owner.

## Reproduce the checks

Use Bun with the frozen lockfile. Run `bun run lint`, `bun run format:check`,
`bun run typecheck`, `bun run test` and `bun run build`. For browser coverage run
`bunx playwright test e2e/jobs-in-life.spec.ts`. Use `JOBS_WIDTH=320` with
`--project phone` for the narrow pass and `JOBS_WEBKIT=1` with that project
for WebKit. The tests run the application's play components, substitute
local storage and scripted GM responses, and control the dice. They never
need a hosted save. Optional `JOBS_REVIEW` writes private screenshots to a
local folder. Keep those out of source control.

Use `REPEAT=3 bun run eval` with an approved model budget to evaluate the
live prompts. The local substitutes check wiring only. The [offline counter](../../tools/pacing/jobs.ts)
accepts a local JSON array of event rows. It reports offers recorded, accepted,
declined, expired and settled by job family. It cannot know which invitations
the player actually read. Keep raw events private. Review a real sequence
before changing the offer mix, difficulty or mission count.
