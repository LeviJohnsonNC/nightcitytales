/** What somebody knows, how lucky they are, and how far they have got in their Role. */
import { describe, expect, it } from "vitest";
import { seededRng } from "../../dice";
import { tileKey, tilesFor, type Tile } from "../../grid";
import {
  act,
  CHARACTERS,
  enlist,
  finishable,
  groundOf,
  hideRefusal,
  listens,
  metresOf,
  notices,
  noticing,
  plans,
  planFor,
  ranksOf,
  refusal,
  roleCostOf,
  roleMoveOf,
  shotOdds,
  SKIRMISH,
  standing,
  startSkirmish,
  strikeOdds,
  talkOdds,
  youIn,
  type CharacterId,
  type Fighter,
  type Skirmish,
  type SkirmishEvent,
} from "..";
import { fightAt, SHEET } from "./anywhere";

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
const begin = (who: CharacterId = "solo", with_: Partial<Skirmish> = {}): Skirmish => ({
  ...startSkirmish("club_bad", seededRng(7), who),
  ...with_,
});
/** The player beside somebody in the open, and everybody else out of the way. */
const face = (who: CharacterId = "solo", with_: Partial<Skirmish> = {}) => {
  let s = begin(who, with_);
  s = but(s, "foe_1", { tile: { col: 12, row: 1 } });
  return but(but(s, "you", { tile: { col: 6, row: 5 } }), "foe_2", { tile: { col: 7, row: 5 } });
};
/** Every square anybody could stand on. */
const floor = (s: Skirmish): Tile[] => {
  const { blocked } = groundOf(s.arena, s.cover);
  const taken = new Set(standing(s, "them").map((f) => tileKey(f.tile)));
  return tilesFor(s.arena).filter((t) => !blocked.has(tileKey(t)) && !taken.has(tileKey(t)));
};
/** Somewhere nobody would notice them. */
const unseen = (s: Skirmish): Tile =>
  floor(s).find((t) => !hideRefusal(but(s, "you", { tile: t })))!;
const hidden = (s: Skirmish, at: Tile, was: Tile = at): Skirmish => ({
  ...but(s, "you", { tile: at }),
  hidden: { at: was },
});
/** Only one of them left. */
const last = (s: Skirmish): Skirmish => ({
  ...but(but(s, "foe_1", { down: true, hp: 0 }), "foe_3", { down: true, hp: 0 }),
  order: s.order.includes("late_1") ? s.order : [...s.order, "late_1"],
  waves: [],
  fighters: {
    ...s.fighters,
    foe_1: { ...s.fighters["foe_1"]!, down: true, hp: 0 },
    ...(s.fighters["foe_3"] && { foe_3: { ...s.fighters["foe_3"], down: true, hp: 0 } }),
    late_1: { ...s.fighters["foe_1"]!, id: "late_1", down: true, hp: 0 },
  },
});

describe("Luck", () => {
  it("is a tenth for every point, said before the shot and gone after it", () => {
    const s = begin("solo", { luck: 3 });
    const foe = standing(s, "them").find((f) => shotOdds(s, youIn(s), f))!;
    const [plain, lucky] = [0, 2].map((luck) => shotOdds(s, youIn(s), foe, { luck })!);
    expect(lucky!.tenths).toBe(Math.min(10, plain!.tenths + 2));
    const { state, events } = act(s, { kind: "shoot", targetId: foe.id, luck: 2 }, dice(5));
    expect(state.luck).toBe(1);
    expect(did(events, "shot")[0]!.odds.tenths).toBe(lucky!.tenths);
  });
  it("is worth the same to a blade, and to what they say", () => {
    const s = face("solo", { luck: 4 });
    const foe = s.fighters["foe_2"]!;
    const of = (luck: number) => strikeOdds({ ...youIn(s), blade: "fists" }, foe, { luck })!.tenths;
    expect(of(2)).toBe(Math.min(10, of(0) + 2));
    expect(talkOdds(s, foe, 2).tenths).toBe(talkOdds(s, foe).tenths + 2);
  });
  it("runs out", () => {
    const s = begin("solo", { luck: 1 });
    const foe = standing(s, "them").find((f) => shotOdds(s, youIn(s), f))!;
    expect(refusal(s, { kind: "shoot", targetId: foe.id, luck: 1 })).toBeNull();
    expect(refusal(s, { kind: "shoot", targetId: foe.id, luck: 2 })).toMatch(/Luck/);
    const old = begin();
    delete old.luck;
    expect(refusal(old, { kind: "shoot", targetId: foe.id, luck: 1 })).toMatch(/Luck/);
  });
});

describe("what the sheet knows", () => {
  const self = (sheet: Partial<typeof SHEET>) =>
    enlist({ ...SHEET, tile: { col: 1, row: 1 }, ...sheet }).self;
  it("is harder to hit with Evasion", () => {
    expect(self({}).evade).toBe(0);
    expect([9, 12, 15, 18, 24].map((evasion) => self({ evasion }).evade)).toEqual([0, 1, 2, 3, 3]);
    const s = begin();
    const foe = standing(s, "them").find((f) => shotOdds(s, f, youIn(s)))!;
    const at = (evade: number) => shotOdds(s, foe, { ...youIn(s), evade })!;
    expect(at(0).tenths - at(2).tenths).toBe(2);
    expect(at(2).parts.some((p) => p.tenths === -2)).toBe(true);
  });
  it("holds the trigger down as well as its Autofire, and no better", () => {
    const guns = [{ id: "smg", itemId: "smg", loaded: 30, total: 14 }];
    const bursts = (burst: number) => self({ guns: [{ ...guns[0]!, burst }] }).guns[0]!;
    expect(bursts(8).burst).toBeLessThan(bursts(14).burst!);
    expect(bursts(8).aim).toBe(bursts(14).aim);
    const s = fightAt("g2", ["pistol"], seededRng(3), {
      sheet: { guns: [{ ...guns[0]!, burst: 8 }] },
    });
    const you = youIn(s);
    const foe = standing(s, "them")[0]!;
    const near = but(s, foe.id, { tile: { ...you.tile, col: you.tile.col + 1 } });
    const of = (how: "body" | "burst") => shotOdds(near, you, near.fighters[foe.id]!, { how })!;
    const said = (how: "body" | "burst") => of(how).parts[0]!.tenths;
    expect(said("burst")).toBeLessThan(said("body"));
  });
  it("brings its Luck, its Rank and how quiet it is", () => {
    const s = fightAt("g2", ["pistol"], seededRng(3), {
      sheet: { luck: 5, rank: 6, stealth: 13, talk: 14 },
    });
    expect(s).toMatchObject({ luck: 5, rank: 6, quiet: 1 });
    expect(s.talk).toBeGreaterThan(fightAt("g2", ["pistol"], seededRng(3)).talk!);
  });
});

describe("going out of sight", () => {
  it("is only for where nobody would notice them", () => {
    const s = begin();
    for (const t of floor(s)) {
      const at = but(s, "you", { tile: t });
      expect(!hideRefusal(at)).toBe(!noticing(at));
    }
    expect(refusal(face(), { kind: "hide" })).toMatch(/see|top of/);
  });
  it("is easier for somebody who knows how", () => {
    const places = [0, 1, 2, 3].map((quiet) => {
      const s = { ...startSkirmish("club", seededRng(7), "solo"), quiet };
      return floor(s).filter((t) => !hideRefusal(but(s, "you", { tile: t }))).length;
    });
    expect(places[0]).toBeGreaterThan(0);
    expect(places[1]).toBeGreaterThan(places[0]!);
    expect(places[3]).toBeGreaterThan(places[1]!);
  });
  it("leaves nobody anything to shoot at but where they were", () => {
    const s = begin();
    const at = but(s, "you", { tile: unseen(s) });
    const { state, events } = act(at, { kind: "hide" }, dice());
    expect(did(events, "hide")).toHaveLength(1);
    expect(state.hidden).toEqual({ at: at.fighters["you"]!.tile });
    for (const foe of standing(state, "them")) expect(planFor(state, foe).targetId).not.toBe("you");
    expect(standing(state, "them").some((f) => planFor(state, f).kind === "search")).toBe(true);
  });
  it("sends them to where one of them last had eyes on somebody", () => {
    let moved = 0;
    for (let seed = 1; seed < 12; seed++) {
      const s = { ...startSkirmish("club", seededRng(seed), "solo"), quiet: 2 };
      for (const to of floor(s)) {
        if (refusal(s, { kind: "move", to })) continue;
        const there = act(s, { kind: "move", to }, dice()).state;
        if (there.actions < 1 || refusal(there, { kind: "hide" })) continue;
        const { at } = act(there, { kind: "hide" }, dice()).state.hidden!;
        expect(noticing(but(there, "you", { tile: at })) ?? at).toBeTruthy();
        if (tileKey(at) !== tileKey(to)) moved++;
      }
    }
    expect(moved).toBeGreaterThan(5);
  });
  it("never tells whoever is looking where they really are", () => {
    const s = begin();
    const spots = floor(s).filter((t) => !hideRefusal(but(s, "you", { tile: t })));
    const was = spots[0]!;
    const walks = spots.slice(0, 12).map((t) => {
      const plan = planFor(hidden(s, t, was), s.fighters["foe_1"]!);
      return plan.finds ? null : JSON.stringify(plan.path);
    });
    expect(new Set(walks.filter(Boolean)).size).toBeLessThanOrEqual(1);
  });
  it("lasts until somebody walks up on them, and that is all they have time for", () => {
    const s = begin();
    const at = unseen(s);
    const near = floor(s)
      .map((tile) => but(hidden(s, at), "foe_1", { tile }))
      .find((n) => {
        const { tile } = n.fighters["foe_1"]!;
        return metresOf(tile, at) < 2.9 && notices(n, n.fighters["foe_1"]!);
      });
    expect(near).toBeTruthy();
    const { state, events } = act(hidden(s, at), { kind: "end" }, seededRng(2));
    const seen = events.findIndex((e) => e.type === "seen");
    if (seen < 0) return expect(state.hidden).toBeTruthy();
    const { by: who } = did(events, "seen")[0]!;
    const theirs = events.slice(seen).filter((e) => "id" in e && e.id === who);
    expect(theirs.some((e) => e.type === "shot" || e.type === "strike")).toBe(false);
  });
  it("is given away by a shot, which lands harder for it", () => {
    const s = begin("solo", { quiet: 3 });
    // Somebody they could miss, from somewhere they could be hidden.
    const [spot, id] = floor(s).flatMap((at) => {
      const n = but(s, "you", { tile: at });
      const f = standing(n, "them").find((f) => (shotOdds(n, youIn(n), f)?.tenths ?? 10) < 8);
      return f && !hideRefusal(n) ? [[at, f.id] as const] : [];
    })[0]!;
    const h = hidden(s, spot);
    const foe = h.fighters[id]!;
    const open = { ...h, hidden: null };
    expect(shotOdds(h, youIn(h), foe)!.tenths).toBeGreaterThan(
      shotOdds(open, youIn(open), foe)!.tenths,
    );
    const hurt = (from: Skirmish) => {
      const { state, events } = act(from, { kind: "shoot", targetId: foe.id }, dice(10, 5, 5, 5));
      return { state, damage: did(events, "shot")[0]!.impacts[0]!.damage, events };
    };
    const [sly, plain] = [hurt(h), hurt(open)];
    expect(sly.damage).toBeGreaterThan(plain.damage);
    expect(sly.state.hidden).toBeFalsy();
    expect(did(sly.events, "seen")[0]).toEqual({ type: "seen", id: "you", by: null });
  });
  it("puts somebody down by hand without a sound, and stays there", () => {
    const base = face();
    const s = but(hidden(base, { col: 6, row: 5 }), "foe_2", {
      hp: SKIRMISH.hide.quietly,
      dazed: "blind",
    });
    const alone = standing(s, "them")
      .filter((f) => f.id !== "foe_2")
      .reduce((all, f) => but(all, f.id, { dazed: "blind" }), s);
    const foe = alone.fighters["foe_2"]!;
    expect(finishable(alone, foe)).toBe(true);
    expect(finishable({ ...alone, hidden: null }, foe)).toBe(false);
    const { state, events } = act(alone, { kind: "takedown", targetId: "foe_2" }, dice());
    expect(did(events, "takedown")[0]).toMatchObject({ quiet: true });
    expect(state.fighters["foe_2"]!.down).toBe(true);
    expect(did(events, "seen")).toHaveLength(0);
    expect(state.tally.fired).toBe(0);
  });
  it("cannot be done to somebody with too much left in them", () => {
    const s = but(hidden(face(), { col: 6, row: 5 }), "foe_2", {
      hp: SKIRMISH.hide.quietly + 1,
      hpMax: 60,
    });
    expect(finishable(s, s.fighters["foe_2"]!)).toBe(false);
  });
  it("is over when they walk into the open", () => {
    const s = begin();
    const h = hidden(s, unseen(s));
    let told = 0;
    for (const t of floor(s)) {
      if (refusal(h, { kind: "move", to: t })) continue;
      const { state } = act(h, { kind: "move", to: t }, dice());
      const spotted = plans({
        ...but(h, "you", { tile: t }),
        hidden: noticing(h, t) ? null : h.hidden!,
      });
      if (noticing(h, t)) {
        told++;
        expect(state.hidden).toBeFalsy();
        expect(spotted.length).toBeGreaterThan(0);
      }
    }
    expect(told).toBeGreaterThan(0);
  });
});

describe("talking somebody down", () => {
  it("is for the last one standing, or somebody whose gun is on the floor", () => {
    const s = face();
    const foe = s.fighters["foe_2"]!;
    expect(listens(s, foe)).toBe(false);
    expect(refusal(s, { kind: "talk", targetId: "foe_2" })).toMatch(/winning/);
    expect(listens(but(s, "foe_2", { trouble: "dropped" }), { ...foe, trouble: "dropped" })).toBe(
      true,
    );
    expect(listens(last(s), foe)).toBe(true);
  });
  it("ends it with nobody else hurt", () => {
    const s = last(face());
    const odds = talkOdds(s, s.fighters["foe_2"]!);
    const { state, events } = act(s, { kind: "talk", targetId: "foe_2" }, dice(10));
    expect(did(events, "talk")[0]).toMatchObject({ won: true, tenths: odds.tenths });
    expect(state.fighters["foe_2"]).toMatchObject({ down: true, gaveUp: true });
    expect(state.fighters["foe_2"]!.hp).toBeGreaterThan(0);
    expect(state.outcome).toBe("won");
  });
  it("is said once", () => {
    const s = last(face());
    const { state } = act(s, { kind: "talk", targetId: "foe_2" }, dice(1));
    expect(state.fighters["foe_2"]).toMatchObject({ told: true, down: false });
    expect(refusal(state, { kind: "talk", targetId: "foe_2" })).toBeTruthy();
  });
  it("is easier for whoever is better at it, and with them hurt", () => {
    const s = last(face());
    const foe = s.fighters["foe_2"]!;
    const plain = talkOdds(s, foe).tenths;
    expect(talkOdds({ ...s, talk: s.talk! + 3 }, foe).tenths).toBe(plain + 3);
    expect(talkOdds(s, { ...foe, hp: 1 }).tenths).toBeGreaterThan(plain);
  });
});

describe("Rank", () => {
  it("is worth something new at 5, 6, 8 and 10, whatever the Role, and at 9 for some of them", () => {
    for (const who of CHARACTERS) {
      const at = ranksOf(who).map((r) => r.at);
      expect(
        at.filter((r) => r !== 9),
        who,
      ).toEqual([5, 6, 8, 10]);
      const each = [4, ...at].map((r) => JSON.stringify(roleMoveOf(who, r)));
      expect(new Set(each).size, who).toBe(each.length);
      expect(JSON.stringify(roleMoveOf(who, 1)), who).toBe(each[0]);
      for (const { gives } of ranksOf(who)) expect(gives.length, who).toBeGreaterThan(8);
    }
  });
  it("starts a fight with as many as that Rank has", () => {
    for (const role of CHARACTERS)
      for (const rank of [4, 10]) {
        const s = fightAt("g2", ["pistol"], seededRng(3), { sheet: { role, rank } });
        expect(s.special, `${role} ${rank}`).toBe(roleMoveOf(role, rank).uses);
      }
  });
  it("puts up a second turret, with a name of its own", () => {
    let s = fightAt("g2", ["pistol", "smg"], seededRng(3), { sheet: { role: "tech", rank: 10 } });
    s = { ...s, special: 2, actions: 2 };
    for (let i = 0; i < 2; i++) {
      const at = floor(s).find((t) => !refusal(s, { kind: "role", at: t }))!;
      s = { ...act(s, { kind: "role", at }, dice()).state, actions: 2 };
    }
    const turrets = s.order.filter((id) => s.fighters[id]!.role === "turret");
    expect(new Set(turrets).size).toBe(2);
    // The second is thrown together, and takes the whole of a turn.
    const { turret, part } = roleMoveOf("tech", 10);
    expect(turrets.map((id) => s.fighters[id]!.hpMax)).toEqual([
      turret.hp,
      Math.round(turret.hp * part),
    ]);
  });
  it("buys two of them out at 9, and one of them for free at 10", () => {
    const at = (rank: number) =>
      fightAt("g2", ["pistol", "pistol", "smg"], seededRng(3), { sheet: { role: "exec", rank } });
    const buy = (s: Skirmish) => {
      const foe = standing(s, "them").find(
        (f) => !refusal({ ...s, actions: 2 }, { kind: "role", targetId: f.id }),
      )!;
      return act({ ...s, actions: 2 }, { kind: "role", targetId: foe.id }, dice()).state;
    };
    const nine = buy(at(9));
    expect(nine.actions).toBe(2);
    expect(buy(nine).actions).toBe(1);
    const ten = buy(at(10));
    expect(ten.actions).toBe(2);
    expect(buy(ten).actions).toBe(1);
    expect(buy({ ...ten, round: ten.round + 1 }).actions).toBe(2);
  });
  it("can't buy whoever is running the hardest work there is", () => {
    const s = fightAt("g2", ["solo", "pistol"], seededRng(3), {
      sheet: { role: "exec", rank: 10 },
      loyal: 1,
    });
    const [lead] = standing(s, "them").filter((f) => f.loyal);
    expect(refusal(s, { kind: "role", targetId: lead!.id })).toMatch(/money/);
  });
  it("sends as many officers as it says", () => {
    for (const rank of [4, 6, 10]) {
      const s = fightAt("g2", ["pistol"], seededRng(3), { sheet: { role: "lawman", rank } });
      const full = { ...s, actions: roleCostOf("lawman", rank) };
      const { state, events } = act(full, { kind: "role" }, dice());
      const { officers, officer } = roleMoveOf("lawman", rank);
      const came = did(events, "backup")[0]!.officers;
      expect(came).toHaveLength(officers);
      expect(new Set(came.map((o) => o.id)).size).toBe(officers);
      for (const o of came) expect(state.fighters[o.id]!.hpMax).toBe(officer.hp);
    }
  });
});
