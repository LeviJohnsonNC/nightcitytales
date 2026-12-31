import { describe, expect, it } from "vitest";
import {
  FLOOR_SURFACES,
  GOOD_CATEGORIES,
  goodOf,
  GOODS,
  HOME_RANKS,
  moveIn,
  WALL_SURFACES,
  type Item,
  type Use,
} from "@/engine/homeRoom";
import { colorName, LINES } from "../homeWords";
import { ACTS } from "../stage/acts";
import { lampOf, lampsIn, lightOf, MOST_LAMPS } from "../stage/lamps";
import { litterOf } from "../stage/litter";
import { colorsFor, lookKey, modelOf, UNMADE } from "../stage/models";
import { flatten, meets, onScreen, sight, viewFrom, wallsSeen } from "../stage/view";

const page = () => ({ u: 0, v: 0, w: 1, h: 1 });
const everything = (list: unknown): string[] =>
  typeof list === "string" ? [list] : Object.values(list as object).flatMap(everything);

describe("everything in the shop", () => {
  it.each(["bed", "canopy", "cot", "mattress", "futon", "pod"])(
    "%s keeps its own geometry with a sleeper in it",
    (good) => {
      const look = { good, color: 0, second: 0, glow: 0, on: true };
      const occupied = { ...look, occupied: true };
      const empty = modelOf(look, page).mesh;
      const full = modelOf(occupied, page).mesh;
      expect(full.corners).toBe(empty.corners);
      const a = new Float32Array(empty.data);
      const b = new Float32Array(full.data);
      let rise = 0;
      for (let z = 2; z < a.length; z += 8) rise = Math.max(rise, b[z]! - a[z]!);
      if (good === "pod") expect(rise).toBe(0);
      else {
        expect(lookKey(occupied)).not.toBe(lookKey(look));
        expect(rise).toBeGreaterThan(0.1);
      }
    },
  );
  it("has been drawn", () => expect(UNMADE).toEqual([]));
  it.each(GOODS.map((g) => [g.id, g] as const))("%s is about the size it says", (_, good) => {
    const { mesh } = modelOf({ good: good.id, color: 0, second: 0, glow: 0, on: true }, page);
    expect(mesh.corners).toBeGreaterThan(3);
    const at = new Float32Array(mesh.data);
    const low = [9, 9, 9];
    const high = [-9, -9, -9];
    for (let i = 0; i < mesh.corners; i++)
      for (let j = 0; j < 3; j++) {
        const v = at[i * 8 + j]!;
        expect(Number.isFinite(v)).toBe(true);
        low[j] = Math.min(low[j]!, v);
        high[j] = Math.max(high[j]!, v);
      }
    // What is drawn stays over what it is said to stand on, or things end up inside each other.
    expect(high[0]! - low[0]!).toBeLessThan(good.size[0] + 0.3);
    expect(high[1]! - low[1]!).toBeLessThan(good.size[1] + 0.45);
    expect(high[0]! - low[0]!).toBeGreaterThan(good.size[0] * 0.3);
  });
  it("looks different in every color", () => {
    for (const g of GOODS) {
      const keys = g.colors.map((_, i) =>
        lookKey({ good: g.id, color: i, second: 0, glow: 0, on: true }),
      );
      expect(new Set(keys).size).toBe(g.colors.length);
      expect(colorsFor(g, { color: 0, second: 0, glow: 0 }).color).toBe(g.colors[0]);
    }
  });
  it("is on a shelf somebody can open", () => {
    const shelves = new Set(GOOD_CATEGORIES.map(([id]) => id));
    for (const g of GOODS) expect(shelves.has(g.cat)).toBe(true);
  });
  it("comes in colors with a name", () => {
    const list = [
      ...GOODS.flatMap((g) => [...g.colors, ...(g.second ?? []), ...(g.glow ?? [])]),
      ...Object.values(WALL_SURFACES).flatMap((s) => s.colors),
      ...Object.values(FLOOR_SURFACES).flatMap((s) => s.colors),
    ];
    for (const hex of list) expect(colorName(hex)).toMatch(/^[a-z ]+$/);
    expect(["#c8452f", "#2f6f73", "#1f2228", "#d8d2c4"].map(colorName)).toEqual([
      "red",
      "teal",
      "black",
      "white",
    ]);
  });
  it("leaves the same mess the same way", () =>
    expect(new Uint8Array(litterOf(1, 7).data)).toEqual(new Uint8Array(litterOf(1, 7).data)));
});

describe("what somebody does at home", () => {
  const uses = [...new Set(GOODS.flatMap((g) => g.uses ?? []))] as Use[];
  it.each(uses)("%s has a pose, for as long as it goes on, and something to say", (use) => {
    for (let t = 0; t < 12; t += 0.4) {
      const { hip = [0, 0, 1], right = [0, 0, 1], left = [0, 0, 1] } = ACTS[use].pose(t, 0.4);
      for (const v of [...hip, ...right, ...left]) expect(Number.isFinite(v)).toBe(true);
      expect(hip[2]).toBeGreaterThan(0.2);
    }
    expect(LINES.use[use].length).toBeGreaterThan(0);
  });
  it("is never said with a number in it", () => {
    for (const line of everything(LINES)) expect(line).not.toMatch(/\d/);
    expect(LINES.rank).toHaveLength(HOME_RANKS.length);
  });
});

describe("light", () => {
  const item = (good: string, by: Partial<Item> = {}): Item => ({
    id: 1,
    good,
    x: 2,
    y: 2,
    z: 0,
    turn: 0,
    color: 0,
    second: 0,
    glow: 0,
    on: true,
    ...by,
  });
  it("comes from what is on, and nothing that is off", () => {
    expect(lampOf(item("floorlamp"))).not.toBeNull();
    expect(lampOf(item("floorlamp", { on: false }))).toBeNull();
    expect(lampOf(item("table"))).toBeNull();
    expect(lampsIn(moveIn())).toHaveLength(1);
  });
  it("turns with whatever it is part of", () => {
    const [a, b] = [lampOf(item("arcade"))!, lampOf(item("arcade", { turn: 2 }))!];
    expect(a.at[1]).toBeLessThan(2);
    expect(b.at[1]).toBeGreaterThan(2);
  });
  it("stops at as many as can be drawn, and keeps the brightest", () => {
    const home = moveIn();
    const items = Array.from({ length: 40 }, (_, i) => item(i % 2 ? "lava" : "paper", { id: i }));
    const lamps = lampsIn({ ...home, items });
    expect(lamps).toHaveLength(MOST_LAMPS);
    expect(goodOf(items.find((i) => i.id === lamps[0]!.item)!.good)!.id).toBe("paper");
  });
  it("is never one pure color, which would leave the rest of the room black", () => {
    for (const v of lightOf("#ff0000", 1)) expect(v).toBeGreaterThan(0.01);
  });
});

describe("looking at it", () => {
  const camera = { x: 1, y: 2, zoom: 50 };
  const screen = { width: 800, height: 600 };
  it.each([0, 1, 2, 3])("a click finds the floor it was over, from side %i", (q) => {
    const view = viewFrom((q * Math.PI) / 2);
    const p = onScreen(view, camera, screen, [3, 1.5, 0]);
    const hit = meets(sight(view, camera, screen, p), 2, 0)!;
    expect(hit[0]).toBeCloseTo(3);
    expect(hit[1]).toBeCloseTo(1.5);
    // Two walls to hang things on, and two cut down to see over.
    expect(wallsSeen(view).size).toBe(2);
  });
  it("has up at the top", () => {
    const view = viewFrom(0);
    expect(flatten(view, [0, 0, 1]).y).toBeGreaterThan(flatten(view, [0, 0, 0]).y);
  });
});
