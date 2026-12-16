# Milestone 5 · controlled validation · 16 December 2026 18:11 UTC

- User authorized new synthetic cases and live comparison, then review.
  No gameplay integration, push, deployment, campaign or browser work.
- /workspace/nightcitytales · LeviJohnsonNC/nightcitytales · local
  codex/gm-plan-experiment from be08ddb9. Verified main 6be93da0 and #500
  merged at that SHA. No published experiment branch. Exclude attachments/.
- [Protocol](gm-validation.md), [offline evidence](gm-offline-correction.md)
  and [Phase C](gm-phase-c.md). Readers, correction and scorer frozen.
  Isolated evals/gmPlan/holdout runner at 8a50d469. Four unscored live
  gpt-5.6-sol connectivity calls passed with no errors.
- Added 60 two-turn probes. Local schedule checks passed, 120 jobs.
  Per arm 41 supported first and 40 supported replies. 30 supported
  both, 11 close, 10 open, 9 neither. No scored results yet.
- Next run once at the committed keys, record /tmp/nct-m5-final/live.jsonl,
  verify scores and audit the actual previews for review.
