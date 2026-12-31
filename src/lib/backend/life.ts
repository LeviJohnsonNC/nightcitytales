/**
 * Backend adapter for the LIFE phase: persistent situations, clocks, and the
 * campaign clock. Like every module in /src/lib/backend, this is the only layer
 * allowed to touch the Cloud client.
 */
import { backendClient } from "./client";
import type {
  Campaign,
  CampaignClock,
  CampaignEventInsert,
  CampaignFaction,
  CampaignSituation,
  Json,
  MissionProgressInsert,
} from "./types";

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/** Every situation on a campaign's books, live or otherwise. */
export async function listSituations(campaignId: string): Promise<CampaignSituation[]> {
  const res = await backendClient
    .from("campaign_situations")
    .select("*")
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: true });
  return unwrap(res) ?? [];
}

export type SituationUpsert = {
  situationKey: string;
  category: string;
  title: string;
  summary?: string | null;
  npcKey?: string | null;
  status?: string;
  severity?: number;
  dueDay?: number | null;
  lastShownDay?: number | null;
  data?: Json;
};

/** Create or update a situation by its stable key (unique per campaign). */
export async function upsertSituation(
  campaignId: string,
  input: SituationUpsert,
): Promise<CampaignSituation> {
  return unwrap(
    await backendClient
      .from("campaign_situations")
      .upsert(
        {
          campaign_id: campaignId,
          situation_key: input.situationKey,
          category: input.category,
          title: input.title,
          summary: input.summary ?? null,
          npc_key: input.npcKey ?? null,
          status: input.status ?? "live",
          severity: input.severity ?? 1,
          due_day: input.dueDay ?? null,
          last_shown_day: input.lastShownDay ?? null,
          ...(input.data ? { data: input.data } : {}),
        },
        { onConflict: "campaign_id,situation_key" },
      )
      .select("*")
      .single(),
  );
}

/** Write a batch of situations back in one round trip. */
export async function upsertSituations(
  campaignId: string,
  inputs: SituationUpsert[],
  options?: { ignoreDuplicates: boolean },
): Promise<CampaignSituation[]> {
  if (!inputs.length) return [];
  const rows = inputs.map((input) => ({
    campaign_id: campaignId,
    situation_key: input.situationKey,
    category: input.category,
    title: input.title,
    summary: input.summary ?? null,
    npc_key: input.npcKey ?? null,
    status: input.status ?? "live",
    severity: input.severity ?? 1,
    due_day: input.dueDay ?? null,
    last_shown_day: input.lastShownDay ?? null,
    ...(input.data ? { data: input.data } : {}),
  }));
  return (
    unwrap(
      await backendClient
        .from("campaign_situations")
        .upsert(rows, { onConflict: "campaign_id,situation_key", ...options })
        .select("*"),
    ) ?? []
  );
}

/** Mark the scene as shown without writing an older offer back over its terms or status. */
export async function markSituationShown(
  campaignId: string,
  situationKey: string,
  day: number,
): Promise<void> {
  const { error } = await backendClient
    .from("campaign_situations")
    .update({ last_shown_day: day })
    .eq("campaign_id", campaignId)
    .eq("situation_key", situationKey)
    .or(`last_shown_day.is.null,last_shown_day.lt.${day}`);
  if (error) throw new Error(error.message);
}

export async function setSituationStatus(
  campaignId: string,
  situationKey: string,
  status: string,
): Promise<void> {
  const { error } = await backendClient
    .from("campaign_situations")
    .update({ status })
    .eq("campaign_id", campaignId)
    .eq("situation_key", situationKey);
  if (error) throw new Error(error.message);
}

type OfferPerson = { id: string; key: string; before: number; after: number };
export type OfferResponse =
  | {
      kind: "accept";
      runtime: MissionProgressInsert;
      luck: number;
      summary: string;
      brokerKey: string;
      brokerName: string;
      credit?: { key: string; name: string; standing: string };
      opening: CampaignEventInsert;
      preparation: CampaignEventInsert[];
      ready?: string;
    }
  | { kind: "decline"; reason: string; remember: boolean; person?: OfferPerson }
  | { kind: "ask"; prompt: CampaignEventInsert }
  | { kind: "retract"; id: string }
  | {
      kind: "revise";
      check: CampaignEventInsert;
      expected_luck: number | null;
      success: boolean;
      terms: { asked: string[]; learned: string[]; payout: number };
      summary: string;
      until: { day: number; minute: number };
      morning?: CampaignEventInsert;
      person?: OfferPerson;
    };

export type OfferSave = OfferResponse & {
  campaign: string;
  key: string;
  mission: string;
  payout: number;
  day: number;
  minute: number;
  seen: number;
  asked: string[];
  learned: string[];
};

/** Resolve only the terms they actually read. False means the offer or
 * question is no longer live. A lost response can be reloaded as-is. */
export async function saveJobOffer(payload: OfferSave): Promise<boolean> {
  return unwrap(await backendClient.rpc("save_job_offer", { payload: payload as unknown as Json }));
}

type TimedHookAction =
  | { command: "expire" }
  | { command: "accept"; runtime: MissionProgressInsert; expected_payout: number }
  | { command: "decline"; reason: string }
  | { command: "revise"; expected_asked: string[]; terms: Json };

/** Commit a response or reconcile expiry against the saved campaign day. */
export async function resolveTimedHook(
  campaignId: string,
  situationKey: string,
  action: TimedHookAction,
): Promise<"accepted" | "declined" | "revised" | "expired" | "closed" | "open"> {
  const rpc = backendClient.rpc.bind(backendClient) as (
    name: "resolve_timed_hook",
    args: { payload: Json },
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
  const result = unwrap(
    await rpc("resolve_timed_hook", {
      payload: { campaign_id: campaignId, situation_key: situationKey, ...action },
    }),
  );
  switch (result) {
    case "accepted":
    case "declined":
    case "revised":
    case "expired":
    case "closed":
    case "open":
      return result;
    default:
      throw new Error("The offer response could not be saved.");
  }
}

/** Every clock on a campaign, hidden ones included (the UI filters). */
export async function listClocks(campaignId: string): Promise<CampaignClock[]> {
  const res = await backendClient
    .from("campaign_clocks")
    .select("*")
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: true });
  return unwrap(res) ?? [];
}

export type ClockUpsert = {
  clockKey: string;
  label: string;
  filled: number;
  segments: number;
  hidden?: boolean;
  data?: Json;
};

export async function upsertClock(campaignId: string, input: ClockUpsert): Promise<CampaignClock> {
  return unwrap(
    await backendClient
      .from("campaign_clocks")
      .upsert(
        {
          campaign_id: campaignId,
          clock_key: input.clockKey,
          label: input.label,
          filled: Math.max(0, Math.min(input.segments, Math.round(input.filled))),
          segments: Math.max(1, Math.round(input.segments)),
          hidden: input.hidden ?? false,
          ...(input.data ? { data: input.data } : {}),
        },
        { onConflict: "campaign_id,clock_key" },
      )
      .select("*")
      .single(),
  );
}

/** Move the in-world clock. The only place day + minute are written together. */
export async function setCampaignClock(
  campaignId: string,
  clock: { day: number; minute: number },
): Promise<Campaign> {
  return unwrap(
    await backendClient
      .from("campaigns")
      .update({ day: clock.day, minute: clock.minute })
      .eq("id", campaignId)
      .select("*")
      .single(),
  );
}

/** Move the campaign between phases. The app is authoritative, never the AI. */
export async function setCampaignPhase(campaignId: string, phase: string): Promise<Campaign> {
  return unwrap(
    await backendClient
      .from("campaigns")
      .update({ phase })
      .eq("id", campaignId)
      .select("*")
      .single(),
  );
}

// ---------------------------------------------------------------------------
// Factions. The organisations that remember, as opposed to the people who do.
// ---------------------------------------------------------------------------

/** Every faction this campaign has an opinion on file with. */
export async function listCampaignFactions(campaignId: string): Promise<CampaignFaction[]> {
  const res = await backendClient
    .from("campaign_factions")
    .select("*")
    .eq("campaign_id", campaignId);
  return unwrap(res) ?? [];
}

export type FactionUpsert = {
  factionId: string;
  name: string;
  standing: number;
  notes?: string | null;
};

/**
 * Write a faction's standing. Keyed on (campaign_id, faction_id), which is
 * unique, so an organisation can never end up with two opinions of you.
 */
export async function upsertFactionStanding(
  campaignId: string,
  input: FactionUpsert,
): Promise<CampaignFaction> {
  return unwrap(
    await backendClient
      .from("campaign_factions")
      .upsert(
        {
          campaign_id: campaignId,
          faction_id: input.factionId,
          name: input.name,
          standing: Math.round(input.standing),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
        { onConflict: "campaign_id,faction_id" },
      )
      .select("*")
      .single(),
  );
}
