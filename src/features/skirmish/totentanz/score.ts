import type { Readout } from "./case";

/** Seconds on the cut. Only staging and cues live here. Nothing depends on
 * the render frame rate and no callback on a camera ever rolls a die. */
export const lengthOf = {
  enter: 11.4,
  win: 6.35,
  split: 5.8,
  warn: 2.9,
  draw: 4.25,
  flee: 2.8,
};
export type Clip = keyof typeof lengthOf;
export type Moment = {
  clip: Clip;
  title?: boolean;
  talk?: boolean;
  /** Local time in the clip and continuous time in the room, seconds. */
  t: number;
  clock: number;
  /** Pin had already left BEFORE this clip began. */
  alone: boolean;
  /** Ember is making the first move, or they're racing her to the exit. */
  first: boolean;
  door: boolean;
};

export function reaction({ now, roll }: Readout): Clip {
  if (now.edge) return "draw";
  if (now.end) return now.end.how === "ran" ? "flee" : "win";
  return roll.result.success ? "split" : "warn";
}
export const ease = (a: number, b: number, t: number) => {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
export const beat = (t: number, a: number, b: number, rise = 0.15, fall = rise) =>
  ease(a, a + rise, t) * (1 - ease(b, b + fall, t));

export function lineAt({ clip, t, alone, first, door, talk }: Moment) {
  if (talk && t < 0.9 && clip !== "draw") return ["Ember", "Easy, Krail."] as const;
  switch (clip) {
    case "enter":
      if (t >= 2.74 && t < 6.18)
        return ["Krail", "I kept the last hand that touched my drink."] as const;
      if (t >= 8.67 && t < 11.15) return ["Ember", "Look me in the eye."] as const;
      break;
    case "win":
      if (t >= 1.38 && t < 3.96)
        return ["Krail", alone ? "Keep the seat." : "Pin. We’re leaving."] as const;
      break;
    case "split":
      if (t >= 1.09 && t < 3.46) return ["Pin", "You’re on your own, Krail."] as const;
      if (t >= 3.96 && t < 5.65) return ["Krail", "Pin?"] as const;
      break;
    case "warn":
      if (t >= 0.941 && t < 2.81) return ["Krail", "That was your chance."] as const;
      break;
    case "draw":
      if (t < 1.58 && !first && !door) return ["Krail", "Time’s up."] as const;
      break;
  }
  return null;
}
