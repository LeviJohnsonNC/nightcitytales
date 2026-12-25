import { describe, expect, it } from "vitest";
import {
  buy,
  lightAt,
  moveIn,
  newIn,
  planFor,
  readKept,
  roomInWords,
  settled,
  squareUp,
  sweep,
  wakeAt,
  writeKept,
  type HomeRoom,
  type KeptHome,
} from "..";
import { housingChoices } from "../../home";

const room = (): HomeRoom => ({ ...moveIn(), eurobucks: 900 });
const by = "this page";
const at = "cargo_container@x3";
const wrote = (...args: Parameters<typeof writeKept>): KeptHome => {
  const out = writeKept(...args);
  if (!out.ok) throw new Error(out.reason);
  return out.kept;
};
const put = (home: HomeRoom, good: string, x: number, y: number) => {
  const out = buy(home, squareUp(home, { good, x, y, turn: 0 }));
  if (!out.ok) throw new Error(out.reason);
  return out.home;
};

describe("a home and its bill", () => {
  it("takes what was spent off what there is now, not what there was", () => {
    // 100eb went on something else since the page was opened.
    const kept = wrote(null, 800, { room: room(), spent: 300, rev: 0, by, at });
    expect(kept).toMatchObject({ rev: 1, tab: 300, bill: { from: 800, to: 500 } });
    expect(kept.room.eurobucks).toBe(500);
    expect(readKept(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
  });
  it("is charged once however often it is sent", () => {
    const now = { room: room(), spent: 300, rev: 0, by, at };
    const first = wrote(null, 900, now);
    // The money had not moved yet, then it had; and then they had bought something more.
    expect(wrote(first, 900, now).bill).toEqual({ from: 900, to: 600 });
    expect(wrote({ ...first, bill: null }, 600, now).bill).toBeNull();
    const more = wrote(first, 900, { ...now, spent: 350 });
    expect(more).toMatchObject({ rev: 1, tab: 350, bill: { from: 900, to: 550 } });
  });
  it("finishes a bill nobody finished, and no other", () => {
    const kept = wrote(null, 900, { room: room(), spent: 300, rev: 0, by, at });
    expect(settled(kept, 900)).toBe(600);
    expect(settled(kept, 600)).toBe(600);
    expect(settled(kept, 750)).toBe(750);
    expect(settled({ ...kept, bill: null }, 900)).toBe(900);
  });
  it("is not written over from a page that has not seen the last of it", () => {
    const kept = wrote(null, 900, { room: room(), spent: 0, rev: 0, by: "another page", at });
    const late = writeKept(kept, 900, { room: room(), spent: 10, rev: 0, by, at });
    expect(late).toEqual({ ok: false, reason: "behind" });
    const short = writeKept(kept, 5, { room: room(), spent: 10, rev: 1, by, at });
    expect(short).toEqual({ ok: false, reason: "short" });
  });
  it("gives money back when things are sold", () => {
    const kept = wrote(null, 100, { room: room(), spent: -250, rev: 0, by, at });
    expect(kept).toMatchObject({ tab: -250, bill: { from: 100, to: 350 } });
  });
});

describe("the night", () => {
  it("ends in the morning for anybody who went to bed in the evening", () => {
    expect(wakeAt({ day: 3, minute: 19 * 60 })).toEqual({ day: 4, minute: 7 * 60 });
    expect(wakeAt({ day: 3, minute: 23.5 * 60 })).toEqual({ day: 4, minute: 7.5 * 60 });
    expect(wakeAt({ day: 3, minute: 2 * 60 })).toEqual({ day: 3, minute: 10 * 60 });
    expect(wakeAt({ day: 3, minute: 13 * 60 })).toEqual({ day: 3, minute: 21 * 60 });
  });
  it("is dark", () => {
    expect([3, 7, 13, 18, 20].map((h) => lightAt(h * 60))).toEqual([
      "night",
      "day",
      "day",
      "day",
      "night",
    ]);
  });
});

describe("a home in words", () => {
  it("says what there is, dearest first, and leaves the rest", () => {
    let home = put(room(), "floorlamp", 2, 3);
    home = put(home, "floorlamp", 6, 3);
    const words = roomInWords(home, 2);
    expect(words).toContain("floor lamp x2");
    expect(words).toContain("and small things");
    expect(words).toContain("trash");
    expect(words).toContain("bare hull");
    expect(newIn(room(), home)).toEqual(["floor lamp x2"]);
    const swept = home.mess.reduce((h, m) => {
      const out = sweep(h, m.id);
      return out.ok ? out.home : h;
    }, home);
    expect(roomInWords(swept, 2)).not.toContain("trash");
  });
  it("is there for every kind of home anybody can live in", () => {
    for (const h of housingChoices("exec")) expect(planFor(h.id), h.id).not.toBeNull();
    expect(planFor("street")).toBeNull();
  });
  it("leaves the money for a home that is being sold until it has been", () => {
    const kept = wrote(null, 900, { room: room(), spent: 0, rev: 0, by, at });
    const selling = { ...kept, bill: { from: 900, to: 12900, sold: true as const } };
    expect(settled(selling, 900)).toBe(900);
    expect(readKept(JSON.parse(JSON.stringify(selling)))).toEqual(selling);
  });
});
