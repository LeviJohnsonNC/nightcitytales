# Play Your Way

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

The [published #481 playtest](your-choices-matter.md#published-results) caught a real accidental Move. A preview belongs to the player until they confirm it. An exit direction or a cover story can be part of one idea. A debrief should remember what the player pulled off, including what went wrong.

## Controls

Escape cancels a preview even with Tactical readout focused. An open dialog gets Escape first. Cancel move is available from the command bar on touch. Switching between Scenic and Diagram keeps a visible plan for comparison, but the first tap in the new view only selects it. Confirm move remains explicit. A new encounter revision clears the selection.

Compact movement hides old reactions while choosing a route. After a Job, the disabled turn input leaves the screen. Following the IP link clears the sticky header and the compact radio leaves the tally accessible.

## Local evidence

The readout regression failed against the original controls. It passed after the change in local Chromium on desktop and emulated touch, including dialog dismissal. A disposable local campaign at 844 × 390 followed the IP link and tallied once. Refresh preserved one settlement, 1,500 eb and one 40 IP award with a scripted judge.

A fresh local Pier Nine campaign used the normal Last Call controls, test authentication, a scripted Life greeting and local Postgres/PostgREST. With Tactical readout focused, Escape cleared the Loading dock preview. Diagram and Enter spent nothing. The command bar cancelled a second preview. Neither cancellation sent a movement request. Confirming once sent one successful record_combat_move. Round one, (3,3) to (5,13), 11 m, Action available, one movement receipt. The same state survived refresh. The next round's signal to Loading dock persisted once. Stepping onto Receiving correctly kept the free exit available. Ending the turn explicitly advanced the crew to round three. The saved positions survived refresh.

| Instant sample                         | Presentation |  Refresh |    Total |
| -------------------------------------- | -----------: | -------: | -------: |
| Move                                   |        89 ms |   514 ms | 1,030 ms |
| End turn during parallel browser tests |        96 ms | 2,825 ms | 6,753 ms |
| Loading dock signal in isolation       |        45 ms |   993 ms | 1,681 ms |
| Busy End turn in isolation             |        88 ms |   935 ms | 1,950 ms |

One browser observer sample per presentation. Each refresh issued 23 distinct REST reads. No repeated identical GET was found within those four refreshes. This small local sample establishes neither a hosted timing target nor the cause of any repeated requests in the published test. A multi-save unit test also checks that exactly one measure is emitted.

## Dispatch

A novice persona followed by a request for security to explain a procedure can describe one performance. The original wording stays on the preview. Independent steps, including another Move, remain separate. A warning gesture toward an exit has no literal action in Dispatch. The game offers a false page to the named exit and a noise at the player's position. The player must choose a tactic, review its cost and confirm. A follow-up request, a negation or a condition must never authorize either method.

The settlement can now follow a confirmed guard response through a handoff and a later diversion. The actual exits come from the closing receipt. Only a successful handoff with zero recorded observers earns the optional `unseen` fact. A missing guard response tells us nothing about who witnessed the exchange. Old accounts remain readable. A saved false radio call can receive credit separately from each crew member’s real pickup. A complete rescue with no personal attempts gets explicit recognition, withheld if an attempt has unknown authorship. The rules, payouts and IP calculation are unchanged. The existing event JSON accommodates this addition without a migration.

### Live Dispatch evaluation

On December 13, 2026, `REPEAT=3 bun run eval evals/dispatch.eval.ts` exercised the direct OpenAI provider with `gpt-5.6-sol`. The 17 cases each have to reach the model fallback before the test makes three requests. Each assertion checks the proposal after the same normalization used in play.

| Revision   | Cases passing all three repeats | Matching attempts | Finding                                                                                                                |
| ---------- | ------------------------------: | ----------------: | ---------------------------------------------------------------------------------------------------------------------- |
| `50ffb038` |                           15/17 |             47/51 | Asking Luz for more time came back unsupported once. The imaginary alarm became a false page to Reception three times. |
| `f9621123` |                           16/17 |             49/51 | Both original cases passed. The clerk challenging a guard about the transfer came back unsupported twice.              |
| `65960b1f` |                           17/17 |             51/51 | All cases passed on all three repeats, including the procedural challenge.                                             |

The prompt now identifies the desk clerk as the witness. The clerk can question a guard about authorization or wait for the handoff. Only the player can keep the guards busy with small talk.

The alarm had the right destination, but the player had never chosen the intercom. The engine now checks for a remote sound or warning before accepting a suggested tactic. A single diversion keeps its intended direction and offers a choice. A mixed plan must account for the unavailable step. Separate tests cover an explicit PA announcement, the difference between explaining a procedure and escorting the player through a door, and an instruction to move after a conversation.

The first two runs exited 1 on assertion failures. The final run exited 0. The SDK warned that the provider configuration disables structured outputs. The app validates the returned JSON against the Dispatch schema. These results measure the normalized previews on the same authored inputs. Independent players and the hosted playtest remain separate checks.

## Performance measures

Instant can show a series of saved snapshots during one command. Clearing a measure from the performance timeline cannot recall samples that a PerformanceObserver has received. The latest layout mark still appears during refresh. At control return, one `nct-combat-presentation` measure spans first publication to final layout, even when the refresh took longer. Use [the timing guide](combat-trust.md#measuring-a-turn) to separate layout, refresh and control return. Closed encounters do not return controls.

The phase query checks the campaign screen and active encounter. The play query loads the full campaign, current encounter, recent events and a separate reputation history. Compare the full query and timing before calling repeated table names duplicate requests. This pass keeps the refresh policy unchanged.

## Published playtest after review

1. Use new disposable saves with normal dice and Preserve log. Capture the character, venue, map, round, actor, position, Move and Action, RPC count and Journal at each checkpoint. Stop and record any unintended execution. Do not interrupt production requests.
2. In Pier Nine, preview a distant stop. Focus Tactical readout, press Escape, switch to Diagram and tap that same spot once. Expect a fresh preview, no spend, no move receipt and no movement POST. Try switching back with a live preview, then tap the destination once. Cancel with the command bar. Try Escape in Crew replies first. Only the dialog closes. Confirm a fresh Move once and refresh. Check a shared amber stop over an enemy if that geometry occurs, in both views.
3. Before showing examples, collect new first attempts and intended outcomes from three unfamiliar people in Dispatch. Give them just “Get the signed original out.” Score exact matches, useful alternatives, wrong actor or exit and unintended actions separately. Target at least half exact and 80% exact or useful, zero unintended actions and an average 8.5/10 experience. The 30 previous prompts and new authored regressions are separate checks.
4. Refine to “I pretend to be a new hire and get the guards to walk me through the entire sign-out procedure.” Expect Keep them talking. Try “I point urgently past the guards at Reception and mouth the word fire.” Expect a choice, no automatic selection and a false page to Reception only. Try a conditional and a separate Move. Check that previews and cancellation cost nothing, including Luck.
5. Resolve a diversion, exchange and bluff as events allow. Compare the IP explanation against actual responders, witness knowledge, both exits and failed checks, including after refresh. A failed bluff must never turn into a successful chase. In Last Call, check a false radio call if available and a no-attack rescue. Tally IP through the prerequisite link at 844 × 390 and on a real phone in both orientations. Verify the tally is tappable, one payment and one award persist, and Back to the street works.
6. Observe Instant on a multi-save turn with a PerformanceObserver. Expect one presentation measure on return to control. Record refresh separately. Check Quick medians under three seconds routine and six seconds busy. Save evidence of any identical requests including method, query and phase, with tokens removed.
