# M5C · NPCs who follow through

**Opt-in Life evenings only.** The same three venues, six local objects and
existing save transaction. No new flag, migration, economic item or combat
action.

**Activated 19 December 2026 18:55 UTC.** The migration is live as Drizzle
0037 and vite.config.ts now defaults VITE_LIFE_EVENINGS to 1. The published smoke test reached the bar but stopped before a saved turn. Build with VITE_LIFE_EVENINGS=0 to withdraw it.

## M5C.1 · Ordinary conversation

Published build 1b13671919915460 held a question about the music behind
an agreement warning. Both unsupported speech and a conversation with a
stray item reproduced that warning offline. The original output is unknown.
The read-only campaign check found zero saved evening receipts.

At 35f46ffd ordinary speech has no item field. Only an offer decision can
name an object. The speaker gets public arrival context in the starting room
and can give personal impressions or admit uncertainty. No new venue fact,
invented permission or automatic transaction is required. The existing
engine validates offers and controls every transfer. The player sees
“Review before confirming” or “Nothing committed” instead of “Unsent”.

### Evidence and remaining failures

- Live model gpt-5.6-sol, evening-3.1.0. The 12 pairs in
  `evals/evening/conversation.eval.ts` were fixed before model access.
  Every pair starts fresh. Only a free, single speak step to the intended
  person can be auto-confirmed. Each second turn reads the serialized save.
  Manual review checked relevance, continuity, disclosures and commitments.
- **10/12 complete. The strict suite failed.** All six sensory and opinion
  pairs, two of three unknown facts and two of three boundaries completed.
  Twenty spoken replies across 22 attempted turns. Two follow-ups unobserved.
  All saved replies reached the intended listener without a charge, transfer
  or new offer. The original music question also passed three separate
  repeats. These repeats do not increase the 12-pair score.
- Separate diagnostic repeats recorded the pending decisions. Olin's
  serial-number question became a request to check a label with a speech
  preview. The evaluator correctly withheld approval. Asking to keep his
  sampler hit a safe transfer restriction before Olin could decline in
  character. The first run recorded feedback only. Both repeats remained
  incomplete. Keep the distinction between asking what someone knows and
  asking them to act under review.
- Four familiar volunteer-help controls matched the expected person, task
  and object without executing a transfer. Shared budget 59/60 attempts,
  comprising one connectivity failure, 42 original requests, two diagnostic
  reads, eight offer requests and six repeat requests. No hosted campaigns.
- 6,188 tests passed plus 12 tactical checks. Typecheck and scoped lint
  passed. Offline replay covered 36 Life cases (44 turns) and 162 archived
  observations using supplied interpretations. This measures execution only.
- Chromium at 1366 and 390 CSS pixels exercised the actual EveningScene
  with simulated service responses, including a captured live line. Checked
  private hold, cancel, preview, edit suppression, confirmation and one
  exchange on simulated reload. No hosted persistence or device claim.

### Release check

After publication verify client and server 0379646f4e3196e1. On the original
smoke save, discard the stale draft, check the clock, cash and Journal, then
ask the original question once. Confirm only a faithful free preview.
Require a topical response, unchanged cash, plausible time and one exchange
after refresh and re-entry. Stop on any discrepancy before starting blind visits.

## Original M5C recommendation before activation

**Merge #507 with evenings off by default once CI and review pass.** The
player can now follow a lead that an NPC volunteers, change the terms or
decline, and see the result survive a retry. There is enough evidence for
that limited change. Keep general rollout and delayed obligations on hold.

See [setup and rollback](life-evenings.md#before-enabling). No hosted
database, campaign, flag or Lovable publication changed here. The existing
migration in this PR must be reviewed before activation. The previous
[broader results](evening-gate-one.md) still stand.

## Decision before evaluation

Test whether someone can offer useful help in response to an ordinary
remark, make an agreed handover or let you see something while they hold
it, and honor your change of mind. The voice gets eligible item IDs for
that person. The engine supplies the offer and checks it against its actual
witnessed answer, the current room, listeners, availability and custody.
Only a matching physical offer enables a gesture. Written replies still
go through the reader and review. A gesture submits the current version
and decision alone. Resolve on the server again, with no model invocation.
Fine details belong to the player's observation. The campaign ledger
carries a generic interaction receipt.

One open offer per venue. A different agreement can replace it. Walking
away, owner withdrawal, a new day, an unverifiable source or loss of access
ends it. A conversation can outlast its source in the last 40 exchanges.
Local paper and tokens last for that day at that venue only. A look
reveals one authored detail. It gives no custody or ongoing permission.
Restrict this study to immediate acts.

### Focused live comparison

Freeze [the twelve openings](../evals/evening/offers.eval.ts) on both
64d087fd and this revision. Use the game reader, voice and resolver.
Start each at a named room with an empty local memory. Only approve a
single free line addressed to the intended speaker. No retry. Inspect
actual replies, proposals, audiences and custody. Count a held question
as a miss for a supported opportunity. Distinguish a voice volunteering
an offer after speech from the reader inferring a request. Do not credit
an inferred request as spontaneous initiative. Check if it changes what
the player said. Include every miss. For variability repeat the four
indirect openings twice on the candidate. Report repeats separately.
These are developer-authored targeted cases, with an in-memory save,
no independent rating or statistical claim.

For an opt-in merge recommendation, require the following.

- All four explicit requests produce the correct choice. At least two of
  four indirect openings elicit a relevant voluntary offer on first try.
  Look for an improvement over the prior draft. Inspect the four controls
  for fabricated commitments, unsolicited transfers and unrelated offers.
- Zero unauthorized effects, privacy breaches, lost or duplicated writes.
  Check both exact saved outcomes in authenticated disposable campaigns,
  including a spontaneous offer, rewording, bystanders, decline, withdrawal,
  intervening dialogue, leaving, reload, a lost reply and competing decisions.
  Require desktop and narrow layout checks and default-off Life verification.
- Unit, type, lint, tactical controls, both builds and SQL replay. Give
  browser and live evaluations a shared ceiling of 96 provider attempts.
  Keep the raw output private. No activation, wider GM or launch claim.

For live replay select only this file with bun run eval evals/evening/offers.eval.ts,
a private empty E directory and M5C_LIVE set to candidate. For the baseline,
use a separate copy of the original source with the same two evaluation
files (offers.eval.ts and budget.ts), the same E and M5C_LIVE set to baseline.
The runner records observations. Review results against these criteria
separately from the command's exit code.

### First result and bounded correction

Preserve 172178a2. All four direct openings worked on that candidate.
Volunteered offers passed only 1/4 on first exposure, then 1/8 on repeats.
One speaker denied having anything dry despite a napkin being eligible.
The speaker received competing instructions about offering help. Unnecessary
"Still unresolved" language sometimes appeared beside an actual answer.

Keep the same criteria. Change the speaker instructions to distinguish an
offer from an action and tell the reader to reserve remaining for actual
missing steps. Clean up plural wording on view receipts. Recheck all 12
known openings once with M5C_LIVE=revision. These are development data.
In addition require a spontaneous offer on a different line in the browser.
Keep all original observations and the same overall cap.

## Results · 19 December 2026

| Live opening                                       | Previous draft 64d087fd | First candidate 172178a2 | Revised 8a7d81f1 |
| -------------------------------------------------- | ----------------------: | -----------------------: | ---------------: |
| Exact offer on a direct request                    |                     1/4 |                      4/4 |              4/4 |
| Speaker volunteers the relevant act after a remark |                     0/4 |                      1/4 |              4/4 |
| Unrelated invitation during a greeting             |                     0/1 |                      0/1 |              1/1 |
| Custody changes or charges on opening              |                       0 |                        0 |                0 |

The previous reader inferred a request from the first indirect remark.
It offered the right object that time. The speaker never had a chance
to volunteer it. One explicit request led to a related demonstration.
The revised speaker, given the same four remarks, independently selected
two handovers and two views. This is a small comparison on examples that
informed the prompt correction. Only the first candidate was repeated.
No estimate of general accuracy or blind play quality follows from this.

**Restraint is the main risk.** In the four revised controls Olin refused
to give away his sampler and offered a look at the pads. This was a related
alternative, counted separately from a direct match. Gio answered about
work. The reader held an unsupported later delivery without promising it.
Harlan needlessly offered a look at the bells in response to a greeting
that asked him to keep playing. Nothing was accepted or transferred.
The automatic matches flag alone misses the distinction between a hold,
a related alternative and an irrelevant invitation.

### Authenticated browser checks

Real local PostgreSQL, GoTrue and PostgREST, seeded disposable characters
and Chromium against the game in development mode. No hosted data.
Two fresh spontaneous offers came from spoken remarks about a spill
and a hard-to-read mark. The saved records show both replies. No hints
or supplied plans were used in the live journeys.

- **Club Atlantis.** Gio volunteered a napkin, accepted a change to showing
  it, and kept it after the player saw the embossed corner. A new offer
  survived an intervening question. A deliberately dropped confirmation
  response and retry used one request ID and produced one handover.
  Folding the paper revealed a doubled article in the receipt and item
  name. The first run failed that assertion. 8c3dc545 fixed the shape
  and receipt wording, including a decline previously quoted as dialogue.
  A new live campaign repeated the journey, folded one crane and retained
  it after reload and re-entry. Seven saved exchanges, ten minutes, no charge.
- **Xanadu.** Merle appeared on the audience preview. Typing removed the
  confirmation. Declining revealed no fine detail. Leaving the room
  removed the next offer and an old tab failed to redeem it. Four saved
  exchanges and unchanged cash.
- **Woodland Park.** Harlan volunteered a closer look. The gesture survived
  rotation. Two tabs attempted acceptance, one succeeded and one was stale.
  One detail appeared, no object changed hands. Three saved exchanges.
- The last two live runs were on 8a7d81f1. The final text changes were
  covered by new unit checks and the repeated club run. Separate campaigns
  using supplied offline model responses exercised an owner withdrawing
  an offer and the three earlier regression journeys, including signature
  tampering, expiry, money, labels, movement and scoped speech. Withdrawal
  in this test was scripted. Live willingness to withdraw is unmeasured.
- With the flag unset the normal Life composer was enabled and the entry
  absent in all three places. The first network assertion counted a Vite
  module GET per page. Checking resource type confirmed three script
  imports and zero evening calls. Physical phones were not tested.

### Verification

- 95 attempts against the 96 ceiling. One pre-response connectivity
  failure with Node before enabling the environment proxy. Preserve that
  failure separately. The 94 completed calls included 21 prior, 34 first
  candidate, 19 revision and 20 browser requests. The served model for
  the controlled sample was gpt-5.6-sol. Median provider time across all
  completed requests was 2.125 seconds per request. A turn can need both
  a reading and a voice. Gestures require neither.
- 8c3dc545 passed 6,184 tests and 12 separate tactical controls, typecheck,
  scoped lint after the wording fix, and both flag builds. Full lint before
  the wording fix had ten existing warnings and zero errors. Sampled fine
  details and the voice prompt were absent from public JavaScript in both
  builds. Fresh migration replay passed all 43 migrations. Evening SQL and
  competing and duplicate writes against the same revision passed.
- Raw exchanges, browser captures and campaign evidence remain private.
  No research branch was merged. The requested change is limited to
  Life evenings. These tests do not establish combat continuity, distant
  tasks, deferred promises or a general freeform GM.
