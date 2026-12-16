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
