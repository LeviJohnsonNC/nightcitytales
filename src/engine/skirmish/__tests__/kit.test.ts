import { describe, expect, it } from "vitest";
import { seededRng } from "../../dice";
import { centreOf, reachableTiles, tileKey, tilesFor, type Tile } from "../../grid";
import {
  act,
  CHARACTERS,
  characterOf,
  flies,
  FLOORS,
  groundOf,
  gunOf,
  heardBy,
  leapSpots,
  plans,
  refusal,
  roleMoveOf,
  SETUPS,
  SKIRMISH,
  shotOdds,
  standing,
  startSkirmish,
  spotting,
  youIn,
  type CharacterId,
  type Fighter,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
} from "..";
import { reach } from "../reach";
import { anything } from "./fixtures";

const begin = (who: CharacterId, seed = 7) => startSkirmish("club_bad", seededRng(seed), who);
const but = (s: Skirmish, id: string, with_: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...with_ } },
});
const dice = (...rolls: number[]) => {
  let i = 0;
  return () => ((rolls[i++] ?? 6) - 0.5) / 10;
};
const did = <T extends SkirmishEvent["type"]>(events: SkirmishEvent[], type: T) =>
  events.filter((e): e is Extract<SkirmishEvent, { type: T }> => e.type === type);
/** The player beside somebody in the open, and that somebody. */
const face = (who: CharacterId, you: Tile = { col: 6, row: 5 }, foe: Tile = { col: 7, row: 5 }) => {
  let s = begin(who);
  s = but(s, "foe_1", { tile: { col: 12, row: 1 } });
  return but(but(s, "you", { tile: you }), "foe_2", { tile: foe });
};

describe("who the player can be", () => {
  it("is one for each Role, with two guns, a piece of chrome and a move of their own", () => {
    expect(CHARACTERS).toHaveLength(10);
    for (const who of CHARACTERS) {
      const s = begin(who);
      expect(youIn(s).guns, who).toHaveLength(2);
      expect(s.chrome, who).toEqual({ [s.fitted[0]!]: SKIRMISH.chrome[s.fitted[0]!].uses });
      expect(s.special, who).toBe(roleMoveOf(who).uses);
    }
  });
  it("gets to the same squares as the board everybody else walks on", () => {
    const { arena } = FLOORS.club();
    const others = [
      { col: 5, row: 4 },
      { col: 9, row: 6 },
    ];
    for (const from of tilesFor(arena).filter((_, i) => i % 7 === 0))
      for (const allowance of [5, 7.5, 12]) {
        const told = reachableTiles({
          arena,
          cover: {},
          from,
          allowance,
          occupied: others.map(centreOf),
        });
        const quick = reach(groundOf(arena, {}), from, allowance, others);
        expect([...quick].map(([k, r]) => [k, r.cost]).sort()).toEqual(
          [...told].map(([k, r]) => [k, r.cost]).sort(),
        );
      }
  });
});

describe("a Solo's Combat Awareness", () => {
  const s: Skirmish = { ...face("solo"), aware: { spot: 3, deflect: 2 }, actions: 9 };
  const hit = (from: Skirmish) => act(from, { kind: "shoot", targetId: "foe_2" }, dice(9, 6, 9, 6));
  it("puts more on the first hit of a round, and says so before the shot", () => {
    const [plain, first] = [hit({ ...s, aware: null }), hit(s)].map(
      ({ events }) => did(events, "shot")[0]!.impacts[0]!.damage,
    );
    expect(first).toBe(plain! + 3);
    expect(spotting(s)).toBe(3);
    expect(spotting(hit(s).state)).toBe(0);
  });
  it("takes something off the first to land on them, and starts over with the round", () => {
    let now: Skirmish = { ...s, aware: { spot: 3, deflect: 2 } };
    now = but(but(now, "foe_1", { down: true }), "you", { hp: 900, hpMax: 900 });
    const [bare, ready] = [{ ...now, aware: null }, now].map(
      (from) => act(from, { kind: "end" }, seededRng(3)).state,
    );
    expect(youIn(bare!).hp).toBeLessThan(900);
    expect(youIn(ready!).hp).toBe(youIn(bare!).hp + 2);
    expect(ready!.aware).toEqual({ spot: 3, deflect: 2 });
  });
});

describe("where a shot is aimed", () => {
  const shoot = (s: Skirmish, how: "head" | "arm" | "leg" | "burst" | "pin", ...rolls: number[]) =>
    act(s, { kind: "shoot", targetId: "foe_2", how }, dice(...rolls));
  const aimed = (who: CharacterId, gun: string) => {
    const s = face(who);
    const you = youIn(s);
    return but(s, "you", { gun: you.guns.indexOf(gun as never) });
  };
  it("costs what the table says, and is only for a gun that can", () => {
    const s = aimed("solo", "heavy_pistol");
    const plain = shotOdds(s, youIn(s), s.fighters["foe_2"]!)!;
    const head = shotOdds(s, youIn(s), s.fighters["foe_2"]!, { how: "head" })!;
    expect(plain.tenths - head.tenths).toBeGreaterThan(0);
    expect(refusal(s, { kind: "shoot", targetId: "foe_2", how: "burst" })).toMatch(/not with/i);
  });
  it("takes the gun out of a hand, and the run out of a leg", () => {
    const s = aimed("exec", "heavy_pistol");
    const arm = shoot(s, "arm", 9).state.fighters["foe_2"]!;
    expect(arm.trouble).toBe("dropped");
    expect(plans(shoot(s, "arm", 9).state).find((p) => p.id === "foe_2")!.kind).toBe("fetch");
    const leg = shoot(s, "leg", 9).state.fighters["foe_2"]!;
    expect(leg.lame).toBe(true);
    expect(leg.move).toBeLessThan(s.fighters["foe_2"]!.move);
  });
  it("sends three rounds in a burst, and keeps heads down when it pins", () => {
    const s = but(aimed("solo", "assault_rifle"), "foe_2", { hp: 99, hpMax: 99 });
    const burst = shoot(s, "burst", 9, 9, 9);
    expect(did(burst.events, "shot")[0]!.impacts).toHaveLength(3);
    expect(youIn(burst.state).loaded[0]).toBe(gunOf("assault_rifle").magazine - 3);
    const pinned = shoot(s, "pin", 1, 1, 1);
    expect(pinned.state.fighters["foe_2"]!.pinnedBy).toBe("you");
  });
});

describe("chrome", () => {
  const chrome = (s: Skirmish, a: Partial<SkirmishAction> = {}, ...rolls: number[]) =>
    act(s, { kind: "chrome", ...a } as SkirmishAction, dice(...rolls));
  it("gives the Sandevistan's two actions for nothing", () => {
    const s = begin("solo");
    expect(chrome(s).state.actions).toBe(s.actions + SKIRMISH.chrome.sandevistan.actions);
  });
  it("makes somebody hard to hit until their next turn", () => {
    const s = begin("netrunner");
    const after = chrome(s).state;
    expect(after.fighters["you"]!.dodging).toBe(true);
    expect(refusal(after, { kind: "chrome" })).toBeTruthy();
    const from = after.fighters["foe_2"]!;
    const near = but(but(after, "you", { tile: { col: 6, row: 5 } }), "foe_2", {
      tile: { col: 8, row: 5 },
    });
    const still = but(near, "you", { dodging: false });
    const at = { ...from, tile: { col: 8, row: 5 } };
    expect(shotOdds(near, at, youIn(near))!.tenths).toBeLessThan(
      shotOdds(still, at, youIn(still))!.tenths,
    );
  });
  it("lunges to somebody and cuts, or says they are too far", () => {
    const s = face("rockerboy", { col: 5, row: 5 }, { col: 8, row: 5 });
    const { state, events } = chrome(s, { targetId: "foe_2" }, 8);
    expect(did(events, "lunge")).toHaveLength(1);
    expect(state.fighters["foe_2"]!.hp).toBeLessThan(s.fighters["foe_2"]!.hp);
    expect(refusal(s, { kind: "chrome", targetId: "foe_1" })).toMatch(/too far/i);
  });
  it("leaps over what is in the way, and only onto open floor", () => {
    const s = begin("media");
    const spots = leapSpots(s);
    const { blocked } = groundOf(s.arena, s.cover);
    expect(spots.length).toBeGreaterThan(5);
    for (const at of spots) expect(blocked.has(tileKey(at))).toBe(false);
    expect(youIn(chrome(s, { at: spots.at(-1)! }).state).tile).toEqual(spots.at(-1));
  });
  it("throws somebody until something stops them, and hurts more when it does", () => {
    const s = face("tech", { col: 6, row: 5 }, { col: 7, row: 5 });
    const free = chrome(s, { targetId: "foe_2" });
    const thrown = did(free.events, "hurl")[0]!;
    expect(thrown.path.length + (thrown.into ? 1 : 0)).toBeGreaterThan(1);
    expect(free.state.fighters["foe_2"]!.staggered || free.state.fighters["foe_2"]!.down).toBe(
      true,
    );
    const into = but(s, "foe_3", { tile: { col: 8, row: 5 } });
    const both = did(chrome(into, { targetId: "foe_2" }).events, "hurl")[0]!;
    expect(both).toMatchObject({ into: "person", other: { id: "foe_3" } });
  });
});

describe("what only one Role can do", () => {
  const role = (s: Skirmish, a: Partial<Extract<SkirmishAction, { kind: "role" }>> = {}) =>
    act(s, { kind: "role", ...a }, dice());
  it("solo: one shot at everybody in view", () => {
    const s = face("solo");
    const { events } = role(s);
    const [volley] = did(events, "volley");
    expect(volley!.targets.length).toBeGreaterThan(1);
    expect(did(events, "shot").length).toBeGreaterThan(0);
  });
  it("netrunner: jams a gun but not a katana, and turns somebody on their own", () => {
    const s = face("netrunner");
    expect(role(s, { how: "jam", targetId: "foe_2" }).state.fighters["foe_2"]!.trouble).toBe(
      "jammed",
    );
    const near = but(s, "foe_1", { tile: { col: 7, row: 6 } });
    expect(refusal(near, { kind: "role", how: "jam", targetId: "foe_1" })).toMatch(/no gun/i);
    const turned = role(s, { how: "turn", targetId: "foe_2" }).state;
    expect(plans(turned).find((p) => p.id === "foe_2")!.targetId).not.toBe("you");
  });
  it("tech: sets down a turret that is on your side", () => {
    const s = begin("tech");
    const at = { col: youIn(s).tile.col + 1, row: youIn(s).tile.row };
    const { state } = role(s, { at });
    expect(standing(state, "you").map((f) => f.role)).toEqual(["you", "turret"]);
  });
  it("medtech: mends themself, or empties the case into somebody beside them", () => {
    const s = but(face("medtech"), "you", { hp: 10 });
    expect(youIn(role(s, { how: "patch" }).state).hp).toBe(
      10 + SKIRMISH.roleMoves.medtech.patch.heals,
    );
    const { state } = role(s, { how: "dose", targetId: "foe_2" });
    expect(state.fighters["foe_2"]!.down).toBe(true);
    expect(refusal(begin("medtech"), { kind: "role", how: "patch" })).toMatch(/not hurt/i);
  });
  it("rockerboy: shoves them out from behind things, through whatever is in the way", () => {
    const s = begin("rockerboy");
    const near = but(s, "you", { tile: { col: 6, row: 5 } });
    const heard = heardBy(near);
    expect(heard.length).toBeGreaterThan(0);
    const { state, events } = role(near);
    expect(
      did(events, "noise")[0]!
        .hit.map((h) => h.id)
        .sort(),
    ).toEqual(heard.map((f) => f.id).sort());
    for (const f of heard) expect(state.fighters[f.id]!.hp).toBeLessThan(f.hp);
  });
  it("media: lights them up, so nothing hides anybody", () => {
    const s = begin("media");
    const { state } = role(s);
    const shields = (x: Skirmish) =>
      tilesFor(x.arena).flatMap((tile) => {
        const there = but(x, "you", { tile });
        return standing(x, "them").flatMap((f) => shotOdds(there, youIn(there), f)?.shield ?? []);
      });
    expect(shields(s)).toContain("full");
    expect(new Set(shields(state))).toEqual(new Set(["none"]));
    let later = state;
    for (let i = 0; i < SKIRMISH.roleMoves.media.rounds; i++)
      later = act(but(later, "you", { hp: 900 }), { kind: "end" }, dice()).state;
    expect(later.lit).toBe(0);
  });
  it("lawman: two officers come in off the street", () => {
    const { state } = role(begin("lawman"));
    expect(standing(state, "you")).toHaveLength(3);
  });
  it("exec: buys out somebody they have not hurt, for the whole turn", () => {
    const s = face("exec");
    const { state, events } = role(s, { targetId: "foe_2" });
    expect(state.fighters["foe_2"]).toMatchObject({ down: true, gone: true });
    expect(state.actions).toBe(0);
    expect(did(events, "down")).toHaveLength(0);
    const hurt = but(s, "foe_2", { hp: 5 });
    expect(refusal(hurt, { kind: "role", targetId: "foe_2" })).toMatch(/personal/i);
    expect(refusal({ ...s, actions: 1 }, { kind: "role", targetId: "foe_2" })).toMatch(/whole/i);
  });
  it("fixer: has to be beside the stash, and it is worth it", () => {
    const s = begin("fixer");
    expect(refusal(s, { kind: "role", at: { col: 9, row: 5 } })).toMatch(/across the room/i);
    const beside = but(s, "you", { tile: { col: s.stash!.col, row: s.stash!.row - 1 } });
    const target = beside.fighters["foe_2"]!;
    const { state } = role(beside, { at: target.tile });
    expect(state.fighters["foe_2"]!.hp).toBeLessThan(target.hp);
    expect(state.stash).toBeNull();
  });
  it("nomad: comes through the wall, over whoever is on that row", () => {
    const s = but(begin("nomad"), "foe_2", { tile: { col: 9, row: 5 } });
    const at = tilesFor(s.arena).find(
      (t) => t.row === 5 && t.col < 9 && !refusal(s, { kind: "role", at: t }),
    )!;
    const { state } = role(s, { at });
    expect(state.fighters["foe_2"]!.down || state.fighters["foe_2"]!.hp < 10).toBe(true);
  });
});

describe("what a fight leaves behind", () => {
  it("is one injury at most, from a critical that leaves the player standing", () => {
    let seen = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const rng = seededRng(seed);
      const who = CHARACTERS[seed % CHARACTERS.length]!;
      let s = startSkirmish("club_bad", rng, who);
      let hurt = 0;
      for (let i = 0; i < 60 && !s.outcome; i++) {
        const next = act(s, { kind: "end" }, rng);
        hurt += did(next.events, "injury").length;
        s = next.state;
      }
      expect(hurt).toBeLessThanOrEqual(1);
      expect(!!s.injury).toBe(hurt === 1);
      seen += hurt;
    }
    expect(seen).toBeGreaterThan(0);
  });
  it("costs what it says for the rest of it", () => {
    const s = face("solo", { col: 4, row: 5 }, { col: 7, row: 5 });
    const [you, foe] = [youIn(s), s.fighters["foe_2"]!];
    const well = shotOdds(s, you, foe)!.tenths;
    expect(shotOdds({ ...s, injury: "eye" }, you, foe)!.tenths).toBeLessThan(well);
    expect(shotOdds({ ...s, injury: "arm" }, you, foe)!.tenths).toBeLessThan(well);
  });
});

describe("anybody, doing anything", () => {
  const used = new Set<string>();
  it.each(CHARACTERS)("never breaks the fight: %s", (who) => {
    for (const setup of SETUPS)
      for (const seed of [1, 2, 3, 4, 5]) {
        const rng = seededRng(seed * 31 + CHARACTERS.indexOf(who));
        let s = startSkirmish(setup, rng, who);
        for (let i = 0; i < 120 && !s.outcome; i++) {
          const action = anything(s, rng);
          const { state, events } = act(s, action, rng);
          expect(events.length, action.kind).toBeGreaterThan(0);
          for (const e of events) used.add(e.type);
          const up = state.order.map((id) => state.fighters[id]!).filter((f) => !f.down);
          const { blocked } = groundOf(state.arena, state.cover);
          const wrong = [
            new Set(up.map((f) => tileKey(f.tile))).size < up.length && "two on one square",
            up.some((f) => f.hp <= 0) && "somebody standing with nothing left",
            up.some((f) => !flies(f) && blocked.has(tileKey(f.tile))) &&
              "somebody in the furniture",
            Math.min(state.actions, state.special, ...Object.values(state.chrome)) < 0 &&
              "more than there was",
          ].filter(Boolean);
          expect(wrong, action.kind).toEqual([]);
          s = state;
        }
      }
  });
  it("uses every piece of kit there is between them", () => {
    for (const type of [
      ...["boost", "dodge", "lunge", "leap", "hurl", "volley", "hack", "deploy", "patch", "dose"],
      ...["noise", "live", "backup", "paid", "ride", "trouble", "recover"],
    ])
      expect(used, type).toContain(type);
  });
});
