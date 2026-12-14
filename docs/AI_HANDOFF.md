# Understand What I Mean · 2026-12-14 21:18 UTC

LeviJohnsonNC/nightcitytales · /workspace/nightcitytales
Branch `codex/understand-what-i-mean` from verified `origin/main` 6400517b.
Implementation 43e4a32d pushed to the review branch. PR targets main. User handles merge and publication. No hosted changes or SQL.
Preserve the pre-existing untracked attachments directory.

## Next action

1. Review the [changes, results and screenshots](understand-what-i-mean.md).
   #490's deployed Drizzle 0036 is sufficient. After merging, publish
   the client and server functions together.
2. **First send only [the blind brief](understand-what-i-mean-blind.md)**
   to a fresh tester without prior examples. Freeze ten first answers,
   then score one-reply recoveries separately. No primer or PR before
   the first report. Follow with the [directed checks](understand-what-i-mean.md#directed-follow-up-after-the-blind-report).
3. Aim for six exact, nine exact or useful, at least 75% recovery and
   zero unintended executions. Keep the comparison with [#490](living-game-master.md#published-results)
   honest. Its agent saw 0/6 exact, 1/6 useful and 9/9 directed corrections.
   Seek three independent humans and physical phones. Still need a successful
   Divide the crew and an eligible hostile crossing at the armed chime.

## What changed

- src/engine creativePlan, officeMeaning, officePurpose, dispatchIntent and
  protectionIntent distinguish audience, speaker, beneficiary and route.
  src/features/gm dispatchIdea and evals/dispatch.eval.ts use bounded scene
  context and structured proposals. Engine checks and saved actions still
  determine consequences.
- src/features/play dispatchIdea, useDispatchPlan and combatBoard keep
  earlier wording, show who acts, label the interpretation source and
  disclose substitutions before confirmation. The Last Call radio projects
  a warned pursuit separately from initiative.
- src/engine settlement, jobApproach, improvementPoints and the campaign
  IP tally show why shots, attacks and award tiers differ. Current tally
  shows the comparison before refresh. No pricing or scoring change.
- Tests in src, e2e and evals. README and ROADMAP link the guides.

## Evidence and limits

- Final typecheck, build, changed-code formatting and diff checks passed.
  The full run passed 5,677 tests in 423 files. After the final optional
  field cleanup, 72 directly affected checks passed. Lint passed with ten
  existing warnings.
- 42/42 Chromium acting and presentation tests passed across desktop and
  phone emulation after correcting fixture startup. Later typed-acceptance
  changes got 11/12 on rerun with a page error during a dev reload.
  All four isolated decoy and route checks passed on 43e4a32d.
  Desktop, portrait and landscape captures inspected.
- Local disposable PostgreSQL 16 and PostgREST, staged Quiet Inquiry, normal
  Chromium controls. All six known prompts previewed without spending.
  Corrected to Ganger 2, confirmed a separate 11 m Move, saved one alibi
  (22 vs DV13, HTTP 200), refreshed with one matching receipt. Verified
  the typed page retained both destinations through pin and reopen on the
  updated code without a new save. Local music URL returned 404.
- Offline routing passed 30/30. The metered provider run stopped before
  requests without OPENAI_API_KEY. Run `REPEAT=3 bun run eval evals/dispatch.eval.ts`
  where configured. No live accuracy or blind score claimed.
