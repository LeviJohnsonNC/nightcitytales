/** What is lighting the room: everything in it that is switched on, and the city outside. */
import { goodOf, planOf, turned, type HomeRoom, type Item } from "@/engine/homeRoom";
import { colorsFor } from "./models";
import { unit, type V3 } from "./view";

export type Lamp = {
  item: number;
  at: V3;
  /** How far about that it reaches from: the bigger, the softer its shadows. */
  wide: V3;
  color: V3;
  reach: number;
  down: boolean;
};
const lin = (v: number) => {
  const c = v / 255;
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
};
/** A color of light: never so pure that everything it falls on goes black. */
export function lightOf(hex: string, power: number, pale = 0.22): V3 {
  const n = Number.parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => lin(v + (255 - v) * pale));
  const most = Math.max(...c);
  return c.map((v) => (v / most) * power) as unknown as V3;
}
/** How bright a lamp of power one is. */
const POWER = 7;
export function lampOf(item: Item): Lamp | null {
  const good = goodOf(item.good)!;
  if (!good.light || !item.on) return null;
  const { at, power, reach, down } = good.light;
  const p = turned([at[0], at[1]], item.turn);
  const [w, , h] = good.size;
  // As big as whatever is shining.
  const [across, high] =
    good.on === "wall"
      ? [w * 0.42, h * 0.36]
      : good.id === "tubes"
        ? [0.1, 0.6]
        : good.uses?.includes("drink")
          ? [0.3, 0.45]
          : good.id === "aquarium"
            ? [0.5, 0.05]
            : [0.07, 0.07];
  const flat = item.turn % 2 ? [0.05, across] : [across, 0.05];
  return {
    item: item.id,
    at: [item.x + p.x, item.y + p.y, item.z + at[2]],
    wide: [flat[0]!, flat[1]!, high],
    color: lightOf(colorsFor(good, item).glow, power * POWER),
    reach,
    down: !!down,
  };
}
export const MOST_LAMPS = 24;
export function lampsIn(home: HomeRoom, but?: ReadonlySet<number>): Lamp[] {
  return home.items
    .filter((it) => !but?.has(it.id))
    .map(lampOf)
    .filter((l) => l !== null)
    .sort((a, b) => Math.max(...b.color) - Math.max(...a.color))
    .slice(0, MOST_LAMPS);
}
/** What there is with every lamp out, and what comes in by the window. */
export function skyOf(day: boolean) {
  return day
    ? {
        low: [0.1, 0.095, 0.085] as V3,
        high: [0.13, 0.14, 0.16] as V3,
        sky: [0.62, 0.68, 0.8] as V3,
        window: { way: unit([-0.42, 0.62, 0.5]), color: [6.8, 4.9, 3.45] as V3 },
      }
    : {
        low: [0.014, 0.025, 0.055] as V3,
        high: [0.022, 0.052, 0.098] as V3,
        sky: [0.055, 0.12, 0.235] as V3,
        window: { way: unit([0.31, 0.65, 0.38]), color: [2.1, 0.32, 1.35] as V3 },
      };
}
/** What all the lamps between them put back into the air of the room, once off the walls. */
export function glowOf(lamps: readonly Lamp[], home: HomeRoom): V3 {
  const { width, depth } = planOf(home.plan);
  const k = 0.039 / Math.sqrt((width * depth) / 45);
  return [0, 1, 2].map((i) =>
    Math.min(
      0.5,
      lamps.reduce((n, l) => n + l.color[i as 0] * k * Math.min(1, l.reach / 5), 0),
    ),
  ) as unknown as V3;
}
