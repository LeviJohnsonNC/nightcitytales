/** What each kind of thing does to somebody it puts down: how it pushes them (on past, across,
 * and up), at what height, and how much of them goes with it. */
import type { V } from "@/features/play/people/frames";
import { ease } from "./script";

/** Hit fast, let the instant of separation hang, then let gravity
 * catch up before they meet the floor. Time since the hit in story ms. */
export function fallRate(ms: number) {
  if (ms < 86) return 0.56 - 0.38 * ease.both(ms / 86);
  return 0.18 + 0.82 * ease.both(Math.min(1, (ms - 86) / 242));
}

export type Fall = {
  push: V;
  at: number;
  slack: number;
  reach: number;
  spin: number;
  jolt: number;
};
export const FALLS = {
  /** Straight down where they stood, with nobody in it any more. */
  head: { push: [0.5, 0.4, 0], at: 1.62, slack: 0.12, reach: 0.3, spin: 0, jolt: 0.4 },
  back: { push: [2.6, 0.5, 0.4], at: 1.28, slack: 0.35, reach: 0.36, spin: 2, jolt: 0.75 },
  round: { push: [2, 1.4, 0.4], at: 1.28, slack: 0.5, reach: 0.4, spin: 6, jolt: 0.9 },
  double: { push: [1.6, 0, 0], at: 0.95, slack: 0.6, reach: 0.25, spin: 0, jolt: 0.7 },
  /** Off their feet. */
  thrown: { push: [6.4, 0, 2.6], at: 1.15, slack: 0.1, reach: 0.6, spin: 2, jolt: 0.9 },
} as const satisfies Record<string, Fall>;
