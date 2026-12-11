import { missionOffer, nextPhase, type GamePhase, type Mission } from "@/engine";
import { appendCampaignEvent, setCampaignPhase, upsertSituations } from "@/lib/backend";
import { hookKeyFor, hookUpsert, offerTerms } from "./hookOffer";

/** Put a selected offer on the table. The player still has to accept it. */
export async function postHookOffer(
  campaignId: string,
  phase: GamePhase,
  mission: Mission,
  dueDay?: number,
): Promise<void> {
  const offer = missionOffer(mission);
  const terms = offerTerms(mission);
  const key = hookKeyFor(offer, mission.id);
  await upsertSituations(campaignId, [hookUpsert(key, mission, offer, terms, dueDay)]);
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: "hook_offered",
    summary: `${offer.brokerName} offers work: ${mission.title} (${terms.payout}eb)`,
    data: {
      situationKey: key,
      missionId: mission.id,
      payout: terms.payout,
      ...(dueDay !== undefined ? { dueDay } : {}),
    },
  });
  const to = nextPhase(phase, "offer_hook");
  if (to) await setCampaignPhase(campaignId, to);
}
