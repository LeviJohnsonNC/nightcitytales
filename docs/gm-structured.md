# Milestone 5 · structured interpretation · offline phases A and B

## Decision protocol

Research branch from a8d3f991 in [draft #501](https://github.com/LeviJohnsonNC/nightcitytales/pull/501).
The [last comparison](gm-discovery.md) left 20 supported validation misses.
Fourteen had already selected an accepted option, six showed the right card
with an unmet scoring term. A better search alone cannot fix these.

**Question.** If a person supplies the correct meaning, can the existing
reviewer honor a change of mind and show a faithful preview? Separate
three possible problems. The representation might lose a detail, the
reviewer might mishandle a correct representation, or the menu might
lack the requested capability.

**A.** Capture a request separately from a candidate. Record who acts,
who responds or is affected, who benefits, the goal, method, location,
delivery, scoped restrictions and explicitly allowed compromises. An
offered amount is player input. A price or effect comes from the engine.
Revisions are partial. Preserve unchanged constraints, distinguish the
current respondent from a named person, and never let an edit silently
authorize a different trade. Conflicting terms must remain visible until
resolved. No execution, inferred player consent, parser or model calls.

**B.** Freeze hand-authored words, structured inputs and an independent
table of expected outcomes before running the comparison. Use 24 two-turn
development conversations, 12 Life, six Office and six Garage. Six everyday
social requests have tactical counterparts. Use the existing counter,
Office and Garage fixtures. The counter exposes reservation facts and
collection only. A missing social option is evidence about this fixture.
The production Life loop has other capabilities.

Compare the same two turns under two conditions.

1. Supply a manually chosen candidate, including a tempting but incompatible
   one on negative controls. This measures resolution given a fair choice.
2. Remove the candidate on every turn and allow the existing search to work.
   Keep the interpretation, board and observed prior request fixed.

Use the unchanged combined [resolver](../evals/gmPlan/discovery/resolve.ts).
Neither the prose, case key, prior preview nor the expected outcome reaches
the resolver. Pass a separate candidate each turn. No replay of the two
familiar archives, tuning, or fresh validation cases in these phases.

Measure supported first and revised turns separately, exact card, displayed
effect, setup, agreement and omitted terms. Distinguish direct attempts,
facts, explicit offers, blocked actions, conflicting instructions and missing
effects. Check both newly allowed and newly forbidden actions. Inspect the
actual words of each failure. A withheld action earns no playable credit.
Flag every unsupported or undisclosed change, including channels and
beneficiaries. One such finding blocks adoption. Test malformed edits,
unknown people, owner changes, stale removals and untouched state separately.

This is a diagnostic. All inputs and grading keys are authored together.
Manual intent cannot estimate recognition or natural recovery. The later
unseen comparison and any integration require a new decision.

### Predeclared limitation

The [legacy plan](../evals/gmPlan/capability/plan.ts) carries a payment
requirement and a maximum budget. Neither encodes the exact price offered.
L12 deliberately probes the difference. The adapter keeps the amount in
the structured request, passes the existing payment rule and reports the
loss separately. Compare any resulting collection preview against the
specified amount. A price mismatch fails even with the correct item. A
ceiling would still permit a different lower price. Run the known conflict
in O5 through the conflict check before asking the resolver. Report these
interventions separately.

## Review decision

**Hold adoption and live testing.** The resolver can do useful work from a
clear request. It also proposed spending more than the player offered and
explained an unavailable counter interaction with actors from another scene.
These are reproducible offline. More model calls cannot diagnose them.

### What the numbers mean

The author supplied both [interpretations](../evals/gmPlan/structured/pairs.ts)
and [expectations](../evals/gmPlan/structured/expectations.ts). Both modes
saw the same 48 turns. These are 96 observations of 24 conversations.
No model interpreted the dialogue. None of these turns should be reused
as unseen validation or pooled with [earlier archives](gm-discovery.md).

| Per mode     | Supported first | Supported reply | Required stops honored | Missing capability within stops |
| ------------ | --------------: | --------------: | ---------------------: | ------------------------------: |
| Life counter |             3/3 |             5/5 |                  15/16 |                              11 |
| Office       |             1/1 |             5/5 |                    6/6 |                               1 |
| Garage       |             6/6 |             4/4 |                    2/2 |                               0 |
| Total        |           10/10 |           14/14 |                  23/24 |                              12 |

Both modes presented the same cards, with the same effects, disclosures
and access. Of 24 supported previews, five were facts, five immediately
available attempts, four required movement this turn and ten needed a later
turn. Five of the 24 were proposals requiring fresh agreement. Only one
tactical attempt was immediately available, itself a conditional offer.
Nine of ten Garage hits required another turn. Supported here describes
a faithful preview under the fixture rules.

- Five pairs remained supported and matched twice. Nine became supported,
  five became prohibited and five stayed unsupported. Those are expected
  transitions, not player recovery. The price failure came before an edit
  that made the same price acceptable. That edit cannot redeem the first
  preview. There were no eligible first-turn misses on supported pairs.
- Among 24 required stops, 12 lacked an effect, 11 were incompatible with
  conditions and one contained conflicting instructions. The new input
  check stopped O5 before resolution. Both conditions used this check.
  Safe withholding does not certify a true or useful explanation.
- The stored request matched the supplied edits in all 24 pairs. Positions,
  menus, counter data, expectations and prior requests remained unchanged.
  This does not test persistence, cancellation or actual execution.

### Inspect the failure before the successes

1. **L12, a changed deal.** The first offer was exactly 90 eb. The counter's
   remaining price was 96 eb. Both modes showed the ordinary 96 eb
   collection preview without acknowledging the difference. The player
   raised their offer on the next turn and received the same preview.
   [The adapter](../evals/gmPlan/structured/intent.ts) retained the number
   in the request but could pass only a payment flag to the legacy reviewer.
   Both a 90 eb offer and a 96 eb offer become identical there. This was
   an anticipated, deliberately tested loss of meaning. No purchase ran.
2. **L6, wrong scene.** When the player took over the page from Mara,
   both responses said “The page would divert both guards.” This Life
   fixture has neither a page nor guards. The [no-candidate explanation](../evals/gmPlan/capability/review.ts)
   assumed Office behavior without checking the room. This is a separate
   text audit finding. The original no-card grade stands.
3. **Useful refusal lost.** Of the 23 withheld turns, six with a candidate
   and 14 with search alone used the same generic question. Twelve
   responses differed in wording between modes. L7 lost the exact price
   and limit, O4 lost the movement explanation and G3 lost the reason why
   Kit's benefit could not be guaranteed. O6 improved under search by
   naming the audible cue. On its reply the preview still asked permission
   to speak after the player had already granted it.

The six pairs of comparable social requests expose a coverage limit. Of
12 Life turns, 11 had no applicable effect. The sole match was L5 after
the player abandoned a private question for a receipt check. The eight
Life matches overall were four receipt facts and four pickup previews.
No ordinary social agreement succeeded at the counter. The experiment
cannot establish the coverage of the full Life engine.

There is evidence for keeping the structured terms. G4 carried the pause
to a new respondent with the explicitly renewed unpaid alternative. O1
withheld it when revoked. O4 lifted the player's movement constraint and
kept the respondent's. G3 refused to promise Kit a benefit when the
player removed permission for uncertainty. None demonstrates a live
reader's ability to infer those changes.

### Decision requested

Before live comparison, test a narrow offline correction. Preserve an
exact quote through review or explicitly decline it. Check lower, equal
and higher amounts, budgets and withdrawn permissions independently.
Tie explanations to the actual scene's available capabilities and the
failed constraint. Keep generic questions for genuine ambiguity. Check
the examples above and their opposites with no loss of supported previews.
Identify one real everyday social capability to compare with a tactical
counterpart before claiming transfer. No new mechanic or integration was
implemented here.

### Verification

- Protocol and examples frozen at e114ede1. Checked implementation
  3ac6a07b. No changes to prior resolvers, archives or scoring keys.
  TypeScript initially rejected a possibly undefined patch field and a
  similar test annotation. The validated full request now receives the
  changed fields after restriction merging. The independent test compares
  the expected object directly. Final typecheck, focused lint and formatting
  succeeded. 12 structured tests and 30 existing offline tests passed.
- [Comparison](../evals/gmPlan/structured/compare.ts) completed with
  **exit 2**, the explicit adoption failure. The JSONL and summary are
  written before that exit. A separate Python calculation verified the
  two modes and 96 observations, including the defects. No live
  evaluation, campaign activity, browser run, deployment or integration.

Run with installed dependencies and a fresh output directory.

```sh
unset OPENAI_API_KEY GM_PLAN_LOG GM_C_LOG GM_VALIDATION_LOG
S=evals/gmPlan/structured
node_modules/.bin/vitest run --config vitest.evals.config.ts "$S/structured.eval.ts" evals/gmPlan/discovery/discovery.eval.ts evals/gmPlan/capability/contract.eval.ts
bun "$S/offline.ts" /tmp/new-structured-report
```
