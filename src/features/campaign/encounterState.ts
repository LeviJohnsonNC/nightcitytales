/**
 * Persisting a fight. The engine (src/engine/encounter.ts) owns the state
 * transitions; this module loads the rows into engine state and writes the
 * changed combatants back. It never decides anything mechanical.
 */
import {
  battlefieldFor,
  battlefieldResult,
  battlefieldResultText,
  encounterEndEventData,
  readBattlefieldSnapshot,
  readBattlefieldPositions,
  type BattlefieldSnapshot,
  coverDamageFrom,
  type CoverDamage,
  type EncounterState,
  wayOut,
} from "@/engine";
import {
  getActiveFight,
  type Campaign,
  type Json,
  type CampaignEventInsert,
  getEncounter,
  saveEncounter,
  startEncounter as startEncounterRpc,
  type FullEncounter,
  type SaveEncounterPayload,
} from "@/lib/backend";
import {
  combatantDataOf,
  startEncounterPayload,
  stateFromRows,
  type CombatantData,
} from "@/features/play/encounterModel";

export type LiveEncounter = {
  id: string;
  state: EncounterState;
  /** Per-combatant extras (weapon, position, GM key) keyed by combatant id. */
  data: Record<string, CombatantData>;
  /** The ground it is on, frozen as it was when the fight began. */
  layout: BattlefieldSnapshot;
  origin?: Json;
  /**
   * Damage taken by each piece of that arena's cover, keyed by its authored id.
   *
   * Only the damage: where cover stands and what it is made of is authored in
   * engine/battlefield.ts, so a fight in progress cannot disagree with the
   * arena it is being fought on.
   */
  cover: CoverDamage;
  /**
   * The row version this state was read at.
   *
   * Sent back with every save; the transaction refuses the write if the row has
   * moved on since (20260901000000_encounter_version.sql). Positions live in
   * `data`, and a lost update there does not stale a number — it puts a
   * character back on ground they have already left, and every Range DV
   * afterwards is measured from where they are standing.
   */
  version: number;
};

export function liveFrom(full: FullEncounter): LiveEncounter {
  const { encounter } = full;
  const layout = readBattlefieldSnapshot(encounter.layout);
  if (encounter.origin && (encounter.origin as { version?: unknown }).version !== 1)
    throw new Error("Unsupported scene origin. Refresh the game.");
  // Read against the ground it is on: an id it does not have is dropped rather than trusted
  // into a live fight. The database checked shape and sign; identity is this layer's to check.
  const cover = coverDamageFrom(layout.arena, encounter.cover);
  const data: Record<string, CombatantData> = Object.fromEntries(
    full.combatants.map((row) => {
      const stood = (row.data as { position?: unknown } | null)?.position;
      return [row.id, combatantDataOf(row, readBattlefieldPositions(layout, [stood], cover)[0]!)];
    }),
  );
  readBattlefieldPositions(
    layout,
    full.combatants.filter((row) => !row.defeated).map((row) => data[row.id]!.position),
    cover,
  );
  return {
    id: encounter.id,
    state: stateFromRows(full),
    data,
    layout,
    ...(encounter.origin ? { origin: encounter.origin } : {}),
    cover,
    version: encounter.version ?? 0,
  };
}

/** Whether a row is a fight this game can go on with. One kept on the board it used to have
 * has nothing of the new kind on the player's row (`skirmish/fightState.ts`). */
export const goesOn = (full: FullEncounter): boolean =>
  full.combatants.some((c) => c.is_player && (c.data as Partial<CombatantData> | null)?.skirmish);

/** Write a fight that is about to start, and read back what was committed: the same words sent
 * twice are one fight. */
export async function createLiveEncounter(input: {
  campaign: Campaign;
  name: string;
  state: EncounterState;
  data: Record<string, CombatantData>;
  layout: BattlefieldSnapshot;
  sceneSource: Json;
  sceneRef: { id: string; revision: number };
}): Promise<LiveEncounter> {
  const { campaign } = input;
  const id = await startEncounterRpc({
    ...startEncounterPayload(input),
    lifecycle_version: 1,
    command_id: crypto.randomUUID(),
    expected_origin: {
      phase: campaign.phase,
      location: campaign.location_key,
      missionId: campaign.current_mission_id,
    },
    scene_source: input.sceneSource,
    scene_ref: input.sceneRef,
  });
  const persisted = await getEncounter(id);
  if (!persisted) throw new Error("Created encounter could not be loaded. Reload the campaign.");
  return liveFrom(persisted);
}

/**
 * The write refused because somebody else moved the fight on first.
 *
 * Its own type because the caller's answer is specific: re-read and try again,
 * never retry the same payload — the state it was computed from is gone.
 */
export class EncounterChangedError extends Error {
  constructor() {
    super("The fight moved on while that was being sent. Reloading it.");
    this.name = "EncounterChangedError";
  }
}

/** The Postgres message the transaction refuses a stale write with. */
const CHANGED = "encounter changed";

/** Build the completion receipt for a fight that ended. */
export function encounterEndReceipt(live: LiveEncounter) {
  const arena = battlefieldFor(live);
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  const door =
    player && live.state.status === "resolved"
      ? wayOut(arena, live.origin, live.data[player.id]!.position)
      : null;
  const result = battlefieldResult({
    state: live.state,
    ...(door?.reached ? { leftBy: door.label } : {}),
    arena,
    cover: live.cover,
    data: live.data,
  });
  return {
    summary: battlefieldResultText(result),
    data: encounterEndEventData({
      encounterId: live.id,
      status: live.state.status,
      sceneResult: result,
    }) as unknown as Json,
  };
}

export function encounterSavePayload(
  live: LiveEncounter,
  events: CampaignEventInsert[] = [],
): SaveEncounterPayload {
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  if (!player) throw new Error("The encounter has no player combatant.");
  const armor = live.data[player.id]?.armor;
  const payload: SaveEncounterPayload = {
    encounter_id: live.id,
    layout_version: live.layout.version,
    round: live.state.round,
    cover: live.cover,
    active_index: live.state.activeIndex,
    order_ids: live.state.order,
    status: live.state.status,
    combatants: live.state.order.flatMap((id) => {
      const c = live.state.combatants[id];
      if (!c) return [];
      return [
        {
          id,
          hp_current: c.hp,
          wound_state: c.woundState,
          death_save_penalty: c.deathSavePenalty,
          sp_head: c.spHead,
          sp_body: c.spBody,
          defeated: c.defeated,
          initiative: c.initiative,
          data: (live.data[id] ?? {}) as never,
        },
      ];
    }),
    player: {
      hp_current: player.hp,
      wound_state: player.woundState,
      mortal_save_failures: player.deathSavePenalty,
      ...(armor?.headInventoryId
        ? { head_inventory_id: armor.headInventoryId, head_sp: player.spHead }
        : {}),
      ...(armor?.bodyInventoryId
        ? { body_inventory_id: armor.bodyInventoryId, body_sp: player.spBody }
        : {}),
    },
    version: live.version,
  };
  if (live.origin) payload.lifecycle_version = 1;
  if (live.origin || events.length) payload.events = events;
  if (live.state.status !== "active") {
    payload.completion = encounterEndReceipt(live);
  }
  return payload;
}

/**
 * Write the fight and the player's durable campaign state in one transaction.
 *
 * Returns the encounter at its NEW version. Every caller must carry that
 * forward: a sequence that saves more than once — an attack, then the hostile
 * Turns it triggers, then Backup arriving — would otherwise send the same stale
 * token on its second write and refuse itself.
 */
export async function saveLiveEncounter(
  live: LiveEncounter,
  events: CampaignEventInsert[] = [],
): Promise<LiveEncounter> {
  try {
    await saveEncounter(encounterSavePayload(live, events));
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes(CHANGED) || error.message.includes("encounter already completed"))
    ) {
      throw new EncounterChangedError();
    }
    throw error;
  }
  // The transaction sets version to exactly the one it checked plus one, so the
  // caller can advance its own token without a round trip for it.
  return { ...live, version: live.version + 1 };
}
