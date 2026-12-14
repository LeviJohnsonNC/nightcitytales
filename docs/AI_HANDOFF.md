# Close Contact — Trust and Consequence · 2026-12-14 02:56 UTC

LeviJohnsonNC/nightcitytales · /workspace/nightcitytales. Task branch
`codex/contact-trust-and-consequence` from verified origin/main `7877eea0`.
#485 and #486 merged. Drizzle 0034 applied. [Close Contact](close-contact.md)
has the original release and [combined test](close-contact.md#combined-hosted-playtest).

## Published findings

Two disposable starts. Grip, leverage, contested rolls, tie, touch and
competing tabs worked. The second fight rejected a legal opening Shove.
After the faster brawler approached (5,3), the old alley start was saved at
(6,2) and rendered at (7,3). The RPC correctly rejected the mismatch with
no Action or receipt. All three legal landings reproduced locally. One
failed restraint didn't explain grip loss. Narration contradicted two
armor-stopped hits. Six hosted starts remain, reserved for after review.

## In progress

Local changes to engine grid, Contact, ledger, campaign persistence,
playback, controls and standalone debrief. Snap new authored rosters
before initiative. Checkpoint loose pre-grid positions on confirmed legal
Contact only, using the existing versioned save. Keep scene validation
and Contact transaction strict. No deployment change planned.
Unrelated attachments/ predate the branch and stay untracked.

PostgreSQL 16 baseline + 40 migrations and deployment check passed. 25
SQL files (including the new old-grid replay) and 15 + 15 generated
interiors passed. Disposable Chromium/PostgREST runs confirmed the reported
61% Shove, legacy version checkpoint, phone touch and restraint. Lost
responses retried with one recorded roll. Local soundtrack 404. Verified
the grip warning at 390×844 and 844×390. Focused tests including Warehouse,
Val and Dispatch passed during development. Full checks pending after
a test fixture typing fix and final wording/impact changes.

Next — finish validation, document evidence and open review against main.
No hosted writes or SQL changes required. No player balance changes.
