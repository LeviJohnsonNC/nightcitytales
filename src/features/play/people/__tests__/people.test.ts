import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import drawn from "@/data/cast/people-drawn.json";
import looks from "@/data/cast/people-looks.json";
import castLooks from "@/data/cast/cast-looks.json";
import placeShops from "@/data/atlas/place-shops.json";
import { composeLifeFight, HAIR_IDS, LOOK_IDS, type LifeFight } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { appearances, isStaged, partsOf, weaponIn, type WeaponKind } from "../appearance";
import { framedActors } from "../../combatBoard/boardGeometry";
import { headIn } from "../faces";
import { inkIn, layOver } from "../peopleAtlas";
import { colorIn, colorTable } from "../peoplePaint";
import { holdOf, muzzleAt, personPose, posesFor, runPose, STRIDE, viewOf } from "../peoplePose";
import { FULL_LIGHT, MADE, MADE_STEP, PERSON_CELL, POSE_NAMES } from "../peopleSheet";

const WEAPONS: WeaponKind[] = [
  "pistol",
  "heavyPistol",
  "smg",
  "shotgun",
  "rifle",
  "launcher",
  "knife",
  "sword",
  "club",
  "bow",
];
/** What `tools/art/people` has drawn, by the names of its files. */
// Some have a second sheet for fights (`FIGHT_PARTS`), which the test fight's own tests hold.
const drawnFiles = (kind: string) => [
  ...new Set(
    readdirSync(`public/images/people/${kind}`).map((f) =>
      f.replace(/-[mw](\.fight)?(\.made)?\.webp$/, ""),
    ),
  ),
];
const HEADS = drawnFiles("head");

const fight = (over: Partial<LifeFight> = {}) => {
  const said: LifeFight = {
    against: [
      { id: "a_nurse", name: "The young nurse", kind: "fists", look: { as: "nurse" } },
      { id: "the_guard", name: "The guard", kind: "pistol", look: { as: "guard" } },
      { id: "the_other_guard", name: "The other guard", kind: "smg", look: { as: "guard" } },
    ],
    others: [
      { id: "ilsa-braun", name: "Ilsa Braun" },
      { id: "old_man", name: "The old man in the green coat" },
    ],
    crowd: "packed",
    wants: "beat",
    ...over,
  };
  const scene = composeLifeFight({
    id: "n",
    locationKey: "l1",
    name: "From the Ashes",
    where: "the ward",
    fight: said,
  });
  return sceneReviewEncounter(scene);
};

describe("what people are drawn from", () => {
  const outfits = drawnFiles("body"),
    heads = HEADS;
  it("has a drawing, and colors, for everything the lists can dress anybody in", () => {
    expect(Object.keys(drawn.outfits).sort()).toEqual([...outfits].sort());
    for (const { colors } of Object.values(drawn.outfits)) expect(colors.length).toBeGreaterThan(0);
    const worn = [
      ...Object.values(looks.looks).flatMap((l) => l.wear),
      ...looks.gangs.flatMap((g) => g.wear),
      ...Object.values(looks.player.roles),
      ...Object.values(looks.player.styles),
      looks.player.plate.wear,
      ...Object.values(drawn.cast).map((c) => c.wear),
    ];
    for (const wear of worn) expect(outfits).toContain(wear);
    const topped = [
      ...Object.values(looks.looks).flatMap((l) => {
        const own = l as { heads?: string[]; man?: string[]; woman?: string[] };
        return [...(own.heads ?? []), ...(own.man ?? []), ...(own.woman ?? [])];
      }),
      ...Object.values(looks.hairs).flatMap((h) => [...h.man, ...h.woman]),
      ...Object.values(looks.player.hairstyles).flat(),
      ...drawn.heads.man,
      ...drawn.heads.woman,
      ...Object.keys(drawn.heads.hats),
      ...Object.values(drawn.cast).map((c) => c.head),
    ];
    for (const head of topped) expect(heads).toContain(head);
  });
  it("has both sheets of every one of them on disk", () => {
    const parts = [
      ...outfits.flatMap((o) => [`body/${o}-m`, `body/${o}-w`]),
      ...heads.flatMap((h) => [`head/${h}-m`, `head/${h}-w`]),
      ...WEAPONS.map((w) => `weapon/${w}`),
    ];
    const missing = parts
      .flatMap((p) => [`${p}.webp`, `${p}.made.webp`])
      .filter((f) => !existsSync(`public/images/people/${f}`));
    expect(missing).toEqual([]);
  });
  it("knows what everybody with a portrait looks like", () => {
    const people = [
      ...Object.keys(castLooks.people),
      ...placeShops.shops.filter((s) => s.keeper).map((s) => `${s.vendor}@${s.place}`),
    ];
    for (const key of people) expect(Object.keys(drawn.cast), key).toContain(key);
  });
});

describe("who everybody in a fight is drawn as", () => {
  it("is never the same person twice, and the same every time", () => {
    for (const id of ["a", "b", "c", "d"]) {
      const live = { ...fight(), id };
      const all = appearances(live);
      expect(all.size).toBe(live.state.order.length);
      const seen = [...all.values()].map((a) => JSON.stringify([a.wear, a.head, a.colors]));
      expect(new Set(seen).size).toBe(seen.length);
      expect(appearances(live)).toEqual(all);
    }
  });
  it("dresses people the way they were written", () => {
    const live = fight();
    const all = appearances(live);
    const of = (key: string) =>
      all.get(Object.keys(live.data).find((id) => live.data[id]!.key === key)!)!;
    expect(looks.looks.nurse.wear).toContain(of("a_nurse").wear);
    // Two guards are in one uniform, with their own faces.
    const [one, two] = [of("the_guard"), of("the_other_guard")];
    expect(one.wear).toBe(two.wear);
    expect(one.colors.top).toBe(two.colors.top);
    expect(one.head).not.toBe(two.head);
    // Somebody nobody dressed is read off their name.
    const old = of("old_man");
    expect(old.build).toBe("m");
    expect(drawn.hair.gray).toContain(old.colors.hair);
    expect(Object.values(old.colors)).toContain(looks.colors.green);
    // Somebody with a portrait is drawn from it.
    expect(of("ilsa-braun").wear).toBe(drawn.cast["ilsa-braun"].wear);
  });
  it("leaves everybody who is drawn already as they were when somebody else turns up", () => {
    const live = fight();
    const before = appearances(live);
    const [first] = [...before.keys()];
    const later = appearances(live, new Map([[first!, before.get(first!)!]]));
    expect(later.get(first!)).toBe(before.get(first!));
    expect(later.size).toBe(before.size);
  });
  it("has somebody for every look and every head of hair on the lists", () => {
    const everybody = LOOK_IDS.flatMap((as) =>
      [undefined, ...HAIR_IDS].flatMap((hair) =>
        (["male", "female"] as const).map((gender) => ({ as, gender, ...(hair && { hair }) })),
      ),
    );
    // Four to a fight: a scene of its own for each of them takes seconds.
    for (let i = 0; i < everybody.length; i += 4) {
      const some = everybody.slice(i, i + 4);
      const live = fight({
        against: some.map((look, n) => ({ id: `x${n}`, name: "Somebody", kind: "fists", look })),
        others: [],
        crowd: "empty",
      });
      const drawnAs = [...appearances(live)];
      for (const [n, { gender }] of some.entries()) {
        const who = drawnAs.find(([id]) => live.data[id]!.key === `x${n}`)![1];
        expect(who.build).toBe(gender === "female" ? "w" : "m");
        for (const part of partsOf(who, "pistol")) expect(part).toMatch(/^\w+\/[\w-]+$/);
        expect(HEADS).toContain(who.head);
      }
    }
  });
});

it("puts the right thing in their hands", () => {
  const gun = (rangeType: string | null, weaponName = "", meleeWeapon?: string) =>
    weaponIn({ rangeType, weaponName, meleeWeapon });
  expect(gun("pistol", "Medium Pistol")).toBe("pistol");
  expect(gun("pistol", "Very Heavy Pistol")).toBe("heavyPistol");
  expect(gun("smg", "Heavy SMG")).toBe("smg");
  expect(gun("shotgun_slug")).toBe("shotgun");
  expect(gun("assault_rifle")).toBe("rifle");
  expect(gun(null, "Combat Knife", "light_melee")).toBe("knife");
  expect(gun(null, "Baseball Bat", "medium_melee")).toBe("club");
  expect(gun(null, "Katana", "heavy_melee")).toBe("sword");
  expect(gun(null, "Fists", "brawling")).toBeNull();
  expect(gun(null)).toBeNull();
});

describe("which drawing goes on the board", () => {
  const up = { side: "hostile" as const, defeated: false, hp: 20 };
  const shown = (over: Partial<Parameters<typeof personPose>[0]> = {}) =>
    personPose({ pose: "aim", actor: up, weapon: "pistol", aiming: false, metres: 0, ...over });
  it("holds a gun like that gun, and nothing like nothing", () => {
    expect(shown()).toBe("readyPistol");
    expect(shown({ aiming: true })).toBe("aimPistol");
    expect(shown({ weapon: "rifle", pose: "fire" })).toBe("fireRifle");
    expect(shown({ weapon: null, aiming: true })).toBe("guard");
    expect(shown({ weapon: "knife", pose: "strike" })).toBe("strike");
  });
  it("only ever asks for a pose its figure was given", () => {
    for (const weapon of [null, ...WEAPONS])
      for (const pose of [
        "aim",
        "walk",
        "fire",
        "windup",
        "strike",
        "hurt",
        "fall",
        "dead",
      ] as const)
        for (const aiming of [true, false])
          for (const defeated of [true, false]) {
            if (pose === "fire" && holdOf(weapon) === "melee") continue;
            const got = shown({ weapon, pose, aiming, actor: { ...up, defeated } });
            expect(posesFor(weapon, true)).toContain(got);
          }
    for (const mood of ["run", "hide", "freeze"] as const) {
      const got = shown({ actor: { ...up, side: "neutral" }, weapon: null, mood });
      expect(posesFor(null, false)).toContain(got);
    }
  });
  it("never lays anybody out who is not dead", () => {
    expect(shown({ actor: { ...up, defeated: true, hp: 0 } })).toBe("cower");
    expect(shown({ given: true, actor: { ...up, defeated: true } })).toBe("handsUp");
    expect(shown({ pose: "dead", actor: { ...up, defeated: true } })).toBe("dead");
  });
  it("runs by the ground covered, so that nobody's feet slide", () => {
    const steps = Array.from({ length: 6 }, (_, i) => runPose((STRIDE * (i + 0.5)) / 6));
    expect(new Set(steps).size).toBe(6);
    expect(runPose(STRIDE * 3.1)).toBe(runPose(STRIDE * 0.1));
  });
  it("turns a figure over for the left, and its gun with it", () => {
    expect(viewOf("se")).toEqual({ back: false, flipX: false });
    expect(viewOf("nw")).toEqual({ back: true, flipX: true });
    for (const weapon of [
      "pistol",
      "heavyPistol",
      "smg",
      "shotgun",
      "rifle",
      "launcher",
    ] as const) {
      expect(muzzleAt(weapon, "ne").x).toBeGreaterThan(0);
      expect(muzzleAt(weapon, "sw").x).toBe(-muzzleAt(weapon, "se").x);
      expect(muzzleAt(weapon, "se").y).toBeLessThan(0);
      expect(-muzzleAt(weapon, "se").y).toBeLessThan(PERSON_CELL.tall);
    }
  });
});

describe("putting a figure together", () => {
  it("colors each pixel by what it is made of", () => {
    const table = colorTable({ top: "#4060c0", skin: "#a07050" });
    const lit = new Uint8ClampedArray([255 * FULL_LIGHT, 0, 0, 255, 255 * FULL_LIGHT, 0, 0, 255]);
    const made = new Uint8ClampedArray(8);
    made[0] = MADE.top * MADE_STEP + 3;
    made[4] = MADE.skin * MADE_STEP - 3;
    colorIn(lit, made, table);
    expect(Math.abs(lit[2]! - 0xc0)).toBeLessThan(8);
    expect(Math.abs(lit[4]! - 0xa0)).toBeLessThan(8);
  });
  it("lays a head over a body and keeps the soft edge of both", () => {
    const under = new Uint8ClampedArray([0, 0, 200, 255, 0, 0, 200, 0]);
    layOver(under, new Uint8ClampedArray([200, 0, 0, 128, 200, 0, 0, 128]));
    expect(under[0]).toBeGreaterThan(90);
    expect(under[2]).toBeGreaterThan(90);
    expect(under[3]).toBe(255);
    expect([...under.slice(4)]).toEqual([200, 0, 0, 128]);
  });
  it("cuts a cell to what is in it, on even numbers", () => {
    const data = new Uint8ClampedArray(10 * 8 * 4);
    for (const [x, y] of [
      [3, 1],
      [5, 6],
    ])
      data[(y! * 10 + x!) * 4 + 3] = 255;
    expect(inkIn(data, 10, 8)).toEqual({ left: 2, top: 0, width: 4, height: 8 });
    expect(inkIn(new Uint8ClampedArray(320), 10, 8)).toMatchObject({ width: 2, height: 2 });
  });
  it("has a cell for every pose from both sides", () => {
    expect(new Set(POSE_NAMES).size).toBe(POSE_NAMES.length);
  });
});

describe("the faces in the turn order", () => {
  it("are found at the top of the drawing, wherever in it they are", () => {
    // A head at 30, on shoulders that reach further to the right.
    const at = (x: number, y: number) =>
      (y >= 12 && y < 26 && Math.abs(x - 30) < 6) || (y >= 26 && x > 20 && x < 60) ? 255 : 0;
    expect(headIn(at, 80, 120)).toEqual({ x: 30, y: 12 });
    expect(headIn(() => 0, 80, 120)).toBeNull();
  });
  it("leave alone somebody a job drew a badge for", () => {
    expect(isStaged("enforcer")).toBe(true);
    for (const anybody of ["runner", "street", "support", undefined])
      expect(isStaged(anybody)).toBe(false);
  });
  it("have the hair they were said to have", () => {
    const of = (name: string) => {
      const live = fight({
        against: [{ id: "x", name, kind: "fists" }],
        others: [],
        crowd: "empty",
      });
      const [id] = Object.entries(live.data).find(([, d]) => d.key === "x")!;
      return appearances(live).get(id)!.colors.hair;
    };
    expect(of("A ganger with green hair")).toBe(looks.dyes.green);
    expect(of("A ganger with a pink mohawk")).toBe(looks.dyes.pink);
  });
});

describe("who the picture is of", () => {
  const framed = (ground?: LifeFight["ground"]) => {
    const live = fight(ground ? { ground } : {});
    return { shown: framedActors(live).length, all: live.state.order.length, live };
  };
  it("is everybody in a room, and outside the fight and whoever is close to it", () => {
    const inside = framed();
    expect(inside.shown).toBe(inside.all);
    const street = framed({ at: "street", things: [] });
    expect(street.shown).toBeLessThan(street.all);
    const fighters = Object.values(street.live.state.combatants).filter(
      (c) => c.side !== "neutral",
    );
    expect(street.shown).toBeGreaterThanOrEqual(fighters.length);
  });
});
