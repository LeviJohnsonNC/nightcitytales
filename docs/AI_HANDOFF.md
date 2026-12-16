# Milestone 5 · Phase C only · 16 December 2026 15:51 UTC

- User authorized two isolated implementations, live comparison and
  review before integration. No push, PR, production edits or campaigns.
- /workspace/nightcitytales · LeviJohnsonNC/nightcitytales. GitHub #500
  merged at 6be93da0. Confirmed same remote main and no published task
  branch. Continuing local codex/gm-plan-experiment at 0f0a6fbe.
  Private attachments/ remain untracked.
- [A/B findings](gm-plan-experiment.md#results) and [case ledger](gm-plan-cases.md).
  22/27 first IDs matched for the planner versus 10/27 with classifier.
  G04 and O06 exposed why IDs are insufficient. Prior private archive
  in /workspace/shared/Night-City-Tales-M5.
- evals/gmPlan/phaseC adds read-only prototype readers and shared preview
  validation. A preliminary four-call smoke exposed bypass of the terms
  check in the mock adapter. Corrected the binding and required an actual
  parsed request. Second smoke passed 6/6 including four live calls.
  Added explicit revalidation of generic response after typecheck error.
  No scored sampling yet.
- Next freeze labels, probes and scoring then run and audit. Local private
  traces in /tmp/nct-m5c. Stop for review before integration.

## 15:54 UTC · before sampling

- Implementations checkpointed at 2c6ea4c6. New probes written afterward.
  [Protocol](gm-phase-c.md), phaseC/suite.ts and grade.ts freeze labels
  and grading for 60 different pairs, 400 readings including repeats.
  Typecheck and ESLint passed. Run one full schedule. Keep all failures.
