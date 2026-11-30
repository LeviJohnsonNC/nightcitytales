import { backendClient } from "./client";
import type { PlaceUpsert } from "./places";
import type { Json } from "./types";

export type RosterEvent = { seq: number; type: string; summary: string; data: Json };

export type RosterEntry = {
  character_id: string;
  name: string;
  handle: string | null;
  role: string;
  portrait_id: string | null;
  portrait_path: string | null;
  home_key: string | null;
  campaign_id: string | null;
  campaign_status: string | null;
  phase: string | null;
  day: number | null;
  location_key: string | null;
  wound_state: string | null;
  in_combat: boolean | null;
  opening_pending: boolean | null;
  hook_title: string | null;
  played_at: string | null;
  started_at: string | null;
  has_history: boolean;
  recent_events: RosterEvent[];
  restart_available: boolean;
};

export async function listRoster(
  recapTypes: readonly string[],
  historyCharacterId?: string,
): Promise<RosterEntry[]> {
  const { data, error } = await backendClient.rpc("roster_adventures", {
    recap_types: [...recapTypes],
    ...(historyCharacterId ? { history_character_id: historyCharacterId } : {}),
  });
  if (error?.code === "PGRST202") return historyCharacterId ? [] : listBasicRoster();
  if (error) throw new Error(error.message);
  // The RPC builds each event object explicitly. Left-joined campaign fields
  // can be null even though the generated RPC signature omits nullability.
  return (data ?? []).map((row) => ({ ...row, restart_available: true })) as RosterEntry[];
}

/** Keep saved characters playable while the roster migration is rolling out. */
async function listBasicRoster(): Promise<RosterEntry[]> {
  const [characters, campaigns] = await Promise.all([
    backendClient
      .from("characters")
      .select("id,name,handle,role,portrait_id,portrait_path")
      .order("updated_at", { ascending: false }),
    backendClient
      .from("campaigns")
      .select("id,character_id,phase,day,location_key,created_at")
      .eq("status", "active"),
  ]);
  if (characters.error) throw new Error(characters.error.message);
  if (campaigns.error) throw new Error(campaigns.error.message);
  const active = new Map(campaigns.data.map((campaign) => [campaign.character_id, campaign]));
  return characters.data.map(({ id, ...character }) => {
    const campaign = active.get(id);
    return {
      ...character,
      character_id: id,
      home_key: null,
      campaign_id: campaign?.id ?? null,
      campaign_status: campaign ? "active" : null,
      phase: campaign?.phase ?? null,
      day: campaign?.day ?? null,
      location_key: campaign?.location_key ?? null,
      wound_state: null,
      in_combat: null,
      opening_pending: null,
      hook_title: null,
      played_at: null,
      started_at: campaign?.created_at ?? null,
      has_history: false,
      recent_events: [],
      restart_available: false,
    };
  });
}

export async function restartAdventureAtOpening(
  characterId: string,
  expectedCampaignId: string,
  home: PlaceUpsert | null,
): Promise<string> {
  const { data, error } = await backendClient.rpc("restart_adventure_at_opening", {
    target_character_id: characterId,
    expected_campaign_id: expectedCampaignId,
    ...(home ? { home_plan: home as unknown as Json } : {}),
  });
  if (error) throw new Error(error.message);
  if (typeof data !== "string") throw new Error("The restart did not return an adventure.");
  return data;
}
