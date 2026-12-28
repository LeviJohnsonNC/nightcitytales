/**
 * What a mission id means.
 *
 * Nothing is registered: a story is found by its id, a job the game put together carries the
 * numbers it was built from in its own, and one of the jobs the game used to have comes back
 * as a name and nothing else. Callers cannot tell them apart, which is the point.
 */
import type { Mission } from "../mission";
import { BATTLEFIELD_PLAYTEST } from "./battlefieldPlaytest";
import { jobFromId } from "./generator";
import { retiredFromId } from "./retired";
import { storyMission, storyOf } from "../stories";

export { BATTLEFIELD_PLAYTEST };
export * from "./generator";
export * from "./investigation";
export * from "./lastCall";

/** Look up a mission by id — authored or generated. Throws if it is neither. */
export function getMission(id: string): Mission {
  if (id === BATTLEFIELD_PLAYTEST.id) return BATTLEFIELD_PLAYTEST;
  const story = storyOf(id);
  if (story) return storyMission(story);
  const known = jobFromId(id) ?? retiredFromId(id);
  if (known) return known;
  throw new Error(`No registered mission "${id}".`);
}

/**
 * The same lookup, for callers that would rather have nothing than an
 * exception.
 *
 * getMission throws because a play loop that has lost its mission is broken and
 * should say so loudly. But some callers only want to KNOW something about the
 * job if it happens to be knowable — where it was, for instance, so the place
 * can remember it — and a missing mission there should not take a settlement
 * down with it.
 */
export function findMission(id: string | null | undefined): Mission | null {
  if (!id) return null;
  try {
    return getMission(id);
  } catch {
    return null;
  }
}
