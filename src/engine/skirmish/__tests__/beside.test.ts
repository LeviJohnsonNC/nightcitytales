import { describe, expect, it } from "vitest";
import gameplay from "@/data/atlas/places.gameplay.json";
import { seededRng } from "../../dice";
import {
  act,
  bleeding,
  helpCost,
  lend,
  mateReady,
  pairRefusal,
  pairWith,
  refusal,
  youIn,
  type FriendRole,
  type Fighter,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
} from "..";
import { fightAt } from "./anywhere";
import { anything } from "./fixtures";
import { sensible } from "./sensible";

const PLACES = Object.keys(gameplay.places);
const ROLES: FriendRole[] = ["trigger", "bruiser", "sawbones", "wirehead"];
const mean = ["enforcer", "smg", "enforcer", "smg"] as const;
const fight = (n: number, more: Parameters<typeof fightAt>[3] = {}) =>
  fightAt(PLACES[(n * 7) % PLACES.length]!, [...mean], seededRng(n + 1), {
    friend: "pistol",
    as: ROLES[n % 4]!,
    told: n % 3 > 0,
    pair: n % 2 > 0,
    sheet: { hp: 90, hpMax: 90 },
    ...more,
  });
const at = (s: Skirmish) => s.fighters["friend"]!;
const change = (s: Skirmish, id: string, f: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...f } },
});
/** Them on the floor, right beside the player or a long way off, with nobody left standing near. */
function floored(near: boolean, more: Partial<Fighter> = {}): Skirmish {
  const s = fight(5, { told: true });
  const you = youIn(s);
  const spot = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].map(([c, r]) => ({ col: you.tile.col + c!, row: you.tile.row + r! }));
  const there = spot.find(
    (t) =>
      !refusal(change(s, "friend", { down: true, hp: 0, bleeding: 3, tile: t }), {
        kind: "help",
        targetId: "friend",
      }),
  )!;
  return change(s, "friend", {
    down: true,
    hp: 0,
    bleeding: 3,
    ...(near && { tile: there }),
    ...more,
  });
}
const dice = () => seededRng(3);
/** Nobody able to do anything to anybody, so that all that happens is time going by. */
const quiet = (s: Skirmish) =>
  Object.values(s.fighters)
    .filter((f) => f.side === "them")
    .reduce((now, f) => change(now, f.id, { staggered: true }), s);

/** Everything that has to be true about who is lost, checked turn by turn over one fight. */
function watch(start: Skirmish, seed: number, wild: boolean): number {
  const rng = seededRng(seed);
  let s = start;
  let lost = 0;
  const counts = new Map<string, number>();
  for (let n = 0; n < 160 && !s.outcome; n++) {
    let a: SkirmishAction;
    if (wild) a = anything(s, rng);
    else {
      a = sensible(s, { saves: n % 2 > 0 });
      if (a.kind === "end" && mateReady(s)) {
        const does = sensible(lend(s));
        if (does.kind !== "end" && does.kind !== "mate" && !refusal(s, { kind: "mate", does }))
          a = { kind: "mate", does };
      }
    }
    // Put away and opened again, whenever it is.
    s = JSON.parse(JSON.stringify(s)) as Skirmish;
    const { state, events } = act(s, a, rng);
    for (const e of events) {
      if (e.type === "down" && s.fighters[e.id]?.side === "you" && e.id === "friend") {
        expect(e.beyond, "one roll").toBeFalsy();
        if (e.bleeds) counts.set(e.id, e.bleeds);
      }
      if (e.type === "raise" || e.type === "staunch") counts.delete(e.targetId);
      if (e.type === "bleed") {
        expect(e.left).toBe(counts.get(e.id)! - 1);
        counts.set(e.id, e.left);
      }
      if (e.type === "lost") {
        if (!e.left) expect(counts.get(e.id)).toBe(1);
        else expect(a.kind).toBe("leave");
        counts.delete(e.id);
        lost++;
      }
    }
    const was = at(s);
    const now = at(state);
    if (now.beyond && !was.beyond) expect(events.some((e) => e.type === "lost")).toBe(true);
    if (now.bleeding) expect(now.down && !now.beyond).toBe(true);
    s = state;
  }
  return lost;
}

describe("somebody of the player's going down", () => {
  // `FIGHTS=1500` for a long look, and `FROM` to split it between a few of these at once.
  const FIGHTS = Number(process.env["FIGHTS"] ?? 50);
  const FROM = Number(process.env["FROM"] ?? 0);
  it("is never the end of them there and then", { timeout: 600_000 }, () => {
    let lost = 0;
    for (let n = FROM; n < FROM + FIGHTS; n++) {
      lost += watch(fight(n), n * 13 + 1, false);
      lost += watch(fight(n), n * 13 + 2, true);
    }
    expect(lost).toBeGreaterThan(0);
  });
  it("gives the player three turns to get there, and then it is over", () => {
    let s = quiet(floored(false));
    const seen: SkirmishEvent[] = [];
    for (let n = 0; n < 3; n++) {
      expect(at(s).beyond).toBe(false);
      const done = act(quiet(s), { kind: "end" }, dice());
      seen.push(...done.events);
      s = done.state;
    }
    expect(seen.filter((e) => e.type === "bleed").map((e) => e.left)).toEqual([2, 1]);
    expect(seen.filter((e) => e.type === "lost")).toEqual([{ type: "lost", id: "friend" }]);
    expect(at(s)).toMatchObject({ down: true, beyond: true });
    expect(at(s).bleeding).toBeUndefined();
  });
  it("takes the player's whole turn to get them up, and less from a medic", () => {
    const s = floored(true);
    const help = { kind: "help", targetId: "friend" } as const;
    expect(helpCost(s, at(s))).toBe(2);
    expect(refusal({ ...s, actions: 1 }, help)).toBe("That takes your whole turn.");
    expect(helpCost({ ...s, who: "medtech" }, at(s))).toBe(1);
    const { state } = act(s, help, dice());
    expect(state.actions).toBe(0);
    expect(at(state)).toMatchObject({ down: false, raised: true });
    expect(at(state).bleeding).toBeUndefined();
  });
  it("stops the bleeding the second time, and they stay down and live", () => {
    const s = floored(true, { raised: true, bleeding: 2 });
    const { state, events } = act(s, { kind: "help", targetId: "friend" }, dice());
    expect(events).toContainEqual({ type: "staunch", id: "you", targetId: "friend" });
    expect(at(state)).toMatchObject({ down: true, beyond: false });
    let later = state;
    for (let n = 0; n < 4; n++) later = act(quiet(later), { kind: "end" }, dice()).state;
    expect(at(later).beyond).toBe(false);
    expect(bleeding(later)).toEqual([]);
  });
});

describe("the two of them", () => {
  /** A fight with one of each, somewhere the two of them can do it straight away. */
  function ready(as: FriendRole): { s: Skirmish; a: SkirmishAction } {
    for (let n = 0; n < 200; n++)
      for (const told of [false, true]) {
        const s = fight(n, { as, told, pair: true });
        const a = [undefined, ...s.order]
          .map((targetId) => ({ kind: "pair" as const, ...(targetId && { targetId }) }))
          .find((x) => !refusal(s, x));
        if (a) return { s, a };
      }
    throw new Error(`nowhere for ${as}`);
  }
  for (const as of ROLES)
    it(`has something to do with a ${as}, once`, () => {
      const { s, a } = ready(as);
      const { state, events } = act(s, a, dice());
      expect(events.find((e) => e.type === "pair")).toMatchObject({ withId: "friend", as });
      expect(state.pair?.used).toBe(true);
      if (as === "wirehead")
        expect(events.some((e) => e.type === "trouble" || e.type === "stagger")).toBe(true);
      expect(pairRefusal({ ...state, actions: 2 })).toBe("You two have done that already.");
      // Whoever does as they please has had their turn.
      if (!s.mate) {
        const rest = act(state, { kind: "end" }, dice()).events;
        const theirs = rest.slice(
          0,
          rest.findIndex((e) => e.type === "turn"),
        );
        expect(
          theirs.some((e) => (e.type === "shot" || e.type === "move") && e.id === "friend"),
        ).toBe(false);
      }
    });
  it("is nothing anybody else could do", () => {
    const s = fight(4, { pair: false });
    expect(pairWith(s)).toBeNull();
    expect(pairRefusal(s)).not.toBeNull();
    const down = change(fight(5, { pair: true }), "friend", { down: true });
    expect(pairRefusal(down)).toBe("They are down.");
  });
});

describe("what they say", () => {
  it("changes nothing, and is never said twice", () => {
    for (let n = 0; n < 24; n++) {
      const voices = [{ id: "friend", as: ROLES[n % 4]!, knows: ["word", "evening"] }];
      const plain = fight(n);
      let [a, b] = [plain, fight(n, { voices })];
      const [r1, r2] = [seededRng(n), seededRng(n)];
      const said: string[] = [];
      for (let i = 0; i < 40 && !a.outcome; i++) {
        const does = sensible(a);
        const one = act(a, does, r1);
        const two = act(b, does, r2);
        expect(two.events.filter((e) => e.type !== "word")).toEqual(one.events);
        const words = two.events.flatMap((e) => (e.type === "word" ? [e.line] : []));
        expect(words.length).toBeLessThanOrEqual(1);
        said.push(...words);
        [a, b] = [one.state, two.state];
      }
      expect(new Set(said).size).toBe(said.length);
      expect(said.join()).not.toMatch(/[{}]/);
    }
  });
});
