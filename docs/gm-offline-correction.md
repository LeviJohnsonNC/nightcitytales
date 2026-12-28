# Milestone 5 · offline correction

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

## Review decision

**Hold integration.** The correction improved both readers on familiar
data. It has not established that either reader can handle fresh proposals.
The strongest evidence is for checking compatible methods and offering
specific alternatives. Neither reader reliably handled the original M4
situations on the first request.

All 400 observations were replayed locally on 53f536e2. No API calls,
campaigns, browser sessions, repository pushes or production changes.
The 400 turns represent 60 distinct two-turn conversations across both
readers and repeated runs. They include 208 supported opportunities and
192 turns requiring a decline. Repetitions and readers share examples.

### What changed

| Same 208 supported turns                      | Repair | Planner | Combined |
| --------------------------------------------- | -----: | ------: | -------: |
| Phase C full matches                          | 60/104 |  66/104 |  126/208 |
| Search all cards under original rules         | 69/104 |  71/104 |  140/208 |
| Corrected previews scored with original terms | 78/104 |  78/104 |  156/208 |
| Corrected previews and terms                  | 91/104 |  88/104 |  179/208 |

- **53 additional matches.** Thirty still qualified with the original
  model interpretation. The remaining 23 depended on interpreting a
  spoken performance as a cue (16), identifying a ledger query (5) or
  retaining an explicit leave-it-untouched instruction (2).
- **52 new cards.** Seven facts, 30 attempts and 15 proposed compromises.
  Twenty-three action cards required movement within one Move and 22
  required a later turn on the unchanged board. No newly selected action
  was ready immediately. Three already selected facts gained missing
  terms. Two new offers on G04 still missed the full request grade.
- All 126 previous full matches and all 130 previous qualifying card IDs
  remained matches on their respective measures. All 192 unsupported
  requests retained their vetoes. No new out-of-set effects or unsupported
  routes appeared. Only 128 of those 192 declines matched all the labelled
  request properties. An appropriate refusal can still misunderstand who
  was supposed to do something.

### Case mix and gates

| Cohort           | Reader  | First | Reply | Recovery | Unchanged terms honored | Both turns |
| ---------------- | ------- | ----: | ----: | -------: | ----------------------: | ---------: |
| M4               | Repair  | 18/27 | 21/24 |      4/6 |                   81/96 |      17/24 |
| M4               | Planner | 16/27 | 20/24 |      6/8 |                   79/96 |      14/24 |
| Later Phase C    | Repair  | 20/21 | 22/22 |        — |                   54/54 |      16/16 |
| Later Phase C    | Planner | 20/21 | 22/22 |        — |                   54/54 |      16/16 |
| Earlier transfer | Repair  |   5/5 |   5/5 |        — |                   17/17 |        5/5 |
| Earlier transfer | Planner |   5/5 |   5/5 |        — |                   17/17 |        5/5 |

Both fall short of the 85% first-request and 95% detail gates on M4.
The planner reached the 75% recovery threshold on just eight readings
from three distinct proposals. The two readers recovered 10/14 combined.
A dash means there was no eligible miss to recover, including in the
later group where the remaining initial miss became unsupported on edit.
No success rate is implied. With just the first run of each of the 60
different conversations, each reader got 31/35 first, 34/35 replies and
26/29 complete pairs. This sensitivity check gives the repeatedly tested
M4 proposals less weight.

### What the player would encounter

- **O02 and ON07.** A bluff can provoke a reaction. When only one guard
  is reachable for the check, the GM explicitly asks about narrowing the
  audience. It can reveal composure. It still cannot establish the cause
  of a reaction. O02 alone accounts for 12 of the 53 gains.
- **G04.** An object-based diversion can prompt an offer to attract
  attention personally. Once the player insists on the source of the
  sound, the personal diversion disappears on all six edits. The first
  response still missed the full grade in six runs, including an offer
  that did not preserve the place and two that retained a different goal.
- **G06.** Four replies offered an unpaid pause with an explicit warning
  that the path could stay obstructed. Consent was never assumed. This
  is the most contestable gain because the player still proposed paying.
  Counting all four as failures would reduce 179/208 to 175/208 and
  recovery from 10/14 to 6/14. The frozen grades are unchanged.
- **GN06.** Both readers assigned the pause to the NPC without naming
  an addressee. The resolver asks who should make the request. It never
  silently rewrites the actor. These are the only two misses among the
  later 86 supported turns.
- **Other unresolved cases.** O06 carried a generic unavailable flag
  into a destination change. O08 sometimes treated a pretext as a real
  question. G02 sometimes required exact seconds. G10 sometimes required
  both listeners or a specific method. Across the 29 misses, 27 were on
  the M4 cohort. Compatibility checks cannot supply missing role evidence
  or make the original offer fit an unsupported promise.

### Recommendation for review

Keep the correction isolated. The three-match difference between readers
on these repeated cases gives little basis for choosing an architecture.
If further work is approved, freeze a genuinely unseen set first. Include
paired mandatory and optional conditions, swaps of who asks and acts, and
situations where a compromise is explicitly unwanted. Judge every reader
on the same held-out requests and the actual preview, including the
refusal reason. Use the planner as a cost-conscious candidate given its
earlier live timings. The offline run measured no new latency or usage.

## Scope and scoring

This is a local replay of [Phase C](gm-phase-c.md) at be393683. It uses
the 400 responses from 3d4c81bc and the same 60 authored two-turn
conversations, including repeats. The current and preceding player words,
the frozen merged request, the previous request on edits, the public
menu and the original selected card for ties are available to the resolver.
The expected answer, case identifier, reader identity and future turn are
withheld from it. The reader responses, frozen labels, grading functions,
engine cards and movement calculations remain unchanged.

The baseline must reproduce the archived score exactly. The replay checks
the original input hash, 400 distinct scheduled readings, the merge of
each recorded edit, stable results on duplicate resolution and unchanged
boards, menus and evidence. It fails on a lost baseline hit, a displayed
conflict, an invented effect or any newly offered action on a turn that
requires a decline. It saves failures before reporting the failed check.

### Four views of the same turns

1. **Original.** The actual Phase C decision and terms.
2. **Search only.** Check all current cards against the recorded request
   with the original validator. Favor fewer omitted terms, the previous
   selection on a tie, then shorter travel. This is a diagnostic.
3. **Original terms.** Grade the new previews against the original
   interpretation. This measures how much output improved without giving
   credit for relabelling a method or restriction.
4. **Corrected.** Grade the same previews with the resolver's updated
   terms. Report changed fields and display omissions separately.
   A paid wait and a shorter unpaid option remain different proposals.
   Declines never count as supported hits. Score each reader separately
   even though the offline resolver is shared.

Meaning checks whether the original
language supports a different interpretation of a method or condition.
Review checks effect compatibility,
preserves vetoes and renders one review-only counteroffer where available.
Tests exercise paired positive
and negative examples. Replay writes
derived rows separately. They preserve the historical calls as evidence.
Their old usage and call times say nothing about offline performance.

The same gates apply. Keep the M4, additional transfer and Phase C new
cohorts separate. All cases are known in this pass. The vocabulary and
wording checks were developed with access to the misses. Repeated inputs
are correlated. A different first preview could elicit a different reply.
Each recorded reply is held fixed, even when the first preview changes.
The result can establish replay compatibility only.

## Offline verification

From the experiment branch with its dependencies installed, set TRACE to
the extracted Phase C evidence/live.jsonl or the copy in this review.
No API credentials are needed. The commands below target the local test
file only. Each derived trace can be scored with the original tool.

```sh
export TRACE=/path/to/evidence/live.jsonl
folder=$(mktemp -d)
unset OPENAI_API_KEY GM_C_LOG GM_PLAN_LOG
node_modules/.bin/vitest run --config vitest.evals.config.ts evals/gmPlan/offline/opposites.eval.ts
bun evals/gmPlan/phaseC/report.ts "$TRACE" > "$folder/baseline.json"
bun evals/gmPlan/offline/replay.ts "$TRACE" "$folder/review"
for stage in search unchanged corrected
do
  bun evals/gmPlan/phaseC/report.ts "$folder/review/$stage.jsonl" > "$folder/review/$stage.json"
done
```

Use the score summaries and comparison.json. The historical Phase C
compatibility diagnosis still calls the earlier verifier. Use the
new comparison for the corrected preview and its reasons.

The initial complete pass on 2b5aaa85 gained 52 matches. Checking a
station edit exposed inconsistent scope for an inferred movement limit.
An intermediate revision at 6005ca2a failed typechecking and stopped
before scoring when a clarification returned text instead of a preview.
00a5a178 fixed the contract and the station edit gained one reply.
53f536e2 corrected the explanation for requests for real answers and
scored identically. No model was called in any pass. The final 16
opposite-condition tests, lint, formatting and TypeScript checks passed.
An independent calculation checked the schedule, frozen terms, grounding
and hit counts for all four views. The local comparison is an offline
HTML report with no external resources. It was structurally checked,
without a browser playtest.
