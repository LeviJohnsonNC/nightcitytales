# Close Contact · 2026-12-14 00:31 UTC

LeviJohnsonNC/nightcitytales · /workspace/nightcitytales. Verified origin/main
`7713453e` includes the Held Actions migration as Drizzle 0033.
User wants two reviews, then one combined hosted playtest. User merges both.
Neither this session's browser tests nor the database replay used production.

## Review order

1. [#485 Make Every Reaction Count](https://github.com/LeviJohnsonNC/nightcitytales/pull/485)
   from `codex/make-reactions-count`, implementation `48615b61`, pushed
   `b19c0bbb` against main. No new migration. Engine and play changes cover
   reaction framing, consequences, Dispatch listener selection, exhausted
   manifest pickup and touch controls. Adds a deployment check under
   `supabase/replay`. [Published #484 results](enemy-is-watching.md#published-results)
   include five player Holds, three triggers and two expiries after the 404
   was resolved. No rebalance. The extra enemy attack counted in the earlier
   IP report came from opening cover fire.
2. [Close Contact](close-contact.md) on `codex/close-contact` based on #485.
   Implementation `efcabb4f` committed and pushed. This documentation batch
   updates README, ROADMAP, combat direction, screenshots and APPLIED.md.
   Review the stacked diff against #485. After #485 merges check that the
   second review targets main before merging. Keep published history intact.

## What changed

- `src/engine/closeContact.ts`, `src/data/rules/close-contact.json`, ledger
  and Job approach. Grab, Shove, Restrain, Demand surrender and Pull clear.
  RED opposed dice and explicit house rules for the struggle, leverage
  and exits. One Action, keep remaining Move. Moving releases a grip.
- `src/features/play` handles the button, grid, typed previews, persisted
  grip, escape attempt on initiative, pickup forecast, playback and results.
  Engine legality, one versioned command and an ordinary later NPC exchange.
  Backend adapter, generated RPC signature, Supabase migration and replay.
- Tests in play, e2e and supabase/replay. No AI prompt or provider changes.

## Validation on the combined implementation

- Typecheck and production build passed. Code lint passed with ten existing
  React Fast Refresh warnings. The first full suite caught a missing pending
  migration entry. After recording it, all **5,473 tests in 415 files passed**.
- PostgreSQL 16 baseline plus 40 migrations and the release check passed.
  All 25 standalone SQL regression files passed. The remaining SQL file is
  a template. After generating it with tools/scenes/interior-sql.ts, all
  15 authored and 15 adventure cases passed. Regenerated local types with
  Postgres Meta and kept the matching new RPC declaration only to preserve
  the project's existing generator metadata and nullability.
- 30/30 Chromium Playwright cases passed on desktop and emulated phone.
  [Three isolated runs](close-contact.md#local-evidence) used the normal
  browser controls with local test auth, PostgREST and disposable campaigns.
  Dropped 200s recovered on Grab, typed Shove and touch Shove. One real tie
  failed. One restraint ended the fight without damage. Music asset 404 in
  the local server only, audio unverified. No hosted writes or human ratings.
- Local tools used npm, tsx and system Chromium. Unrelated `attachments/`
  were present before work and remain untracked.

## Next action

Apply [20261214010000_close_contact.sql](../supabase/migrations/20261214010000_close_contact.sql)
after Drizzle 0033 and before publication. Run [the read-only release check](../supabase/replay/verify-combat-deployment.sql).
The user will publish. Then run the [combined hosted playtest](close-contact.md#combined-hosted-playtest).
Watch expiry, real device controls, longer stationary fights and unfamiliar
human opinions remain open. No hosted check is implied by local results.

Fresh chat prompt — Read docs/AI_HANDOFF.md, verify the two merge states and
deployment, then give me the combined Make Every Reaction Count and Close
Contact playtest instructions from docs/close-contact.md.
