/**
 * Backend adapter for encounters (the combat turn loop). Like every module in
 * /src/lib/backend, the only layer allowed to touch the Cloud client.
 */
import { backendClient } from "./client";
import type { Encounter, EncounterCombatant, EncounterUpdate, FullEncounter, Json } from "./types";

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/**
 * Payload for the start_encounter RPC. The engine (startEncounter) has already
 * rolled initiative and assigned each combatant a UUID id, so this is pure
 * persistence.
 */
export type StartEncounterPayload = {
  campaign_id: string;
  name?: string;
  beat_id?: string | null;
  active_index?: number;
  order_ids: string[];
  /** Key from the engine's closed ARENAS list; null reads as open ground. */
  arena?: string | null;
  layout?: Json;
  lifecycle_version: 1;
  command_id: string;
  expected_origin: { phase: string; location: string | null; missionId: string | null };
  scene_source: Json;
  scene_ref: { id: string; revision: number };
  combatants: Array<{
    id: string;
    character_id?: string | null;
    is_player: boolean;
    name: string;
    side: "friendly" | "hostile" | "neutral";
    ref: number;
    body: number;
    hp_max: number;
    hp_current: number;
    seriously_wounded_threshold: number;
    wound_state?: string;
    death_save_penalty?: number;
    sp_head?: number;
    sp_body?: number;
    initiative?: number | null;
    defeated?: boolean;
    data?: Json;
  }>;
};

/**
 * The complete mutable encounter projection. The database writes the fight and
 * the player's long-lived campaign state in one transaction, so a reload can
 * never restore HP from one version of the exchange and armor from another.
 */
export type SaveEncounterPayload = {
  encounter_id: string;
  layout_version?: number;
  lifecycle_version?: 1;
  events?: Json[];
  completion?: { summary: string; data: Json };
  round: number;
  active_index: number;
  order_ids: string[];
  status: string;
  /**
   * Damage taken by each piece of arena cover, keyed by its authored id.
   * Geometry is frozen at entry for snapshot fights and is not sent on saves. The transaction
   * merges this by element-wise maximum rather than replacing it, so a save
   * built on a stale read can never un-damage a wall.
   */
  cover?: Record<string, number>;
  /**
   * The version the caller read. The transaction refuses the write if the row
   * has moved on since — see 20260901000000_encounter_version.sql. Omitting it
   * writes unchecked, which is what a client running an older bundle does.
   */
  version?: number;
  combatants: Array<{
    id: string;
    hp_current: number;
    wound_state: string;
    death_save_penalty: number;
    sp_head: number;
    sp_body: number;
    defeated: boolean;
    initiative: number | null;
    data: Json;
  }>;
  player: {
    hp_current: number;
    wound_state: string;
    mortal_save_failures: number;
    head_inventory_id?: string | null;
    head_sp?: number | null;
    body_inventory_id?: string | null;
    body_sp?: number | null;
  };
};

/** Persist a fight in one transaction. Returns the new encounter id. */
export async function startEncounter(payload: StartEncounterPayload): Promise<string> {
  // The Cloud generator gains this RPC after deployment. Keep the additive
  // pre-deployment contract isolated at the backend boundary.
  const rpc = backendClient.rpc.bind(backendClient) as (
    name: string,
    args: { payload: Json },
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
  const { data, error } = await rpc("start_persisted_scene_encounter", {
    payload: payload as unknown as Json,
  });
  if (error) throw new Error(error.message);
  if (typeof data !== "string") throw new Error("The fight did not start. Try again.");
  return data;
}

/** Persist an exchange and its campaign consequences atomically. */
export async function saveEncounter(payload: SaveEncounterPayload): Promise<void> {
  const args = { payload: payload as unknown as Json };
  if (!payload.completion) {
    const { error } = await backendClient.rpc("save_encounter_state", args);
    if (error) throw new Error(error.message);
    return;
  }
  // The last word of a fight. Sent once more if the answer was lost: it is the same receipt.
  const send = () => backendClient.rpc("record_combat_resolution", args);
  let result = await send();
  if ([0, 502, 503, 504].includes(result.status)) result = await send();
  if (result.error?.code === "PT409") throw new Error("encounter changed");
  unwrap(result);
}

/** A single database snapshot ties actor positions to the same version
 * used by the next command, including if another tab ends the encounter. */
export async function getActiveFight(campaignId: string): Promise<FullEncounter | null> {
  const row = unwrap(
    await backendClient
      .from("encounters")
      .select("*, encounter_combatants(*)")
      .eq("campaign_id", campaignId)
      .eq("status", "active")
      .order("initiative", { referencedTable: "encounter_combatants", ascending: false })
      .maybeSingle<Encounter & { encounter_combatants: EncounterCombatant[] }>(),
  );
  if (!row) return null;
  const { encounter_combatants: combatants, ...encounter } = row;
  return { encounter, combatants };
}

/** An encounter plus its combatants, ordered by initiative (highest first). */
export async function getEncounter(id: string): Promise<FullEncounter | null> {
  const encounterRes = await backendClient
    .from("encounters")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  const encounter = unwrap(encounterRes);
  if (!encounter) return null;

  const combatantsRes = await backendClient
    .from("encounter_combatants")
    .select("*")
    .eq("encounter_id", id)
    .order("initiative", { ascending: false });
  return { encounter, combatants: unwrap(combatantsRes) ?? [] };
}

export async function updateEncounter(id: string, patch: EncounterUpdate): Promise<Encounter> {
  return unwrap(
    await backendClient.from("encounters").update(patch).eq("id", id).select("*").single(),
  );
}
