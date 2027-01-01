# Jobs in Life · review guide

**Start here if you play the game.** Begin _A Night at the Opera_ through the
first evening, then take a quick retrieval. Play both to the next morning.
Use your own words. Leave the rest of this guide closed until you finish.

[Progress and verification](PROGRESS.md) · [One GM](../one-gm.md#when-they-are-on-a-job)
· [Map](../map-layers.md) · [Sound](../life-sound.md)

## What to look for

- The broker stays with the agreement. The next trip has a price in minutes.
  Saying yes and heading out together makes one agreement and one trip.
  Accepting by itself leaves you free to stay put. With an offer waiting,
  answer a different caller, a guest or a seller. A short “yes” or “no”
  should stay with them. Give the broker your answer in the scene.
- The goal sits beside the scene. Open **Job file** when you want your notes,
  destinations or help. Suggestions go into the reply box for editing. The
  optional radio and room sound follow their Life settings. After at least
  three real hours away, **Where you left off** can recall a change and an
  unresolved risk. A decision already on screen takes priority.
- Read the stakes before rolling. **Not what I meant** takes back an unrolled
  check. On a job, pressing **Roll d10** saves the throw and any Luck you
  spent together. In a contest this includes both rolls. Open **Roll details**
  and inspect the die. A recovered result should agree with the first throw.
  A miss may leave another option if you have a different way to try it.
- A quick retrieval gives you a pickup deadline and a meeting place. What
  you saw on site is still in your file after a night away. At the meeting,
  ask where to deliver the item. Check that you still have it. Then say
  exactly what you want to do with it.
- A friend's request starts with that person. The file distinguishes a
  caller from someone actually beside you. Generated stories can also open
  with a person the character already knows.
- Accept at home. Switch from **Scene** to **Your place** while writing a
  reply. Edit it there and switch back. A paid shift should stay unavailable
  in both views. Leave for the first stop and check the change of scenery.
- Open your status and **Character** during a job. Read the sheet and close it
  without losing a half-written reply. In Aftermath, **Sheet** opens the same
  character. **History** should show the job and the payment you just saw.
- Aftermath keeps Life’s map, radio and status controls. It leads with the
  outcome, people affected, pay and costs. Open the receipt or go straight
  back. Rank choices remain available in Life. A relevant call can recall
  the job you shared. Quiet work can stay quiet.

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

## Code review

1. Follow an agreement through [WorkOffer](../../src/features/life/WorkOffer.tsx),
   [JobShell](../../src/features/life/JobShell.tsx) and
   [AftermathLead](../../src/features/play/AftermathLead.tsx). Compare that path
   with the [scripted campaign checks](../../e2e/jobs-in-life.spec.ts).
2. Check the [player's words](../../src/features/life/jobIntent.ts) against
   [retrieval](../../src/features/life/lifeJob.ts) and
   [story](../../src/features/life/lifeStory.ts) state. The engine owns
   [alternative methods](../../src/engine/stories/storyWays.ts).
3. Trace one [command](../../src/features/life/jobAction.ts) into the
   migrations below. Inspect the [job history](../../src/features/life/jobHistory.ts)
   and [account](../../src/engine/jobAccount.ts) across a reload and an ending.
4. The portrait files are static exports of existing game assets.
   [The selection code](../../src/features/play/people/jobFace.ts) and
   [export tool](../../tools/scenes/job-faces.mjs) explain their scope.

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
| Two departures on the same turn            | One trip, one arrival clock, one destination and the right known places         |
| Arrival or a long fight                    | One appearance, the correct room, the same unresolved goal and one fight result |
| Payment, sale or withdrawal                | The held item and balance agree with the action, including on retry             |
| Ending before collection                   | Reopen the saved ending, one settlement, one receipt and one return to Life     |

Try a quick double click with a slow connection, then different destinations
in two tabs. In a Job the clock, location, known places and travel receipt
save together. A typed instruction, the trip and the next scene can commit
separately. Some NPC and place visits also span calls. A lost connection
can leave an existing action without its follow-up. Verify reconnection in a
real campaign and inspect the saved events before treating any client
message as evidence of a second charge.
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

## Rehearse the opening with One GM

These optional practice visits use a disposable save and the real GM packet,
normalizer, roll and follow-up. They leave the original blind visits unchanged.
Use the existing One GM runner separately for each pilot.

```sh
ONE_GM=offline VISIT=jobs-opera bunx vitest run --config vitest.evals.config.ts evals/oneGm/play.eval.ts
ONE_GM=offline VISIT=jobs-retrieval bunx vitest run --config vitest.evals.config.ts evals/oneGm/play.eval.ts
```

Offline replies deliberately misinterpret the player. Both runs check that
the agreement and trip happen once and the job stays open. Each records
the time to the first reply in `replyMs`, excluding the automatic roll and
follow-up. This measures the local turn driver, including any cached reply.
It cannot establish live model quality or phone latency.

For an approved live review, use the same visit names and the existing
metered One GM setup with `ONE_GM=live`. The meter needs a configured provider
and a spending limit. Use a fresh private `OUT` directory per independent
sample to avoid replaying cached answers. Read the transcripts for character
voice, repeated requests and revealed information. Keep them out of Git.
`REPEAT=3 bun run eval` runs the wider narrator suite separately.

## Measure the mix

Run the [offline counter](../../tools/pacing/jobs.ts) with
`bun run tools/pacing/jobs.ts events.json [seen.json]`. Supply one local
JSON array of campaign event rows from the same database. To count offers
a tester actually read, supply a second array with just the corresponding
`hook_offered` sequence numbers, such as `[123, 170]`. An omitted list leaves
the observation count unknown. An empty list records zero observations.
A sequence number that doesn't match an offer stops the report.

The report groups distinct jobs by family and campaign. A completed job
counts as fulfilled or unfulfilled only when its saved ending says so.
Older endings can lack that information. Settlement includes withdrawals
and unpaid work. Keep event rows and observer notes private. Review a real
sequence before changing the offer mix, difficulty or mission count.
