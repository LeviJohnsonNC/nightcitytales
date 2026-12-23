/** The squares beside whatever somebody was said to be standing at: "the open cabinet",
 * "behind the bar", "the far bed". Pure, and it only reads the map. */
import type { Arena, Point, Rect } from "./battlefield";
import { thingsIn } from "./outdoors";

const DULL = new Set(
  "the and with its his her their from into onto near next open front side far back half one two".split(
    " ",
  ),
);
const wordsOf = (text: string) =>
  (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 2 && !DULL.has(w));
const same = (a: string, b: string) => a.replace(/e?s$/, "") === b.replace(/e?s$/, "");

/** How far a point is from the edge of something, in metres. */
export const awayFrom = (p: Point, { x, y, width, height }: Rect) =>
  Math.hypot(Math.max(x - p.x, 0, p.x - x - width), Math.max(y - p.y, 0, p.y - y - height));

/** What on this map the words come nearest to: the best first, and of two alike the one
 * nearer `to`. Nothing when they name nothing. */
export function namedOn(arena: Arena, by: string, to: Point): Rect[] {
  const said = wordsOf(by);
  if (!said.length) return [];
  const env = arena.environment;
  const things: readonly string[] = thingsIn(by);
  const kindOf = new Map((env?.clusters ?? []).map((c) => [c.id, c.kind]));
  const clusterOf = new Map((env?.props ?? []).map((p) => [p.coverId, p.clusterId ?? ""]));
  const worth = (label: string, cluster: string) =>
    (things.includes(kindOf.get(cluster) ?? "") ? 10 : 0) +
    wordsOf(label).filter((w) => said.some((s) => same(s, w))).length;
  return [
    ...(arena.cover ?? []).map((c) => ({
      rect: c.rect,
      n: worth(c.label, clusterOf.get(c.id) ?? ""),
    })),
    ...(env?.dressing ?? []).map((d) => ({
      rect: { ...d.position, width: 0, height: 0 },
      n: d.kind === "bags" ? worth("", d.clusterId ?? "") : 0,
    })),
  ]
    .filter(({ n }) => n > 0)
    .sort((a, b) => b.n - a.n || awayFrom(to, a.rect) - awayFrom(to, b.rect))
    .map(({ rect }) => rect);
}

/** The free squares next to it, the first named thing's before the next one's. */
export const squaresAt = (
  arena: Arena,
  by: string | undefined,
  floor: readonly Point[],
  to: Point,
) =>
  by
    ? [
        ...new Set(
          namedOn(arena, by, to).flatMap((rect) => {
            const beside = floor.map((p) => ({ p, d: awayFrom(p, rect) })).filter((s) => s.d < 1.5);
            return beside.sort((a, b) => a.d - b.d).map((s) => s.p);
          }),
        ),
      ]
    : [];
