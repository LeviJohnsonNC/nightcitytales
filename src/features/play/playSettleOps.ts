/**
 * How a job ends: settling it, the I.P. award, the return to Life, and what a death does to
 * it. No React and no TanStack Query in here.
 */
import { commitDeathSave as commitCombatDeathSave, type RolledDeathSave } from "./combatOps";
import {
  LEDGER_EVENTS,
  failMission,
  agreedMissionFee,
  findFactionIn,
  luckPoolMax,
  milestoneEventData,
  nextPhase,
  phaseOf,
  type FactionId,
  type IpPlaystyle,
  type JobClosing,
  type Mission,
  type MissionRuntime,
} from "@/engine";
import { settleAftermath } from "@/features/campaign/aftermath";
import { climbNews, milestoneWritten } from "@/features/campaign/climbNews";
import { judgeAndAward, type IpTally } from "@/features/campaign/ipAward";
import { runtimeToUpsert, saveMissionRuntime } from "@/features/campaign/missionState";
import {
  appendCampaignEvent,
  closeAftermath,
  setCampaignPhase,
  updateCampaign,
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

  // A campaign is a life and not a job: surviving a night's work wins nothing, and the run
  // goes on. Confirmed here, at the moment the job actually ends.
  await updateCampaign(campaign.id, { status: "active" });

  // The settlement transaction moves the phase to Aftermath itself. Nothing back means the job
  // was settled already, by a campaign that was left stranded in Job.
  if (!settled) {
    const after = nextPhase(phaseOf(campaign.phase), "end_job");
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
 * The end-of-session I.P. award. The GM judges everything since the last award
 * against the printed table; the engine turns that judgement into the number,
 * and `award_improvement_points` writes it to the ledger, the campaign and the
 * character's permanent total in one transaction (`features/campaign/ipAward.ts`).
 */
export type { IpTally } from "@/features/campaign/ipAward";

export async function settleIp(
  bundle: PlayBundle,
  playstyles: { primary: IpPlaystyle; secondary: IpPlaystyle },
): Promise<IpTally> {
  if (bundle.campaign.ip_awarded !== null && bundle.campaign.ip_awarded !== undefined) {
    throw new Error("This job's Improvement Points have already been awarded.");
  }
  const missionFinished = bundle.runtime?.status === "completed";
  const outcome =
    bundle.campaign.status === "lost"
      ? `${bundle.character.character.name} died in Night City; the job was left unfinished.`
      : missionFinished
        ? "The job was seen through to its resolution."
        : "The session ended with the job unfinished.";

  return judgeAndAward({
    playerName: bundle.character.character.name,
    campaignId: bundle.campaign.id,
    kind: "job",
    day: bundle.campaign.day,
    title: bundle.mission?.title ?? bundle.campaign.name,
    finished: missionFinished,
    outcome,
    objectives: (bundle.runtime?.objectives ?? []).map((o) => ({ text: o.text, status: o.status })),
    playstyles,
  });
}

/**
 * Back to the street.
 *
 * Wrap-up is done, so the campaign returns to Life. The run continues:
 * eurobucks, HP, wounds and inventory all carry over, which is the whole point
 * of the campaign outliving the job. The mission pointer is cleared and
 * ip_awarded reset, so the next session is judged on its own merits — and the
 * next job has to arrive as an offer the player accepts, never as a screen they
 * are dropped into.
 */
export async function returnToLife(bundle: PlayBundle): Promise<void> {
  await closeAftermath(bundle.campaign.id, luckPoolMax(statsRecord(bundle.character)));
  // What the job did for their name, kept in the Life log rather than only
  // flashed: Reputation and the tier of work move at settlement, where no Life
  // turn can see them change. Written once per settled job, after the phase
  // has moved, so a failure here costs the line and never the return.
  const news = climbNews({
    events: bundle.climbEvents,
    jobsFinished: bundle.tally.jobsFinished,
    npcs: bundle.npcs,
  });
  if (news?.milestone && !milestoneWritten(bundle.climbEvents, news.settledEventId)) {
    await appendCampaignEvent({
      campaign_id: bundle.campaign.id,
      type: LEDGER_EVENTS.milestone,
      summary: news.milestone,
      data: milestoneEventData({ settledEventId: news.settledEventId }) as unknown as Json,
    });
  }
}

/** An active Job fails as part of the fatal save. */
export async function commitDeathSave(request: RolledDeathSave & { bundle: PlayBundle }) {
  const { bundle, result } = request;
  const runtime = bundle.runtime;
  const failure =
    result.died && bundle.campaign.phase === "job" && runtime?.status === "active"
      ? {
          updatedAt: bundle.missionUpdatedAt ?? null,
          progress: runtimeToUpsert(bundle.campaign.id, failMission(runtime)),
        }
      : undefined;
  return commitCombatDeathSave(request, failure);
}
