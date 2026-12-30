import { CampaignFight } from "@/features/skirmish/CampaignFight";
import { LifeScreen } from "@/features/life/LifeScreen";

export function SceneReview() {
  // Always use the adapter's one store, even if Vite versions a fixture import
  // during a watch run.
  const campaignId = window.localCounter.db.campaign.id;
  const query = new URL(location.href);
  if (query.searchParams.has("fight"))
    return (
      <CampaignFight
        campaignId={campaignId}
        onHold={() => {}}
        onOver={() => {
          query.searchParams.delete("fight");
          location.assign(query);
        }}
      />
    );
  return <LifeScreen campaignId={campaignId} />;
}
