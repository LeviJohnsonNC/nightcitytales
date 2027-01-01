/** Personal things travel with the resident. They yield to every actual
 * purchase, including what the player has already left on a tabletop. */
import {
  goodOf,
  itemBox,
  overlap,
  planOf,
  throughWall,
  wallSpan,
  type Belonging,
  type Box,
  type HomeRoom,
  type Spot,
  type KeptGuests,
  belongings,
} from "@/engine/homeRoom";

import { mugsOn } from "./plan";
import { frameLocations } from "../../frameLocations";

export function possessions(home: HomeRoom, kept: KeptGuests, day: number, address: string) {
  const mugs = mugsOn(home, kept.people);
  const things: Decoration[] = [...belongings(kept, day)];
  const evening = kept.evening?.address === address ? kept.evening : undefined;
  const left = evening?.left;
  if (left?.cards) things.push("cards");
  for (let i = 0; i < (left?.bowls ?? 0); i++) things.push("bowl");
  // If somebody has their own mug, that is the very cup they used.
  const familiar = mugs.filter((m) => evening?.table?.people.some((p) => m.key === p.key)).length;
  for (let i = familiar; i < (left?.cups ?? 0); i++) things.push("cup");
  return { mugs, things: thingsOn(home, things, mugs) };
}

export type Decoration = Belonging | "cup" | "bowl" | "cards";
export type PersonalSpot = Spot & {
  kind: Decoration;
  z: number;
  area: Box;
  on?: number;
  shelf?: "back" | "left";
};
const size = (kind: Decoration) =>
  kind === "cards"
    ? 0.39
    : kind === "cup"
      ? 0.19
      : kind === "clothes"
        ? 0.44
        : kind === "books"
          ? 0.32
          : 0.26;
const surfaces = [
  "sideboard",
  "coffee",
  "desk",
  "toolchest",
  "crate",
  "table",
  "counter",
  "spool",
  "engine",
  "last_stop_table",
];

export function thingsOn(home: HomeRoom, things: readonly Decoration[], mugs: readonly Spot[]) {
  const result: PersonalSpot[] = [];
  if (!things.length) return result;
  const tops = home.items
    .filter((it) => surfaces.includes(it.good))
    .sort((a, b) => surfaces.indexOf(a.good) - surfaces.indexOf(b.good));
  const blocked = home.items.filter((it) => it.under !== undefined).map(itemBox);
  for (const { x, y } of mugs) blocked.push({ x: x - 0.09, y: y - 0.09, w: 0.18, d: 0.18 });
  const surface = (kind: Decoration): PersonalSpot | undefined => {
    const w = size(kind),
      d = w * 0.84;
    const preferred = ["table", "coffee", "counter", "last_stop_table"];
    const rank = (id: string) =>
      preferred.includes(id) ? preferred.indexOf(id) : preferred.length;
    const traces = kind === "cards" || kind === "bowl" || kind === "cup";
    for (const it of traces ? [...tops].sort((a, b) => rank(a.good) - rank(b.good)) : tops) {
      const z = goodOf(it.good)?.holds;
      const b = itemBox(it);
      if (!z || b.w < w || b.d < d) continue;
      const x0 = b.x + w / 2 + 0.02,
        y0 = b.y + d / 2 + 0.02;
      for (const x of [it.x, x0, b.x + b.w - w / 2 - 0.02]) {
        for (const y of [it.y, y0, b.y + b.d - d / 2 - 0.02]) {
          if (it.good === "spool" && (x !== it.x || y !== it.y)) continue;
          const area = { x: x - w / 2, y: y - d / 2, w, d };
          if (blocked.some((other) => overlap(area, other))) continue;
          return { kind, x, y, z: z + 0.002, area, on: it.id };
        }
      }
    }
    return;
  };
  // In a bare container there may be only one crate. Use a shallow
  // clip-on ledge on a clear wall, never the walking surface or a window.
  const plan = planOf(home.plan);
  const openings = [plan.door, ...plan.windows];
  const frames = frameLocations(home);
  const shelf = (kind: Decoration): PersonalSpot | undefined => {
    for (const side of ["back", "left"] as const) {
      const back = side === "back";
      const length = back ? plan.width : plan.depth;
      for (const z of [1.38, 2.08]) {
        for (let along = 0.75; along < length - 0.3; along += 0.55) {
          const from = along - 0.26,
            to = along + 0.26;
          if (
            frames.some(
              (f) => f.side === side && Math.abs(f.along - along) < 0.8 && Math.abs(f.z - z) < 0.73,
            )
          )
            continue;
          if (openings.some((o) => o.side === side && from < o.at + o.wide && to > o.at)) continue;
          const area = back
            ? { x: from, y: plan.depth - 0.42, w: 0.52, d: 0.42 }
            : { x: 0, y: from, w: 0.42, d: 0.52 };
          if (throughWall(plan, area) || blocked.some((other) => overlap(area, other))) continue;
          if (
            home.items.some((it) => {
              const good = goodOf(it.good)!;
              if (good.on === "wall") {
                const wall = wallSpan(it, good);
                return (
                  side === wall.side &&
                  from < wall.to &&
                  to > wall.from &&
                  it.z + good.size[2] / 2 > z - 0.2 &&
                  it.z - good.size[2] / 2 < z + 0.38
                );
              }
              return (
                (good.on === "ceiling" || it.z + good.size[2] > z - 0.24) &&
                overlap(area, itemBox(it))
              );
            })
          )
            continue;
          return { kind, x: area.x + area.w / 2, y: area.y + area.d / 2, z, area, shelf: side };
        }
      }
    }
    return;
  };
  for (const kind of things) {
    const spot = surface(kind) ?? shelf(kind);
    if (!spot) continue;
    result.push(spot);
    blocked.push(spot.area);
  }
  return result;
}
