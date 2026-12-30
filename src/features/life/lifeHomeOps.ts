/** What is done at home that counts for something: sleeping in your own bed, and getting ready for
 * a job. The hours and what they are worth are the engine's; what a night mends, what falls due
 * and what the morning brings all go through the same doors a night in the story does. */
import { advanceClock, formatTimeOfDay, type GameClock } from "@/engine";
import { READY_MINUTES, readyAt, wakeAt, type Ready, type ReadyRequest } from "@/engine/homeRoom";
import { appendCampaignEvent, type Json } from "@/lib/backend";
import { homeOf } from "@/features/campaign/home";
import { couldGetReady, keepReady, nightAtHome, spendReady } from "@/features/campaign/homeReady";
import { loadDowntime, rest } from "@/features/downtime/downtimeOps";
import { moveClock } from "./lifeApplyOps";
import { loadLife } from "./lifeBundleOps";
import { readUpOnJob } from "./lifeJobOps";

export type Slept = {
  up: GameClock;
  mended: number;
  /** How much Humanity came back, and what there is of it now. */
  back: number;
  humanity: number;
};
export async function sleepAtHome(campaignId: string): Promise<Slept> {
  const bundle = await loadLife(campaignId);
  if (!homeOf(bundle).here) throw new Error("Your bed is at home.");
  const up = wakeAt(bundle.clock);
  const days = up.day - bundle.clock.day;
  const { hpHealed: mended } =
    days > 0
      ? await rest(await loadDowntime(campaignId), days, { advanceCalendar: false })
      : { hpHealed: 0 };
  const back = await nightAtHome(bundle, bundle.clock, up);
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: "life_action",
    summary: `Slept at home until ${formatTimeOfDay(up.minute)}.`,
    data: { slept: { from: bundle.clock, to: up }, ...(back && { humanity: back }) } as Json,
  });
  await moveClock(bundle, up);
  return { up, mended, back, humanity: bundle.vitals.humanity_current + back };
}

/** Get one thing ready for a job, on rows read now. `found` is what reading up turned up, when
 * they are on a job it was any use to: that has done its work already. */
export async function getReadyAtHome(
  campaignId: string,
  { id, item, use, replaces }: ReadyRequest,
): Promise<{ ready: Ready; found: string | null }> {
  const bundle = await loadLife(campaignId);
  const { campaign, home, homeRoom, clock } = bundle;
  if (!homeRoom || !homeOf(bundle).here) throw new Error("That's something you do at home.");
  if (home.had) throw new Error("You've had your head start on this job.");
  const picked = homeRoom.room.items.find((it) => it.id === item);
  const choice = picked && readyAt(couldGetReady(homeRoom.room, bundle), picked, use);
  if (!choice || choice.ready.id !== id) throw new Error("There's nothing here to do that with.");
  if (choice.short) throw new Error(choice.short);
  if (home.ready?.id === id) return { ready: home.ready, found: null };
  if ((home.ready?.id ?? null) !== replaces)
    throw new Error("Your preparation changed. Choose again.");
  const { ready } = choice;
  await keepReady(campaignId, { id, on: null });
  const found = ready.learn ? await readUpOnJob(bundle) : null;
  if (found) await spendReady(campaignId, ready, campaign.current_mission_id!);
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: "life_action",
    summary: `Got ready for a job at home: ${ready.name.toLowerCase()}.`,
    data: { ready: id, day: clock.day },
  });
  await moveClock(bundle, advanceClock(clock, READY_MINUTES));
  return { ready, found };
}
