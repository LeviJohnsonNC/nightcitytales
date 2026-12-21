import type { SceneAttackIntent } from "@/engine";
/**
 * Persisting a fight. The engine (src/engine/encounter.ts) owns the state
 * transitions; this module loads the rows into engine state and writes the
 * changed combatants back. It never decides anything mechanical.
 */
import {
  arenaFor,
  battlefieldFor,
  battlefieldResult,
  battlefieldResultText,
  confrontationExit,
  encounterEndEventData,
  encounterSceneContext,
  type SceneContext,
  readBattlefieldSnapshot,
  readBattlefieldPositions,
  type BattlefieldSnapshot,
  coverDamageFrom,
  placeOnGrid,
  samePoint,
  type Arena,
  type CoverDamage,
  type EncounterState,
} from "@/engine";
import {
  getActiveFight,
  getCampaign,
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
  /** Which of the engine's arenas this fight is happening on. */
  arena: string | null;
  layout?: BattlefieldSnapshot;
  origin?: Json;
  sceneContext?: SceneContext;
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
  /** This version was read from loose metre positions in a pre-grid save. */
  loosePositionVersion?: number;
};

function gridRoster(
  ground: Arena,
  cover: CoverDamage,
  state: EncounterState,
  data: Record<string, CombatantData>,
) {
  const positions = placeOnGrid(
    ground,
    cover,
    state.order.map((id) => ({
      position: data[id]!.position,
      defeated: state.combatants[id]!.defeated,
    })),
  );
  return Object.fromEntries(
    state.order.map((id, i) => [id, { ...data[id]!, position: positions[i]! }]),
  );
}

function liveFrom(full: FullEncounter): LiveEncounter {
  const arena = full.encounter.arena ?? null;
  const layout =
    full.encounter.layout == null ? undefined : readBattlefieldSnapshot(full.encounter.layout);
  if (full.encounter.origin && (full.encounter.origin as { version?: unknown }).version !== 1)
    throw new Error("Unsupported scene origin. Refresh the game.");
  const sceneContext = encounterSceneContext(full.encounter.origin);
  const ground = layout?.arena ?? arenaFor(arena);
  // Read against the authored arena: an id no arena knows is dropped rather
  // than trusted into a live fight. The database validated shape and sign;
  // identity is this layer's to check.
  const cover = coverDamageFrom(ground, full.encounter.cover);
  const state = {
    ...stateFromRows(full),
    ...(ground.environment?.manifest ||
    ground.environment?.garageHoldout ||
    sceneContext?.evacuation ||
    ground.environment?.extraction
      ? { requiresExtraction: true }
      : {}),
  };
  const data: Record<string, CombatantData> = Object.fromEntries(
    full.combatants.map((row) => [row.id, combatantDataOf(row)]),
  );
  const currentLayout = layout && {
    ...layout,
    arena: battlefieldFor({ arena, layout, state, data, sceneContext }),
  };
  const version = full.encounter.version ?? 0;
  const roster = currentLayout ? data : gridRoster(ground, cover, state, data);
  let needsAlignment = false;
  for (const row of full.combatants) {
    if (currentLayout) {
      roster[row.id]!.position = readBattlefieldPositions(
        currentLayout,
        [(row.data as { position?: unknown })?.position],
        cover,
      )[0]!;
    } else {
      const raw = (row.data as { position?: CombatantData["position"] })?.position;
      if (!raw || !samePoint(raw, roster[row.id]!.position)) needsAlignment = true;
    }
  }
  if (currentLayout)
    readBattlefieldPositions(
      currentLayout,
      full.combatants.filter((row) => !row.defeated).map((row) => data[row.id]!.position),
      cover,
    );
  return {
    id: full.encounter.id,
    state,
    data: roster,
    arena,
    ...(layout ? { layout } : {}),
    ...(sceneContext ? { sceneContext } : {}),
    ...(full.encounter.origin ? { origin: full.encounter.origin } : {}),
    cover,
    version,
    ...(needsAlignment ? { loosePositionVersion: version } : {}),
  };
}

/** The campaign's fight in progress, if there is one. */
export async function loadLiveEncounter(campaignId: string): Promise<LiveEncounter | null> {
  const full = await getActiveFight(campaignId);
  return full ? liveFrom(full) : null;
}

/** Persist a freshly rolled encounter and return it as live state. */
export async function createLiveEncounter(input: {
  campaignId: string;
  name: string;
  beatId: string | null;
  characterId: string;
  state: EncounterState;
  data: Record<string, CombatantData>;
  arena: string | null;
  layout?: BattlefieldSnapshot;
  sceneSource?: Json;
  sceneRef?: { id: string; revision: number };
  initiatingIntent?: SceneAttackIntent;
}): Promise<LiveEncounter> {
  const data = input.layout
    ? input.data
    : gridRoster(arenaFor(input.arena), {}, input.state, input.data);
  const payload = startEncounterPayload({ ...input, data });
  if (input.layout) {
    const full = await getCampaign(input.campaignId);
    if (!full) throw new Error("Campaign not found.");
    payload.lifecycle_version = 1;
    payload.command_id = crypto.randomUUID();
    payload.expected_origin = {
      phase: full.campaign.phase,
      location: full.campaign.location_key,
      missionId: full.campaign.current_mission_id,
    };
    if (input.sceneSource) payload.scene_source = input.sceneSource;
    if (
      input.sceneRef &&
      input.beatId &&
      (input.sceneSource as { template?: string } | undefined)?.template === "adventure-composition"
    )
      payload.adventure_beat = input.beatId;
    if (input.sceneRef) payload.scene_ref = input.sceneRef;
    if (input.initiatingIntent) payload.initiating_intent = input.initiatingIntent;
  }
  const id = await startEncounterRpc(payload);
  if (input.layout) {
    // Read the committed state, including on an entry receipt replay.
    const persisted = await getEncounter(id);
    if (!persisted) throw new Error("Created encounter could not be loaded. Reload the campaign.");
    const restored = liveFrom(persisted);
    // Role effects are derived, not stored. Keep the entry caller's calculation
    // on the matching player for the opening NPC turns.
    for (const actor of Object.values(restored.state.combatants)) {
      const source = actor.isPlayer
        ? Object.values(input.state.combatants).find((c) => c.isPlayer)
        : input.state.combatants[actor.id];
      const effects = source?.roleEffects;
      if (effects) actor.roleEffects = effects;
    }
    return restored;
  }
  // A row nobody has saved yet is at the column's default.
  return {
    id,
    state: input.state,
    data,
    arena: input.arena,
    ...(input.layout ? { layout: input.layout } : {}),
    cover: {},
    version: 0,
  };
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
  const won = live.state.status === "friendlies_won";
  // "All down" is no longer true of every win. They may have broken and run,
  // or taken what they came for and gone — and the ledger already carries which
  // it was, line by line. This says only the thing that is true in all three.
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  const door =
    player && live.layout && live.state.status === "resolved"
      ? confrontationExit(
          battlefieldFor(live),
          live.sceneContext,
          live.origin,
          live.data[player.id]!.position,
        )
      : null;
  const result = live.layout
    ? battlefieldResult({
        state: live.state,
        ...(door?.reached ? { leftBy: door.label } : {}),
        evidence: live.sceneContext?.evidence,
        evacuation: live.sceneContext?.evacuation,
        arena: battlefieldFor(live),
        cover: live.cover,
        data: live.data,
      })
    : null;
  const departures = live.state.order.flatMap((id) => {
    const actor = live.state.combatants[id]!;
    const row = live.data[id];
    if (actor.side !== "hostile" || !actor.defeated) return [];
    if (row?.contactOutcome === "restrained") return [actor.name + " is restrained and alive."];
    if (row?.contactOutcome === "surrendered") return [actor.name + " surrendered."];
    return row?.exitCause === "morale" ? [actor.name + " broke and withdrew."] : [];
  });
  const summary = result
    ? battlefieldResultText(result)
    : won
      ? departures.length
        ? [...departures, "The fight is over."].join(" ")
        : "The opposition is finished; the fight is over."
      : "The player is down; the fight is over.";
  return {
    summary,
    data: encounterEndEventData({
      encounterId: live.id,
      status: live.state.status,
      ...(result ? { sceneResult: result } : {}),
    }) as unknown as Json,
  };
}

export function encounterSavePayload(
  live: LiveEncounter,
  ammo: { inventoryId: string; loaded: number } | null = null,
  events: CampaignEventInsert[] = [],
  check?: SaveEncounterPayload["check"],
): SaveEncounterPayload {
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  if (!player) throw new Error("The encounter has no player combatant.");
  const armor = live.data[player.id]?.armor;
  const payload: SaveEncounterPayload = {
    encounter_id: live.id,
    ...(live.layout ? { layout_version: live.layout.version } : {}),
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
          // The "first this Round" marks live on the engine combatant, and the
          // row's `data` is the only column that can hold them. Folded in here
          // so a saved fight reads back knowing whose Spot Weakness and whose
          // Damage Deflection are already spent this Round.
          data: {
            ...live.data[id],
            ...(typeof c.deathSaveRound === "number" ? { deathSaveRound: c.deathSaveRound } : {}),
            ...(typeof c.lastHitRound === "number" ? { lastHitRound: c.lastHitRound } : {}),
            ...(typeof c.lastDamagedRound === "number"
              ? { lastDamagedRound: c.lastDamagedRound }
              : {}),
          } as never,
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
    ...(ammo ? { ammo: { inventory_id: ammo.inventoryId, loaded: ammo.loaded } } : {}),
    ...(check ? { check } : {}),
  };
  if (live.origin) payload.lifecycle_version = 1;
  if (live.origin || events.length) payload.events = events;
  if (live.state.status !== "active") {
    if (live.origin && !live.layout)
      throw new Error("Scene encounter is missing its saved layout.");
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
  ammo: { inventoryId: string; loaded: number } | null = null,
  events: CampaignEventInsert[] = [],
  check?: SaveEncounterPayload["check"],
): Promise<LiveEncounter> {
  try {
    await saveEncounter(encounterSavePayload(live, ammo, events, check));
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
