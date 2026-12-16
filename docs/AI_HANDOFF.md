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
