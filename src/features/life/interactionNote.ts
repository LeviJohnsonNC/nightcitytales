import { interactionData, type Interaction } from "@/engine/ledger";
import { appendCampaignEvent } from "@/lib/backend";
import type { LifeBundle } from "./lifeBundleOps";

export function turnContext(bundle: LifeBundle) {
  return {
    day: bundle.clock.day,
    minute: bundle.clock.minute,
    phase: bundle.phase,
    at: bundle.campaign.location_key,
  };
}

/** Only for exchanges without a normal receipt, and failed attempts. Never
 * block play on this write, or turn a logging error into a retry of a move. */
export function interactionNote(bundle: LifeBundle, details: Interaction, words?: string) {
  void appendCampaignEvent({
    campaign_id: bundle.campaign.id,
    type: "interaction_note",
    summary: words ?? null,
    data: interactionData({ ...turnContext(bundle), ...details }),
  }).catch(() => {});
}
