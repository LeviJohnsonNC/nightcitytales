/** What the climb says: what a Rank brings, how far the next one is, why a card is on the table. */
import {
  ROLE_RANK_MAX,
  KNOWN_RANK,
  TOP_RANK,
  roleRankPreview,
  waySays,
  workAtRank,
  type Climb,
  type Dealt,
} from "@/engine";
import { CHARACTERS, ranksOf, roleMoveOf, type CharacterId } from "@/engine/skirmish";

const isCharacter = (role: string | null): role is CharacterId =>
  (CHARACTERS as (string | null)[]).includes(role);

/** What comes with a Rank by itself: their own move in a fight, and what they can ask for. */
export function rankBrings(role: string | null, rank: number): { name: string; does: string }[] {
  const out: { name: string; does: string }[] = [];
  if (isCharacter(role)) {
    const grows = ranksOf(role).find((r) => r.at === rank);
    if (grows) out.push({ name: roleMoveOf(role, rank).name, does: grows.gives });
  }
  const more = roleRankPreview(role, rank - 1, ROLE_RANK_MAX)?.changes ?? [];
  const work = workAtRank(rank);
  return [
    ...out,
    ...more.map((c) => ({ name: c.label, does: c.detail })),
    ...(work
      ? [
          {
            name: work.name,
            does: "Better paid, and harder to walk away from. You're good enough.",
          },
        ]
      : []),
    ...(rank === KNOWN_RANK
      ? [
          {
            name: "Word gets round",
            does: "People have heard how you work. So has anybody who wants you dead.",
          },
        ]
      : []),
  ];
}

/** What the bar is filling towards. Past the top Rank it is another card, and no Rank. */
export const nextUp = ({ next }: Climb): string =>
  next.rank > TOP_RANK ? "Another card" : `Rank ${next.rank}`;
/** About how many jobs, going by what most of them bring. */
const A_JOB = 40;
export function howFar({ points, next }: Climb): string {
  const left = next.at - points;
  const jobs = Math.max(1, Math.round(left / A_JOB));
  return `${left} points to go. ${jobs === 1 ? "One good job" : `About ${jobs} jobs`}.`;
}

/** Why this one is on the table. */
export const whyThis = (card: Dealt, roleName: string): string =>
  card.because === "role"
    ? `Only a ${roleName} gets this`
    : card.because === "back"
      ? "You turned this down once"
      : waySays(card.because);
