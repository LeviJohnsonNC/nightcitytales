# Close Contact

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

The enforcer will reach Vehicle bay before Val. You can risk a Hold, move
next to the enforcer and grab them, or reach Val and pull her one square
closer to the pickup. If you grab the enforcer, will you give up your
remaining movement to keep control?

![A second turn after the lookout failed to break free](close-contact/restrain.jpg)

[The grip after a refresh](close-contact/grip.jpg) · [Picking a landing square on a phone](close-contact/shove.jpg)

The desktop captures show a disposable local campaign with deliberately
unequal skills. The phone capture shows the shipping board with a fixed
Redline Motors position. Neither sets the odds for a published encounter.

## How it plays

Open **Contact** from the command bar. Choose someone on a clear adjacent
square and inspect the odds, stakes and any landing options. Cancel for
free. Every confirmation costs **one whole Action**, including a failed
attempt. Any remaining Move is yours. The normal handover rules apply.

| Choice           | What success buys                                                     | What to watch                                                                                             |
| ---------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Grab             | The target spends their next turn trying to break free.               | Moving releases them, even if you come back. If they fail, **Grip** opens your next decision on Restrain. |
| Shove            | Move the target onto one open square next to them.                    | Choose the landing first. You stay put. They keep their next turn.                                        |
| Restrain         | Take the target out of the fight alive, preserving HP and armor.      | Needs a firm grip or serious wound. Losing or tying releases your grip.                                   |
| Demand surrender | An opponent who stands down leaves the fight alive.                   | Requires control, a serious wound or a blocked square immediately behind them.                            |
| Pull clear       | Reposition a teammate or a Last Call worker one open square. No roll. | They keep their own turn. Check the route after landing. A forecast alone never counts as a rescue.       |

A successful action against a watcher spends that watch. A Grab, surrender
or restraint can call off the lookout's interception. Shoving the enforcer
off a contested pickup also frees it. Other people, walls and cover still
matter. Moving a worker does not give a radio order, and removing the last
opponent does not automatically finish an extraction.

In a Job, try **Try something** with “I shove Ganger 2 aside” or “I pull Kit
clear.” These are local previews. A missing target needs a choice and
compound instructions need a rewrite. Check the named person, tactic and
destination before confirming. The preview does not promise extra effects
from the rest of a sentence. The normal GM and Dispatch paths remain
available for other ideas.

## Rules and limits

The [rules file](../src/data/rules/close-contact.json) marks the adaptation.
Grab uses the RED opposed DEX + Brawling check. Both dice can crit, wounds
apply and the defender wins ties. NPCs use their saved combat skill and
DEX, falling back to REF when DEX is absent. The same sides feed the odds
and the roll.

The one-turn struggle, displacement, rescue assist, restraint and surrender
are house rules. A grip lasts through one escape attempt and the player's
next decision at most. Firm control adds 2 to Restrain. Demanding surrender
uses COOL + Persuasion with 2 for leverage against REF + combat skill as a
resolve proxy. These actions spend no Luck. This pass leaves out extended
grapple chains, carrying a captive between scenes, NPC-initiated grabs
and special Role actions. Scripted bystanders such as the dispatcher and
mechanic keep their own movement rules.

## Release and persistence

[#485](https://github.com/LeviJohnsonNC/nightcitytales/pull/485) and
[#486](https://github.com/LeviJohnsonNC/nightcitytales/pull/486) merged.
[The Contact migration](../supabase/migrations/20261214010000_close_contact.sql)
was applied as Drizzle 0034 after Held Actions. The [deployment check](../supabase/replay/verify-combat-deployment.sql)
passed and the hosted playtest reached `record_combat_contact`.
Trust and Consequence only requires a client publish on that release.

The engine checks legality and rolls the contest. The RPC locks the owned
encounter, checks the version, turn and submitted changes, and saves the
Action, contact state, position, outcome and one `combat_contact` receipt
together. A terminal win includes the ending receipt. A matching replay
returns the original receipt. Competing versions and altered commands fail.
An opponent's escape attempt happens later in the ordinary NPC turn save.
The exchange recap is still a separate write. The client remains the rules
authority. This is no guarantee against a modified client.

## Trust and Consequence

The first two published starts covered six opposed outcomes including a tie,
a failed escape, firm grip and a failed restraint. Competing tabs and touch
confirmation worked. A 61% Shove then failed with HTTP 400. Refresh preserved
the prior turn.

The alley start put the player at (6, 2) in storage. The board snapped that
point to (7, 3). When the faster brawler approached (5, 3), the two players
were adjacent on the board but the server saw a different starting square.
Every offered landing had the same problem. Weakening destination validation
would leave the next turn vulnerable to the same mismatch.

- New authored fights put everyone on open squares before the first save
  and opening turn. Frozen scene layouts keep their own strict validation.
- Opening or cancelling Contact writes nothing. Confirming a legal action
  on an old, misaligned roster first saves the **displayed starting positions**
  under the original version. This alignment can persist if Contact then
  fails. It spends nothing. The subsequent Contact transaction owns the
  Action, target change, roll and receipt. A competitor cannot borrow the
  new version. A matching retry returns the saved outcome.
- The grip warning names the cost of losing or tying before a roll. Playback
  distinguishes firm control, release and a living opponent leaving combat.
  The standalone fight now closes from the saved outcome. The armor count
  uses attacks explicitly tied to that encounter and player. Older receipts
  without those identifiers contribute no guessed totals.

### Local verification at `f6fc9582`

Disposable PostgreSQL 16, PostgREST and Chromium with a local auth fixture.
All response interruptions and deliberate rejections were isolated locally.

- [Fresh Brawling start](close-contact/opening-shove.png) via the normal
  launcher. Both initiative orders saved (7, 3) through refresh. A faster
  brawler reached (7, 5). The 61% Shove won 17 to 8 and moved them to (5, 5).
  Dropping the first success produced two identical POSTs and one receipt.
  Refresh showed one spent Action, zero movement used and no alignment save.
- Seeded the reported positions. The old roster aligned once (204) then
  Contact succeeded (200). Shove won 27 to 14 and moved the target to (5, 1).
  A lost response and repeat request left one roll and receipt. On a separate
  aligned checkpoint a forced 400 left the turn and positions intact with
  no receipt. Refresh and a fresh confirmation committed once.
- Emulated touch at 390×844 and 844×390. An aligned Shove won 19 to 18.
  Inspected the [portrait warning](close-contact/grip-risk.png) and
  [landscape warning](close-contact/grip-risk-landscape.png). Restrain at
  73% won 16 to 0. Both survived a lost success response and refresh.
  A [separate seeded debrief](close-contact/armor-recap.png) showed two
  stopped hits and a living, restrained opponent through refresh.
- SQL replay exercised all three offered destinations and a defended Shove.
  Automated turn tests cover the Warehouse pickup, Val's next turn after a
  pull, stopping an interception, a watched route and a witness during
  Luz's exit. These combinations still need a hosted playthrough.

## Original local evidence for #486

Tested implementation `efcabb4f` on PostgreSQL 16, PostgREST and Chromium.
The local campaigns used seeded positions, local test sessions and normal
dice. Only these isolated runs dropped successful HTTP responses.

- **Grab and Restrain.** The first POST committed and its response was
  discarded. The browser resent the identical request. One Grab at 24 vs
  14, one Action, zero metres moved and 5 loaded remained after refresh.
  The lookout spent the next turn trying to escape and lost 13 vs 21.
  Refreshed again. Restrain won 22 vs 16. One ending, two contact receipts,
  35 HP and 4 body SP on the restrained lookout, 40 HP on the player and
  5 loaded remained.
- **Typed Shove.** “I shove Lookout aside and run” could not be confirmed.
  “I shove Lookout aside” required a landing square and confirmation.
  A natural 1 produced a 9–9 tie. The defender stayed put. The retry and
  refresh left one failed receipt and one spent Action.
- **Touch Shove.** On an emulated phone, selected a destination in portrait
  and rotated to landscape to confirm. A 27 vs 6 success moved the lookout
  from (5, 7) to (7, 7). The player stayed at (5, 5). Retry and refresh
  produced one receipt. These local runs used an auth fixture, and the
  development server returned 404 for a music file. Audio was not assessed.
- [SQL regressions](../supabase/replay/combat-move.test.sql) exercise
  legacy and scene saves, rollback after receipt insertion, retries, stale
  versions, occupied squares and one nonlethal close. Engine and turn
  tests cover both
  initiative orders, grip loss, legal destinations, resistance and the
  intervention in Last Call.

## Published retest

The #485–487 agent reported 38 passes, one failure and eight pending checks
in seven completed encounters. The original alley save aligned once (204)
and the brawler defended 25 to 17 (200). One receipt remained. All 15
opposed outcomes and four payments checked out. Both pickup orders,
restraint, surrender and voluntary release worked. The agent scored combat
8.6/10, creative freedom 6.7 and mobile usability 7.4. The new screenshot
collection was lost. Verify landscape controls and grip warnings again.
Physical devices and independent players remain untested.

## Hosted retest

After publishing, refresh the tester's paused disposable second fight if
still available. Use the guardrails below. **Six fresh starts remain** from
the original eight. The resumed fight does not consume one.

1. Inspect each offered landing without spending anything. Confirm one
   Shove before moving. An old off-grid save may send one
   `save_encounter_state` (204) before `record_combat_contact` (200).
   A fresh aligned start should go directly to Contact. Record both
   positions before and after. Expect only the target to move on success
   and neither to move on a loss or tie. Refresh and check the same roll,
   one receipt, one Action, unchanged Move, ammo, HP and SP.
2. In a fresh Brawling start, repeat the opening if initiative allows.
   Check the firm-grip warning before Restrain. A loss or tie must explicitly
   release the grip. Check immediate playback, the next activation and the
   refreshed Journal. Compare a stopped hit with a miss in the standalone
   ending. Record any restraint, surrender or withdrawal.
3. Prioritize the remaining Warehouse, Last Call and Quiet Inquiry scenarios
   below. Track who reaches the objective and on whose turn. Check reactions,
   one settlement per completed Job and refreshed cash and Journal. Cover the
   phone orientations where possible. Leave chance-dependent outcomes pending.
   On a new save error capture the safe response details, refresh once and
   stop that path. Do not resend a request manually.

## Combined hosted playtest

Use the published site in signed-in Chrome. Use fresh disposable campaigns
only, normal dice, zero Luck and Quick playback. Preserve the Network log,
keep tokens private and record campaign links, round, actor, positions,
Action, remaining Move, HP, armor, ammo, Journal rows and relevant POST
statuses before each action, after it and again after refresh. Never edit
a save, replay requests or disrupt hosted traffic. Stop on unintended
execution, a missing endpoint or loss of a save. Mark opportunities that
never arise pending. Use at most eight fresh starts.

1. **First smoke and grip.** In [Close quarters](https://nightcitytales.lovable.app/combat?playtest=melee)
   choose Brawling and create a test campaign. Approach a standing opponent
   on a side-adjacent square. Inspect Contact and cancel. Confirm no spend.
   Grab once. Expect one `record_combat_contact` 200, one receipt, spent
   Action, unchanged remaining Move and ammo. Refresh before moving. On
   success look for a gold link. End turn in place. Record their escape
   roll instead of a normal action. Refresh again. If control held, try
   Restrain. Check HP and armor, the departure label and any ending.
2. **Change your mind.** In another opportunity move after grabbing.
   Check that moving releases the grip and returning does not restore it.
   Try a Shove. Your square, other people, walls and diagonals should be
   unavailable. Confirm a legal landing. On success only the target moves.
   On failure neither moves. After a first Brawling strike verify that
   Contact cannot spend the remaining strike as a fresh Action.
3. **Give them a way out.** Inspect Demand surrender in open ground, then
   with an obstacle directly behind the target, a firm grip or a serious
   wound. Compare the shown modifiers to the roll. Verify any surrender
   preserves HP and SP. If that ends a normal fight, look for one ending.
   In an extraction Job the remaining objective should still be playable.
4. **Rescue.** In [Last Call](https://nightcitytales.lovable.app/combat?playtest=last-call)
   select Redline Motors. Signal a route. Get adjacent to a worker and
   preview Pull clear. Read the forecast, then move the worker. Check that
   no roll or early rescue was recorded. If an interception appears, try
   to interrupt it with Contact or Hold. Check the named pickup and what
   the worker actually does next. Verify payment and Job recap if completed.
5. **Freeform and audience.** In [Quiet Inquiry](https://nightcitytales.lovable.app/combat?playtest=inquiry)
   try a compound plan, then a single named shove through Try something.
   Neither may execute on submission. Cancel. Address a parking notice to
   one guard. Verify the preview identifies that guard. A successful private
   diversion should leave an uninvolved guard's watch intact.
6. **Handover and reactions.** In [Warehouse](https://nightcitytales.lovable.app/combat?playtest=warehouse)
   exhaust movement beside the rack before Take manifest. Expect one pickup,
   one handover unless a free exit is still available, and no double advance
   after refresh. Repeat with some movement left if possible. Check the
   [reaction scenarios](enemy-is-watching.md#make-every-reaction-count)
   when a watch appears. Cross a warned path and track the amber square
   throughout playback. If another watch appears, let it expire without
   crossing. Expect no reaction or charge for expiry.
7. **Phone and competing decisions.** Repeat the landing picker in both
   orientations and both board views. Check Cancel, confirmation, warnings
   and Stop short. In two tabs on the same disposable encounter, open both
   previews, confirm in A and try the stale preview in B if still available.
   Expect a refusal or refresh, one receipt and one Action across the tabs.

Report pass, fail or pending separately. Include the most interesting choice,
any surprise about who acted or where someone landed, and whether a chance to
restrain an opponent felt worth giving up movement for. Separate phone emulation
from a physical device and agent impressions from unfamiliar human play.
