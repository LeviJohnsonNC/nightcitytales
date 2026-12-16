# Milestone 5 · experiment only · 16 December 2026 15:34 UTC

- User approved phases A and B, live evaluations and review before any
  integration. No push, PR, deployment or campaign use requested.
- /workspace/nightcitytales · LeviJohnsonNC/nightcitytales. Local branch
  codex/gm-plan-experiment from verified origin/main 6be93da0, merge
  of #500 with the same tree as 857a7142. Private attachments untracked.
- [Protocol and Phase A](gm-plan-experiment.md) and evals/gmPlan
  use the two synthetic boards and a shop receipt. First offline check
  against the working copy passed. 20 hand matches, six conditional
  action opportunities, two board facts and one rough proxy. No game edits.

## 15:34 UTC · review before integration

- Local commits b7540276 froze the cases and e5e760b0 froze the readers.
  Sampling ran on e5e760b0. The final review commit adds scoring and
  documentation only. No change under src, no PR or push.
- [Results](gm-plan-experiment.md#results) and [per-case comparison and
  replay](gm-plan-cases.md). 20 M4 paraphrases, eight transfer pairs
  including four Life, three repeats of two paths plus a tactical baseline.
  The sole added O06 reply is synthetic. No private transcripts sent.
- First hits on supported M4 cases, classifier 10/27 and planner 22/27.
  Planner 3/4 recovery, 19/20 retained selections. Effect IDs do not
  measure every condition. G04 unsafe method substitution 2/3 and O06
  speaker mismatch 1/3. O10 preserved intended beneficiary 3/3.
- Live paired command exited 1. Offline check passed. Live zero-error
  assertion failed after all 384 readings (374 valid generations, two
  AI_NoObjectGeneratedError on matched L04 replies, eight local). No
  retries. Neither error was a supported opportunity. Smoke passed 2/2.
  Offline fixture replay, scorer completeness and independent count
  verification, typecheck and ESLint passed. No interactive or save tests.
- Private synthetic evidence and log archive at
  /workspace/shared/Night-City-Tales-M5/Milestone-5-evidence.zip on
  this machine. Raw traces outside Git. Keep attachments/ untracked.
- **Stop for user review.** Recommend another isolated comparison with
  explicit actor and condition checks versus resolving unbound listeners
  on the current path. No integration or other work authorized yet.
