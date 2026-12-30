/** What a card does in a fight: each one with it and without it, by the rules everything else
 * goes by. */
import { describe, expect, it } from "vitest";
import {
  act,
  beside,
  caughtBy,
  costOfThrow,
  getsOut,
  inItsWay,
  lend,
  listens,
  lured,
  metresOf,
  planFor,
  reachOf,
  refusal,
  shaken,
  shotOdds,
  spent,
  turretSpots,
  youIn,
  type Skirmish,
} from "..";
import { CARD_DOES, type CardId } from "../../climb";
import { seededRng } from "../../dice";
import { tilesFor } from "../../grid";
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

/** Somebody of that Role in the same place, with the same people. */
const asA = (role: string, n: number, cards?: CardId[], more: object = {}) =>
  structuredClone(fight(n, cards, more, { role }));
const foesOf = (s: Skirmish) => s.order.filter((id) => s.fighters[id]!.side === "them");
const SURE = () => 0.75;

describe("One after another", () => {
  it("is the same button by hand, with a blow at everybody within reach", () => {
    const by = (cards?: CardId[]) => {
      const s = lined(cards);
      s.who = "solo";
      s.special = 1;
      return s;
    };
    expect(refusal(by(), { kind: "role" })).toBe("Get a gun out first.");
    const s = by(["one_after_another"]);
    const { state, events } = act(s, { kind: "role" }, SURE);
    expect(events.filter((e) => e.type === "strike")).toHaveLength(foesOf(s).length);
    expect(state.outcome).toBe("won");
    expect(told(events)).toHaveLength(1);
  });
  it("still shoots, for somebody with a gun out", () => {
    const s = asA("solo", 0, ["one_after_another"]);
    const seen = act(s, { kind: "role" }, SURE).events;
    expect(seen.some((e) => e.type === "volley")).toBe(true);
  });
});

describe("It spreads", () => {
  it("is whoever is close by as well, the first time and no other", () => {
    let both = 0;
    for (let n = 0; n < PLACES.length; n++) {
      const [plain, s] = [asA("netrunner", n), asA("netrunner", n, ["it_spreads"])];
      const [one, two] = foesOf(s);
      for (const it of [plain, s])
        Object.assign(it.fighters[two!]!, { tile: { ...it.fighters[one!]!.tile } });
      const jam = { kind: "role", how: "jam", targetId: one! } as const;
      if (refusal(s, jam)) continue;
      const jammed = (x: Skirmish) =>
        foesOf(x).filter((id) => x.fighters[id]!.trouble === "jammed").length;
      const after = act(s, jam, SURE);
      expect(jammed(act(plain, jam, SURE).state)).toBe(1);
      expect(jammed(after.state)).toBe(2);
      expect(told(after.events)).toHaveLength(1);
      const third = { kind: "role", how: "blind", targetId: one! } as const;
      if (!refusal(after.state, third))
        expect(told(act(after.state, third, SURE).events)).toEqual([]);
      both++;
    }
    expect(both).toBeGreaterThan(1);
  });
});

describe("Loud, ugly thing", () => {
  it("has whoever is nearest to it going for it, on the turn it goes down and no longer", () => {
    for (let n = 0; n < PLACES.length; n++) {
      const s = asA("tech", n, ["ugly_thing"]);
      // Beside them, which is where somebody who wants it noticed would put it.
      const at = turretSpots(s)[0]!;
      const { state } = act(s, { kind: "role", at }, SURE);
      const sure = foesOf(state).filter((id) => lured(state, state.fighters[id]!));
      expect(sure.length).toBeLessThanOrEqual(1);
      for (const id of sure) expect(planFor(state, state.fighters[id]!).targetId).toBe("turret");
      const later = { ...state, round: state.round + 1 };
      expect(foesOf(later).some((id) => lured(later, later.fighters[id]!))).toBe(false);
    }
  });
});

describe("From over here", () => {
  it("is part of a dose at somebody across the room, and all of one beside them", () => {
    const s = asA("medtech", 0, ["from_over_here"]);
    const [id] = foesOf(s);
    const you = youIn(s);
    const dose = { kind: "role", how: "dose", targetId: id! } as const;
    const hurt = (cols: number, cards: readonly CardId[] = ["from_over_here"]) => {
      const x = structuredClone({ ...s, cards });
      Object.assign(x.fighters[id!]!, {
        ...{ hp: 60, hpMax: 60 },
        tile: { col: you.tile.col + cols, row: you.tile.row },
      });
      const why = refusal(x, dose);
      return why ?? 60 - act(x, dose, SURE).state.fighters[id!]!.hp;
    };
    const near = [-3, 3].find((c) => typeof hurt(c) === "number")!;
    expect(hurt(near)).toBe(15);
    expect(hurt(near, [])).toBe("You have to be beside them.");
    expect(hurt(Math.sign(near))).toBe(34);
    expect(hurt(Math.sign(near) * 5)).toBe("Too far for that.");
  });
});

describe("Heads down", () => {
  it("pins the nearest of the others when one of them is shot down, and nobody by hand", () => {
    let pinned = 0;
    for (let n = 0; n < PLACES.length; n++) {
      const s = structuredClone(fight(n, ["heads_down"]));
      Object.assign(youIn(s), { aims: [40, 40] });
      for (const id of foesOf(s)) Object.assign(s.fighters[id]!, { hp: 1, armor: 0 });
      const targetId = foesOf(s).find((id) => !refusal(s, { kind: "shoot", targetId: id }));
      if (!targetId) continue;
      const { state, events } = act(s, { kind: "shoot", targetId }, SURE);
      const held = foesOf(state).filter((id) => state.fighters[id]!.pinnedBy === "you");
      expect(held.length).toBe(told(events).length);
      expect(held.length).toBeLessThanOrEqual(1);
      pinned += held.length;
    }
    expect(pinned).toBeGreaterThan(0);
    const { events } = act(
      lined(["heads_down"]),
      { kind: "strike", targetId: foesOf(lined())[0]! },
      SURE,
    );
    expect(told(events)).toEqual([]);
  });
});

describe("In the way", () => {
  it("is one of theirs beside the player who gets what missed, and never whoever fired it", () => {
    let hit = 0;
    for (let n = 0; n < 30; n++) {
      const start = fight(
        n,
        ["in_the_way"],
        {},
        { blades: [{ itemId: "heavy_melee", total: 13 }] },
      );
      const { events } = playedOut(start, seededRng(n), { plays: "close" });
      for (const e of events) {
        if (e.type !== "shot" || !e.stray) continue;
        hit++;
        expect(e.targetId).toBe("you");
        expect(e.impacts.some((i) => i.grade === "miss")).toBe(true);
        expect(e.through!.at(-1)!.id).not.toBe(e.id);
      }
    }
    expect(hit).toBeGreaterThan(2);
  });
});

describe("Stand clear", () => {
  it("lets them throw one at their own feet, and does nothing for what somebody else throws", () => {
    const s = lined(["stand_clear"]);
    const plain = lined();
    const at = youIn(s).tile;
    const drop = { kind: "throw", at, what: "frag" } as const;
    expect(caughtBy(plain, at, "frag")).toContain("you");
    expect(caughtBy(s, at, "frag")).not.toContain("you");
    const { state, events } = act(s, drop, SURE);
    expect(youIn(state).hp).toBe(youIn(s).hp);
    expect(told(events)).toHaveLength(1);
    expect(state.outcome).toBe("won");
  });
});

describe("Your turn", () => {
  it("is one shot from whoever is with them, once a turn", () => {
    const mine = { friend: "smg", told: true, as: "trigger" };
    let shots = 0;
    for (let n = 0; n < 20; n++) {
      const { events } = playedOut(fight(n, ["your_turn"], mine), seededRng(n), {});
      let said = 0;
      events.forEach((e, i) => {
        if (e.type === "turn") said = 0;
        if (e.type !== "card") return;
        expect(++said).toBe(1);
        const next = events[i + 1];
        expect(next).toMatchObject({ type: "shot", id: e.id, reaction: true });
        shots++;
      });
    }
    expect(shots).toBeGreaterThan(5);
  });
});

describe("Hear me out", () => {
  it("is anybody badly hurt, with the rest of them still up", () => {
    const [plain, card] = [structuredClone(fight(0)), structuredClone(fight(0, ["hear_me_out"]))];
    const id = foesOf(card)[0]!;
    expect(listens(card, card.fighters[id]!)).toBe(false);
    for (const s of [plain, card]) s.fighters[id]!.hp = 3;
    expect(listens(plain, plain.fighters[id]!)).toBe(false);
    expect(listens(card, card.fighters[id]!)).toBe(true);
  });
});

describe("Who was that", () => {
  it("is still hidden after the first shot, and not after the second", () => {
    for (const cards of [undefined, ["who_was_that"] as CardId[]]) {
      const s = structuredClone(fight(0, cards));
      const targetId = foesOf(s).find((id) => !refusal(s, { kind: "shoot", targetId: id }))!;
      for (const id of foesOf(s)) Object.assign(s.fighters[id]!, { dazed: "blind", hp: 90 });
      s.hidden = { at: { ...youIn(s).tile } };
      const one = act(s, { kind: "shoot", targetId }, SURE);
      expect(!!one.state.hidden).toBe(!!cards);
      expect(told(one.events)).toHaveLength(cards ? 1 : 0);
      if (!cards) continue;
      expect(act(one.state, { kind: "shoot", targetId }, SURE).state.hidden).toBeFalsy();
    }
  });
});

describe("And a vest", () => {
  it("is the first time the stash is fired and no other, and goes before anything else", () => {
    let wore = 0;
    for (let n = 0; n < 20; n++) {
      const { state, events } = playedOut(asA("fixer", n, ["and_a_vest"]), seededRng(n), {
        role: true,
      });
      const fired = events.filter((e) => e.type === "blast" && e.by === "launcher").length;
      expect(told(events)).toHaveLength(Math.min(1, fired));
      if (!fired) continue;
      expect(state.vest).toBeLessThanOrEqual(CARD_DOES.and_a_vest.takes);
      if (state.vest! < CARD_DOES.and_a_vest.takes) wore++;
    }
    expect(wore).toBeGreaterThan(0);
  });
});

describe("Never empty", () => {
  it("loads the gun again when somebody goes down, and not when nobody does", () => {
    const left = (hp: number, cards?: CardId[]) => {
      const s = asA("solo", 0, cards);
      Object.assign(youIn(s), { aims: [40, 40] });
      // One of them stays up whatever happens, so that there is a next turn to be loaded for.
      foesOf(s).forEach((id, i) =>
        Object.assign(s.fighters[id]!, { hp: i ? hp : 200, hpMax: 200, armor: 0 }),
      );
      const { state } = act(s, { kind: "role" }, SURE);
      return youIn(state).loaded[0]! - youIn(s).loaded[0]!;
    };
    expect(left(1)).toBeLessThan(0);
    expect(left(1, ["never_empty"])).toBe(0);
    expect(left(200, ["never_empty"])).toBeLessThan(0);
  });
});

describe("In their hands", () => {
  it("hurts the first one whose gun is jammed, and nobody after that", () => {
    const s = asA("netrunner", 0, ["in_their_hands"]);
    s.special = 4;
    s.actions = 4;
    const jam = (x: Skirmish) => {
      const targetId = foesOf(x).find(
        (id) => !refusal(x, { kind: "role", how: "jam", targetId: id }),
      )!;
      return act(x, { kind: "role", how: "jam", targetId }, SURE);
    };
    const first = jam(s);
    const [burst] = first.events.filter((e) => e.type === "burst");
    expect(burst).toMatchObject({ type: "burst" });
    expect(told(first.events)).toHaveLength(1);
    expect(jam(first.state).events.some((e) => e.type === "burst")).toBe(false);
  });
});

describe("Second opinion", () => {
  it("is the turret at whoever was missed, once a turn, and never at whoever was hit", () => {
    let had = 0;
    for (let n = 0; n < 40; n++) {
      const start = asA("tech", n, ["second_opinion"]);
      const { events } = playedOut(start, seededRng(n), { role: true });
      let turn = 0;
      events.forEach((e, i) => {
        if (e.type === "turn") turn = 0;
        if (e.type !== "card") return;
        had++;
        expect(++turn).toBe(1);
        const before = events
          .slice(0, i)
          .filter((x) => x.type === "shot")
          .at(-1)!;
        const after = events[i + 1]!;
        expect(before).toMatchObject({ id: "you", targetId: e.id });
        expect(after).toMatchObject({ type: "shot", targetId: e.id });
        if (before.type === "shot") expect(before.impacts.every((x) => !x.damage)).toBe(true);
      });
    }
    expect(had).toBeGreaterThan(5);
  });
});

describe("No hands", () => {
  it("is patching up for nothing, and a dose for what a dose costs", () => {
    const s = asA("medtech", 0, ["no_hands"]);
    youIn(s).hp = 5;
    const patch = { kind: "role", how: "patch" } as const;
    expect(act(s, patch, SURE).state.actions).toBe(s.actions);
    expect(act({ ...s, cards: [] }, patch, SURE).state.actions).toBe(s.actions - 1);
    expect(refusal({ ...s, actions: 0 }, patch)).toBeNull();
    expect(refusal({ ...s, actions: 0, cards: [] }, patch)).toBeTruthy();
  });
});

describe("Always a fan", () => {
  it("is one of them, badly hurt, on their way out, and never whoever can't be bought", () => {
    let fans = 0;
    for (let n = 0; n < PLACES.length; n++)
      for (const loyal of [0, 3]) {
        const s = asA("rockerboy", n, ["always_a_fan"], { loyal });
        for (const id of foesOf(s))
          Object.assign(s.fighters[id]!, { hp: 45, hpMax: 100, armor: 0 });
        if (refusal(s, { kind: "role" })) continue;
        const { state, events } = act(s, { kind: "role" }, SURE);
        const gone = foesOf(state).filter((id) => state.fighters[id]!.broken).length;
        expect(gone).toBe(told(events).length);
        expect(gone).toBeLessThanOrEqual(loyal ? 0 : 1);
        fans += gone;
      }
    expect(fans).toBeGreaterThan(0);
  });
});

describe("Not on camera", () => {
  it("is the first shot at them once they go live, and only the first", () => {
    let missed = 0;
    for (let n = 0; n < 25; n++) {
      const start = asA("media", n, ["not_on_camera"]);
      const { events } = playedOut(start, seededRng(n), { role: true });
      const at = events.findIndex((e) => e.type === "card");
      if (at < 0) continue;
      const shot = events.slice(at).find((e) => e.type === "shot")!;
      expect(shot).toMatchObject({ targetId: "you" });
      if (shot.type === "shot") expect(shot.impacts.every((i) => !i.damage)).toBe(true);
      expect(told(events)).toHaveLength(1);
      missed++;
    }
    expect(missed).toBeGreaterThan(10);
  });
});

describe("They talk", () => {
  it("is one shot that can't miss, after somebody is bought out", () => {
    const s = asA("exec", 0, ["they_talk"]);
    const targetId = foesOf(s).find((id) => !refusal(s, { kind: "role", targetId: id }))!;
    const { state } = act(s, { kind: "role", targetId }, SURE);
    const ready = { ...state, actions: 2 };
    const odds = (x: Skirmish, id: string) => shotOdds(x, youIn(x), x.fighters[id]!);
    const next = foesOf(ready).find((id) => id !== targetId && odds(ready, id))!;
    expect(odds(ready, next)!.tenths).toBeGreaterThanOrEqual(10);
    const after = act(ready, { kind: "shoot", targetId: next }, SURE).state;
    expect(after.tip).toBeUndefined();
  });
});

describe("High beams", () => {
  it("is nobody near where the car stops seeing straight, and whoever is far off as before", () => {
    let lit = 0;
    for (let n = 0; n < PLACES.length; n++) {
      const s = asA("nomad", n, ["high_beams"]);
      for (const id of foesOf(s)) Object.assign(s.fighters[id]!, { hp: 200, hpMax: 200 });
      const at = tilesFor(s.arena).find((t) => !refusal(s, { kind: "role", at: t }));
      if (!at) continue;
      const { state } = act(s, { kind: "role", at }, SURE);
      for (const id of foesOf(state)) {
        const f = state.fighters[id]!;
        const near = metresOf(f.tile, at) <= CARD_DOES.high_beams.metres;
        expect(f.dazed === "blind", id).toBe(near);
        if (near) lit++;
      }
    }
    expect(lit).toBeGreaterThan(0);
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
    "heads_down",
    "in_the_way",
    "stand_clear",
    "your_turn",
    "hear_me_out",
    "who_was_that",
    "one_after_another",
    "it_spreads",
    "ugly_thing",
    "from_over_here",
  ];
  const ROLES = ["fixer", "solo", "netrunner", "tech", "medtech"];
  for (let n = 0; n < 40; n++) {
    const rng = seededRng(n + 70);
    const mate = n % 2 ? { friend: "smg", told: true, as: "trigger" } : {};
    let s = fight(n, all, mate, { role: ROLES[n % ROLES.length] });
    for (let i = 0; i < 60 && !s.outcome; i++) s = act(s, anything(s, rng), rng).state;
    expect(s.cards).toEqual(all);
  }
});

/** Somebody of that Role, with their move ready, and one of them on every square given. */
const as = (role: string, n: number, cards?: CardId[], more: object = {}) =>
  structuredClone(fight(n, cards, {}, { role, grenades: {}, ...more }));
const them = (s: Skirmish) => s.order.map((id) => s.fighters[id]!).filter((f) => f.side === "them");

describe("Front row", () => {
  it("is whoever is close to the noise losing their turn, and nobody further off", () => {
    for (const has of [false, true]) {
      const s = as("rockerboy", 0, has ? ["front_row"] : []);
      const [near, far] = them(s);
      for (const f of them(s)) Object.assign(f, { hp: 60, hpMax: 60 });
      const at = youIn(s).tile;
      near!.tile = { col: at.col + 1, row: at.row };
      far!.tile = { col: at.col + 5, row: at.row };
      const { state, events } = act(s, { kind: "role" }, seededRng(3));
      expect(state.fighters[near!.id]!.staggered).toBe(has);
      expect(state.fighters[far!.id]!.staggered).toBe(false);
      expect(told(events)).toHaveLength(has ? 1 : 0);
    }
  });
});

describe("On camera", () => {
  it("is anybody badly hurt running, police too, and only while it is on", () => {
    for (const [cards, lit, runs] of [
      [[], 2, false],
      [["on_camera"], 0, false],
      [["on_camera"], 2, true],
    ] as [CardId[], number, boolean][]) {
      const s = as("media", 3, cards);
      s.lit = lit;
      const foe = them(s)[2]!;
      expect(shaken(s, foe)).toBe(false);
      foe.hp = Math.floor(foe.hpMax * 0.4);
      expect(shaken(s, foe)).toBe(runs);
      expect(planFor(s, foe).kind === "flee").toBe(runs);
    }
  });
});

describe("Round the back", () => {
  it("is officers right behind them, and otherwise by the street door", () => {
    let street = 0;
    for (let n = 0; n < PLACES.length; n++) {
      const off = (cards: CardId[]) => {
        const { state } = act(as("lawman", n, cards), { kind: "role" }, seededRng(2));
        const you = youIn(state).tile;
        const last = Math.max(...them(state).map((f) => metresOf(f.tile, you)));
        const cops = state.order.flatMap((id) => {
          const f = state.fighters[id]!;
          return f.role === "officer" ? [f.tile] : [];
        });
        expect(cops).toHaveLength(2);
        return cops.map((t) => ({
          past: metresOf(t, you) > last,
          near: Math.min(...them(state).map((f) => metresOf(f.tile, t))),
        }));
      };
      for (const { past, near } of off(["round_the_back"])) {
        expect(past).toBe(true);
        expect(near).toBeLessThan(6);
      }
      if (off([]).every((o) => o.near > 6)) street++;
    }
    expect(street).toBeGreaterThan(2);
  });
});

describe("Notice period", () => {
  it("is one shot at one of the others from whoever is paid, who then goes", () => {
    for (const has of [false, true]) {
      const s = as("exec", 0, has ? ["notice_period"] : []);
      const at = youIn(s).tile;
      const [paid, other] = them(s);
      paid!.tile = { col: at.col + 1, row: at.row };
      other!.tile = { col: at.col + 1, row: at.row + 1 };
      const action = { kind: "role", targetId: paid!.id } as const;
      expect(refusal(s, action)).toBeNull();
      const { state, events } = act(s, action, seededRng(5));
      expect(state.fighters[paid!.id]).toMatchObject({ down: true, gone: true });
      const shots = events.flatMap((e) => (e.type === "shot" ? [e] : []));
      expect(shots.map((e) => e.id)).toEqual(has ? [paid!.id] : []);
      expect(events.some((e) => e.type === "paid" && !!e.earned === has)).toBe(true);
    }
  });
});

describe("Get in", () => {
  it("is the car stopping for whoever is in its way, and no use to anybody without it", () => {
    let rode = 0;
    for (let n = 0; n < PLACES.length; n++) {
      const [plain, rides] = [as("nomad", n), as("nomad", n, ["get_in"])];
      for (const at of tilesFor(plain.arena).filter((t) => inItsWay(plain, t))) {
        const action = { kind: "role", at } as const;
        expect(refusal(plain, action)).toBeTruthy();
        const out = getsOut(rides, at);
        if (!out || refusal(rides, action)) continue;
        rode++;
        const { state, events } = act(rides, action, seededRng(1));
        const you = youIn(state);
        expect(you.hp).toBe(youIn(rides).hp);
        expect(you.tile).toEqual(out);
        expect(beside(out, at) || beside(out, { col: at.col + 1, row: at.row })).toBe(true);
        expect(
          state.order.filter((id) => {
            const f = state.fighters[id]!;
            return !f.down && f.tile.col === out.col && f.tile.row === out.row;
          }),
        ).toEqual(["you"]);
        expect(told(events)).toHaveLength(1);
      }
    }
    expect(rode).toBeGreaterThan(10);
  });
});
