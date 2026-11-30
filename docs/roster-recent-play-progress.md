# Roster recent play and opening restart

- Completed compact desktop and mobile roster rows, ledger-based recaps and
  play ordering, the past-adventures view, and the atomic playtest restart.
- Verified the build, typecheck, and Bun suite. Lint passed with existing
  Fast Refresh warnings. A signed-in Chromium fixture passed at 1366 and 390 px.
- Replayed the migration sequence on a fresh local PostgreSQL database. The
  roster regression covers ownership, rollback, history, opening state, and
  retry. Two concurrent restart requests returned the same replacement.
- Deployment pending. Apply the migration before testing recaps and restarts
  on the hosted roster.
