/** What a home says about whoever lives in it: how far it has got, and the next thing it
 * wants. Read off the room every time and never kept. It moves no dice. */
import {
  finishPrice,
  goodOf,
  ORDERED,
  HOME_RANKS,
  planOf,
  WANTS,
  type Category,
  type Want,
} from "./goods";
import { leftAs, SIDES, type HomeRoom } from "./room";

export type Standing = {
  /** 0 to 100. */
  score: number;
  rank: number;
  name: string;
  /** What the next rank is called, and how much is missing. */
  next: { name: string; at: number } | null;
  /** What it has none of. */
  missing: { want: Want; words: string; from: number; cat: Category }[];
};
/** The things that come with the place count for less than half of what they should. */
const POOR = 20;
/** What a metre of something costs that nobody would want to cover up. */
const FINE = 20;
export function standingOf(home: HomeRoom): Standing {
  const plan = planOf(home.plan);
  const wants = Object.keys(WANTS) as Want[];
  let score = 0;
  const missing: Standing["missing"] = [];
  for (const want of wants) {
    const best = Math.max(
      0,
      ...home.items.map((it) => {
        const good = goodOf(it.good)!;
        return good.want === want ? good.price : 0;
      }),
    );
    // Something is most of it; something good is the rest.
    score += best === 0 ? 0 : best <= POOR ? 2 : Math.min(5.5, 2.6 + Math.log10(best / 50) * 1.4);
    if (best <= (want === "art" || want === "green" ? 0 : POOR)) {
      const least = ORDERED.filter(
        (g) => g.want === want && (g.price > POOR || want === "art" || want === "green"),
      ).reduce((a, b) => (b.price < a.price ? b : a));
      missing.push({ want, words: WANTS[want], from: least.price, cat: least.cat });
    }
  }
  const { floor, wall } = leftAs(home);
  // A good floor is a good floor, whoever paid for it.
  const done = (list: readonly string[], what: "floor" | "wall", was: string) =>
    list.filter((f) => f !== was || finishPrice(what, f) >= FINE).length / list.length;
  score += done(home.floors, "floor", floor) * 9;
  score +=
    done(
      SIDES.slice(0, 2).flatMap((s) => home.walls[s]),
      "wall",
      wall,
    ) * 9;
  // Somewhere nobody has cleaned is nobody's home.
  score += plan.mess.length ? (1 - home.mess.length / plan.mess.length) * 8 : 8;
  // And the rest is having gone on past what it needed.
  const kinds = new Set(home.items.map((it) => it.good));
  score += Math.min(14, Math.max(0, kinds.size - 4) * 0.85);
  score = Math.min(100, Math.round(score));
  // Whatever else it has, nobody lives where they cannot lie down.
  if (!home.items.some((it) => goodOf(it.good)!.want === "sleep"))
    score = Math.min(score, HOME_RANKS[1]![0] - 1);
  let rank = 0;
  HOME_RANKS.forEach(([at], i) => {
    if (score >= at) rank = i;
  });
  const next = HOME_RANKS[rank + 1];
  return {
    score,
    rank,
    name: HOME_RANKS[rank]![1],
    next: next ? { at: next[0], name: next[1] } : null,
    missing: missing.sort((a, b) => a.from - b.from),
  };
}
