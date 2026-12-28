# Last Call — The opposition fights back

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

At Midnight Market, the lookout called East in round 3. The enforcer held it in round 4. All three routes turned red. We changed the private call to West. Val beat the other two there by a round.

![The enforcer has reached East pickup. Ren, Kit and Val need a new plan.](last-call/east-held.jpg)

## What the opposition knows

- A **Night lookout** needs to see two consecutive steps of a real run. A wall or intact blocking cover breaks the sighting. The eye on a route previews that risk. An open stop and a visible run are different things.
- The lookout guesses a pickup from the direction of travel. They spend their turn calling it in. They cannot see a preview or read the private crew signal. Corners can fool them. There is one intercept per fight.
- The **Street enforcer** gives you a chance to act after the warning. The radio names the pickup. Check initiative to see who can get there first. A forecast describes the current route and can change as people move.
- The enforcer can use Run to move twice, giving up an attack. They must physically reach the pickup to hold it. A hold stops the crew there. A split signal adapts to the remaining open pickup. If any remaining worker has no alternate path, the enforcer abandons the hold on their next guard turn. Ordinary occupied squares still count. Check whether you're standing in a doorway.
- Both opponents still have morale. If the enforcer withdraws the hold ends immediately. The workers stay neutral. No countdown or automatic casualty. The fee, early departure and arrival rules follow the [original rescue](last-call.md).

The garage tells a different story. The lookout guessed Vehicle bay while our crew headed for Reception. Sticking with our first call worked.

![Garage warning and the real route at 844 × 390](last-call/garage-warning-landscape.jpg)

[See the same warning at 390 × 844](last-call/garage-warning-phone.jpg).

## An idea that changes a turn

> I'll splice the pickup chime for Loading dock into the Dispatch desk to fool the lookout.

Type an idea in **Try something** or use **False lead**. Both open a free, editable preview. Check the proposed method and pickup. An incomplete suggestion can ask you to choose. The local parser recognizes announcements and sound tricks in these venues. It does not adjudicate arbitrary plans. An ordinary instruction to send the crew still uses their private radio.

| Venue           | Reach         | Public channel      | Sound trick                             |
| --------------- | ------------- | ------------------- | --------------------------------------- |
| The Undertow    | DJ booth      | Club PA             | Loop the stage call                     |
| Pier Nine       | Dispatch desk | Yard intercom       | Patch in the dispatch chime             |
| Redline Motors  | Shop bench    | Service PA          | Replay the service bell and pickup tone |
| Midnight Market | Vendor relay  | Market loudspeakers | Loop the van's arrival signal           |

![Choosing a method, false pickup and Luck in a free preview](last-call/false-lead.jpg)

**Broadcast** costs one Action at the relay while the enforcer is active and someone still needs saving. Use Acting to sell a story or Basic Tech to play a convincing sound. You can commit Luck before rolling. Either outcome uses the one attempt.

On success the enforcer drops any intercept and spends the next turn investigating the false pickup, with no attack or hold. They can still break morale. On failure the enforcer keeps their existing plan. A bluff never moves a worker. Give the real signal separately. You can bluff before anyone runs.

![The enforcer believes Loading dock. The radio is still awaiting the crew signal.](last-call/diverted.jpg)

The [sighting rule and mentality choice](../src/data/rules/evacuation-opposition.json), pickup hold and DV13 ruling are specific to this Job. The normal engine supplies movement, visibility, initiative, checks, Luck, wound effects and morale. The report reads the saved radio outcome and each person's actual exit. Existing saves without those details remain readable.

![The field report after the crew escaped through West pickup](last-call/west-report.jpg)

## Release order

1. Review and merge [#475](https://github.com/LeviJohnsonNC/nightcitytales/pull/475). The earlier [crew signal migration](../supabase/migrations/20261212010000_crew_signals.sql) is already live.
2. **Before publishing the client**, apply [20261212020000_evacuation_decoy.sql](../supabase/migrations/20261212020000_evacuation_decoy.sql) to the hosted database. It replaces `public.record_scene_interaction(jsonb)` in place and retains invoker security and authenticated execution. Verify and record it in [APPLIED.md](../supabase/migrations/APPLIED.md). No client type change.
3. Publish, then run the hosted checks below. The local replay and screenshots do not establish hosted status.

The scene transaction commits the original roll, Luck, attempt, Action, any replacement order, version and one skill check receipt together. Same command and payload recover the receipt. Stale competitors and changed payloads are refused. NPC movement and sightings use versioned turn saves. The existing resolution and settlement transactions close the rescue.

## Hosted playtest

Use signed-in Chrome at https://nightcitytales.lovable.app/combat?playtest=last-call after publication. Use only fresh disposable campaigns. Choose the venue, click **Create test campaign**, take the Job at its listed fee without negotiation and enter. Start each run with Network open and Preserve log on. Use normal controls and dice, no direct writes, request replays or forced errors. Use zero Luck unless specified. Keep tokens and request headers private.

**First impression.** Before reading the expected outcome, play one turn at Midnight Market. Describe what the lookout can see, which pickup looks safest and why. Note anything you had to hunt for. Save a screenshot.

1. **Midnight Market, react to the lookout.** Compare both pickup previews. No save should fire. Call East once and note the round, Action, Move, crew and signal. End turns until a warning appears or everyone escapes. At a warning, record the named pickup and next actors. Refresh before responding. The warning, actor, real signal and positions should survive. There should be a player decision before the enforcer can hold that exit. Let the pursuit develop. If the correct pickup is held, check for blocked paths, preview the other pickup and redirect once when reachable. Refresh. Check the new signal, one receipt per actual order and anyone already safe. A wrong guess, loss of sight or withdrawal can be legitimate. Record what happened. If necessary try one fresh run to see a hold.
2. **Finish a rescue.** Get out of the crew’s path. After 3/3 safe, refresh and check names, destinations and rounds. Go to either pickup, leave once, refresh the field report and compare its radio story against the run. Report once. After refresh expect one closing `record_combat_resolution`, one `settle_job`, no active fight and exactly the promised fee added once. If this run ends early, finish a later one.
3. **Pier Nine, trick the enforcer.** Before a signal, open False lead. Away from the relay it should explain the distance requirement and prevent a roll. Use Your Move to reach Dispatch desk. Start a fresh turn there so Move and Action are ready. In Try something submit the chime idea above. Check Basic Tech and Loading dock, switch methods and cancel. No spend or receipt. Reopen, select Basic Tech and Loading dock, add 4 Luck if available, record the odds, then Broadcast once. Expect one successful `record_scene_interaction`, one skill check with the actual die, Luck deducted once, Action spent, Move ready and no crew order. Refresh before ending the turn. No repeat request or second attempt. On success look for the diversion, then an investigation on the enforcer’s turn with no attack or hold from them. Send the crew to Receiving on a later Action.
4. **The Undertow, try your own words.** Reach the DJ booth. On a fresh turn, use Try something to convince the lookout that the owner wants everyone at the front entrance. Give it your own wording and include the microphone. Check what the game understood before confirming. Try a vague version and check that clarification costs nothing. For the actual roll choose Front door and Acting with zero Luck. On failure check that the existing signal and opposition plan stand, the Action and attempt are spent and the single original die survives refresh. On success check the diversion. If both rolls went the same way, allow up to two fresh attempts for the missing outcome. Mark an outcome pending if it never occurs.
5. **Redline Motors, phone and presentation.** Compare Scenic and Diagram. Identify the lookout, enforcer, Ren, Kit and Val on the board and in initiative. Call Reception and watch for a warning. At 390 × 844 and 844 × 390, check that the board remains usable, the warned pickup matches the radio and the real signal stays distinct. Preview a Move, switch views and cancel without moving. Check the Shop bench and False lead preview. Note clipped controls, obscured warnings, unreadable figures or slow scenery. State whether the device was physical or emulated.

Return PASS, FAIL or PENDING per check, campaign links, exact typed ideas and interpretation, before/after/refreshed values, Journal lines, request names and status codes, screenshots and any console errors. Also say which decision changed your plan, which idea the game missed and whether you'd play another rescue. Mark natural variation separately from save errors.

## Local evidence

Implementation `3d2066ad`, database `8e30530f`. Desktop Chromium with software rendering and reduced motion, disposable PostgreSQL 16 and PostgREST, a test session and scripted Life narration. Normal combat controls and dice. The first runs and the first three desktop captures began on the earlier gameplay revision before the final forecast and report copy. Settlement, the failed-roll reload and the garage phone checks used the final implementation.

| Run             | Observed                                                                                                                                                                                                                                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Undertow    | Off-station refusal. Typed DJ announcement selected Acting and Front door. One Luck moved the chance from 30% to 40%. A natural 3 failed. Reload retained one receipt, 4 Luck, spent Action and the failed attempt.                                                                                         |
| Pier Nine       | A natural 4 with 4 Luck made 16 vs DV13. The browser lost the first successful response deliberately. Two identical submissions produced one receipt and one spend, 5 to 1 Luck. The enforcer investigated Loading dock. All three reached Receiving. Refreshed report and one settlement, 500 to 1,500 eb. |
| Midnight Market | Warning in round 3, East held in round 4, redirected West. Val safe in round 5, Kit and Ren in round 6, all safe at the round 7 reload. One closing save and one settlement, 500 to 1,500 eb.                                                                                                               |
| Redline Motors  | Reception live, Vehicle bay warned in round 2 and held in round 4. The opponents withdrew. All three safe by round 8 after refresh. An earlier run timed out waiting for the controls during development updates. The fresh run completed.                                                                  |

Typecheck, 5,070 tests across 402 files, lint with ten existing warnings, production build, six desktop and emulated phone Playwright checks and clean replay of the baseline plus 35 migrations passed. Replay covered the existing scene, signal and combat check paths, rejection, stale versions, changed payloads and lost responses. All 16 CI checks passed on the implementation revision.

### Did the decision matter?

The first passive prototype let all 128 crews escape. After giving the enforcer Run and the driven morale profile, we compared three policies on the same 32 seeds per venue.

| Policy                                                             | Lookout warned | Pickup held | Worker stopped | All three safe |
| ------------------------------------------------------------------ | -------------: | ----------: | -------------: | -------------: |
| Send the default signal and wait                                   |            108 |          55 |             40 |        105/128 |
| Redirect if the held pickup matches and everyone has another route |            108 |          55 |             37 |        126/128 |
| Prefer a fully screened first move when available                  |            100 |          53 |             38 |        105/128 |

All 28 actual redirects got the crew out. The lookout guessed right in 90 of 108 warnings on the default route. Screening sometimes avoided a report at Pier Nine, with no overall improvement in rescues. Two runs in the redirect policy still had people on the board at the cutoff. Watch for long waits and blocked doorways in human play.

Reproduce with `LAST_CALL_SWEEP=1 node_modules/.bin/vitest run src/features/play/__tests__/evacuationOpposition.test.ts --silent=false --reporter=verbose`. Each simulation runs ordinary NPC turns for up to 15 handovers. The player stands still, signals are assigned at turn boundaries, and saves and playback are mocked. These counts measure crew arrivals within that window. They cannot tell us how much fun a human had or predict full Job win rates.

## Published results

After #475 and the deployed migration, the tester reported gameplay and persistence passed in signed-in Chrome on macOS. At Midnight Market the warning came in round 3. East was held in round 4 and the player redirected West. Val left in round 5, Kit and Ren in round 6. The report remembered the switch and the 1,000 eb fee paid once. Pier Nine's Basic Tech diversion cost 4 Luck and the enforcer spent a turn investigating. A failed Acting roll at The Undertow left the real Stage door order in place. All seven committed scene interactions returned HTTP 200. Previews and refreshes made no duplicate saves.

The tester wanted to try bluffing earlier to keep the original route open. The private order and public deception were the strongest distinction. The eye markers helped explain who could be seen.

Deferred at the owner's request. The expanded Crew in 844 × 390 clips status lines and loses the live order while previewing. A vague microphone request received a misleading clarification. Aftermath described a flat payment as per head. The portrait controls passed. A physical phone and a real redirect after someone was already safe remain unverified.
