/** What the player owns, as the fight has it, and what is left of it afterwards. */
import { describe, expect, it } from "vitest";
import catalog from "@/data/rules/catalog.json";
import { act, panelRefusal, enlist, SKIRMISH, wardOf, type Skirmish } from "@/engine/skirmish";
import { fightAt } from "@/engine/skirmish/__tests__/anywhere";
import { seededRng, tilesFor } from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import {
  writtenOn,
  savedFight,
  pocketsOf,
  resume,
  savedOf,
  spent,
  thrown,
  usedUp,
  type SavedFight,
} from "../fightState";

const STATS = ["int", "ref", "dex", "tech", "cool", "will", "luck", "move", "body", "emp"];
type Row = { item_id: string } & Record<string, unknown>;
const row = (item_id: string, slot = "gear", quantity = 1, more: object = {}): Row => ({
  id: `row_${item_id}`,
  item_id,
  slot,
  quantity,
  condition: "normal",
  ammo_loaded: null,
  notes: null,
  ...more,
});
const gun = (id: string) => row(id, "weapon");
const box = (id: string, n = 1) => row(id, "ammunition", n);

function pockets(inventory: Row[], fitted: string[] = [], sp = 0) {
  return pocketsOf({
    character: {
      character: { role: "nomad", name: "Vex" },
      stats: Object.fromEntries(STATS.map((s) => [s, 6])),
      skills: [],
      gear: [],
      finance: null,
    },
    vitals: { hp_current: 40, hp_max: 40, humanity_current: 60 },
    inventory,
    cyberware: fitted.map((item_id) => ({ item_id })),
    sp,
    injury: null,
  } as unknown as Parameters<typeof pocketsOf>[0]);
}
/** A fight with those in it, and what they were made from. */
function fight(inventory: Row[], fitted: string[] = []) {
  const { guns: rows, sheet, ...rest } = pockets(inventory, fitted);
  const s = fightAt("g2", ["pistol"], seededRng(3), { sheet });
  const { self, guns } = enlist({ ...sheet, tile: s.fighters["you"]!.tile });
  const from: SavedFight["from"] = {
    sp: 0,
    guns: guns.map(({ id, per }) => ({ id, name: id, loaded: null, magazine: 8, per })),
    was: self.guns.map((g) => g.loaded),
    injury: null,
    ...rest,
  };
  return { s, from, rows };
}

describe("what the player brings", () => {
  it("throws whatever kind of grenade they own, bought or packed", () => {
    const { sheet } = pockets([
      box("smoke_ammo", 2),
      box("flashbang_ammo", 1),
      box("emp_ammo", 3),
      gun("heavy_pistol"),
    ]);
    expect(sheet.grenades).toMatchObject({ smoke: 2, flash: 1, emp: 3 });
  });
  it("has the shield they are carrying, unless it is broken or they have none left", () => {
    const shield = (more = {}, n = 1) => pockets([row("bulletproof_shield", "gear", n, more)]);
    expect(shield().sheet.ward).toBe(true);
    expect(shield().ward).toEqual({ id: "row_bulletproof_shield", n: 1 });
    expect(shield({ condition: "broken" }).sheet.ward).toBe(false);
    expect(shield({}, 0).sheet.ward).toBe(false);
    expect(pockets([]).sheet.ward).toBe(false);
  });
  it("folds one out of an arm that has one, which nobody can leave behind", () => {
    const { sheet, ward } = pockets([], ["popup_shield"]);
    expect(sheet.ward).toBe(true);
    expect(ward).toBeUndefined();
    expect(pockets([row("bulletproof_shield")], ["popup_shield"]).ward).toBeUndefined();
  });
  it("is better off with something under the skin and something over it", () => {
    const coat = row("light_armorjack", "body", 1, { equipped: true, current_sp: 11 });
    const under = (inventory: Row[], fitted: string[]) => pockets(inventory, fitted).sheet.under;
    expect(under([coat], ["skin_weave"])).toBe(7);
    expect(under([coat], ["subdermal_armor"])).toBe(11);
    expect(under([coat], [])).toBe(0);
    expect(under([], ["skin_weave"])).toBe(0);
  });
  it("feels nothing with a Pain Editor in", () => {
    expect(pockets([], ["pain_editor"]).sheet.numb).toBe(true);
    expect(pockets([]).sheet.numb).toBe(false);
  });
  it("hits harder with Grafted Muscle, and there is something there to choose from", () => {
    const strong = (fitted: string[]) => pockets([gun("light_melee")], fitted).sheet;
    expect(strong(["grafted_muscle_bone_lace"]).body).toBe(strong([]).body + 2);
    expect(strong(["wolvers"]).blades.map((b) => b.itemId)).toEqual(["light_melee"]);
  });
  it("says which grenades went, and nothing of the ones that did not", () => {
    const { s, from } = fight([box("smoke_ammo", 3), box("flashbang_ammo"), box("emp_ammo", 2)]);
    expect(thrown(from, s)).toEqual([]);
    const after = { ...s, grenades: { smoke: 1, emp: 2 } };
    expect(new Set(thrown(from, after))).toEqual(new Set(["Smoke ×2", "Flashbang"]));
  });
  it("knows every shield, blade and grenade it names", () => {
    const all = new Set(
      Object.values(catalog as Record<string, unknown>)
        .filter(Array.isArray)
        .flat()
        .map((i: { id?: string }) => i.id),
    );
    const { ward, grenades, blades } = SKIRMISH.kit;
    for (const id of [
      ...ward.carried,
      ...ward.fitted,
      ...Object.keys(grenades),
      ...Object.keys(blades),
    ])
      expect(all.has(id), id).toBe(true);
  });
});

describe("what is left of it", () => {
  it("is a shield short if it came apart, and not if it held", () => {
    const { s, from } = fight([gun("heavy_pistol"), row("bulletproof_shield")]);
    expect(wardOf(s)?.left).toBe(SKIRMISH.kit.ward.hp);
    expect(usedUp(from, { ...s, ward: 1 }).left).toEqual([]);
    expect(usedUp(from, { ...s, ward: 0 }).left).toEqual([
      { id: "row_bulletproof_shield", now: 0 },
    ]);
  });
  it("is one grenade of the kind that was thrown", () => {
    const { s, from } = fight([box("smoke_ammo", 2), box("emp_ammo", 1)]);
    expect(usedUp(from, { ...s, grenades: { smoke: 1, emp: 1 } }).left).toEqual([
      { id: "row_smoke_ammo", now: 1 },
    ]);
  });
  it("is a flare and a vial fewer, and every Airhypo they came with", () => {
    const { s, from } = fight([
      row("road_flare", "gear", 3),
      row("vial_of_poison"),
      row("airhypo", "gear", 2),
      row("grapple_gun"),
    ]);
    expect(s.items).toEqual({ flare: 3, poison: 1, hypo: 1, grapple: 2 });
    expect(spent(from, s)).toEqual([]);
    const after = { ...s, items: { flare: 1, poison: 0, hypo: 0, grapple: 0 } };
    expect(usedUp(from, after).left).toEqual([
      { id: "row_road_flare", now: 1 },
      { id: "row_vial_of_poison", now: 0 },
    ]);
    expect(spent(from, after)).toEqual(["Road flare ×2", "Vial of poison"]);
  });
});

describe("a fight that was saved", () => {
  it("restores a shot-up Last Stop and both pocket counts without charging for them twice", () => {
    const { s, from } = fight([gun("heavy_pistol"), row("rabbit"), row("last_stop")]);
    const tile = tilesFor(s.arena).find((at) => !panelRefusal(s, at))!;
    const planted = act(s, { kind: "item", what: "panel", at: tile }).state;
    const id = planted.arena.cover!.at(-1)!.id;
    const now = { ...planted, cover: { ...planted.cover, [id]: 7 } };
    const saved = JSON.parse(JSON.stringify(savedOf(now, s.arena, from))) as SavedFight;
    const back = again(saved, s);
    expect(back.arena.cover?.filter((p) => p.id === id)).toHaveLength(1);
    expect(back.cover[id]).toBe(7);
    const live = {
      id: "game",
      layout: { version: 2, arena: s.arena },
      cover: {},
      data: { player: {} },
      state: {
        order: ["player"],
        combatants: {
          player: { id: "player", isPlayer: true, hpMax: 40, seriouslyWoundedThreshold: 20 },
        },
      },
    } as unknown as LiveEncounter;
    const save = (outcome: Skirmish["outcome"]) =>
      savedFight(writtenOn(live, { ...back, outcome }, saved.from, 11));
    expect(save(null)?.salvage).toBeUndefined();
    expect(save("left")?.salvage).toBeUndefined();
    expect(save("won")?.salvage).toEqual([
      { encounterId: "game", day: 11, place: s.arena.label, id, damage: 7 },
    ]);
    expect(back.items).toMatchObject({ panel: 0, rabbit: 1 });
    expect(usedUp(saved.from, back).left).toEqual([{ id: "row_last_stop", now: 0 }]);
    const after = { ...back, items: { ...back.items, rabbit: 0 } };
    expect(usedUp(saved.from, after).left).toContainEqual({ id: "row_rabbit", now: 0 });
    expect(usedUp(saved.from, after)).toEqual(usedUp(from, after));
  });

  const again = (saved: SavedFight, s: Skirmish) =>
    resume(
      {
        layout: { version: 2, arena: s.arena },
        cover: {},
        data: {},
        state: { combatants: {} },
      } as never as LiveEncounter,
      JSON.parse(JSON.stringify(saved)) as SavedFight,
    );
  it("comes back with the shield, the blades and the grenades it had", () => {
    const { s, from } = fight([
      row("bulletproof_shield"),
      box("smoke_ammo", 2),
      gun("light_melee"),
    ]);
    const back = again(savedOf({ ...s, ward: 4 }, s.arena, from), s);
    expect(back.ward).toBe(4);
    expect(back.arms).toEqual(s.arms);
    expect(back.grenades).toEqual({ smoke: 2 });
  });
  it("comes back with what is left in their pockets, and what is lit and coated", () => {
    const { s, from } = fight(
      [row("road_flare", "gear", 3), row("airhypo")],
      ["low_light_infrared_uv"],
    );
    const now: Skirmish = {
      ...s,
      items: { flare: 2, hypo: 0 },
      flares: [{ tile: { col: 3, row: 3 }, left: 2 }],
      coat: { round: "poison", left: 2 },
    };
    const back = again(savedOf(now, s.arena, from), s);
    expect(back).toMatchObject({ items: now.items, flares: now.flares, coat: now.coat });
    expect(back.traits).toEqual(s.traits);
    expect(back.traits).toContain("dark");
  });
  it("comes back from before there was any of that", () => {
    const { s, from } = fight([gun("light_melee")]);
    const saved = savedOf(s, s.arena, from);
    const { clouds, fires, fuses, arms, ward, ...old } = saved.state;
    const back = again({ ...saved, state: { ...old, grenades: 2 } }, s);
    expect(back).toMatchObject({ clouds: [], fires: [], fuses: [], grenades: { frag: 2 } });
    expect(wardOf(back)).toBeNull();
  });

  it("has the same count over whoever is bleeding, and the same move for two left or gone", () => {
    const { s, from } = fight([gun("heavy_pistol")]);
    for (const [bleeding, used] of [
      [3, false],
      [1, true],
    ] as const) {
      const now: Skirmish = {
        ...s,
        fighters: {
          ...s.fighters,
          friend: { ...s.fighters["you"]!, id: "friend", down: true, hp: 0, bleeding },
        },
        pair: { id: "friend", used },
        voices: [{ id: "friend", as: "trigger", knows: ["word"] }],
      } as Skirmish;
      const kept = JSON.parse(JSON.stringify(savedOf(now, s.arena, from))) as SavedFight;
      const back = again(kept, s);
      expect(back.fighters["friend"]).toMatchObject({ down: true, bleeding });
      expect(back.pair).toEqual(now.pair);
      expect(back.voices).toEqual(now.voices);
    }
  });
});
