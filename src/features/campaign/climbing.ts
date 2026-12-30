/** Getting better, written down.
 *
 * What a job was worth, then the Rank it comes to, then the card that was picked, each a write
 * of its own and each looked for first (`engine/climb.ts` works all of it out from the rows). So
 * two tabs, a reload or a connection lost between any two of them give nothing twice, and the
 * next load finishes what was left. No React in here. */
import {
  CLIMB_ROWS,
  LEDGER_EVENTS,
  climbOf,
  countLines,
  handOf,
  ipAwardedEventData,
  isCard,
  isDue,
  markOf,
  pointsFor,
  readIpAwardedEventData,
  roleAbilityOf,
  whatCounted,
  type CardId,
  type Climb,
  type ClimbRow,
  type Counted,
  type Hand,
} from "@/engine";
import { cardTakenEventData, readCardTaken, readRoleRankRaisedEventData } from "@/engine/ledger";
import {
  commitIpAward,
  fileStartingEvent,
  getCampaign,
  getCharacter,
  listCampaignEventsOfTypes,
  listLatestCampaignEventsOfTypes,
  spendIpOnRoleRank,
  type CampaignEvent,
  type FullCampaign,
  type Json,
} from "@/lib/backend";
import { youFrom } from "./you";

/** Every one there is: they are few, and all of them are needed to say where somebody stands. */
const MARKS = [
  LEDGER_EVENTS.ipAwarded,
  LEDGER_EVENTS.roleRankRaised,
  LEDGER_EVENTS.cardTaken,
  LEDGER_EVENTS.jobSettled,
  "mission_started",
];

export type Climbing = {
  name: string;
  roleId: string | null;
  climb: Climb;
  hand: Hand;
  /** What the last job brought and why, and where that took the bar from. Null before the first,
   * and for one somebody judged. */
  last: { id: string; ip: number; lines: { says: string; ip: number }[]; before: number } | null;
  /** The Ranks that came with it. */
  ranks: number[];
  /** The run is over, so there is nothing left to pick for. */
  over: boolean;
  /** Something was written just now, so whatever else shows the character is out of date. */
  changed: boolean;
};

async function rowsOf(campaignId: string): Promise<CampaignEvent[]> {
  const [marks, acts] = await Promise.all([
    listCampaignEventsOfTypes(campaignId, MARKS),
    listLatestCampaignEventsOfTypes(campaignId, CLIMB_ROWS, 1000),
  ]);
  return [...new Map([...marks, ...acts].map((r) => [r.id, r])).values()].sort(
    (a, b) => a.seq - b.seq,
  );
}
const since = (rows: readonly CampaignEvent[]) =>
  rows.filter((r) => r.type === LEDGER_EVENTS.ipAwarded).at(-1)?.seq ?? null;

/** Finish whatever is not finished, and say where they stand. */
export async function loadClimbing(campaignId: string): Promise<Climbing> {
  const full = await getCampaign(campaignId);
  if (!full) throw new Error("Campaign not found.");
  const { campaign } = full;
  const [read, first] = await Promise.all([
    getCharacter(campaign.character_id),
    rowsOf(campaignId),
  ]);
  if (!read) throw new Error("This campaign's character no longer exists.");
  let [character, rows, changed] = [read, first, false];
  const { name, role: roleId } = character.character;

  if (isDue(rows, campaign.status === "lost")) {
    const from = since(rows);
    const count = whatCounted({
      rows: rows.filter((r) => from === null || r.seq > from),
      memories: await listLatestCampaignEventsOfTypes(
        campaignId,
        [LEDGER_EVENTS.peopleRemember],
        800,
      ),
      playerName: name,
    });
    const ip = pointsFor(count);
    try {
      await commitIpAward({
        campaign_id: campaignId,
        kind: "job",
        ip,
        summary: `${ip} Improvement Points: ${countLines(count)
          .map((l) => l.says.toLowerCase())
          .join(", ")}.`,
        data: ipAwardedEventData({ ip, ...count, day: campaign.day }) as unknown as Json,
        expected_last_award_seq: from,
      });
    } catch (error) {
      // Somebody else got there first, which is as good.
      if (since(await rowsOf(campaignId)) === from) throw error;
    }
    rows = await rowsOf(campaignId);
    changed = true;
  }

  const ability = roleAbilityOf(roleId);
  let rank = character.roleAbility?.rank ?? ability?.startingRank ?? 0;
  // The run is what a Rank is written on, so one that is over brings none.
  while (ability && campaign.status === "active" && climbOf(rank, rows).due > rank) {
    try {
      await spendIpOnRoleRank(campaign.character_id, ability.abilityId, rank + 1, 0);
    } catch (error) {
      const now = await getCharacter(campaign.character_id);
      if ((now?.roleAbility?.rank ?? rank) <= rank) throw error;
    }
    [character, rows, changed] = [
      (await getCharacter(campaign.character_id)) ?? character,
      await rowsOf(campaignId),
      true,
    ];
    rank = Math.max(rank + 1, character.roleAbility?.rank ?? 0);
  }

  const climb = climbOf(rank, rows);
  const award = rows.filter((r) => r.type === LEDGER_EVENTS.ipAwarded).at(-1);
  const data = award && readIpAwardedEventData(award.data);
  return {
    ...{ name, roleId, climb, changed },
    over: campaign.status !== "active",
    hand: handOf({ roleId, way: youFrom(character).way, climb, rows }),
    last:
      award && data?.counted
        ? {
            id: award.id,
            ip: data.ip,
            lines: countLines({
              finished: data.counted.finished,
              kinds: data.counted.kinds as Counted[],
            }),
            before: Math.max(markOf(climb.began), climb.points - data.ip),
          }
        : null,
    ranks: rows.flatMap((r: ClimbRow) => {
      const to = r.type === LEDGER_EVENTS.roleRankRaised && readRoleRankRaisedEventData(r.data);
      return to && award && r.seq > award.seq ? [to.toRank] : [];
    }),
  };
}

/** Pick one. The first answer for a Rank is the one that counts, whichever tab it came from, and
 * only something that is on the table can be taken off it. */
export async function takeCard(campaignId: string, rank: number, took: CardId): Promise<void> {
  const { hand } = await loadClimbing(campaignId);
  const deal = hand.owed.find((d) => d.rank === rank);
  if (!deal) return;
  const card = deal.cards.find((c) => c.id === took);
  const left = deal.cards.find((c) => c.id !== took);
  if (!card || !left) throw new Error("That is not one of the two.");
  await fileStartingEvent(campaignId, `card:${rank}`, {
    type: LEDGER_EVENTS.cardTaken,
    summary: `${card.name}. ${card.does}`,
    data: cardTakenEventData({ rank, took, left: left.id }) as unknown as Json,
  });
}

/** The job they have had their other go on. */
export const LOOKED_AGAIN = "looked_again";
/** Once a job, a Stealth roll that fails is rolled again (`play/rollCheck.ts`). */
export function canLookAgain(
  cards: readonly CardId[],
  { campaign, flags }: Pick<FullCampaign, "campaign" | "flags">,
): boolean {
  const job = campaign.phase === "job" && campaign.current_mission_id;
  const used = flags.find((f) => f.flag === LOOKED_AGAIN)?.value;
  return !!job && cards.includes("look_again") && used !== job;
}

/** The cards a campaign's character holds, for whatever they change. */
export async function cardsOf(campaignId: string): Promise<CardId[]> {
  const rows = await listCampaignEventsOfTypes(campaignId, [LEDGER_EVENTS.cardTaken]);
  return rows.flatMap((r) => readCardTaken(r.data)?.took ?? []).filter(isCard);
}
