# Office diversion review · 17 December 2026 23:09 UTC

- LeviJohnsonNC/nightcitytales · codex/office-diversion-review in
  /workspace/nightcity-office, based on verified GitHub main d438252f
  after [#504](https://github.com/LeviJohnsonNC/nightcitytales/pull/504) merged.
  Implementation c44f06b7 and 2f3c4be9 pushed. This is the documentation
  follow-up for the draft PR to main.
- src/features/play/encounterIdea.ts checks the Office and protection
  readings before a plain player distraction can open a discussion.
  src/engine/officeIdeas.ts offers conversation and a staged call.
  src/engine/officeRevision.ts and src/features/play/dispatchIdea.ts keep
  both options unselected across a listener correction. Protection keeps
  direct methods, positioning and escape warnings. Tactics, dice and saves
  are unchanged. The experimental GM architecture remains separate.
- New tests in reviewCorrections.test.ts and e2e/combat-review.spec.ts.
  Three checks failed on main. Initial c44f06b7 passed its suite, then two
  additional checks caught the missing beneficiary on verbal choice before
  a guard edit. 2f3c4be9 stores the roles on the first offer.
- 2f3c4be9 passed 5,998 unit tests in 438 files, typecheck, formatting and
  lint with 10 warnings in unchanged files. Production build passed. All
  66 combat-review checks passed on desktop Chromium and emulated Pixel 7,
  including the verbal preview after Restore, sight and range restrictions,
  protection warnings and delayed cancellations. The final run did not
  reproduce an unhandled Event logged once on the earlier build.
- Local fixtures only. No live model, signed-in campaign, physical device
  or deployment. Check the draft PR and CI before user review and merge.
  User owns publication. Next validate the handoff on an identified build
  with fresh wording before broadening the scope. Prior evidence is in
  [Phase J findings](gm-phase-j-corrections.md).
