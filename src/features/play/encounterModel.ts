/**
 * Between a fight's rows and the engine: who is in it, where they stand, what they wear and
 * how they look. The fight itself is `features/skirmish`, which is kept whole on the player's
 * row (`data.skirmish`); the rest of a row is what settlement, the ledger and the board's
 * people are read from.
 */
import { savedLikeness, lookAnswer as answer } from "@/engine/likeness";
import { IDENTITY_KEY, readIdentity } from "@/engine/identity";
import {
  fullLook,
  lookForProfile,
  playerLook,
  readPersonLook,
  type PersonLook,
} from "@/engine/personLook";
import {
  getArmor,
  platingSp,
  threatFor,
  woundStateFor,
  type Arena,
  type AuthoredScene,
  type BattlefieldSnapshot,
  type Combatant,
  type EncounterState,
  type Point,
  type WoundStateCode,
} from "@/engine";
import type {
  Campaign,
  CampaignInventoryItem,
  CampaignVitals,
  Encounter,
  EncounterCombatant,
  FullCharacter,
  FullEncounter,
  Json,
  SaveEncounterPayload,
} from "@/lib/backend";
import { liveInventory } from "./liveInventory";
import { effectiveStatsRecord, type Fitted } from "./playModel";

/** The per-combatant extras the schema keeps in `data`. */
export type CombatantData = {
  /** Who they are in their scene ("scav_1"); the player is "player". */
  key: string;
  /** Where they are standing, in metres. */
  position: Point;
  /** How they look (`engine/personLook.ts`). Only a picture: nothing is rolled off it. */
  look?: PersonLook;
  /**
   * The live inventory rows supplying the player's armor. Encounter SP is the
   * tactical truth during a fight; these ids let persistence carry ablation
   * back into the campaign kit without guessing which of several worn pieces
   * took the hit.
   */
  armor?: { headInventoryId?: string; bodyInventoryId?: string };
  /** The fight, on the player's row: everything about it the rows have no place for
   * (`features/skirmish/fightState.ts`). */
  skirmish?: Json;
  /** How somebody who is out of it went. */
  exitReason?: "dead" | "withdrawn";
  /** Why they stopped, when they left on their own feet. */
  exitCause?: "morale" | "goal_met";
};

export function combatantDataOf(row: EncounterCombatant, position: Point): CombatantData {
  const raw = (row.data ?? {}) as Partial<CombatantData>;
  const look = readPersonLook(raw.look);
  const worn = Object.fromEntries(
    (["headInventoryId", "bodyInventoryId"] as const).flatMap((key) => {
      const id: unknown = raw.armor?.[key];
      return typeof id === "string" && id ? [[key, id]] : [];
    }),
  );
  return {
    key: typeof raw.key === "string" ? raw.key : row.id,
    position,
    ...(look ? { look } : {}),
    ...(Object.keys(worn).length ? { armor: worn } : {}),
    ...(row.is_player && raw.skirmish ? { skirmish: raw.skirmish } : {}),
    ...(raw.exitReason === "dead" || raw.exitReason === "withdrawn"
      ? { exitReason: raw.exitReason }
      : {}),
    ...(raw.exitCause === "morale" || raw.exitCause === "goal_met"
      ? { exitCause: raw.exitCause }
      : {}),
  };
}

/**
 * Worn armor SP by location, using ablated current_sp when present.
 *
 * Reads the CAMPAIGN's rows, not the character sheet. Reading the sheet meant
 * armor bought during the campaign gave no protection at all, and that the
 * `current_sp` armor repair writes was a number nothing computing protection
 * ever looked at.
 */
export type ArmorLoadout = {
  head: number;
  body: number;
  headInventoryId?: string;
  bodyInventoryId?: string;
};

// Keep the physical piece even at zero SP. Its torn shell remains visible
// until taken off, while only positive SP can protect its wearer.
export function wornLayers(rows: CampaignInventoryItem[]) {
  const layers: Partial<Record<"head" | "body", { row: CampaignInventoryItem; sp: number }>> = {};
  for (const row of rows) {
    // Only what is actually WORN. Counting everything owned would make the
    // best armor in the kit protect you for free — and since the REF penalty
    // now lands in play (engine/effectiveStats.ts), heavy plate has to be worn
    // to protect you AND worn to cost you. Buying armor marks it worn
    // (features/campaign/shopping.ts) instead.
    if (!row.equipped || row.quantity <= 0) continue;
    const location: "head" | "body" | null =
      row.slot === "head" ? "head" : row.slot === "body" ? "body" : null;
    if (!location) continue;
    let sp: number | null = row.current_sp;
    if (sp === null) {
      try {
        sp = getArmor(row.item_id).sp;
      } catch {
        sp = null;
      }
    }
    if (
      typeof sp !== "number" ||
      !Number.isFinite(sp) ||
      sp < 0 ||
      sp <= (layers[location]?.sp ?? -1)
    )
      continue;
    layers[location] = { row, sp };
  }
  return layers;
}

export function armorLoadout(
  rows: CampaignInventoryItem[],
  fitted: readonly Fitted[] = [],
): ArmorLoadout {
  const out: ArmorLoadout = { head: 0, body: 0 };
  const layers = wornLayers(rows);
  for (const location of ["head", "body"] as const) {
    const layer = layers[location];
    if (!layer || !layer.sp) continue;
    out[location] = layer.sp;
    if (layer.row.campaign_id)
      out[location === "head" ? "headInventoryId" : "bodyInventoryId"] = layer.row.id;
  }
  // What is under the skin does not add to what is over it. The better of the two is the one
  // that is hit, and a coat that is not is none the worse for it.
  const under = platingSp(fitted.map((c) => c.item_id));
  if (under >= out.head && under > 0) {
    out.head = under;
    delete out.headInventoryId;
  }
  if (under >= out.body && under > 0) {
    out.body = under;
    delete out.bodyInventoryId;
  }
  return out;
}

/** How the player's own character is drawn: what their Lifepath says they wear. */
export function playerFigure(character: FullCharacter, bodySp: number): PersonLook {
  const general = (character.lifepath?.general ?? {}) as Record<string, unknown>;
  const said = (key: string) => answer(general, key);
  const likeness = savedLikeness(general).traits;
  const look = playerLook({
    role: character.character.role,
    identity: readIdentity(general[IDENTITY_KEY]),
    clothing: said("clothing_style"),
    hairstyle: said("hairstyle"),
    affectation: said("affectation"),
    bodySp,
  });
  return likeness ? { ...look, likeness } : look;
}

// What they had on when the fight opened, in the closed words a look is made of. Pick the nearest physical garment
// and hat once when the encounter opens, including a worn-out shell. Neither
// damage nor subdermal plating should change what is on the outside.
export function poseWardrobe(look: PersonLook, rows: CampaignInventoryItem[]): PersonLook {
  const { head, body } = wornLayers(rows);
  const vest = body?.row.item_id;
  const cap = head?.row.item_id;
  const wear =
    vest === "leathers"
      ? "nomad"
      : vest === "bodyweight_suit"
        ? "runner"
        : vest === "kevlar"
          ? "casual"
          : vest
            ? "merc"
            : null;
  return {
    ...look,
    ...(wear && { wear }),
    ...(cap && { head: ["leathers", "kevlar"].includes(cap) ? "beanie" : "riot" }),
  };
}

/** The player's combatant, straight off the sheet and the live vitals. */
export function playerCombatant(
  character: FullCharacter,
  vitals: CampaignVitals,
  id: string,
  inventory: CampaignInventoryItem[],
  arena: Arena,
  cyberware: Fitted[] = [],
): { combatant: Combatant; data: CombatantData } {
  const stats = effectiveStatsRecord(character, { vitals, inventory, cyberware });
  const rows = liveInventory(inventory, character);
  const { head, body, ...armor } = armorLoadout(rows, cyberware);
  const combatant: Combatant = {
    id,
    name: character.character.name,
    side: "friendly",
    isPlayer: true,
    ref: stats["ref"] ?? 0,
    body: stats["body"] ?? 0,
    hpMax: vitals.hp_max,
    hp: vitals.hp_current,
    seriouslyWoundedThreshold: vitals.seriously_wounded_threshold,
    woundState: woundStateFor(
      vitals.hp_current,
      vitals.hp_max,
      vitals.seriously_wounded_threshold,
    ) as WoundStateCode,
    deathSavePenalty: vitals.mortal_save_failures,
    spHead: head,
    spBody: body,
    defeated: false,
    initiative: null,
  };
  const data: CombatantData = {
    key: "player",
    position: { ...arena.playerStart },
    look: poseWardrobe(playerFigure(character, 0), rows),
    ...(Object.keys(armor).length ? { armor } : {}),
  };
  return { combatant, data };
}

/** Everybody in a saved scene, as combatants standing where the scene put them. Every number
 * comes off their profile; somebody with no part in it has none, and is as soft as a street
 * thug. */
export function sceneCombatants(
  scene: AuthoredScene,
): { combatant: Combatant; data: CombatantData }[] {
  return scene.actors.map((actor) => {
    const profile = actor.profile ?? threatFor("street_thug");
    return {
      combatant: {
        id: crypto.randomUUID(),
        name: actor.name,
        side: actor.side,
        isPlayer: false,
        ref: profile.ref,
        body: profile.body,
        hpMax: profile.hp,
        hp: profile.hp,
        seriouslyWoundedThreshold: Math.ceil(profile.hp / 2),
        woundState: "none",
        deathSavePenalty: 0,
        spHead: profile.sp,
        spBody: profile.sp,
        defeated: false,
        initiative: null,
      },
      data: {
        key: actor.id,
        position: { ...actor.position },
        look: fullLook({
          name: actor.name,
          key: actor.id,
          look: actor.look,
          otherwise: actor.profile ? lookForProfile(actor.profile.key) : "street",
        }),
      },
    };
  });
}

/** Rebuild the live engine state from the persisted rows. */
export function stateFromRows(full: FullEncounter): EncounterState {
  const combatants: Record<string, Combatant> = {};
  for (const row of full.combatants) {
    combatants[row.id] = {
      id: row.id,
      name: row.name,
      side: row.side as Combatant["side"],
      isPlayer: row.is_player,
      ref: row.ref,
      body: row.body,
      hpMax: row.hp_max,
      hp: row.hp_current,
      seriouslyWoundedThreshold: row.seriously_wounded_threshold,
      woundState: row.wound_state as WoundStateCode,
      deathSavePenalty: row.death_save_penalty,
      spHead: row.sp_head,
      spBody: row.sp_body,
      defeated: row.defeated,
      initiative: row.initiative,
    };
  }
  const order = Array.isArray(full.encounter.order_ids)
    ? (full.encounter.order_ids as unknown[]).filter((id): id is string => typeof id === "string")
    : [];
  return {
    round: full.encounter.round,
    order,
    activeIndex: full.encounter.active_index,
    status: full.encounter.status === "active" ? "active" : (full.encounter.status as never),
    combatants,
  };
}

/** Everybody and everything in a fight that is about to be written down. */
export function startEncounterPayload(input: {
  campaign: Campaign;
  name: string;
  state: EncounterState;
  data: Record<string, CombatantData>;
  layout: BattlefieldSnapshot;
}) {
  const { campaign, state, layout } = input;
  return {
    campaign_id: campaign.id,
    name: input.name,
    beat_id: null,
    active_index: state.activeIndex,
    order_ids: state.order,
    arena: layout.arena.key,
    layout: layout as unknown as Json,
    combatants: state.order.map((id) => {
      const c = state.combatants[id]!;
      return {
        id: c.id,
        character_id: c.isPlayer ? campaign.character_id : null,
        is_player: c.isPlayer,
        name: c.name,
        side: c.side,
        ref: c.ref,
        body: c.body,
        hp_max: c.hpMax,
        hp_current: c.hp,
        seriously_wounded_threshold: c.seriouslyWoundedThreshold,
        wound_state: c.woundState,
        death_save_penalty: c.deathSavePenalty,
        sp_head: c.spHead,
        sp_body: c.spBody,
        initiative: c.initiative,
        defeated: c.defeated,
        data: (input.data[c.id] ?? {}) as unknown as Json,
      };
    }),
  };
}

/** The last save of a fight nobody can go on with (`campaign/oldFight.ts`). Its receipt says it
 * was called off, so nothing is owed for it (`pendingFight`), and nothing about it is told. */
export function callOffPayload(
  encounter: Pick<Encounter, "id" | "version" | "layout" | "round" | "active_index" | "order_ids">,
  vitals: Pick<
    CampaignVitals,
    "hp_current" | "hp_max" | "seriously_wounded_threshold" | "wound_state" | "mortal_save_failures"
  >,
): SaveEncounterPayload {
  const layout = encounter.layout as { version?: number } | null;
  const down = vitals.hp_current < 1;
  return {
    encounter_id: encounter.id,
    version: encounter.version,
    lifecycle_version: 1,
    ...(typeof layout?.version === "number" && { layout_version: layout.version }),
    round: encounter.round,
    active_index: encounter.active_index,
    order_ids: encounter.order_ids as string[],
    status: "resolved",
    combatants: [],
    player: {
      hp_current: down ? 1 : vitals.hp_current,
      wound_state: down
        ? woundStateFor(1, vitals.hp_max, vitals.seriously_wounded_threshold)
        : vitals.wound_state,
      mortal_save_failures: down ? 0 : vitals.mortal_save_failures,
    },
    completion: {
      summary: "It came to nothing.",
      data: {
        encounterId: encounter.id,
        status: "resolved",
        calledOff: true,
        sceneResult: { version: 1 },
      },
    },
  };
}
