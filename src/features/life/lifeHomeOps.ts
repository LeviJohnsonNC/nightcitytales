/** Sleeping in your own bed. The hours are the engine's; what a night mends, what falls due and
 * what the morning brings all go through the same doors a night in the story does. */
import { formatTimeOfDay, type GameClock } from "@/engine";
import { wakeAt } from "@/engine/homeRoom";
import { appendCampaignEvent, type Json } from "@/lib/backend";
import { homeOf } from "@/features/campaign/home";
import { loadDowntime, rest } from "@/features/downtime/downtimeOps";
import { moveClock } from "./lifeApplyOps";
import { loadLife } from "./lifeBundleOps";

export async function sleepAtHome(campaignId: string): Promise<{ up: GameClock; mended: number }> {
  const bundle = await loadLife(campaignId);
  if (!homeOf(bundle).here) throw new Error("Your bed is at home.");
  const up = wakeAt(bundle.clock);
  const days = up.day - bundle.clock.day;
  const { hpHealed: mended } =
    days > 0
      ? await rest(await loadDowntime(campaignId), days, { advanceCalendar: false })
      : { hpHealed: 0 };
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: "life_action",
    summary: `Slept at home until ${formatTimeOfDay(up.minute)}.`,
    data: { slept: { from: bundle.clock, to: up } } as unknown as Json,
  });
  await moveClock(bundle, up);
  return { up, mended };
}
