# Milestone 3 · A Dependable Game Master · 2026-12-16 01:07 UTC

Goal · Implement Milestone 3, A Dependable Game Master.

## State

- /workspace/nightcitytales · LeviJohnsonNC/nightcitytales.
  [PR #498](https://github.com/LeviJohnsonNC/nightcitytales/pull/498)
  merged at 1174e2fd. Remote main verified there. PR head 9fd621fa has
  the same tree. Last implementation cd3a2c65.
- Local docs branch codex/prepare-498-playtests based on 1174e2fd.
  Test packet dfa73fbf, preparation handoff 81f3b81b. This checkpoint
  updates docs/gm-understands.md, ROADMAP.md item 5 and this handoff.
  Documentation only, local commit, no push or deployment. Preserve
  untracked attachments/ and all private evidence outside Git.
- [Published assessment](gm-understands.md#published-playtest-assessment)
  and [source check](gm-understands.md#published-source-check).
  Both client and server ca69de6fd2d04be8 before and after reload in
  all four reported sessions. Two saves in one Chrome profile. Limited
  blindness. Both reviewers assessed the same two samples.

## Findings

- Matched 20 frozen proposals, their reopenings and 19 submitted replies
  to the transcripts and grades. One blocked reply. 5/20 first recognition,
  0 Exact, 4 Useful, 0/16 recovered. 5/89 details honored and another 44
  in wording only. Both saves survived, no observed unintended commitments.
  Neither the previous grading of details nor the changing proposals allow
  a clean estimate of regression.
- Local in-memory checks of the unchanged #498 TypeScript reproduced
  Office 09 question becoming a stall and the public player relay for
  all three Garage private or delegated phrasings. No campaigns opened,
  model calls, new browser testing or changes to gameplay during review.
- The [fixed evaluation](gm-understands.md#evaluation) had passed 50/51
  cases. The stamp expectation accepts a move whose actual information
  flow is reversed. Keep fixed checks separate from player success.

## Milestone 3 · 2026-12-16 01:00 UTC

Approved. Local codex/dependable-gm from 64ee652e, carrying the #498 docs.
Implementation in progress. No push or deployment. Keep attachments/ private.
Added engine/proposal, play/proposalBoundary, dependableReview tests, edits
to scenePlan, gm/sceneIdea and protectionIdea.server, play/sceneIdea,
usePlay, useDispatchPlan, fieldReview and FieldDialog. First six tests
failed on base. First implementation passed those six but an existing
payment timing test failed and typecheck found a missing return. Both
adjusted, pending recheck. Next verify actual selected controls through the
composer and live synthetic readings, then the Life transfer probe.

Added evals/proposal.eval.ts and composer checks in e2e/combat-review.spec.ts.
First synthetic live probe 2/9. After grounding roster aliases and clarifying
the prompt, REPEAT=3 passed 8/9. A combined recipient and destination
failed closed. Fix this before final checks. Browser checks in progress.

01:10 UTC · c8f9a2aa committed locally. Follow-up work local only in
engine/proposal, play/sceneIdea, proposalBoundary, dependableReview tests,
composer spec and proposal.eval.ts. Ground combined names and exits, keep
restrictions through corrections, reject inconsistent readings and clear
context on reset. 83/83 focused tests pass. Browser run 34/36, delayed
mock held a second request on both layouts. Scope corrected, rerun pending.
Next run the Office and Garage live checks, followed by the Life holdout.

01:15 UTC · First combined run on the earlier local revision passed
11/12 live cases at three repeats (9 Garage, 2 Office). Office lost the
sole informant on a pronoun when a different detail was requested.
Fixed and added coverage. A rejected response in a legacy reader also
needed its unselected clarification choices restored. 33/33 focused
checks pass. Shared test-only Office fixture for Vitest, live and
Playwright. Next check the current tree in both environments plus the
withheld Life conversation, browsers, full tests, types, lint and build.
