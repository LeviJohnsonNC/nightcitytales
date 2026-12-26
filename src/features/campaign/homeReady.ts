/** What the campaign keeps of a home's good to whoever lives in it: what they have got ready for
 * the next job, and the last morning a night's sleep ended on. Two flags, nothing but facts, and
 * safe to write twice. What any of it is worth is the engine's (`engine/homeRoom/ready.ts`). */
import { WEAPONS, type GameClock } from "@/engine";
import {
  aNight,
  hadTheirs,
  humanityAt,
  inHand,
  nightWith,
  readReady,
  readyChoices,
  standingOf,
  type HomeRoom,
  type Humanity,
  type KeptReady,
  type Pet,
  type Ready,
} from "@/engine/homeRoom";
import type { FightReady } from "@/features/skirmish/fightState";
import {
  setCampaignFlag,
  updateCampaignVitals,
  type Campaign,
  type CampaignCyberware,
  type CampaignFlag,
  type CampaignVitals,
  type FullCampaign,
  type FullCharacter,
  type Json,
} from "@/lib/backend";

export const HOME_READY_FLAG = "home_ready";
export const HOME_MORNING_FLAG = "home_morning";
type Flags = readonly Pick<CampaignFlag, "flag" | "value">[];

export const readyKept = (flags: Flags): KeptReady | null =>
  readReady(flags.find((f) => f.flag === HOME_READY_FLAG)?.value);
export const lastMorning = (flags: Flags): number | null => {
  const day = flags.find((f) => f.flag === HOME_MORNING_FLAG)?.value;
  return typeof day === "number" ? day : null;
};
export const keepReady = (campaignId: string, kept: KeptReady) =>
  setCampaignFlag(campaignId, HOME_READY_FLAG, kept as unknown as Json);

const whoIs = (character: Pick<FullCharacter, "character" | "roleAbility">) => ({
  role: character.character.role,
  rank: character.roleAbility?.rank ?? 0,
});
/** What they could do in this room, and what it would need for the rest. */
export const couldGetReady = (
  room: HomeRoom,
  { character, inventory }: Pick<FullCampaign, "inventory"> & { character: FullCharacter },
) =>
  readyChoices(room, {
    ...whoIs(character),
    guns: inventory.some(
      (row) =>
        row.quantity > 0 && WEAPONS.some((w) => w.id === row.item_id && w.category === "ranged"),
    ),
  });
/** What they have ready and have not used. */
export const readyFor = (
  flags: Flags,
  character: Pick<FullCharacter, "character" | "roleAbility">,
): Ready | null => {
  const kept = readyKept(flags);
  return kept && inHand(kept, whoIs(character));
};

type OnJob = { campaign: Pick<FullCampaign["campaign"], "phase" | "current_mission_id"> };
/** The same, while they are on the job it was for. It is no help with a Tuesday. */
export const readyOnJob = (ready: Ready | null | undefined, { campaign }: OnJob): Ready | null =>
  ready && campaign.phase === "job" && campaign.current_mission_id ? ready : null;
/** It has done what it was for, on this job. */
export async function spendReady(campaignId: string, ready: Pick<Ready, "id">, job: string) {
  await keepReady(campaignId, { id: ready.id, on: job });
}
/** The part of it that is any use in a fight, and the job it goes on. */
export function readyToFight(
  full: Pick<FullCampaign, "flags" | "campaign">,
  character: Pick<FullCharacter, "character" | "roleAbility">,
): FightReady | null {
  const ready = readyOnJob(readyFor(full.flags, character), full);
  if (!ready || !(ready.hp || ready.sure)) return null;
  return {
    id: ready.id,
    job: full.campaign.current_mission_id!,
    ...(ready.hp && { extra: ready.hp }),
    ...(ready.sure && { sure: ready.sure }),
  };
}

/** Chrome, and what nights in this room can do about it. */
export const humanityIn = (
  room: HomeRoom,
  vitals: Pick<CampaignVitals, "humanity_current" | "humanity_max">,
  cyberware: readonly Pick<CampaignCyberware, "humanity_loss_rolled">[],
  pets: readonly Pet[] = [],
): Humanity =>
  nightWith(
    humanityAt(
      standingOf(room).rank,
      { current: vitals.humanity_current, max: vitals.humanity_max },
      cyberware.map((c) => c.humanity_loss_rolled),
    ),
    pets,
  );
/** A night slept there: the Humanity that came back with it, already written down. The morning is
 * kept first, so a connection that drops cannot be made to give the same night twice. */
export async function nightAtHome(
  at: { campaign: Pick<Campaign, "id">; vitals: CampaignVitals; home: AtHome },
  from: GameClock,
  up: GameClock,
): Promise<number> {
  const { humanity, morning } = at.home;
  if (!humanity || humanity.night <= 0 || !aNight(from, up, morning)) return 0;
  await setCampaignFlag(at.campaign.id, HOME_MORNING_FLAG, up.day);
  await updateCampaignVitals(at.campaign.id, {
    humanity_current: at.vitals.humanity_current + humanity.night,
  });
  return humanity.night;
}

/** All of it, for a screen: what a night there would do, and what they have got ready. */
export type AtHome = {
  humanity: Humanity | null;
  ready: Ready | null;
  /** They have had their one for the job they are on. */
  had: boolean;
  morning: number | null;
};
export function homeDoes(
  full: Pick<FullCampaign, "campaign" | "flags" | "vitals" | "cyberware">,
  character: Pick<FullCharacter, "character" | "roleAbility">,
  room: HomeRoom | undefined,
  pets: readonly Pet[] = [],
): AtHome {
  const { campaign, flags, vitals, cyberware } = full;
  return {
    humanity: room && vitals ? humanityIn(room, vitals, cyberware, pets) : null,
    ready: readyFor(flags, character),
    had: campaign.phase === "job" && hadTheirs(readyKept(flags), campaign.current_mission_id),
    morning: lastMorning(flags),
  };
}
