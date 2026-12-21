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
