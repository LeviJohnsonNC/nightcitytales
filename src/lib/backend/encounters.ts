/**
 * Backend adapter for encounters (the combat turn loop). Like every module in
 * /src/lib/backend, the only layer allowed to touch the Cloud client.
 */
import { readAttackEventData, type HeldAttack } from "@/engine";
import type { BackupCall, Signal, SkillCheckResult } from "@/engine";
import type { DispatchExit, DispatchMove } from "@/engine/dispatch";
import type { DecoyPlan } from "@/engine/evacuationDecoy";
import { backendClient } from "./client";
import type {
  CampaignEventInsert,
  Encounter,
  EncounterCombatant,
  EncounterCombatantInsert,
  EncounterCombatantUpdate,
  EncounterUpdate,
  FullEncounter,
  Json,
  MissionProgressInsert,
} from "./types";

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
  lifecycle_version?: 1;
  command_id?: string;
  expected_origin?: { phase: string; location: string | null; missionId: string | null };
  scene_source?: Json;
  scene_ref?: { id: string; revision: number };
  adventure_beat?: string;
  initiating_intent?: Json;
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
  ammo?: { inventory_id: string; loaded: number } | null;
  check?: { event: CampaignEventInsert; expectedLuck: number | null };
};

/** Persist a fight in one transaction. Returns the new encounter id. */
export async function startEncounter(payload: StartEncounterPayload): Promise<string> {
  // The Cloud generator gains this RPC after deployment. Keep the additive
  // pre-deployment contract isolated at the backend boundary.
  const rpc = backendClient.rpc.bind(backendClient) as (
    name: string,
    args: { payload: Json },
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
  const { data, error } = await rpc(
    payload.adventure_beat
      ? "start_adventure_scene_encounter"
      : payload.scene_ref
        ? payload.initiating_intent
          ? "start_scene_attack_encounter"
          : "start_persisted_scene_encounter"
        : payload.lifecycle_version
          ? "start_scene_encounter"
          : payload.layout
            ? "start_snapshot_encounter"
            : "start_encounter",
    { payload: payload as unknown as Json },
  );
  if (error) throw new Error(error.message);
  if (typeof data !== "string") {
    throw new Error("start_encounter did not return an encounter id.");
  }
  return data;
}

/** Persist an exchange and its campaign consequences atomically. */
export async function saveEncounter(payload: SaveEncounterPayload): Promise<void> {
  if (payload.check) {
    const rpc = backendClient.rpc.bind(backendClient) as (
      name: "record_combat_check",
      args: { payload: Json },
    ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
    const { data, error } = await rpc("record_combat_check", {
      payload: payload as unknown as Json,
    });
    if (error) throw new Error(error.message);
    if (data !== true) throw new Error("encounter changed");
    return;
  }
  if (
    heldRelease(payload) ||
    payload.completion ||
    (!payload.lifecycle_version && payload.events?.length)
  ) {
    const outcome = await sendCombatResolution(payload);
    if (outcome.error?.code === "PT409") throw new Error("encounter changed");
    unwrap(outcome);
    return;
  }
  const { error } = await backendClient.rpc("save_encounter_state", {
    payload: payload as unknown as Json,
  });
  if (error) throw new Error(error.message);
}

export type DeathSaveCommand = {
  commandId: string;
  event: CampaignEventInsert;
  exchange: string;
  campaignEnding?: string;
  missionFailure?: { updatedAt: string | null; progress: MissionProgressInsert };
};

async function sendCombatResolution(
  payload: SaveEncounterPayload & { deathSave?: DeathSaveCommand },
) {
  const send = () =>
    backendClient.rpc(heldRelease(payload) ? "resolve_held_attack" : "record_combat_resolution", {
      payload: payload as unknown as Json,
    });
  let result = await send();
  if ([0, 502, 503, 504].includes(result.status)) result = await send();
  return result;
}

export async function recordCombatDeathSave(
  payload: SaveEncounterPayload & { deathSave: DeathSaveCommand },
) {
  const result = await sendCombatResolution(payload);
  if (result.error?.code === "PT409") return null;
  const outcome = unwrap(result);
  if (
    !outcome ||
    typeof outcome !== "object" ||
    Array.isArray(outcome) ||
    typeof outcome["current"] !== "boolean" ||
    !outcome["receipt"]
  ) {
    throw new Error("Missing Death Save receipt.");
  }
  return { current: outcome["current"], receipt: outcome["receipt"] };
}

/** Retain the original roll if the response is lost after the server commits. */
export async function recordCombatAttack(
  payload: SaveEncounterPayload & {
    attack: {
      commandId: string;
      event: CampaignEventInsert;
      luckSpent: number;
      expectedLuck: number | null;
      weaponItemId: string;
      expectedLoaded: number | null;
    };
  },
) {
  const send = () =>
    backendClient.rpc("record_combat_attack", { payload: payload as unknown as Json });
  let result = await send();
  if ([0, 502, 503, 504].includes(result.status)) result = await send();
  if (result.error?.code === "PT409") return null;
  const outcome = unwrap(result);
  if (
    !outcome ||
    typeof outcome !== "object" ||
    Array.isArray(outcome) ||
    typeof outcome["current"] !== "boolean" ||
    !outcome["receipt"]
  ) {
    throw new Error("Missing combat attack receipt.");
  }
  return { current: outcome["current"], receipt: outcome["receipt"] };
}

function heldRelease(payload: SaveEncounterPayload) {
  return payload.events?.some((event) => {
    if (!event || typeof event !== "object" || Array.isArray(event) || event["type"] !== "attack")
      return false;
    const attack = readAttackEventData(event["data"]);
    return attack?.playerAttack && attack.reaction;
  });
}

/** A repeated legacy command may have already checkpointed its grid AND
 * committed Contact. Only the RPC can verify the exact payload fingerprint. */
export async function hasContactReceipt(campaignId: string, commandId: string) {
  return !!unwrap(
    await backendClient
      .from("campaign_events")
      .select("id")
      .eq("campaign_id", campaignId)
      .eq("type", "combat_contact")
      .eq("id", commandId)
      .maybeSingle(),
  );
}

export async function recordCombatContact(
  payload: SaveEncounterPayload & { contact: { commandId: string; event: CampaignEventInsert } },
) {
  const send = () =>
    backendClient.rpc("record_combat_contact", { payload: payload as unknown as Json });
  let result = await send();
  if ([0, 502, 503, 504].includes(result.status)) result = await send();
  if (result.error?.code === "PT409") return null;
  if (result.error?.message === "invalid contact destination")
    throw new Error(
      "That landing square was refused. No Action spent. Reopen Contact to choose another square.",
    );
  if (result.error?.message === "invalid close contact")
    throw new Error(
      "The saved fight didn’t match the Contact preview. No Action spent. Check the refreshed board before trying again.",
    );
  const outcome = unwrap(result);
  if (
    !outcome ||
    typeof outcome !== "object" ||
    Array.isArray(outcome) ||
    typeof outcome["current"] !== "boolean" ||
    !outcome["receipt"]
  )
    throw new Error("Missing Close Contact receipt.");
  return { current: outcome["current"], receipt: outcome["receipt"] };
}

export async function recordCombatHold(payload: {
  encounter_id: string;
  version: number;
  hold: HeldAttack;
  commandId: string;
  summary: string;
  beatId: string | null;
}) {
  const send = () =>
    backendClient.rpc("record_combat_hold", { payload: payload as unknown as Json });
  let result = await send();
  if ([0, 502, 503, 504].includes(result.status)) result = await send();
  if (result.error?.code === "PT409") return null;
  const outcome = unwrap(result);
  if (
    !outcome ||
    typeof outcome !== "object" ||
    Array.isArray(outcome) ||
    typeof outcome["current"] !== "boolean" ||
    !outcome["receipt"]
  )
    throw new Error("Missing Hold Action receipt.");
  return { current: outcome["current"], receipt: outcome["receipt"] };
}

/** Keep the original destination and path when the acknowledgment is lost. */
export async function recordCombatMove(
  payload: SaveEncounterPayload & { move: { commandId: string; event: CampaignEventInsert } },
) {
  const send = () =>
    backendClient.rpc("record_combat_move", { payload: payload as unknown as Json });
  let result = await send();
  if ([0, 502, 503, 504].includes(result.status)) result = await send();
  if (result.error?.code === "PT409") return null;
  const outcome = unwrap(result);
  if (
    !outcome ||
    typeof outcome !== "object" ||
    Array.isArray(outcome) ||
    typeof outcome["current"] !== "boolean" ||
    !outcome["receipt"]
  ) {
    throw new Error("Missing combat movement receipt.");
  }
  return { current: outcome["current"], receipt: outcome["receipt"] };
}

/** The Journal receipt ID identifies one click, including a retry after a lost response. */
export async function recordCombatReload(
  payload: SaveEncounterPayload & {
    reload: {
      commandId: string;
      expectedLoaded: number | null;
      reserves: { id: string; itemId: string; before: number; after: number }[];
      data: { itemId: string; rounds: number; loaded: number };
      summary: string;
    };
  },
) {
  const result = await backendClient.rpc("record_combat_reload", {
    payload: payload as unknown as Json,
  });
  if (result.error?.code === "PT409") return null;
  const outcome = unwrap(result);
  if (
    !outcome ||
    typeof outcome !== "object" ||
    Array.isArray(outcome) ||
    typeof outcome["summary"] !== "string" ||
    typeof outcome["current"] !== "boolean"
  ) {
    throw new Error("Missing combat reload receipt.");
  }
  return { summary: outcome["summary"], current: outcome["current"] };
}

export type BackupCallCommand = {
  campaignId: string;
  commandId: string;
  lastCallId: string | null;
  context: { phase: string; missionId: string | null; location: string | null };
  beatId: string | null;
  encounter: SaveEncounterPayload | null;
  pending: { tierName: string; arrivesOnRound: number; groups: number } | null;
  summary: string;
  roll: BackupCall;
};

export async function recordBackupCall(payload: BackupCallCommand) {
  const send = () =>
    backendClient.rpc("record_backup_call", { payload: payload as unknown as Json });
  let result = await send();
  if ([0, 502, 503, 504].includes(result.status)) result = await send();
  if (result.error?.code === "PT409") return null;
  const outcome = unwrap(result);
  if (
    !outcome ||
    typeof outcome !== "object" ||
    Array.isArray(outcome) ||
    typeof outcome["current"] !== "boolean" ||
    typeof outcome["created"] !== "boolean" ||
    typeof outcome["summary"] !== "string"
  ) {
    throw new Error("Missing Backup call receipt.");
  }
  return { current: outcome["current"], created: outcome["created"], summary: outcome["summary"] };
}

export type BackupArrivalCommand = {
  commandId: string;
  pending: { tierName: string; arrivesOnRound: number; groups: number; callId?: string };
  recruits: Omit<EncounterCombatantInsert, "encounter_id">[];
  summary: string;
  beatId?: string;
  handoverRound?: number;
};

/** Resend the exact initiative and placement if the arrival response is lost. */
export async function recordBackupArrival(
  payload: SaveEncounterPayload & { arrival: BackupArrivalCommand },
) {
  const send = () =>
    backendClient.rpc(heldRelease(payload) ? "resolve_held_attack" : "record_backup_arrival", {
      payload: payload as unknown as Json,
    });
  let result = await send();
  if ([0, 502, 503, 504].includes(result.status)) result = await send();
  if (result.error?.code === "PT409") return null;
  const outcome = unwrap(result);
  if (
    !outcome ||
    typeof outcome !== "object" ||
    Array.isArray(outcome) ||
    typeof outcome["current"] !== "boolean" ||
    typeof outcome["summary"] !== "string"
  ) {
    throw new Error("Missing Backup arrival receipt.");
  }
  return { current: outcome["current"], summary: outcome["summary"] };
}

/** The active encounter for a campaign, if a fight is in progress. */
export async function getActiveEncounter(campaignId: string): Promise<Encounter | null> {
  const res = await backendClient
    .from("encounters")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("status", "active")
    .maybeSingle();
  return unwrap(res);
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

export async function updateCombatant(
  id: string,
  patch: EncounterCombatantUpdate,
): Promise<EncounterCombatant> {
  return unwrap(
    await backendClient
      .from("encounter_combatants")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single(),
  );
}

type SceneInteractionPayload = {
  encounter_id: string;
  version: number;
  commandId: string;
  turn: Json;
} & (
  | { command: "secure" | "open" | "close" | Signal }
  | {
      command: "dispatch";
      action: DispatchMove;
      exit?: DispatchExit;
      skillId: string;
      observers: string[];
      roll: SkillCheckResult;
      expectedLuck: number | null;
      luckSpent: number;
    }
  | (DecoyPlan & {
      command: "decoy";
      roll: SkillCheckResult;
      expectedLuck: number | null;
      luckSpent: number;
    })
);

/** Keep the command ID, turn snapshot and original dice across a lost acknowledgement. */
export async function recordSceneInteraction(payload: SceneInteractionPayload) {
  const send = () => backendClient.rpc("record_scene_interaction", { payload });
  let result = await send();
  if ([0, 502, 503, 504].includes(result.status)) result = await send();
  if (result.error?.code === "PT409") return null;
  const outcome = unwrap(result);
  const receipt =
    outcome && typeof outcome === "object" && !Array.isArray(outcome) ? outcome["receipt"] : null;
  if (
    !outcome ||
    typeof outcome !== "object" ||
    Array.isArray(outcome) ||
    typeof outcome["current"] !== "boolean" ||
    !receipt ||
    typeof receipt !== "object" ||
    Array.isArray(receipt) ||
    receipt["id"] !== payload.commandId ||
    typeof receipt["summary"] !== "string"
  )
    throw new Error("Missing scene interaction receipt.");
  const data = receipt["data"];
  const reaction =
    data && typeof data === "object" && !Array.isArray(data) ? data["reaction"] : null;
  return {
    current: outcome["current"],
    receipt,
    line: typeof reaction === "string" ? reaction : receipt["summary"],
  };
}
