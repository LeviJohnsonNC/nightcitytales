/** What a fight did to somebody for good, until a ripperdoc puts it right.
 *
 * One at a time, on the campaign, and nothing but a fight or a ripperdoc ever changes it.
 * What each one costs in a fight is the engine's (`skirmish.json`, `injury`). */
import type { CampaignFlag, Json } from "@/lib/backend";
import {
  appendCampaignEvent,
  getCampaign,
  setCampaignClock,
  setCampaignFlag,
  updateCampaignVitals,
} from "@/lib/backend";
import { advanceClock, atPractice, LEDGER_EVENTS, phaseOf } from "@/engine";
import { SKIRMISH, type Injury } from "@/engine/skirmish";

export const INJURY_FLAG = "lasting_injury";
/** Their ripperdoc has said to come whenever they like, and by whose word (`callFriend`): the
 * next thing fitted costs them no days. */
export const CHAIR_FLAG = "chair_waits";
export function chairWaits(flags: readonly Pick<CampaignFlag, "flag" | "value">[]): string | null {
  const who = flags.find((f) => f.flag === CHAIR_FLAG)?.value;
  return typeof who === "string" && who ? who : null;
}
export const keepChair = (campaignId: string, who: string | null) =>
  setCampaignFlag(campaignId, CHAIR_FLAG, who ?? false);
export type LastingInjury = { part: Injury; day: number };

const PARTS: readonly Injury[] = ["arm", "leg", "eye"];

export function readInjury(
  flags: readonly Pick<CampaignFlag, "flag" | "value">[],
): LastingInjury | null {
  const value = flags.find((f) => f.flag === INJURY_FLAG)?.value as Partial<LastingInjury> | null;
  const part = PARTS.find((p) => p === value?.part);
  return part ? { part, day: typeof value?.day === "number" ? value.day : 0 } : null;
}
/** Safe to ask for twice: it is a fact, not a cost. */
export async function setInjury(campaignId: string, injury: LastingInjury | null): Promise<void> {
  await setCampaignFlag(campaignId, INJURY_FLAG, (injury ?? false) as unknown as Json);
}
/** What it costs to have it put right, in money and hours. */
export const MENDING = SKIRMISH.injury.mending;

/** Why nobody can see to it now, or null when somebody can. */
export function mendingRefusal(input: {
  phase: string;
  eurobucks: number;
  /** Where their ripperdoc works, and where they are standing. */
  practice: string[];
  standing: string | null;
}): string | null {
  if (!["life", "hook"].includes(input.phase)) return "Not while a job is active.";
  if (!atPractice(input.practice, input.standing)) return "It takes the chair, and it isn’t here.";
  if (input.eurobucks < MENDING.cost)
    return `${MENDING.cost}eb, with only ${input.eurobucks}eb on hand.`;
  return null;
}
/** The chair, on rows read now rather than whatever the screen was holding. What it does for
 * them comes first, so a failure halfway can only ever be in their favour. */
export async function mendInjury(input: {
  campaignId: string;
  practice: string[];
}): Promise<LastingInjury> {
  const full = await getCampaign(input.campaignId);
  if (!full?.vitals) throw new Error("Campaign not found.");
  const { campaign, vitals } = full;
  const injury = readInjury(full.flags);
  if (!injury) throw new Error("There is nothing left to put right.");
  const no = mendingRefusal({
    phase: phaseOf(campaign.phase),
    eurobucks: vitals.eurobucks,
    practice: input.practice,
    standing: campaign.location_key,
  });
  if (no) throw new Error(no);
  await setInjury(campaign.id, null);
  await updateCampaignVitals(campaign.id, { eurobucks: vitals.eurobucks - MENDING.cost });
  const day = campaign.day ?? 0;
  await setCampaignClock(
    campaign.id,
    advanceClock({ day, minute: campaign.minute }, MENDING.hours * 60),
  );
  await noteMended(campaign.id, injury, day, MENDING.cost);
  return injury;
}
/** That it was put right, for whatever it cost: a trophy is made of these. */
export const noteMended = (
  campaignId: string,
  injury: LastingInjury,
  day: number,
  cost: number,
): Promise<unknown> =>
  appendCampaignEvent({
    campaign_id: campaignId,
    type: LEDGER_EVENTS.injuryMended,
    summary: `${injuryName(injury)} put right for ${cost ? `${cost}eb` : "nothing"}.`,
    data: { part: injury.part, cost, hours: MENDING.hours, day } as Json,
  });
/** For whoever is telling the story: it is there to be seen, and nothing else fixes it. */
export const injuryLine = (injury: Pick<LastingInjury, "part">): string =>
  `a ${injuryName(injury).toLowerCase()} that stays that way until their ripperdoc puts it right`;
export const injuryName = ({ part }: Pick<LastingInjury, "part">): string =>
  SKIRMISH.injury[part].name;
