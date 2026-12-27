import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LifeScreen } from "@/features/life/LifeScreen";
import { CAMPAIGN_ID } from "@/features/life/__tests__/lifeTurnHarness";
import type { fixture as Source } from "./campaign";

declare global {
  interface Window {
    broadcastSource: typeof Source;
  }
}

export function SceneReview() {
  const [campaignId, setCampaign] = useState(CAMPAIGN_ID);
  const client = useQueryClient();
  useEffect(() => {
    const fixture = window.broadcastSource;
    Object.assign(window, {
      broadcastFixture: {
        ...fixture,
        async refresh() {
          await fixture.publish();
          await client.invalidateQueries({ queryKey: ["life", campaignId] });
        },
        async swap() {
          setCampaign(await fixture.swap());
        },
      },
    });
  }, [campaignId, client]);
  return <LifeScreen campaignId={campaignId} />;
}
