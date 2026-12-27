import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LifeScreen } from "@/features/life/LifeScreen";
import { CAMPAIGN_ID } from "@/features/life/__tests__/lifeTurnHarness";
import { visit, type Shot } from "./campaign";

export function SceneReview() {
  const query = useQueryClient();
  useEffect(() => {
    function change(e: Event) {
      visit((e as CustomEvent<Shot>).detail);
      void query.invalidateQueries({ queryKey: ["life", CAMPAIGN_ID] });
    }
    window.addEventListener("next-shot", change);
    return () => window.removeEventListener("next-shot", change);
  }, [query]);
  return <LifeScreen campaignId={CAMPAIGN_ID} />;
}
