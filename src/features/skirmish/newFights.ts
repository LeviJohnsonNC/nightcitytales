import { findMission, LIFE_FIGHT, type AuthoredScene, type PlanNow } from "@/engine";
import { readLoads } from "@/features/campaign/gunLoads";
import { readyToFight } from "@/features/campaign/homeReady";
import { readInjury } from "@/features/campaign/injury";
import type { FullCampaign, FullCharacter } from "@/lib/backend";

/** Which way the game's fights are fought.
 *
 * The old board, its rules and its tests are all still here, and a fight that was started on
 * them is finished on them. To go back for good, turn this off. To go back in one browser,
 * open the game once with `?fights=old` on the end of its address (`?fights=new` undoes it). */
const NEW_FIGHTS = true;
const KEY = "nct-fights";

export function newFights(): boolean {
  if (typeof window === "undefined") return NEW_FIGHTS;
  try {
    const said = new URLSearchParams(window.location.search).get("fights");
    if (said === "old" || said === "new") window.localStorage.setItem(KEY, said);
    const kept = window.localStorage.getItem(KEY);
    return kept ? kept === "new" : NEW_FIGHTS;
  } catch {
    return NEW_FIGHTS;
  }
}

/** Whether there is nothing to a fight but the people in it. A job with something of its own
 * on the map (a van to mend, a file to take, somebody to walk out) is still played on the old
 * board, which is the one that knows about those. */
export function isPlainFight(scene: AuthoredScene, missionId: string | null = null): boolean {
  if (scene.template === LIFE_FIGHT) return true;
  const mission = findMission(missionId);
  const { context, layout } = scene;
  const on = layout.arena.environment;
  return !!(
    scene.template === "adventure-composition" &&
    on &&
    !on.manifest &&
    !on.garageHoldout &&
    !on.extraction &&
    !context?.evidence &&
    !context?.evacuation &&
    !mission?.retrieval &&
    !mission?.extraction &&
    !mission?.investigation
  );
}

/** What starts one of them the new way: the player's own body, chrome and all. Nothing, when
 * this is one for the old board. */
export function theNewWay(
  scene: AuthoredScene,
  full: Pick<FullCampaign, "cyberware" | "flags" | "campaign">,
  character: Pick<FullCharacter, "character" | "roleAbility">,
  jump?: "first" | "late",
  /** What a story's own fight is about, and who does as the player says in it. */
  about?: { plan?: PlanNow | null; mate?: string },
) {
  if (!newFights() || !isPlainFight(scene, full.campaign.current_mission_id)) return {};
  const ready = readyToFight(full, character);
  return {
    skirmish: {
      cyberware: full.cyberware,
      injury: readInjury(full.flags)?.part ?? null,
      loads: readLoads(full.flags),
      ...(ready && { ready }),
      ...(jump && { jump }),
      ...(about?.plan && { plan: about.plan }),
      ...(about?.mate && { mate: about.mate }),
    },
  };
}
