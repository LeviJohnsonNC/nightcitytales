# Combat You Can Trust

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

## What the published game taught us

The [#479 build](https://github.com/LeviJohnsonNC/nightcitytales/pull/479) completed eight encounters and four payments in the published playtest. The player could distract the guards, get the original out with Luz and finish the job. In ten new phrases, four matched exactly and three received useful alternatives. Asking for permits in an auditor’s voice produced a question about which step came first. So did watching the sentries’ expressions. The game lost the idea at the conjunction.

The intercom roll exposed a shared rules error. TECH 5, Basic Tech 3 and a 5 on the die totaled 13 against DV13. The Journal called it a success by zero. A check must exceed the difficulty under the [Edgerunner Folio, page 11](https://rtalsoriangames.com/wp-content/uploads/2024/07/RTG-CPR-DLC-Edgerunner-Folio.pdf#page=11). Existing outcomes remain as played. Future fixed checks use the same strict comparison for rolls, odds and clue thresholds. Opposed ties still favor the defender.

| Example             | Before | Now |
| ------------------- | -----: | --: |
| Base 5 against DV9  |    70% | 60% |
| Base 8 against DV13 |    60% | 50% |
| Base 5 against DV13 |    30% | 20% |

With everyone safe in Last Call, a live opponent could still stop a departure. Two disabled pickups looked like a broken interface. The board now distinguishes waiting, a spent Move, already being there, occupied access and closed ground. When bodies block a route, the amber line ends at a reachable square this Move. That line offers no automatic movement. A remaining hostile still rules out **Walk out**.

## Verification on the task branch

Implementation through `992c0e10`. No migration or hosted writes.

- 5,330 Vitest tests in 411 files passed. Coverage includes all 100 die pairs across published difficulties, critical extremes, the exact intercom tie with and without Luck, separate melee labels and consistent arrival framing. Typecheck, scoped formatting and production build passed. The build warned about large chunks. Lint had ten pre-existing Fast Refresh warnings after correcting the fixture hook dependency.
- First ideas is a separate author-written local sample. Fourteen supported ideas matched, six unavailable methods offered a relevant choice, and four uncertain plans asked a relevant question. Earlier failures remain regressions. Unfamiliar people and live classifier calls are separate gates.
- Sixteen Chromium cases passed across desktop and emulated phone in `e2e/combat-acting.spec.ts` and `e2e/combat-presentation.spec.ts`. The office checks include ambiguous doors, editing without rolling, prospective Luck reset, rotation and the visibility of the original wording alongside Luck. The guarded board stays guarded on refresh. A separate clear board shows three arrivals at one pickup and one exit command. These browser fixtures have no account or database.
- [Turn orchestration](../src/features/play/__tests__/combatTurnFlow.test.ts) uses the real command and mocked persistence. It rejects premature departures, off-turn and incapacitated attempts, survives a rejected write, records the actual final square and refuses a second close against the serialized result. Hosted settlement is still pending.

## Measuring a turn

The browser Performance panel records the latest instrumented exchange locally. No text, campaign identifier or analytics request is involved. Record the entries before starting another command. All names start with `nct-combat-`.

| Suffix                                    | Meaning                                                                                                                            |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `input`                                   | Confirmed combat mutation starts. Time pointer or keyboard input separately if needed.                                             |
| `saved`, `last-save`                      | First and most recent publication of saved result frames. Compare with the corresponding network responses.                        |
| `first-beat`, `last-beat`                 | Animation frame callbacks just before the first and latest presented beats. These approximate onset. Instant normally has neither. |
| `presentation-complete`                   | The final playback state reached React layout, including Instant, reduced motion and Skip. It does not measure GPU completion.     |
| `refresh-start`, `refresh-end`            | Awaited query invalidations and refetches. This overlaps playback. See [Your Choices Matter](your-choices-matter.md).              |
| `ready`                                   | Board lock clears after playback and canonical refresh. Excludes an encounter that has closed.                                     |
| `input-to-save`, `save-to-ready`, `total` | Durations in ms. The second starts at the last saved batch, so multi-save intervals need the individual marks.                     |

On the published #479 build, routine Quick turns had a median near 2.93 s, busy ones near 5.16 s. Instant still took roughly 2.53 s including browser overhead. On this branch the **local synthetic** Instant check, measured from publication to layout, took 46.9 ms desktop and 45.4 ms phone in a single-worker Chromium pass. The queue budget test keeps two walks and two routine results under three seconds. Neither test measures network time.

## Published follow-up before split movement

1. Use fresh disposable campaigns, normal dice and Preserve log. Leave personal saves alone. Record first attempts, keep misses and mark unreached branches pending.
2. Give three people unfamiliar with Dispatch the goal of getting the signed original out. Before showing tactics, capture each idea and intended result. Collect at least 20 supported and 10 unsupported or ambiguous first attempts across those sessions. Score exact action, actor and exit separately from useful substitutions and focused questions. Aim for at least 85% exact on supported ideas and 80% useful help on the others. Any unconfirmed spend or invented choice fails the gate.
3. Check the office odds above, Refine, opposite exits, negation, alternative, pin, cancel and ordinary Move. Compare the actual die, Action, Luck, Journal, witnesses and refreshed state. Run `REPEAT=3 bun run eval evals/dispatch.eval.ts` in a configured evaluation environment. No provider key was available locally.
4. Compare Quick, Full, Instant and Skip across ordinary and crowded exchanges. Separate server time, presentation and refresh. Target a routine Quick median under 3 s overall and under 300 ms of Instant presentation. Inspect a real phone in both orientations. Confirm manual framing, three distinct replies and a readable arrival through the reply.
5. In Last Call verify the refusal while guarded, a normal leave when already at a pickup and a clear-field **Walk out** if it occurs. Check one ending, one payment, final pickup, refreshed Journal and return to Life. Record any lost response and retry the same command only if offered.

Hold split movement until those checks support widening the turn.

## Published results

The #480 desktop tester saw a natural total of 9 fail against DV9. Luz walked away empty-handed, the spent Luck survived refresh and the player recovered the original personally. Five fixed checks audited, no incorrect outcomes. Quick medians were 1.90 seconds for eight routine turns and 4.15 seconds for eight busy turns. Different actors and sequences make these descriptive samples.

19 of 20 supported previews matched and 7 of 10 other ideas gave actionable help. No unintended execution. A descriptive “as if”, duplicate trade, wrong actor and imaginary decoy need work. In the garage two routes shared a dot and selecting it picked the enforcer in both views. In the warehouse all three workers escaped, the fee was paid once and the IP reason credited enemy fire to the player. There was no evidence of an incorrect award. Walk out with no opposition, real phone, independent players, live model evaluation and controlled retry remain separate checks.
