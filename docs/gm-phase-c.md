# Milestone 5 · Phase C

## Protocol frozen before live scoring

The decision is whether either reader is ready to integrate. The
[Phase B comparison](gm-plan-experiment.md) exposed a gap between a valid
choice and a faithful response. This experiment measures what happens
when a player changes just one condition, including whether an action
disappears when the correction rules it out.

### Two implementations

Both paths are in [evals/gmPlan/phaseC](../evals/gmPlan/phaseC). The game is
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
[labels](../evals/gmPlan/phaseC/suite.ts) and [grading](../evals/gmPlan/phaseC/grade.ts)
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
