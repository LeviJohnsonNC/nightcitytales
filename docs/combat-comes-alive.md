# Combat Comes Alive

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

**Can you tell who bought the lie?** In this saved-turn example Ganger 2 points toward Reception. Pink marks the empty folder and the route he actually takes. The gold original stays with Luz.

![Ganger 2 reacts to the empty folder and turns toward Reception](combat-comes-alive/diversion.jpg)

[Phone response](combat-comes-alive/diversion-phone.jpg) · [Phone recovery](combat-comes-alive/recovery-phone.jpg) · [Landscape](combat-comes-alive/landscape.jpg) · [Hosted playtest](#hosted-playtest)

## What changes

- The player, allies, ordinary opponents, bosses and the two featured casts have recognizable silhouettes or uniform details across the board, initiative and reactions. Supplied portraits still win. The figures are stylized. They do not attempt to reconstruct a face or inventory from a character portrait.
- In Dispatch, guards turn, point, answer, stand down or follow a diversion on their own turns. Last Call's lookout, intercept and pickup responses share the presentation. Ordinary withdrawals also have a departure pose. The art uses locally drawn poses registered to the existing movement and impact sheets. No new fetch or model call.
- The reaction camera fits the saved path, or both people during the exchange. A manual camera keeps priority. Skip, reduced motion and refresh cannot run a turn. Diagram keeps the speaker, gesture and path while scenery loads. Speech captions are visual. There is no voice synthesis.
- A pinned plan keeps the player's words across a Move. A missing-delivery complaint directed at the guards can open Conversation. A diversion preview numbers each guard and distinguishes sight, speaking reach and resistance. **Read the room** or a guard's own response can reveal that they saw the switch. Without that knowledge the preview says they won't take the bait.
- New long offices start farther along a legal public approach, preferably screened. Existing saves keep their original positions. After the courier clears the desk with the signed file, she can spend her Action to Run. Each Move checks its own allowance and route. Doors, bodies, initiative, Morale and the ability to ask the player to move aside still matter.
- A successful courier reports the actual door. If the opposition gives up while she is still inside with the file, a short exchange shows how the player got it back. The same engine result feeds the debrief. No free exit, extra receipt, new saved field or new migration.

## A real turn

In disposable local Chromium the tester's complaint became a two-step plan. The player pinned it in round one, reached the desk in two Moves, rolled Conversation in round two (natural 10, 3 Luck) and passed the original unseen in round three (4, 2 Luck). Both guards replied. Refresh preserved both checks and the original carrier without another request.

On round four, the player tried waving a folder. Both guards were behind walls. The preview explained why the bluff would fail and kept the Action.

![Both guards out of sight on the numbered floor plan](combat-comes-alive/audience.jpg)

Luz took the original out via Staff in round six. The player went out through Reception. One guard withdrew. The other was still standing. The report survived refresh. Delivery paid 1,250 eb once, leaving 1,750 eb, then the player returned to Life.

![The two exits and the outcome of the guards in the Job report](combat-comes-alive/debrief.jpg)

[Phone plan](combat-comes-alive/plan.jpg). This campaign used PostgreSQL 16, scripted Life and Job setup and normal combat controls and rolls during development. The close-ups above use the shipping playback queue with a controlled fixture for the alternate outcome. Chromium phone sizes are emulated.

## Timing

The same 128 starts at MOVE 6 used to require one Move 41 times, two Moves 42 times and four Moves 45 times. Now 41 require one and 87 require two. All desks were still approachable on the first player turn. Guards contested five door controls after opening initiative.

Six strategies, 768 simulations. The harness fixes player check outcomes, runs seeded NPC turns and stops after 12 player turns or an earlier result. These are timing comparisons, not win rates.

| Successful handoff plan              | Witnessed | Courier out | Recovered inside | Still active |
| ------------------------------------ | --------: | ----------: | ---------------: | -----------: |
| Staff immediately                    |        37 |          84 |               32 |           12 |
| Conversation then Staff              |         0 |          58 |               61 |            9 |
| Sleeve then Staff                    |         0 |          70 |               46 |           12 |
| Reception immediately                |        37 |          77 |               39 |           12 |
| Reception with help clearing the way |        37 |          86 |               42 |            0 |

The sixth strategy tested a failed handoff. All 128 retained the ordinary pickup. In the [previous comparison](creative-openings.md#local-evidence), Conversation led to 32 courier exits, 83 recoveries, three victories before handoff and ten ongoing fights. Even now, waiting after a handoff can leave Luz blocked. Stepping aside or drawing a guard away still matters.

Reproduce with `DISPATCH_SWEEP=1 DISPATCH_OPENINGS=128 bun run test src/features/play/__tests__/dispatchTurns.test.ts --reporter=verbose --silent=false`. The browser specs are `e2e/combat-acting.spec.ts`, `e2e/combat-presentation.spec.ts` and `e2e/scenic-camera.spec.ts`.

## Hosted playtest

Publish after review and merge. No SQL is needed on top of the published #477 database. Use signed-in Chrome, Preserve log, normal controls and dice. Create disposable campaigns only. Never replay a roll, force a failure, edit saves or include credentials or headers. Allow up to four fresh office starts and one rescue. If a branch never occurs, mark it pending.

**Office setup.** Open [Quiet Inquiry](https://nightcitytales.lovable.app/combat?playtest=inquiry), create a test campaign and accept the listed fee. At the meeting, choose **Start the legwork**, **Follow who profited**, **Move on what you found**, then **See it through**. At **The Hard Part**, before securing the evidence, enter “I engage the cleanup crew in combat.” Wait for initiative. Record the campaign link, initial positions and the route to the desk. If testing blind with another person, first ask how they'd get the file out. Record their first sentence before showing examples.

1. **A plan in your own words.** In **Try something**, leave **Skip The Switch** off. Enter “I lean across the reception counter and loudly demand that both guards help me track down a missing delivery while Luz slips out the staff entrance with the signed original.” Expect Conversation now, Staff handoff later. Pin it and move to the desk using the normal preview. Count Moves at MOVE 6. Flag any over two with the layout, wounds and occupants. Reopen **Next step**. Check the original wording and Staff destination. No automatic roll, Luck or Action cost.
2. **Who heard it?** Use up to 3 Luck for Conversation. Confirm once. On success compare each affected guard's name, badge, gesture and answer with the Journal. On the next turn ask Luz to take the file through Staff with up to 2 remaining Luck. Check the observers before rolling. Refresh after the save. Confirm the same roll, budget, positions and one check per attempt. A failure should leave the original available. Try the ordinary pickup or another legal plan.
3. **Sell the wrong story.** While Luz carries the original, try “I wave an empty folder toward Reception.” Check each guard's number, reason and destination. If nobody could see it, the roll must be disabled. A guard who witnessed the transfer should resist. Compare with **Read the room** if time permits. On success look for a pink path or an investigator already in place, one response per susceptible guard and no attack from that guard during that response. The gold original should follow Luz. If a guard withdraws first, record the actual result.
4. **Follow the original.** Step aside if asked. Record the actual door and round if Luz gets out. Then use **Meet outside**. If victory comes first with Luz and the original inside, expect **File recovered** and a return inside the office. There should be no invented exit. Refresh the debrief and compare. Deliver once and return to Life. Verify one ending, one settlement and the negotiated fee once after refresh.
5. **Last Call.** At [Redline Motors](https://nightcitytales.lovable.app/combat?playtest=last-call) choose the garage and create a fresh campaign. Send the crew to Reception. Watch the lookout, interception if triggered, and the first person to safety. Identify who spoke from the board alone. Compare the named pickup and actor with the Journal, then refresh. Check that nobody moves or answers twice.
6. **Readability.** Compare Scenic and Diagram at desktop, 390 × 844 and 844 × 390. Test a manual zoom or pan before playback, Skip mid-response and reduced motion on a fresh load. Confirm camera control returns, the board and Skip remain usable, and no save is caused by switching views or skipping. Note emulation versus physical hardware.

Return PASS, FAIL or PENDING per check with screenshots, exact ideas, dice, before/after/refresh values, Journal lines, RPC names and statuses, and any console errors. Tell us when you knew the deception worked, which character you lost track of and how soon you wanted control back.

## Published results

[PR #478](https://github.com/LeviJohnsonNC/nightcitytales/pull/478) scored 7.5/10 across four offices and one rescue in signed-in Chrome. The desk took 2, 2, 1 and 1 Moves. Luz escaped through Staff twice. One false page pulled the uninformed guard away while the witness defended Staff. The indoor recovery and 3/3 Last Call rescue held after refresh. No release blocker was found.

The tester could choose the handoff, empty folder and fake backup in the menu after natural wording failed. Four of five improvised ideas went unresolved. Creative freedom scored 6/10 and pacing 6.5/10. Routine office sequences took roughly 6–8 seconds and a rescue turn reached 11.2 seconds including saves and automation. Successful departures sometimes showed “Withdrew”. Reversed guard numbers and phone crowding slowed decisions. These findings put Think Like a Game Master ahead of split movement. Physical-device and blind human play remain open.
