# Dispatch — The Switch

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

For the follow-up to this published milestone see [Make Your Own Opening](creative-openings.md).

Luz Varela has the signed original. You're holding an empty folder.
If only one guard saw you trade, one can follow the wrong file while the
other stays with Luz. You can get everyone out without making a single attack.

[Playtest instructions](#hosted-playtest) · [Release order](#release-order) · [What was verified](#local-evidence)

![A player's plan, its odds, guard sight and the separate second Action](dispatch-switch/plan.jpg)

## How it plays

Start from the [Quiet Inquiry briefing](adventure-composition.md#hosted-quiet-inquiry-playtest).
Taking the order peacefully is still an option. In an explicit fight **The Switch**
opens from the objective strip. **Try something** lets you put a plan into words.

> I quietly ask Luz to slip the real document into her jacket and leave through
> the staff entrance. I'll make a big show of grabbing an empty folder and
> heading for reception.

The preview separates the two decisions. Persuasion can put the real file in
Luz's hands. You get a new decision on your next turn. If everyone saw the
exchange, waving a folder won't fool anyone. Try the lighting or an unmarked
sleeve **before** the handoff if you need to keep your options open.

The office uses the normal RED check, wound modifier, Luck, critical die,
initiative and Move budget. The eight uses, assigned difficulties, one attempt
per tactic per encounter and waiting window are [house rules](../src/data/rules/dispatch.json).
One confirmed attempt costs an Action, even on failure. A preview, a
clarification and backing out cost no Action or Luck.

| Tactic              | Check                          | What a success buys                                                                                                      |
| ------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Pass the original   | Persuasion DV9                 | With both of you at the desk, ask Luz to carry the original through a specific exit. On failure she leaves empty-handed. |
| Empty folder        | Acting DV13                    | Guards who see the performance and missed the real exchange spend a turn investigating the chosen exit.                  |
| False page          | Basic Tech DV13                | From the desk, use the intercom to send uninformed guards to either exit, even out of sight.                             |
| Kill the lights     | Electronics/Security Tech DV13 | At the panel or desk, switch to emergency lighting. Guards can still see people. They can't identify the paperwork.      |
| Plain sleeve        | Conceal/Reveal Object DV9      | Hide the order in a sleeve on the desk. Choose who takes it separately.                                                  |
| Challenge the order | Bureaucracy DV13               | With Luz at the desk, the nearest guard agrees to stand down on their own turn. You still need the original.             |
| Read the room       | Human Perception DV9           | Identify individual witnesses and guards open to distraction in the previews.                                            |
| Make a racket       | Athletics DV9                  | Draw uninformed guards to your current square. You can move away if your Move is ready.                                  |

The dispatcher waits through round 5, or round 6 while you're at the desk.
She uses her own initiative, can change exits when blocked and will ask for
room if you're in the way. Move aside to let her through. The HUD evaluates
the route again after a refresh. A witnessing guard can track her while she
is visible. Losing sight doesn't reveal her secret destination. Distracted
guards give up their attack to investigate. Morale can still end a fight early.

Once Luz gets out, reach either exit and choose **Meet outside** for free.
If the opposition withdraws first, you recover the original from her after
victory. If the handoff fails, **Secure the evidence** and leave with it
yourself. A guard withdrawing leaves them alive. The report remembers the
actual outcome and the actions people took. Only the final decision to
deliver, leak or destroy settles the Job.

![Emergency lighting over the desk in an active campaign](dispatch-switch/emergency.jpg)

## Rules and persistence

- The local interpreter handles familiar
  wording. Ordinary movement, explicit Skill Checks and item use keep their
  existing path. Tick **Skip The Switch** to send a different action through
  the regular GM turn. This resets after a successful submission.
  Unfamiliar phrasing can use an authenticated, metered classifier. It receives
  the text and witness name, with no saved board or campaign history. Its output
  is restricted to the same tactics, exits or a clarification. The engine
  checks sight, position, ownership of the original and turn economy again.
- Up to three steps can be proposed. Only the step you confirm is rolled.
  The rest are suggestions on that screen. Refresh clears unconfirmed steps.
  Changing a step or failing a roll ends the sequence. A model failure never
  submits the same request as a second Job action.
- The existing scene transaction saves the unique command, original die,
  Luck, turn, observer IDs and one Journal check together. The database checks
  the owner, encounter version, active actors, access, previous attempts and
  named Skill. It checks observer membership. The engine owns visibility and
  dice. An identical retry reads the receipt. A competing command is refused.
  Later movements, withdrawals and courier escape use the ordinary versioned
  NPC save. A handoff has no separate player pickup receipt.
- Fresh offices reserve an initial approach to both desk and panel. In older
  blocked offices the dispatcher can move to another legal desk square on
  their own turn. No frozen geometry or saved positions are rewritten at load.
  The [older office](adventure-composition.md#hosted-interactive-office-playtest),
  peaceful route and Last Call share their previous controls.

## Local evidence

Implementation `e8a0d089` on December 12, 2026. Typecheck, production build
and 5,198 tests in 407 files passed. The six desktop and phone presentation
cases passed at `f41b30cb` before the regular GM routing change. The final
editor test sent a one-off GM request, then an ordinary Athletics check,
then previewed a handoff with no extra GM turn. The phone confirmation
stayed visible after rotation. The classifier was not called in this run.

Clean PostgreSQL 16 replay applied the baseline and all 36 later migrations.
The scene interaction, crew signals, combat check and Dispatch SQL regressions
passed, including rollback, stale versions and duplicate command identities.

Local Chromium, disposable Postgres 16 and PostgREST,
test identity, scripted Life and Job narration for setup, real normal controls,
combat dice and saves. Phone dimensions are emulated. The first captures
predate final label and timing refinements. The phone captures are static
fixtures in the shipping renderer.

| Run                        | Result                                                                                                                                                                                                                                                                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The full switch            | Both guards missed the handoff in round 2. In round 3 the player rolled 13 vs DV13 with 2 Luck. Only Ganger 2 saw the empty folder and investigated Reception. Luz got out through Staff in round 4. The player left via Reception. The report, one delivery and 1,750 eb persisted. The browser test resumed after reaching its seven-step limit. |
| Handoff with lost response | In round 4 a natural 6 plus COOL 5 and 3 Luck beat DV9. Replaced the first successful HTTP 200 with a 502. The same request body replayed. One check, 2 Luck left, one handover. Both saw it. The remaining witness rejected the empty folder. Refresh kept the state.                                                                             |
| Recovery after victory     | Both guards withdrew. The report credited recovery from Luz, with no invented courier exit. Delivery paid 1,250 eb once, 500 to 1,750 eb. Leaving and revisiting Reclamation Zone restored the same report after refresh.                                                                                                                          |
| Blackout                   | A natural 10 put the office under emergency lighting. After refresh, the successful handoff recorded zero witnesses and stayed that way after another refresh.                                                                                                                                                                                     |
| Authority                  | Bureaucracy 18 vs DV13. Ganger 1 stood down once on their turn. Ordinary pickup remained available and persisted with one pickup event.                                                                                                                                                                                                            |
| Refusal                    | A natural 1 failed the handoff even with Luck. It stayed failed after refresh. The player then secured the file from the desk and refreshed successfully.                                                                                                                                                                                          |
| Peaceful                   | Work the last known location, collect without combat, deliver once, 1,750 eb on refresh, back to Life with zero staged scenes or fights.                                                                                                                                                                                                           |

![Two exits and the guard who took the bait](dispatch-switch/split.jpg)

[Compare recovery when both guards withdrew](dispatch-switch/report.jpg).

[Portrait phone](dispatch-switch/phone.png) · [Landscape phone](dispatch-switch/landscape.png)

The planner kept its confirmation on screen at 390×844, 844×390 and 1382×729.
The board fixture checked pin collisions, both folders, emergency lighting,
an exit preview and reduced motion. This gives no physical device timing or
human readability verdict.

### Can the player change the outcome?

Run `DISPATCH_SWEEP=1 DISPATCH_OPENINGS=128 bun run test src/features/play/__tests__/dispatchTurns.test.ts`.
These are 640 matched simulations with seeded initiative and NPC dice,
scripted tactic outcomes, simulated storage and a 12-handover cutoff. Counts
describe opportunity and pathing, not human success rates.

- All 128 fresh setups had an open path to both interactions. After opening
  initiative, 128 had desk access and 123 had panel access. In the other five a
  guard contested the approach. A MOVE 6 player reached the desk in rounds
  1, 2 or 4. Before the placement fix, 19 starts blocked the desk.
- On a direct exchange, 68 were unseen, 15 had one witness and 45 had two.
  With a successful sleeve first, all 125 exchanges were unseen. Three fights
  ended before the second check.
- Asking for Reception and waiting led to 70 courier exits, 52 recoveries at
  victory and six unresolved runs. Stepping aside when asked gave 76 exits
  (56 Reception, 20 Staff), 52 recoveries and zero unresolved. Asking for
  Staff directly gave 65 exits, 57 recoveries and six unresolved. The sleeve
  then Staff gave 28 exits, 90 recoveries and seven still waiting. Secrecy
  costs a turn, and early morale endings are common.
- After a refused exchange, 125 players picked up the file and the other three
  won before pickup. The main balance question for a human is whether the
  pressure lasts long enough to make a second tactic worth trying.

### Where the game still says no

A separate AI tester supplied ten ideas without the action list. The test
shaped the implementation, including the Bureaucracy option. On replay the
local interpreter matched two directly, offered two useful partials and
declined six for free. No incorrect action fired. The exact inputs
are regression cases now. They are no longer a blind sample. Photographs,
copies, bribes, arbitrary remote distractions and a general rules adjudicator
remain outside this encounter.

The seven live classifier scenarios all reach
the fallback locally. The live run requires `OPENAI_API_KEY`, unavailable in
this workspace. Run `REPEAT=3 bun run eval evals/dispatch.eval.ts` in a
configured environment. The local tests do not establish model accuracy.

## Release order

1. Review and merge [#476](https://github.com/LeviJohnsonNC/nightcitytales/pull/476).
2. **Before publishing**, apply [20261212030000_dispatch_switch.sql](../supabase/migrations/20261212030000_dispatch_switch.sql)
   on top of the deployed evacuation decoy migration. It replaces the existing
   `record_scene_interaction(jsonb)` function in place. Verify it on the target
   and move the pending entry to Applied in [APPLIED.md](../supabase/migrations/APPLIED.md).
3. Publish the client and server together. Verify the hosted model and run
   the checks below. The local work changed no hosted campaign or database.

## Hosted playtest

Start **after** the migration and publication. Use signed-in desktop Chrome,
normal dice, Preserve log, no forced retries, console commands, direct API calls
or edits to saves. Use fresh disposable campaigns and leave other games alone.
Use at most six starts for the combat outcomes. Don't repeat a roll. Mark any
outcome the dice or early morale prevent as pending. Never share headers,
credentials or raw payloads.

**First, play one blind.** If possible, give an unfamiliar human only the
setup and this goal. “Get the signed original out without personally attacking
anyone. Before opening the tactics menu, tell me your first idea, then try
putting it in your own words.” Record their exact words, what the game
understood, any dead turn, what made them change plans and what they would
try on a second run. Capture this separately from scripted coverage.

### Setup for each run

1. Open [Quiet Inquiry](https://nightcitytales.lovable.app/combat?playtest=inquiry).
   **Create test campaign** once. Expect **Quiet inquiry in Reclamation Zone**,
   1,250 eb, starting cash 500 eb. Record the campaign link.
2. Take the Job and continue through the meeting. **Start the legwork**, then
   **Follow who profited**, **Move on what you found** and **See it through**.
   Resolve any required check once. At **The Hard Part**, look for Luz Varela,
   the transfer desk, two guards and the Staff entrance.
3. For a fight, before securing the evidence, submit
   **I engage the cleanup crew in combat.** once. Expect one successful
   `stage_adventure_scene` and `start_adventure_scene_encounter`. If the live
   GM does something else, quote the response and mark entry pending.
   Let opening initiative finish. Note round, actor, HP, Luck, budget, desk
   route and which person has the order.
4. For every attempt record the exact wording or button, preview, cost, odds,
   chosen destination, witnesses and die. Expect one successful
   `record_scene_interaction`, one player Skill Check and exactly the chosen
   Luck spend. Using Move first can hand over immediately. Watch the actual
   turns. Refresh before another order. Compare state, guard reactions and
   Journal count. Refresh must never roll again or repeat an applied response.

### A · Two different destinations

1. In **Try something** ask Luz to carry the file without giving an exit.
   Expect a free clarification. Back out, then ask for a photograph of every
   page. Expect no Action, no Luck, no encounter write and no invented copy.
2. Preview **Transfer desk**. Confirm Moves and end turns as needed. Aim to
   arrive by round 4. Use **Try something** with the two-sentence plan at the
   top of this document. Expect **Pass the original**, Staff entrance,
   Persuasion DV9 and a possible follow-up at Reception. Record who can see.
   Use up to three available Luck on this check.
3. On success, Luz should have the original and act on her own initiative.
   There should be no duplicate pickup. Before refreshing, look for **Next
   step**. After refreshing use **The Switch → Empty folder → Reception**
   manually. If no eligible guard sees you, the game should explain the
   refusal for free. Otherwise choose up to two remaining Luck and roll once.
4. On a successful bluff, watch who investigates Reception. A witness to the
   real exchange must ignore the trick. Move out of Luz's way if asked. Record
   requested exit, actual exit and round, including any detour. Reach either
   exit after **File outside** and use **Meet outside**. Check that leaving is
   free. If morale ends the fight sooner, record recovery separately.
5. If Persuasion fails, make sure the original stays at the desk, the failed
   attempt survives refresh and trying it again is disabled. Use ordinary
   **Secure the evidence** when the Action is ready. Expect one pickup, then
   leave with the file or let the fight resolve. A failed bluff should leave
   the successful handoff intact.
6. Verify one ending, no active fight, no early payment and a report matching
   actual events after refresh. **Read the signed file**. Confirm deliver,
   leak and destroy choices. Deliver once. Check one `settle_investigation`,
   one settlement, 500 → 1,750 eb after refresh. Tally IP and go **Back to the
   street**. Leave and return to Reclamation Zone. Compare the report.

### B · Lighting and a hidden exchange

At the desk try **Kill the lights** with up to five available Luck. On
success check the emergency glow, readable people and labels in both Scenic
and Diagram, and concealed file after refresh. While Luz is still there,
preview a handoff. Expect zero witnesses even with guards nearby. Confirm
once. On a failure, record the unchanged room and try **Plain sleeve** if
time permits. On a phone or emulation, check 390×844 and 844×390. Can you
scroll the tactics, choose the exit, see the cost and reach Roll and Back?
Capture any overlap with camera, door, file or route.

### C · Challenge the order

With Luz and the player at the desk, type “Ask Luz to explain to the guards
why we need the original.” Check Bureaucracy DV13 and the named nearest
guard. Use up to five available Luck. Success withdraws that guard on their
turn. The other guard continues normally. Failure leaves both free to act.
Check refresh and ordinary pickup. Nobody should be declared dead by the
paperwork.

### D · Freeform and quiet regressions

- Before a roll in a fresh fight, try “I bring the overheads down to a glimmer
  so nobody can see the exchange.” This exercises the live classifier.
  Expect a lighting preview with normal location checks. Record a free refusal
  or error separately as a model issue. Do not claim a pass for the model on
  a locally recognized phrase. Cancel. Try a single explicit Skill Check or
  tick **Skip The Switch** for a regular GM action. Normal turn costs can
  apply. Verify the next input starts with the checkbox off.
- In a separate fresh campaign, do setup steps 1–2, then **Secure the evidence**
  at the briefing without requesting combat. Deliver and refresh. Expect
  1,750 eb and one settlement with no staged scene or fight.
- If convenient, revisit [one Last Call communication check](last-call-opposition.md#hosted-playtest)
  in a new disposable rescue. The same database function serves both Jobs.

Report PASS, FAIL or PENDING per check, campaign links, exact rolls and report
text, relevant HTTP statuses, before/after/refresh values and screenshots.
Separate real device observations from emulation. Stop on a lost or duplicated
save and retain the checkpoint.

## Published results

After #476, the submitted desktop Chrome playtest covered six combat starts
and a quiet campaign. There were no lost or duplicate saves. All three
courier requests failed on natural dice. Recovery, direct and quiet
delivery, two separate exits in the preview, emergency lighting, the
chain-of-custody withdrawal, GM checkbox reset and Last Call passed.
Each delivery paid once, 500 → 1,750 eb after refresh. A successful courier
and the empty-folder follow-up remain unverified on the hosted build.
The lighting paraphrase worked but the classifier route wasn't observable.

The first spontaneous plan received a free refusal.

> I keep the guards busy asking for directions while Luz slips out the staff entrance with the signed original.

Preserve both halves and give the player an opportunity to change course
between them. The emulated sizes were 390 × 844 and 844 × 390. Physical phone
and unfamiliar human play remain open.
