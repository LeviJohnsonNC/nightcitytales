# Revising a proposal in play

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

The player can ask to test someone's reaction without expecting a reply.
A later change of listener keeps that condition. Asking for an actual
answer requires a different outcome. A silent observation can respect
a request for no contact. An audible cue cannot.

In an encounter, review a social idea and edit the person, delivery or
conditions in the reply box. The review shows the conditions it kept.
If a suitable square is reachable on this Move,
**Preview Move** offers the cheapest square from which the existing
engine preview accepts the same people and action. A longer route shows
only the first Move and labels it **Still out of reach**. The full cost
assumes the board stays as it is. Check again after moving. A request
to stay put suppresses the suggestion. Only the player can confirm a Move.

At a seller, open **Talk the price down** and choose **Pitch it in my
own words**. Review a pitch, revise it, or restore the preceding draft.
A quantity or repeat-business choice opens its Trading preview directly.
**Check stock** looks at the current shelf without using the daily attempt.
See [Phase J](gm-phase-j.md) for limits and validation. Only rolling uses the attempt. You can always
back out and choose a pitch directly. The ordinary Life input still
sends a Life turn.

## What is shared

The [condition edits](../src/engine/conversation.ts) use short quotes
from the current input. An unchanged condition stays in the draft until
released or the draft is discarded. The reader cannot choose an outcome,
discount, price or die. Numeric terms remain the player's words. Neither
a social roll nor a pitch can bind an exact payment. A proposed incentive
can receive a disclosed unpaid alternative. A mandatory payment blocks it.

The tactical reader uses the existing
scene roster and review. The [Counter reader](../src/features/gm/pitchIdea.ts)
receives the current seller and counter, public pitch labels, the draft and
the new words. Both use the authenticated, metered server reader. Only the
[existing checks](../src/engine/socialAttempt.ts) and the
[shop controller](../src/features/life/useShop.ts) can price or resolve an
attempt. No change to persisted state or campaign rules is required.

The [research study](gm-transfer.md) compared two readers with short
menus. The production change uses the game's actual rules and controls.
It does not import the study's fixture names, menus, simulated reservation
or scoring logic. Free-form purchases and automatic entry from Life into
initiative remain outside this change.

## What the checks establish

### Earlier research, replayed offline

The [original transfer grades](gm-transfer.md) stand. Reapplying the same
240 recorded edits with no reply treated as a condition on the exchange
raised the structured reader from 68 to 73 full matches in 88 supported
turns. It retained 96/104 eligible details, up from 85/104. This recovered
six previews, including one that still missed the full grade. Every prior
preview stayed identical. The Planner stayed at 67/88. This comparison
helped choose the design. It used the research fixtures.

### Live model, game review functions

The new evaluation uses the real requests,
schema validation, tactical review and engine previews, or the Counter pitch
review. It supplies synthetic public scene data directly and bypasses the
authenticated transport. Expected controls
were committed before fresh validation. The model sees no expected labels.

A match requires the specified social action and subject, the specified
Trading approach, or an expected stop without a competing action.
It measures a control choice. It cannot grade every nuance of a reply,
how the experience feels, or whether an action succeeds.

| Three-turn conversations | First live pass | After fixes, same cases | Choices | Expected stops |
| ------------------------ | --------------: | ----------------------: | ------: | -------------: |
| Quiet Inquiry            |           18/18 |                   18/18 |      14 |              4 |
| Last Call                |           16/18 |                   18/18 |      15 |              3 |
| Counter                  |           18/18 |                   18/18 |      13 |              5 |
| Total                    |           52/54 |                   54/54 |      42 |             12 |

The first pass on `ff624b55` completed 16/18 conversations correctly,
including 34/36 follow-ups. Both misses were on the third turn. G12
treated permission to be overheard as cancellation. G14 stopped locally
when the player replaced Kit with Val. One turn was therefore handled
without a model request. The fixes in `3cc555a3` check the actual release
and the old and new subjects. All 18 conversations matched on retest.
They were already seen. Report the original pass separately.

The earlier 24 two-turn development conversations reached 48/48 after
iteration. The existing proposal evaluation passed 19 tests with two
repetitions configured. Across development, regressions, validation and
retest the guard reserved 345 of 360 allowed request slots. This counts
28 attempts from a stopped DNS failure. Billing was not measured.

### Can the player act on that choice?

Replaying the saved model outputs through `9ef88c7c` reproduced 48/48
development and 54/54 retest decisions without further calls. The replay
also checked access on the opening board for the 29 tactical choices.

| Opening board | Ready here | In reach after one Move | Longer route | No joint view |
| ------------- | ---------: | ----------------------: | -----------: | ------------: |
| Quiet Inquiry |          4 |                       4 |            5 |             1 |
| Last Call     |          0 |                       0 |           15 |             0 |

The player gets a legal first Move for all 20 longer routes. None of
those 20 can resolve from that first stop. For O13 the player wants
both guards visible together. No reachable square permits that. The
review keeps both and allows a revision. The other 13 choices are shop
pitches, each requiring selection and a separate roll.

To replay a complete recording privately, set `CONVERSATION_REPLAY` to
the saved JSONL, `CONVERSATION_LOG` to a new path outside Git and
`CONVERSATION_SET=validation` for the three-turn set. For development omit
the set. Unset `OPENAI_API_KEY` and run
`bun run eval evals/conversation.eval.ts`. Replay parses the model edits
and recomputes the controls. A missing input fails. Setting a log without
a replay file selects paid mode and requires a key.

### Next evidence

Use independent testers and freeze their own proposals before revealing
directed examples. Verify matching client and server identifiers after
publication. Separate action selection, immediately available actions,
approaches, useful refusals, recovery after one reply, and retained
details. Verify cancellation, Back, Restore, reload and the cost of one
confirmed attempt. Keep the two encounters and Counter results separate.
A controlled match rate cannot replace the blind playability gates.
