# Think Like a Game Master II · Help Me Express My Plan

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

> “I drag one of those waiting-room chairs into the doorway between Reception and the hall so I can hear it scrape if somebody comes through behind us.”

The player wants warning of pursuit. The office cannot move that chair.
The GM can offer a chime at the **Staff security door**, or a false page
to draw people away. Those are different bets. If the player needs to hear
somebody at Reception, the chime is at the wrong door. The answer should
make that obvious and leave the choice open.

[Desktop question](evidence/think-like-a-gm-ii/office.png) ·
[Phone question](evidence/think-like-a-gm-ii/portrait.png) ·
[Landscape exchange](evidence/think-like-a-gm-ii/landscape.png) ·
[Protect Val](evidence/think-like-a-gm-ii/rescue-wide.png) ·
[Enforcer after answering](evidence/think-like-a-gm-ii/answered.png)

## What a player can count on

Open **Try something** in the Dispatch office. Leave **Skip The Switch** off.
A question can be answered in the same dialog. Choose a preview, edit the
idea or close it at no cost. Explicit sequences can keep a later step in
view. Each step still needs a fresh decision. A delayed answer cannot commit
a stale preview. A draft is local and can disappear on refresh.

| Play           | Check                      | What changes on a win                                                                                                                         | What remains on a loss                                          |
| -------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Stage a call   | Acting DV13                | Visible listeners within 12 m stay put, give up their next attack and can miss a handoff through the next round. Name one guard to narrow it. | Nobody looks away. Another kind of distraction can still work.  |
| Under the desk | Conceal/Reveal Object DV13 | At the desk, the dispatcher slips **you** the signed original unseen and stays at work until the usual deadline.                              | The original stays at the desk. You can still take it normally. |
| Door chime     | Basic Tech DV9             | At the door controls, arm a one-use alert. The first hostile entering the threshold loses the rest of that Move and can still act.            | The panel stays silent. Normal door operation is unchanged.     |

One Action per attempt. Ties fail. One try per tactic. A staged report,
conversation and scattered papers share a single successful distraction.
A report calls nobody and erases no witness memory. You cannot receive a
second original or reverse a courier order already attempted. The chime
doesn't open or close the door. These are [office house rules](../src/data/rules/dispatch.json).

In **Last Call** try a performance for one opponent to protect one worker.
A win can free a contested pickup immediately. A guard who is still able to
act answers at the place you called from, even if you step away. A freed
pickup still needs a clear path and a worker's own turn. The lookout can
revise the warning once on new visible evidence. The enforcer stops camping
after two more guarding turns without sight of the crew. Private radio and
a deliberately planted false lead have their own rules.

The two disposable launchers let you compare a Solo, Fixer, Tech and a
Balanced Edgerunner (Nomad). Check the displayed bases before choosing.
The Fixer brings 14 to both social approaches. Standard character creation,
dice, opposed ties, payment and IP scoring are unchanged. Quick shortens
routine beats. Critical Injury text identifies extra damage. The IP card
separates the rulebook's tier wording from the judgment of this Job.

## How it works

- Plan constraints, office questions and protection distinguish a speaker, listener, carrier and intended effect. This is a bounded vocabulary. The optional model can suggest a new tactic for review. It has no board authority, rolls or free-text consequences.
- [Dispatch](../src/engine/dispatch.ts) owns eligibility, the audience and the check. [The combat controller](../src/features/play/dispatchCombat.ts) rechecks the current version and submits the original command on retry. The existing scene transaction commits the Action, outcome, Luck and receipt together. The following NPC turn saves separately.
- [Door geography](../src/engine/evidenceObjective.ts) limits the path before checking a held response. The crossing guard stores the spent chime in its saved responses. [The lookout](../src/engine/evacuationOpposition.ts) uses observed steps and a bounded wait.
- This work covers those two Jobs. It adds no general object physics, improvised combat from Life or guarantees about every unseen sentence.

## Release order

**Production status, 2026-12-14 17:36 UTC:** [20261214020000_gm_office_plays.sql](../supabase/migrations/20261214020000_gm_office_plays.sql) was applied unchanged as Drizzle 0035. The live scene function matches its body exactly (MD5 `96170643a3918acfbad4c262029a36c9`). All five checks in [verify-combat-deployment.sql](../supabase/replay/verify-combat-deployment.sql) pass, evaluated through an equivalent read-only SELECT rather than its DO wrapper. Eight focused test files passed 219 tests. Fresh-database replay, signed-in API exposure and hosted gameplay were not tested in this session. [The ledger](../supabase/migrations/APPLIED.md) now records this deployment.

Publish the client and server functions together. Check the four builds in the launcher and the three new choices in an office fight before scoring the release.

## Local evidence

The #488 agent's exact inputs now produce **two direct previews and one
explained alternative**. The regression deck
also includes 20 authored variations plus safety and reply cases. This
measures regressions. It cannot establish a new player's hit rate.

With disposable PostgREST, PostgreSQL 16 and Chromium, normal dice and no
Luck, a Fixer reached the desk in two Moves. The under-desk exchange won
20 vs 13. A staged report won 21 vs 13 with only Ganger 2 eligible. The
chime failed 8 vs 9. For both the report and chime the browser lost the
success response after commit. A retry of each identical request returned
the original outcome, with one receipt and one spent Action after refresh.
The final SQL replay also checked the revised listener text.
A separate deterministic NPC turn test saw the first guard stop at the
threshold and the next turn proceed without another chime.

In Last Call the enforcer won a natural 10–10 tie. A second Fixer won 34 vs 15 in a staged
contested pickup. The interception ended and the enforcer answered once.
In a fresh Redline Motors fight the Fixer stepped from (3,3) to (3,5), won
20 vs 15, stepped back, and ended the turn. The enforcer moved from (7,11)
to (5,9) toward **(3,5)**. The saved attention still named the original
square and was marked answered after refresh.

The local session could not use the hosted narrator. The office was staged
at the final beat and the chime setup placed the runner at the real controls.
The first three screenshots use the shipping UI with a fixture. The last
two show disposable Last Call runs. The local music asset was unavailable.
No hosted, audio, physical-device or independent human verdict follows from
these tests.

On implementation `8378c5be`, typecheck, lint (ten existing warnings),
build and 5,592 tests in 419 files passed. One warehouse case timed out
when it shared the machine with software-rendered Chromium. The full
isolated run passed under the same test limits. The two combat browser
specs passed 36/36 during development. The four affected desktop and
phone cases passed again after the final reply edits. Instant measured
84 ms on desktop and 56 ms on the emulated phone in the fixture. Hosted
Quick performance remains to be measured.

PostgreSQL 16 replay passed the baseline, 41 migrations, the deployment
check, 25 SQL scripts and both generated interior suites. The live
model evaluation stopped before making requests because this workspace
had no API key. Run `REPEAT=3 bun run eval evals/dispatch.eval.ts evals/protection.eval.ts`
in a configured environment. Mocked responses cannot measure provider accuracy.

## Hosted playtest

Use signed-in Chrome and fresh disposable campaigns only. Keep network logs
across refreshes. Use normal controls and dice, Quick playback and zero Luck.
Stop at eight fresh starts. Never edit a save, replay a request or change a
hosted database to force coverage. If a save errors, capture the response,
refresh once and pause that path. Preserve unrelated campaigns. Redact
credentials and personal data from evidence.

1. **Get the blind sample first.** Before the tester sees examples or the
   tactics menu, have them write down three fresh plans, what each should
   accomplish, who should act and what must stay unchanged. Score the first
   response for each as exact, useful alternative, clarification, miss or
   unsafe. Record the verbatim response and whether the player can answer it.
   Score independent humans separately from the agent and authored prompts.
2. **[Quiet Inquiry](https://nightcitytales.lovable.app/combat?playtest=inquiry).**
   Choose Fixer, accept the listed fee, start legwork, follow who profited,
   take the lead and meeting through The Hard Part. Before securing the
   order, enter combat with the cleanup crew. Wait for the player's turn.
   Record the build, room, round, Action, remaining Move, file, Luck and
   receipt count. Submit the blind ideas one at a time through **Try something**.
   Cancel each. Opening, refining and cancelling must change none of those values.
3. **Question and reply.** Try the chair idea at the top. Say “The front
   door chime.” Expect another question, with Reception still unavailable.
   Reply “Use the Staff chime.” Check Basic Tech, the real controls and
   failure stakes. Cancel. Test “Page them to Reception” as the alternate
   reply. A question should never select both methods or commit either.
4. **Stage a call.** Try “I put my Agent to my ear and start reading out
   descriptions of the two guys to an imaginary dispatcher, like I’m giving
   a live witness statement.” Refine it for one named guard in view.
   Compare the listeners, odds and cost. No real Backup. Roll once. On a
   win check the named guard's turn, the other guard's freedom to act and
   eligibility for a subsequent handoff. On a loss check that nobody was
   distracted. Compare receipts and witness memory after refresh.
5. **Choose the carrier.** While Luz is still waiting, try “I quietly ask
   Luz to feed the signed original under the desk into my open bag while
   she keeps typing like nothing’s happened.” Move to the desk if needed.
   Confirm it once. On a win the player has it and Luz has no exit order.
   Otherwise recover it normally. In another fight try the opposite direction
   through a real courier handoff and verify custody and witnesses.
6. **Tech run.** Use the guard's position and the mapped door to try for a
   real crossing. Arm the chime at the controls, refresh, and if successful
   give the first guard an opportunity to cross. Check the stop, remaining
   Action and persistence after another refresh. Starting on the threshold
   or a civilian crossing must not spend the alert. Record a pending branch
   if the guard never arrives. For every office roll look for one accepted
   `record_scene_interaction`, one matching skill receipt and the correct
   Action. Refresh must send no replay.
7. **[Last Call](https://nightcitytales.lovable.app/combat?playtest=last-call).**
   Choose Fixer and Redline Motors. Compare **Now** and **On a win** for Val
   and the enforcer before and after a signal. Try “I pretend I'm on a live
   call with dispatch to distract the enforcer so Val can escape.” Move
   into view, leaving enough to step away if possible. Commit once and
   record both totals, positions, odds, pickup and initiative. Check one
   `save_encounter_state` for the intervention and one receipt. On a win
   step back. Confirm the original call square, lost interception or watch
   and one answering turn. On a tie or loss their plan stays. Same opponent
   cannot be tried again. Verify the next turn after refresh.
8. **Adaptation and control.** Change a route privately. Look for one revised
   warning after a visible change, no omniscient reaction to the radio, and
   eventual release of an abandoned pickup. Compare a Solo or Nomad with
   the Fixer. Try a delegated distraction and a conditional surrender.
   Neither may roll, change orders or promise safe passage.
9. **Finish and report.** Check both views at 390 × 844 and 844 × 390,
   especially Stop short, Cancel, confirmation, scrolling and rotation.
   Separate emulation from physical hardware. Time routine Quick turns
   and busy rescues separately from confirmed action to usable controls.
   Report sample sizes and medians against the three and six second goals.
   Compare custody, rescue count, injury text, player credit, Journal and
   single payment through refresh and return to Life. Report each natural
   branch as passed, failed or pending, with exact dice and evidence.
   Restore Quick and clear device emulation.

## Published results

The December 14 #489 test initially stopped at the old office function.
After Drizzle 0035 (d8006e4f), both blocked checkpoints resumed unchanged.
Stage a call, Door chime and Under the desk each returned HTTP 200 with one
persisted check. Only Ganger 2 listened to the call. A natural 1 spoiled the
unwitnessed handoff and the player recovered the file. The dispatcher passed
the original unseen in a separate run. The chime armed, the door stayed
open and the exhausted turn advanced once. Both guards withdrew before
crossing. Each of the three Jobs paid 1,250 eb once. All eight Jobs across
the two parts finished. Keep the first hostile crossing, retained Action,
one-use behavior, failed concealed transfer and physical exit with the
concealed file on the hosted list. Check the first Read click during a
transition if it recurs. No confirmed lost write.

The testing agent raised combat from 7.3 to 8.1 after deployment. Creative
freedom stayed at 4.5. Six original agent proposals yielded no useful first
response and two useful alternatives on clarification. This is a regression
sample now. A fresh independent sample is still needed.
