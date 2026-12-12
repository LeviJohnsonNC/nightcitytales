# Phase 3 — adventure context to composed encounters

Normal Job `start_encounter` actions now use the shared composer for supported
locations. The GM supplies public facts from the current beat and conversation;
it cannot supply coordinates, collision geometry, rotations or combat statistics.
Authored `Beat.scene` facts take precedence over a model proposal. Existing saved
scenes take precedence over both. The model prompt is version 2.17.0.

## What reaches the board

- Location type chooses one of the seven existing recipes. If omitted, known
  arena keys map to a recipe. Unsupported arenas such as rooftops keep their
  original authored layout; they are not relabeled as another location.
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
omitted. **Secure the evidence** opens the file and reveals its signatures.

When the GM proposes a fight, the engine keeps the Job's crew and profiles, the
neutral source and the office. A simultaneous request to advance the beat cannot
skip the fight. If staging succeeded but entry failed, **Resume combat entry**
uses the saved layout and combat goal on the same active Job beat. Older manifests
can omit the goal. No new migration is required.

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
disposable PostgreSQL 16. The [regression test](../src/features/scenes/__tests__/quietInquiry.test.tsx)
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

## Boundaries

Composition currently occurs when an ordinary Job encounter starts. This does not
add automatic scene staging on every peaceful Life turn, arbitrary prose-to-map
conversion, procedural multi-floor buildings, interactive doors, new enemy goals,
or story-object interaction/loot mechanics. Final artwork remains a separate pass.
