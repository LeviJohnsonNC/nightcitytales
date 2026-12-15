# The Game Master Makes a Ruling · Dec 15 2026 · 11:04 CST

LeviJohnsonNC/nightcitytales · /workspace/nightcitytales
[PR #496](https://github.com/LeviJohnsonNC/nightcitytales/pull/496)
on codex/game-master-ruling from verified origin/main c1fea1c1 (merged #495).
Implementation d59f9819 pushed. Last commit updates docs, README and roadmap.
Preserve unrelated untracked attachments/. User reviews, merges and publishes.
Publish client and server together. No SQL or new production secret.

## Next action

After publish, send **only [the blind brief](understand-what-i-mean-blind.md)**
to fresh testers. Assign Quiet Inquiry and Last Call separately. Ten frozen
proposals per setting, one natural correction per imperfect response.
No directed examples, previous reports, handoff or PR in either conversation
before those reports are returned. Continue in the two original campaigns
with [the directed checks](game-master-ruling.md#directed-pass-after-the-blind-tests)
afterward. Eight disposable starts maximum across both parts.

Keep the #495 baseline frozen. The published readers and Warehouse safety
worked, four Jobs settled and both Quick medians passed. The two agent samples
recognized 7/20 goals fully, with 0 exact outcomes, 1 useful alternative,
0/19 misses recovered and 57/78 details retained. No reversals or unintended
executions. Compare discovery separately from mechanical correctness.
Use roadmap item 5 to decide whether a shared problem warrants more work.
Avoid another round of one-off wording changes. Human feedback and physical
phones remain separate. The later Life encounter handover is still planned.

## Scope

- Engine sceneInquiry, scenePlan and officeRevision separate questions,
  performances, conditionals and listener edits. GM scene and Dispatch
  readers carry the new aims. Play sceneKnowledge, sceneIdea and fieldReview
  use the live cast and site facts. Any neutral can be the subject of a
  question. Escort-specific actions keep their original eligibility.
- Engine readNerve, intervention, ledger, jobApproach, Last Call sites and
  play combatFlow, encounterModel and intervention handle a once-per-fight
  Morale read, personal delay and negotiated pause. See [rules and
  limits](game-master-ruling.md#rulings-and-limits). These house rules use
  the existing versioned encounter save and skill check receipt.
- Combat composer via usePlay, FieldDialog, RulingChoices, Protection,
  CombatReadout and useDispatchPlan keep choices and free previews separate
  from confirmation. Close stays visible while scrolling a long review.
  Added unit, Chromium and evaluation cases.

## Verification

- On d59f9819, typecheck, changed-code ESLint, formatting and production
  build passed. Checked 103 public JS files for the server key variable and
  review schema names. None present. [GitHub CI and migration replay](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/49595180838)
  passed. Full local suite 5,825/5,825 in 431 files with two workers and a
  15 s timeout. Earlier contention timed out two tests and two old office
  cases exposed overly broad question matching. Fixed and verified both.
- Chromium desktop and emulated phone, combat-acting, combat-presentation
  and combat-review. 70/74 in mixed run. All four affected desktop cases
  passed serially after the office fix and with no concurrent build or
  unit suite. Instant 108 ms in isolation. Rechecked nine earlier desktop
  office scenarios after the fix, all passed. Inspected long review at desktop
  and landscape phone sizes. Normal review hooks with disposable fixtures
  and intercepted transport. Stopped the local dev server. No signed-in
  hosted testing or production writes.
- Offline routing checks 45/45. Live eval stopped before provider calls
  because the running workspace lacked OPENAI_API_KEY. Use a configured
  environment for [the live command](game-master-ruling.md#release-and-measurement).
  Check actual assistance in all three readers and record fallback reasons.
  Local matches and offline checks cannot establish new blind scores.
  No Bun installed here. Used existing project binaries and npm run scripts
  without dependency or lockfile changes.
