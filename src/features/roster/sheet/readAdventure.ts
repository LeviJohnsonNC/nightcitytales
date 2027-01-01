import { LEDGER_EVENTS } from "@/engine";
import { chairWaits, readInjury } from "@/features/campaign/injury";
import { readTheDead } from "@/features/campaign/theDead";
import { notableFrom } from "@/features/campaign/pressure";
import { tallyFrom } from "@/features/campaign/tally";
import { THEN_AND_NOW_EVENTS } from "@/features/campaign/thenAndNow";
import {
  getActiveCampaignForCharacter,
  getCampaign,
  listLatestCampaignEventsOfTypes,
  type CampaignEvent,
} from "@/lib/backend";
import type { Adventure } from "./living";

// A character's twentieth job can be well outside the recent narration window.
// Read only the receipts we render. The service may return less than a page.
const types = [LEDGER_EVENTS.jobSettled, ...THEN_AND_NOW_EVENTS];
export async function readHistory(id: string, requested: readonly string[] = types) {
  const pages: CampaignEvent[][] = [];
  let before: number | null = null;
  for (;;) {
    const rows = await listLatestCampaignEventsOfTypes(id, requested, 500, before);
    const first = rows[0];
    if (!first) break;
    if (before !== null && first.seq >= before) throw new Error("Could not load earlier history.");
    pages.push(rows);
    before = first.seq;
    if (first.seq <= 1) break;
  }
  return pages.reverse().flat();
}

/** Never enter Life, award points, settle bills or create a campaign to view a sheet. */
export async function readAdventure(characterId: string): Promise<Adventure | null> {
  const active = await getActiveCampaignForCharacter(characterId);
  if (!active) return null;
  const [full, events] = await Promise.all([getCampaign(active.id), readHistory(active.id)]);
  if (!full || full.campaign.status !== "active") return null;
  if (full.campaign.character_id !== characterId || !full.vitals)
    throw new Error("Could not read the active adventure.");
  return {
    campaign: full.campaign,
    vitals: full.vitals,
    inventory: full.inventory,
    cyberware: full.cyberware,
    npcs: full.npcs,
    dead: readTheDead(full.flags),
    events,
    injury: readInjury(full.flags),
    chairWaits: chairWaits(full.flags),
    standings: notableFrom(full.factions),
    tally: tallyFrom(full.flags),
  };
}
