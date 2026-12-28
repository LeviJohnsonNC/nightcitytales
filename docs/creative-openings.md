# Make Your Own Opening

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

The first unscripted plan in the [published office test](dispatch-switch.md#published-results) was a good one.

> I keep the guards busy asking for directions while Luz slips out the staff entrance with the signed original.

**Try something** now turns that sentence into two decisions. First, get the
guards talking. Then decide whether to trust Luz with the original, take it
yourself or use the quiet moment another way. The player can still change
their mind if the room changes.

![The original sentence, two steps, guards in reach and odds](creative-openings/plan.jpg)

[Phone portrait](creative-openings/phone.jpg) · [Phone landscape](creative-openings/landscape.jpg) · [Hosted playtest](#hosted-playtest)

## What the room remembers

The new **Openings** group lives in **The Switch** in Quiet Inquiry's Dispatch
office. All six methods also work in freeform plans. Use **Pin plan** before
moving to the desk, then **Next step** to reopen the preview. Try exchanging
conversation for scattering papers. Either can lead into the same handoff.
**First step only** drops later suggestions. **Clear plan** removes a pin.
Unconfirmed suggestions are local to the current screen and clear on refresh.

Each attempt costs one Action. A failure still costs that Action and the Luck
you dedicated. Each method gets one try. Checks use the normal RED die,
critical roll, wounds and Luck. The [office rulings](../src/data/rules/dispatch.json)
set the following difficulties and consequences.

| Method            | Check            | What changes on success                                                                                                                              |
| ----------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep them talking | Conversation DV9 | Guards who hear you hold position and give up their next attack. They miss a handoff through the following round.                                    |
| Scatter papers    | Athletics DV9    | At the desk, distract guards who can see you or the dispatcher there. Same timing as conversation.                                                   |
| Pose as inspector | Acting DV13      | The nearest guard who can see you agrees to withdraw on their next turn.                                                                             |
| Plant doubt       | Persuasion DV13  | The nearest guard in earshot makes a normal Morale check on their turn. They can hold and act.                                                       |
| Fake backup       | Acting DV13      | Claim help is coming through a named exit. Guards who believe you spend their turn investigating. No allies appear.                                  |
| Arrange a signal  | Persuasion DV9   | At the desk, Luz agrees to wait through round 9 even if you step away. Passing her the original is the signal. That still requires a separate check. |

Speak within 12 m along a clear sightline or reach everyone over the desk
intercom. Guards who saw the real exchange remember it. A warning about
their employer can still make them reconsider. A successful conversation
or paper spill uses the one opportunity to distract them this way. A
successful inspection or procedural challenge uses the one agreed withdrawal.
After a failure, the other approach remains possible while its conditions hold.

![Both guards have answered. The objective strip shows the deadline and Next step.](creative-openings/attention.jpg)

[The next decision](creative-openings/handoff.jpg) checks current sightlines,
the saved audience, the deadline, the dispatcher and the player's budget again.
A late handoff can have witnesses. Luz still moves on her own initiative.
Blocking her route can cost time. Step aside when she asks.

## Freeform boundaries

- Local interpretation covers the reported sentence,
  reversed phrasing and missing destinations. **While** can place a distraction
  before a handoff. No destination is chosen on the player's behalf.
- An unfamiliar idea can use the metered classifier.
  It sees only the text and witness name. It can propose up to three supported
  steps or mark individual clauses unresolved. Every step must line up with the
  request. A preview identifies omitted clauses. If the service is unavailable
  the client can recover independently recognized steps.
- A preview never calls the ordinary turn as a fallback. Ordinary actions still
  work and **Skip The Switch** is available. Actions outside this office use
  their existing controls. A new physical effect still needs an engine rule.
- [The engine](../src/engine/dispatch.ts) owns reach, visibility, odds and
  [responses](../src/engine/dispatchTurns.ts). The database binds each check
  to the actor, current version, access, named Skill and active guard IDs.
  A retry returns the original receipt. An old version cannot spend a second
  Action. The later guard turns use the existing versioned save. The report
  credits a guard's reaction only if the guard actually responded.

## Release order

1. Review and merge [#477](https://github.com/LeviJohnsonNC/nightcitytales/pull/477).
2. Apply [20261212040000_creative_openings.sql](../supabase/migrations/20261212040000_creative_openings.sql)
   after Dispatch 0030 **before publishing the app**. It replaces
   `public.record_scene_interaction(jsonb)` in place. Confirm invoker security,
   public search path and execute for authenticated users only. Record the
   deployed revision in [APPLIED.md](../supabase/migrations/APPLIED.md).
3. Publish the app including the classifier. Run the checks below.

## Hosted playtest

Use signed-in Chrome and fresh [disposable Quiet Inquiry campaigns](https://nightcitytales.lovable.app/combat?playtest=inquiry).
Follow [the original setup](dispatch-switch.md#setup-for-each-run) through the
explicit combat entry. Use normal dice. Keep the Network log. Never repeat a roll
or alter stored state. Record failures and natural early endings. Do not force
lost responses or competing saves on production.

1. Before showing the menu to a new player, ask how they would get the signed
   original out of this office. Record their first sentence and whether they
   could predict the guards' reaction. Do this before giving the examples below.
2. On a fresh player turn submit the directions sentence at the top through
   **Try something**. Leave **Skip The Switch** off. Check Conversation now,
   the Staff handoff later, no dice, no cost. Pin it. Move to the transfer desk.
   Reopen **Next step** and compare the guards in reach. Try changing to
   **Scatter papers** and back. The Staff destination should stay selected.
3. Dedicate up to 3 Luck to Conversation and confirm once. On success watch
   each affected guard respond once on their own turn. Check the busy count,
   speech badges, deadline and original still at the desk. On failure check
   that no distraction appeared. Record the exact roll and remaining Luck.
   Refresh and verify one saved check, the same die and the correct turn budget.
   Only the unconfirmed suggestion should disappear.
4. While the opening lasts, reopen **The Switch**, select **Pass the original**
   and **Staff entrance**. No distracted guard should be a witness. Dedicate up
   to 2 remaining Luck and confirm once. On success, step aside if needed and
   watch Luz's route. If she gets out, use **Meet outside** at either exit.
   If combat ends first, verify the recovery report. On failure, take the
   original yourself. Deliver once. Verify one settlement and 1,750 eb after
   refresh if there was no other spending.
5. In another fight try “Ask the guards for directions then photograph the
   signed order.” Expect a conversation preview with the photo explicitly
   omitted. Back out for free. Try “I warn the guard he's being set up.”
   Check the named guard, odds and risk. On success confirm one Morale
   reaction on their initiative. On failure no extra Morale check is owed.
   Refresh after playback. Compare the Journal and board with the saved result.
6. Preview an inspector, fake reinforcements through Reception and a request
   for Luz to wait. Check each cost and refusal in the current room. Verify
   the real **Call for Backup** and ordinary Move stay separate. Try a new
   paraphrase. Check 390 × 844 and 844 × 390, ideally also on a physical phone.

Report campaign links, wording, steps, rolls, affected guards, round, Action,
Move, Luck, Journal counts, HTTP status and what changed after refresh.
Mark anything the dice or early ending prevented as pending.

## Local evidence

The implementation at `9dbabf0d` passed typecheck, lint with ten existing
warnings, a production build, 220 focused tests, 5,230 total tests in 407
files and six desktop/phone combat presentation cases. PostgreSQL 16
replayed the baseline and all 37 migrations. The scene interaction, crew
signals, combat check and Dispatch SQL suites passed. The first Dispatch
fixture mistakenly carried four metres into a fresh round. Correcting the
fixture to zero made it exercise the intended guard. The final migration
replay CI job also passed on the implementation.

Signed-in local Chromium used disposable campaigns, PostgreSQL and PostgREST,
scripted Life and Job setup, the ordinary combat controls and normal dice.
The six screenshots on this page are from the same final-build campaign.

- At `9dbabf0d`, pinned the exact request before Move, cleared and repinned,
  went to the desk and swapped methods without losing the second destination.
  Checked the preview at 1382 × 721, 390 × 844 and 844 × 390. No horizontal
  overflow. Changed tactics on the portrait phone. Landscape details scroll.
- Conversation rolled 4 with 3 Luck. Both guards replied, one on each
  side of the player in initiative. Persuasion rolled 7 with the remaining
  2 Luck. No guard saw the handoff. Refresh preserved both checks. The
  empty-folder bluff failed on a 5. Luz got out via Staff in round 6 while
  one guard was still fighting. The player left via Reception. The Life
  report preserved both exits and the failed bluff. One settlement paid
  1,250 eb, taking the player from 500 to 1,750 eb.
- At `c6356d40`, replaced a successful response with a 502. The identical
  retry kept one Conversation die (6), one receipt and one spend of 3 Luck.
  Refresh preserved the opening. A natural 10 on the handoff sent Luz toward
  Staff unseen. Both guards withdrew first. The report credited recovery
  from Luz, even on returning to the district in Life. One payment took
  the player from 500 to 1,750 eb.
- A separate campaign previewed an unsupported photo alongside a supported
  distraction and all six methods without spending anything. Plant doubt
  failed on a 2 with 4 Luck. The failure persisted with no extra Morale roll.
  Automated initiative tests exercised both outcomes of the actual Morale check.

![Round six, Luz outside via Staff with one guard still active and the player at Reception](creative-openings/escape.jpg)

### What the extra turn costs

The initiative sweep
ran six strategies on the same 128 openings, 768 runs in all. It fixes the
player check outcome to isolate the consequences and runs seeded NPC turns.
The comparisons isolate timing. They cannot estimate player win probability.

| Strategy                       | Witnessed handoffs | Courier out | Recovered from Luz at victory | Victory before handoff | Still active at cutoff |
| ------------------------------ | ------------------ | ----------- | ----------------------------- | ---------------------- | ---------------------- |
| Immediate Staff handoff        | 60 of 128          | 65          | 57                            | 0                      | 6                      |
| Conversation first, then Staff | 0 of 125           | 32          | 83                            | 3                      | 10                     |
| Plain sleeve first, then Staff | 0 of 125           | 28          | 90                            | 3                      | 7                      |

These three strategies wait after passing the file, for up to 12 player
turns overall. Some routes need the player to move aside. In the separate
Reception comparison, stepping aside when asked and making noise when stuck
left no unresolved runs. A guard who missed the switch can still be in
the way. Consider how often players have time to see their plan unfold
before changing Morale or adding more opening moves.

Reproduce with `DISPATCH_SWEEP=1 DISPATCH_OPENINGS=128 bun run test src/features/play/__tests__/dispatchTurns.test.ts --reporter=verbose --silent=false`.

**Still open.** This workspace had no `OPENAI_API_KEY`. The live eval
exited before all 12 cases. Run `REPEAT=3 bun run eval evals/dispatch.eval.ts`
in a configured environment. Offline tests cover the schema, unresolvable
steps, mixed requests and service failure. The exact hosted sentence
works locally without a model. Hosted play, physical phones and unfamiliar
human feedback remain separate checks.

## Published results

The tester rated [#477](https://github.com/LeviJohnsonNC/nightcitytales/pull/477) **partial, 8/10** in signed-in Chrome. Across six combat starts and one peaceful run, eight confirmed creative checks persisted. No duplicated rolls, saves or payments were reported. Ten unfamiliar classifier inputs matched. The player kept both guards talking, passed Luz the signed original unseen and drew Ganger 2 toward Reception with an empty folder.

Both completed fights ended in round five. The tester wanted to see the courier finish, to know which guard could see the folder and to get into the room sooner. The missing-delivery complaint got an unhelpful clarification. Successes for inspector, fake backup and agreed signal, a natural courier exit, physical phone and blind human testing were still unverified on the published build.

[Combat Comes Alive](combat-comes-alive.md) follows up on this feedback. Migration 0031 was already applied before the published playtest.
