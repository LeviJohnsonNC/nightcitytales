import { useQuery } from "@tanstack/react-query";
import { loadLife } from "@/features/life/lifeOps";
import { practiceOf } from "@/features/life/useRipperdoc";
import { SheetDrawer } from "@/features/play/SheetDrawer";
import { RipperdocSheet } from "@/features/life/RipperdocSheet";
import { state } from "./clinicCampaign";

export function SceneReview() {
  const { db } = state;
  const { data, error, refetch } = useQuery({
    queryKey: ["life", db.campaign.id],
    queryFn: async () => {
      const b = await loadLife(db.campaign.id);
      const key = practiceOf(b)[0];
      if (!key) throw Error("No clinic for the test doctor");
      if (!state.away) db.campaign.location_key = key;
      return { ...b, campaign: { ...db.campaign } };
    },
  });
  if (error) throw error;
  return (
    data && (
      <>
        <SheetDrawer bundle={data} />
        <RipperdocSheet
          bundle={data}
          narrate={async () => true}
          onTravel={(at) => {
            db.campaign.location_key = at;
            state.away = false;
            void refetch();
          }}
        />
      </>
    )
  );
}
