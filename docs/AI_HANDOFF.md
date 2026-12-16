# Milestone 5 · Revising a proposal in play · 16 December 2026 20:43 UTC

## Current delivery

- Repo /workspace/nightcitytales · LeviJohnsonNC/nightcitytales. Remote
  main at da2d447c, merged #501. Task branch codex/gm-reliable-review.
  [Find its PR](https://github.com/LeviJohnsonNC/nightcitytales/pulls?q=is%3Apr+head%3Acodex%2Fgm-reliable-review)
  and verify the current GitHub checks and main before further work.
- The user authorized integration, up to 360 paid requests, branch push
  and a review PR. User handles review, merge and Lovable publication.
  No merge or deployment by the assistant.
- Pushed game and test revision 9ef88c7c. This documentation checkpoint
  updates ROADMAP, this file and [what to try and how it was measured](gm-in-play.md).
  Local attachments/ predates the work. Leave it untracked.
- Includes the previously local [offline agreement study](gm-terms.md)
  and [Phase C transfer comparison](gm-transfer.md) through db16108b.
  The game uses its own readers and controls. No dependency on the
  experiments, their case labels or the synthetic reservation.

## Game changes

- From 4dcb392c onward, src/engine/conversation, proposal, proposalEdit,
  scenePlan and pitchReview hold quoted conditions and edits. The
  metered readers live in src/features/gm. src/features/play reviews
  participants, scope, expected outcome and restrictions. No model can
  commit a Move, resolve an action or set a price.
- In src/features/life/shop the optional Counter composer reviews, edits,
  restores and selects a pitch for the existing Trading roll. No changes
  to ordinary Life input, campaign persistence or phase transitions.
- intervention, socialAttempt and RulingChoices preview a legal approach
  to the same people. A first leg never implies the check is in reach.
  A stationary condition suppresses movement. No blind playtest yet.

## Verification

- 9ef88c7c passed typecheck, production build, 5,896 tests in 434 files
  and 46 Chromium checks (e2e/combat-review and pitch-review, desktop and
  phone emulation). Code lint had 10 prior warnings and no errors.
  Focused lint passed on subsequent changes. Browser fixtures replace
  the authenticated reader and intercept writes. No visual inspection of
  the published build, signed-in campaign, save or physical phone test.
- 345/360 request slots reserved across all runs, including 28 attempts
  in the initial DNS failure. Live work stopped. No more calls needed.
  19 proposal tests passed with two repeats configured. Development
  reached 48/48. First validation ff624b55 matched 52/54. G12 and G14
  missed the final corrections. The same 54 turns matched on 3cc555a3.
- 9ef88c7c offline replay reproduced 48 development and 54 retest
  decisions with movement access measured separately. See the table in
  [gm-in-play.md](gm-in-play.md). The first live grade is still 52/54.
  Counts include expected stops. These scripts do not measure blind fun
  or recovery. No edits to original playtest grades.
- Local private evidence at /workspace/shared/Night-City-Tales-M5/Delivery/
  includes Review.html, GM-review.zip, logs and the request ledger.
  Keep them out of Git. A different workspace may lack these files.

## Next action

User review and merge, then user publication. Check matching client and
server identifiers. Prepare independent unseen playtests in Quiet Inquiry,
Last Call and at one Life seller. Freeze blind results before directed
corrections and a separate evidence audit. Check save integrity and
resolution with consent. Defer wider changes to Life and automatic entry
into tactical encounters pending the results.
