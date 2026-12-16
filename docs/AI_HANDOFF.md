# Milestone 5 · Phase C review · 16 December 2026 16:04 UTC

- Phase C authorized for isolated comparison only. Stop for user review.
  No integration, production edits, new campaign, push, PR or deployment.
- /workspace/nightcitytales · LeviJohnsonNC/nightcitytales. GitHub #500
  merged at 6be93da0. Verified same remote main and no published task
  branch. Local codex/gm-plan-experiment continues from 0f0a6fbe.
  Private attachments/ remain untracked.
- [Phase C findings](gm-phase-c.md) and [case ledger](gm-phase-c-cases.md).
  Earlier [A/B comparison](gm-plan-experiment.md) remains intact.
- Implementations in evals/gmPlan/phaseC at 2c6ea4c6. Live trial on
  3d4c81bc with frozen terms, grade rules and probes. Review commit
  adds offline report.ts, checks.eval.ts and docs only.
- Preliminary smoke caught the repair adapter bypassing the terms
  check. Corrected and asserted the actual readings on a new smoke.
  Full run on gpt-5.6-sol exited 0. Six tests passed including five
  deterministic checks and 400 live calls with no generation failures.
  Four grade checks, typecheck, ESLint and verification of all 400
  synthetic observations passed. No browser or save testing.
- M4 full first hits 13/27 repaired, 10/27 planner. New first hits 13/21
  and 15/21. New recovery 0/6 and 0/4. All 96 unsupported turns per
  reader declined. Replaying every eligible option against recorded terms
  found no compatible option in 64/82 misses across both readers.
- On this machine, private review and trace archive under
  /workspace/shared/Night-City-Tales-M5/Phase-C. Raw output is outside Git.
- **Do not integrate either reader.** Recommend an offline test of hard
  restrictions versus preferences and compatibility with known effects,
  followed by fresh independent evidence if approved. No additional
  implementation or paid validation authorized in this checkpoint.
