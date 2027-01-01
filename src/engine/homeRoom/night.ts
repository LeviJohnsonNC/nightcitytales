/** The night at home: how long somebody sleeps, and what the light is doing outside. */
import { advanceClock } from "../clock";
import type { GameClock } from "../campaign";
import { HOME_NIGHT as NIGHT } from "./goods";

/** Only roll on getting into bed. Posing, lying there and waking up never roll. */
export const BEDTIME_SHOUT = "slitherin' on in!";
export const bedtimeShout = (random: () => number) =>
  random() < 1 / NIGHT.shoutOneIn ? BEDTIME_SHOUT : undefined;

/** When somebody who goes to bed now gets up. Early to bed is still up in the morning. */
export function wakeAt(clock: GameClock): GameClock {
  const slept = advanceClock(clock, NIGHT.hours * 60);
  const early = clock.minute >= NIGHT.evening && slept.minute < NIGHT.morning;
  return early ? { day: slept.day, minute: NIGHT.morning } : slept;
}
export const lightAt = (minute: number): "day" | "night" =>
  minute >= NIGHT.dawn && minute < NIGHT.dusk ? "day" : "night";
