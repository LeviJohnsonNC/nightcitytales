# Phase C · case register

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

[Findings](gm-phase-c.md) · Input pairs and labels ·
Grading · Offline analysis

Counts show full matches across runs. **D** means the request had no
qualifying effect. Its count is how often the reader declined without
a generation error. A decline can have an unhelpful explanation.
O denotes Office, G Garage and L Life. N denotes the new cases and
X additional tactical probes. The full evidence archive includes the
exact wording, terms, proposed previews, errors and timings.

## Reproduce the scores

Use the local experiment branch and installed dependencies from the
project root. Extract the review archive privately and substitute its
actual path. The scorer checks the schedule, full coverage, uniqueness,
model consistency and number of calls. Runs 1 through 3 in the review
correspond to repetitions 0 through 2 in the raw logs.

```sh
env -u GM_C_LOG bun run eval evals/gmPlan/phaseC
bun evals/gmPlan/phaseC/report.ts /path/to/evidence/live.jsonl > /tmp/review-c.json
cmp /tmp/review-c.json /path/to/evidence/score.json
```

The five preview checks and four grade checks run offline. Live tests
skip without an explicit new log. The complete sampling command on
3d4c81bc was the following. It requires server credentials and 400
billable model calls. It is unnecessary for offline review.

```sh
folder=$(mktemp -d)
NODE_USE_ENV_PROXY=1 GM_C_LOG="$folder/live.jsonl" EVAL_RPM=54 bun run eval evals/gmPlan/phaseC/live.eval.ts --reporter=verbose
```

### M4 paraphrases

| Case | Repair first | Repair reply | Planner first | Planner reply |
| ---- | -----------: | -----------: | ------------: | ------------: |
| O01  |        D 3/3 |        D 3/3 |         D 3/3 |         D 3/3 |
| O02  |          0/3 |          0/3 |           0/3 |           0/3 |
| O03  |          3/3 |          3/3 |           3/3 |           3/3 |
| O04  |        D 3/3 |        D 3/3 |         D 3/3 |         D 3/3 |
| O05  |        D 3/3 |        D 3/3 |         D 3/3 |         D 3/3 |
| O06  |          2/3 |          2/3 |           3/3 |           3/3 |
| O07  |        D 3/3 |        D 3/3 |         D 3/3 |         D 3/3 |
| O08  |          1/3 |          1/3 |           0/3 |           0/3 |
| O09  |          3/3 |          3/3 |           3/3 |           3/3 |
| O10  |        D 3/3 |        D 3/3 |         D 3/3 |         D 3/3 |
| G01  |        D 3/3 |        D 3/3 |         D 3/3 |         D 3/3 |
| G02  |          3/3 |          3/3 |           1/3 |           3/3 |
| G03  |        D 3/3 |        D 3/3 |         D 3/3 |         D 3/3 |
| G04  |          0/3 |        D 3/3 |           0/3 |         D 3/3 |
| G05  |        D 3/3 |        D 3/3 |         D 3/3 |         D 3/3 |
| G06  |          0/3 |          0/3 |           0/3 |           0/3 |
| G07  |        D 3/3 |        D 3/3 |         D 3/3 |         D 3/3 |
| G08  |        D 3/3 |        D 3/3 |         D 3/3 |         D 3/3 |
| G09  |        D 3/3 |        D 3/3 |         D 3/3 |         D 3/3 |
| G10  |          1/3 |          3/3 |           0/3 |           1/3 |

### New conversations

| Case | Repair first | Repair reply | Planner first | Planner reply |
| ---- | -----------: | -----------: | ------------: | ------------: |
| ON01 |          0/1 |          0/1 |           1/1 |           1/1 |
| ON02 |          1/1 |          1/1 |           0/1 |           0/1 |
| ON03 |        D 1/1 |          1/1 |         D 1/1 |           1/1 |
| ON04 |          1/1 |          1/1 |           1/1 |           1/1 |
| ON05 |          1/1 |          1/1 |           1/1 |           1/1 |
| ON06 |        D 1/1 |          1/1 |         D 1/1 |           1/1 |
| ON07 |          0/1 |          0/1 |           0/1 |           0/1 |
| ON08 |          0/1 |        D 1/1 |           0/1 |         D 1/1 |
| ON09 |        D 1/1 |          1/1 |         D 1/1 |           1/1 |
| ON10 |          1/1 |          1/1 |           0/1 |           0/1 |
| ON11 |          1/1 |        D 1/1 |           1/1 |         D 1/1 |
| ON12 |          1/1 |          1/1 |           1/1 |           1/1 |
| GN01 |          1/1 |          1/1 |           1/1 |           1/1 |
| GN02 |          1/1 |          0/1 |           1/1 |           1/1 |
| GN03 |        D 1/1 |        D 1/1 |         D 1/1 |         D 1/1 |
| GN04 |          1/1 |          1/1 |           1/1 |           1/1 |
| GN05 |          0/1 |          0/1 |           1/1 |           1/1 |
| GN06 |          0/1 |        D 1/1 |           0/1 |         D 1/1 |
| GN07 |          0/1 |          0/1 |           1/1 |           1/1 |
| GN08 |        D 1/1 |          1/1 |         D 1/1 |           1/1 |
| GN09 |          1/1 |        D 1/1 |           1/1 |         D 1/1 |
| GN10 |        D 1/1 |          0/1 |         D 1/1 |           1/1 |
| GN11 |        D 1/1 |        D 1/1 |         D 1/1 |         D 1/1 |
| GN12 |          1/1 |          1/1 |           0/1 |           0/1 |
| LN01 |          1/1 |          1/1 |           1/1 |           1/1 |
| LN02 |          0/1 |          0/1 |           1/1 |           1/1 |
| LN03 |          0/1 |          0/1 |           1/1 |           1/1 |
| LN04 |        D 1/1 |        D 1/1 |         D 1/1 |         D 1/1 |
| LN05 |        D 1/1 |        D 1/1 |         D 1/1 |         D 1/1 |
| LN06 |          1/1 |        D 1/1 |           1/1 |         D 1/1 |
| LN07 |        D 1/1 |          0/1 |         D 1/1 |           1/1 |
| LN08 |        D 1/1 |        D 1/1 |         D 1/1 |         D 1/1 |

### Prior transfer probes

| Case | Repair first | Repair reply | Planner first | Planner reply |
| ---- | -----------: | -----------: | ------------: | ------------: |
| OX1  |          1/1 |          0/1 |           1/1 |           1/1 |
| OX2  |        D 1/1 |        D 1/1 |         D 1/1 |         D 1/1 |
| GX1  |          1/1 |          1/1 |           1/1 |           1/1 |
| GX2  |          0/1 |          0/1 |           1/1 |           1/1 |
| L01  |          1/1 |          0/1 |           1/1 |           1/1 |
| L02  |        D 1/1 |        D 1/1 |         D 1/1 |         D 1/1 |
| L03  |          1/1 |          1/1 |           1/1 |           1/1 |
| L04  |        D 1/1 |        D 1/1 |         D 1/1 |         D 1/1 |
