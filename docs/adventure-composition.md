# Phase 3 — adventure context to composed encounters

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

Normal Job `start_encounter` actions now use the shared composer for supported
locations. The GM supplies public facts from the current beat and conversation;
it cannot supply coordinates, collision geometry, rotations or combat statistics.
Authored `Beat.scene` facts take precedence over a model proposal. Existing saved
scenes take precedence over both. The model prompt is version 2.17.0.

[Dispatch — The Switch](dispatch-switch.md) builds on the interactive office below.
Use its release order and playtest for the new courier, guard observations and
tactics. The original office results describe the earlier version.

## What reaches the board

- Location type chooses one of the seven existing recipes. If omitted, known
  arena keys map to a recipe. A rooftop or open ground is drawn by `composeOutdoors`, as in
  Life. An arena neither knows, such as the handwritten jobs' own, keeps its original
  authored layout; it is not relabeled as another location.
- Named enemies keep their actual keys, names and engine threat profiles. Recipe
  demonstration actors are removed. Additional named people are neutral and
  unarmed. Crowd none/sparse/busy adds zero/two/five generic tactical bystanders.
- Named important objects bind to complete existing clusters and their canonical
  cover sections. Entrances bind to actual public, service, loading or closed
  facade approaches. They do not manufacture new openings or interactive doors.
- `near`, `guards` and `works_at` constrain a named person's position relative
  to an object, entrance or person. The composer uses reachable, unoccupied tiles
  and a short legal walking path, not a distance proposed by the model. These
  relationships govern placement only, not new AI abilities or social state.
- Missing detail selects a deterministic coherent variation. Explicit facts that
  cannot fit any of three variations fail clearly; required objects are never
  silently dropped or scattered onto unrelated space.

Facts and bindings live in the immutable scene manifest. The ordinary Job route
stages the scene before initiative, then enters from the committed snapshot. The
identity includes campaign, mission, beat and the saved location key. Retries reuse
saved facts; resolved scenes cannot respawn. A later beat can establish another
scene at the same location. The narrator receives the current beat's saved facts
and completion status so it does not reinterpret the scene on a subsequent turn.

## Deployment

Apply `supabase/migrations/20261003160000_adventure_scene_context.sql` on a new
environment before shipping this client. It adds two security-invoker RPCs with authenticated owner
checks and locked campaign/mission-progress validation. Automatic staging may not
teleport a campaign back to a stale narrator location. Entry also refuses a stale
beat. Existing authored fixture RPCs and saved encounters remain supported.

The published ordinary Warehouse Manifest Job saved both guarded entry requests
with HTTP 200. The deployment copy is `drizzle/migrations/0010_adventure_scene_context.sql`.
[Published verification](warehouse-manifest-playtest.md#pickup-receipt-deployment-and-retest)

## Quiet Inquiry

In **The Hard Part**, the caller from dispatch works at the **Transfer desk**.
The first member of the Job's existing cleanup crew guards the **Staff entrance**.
The crew can have one, two or three members. These are public facts. The contents
of the transfer order stay in the evidence decision. A player can still take the
peaceful route without creating a battlefield.

Legwork, the dispatch call and the office open from public Job facts. They
stay put on refresh. The player can choose an exit or type its label.
Freeform actions still go to the GM. A scene introduction or a check result
cannot authorize combat in this Job. The office briefing names extra crew
without assigning positions. On combat entry, the Journal keeps the player's
request and the engine's start receipt. Prose written before placement is
omitted. Outside combat, **Secure the evidence** opens the file and reveals
its signatures. On the [interactive board](#interactive-dispatch-office) it
picks up the file. The signatures remain hidden until **Read the signed file**.

When the GM proposes a fight, the engine keeps the Job's crew and profiles, the
neutral source and the office. A simultaneous request to advance the beat cannot
skip the fight. If staging succeeded but entry failed, **Resume combat entry**
uses the saved layout and combat goal on the same active Job beat. Older manifests
can omit the goal. The original Locate and report features need only the guarded entry migration above.

**Locate** frames the actual doorway, all sections of the named furniture or
the current square of a person. It is a camera control. Select the same item
again to return to the action. The desk can span multiple sections with separate
HP. After combat, **When the fight ended** reports saved dispositions and
damaged cover. It appears on that beat and on returning in Life while this is
the latest scene at that location. It records history and never starts a fight.

![A Quiet Inquiry dispatch office on the normal Job board, with the transfer desk, staff entrance, Ivo Fen and a guard in Locate](adventure-composition/dispatch-office.jpg)

## Verification

The original composition tests cover all recipe families, deterministic snapshots, contextual object and
entrance binding, blocked/impossible facts, duplicate/cyclic references, rejected
model geometry, missing/corrupt saved bindings, retry reuse and no respawn.

CI generates fifteen contextual scenes from the production composer and runs the
actual staging/entry/save/completion/revisit lifecycle in disposable transactions.
It additionally rejects stale locations and beats and checks entry replay identity.
The Quiet Inquiry check also replayed 32 migrations and all 15 transactions on
disposable PostgreSQL 16. The regression test
covers all three office layouts and crew sizes, conflicting proposals, saved
bindings, movement, damage, withdrawal and recap scope.

`/scene-review` → **Adventure context** exercises the production composer with
Kiro at a named object and Mara guarding an entrance. The browser review restored
facts, named cover, geometry and positions after Save → refresh → Load. The normal
renderer and targeting UI show the resulting scene:

![Contextual garage review](adventure-composition/garage-context.jpg)

Four disposable Chromium campaigns used the normal play controls with scripted
GM replies and dice. One entered directly. Two recovered from a rejected entry
after staging. Refresh preserved the layout and one encounter. At 1440 × 1000
and 390 × 844, inspecting the four landmarks left the turn unchanged. On the
completed run, an office workstation was destroyed and a cabinet in the transfer
desk group kept 10/25 HP. The guard withdrew in round 4 and Ivo Fen was present
at 20 HP. The report matched in the Job and after leaving University District,
returning and refreshing. One 600 eb payment took the balance from 500 to 1,100.
The fourth campaign delivered peacefully with one payment and zero scenes or
encounters.

## Published Reclamation Zone run

The first signed-in test of [#464](https://github.com/LeviJohnsonNC/nightcitytales/pull/464)
found the inquiry on offer nine, day 21. **Start the legwork** took the location
lead without asking. **See it through** started combat before the player could
inspect the office or type a request. Narration put Ganger 2 at the desk, but
the saved position was (9,3) in reception. Luz was at (13,15). The player won
initiative, so no NPC movement explained the discrepancy.

All five Locate targets, movement, both withdrawals and the report survived
refresh. The ledger showed one start, one ending and one settlement. Delivery
paid 1,250 eb once, taking the balance from 500 to 1,750 eb. The player earned
20 IP. The report disappeared in Little Europe and returned in Reclamation Zone.
No cover took damage in this first run. The [published retest](#published-quiet-inquiry-retest)
covered damage, explicit combat entry and peaceful play in two fresh campaigns.

## Regression verification

Three Job turn tests failed against the merged build before the fix. On
`f51f1748`, fresh disposable Chromium campaigns used the repeatable offer,
normal UI, PostgreSQL and scripted narration and dice. Both leads were visible
on arrival and after refresh. The office showed the source and crew without
a signature reveal. Neither run staged a fight on opening or refresh.

- **Follow who profited** remained available after a GM reply tried to choose
  the other lead. The typed request then produced one staging and one entry
  (both HTTP 200). All five Locate targets worked at desktop and phone widths.
  Refresh kept the same turn, positions and fight. The scripted false claim
  about Ganger 2 did not appear in the ledger.
- **Work the last known location** reached the evidence decision peacefully.
  The file showed Odalys Ferrer after pickup. One `settle_investigation` paid
  1,250 eb. Life had 1,750 eb, no scene and no encounter.

## Published Quiet Inquiry retest

**All nine steps passed** after [#465](https://github.com/LeviJohnsonNC/nightcitytales/pull/465)
(`f51f1748`, merged at `d33c57db`). The tester used the repeatable offer in
two fresh Reclamation Zone campaigns, signed-in desktop Chrome, the live GM,
normal dice and 0 Luck. Network records survived refresh through Chrome's
debugging interface. The Preserve log checkbox itself was unverified.

Both leads were visible before suggestions and after refresh. The Journal
recorded the chosen lead. The office briefing put Luz Varela at the desk and
Ganger 1 at the staff entrance without assigning Ganger 2 a position. Opening
and refreshing the briefing sent no staging or entry requests. Both runs kept
the signatures hidden until **Secure the evidence**.

- **Follow who profited.** “I engage the cleanup crew in combat.” produced one
  `stage_adventure_scene` and one `start_adventure_scene_encounter` (both HTTP 200).
  All five **Locate** controls highlighted the correct targets without saving
  or spending Move or Action. Refresh kept the 24 × 26 m office, initiative,
  positions and turn. The first move from (3,3) to (7,11) spent Move alone.
  Ganger 2 destroyed workstation section `work_1_near_section_0` at (8,16).
  It stayed destroyed after refresh and ended at 0/5 HP. The three transfer
  desk sections stayed at 5/5, 5/5 and 25/25. A round 4 refresh also preserved
  combatant positions, HP and armor.
- **Fight report.** Round 5 ended once. Ganger 1 withdrew, Ganger 2 died and
  Luz remained at 20 HP. The report included the destroyed workstation.
  Refresh kept one ending, no active encounter and no restart button. The
  player earned 20 IP and returned to Life at 37/40 HP. The report disappeared
  in Little Europe and returned unchanged in Reclamation Zone through refresh.
- **Work the last known location.** The player secured the evidence and
  delivered it at 40/40 HP. Through the refreshed Aftermath there was no
  staging, encounter entry or fight report. This run stopped before IP tally.

Each campaign recorded one `settle_investigation` (HTTP 200), one
`mission_completed` and one `job_settled`. The delivery line appeared in both
Aftermath history and summary. Each balance rose from 500 to 1,750 eb once
and stayed there after refresh.

## Hosted Quiet Inquiry playtest

1. Use signed-in desktop Chrome on the [published game](https://nightcitytales.lovable.app/).
   Use a fresh disposable campaign, normal dice, 0 Luck and Network with Preserve
   log on. Use only the ordinary controls. Leave existing campaigns untouched.
   Never share credentials, headers or full request bodies.
2. Open [Quiet Inquiry playtest](https://nightcitytales.lovable.app/combat?playtest=inquiry).
   Click **Create test campaign** once. Expect **Quiet inquiry in Reclamation Zone**
   at 1,250 eb with 500 eb cash. Record the new campaign link. This launcher
   posts the offer directly. Take the job and continue through the meeting.
3. Choose **Start the legwork**. Before asking for suggestions, verify both
   **Work the last known location** and **Follow who profited** are visible.
   Refresh and check again. Choose **Follow who profited** and verify that lead
   in the Journal. Resolve any required check once. Choose **Move on what you
   found** and note the call from Luz Varela. Click **See it through** once.
   Stop at **The Hard Part** and refresh. Expect a standalone **Dispatch office**
   briefing with Luz at the **Transfer desk**, Ganger 1 guarding the **Staff
   entrance** and Ganger 2 present with no claimed position. Expect **Secure the
   evidence** and a text box. There should be no signature reveal, no combat
   board, no staging or entry request and no fight receipt yet. If a choice
   disappears or combat starts by itself, capture the result and stop that run.
4. Before securing the evidence, submit **I engage the cleanup crew in combat.**
   once. Record whether the live GM starts the fight. If it does not, quote its
   response and report entry pending. Expect one successful `stage_adventure_scene`
   and one `start_adventure_scene_encounter`. Check the office, neutral caller
   and named crew against the briefing. Note any NPC movement during initiative.
5. On your turn record the round, actor, positions, HP, Move and Action. Use
   **Locate** for the desk, doorway, caller and crew. Check the outlines and
   that inspection costs nothing. Refresh. Compare the same values, geometry
   and desk HP, one fight start and zero extra entry requests.
6. Move with the board. If any cover takes damage in ordinary play, record the
   sections and HP. Refresh during combat and compare positions and damage.
   Finish the fight. If no cover was hit or the run ended early, mark only
   the unobserved checks pending. Do not force a result.
7. With the player alive, open **When the fight ended**. Compare each person's
   outcome and any damage with the last turn and Journal. Refresh before the
   next Job action. Expect one ending, no active fight and no restart button.
8. Choose **Secure the evidence**. Only now should the file name Odalys Ferrer
   and witness Luz Varela. Choose **Deliver the signed file and collect the fee**.
   Check one settlement, the agreed payment and balance after refresh. Tally IP
   and use **Back to the street**. Check the report at the fight location. Travel
   away and verify it disappears. Return to the exact location and refresh.
   Expect the same report, one payment and no new encounter.
9. Create a **second** campaign using the same launcher. Choose **Work the last
   known location** instead. Verify the choice in the Journal, continue to the
   office, then refresh. Go straight to **Secure the evidence** and deliver
   without requesting combat. Expect one settlement, 1,750 eb after refresh and
   no staging, fight or fight report for this Job.

Report PASS, FAIL or PENDING per step, the campaign links, before/after/refresh
values, relevant HTTP statuses, exact discrepancies and the last checkpoint.

## Interactive dispatch office

A newly staged Quiet Inquiry office offers a choice during the fight. Recover
the transfer order and leave while the crew is still there, or stay and see the
fight through. You can still collect the file after winning or take the entire
peaceful route. Leaving the office never picks an evidence ending or pays the fee.

![Previewing a five-square route to the signed file on the office board](adventure-composition/dispatch-route.jpg)

[Phone view](adventure-composition/dispatch-mobile.jpg) · [The same fight after pickup with both exits marked](adventure-composition/dispatch-exits.png)

### Deployment

Production received [20261211070000_scene_interaction.sql](../supabase/migrations/20261211070000_scene_interaction.sql)
on December 11 at 20:48 CST. The [deployment copy](../drizzle/migrations/0027_scene_interaction.sql)
in `5c15fb12` matches the source byte for byte. Deployment checks confirmed
that `public.record_scene_interaction(jsonb)` runs as the caller with a public
search path, returns JSONB and permits authenticated execution while denying
anonymous access. New environments need this migration before serving the
client. No backfill is required. Offices staged before this release keep their
original play and post-fight evidence choice. Use a fresh Job to see the controls.

### How the office works

- The normal guarded Job entry binds the original desk group, the two outside
  thresholds and the interior service door in the saved scene. The engine
  checks that every stored access square still matches those bindings on read.
  A GM suggestion cannot turn a different workstation into an objective.
- Select the amber file marker or **Transfer desk** in the objective strip to
  preview a walk. If there's another approach that ends out of sight, it has
  its own preview. The route shows exposure at this Move's stop. A dashed line
  is the remaining route, which may change as people move. Confirming a walk
  spends only Move. A destroyed desk still leaves the file within reach.
- **Secure the evidence** costs one Action from a marked desk square. The
  dispatcher can leave on their own turn, taking the nearest reachable exit
  within their movement budget. The file stays behind. Each ranged guard
  who sees you carrying it switches from defending the desk to covering a
  way out. Guards remember their own sightings.
- **Door controls** previews a walk. **Security door** previews the effect on
  routes and visibility. Opening or closing it costs one Action from beside
  the interior doorway. The door blocks movement and sight for everyone.
  An occupied threshold prevents closing. The separate staff entrance remains
  a way out for anyone on its side of the door.
- Once you have the file, preview **Reception** or **Staff entrance**. Move
  onto a marked exit and choose **Leave with the file** for free. The fight
  ends immediately. People still present stay present in the report. You
  can also finish the fight normally. Either way, choose **Read the signed
  file** afterward for the same delivery, leak and destruction choices.
- In **Try something…**, “I secure the evidence.” and “Leave with the file”
  issue the same commands as the buttons. “Close the security door” and
  “Open the security door” open the same confirmation preview.

The pickup and door operation each commit the player's turn, interaction flag,
encounter version and one Journal receipt together. A lost response can replay
the original command ID. A competing version cannot spend another Action.
Escape uses the existing versioned scene completion transaction. The historical
report records the pickup round, exit if used, and whether the door stayed shut.
It never grants the file or pays the player on revisit.

### Local verification

At `7c4c115f`, all 4,962 tests in 392 files passed, along with typecheck,
production build and lint (ten existing warnings). PostgreSQL 16 applied the
baseline and 33 migrations. The [interaction regression](../supabase/replay/scene-interaction.test.sql)
checks authorization, reach, turn costs, occupied doors, receipt failure and
rollback, duplicate requests, stale writes and late retries. Investigation
endings, office rendezvous, Warehouse Manifest, Move and combat resolution
also passed their SQL checks.

Disposable Chromium runs used the ordinary launcher and play controls, a local
database, scripted narration and controlled dice. These are local results.

- The game waited for explicit combat entry. The desk, doorway and three people
  matched the briefing. Inspected the board at 1,440 and 390 pixels wide.
- After a round 1 Move, the database accepted the pickup but the browser
  received an injected 502. The retry returned 200. Refresh kept the file
  and the new turn with one receipt, one pickup line and no extra request.
  The player escaped via Reception in round 2. Both guards were present at
  25 HP and Luz Varela had withdrawn. Delivery paid 1,250 eb once. The same
  report returned after leaving the district and coming back.
- A second run collected the file after moving in round 4 and handed over
  once. The player escaped through the Staff entrance in round 10. The
  report kept the pickup round and exit after returning to Life.
- Closing the door changed the staff route from six squares to unreachable.
  Refresh kept it closed. Reopening restored the route. Each operation spent
  one Action and saved one receipt.
- An ordinary ending with the file offered **Read the signed file**. Without
  it, the player could still **Secure the evidence** after the fight. Peaceful
  delivery staged no office. Each route settled once at 1,750 eb total.

### Published interactive office results

All seven [playtest checks](#hosted-interactive-office-playtest) passed on
the published build of [#467](https://github.com/LeviJohnsonNC/nightcitytales/pull/467).
The tester used four fresh campaigns in signed-in desktop Chrome, normal
dice, zero Luck and ordinary controls. Both leads and the briefing survived
refresh. All three fights began only after the player requested combat.

| Campaign              | Observed on the published build                                                                                                                                                                                                                                                                             |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A · Pickup and escape | The desk strip and marker previewed the same screened five-square route without saving. Remote door operation was disabled. In round 2 at `(7,13)`, pickup spent the Action and preserved six squares of Move and 40 HP. Refresh kept one `evidence_taken` receipt and sent no further interaction request. |
| B · Blocked route     | The control route grew from 12.5 to 29 squares, became unavailable, then reopened after a guard withdrew. Closing in round 5 predicted loss of the Staff entrance route. The last guard withdrew on handover. Refresh kept the door closed, both guards withdrawn and Luz present.                          |
| C · Reopening         | At `(13,19)`, closing in round 2 spent the Action and handed over. The closed door persisted into round 3 and blocked the square across it. Reopening spent the Action, preserved six squares of Move and restored a two-square route. The player crossed. Refresh preserved both door events.              |
| D · Peaceful          | The other lead reached the evidence choice with no staging, encounter start or interaction requests. Delivery paid once. Aftermath refresh retained 1,750 eb, 40 HP and no fight report.                                                                                                                    |

In A, **Leave with the file** remained free after both Move and Action were
spent. The report read **Signed file secured in round 2 · Escaped via Reception**.
Both guards remained present at 25 HP each, Luz withdrew and the destroyed
workstation stayed destroyed. Escape paid nothing. Reading the file revealed
the authorizer, witness and all three choices. Delivery paid 1,250 eb once, raising
cash from 500 to 1,750 eb. The player earned 20 IP. The report disappeared in
Little Europe and returned unchanged in Reclamation Zone, including on refresh.

Each fight saved one ending and left no active encounter. B and C each kept
**Secure the evidence** available with zero pickups. All four interaction
requests returned HTTP 200. The pickup feedback and Journal showed the same
sentence briefly, with only one saved event.

The tester could not verify the Preserve log checkbox or recover B's entry
HTTP status. B had one saved encounter. Pickup after spending Move and escape
through the Staff entrance have [local coverage](#local-verification) only.
No required gameplay check remains open.

### Hosted interactive office playtest

1. Use fresh disposable campaigns in signed-in desktop Chrome, normal dice,
   0 Luck and Network with Preserve log. Follow steps 1–4 of the
   [original test](#hosted-quiet-inquiry-playtest) to start a fight explicitly.
   Leave previous saves alone. No direct API calls or forced outcomes.
2. In the objective strip preview **Transfer desk**, then try the amber map
   marker. Verify no save and no resource cost until you confirm the Move.
   Look at the door preview from a distance. It should show the costs and
   refuse a remote operation. Use normal turns to get beside the file.
3. For a clean pickup check, end the turn at the desk if safe. On a fresh
   turn record actor, round, position and remaining Move. Choose **Secure the
   evidence** once. Expect `record_scene_interaction` HTTP 200, **File secured**,
   one `evidence_taken`, spent Action and unchanged Move. Refresh and compare.
   If you used Move first, expect normal automatic handover. No second pickup.
4. Reach either highlighted exit. Choose **Leave with the file** if the fight
   is still active. Verify one ending, no active encounter, the correct pickup
   round and exit, and accurate crew and witness outcomes after refresh. If
   the crew withdraws first, verify the normal ending and mark early escape
   unobserved. Never count withdrawal as a kill.
5. Choose **Read the signed file**. Verify the signatures and all three choices.
   Deliver once. Expect one settlement, 500 → 1,750 eb after refresh. Return
   to Life and check that the report disappears in Little Europe and matches
   again on returning to Reclamation Zone.
6. In another fight, reach the door controls and inspect the routes. If clear,
   close the security door, refresh, then reopen on a later turn. Expect a
   blocked passage while closed, one Action and one `security_door` event
   per operation. If an actor blocks the route, report what happened. Finish
   without collecting the file in combat and check the original **Secure the
   evidence** choice after the fight.
7. Repeat the peaceful route from step 9 of the original test. Expect zero
   staging, encounter and interaction requests, one settlement and no report.

Report each check as passed, failed or unobserved. Include campaign links,
rounds, before/after/refresh values, relevant HTTP statuses and Journal lines.
Do not include headers, credentials or complete request bodies.

## Boundaries

The new actions apply only to newly staged Quiet Inquiry offices. Other ordinary
Job encounters keep their existing behavior. General item looting, automatic
peaceful Life scene staging, arbitrary prose-to-map conversion, multi-floor
buildings and final artwork remain separate work.
