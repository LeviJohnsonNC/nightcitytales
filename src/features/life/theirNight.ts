/** When somebody who would bleed for the player asks them along on a night of their own
 * (`engine/theirs`), which is the only way there is to become family. It comes on its day, once,
 * and the second some days after the first, whatever became of that. Pure. */
import {
  cameTo,
  isTheirs,
  JOB_TIERS,
  readTheirId,
  theirId,
  nightsWith,
  THEIR_NIGHTS,
  type GoodAt,
  type JobTier,
  type TaleTier,
} from "@/engine";
import { readJobSettledMeta, readStoryEnd } from "@/engine/ledger";
import type { Feud } from "@/features/campaign/feud";
import type { Closeness } from "@/features/campaign/closer";
import { turningOf, upAndAbout } from "@/features/campaign/friendState";
import { goodAtOf } from "@/features/campaign/fromBefore";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import { keyOf } from "@/features/campaign/people";
import { atMost2 } from "@/engine/tales/deal";
import { goodAt, hashed } from "@/engine/stories/partner";
import type { CampaignEvent, CampaignNpc } from "@/lib/backend";

/** An offer there has been, and the day it was made. */
export type Offered = { id: string; on: number | null };

/** The nights somebody has already asked the player along on, oldest first. */
export const askedBefore = (key: string, offered: readonly string[]) =>
  offered.filter((id) => readTheirId(id)?.friend.key === key);

export function nextTheirNight(on: {
  campaignId: string;
  day: number;
  tier: JobTier;
  npcs: readonly CampaignNpc[];
  closer: readonly Closeness[];
  /** Where the ripperdoc works in this campaign, which is where theirs starts. */
  worksAt?: (role: "ripperdoc" | "landlord") => string | undefined;
  offered: readonly Offered[];
  settledJobs: readonly Pick<CampaignEvent, "data">[];
  /** Whoever wants them dead, who asks once there is nobody left to send. */
  feud?: Feud | null;
}): { id: string; caller: { key: string; name: string; standing: string } } | null {
  const { day, offered, settledJobs } = on;
  // Never one on top of another, whoever it is that asks.
  const last = Math.max(-Infinity, ...offered.flatMap((o) => (isTheirs(o.id) ? [o.on ?? 0] : [])));
  if (day < last + THEIR_NIGHTS.apart) return null;
  const ids = offered.map((o) => o.id);
  const tier = atMost2(
    Math.max(
      0,
      JOB_TIERS.findIndex((t) => t.id === on.tier.id),
    ) as TaleTier,
  );
  const { feud } = on;
  if (feud?.now.at === "night" && day >= feud.now.from && !askedBefore(feud.key, ids).length) {
    const { key, name } = feud;
    // Somebody who is still in a bed over it waits until they can stand up.
    if (upAndAbout(on.npcs, day).some((n) => keyOf(n) === key))
      return {
        id: theirId({
          night: 1,
          seed: hashed(`${on.campaignId}:${key}:1`),
          tier,
          friend: { key, name, good: "bruiser" },
        }),
        caller: {
          key,
          name,
          standing: "who wants the player dead, and is asking them all the same",
        },
      };
  }
  for (const friend of on.closer) {
    const { key, name, since } = friend;
    if (!nightsWith(name) || !cameTo(friend.step, "bleed") || since === null) continue;
    const npc = upAndAbout(on.npcs, day).find((n) => keyOf(n) === key);
    // Somebody who has a quarrel with the player, or trouble of the ordinary sort, waits.
    const turning = npc && turningOf(npc);
    if (!npc || friend.cold || friend.inTrouble || (turning && turning.at !== "over")) continue;
    const before = offered.filter((o) => readTheirId(o.id)?.friend.key === key);
    if (before.length >= nightsWith(name)) continue;
    const [first] = before;
    const over =
      first && settledJobs.find((r) => readJobSettledMeta(r.data).missionId === first.id);
    const from = first
      ? Math.max(first.on ?? 0, (over && readJobSettledMeta(over.data).day) ?? 0) +
        THEIR_NIGHTS.second
      : since + THEIR_NIGHTS.first;
    if (day < from) continue;
    const ended = over && readStoryEnd(over.data);
    const role = castMemberFrom(npc)?.role ?? "";
    const night = first ? 2 : 1;
    const at = role === "ripperdoc" || role === "landlord" ? on.worksAt?.(role) : undefined;
    return {
      id: theirId({
        night,
        seed: hashed(`${on.campaignId}:${key}:${night}`),
        tier,
        friend: { key, name, good: goodAt({ id: key, role, good: goodAtOf(npc) }) as GoodAt },
        before: ended?.there ? (ended.id as "home") : null,
        ...(at && { at }),
      }),
      caller: { key, name, standing: "who is asking you and nobody else" },
    };
  }
  return null;
}

/** Whether somebody who asked can still be there for it. */
export const canStillAsk = (
  missionId: string,
  npcs: readonly CampaignNpc[],
  dead: readonly string[],
): boolean => {
  if (!isTheirs(missionId)) return true;
  const { key, name } = readTheirId(missionId)!.friend;
  const npc = npcs.find((n) => keyOf(n) === key);
  return !!npc && npc.status !== "dead" && !dead.includes(name) && turningOf(npc)?.at !== "turned";
};
