# The Game Master Remembers · December 14 2026, 19:48 CST

LeviJohnsonNC/nightcitytales · /workspace/nightcitytales
[PR #493](https://github.com/LeviJohnsonNC/nightcitytales/pull/493)
from codex/the-game-master-remembers to main, verified base bf5e627b after
#492. Implementation b42e5462 includes checkpoint 0c695a54. Closing commit
adds release docs, screenshots and a Last Call browser regression. Preserve
untracked attachments/. The user reviews, merges and publishes.

## Next action

Check PR and publication state. Publish client and server functions together.
No new migration or save fields. Existing office migration 0036 required.

Send **only [the independent brief](understand-what-i-mean-blind.md)** to a
fresh tester first. Get the ten frozen ideas, acceptable compromises, full
first responses and separate corrections before providing [the directed
tests](the-game-master-remembers.md#directed-follow-up-after-the-blind-report).
The previous blind tester took the quiet exit before combat. There was no
blind score. The revised setup explains how to reach initiative without
securing the evidence first. See [published #492](the-game-master-listens.md#published-results).
Keep informed, agent, human and offline results separate.

**The user wants a general game engine.** PRODUCT.md and ROADMAP item 5
record this. After this pass, demonstrate transfer to a different playable
setting before expanding Dispatch. Reuse roles, audiences and proposal
revision with different people, exits and stakes. Eventually carry the
current situation from Life into combat, including the rink club example.
No new Life entry or playable venue in this change.

## Changes

- src/engine/creativePlan.ts uses supplied people, aliases and destinations.
  Office and protection share participant corrections. Tests with invented
  club and stage casts cover transfers and ambiguity. The real protection
  roster is still limited to the dispatcher and Last Call workers.
- officeRevision, officeMeaning, officePurpose, officeRuling, dispatchIntent
  and protectionIntent interpret single edits and guard custody. Preserve
  the decoy, private target and intended escape. Review a public change.
- src/features/{gm,play}/dispatchIdea, useDispatchPlan, DispatchDialog and
  Protection ground suggestions in the selected plan, show changes and
  discard late responses. JobScene explains the peaceful evidence route.
  These are temporary previews. Existing confirmation, dice, versioned
  saves and receipts still decide the outcome.
- GM regressions, evals/dispatch.eval.ts, e2e/combat-{acting,presentation},
  docs/the-game-master-remembers.md and linked fixture screenshots.

## Evidence and limits

- Typecheck, formatting, production build and lint passed. Ten existing lint
  warnings. 509 focused checks passed. Full suite passed 5,724 tests across
  426 files. All 50 combat browser checks plus two extra Last Call role-edit
  checks passed. The test-only addition passed typecheck, lint and formatting.
  Inspected desktop and emulated phone portrait and landscape evidence.
- Normal Play on disposable local PostgreSQL 16 and PostgREST. Sixteen
  cancellations left the inspected state unchanged. Corrected an alibi to
  Read the room, one HTTP 200, original 15 vs DV9, one spent Action,
  zero metres moved and one matching check after refresh. An unrelated
  local music asset returned 404. Disposable services stopped.
- 32 offline routes and the known ten-prompt structural replay passed.
  REPEAT=3 bun run eval evals/dispatch.eval.ts stopped before any paid
  requests because OPENAI_API_KEY was unavailable. Recheck in a configured
  environment. Hosted blind, directed and live-provider runs, three fresh
  human players and real phones in both orientations remain open.
