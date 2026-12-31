/**
 * How a job ends: settling it and the return to Life. No React and no TanStack Query in here.
 */
import {
  LEDGER_EVENTS,
  agreedMissionFee,
  findFactionIn,
  luckPoolMax,
  milestoneEventData,
  nextPhase,
  phaseOf,
  type FactionId,
  type JobClosing,
  type Mission,
  type MissionRuntime,
} from "@/engine";
import { settleAftermath } from "@/features/campaign/aftermath";
import { climbNews, milestoneWritten } from "@/features/campaign/climbNews";
import { loadClimbing } from "@/features/campaign/climbing";
import {
  appendCampaignEvent,
  closeAftermath,
  setCampaignPhase,
  getCampaign,
  type Json,
} from "@/lib/backend";
import { statsRecord } from "./playModel";
import type { PlayBundle } from "./playBundleOps";

/**
 * A finished job: the wrap-up, the money, and whatever it leaves behind, all in the one
 * transaction `settleAftermath` prepares. What it pays is what was agreed, or what the ending
 * says; nothing is invented here.
 */
export async function settleMission(
  {
    campaign,
    character,
    agreedPayout,
  }: Pick<PlayBundle, "campaign" | "character" | "agreedPayout">,
  runtime: MissionRuntime,
  mission: Mission,
  met: boolean,
  closing: JobClosing,
): Promise<void> {
  // A fee argued upwards at the offer is what this job pays. The printed reward is the floor,
  // never a cap the negotiation is quietly reverted to.
  const agreed = agreedMissionFee(mission, agreedPayout);
  const item = mission.retrieval?.item;
  const settled = await settleAftermath({
    campaignId: campaign.id,
    character,
    missionId: mission.id,
    playerName: character.character.name,
    agreed,
    met,
    item,
    closing,
    factionId: missionFaction(mission),
    completion: {
      summary:
        closing.summary ??
        (met && item ? `Delivered ${item} for ${agreed}eb.` : `${mission.title} is over.`),
      beatId: runtime.currentBeatId,
      data: { missionId: mission.id, met } as unknown as Json,
    },
  });

  // The transaction owns the phase. Never reactivate a dead campaign or pull a
  // second tab out of Life if it already collected this payment and went home.
  if (!settled) {
    const live = (await getCampaign(campaign.id))?.campaign;
    if (live?.status !== "active" || live.phase !== "job" || live.current_mission_id !== mission.id)
      return;
    const after = nextPhase(phaseOf(live.phase), "end_job");
    if (after) await setCampaignPhase(campaign.id, after);
  }
}

/**
 * Which faction a job's opposition belongs to, when it names one.
 *
 * Scans authored mission text ("a Tyger Claws crew, and they are not new at
 * this"), which is this project's own content, so findFactionIn is the right
 * tool for it. A job whose opposition is nobody in particular returns null.
 */
function missionFaction(mission: Mission): FactionId | null {
  const named = [mission.offer?.opposition, ...mission.beats.flatMap((b) => b.opposition ?? [])];
  for (const text of named) {
    const factionId = findFactionIn(text);
    if (factionId) return factionId;
  }
  return null;
}

/**
 * Back to the street.
 *
 * Wrap-up is done, so the campaign returns to Life. The run continues:
 * eurobucks, HP, wounds and inventory all carry over, which is the whole point
 * of the campaign outliving the job. The mission pointer is cleared — and the
 * next job has to arrive as an offer the player accepts, never as a screen they
 * are dropped into.
 */
export async function returnToLife(bundle: PlayBundle): Promise<void> {
  // What the job was worth is counted before the job is put away. The page has nearly always
  // done it by now, and Life would, so a failure here is no reason to keep anybody waiting.
  await loadClimbing(bundle.campaign.id).catch(() => null);
  await closeAftermath(bundle.campaign.id, luckPoolMax(statsRecord(bundle.character)));
  // What the job did for their name, kept in the Life log rather than only
  // flashed: Reputation and the tier of work move at settlement, where no Life
  // turn can see them change. Written once per settled job, after the phase
  // has moved, so a failure here costs the line and never the return.
  const news = climbNews({
    events: bundle.climbEvents,
    jobsFinished: bundle.tally.jobsFinished,
    npcs: bundle.npcs,
    rank: bundle.character.roleAbility?.rank,
  });
  if (news?.milestone && !milestoneWritten(bundle.climbEvents, news.settledEventId)) {
    await appendCampaignEvent({
      campaign_id: bundle.campaign.id,
      type: LEDGER_EVENTS.milestone,
      summary: news.milestone,
      data: milestoneEventData({ settledEventId: news.settledEventId }) as unknown as Json,
    }).catch(() => null);
  }
}
