# Your Choices Matter

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

After [the #480 playtest](combat-trust.md#published-results), three problems had a common cost. Players had to check whether the game had understood their choices. This release follows a decision from the first preview through the saved outcome and the IP assessment.

## What to look for

- **Redline Motors.** If two blocked routes end on the same amber dot, the dot is a single control. Click, tap or focus it and press Enter to preview the reachable square. A second deliberate confirmation moves there. Escape cancels. Choosing the stop releases an earlier target lock, including when a figure stands in front of it. Pan still pans.
- **Dispatch.** Describing an empty folder “as if it contains the original” keeps the bluff and named door. A condition such as “if Luz agrees” stays open. The dispatcher cannot stall security for the player. A copy cannot replace the signed original. A projection can lead to a folder bluff, with the player choosing a door. The actual room may rule out the bluff. The player still has to select a different tactic and confirm before anything is spent.
- **Last Call.** The fee is one agreed total. Open the safe count to reread replies, including after Skip or refresh. Only confirmed pickups appear, with the worker, round and exit. The street button points to Tally IP while that step is outstanding.

## Who did what

New attack and cover receipts record whether the actor was the player. Older rows use the recorded name when available. Ambiguous self-targets or unreadable rows cannot establish a personal total. Scene noise still counts attacks at people across the whole fight. A miss at cover belongs in the actor’s activity, separately from that noise.

Settlement already reads the full current job. It stores a short account on the existing receipt, including the workers’ actual pickups and the player’s separate departure, or the verified Dispatch outcome. The judge receives tagged rolls and this account even if the opening turns have fallen outside the 120-event prompt. The GM still chooses printed tiers and the engine still awards points. For fights the saved facts supply the explanation, even when the provider would credit the wrong actor. Existing payments and awards are untouched. No migration.

## Verification

Implementation through `8ba47741`. [PR #481](https://github.com/LeviJohnsonNC/nightcitytales/pull/481).

- Thirty first attempts from the tester’s desktop sample pass locally. The 20 supported examples match the intended step and door. The 10 others offer a specific choice or clarification. Eleven further tests cover comparisons, conditions, mixed instructions and alternatives. These examples were used during development. They do not measure performance on unfamiliar players.
- Typecheck, production build and all 5,387 tests in 412 files passed. Code lint returned ten Fast Refresh warnings and no errors. Across the three browser specs, 27 cases passed together. One desktop assertion incorrectly expected a legal bluff from a blind spot. The corrected check passed on desktop and emulated touch, covering all 28 cases across runs.
- All 17 provider evaluation prompts reach the model fallback in a local routing check. The live suite stopped before any requests because this workspace lacks a provider key.
- The garage fixture reproduced the overlap before the fix. The [browser regression](../e2e/combat-presentation.spec.ts) clicks the projected center with both routes ending at the same square. It covers intentional target selection, cancellation, zoom, keyboard confirmation and a single Move to (17,21). The office preview checks a blind spot at the desk. The correct Staff bluff is understood but unavailable. The player can explicitly choose the intercom and later change their mind.
- Two disposable Pier Nine campaigns ran in desktop Chromium against local Postgres and PostgREST. Test authentication and scripted narration were local. Opponents were marked withdrawn in the disposable database to reach the clear-field branch. The crew then reached their pickup through normal End turn controls. This does not establish the frequency of a natural Walk out.
- Ren, Val and Kit reached Loading dock on rounds 4, 5 and 6. The player walked out via Receiving. After refresh the ledger showed one ending, one payment (500 to 1,500 eb) and one 40 IP award. A deliberately incorrect stub credited the player with shooting. The saved assessment recorded no player attacks and three attempts by others, including one against cover. The [IP regression](../src/features/campaign/__tests__/ipAward.test.ts) also checks mixed activity, misses and a truncated log.
- In a separate run the local proxy test replaced the successful response for the signal and then the successful closing response with HTTP 502. The client resent each identical payload. Both retries returned 200. Reload showed one `crew_directed`, one `encounter_ended`, no active encounter and the rescue report.

## Timing

The route used to load a second copy of the entire campaign. The route now reads the screen, flag names and active encounter ID together. Combat reads the encounter and combatants in one database snapshot. Independent reads run concurrently. The recent log and all-time reputation history remain distinct. Where the turn might end, the engine still checks fresh ammunition and vitals before handing over.

Local End turn samples fell from 34 REST GETs to 23, with no identical request URLs in the latter. This compares adjacent turns in the same disposable campaign. Request counts alone do not establish a hosted latency improvement.

A third disposable campaign on the final implementation confirmed 23 distinct GETs for the signal and 23 on the following End turn. The local proxy took 39 ms and 34 ms respectively to receive the first PostgREST response headers for the writes. Those intervals include local transport and exclude browser work. Input to ready was 2.33 s and 5.10 s in this single development run. The signal presented at 780 ms, with refresh ending at 2,149 ms. The board stayed locked until ready. These are diagnostic samples, not hosted medians.

Median isolated Quick presentation, three runs per cell in desktop Chromium at 1382 × 721 with software WebGL. Two long movements and two attacks form the routine sample. Three approaches and three named replies form the rescue. The test starts at frame publication and excludes saves, queries and input automation.

| View    | Routine | Three arrivals |
| ------- | ------: | -------------: |
| Scenic  |  2.73 s |         5.89 s |
| Diagram |  2.41 s |         5.27 s |

The [timing marks](combat-trust.md#measuring-a-turn) now include `nct-combat-presentation-complete` even on Instant. The `presentation` measure runs from the first published save. The `refresh` measure spans the awaited query invalidations. They can overlap. Instant presented the saved fixture in 46 ms on desktop and 101 ms on emulated touch in one run each. Use `total` for input to control return. Server timing requires separate evidence from the backend. HTTP response time includes transit.

## After publishing

1. Use fresh disposable campaigns and normal dice. Keep the network log through reload. At Redline Motors try the amber stop, cancel, then confirm once. Check both views, zoom and touch. An ordinary guarded exit remains blocked until clear.
2. Try the Staff comparison, its Reception counterpart and a genuine condition in Dispatch. Test a duplicate, a request for the dispatcher to distract security, and a projected decoy. Verify no save, Luck, die, Action or change of witness on preview. Check the explicit alternative before confirming it.
3. At Pier Nine send the crew to Loading dock, reread their replies and leave via Receiving without attacking if possible. Confirm one fee, a truthful IP account, and a single return to Life. Record an unstaged Walk out only if it occurs.
4. Compare Quick routine and busy medians with the published goals of under 3 and 6 seconds. Include Instant, Skip, manual framing, both phone orientations and first-person readability. Never inject failures into a shared deployment.
5. Run three unfamiliar players with only “Get the signed original out.” Record the first wording and intended outcome before showing tactics. Keep exact, useful and unintended results separate. For 20 supported and 10 other ideas, require at least 17 exact, 8 helpful, 27 combined and zero unintended executions. Track action, actor and exit independently, including substitutions. Aim for at least half of all independent ideas exact and an average experience rating of at least 8.5 out of 10. Run `REPEAT=3 bun run eval evals/dispatch.eval.ts` with a configured provider. The local environment has no provider key.

## Published results

The #481 desktop tester rated combat 8/10 across six disposable campaigns. All five settlements and IP awards persisted. Both natural Walk outs closed once. Pier Nine credited zero personal attempts and six by others. In Dispatch, the handoff went unseen and Luz escaped despite a failed empty-folder bluff. Quick medians were 0.90 s routine and 3.85 s busy. Instant presentation took 5–223 ms. All six audited checks were correct.

All 30 known examples passed. Of twelve new agent ideas, four were exact and seven exact or useful. An 11 m Move committed unintentionally after Escape with focus on Tactical readout and a switch to Diagram. Landscape showed the radio over Tally IP and old reactions crowding previews. The tester did not reach the exact shared-marker geometry. Physical phones, unfamiliar humans and the live evaluation remain separate evidence. [Play Your Way](play-your-way.md) addresses these findings before Tactical Freedom.
