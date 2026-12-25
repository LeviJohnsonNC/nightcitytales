import { describe, expect, it } from "vitest";
import catalog from "@/data/rules/catalog.json";
import { seededRng } from "../../dice";
import { THREAT_PROFILES } from "../../threats";
import {
  bladeOf,
  enlist,
  gunOf,
  refill,
  roleOfThreat,
  SKIRMISH,
  specOf,
  theOthers,
  unload,
  type GunId,
} from "..";
import { fightAt, SHEET } from "./anywhere";

const tile = { col: 0, row: 0 };
const me = (over: Partial<Parameters<typeof enlist>[0]> = {}) =>
  enlist({ ...SHEET, tile, ...over }).self;
const K = SKIRMISH.kit;

describe("a character out of the game", () => {
  it("has something here for every weapon there is, or says it does not", () => {
    const known = new Set([
      ...Object.keys(K.guns),
      ...Object.keys(K.blades),
      ...Object.keys(K.launchers),
    ]);
    for (const w of catalog.weapons) expect(known.has(w.id), w.id).toBe(true);
    for (const id of Object.values(K.guns)) expect(gunOf(id as GunId).magazine).toBeGreaterThan(0);
    for (const id of [...Object.values(K.blades), ...K.fists])
      expect(bladeOf(id as never).damage).toHaveLength(2);
  });
  it("comes in as hurt as they are, in what they are wearing", () => {
    expect(me()).toMatchObject({ hp: 35, hpMax: 40, armor: 3, name: "Vex", who: "solo" });
    expect(me({ hp: 0 }).hp).toBe(1);
    expect(me({ sp: 0 }).armor).toBe(0);
    // Every step up in the shop is worth having, and so is having some under the skin as well.
    const steps = [0, 4, 7, 11, 12, 13, 15, 18].map((sp) => me({ sp }).armor);
    expect(steps).toEqual([...new Set(steps)].sort((a, b) => a - b));
    expect(me({ sp: 11, under: 7 }).armor).toBeGreaterThan(me({ sp: 11 }).armor);
    expect(me({ sp: 11, under: 11 }).armor).toBeGreaterThan(me({ sp: 11, under: 7 }).armor);
    expect(me({ role: "somebody_else" }).who).toBe("solo");
  });
  it("is better for having trained, and never past what a die can carry", () => {
    const aim = (total: number) =>
      me({ guns: [{ id: "g", itemId: "heavy_pistol", loaded: 8, total }] }).guns[0]!.aim;
    expect([4, 8, 12, 16, 20].map(aim)).toEqual([9, 10, 12, 14, 15]);
  });
  it("shoots and hits as well as a Solo has set themselves to", () => {
    const set = me({ awareness: { attack: 1, spot: 2, deflect: 1 } });
    expect(set.guns[0]!.aim).toBe(me().guns[0]!.aim + 1);
    expect(set.hand).toBe(me().hand + 1);
    expect(set.aware).toEqual({ spot: 2, deflect: 1 });
    expect(me({ awareness: { attack: 0, spot: 0, deflect: 0 } }).aware).toBeNull();
  });
  it("brings the best guns out first, one that does not reach far after them, and an empty one last", () => {
    expect(me().guns.map((g) => g.id)).toEqual(["assault_rifle", "heavy_pistol"]);
    const empty = enlist({
      ...SHEET,
      tile,
      guns: [
        { id: "row_rifle", itemId: "assault_rifle", loaded: 0, total: 14 },
        { id: "row_pistol", itemId: "heavy_pistol", loaded: 8, total: 12 },
        { id: "row_burner", itemId: "flamethrower", loaded: null, total: 12 },
      ],
    });
    expect(empty.guns.map((g) => g.id)).toEqual(["row_pistol", "row_burner", "row_rifle"]);
    expect(empty.self.guns.map((g) => g.loaded > 0)).toEqual([true, true, false]);
  });
  it("hits people with the best thing they have", () => {
    expect(me().blade).toBe("knife");
    expect(me({ blades: [] }).blade).toBe("fists");
    expect(me({ blades: [], body: 12 }).blade).toBe("heavy_fists");
    expect(me({ blades: [{ itemId: "rippers", total: 12 }] }).blade).toBe("claws");
  });
  it("has the chrome this fight knows what to do with, once each", () => {
    expect(me().chrome).toEqual(["sandevistan", "wolvers"]);
    expect(me({ chrome: ["cyberarm", "cyberarm"] }).chrome).toEqual(["cyberarm"]);
  });
  it("uses up the real thing in proportion, and none of it by standing there", () => {
    const { guns } = enlist({ ...SHEET, tile });
    for (const [i, { per }] of guns.entries()) {
      const { loaded, id } = me().guns[i]!;
      const real = i ? 8 : 25;
      expect(unload(real, loaded, loaded, per)).toBe(real);
      expect(unload(real, 0, loaded, per)).toBe(0);
      expect(unload(real, gunOf(id).magazine, 0, per)).toBe(real);
      expect(unload(real, loaded - 1, loaded, per)).toBeLessThan(real);
    }
  });
  it("reloads out of their own pockets, until there is nothing in them", () => {
    const s = fightAt("g2", ["pistol"], seededRng(1), { sheet: { spare: { basic: 6 } } });
    const you = s.fighters["you"]!;
    you.loaded[0] = 0;
    // Twenty-five rounds go in the real rifle, so six do not fill it.
    expect(refill(s)).toBeLessThan(gunOf(you.guns[0]!).magazine);
    s.spare!.rounds = {};
    expect(refill(s)).toBe(0);
    s.spare!.per[0] = 0;
    expect(refill(s)).toBe(gunOf(you.guns[0]!).magazine);
  });
});

describe("the people in the printed tables", () => {
  const some = (key: string, side: "them" | "you" | "nobody" = "them", n = 1) =>
    theOthers(
      Array.from({ length: n }, (_, i) => {
        const profile = THREAT_PROFILES.find((p) => p.key === key)!;
        const { hp, sp } = profile;
        return { id: `${i}`, name: "Dex", side, tile, hp, hpMax: hp, sp, profile };
      }),
    );
  it("each fight as somebody, with what that is written with here", () => {
    for (const { key, hp } of THREAT_PROFILES) {
      const [one] = some(key);
      const spec = specOf(one!.role!);
      expect(one, key).toMatchObject({ role: roleOfThreat(key), hpMax: hp });
      // The numbers written down for them are the ones that come out.
      if (key !== "contractor" && key !== "sniper")
        expect([one!.armor, one!.skill, one!.move], key).toEqual([
          spec.armor,
          spec.skill,
          spec.move,
        ]);
    }
  });
  it("bring a shield when there are three of them", () => {
    expect(some("beat_cop", "them", 4).map((o) => o.role)).toEqual(["cop", "cop", "shield", "cop"]);
    expect(some("ganger", "them", 4).every((o) => o.role === "ganger")).toBe(true);
    expect(some("beat_cop", "you", 3).every((o) => o.role === "cop")).toBe(true);
  });
  it("leave whoever has no part in it with no part in it", () => {
    expect(some("street_thug", "nobody")[0]).toMatchObject({ side: "nobody", role: null });
  });
});
