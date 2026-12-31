/**
 * Looks for a mix of cards that wins everything. It makes up characters who took their cards at
 * random, one pick at a time off the game's own deal, and plays each through the hardest fights
 * there are. Then it plays the best of them again, on fights they have not seen, because the best
 * of a hundred is mostly luck.
 *
 *   bun run tools/pacing/mixes.ts --roles fixer,solo --n 60 --each 8 --again 120
 */
import {
  cardTakenEventData,
  climbOf,
  handOf,
  ipAwardedEventData,
  markOf,
  presetsFor,
  seededRng,
  type CardId,
  type ClimbRow,
} from "../../src/engine";
import type { Sheet } from "../../src/engine/skirmish";
import { playedOut } from "../../src/engine/skirmish/__tests__/sensible";
import { FIGHTS, GUNS } from "./fights";

const arg = (name: string, or: string) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? or : process.argv[at + 1]!;
};
const N = Number(arg("n", "60"));
const EACH = Number(arg("each", "8"));
const AGAIN = Number(arg("again", "120"));
const FIGHT = arg("fight", "blood");
const PLAYS = ["", "blast", "close", "talk", "unseen"] as const;
type Plays = (typeof PLAYS)[number];
type Mix = { cards: CardId[]; gun: string; plays: Plays };

/** Every card somebody has by Rank 10, taken without looking. */
function mixOf(roleId: string, rng: () => number): Mix {
  const some = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)]!;
  const way = some(presetsFor(roleId)).id;
  const rows: ClimbRow[] = [];
  const add = (type: string, data: unknown) =>
    rows.push({ id: `r${rows.length}`, seq: rows.length + 1, type, data } as ClimbRow);
  const cards: CardId[] = [];
  for (let rank = 5; rank <= 10; rank++) {
    const ip = markOf(rank) - markOf(rank - 1);
    add("ip_awarded", ipAwardedEventData({ ip, finished: true, kinds: [], day: rank }));
    add("role_rank_raised", { ability_id: "x", from_rank: rank - 1, to_rank: rank, cost: 0 });
    const [deal] = handOf({ roleId, way, climb: climbOf(rank, rows), rows }).owed;
    const one = Math.floor(rng() * 2) as 0 | 1;
    const [took, left] = [deal!.cards[one].id, deal!.cards[one ? 0 : 1].id];
    add("card_taken", cardTakenEventData({ rank, took, left }));
    cards.push(took);
  }
  return { cards, gun: some(Object.keys(GUNS)), plays: some(PLAYS) };
}
function won(role: string, mix: Mix, from: number, n: number): number {
  let wins = 0;
  for (let i = from; i < from + n; i++) {
    const rng = seededRng(i * 97 + 13);
    const { itemId, spare } = GUNS[mix.gun]!;
    const total = 18;
    const mine = {
      ...{ hp: 45, hpMax: 45, chrome: ["neural_link"], role, rank: 10, spare, stealth: total },
      guns: [{ id: "row", itemId, loaded: null, total }],
      grenades: { frag: 2 },
      blades: [{ itemId: "heavy_melee", total }],
    } satisfies Partial<Sheet>;
    const start = FIGHTS[FIGHT]!(i, mine, rng, mix.cards, false);
    const { plays } = mix;
    const { state } = playedOut(start, rng, { role: true, ...(plays && { plays }) });
    if (state.outcome === "won") wins++;
  }
  return wins;
}

for (const role of arg("roles", "fixer").split(",")) {
  const rng = seededRng(role.length * 31 + role.charCodeAt(0));
  const all = Array.from({ length: N }, (_, i) => {
    const mix = mixOf(role, rng);
    return { mix, wins: won(role, mix, i * EACH, EACH) };
  });
  const mean = all.reduce((n, m) => n + m.wins, 0) / (N * EACH);
  const best = [...all].sort((a, b) => b.wins - a.wins).slice(0, 3);
  console.log(`${role} | ${FIGHT} | all of them ${Math.round(mean * 100)}`);
  for (const { mix } of best) {
    const again = won(role, mix, 100000, AGAIN);
    console.log(
      `  best | ${Math.round((again / AGAIN) * 100)} | ${mix.gun} ${mix.plays} | ${mix.cards.join(" ")}`,
    );
  }
}
