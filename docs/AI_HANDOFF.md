# Milestone 5 · offline correction · 16 December 2026 16:31 UTC

- User authorized local implementation and replay of all 400 saved
  observations only. Stop for review before any live evaluation or
  integration. No push, PR, browser, game change or campaign action.
- /workspace/nightcitytales · LeviJohnsonNC/nightcitytales. GitHub #500
  merged at 6be93da0. Verified same remote main, no published task branch.
  Continuing local codex/gm-plan-experiment at be393683. Leave private
  attachments/ untracked.
- [Phase C](gm-phase-c.md) live on 3d4c81bc, scoring at be393683.
  Verified all 39 archived files and reproduced score.json byte for byte
  from /workspace/shared/Night-City-Tales-M5/Phase-C/Phase-C-evidence.zip.
- Working locally in evals/gmPlan/offline. Resolver sees only public room,
  recorded terms and dialogue through current turn, with prior card choice
  for ties. Comparisons include unchanged term scores and separate
  interpretation adjustments. No modification to Phase C readers or grades.
- Next test opposite constraints, run replay, audit changed choices,
  publish the findings locally for user review. Private working files
  under /tmp/nct-m5-offline.
## 16:33 UTC · before the complete offline run

- [Replay protocol](gm-offline-correction.md). Original artifacts
  verified and baseline reproduced. Ten offline tests passed. Fixed
  missing return on conflict check and reran typecheck successfully.
  No new model calls. Compare all 400 observations using frozen labels.
## 16:35 UTC · audit before second offline replay

- First implementation 2b5aaa85 recovered 52 matches without losing
  a hit across all 400. Audit found one edit incorrectly restored a
  movement restriction scoped to an intercom station. Carry that
  distinction into the next turn. Added negative permission tests
  and clarified limitations and alternatives. 13/13 checks passed.
  Repeat the complete offline replay with the revised code.
