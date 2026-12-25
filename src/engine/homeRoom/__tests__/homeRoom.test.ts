import { describe, expect, it } from "vitest";
import {
  buy,
  doingOf,
  earn,
  FLOOR_SURFACES,
  fitOf,
  flip,
  goodOf,
  GOODS,
  HOME_GOODS_ARE_HOUSE_RULE,
  HOME_RANKS,
  itemBox,
  move,
  moveIn,
  overlap,
  paint,
  paintPrice,
  planOf,
  readHome,
  recolor,
  sell,
  squareUp,
  standingOf,
  sweep,
  turnHere,
  wayTo,
  worthOf,
  type HomeRoom,
  type Outcome,
  type Turn,
} from "..";

const rich = (): HomeRoom => earn(moveIn(), 100_000);
const done = (o: Outcome) => {
  if (!o.ok) throw new Error(o.reason);
  return o.home;
};
const put = (home: HomeRoom, good: string, x: number, y: number, turn: Turn = 0) => {
  const o = buy(home, squareUp(home, { good, x, y, turn }));
  if (!o.ok) throw new Error(`${good}: ${o.reason}`);
  return { home: o.home, id: o.id! };
};
const why = (o: { ok: boolean; reason?: string }) => (o.ok ? "ok" : o.reason);
/** Nothing in it, but its walls. */
const empty = (): HomeRoom => ({ ...rich(), items: [] });

describe("what can be bought", () => {
  it("is a house rule, on the book's price steps", () => {
    expect(HOME_GOODS_ARE_HOUSE_RULE).toBe(true);
    for (const g of GOODS) expect([10, 20, 50, 100, 500, 1000, 5000], g.id).toContain(g.price);
  });
  it("can be used by somebody, if it says it can", () => {
    expect(new Set(GOODS.map((g) => g.id)).size).toBe(GOODS.length);
    for (const g of GOODS) {
      if (g.uses?.includes("sit")) expect(g.sit?.length, g.id).toBeGreaterThan(0);
      if (g.uses?.includes("sleep")) expect(g.lie, g.id).toBeDefined();
      if (g.on === "wall") expect(g.z, g.id).toBeGreaterThan(0);
    }
  });
  it.each(GOODS.map((g) => [g.id]))("%s fits in the smallest home there is", (id) => {
    const good = goodOf(id)!;
    const home = empty();
    const at = good.on === "wall" ? { x: 1.5, y: 5 } : { x: 3.5, y: 4 };
    const { home: after, id: it } = put(home, id, at.x, at.y);
    expect(after.eurobucks).toBe(home.eurobucks - good.price);
    for (const use of good.uses ?? []) {
      const what = doingOf(after, { x: 6, y: 2 }, it, use);
      expect("reason" in what ? what.reason : use, id).toBe(use);
    }
  });
});

describe("moving in", () => {
  it("starts with next to nothing, and all of it fits", () => {
    const home = moveIn();
    expect(home.items.length).toBeLessThan(6);
    for (const it of home.items) expect(why(fitOf(home, it, it.id)), it.good).toBe("ok");
    expect(standingOf(home).rank).toBe(0);
    expect(home.mess.length).toBeGreaterThan(5);
  });
  it("can afford something straight away, and not much", () => {
    const home = moveIn();
    expect(home.eurobucks).toBeGreaterThanOrEqual(100);
    expect(home.eurobucks).toBeLessThan(1000);
  });
});

describe("where things go", () => {
  it("keeps the door clear and the walls whole", () => {
    const home = empty();
    const { door } = planOf(home.plan);
    expect(fitOf(home, { good: "crate", x: door.at + 0.5, y: 0.25, turn: 0 }).ok).toBe(false);
    expect(fitOf(home, { good: "sofa", x: 0.2, y: 2, turn: 0 }).ok).toBe(false);
  });
  it("does not stand one thing in another, whichever way round", () => {
    const { home } = put(empty(), "sofa", 3, 4.5);
    expect(why(fitOf(home, { good: "armchair", x: 3, y: 4, turn: 0 }))).toMatch(/two-seat sofa/);
    expect(fitOf(home, { good: "armchair", x: 5, y: 4.5, turn: 0 }).ok).toBe(true);
    // Turned, it is as deep as it was long.
    expect(fitOf(home, { good: "sofa", x: 4.5, y: 4.125, turn: 1 }).ok).toBe(true);
    expect(fitOf(home, { good: "sofa", x: 4.5, y: 4.125, turn: 0 }).ok).toBe(false);
  });
  it("puts a rug under what is there already", () => {
    const { home } = put(empty(), "table", 3, 3);
    expect(fitOf(home, { good: "rug_plain", x: 3, y: 3, turn: 0 }).ok).toBe(true);
  });
  it("stands little things on tables, and takes them along", () => {
    const table = put(empty(), "table", 3, 4);
    const lamp = put(table.home, "desklamp", 3.4, 4);
    const at = lamp.home.items.find((it) => it.id === lamp.id)!;
    expect(at.z).toBe(goodOf("table")!.holds);
    expect(at.under).toBe(table.id);
    expect(why(fitOf(lamp.home, { good: "radio", x: 3.3, y: 4, turn: 0 }))).toMatch(/desk lamp/);
    expect(why(fitOf(lamp.home, { good: "radio", x: 2.6, y: 4, turn: 0 }))).toMatch(/edge/);
    const moved = done(move(lamp.home, table.id, { x: 6, y: 3, turn: 1 }));
    const after = moved.items.find((it) => it.id === lamp.id)!;
    expect(overlap(itemBox(after), itemBox(moved.items.find((it) => it.id === table.id)!))).toBe(
      true,
    );
    expect(after.turn).toBe(1);
    expect(why(sell(moved, table.id))).toMatch(/Clear it first/);
  });
  it("hangs things on walls, off the door, the window and each other", () => {
    const home = empty();
    const window = planOf(home.plan).windows[0]!;
    const hung = (x: number) => fitOf(home, squareUp(home, { good: "print", x, y: 5, turn: 0 }));
    expect(why(hung(window.at + 1))).toMatch(/window/);
    expect(why(hung(2))).toBe("ok");
    const one = put(home, "print", 2, 5).home;
    expect(why(fitOf(one, squareUp(one, { good: "mirror", x: 2.25, y: 5, turn: 0 })))).toMatch(
      /framed print/,
    );
    // Above and below each other is fine.
    expect(fitOf(one, squareUp(one, { good: "clock", x: 2, y: 5, turn: 0, z: 2.2 })).ok).toBe(true);
    const door = planOf(home.plan).door;
    expect(
      why(fitOf(home, squareUp(home, { good: "print", x: door.at + 0.5, y: 0, turn: 2 }))),
    ).toMatch(/door/);
  });
  it("turns its back to whichever wall is close", () => {
    const home = empty();
    expect(turnHere(home, { x: 4, y: 4.6 }, 2)).toBe(0);
    expect(turnHere(home, { x: 0.4, y: 2.5 }, 2)).toBe(1);
    expect(turnHere(home, { x: 4, y: 0.4 }, 0)).toBe(2);
    expect(turnHere(home, { x: 8.6, y: 2.5 }, 0)).toBe(3);
    expect(turnHere(home, { x: 4.5, y: 2.5 }, 2)).toBe(2);
  });
});

describe("money", () => {
  it("never goes below nothing, and says what is missing", () => {
    const home = { ...moveIn(), eurobucks: 60 };
    expect(why(buy(home, { good: "sofa", x: 4, y: 3, turn: 0 }))).toBe(
      "That's 100eb. You have 60eb.",
    );
    expect(home.eurobucks).toBe(60);
  });
  it("gives half back, and nothing is ever made by buying and selling", () => {
    for (const g of GOODS) expect(worthOf(g)).toBeLessThanOrEqual(g.price / 2);
    const { home, id } = put(empty(), "sofa", 4, 3);
    expect(done(sell(home, id)).eurobucks).toBe(home.eurobucks + 50);
  });
  it("moves, turns and recolors for nothing", () => {
    const { home, id } = put(empty(), "sofa", 4, 3);
    expect(done(move(home, id, { x: 5, y: 3, turn: 2 })).eurobucks).toBe(home.eurobucks);
    const red = done(recolor(home, id, { color: 2 }));
    expect(red.eurobucks).toBe(home.eurobucks);
    expect(red.items[0]!.color).toBe(2);
    expect(done(recolor(home, id, { color: 99 })).items[0]!.color).toBe(0);
  });
  it("charges for paint by the metre, and only for what changes", () => {
    const home = rich();
    const finish = `tile/${FLOOR_SURFACES["tile"]!.colors[0]}`;
    const half = done(paint(home, { what: "floor", cells: [0, 1, 1, 2] }, finish));
    expect(home.eurobucks - half.eurobucks).toBe(30);
    expect(paintPrice(half, { what: "floor", cells: [0, 1, 2, 3] }, finish)).toEqual({
      cells: [3],
      price: 10,
    });
    expect(why(paint(half, { what: "floor", cells: [0] }, finish))).toMatch(/already/);
    expect(why(paint(home, { what: "wall", side: "back", cells: [0] }, "gold/#ffffff"))).toMatch(
      /Nobody/,
    );
    expect(
      done(paint(home, { what: "wall", side: "left", cells: [4, 5, 99] }, "brick/#8a4a36"))
        .eurobucks,
    ).toBe(home.eurobucks - 10);
  });
});

describe("getting about", () => {
  it("goes round the furniture and not through it", () => {
    // A row of shelves across the room, with a gap at one end.
    let home = empty();
    for (const y of [4.5, 3.5, 2.5]) home = put(home, "shelves", 4, y, 1).home;
    const way = wayTo(home, { x: 2, y: 4 }, { x: 6, y: 4 }, true)!;
    expect(way.length).toBeGreaterThan(2);
    const boxes = home.items.map(itemBox);
    for (let i = 1; i < way.length; i++)
      for (let t = 0; t <= 1; t += 0.05) {
        const p = {
          x: way[i - 1]!.x + (way[i]!.x - way[i - 1]!.x) * t,
          y: way[i - 1]!.y + (way[i]!.y - way[i - 1]!.y) * t,
        };
        for (const b of boxes)
          expect(p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.d).toBe(false);
      }
  });
  it("gets as near as it can, and says when it cannot", () => {
    let home = empty();
    for (const y of [4.5, 3.5, 2.5, 1.5, 0.5]) home = put(home, "shelves", 4, y, 1).home;
    expect(wayTo(home, { x: 2, y: 2 }, { x: 6, y: 2 }, true)).toBeNull();
    const near = wayTo(home, { x: 2, y: 2 }, { x: 6, y: 2 })!;
    expect(near.at(-1)!.x).toBeLessThan(4);
    const sofa = put(home, "sofa", 7, 4);
    const what = doingOf(sofa.home, { x: 2, y: 2 }, sofa.id, "sit");
    expect("reason" in what && what.reason).toMatch(/can't get to/);
  });
  it("gets out of a corner somebody has put a sofa in", () => {
    const { home } = put(empty(), "sofa", 3, 3);
    expect(wayTo(home, { x: 3, y: 3 }, { x: 6, y: 3 }, true)).not.toBeNull();
  });
  it("sits facing out, and watches what is on in front of it", () => {
    const sofa = put(empty(), "sofa", 3, 0.5, 2);
    const board = put(sofa.home, "sideboard", 3, 4.75);
    const tv = put(board.home, "tv", 3, 4.75);
    const sit = doingOf(tv.home, { x: 6, y: 2 }, sofa.id, "sit");
    if ("reason" in sit) throw new Error(sit.reason);
    expect(sit.face).toEqual({ x: 0, y: 1 });
    expect(sit.screen).toBe(tv.id);
    // And the screen is watched from the sofa.
    const watch = doingOf(flip(tv.home, tv.id), { x: 6, y: 2 }, tv.id, "watch");
    if ("reason" in watch) throw new Error(watch.reason);
    expect(watch.use).toBe("sit");
    expect(watch.item).toBe(sofa.id);
  });
});

describe("whose it is", () => {
  it("goes up as it is done up, and says what it still wants", () => {
    let home = rich();
    const seen = [standingOf(home).score];
    const note = () => seen.push(standingOf(home).score);
    for (const m of home.mess) home = done(sweep(home, m.id));
    note();
    home = put(home, "sofa", 4, 0.5, 2).home;
    note();
    expect(standingOf(home).missing.map((m) => m.want)).not.toContain("seat");
    home = put(home, "floorlamp", 5.5, 0.5).home;
    note();
    home = done(
      paint(home, { what: "wall", side: "back", cells: [...Array(9).keys()] }, "plaster/#c9b79a"),
    );
    note();
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThan(seen[i - 1]!);
  });
  it("never tops out on money alone", () => {
    // Six of the dearest thing there is.
    let home = empty();
    for (const x of [1, 3, 5]) for (const y of [2.5, 4]) home = put(home, "holo", x, y).home;
    expect(standingOf(home).rank).toBeLessThan(2);
    expect(HOME_RANKS.at(-1)![0]).toBeLessThanOrEqual(90);
  });
});

describe("a home that was kept", () => {
  it("comes back as it was", () => {
    const { home } = put(rich(), "sofa", 4, 2.5);
    expect(readHome(JSON.parse(JSON.stringify(home)))).toEqual(home);
  });
  it("is refused if it could not be lived in", () => {
    const home = rich();
    expect(readHome(null)).toBeNull();
    expect(readHome({ ...home, eurobucks: -5 })).toBeNull();
    expect(readHome({ ...home, floors: ["x"] })).toBeNull();
    expect(readHome({ ...home, plan: "constructor" })).toBeNull();
  });
  it("loses only what nobody makes any more", () => {
    const { home } = put(put(rich(), "table", 4, 2.5).home, "books", 4, 2.5);
    const table = home.items.find((it) => it.good === "table")!;
    const kept = home.items.filter((it) => it.id !== table.id && it.under !== table.id);
    const gone = home.items.map((it) => (it === table ? { ...it, good: "toString" } : it));
    // The books that were on it go too.
    expect(home.items.length - kept.length).toBe(2);
    expect(readHome({ ...home, items: gone })!.items).toEqual(kept);
    expect(readHome({ ...home, items: [...home.items, home.items[0]!] })).toEqual(home);
    const floors = home.floors.map((f, i) => (i ? f : "fur/#ffffff"));
    expect(readHome({ ...home, floors })).toEqual(home);
  });
});
