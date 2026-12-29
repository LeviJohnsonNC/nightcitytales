/** Time from Enter Night City. The two holds are a wide city while filing,
 * and the inside of the chosen home while the writing comes in. */
export type Beat = "city" | "pin" | "roof" | "room" | "hold";
export const CITY_END_MS = 720;
export const SEARCH_END_MS = 1500;
export const ROOF_MS = 3200;
export const DIVE_END_MS = 4600;
/** Leave a frame or two for the browser to lay out all four doors. */
export const CHOICES_MS = 6900;

export function beatAt(ms: number): Beat {
  if (ms < SEARCH_END_MS) return "city";
  if (ms < ROOF_MS) return "pin";
  if (ms < DIVE_END_MS) return "roof";
  return ms < CHOICES_MS ? "room" : "hold";
}

/** No imaginary destination if the save is late. Once it arrives, catch
 * up to the press so a slow save never incurs a second seven-second wait. */
export function virtualTime(realMs: number, hasFacts: boolean): number {
  return hasFacts ? realMs : Math.min(realMs, CITY_END_MS);
}

/** Smooth in and out, 0 to 1. */
export function ease(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/** The population shown at a moment, falling through `counts` (each a step of the search). */
export function populationAt(ms: number, total: number, counts: number[]): number {
  if (ms < CITY_END_MS || counts.length === 0) return total;
  const span = (SEARCH_END_MS - CITY_END_MS) / counts.length;
  const into = ms - CITY_END_MS;
  const stepIndex = Math.min(counts.length - 1, Math.floor(into / span));
  const t = ease(Math.min(1, (into - stepIndex * span) / (span * 0.7)));
  const from = stepIndex === 0 ? total : counts[stepIndex - 1]!;
  const to = counts[stepIndex]!;
  // Geometric, so it falls fast and then lingers on the small numbers.
  const value = from * Math.pow(Math.max(to, 1) / Math.max(from, 1), t);
  return ms >= SEARCH_END_MS ? counts[counts.length - 1]! : Math.max(1, Math.round(value));
}
