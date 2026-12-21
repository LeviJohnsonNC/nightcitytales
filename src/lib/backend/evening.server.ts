import { z } from "zod";
import { readTurnProvenance, turnProvenanceDataIfAny } from "@/engine/ledger";
import { WOUND_STATE_CODES, type WoundStateCode } from "@/engine/campaign";
import type { Roller } from "@/engine/eveningCheck";
import { STAT_ORDER } from "@/engine/rulesData";
import type { StatKey } from "@/engine/types";
import type { Campaign, CampaignInventoryItem, CampaignVitals, FullCharacter, Json } from "./types";

const snapshot = z.object({
  location: z.string().min(1),
  day: z.number().int(),
  minute: z.number().int(),
  cash: z.number().int(),
  seq: z.number().int().safe(),
  revision: z.number().int().nonnegative(),
  state: z.record(z.unknown()).nullable(),
  requestId: z.string().uuid().nullable(),
});

type EveningSnapshot = Omit<z.infer<typeof snapshot>, "state"> & { state: unknown };

function eveningError(error: { code: string; message: string }) {
  // Only these RPC exceptions are written for the player. Database errors
  // can include query details or the contents of a rejected snapshot.
  return new Error(
    error.code === "PT409" || error.code === "PT422"
      ? error.message
      : "The evening is unavailable. Refresh and try again.",
  );
}

/** userId must come from the server's authenticated session. */
export async function readEvening(userId: string, campaignId: string): Promise<EveningSnapshot> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("read_evening", {
    p_user_id: userId,
    p_campaign_id: campaignId,
  });
  if (error) throw eveningError(error);
  const parsed = snapshot.safeParse(data);
  if (!parsed.success) throw new Error("The saved evening could not be read.");
  return parsed.data;
}

const recovery = z.discriminatedUnion("saved", [
  z.object({ snapshot, saved: z.literal(true), retry: z.null() }),
  z.object({ snapshot, saved: z.literal(false), retry: z.number().int().positive() }),
]);

/** Check the receipt and retire the interrupted attempt under the writer's lock. */
export async function recoverEvening(
  userId: string,
  campaignId: string,
  requestId: string,
  attempt: number,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("recover_evening", {
    p_user_id: userId,
    p_campaign_id: campaignId,
    p_request_id: requestId,
    p_attempt: attempt,
  });
  if (error) throw eveningError(error);
  return recovery.parse(data);
}

export type Fighter = {
  campaign: Campaign;
  vitals: CampaignVitals;
  inventory: CampaignInventoryItem[];
  character: FullCharacter;
};
/** The player's own sheet and kit, for a fight opened on the server. The user
 * filter is on the query itself. The service role bypasses row security. */
export async function readFighter(userId: string, campaignId: string): Promise<Fighter> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const rows = <T>(res: { data: T | null; error: unknown }): T | null => {
    if (res.error) throw new Error("The evening is unavailable. Refresh and try again.");
    return res.data;
  };
  const campaign: Campaign | null = rows(
    await db.from("campaigns").select("*").eq("id", campaignId).eq("user_id", userId).maybeSingle(),
  );
  if (!campaign) throw new Error("This evening is unavailable.");
  const who = campaign.character_id;
  const [character, vitals, inventory, stats, skills, ability, gear, cyberware, lifepath, finance] =
    await Promise.all([
      db.from("characters").select("*").eq("id", who).eq("user_id", userId).maybeSingle(),
      db.from("campaign_vitals").select("*").eq("campaign_id", campaignId).maybeSingle(),
      db.from("campaign_inventory").select("*").eq("campaign_id", campaignId),
      db.from("character_stats").select("*").eq("character_id", who).maybeSingle(),
      db.from("character_skills").select("*").eq("character_id", who),
      db.from("character_role_ability").select("*").eq("character_id", who).maybeSingle(),
      db.from("character_gear").select("*").eq("character_id", who),
      db.from("character_cyberware").select("*").eq("character_id", who),
      db.from("character_lifepath").select("*").eq("character_id", who).maybeSingle(),
      db.from("character_finance").select("*").eq("character_id", who).maybeSingle(),
    ]);
  const sheet = rows(character);
  const live = rows(vitals);
  if (!sheet || !live) throw new Error("This evening is unavailable.");
  return {
    campaign,
    vitals: live,
    inventory: rows(inventory) ?? [],
    character: {
      character: sheet,
      stats: rows(stats),
      skills: rows(skills) ?? [],
      roleAbility: rows(ability),
      gear: rows(gear) ?? [],
      cyberware: rows(cyberware) ?? [],
      lifepath: rows(lifepath),
      finance: rows(finance),
    },
  };
}

/** The player's side of a roll: name, STATs, Skills and wounds, read when
 * something is rolled and never before. Same ownership filter as readFighter. */
export async function readRoller(userId: string, campaignId: string): Promise<Roller> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const fail = () => new Error("The evening is unavailable. Refresh and try again.");
  const { data: campaign, error } = await db
    .from("campaigns")
    .select("character_id")
    .eq("id", campaignId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !campaign) throw fail();
  const who = campaign.character_id;
  const [character, stats, skills, vitals] = await Promise.all([
    db.from("characters").select("name, handle").eq("id", who).eq("user_id", userId).maybeSingle(),
    db.from("character_stats").select("*").eq("character_id", who).maybeSingle(),
    db.from("character_skills").select("skill_id, level, specialization").eq("character_id", who),
    db.from("campaign_vitals").select("wound_state").eq("campaign_id", campaignId).maybeSingle(),
  ]);
  if (character.error || stats.error || skills.error || vitals.error) throw fail();
  if (!character.data || !stats.data || !vitals.data) throw fail();
  const row = stats.data as Record<string, unknown>;
  const block: Partial<Record<StatKey, number>> = {};
  for (const key of STAT_ORDER) if (typeof row[key] === "number") block[key] = row[key] as number;
  const wound = vitals.data.wound_state;
  return {
    name: character.data.handle || character.data.name,
    stats: block,
    skills: (skills.data ?? []).map((x) => ({
      skillId: x.skill_id,
      level: x.level,
      specialization: x.specialization,
    })),
    wound: (WOUND_STATE_CODES as readonly string[]).includes(wound)
      ? (wound as WoundStateCode)
      : "none",
  };
}

/** The ending receipt of the fight one evening turn opened. Null while it is
 * running, or if that turn never committed. Call after readEvening has
 * confirmed the owner. */
export async function readEveningFight(campaignId: string, requestId: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: fight, error } = await db
    .from("encounters")
    .select("id, status")
    .eq("campaign_id", campaignId)
    .eq("entry_command_id", requestId)
    .maybeSingle();
  if (error) throw new Error("The evening is unavailable. Refresh and try again.");
  if (!fight || fight.status === "active") return null;
  const { data: scene, error: missing } = await db
    .from("campaign_scenes")
    .select("result")
    .eq("campaign_id", campaignId)
    .eq("encounter_id", fight.id)
    .maybeSingle();
  if (missing || !scene) throw new Error("The evening is unavailable. Refresh and try again.");
  return { status: fight.status, result: scene.result as unknown };
}

type EveningTurn = {
  requestId: string;
  attempt: number;
  state: unknown;
  minutes: number;
  cost: number;
  summary: string;
  provenance?: unknown;
};
const turnPayload = (turn: EveningTurn) => ({
  requestId: turn.requestId,
  attempt: turn.attempt,
  state: turn.state as Json,
  minutes: turn.minutes,
  cost: turn.cost,
  summary: turn.summary,
  provenance: turnProvenanceDataIfAny(readTurnProvenance(turn.provenance)),
});

/** The same commit, with the scene and initiative in the same transaction. */
export async function commitEveningFight(
  userId: string,
  campaignId: string,
  expected: EveningSnapshot,
  turn: EveningTurn,
  fight: { manifest: Json; encounter: Json },
): Promise<string> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { location, day, minute, cash, seq, revision } = expected;
  const { data, error } = await supabaseAdmin.rpc("commit_evening_fight", {
    p_user_id: userId,
    p_campaign_id: campaignId,
    p_expected: { location, day, minute, cash, seq, revision },
    p_turn: turnPayload(turn),
    p_fight: fight,
  });
  if (error) throw eveningError(error);
  return data;
}

/** Commit only a turn resolved by the server against its own readEvening result. */
export async function commitEvening(
  userId: string,
  campaignId: string,
  expected: EveningSnapshot,
  turn: EveningTurn,
): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { location, day, minute, cash, seq, revision } = expected;
  const { error } = await supabaseAdmin.rpc("commit_evening", {
    p_user_id: userId,
    p_campaign_id: campaignId,
    p_expected: { location, day, minute, cash, seq, revision },
    p_turn: turnPayload(turn),
  });
  if (error) throw eveningError(error);
}
