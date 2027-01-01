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
import { storyOpening } from "./lifeStoryOps";
import {
  saveJobOffer,
  type OfferResponse,
  type CampaignEventInsert,
  findCampaignNpc,
  resolveTimedHook,
  type Json,
} from "@/lib/backend";
import { runtimeToUpsert } from "@/features/campaign/missionState";
import { statsRecord } from "@/features/play/playModel";
import type { LifeHook } from "./hookOffer";
import {
  oppositionProfileOf,
  reconcileOpposition,
  rememberOpposition,
} from "@/features/campaign/npcOpposition";
import { hasTurned } from "@/features/campaign/friendState";
import { keyOf } from "@/features/campaign/people";
import type { LifeBundle } from "./lifeBundleOps";

export function commitOffer(bundle: LifeBundle, action: OfferResponse) {
  const hook = bundle.hook;
  if (!hook) throw new Error("There is no offer on the table.");
  return saveJobOffer({
    campaign: bundle.campaign.id,
    key: hook.situationKey,
    mission: hook.missionId,
    ...bundle.clock,
    seen: bundle.events.reduce((last, e) => Math.max(e.seq, last), 0),
    payout: hook.terms.payout,
    asked: hook.terms.asked,
    learned: hook.terms.learned,
    ...action,
  });
}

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
  const { mission } = hook;
  // Accepting the offer has already answered "Take the job" in the background beat.
  const runtime = openTheJob(mission, startMission(mission));
  const negotiated = !hook.terms.basePayout
    ? ""
    : hook.terms.payout !== hook.terms.basePayout
      ? ` at ${hook.terms.payout}eb, up from ${hook.terms.basePayout}eb`
      : ` at ${hook.terms.payout}eb`;
  const saved = await commitOffer(bundle, {
    kind: "accept",
    runtime: runtimeToUpsert(campaignId, runtime),
    luck: luckPoolMax(statsRecord(bundle.character)),
    summary: `${hook.terms.basePayout ? "Took the job" : "Said yes"}: ${mission.title} — ${hook.offer.brokerName}${negotiated}`,
    brokerKey: hook.offer.brokerKey,
    brokerName: hook.offer.brokerName,
    ...(hook.credit && { credit: hook.credit }),
    ...openingFor(bundle, hook),
  });
  if (!saved) throw new Error("This offer is no longer available.");
}

/** The first row of a job Life's own Game Master runs: the day it was taken, which is what
 * the client's patience is counted from, and what the player got out of the broker. */
function openingFor(bundle: LifeBundle, hook: LifeHook) {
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
  const used = (opening: CampaignEventInsert) => {
    const preparation: CampaignEventInsert[] = [];
    if (ahead && knows.length)
      preparation.push({
        campaign_id: campaign.id,
        type: "life_action",
        summary: `${calledBy(ahead.name)} had already asked around. ${knows[0]}`,
        data: { ahead: ahead.key, day: clock.day },
      });
    const heard = knows.slice(ahead ? 1 : 0, (ahead ? 1 : 0) + calls);
    if (heard.length)
      preparation.push({
        campaign_id: campaign.id,
        type: "life_action",
        summary: `You made some calls first. ${heard.join(" ")}`,
        data: { card: "made_calls", day: clock.day },
      });
    return {
      opening,
      preparation,
      ...(ready?.learn && knows.length === most && { ready: ready.id }),
    };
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
    return used(storyOpening(campaign.id, story, clock.day, hinted, campaign.location_key));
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
  return used({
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
  if (!nextPhase(bundle.phase, "decline_hook")) return false;
  const theirs = readTheirId(hook.missionId)?.friend.key;
  const npc = theirs && bundle.npcs.find((n) => keyOf(n) === theirs);
  return commitOffer(bundle, {
    kind: "decline",
    reason,
    remember: !theirs,
    ...(npc && {
      person: {
        id: npc.id,
        key: keyOf(npc),
        before: npc.disposition,
        after: clampDisposition(npc.disposition + THEIR_NIGHTS.passed),
      },
    }),
  });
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
  if (ask === "patron" && hook.offer.introduced)
    throw new Error("The client was named in the offer.");
  if (!canAsk(hook.terms, ask, hook.offer)) throw new Error("You have already pushed on that.");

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
  const submit = async (prompt: CampaignEventInsert) => {
    if (!(await commitOffer(bundle, { kind: "ask", prompt })))
      throw new Error("The offer changed. Check the current question.");
  };

  if (!spec.opposedBy) {
    await submit({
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

  await submit({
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
