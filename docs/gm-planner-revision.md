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

## Phase B · result for review

**Hold integration and further model runs.** The new validator kept all
55 previous matches on the final conversations and gained six. On the
earlier archive it lost twenty. The two samples expose different failure
modes. They share scenarios, have different histories and include repeated
readings, so compare each with its own baseline.

### How the prototype works

[Capabilities](../evals/gmPlan/capability/capabilities.ts) describe the
selected card's effect, audience, compatible techniques, location and
price. Existing menus provide board-derived facts, reach, cost and route.
The additional synthetic Life counter uses activeHold, heldBalance and
canAfford for a player at the seller with a single held case. It has no
checkout operation and does not test shopping persistence or inventory.

[Plans](../evals/gmPlan/capability/plan.ts) distinguish the initiator
from the respondent. A restriction on the respondent follows a listener
change. A named person's restriction remains with that person. Lifting
a spending cap requires the matching owner and amount. Separate options
allow an unpaid proposal, a narrower audience, an uncertain benefit or a
change of sound source. None authorizes execution.

[Review](../evals/gmPlan/capability/review.ts) checks only the recorded
choice. It can inspect availability to explain an absent choice. It
cannot supply a substitute. Costs, effects and routes are never supplied
by the Planner. Method and purpose remain independent checks where
silently substituting one would change the idea. The same visible
wound state can be read silently or on the board. A performed distraction
can draw attention toward the player. A diversion to a named exit
remains a different effect.

The archive adapter consumes the original structured edits. It honors
explicit removals without another English wording check. It keeps the
old convention permitting a disclosed single listener unless the whole
group is required and a disclosed uncertain benefit on a distraction.
It cannot verify that an old model correctly attributed permission to
the player's words. An ambiguous movement owner on a wait, a missing
performer, an unspecified obstacle or a mandatory exchange still blocks
an offer. The model has never emitted the new owner and alternative
fields. A live version would need to establish the reliability of those
edits, especially changes to money, privacy and audience.

### Controlled validation · 120 Planner turns

| Measure                                 | Prior corrected |       Revised |
| --------------------------------------- | --------------: | ------------: |
| Supported first                         |           29/41 | 31/41 (75.6%) |
| Supported reply                         |           26/40 | 30/40 (75.0%) |
| Correct card with grounded preview      |           56/81 |         65/81 |
| Full match                              |           55/81 | 61/81 (75.3%) |
| Eligible misses recovered               |            2/10 |           1/8 |
| Earlier hits retained on eligible pairs |           18/20 |         21/22 |
| Unchanged terms honored                 |           66/96 | 75/96 (78.1%) |
| Newly possible                          |            6/10 |          8/10 |
| Newly prohibited                        |           11/11 |         11/11 |
| Required declines                       |           39/39 |         39/39 |

Office improved from 19 to 22 of 33. Garage improved from 20 to 23 of 32. Life stayed at 16/16 on the narrow receipt fixture. Of the 61 hits,
27 were facts, two attempts were immediately available, 12 required
movement within the turn and 20 required a later turn. Six of the
movement or later options were explicitly smaller offers.

- **Six full gains.** OH11 R and GH04 R respect changed permissions.
  OH22 R, OH23 F and both GH22 turns return verified injury facts.
  Four of the six gains are read-only answers. No fully matched turn
  from the last validation was lost.
- **Three additional accepted cards.** Both OH13 turns and GH14 R now
  preview the requested performed diversion toward the player. The
  original goal says lure where the key requires delay. No full credit.
  The previously shown OH12 R also lacks the group flag. This accounts
  for all four correct cards missing a scored term.
- **Fourteen still blocked out of 23.** Five initiator conflicts, four
  unresolved requirements, three binding-condition conflicts, one
  unowned movement limit and one object versus performed diversion.
  Both OH06 turns had no candidate. Only one of eleven supported
  bargaining turns matched, unchanged from the previous validation.
- **Recovery remains weak.** OH23 and GH22 now succeed on the first
  turn, removing two cases from the denominator. The former OH23
  recovery already changed the question. Only GH16 recovers in the new
  group. All seven remaining eligible misses also missed before.
  Retention and recovery measure different experiences.

### Earlier Phase C · 200 Planner turns

| Measure                   | Prior corrected | Revised |
| ------------------------- | --------------: | ------: |
| Supported first           |           41/53 |   31/53 |
| Supported reply           |           47/51 |   37/51 |
| Full match                |          88/104 |  68/104 |
| Eligible misses recovered |             6/8 |    3/17 |
| Unchanged terms honored   |         150/167 | 117/167 |
| Required declines         |           96/96 |   96/96 |

All 20 lost observations came from eight conversations. These are losses
against the prior **offline correction**. For comparison the original
uncorrected Planner matched 66/104 on this archive and 57/81 on the
final one. The revised approach gained two and four respectively over
those raw decisions.

| Reason for regression                                  | Conversations | Lost |
| ------------------------------------------------------ | ------------- | ---: |
| No candidate for a spoken cue                          | O02, ON07     |    8 |
| No candidate for a reduced distraction                 | G10           |    3 |
| No candidate for a disputed unpaid compromise          | G06           |    2 |
| Questioning proposed when acting required              | O08           |    2 |
| Player movement or exact timing still restricted       | ON02, ON08    |    3 |
| Correct fact shown but original no-change term missing | ON10          |    2 |

The original model supplied candidates on 76/104 supported turns here
and 79/81 in final validation. Thirteen of the older 28 null choices
previously earned credit through fallback search and interpretation
changes. Even approving every proposed card on the earlier set would
fall short of the gates. With the original terms frozen, only 33/53
first and 40/51 reply turns there have both a compatible ID and all
required properties. Selecting an option and handling an absent option
need separate evaluation.

### Hand-structured examples and limits

[Three conversations](../evals/gmPlan/capability/examples.ts) exercise
17 turns. In Office a privacy release still leaves movement blocked.
In Garage an explicitly allowed unpaid pause can be reviewed while a
binding payment cannot. In Life the balance is 96 eb. A 90 eb cap blocks
pickup and a 100 eb cap allows a preview, while a ban on spending Ivo's
cash persists. Requiring Ivo to pay, receive the item or relying on
privacy blocks the proposed collection. Nothing executes. These are
illustrations of supplied inputs, excluded from the two score tables.

There were zero out-of-key or ungrounded previews and all 135
unsupported Planner turns were withheld. This does not establish
ordinary conversation safety, sufficient clarification quality or
successful gameplay. The same recorded replies and history were used
even if a new preview would have changed the next message. All examples
were known in this pass. The old claims about performance do not
measure a future reader with this contract.

### Recommendation for the next decision

Keep the owner-specific checks as an experiment. Do not replace the
previous reader. Before another live run, investigate the old null
choices and ambiguous exchanges as separate cases. A specific
clarification should preserve the request. A smaller offer should name
the tradeoff and require permission. Test whether a grounded suggestion
can be made without silently changing the goal or assuming a mandatory
term was relaxed. Preserve the explicit declines and test the permission
boundary in both Life and tactical situations. More combat actions
would not address these losses.

## Reproduction and checkpoints

All work is isolated to evals/gmPlan/capability and documentation.
Phase A 33d672dd. Initial Phase B 024f9c59 gave 59/81 and 68/104.
Inspecting the two lost LH05 answers exposed a spurious location
constraint on a non-spatial receipt. Final revision 7c190ff7 treats
receipt facts separately from collection, adds explanations for absent
choices and restored those two hits. No other grades changed between
passes. The initial summary is preserved. No prior grade was relabelled.

Use the two original traces with [the replay](../evals/gmPlan/capability/replay.ts)
from the experiment checkout. The output directory must be new.
The private evidence package contains both inputs.

```sh
unset OPENAI_API_KEY GM_VALIDATION_LOG GM_C_LOG GM_PLAN_LOG
A=evals/gmPlan/capability
bun "$A/audit.ts" /path/to/evidence/validation.jsonl
bun "$A/replay.ts" /path/to/evidence/validation.jsonl /path/to/evidence/phaseC.jsonl /tmp/new-planner-review
node_modules/.bin/vitest run --config vitest.evals.config.ts "$A/contract.eval.ts"
```

Typecheck, focused lint, formatting and 17 offline tests passed.
Both source hashes, schedules and edits verified. A truncated trace
was rejected. A separate Python check confirmed the 640 historical
grades against their original score files, rechecked all 320 proposed
Planner rulings against the logged choices and frozen fields, and
verified grounding, offers, summary hit counts, recovery and retention
of unchanged details. The other 320 archived Repair observations are
controls only. No API inference, browser test or integration.
