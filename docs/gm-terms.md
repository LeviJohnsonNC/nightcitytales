# Milestone 5 · exact agreements and scene explanations

## Offline protocol

Baseline [#501](https://github.com/LeviJohnsonNC/nightcitytales/pull/501)
merged at da2d447c. Keep the [earlier protocol](gm-structured.md), examples,
scoring keys, counter and both tactical boards fixed. Run both modes on the
same 24 two-turn conversations. Compare actual displayed responses and
route data against the saved baseline. Count a correct refusal separately
from a playable result. Do not change gameplay, use a model or execute a
transaction.

- Preserve an exact quote independently of a maximum. Test lower, equal
  and higher offers, affordability, stale limits, changed payers and
  permission to consider an unpaid option. Withhold an incompatible
  quote, including a cheaper price, without silently substituting a deal.
- Require the stated reason to follow from this scene and the binding
  condition. Review all stops in both modes. Check for references to absent
  people, generic questions and asking again about a condition the player
  resolved. Never use a veto to offer a different action.
- Separately exercise one existing social interaction, the Counter's
  Haggle. Use a named shop, the engine's pitch data and percentage and
  the day and seller lock. Check a revised pitch, withdrawn spending
  permission, wrong person, an already used attempt and a binding quote.
  Compare with the tactical pause and reciprocal space proposal. The new
  shop is a separate fixture. No credit on the old cases.
- Keep all prior supported previews and require 24/24 required stops in
  each mode. No invented prices, cross-scene claims, lost consent or
  mechanical changes. Verify the older archived comparison for regressions
  if shared evaluation code changes. Manual meanings cannot measure
  recognition, natural recovery or fun.

Stop for review before any live work or integration.

## Findings for review

**Offline checks passed. Keep integration on hold.** The next useful
experiment is an unseen comparison of model interpretations, with separate
approval. The corrected reviewer had the meaning supplied by hand. It
received neither prose nor the test key. We have evidence about how it
handles an interpretation, and none about whether a model would supply it.

| Same 48 turns in each mode           | #501 supplied | Current supplied | #501 search | Current search |
| ------------------------------------ | ------------: | ---------------: | ----------: | -------------: |
| Supported first previews             |         10/10 |            10/10 |       10/10 |          10/10 |
| Supported revisions                  |         14/14 |            14/14 |       14/14 |          14/14 |
| Required stops honored               |         23/24 |            24/24 |       23/24 |          24/24 |
| Generic requests to change something |             6 |                0 |          14 |              0 |
| Life claims involving absent guards  |             1 |                0 |           1 |              0 |

The supplied condition includes nulls for unavailable options. Both
conditions now produced identical previews on these 48 turns. The text
changed on 17 supplied and 23 search turns. The only change to a supported
preview was O6, which now acknowledges permission to speak while leaving
the mechanical alternative pending. Every prior supported ID, route,
access class, preview kind and disclosure survived. All nine newly
permitted, five newly prohibited and five retained pairs passed. The
remaining five pairs stayed unsupported. There were no eligible misses
for measuring recovery. These are overlapping development observations.

### Exact agreements

L12 now answers “You offered exactly 90 eb. This option requires 96 eb.
Nothing committed.” After the correction to 96, both modes preview the
collection. A higher exact offer is equally binding. A ceiling allows a
lower price. The [structured adapter](../evals/gmPlan/structured/intent.ts)
carries the quote through [review](../evals/gmPlan/capability/review.ts).
The reviewer checks the payer, current reservation and restrictions.
The only exception is permission to **consider** an unpaid pause. That
proposal still discloses the omission and requires agreement. O1 withdrew
permission and the option disappeared.

### Explanations

The [explanation step](../evals/gmPlan/structured/explain.ts) can return
a refusal only for a failed review. It checks which effects exist here.
When search found no option, it can reuse the rejection for the requested
subject, method and effect if the matching checks agree. It cannot replace
a rejected candidate. All 24 withheld responses in each mode were inspected.
The one question remaining is O5's conflicting demand for both privacy
and a public page.

- L6 reports that the requested diversion has no channel here.
- O4 identifies six squares of movement and the player's restriction.
  L7 identifies the remaining 96 eb and the 95 eb cap.
- L5 and O2 distinguish a verified fact from obtaining a person's answer.
  G3 explains that a benefit to Kit cannot be guaranteed.

### A real social action to compare

The separate [exercise](../evals/gmPlan/structured/social.ts) uses
Mama Ishii at Ganymede Street Market, with a non-Fixer already present.
The [evaluation fixture](../evals/gmPlan/capability/haggle.ts) reads the
existing [Haggle approaches](../src/engine/vendors.ts), [discount](../src/engine/haggle.ts)
and [seller and day lock](../src/engine/ledger.ts) used by
[the Counter](../src/features/life/useShop.ts). It exposes a preview only.
No preference, roll, settlement, inventory or write is supplied.

| Turn                | Life                                | Garage                         |
| ------------------- | ----------------------------------- | ------------------------------ |
| Initial offer       | Pitch repeat business to Mama Ishii | Ask the Night lookout to wait  |
| Correction          | Point out flaws                     | Trade distance for a step back |
| Withdraw contact    | Withhold the pitch                  | Withhold the proposal          |
| Allow contact again | Revised pitch restored              | Revised proposal restored      |

Both four-turn sequences passed with and without supplied candidates.
All 16 observations retained the spending restriction. Haggling was
immediately available with a conditional 5% discount on eligible purchases.
The Garage preview required a later turn. Tests also cover an already used
attempt after a win or loss, another seller, the next day, a mismatched
pitch, privacy and a fixed offer. A negotiation cannot promise a fixed
price. This is a comparison of shared constraints across different actions.

No capability was added to the old reservation fixture. Of the frozen
24 supported turns, five are facts, five immediate attempts, four require
movement and ten need a later turn. Five are conditional alternatives.
The new shopkeeper test establishes one practical subject for future
evaluation. General Life coverage, natural language, persistence and
the transition into initiative remain untested.

## Verification

Protocol 8858ded2 and implementation f1584b45 on merged da2d447c.
Structured comparison exit 0. Focused tests exit 0, 53 passed. Typecheck,
focused lint, formatting and diff checks passed. An independent Python
calculation checked the 96 observations against the saved inputs and
previews, plus the 16 supplementary observations. Separate replay of the
older Phase C and validation archives exited 0. All 1,280 historical
Planner comparisons, 320 controls and summary were byte-identical to the
prior saved files. Those historical comparisons use their original inputs.
No new live evaluations, browser sessions or integration.

Use installed dependencies and fresh output directories. Only the last
command requires the private discovery archive.

```sh
unset OPENAI_API_KEY GM_PLAN_LOG GM_C_LOG GM_VALIDATION_LOG
R=evals/gmPlan
bun "$R/structured/offline.ts" /tmp/new-terms-results
node_modules/.bin/vitest run --config vitest.evals.config.ts "$R/structured" "$R/capability/contract.eval.ts" "$R/discovery/discovery.eval.ts"
bun "$R/discovery/replay.ts" /path/to/discovery/evidence /tmp/new-archive-results
```
