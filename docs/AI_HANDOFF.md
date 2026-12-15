# Restore the AI Game Master · Dec 15 2026 · 08:17 CST

LeviJohnsonNC/nightcitytales · /workspace/nightcitytales
[PR #495](https://github.com/LeviJohnsonNC/nightcitytales/pull/495)
from codex/restore-ai-game-master to main. Verified base 1b7f3343 (#494).
Implementation commits 2d1279c8 and 7ebf5e51 pushed. This handoff follows
the checked implementation. Preserve untracked attachments/. User reviews,
merges and publishes. No production configuration or saved game changed.

## Next action

Confirm the latest PR checks, merge and publication state. Publish both the
client and server functions. No SQL or new secret. Keep existing migrations.
The previous Warehouse diagnostic save already has a pending check.

Send **only [the blind brief](understand-what-i-mean-blind.md)** to fresh
testers first. Assign Quiet Inquiry and Last Call separately. Use disposable
accounts, at most eight starts total. Get ten frozen proposals per setting
and one natural correction for each imperfect answer before sharing
[the directed probes](restore-ai-game-master.md#directed-pass-after-the-blind-tests).
Do not send blind testers this handoff, PR, regression corpus or examples.

Verify a real assisted response for each of the three readers, record fallback
categories and compare the exact Warehouse request before and after refresh.
HTTP 200 alone tells us very little. Recheck private vs public audiences,
scouting direction, interrupted corrections, the ordinary turn confirmation,
appeals, independent Morale, settlement and mobile controls. Record unobserved
dice outcomes as pending. Three human players and physical phones remain open.

## Why this milestone

Published #494 yielded zero exact readings and two useful alternatives across
twenty agent proposals. No assisted response was confirmed. The directed
test saw request rejections, office failures, a protection edit that lost
its context and a Warehouse sentence that wrote an unexpected required
check. Three public appeals worked, four opponents withdrew and all four
completed Jobs paid correctly. See [diagnosis and limits](restore-ai-game-master.md).

## What changed

- Engine scenePlan, creativePlan, officeRevision and protectionIntent track
  people, constraints, corrections and observer direction. Play fieldReview
  reads actual sightlines and pickup exposure. CombatComposer and usePlay
  separate preview from the confirmed ordinary turn. Dispatch, FieldDialog
  and Protection let players restore a draft without repeating a roll.
- GM readers, reviewRequest, reviewIssue and lib/openai.server use authenticated,
  metered structured responses and safe failures. Ordinary narration keeps
  its original request mode. Updated evals, browser fixtures, README, roadmap
  and playtest briefs. No new combat rules or Life combat entry.
- Preserve the general engine goal. Track misunderstanding separately from a
  correctly understood idea the game cannot yet resolve. Use fresh evidence
  in both settings and roadmap item 5 before choosing a new shared effect.

## Verification on 7ebf5e51

- Typecheck, production build, changed-file formatting and lint passed.
  Ten existing Fast Refresh warnings. Full suite 5,805 tests in 430 files.
  GitHub [CI and migration replay](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/49559971299)
  passed. Built public JS contains neither the server key variable nor the
  review schema names.
- Final targeted Chromium run 44/44 across desktop and emulated phone.
  Includes the corrected landscape/desktop dialog, rejected protective
  revisions, changing the viewer, and confirmed vs cancelled orders.
  Inspected landscape revision capture. The Warehouse and garage fixtures
  use a disposable query cache, real play hook and intercepted transport.
  They demonstrate free review without campaign writes. No signed-in hosted
  playtest. Local dev server stopped.
- Offline routing evals 40/40. SDK tests simulate responses. All 20 stored
  proposal/correction pairs are regressions only. Live eval stopped before
  any provider call because OPENAI_API_KEY was absent here. In a configured
  checkout run REPEAT=3 npm run eval -- evals/scene.eval.ts evals/dispatch.eval.ts
  evals/protection.eval.ts as one command. Real model availability, accuracy,
  recovery and creative quality remain unverified.
