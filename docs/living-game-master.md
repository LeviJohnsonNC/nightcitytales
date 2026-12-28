# The Living Game Master

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

> I tell Ganger 2 I just saw another payment go through and ask him how much of it his partner told him about.

In the [#489 test](think-like-a-gm-ii.md#published-results) the game split that
sentence in half. When the player corrected it, the game offered to preview
“No”. In this build, Ganger 2 can spend a turn demanding answers. Ganger 1
can still catch Luz with the original. If the story falls apart, only the
guard who heard it stops believing your other personal stories.

[Corrected pitch](evidence/living-game-master/listener.png) ·
[Find a spot](evidence/living-game-master/position.png) ·
[Portrait](evidence/living-game-master/portrait.png) ·
[Landscape](evidence/living-game-master/landscape.png)

## Release order

Applied unchanged on 2026-12-14 at 19:12 UTC from merged #490 (`e8db3c51`),
as Drizzle `0036_living_game_master`. The live function body matches the source
exactly (MD5 `66e5098b1bf78df75eb38962f28a9781`); the deployed SQL copy is
byte-identical. All five endpoint checks and both tactic-marker checks pass
through an equivalent read-only SELECT, not the verification file's DO wrapper.
342 focused tests pass. Fresh-database replay was not rerun in this deployment
session. See [published results](#published-results) for the later hosted run.
The edit-protected APPLIED.md remains unchanged; AI_HANDOFF.md records deployment.

1. Apply [20261214030000_living_game_master.sql](../supabase/migrations/20261214030000_living_game_master.sql)
   after the deployed office plays migration (Drizzle 0035). Apply it once
   to the project serving the published game. This replaces the body of
   `record_scene_interaction(payload jsonb)` in place. The endpoint name
   and generated types do not change. A working older endpoint can still reject new plays.
2. Run [verify-combat-deployment.sql](../supabase/replay/verify-combat-deployment.sql)
   on that same project. Check both grants and the markers for the new body.
   Record verified deployment in [APPLIED.md](../supabase/migrations/APPLIED.md).
3. Publish the client and server functions together. Check one signed-in
   confirmation, HTTP 200, one skill check and a refresh before widening
   the hosted test. A successful local replay cannot verify hosted deployment.

## How the office plays

Use **Try something** with **Skip The Switch** off. You can reply in your
own words even when a preview looks complete. A listener or destination
alone can correct the current draft. **Refine idea** replaces the wording.
Review any pending reply before rolling. Only the roll button spends the
Action. Earlier wording and pinned plans are local to the board. A refresh
may clear the draft. Committed choices must survive.

| You want to…                 | Check            | A win                                                                                                                                            | A loss                                                             |
| ---------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Give the dispatcher an alibi | Acting DV13      | Listeners turn their attention to you. They can still attack but miss an exchange through the next round.                                        | Those listeners catch your lie.                                    |
| Divide the crew              | Persuasion DV13  | One listener stays put to question their partner on their activation. Both can still witness an exchange.                                        | That listener catches your lie.                                    |
| Plant a false lead           | Acting DV13      | One listener pursues the chosen exit instead of attacking. Other guards keep their plans.                                                        | That listener catches your lie.                                    |
| Sign for it                  | Bureaucracy DV13 | You get the original publicly. The crew checks the register for one activation, then covers the exits. The dispatcher keeps the normal deadline. | The original stays on the desk. Ordinary pickup is still possible. |

These are [office house rules](../src/data/rules/dispatch.json). Beat the
DV. Each tactic gets one attempt. The first three work within 12 m or from
the transfer desk. A guard who caught a lie rejects the other personal
stories too. A witnessed handoff takes priority over a later diversion.
Public custody tells the entire crew. Neither custody nor a good cover
story promises safe passage. Leaving the office, Job delivery and settlement
still require their normal decisions.

**Pin plan** can offer **Find a spot** when a legal speaking square improves
the audience. The engine checks reachable tiles, the selected listener,
distance, visibility and guard memory. It prefers more eligible listeners,
then lower movement cost, then less exposure. Previewing twice must leave
you where you stand. Confirm movement separately. The next step checks the
current room again, including any consequences of crossing a watch.

A probe about who reacts can lead to **Read the room**. Success distinguishes
who could see a handoff from who actually saw one. It cannot reveal a
secret order. A cabinet cannot be moved. The game can offer to preview
closing the real security door or arming its chime. The door blocks both
sides. The chime leaves the route open. Neither barricades Reception.

## Boundaries

- Purpose and the plan reader
  keep a pretext and its purpose together. The optional classifier
  may suggest a purpose for review using the current wording, witness name
  and limited prior player wording. It has no dice, campaign ledger, map
  or authority to choose the new plays. The review
  preserves compatible limits. An unavailable provider still leaves local
  interpretations and questions.
- [Eligibility](../src/engine/dispatch.ts), [actual guard turns](../src/engine/dispatchTurns.ts)
  and [playback](../src/features/play/dispatchCues.ts) read saved attempts.
  The transaction binds a named check to the encounter version, active cast,
  original, Luck and one receipt. Visibility, geometry and dice remain engine
  responsibilities. A guard only gets credit for reacting if it happened.
- This is one playable room in Quiet Inquiry. It adds no universal physics,
  generated maps or automatic combat from Life. Other Jobs retain their
  existing controls and rules.

## Hosted playtest

**Send the [independent brief](living-game-master-blind.md) alone first.**
Keep those results separate from this known regression deck. Continue in
the same disposable account after recording the blind sample. Allow eight
fresh starts total including that office. Use normal controls, Quick,
natural dice and zero Luck unless recording a deliberate spend. Preserve
Network logs where available. Never edit hosted state or resend a request.
If a save fails, capture the error and visible checkpoint, refresh once and
pause that path. Redact credentials from evidence.

1. **Correct the GM.** In [Quiet Inquiry](https://nightcitytales.lovable.app/combat?playtest=inquiry)
   use the payment sentence at the top. Expect Divide the crew addressed
   to Ganger 2. Reply “No, I’m trying to make Ganger 2 think Ganger 1 is
   keeping his share of the money.” Confirm the listener and the other
   guard's freedom to act. Replace it with an alibi for Luz. Say “Only
   Ganger 2”, then “I tell him the buyer just left via Reception so he can
   chase them.” Change to “Staff entrance instead”. Check the listener,
   exit and stakes after every change. Roll must be unavailable while an
   edit is pending. Cancel. Verify zero writes and no changes to any budget.
2. **Make a plan.** Try “I give Luz an alibi with Guard 2, then I ask Luz to
   take the signed order out through the staff entrance, then I wave the empty
   folder toward Reception.” Verify the three steps. Change just the first
   listener. Try **First step only** and confirm a later edit doesn't bring
   back the other two steps. A conditional pitch, two incompatible carriers,
   a cancelled proposal and an attack added to a story must never trigger
   an order. Distinguish an exit in a story from an actual Move.
3. **Position and commit.** If the listener is out of earshot, pin the
   proposal and try Find a spot when available. Preview twice. Record
   distance, remaining Move and predicted listener. Confirm movement, reopen
   **Next step**, and check the actual audience. If no square improves the
   pitch, move toward the transfer desk. Confirm an eligible play once.
   Check `POST record_scene_interaction`, HTTP 200 and exactly one new
   `skill_check` with the expected action, die, modifiers, DV, observers,
   exit if applicable and one Action spent. Refresh before another decision.
   Verify the same roll and state. Account separately for automatic handover
   if the move budget was exhausted. No new interaction POST on refresh.
4. **Read the consequences.** Cover all four rows of the table across
   available fights. Compare names, speech, destination and action use
   with actual guard activations. A failed personal story should rule out
   the other two stories for that listener alone. A win against one guard
   must leave the other free. Check that a guard who sees Luz take the
   original ignores later bait, and a guard who missed it can still be
   fooled. A proposal never proves an NPC reached a destination. Check
   successful and failed public signature if natural dice allow. Confirm
   who carries the file after refresh and whether a second transfer is blocked.
5. **Real room, real limits.** Mention a name and watch which guard looks
   at Luz. Inspect Read the room and the information it actually reveals
   on a win. Try to wedge a cabinet in the security doorway. Preview closing
   the actual door without spending an Action. Check the alternative chime
   on the Staff side. Carry forward [#489's open checks](think-like-a-gm-ii.md#published-results),
   especially an actual hostile threshold crossing and ordinary Action after
   the one-use stop. Try a non-Fixer for comparison if starts remain.
6. **Finish.** Complete a Job, compare actual responses with the debrief,
   deliver once, tally IP and return to Life. Verify one payment, one
   settlement and no active fight after refresh. Use one remaining start
   for [Last Call](https://nightcitytales.lovable.app/combat?playtest=last-call).
   Check protecting a named worker from a named rival, the radio, rescue
   count, Journal and settlement. No office play should appear there.
7. **Presentation.** Compare desktop, 390 × 844 and 844 × 390 at the
   same preview. Check the keyboard, scroll, named audience, likelihood,
   consequences, Luck and confirmation. Check both Scenic and Diagram.
   Separate emulation from physical devices. Restore Quick and clear
   emulation. Report natural branches as passed, failed or pending.
   Include one moment you felt clever and one where the game misunderstood.

## Local evidence

The known six ideas and ten follow-ups now reach relevant purposes in the
local reader. Five first ideas led to previews through **Try something**.
The cabinet led to a choice of real door options. Read the room is a
limited alternative to working out a secret motive. These are disclosed
regressions, so no new creativity score follows from them.

In Chromium, a local disposable Fixer at a staged Quiet Inquiry climax used
the normal controls against PostgREST and PostgreSQL 16. The local session
used a test identity. The six proposals and one correction left version,
round and receipt count unchanged. Find a spot previewed a 5.5-square walk
to reach Ganger 2, then a separate movement confirmation spent 11 m.

| Play                           | Check                     | Observed after refresh                                                                                |
| ------------------------------ | ------------------------- | ----------------------------------------------------------------------------------------------------- |
| Give an alibi                  | 22 vs 13                  | Ganger 2 heard it. A lost success response and identical retry left one receipt and the original die. |
| Divide the crew                | 23 vs 13                  | The correction kept Ganger 2 as listener. Only that guard recorded the challenge.                     |
| False lead                     | 20 vs 13                  | Ganger 2 took the Reception lead. Ganger 1 recorded no diversion.                                     |
| Sign for it                    | 12 vs 13                  | Signature refused. The file stayed at the desk.                                                       |
| Sign for it in another fixture | 18 vs 13 including 6 Luck | File with player, Luck 0, one receipt. Both guards checked the register on their turns.               |

Both signature examples rolled a natural 5. Separate plays used copies
of the same starting scene. No end-to-end Job or hosted payment claim.
A local request for the hosted music asset `neon-storm-front.mp3` returned 404. Music was outside this test. Desktop screenshots use live local
campaigns. Phone screenshots use the combat fixture and device emulation.

Clean replay passed the baseline plus 42 migrations, the deployment check,
25 SQL regression scripts and both generated interior suites. Substituting
the previous function inside a rolled-back test transaction correctly
failed the deployment check and named the missing file. The check passed
again on the new body.

The 26 classifier eval phrases reach the
provider path. `REPEAT=3 bun run eval evals/dispatch.eval.ts` stopped
before requests because OPENAI_API_KEY was unavailable locally. Rerun in
a configured environment. Mocked proposals and known prompts cannot
establish live model accuracy.

## Published results

The signed-in desktop agent settled eight Jobs, rescued all three workers
and committed 15 creative checks (10 successes, five failures). All four
new office tactics saved. The agent observed no save failures, duplicate
results, lost outcomes or unintended executions. Quick medians were 2.60 s
for routine turns and 3.98 s for busy turns.

Ganger 2 stopped buying the player's stories after catching a lie. Ganger 1
still believed Luz's alibi and missed the handoff. The agent successfully
corrected nine pitches in nine directed attempts. The first response was
much weaker. Of six blind ideas, none were exact and one got a useful
alternative. None of three later informed experiments were exact either.
These were agent observations. Independent players and physical devices
remain outstanding. Three attempts to divide the crew were resisted. No
qualifying hostile crossed the armed threshold.

[Understand What I Mean](understand-what-i-mean.md) takes up the first
response. Keep new blind ideas separate from the six regression examples.
