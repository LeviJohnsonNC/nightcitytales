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
