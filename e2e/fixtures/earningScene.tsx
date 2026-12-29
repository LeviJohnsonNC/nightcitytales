import { LifeScreen } from "@/features/life/LifeScreen";
import { CAMPAIGN_ID } from "@/features/life/__tests__/lifeTurnHarness";

export function SceneReview() {
  return <LifeScreen campaignId={CAMPAIGN_ID} />;
}
