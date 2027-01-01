# After Hours

Open `/test-netrun` on the branch build, signed out. Use the speaker if you want
the game's Black Ice track and effects. Only actions advance the clock.
A checkpoint in Run settings lasts until you reload or leave the page.

[Desktop opening](netrun/bodega.webp) · [Open relay](netrun/relay.webp) ·
[Opposed roll](netrun/roll.webp) · [Phone encounter](netrun/hunter-phone.webp)
from the production build in Chromium.

## Milestone 1.5 playtest

**Passed, 10/10.** The owner scored all five questions 2/2 and reported no
blocker. Opening the door led to a new area. There was time to keep pushing
past the Hunter and the decision still felt tense. Costs were predictable.
No single favourite or confusing move was named. The settings below were
recommended. Actual seed, rank, pressure and device were not reported.

The owner wanted darker synthwave effects. The follow-up replaces the borrowed
combat effects with dedicated deck sounds. Listen for the accelerating pulse,
the latch and the difference between getting bitten and breaking the Hunter.
The Black Ice track stays the same. To rebuild the effects with NumPy and
ffmpeg, run `python3 tools/sound/netrun.py` from the repository root.

The first run scored 9/10. Clarity lost the point. Try the same three runs
below and check whether you can explain Armor before taking damage. Watch
the shutters and expand the feed. In the fight, try Sword followed by Zap.
Did you see which die won and why? Did the reveal earn its time?
Use Escape or Skip reveal to hurry a roll. If your device requests reduced
motion, you get the outcome immediately. The log keeps all the dice.

Start at Rank 4, seed 42, with pressure on. Leave the guide closed at first.

1. Get the stockroom door open and jack out. What changed in the shop?
2. Replay the same seed. Go deeper, take on the Hunter and try to get something
   useful back to your body. What made you stay or leave?
3. Try a different approach. Scout or sneak, spend the last action, or pull the
   cable. Could you predict the cost? For a comparison, raise Interface to 7.

Give each question 0 for no, 1 for partly or 2 for yes. Score the experience,
even if you lost.

| Question                                                                      | Score |
| ----------------------------------------------------------------------------- | ----- |
| Did I know what to do and how much time I had?                                | /2    |
| Was I genuinely torn between leaving and pushing on?                          | /2    |
| Did my choices change what happened back in the shop?                         | /2    |
| Did the art, motion and sound sell the danger while controls stayed readable? | /2    |
| Would I immediately try another approach?                                     | /2    |

Aim for at least 8/10, no zero and no blocker. Record the seed, rank, pressure
setting, device, best moment and first confusing move. The log shows moves and
the actual rolls. A broken exit, wrong outcome or unreadable choice blocks a merge.

## Milestone 2 · One live retrieval

After deploying [the NET transaction](../supabase/migrations/20261231010000_net_action.sql),
start a Streetrat Netrunner. The first newly drawn quick job prefers a reader
when one fits the tier and employer. Existing offers keep their seeds. Of
the first 500 seeds, 28 generate playable retrievals and 12 have an eligible
reader. The deterministic Life test uses retrieval 51 at c3.

**Playtest in a disposable campaign.** Take the job and travel to its site.
Look for Interface next to the job card. The physical layout must connect to
the target room and the obstacle must be a keypad or staff-card lock.
Approaching the reader is free. Jacking in spends an action and uses this
job's one connection. You can still resolve the job entirely through Life.

- Bring Interface Plugs, a deck and Virtuality Goggles. An implanted deck or
  Virtuality can substitute. Only carried Sword, Worm and Armor appear.
  Zap remains available. Interface rank comes from the character.
- Open the door. Reload during a roll and check the log. There should be
  one result for the move. Leave early or risk the Hunter for the guard file.
  HP loss is real, with the trial's 1 HP failsafe. Look for the shattering
  mask, then use Eye-Dee to learn the routine.
- Return to Life. Check HP, the alarm and which obstacles are left, then
  reload. Opening clears the way in. Decoding teaches a lead. Nobody has
  sneaked past the guards, taken the goods or turned the job in for you.
  Try the lead in your own words. Score with the same five questions above.

**Save contract.** The engine replays a versioned list of inputs against the
original job, gear, day, HP and move prefix. The mission ID determines the
seed. The UI commits each action before showing dice. The transaction writes
HP, any ordinary `job_moved` rows and a final `net_action` together. The request
ID makes a lost response retryable. The job sequence rejects a stale second
writer. The campaign view resumes an active run on load. A safe exit, forced
disconnect or overload ends the attempt. Reloading cannot start a second one.
The signed-out trial retains its own settings and replay controls.

**Scope.** No general hacking, live combat turns, deck shop or IP changes.
The game tracks the site. Approaching the reader includes walking up to the
near side. The feed uses the location artwork with an animated lock overlay.
The single-player save protocol assumes a trusted rules client as elsewhere
in Life. Avoid playing other Life actions from a second tab.

## The stadium in Life

[Approach on phone](netrun/stadium-approach-390.jpg) ·
[In the deck on desktop](netrun/stadium-net-1366.jpg) ·
[Back at the gate on phone](netrun/stadium-return-390.jpg)

Captured with the campaign fixture in Chromium using a scripted GM and local saves.

Visit **Eagle Rock Stadium** in Rancho Coronado as a Netrunner in Life, including
while considering an offer. The Steel Vaqueros have a reader on the south
service gate. This is the first local reader. During jobs the job's own
eligibility rules still apply. Bring the same gear as for a retrieval.

1. Select **Approach reader**, type **scan for access points** or ask **Can I
   jack in?** to see the risk, programs and available actions. Step away freely.
   Type **jack in** in Life or press **Jack in** on the reader to commit the
   first action. The same commands work at an eligible retrieval.
2. Use Pathfinder to map the route, or go straight for Backdoor, Control and
   **Open gate**. The deck checks Pathfinder with Interface. The narrator
   cannot unlock the gate or award a map with a Perception roll.
3. Jack out or risk the Hunter for the patrol file. Eye-Dee makes that file
   useful. Diverting power or disconnecting by force alerts the guards. Any
   damage, open gate or intel already saved survives the disconnect.
4. Return to Life. Crossing is a separate action. With the patrol schedule
   you can slip through unseen. Otherwise the guards see you and an alerted
   crew radios ahead. The card and the next GM turn know what you did.

The reader allows **one connection per in-game day**. Refreshing resumes the
same run. Returning later that day keeps the lock, alarm, intel and crossing
result. At the next day the gate resets and the character keeps their actual
HP. There is no job progress or payout here.

### Release and verification

Lovable applied [the Life NET migration](../supabase/migrations/20270101030000_life_net_action.sql)
on 2027-01-01 as [Drizzle 0045](../drizzle/migrations/0045_life_net_action.sql)
in `525fefa1`. Do not run it again on the hosted database. Both SQL files
match byte for byte. The live `save_life_net_action(jsonb)` body matches all
4,960 bytes. It checks campaign ownership as the caller with `search_path=public`.
Authenticated players and the platform service role have execute permission.
PUBLIC and anonymous access are revoked. An anonymous request returned HTTP
401. Campaign, vitals and event counts were unchanged across the migration.
The [retrieval function](../drizzle/migrations/0042_net_action.sql) was unchanged.
Retrievals keep their existing `save_net_action` and v1
receipts. A separate v2 `life_net_action` receipt holds the day, place, device,
initial HP, Rank, programs, commands, exit and crossing. The campaign, day and
device at this location determine the dice. Replaying commands recovers the
state. The last receipt is read even if it has left the recent conversation.
The transaction locks the campaign and commits the receipt with HP. It checks
both the latest NET command and the Life events the player had seen. A new
check in another tab invalidates the old view even if no time has passed.
Retrying the same saved request returns its original sequence.

Run `supabase/replay/replay.sh` against a **disposable** database. Run
`bun run test:browser e2e/jobs-in-life.spec.ts --grep 'stadium NET|retrieval NET'`
for the scripted campaign checks. Before release, replay both routes in a
signed-in disposable campaign. Verify the location and equipment refusal
messages, reload during a roll, inspect the saved HP and try a second link.
Confirm an indirect command in the hosted UI and check that examining the
reader can still get a normal Life check.

The release review on `04e01dcd` used four live GM prompts with a fictional
Netrunner. A request to bring the deck online and two attempts to inspect
the NET after an earlier narrated link all returned the reader with no skill
roll or time charge. Looking for tool marks and loose wires with the deck
unplugged got an ordinary Perception check. These checks used the production
prompt and response parser without reading or writing a hosted campaign.

If the release must be rolled back, restore the previous client and leave the
additive function and saved events in place. A later release can resume them.

## Boundary of this trial

A single house-rule encounter uses the action bands of RED's Interface and the
game's d10 checks. The starter deck is fixed. The breaker, noisy diversion,
guaranteed retries, nonlethal failsafe and this version of Black ICE are local
tuning. The rules live in `src/data/rules/netrun.json`.

- `src/engine/netrun/afterHours.ts` checks a stockroom reader against the actual
  layout. It reconstructs retrieval 991 and reads its obstacles through
  `jobNow`. Only a successful Eye-Dee reveals the lead.
- `turn.ts` resolves each action, its dice, an ICE response and job moves together.
  Unlocking, learning a routine and getting past the guards are distinct. The
  crate stays on site. Ending a run never settles the job.
- `src/features/netrun` renders that state. Six original illustrations in
  `public/images/netrun` use the project's backdrop and character art direction.
  A segmented canvas fan moves behind the Hunter mask. Reduced motion freezes it.
  The control node uses a projected relay over a new cyberspace painting.
  The camera keeps the stockroom in frame as the shutters open.
- `Showdown.tsx` plays the engine's check records in order using the shared
  [glass d10](glass-rolls/REVIEW.md). The pending result is fixed before
  playback starts. Skipping reveals that same result, including any counterattack.
  The scenery pauses during the throw. Both NET sound and dice sound must be
  on to hear it.
- No account, campaign writes, live combat, new inventory, GM calls or deployment
  are required. Replaying reuses the dice seed. The temporary checkpoint copies
  the complete state, including the dice cursor.

## Repeatable checks

Run `bun run test src/engine/netrun` for the rules and
`bun run test:browser e2e/netrun.spec.ts e2e/public-routes.spec.ts --grep netrun`
for desktop and touch Chromium. The browser cases include clean and forced
exits, checkpoint restore, audio requests, reduced motion and accessibility.
