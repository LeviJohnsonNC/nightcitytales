# Close Contact — Trust and Consequence · 2026-12-14 03:04 UTC

LeviJohnsonNC/nightcitytales · /workspace/nightcitytales. Task branch
`codex/contact-trust-and-consequence` from verified origin/main `7877eea0`.
Implementation `f6fc9582` pushed for review. This documentation follow-up
records its checks. User review, merge and publish remain pending. #485
and #486 merged and Drizzle 0034 is applied. **No new SQL or secrets.**
Unrelated `attachments/` predate this work and remain untracked.

## Where the hosted run paused

Two starts. Grip, leverage, opposed rolls, tie, touch and competing tabs
worked. The second fight rejected a legal 61% Shove. After the faster
brawler approached (5, 3), the alley start was stored at (6, 2) and
rendered at (7, 3). The RPC rejected the mismatched starting square
without spending an Action. All three landing choices shared the defect.
A failed restraint didn't explain grip loss and closing narration called
two armor-stopped hits misses. Six fresh starts remain.

## What changed

- `engine/grid.ts` and `features/campaign/encounterState.ts` place authored
  rosters before the first save. Scene snapshots retain strict validation.
  `features/play/closeContact.ts` uses a versioned alignment save only on
  confirmed legal Contact in a misaligned old fight. Alignment alone can
  persist if Contact is refused. The Action and outcome remain atomic.
  `lib/backend/encounters.ts` supports exact replays and specific errors.
- Contact controls and playback show grip risk, release and live departures.
  Combat logging, ledger, Job approach, play bundle and PlayScreen use
  recorded hits for impact and standalone debrief. No rebalance.
- [Evidence, captures and limits](close-contact.md#trust-and-consequence).
  [Roadmap](../ROADMAP.md) keeps the next step on proving combinations.

## Local verification

Typecheck, production build, lint (10 existing warnings) and all 5,484 tests
in 415 files passed. 40 targeted Playwright checks passed in Chromium across
desktop and phone emulation (8 manifest routes, 32 combat presentation,
acting and scenic camera). The first launch lacked a bundled browser for
those 32 cases. Reran them with system Chromium.

PostgreSQL 16 replay passed baseline + 40 migrations, deployment contract,
25 SQL regression files including `supabase/replay/combat-move.test.sql`,
and 15 authored plus 15 generated interior cases. Normal local launcher
and seeded browser runs used disposable PostgREST and local auth. Verified
opening Shove, old-save recovery, forced refusal and fresh confirmation,
lost success responses, grip warning in both orientations, restraint and
seeded armor recap after refresh. Local music returned 404. Audio untested.

## Next action

After review, merge and publish, run the [hosted retest](close-contact.md#hosted-retest)
using the [combined scenarios](close-contact.md#combined-hosted-playtest).
Resume the paused disposable fight first if available. Keep the remaining
six starts for the opening, grip risk, Warehouse pickup, rescue, Quiet
Inquiry, reactions and settlement. Use normal dice and no fault injection
on hosted campaigns. Physical phone and independent human impressions
remain pending. This branch made no hosted campaign changes.
