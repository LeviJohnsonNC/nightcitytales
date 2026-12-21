# One night at Xanadu · campaign milestone 1

**Spoiler-free.** The people, pressure and routes are described only in the
[reviewer packet](xanadu-one-night-reviewer.md). Play first, then read it.

## The connection that was missing

Written from main `1c749f66` before any code changed.

1. **Composer to settlement.** `EveningScene` sends the player's text to
   `eveningTurnFn`. `playEvening` reads the campaign with `read_evening`,
   `resolveEvening` asks the GM for a reading, `prepareEvening` decides what
   can happen, and `commitEvening` writes the evening, clock, cash and one
   `life_action` receipt in one transaction. The write is refused unless
   location, day, minute, cash, ledger sequence and evening revision all still
   match, and refused outright while an encounter is active.
2. **Combat could only arrive from outside.** An active encounter takes the
   screen (`campaignScreen`) and makes `read_evening` refuse, so a late evening
   reply expires. Nothing inside an evening could start one. The reader was told
   to send fights to `outside`, and `EveningPlan` had no word for a challenge.
3. **Neither existing entry fits.**
   - `beginAdventureEncounter` needs a Job, its current beat and its anchor.
   - `stage_authored_scene` sets `campaigns.location_key` from the scene. Called
     late by itself, it would move a player who had already left.
   - Both stage first and roll initiative in a second request from the browser.
     Between the two a player could walk away from a drawn gun.
4. **Control already returns.** The ending receipt keeps the campaign's phase
   and resolves the scene in the same transaction. Life opens again at the same
   place. The evening's own memory never learned that a fight took place, so
   nobody there could have mentioned it.

**So the missing piece is one transaction and one way back.** An escalation the
engine accepts must commit the evening turn, the scene and initiative together,
under the evening's existing guards. The evening must then read the finished
fight's receipt when it next opens.

## Play it

1. Open a campaign you don't mind losing. Everything counts, money and injuries
   included, and a character can die.
2. In Life, open **Map** and travel to **Xanadu** in North Heywood.
3. Choose **Spend the evening**. The button is hidden while a job offer, a roll
   or a call is waiting, so answer that first.
4. Turn **Experimental GM** on. Give yourself a reason to be there and type
   what you do in your own words.

Leave with **Back to Life** whenever you like. Nothing is waiting for you to
find it, and an ordinary night out is a fair way for this to go.

Afterwards, tell us what you chose, where a person surprised you, which decision
the game skipped or asked twice, and what you want to do next.

## What changed

All of it sits behind the Experimental GM switch. Off is the ordinary evening.

- **A plain purchase is its own consent.** Prices show when somebody here
  serves. "I buy Zuzu a soda" buys one at the price shown and lets her decide.
  A price question spends nothing. A quantity, a limit, a condition, a correction, an
  ambiguous item or a different recipient still asks first. A changed price is a
  changed scene and has to be refreshed.
- **Pushing back is something you can do.** The GM decides how somebody takes it,
  from the moves the engine says are legal at that moment. A gun can only come
  out after a threat the player heard and then openly defied, or because the
  player attacked. A line of dialogue alone changes nothing.
- **A fight starts where you are.** `commit_evening_fight` writes the turn, the
  scene and initiative in one transaction under the evening's existing guards.
  The people who were there start at talking distance, and nobody watching
  starts in the line of fire.
- **You can leave.** A fight that began in Life has a marked door. Reach it on
  your turn and go through for free.
- **The evening knows what happened.** It reads the finished fight's receipt.
  People speak from what they saw or heard, never from what they weren't there for.

Reusable parts: `engine/lifeConfrontation.ts` (people and room to battlefield,
and the way out), `engine/eveningTension.ts` (one pressure, its legal moves and
who perceived what), `evening/fight.server.ts` (the crossing). The content is
one entry in `data/atlas/evening-tensions.json`, which stays on the server.

## Publish in this order

1. Confirm the [recovery migration](evening-candidate.md#rollout) is applied.
2. Apply `20261221010000_evening_fight.sql` once. It adds one service-role
   function and alters nothing. Published first, it is harmless.
3. Publish browser and server together. Both halves should report source ID
   `f69d0b40dab7d411`.
4. The switch follows `EVENING_PREVIEW_USER_ID` as before. `*` means every
   signed-in player and any other value must be one Auth user ID.

**Publishing before the migration** leaves the evening working until somebody
draws. That turn is refused, and the player is told it wasn't saved.

**Fallback.** Turn the switch off in the scene, or remove the runtime value for
everybody. A fight already running finishes normally. No data rollback is needed.

## Evidence

Checked at source ID `f69d0b40dab7d411` on 20 December 2026. Raw screenshots,
receipts, scripts and logs are in the owner's private evidence package.

- 6,274 tests in 454 files, types, lint and the production build pass. No private
  character text appears in the browser files.
- Fresh database replay plus a regression that uses a really composed scene. It
  covers a wrong owner, stale scene, travel, wrong place, mismatched roster,
  repeat delivery, evening turns during the fight and a second attempt at it. CI runs it.
- Signed-in browser play in Chromium from identical new saves. Peaceful,
  walk-away and escalation at desktop and phone size passed all 42 checks. The
  fight was reloaded mid-round, then left by the door, fought out and lost
  without dying. Each returned to the same evening with one ending. Another run
  died, and the existing death screen took over.
- A late reply after travel, a double click, a stale tab and two repeat
  deliveries each had no second effect.

## What this does not show

- **No real GM has played this.** There is no OpenAI key in the build
  environment, and the first paid batch needs an agreed ceiling. Every model
  reply above was scripted. Whether the live GM reads unfamiliar intentions well
  and plays people with judgment is the open question.
  [`oneNight.eval.ts`](../evals/evening/oneNight.eval.ts) is ready: 12
  submissions, at most 30 calls, counted before sending, no retries.
- Sign-in and data access used a small local stand-in in front of real
  PostgreSQL 16. Hosted Supabase was not touched. The migration, row security and
  roles were the real ones.
- The walk-away check moved the campaign clock in the database, and the travel
  race moved the location the same way.
- The battlefield is the existing nightclub room. It is not a drawing of the rink.
- A fight here brings no police heat, faction reaction or press yet.
- Losing without dying returns the character to Life mortally wounded, as other
  Life fights already do.
