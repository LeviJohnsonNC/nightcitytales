# Phase L · Free review and correction

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

## Scope

After #505 the independent Office and Garage attempts stopped at a mismatch
between instructions and the game. Neither supplied a blind quality score.
The Counter sample used a free discount review. Its misses remain failures
on that surface. The ordinary Life conversation needs its own study because
speaking can spend time, add events and have consequences.

This branch keeps the existing rules, reader contracts, costs and confirmation
boundaries. No migration, new generated content, model request or engine action
is required. The isolated seller experiment, tester sheets and private
observations stay outside this branch.

- **Office** — A nonempty unsent correction disables the previous review's
  choices and Restore. The reply editor remains usable. An amended exit
  must agree with the courier, conditions, positioning and proposed action.
- **Garage** — A different listener, tactic, desired movement and restriction
  on the player's own position are separate edits. An explicit request to
  switch to speech may replace Acting. A demand to hold a listener still
  cannot silently replace Acting with Persuasion. An incompatible review
  withholds the action. A first-stop question reads the specified workers
  and exit on the current board. It gives one-based columns and rows and
  reports exposure at that stop. It sends no signal and makes no guarantee
  about the path, later activations or every observer's sightline.
- **Counter** — Keep mandatory prices and other restrictions through a pitch
  correction. Distinguish present custom, future business, buying several
  and an exchange of referrals. A plain shelf check cannot release a price
  on its own. A review cannot initiate a roll or a purchase.

## Evidence

The comparison base was GitHub main 2b9d0c5d. Implementation bc65f676 was
checked in a separate worktree. The paired cases were fixed before the
corresponding production changes. They are development checks with supplied
readings where appropriate.

| Paired checks |  Base | Branch |
| ------------- | ----: | -----: |
| Office        | 14/24 |  24/24 |
| Garage        | 11/24 |  24/24 |
| Counter       | 16/24 |  24/24 |

The older observation archives are private. Reusing the same readings in
both checkouts isolates what happens after interpretation. It cannot predict
a fresh model response. A later reply can still be based on an old answer.

- The 108-turn rehearsal preserved every fixture. The only three changed
  views add the first-stop square. Removing those additions yields identical
  views. All four archived test groups passed.
- The older 288-turn replay graded 268 successes on main and 272 on this
  branch. Four previously missed turns improved. No passing grade fell.
  Three previews proposing the opposite listener movement fell to zero
  in that set. Among the other 284 turns the only changed output was
  additional square information on 19 turns. The 32 motion and trade
  contrasts and 59 further offline checks passed.
- **Historical failures remain.** Sixteen missed turns remain, including
  the older exchange and payment mismatch. The original exact-output
  comparisons also fail on both trees. Those assertions compare with
  earlier captures, including wording. They were left intact. The
  272 figure counts original task grades, not passing snapshot tests.

## Verification on the production branch

Type checking, production build, lint and all 6,116 unit tests in 444 files
passed. Lint retained ten existing warnings. Chromium passed 72 combat
checks on bc65f676 plus eight Counter checks on the unchanged Counter paths.
These include desktop and emulated Pixel 7 runs. The original Garage
comparison received a type-only roster lookup correction after its freeze.
Browser expectations were adjusted for the fixture's echo suffix and for
the editable draft retained on Escape. The checks now verify clearing it.

## Local reproduction

Use the test fixtures without provider credentials. The browser specs run
on desktop Chromium and a phone viewport. They exercise the real controls
with local callbacks. The normal Life turn in the Counter entry test uses
an echo. It proves the submission boundary only.

```sh
bun run typecheck
bun run lint:code
bun run test --maxWorkers=2
bun run build
bun run test:browser e2e/combat-review.spec.ts e2e/garage-review.spec.ts e2e/pitch-review.spec.ts e2e/counter-entry.spec.ts --workers=2
```

## Release boundary

Keep the four packets private. The [packet check](../tools/playtests/README.md)
passed 66 coordinator checks, including rejection of the previous combat
crossover. Before distributing any sheet, establish the intended published
client and server build, rehearse the complete authorized route, and verify
the save and Journal comparison. Keep free bargaining separate from a
separately authorized ordinary Life campaign. Stop an incompatible session
and report the unobserved proposals separately. Test unfamiliar intentions
before directed checks. Report hazardous controls separately from actions
actually taken. No live service, campaign persistence, human evaluation or
physical phone result is claimed here.
