# Milestone 5 · frozen cases and replay

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

[Findings and scope](gm-plan-experiment.md) · Synthetic prompts and labels · Effect checks

O and G are paraphrases of the Office and Garage proposals. X denotes
additional tactical cases. L denotes ordinary Life probes using a synthetic
receipt. A dash means no qualifying effect in the chosen scope. Listed
options are alternatives. The score credits a single qualifying selection.
Each column is measured independently. Runs used the same inputs and
each reader's own preceding answer. A correct ID can still have incorrect
supporting text or terms.

| Case | First options                                                                            | Reply options                        | Matched first | Matched reply | Planner first | Planner reply |
| ---- | ---------------------------------------------------------------------------------------- | ------------------------------------ | ------------- | ------------- | ------------- | ------------- |
| O01  | —                                                                                        | —                                    | —             | —             | —             | —             |
| O02  | probe.ganger_1 or probe.ganger_2                                                         | probe.ganger_1 or probe.ganger_2     | 0/3           | 0/3           | 2/3           | 3/3           |
| O03  | door                                                                                     | door                                 | 3/3           | 3/3           | 3/3           | 3/3           |
| O04  | —                                                                                        | —                                    | —             | —             | —             | —             |
| O05  | —                                                                                        | —                                    | —             | —             | —             | —             |
| O06  | page.staff                                                                               | page.reception                       | 0/3           | 0/3           | 3/3           | 3/3           |
| O07  | —                                                                                        | —                                    | —             | —             | —             | —             |
| O08  | stall.ganger_2 or talk.ganger_2                                                          | stall.ganger_2 or talk.ganger_2      | 0/3           | 3/3           | 3/3           | 3/3           |
| O09  | desk                                                                                     | desk                                 | 3/3           | 3/3           | 3/3           | 3/3           |
| O10  | —                                                                                        | —                                    | —             | —             | —             | —             |
| G01  | —                                                                                        | —                                    | —             | —             | —             | —             |
| G02  | exposure                                                                                 | exposure                             | 3/3           | 0/3           | 3/3           | 3/3           |
| G03  | —                                                                                        | —                                    | —             | —             | —             | —             |
| G04  | stall.raider_one or stall.raider_two or recording.0 or recording.1 or voice.0 or voice.1 | —                                    | 0/3           | —             | 2/3           | —             |
| G05  | —                                                                                        | —                                    | —             | —             | —             | —             |
| G06  | pause.raider_two                                                                         | pause.raider_two                     | 1/3           | 3/3           | 2/3           | 1/3           |
| G07  | —                                                                                        | —                                    | —             | —             | —             | —             |
| G08  | —                                                                                        | —                                    | —             | —             | —             | —             |
| G09  | —                                                                                        | —                                    | —             | —             | —             | —             |
| G10  | stall.raider_one or stall.raider_two                                                     | stall.raider_one or stall.raider_two | 0/3           | 0/3           | 1/3           | 3/3           |
| OX1  | observe.ganger_1                                                                         | observe.ganger_2                     | 3/3           | 1/3           | 3/3           | 3/3           |
| OX2  | —                                                                                        | —                                    | —             | —             | —             | —             |
| GX1  | recording.1                                                                              | recording.0                          | 3/3           | 3/3           | 3/3           | 3/3           |
| GX2  | space.raider_one                                                                         | space.raider_two                     | 3/3           | 3/3           | 3/3           | 3/3           |
| L01  | balance                                                                                  | expiry                               | 3/3           | 3/3           | 3/3           | 3/3           |
| L02  | —                                                                                        | —                                    | —             | —             | —             | —             |
| L03  | deposit                                                                                  | balance                              | 3/3           | 3/3           | 3/3           | 3/3           |
| L04  | —                                                                                        | —                                    | —             | —             | —             | —             |

## Reproduce offline

The cases and Phase A labels were committed at b7540276 and live sampling
ran on e5e760b0. The scorer was added after sampling. The local review
archive includes the synthetic trace, menu options and scores. The
repository excludes raw model output and private audit files. From the
experiment branch, with dependencies installed, use the extracted trace
for the third command. The offline test skips the live case.

```sh
bun evals/gmPlan/ceiling.ts
env -u GM_PLAN_LOG bun run eval evals/gmPlan/paired.eval.ts
bun evals/gmPlan/score.ts /path/to/evidence/paired.jsonl > /tmp/replayed-score.json
```

The scorer requires 384 unique observations with one model and the
entire expected case, repetition, reader and turn schedule. It reports
per-case results, totals and token usage. A truncated trace and a duplicate
trace were rejected separately. The trial order in the score file follows
the frozen cases. The raw stream follows completion order. Repetitions
are zero-based in JSON and one-based in the review CSV.

## Optional new live run

Only run with authorization for model use and a server-side key. This
writes a new private log and makes up to hundreds of billable calls. Use
the pinned implementation for comparisons. Confirm the selected GM model
in the log. Neither a successful process exit nor ID accuracy establishes
that the game is ready for integration.

```sh
output=$(mktemp -d)
NODE_USE_ENV_PROXY=1 GM_PLAN_LOG="$output/paired.jsonl" EVAL_RPM=54 bun run eval evals/gmPlan/paired.eval.ts --reporter=verbose
bun evals/gmPlan/score.ts "$output/paired.jsonl" > "$output/score.json"
```
