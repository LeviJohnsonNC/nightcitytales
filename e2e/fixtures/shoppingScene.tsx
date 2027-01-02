import { CampaignFight } from "@/features/skirmish/CampaignFight";
import { LifeScreen } from "@/features/life/LifeScreen";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

export function SceneReview() {
  // Always use the adapter's one store, even if Vite versions a fixture import
  // during a watch run.
  const campaignId = window.localCounter.db.campaign.id;
  const query = new URL(location.href);
  const client = useQueryClient();
  const tour = query.searchParams.has("tour");
  useEffect(() => {
    if (!tour) return;
    const counter = window.localCounter;
    counter.at = async (place) => {
      counter.db.campaign.location_key = place;
      await client.invalidateQueries({ queryKey: ["life", campaignId] });
    };
    return () => {
      delete counter.at;
    };
  }, [campaignId, client, tour]);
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
