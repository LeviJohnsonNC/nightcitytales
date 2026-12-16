# Milestone 5 · GM corrections in play · 16 December 2026 20:16 UTC

- Authorized in-game work, offline and live checks (360 total paid calls
  maximum including retries), push and PR. User handles merge and Lovable.
- /workspace/nightcitytales · LeviJohnsonNC/nightcitytales · #501 verified
  merged on remote main da2d447c. Local codex/gm-reliable-review branched
  from db16108b including [transfer study](gm-transfer.md). Keep attachments/
  untracked. No pushes yet.
- First local edits under src/engine (conversation, proposal, pitchReview,
  scenePlan), features/gm, features/life/shop, features/play and
  evals/gmPlan/transfer/conditions.ts. Haggling uses the existing seller
  and daily attempt. Review has no access to the roll.
- Uncommitted, production checks pending. Offline replay of 240 saved
  observations recovered six previews and five full matches by treating
  noReply as a condition of the interaction. No existing preview lost.
  No new live calls yet. Private results under
  /workspace/shared/Night-City-Tales-M5/Delivery/.
- Next validate conditions and restoration through the real review paths.
  Freeze fresh cases before live calls and keep a call ledger. Test
  the Counter in a browser. No publication.

## 20:20 UTC · implementation checkpoint

- First game code, 24 fixed two-turn examples in evals/conversationCases.ts
  and opt-in evals/conversation.eval.ts. Typecheck and focused lint passed.
  10 new tests and 57 other targeted tests passed after correcting a test
  fixture missing perspective. Live performance unknown.
- Before the paid check count files under Delivery/calls/. Budget guard in
  Delivery/budget.mjs reserves a slot before every OpenAI fetch. Start at 0.
  Do not run other providers. Keep development observations separate from
  fresh validation and the earlier study.

## 20:28 UTC · validation checkpoint

- Initial commit 4dcb392c. Additional local changes cover amendments that
  echo prior quotes, social movement previews, condition changes and
  the Counter browser test. 13 focused conversation tests passed. Both
  Chromium projects passed the initial pitch review test.
- The first Node run had DNS errors and was stopped. Use NODE_USE_ENV_PROXY=1
  and reserve requests with NODE_OPTIONS=--import=<Delivery>/budget.mjs.
  There were 28 reservations including late attempts. A subsequent 47-call
  development run exposed quote reuse and a test concurrency issue.
  Both fixed. Then 46/48 development matches and 17/19 legacy tests.
  The new reader distinguishes a proposed incentive from required payment.
- The 2-repeat regression is in progress. Count every file in Delivery/calls
  before any more requests. No more than 360 total permitted. Freeze the
  separate validation set before running it. Next run full offline checks
  and browser regression, finalize evidence, push and open PR.

## 20:33 UTC · validation results

- Local ff624b55. Live checks passed 19 older tests twice, 48/48
  development turns. Held-out validation matched 52/54 with G12 and G14
  corrections missed. 291/360 slots reserved through validation including
  28 in the failed first run. 5,892 unit tests and 44 desktop/phone-sized
  browser checks passed. Typecheck and lint exited 0.
- Local follow-up covers permission expressed as a negative, old and new
  subject validation, clearer wrong-speaker explanations and offline
  response replay. 37 targeted tests passed. Repeat validation (54 maximum)
  once after committing. Label it as a retest, retain the first score.
  Recheck build and impacted suites before PR.

## 20:40 UTC · access and route checks

- At 3cc555a3 live retest matched 54/54. Total reservations 345/360
  including failed attempts. End live work here. No calls needed for replay.
- The 29 tactical choices included 4 valid now and 4 reachable this Move.
  Local changes in intervention, socialAttempt, RulingChoices and the browser
  fixture now show a first step for 20 longer routes, explicitly out of
  reach. One group has no joint view. Offline routes-retest and routes-dev
  passed 54 and 48 turns. Desktop and phone-sized Garage privacy and Restore
  passed. 17 focused tests passed. Recheck full suites, record results and
  push for a review PR. No merge or publication.
