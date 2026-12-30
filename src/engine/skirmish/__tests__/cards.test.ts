/** What a card does in a fight: each one with it and without it, by the rules everything else
 * goes by. */
import { describe, expect, it } from "vitest";
import { act, beside, costOfThrow, lend, reachOf, refusal, spent, youIn, type Skirmish } from "..";
import type { CardId } from "../../climb";
import { seededRng } from "../../dice";
import { fightAt } from "./anywhere";
import { anything } from "./fixtures";
import { playedOut } from "./sensible";

const PLACES = ["g6", "a13", "d1", "g2", "x1"];
const fight = (n: number, cards?: CardId[], more: object = {}, sheet: object = {}): Skirmish =>
  fightAt(PLACES[n % PLACES.length]!, ["pistol", "smg", "enforcer"], seededRng(n + 1), {
    ...(cards && { cards }),
    ...more,
    sheet: { role: "fixer", rank: 5, grenades: { frag: 2, smoke: 1 }, ...sheet },
  });
const told = (events: { type: string }[]) => events.filter((e) => e.type === "card");
/** Everybody on their last legs and next to the player, who cannot miss. */
function lined(cards?: CardId[]): Skirmish {
  const s = structuredClone(fight(0, cards));
  const you = youIn(s);
  Object.assign(you, { gun: -1, hand: 30 });
  for (const f of Object.values(s.fighters))
    if (f.side === "them") Object.assign(f, { hp: 1, armor: 0 });
  const foes = s.order.filter((id) => s.fighters[id]!.side === "them");
  const free = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ].map(([c, r]) => ({ col: you.tile.col + c!, row: you.tile.row + r! }));
  foes.forEach((id, i) => (s.fighters[id]!.tile = free[i]!));
  return s;
}

describe("Within reach", () => {
  it("has the stash one walk away instead of two, and not in their hands already", () => {
    let further = 0;
    for (let n = 0; n < PLACES.length; n++) {
      const [far, near] = [fight(n), fight(n, ["within_reach"])];
      const one = (s: Skirmish) =>
        [...reachOf(s, youIn(s), 1).values()].some((r) => beside(r.tile, s.stash!));
      expect(one(near)).toBe(true);
      if (!one(far)) further++;
    }
    expect(further).toBeGreaterThan(2);
  });
});

describe("Still looking", () => {
  it("is one more shot than the actions kept for it, and never more than are loaded", () => {
    const watch = (s: Skirmish) => youIn(act(s, { kind: "watch" }, seededRng(1)).state).watching;
    expect(watch(fight(1))).toBe(2);
    expect(watch(fight(1, ["still_looking"]))).toBe(3);
    const short = structuredClone(fight(1, ["still_looking"]));
    youIn(short).loaded[youIn(short).gun] = 1;
    const { state, events } = act(short, { kind: "watch" }, seededRng(1));
    expect(youIn(state).watching).toBe(1);
    expect(told(events)).toEqual([]);
  });
});

describe("Next", () => {
  const through = (s: Skirmish) => {
    const left: number[] = [];
    for (const id of s.order.filter((id) => s.fighters[id]!.side === "them")) {
      if (s.outcome || refusal(s, { kind: "strike", targetId: id })) break;
      s = act(s, { kind: "strike", targetId: id }, () => 0.75).state;
      left.push(s.actions);
    }
    return left;
  };
  it("gives the action back for every one of them, and not only the first", () => {
    const [plain, card] = [through(lined()), through(lined(["next"]))];
    expect(plain.slice(0, 2)).toEqual([2, 1]);
    expect(card.slice(0, 2)).toEqual([2, 2]);
  });
  it("is nothing to do with shooting them", () => {
    const s = lined(["next"]);
    Object.assign(youIn(s), { gun: 0, aims: [30, 30] });
    s.rushed = true;
    const target = s.order.find((id) => s.fighters[id]!.side === "them")!;
    const { state, events } = act(s, { kind: "shoot", targetId: target }, () => 0.75);
    expect(state.fighters[target]!.down).toBe(true);
    expect(state.actions).toBe(s.actions - 1);
    expect(told(events)).toEqual([]);
  });
});

describe("Easy throw", () => {
  it("is the first of a fight, whichever kind it is, and only that one", () => {
    const s = fight(2, ["easy_throw"]);
    expect(costOfThrow(s, "frag")).toBe(0);
    expect(costOfThrow(fight(2), "frag")).toBe(1);
    const at = { ...youIn(s).tile };
    const spot = [1, 2, 3, 4]
      .flatMap((d) => [
        { col: at.col + d, row: at.row },
        { col: at.col, row: at.row + d },
        { col: at.col - d, row: at.row },
        { col: at.col, row: at.row - d },
      ])
      .find((to) => !refusal(s, { kind: "throw", at: to, what: "smoke" }))!;
    const { state, events } = act(s, { kind: "throw", at: spot, what: "smoke" }, seededRng(3));
    expect(state.actions).toBe(s.actions);
    expect(told(events)).toHaveLength(1);
    expect(costOfThrow(state, "frag")).toBe(1);
  });
});

describe("Heads up", () => {
  const mine = { friend: "smg", told: true, as: "trigger" };
  it("is the first shot at whoever is with them, once, and only ever at them", () => {
    let missed = 0;
    for (let n = 0; n < 25; n++) {
      const start = fight(n, ["heads_up"], mine);
      const { events } = playedOut(start, seededRng(n), {});
      const at = events.filter(
        (e) => e.type === "shot" && e.targetId === start.mate!.id && e.id !== "you",
      );
      expect(told(events)).toHaveLength(at.length ? 1 : 0);
      const [first] = at;
      if (first?.type !== "shot") continue;
      expect(first.impacts.every((i) => !i.damage)).toBe(true);
      missed++;
    }
    expect(missed).toBeGreaterThan(4);
  });
  it("is still theirs while the other one is being told what to do", () => {
    const lent = lend(fight(3, ["heads_up"], mine));
    expect(lent.cards).toBeUndefined();
    expect(lent.lent!.own.cards).toEqual(["heads_up"]);
  });
});

describe("Slip away", () => {
  it("costs nothing, even with no actions left, and is otherwise the same hiding", () => {
    /** Somewhere nobody is looking. */
    const unseen = (cards?: CardId[]) => {
      const s = structuredClone(fight(0, cards));
      for (const f of Object.values(s.fighters)) if (f.side === "them") f.dazed = "blind";
      return s;
    };
    const [plain, card] = [unseen(), unseen(["slip_away"])];
    const hide = { kind: "hide" } as const;
    expect(act(plain, hide, seededRng(1)).state.actions).toBe(plain.actions - 1);
    card.actions = 0;
    plain.actions = 0;
    expect(refusal(plain, hide)).toBeTruthy();
    // Nor does the turn end by itself while they could still do it.
    expect([spent(plain), spent(card)]).toEqual([true, false]);
    const { state, events } = act(card, hide, seededRng(1));
    expect(state).toMatchObject({ actions: 0, hidden: { at: youIn(card).tile } });
    expect(told(events)).toHaveLength(1);
    expect(spent(state)).toBe(true);
  });
});

it("breaks nothing, whatever else is done around them", () => {
  const all: CardId[] = [
    "within_reach",
    "still_looking",
    "next",
    "easy_throw",
    "heads_up",
    "slip_away",
  ];
  for (let n = 0; n < 40; n++) {
    const rng = seededRng(n + 70);
    let s = fight(n, all, n % 2 ? { friend: "smg", told: true, as: "trigger" } : {});
    for (let i = 0; i < 60 && !s.outcome; i++) s = act(s, anything(s, rng), rng).state;
    expect(s.cards).toEqual(all);
  }
});
