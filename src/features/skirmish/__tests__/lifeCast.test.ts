import { describe, expect, it } from "vitest";
import drawn from "@/data/cast/people-drawn.json";
import looks from "@/data/cast/people-looks.json";
import castLooks from "@/data/cast/cast-looks.json";
import placeShops from "@/data/atlas/place-shops.json";
import { composeLifeFight, FIGHTER_KINDS, LOOK_IDS, seededRng } from "@/engine";
import { exitsOf, startFight, theOthers, enlist, type Skirmish } from "@/engine/skirmish";
import { tileOf } from "@/engine/grid";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { FIGURE_PARTS } from "@/features/play/people/figureParts";
import type { FullCharacter } from "@/lib/backend";
import { dwellerOf } from "@/features/home/dweller";
import { exampleFor, reviewDweller } from "@/features/likeness/examples";
import { lifeCast, refreshedCast } from "../lifeCast";
import { figureOf, wardrobeOf } from "../skirmishCast";

const HAVE = new Set<string>(FIGURE_PARTS);

describe("who can move", () => {
  it("is anybody the lists can dress, in anything they can be dressed in", () => {
    const wanted = new Set(
      Object.keys(drawn.outfits).flatMap((o) => [`body-${o}-m`, `body-${o}-w`]),
    );
    const heads = (list: readonly string[] | undefined, build: string) =>
      list?.forEach((h) => wanted.add(`head-${h}-${build}`));
    heads(drawn.heads.man, "m");
    heads(drawn.heads.woman, "w");
    for (const l of Object.values(looks.looks)) {
      const own = l as { heads?: string[]; man?: string[]; woman?: string[] };
      heads(own.man ?? own.heads, "m");
      heads(own.woman ?? own.heads, "w");
    }
    for (const h of Object.values(looks.hairs)) {
      heads(h.man, "m");
      heads(h.woman, "w");
    }
    for (const [man, woman] of Object.values(looks.player.hairstyles) as string[][]) {
      heads([man!], "m");
      heads([woman!], "w");
    }
    for (const [key, row] of Object.entries(drawn.cast)) {
      const sex =
        (castLooks.people as Record<string, { sex: string | null }>)[key]?.sex ??
        placeShops.shops.find((s) => `${s.vendor}@${s.place}` === key)?.keeper?.sex;
      const said = (row as { body?: string }).body;
      const builds = said ? [said] : sex === "male" ? ["m"] : sex === "female" ? ["w"] : ["m", "w"];
      for (const b of builds) heads([row.head], b);
    }
    expect([...wanted].filter((p) => !HAVE.has(p))).toEqual([]);
  });
});

describe("the people of a real fight", () => {
  const fightOf = (i: number) => {
    const as = (n: number) => LOOK_IDS[(i * 5 + n) % LOOK_IDS.length]!;
    const scene = composeLifeFight({
      id: `n${i}`,
      locationKey: "l1",
      name: "From the Ashes",
      where: "",
      fight: {
        against: [0, 1, 2].map((n) => ({
          id: `foe_${n}`,
          name: `Dex ${n}`,
          kind: FIGHTER_KINDS[(i + n) % FIGHTER_KINDS.length]!,
          look: { as: as(n) },
        })),
        others: [{ id: "ilsa-braun", name: "Ilsa Braun", look: { as: as(3) } }],
        crowd: "few",
        wants: "beat",
      },
    });
    const live = sceneReviewEncounter(scene);
    const { arena } = scene.layout;
    const all = Object.values(live.state.combatants);
    const state: Skirmish = startFight(
      {
        arena,
        you: enlist({
          role: "medtech",
          name: "You",
          tile: tileOf(arena, arena.playerStart),
          hp: 40,
          hpMax: 40,
          sp: 0,
          body: 5,
          move: 5,
          guns: [],
          blades: [],
          brawl: 8,
          chrome: ["wolvers"],
          spare: {},
          grenades: {},
          injury: null,
        }).self,
        others: theOthers(
          all
            .filter((c) => !c.isPlayer)
            .map((c) => ({
              id: c.id,
              name: c.name,
              side: c.side === "hostile" ? "them" : c.side === "friendly" ? "you" : "nobody",
              tile: tileOf(arena, live.data[c.id]!.position),
              hp: c.hp,
              hpMax: c.hpMax,
              sp: c.spBody,
              profile: scene.actors.find((a) => a.name === c.name)?.profile ?? null,
            })),
        ),
        exit: { ...exitsOf(arena), yours: true },
        deadly: null,
      },
      seededRng(i),
    );
    return { live, state };
  };
  it("shows an updated character in a saved fight without changing the encounter", () => {
    const { live, state } = fightOf(4);
    const before = JSON.stringify(live);
    const { traits } = exampleFor("rook")!;
    const character = {
      character: { role: "solo" },
      lifepath: { general: { likeness: { traits } } },
    } as unknown as FullCharacter;
    const data = refreshedCast(live, character);
    const actor = Object.values(live.state.combatants).find((c) => c.isPlayer)!;
    expect(data[actor.id]?.look).toMatchObject({ ...live.data[actor.id]?.look, likeness: traits });
    const cast = lifeCast({ ...live, data });
    expect(cast(state.fighters["you"]!, state.who).look.likeness).toEqual(traits);
    expect(JSON.stringify(live)).toBe(before);
    expect(refreshedCast(live, { ...character, lifepath: null })).toBe(live.data);
  });
  it("carries the same mixed kit from the apartment into a resumed fight", () => {
    const { live, state } = fightOf(4);
    const actor = Object.values(live.state.combatants).find((c) => c.isPlayer)!;
    const { rows, traits, implants } = reviewDweller(
      new URLSearchParams(
        "model=ember&body=heavy_armorjack&head=light_armorjack&sp=5&guns=assault_rifle,heavy_pistol&carry=medtech_bag&chrome=cyberarm,superchrome_covering,popup_ranged,cybereye",
      ),
    )!;
    const file = {
      character: { name: actor.name, role: "solo" },
      lifepath: { general: { likeness: { traits } } },
    } as unknown as FullCharacter;
    actor.spHead = 11;
    actor.spBody = 3;
    live.data[actor.id]!.armor = { bodyInventoryId: "body", headInventoryId: "head" };
    const before = JSON.stringify(live);
    const atHome = dwellerOf(file, rows, implants).look;
    const cast = lifeCast(
      { ...live, data: refreshedCast(live, file) },
      {
        rows,
        implants,
        wardrobe: { wear: "home", cut: "duster", attitude: "loose", color: "ice", print: "wings" },
        startSp: 5,
        gunRows: rows.filter((r) => r.slot === "weapon").map((r) => r.id),
      },
    );
    const inFight = cast(state.fighters["you"]!, state.who).look;
    expect(inFight.likeness).toEqual(atHome.likeness);
    expect(inFight.chrome).toEqual(atHome.chrome);
    expect(inFight.chrome?.devices[0]).toMatchObject({ kind: "popup_ranged", side: "left" });
    expect(inFight.kit).toEqual({ ...atHome.kit, ablates: true });
    expect(inFight.kit?.body?.sp).toBe(5);
    expect(inFight.style).toEqual({
      role: state.who,
      wardrobe: {
        wear: "equipped",
        cut: "duster",
        attitude: "loose",
        color: "ice",
        print: "wings",
      },
    });
    expect(JSON.stringify(live)).toBe(before);
  });
  it("are all drawn as who they are, in things there are figures of", () => {
    for (let i = 0; i < LOOK_IDS.length; i++) {
      const { live, state } = fightOf(i);
      const cast = lifeCast(live);
      for (const f of Object.values(state.fighters)) {
        const part = cast(f, state.who);
        const { look } = part;
        expect(figureOf(look, null)).toMatchObject({
          body: `body-${look.wear}-${look.build}`,
          head: `head-${look.head}-${look.build}`,
        });
        expect(part.does === "", f.id).toBe(f.id === "you");
        if (f.id !== "you") expect(part.name).toBe(f.name);
        expect(part.carries, f.role).toBe(f.role === "shield" ? "held-shield" : undefined);
      }
      for (const p of wardrobeOf(state, cast)) expect(HAVE.has(p), p).toBe(true);
    }
  });
});
