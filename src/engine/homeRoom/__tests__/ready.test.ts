/** What a home does for whoever lives in it: nights, and one thing done before a job. */
import { describe, expect, it } from "vitest";
import data from "@/data/rules/home-ready.json";
import rolesData from "@/data/rules/roles.json";
import { getSkill } from "../..";
import {
  aNight,
  goodOf,
  hadTheirs,
  humanityAt,
  inHand,
  moveIn,
  offersPreparation,
  readReady,
  readyAt,
  readyChoices,
  readyForCheck,
  readyOf,
  ROLE_PIECE_RANKS,
  standingOf,
  THINGS,
  type HomeRoom,
} from "..";

const RANKS = [0, 1, 2, 3, 4, 5];
const roles = Object.keys(data.ready.role);
const bare = () => moveIn("container");
const withIn = (...goods: string[]): HomeRoom => {
  const home = bare();
  return {
    ...home,
    items: [
      ...home.items,
      ...goods.map((good, i) => ({ id: 900 + i, good, x: 1, y: 1, turn: 0 as const, paid: 0 })),
    ],
  } as HomeRoom;
};

describe("nights at home", () => {
  const chrome = [14, 7, 7, 14];
  const at = (rank: number, current: number) => humanityAt(rank, { current, max: 60 }, chrome);
  it("brings back a share of what chrome took, more in a better home, and never all of it", () => {
    const ends = RANKS.map((rank) => {
      let now = 60 - 42;
      for (let i = 0; i < 200; i++) now += at(rank, now).night;
      expect(at(rank, now)).toMatchObject({ night: 0, upTo: now });
      return now;
    });
    expect(ends).toEqual([...ends].sort((a, b) => a - b));
    expect(new Set(ends).size).toBe(RANKS.length);
    expect(ends[0]).toBe(18 + 4);
    expect(ends[5]).toBe(18 + 21);
  });
  it("does nothing for somebody with nothing in them, and never costs anybody any", () => {
    expect(humanityAt(5, { current: 60, max: 60 }, [])).toMatchObject({ night: 0, lost: 0 });
    // What a better home won back is still theirs in a worse one.
    expect(at(0, 39)).toMatchObject({ now: 39, upTo: 39, night: 0 });
    // And it never goes past the most they could have, whatever the rows say.
    expect(humanityAt(5, { current: 50, max: 50 }, [200])).toMatchObject({ night: 0, upTo: 50 });
    expect(humanityAt(5, { current: 5, max: 50 }, [null, undefined]).night).toBeGreaterThan(0);
  });
  it("counts once for each morning, and a nap is not a night", () => {
    const [late, up] = [
      { day: 4, minute: 60 },
      { day: 4, minute: 9 * 60 },
    ];
    expect(aNight(late, up, null)).toBe(true);
    expect(aNight(late, up, 3)).toBe(true);
    expect(aNight({ day: 4, minute: 10 * 60 }, { day: 4, minute: 18 * 60 }, 4)).toBe(false);
    expect(aNight({ day: 4, minute: 23 * 60 }, { day: 5, minute: 60 }, 4)).toBe(false);
  });
});

describe("one thing before a job", () => {
  it("is for something, and only one thing, whichever it is", () => {
    for (const role of roles)
      for (const rank of [1, 4, 5, 7, 10])
        for (const id of ["role", ...THINGS] as const) {
          const ready = readyOf(id, { role, rank })!;
          expect([ready.hp, ready.sure, ready.check].filter(Boolean), `${role} ${id}`).toHaveLength(
            1,
          );
          for (const skill of ready.check?.skills ?? []) expect(getSkill(skill).id).toBe(skill);
        }
  });
  it("has one for every Role, better than anybody else's and better again with Rank", () => {
    expect(roles.sort()).toEqual(
      Object.values(rolesData.roles)
        .map((r) => r.id)
        .sort(),
    );
    for (const role of roles) {
      const worth = ROLE_PIECE_RANKS.map((rank) => {
        const { hp = 0, sure, check } = readyOf("role", { role, rank })!;
        return hp + (sure ? sure.tenths * sure.left : 0) + (check?.value ?? 0);
      });
      expect(worth).toEqual([...worth].sort((a, b) => a - b));
      expect(new Set(worth).size).toBe(4);
      const { hp, check } = readyOf("role", { role, rank: 1 })!;
      if (hp) expect(hp).toBeGreaterThan(data.ready.things.meal.hp);
      if (check) expect(check.value).toBeGreaterThan(data.ready.check);
    }
  });
  it("goes by what is in the room, and says what is missing", () => {
    const who = { role: "tech", rank: 5, guns: true };
    const none = readyChoices(bare(), who);
    expect(none.map((c) => c.ready.id)).toContain("role");
    expect(none).toHaveLength(1 + THINGS.length);
    for (const c of none) {
      if (c.how) continue;
      const { good } = c.needs!;
      if (c.ready.id !== "role") expect(good.given ?? good.shop).toBeUndefined();
      expect(c.ready.id === "role" ? good.id : good.price).toBeTruthy();
    }
    const some = readyChoices(withIn("hotplate", "cooker", "r_tech", "gun_rack"), who);
    const by = (id: string) => some.find((c) => c.ready.id === id)!;
    expect(some[0]!.ready.id).toBe("role");
    expect(by("role").how).toEqual({ item: 902, use: "build" });
    // Whatever is best of it is where they go.
    expect(by("meal").how).toEqual({ item: 901, use: "cook" });
    expect(by("guns")).toMatchObject({ how: { use: "clean" }, short: null });
    expect(by("coffee").how).toBeNull();
    const unarmed = readyChoices(withIn("gun_rack"), { ...who, guns: false });
    expect(unarmed.find((c) => c.ready.id === "guns")!.short).toBeTruthy();
  });
  it("takes a Solo's dummy for a Solo's drill and not for a punching bag", () => {
    const home = withIn("r_solo");
    const [drill, ...rest] = readyChoices(home, { role: "solo", rank: 1, guns: true });
    expect(drill).toMatchObject({ ready: { id: "role" }, how: { use: "punch" } });
    expect(rest.find((c) => c.ready.id === "bag")!.how).toBeNull();
    expect(drill!.ready.sure).toMatchObject({ left: 2, hands: true });
  });
  it("uses the furnishing they clicked even if the menu would pick another", () => {
    const items = [
      ["shower", "shower", "clean"],
      ["tub", "soak", "clean"],
      ["hottub", "soak", "clean"],
      ["hotplate", "cook", "meal"],
      ["cooker", "cook", "meal"],
      ["books", "read", "read"],
      ["bookcase", "read", "read"],
      ["coffee_maker", "drink", "coffee"],
      ["bag", "punch", "bag"],
      ["arcade", "game", "game"],
      ["claw", "game", "game"],
      ["gun_rack", "clean", "guns"],
      ["r_solo", "punch", "role"],
    ] as const;
    const home = withIn(...items.map(([good]) => good), "bar", "fridge", "vending", "r_tech");
    const choices = readyChoices(home, { role: "solo", rank: 5, guns: true });
    const by = (good: string) => home.items.find((it) => it.good === good)!;
    expect(choices.find((c) => c.ready.id === "clean")?.how?.item).toBe(by("hottub").id);
    for (const [good, use, id] of items) {
      const item = by(good);
      expect(offersPreparation(goodOf(good)!), good).toBe(true);
      expect(readyAt(choices, item, use), good).toEqual({
        ...choices.find((c) => c.ready.id === id),
        how: { item: item.id, use },
      });
    }
    for (const good of ["fridge", "bar", "vending"]) {
      expect(offersPreparation(goodOf(good)!)).toBe(false);
      expect(readyAt(choices, by(good), "drink")).toBeNull();
    }
    expect(readyAt(choices, by("shower"), "soak")).toBeNull();
    expect(readyAt(choices, by("sink"), "wash")).toBeNull();
    expect(readyAt(choices, by("r_tech"), "build")).toBeNull();
    const unarmed = readyChoices(home, { role: "solo", rank: 5, guns: false });
    expect(readyAt(unarmed, by("gun_rack"), "clean")?.short).toBeTruthy();
  });
  it.each(roles)("matches only the %s's own preparation on their Role piece", (role) => {
    const home = withIn(`r_${role}`);
    const item = home.items.at(-1)!;
    const choices = readyChoices(home, { role, rank: 7, guns: true });
    const use = goodOf(item.good)!.uses![0]!;
    const direct = readyAt(choices, item, use);
    expect(direct?.ready.id).toBe("role");
    expect(direct).toEqual(choices[0]);
  });
  it("can be done with something anybody could save up for", () => {
    for (const id of THINGS) {
      const one = readyChoices(bare(), { role: null, rank: 0, guns: true }).find(
        (c) => c.ready.id === id,
      )!;
      if (one.needs) expect(goodOf(one.needs.good.id)!.price).toBeLessThanOrEqual(1000);
    }
    expect(standingOf(bare()).rank).toBe(0);
  });
  it("is kept until it has helped, and is then gone for that job", () => {
    const who = { role: "fixer", rank: 5 };
    expect(readReady({ id: "meal", on: null })).toEqual({ id: "meal", on: null });
    for (const junk of [null, 4, {}, { id: "nope" }, []]) expect(readReady(junk)).toBeNull();
    const kept = { id: "role", on: null } as const;
    expect(inHand(kept, who)?.label).toBe("Called around");
    expect(inHand({ ...kept, on: "job_1" }, who)).toBeNull();
    expect(hadTheirs({ ...kept, on: "job_1" }, "job_1")).toBe(true);
    expect(hadTheirs({ ...kept, on: "job_1" }, "job_2")).toBe(false);
    expect(hadTheirs(kept, "job_1")).toBe(false);
  });
  it("helps with what it says, and nothing else", () => {
    const ready = readyOf("coffee", { role: null, rank: 0 });
    expect(readyForCheck(ready, "stealth")).toEqual({ label: "Real coffee", value: 2 });
    expect(readyForCheck(ready, "persuasion")).toBeNull();
    expect(readyForCheck(readyOf("meal", { role: null, rank: 0 }), "stealth")).toBeNull();
  });
});
