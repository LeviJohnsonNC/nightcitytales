/** Who has died in this campaign, and stays dead.
 *
 * Somebody in the player's phone is marked on their own row, which everything that lists
 * people already leaves out. This is the list the GM is held to as well: it covers the
 * barman, the shopkeeper and the stranger with a name, who have no row, and it outlives the
 * window of the ledger a turn reads. */
import {
  castSuccessor,
  clampDisposition,
  successionNews,
  type CastMember,
  type Vendor,
} from "@/engine";
import {
  listCampaignFlags,
  listSituations,
  saveCampaignNpc,
  setCampaignFlag,
  setNpcDisposition,
  setNpcStatus,
  setSituationStatus,
  upsertSituations,
  type CampaignFlag,
  type CampaignNpc,
  type Json,
} from "@/lib/backend";
import { acquaintanceOf } from "./people";
import { castMemberFrom, castMemberInRole, castRowFor, castSeedFrom } from "./castSeeding";

export const THE_DEAD_FLAG = "the_dead";
const MOST = 60;

export type Dead = {
  id: string;
  name: string;
  /** Where it happened, which is where anybody without a phone number was from. */
  at: string;
  day: number;
  /** The player knew them, so the news follows the player about. */
  known: boolean;
};

export function readTheDead(flags: readonly Pick<CampaignFlag, "flag" | "value">[]): Dead[] {
  const value = flags.find((f) => f.flag === THE_DEAD_FLAG)?.value;
  if (!Array.isArray(value)) return [];
  return value.flatMap((row) => {
    const d = (row ?? {}) as Record<string, unknown>;
    return typeof d["id"] === "string" && typeof d["name"] === "string" && d["id"] && d["name"]
      ? [
          {
            id: d["id"],
            name: d["name"],
            at: typeof d["at"] === "string" ? d["at"] : "",
            day: typeof d["day"] === "number" ? d["day"] : 0,
            known: d["known"] === true,
          },
        ]
      : [];
  });
}

/** Who is missing from a place. "The barman" of one bar is not the barman of the next. */
export const deadHere = (dead: readonly Dead[], here: string): Dead[] =>
  dead.filter((d) => d.known || d.at === here);

/** Who runs a shop, unless they are dead. Somebody without a name does after that. */
export const keeperOf = (shop: Vendor, dead: readonly Dead[]): Vendor["keeper"] =>
  dead.some((d) => d.id === shop.id) ? undefined : shop.keeper;

/** Bury them. Safe to ask for twice: a death is a fact, not a cost. */
export async function buryTheDead(input: {
  campaignId: string;
  npcs: readonly CampaignNpc[];
  people: readonly { id: string; name: string }[];
  at: string;
  day: number;
}): Promise<void> {
  const { campaignId, npcs, people, at, day } = input;
  if (!people.length) return;
  const rowOf = (id: string) => npcs.find((n) => (n.npc_id ?? n.name) === id);
  const flags = await listCampaignFlags(campaignId);
  const before = readTheDead(flags);
  const fresh = people
    .filter((p) => !deadHere(before, at).some((d) => d.id === p.id))
    .flatMap((p) => {
      const row = rowOf(p.id);
      const was = row && acquaintanceOf(row)?.was;
      const gone = { id: p.id, name: p.name, at, day, known: !!row };
      // The bartender they had got to know is not behind the bar either.
      return was && was.who !== p.id
        ? [gone, { ...gone, id: was.who, at: was.at, known: false }]
        : [gone];
    });
  if (fresh.length)
    await setCampaignFlag(
      campaignId,
      THE_DEAD_FLAG,
      [...before, ...fresh].slice(-MOST) as unknown as Json,
    );
  const waiting = await listSituations(campaignId);
  for (const { id } of people) {
    const row = rowOf(id);
    if (!row) continue;
    if (row.status !== "dead") await setNpcStatus(row.id, "dead");
    // Whatever they were waiting on, they are not waiting now.
    // A job they had offered is the caller's to turn down (`passOnHook`).
    for (const s of waiting)
      if (s.npc_key === id && s.status === "live" && s.category !== "hook")
        await setSituationStatus(campaignId, s.situation_key, "resolved");
    await fillTheirChair({ campaignId, npcs, flags, dead: row, day });
  }
}

/** Somebody has to answer the phone. A campaign without a fixer has no work in it. */
async function fillTheirChair(input: {
  campaignId: string;
  npcs: readonly CampaignNpc[];
  flags: CampaignFlag[];
  dead: CampaignNpc;
  day: number;
}): Promise<CastMember | null> {
  const { campaignId, npcs, dead, day } = input;
  const was = castMemberFrom(dead);
  const others = npcs.filter((n) => n.id !== dead.id);
  if (!was || castMemberInRole([...others], was.role)) return null;
  const next = castSuccessor({
    seed: castSeedFrom(input.flags) ?? 0,
    role: was.role,
    dead: was.name,
    met: npcs.map((n) => n.name),
  });
  if (!next) return null;
  const saved = await saveCampaignNpc(campaignId, next.key, castRowFor(next));
  await setNpcDisposition(saved.id, clampDisposition(next.disposition));
  await upsertSituations(campaignId, [
    {
      situationKey: `took_over_${next.role}`,
      category: "people",
      title: `${next.name} has taken over from ${was.name}`,
      summary: successionNews(next, was.name),
      npcKey: next.key,
      status: "live",
      severity: 3,
      data: { availableFromDay: day + 1 } as unknown as Json,
    },
  ]);
  return next;
}
