# The Game Master Makes a Ruling

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

Send [the independent brief](understand-what-i-mean-blind.md) **alone**
to two fresh testers. Assign Quiet Inquiry to one and Last Call to the other.
Keep this page out of those conversations until the first reports are frozen.
Allow at most eight disposable starts across the whole playtest.

## What #495 taught us

All three readers produced assisted reviews in directed play. The Warehouse
proposal stayed free, four Jobs settled correctly and both Quick medians
passed. A claims adjuster performance stopped an interception once the
player named a worker to protect. The same idea had gone nowhere without
that name.

| Agent sample  | Fully recognized | Exact | Useful | Recovered | Details kept |
| ------------- | ---------------: | ----: | -----: | --------: | -----------: |
| Quiet Inquiry |             5/10 |     0 |      1 |       0/9 |        26/42 |
| Last Call     |             2/10 |     0 |      0 |      0/10 |        31/36 |

Neither sample recorded a reversal or unintended execution. Keep those
scores frozen. A directed success demonstrates a capability. Only new
proposals can tell us whether players discover it.

## Rulings and limits

- Ask about ordinary practice, access, the opposition, a possible handoff,
  a proposed exchange or someone’s condition. Model suggestions require
  evidence quoted from the proposal. The live scene supplies the people
  and positions. An unmatched proposal can lead to a further free preview
  tied to the people involved.
- Free answers draw from the Job brief, assignments, current conditions,
  routes and previous rolls. Comparing nearest open pickups issues no
  orders. The three Last Call venues supply their own routines. You can
  ask about a neutral person even in a scene without an escort objective.
- A question about an exchange can lead to Dispatch’s **Read the room**.
  Asking who leads the opposition offers a different read. Morale tells
  you who might back down. It cannot establish rank. The signed order
  stays sealed until the evidence decision.
- **Read their nerve** costs one Action once per scene fight. Roll EMP
  - Human Perception against the strongest Resolve in clear sight.
    Success reveals those visible opponents’ Morale thresholds. The same
    mentality lookup governs their actual Morale rolls. Nobody hears an
    appeal or rolls Morale just because they were studied.
- **Buy time** works for yourself as well as an escort. A performance
  uses Acting. A challenge or negotiated pause uses Persuasion. Pick one
  visible opponent within 12 m. A win spoils their watch or live
  lookout-directed interception. If still able to act, they spend their
  next activation responding. A diversion draws them toward the original
  call. A pause keeps their square occupied. Withdrawal, survival and
  breaking a grip can take precedence.
- These are [house rules](../src/data/rules/intervention.json). Ties
  favor the defender. No Luck. A loss also spends the Action. All forms
  of delay share one attempt per opponent. No one else agrees to stop.
  A proposed trade can motivate a pause. There is no binding agreement,
  payment, custody transfer or promise of safe passage.
- Revisions, alternative previews and **Restore previous review** are
  free. Review a typed change before rolling. Closing or refreshing can
  discard drafts. Committed checks use the existing versioned encounter
  save with one skill check receipt, turn cost and saved effect.

## Release and measurement

Publish client and server together for the expanded interpretation
vocabulary. No SQL or new secret. With a configured OpenAI evaluation
binding and API access, run the three readers together. This makes
paid model calls.

```sh
REPEAT=3 bun run eval evals/scene.eval.ts evals/dispatch.eval.ts evals/protection.eval.ts
```

The free check is `DISPATCH_ROUTES_ONLY=1 bun run eval evals/scene.eval.ts evals/dispatch.eval.ts`.
It checks request construction and dispatch routing. It cannot measure
provider quality. Keep agent samples, independent human feedback and
physical phones separate. Use the targets in roadmap item 5.

## Directed pass after the blind tests

Use signed-in desktop Chrome, normal dice, zero Luck and Quick playback.
Continue the blind campaigns if possible. Use ordinary controls. Capture
the words, response, selected roles, source, fallback reason, time to use
and sanitized result. Exclude credentials, private saves and account details.
Compare round, actor, positions, HP, Move, Action, Luck, money, objectives,
prompts and Journal before, after and after refresh. On an unexpected
execution, persistent prompt or save failure, stop that path, refresh once
and preserve the campaign for diagnosis. Never replay a request.

1. **Free review.** Repeat the [Warehouse and three-reader probes](restore-ai-game-master.md#directed-pass-after-the-blind-tests).
   Distinguish a local match from a real assisted review and a fallback.
   Cancel the previews. Restore a changed review. No narration, Journal
   write or required check from free review.
2. **Quiet Inquiry.** Ask who might spot Luz passing the original. Inspect
   **Read the room** and cancel. No handoff, pocket or signature. Ask who
   is calling the shots. Compare known assignments to the field. Preview
   **Read their nerve**. Compare the visible opponents with the board.
   Commit once. Check one opposed roll, Action spent, Move unchanged,
   no contact and no custody change. Refresh. Check for thresholds only
   on a win and only for those in sight. Verify a second attempt is
   unavailable even on a later turn. Where feasible, follow with a public
   appeal and compare Morale decisions with the thresholds.
3. **Last Call.** Ask Ren how closing normally works, Kit privately about
   a spare key without requesting it, and Val whether someone needs help
   walking. Check for distinct answers, real routes and no transfer, signal
   or movement. Propose exchanging the car only after the crew are outside.
   Change just the listener and restore. The condition should survive.
   No money or keys change hands.
4. **Two delays.** Try the insurance adjuster pretext on the enforcer
   without naming a worker. Inspect the Acting preview or the offered Move
   to reach them. Check chance, target, stakes and cost. Pick a pause,
   change the listener in words, then restore. Try a personal diversion
   and a pause on different opponents or campaigns. Refresh before ending
   the turn when possible. Verify one receipt, saved die and cost. On a
   winning diversion move away if possible and check the original call
   location. On a winning pause the opponent stays put. On failure or tie
   their plan stands. Switching methods cannot bypass the shared attempt.
   Leave unobserved branches pending.
5. **Transfer.** In Warehouse try a silent read or personal delay without
   a courier. Use fresh phrasing in a different setting. If an idea is
   unmatched, judge whether the clarification helps. Choose a free
   follow-up, restore, cancel and check the entire round and Journal.
6. **Touch and completion.** Scroll a long plan with a draft revision at
   390 × 844 and 844 × 390. Check Close, editing, cancel, restore, target
   and roll controls. Test real keyboards separately if available.
   Finish rescue, evidence and Warehouse routes and one peaceful
   investigation where feasible. Confirm individual outcomes, one payment
   each, IP and return to Life after refresh. Time at least five routine
   and five busy Quick handovers if available. Target medians under three
   and six seconds respectively. Restore desktop settings and Quick playback.

Report first-pass and one-reply grades separately from directed successes.
Include the best moment, a frustration and one proposed improvement
that would help in another setting. An accurate refusal earns no playable
credit unless an offered alternative meets the frozen goal.

## Live interpretation on 3242db1d

On December 15, 2026 all 147 OpenAI requests to `gpt-5.6-sol` returned
structured replies in the latest published cloud environment. Bun was
unavailable. The run used the existing dependencies and synthetic prompts.

```sh
NODE_USE_ENV_PROXY=1 REPEAT=3 npm run eval -- evals/scene.eval.ts evals/dispatch.eval.ts evals/protection.eval.ts
```

The command exited 1. **38/51 scenarios** passed all three repeats.
Scene including the correction passed 11/13, Dispatch 23/32 and Protection
4/6. **120/147 individual attempts** met all expectations. These fixed
prompts test interpretation, with no hosted saves or new blind grades.

- In Dispatch the model suggested the chime for the buzzer and a signal
  for asking Luz to wait. On all six attempts the office review let the
  broader aim override the suggestion. It offered studying attention and
  the staff door respectively. Check the actual preview even when the
  source says AI assisted.
- Other office failures involved a private lead, blocking a passage,
  an audit badge, suspicion of a boss, an impossible second step, asking
  the clerk to stall and an impossible tunnel. Some strict expectations
  reject an extra alternative. Keep those distinct from a wrong action.
- All three trolley proposals were read as shelter. The reviewed actor
  became the bartender, although the player proposed moving the trolley.
  The deposit condition passed each time but the actor varied. The scene
  assertions do not cover every participant role. Watch who acts and who
  benefits in both independent settings.
- The beneficiary correction failed three times. The model copied the earlier
  listener into the edit and the engine rejected the unrequested field.
  Two Protection cases failed before any API call. The local reader already
  returned attention where the tests assumed options. This accounts for
  six skipped requests out of 153 planned. Keep routing and model failures
  separate.

## Two agent samples on the published game

Both testers received summaries of prior playtests. Treat these as agent
samples with limited blindness. The deployed build ID was unavailable.
Each spent one start and stopped on the first player turn. The testers
reported unchanged state on cancellation and refresh. Neither committed
a ruling. The office tester later ran a separate directed pass.

| Setting       | Recognized | Exact | Useful | Recovered | Details kept |
| ------------- | ---------: | ----: | -----: | --------: | -----------: |
| Quiet Inquiry |       4/10 |     0 |      3 |       1/7 |        13/31 |
| Last Call     |       5/10 |     0 |      2 |       0/8 |        25/45 |

Four of five Useful first answers became Misses on revision. All four
replies were labeled Local. The exception was a negotiated pause with
the lookout, which preserved the offer and timing through the reply.
The one recovery offered a sleeve after a request to hide the order in
a cabinet had proposed taking it outside. No unintended execution was
reported. The garage tester also flagged a private audience becoming a
public-or-opponent choice and a proposed lure changing destination on
reopening. Count each incident once.

Across both settings, 16 of 20 replies were Local. None was Useful.
Two of the four AI-assisted replies were Useful. The routes saw different
requests. Check the plan the game actually presents. Accepting a proposed
page lost its destination. Asking Kit privately while everyone stayed put
treated the movement restriction as an audience change. These are useful
regressions for accepting an offer and revising a single detail.

## Directed Quiet Inquiry sample on the published game

The December 15 agent report and its 32 state observations are separate
from the first two samples. The tester used three office starts in total.
Changing browser sessions left the first campaign inaccessible. Its later
save status is unknown. The replacement combat run and the peaceful control
both returned to Life and survived reload. No build identifier was exposed.

- All 12 free checkpoints matched the starting state. In 11 matched
  before/after reload pairs, round, Action, Move, HP, Journal, identities
  and relative screen positions agreed. Four pairs shifted every actor
  130 pixels to the right together. These are screen measurements.
- The silent read won 18–15. An appeal won 19–13. On his next activation
  one opponent withdrew and the other remained hostile. The checks stayed
  locked. Delivering the original through Reception and the peaceful
  evidence decision each paid 1,250 eb once. Combat earned 60 IP and the
  peaceful run 30 IP. Both finished with 1,750 eb, full HP and full Luck.
- An assisted request for more time offered door controls. A threshold
  buzzer became a study of the guards. An invitation lost the condition
  that nobody takes the paper. Asking who might give up became a read of
  the exchange. The general reader showed only Local results in this sample.
  GM feel was 5/10 and overall 7/10.
- The emulated rotation and pending-edit lock passed. Quick had only
  one routine and two busy measurements. Physical phones, opposed losses
  and ties, multi-listener Morale, a witnessed pickup and a directed Garage
  run remain open. The original frozen grades are unchanged.
