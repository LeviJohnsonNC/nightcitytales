/**
 * What has become of somebody the player knows, which is kept on their own row: laid up after
 * a fight they were in for the player, or on their way over to the other side
 * (`engine/turning.ts`). Whoever reads the people reads this with them.
 */
import {
  CAUSES,
  calledBy,
  daysLaidUp,
  everyMatter,
  isAbout,
  isPlayersWord,
  nearestWithTag,
  nextTurning,
  readTurning,
  turningDue,
  turningSays,
  type Cause,
  type Turning,
} from "@/engine";
import { LEDGER_EVENTS, readLifeFightMarks } from "@/engine/ledger";
import {
  appendCampaignEvent,
  saveCampaignNpc,
  setNpcDisposition,
  setSituationStatus,
  upsertSituations,
  type CampaignEvent,
  type CampaignNpc,
  type Json,
} from "@/lib/backend";
import type { Closeness } from "./closer";
import { keyOf, knownAs, peopleIn } from "./people";

type Row = Pick<CampaignNpc, "data">;
const bagOf = (npc: Row) => (npc.data ?? {}) as Record<string, unknown>;

export type LaidUp = { at: string; day: number; until: number };
/** Where somebody is lying, and until when, or null for whoever is up and about. */
export function laidUp(npc: Row, day: number): LaidUp | null {
  const { at, day: from, until } = (bagOf(npc)["laidUp"] ?? {}) as Record<string, unknown>;
  return typeof at === "string" && typeof until === "number" && day < until
    ? { at, day: typeof from === "number" ? from : day, until }
    : null;
}
/** Everybody alive who could come if they were asked. */
export const upAndAbout = (npcs: readonly CampaignNpc[], day: number): CampaignNpc[] =>
  npcs.filter((n) => n.status !== "dead" && !laidUp(n, day));

/** Put to bed at the nearest place that does that, by how it went for them. Asked twice about
 * the same fight, it is the same bed for the same days. */
export async function layUp(
  campaignId: string,
  npc: CampaignNpc,
  { at, day, saved }: { at: string; day: number; saved: boolean },
): Promise<LaidUp | null> {
  const bed = (["clinic", "hospital", "ripperdoc"] as const)
    .flatMap((tag) => nearestWithTag(at, tag, { limit: 1 }))
    .at(0)?.key;
  if (!bed) return null;
  const down = { at: bed, day, until: day + daysLaidUp(saved) };
  await saveCampaignNpc(campaignId, keyOf(npc), {
    data: { ...bagOf(npc), laidUp: down } as unknown as Json,
  });
  return down;
}

export const turningOf = (npc: Row): Turning | null => readTurning(bagOf(npc)["turning"]);
/** Gone over to the other side, and not back. */
export const hasTurned = (npc: Row): boolean => turningOf(npc)?.at === "turned";
export const turningKey = (key: string) => `turning_${key}`;

/** Everything the player did to somebody that would be reason enough. */
export function causesFor(npc: CampaignNpc, memories: readonly CampaignEvent[]): Cause[] {
  const who = knownAs(npc);
  const people = peopleIn(memories);
  const theirs = everyMatter(people).filter((m) => isPlayersWord(m.kind) && isAbout(m, who));
  const words = people.changes
    .filter((c) => c.how === "broken" && theirs.some((m) => m.id === c.id))
    .map((c) => ({ kind: "word" as const, day: c.day }));
  const harms = memories.flatMap((row) => {
    const marks = readLifeFightMarks(row.data);
    const kind = CAUSES.find((c) => c !== "word" && marks?.[c]?.includes(who.key));
    return marks && kind ? [{ kind, day: marks.day }] : [];
  });
  return [...words, ...harms];
}

/** One day of it, for everybody it could happen to. At most one of them has news. */
export async function turnToday(input: {
  campaignId: string;
  day: number;
  npcs: readonly CampaignNpc[];
  closer: readonly Closeness[];
  memories: readonly CampaignEvent[];
}): Promise<{ npc: CampaignNpc; turning: Turning } | null> {
  const { campaignId, day } = input;
  for (const { key, step } of input.closer) {
    const npc = input.npcs.find((n) => keyOf(n) === key && n.status !== "dead");
    if (!npc) continue;
    const turning = nextTurning({
      now: turningOf(npc),
      trusted: step !== "know",
      disposition: npc.disposition,
      causes: causesFor(npc, input.memories),
      day,
    });
    if (!turning) continue;
    const name = calledBy(npc.name);
    const { title, says } = turningSays(turning, name);
    await saveCampaignNpc(campaignId, key, {
      data: { ...bagOf(npc), turning } as unknown as Json,
    });
    if (turning.at === "turned") {
      await setNpcDisposition(npc.id, -3);
      await setSituationStatus(campaignId, turningKey(key), "resolved");
    } else if (turning.at === "over") {
      await setSituationStatus(campaignId, turningKey(key), "resolved");
      await setSituationStatus(campaignId, `grudge_${key}`, "resolved");
    }
    if (turning.at !== "over")
      await upsertSituations(campaignId, [
        {
          situationKey: turning.at === "turned" ? `grudge_${key}` : turningKey(key),
          category: "pressure",
          title,
          summary: says,
          npcKey: key,
          status: "live",
          severity: turning.at === "turned" ? 5 : 4,
          dueDay: turning.at === "turned" ? day + turningDue : turning.by,
        },
      ]);
    await appendCampaignEvent({
      campaign_id: campaignId,
      type: LEDGER_EVENTS.friendTurning,
      summary: `${title}. ${turning.at === "over" ? "" : says}`.trim(),
      data: { who: key, name: npc.name, ...turning } as unknown as Json,
    });
    return { npc, turning };
  }
  return null;
}
