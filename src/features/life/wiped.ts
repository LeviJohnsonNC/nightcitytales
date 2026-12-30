/** The first thing to go wrong on a job, for somebody who sees to it that nobody noticed. */
import type { LifeBundle } from "./lifeBundleOps";

/** How it reads in the player's own log. */
export const WIPED = "That went wrong, and you wiped the tape. Nobody noticed.";
/** The same, for the Game Master. */
export const WIPED_SAYS =
  "It did not work, and nobody noticed: the player has wiped the tape. Nothing is worse than it was, and they can try the same thing again.";
/** Whether this one is on the house: once a job, for whoever has the card. */
export const wipes = (cards: LifeBundle["cards"], moves: readonly { wiped?: true }[]): boolean =>
  cards.includes("wipe_the_tape") && !moves.some((m) => m.wiped);
