import { describe, expect, it } from "vitest";
import {
  BEDTIME_SHOUT,
  NO_GUESTS,
  bedtimeShout,
  cameIn,
  enjoyed,
  mugOf,
  offers,
  readGuests,
  seeOut,
  sharedWith,
  takeKeyBack,
  wakeAt,
  welcome,
  withHousehold,
  type Caller,
  type KeptGuests,
  type When,
} from "..";

const yuri: Caller = {
  key: "y",
  who: "y",
  name: "Yuri",
  role: "friend",
  disposition: 2,
  trusted: true,
};
const sal: Caller = { ...yuri, key: "s", name: "Sal", trusted: false };
const at = (day: number, minute = 1100, visit = 1): When => ({ day, minute, visit, seed: "test" });
const tonight = at(1);
const visiting = cameIn(NO_GUESTS, yuri, tonight);
const spare = welcome(visiting, yuri, tonight, "key");
const back = withHousehold(spare, at(2, 1140, 2), [yuri]);
const moved = welcome(back, yuri, at(2, 1140, 2), "move");
const reopen = (kept: KeptGuests) => readGuests(JSON.parse(JSON.stringify(kept)));

describe("a home together", () => {
  it("remembers a favourite seat and mug only for an invited guest", () => {
    expect(sharedWith(visiting, sal.key, "coffee", 8)).toBe(visiting);
    const both = sharedWith(visiting, yuri.key, "coffee", 8);
    expect(both.people["y"]).toMatchObject({ mug: true, seat: 8 });
    expect(reopen(both)).toEqual(both);
    expect(mugOf("y")).toBe(mugOf(reopen(both).here[0]!.key));
    expect(reopen(sharedWith(both, "y", "watch", -1)).people["y"]?.seat).toBe(8);
    expect(visiting.people["y"]?.seat).toBeUndefined();
  });
  it("lets a new visitor stay after dinner, through breakfast only, at the player's invitation", () => {
    const atHome = cameIn(visiting, sal, tonight);
    expect(offers(atHome, sal, tonight)).toEqual([]);
    const fed = sharedWith(atHome, "s", "dinner");
    expect(offers(fed, sal, tonight)).toEqual(["stay"]);
    const stay = welcome(fed, sal, tonight, "stay");
    expect(reopen(stay)).toEqual(stay);
    expect(offers(stay, yuri, tonight)).not.toContain("stay");
    const morning = { ...wakeAt(tonight), visit: 1 };
    const breakfast = withHousehold(stay, morning, [sal, yuri]);
    expect(breakfast.here.map((g) => g.key)).toEqual(["s"]);
    expect(withHousehold(stay, { ...morning, visit: 2 }, [sal]).here).toEqual([]);
    // If the evening runs late they're still around at a 10 a.m. breakfast.
    expect(withHousehold(stay, at(2, 600), [sal]).here.map((g) => g.key)).toEqual(["s"]);
    expect(withHousehold(stay, at(2, 820), [sal]).here).toEqual([]);
    expect(withHousehold(stay, morning, []).here).toEqual([]);
    expect(withHousehold(seeOut(stay, "s", tonight), morning, [sal]).here).toEqual([]);
  });
  it("offers the one spare key after trust or a good evening, never on behalf of the player", () => {
    expect(offers(visiting, yuri, tonight)).toContain("key");
    expect(visiting.spare).toBeUndefined();
    expect(welcome(visiting, { ...yuri, disposition: 1 }, tonight, "key")).toBe(visiting);
    const hadFun = (["talk", "with:watch", "pet"] as const).reduce(
      (k, w) => enjoyed(k, "s", w, 1).kept,
      cameIn(visiting, sal, tonight),
    );
    expect(offers(hadFun, sal, tonight)).toContain("key");
    expect(offers(welcome(hadFun, sal, tonight, "key"), yuri, tonight)).not.toContain("key");
    expect(offers(spare, yuri, tonight)).not.toContain("move");
    expect(reopen(spare)).toEqual(spare);
    expect(withHousehold(spare, at(2, 600, 2), [yuri]).here).toEqual([]);
    expect(back.here).toHaveLength(1);
    expect(withHousehold(back, at(2, 1140, 2), [yuri])).toBe(back);
    expect(withHousehold(back, at(2, 1350, 2), [yuri]).here).toEqual([]);
    expect(withHousehold(takeKeyBack(spare, "y"), at(2), [yuri]).here).toEqual([]);
  });
  it("only a trusted returning key holder can move in, and time alone and moving out are different", () => {
    expect(offers(back, { ...yuri, trusted: false }, at(2, 1140, 2))).not.toContain("move");
    expect(moved.spare?.lives).toBe(true);
    expect(reopen(moved)).toEqual(moved);
    const morning = at(3, 480, 2);
    expect(withHousehold(moved, morning, [yuri]).here).toHaveLength(1);
    expect(withHousehold(moved, morning, []).here).toEqual([]);
    const away = reopen(seeOut(moved, "y", morning));
    expect(withHousehold(away, morning, [yuri]).here).toEqual([]);
    expect(withHousehold(away, at(3, 500, 3), [yuri]).here).toHaveLength(1);
    expect(withHousehold(takeKeyBack(away, "y"), at(4), [yuri]).here).toEqual([]);
  });
  it("reads older saves and drops bogus extensions", () => {
    expect(reopen(visiting)).toEqual(visiting);
    expect(
      readGuests({
        ...visiting,
        spare: { key: "x", name: "X", day: 1 },
        here: [{ ...visiting.here[0], shared: "win", until: Infinity }],
      }),
    ).toEqual(visiting);
  });
});

it("gives the bedtime shout exactly one fifth of the draw, with the requested spelling", () => {
  expect(BEDTIME_SHOUT).toBe("slitherin' on in!");
  expect(
    Array.from({ length: 1000 }, (_, i) => bedtimeShout(() => i / 1000)).filter(Boolean),
  ).toHaveLength(200);
  expect(bedtimeShout(() => 0.2)).toBeUndefined();
});
