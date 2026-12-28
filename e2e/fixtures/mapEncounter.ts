/** The campaign's own fight screen on a fight that is only in memory. */
import { composeLifeFight } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { openFight } from "@/features/skirmish/fightState";
import type { FullEncounter, Json } from "@/lib/backend";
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

/** The same fight as the rows it is kept in. */
export const getActiveFight = async (): Promise<FullEncounter> =>
  structuredClone({
    encounter: {
      id: live.id,
      status: "active",
      layout: live.layout,
      cover: live.cover,
      round: 1,
      active_index: 0,
      order_ids: live.state.order,
      version: 0,
    },
    combatants: Object.values(live.state.combatants).map((c) => ({
      id: c.id,
      name: c.name,
      is_player: c.isPlayer,
      side: c.side,
      hp_current: c.hp,
      hp_max: c.hpMax,
      wound_state: c.woundState,
      ref: c.ref,
      body: c.body,
      seriously_wounded_threshold: c.seriouslyWoundedThreshold,
      death_save_penalty: c.deathSavePenalty,
      sp_head: c.spHead,
      sp_body: c.spBody,
      initiative: c.initiative,
      defeated: c.defeated,
      data: live.data[c.id],
    })),
  }) as unknown as FullEncounter;
