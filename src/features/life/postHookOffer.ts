import { missionOffer, nextPhase, type CastMember, type GamePhase, type Mission } from "@/engine";
import { appendCampaignEvent, setCampaignPhase, upsertSituations } from "@/lib/backend";
import { hookKeyFor, hookUpsert, offerTerms, offerThrough } from "./hookOffer";

/** Put a selected offer on the table. The player still has to accept it. */
export async function postHookOffer(
  campaignId: string,
  phase: GamePhase,
  mission: Mission,
  dueDay?: number,
  /** Whoever in this campaign rings up with it, when somebody does. */
  broker: CastMember | null = null,
): Promise<void> {
  const { row, event } = hookPosting(campaignId, mission, dueDay, broker);
  await upsertSituations(campaignId, [row]);
  await appendCampaignEvent(event);
  const to = nextPhase(phase, "offer_hook");
  if (to) await setCampaignPhase(campaignId, to);
}

/** The opening reserves the event before applying the same offer. */
export function hookPosting(
  campaignId: string,
  mission: Mission,
  dueDay?: number,
  broker: CastMember | null = null,
) {
  const offer = offerThrough(missionOffer(mission), broker);
  const terms = offerTerms(mission);
  const key = hookKeyFor(offer, mission.id);
  return {
    row: hookUpsert(key, mission, offer, terms, dueDay),
    event: {
      campaign_id: campaignId,
      type: "hook_offered",
      summary: terms.basePayout
        ? `${offer.brokerName} offers work: ${mission.title} (${terms.payout}eb)`
        : `${offer.brokerName} asks for your help. ${mission.title}.`,
      data: {
        situationKey: key,
        missionId: mission.id,
        payout: terms.payout,
        ...(dueDay !== undefined ? { dueDay } : {}),
      },
    },
  };
}
