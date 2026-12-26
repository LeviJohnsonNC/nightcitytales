/**
 * Mission content registry. Authored beat graphs live here; the runtime
 * (engine/mission.ts) walks them.
 *
 * Generated jobs are not registered, because there is nothing to register: a
 * `job-xxxxxxxx` id carries its own seed, so getMission rebuilds it on demand.
 * Callers cannot tell the two apart, which is the point.
 */
import type { Mission } from "../mission";
import { NIGHT_AT_THE_OPERA } from "./nightAtTheOpera";
import { BATTLEFIELD_PLAYTEST } from "./battlefieldPlaytest";
import { LAST_CALL_SITES, lastCallMission, lastCallSite } from "./lastCall";
export * from "./lastCall";
import { GARAGE_HOLDOUT } from "./garageHoldout";
import { WAREHOUSE_MANIFEST } from "./warehouseManifest";
import { jobFromId } from "./generator";
import { STORIES, storyMission } from "../stories";

export { BATTLEFIELD_PLAYTEST, NIGHT_AT_THE_OPERA };
export * from "./warehouseManifest";
export * from "./garageHoldout";
export * from "./generator";
export * from "./investigation";

export const MISSIONS: Record<string, Mission> = {
  [BATTLEFIELD_PLAYTEST.id]: BATTLEFIELD_PLAYTEST,
  [NIGHT_AT_THE_OPERA.id]: NIGHT_AT_THE_OPERA,
  [WAREHOUSE_MANIFEST.id]: WAREHOUSE_MANIFEST,
  [GARAGE_HOLDOUT.id]: GARAGE_HOLDOUT,
  ...Object.fromEntries(
    LAST_CALL_SITES.map((site) => {
      const m = lastCallMission(site);
      return [m.id, m];
    }),
  ),
};

/** Look up a mission by id — authored or generated. Throws if it is neither. */
export function getMission(id: string): Mission {
  const mission = MISSIONS[id];
  if (mission) return mission;
  const story = STORIES.find((s) => s.id === id);
  if (story) return storyMission(story);
  const generated = jobFromId(id);
  if (generated) return generated;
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

/** All registered missions. Generated jobs are not listed — there are 2^32 of them. */
export function listMissions(): Mission[] {
  return Object.values(MISSIONS);
}

export function isAuthoredCombatJob(id: string) {
  return id === WAREHOUSE_MANIFEST.id || id === GARAGE_HOLDOUT.id || !!lastCallSite(id);
}
