import { CampaignFight } from "@/features/skirmish/CampaignFight";
import { PlayScreen } from "@/features/play/PlayScreen";
import { CAMPAIGN_ID } from "@/features/life/__tests__/lifeTurnHarness";

function unexpected() {
  throw new Error("Browsing the map changed the fight.");
}
export function SceneReview() {
  return (
    <CampaignFight
      campaignId={CAMPAIGN_ID}
      onHold={() => undefined}
      onOver={unexpected}
      old={<PlayScreen campaignId={CAMPAIGN_ID} />}
    />
  );
}
