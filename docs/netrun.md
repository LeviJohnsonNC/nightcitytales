# After Hours

Open `/test-netrun` on the branch build, signed out. Use the speaker if you want
the game's Black Ice track and effects. Only actions advance the clock.
A checkpoint in Run settings lasts until you reload or leave the page.

[Desktop opening](netrun/bodega.webp) · [Open relay](netrun/relay.webp) ·
[Opposed roll](netrun/roll.webp) · [Phone encounter](netrun/hunter-phone.webp)
from the production build in Chromium.

## Milestone 1.5 playtest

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
