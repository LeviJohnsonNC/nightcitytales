# Illustrated Life — Phase 1

Based on GitHub main at `147045fd` (#534), using the existing catalog paintings
and portraits. Approved visual direction from December 23.

## Implemented

- The left desktop column is dedicated to the place or person, with the active
  exchange and entry field on the right. On a phone the art leads into a single
  reading column, with HP, cash and Luck at the top.
- The last saved player input appears above the reply. Up to four nearby earlier
  ledger lines are available through Earlier this scene, and the Journal keeps
  the broader record. The interface strips the exact internal skill instruction
  appended to suggested-action text.
- A clearly attributed reply from a named person with existing art can
  foreground that portrait when the player addressed them and the person is
  present. Ambiguous passages keep the location illustration. Calls retain the
  player's location and display the remote contact. Missing pictures fall back
  to the location or title.
- HP, cash, Luck, wounds and due commitments are available from the compact
  header. The full status sheet retains the character, Contacts, Journal,
  Screamsheet, tools and services. The authored Lucy offer retains its layout.
- The composer keeps its existing submission and retry behavior. Suggestions,
  dice, Luck, receipts, offers, Life jobs, and combat entry use their existing
  controls. The Counter still occupies its own screen.

## Actual browser captures

| Desktop, 1366 × 768                                                 | Phone, 390 × 844                                           |
| ------------------------------------------------------------------- | ---------------------------------------------------------- |
| [Market arrival](illustrated/market-1366.webp)                      | [Market arrival](illustrated/market-390.webp)              |
| [Mama Ishii's reply](illustrated/conversation-1366.webp)            | [Mama Ishii's reply](illustrated/conversation-390.webp)    |
| [Agent call with previous input](illustrated/agent-reply-1366.webp) | [Incoming Agent call](illustrated/agent-incoming-390.webp) |
| [Settled roll](illustrated/completed.webp)                          | [Settled roll](illustrated/phone-closed.webp)              |

The captures run the current Life components with deterministic local campaign
reads and scripted replies. They use repository artwork and fallback fonts
because the runner blocks external browser requests. Mama's reply is scripted to
demonstrate portrait focus. No new assets were generated.

## Verification and remaining work

- Production build and typecheck passed. The complete Vitest suite passed 6,787
  tests across 471 files, including the new exchange and portrait cases. Lint
  passed with 11 existing Fast Refresh warnings.
- The Chromium capture runner checked the arrival and the illustrated reply on
  desktop and phone, previous input and earlier scene disclosure, image
  expansion, status navigation, counter detour, preserved draft after failure,
  suggestions and the required check. Layout checks also covered 320 × 640,
  390 × 480, 768 × 1024 and 1024 × 768.
- Call and roll fixtures passed, including connected calls, reply, hang up,
  reload, Luck, opposed and fixed checks, ties, critical rolls and recovery.
  The fixture was updated for GitHub main's data model and fixed-DV tie rule.
- The public counter and Life combat browser regression run passed five of six
  scenarios. Desktop alley combat timed out waiting for Skip playback on the
  branch and its isolated retry. The same timeout reproduced on unchanged
  `147045fd`. The other desktop and phone combat scenarios and both public
  counter scenarios passed.
- The next gate is a hosted campaign session, including a physical phone with
  the software keyboard. Art for particular rooms, richer speaker attribution,
  and new illustration production belong to the next phase.

To reproduce from a checkout after installing dependencies and building:

```sh
bun run build
node tools/life/capture.mjs /tmp/life-illustrated
node tools/life/capture.mjs /tmp/life-illustrated --call
node tools/life/capture.mjs /tmp/life-illustrated --roll
```
