# The GM Lets Me Try · Milestone 4

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

A player can watch two people to work out who is in charge. The GM can
offer a way to study their composure and explain how much that tells them.
A player can also bargain for room. Before they spend an Action, they need
to see who might move, what each side is promising and what could still
go wrong.

## What the previous playtests showed

Two agent samples on [#499](dependable-gm.md#published-source-check)
used build `b4bdfc9ed7d6f3d9`. These are the original grades.

| Measure                   | Quiet Inquiry | Last Call |
| ------------------------- | ------------: | --------: |
| First intent recognized   |          7/10 |      9/10 |
| Exact or Useful           |          1/10 |      2/10 |
| Recovered in one reply    |           1/9 |       0/8 |
| Unchanged details honored |          4/37 |      5/37 |
| Overall                   |          4/10 |      4/10 |

Both saves held with zero unintended executions. In both rooms, a late
first review reopened after cancellation. One showed a new draft inside
the old review. The reviewer disputed a duration and scored Garage
retention at 4/37. Prior context limited independence and profile
separation was unverified. None of the private session records are
part of these tests.

## Closing and correcting a proposal

- Close invalidates the pending initial review immediately. Its eventual
  response cannot reopen a sheet, replace a new draft or supersede a
  newer submission. Changing encounter or version also invalidates it.
- A short correction can change the person or pickup while keeping the
  purpose, method, audience, restrictions and selected controls aligned.
  A clear conditional offer follows its listener. An independent restriction
  naming the old listener needs clarification. Restore keeps the previous
  proposal intact.
- A question about a document can keep the speaker and the person being
  asked separate. A request to move the original can conflict with an
  earlier custody restriction. An unclear broadcast remains blocked.
  Clarifying the pickup can recover the verified recording method.

## What a roll can establish

**Study their composure** is silent. **Draw out a reaction** uses an
audible cue. Both need a clear view of the selected people. The cue also
needs speaking range. One Action buys one opposed Human Perception
attempt against the strongest current Resolve among those selected.
On a win the readout and Journal show each subject’s Resolve at the
time of the read. A loss or tie reveals nothing. Both forms share one
attempt per encounter. A tell cannot establish who gives orders, recognize
a lie for certain, produce testimony or force a reply. The separate
**Read their nerve** check still deals with willingness to withdraw.

**Offer a step back** makes a specific counteroffer to one opponent.
The player spends one Action on Persuasion against Resolve. A win breaks
that listener’s watch or interception immediately. When the listener next
acts, if the player is no closer, the listener spends their activation
moving one legal square away or waiting if blocked. If the player is
closer, the listener resumes their ordinary turn. Existing higher priority
effects such as withdrawal still apply. A loss or tie leaves the plan
intact. This shares the listener’s one attempt with pauses and diversions.
The other people remain free to act. No cash, property, guaranteed
passage, privacy or exclusive time is part of the deal.

Both previews are free. The confirmation shows cost, odds, risk and
current obstructions. Neither action uses Luck. The encounter save
includes the check receipt, spent Action and result together. A failed
save can retry the same command without replacing the roll. These are
[house rules](../src/data/rules/intervention.json) for scene encounters.
No new database schema or ordinary Life action is enabled.

## How to verify

Use synthetic fixtures. The last command spends API credit. When the
runtime requires an environment proxy, set `NODE_USE_ENV_PROXY=1`.

```sh
bun run test src/features/play/__tests__/dependableReview.test.ts src/features/play/__tests__/rulings.test.ts
bunx playwright test e2e/combat-review.spec.ts --workers=2
REPEAT=3 EVAL_RPM=24 bun run eval evals/proposal.eval.ts --reporter=verbose
```

The browser uses the real composer and a controlled transport. It can
release a cancelled answer after a new draft or a second review. It
rejects writes. Unit tests exercise actual engine rolls, a simulated
save failure, an identical retry and stale version rejection. No test
requires a private campaign.

The live suite exercises the production proposal reader on synthetic
Office, Garage and Life inputs. The scene cases check the selected
preview, including when range or visibility prevents a roll. In Life
the laundry question gets a live follow-up. The two counter proposals
use the real model for the first request and the shared local edit for
the named replacement. These test interpretation and corrections only.

## Validation record · 16 December 2026

Implementation `2751cca8` built locally with client and server
`b664067ab2ef07b6` from 906 source inputs. Publication remains a
separate check.

- On the first full Chromium pass, an immediate Close sometimes left the
  next composer disabled (41/42). Resetting the observer even before the
  pending state painted fixed that case. All 12 targeted repetitions
  passed in both rooms across desktop and emulated Pixel 7.
- Direct Node requests timed out. No fallback counted as a live reading.
  The first proxy run passed 16/19 cases. It exposed a missed pair and
  two invalid Life test inputs. A targeted follow-up exposed stale quotes
  in name edits and an incorrect second-action warning for giving space.
- A second full live run passed 17/19 cases. One public recording came
  back unclear and two offers of time alone were read as private speech
  or a requirement to leave. The final prompt separates the channel from
  the requested outcome and distinguishes playback from recording.
- Replaying those 67 earlier readings offline on the final implementation
  still passes 17/19 cases. The uncertain recording stays blocked on the
  first reading, then recovers the right pickup and method on clarification.
  A private or departure requirement still prevents an open offer. These
  cases remain sensitive to model interpretation.
- Final live run on `2751cca8` passed **19/19 cases** with three repetitions
  per case. The 84 readings and corrections included 66 live OpenAI
  responses (`gpt-5.6-sol`), 18 local decisions and no fallback.
  The Office passed 5/5, Garage 11/11 and synthetic Life 3/3. These are
  authored evaluations. A pass can include a correct refusal or a blocked
  preview.
- The Office reaction was immediately available. The Garage comparison
  needed a clearer view. All 12 initial and edited bargain previews in
  the two scene fixtures required getting within speaking range. Independent
  testing should report separately whether a player can act now, has an
  actionable way to get into position or only sees an explanation.
- Unit tests passed 5,879/5,879 in 433 files. Typecheck, production build
  and changed-file formatting passed. Lint had zero errors and ten existing
  React refresh warnings. The build reported large chunks and deprecated
  server validators. No physical phone or authenticated campaign was used.
- Final Chromium run passed 42/42 reviews on the implementation revision,
  21 desktop and 21 emulated phone. The delayed opening checks cover
  both rooms, a new draft and a newer submission.

## Next decision

After user review, merge and publication, confirm both published IDs
before and after refresh. Run two fresh blind sessions and freeze both
sets of grades before releasing directed checks. Keep the two settings
and any reviewer disputes separate. Use the [roadmap targets](../ROADMAP.md).
A preview that explains why the action cannot happen earns no automatic
credit for playability.

In directed checks, include a late initial answer, a second submission,
an unchanged restriction after a listener edit, a silent comparison, an
audible cue and the conditional deal. Keep actual rolls, blocked movement,
a broken condition and persistence in a separate authorized commit test.
If corrections hold and players get meaningful choices in both rooms,
try one ordinary Life interaction grounded in an established fact. Hold
further tactical additions while testing that transfer.
