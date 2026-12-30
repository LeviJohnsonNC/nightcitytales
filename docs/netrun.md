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

## Proposed milestone 2 · One live retrieval

On a quick retrieval, come across a staff reader beside a locked door.
Jack in, open it and get out clean, or risk real HP for the guards' routine.
Back in Life, the door gives way. The player still has to get past the
guards and take the goods. The ordinary route always remains available.

1. **Find an eligible door.** Mark staff-card and keypad entries in
   `open-jobs.json` without changing array order or random draws. Carry that
   marker through `jobFile`. Require a matching room connection on the site's
   actual layout, the character on the near side and an unresolved way in.
   A staffed desk or padlock must never become an electronic lock.
   Count eligible jobs over a fixed sample before shipping. Supply a repeatable
   eligible test save so playtesting doesn't require waiting for a random job.
2. **Use the character's deck.** Check live Interface rank, gear, installed
   alternatives and owned programs across all creation methods. Worm is a
   starter choice, so leave it off the bar when absent. Surface missing gear
   beside the reader. Keep Zap available. Verify rank progression separately
   before changing the current creator warning or IP rules.
3. **Reuse the trial.** Pass the live job, its moves, day, HP, deck and a
   saved dice seed into the existing engine. Keep the tested clock, Hunter
   and reveals. Remove replay and settings from live runs. Use the site's
   own image and its actual room names for the feed and return to Life.
4. **Save each action before revealing it.** Use a versioned campaign receipt,
   recording the next state and dice cursor with HP and any `job_moved`
   changes in one transaction. Reject stale turns and replay duplicate
   requests safely. Resume on reload, block simultaneous Life actions and
   recover failed saves without rerolling. Check the live injury and defeat
   flow before enabling damage. The trial's nonlethal cutoff is provisional.
5. **Show what carried over.** Opening clears `way`. A decoded file teaches
   the `eyes` lead. Only a separate successful bypass clears `eyes`. Route
   noise through existing alarm rules. Show a short return receipt and give
   Life's GM only established facts. No auto-loot or auto-settlement.

**Completion test.** Play a clean exit and a deep run from the same starting
save. Reload mid-roll and after exit. Compare the Life card, HP, alarm, guard
lead and physical access against the ledger. Repeat with a dropped response,
two tabs, a forced disconnect and low HP. Verify one charge per move, no
leaked lead, no stranded player and an ordinary route for ineligible characters.
Recheck desktop and touch, muted and reduced-motion play, and the five scores
above. Require at least 8/10, no zero and no blocker.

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
  holographic d10. The pending result is fixed before playback starts.
  Skipping reveals that same result, including any counterattack.
- No account, campaign writes, live combat, new inventory, GM calls or deployment
  are required. Replaying reuses the dice seed. The temporary checkpoint copies
  the complete state, including the dice cursor.

## Repeatable checks

Run `bun run test src/engine/netrun` for the rules and
`bun run test:browser e2e/netrun.spec.ts e2e/public-routes.spec.ts --grep netrun`
for desktop and touch Chromium. The browser cases include clean and forced
exits, checkpoint restore, audio requests, reduced motion and accessibility.
