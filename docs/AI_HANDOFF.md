# Open-ended combat · December 14 2026, 21:50 CST

LeviJohnsonNC/nightcitytales · /workspace/nightcitytales
[PR #494](https://github.com/LeviJohnsonNC/nightcitytales/pull/494)
from codex/open-ended-combat to main, verified base d41e4471 after #493.
Implementation a2711f25 includes 7dc817e6 and a5f7b803. The closing commit
adds release notes, handoff and screenshots. Preserve untracked attachments/.
The user reviews, merges and publishes.

## Next action

Check remote PR checks, merge and publication state. Publish the client and
server functions together. No new SQL. Keep the existing office migrations.
The public appeal uses the existing versioned save and optional combatant data.

Send **only [the independent brief](understand-what-i-mean-blind.md)** to a
fresh tester. Assign Quiet Inquiry. Arrange a second independent blind
sample in Last Call with a separate disposable account if possible. Stay
within eight starts total. Freeze the ideas and acceptable compromises
before opening Try something. Get both first-pass and one-reply scores
before sharing [the directed tests](open-ended-combat.md#directed-follow-up-after-the-blind-report).
Do not prime a blind tester with this handoff or PR.

The [published #493 results](the-game-master-remembers.md#published-results)
missed all ten agent-generated proposals and corrections. Known inputs are
regressions only. Score recognition separately from playable, useful effects.
Measure retained details and reversed goals. See ROADMAP item 5 for gates.
**Build a general engine.** Choose the next shared consequence from fresh
results across settings. Keep the eventual transfer of Life's named people,
place and stakes into combat in view. No new Life entry or venue here.

## Changes

- Engine scenePlan and protectionIntent preserve roles and wording. Appeal,
  intervention, Morale, jobApproach, ledger and data/rules/intervention.json
  implement the once-per-fight public appeal as a house rule.
- GM sceneIdea, protection and Dispatch requests use bounded, untrusted
  suggestions. Providers cannot commit turns. Play fieldReview, FieldDialog,
  Protection, dispatch, usePlay and combat board offer free sightlines, a
  reviewed compromise and a separate movement preview. Encounter model,
  intervention and combatFlow save listeners and resolve individual responses.
- Engine, Play and GM tests, evals/scene.eval.ts, e2e/combat-presentation,
  [release notes and local evidence](open-ended-combat.md#what-happened-in-local-play).

## Evidence and limits

- On a5f7b803 GitHub lint, typecheck, tests and migration replay passed.
  Local 604 focused checks passed. 5,757 of 5,759 suite tests passed together.
  Two simulation timeouts during concurrent Chromium runs passed separately.
  All 54 desktop and phone combat browser checks passed. Inspected desktop
  and emulated portrait and landscape. Lint had ten existing warnings.
- On a2711f25 typecheck, changed-file lint, 101 targeted tests and the
  production build passed. Local Chromium, disposable PostgreSQL 16 and
  PostgREST with test auth. Replayed ten known office prompts and ten replies
  through normal controls. Corrected participant labels and verified cancels
  left version zero unchanged. On a5f7b803 movement preview, resume and
  handover put only Ganger 2 in reach. HTTP 204, 21 vs 18, one Action,
  one receipt after refresh. Only Ganger 2 tested Morale and withdrew.
  Local neon-storm-front.mp3 returned 404. Disposable services stopped.
- 37 offline eval checks passed. REPEAT=3 bun run eval evals/dispatch.eval.ts
  evals/scene.eval.ts stopped before any provider calls because OPENAI_API_KEY
  was absent. Run in a configured environment. Hosted blind and directed
  results, live model quality, three human players and physical phones remain open.
