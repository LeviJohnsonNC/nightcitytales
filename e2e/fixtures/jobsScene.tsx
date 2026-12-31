import { useQuery } from "@tanstack/react-query";
import { generateJob } from "@/engine";
import { LifeScreen } from "@/features/life/LifeScreen";
import { PlayScreen } from "@/features/play/PlayScreen";
import { campaignScreen } from "@/features/play/campaignScreen";
import { CAMPAIGN_ID as id } from "@/features/life/__tests__/lifeTurnHarness";
import { chooseOpening, loadOpeningBundle } from "@/features/opening/openingOps";
import { postHookOffer } from "@/features/life/postHookOffer";
import { db, api } from "./jobsCampaign";

async function seed() {
  if (db.events.length) return;
  if (new URL(location.href).searchParams.get("pilot") === "quick") {
    await api.appendCampaignEvent({
      campaign_id: id,
      type: "life_narration",
      summary: "The kettle whistles just as your Agent rings.",
      data: { at: db.campaign.location_key, day: db.campaign.day, title: "Incoming", actions: [] },
    });
    await postHookOffer(id, "life", generateJob(0x110));
  } else {
    await chooseOpening(await loadOpeningBundle(id), "take_work", {
      title: "Incoming",
      paragraphs: ["Something rattles inside the heater.", "Your Agent lights up."],
      replies: {
        see_someone: "Still up?",
        just_living: "You settle in.",
        role_action: "Anybody there?",
      },
    });
  }
}
let start: Promise<void> | undefined;
export function SceneReview() {
  const { data, error } = useQuery({
    queryKey: ["campaign-phase", id],
    queryFn: async () => {
      await (start ??= seed());
      return campaignScreen({ ...db.campaign, opening: false, combat: false });
    },
  });
  if (error) throw error;
  return !data ? null : data === "life" ? (
    <LifeScreen campaignId={id} />
  ) : (
    <PlayScreen campaignId={id} />
  );
}
