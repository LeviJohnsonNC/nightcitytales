/**
 * Backend adapter for the play engine (campaigns). Like every module in
 * /src/lib/backend, this is the only layer allowed to touch the Cloud client;
 * features and components call these functions, never the client directly.
 */
import type { ClockUpsert, FactionUpsert } from "./life";
import {
  type ShopQuote,
  type SaleQuote,
  type LifeIncome,
  sameStack,
  slotFor,
  vitalsWith,
  type ItemKind,
} from "@/engine";
import { backendClient } from "./client";
import type {
  Campaign,
  CampaignEvent,
  CampaignEventInsert,
  CampaignFlag,
  CampaignInventoryItem,
  CampaignNpc,
  CampaignUpdate,
  CampaignVitals,
  CampaignVitalsUpdate,
  FullCampaign,
  MissionProgress,
  Json,
} from "./types";

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/** Every campaign the signed-in user owns, most recently updated first. */
export async function listCampaigns(): Promise<Campaign[]> {
  const res = await backendClient
    .from("campaigns")
    .select("*")
    .order("updated_at", { ascending: false });
  return unwrap(res) ?? [];
}

/** The single active campaign for a character, if one exists. */
export async function getActiveCampaignForCharacter(characterId: string): Promise<Campaign | null> {
  const res = await backendClient
    .from("campaigns")
    .select("*")
    .eq("character_id", characterId)
    .eq("status", "active")
    .maybeSingle();
  return unwrap(res);
}

/** The route only needs to choose a screen. Read these facts in one
 * snapshot without loading a second copy of the character's inventory,
 * vitals, factions, missions or the battlefield. Keep parents with no fight. */
export type CampaignScreenRow = Pick<
  Campaign,
  "status" | "phase" | "current_mission_id" | "location_key"
> & {
  campaign_flags: Pick<CampaignFlag, "flag">[];
  encounters: { id: string }[];
  mission_progress: Pick<MissionProgress, "mission_id" | "current_beat_id" | "completed_beats">[];
};
export async function getCampaignScreen(id: string): Promise<CampaignScreenRow | null> {
  return unwrap(
    await backendClient
      .from("campaigns")
      .select(
        "status,phase,current_mission_id,location_key,campaign_flags(flag),encounters(id),mission_progress(mission_id,current_beat_id,completed_beats)",
      )
      .eq("id", id)
      .eq("encounters.status", "active")
      .maybeSingle<CampaignScreenRow>(),
  );
}

/** A campaign plus every attached live-state record. */
export async function getCampaign(id: string): Promise<FullCampaign | null> {
  const campaignRes = await backendClient.from("campaigns").select("*").eq("id", id).maybeSingle();
  const campaign = unwrap(campaignRes);
  if (!campaign) return null;

  const [vitals, inventory, cyberware, npcs, factions, flags, missions, stats] = await Promise.all([
    backendClient.from("campaign_vitals").select("*").eq("campaign_id", id).maybeSingle(),
    backendClient.from("campaign_inventory").select("*").eq("campaign_id", id),
    backendClient.from("campaign_cyberware").select("*").eq("campaign_id", id),
    backendClient.from("campaign_npcs").select("*").eq("campaign_id", id),
    backendClient.from("campaign_factions").select("*").eq("campaign_id", id),
    backendClient.from("campaign_flags").select("*").eq("campaign_id", id),
    backendClient.from("mission_progress").select("*").eq("campaign_id", id),
    backendClient
      .from("character_stats")
      .select("body,will")
      .eq("character_id", campaign.character_id)
      .maybeSingle(),
  ]);

  const savedVitals = unwrap(vitals);
  const fitted = unwrap(cyberware) ?? [];
  return {
    campaign,
    // Older recovery writes updated HP by itself. Derive the wound state on load
    // so those saves use their current HP in the HUD and in Skill Checks. The row also has the
    // most Hit Points they had when it began, and chrome can have given them more since.
    vitals:
      savedVitals &&
      vitalsWith(
        savedVitals,
        unwrap(stats),
        fitted.map((c) => c.item_id),
      ),
    inventory: unwrap(inventory) ?? [],
    cyberware: fitted,
    npcs: unwrap(npcs) ?? [],
    factions: unwrap(factions) ?? [],
    flags: unwrap(flags) ?? [],
    missions: unwrap(missions) ?? [],
  };
}

export async function updateCampaign(id: string, patch: CampaignUpdate): Promise<Campaign> {
  return unwrap(
    await backendClient.from("campaigns").update(patch).eq("id", id).select("*").single(),
  );
}

/** Write the player's live HP / wound state back after combat. */
export async function updateCampaignVitals(
  campaignId: string,
  patch: CampaignVitalsUpdate,
): Promise<CampaignVitals> {
  return unwrap(
    await backendClient
      .from("campaign_vitals")
      .update(patch)
      .eq("campaign_id", campaignId)
      .select("*")
      .single(),
  );
}

/**
 * The payload the start_campaign database function accepts. It creates the
 * campaign, snapshots live vitals from the character, copies inventory, opens
 * the event ledger, and (optionally) starts a mission — all in one transaction.
 */
export type StartCampaignPayload = {
  character_id: string;
  name?: string;
  mission_id?: string | null;
};

/** Begin a playthrough from a saved character. Returns the new campaign id. */
export async function startCampaign(payload: StartCampaignPayload): Promise<string> {
  const { data, error } = await backendClient.rpc("start_campaign", {
    payload: payload as unknown as Json,
  });
  if (error) throw new Error(error.message);
  if (typeof data !== "string") throw new Error("start_campaign did not return a campaign id.");
  return data;
}

/** One of a campaign's NPCs by the stable key the GM refers to them by. */
/** Every person this campaign remembers, in the order they were written. */
export async function listCampaignNpcs(campaignId: string): Promise<CampaignNpc[]> {
  const res = await backendClient
    .from("campaign_npcs")
    .select("*")
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: true });
  return unwrap(res) ?? [];
}

export async function findCampaignNpc(
  campaignId: string,
  npcKey: string,
): Promise<CampaignNpc | null> {
  const res = await backendClient
    .from("campaign_npcs")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("npc_id", npcKey)
    .maybeSingle();
  return unwrap(res);
}

/**
 * Create or update an NPC by key. The table has no unique constraint on
 * (campaign_id, npc_id), so this reads before it writes rather than upserting.
 */
export async function saveCampaignNpc(
  campaignId: string,
  npcKey: string,
  patch: { name?: string; data?: Json },
): Promise<CampaignNpc> {
  const existing = await findCampaignNpc(campaignId, npcKey);
  if (existing) {
    return unwrap(
      await backendClient
        .from("campaign_npcs")
        .update(patch)
        .eq("id", existing.id)
        .select("*")
        .single(),
    );
  }
  return unwrap(
    await backendClient
      .from("campaign_npcs")
      .insert({
        campaign_id: campaignId,
        npc_id: npcKey,
        name: patch.name ?? npcKey,
        ...(patch.data ? { data: patch.data } : {}),
      })
      .select("*")
      .single(),
  );
}

/**
 * Add a bought item to the campaign's kit, stacking onto an identical unequipped
 * line rather than filing a second row for the same thing. Armor and weapons are
 * tracked individually (their SP and mods diverge), so only stackable kinds
 * stack; the caller says which by passing `stack`.
 */
export async function addInventoryItem(
  campaignId: string,
  item: {
    kind: ItemKind;
    itemId: string;
    quantity: number;
    stack: boolean;
    /** What makes this one different from others of its kind: ammunition made up as a grenade. */
    notes?: string | null;
  },
): Promise<CampaignInventoryItem> {
  // Where it sits on the character, derived once from the catalog. Everything
  // downstream keys off slot — weaponCapabilities skips any row whose slot is
  // not "weapon", ammunition is counted by slot, armor is worn by location — so
  // a row written without one is a row the game cannot see. Buying a gun used
  // to produce exactly that: 500eb for an invisible database row.
  const slot = slotFor(item.kind, item.itemId);
  if (item.stack) {
    const existing = await backendClient
      .from("campaign_inventory")
      .select("*")
      .eq("campaign_id", campaignId)
      .eq("kind", item.kind)
      .eq("item_id", item.itemId)
      .order("id");
    const added = { kind: item.kind, item_id: item.itemId, notes: item.notes ?? null };
    const row = (unwrap(existing) ?? []).find((r) => sameStack(r, added));
    if (row) {
      return unwrap(
        await backendClient
          .from("campaign_inventory")
          .update({ quantity: row.quantity + item.quantity })
          .eq("id", row.id)
          .select("*")
          .single(),
      );
    }
  }
  return unwrap(
    await backendClient
      .from("campaign_inventory")
      .insert({
        campaign_id: campaignId,
        kind: item.kind,
        item_id: item.itemId,
        quantity: item.quantity,
        slot,
        ...(item.notes ? { notes: item.notes } : {}),
      })
      .select("*")
      .single(),
  );
}

/** Restore a repaired piece of armor to a given SP. */
export async function setInventorySp(
  inventoryId: string,
  currentSp: number,
): Promise<CampaignInventoryItem> {
  return unwrap(
    await backendClient
      .from("campaign_inventory")
      .update({ current_sp: currentSp })
      .eq("id", inventoryId)
      .select("*")
      .single(),
  );
}

/**
 * Set how many rounds a carried weapon has loaded. Null means the weapon takes
 * no ammunition; the play layer never writes a negative count.
 */
export async function setInventoryAmmo(
  inventoryId: string,
  ammoLoaded: number | null,
): Promise<CampaignInventoryItem> {
  return unwrap(
    await backendClient
      .from("campaign_inventory")
      .update({ ammo_loaded: ammoLoaded === null ? null : Math.max(0, ammoLoaded) })
      .eq("id", inventoryId)
      .select("*")
      .single(),
  );
}

/** Mark a piece of kit broken (or repaired back to working order). */
export async function setInventoryCondition(
  inventoryId: string,
  condition: "ok" | "broken",
): Promise<CampaignInventoryItem> {
  return unwrap(
    await backendClient
      .from("campaign_inventory")
      .update({ condition })
      .eq("id", inventoryId)
      .select("*")
      .single(),
  );
}

/** Spend a quantity from a stacked line, floored at zero. */
/**
 * Put a piece of armor on, or take it off.
 *
 * Only worn armor gives SP (encounterModel.armorSp), so this is what makes a
 * vest you bought actually stop a bullet.
 */
export async function setInventoryEquipped(
  inventoryId: string,
  equipped: boolean,
): Promise<CampaignInventoryItem> {
  return unwrap(
    await backendClient
      .from("campaign_inventory")
      .update({ equipped })
      .eq("id", inventoryId)
      .select("*")
      .single(),
  );
}

export async function setInventoryQuantity(
  inventoryId: string,
  quantity: number,
): Promise<CampaignInventoryItem> {
  return unwrap(
    await backendClient
      .from("campaign_inventory")
      .update({ quantity: Math.max(0, quantity) })
      .eq("id", inventoryId)
      .select("*")
      .single(),
  );
}

/**
 * Every flag on a campaign, read fresh.
 *
 * Callers that are about to WRITE a flag read it through this rather than
 * through a bundle they were handed: a snapshot taken before an awaited call is
 * a snapshot that may already be wrong, and a die rolled against a stale flag is
 * a die rolled twice.
 */
export async function listCampaignFlags(campaignId: string): Promise<CampaignFlag[]> {
  return (
    unwrap(await backendClient.from("campaign_flags").select("*").eq("campaign_id", campaignId)) ??
    []
  );
}

/**
 * Record a world fact the GM established. The table is unique on
 * (campaign_id, flag), so setting the same flag twice is idempotent rather
 * than a second row.
 */
export async function setCampaignFlag(
  campaignId: string,
  flag: string,
  value: Json = true as unknown as Json,
): Promise<CampaignFlag> {
  return unwrap(
    await backendClient
      .from("campaign_flags")
      .upsert({ campaign_id: campaignId, flag, value }, { onConflict: "campaign_id,flag" })
      .select("*")
      .single(),
  );
}

/** Move an NPC's disposition, clamped by the caller to the scale the column allows. */
export async function setNpcDisposition(
  npcRowId: string,
  disposition: number,
): Promise<CampaignNpc> {
  return unwrap(
    await backendClient
      .from("campaign_npcs")
      .update({ disposition })
      .eq("id", npcRowId)
      .select("*")
      .single(),
  );
}

/** Whether an NPC is still alive to be met. */
export async function setNpcStatus(
  npcRowId: string,
  status: "alive" | "dead" | "fled" | "unknown",
): Promise<CampaignNpc> {
  return unwrap(
    await backendClient
      .from("campaign_npcs")
      .update({ status })
      .eq("id", npcRowId)
      .select("*")
      .single(),
  );
}

/** Append one entry to a campaign's immutable event ledger. */
export async function appendCampaignEvent(event: CampaignEventInsert): Promise<CampaignEvent> {
  return unwrap(await backendClient.from("campaign_events").insert(event).select("*").single());
}

/** This read also gates the new writer during a rolling deployment. A missing
 * RPC means the old database is still serving this build. Other errors surface. */
export async function lifeIncomeDay(campaignId: string, day: number) {
  const response = await backendClient.rpc("life_income_day", {
    p_campaign: campaignId,
    p_day: day,
  });
  if (response.error?.code === "PGRST202") return null;
  return unwrap(response) as unknown as CampaignEvent[];
}

/** While the RPC is awaiting deployment, still count the entire day's
 * pre-existing finds and wager wins. Even 1eb wins are bounded by the cap. */
export async function legacyLifeFinds(campaignId: string, day: number) {
  const rows = await backendClient
    .from("campaign_events")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("type", "life_action")
    .eq("data->>day", String(day))
    .not("data->found", "is", null);
  return unwrap(rows) ?? [];
}

export type LifeIncomeSave = {
  campaign_id: string;
  phase: string;
  location: string | null;
  expected_cash: number;
  income: LifeIncome;
  scene?: CampaignEventInsert;
  prompt?: CampaignEventInsert;
  check?: CampaignEventInsert & { expected_luck: number | null };
  receipt?: CampaignEventInsert;
  brief?: Json;
};

/** False means the same request or roll is already durable. */
export async function applyLifeIncome(payload: LifeIncomeSave): Promise<boolean> {
  return unwrap(
    await backendClient.rpc("apply_life_income", { payload: payload as unknown as Json }),
  );
}

/** Save the check and its Luck together. False means this prompt already has a roll. */
export async function recordLifeCheck(
  event: CampaignEventInsert,
  expectedLuck: number | null,
): Promise<boolean> {
  return unwrap(
    await backendClient.rpc("record_life_check", {
      payload: { ...event, expected_luck: expectedLuck } as Json,
    }),
  );
}

/** Check the prompt against the ledger, even if the current event window has moved. */
export async function findSavedLifeCheck(campaignId: string, promptId: string) {
  return unwrap(
    await backendClient
      .from("campaign_events")
      .select("*")
      .eq("campaign_id", campaignId)
      .eq("type", "skill_check")
      .contains("data", { prompt_event_id: promptId })
      .order("seq")
      .limit(1)
      .maybeSingle(),
  );
}

/** The payload `award_improvement_points` accepts. */
export type AwardImprovementPointsPayload = {
  campaign_id: string;
  kind: "job" | "life";
  ip: number;
  summary: string;
  data: Json;
  /** The `seq` of the last `ip_awarded` event this award was judged after, or null. */
  expected_last_award_seq: number | null;
};

/**
 * Award Improvement Points in one transaction: the ledger event, the job's
 * `ip_awarded` mark, and the character's total. Returns the new total. Refuses
 * when another award has landed since the caller read the ledger.
 */
export async function commitIpAward(payload: AwardImprovementPointsPayload): Promise<number> {
  const { data, error } = await backendClient.rpc("award_improvement_points", {
    payload: payload as unknown as Json,
  });
  if (error) throw new Error(error.message);
  return data as number;
}

/** A Life encounter keeps its initiating narration ID, even when the fight
 * has outgrown the turn history. Both reads stay scoped to the same campaign. */
export async function readFightOpening(campaignId: string, id: string): Promise<CampaignEvent[]> {
  const [scene, help] = await Promise.all([
    backendClient
      .from("campaign_events")
      .select("*")
      .eq("campaign_id", campaignId)
      .eq("type", "life_narration")
      .eq("id", id)
      .maybeSingle(),
    backendClient
      .from("campaign_events")
      .select("*")
      .eq("campaign_id", campaignId)
      .eq("type", "friend_came")
      .eq("data->>fight", id)
      .order("seq")
      .limit(1),
  ]);
  const from = unwrap(scene);
  const called = unwrap(help);
  return from ? [from, ...called] : [];
}

/** The newest event of one type, or null. Reads one row through the seq index. */
export async function lastCampaignEventOfType(
  campaignId: string,
  type: string,
): Promise<CampaignEvent | null> {
  const res = await backendClient
    .from("campaign_events")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("type", type)
    .order("seq", { ascending: false })
    .limit(1)
    .maybeSingle();
  return unwrap(res) ?? null;
}

/** Rows asked for per request when reading a whole job; the API may return fewer. */
const JOB_PAGE = 1000;
/** A backstop on a runaway read, far above any job a person could play. */
const JOB_EVENT_CEILING = 100_000;

/**
 * Every event of the current job, oldest first: from the newest `mission_started`
 * to the end of the ledger, however many rows that is. Empty when no job has
 * started.
 *
 * Settlement reads a job whole, and it used to read "the newest 2000 events"
 * instead. A job longer than that had lost its own `mission_started` out of the
 * window, so closing it threw — a job that could never be settled. This reads
 * the exact range, a page at a time, and keeps going until the API runs dry
 * rather than until a page comes back short, because the API is free to cap a
 * page below the size asked for.
 */
export async function listCurrentJobEvents(campaignId: string): Promise<CampaignEvent[]> {
  const start = await lastCampaignEventOfType(campaignId, "mission_started");
  if (!start) return [];
  const events: CampaignEvent[] = [];
  while (events.length < JOB_EVENT_CEILING) {
    const res = await backendClient
      .from("campaign_events")
      .select("*")
      .eq("campaign_id", campaignId)
      .gte("seq", start.seq)
      .order("seq", { ascending: true })
      .range(events.length, events.length + JOB_PAGE - 1);
    const page = unwrap(res) ?? [];
    if (page.length === 0) break;
    events.push(...page);
  }
  return events;
}

/**
 * Every event of the given types, oldest first, up to `limit`. For the few
 * readers that need a whole campaign of one kind of thing — every Level bought,
 * every award — rather than a turn's recent window.
 */
export async function listCampaignEventsOfTypes(
  campaignId: string,
  types: readonly string[],
  limit = 1000,
): Promise<CampaignEvent[]> {
  const res = await backendClient
    .from("campaign_events")
    .select("*")
    .eq("campaign_id", campaignId)
    .in("type", [...types])
    .order("seq", { ascending: true })
    .limit(Math.max(1, Math.trunc(limit)));
  return unwrap(res) ?? [];
}

/**
 * The newest `limit` events of the given types, oldest first. Newest-bounded,
 * unlike `listCampaignEventsOfTypes`, for a reader that only cares about the
 * recent ones: a shop's shelf this week, and the last time it was looked at.
 */
export async function listLatestCampaignEventsOfTypes(
  campaignId: string,
  types: readonly string[],
  limit = 400,
  before: number | null = null,
): Promise<CampaignEvent[]> {
  const query = backendClient
    .from("campaign_events")
    .select("*")
    .eq("campaign_id", campaignId)
    .in("type", [...types]);
  const res = await (before === null ? query : query.lt("seq", before))
    .order("seq", { ascending: false })
    .limit(Math.max(1, Math.trunc(limit)));
  return (unwrap(res) ?? []).reverse();
}

/**
 * The newest `limit` events after a `seq`, oldest first. `afterSeq` null means
 * from the campaign's start. Newest-bounded, like `listCampaignEvents`, so a
 * long stretch is cut at its old end rather than its recent one.
 */
export async function listCampaignEventsAfter(
  campaignId: string,
  afterSeq: number | null,
  limit: number,
): Promise<CampaignEvent[]> {
  let query = backendClient
    .from("campaign_events")
    .select("*")
    .eq("campaign_id", campaignId)
    .neq("type", "interaction_note");
  if (afterSeq !== null) query = query.gt("seq", afterSeq);
  const res = await query.order("seq", { ascending: false }).limit(Math.max(1, Math.trunc(limit)));
  return (unwrap(res) ?? []).reverse();
}

export type SettleJobPayload = {
  campaign_id: string;
  job_event_id: string;
  mission_id: string;
  summary: string;
  roll: Json;
  receipt: Json;
  completion: { summary: string; beat_id: string | null; data: Json };
  payment: { agreed: number; paid: number };
  npcs: Array<{
    id?: string;
    npc_key: string;
    name: string;
    disposition: number;
    data?: Json;
  }>;
  situations: Array<{
    situation_key: string;
    category: string;
    title: string;
    summary: string;
    npc_key?: string | null;
    severity: number;
    due_day?: number | null;
    data?: Json;
  }>;
  clocks: Array<{
    clock_key: string;
    label: string;
    filled: number;
    segments: number;
    hidden: boolean;
    data: Json;
  }>;
  factions: Array<{ faction_id: string; name: string; standing: number }>;
  tally: Json;
};

export type SettleJobResult = { eventId: string; receipt: Json; alreadySettled: boolean };

/** Commit one job's closeout exactly once, in one database transaction. */
export async function settleJob(payload: SettleJobPayload): Promise<SettleJobResult> {
  const { data, error } = await backendClient.rpc("settle_job", {
    payload: payload as unknown as Json,
  });
  if (error) throw new Error(error.message);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("settle_job returned an invalid result.");
  }
  const result = data as Record<string, unknown>;
  if (typeof result["event_id"] !== "string") {
    throw new Error("settle_job did not return a settlement event id.");
  }
  return {
    eventId: result["event_id"],
    receipt: (result["receipt"] ?? {}) as Json,
    alreadySettled: result["already_settled"] === true,
  };
}

/** Finish the player-controlled Aftermath step without exposing partial state. */
export async function closeAftermath(campaignId: string, luckCurrent: number): Promise<void> {
  const { error } = await backendClient.rpc("close_aftermath", {
    payload: { campaign_id: campaignId, luck_current: luckCurrent } as unknown as Json,
  });
  if (error) throw new Error(error.message);
}

/** A campaign's event ledger in play order (oldest first). */
/**
 * How many ledger rows a turn reads.
 *
 * Every consumer of a turn's events is already bounded — the last six narration
 * lines, the last eight, everything since the last `mission_started`, the last
 * forty rendered in the log. Nothing needed the whole campaign, but the whole
 * campaign is what was fetched, fifteen call sites' worth, several times a turn.
 * At hour one that is forty rows; at hour forty it is thousands, and the cost of
 * a turn grew with the length of the campaign forever.
 *
 * 200 comfortably holds a busy job — its beats, checks, a firefight and the
 * narration around them — so "only this job" still resolves inside the window.
 * Anything older than that is the chronicle's business, not a turn's.
 */
export const EVENT_WINDOW = 200;

/**
 * A campaign's recent ledger, newest-bounded and returned oldest-first.
 *
 * Reads descending against the (campaign_id, seq) index and reverses, so the
 * database returns the newest N rather than scanning the campaign to find them.
 * Callers that genuinely need more — settlement reads a whole job, and it runs
 * once per job rather than once per turn — pass a wider limit.
 */
export async function listCampaignEvents(
  campaignId: string,
  limit: number = EVENT_WINDOW,
): Promise<CampaignEvent[]> {
  const res = await backendClient
    .from("campaign_events")
    .select("*")
    .eq("campaign_id", campaignId)
    .neq("type", "interaction_note")
    .order("seq", { ascending: false })
    .limit(Math.max(1, Math.trunc(limit)));
  const rows = unwrap(res) ?? [];
  return rows.reverse();
}

/** Shop and pressure rules are already resolved. PostgreSQL compares the facts
 * read by the planner and writes these rows under a single campaign lock. */
export type ShopDeal = {
  campaign: string;
  request: string;
  visit: string;
  place: string | null;
  before: Pick<
    Campaign,
    "location_key" | "day" | "minute" | "phase" | "housing_id" | "home_place_key"
  > & {
    cash: number;
    seq: number;
    regulars: Json | null;
    room?: Json | null;
  };
  quote: ShopQuote;
  after: { day: number; minute: number };
  receipt: { type: string; data: Json; summary: string };
  regulars?: string[];
  stack?: { id: string; before: number; quantity: number };
  room?: Json;
  clocks?: (ClockUpsert & { before: number | null })[];
  factions?: (FactionUpsert & { before: number | null })[];
  events: Pick<CampaignEventInsert, "type" | "summary" | "data" | "roll">[];
};

export async function commitShopDeal(plan: ShopDeal): Promise<"saved" | "changed" | "unavailable"> {
  const res = await backendClient.rpc("apply_shop_deal", { payload: plan as unknown as Json });
  if (res.error?.code === "PGRST202") return "unavailable";
  return unwrap(res) ? "saved" : "changed";
}

export type ShopSale = {
  campaign: string;
  request: string;
  place: string | null;
  before: Pick<Campaign, "location_key" | "day" | "minute" | "phase"> & { cash: number };
  quote: SaleQuote;
  receipt: { data: Json; summary: string };
};

export async function commitShopSale(plan: ShopSale): Promise<"saved" | "changed" | "unavailable"> {
  const res = await backendClient.rpc("apply_shop_sale", { payload: plan as unknown as Json });
  if (res.error?.code === "PGRST202") return "unavailable";
  return unwrap(res) ? "saved" : "changed";
}

/** Sparse, durable shop facts outside the usual read window. Omit ordinary
 * shelf visits and combat history, even for a very long campaign. */
export async function olderShopRecords(campaignId: string, before: number) {
  const result: Pick<CampaignEvent, "id" | "seq" | "type" | "data">[] = [];
  let cursor = before;
  for (;;) {
    const page =
      unwrap(
        await backendClient
          .from("campaign_events")
          .select("id,seq,type,data")
          .eq("campaign_id", campaignId)
          .lt("seq", cursor)
          .or(
            "type.in.(panel_recovered,hold_placed,hold_ended,shop_interests),and(type.eq.purchase,or(data->>itemId.in.(last_stop_table,dock),data->>kind.eq.ammunition))",
          )
          .order("seq", { ascending: false })
          .limit(400),
      ) ?? [];
    result.push(...page);
    if (page.length < 400) return result.reverse();
    cursor = page.at(-1)!.seq;
  }
}

export async function recoveryFiled(campaignId: string, id: string) {
  const res = await backendClient
    .from("campaign_events")
    .select("id")
    .eq("campaign_id", campaignId)
    .eq("id", id)
    .eq("type", "panel_recovered")
    .maybeSingle();
  if (res.error) throw new Error(res.error.message);
  return !!res.data;
}

/** Also works when the original receipt has left the shelf's history window. */
export async function shopReceipt(campaignId: string, requestId: string) {
  const res = await backendClient
    .from("campaign_events")
    .select("type,summary,data")
    .eq("campaign_id", campaignId)
    .eq("id", requestId)
    .in("type", ["purchase", "hold_placed", "sold"])
    .maybeSingle();
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export async function saveNetAction(payload: Json): Promise<number> {
  return unwrap(await backendClient.rpc("save_net_action", { payload }));
}

export async function saveLifeNetAction(payload: Json): Promise<number> {
  return unwrap(await backendClient.rpc("save_life_net_action", { payload }));
}

/** The last job move guards the mission. "seen" also catches a reply racing a
 * correction or a fight that changed the scene without moving the mission. */
export type JobActionSave = {
  campaign: string;
  mission: string;
  place: string | null;
  day: number;
  minute: number;
  seq: number;
  seen: number;
  expected_luck: number | null;
  expected_cash: number;
} & JobAction;

type Transfer = { cash?: number; receipt?: string };
export type JobAction =
  | ({
      kind: "scene";
      scene: CampaignEventInsert;
      request: string;
      move?: CampaignEventInsert;
      prompt?: CampaignEventInsert;
    } & Transfer)
  | {
      kind: "check";
      check: CampaignEventInsert;
      prompt?: CampaignEventInsert;
      move?: CampaignEventInsert;
      ready?: string;
    }
  | { kind: "retract"; retract: string }
  | {
      kind: "trip";
      request: string;
      trip: CampaignEventInsert;
      after: { day: number; minute: number; place: string };
      known: string[];
      /** Button travel writes the command with the trip. Typed travel has a saved scene. */
      input?: string;
      fromScene?: { request: string; seq: number };
    }
  | {
      kind: "fight";
      /** The narration that put them face to face. */
      source: string;
      resolution: CampaignEventInsert;
      move?: CampaignEventInsert;
      actions: CampaignEventInsert[];
      after: { day: number; minute: number; place: string | null };
      morning?: CampaignEventInsert;
      expected_hp: number;
      recovered?: { hp_current: number; wound_state: string; mortal_save_failures: number };
      adjustment: number;
    }
  | ({ kind: "recruit"; move: CampaignEventInsert } & Transfer);

/** Returns the job move sequence, or zero when already committed. */
export async function saveJobAction(payload: JobActionSave): Promise<number> {
  return unwrap(
    await backendClient.rpc("save_job_action", { payload: payload as unknown as Json }),
  );
}
