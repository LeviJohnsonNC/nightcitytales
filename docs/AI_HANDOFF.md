# Milestone 3 · A Dependable Game Master · 2026-12-16 01:20 UTC

Goal · Preserve the player's purpose, roles and conditions from the first
proposal through a correction and the actual preview. No tactical expansion.

## Checkout

- /workspace/nightcitytales · LeviJohnsonNC/nightcitytales.
  [PR #498](https://github.com/LeviJohnsonNC/nightcitytales/pull/498)
  merged at 1174e2fd. Verified remote main there before implementation.
- Local codex/dependable-gm from 64ee652e. Includes the three earlier
  documentation commits for #498. [Published assessment](gm-understands.md#published-playtest-assessment)
  records the limited blindness and common Chrome profile. 4/20 useful,
  no Exact results, 0/16 recovered. Build ca69de6fd2d04be8.
- c8f9a2aa and 031ad46e committed locally. A station-specific prompt edit,
  README, ROADMAP item 5, this handoff and [evidence](dependable-gm.md)
  still local. No push, PR, publication or campaign starts. Keep attachments/
  and all private evidence out of Git. Do not rewrite Lovable history.

## Implementation

- engine/proposal and scenePlan, gm/sceneIdea and protectionIdea.server,
  play/sceneIdea, proposalBoundary, fieldReview, useDispatchPlan, usePlay,
  combatBoard/FieldDialog. Existing auth, confirmation and write owners.
- dependableReview and reviewOffice in play/__tests__, e2e/combat-review
  and fixtures/combatReview, evals/proposal.eval.ts. Tests use synthetic
  data. Life is an interpretation probe only.
- First six regressions failed on #498. Two focused suites passed 33/33
  after hardening name resolution, stale changes and refusal handling.
  The three-repeat run before 031ad46e lost a listener in Office. At
  031ad46e all Office cases and the first Life probe passed at three repeats.
  Garage failed two cases, withholding a public preview once and describing
  a delegated announcement as unclear once. No private broadcast offered.
- Added guidance only when the request includes an announcement station.
  Source fingerprint 534e281a1d1ba910. The earlier 031ad46e fingerprint
  33c9b3c6615abaf5 predates this prompt change. Neither is published.
  Earlier full lint:code passed with ten unrelated warnings and typecheck
  passed before the prompt edit. Final checks underway. Private local logs
  in /tmp/nct-m3. Two cold desktop entries timed out in the concurrent run.

## Next action

Finish the station live check, browser rechecks, full suite, lint, types
and production build. Record limits, commit, confirm push authorization.
Independent blind play requires a matching client and server after user
review, merge and publication. No transitions into Life have been added.
