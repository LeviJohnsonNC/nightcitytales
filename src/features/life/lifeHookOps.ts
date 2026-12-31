/**
 * The offer on the table: accepting it (the only door into a Job), passing on
 * it and pushing on its terms. What a push bought is settled with the other
 * checks, in lifeTurnOps.ts, which also narrates a refusal. Split out of
 * lifeOps.ts, which re-exports these.
 * No React and no TanStack Query in here.
 */

import {
  CARD_DOES,
  calledBy,
  canAsk,
  getSkill,
  hookAskSpec,
  jobFile,
  jobNow,
  JOB_DAYS,
  JOB_TOLD,
  jobMovedEventData,
  LEDGER_EVENTS,
  luckPoolMax,
  nextPhase,
  nextToLearn,
  openTheJob,
  resolveSkillId,
  startMission,
  readTheirId,
  THEIR_NIGHTS,
  clampDisposition,
  BROKER_DEFAULT_SKILL_LEVEL,
  BROKER_DEFAULT_STAT,
  type HookAsk,
  type JobPart,
  type Opposition,
  nextLead,
  storyNow,
  storyOf,
} from "@/engine";
import { startTheStory } from "./lifeStoryOps";
import {
  appendCampaignEvent,
  findCampaignNpc,
  resolveTimedHook,
  setCampaignPhase,
  setNpcDisposition,
  setCampaignFlag,
  setSituationStatus,
  updateCampaign,
  updateCampaignVitals,
  type Json,
} from "@/lib/backend";
import { runtimeToUpsert, saveMissionRuntime } from "@/features/campaign/missionState";
import { statsRecord } from "@/features/play/playModel";
import { JOB_PAYOUT_FLAG, type LifeHook } from "./hookOffer";
import {
  oppositionProfileOf,
  reconcileOpposition,
  rememberOpposition,
} from "@/features/campaign/npcOpposition";
import { rememberDeclined } from "@/features/campaign/worldTick";
import { spendReady } from "@/features/campaign/homeReady";
import { addToTally } from "@/features/campaign/tally";
import { hasTurned } from "@/features/campaign/friendState";
import { keyOf } from "@/features/campaign/people";
import type { LifeBundle } from "./lifeBundleOps";

/**
 * The ONLY door into a job. The player's, never the narrator's: they press it, or say
 * yes in so many words. The hook is marked taken, a mission is started, and the phase
 * moves to `job`. The screen and the Game Master stay the ones they have.
 */
export async function acceptHook(bundle: LifeBundle): Promise<void> {
  const hook = bundle.hook;
  if (!hook) throw new Error("There is no offer on the table.");
  const campaignId = bundle.campaign.id;
  const to = nextPhase(bundle.phase, "accept_hook");
  if (!to) throw new Error("This campaign is not holding an offer right now.");

  // THE job, not A job: the mission that was pitched, generated before the offer
  // was ever made and carried on the hook ever since.
  const { missionId, mission } = hook;
  // Accepting the offer has already answered "Take the job" in the background beat.
  const runtime = openTheJob(mission, startMission(mission));
  if (hook.dueDay !== undefined) {
    const result = await resolveTimedHook(campaignId, hook.situationKey, {
      command: "accept",
      runtime: runtimeToUpsert(campaignId, runtime),
      expected_payout: hook.terms.payout,
    });
    if (result !== "accepted") throw new Error("This offer is no longer available.");
    await startTheClock(bundle, hook);
    return;
  }
  await saveMissionRuntime(campaignId, runtime);
  await updateCampaign(campaignId, {
    current_mission_id: missionId,
    ip_awarded: null,
    status: "active",
  });
  // A fee that was argued upwards is carried on the campaign, so the job pays
  // what was agreed rather than what was printed.
  await setCampaignFlag(campaignId, JOB_PAYOUT_FLAG, hook.terms.payout as unknown as Json);
  // A job is a session: the Luck Pool refills on the same boundary IP is awarded on.
  await updateCampaignVitals(campaignId, {
    luck_current: luckPoolMax(statsRecord(bundle.character)),
  });
  await setSituationStatus(campaignId, hook.situationKey, "resolved");
  const negotiated = !hook.terms.basePayout
    ? ""
    : hook.terms.payout !== hook.terms.basePayout
      ? ` at ${hook.terms.payout}eb, up from ${hook.terms.basePayout}eb`
      : ` at ${hook.terms.payout}eb`;
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: "mission_started",
    summary: `${hook.terms.basePayout ? "Took the job" : "Said yes"}: ${mission.title} — ${hook.offer.brokerName}${negotiated}`,
    // The broker rides on the event, so settlement can find the person who owes
    // the money without having to reconstruct who offered the job.
    data: {
      missionId,
      payout: hook.terms.payout,
      openingCash: bundle.vitals.eurobucks,
      brokerKey: hook.offer.brokerKey,
      brokerName: hook.offer.brokerName,
    } as unknown as Json,
  });
  // Counted rather than re-derived: the record has to remember fifty sessions
  // and a turn only reads the last 200 rows.
  await addToTally(campaignId, { jobsTaken: 1 });
  await startTheClock(bundle, hook);
  await setCampaignPhase(campaignId, to);
}

/** The first row of a job Life's own Game Master runs: the day it was taken, which is what
 * the client's patience is counted from, and what the player got out of the broker. */
async function startTheClock(bundle: LifeBundle, hook: LifeHook): Promise<void> {
  const { campaign, clock } = bundle;
  const story = storyOf(hook.missionId);
  const { ready } = bundle.home;
  // A fixer who is family has asked around. Nobody has to when it is one of their own nights.
  const ahead = readTheirId(hook.missionId) ? null : asksAround(bundle);
  // Read up before there was a job, it was this one they were reading about.
  const calls = bundle.cards.includes("made_calls") ? CARD_DOES.made_calls.things : 0;
  const most = (ahead ? 1 : 0) + calls + (ready?.learn ? 1 : 0);
  /** What they set out knowing, for as long as there is anything to know. */
  const knows: string[] = [];
  const used = async () => {
    if (ahead && knows.length)
      await appendCampaignEvent({
        campaign_id: campaign.id,
        type: "life_action",
        summary: `${calledBy(ahead.name)} had already asked around. ${knows[0]}`,
        data: { ahead: ahead.key, day: clock.day },
      });
    const heard = knows.slice(ahead ? 1 : 0, (ahead ? 1 : 0) + calls);
    if (heard.length)
      await appendCampaignEvent({
        campaign_id: campaign.id,
        type: "life_action",
        summary: `You made some calls first. ${heard.join(" ")}`,
        data: { card: "made_calls", day: clock.day },
      });
    if (ready?.learn && knows.length === most) await spendReady(campaign.id, ready, hook.missionId);
  };
  if (story) {
    const hinted: string[] = [];
    while (hinted.length < most) {
      const move = { missionId: story.id, day: clock.day, hinted };
      const lead = nextLead(story, storyNow(story, [move], clock.day), { placeKey: "" });
      if (!lead?.step.hint || hinted.includes(lead.step.id)) break;
      hinted.push(lead.step.id);
      knows.push(lead.step.hint);
    }
    await startTheStory(campaign.id, story, clock.day, hinted);
    return used();
  }
  const told = JOB_TOLD.filter((ask) => hook.terms.learned.includes(ask));
  const file = jobFile(hook.mission);
  const learned: JobPart[] = [];
  while (file && learned.length < most) {
    const move = { missionId: hook.missionId, day: clock.day, learned };
    const word = nextToLearn(jobNow(file, [move], clock.day), false);
    if (!word) break;
    learned.push(word.part);
    knows.push(word.knack);
  }
  await appendCampaignEvent({
    campaign_id: campaign.id,
    type: LEDGER_EVENTS.jobMoved,
    summary: `Pick it up by the end of day ${clock.day + JOB_DAYS}.`,
    data: jobMovedEventData({
      missionId: hook.missionId,
      day: clock.day,
      ...(told.length && { told }),
      ...(learned.length && { learned }),
    }) as unknown as Json,
  });
  await used();
}
/** The fixer, once they are family and nothing is wrong between them (`people-closer.json`'s
 * `stays`). */
const asksAround = (bundle: LifeBundle) =>
  bundle.closer.find(
    (c) => c.role === "fixer" && c.step === "family" && !c.cold && !troubledBy(bundle, c.key),
  );
const troubledBy = (bundle: LifeBundle, key: string) => {
  const npc = bundle.npcs.find((n) => keyOf(n) === key);
  return !npc || hasTurned(npc);
};

/**
 * Turn the offer down (or let it go cold). The campaign goes back to living. False
 * when there was nothing left to turn down. Writes only: who says what about it is
 * the turn's (`declineHook`, or the scene the player refused it in).
 */
export async function passOnHook(bundle: LifeBundle, reason: string): Promise<boolean> {
  if (!bundle.hook) return false;
  const hook = bundle.hook;
  const campaignId = bundle.campaign.id;
  const title = hook.mission.title;
  if (hook.dueDay !== undefined) {
    const result = await resolveTimedHook(campaignId, hook.situationKey, {
      command: "decline",
      reason,
    });
    if (result !== "declined") return false;
  } else {
    await setSituationStatus(campaignId, hook.situationKey, "expired");
    await appendCampaignEvent({
      campaign_id: campaignId,
      type: "hook_declined",
      summary: `Passed on ${title}.`,
      // The title and the day ride along so the world tick can have somebody else
      // take the job later. A gig you passed on that nobody ever does was never a
      // choice, just a reroll.
      data: {
        reason,
        title,
        missionId: hook.missionId,
        day: bundle.clock.day,
      } as unknown as Json,
    });
    await addToTally(campaignId, { jobsDeclined: 1 });
    const to = nextPhase(bundle.phase, "decline_hook");
    if (to) await setCampaignPhase(campaignId, to);
  }
  // Written down rather than left to be re-derived: the world tick used to scan
  // the whole campaign for declines on every day that passed.
  const theirs = readTheirId(hook.missionId)?.friend.key;
  if (!theirs) await rememberDeclined(campaignId, { title, day: bundle.clock.day });
  // Nobody else is going to do this one, and it was a friend who asked.
  const npc = theirs && bundle.npcs.find((n) => keyOf(n) === theirs);
  if (npc) await setNpcDisposition(npc.id, clampDisposition(npc.disposition + THEIR_NIGHTS.passed));
  return true;
}

/**
 * Push on the terms of an offer.
 *
 * Posts the check and stops, exactly like every other proposed check: the player
 * rolls it themselves on the same card, and settleNegotiation below decides what
 * it bought. The model is not in this path at all until there is a result to
 * describe.
 */
export async function pushHook(bundle: LifeBundle, ask: HookAsk): Promise<void> {
  const hook = bundle.hook;
  if (!hook) throw new Error("There is no offer on the table.");
  if (!canAsk(hook.terms, ask)) throw new Error("You have already pushed on that.");

  const campaignId = bundle.campaign.id;
  if (hook.dueDay !== undefined) {
    const result = await resolveTimedHook(campaignId, hook.situationKey, { command: "expire" });
    if (result !== "open") return;
  }
  const spec = hookAskSpec(ask);
  const skillId = resolveSkillId(spec.skillId);
  if (!skillId) throw new Error(`No printed Skill named "${spec.skillId}".`);
  const skillName = getSkill(skillId).name;
  const negotiation = { ask, situationKey: hook.situationKey };

  if (!spec.opposedBy) {
    await appendCampaignEvent({
      campaign_id: campaignId,
      type: "check_prompt",
      summary: `${skillName} check — DV ${spec.dv}`,
      data: { skillId, skillName, dv: spec.dv, intent: spec.blurb, negotiation } as unknown as Json,
    });
    return;
  }

  const opposingSkillId = resolveSkillId(spec.opposedBy);
  if (!opposingSkillId) throw new Error(`No printed Skill named "${spec.opposedBy}".`);

  // The broker's own numbers. A fixer the campaign has already seen resist
  // something keeps the numbers they resisted with; a new one is written down
  // now, so pushing them twice is pushing the same person twice.
  const npc = await findCampaignNpc(campaignId, hook.offer.brokerKey);
  const proposed: Opposition = {
    name: hook.offer.brokerName,
    skillId: opposingSkillId,
    skillLevel: BROKER_DEFAULT_SKILL_LEVEL,
    statValue: BROKER_DEFAULT_STAT,
  };
  const { opposition, remembered } = reconcileOpposition(proposed, oppositionProfileOf(npc));
  await rememberOpposition({
    campaignId,
    npcKey: hook.offer.brokerKey,
    npcName: hook.offer.brokerName,
    npc,
    opposition,
  });

  await appendCampaignEvent({
    campaign_id: campaignId,
    type: "check_prompt",
    summary: `${skillName} check — opposed by ${hook.offer.brokerName}`,
    data: {
      skillId,
      skillName,
      intent: spec.blurb,
      negotiation,
      opposition: {
        npcKey: hook.offer.brokerKey,
        npcName: hook.offer.brokerName,
        skillId: opposition.skillId,
        skillLevel: opposition.skillLevel,
        statValue: opposition.statValue,
        remembered,
      },
    } as unknown as Json,
  });
}
