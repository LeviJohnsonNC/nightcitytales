import { describe, expect, it } from "vitest";
import {
  NO_GUESTS,
  belongings,
  cameIn,
  finishRoutine,
  goodOf,
  moveIn,
  readGuests,
  routineAt,
  seeOut,
  sharedWith,
  takeKeyBack,
  traditions,
  welcome,
  withHousehold,
  type KeptGuests,
  type When,
} from "..";
import data from "@/data/rules/home-guests.json";

const guest = { name: "Yuri", key: "y", who: "y", role: "friend", disposition: 2, trusted: true };
function at(minute: number, day = 2, visit = 2): When {
  return { minute, day, visit, seed: "campaign-1" };
}
const first = at(1140, 1, 1);
const tonight = at(1140);
const invited = cameIn(NO_GUESTS, guest, first);
const key = welcome(invited, guest, first, "key");
const back = withHousehold(key, tonight, [guest]);
const lives = welcome(back, guest, tonight, "move");
const home = moveIn();
const fitted = (...goods: string[]) => ({
  ...home,
  items: goods.map((good, i) => ({ ...home.items[0]!, good, id: 50 + i })),
});
const reopen = (kept: KeptGuests) => readGuests(JSON.parse(JSON.stringify(kept)));

describe("a housemate's day", () => {
  it("follows the game clock, actual furniture and the same choice after a reload", () => {
    for (const [minute, kind, good] of [
      [360, "shower", "shower"],
      [480, "coffee", "coffee_maker"],
      [665, "water", "bonsai"],
      [900, "read", "bookcase"],
      [1060, "dinner", "cooker"],
      [1250, "watch", "tv"],
      [1310, "dance", "jukebox"],
    ] as const) {
      const room = fitted(good);
      const moment = routineAt(room, lives, at(minute))!;
      expect(moment).toMatchObject({ key: "y", kind, item: 50 });
      expect(routineAt(room, reopen(lives), at(minute + 1))).toEqual(moment);
      if (kind === "shower" || kind === "water" || kind === "read")
        expect(moment.invite).toBeUndefined();
      else expect(moment.invite).toBe(kind);
    }
    expect(routineAt(home, lives, at(100))?.kind).toBe("doze");
    const instant = routineAt(home, lives, at(480))!;
    expect(home.items.find((i) => i.id === instant.item)?.good).toBe("sink");
    expect(routineAt(home, lives, tonight)).toMatchObject({ kind: "dinner", invite: "dinner" });
    expect(routineAt(home, lives, at(1240))).toMatchObject({ kind: "talk" });
    expect(routineAt(home, lives, at(360))?.kind).not.toBe("shower");
    expect(routineAt(fitted(), lives, at(480))?.kind).not.toBe("coffee");
    const full = fitted("shower", "books", "plant_small", "coffee_maker", "tv", "cooker", "radio");
    for (let minute = 0; minute < 1440; minute += 5) {
      const r = routineAt(full, lives, at(minute));
      expect(r).toBeDefined();
      if (r?.item !== undefined)
        expect(goodOf(full.items.find((i) => i.id === r.item)!.good)).toBeDefined();
    }
  });
  it("requires a present housemate, not a visitor, key holder, or someone given space", () => {
    for (const kept of [
      invited,
      back,
      seeOut(lives, "y", tonight),
      withHousehold(lives, tonight, []),
      takeKeyBack(lives, "y"),
    ])
      expect(routineAt(home, kept, tonight)).toBeUndefined();
    expect(routineAt(home, lives, at(1150, 3, 3))).toBeUndefined();
    expect(
      routineAt(home, withHousehold(lives, at(1150, 3, 3), [guest]), at(1150, 3, 3)),
    ).toBeDefined();
    expect(finishRoutine(back, guest.key, tonight)).toBe(back);
    expect(finishRoutine(lives, "someone else", tonight)).toBe(lives);
  });
  it("stops asking after a pass or an unjoined activity, until the clock changes", () => {
    const alone = reopen(finishRoutine(lives, "y", tonight));
    expect(routineAt(home, alone, at(1199))).toBeUndefined();
    expect(finishRoutine(alone, "y", tonight)).toBe(alone);
    expect(routineAt(home, alone, at(1200))).toBeDefined();
    expect(routineAt(home, alone, at(1140, 3))).toBeDefined();
    expect(alone.people).toEqual(lives.people);
    expect(alone.here).toEqual(lives.here);
  });
  it("moves on from breakfast and can read their own books in a bare container", () => {
    const after = reopen(sharedWith(lives, "y", "coffee", undefined, at(595)));
    expect(routineAt(home, after, at(605))?.kind).not.toBe("coffee");
    expect(routineAt(home, after, at(605, 3))).toMatchObject({ kind: "read" });
    expect(routineAt(home, after, at(605, 3))?.item).toBeUndefined();
    expect(routineAt(home, after, at(605, 3))?.invite).toBeUndefined();
  });
  it("grows a tradition from different days, not repeats or reloads", () => {
    const coffee = (k: KeptGuests, day: number) => sharedWith(k, "y", "coffee", 5, at(480, day));
    const first = reopen(coffee(lives, 2));
    expect(coffee(first, 2)).toEqual(first);
    expect(traditions(first.people["y"])).toEqual([]);
    expect(routineAt(home, first, at(500))).toBeUndefined();
    const regular = reopen(coffee(first, 3));
    expect(traditions(regular.people["y"])).toEqual(["coffee"]);
    expect(routineAt(home, regular, at(480, 4))).toMatchObject({ regular: true, kind: "coffee" });
    expect(routineAt(home, regular, at(750, 4))?.kind).toBe("coffee");
    expect(regular.people["y"]).toMatchObject({ seat: 5, mug: true });
    expect(regular.here[0]?.enjoyed).toEqual([]);
    expect(coffee(back, 2).people["y"]?.memories).toBeUndefined();
  });
  it("unpacks over time, keeps possessions while away, removes them on moving out", () => {
    expect(belongings(back, 7)).toEqual([]);
    expect(belongings(lives, 2)).toEqual(["clothes"]);
    expect(belongings(lives, 3)).toEqual(["clothes", "books"]);
    expect(belongings(lives, 4)).toEqual(["clothes", "books", "photo"]);
    const late = belongings(lives, 5);
    expect(late).toHaveLength(4);
    expect(belongings(seeOut(lives, "y", tonight), 5)).toEqual(late);
    expect(belongings(reopen(lives), 50)).toEqual(late);
    expect(belongings(takeKeyBack(lives, "y"), 50)).toEqual([]);
  });
  it("drops corrupt snapshots without losing valid visits", () => {
    const old = readGuests({
      ...lives,
      spare: { ...lives.spare, finished: { day: 2, from: 9000 } },
      people: {
        y: {
          ...lives.people["y"],
          memories: {
            coffee: { first: 3, last: 1 },
            tv: { first: 0, last: 1 },
            dance: { first: null, last: 1 },
          },
        },
      },
    });
    expect(old).toEqual(lives);
    expect(data.household.periods.map((p) => p.from)).toEqual(
      data.household.periods.map((p) => p.from).sort((a, b) => a - b),
    );
  });
});
