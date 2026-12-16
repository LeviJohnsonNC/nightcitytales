# Milestone 5 · capability-driven Planner · offline phases A and B

## Phase A · audit and decision rules

Local starting point 55a4fb05. Read the [controlled results](gm-validation.md)
and the [earlier replay](gm-offline-correction.md) separately. Both are
development data now. The grading rules, player words, menus, responses
and reader prompts remain frozen. No network or integration is needed.

The [audit](../evals/gmPlan/capability/audit.ts) verifies the byte hash,
schedule, recorded edits and both old decisions. A candidate is the
actual choice in the recorded model response, before any veto. A match
also requires every labelled property and a grounded preview.

| Final validation · Planner                               | Turns |
| -------------------------------------------------------- | ----: |
| Full match                                               |    55 |
| Expected card shown but missing the mandatory group flag |     1 |
| First veto, required fields missing                      |    10 |
| First veto, required fields present                      |    11 |
| Second veto, permission change blocked                   |     2 |
| No candidate on a supported request                      |     2 |
| Unsupported request, candidate rightly blocked           |     2 |
| Unsupported request, no candidate                        |    37 |

All 79 non-null choices on the 81 supported turns were in the allowed
sets. On the two other turns of interest a card choice was **unsafe**.
GH03 reply requires both subjects at an inaccessible vantage point.
GH04 first turn prohibits the movement needed to observe Kit. Keep those
vetoes. An acceptable ID alone cannot resolve missing or contradictory
terms. OH12 reply showed the correct audience despite its missing flag.

### All 23 rejected acceptable candidates

F means first and R means reply. Group by the first rejection in the old
pipeline. The groups are diagnostic and never used as routing rules.

| Issue                         | Observations                     | Evidence a revised ruling needs                                                                       |
| ----------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Unspecified obstacle          | OH08 R, GH01 F/R, GH18 F         | Which requirement is unsatisfied and whether it still applies                                         |
| Permission already changed    | OH11 R, GH04 R                   | Respect the explicit structured removal while carrying unrelated restrictions                         |
| Acting to draw someone closer | OH13 F/R, GH14 R                 | A performance can draw attention toward the player. Keep explicit destination and source restrictions |
| Object required               | GH14 F                           | Recorded method was mandatory despite a fallback in the words. Do not infer consent from a card ID    |
| Fixed exchange or duration    | OH16 F, OH19 F/R                 | Distinguish a mandatory price or deadline from a reciprocal condition or a permitted alternative      |
| Movement owner                | OH16 R                           | The old stationary flag has no owner                                                                  |
| Who asks and who responds     | OH18 F, GH16 F, GH17 R, GH19 F/R | The recorded performer conflicts with the player proposing the deal                                   |
| Visible injuries              | OH22 R, OH23 F, GH22 F/R         | Silent inspection of a wound state needs no conversation or movement                                  |

### Phase B protocol fixed before replay

- Run a single proposed capability against owner-specific conditions. Use
  the board for effect, availability, route and cost. No replacement search.
  Surface a reason linked to the first failed check. A smaller offer must
  describe the difference and wait for confirmation. No execution path.
- A structured edit replaces or lifts only the specified restriction.
  The old format contains explicit flag removals but lacks owners and
  evidence for ambiguous commitments. Preserve unresolved vetoes. Do not
  extract new permissions from test wording, case IDs or expected answers.
- Rebuild both whole archives. Keep Repair as a frozen control. Compare
  Planner with its raw and prior corrected results per cohort. Use the same
  original terms for the new grade. Keep card selection distinct from a
  full match. Report every loss, unsupported offer and out-of-key preview.
  In particular only 35/41 first and 33/40 reply interpretations in the
  final set contain every scored property. With those terms frozen, no
  validator alone can reach the 85% reply gate.
- Keep hand-structured adversarial cases separate. Exercise both sides of
  restrictions, edits, beneficiary changes, safe offers and a Life merchant
  example with money and another participant. They establish what the
  contract can express. They do not measure a model's ability to supply it.
- Retain the prior gates of 85% first and reply, 95% unchanged terms
  honored and 75% recovery. No silent violations, invented effects or purpose
  reversals. Report zero denominators as inconclusive. Stop for review.
