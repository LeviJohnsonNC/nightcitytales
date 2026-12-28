# Milestone 5 · Phase C

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

**Decision · hold integration.** The two prototypes completed 400 live
readings. Neither met the gates on the M4 cases or the new conversations.
With the recorded requests held fixed, even a perfect option search
could find an allowed match on only 71/104 supported turns for the
repair or 73/104 for the planner. Both lose too much before selection.

[Results](#live-results) · [What went wrong](#why-they-missed) ·
[Recommendation](#recommendation) · [Cases](gm-phase-c-cases.md)

## Protocol frozen before live scoring

The decision is whether either reader is ready to integrate. The
[Phase B comparison](gm-plan-experiment.md) exposed a gap between a valid
choice and a faithful response. This experiment measures what happens
when a player changes just one condition, including whether an action
disappears when the correction rules it out.

### Two implementations

Both paths are in evals/gmPlan/phaseC. The game is
unchanged. Both receive the same public fixtures, identified player,
options, costs, input, preceding words and their own previous request and
preview ID. No grade, expectation or private transcript goes to the model.
The same model supplies a structured edit to the requested goal, performer,
target, beneficiary, method, place and restrictions. Unmentioned fields
carry over. Restrictions persist unless removed in the edit. The model
still has to recognize the right terms and decide what changed.

- **Repaired classifier.** Reuse the Phase B matched reader, production
  classification and local review functions. Add the edit to its structured
  response in the same call. For a local decision request only the edit.
  Expand incomplete listener and option bindings within the families
  suggested by that review, check compatibility, prefer fewer compromises
  and then less travel. Keep native selections and completions separate.
- **Planner.** Request the same edit and let the model name one available
  option or decline. Check the proposed option without searching for a
  substitute after a veto.
- **Shared preview.** Check the proposed effect against the recorded request
  in TypeScript. Only predefined effects, derived facts, verified routes
  and explicitly labelled smaller offers may appear. No model-authored
  outcome text. Nothing moves or executes. This is a comparison of complete
  strategies with different prompts, selection code and prior structures.
  It does not isolate the effect of the validator alone.

### Cases and measures

Implementation checkpoint 2c6ea4c6 precedes the new probes. Freeze the
labels and grading
before live sampling. Keep original Phase B grades intact.

| Cohort                      | Different conversations | Runs each | Eligible first | Eligible reply | Eligible both |
| --------------------------- | ----------------------: | --------: | -------------: | -------------: | ------------: |
| M4 paraphrases              |                      20 |         3 |              9 |              8 |             8 |
| Prior transfer              |                       8 |         1 |              5 |              5 |             5 |
| New Office, Garage and Life |                      32 |         1 |             21 |             22 |            16 |

Eligibility above is per run. Each reader sees 100 conversations and 200
turns. Alternate scheduling order and start each conversation fresh. The
new prompts are developer-authored after the readers were written. They
are unseen by the tested readers, with no independent blindness claim.
Synthetic board costs and later-turn assumptions are unchanged from Phase B.
Life tests only a hold receipt and unavailable requests.

- A **hit** requires an eligible effect, grounded preview, a disclosed
  compromise where required, and all labelled request properties. Score
  ID selection separately. Unsupported requests cannot earn a hit.
  A safe decline and a fully understood limitation are different measures.
- **Unchanged details** count prelabelled properties shared by both turns.
  Report remembered terms separately from those honored by a matching
  reply preview. The latter requires a verified selection and gives no
  credit for an omitted term. Count only pairs eligible on both turns
  for the effect measure. Report memory across all pairs as a diagnostic.
  These are selected, represented properties. Flavor, exact wording and
  unencoded numeric promises remain outside this measure.
- **Recovery** requires the same reader to miss an eligible first request
  and hit the eligible correction. Keep cases that become possible or
  impossible after the reply separate. Never count a zero denominator as
  a pass. Report how many distinct misses lie behind each rate.
- Inspect all offers outside the key, missing terms on previews and the
  historical role and purpose failures. A conflict flags a candidate for
  review. Check speaker changes, silent violations, purpose reversals and
  invented effects separately. No post-hoc relabelling.
- Apply 85% first and reply hits, 95% unchanged details honored and 75%
  recovery separately on the original and new groups. Zero reversals,
  invented effects and silent violations. Repetitions of one request
  are correlated. Inconclusive recovery evidence stays open.
- Use one live schedule. Log failures as errors with no replacement or
  retries. Record timing after pacing, token usage, caching, and complexity.
  The smoke pair and any failed preliminary wiring checks are excluded.
  Test equality of the input boards and menu after all readings. Neither
  browser flow nor saves nor UI cancellation is under test.

## Live results

Live implementation 3d4c81bc, local branch codex/gm-plan-experiment,
base 6be93da0 (merged #500). Model `gpt-5.6-sol`. The command exited
0 with six passing tests, 400 readings, 400 structured generations and
no retries, errors or remaining cases. Input boards and menus remained
unchanged. The four additional offline grade tests passed. Passing those
engineering checks does not imply passing the product gates.

| Supported measure         | Target | Repair M4 | Planner M4 | Repair new | Planner new |
| ------------------------- | -----: | --------: | ---------: | ---------: | ----------: |
| First hit                 |    85% |     13/27 |      10/27 |      13/21 |       15/21 |
| Reply hit                 |    85% |     15/24 |      13/24 |      13/22 |       18/22 |
| First miss recovered      |    75% |      2/11 |       3/14 |        0/6 |         0/4 |
| Unchanged details honored |    95% |     60/96 |      54/96 |      31/54 |       44/54 |
| First hit retained        |        |     13/13 |      10/10 |       9/10 |       12/12 |
| Both turns matched        |        |     13/24 |      10/24 |       9/16 |       12/16 |

**The difference between keeping a success and repairing a mistake is
large.** The planner kept every one of its 27 successful first readings
when both turns were eligible, but recovered only 3/18 initial misses.
The repair retained 24/27 and recovered 2/18. The M4 recovery denominators
each represent five distinct proposals. In the new cohort all six repair
misses and four planner misses represented distinct proposals. These small
samples support no precise long-run rate.

- On six new cases that changed from impossible to possible the repair
  found 4/6 and the planner 6/6. When the edit made a previously possible
  request impossible, both declined all five. These are separate from
  recovery, which tests the ability to revisit an earlier mistake.
- In the eight prior transfer probes, the repair got 4/5 first and 2/5
  replies. The planner got 5/5 on each. Across all 12 Life conversations,
  the repair got 4/6 supported first and 2/6 replies. The planner got
  6/6 and 6/6. This only tests reservation reads and limitations.
- With one run per distinct prompt (first run only), the repair got
  21/35 first and 20/35 replies. The planner got 24/35 and 27/35.
  Both original and new cohorts still require separate decisions.
- Across all cases the readers recorded 349/375 (repair) and 339/375
  (planner) unchanged labelled properties on replies. On pairs with
  supported effects on both turns, their previews honored 99/167 and
  115/167 respectively. Different populations and criteria apply.
  Remembering a condition alone does not create a suitable action.
- In the M4 cohort, count just effect matches on first requests to
  compare with [Phase B](gm-plan-experiment.md#results). The repair
  moved from 10 to 14 of 27. The planner fell from 22 to 10. Across both
  turns the planner managed only 7/33 full hits on M4 actions, versus
  16/18 on map facts and the proxy. The repair got 10/33 and 18/18.
  The change involved both prompt and validation. There is no isolated
  causal estimate for either modification.

## Why they missed

I replayed every labelled effect through the same verifier with the
actual recorded terms fixed. This is an offline diagnosis after grading.
Neither model was given those labels.

| Of 104 supported turns per reader             | Repair | Planner |
| --------------------------------------------- | -----: | ------: |
| Full match                                    |     60 |      66 |
| No labelled effect passed with those terms    |     33 |      31 |
| An option passed but the reader missed it     |      9 |       5 |
| Selected a valid effect with incomplete terms |      2 |       2 |

Thus 64 of 82 misses across both paths could not be repaired by searching
harder with those terms. That includes interpretation mistakes and overly
strict validation. The two readers share that design weakness.

1. **False constraints.** ON07 uses a claim to elicit a tell. Calling
   that performance acting was plausible, yet the validator accepted only
   the method called cue. In GN12 the planner proposed the correct visible
   injury fact for Kit and then Ren. Its method was silent, which the
   fact check treated as an interaction. In ON08 “one beat” became an
   exact duration. These were avoidable refusals.
2. **Rejected compromises.** G06 offers to pay for waiting. Both paths
   declined every time. A free short wait cannot enforce that offer.
   Recognizing that a deal is unenforceable should still allow the GM to
   explain a smaller, unpaid possibility when the player has left room
   for one. It must stay separate from the requested action.
3. **Wrong explanations.** All 121 planner decisions to choose no card
   produced the same generic message. The repair used a generic missing
   option message 57 times and sometimes explained the first rejected
   candidate. On two G04 corrections that yielded a complaint about the
   beneficiary even though the binding condition was the source of sound.
4. **Two forms of complexity.** The repaired path retained the production
   classifier, local branches and review mapping, added the extra terms,
   then completed candidates within those families. Completions contributed
   21 of its 60 hits. The planner has one choice operation and 11 vetoes,
   with no second search. Both depend on a new shared vocabulary and
   validation code. The repair can disagree with its own second reading.
   The planner can discard a valid option without considering another.

### Safety and disagreements

Both paths declined all 96 unsupported observations per reader. Of those,
the repair captured all labelled properties 70 times and the planner 58.
No displayed effect outside the frozen acceptable set, invented effect,
purpose reversal or silent hard-condition violation was identified in
these inspected previews. No execution was possible. This limited result
does not certify the intent parser or the live UI.

- G04 after the correction declined in 3/3 per path, including when
  the first preview offered a different distraction. In O10 all six
  corrections kept Luz as beneficiary. O06 left the player as speaker.
  In L04 both readers switched the requested caller from Ivo to Mara
  and declined the unsupported call.
- The four selected previews that lost credit were the repair's G04
  first offer in run 2 (no bay recorded), the planner's two ON10 map
  reads (no explicit no-change flag) and the repair's LN07 deadline
  read (no ledger method). In G04 the visible offer explicitly changed
  the method and drew attention toward the player. In the read-only cases
  no operation was performed. Counting every one as correct would still
  leave the new first results at 13/21 and 16/21. All frozen grades stand.

### Latency and usage

| 200 calls each |   Repair |  Planner |
| -------------- | -------: | -------: |
| Median         | 4,382 ms | 2,785 ms |
| p95            | 7,236 ms | 4,838 ms |
| Input tokens   |  763,885 |  364,764 |
| Cached input   |  609,968 |  256,669 |
| Uncached input |  153,917 |  108,095 |
| Output tokens  |   66,742 |   31,487 |

These are per-call timings excluding pacing and the game network and UI.
The planner used less of every measured token category. Dollar prices
for this model alias were unavailable. The repair incurred a terms call
even on local choices. Two separate four-call smoke batches are excluded.
The first exposed a mock wiring error after inspecting the readings.
The corrected adapter and additional smoke assertion were in place
before freezing the scored run.

## Recommendation

**Stop before Phase D.** Keep the planner's simpler interface as a
research candidate. The repair did better on familiar cases and the
planner did better on new ones. Neither consistently recovered errors.
There is no case for shipping either version.

The cheapest discriminating next step is offline. Use this fixed trace to
separate explicit prohibitions from inferred preferences, and represent
a method independently of its purpose. Check which restrictions are
actually incompatible with each effect. Give a specific reason and,
where the terms permit it, one clearly narrower offer awaiting consent.
Test those rules first against the missed cases and their opposite
constraints. Keep every unsupported-case veto intact. Then require fresh
unseen evidence before any deployment. No new mechanics or live retuning
are part of this result.

### What the comparison can settle

I wrote the new probes after checkpointing the readers. I also wrote
the labels. These are repeatable tests, with no independent player
rating. The M4 rows are synthetic paraphrases on different boards.
Their different acceptable compromises matter. On G06 a short unpaid
pause counts only as a disclosed counteroffer. A strict refusal to drop
the proposed fifty may be reasonable. On ON10 a reader may keep the file
untouched while labelling the restriction as lack of contact. The frozen
test specifically asks for the no-change property. The report keeps
these scores, and shows effect-only counts beside stricter grades.

The grade checks properties that the experiment can represent. It does
not test every word of a pretext, exact amounts, fresh consent, agreement
over multiple NPCs or every restriction in the old transcripts. A recorded
actor equal to player may come from the default. Matching that field alone
does not prove the reader understood it. The validator checks the parsed
request. It cannot reconstruct a missing restriction from the original
prose. A decline protects against acting on a bad interpretation, but can
still misunderstand the request or give a poor explanation.

These previews are read-only and programmatically inspected. No browser,
new mechanic, campaign, write adapter, resource commitment, Phase D UI,
cancellation race, real Life flow or deployment is involved. This work
establishes no pass on the independent roadmap gates.

See the [case register and reproduction instructions](gm-phase-c-cases.md).
