/** Only used through the Playwright route substitutions. The normal Life
 * loader, map, apartment and travel all use one isolated campaign. */
import { CAMPAIGN_ID, fakeBackend, freshDb } from "@/features/life/__tests__/lifeTurnHarness";

const db = freshDb({ location: location.search.includes("fight-map") ? "d4" : "p4", day: 3 });
db.campaign.housing_id = "studio_apartment";
db.campaign.home_place_key = "p4";
db.campaign.known_places = ["p4", "d4", "g6", "s1"];
export const api = fakeBackend(() => db);
void api.setCampaignFlag(CAMPAIGN_ID, "map.favorite.g6", true);
void api.setCampaignFlag(CAMPAIGN_ID, "map.favorite.w6", true);
void api.appendCampaignEvent({
  campaign_id: CAMPAIGN_ID,
  type: "life_narration",
  summary: "The lift hums in the hall.",
  data: { title: "Home again" },
});
