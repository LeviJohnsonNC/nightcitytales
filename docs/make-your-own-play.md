# Make Your Own Play

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

> “Keep Ganger 1 arguing with me while Luz gets to Staff.”

The courier, the guard and the exit are three separate decisions. A diversion can
occupy the guard. Luz still needs the file, an exit order, a clear path and her
own turn. If someone else saw the handoff, that person still remembers it.

In **Quiet Inquiry** or **Last Call**, open **Try something**. Type a plan
directly or choose **Protect someone**. You can change either person, compare
**Now** with **On a win**, try a Move and return through **Your plan**.
Choosing a square or reviewing a sentence is free. Rolling needs a separate
confirmation. Closing the page discards a draft, never a committed result.

[Local evidence](#local-evidence) · [Hosted playtest](#hosted-playtest)

## The wager

- **Move only.** The planner tests reachable stops against the real civilian
  route, including the square your character would occupy. A position can
  open or obstruct a path, change a pickup or make someone easier to spot.
  A first leg toward a sightline may need another Move later. Check the
  ordinary preview for costs, other people, watches and a grip you would
  release. Standing between two people occupies space. It grants no armor,
  automatic interception or special protection from an attack.
- **Challenge** with COOL + Persuasion or **Make a scene** with COOL + Acting.
  See the opponent within 12 m. The defender uses REF + their combat skill as
  Resolve, as in Close Contact. The normal opposed check counts wounds and
  critical dice. The defender wins ties. One full Action, no Luck, one attempt
  per opponent in that encounter, including on a loss. These limits and effects
  are [house rules](../src/data/rules/intervention.json).
- **Win.** The selected opponent drops their own active watch or live lookout
  interception immediately. If still able to act, they spend their next
  activation answering you and can move up to two legal squares toward the
  spot you called from. Going elsewhere with a split Move leaves them looking
  at the old spot. Occupied squares stay occupied until someone actually moves.
  The other guard keeps their plans. No new signal, handoff or automatic exit.
- **Lose or tie.** Your Action and attempt are spent. The opponent retains
  their plan. Use any movement you still have or look for another way out.

The small map compares the next leg under current occupancy. It applies an
answering step before the civilian only if that opponent acts first. Positions,
morale and other intervening turns can change the result. A forecast of an open
route never counts as a rescue. On an uncommanded crew or a waiting courier
the preview tells you what is missing.

## Implementation and release

The engine owns [legality and responses](../src/engine/intervention.ts) and
grounding the idea. The optional, metered
server classifier receives the input and public roster names. It can suggest
a supported approach. A name absent from the player's words cannot be supplied
by the model. Ambiguous, conditional or unsupported requests stay in review.
Without the provider, players can still choose the pair and method themselves.

Forecasts reuse the crew and
dispatcher planners and the same successful intervention effect used at commit.
The controller queues one opposed
`skill_check` receipt with the Action, exact roll and guard state in
`save_encounter_state`. The existing scene version and payload hash accept an
identical resend of the most recent save and reject a different decision from
the old state. A later NPC turn is a separate version. The UI retries the
original submission time, command ID and snapshot. A later stale retry requires
reloading the actual state. Settlement reads the same typed receipt and uses
the recorded result. There is no additional payment rule.

**Deploy the application and its server functions together.** No new SQL,
schema type generation or campaign reset. The existing scene receipt and
versioned encounter migrations through #487 must already be deployed. Run
`REPEAT=3 bun run eval evals/protection.eval.ts` where provider credentials
are configured. Never put a key in the client or in a playtest report.

## Local evidence

The clean PostgreSQL 16 replay passed the baseline, 40 subsequent migrations,
the deployment contract, 25 SQL scripts and both generated interior scene
harnesses. Browser saves below used Chromium, PostgREST and disposable local
accounts. The browser auth shim and an isolated database do not prove the
published configuration. The local music asset returned 404. No hosted write.

**Redline Motors, normal dice.** The opening challenge was out of sight.
Previewing and confirming a two-square Move spent 4 m. Selecting **Your plan**
restored Val, Street enforcer and Challenge with the updated odds. Interrupting
the save before delivery left version 2 intact. Retry committed version 3 but we
dropped the successful HTTP response. The next Retry returned 204. All three
payloads matched. Refresh showed a resisted challenge, spent Action, 4 m moved,
one receipt and the original roll.

**Dispatch office, normal dice.** The local environment could not run the
hosted GM. We staged the climax using the adventure entry helper on a fresh
Quiet Inquiry test campaign. The ordinary composer understood the opening
sentence and selected Ganger 1. Asking to feign a collapse in front of Ganger 2
selected Acting and Luz. The player moved 11 m toward a sightline, returned to
the draft and ended the turn. On round 2 a forced database refusal at Journal
insertion rolled the whole Action back. Retry saved the identical roll once
(204). The second tab's Persuasion attempt against that same guard from the old
version failed. The resisted Acting result and one receipt survived refresh.

**Redline Motors, controlled success.** In a separate disposable campaign we
staged a live Reception signal and a Street enforcer occupying the only pickup
square. We fixed the local command seed for this example. The opposed result
was 19 against 12 at a displayed 27% chance. The interception ended immediately.
On refresh the enforcer still occupied (19, 31). On their turn they moved to
(19, 27), the forecast stop. All three workers advanced, Val from (29, 3) to
(19, 3). The others moved before Val and her precise path changed. Nobody
was counted safe early. The next refresh kept the answered state and one receipt.

[The reopened route after refresh](evidence/make-your-own-play/reception.png) ·
[The whole shift safe](evidence/make-your-own-play/rescued.png)

We continued the same fight using End turn. A later blockage temporarily
stopped two workers. Ren got out during round 4, Kit during round 7 and Val
during round 8. After refreshing with 3/3 safe, we moved to Reception, left
and reported once. The balance went from 500 to 1,500 eb. Another refresh
showed one protective check, one ending, one settlement and no active fight.
The closing account credited Val's diversion and zero player attacks. Its
nine attacks by others matched six attacks on people and three on cover.

| Before rolling                                                      | If the challenge succeeds                                                               |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [Current route](evidence/make-your-own-play/now.png)                | [Projected route](evidence/make-your-own-play/win.png)                                  |
| [Phone preview](evidence/make-your-own-play/portrait.png)           | [Phone confirmation](evidence/make-your-own-play/confirm.png)                           |
| [Landscape confirmation](evidence/make-your-own-play/landscape.png) | [Landscape watch controls in a separate fixture](evidence/make-your-own-play/watch.png) |

The deterministic office regression checks the other branch. Luz has the
original, one guard witnessed the handoff, and that guard answers the player
instead of attacking. A refused NPC save publishes no playback. After recovery
Luz reaches Reception on her own turn and the saved witness list remains intact.

**Timing.** The first combined run passed 42 of 44 desktop and emulated phone
cases. Desktop Instant measured 302.6 ms under load. Phone presentation
measured 112.6 ms against a 112.4 ms wait. A unit regression reproduced two
different timestamps for the first and last marks of the same save. We now
mark each publication once in time, preserving separate timestamps for later
batches. Two isolated repeats on each screen measured 46 and 66.1 ms on
desktop and 41.7 and 49.1 ms on phone. The 300 ms budget is unchanged. These
are fixture timings. Hosted timing and sustained load remain separate checks.

## Hosted playtest

Use a signed-in desktop browser, normal dice, Quick playback and 0 Luck.
Use only fresh disposable campaigns, up to four for each Job. Leave all
personal saves alone. Use the ordinary UI. Preserve the network log across
refreshes. Never edit state, resend requests or force rolls on the hosted site.
If an unexpected save failure appears, capture the message and status,
refresh once, compare with the prior checkpoint and stop that path.

1. **First idea.** Before looking at the examples below, write down three
   things you would try to get somebody out. Record verbatim the first
   response to each. Did it understand the method, the beneficiary and the
   audience? Did it offer a useful alternative? Was the cost clear? Cancel.
   Check your Action, remaining Move, position, Luck and receipt count.
2. **[Quiet Inquiry](https://nightcitytales.lovable.app/combat?playtest=inquiry).**
   Take the listed fee, start the legwork, follow who profited and proceed
   through the lead and meeting to The Hard Part. Before securing the file,
   use “I engage the cleanup crew in combat.” Wait for the player's turn.
   Leave Skip The Switch off. Through **Try something** type the opening
   line above. Check Luz, Ganger 1 and Challenge. Edit to “I feign a collapse
   to draw Ganger 2 away from the courier.” Roll must stay disabled until
   Review. Check the new guard and Make a scene. No rolled check yet.
3. **Test the limits.** Try “Distract both guards to protect Luz,” “Ask Luz
   to distract Ganger 1” and “I give myself up if they let Luz go.” None
   should select a binding audience, send orders or spend anything. Try a
   physical intervention in your own words. If a position is offered, preview
   and cancel it. Out of reach or behind a wall must block the roll.
4. **Protect the courier.** Use The Switch for a real handoff while Luz is
   still waiting. On a success record the requested exit and which guards
   saw it. When possible, approach one guard with a confirmed Move, return
   to the plan and check the recomputed odds, sightline, remaining Move and
   remembered witness. Compare Now and On a win. Roll once. Refresh before
   ending the turn if possible. Then watch each actor's turn and refresh
   again. Who moved first? Where did the guard stop? Did Luz leave with the
   file? If the handoff itself fails, recover the original through the regular
   controls. A failed handoff must never become a courier rescue.
5. **[Last Call](https://nightcitytales.lovable.app/combat?playtest=last-call).**
   Choose Garage · Redline Motors. Take the offer, enter and send the crew to
   a pickup. Look for a threatened or held pickup. Try “I step between Val
   and the enforcer” and “I challenge the enforcer to buy Val time.” Compare
   the two forecasts. Look for a square that delays or blocks somebody,
   another that keeps the lane open, and any alert for a different worker.
   Cancel a preview, then confirm one legal Move. Verify that no diversion
   was rolled. Check the situation again before committing an Action.
6. **Verify the wager.** On every confirmed roll record the round, names,
   method, odds, exact opposed totals and original Journal line. Look for
   `POST save_encounter_state` returning 204. Expect one new protective
   receipt, the Action spent and the remaining movement preserved. A final
   Action with no usable movement can advance initiative immediately. On a
   loss or tie the threat should stand. On a win verify just that opponent's
   interruption, the original call location if you step away, and no ordinary
   attack on the answering turn. Try selecting the same opponent again next
   round. No repeat attempt. Check refresh after the NPC response too.
7. **Touch and layout.** At 390 × 844 and 844 × 390 compare Scenic and Diagram,
   rotate during a draft, scroll through the odds and check that Cancel
   and Roll have separate touch targets. If a watch appears, keep the crossing
   square visible and try Stop short. If you get a grip through Close Contact,
   preview a Move and check the warning before cancelling. Repeat on a real
   phone if available. Record emulation separately.
8. **Finish.** If possible, complete both Jobs. Compare safe workers, evidence,
   payment, IP and the account of what you did with the Journal after refresh.
   A quiet solution should never be credited with an attack. Report unobserved
   branches as pending. Include the strongest improvised moment, any surprise
   cost or interpretation, and separate ratings for agency, fun and clarity.

## Published results

The #488 testing agent completed eight Jobs with eight correct payments,
rescued 12 workers and saw two courier escapes. All 18 scripted routing
and safety cases passed, with no unintended executions or duplicated saves
observed. Moving one square to clear Luz's route was the highlight.
All ten protective checks were resisted with a social base of five. The
observed arithmetic was correct. Successful responses still needed a
published check. Quick medians were 3.35 seconds in the office and 4.54
in a busy rescue. The agent rated creative freedom 6.1 and the overall
experience 8.0, with emulated mobile coverage only.

All three original ideas missed without a useful alternative. [Think Like
a Game Master II](think-like-a-gm-ii.md) takes those ideas into a new
playtest with a choice of character builds. That follow-up has a separate
SQL prerequisite.
