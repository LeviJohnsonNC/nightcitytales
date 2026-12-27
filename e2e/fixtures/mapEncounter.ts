/** Both campaign renderers with an in-memory encounter. The production
 * CampaignFight component selects the correct board from its saved state. */
import { composeLifeFight } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { openFight } from "@/features/skirmish/fightState";
import type { Json } from "@/lib/backend";
import { freshDb } from "@/features/life/__tests__/lifeTurnHarness";

const scene = composeLifeFight({
  id: "map",
  locationKey: "d4",
  name: "Totentanz",
  where: "The dance floor",
  hour: "night",
  fight: {
    against: [{ id: "door", name: "Bouncer", kind: "guard" }],
    others: [],
    crowd: "few",
    wants: "beat",
  },
});
const live = sceneReviewEncounter(scene);
live.state.order = ["player", ...live.state.order.filter((id) => id !== "player")];
live.state.activeIndex = 0;
if (location.search.includes("skirmish")) {
  const db = freshDb({ location: "d4" });
  live.data["player"]!.skirmish = openFight({
    character: db.character,
    vitals: db.vitals,
    inventory: db.inventory,
    cyberware: [],
    injury: null,
    arena: scene.layout.arena,
    state: live.state,
    data: live.data,
    profiles: new Map(scene.actors.flatMap((a) => (a.profile ? [[a.id, a.profile] as const] : []))),
    toKill: false,
    jump: "first",
  }) as unknown as Json;
}
export async function loadLiveEncounter() {
  return live;
}
