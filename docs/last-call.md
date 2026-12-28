# Last Call · the night shift

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

Three people are on the radio. They know two pickups, but nobody will move until you make the call. In one run at The Undertow, standing just inside the front door blocked it for the entire crew. Calling the stage door kept everyone moving while the player waited near the front.

![Midnight Market showing the two pickups and a preview of three crew paths](last-call/midnight-market.jpg)

| Venue                    | Radio pickups            | Split routes from |
| ------------------------ | ------------------------ | ----------------- |
| The Undertow · nightclub | Front door, Stage door   | DJ booth          |
| Pier Nine · warehouse    | Receiving, Loading dock  | Dispatch desk     |
| Redline Motors · garage  | Reception, Vehicle bay   | Shop bench        |
| Midnight Market · street | West pickup, East pickup | Vendor relay      |

**One Job, four locations.** The ordinary fixer wire can offer one variant per campaign. The venue comes from the saved Job seed. The offer is consumed when posted. Each venue has a different floor plan, introduction, relay and pickup geometry. Earlier Jobs keep their own mechanics. A Last Call warehouse does not also run Warehouse Manifest.

## Reading the board

- Select a pickup to preview the whole crew's routes. The colored lines match Ren, Kit and Val on the radio. Solid lines show each person's next move. A ring marks the expected stop. Dashes show the remaining path. An open stop has a clear sightline from an opponent. A screened stop does not.
- **Send signal** costs one Action and leaves Move alone. The crew takes turns in initiative order. Each route is recalculated with current occupancy. The forecast cannot reserve a tile. If a route closes, the person waits. Clear the path or spend another Action to redirect them.
- **Split routes** requires the highlighted squares around the relay. Each person picks the nearest open pickup each turn. Sometimes everyone takes the same exit. Stepping away after the signal leaves the relay active.
- **Your Move** previews your own route to a relay or pickup. Confirm the destination as for any board Move. On a phone, use **Crew radio** to return to the signals.
- A safe person leaves the board. The status panel keeps their name, exit and round. With all three safe, leave via either pickup for free, including after spending Move and Action. An early departure requires confirmation and forfeits the fee. Only reporting a full rescue pays the agreed amount.
- The lookout can spot a run and send the enforcer toward a pickup. Watch the radio, compare the next turns, redirect or use **False lead** at the relay. The crew remain neutral. There is no extra danger roll or time limit. See [The opposition fights back](last-call-opposition.md) for the new rules, release prerequisite and hosted test.

![Redline Motors after the relay sent Kit toward Reception and the other two toward the bay](last-call/redline-motors.jpg)

## Persistence and deployment

Applied [20261212010000_crew_signals.sql](../supabase/migrations/20261212010000_crew_signals.sql) to production at 05:22 UTC on December 12, recorded as `drizzle/migrations/0028_crew_signals.sql`. It replaced the existing `public.record_scene_interaction(jsonb)` in place after the dispatch office migration. The deployed body exactly matches the source. Verification confirmed authenticated execution, no public or anonymous execution, invoker security, the public search path and an unchanged JSONB signature. Client types were unchanged; 44 focused tests and the preview build passed. Fresh PostgreSQL replay was unavailable during deployment. All four [published gameplay checks](#published-results) subsequently passed.

The frozen scene supplies the access squares. The RPC checks the current owner, active Job, encounter version, player turn and Action. It stores the command fingerprint, signal, Action, version and one `crew_directed` Journal event together. A transient failure retries the same command. An exact replay returns the receipt. Reusing its ID with a different payload or sending a stale alternative is rejected.

Crew movement and arrival use the normal versioned turn save. Each person's saved exit position, withdrawal reason, living state and arrival round establish safety. The combat resolution saves a rescue report. The report drives the existing Job settlement. A radio receipt alone cannot pay a fee.

## Hosted playtest

These are the original rescue checks. For #475 start with the [opposition playtest](last-call-opposition.md#hosted-playtest).

Use signed-in Chrome after deployment. Open [the disposable launcher](https://nightcitytales.lovable.app/combat?playtest=last-call), choose the venue and click **Create test campaign**. Use a fresh disposable character for each run. Take the Job at the listed fee with no negotiation. Enter the venue. Use normal dice and zero Luck. Keep Network open with Preserve log enabled. Record each campaign link and avoid sharing tokens.

1. **Nightclub, full rescue.** Check three crew members, two pickups, a DJ booth and a rendered floor. Record round, positions, cash, Action and Move. Compare both route previews without committing. Choose a reachable pickup. Send once before moving. Expect one successful `record_scene_interaction`, a spent Action, unchanged Move and one matching Journal entry. Refresh before ending the turn. Expect the same signal, crew positions, budget and receipt count with no fresh call. End turns as needed. Stay off the crew's path and redirect anyone blocked. Once all three are safe, refresh and check their exits and rounds. Move to either pickup and leave. Refresh the report. Report the rescue once. Expect a single `record_combat_resolution`, a single `settle_job`, no active fight and the full fee once after refresh.
2. **Garage, relay.** Preview Split routes away from the bench. Check the reason it is unavailable. Use the Shop bench Move shortcut, confirm and repeat as needed. At the relay spend an Action on Split routes. If Move was spent, allow the turn to advance. Refresh. Check one receipt, the live split signal and unchanged positions or safe statuses. Different destinations are possible but depend on occupancy and distance.
3. **Street, change of plan.** Preview Split routes. Open Try something and submit “Send the crew to East pickup.” Check that the panel closes and the live signal says East pickup. End the turn. While somebody is still traveling, choose West pickup and redirect once. After refresh expect two signal receipts total, West pickup active, and anyone already safe still safe.
4. **Warehouse, early withdrawal.** Before giving a signal, use Your Move to reach Receiving or the Loading dock. Choose Leave crew behind, then Stay. Check the encounter remains active. Confirm early departure on the second attempt. Refresh the report before reporting the withdrawal. Expect one settlement and no payment after another refresh.
5. **Report any variation.** Include before, after and refreshed state, Journal text, failed request names and status codes, and a screenshot if pins overlap or scenery is missing. A blocked route is a valid observation. If the character falls before a checkpoint, mark that check pending and use a fresh campaign. No forced failures or direct writes are needed on the hosted game.

## Published results

[PR #469](https://github.com/LeviJohnsonNC/nightcitytales/pull/469) passed all four gameplay scenarios across six disposable campaigns in signed-in desktop Chrome. The tester used normal dice, zero Luck and the listed 1,000 eb fee. All four venues rendered their floors and scenery.

- **Nightclub.** The two previews made no saves. One Stage door signal returned 200 and did not repeat on refresh. Val escaped in round 1, Ren in round 3. Kit waited for a clear route in round 3 and escaped in round 6. After the player left by Front door, the refreshed report showed 3/3 safe and no active encounter. One settlement paid 1,000 eb with five shots exchanged.
- **Garage.** Split routes required reaching the Shop bench. The player moved six squares and then four. Both Moves and the signal returned 200. The signal spent the Action, handed over the turn and sent crew to different pickups.
- **Street.** Two runs went from a typed East order to a West redirect. Each had exactly those two receipts after refresh. The first preserved the traveling crew's positions. In the second, Val stayed safe at (25,19) while the others changed course.
- **Warehouse.** The player chose Receiving (5.5 squares) over Loading dock (six now, eight later). Stay made no save. Confirming early departure without a signal left all three behind. The refreshed report showed 0/3 safe and settlement paid zero.

Chrome's debugger captured requests across refreshes. Inspection briefly timed out, including during the first Street East response. The saved events were checked independently and both responses in the second Street run returned 200. No failed saves were observed. The Preserve log checkbox was unconfirmed.

## Board readability recheck

The hosted run found overlapping Shop bench and Loading dock text, movement cards obscuring or obscured by other information, and rescued people labeled “Withdrew” in initiative. After publishing the UI follow-up, use the [launcher](#hosted-playtest) at 1382 × 721 with Tactical readout open. These checks need no new migration.

1. **Garage.** Choose Split routes and preview Shop bench from more than one Move away. Check for one bench pin, a dashed continuation and a readable Stop this Move card. Expand Roll details if available. Both the message and card should remain readable.
2. **Warehouse.** Preview Receiving, then Loading dock. Check that the Dispatch desk and both pickups remain legible. Repeat the two previews at phone width. Previews alone should send no Move or signal request.
3. **Rescue.** Signal a reachable pickup. After someone escapes, compare the round in initiative and the crew list before and after refresh. Both should read “Safe · R…” for that person. A hostile who fled should still say “Withdrew”.

**Local evidence for [#470](https://github.com/LeviJohnsonNC/nightcitytales/pull/470).** Signed-in Chromium used disposable campaigns, local PostgREST and fixed dice. At 1382 × 721 and 390 × 844, measured previews stayed clear of pins, camera buttons and feedback, with no extra destination text or Move/signal saves. See [expanded garage feedback](last-call/garage-preview.jpg), [Receiving](last-call/receiving-preview.jpg), [Loading dock](last-call/loading-preview.jpg) and [phone](last-call/loading-phone.jpg). Ren and Kit both showed [Safe · R4 after refresh](last-call/crew-safe.jpg). The published UI needs the short recheck above.

## Where the detailed graphics appear

The [renderer selector](../src/features/play/courtyard/scenicPresentation.ts) recognizes composed scenes, the three Night Shift courtyard layouts and the geometry-matched North Heywood street proof. The [Job composer](../src/engine/adventureScene.ts) maps street, alley, club interior, warehouse and parking structure to compositions for new encounters. Explicit scene facts can select other recipes. Legacy versions of those five arenas, open ground and rooftop without a composed snapshot still use the diagram. Players can also select Diagram view and a failed scenic load can fall back to it.

All seven composed recipes use the shared material and shadow systems. Street and residential scenes can also use the storefront and architecture packs. Painted prop coverage varies considerably. Run `bun tools/scenes/art-coverage.ts` at the repository root to reproduce this inventory for seeds 4, 5 and 7 per recipe. It checks local material and replacement files and compares intact texture keys including rotation. A section is a saved 2 m piece of cover. The counts exclude people, floors, buildings, effects and lighting.

| Recipe       | Scenic samples | Painted replacements | Procedural kit | Other sprite sheets |
| ------------ | -------------: | -------------------: | -------------: | ------------------: |
| Nightclub    |            3/3 |                    0 |             58 |                   0 |
| Warehouse    |            3/3 |                    4 |             63 |                  10 |
| Garage       |            3/3 |                   24 |             21 |                   0 |
| Intersection |            3/3 |                   51 |              0 |                  12 |
| Alley        |            3/3 |                    3 |              0 |                  30 |
| Office       |            3/3 |                    6 |             48 |                   0 |
| Residential  |            3/3 |                   39 |              0 |                   0 |

The [combat scenery review](combat-scenery/README.md) compares all seven venues before and after the lighting and camera changes. Turntables, speaker grilles, shelf braces and task screens are now drawn onto the procedural kit. They use the same art keys, so the counts above still describe asset selection. Office seating and more varied shelf stock remain candidates for painted replacements.

## Local verification

[PR #469](https://github.com/LeviJohnsonNC/nightcitytales/pull/469) · implementation `726ed5c3`. The nightclub, garage and first warehouse run were checked during development. Street redirection and the second warehouse run used the final code. Runs used signed-in Chromium, disposable local PostgreSQL and PostgREST, local session fixtures, scripted opening Life narration and fixed dice. They used the actual launcher, offer acceptance, board, Journal writes, versioned saves and settlement. The ordinary wire was tested separately through the in-memory Life turn.

| Scenario                                                   | Evidence                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Nightclub](last-call/undertow.jpg)                        | The first signal committed. The browser received an injected 502 and repeated the identical payload. One receipt survived refresh. Val left in round 1, Ren in 3 and Kit in 5 via Stage door. The player left through Front door in round 6. The refreshed report listed all three. One settlement took cash from 500 to 1,500 eb. A [phone run](last-call/undertow-phone.jpg) also retained its signal. |
| [Warehouse](last-call/pier-nine.jpg)                       | At 390 px, previewed a Move to Receiving, canceled an early departure, then confirmed it. Refreshed the report and settled once. Cash stayed at 500 eb. A second run spent Move and Action at Receiving. Free departure remained available after refresh. Ended the turn and withdrew in round 2 with no payment.                                                                                        |
| [Garage](last-call/redline-motors.jpg)                     | Remote split was disabled. Reached the Shop bench over two Moves. Sending the signal after moving advanced the turn. Refresh kept the signal and positions. A later preview routed Kit to Reception and Ren and Val to Vehicle bay.                                                                                                                                                                      |
| [Street](last-call/midnight-market.jpg)                    | With Split routes previewed, typed “Send the crew to East pickup.” The panel closed on success. Changed to West pickup on round 2. Two successful calls, two receipts and the correct active signal after refresh.                                                                                                                                                                                       |
| [SQL regression](../supabase/replay/crew-signals.test.sql) | Verified grants and owner scope, out-of-reach relay, rollback on receipt rejection, exact and delayed retries, competing version, changed payload, spent Action, duplicate signal, redirection and refusal of office commands. Fresh PostgreSQL 16 replay applied all 34 migrations after baseline. Office interactions, combat resolution and generated adventure SQL passed.                           |

![The refreshed report lists all three arrivals and the player's own exit](last-call/rescue-report.jpg)
