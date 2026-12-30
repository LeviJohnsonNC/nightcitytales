import { LifeScreen } from "@/features/life/LifeScreen";

export function SceneReview() {
  // Always use the adapter's one store, even if Vite versions a fixture import
  // during a watch run.
  return <LifeScreen campaignId={window.localCounter.db.campaign.id} />;
}
