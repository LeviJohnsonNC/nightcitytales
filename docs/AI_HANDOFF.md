# Open-ended combat · December 14 2026, 21:38 CST

LeviJohnsonNC/nightcitytales · /workspace/nightcitytales
codex/open-ended-combat from verified origin/main d41e4471 (#493 merged).
Draft PR #494. First checkpoint 7dc817e6 pushed. Validation still in progress. Keep
attachments/ untracked. User reviews, merges and publishes.

## Why

Published #493's agent-generated sample missed all ten first proposals and
ten corrections. All three natural Last Call replies dropped selections.
Directed role changes, all three settlements and Quick targets passed.
Build for more than one room. Keep existing Life entry out of scope.

## In progress

- Engine scenePlan, creative protection edits, appeal, intervention, Morale,
  ledger, jobApproach and data/rules/intervention.json. Frozen #493 wording
  is a regression sample only. Use independent ideas for acceptance.
- GM sceneIdea, protection and Dispatch requests. Untrusted, quote-backed
  suggestions only. No model decides legality, spends or effects.
- Play fieldReview, FieldDialog, Protection, encounterModel, combatFlow,
  intervention, dispatch and usePlay. Public appeal uses versioned scene
  save and individual Morale. No migration planned.

## Validation in progress

- Typecheck and local campaign passed on the first checkpoint. Used normal
  controls and disposable local Postgres + PostgREST. Cancelled ten proposals
  and ten corrections with no inspected change. A later Move preview followed
  by confirmation and handover put only Ganger 2 in reach. HTTP 204, 28 vs
  13, one Action and one receipt after refresh. Only Ganger 2 tested Morale
  and withdrew. A pre-existing music asset returned local HTTP 404.
- First CI caught a stale provider fixture for mime. Updated the fixture
  and asserted the new local case. 602 focused checks passed before the
  latest additions. Local changes include movement preview and draft resume,
  metered review edits, browser regressions, field eval and guardrails.
- Next check the complete suite and revised browser flow before marking
  ready. OPENAI_API_KEY absent on initial check. Logs in /tmp/nct494.
  Disposable resources nct494_api, nct494_db, nct494_test, Vite 5174.
