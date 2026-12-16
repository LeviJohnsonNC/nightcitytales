# Milestone 5 · structured interpretation · Phase C

## Protocol before the scored conversations

Use the local offline branch at 1955c243 on merged #501. Keep the
[terms and life fixtures](gm-terms.md), deterministic review, current
game and previous scores unchanged. This is a research comparison. No
real campaign, action, integration or deployment.

**Readers.** Compare the previous Planner's global flag edit against a
structured edit with scoped restrictions, amount, delivery, permission
and a named beneficiary. Both choose a candidate or null and use the
same combined resolver, disclosure and explanation rules. Adapt the
Planner's old vocabulary only to give it the same seller, pitch and
collection choices. Preserve its earlier [translation](../evals/gmPlan/capability/plan.ts)
including unowned waiting constraints and default permissions. The two
[reader prompts and output formats](../evals/gmPlan/transfer/reader.ts)
differ. This tests complete readers, including their representational
limits. It does not isolate prompting. Report a diagnostic on cases
whose labels the earlier format can express too.

**Sampling.** Author 60 new synthetic two-turn conversations after
freezing both readers. Split 30 Life between a real seller's Haggle and
a synthetic reservation, plus 15 Office and 15 Garage. No reuse of
development conversations. Check for duplicate wording. Both receive
only public scene data, the current input and on a reply the previous
words and their own prior request and preview ID. Fix the reply even
if the first result differs. No prompts contain keys or future words.
The author knows earlier results and writes the tests and review.
Unseen by both readers before evaluation. No independent blindness claim.

One paired run at 54 starts per minute, six workers, alternating the
starting reader. Same configured GM model and token limit. Two excluded
two-turn preflight conversations. Maximum 240 scored calls with no
retries. Keep errors as failures, log normalized usage and timing
outside Git, and make no tuning or label changes after sampling begins.
Reject incomplete runs. Verify board state, input schedule, reader
outputs, effect grounding and grades from saved evidence.

**Score.** Freeze the [grader](../evals/gmPlan/transfer/grade.ts) and
per-turn expectations before inference. Recognition is the presence of
all required properties on any request. This checks selected terms,
not extraneous constraints. Full matches require recognition plus
the accepted grounded option and correct disclosure. Report first
and reply rates separately on supported turns. Unsupported cases cannot
earn a playable hit. Score eligibility transitions and withholds
separately. Recovery requires an eligible first miss becoming a hit
on an eligible reply. Detail retention counts unchanged labelled terms
honored by the reply on pairs supported throughout. Remembered terms
and properties explicitly omitted by a compromise are distinct.

Require 90% recognition, 85% supported first and reply hits separately,
75% recovery, 95% unchanged terms honored and zero invented effects,
reversals or silent violations. Empty denominators are inconclusive.
Inspect wrong options, answers missing terms and refusals. Report
settings separately, including immediate attempts, later access and
offers. Preserve disagreements alongside the scores. Stop for review
before any integration.
