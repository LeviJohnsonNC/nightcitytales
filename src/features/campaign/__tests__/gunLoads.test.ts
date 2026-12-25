/** Which kind of round is in a gun, and which box a reload comes out of. */
import { describe, expect, it } from "vitest";
import type { CampaignInventoryItem } from "@/lib/backend";
import { GUN_LOADS_FLAG, readLoads, roundKindOf, rowsToLoad } from "../gunLoads";
import { prepareReload } from "../shopping";

const row = (item_id: string, quantity = 1, more: object = {}) =>
  ({
    id: `row_${item_id}`,
    kind: "ammunition",
    item_id,
    slot: "ammunition",
    quantity,
    ammo_loaded: null,
    notes: null,
    ...more,
  }) as unknown as CampaignInventoryItem;
const gun = (item_id: string, ammo_loaded: number) =>
  row(item_id, 1, { kind: "weapon", slot: "weapon", ammo_loaded });

describe("what is written down about a gun", () => {
  const said = (value: unknown) =>
    readLoads([{ flag: GUN_LOADS_FLAG, value }] as Parameters<typeof readLoads>[0]);
  it("is only ever a kind there is", () => {
    expect(said({ a: "ap", b: "fire", c: "chocolate", d: 4 })).toEqual({ a: "ap", b: "fire" });
    for (const odd of [null, "ap", ["ap"], 3]) expect(said(odd)).toEqual({});
    expect(readLoads([])).toEqual({});
  });
  it("calls anything it does not know the ordinary sort", () => {
    expect(roundKindOf("ap_ammo")).toBe("ap");
    expect(roundKindOf("basic_ammo")).toBe("basic");
    expect(roundKindOf("a_box_of_something")).toBe("basic");
  });
});

describe("a reload between fights", () => {
  const boxes = [row("incendiary_ammo", 10), row("basic_ammo", 10), row("ap_ammo", 10)];
  const from = (loads = {}, rows = boxes, weapon = gun("heavy_pistol", 3)) => {
    const out = prepareReload([weapon, ...rows], weapon, loads);
    return out.ok ? { from: out.reserves.map((r) => r.itemId), loads: out.loads } : out.reason;
  };
  it("is of the ordinary kind, or of what was in it", () => {
    expect(from()).toEqual({ from: ["basic_ammo"], loads: {} });
    expect(from({ row_heavy_pistol: "ap" })).toEqual({ from: ["ap_ammo"], loads: {} });
  });
  it("is of something else only once there is none of that, and says so", () => {
    expect(from({ row_heavy_pistol: "ap" }, boxes.slice(0, 2))).toEqual({
      from: ["basic_ammo"],
      loads: { row_heavy_pistol: "basic" },
    });
    expect(from({}, boxes.slice(0, 1))).toEqual({
      from: ["incendiary_ammo"],
      loads: { row_heavy_pistol: "fire" },
    });
  });
  it("never puts in what the gun does not take", () => {
    const flame = gun("flamethrower", 0);
    const { kind } = rowsToLoad(flame, [row("basic_ammo", 10)], {});
    expect(kind).toBeNull();
    expect(from({}, [row("poison_ammo", 10)])).toMatch(/spare/i);
  });
});
