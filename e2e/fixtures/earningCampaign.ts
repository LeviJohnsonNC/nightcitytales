// Only Playwright can route here. Keep the actual Life composer, rolls,
// cache invalidation and campaign reload, with an isolated local ledger.
import {
  CAMPAIGN_ID,
  fakeBackend,
  freshDb,
  type Db,
} from "@/features/life/__tests__/lifeTurnHarness";
import type { GmAsk } from "@/features/life/gm/schema";

const stored = sessionStorage.getItem("earning-campaign");
const db: Db = stored
  ? JSON.parse(stored)
  : freshDb({
      location: new URL(location.href).searchParams.get("place") ?? "u8",
      eurobucks: 0,
    });
export const api = fakeBackend(() => db);
if (!stored) {
  void api.appendCampaignEvent({
    campaign_id: CAMPAIGN_ID,
    type: "life_narration",
    summary: "The evening shift is changing over.",
    data: { at: db.campaign.location_key, day: db.campaign.day, title: "Evening", actions: [] },
  });
}
window.addEventListener("pagehide", () =>
  sessionStorage.setItem("earning-campaign", JSON.stringify(db)),
);
Object.assign(window, { earningsDb: db });

export const lifeTurnFn = async () => ({
  situation: { title: "Evening", description: "" },
  actions: [],
  timeSpent: 90,
  resolution: "",
  proposedActions: [],
  observations: [],
  deltas: [],
  question: null,
  newSituation: null,
});
export const gmLifeTurnFn = async ({ data }: { data: GmAsk }) => ({
  scene: data.rolled
    ? data.rolled.worked
      ? "The floor erupts. The manager pays you at the door."
      : "The crowd drifts away. No pay. The manager calls someone else."
    : "The manager offers you the stage.",
  ...(data.player &&
    !data.rolled && {
      earn: { payer: "house", fits: true, skill: "acting", contact: "", needs: "none" },
    }),
  after: "Keep them here with a comedy set",
  minutes: 20,
  costs: [],
  call: "",
  does: [],
  hands: [],
  faces: [],
  check: null,
  offer: "none",
  notes: { where: "the stage" },
  met: [],
  noticed: [],
  people: { remember: [], warmer: [], settled: [], numbers: [] },
});
