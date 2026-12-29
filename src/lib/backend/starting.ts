/**
 * What a campaign starts with, filed once.
 *
 * A campaign gets its people and everything that comes with them on its first load, in
 * several writes, and a phone can lose its connection between any two of them or have the
 * same campaign open twice. So each row brings an id worked out from the campaign and what
 * the row is, and a row that is already there is left alone: doing all of it again finishes
 * what was missing and changes nothing else.
 */
import type { Database } from "@/integrations/supabase/types";
import { slotFor, type ItemKind } from "@/engine";
import { onceId } from "../onceId";
import { backendClient } from "./client";
import type { CampaignEvent, Json } from "./types";

type Tables = Database["public"]["Tables"];
type Failed = { error: { message: string } | null };
function filed({ error }: Failed): void {
  if (error) throw new Error(error.message);
}

export type StartingNpc = { key: string; name: string; disposition: number; data: Json };
export async function fileStartingNpcs(campaignId: string, people: StartingNpc[]): Promise<void> {
  if (!people.length) return;
  const rows: Tables["campaign_npcs"]["Insert"][] = people.map(({ key, ...row }) => ({
    ...row,
    id: onceId(campaignId, `npc:${key}`),
    campaign_id: campaignId,
    npc_id: key,
  }));
  filed(
    await backendClient
      .from("campaign_npcs")
      .upsert(rows, { onConflict: "id", ignoreDuplicates: true }),
  );
}

export async function fileStartingItems(
  campaignId: string,
  items: { kind: ItemKind; itemId: string }[],
): Promise<void> {
  if (!items.length) return;
  const rows: Tables["campaign_inventory"]["Insert"][] = items.map(({ kind, itemId }) => ({
    id: onceId(campaignId, `item:${kind}:${itemId}`),
    campaign_id: campaignId,
    kind,
    item_id: itemId,
    quantity: 1,
    slot: slotFor(kind, itemId),
  }));
  filed(
    await backendClient
      .from("campaign_inventory")
      .upsert(rows, { onConflict: "id", ignoreDuplicates: true }),
  );
}

export async function fileStartingEvent(
  campaignId: string,
  what: string,
  event: { type: string; summary: string; data: Json },
): Promise<void> {
  filed(
    await backendClient
      .from("campaign_events")
      .upsert(
        { ...event, id: onceId(campaignId, `event:${what}`), campaign_id: campaignId },
        { onConflict: "id", ignoreDuplicates: true },
      ),
  );
}

/** The same first-night receipt for every tab, door and attempt. */
export async function getStartingEvent(
  campaignId: string,
  what: string,
): Promise<CampaignEvent | null> {
  const result = await backendClient
    .from("campaign_events")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("id", onceId(campaignId, `event:${what}`))
    .maybeSingle();
  filed(result);
  return result.data;
}

/** Where organizations start. One the campaign has already dealt with keeps what it thinks. */
export async function fileStartingStandings(
  campaignId: string,
  factions: { factionId: string; name: string; standing: number }[],
): Promise<void> {
  if (!factions.length) return;
  filed(
    await backendClient.from("campaign_factions").upsert(
      factions.map(({ factionId, name, standing }) => ({
        campaign_id: campaignId,
        faction_id: factionId,
        name,
        standing,
      })),
      { onConflict: "campaign_id,faction_id", ignoreDuplicates: true },
    ),
  );
}

/** Put money in somebody's pocket, but only if it still holds exactly what it did. */
export async function fileStartingCash(
  campaignId: string,
  had: number,
  now: number,
): Promise<void> {
  filed(
    await backendClient
      .from("campaign_vitals")
      .update({ eurobucks: now })
      .eq("campaign_id", campaignId)
      .eq("eurobucks", had),
  );
}
