import { getDistrict, getPlace } from "@/engine/geography";
import { LEDGER_EVENTS } from "@/engine/ledger";
import { listLatestCampaignEventsOfTypes, setCampaignFlag, type CampaignFlag } from "@/lib/backend";

// Each address owns its own bit. Starring a place from an old tab cannot
// clobber a different favorite set on the player's phone.
const PREFIX = "map.favorite.";
const address = (key: string) => getPlace(key)?.key === key || getDistrict(key)?.key === key;

export function favoritePlaces(rows: readonly Pick<CampaignFlag, "flag" | "value">[]) {
  return rows.flatMap(({ flag, value }) => {
    if (value !== true || !flag.startsWith(PREFIX)) return [];
    const key = flag.slice(PREFIX.length);
    return address(key) ? [key] : [];
  });
}

export async function saveFavorite(campaignId: string, key: string, saved: boolean) {
  if (!address(key)) throw new Error("Unknown map address.");
  await setCampaignFlag(campaignId, PREFIX + key, saved);
}

// Newest first across pages, oldest first inside a page, like the turn
// reader. Older adventures stay accessible without loading the entire
// campaign, its dialogue or its combat log when the map opens.
const kinds = [
  LEDGER_EVENTS.lifeFightSettled,
  LEDGER_EVENTS.jobSettled,
  LEDGER_EVENTS.placeChanged,
  LEDGER_EVENTS.peopleRemember,
  LEDGER_EVENTS.movedHouse,
];
const PAGE = 150;
export async function mapHistoryPage(campaignId: string, before: number | null) {
  const rows = await listLatestCampaignEventsOfTypes(campaignId, kinds, PAGE + 1, before);
  const more = rows.length > PAGE;
  return { rows: rows.slice(-PAGE), before: more ? rows[rows.length - PAGE]!.seq : null };
}
