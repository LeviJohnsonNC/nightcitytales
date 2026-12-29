/**
 * When the descent began.
 *
 * The sequence is a pure function of how long it has been since the player
 * pressed "Enter Night City" — not since some component mounted — because three
 * different screens render it in turn (the button's own fade, the route while
 * the campaign loads, the opening itself) and a clock that restarted at each
 * would play the first second three times. Module state, deliberately: it only
 * has to survive a client-side navigation, and a reload that lands on the
 * opening simply starts the descent again from the top.
 *
 * Presentation only. Nothing here touches the campaign.
 */

import type { DescentFacts } from "./descentFacts";

/** A descent armed longer ago than this is somebody else's: start again. */
const FRESH_MS = 120_000;

let armedAt: number | null = null;
let skippedAt: number | null = null;
type Point = { clientX: number; clientY: number };
let skipPoint: Point | null = null;
let saved: { id: string; home: DescentFacts } | null = null;

/** The saved sheet can guide the camera during the campaign read. Never
 * show another campaign's details, even on a rapid back navigation. */
export function carryHome(id: string, home: DescentFacts) {
  saved = { id, home };
}

export function savedHome(id: string) {
  return saved?.id === id && descentArmed() ? saved.home : null;
}

/** A skip belongs to the press, not to one of the screens that displays it. */
export function skipDescent(now = performance.now(), point?: Point) {
  skippedAt = now;
  skipPoint = point ? { clientX: point.clientX, clientY: point.clientY } : null;
}

export function descentSkipped() {
  return skippedAt !== null;
}

/** Only suppress the second tap if a door appeared under the same
 * fingertip. A deliberate tap elsewhere (or after a key) works immediately. */
export function justSkipped(tap: Point, now = performance.now()) {
  return (
    skipPoint !== null &&
    skippedAt !== null &&
    now - skippedAt < 350 &&
    Math.hypot(tap.clientX - skipPoint.clientX, tap.clientY - skipPoint.clientY) < 44
  );
}

/** The player has pressed the button. Everything is measured from now. */
export function armDescent(now: number = performance.now()): void {
  armedAt = now;
  skippedAt = null;
  skipPoint = null;
  saved = null;
}

/** The campaign turned out to be an old one with no opening: nothing to play. */
export function disarmDescent(): void {
  armedAt = null;
  skippedAt = null;
  skipPoint = null;
  saved = null;
}

/** Whether a descent is under way that a screen should carry on drawing. */
export function descentArmed(now: number = performance.now()): boolean {
  return armedAt !== null && now - armedAt <= FRESH_MS;
}

/**
 * Milliseconds since the descent began, arming it now if nothing has. A screen
 * that mounts with no descent under way (a reload, a deep link) starts one.
 */
export function descentElapsed(now: number = performance.now()): number {
  if (armedAt === null || now - armedAt > FRESH_MS) {
    armDescent(now);
    return 0;
  }
  return now - armedAt;
}
