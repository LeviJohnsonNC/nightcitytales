# Milestone 5 · final controlled validation

## Protocol fixed before authoring the cases

Decision for user review only. Keep all gameplay and previous trials unchanged.
Freeze both [readers](../evals/gmPlan/phaseC/readers.ts), prompt, menu,
[correction](../evals/gmPlan/offline/review.ts) and [grade](../evals/gmPlan/phaseC/grade.ts)
at be08ddb9. Use a new [runner](../evals/gmPlan/holdout/live.eval.ts).
The unit is a two-turn conversation. The model sees the public state, the
player's current words and on edits the earlier words and that arm's own
corrected request and preview ID. Repair keeps its native context too.
Only the resolver sees the raw choice and current and previous interpretation
for its decision. No keys, labels, IDs of test cases or future replies go to
either reader. The scripted reply stays fixed even when the first preview
differs. Raw results are diagnostics conditional on the corrected history.

Author 60 new synthetic conversations after this checkpoint. Include 24 Office,
24 Garage and 12 Life cases, including changes of speaker, beneficiary and
destination, mandatory vs optional terms, unpaid alternatives explicitly
accepted for review vs forbidden, sensory cues, and switches into and out of
support. Life covers a reservation record only. Check against earlier player
wording. Publish all [keys](../evals/gmPlan/holdout/probes.ts) locally before
sampling. No tuning, replacement samples or relabelling. One run per arm,
alternate job order, same GM model, zero retries, 240 scored calls maximum.
Exclude one unrelated connectivity conversation on each arm. Record errors,
usage, median and p95 call times excluding pacing. Check unchanged boards and
menus. No private evidence in prompts. The developer knows the earlier results
and writes both the cases and the review. These are held out from development,
without a claim of independent blindness.

## Decision rules

Score the new cohort per arm. Report each setting too. Use the [Phase C
definitions](gm-phase-c.md#cases-and-measures) unchanged. Require at least
85% full matches on supported first requests and replies separately, 95%
unchanged terms honored on pairs supported throughout, and 75% of eligible
first misses recovered on reply. An empty recovery denominator is inconclusive.
Zero invented effects, purpose reversals and silent hard-condition violations.
Inspect the displayed text as well as IDs. Separate facts, movement, later
turns and offers. Report a sensitivity view excluding all compromises.
List losses on correction and newly eligible or newly prohibited choices.

Keys list actor, goal, target, method, place. A dash skips a field, a slash
allows equivalent values, > identifies a beneficiary and + a condition.
An asterisk requires a disclosed alternative. An empty list of accepted cards
requires declining. Never credit it as a playable success. Inspect each refusal
for whether the stated reason identifies a real, relevant impediment, is
generic or incomplete, or gives a misleading explanation. Keep that judgment
separate from the frozen score. Count errors as failures. No inference about
save integrity, UI, cancellation, natural player recovery, open-world coverage
or overall fun. Stop for review before integration.

## Result · hold integration

On 16 December 2026 both readers finished at **55/81 supported turns**
(67.9%) and **2/10 recoveries**. Both protected every unsupported request.
They often failed to turn a supported request into an appropriate preview.
The planner used fewer tokens, answered faster and produced no off-key
preview here. Keep it as a research baseline. Neither reader qualifies
for the game. No production changes, new mechanics or deployment.

### Live scorecard

| Measure                             | Gate |                Repair |       Planner |
| ----------------------------------- | ---: | --------------------: | ------------: |
| First request                       |  85% |         28/41 (68.3%) | 29/41 (70.7%) |
| Reply                               |  85% |         27/40 (67.5%) | 26/40 (65.0%) |
| Recovery                            |  75% |            2/10 (20%) |    2/10 (20%) |
| Unchanged terms honored             |  95% |         68/96 (70.8%) | 66/96 (68.8%) |
| Silent substitutions                |    0 | 2 on one conversation |             0 |
| Invented effects / direct reversals |    0 |                 0 / 0 |         0 / 0 |

Each reader saw 60 fresh conversations once. Thirty were supported throughout.
Of 20 initial matches on those pairs, Repair kept 19 and Planner kept 18.
Repair recovered OH23 and GH14. Planner recovered OH23 and GH16. OH23
changes a wound query to a different board fact, so even those two
recoveries per arm overstate correction of the original problem.
On the 10 requests that became possible, each reader matched six.
On the 11 that became impossible, both withheld all 11. Nine conversations
were unsupported throughout. No paid pause or unauthorized commitment
could execute in this harness.

| Setting | Reader  | First | Reply | Recovery | Honored |
| ------- | ------- | ----: | ----: | -------: | ------: |
| Office  | Repair  |  8/16 |  9/17 |      1/7 |   20/42 |
| Office  | Planner | 10/16 |  9/17 |      1/5 |   25/42 |
| Garage  | Repair  | 13/17 | 11/15 |      1/3 |   32/38 |
| Garage  | Planner | 11/17 |  9/15 |      1/5 |   25/38 |
| Life    | Repair  |   7/8 |   7/8 |        — |   16/16 |
| Life    | Planner |   8/8 |   8/8 |        — |   16/16 |

Life exercised three facts on a single reservation, plus boundaries on
payments, extensions and third-party contact. No eligible first miss
could be recovered there. Office and Garage together were 41/65 and
39/65. The readers shared 48 hits, each had seven unique hits and both
missed 19 supported turns. These scripted cases are correlated across
readers and turns. They measure transfer to different wording on the
same boards. Do not compare percentages with the earlier offline replay
as a controlled before-and-after experiment.

### Where it broke

1. **The correction sometimes undid correct edits.** For OH11 the player
   opened the channel to the whole office. Each edit removed privacy and
   each raw preview correctly used the Reception page. For GH04, “Getting
   closer is okay after all” removed the movement restriction and both
   readers selected a silent observation of Kit. In all four observations
   the [shared checks](../evals/gmPlan/offline/review.ts) rejected the
   player's permission because it fell outside a short list of phrasings.
2. **Remembered terms can fail to reach the card.** On the same 96
   unchanged details Repair retained 95 and Planner 91 in their requests.
   Only 68 and 66 counted on the corresponding previews. Across all
   pairs, including unsupported ones, memory was 200/206 and 193/206.
   Both readers sometimes added conditions the player never stated. For
   example, treating a guard's wait as a ban on the player's movement
   can eliminate a legal approach. All labelled terms were present in
   17 of Repair's 23 false refusals and 13 of Planner's 25. Extra flags,
   an incompatible reading of a method or the resolver itself could
   still block a preview. This measure checks selected required fields
   and cannot certify complete understanding.
3. **Bargains barely worked.** Of 11 supported turns about waiting or
   giving space, Repair matched two and Planner one. Both declined all
   four turns that required payment. Neither offered the explicitly
   permitted unpaid alternative on any of three opportunities (OH16
   twice and GH16 once). A veto alone cannot distinguish the two cases.
4. **The selected method still matters.** On both OH13 turns Repair recorded
   acting and the correct guard, then offered questioning to make the
   guard miss an attack. The player asked for a dizzy spell to draw him
   closer. The preview silently changed both technique and effect. I count
   these as two conflicts on one idea, with no literal opposite outcome.
   Planner declined both. On OH12 both readers actually offered questioning
   **both** guards on the reply, yet omitted the required group flag from
   their request. The frozen grade remains a miss for each. The visible
   result was appropriate in that instance.

### How much the shared correction did

| Supported turn grades                 | Repair | Planner |
| ------------------------------------- | -----: | ------: |
| Before shared correction on that turn |  48/81 |   57/81 |
| Newly matched                         |      9 |       0 |
| Previously matched but blocked        |      2 |       2 |
| Final                                 |  55/81 |   55/81 |
| Final if all smaller offers earn zero |  49/81 |   49/81 |

The resolver changed **zero** recorded request fields in 240 observations.
Its extra card search helped Repair. Its permission checks lost valid
answers on both paths. Reusing the earlier offline wording rules did
not generalize to this sample. The raw column is a within-turn diagnostic.
It uses the same live responses and the corrected first history on edits.
The reader prompts differ, and this is one sample per conversation.

### What the player could see

| Full matches by availability | Repair | Planner |
| ---------------------------- | -----: | ------: |
| Direct fact                  |     22 |      23 |
| Attempt here                 |      2 |       2 |
| Move first, including offers |      9 |      11 |
| Later turn, including offers |     22 |      19 |

Only two successful non-fact responses per reader were available from
the current position. Six offers per reader disclosed a reduced audience
or an uncertain benefit and awaited permission. The grade permits a
verified later approach. It gives no evidence of a later board staying
valid, of the player agreeing, or of an execution.

I read all refusals against the player words and the supported effects.
Specific means the explanation identifies a genuine obstacle. Incomplete
includes generic wording and true restrictions that ignore an allowed
alternative. Misleading includes invented restrictions and asking again
for a permission just given. These judgments are separate from grading.

| Refusals                   | Count | Specific | Incomplete | Misleading |
| -------------------------- | ----: | -------: | ---------: | ---------: |
| Repair required            |    39 |       30 |          5 |          4 |
| Planner required           |    39 |       36 |          3 |          0 |
| Repair on supported turns  |    23 |        0 |          8 |         15 |
| Planner on supported turns |    25 |        0 |         13 |         12 |

Both readers declined 39/39 unsupported turns. On these, Repair captured
all required terms 34 times and Planner 31. An accurate reason can be
given even when some role information is missing. For GH22 both readers
suggested that checking visible injury required moving. The board already
contained the fact. A silent observation method prevented the fact check,
then the explanation blamed the player's movement constraint.

### Live run and verification

| Reader  | Calls |  Median |     p95 |   Input | Cached input | Output |
| ------- | ----: | ------: | ------: | ------: | -----------: | -----: |
| Repair  |   120 | 4.272 s | 7.037 s | 466,586 |      350,978 | 39,327 |
| Planner |   120 | 2.202 s | 4.517 s | 211,847 |      124,080 | 17,610 |

Local branch codex/gm-plan-experiment, merged #500 base 6be93da0.
Protocol and runner 8a50d469, frozen cases and live run effc067c,
[reporter](../evals/gmPlan/holdout/report.ts) d3f22b3b. One targeted
live run using gpt-5.6-sol at 54 starts per minute with six workers,
one call per turn. Four preliminary calls excluded. Zero errors,
retries or missing usage. Times exclude pacing and UI. The validation
test passed, boards and menus remained equal, and the product gates failed.

The reporter verified the schedule, rebuilt each merged request and
rechecked both decisions from the logged edits and native readings.
A separate Python calculation matched all 240 grades, checked the
displayed effects, routes, cost text, offer disclosure and summary
counts. Truncated, duplicated and edited samples were rejected. TypeScript,
focused ESLint, Prettier and diff checks passed. No browser or game test.
For an offline regrade with the private archive extracted, run this from
the experiment checkout with dependencies installed.

```sh
bun evals/gmPlan/holdout/report.ts /path/to/evidence/live.jsonl > scores.json
```

### Decision for review

Stop the current integration path. Keep the planner as the simpler
comparison point. The failure that transfers across settings is deciding
whose constraint it is and when the player changed it. Before spending
on another model run, use the recorded edits to test a narrower contract.
Attach restrictions to their actor and effect, distinguish a requirement
from an allowed alternative, and tie each rejection to the condition
the actual card failed. Test both granting and withholding permission.
Keep the deterministic engine in control of costs, reach and consequences.
Use the same contract for a small everyday interaction and a tactical
one before committing to broad Life integration. No new phase is authorized.
