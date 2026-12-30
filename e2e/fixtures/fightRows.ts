import type { LiveEncounter } from "@/features/campaign/encounterState";
import type { FullEncounter } from "@/lib/backend";

/** Serialize a local fixture in the shape read by the campaign client. */
export const fightRows = (live: LiveEncounter): FullEncounter =>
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
