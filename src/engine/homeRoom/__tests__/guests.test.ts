import { describe, expect, it } from "vitest";
import data from "@/data/rules/home-guests.json";
import {
  askedOver,
  bringsToday,
  cameIn,
  cannotCome,
  doingOf,
  earn,
  buy,
  enjoyed,
  friendly,
  given,
  goodOf,
  GOOD_EVENING,
  GUESTS_MOST,
  isGood,
  likesOf,
  lookAt,
  moveIn,
  NO_GUESTS,
  readGuests,
  squareUp,
  stillHere,
  TASTES,
  tastesFor,
  upTo,
  warmerBy,
  wentHome,
  whoKnocks,
  wouldLike,
  type Caller,
  type HomeRoom,
  type KeptGuests,
  type When,
} from "..";

const caller = (name: string, disposition = 1): Caller => ({
  key: name.toLowerCase(),
  name,
  who: name.toLowerCase(),
  role: "met",
  disposition,
});
const kit = caller("Kit");
const at = (day: number, minute = 19 * 60, visit = 1): When => ({ day, minute, visit, seed: "s" });
const furnished = (...goods: [string, number, number][]): HomeRoom =>
  goods.reduce(
    (home, [good, x, y]) => {
      const out = buy(home, squareUp(home, { good, x, y, turn: 0 }), {}, { anywhere: true });
      if (!out.ok) throw new Error(`${good}: ${out.reason}`);
      return out.home;
    },
    earn(moveIn(), 30000),
  );

describe("what people like", () => {
  it("is two things each, always the same two", () => {
    for (const [who, likes] of Object.entries(data.people)) {
      expect(new Set(likes).size, who).toBe(2);
      for (const t of likes) expect(TASTES, who).toContain(t);
    }
    expect(likesOf(kit)).toEqual(likesOf({ who: "kit" }));
    expect(new Set(likesOf(kit)).size).toBe(2);
  });
  it("is only things that exist, and every taste can be met", () => {
    for (const t of TASTES) {
      for (const id of [...data.tastes[t].goods, ...data.tastes[t].brings])
        expect(goodOf(id), `${t}/${id}`).toBeTruthy();
      expect(data.tastes[t].goods.length + (t === "stories" ? 1 : 0), t).toBeGreaterThan(0);
      expect(data.tastes[t].brings.length, t).toBeGreaterThan(0);
    }
    expect(tastesFor("radio")).toContain("music");
  });
  it("finds what would please them, dearest first", () => {
    const home = furnished(["radio", 5.4, 2.2], ["plant_big", 0.6, 2.1]);
    const who = Object.entries(data.people).find(([, l]) => l.includes("green"))![0];
    expect(wouldLike(home, { who }).map((w) => w.taste)).toContain("green");
  });
});

describe("who comes", () => {
  it("is nobody who does not like the player", () => {
    const all = [caller("Cold", -1), caller("Fine", 0), caller("Warm", 1), caller("Dear", 3)];
    expect(friendly(all).map((c) => c.name)).toEqual(["Dear", "Warm"]);
    for (let day = 1; day < 60; day++) {
      const who = whoKnocks(NO_GUESTS, all, at(day));
      if (who) expect(["Dear", "Warm"]).toContain(who.name);
    }
  });
  it("gives a reason when somebody will not", () => {
    const here = cameIn(NO_GUESTS, kit, at(3));
    expect(cannotCome(here, kit, at(3))).toMatch(/already here/);
    expect(cannotCome(wentHome(here, kit.key), kit, at(3))).toMatch(/been over today/);
    expect(cannotCome(NO_GUESTS, kit, at(3, 4 * 60))).toMatch(/asleep/);
    // Somebody who is devoted comes at any hour.
    expect(cannotCome(NO_GUESTS, { ...kit, disposition: 3 }, at(3, 4 * 60))).toBeNull();
    let full: KeptGuests = NO_GUESTS;
    for (let i = 0; i < GUESTS_MOST; i++) full = cameIn(full, caller(`G${i}`), at(3));
    expect(cannotCome(full, kit, at(3))).toMatch(/as many as/);
  });
  it("knocks now and then, never daily, never at night, never twice in a day", () => {
    const all = ["A", "B", "C"].map((n) => caller(n, 2));
    let kept: KeptGuests = NO_GUESTS;
    const days: number[] = [];
    for (let day = 1; day <= 60; day++) {
      expect(whoKnocks(kept, all, at(day, 3 * 60))).toBeNull();
      const who = whoKnocks(kept, all, at(day));
      if (!who) continue;
      days.push(day);
      kept = wentHome(cameIn({ ...kept, knocked: day }, who, at(day)), who.key);
      expect(whoKnocks(kept, all, at(day))).toBeNull();
    }
    expect(days.length).toBeGreaterThan(10);
    days.slice(1).forEach((d, i) => expect(d - days[i]!).toBeGreaterThanOrEqual(data.every));
  });
  it("stays while the player is home, and for no longer than a visit", () => {
    const kept = cameIn(NO_GUESTS, kit, at(3, 1400));
    expect(stillHere(kept, at(4, 60)).here).toHaveLength(1);
    expect(stillHere(kept, at(4, 141)).gone).toHaveLength(1);
    // The player went out and came back.
    expect(stillHere(kept, at(3, 1410, 2)).gone).toHaveLength(1);
  });
});

describe("a good evening", () => {
  it("is three different things, and the same one twice is one", () => {
    let kept = cameIn(NO_GUESTS, kit, at(3));
    const good: boolean[] = [];
    for (const what of ["talk", "talk", "pet", "taste:music", "with:dance"] as const) {
      const out = enjoyed(kept, kit.key, what, 3);
      kept = out.kept;
      good.push(out.good);
    }
    expect(good).toEqual([false, false, false, true, false]);
    expect(isGood(kept.here[0]!)).toBe(true);
    expect(kept.here[0]!.enjoyed.length).toBeGreaterThan(GOOD_EVENING);
    expect(kept.people[kit.key]!.likes).toEqual(["music"]);
  });
  it("warms somebody once a week at most, and never past where it stops", () => {
    let kept: KeptGuests = NO_GUESTS;
    const warm: number[] = [];
    for (let day = 1; day <= 14; day++) {
      kept = cameIn(wentHome(kept, kit.key), kit, at(day));
      for (const what of ["talk", "pet", "with:sit"] as const) {
        const out = enjoyed(kept, kit.key, what, day);
        kept = out.kept;
        if (out.warmer) warm.push(day);
      }
    }
    expect(warm).toEqual([1, 1 + data.week, 1 + 2 * data.week]);
    expect([-3, 0, 1, 2, 3].map(warmerBy)).toEqual([-2, 1, 2, 2, 3]);
  });
  it("means nothing to somebody who is not there", () => {
    expect(enjoyed(NO_GUESTS, "kit", "talk", 1)).toEqual({
      kept: NO_GUESTS,
      good: false,
      warmer: false,
    });
  });
  it("brings something the first time only, and it can't be sold", () => {
    const good = bringsToday(NO_GUESTS, kit)!;
    expect(good).toBeTruthy();
    expect(bringsToday(cameIn(NO_GUESTS, kit, at(1)), kit)).toBeNull();
    const home = given(moveIn(), good, kit.name);
    expect(home.boxes.at(-1)).toMatchObject({ good: good.id, of: "you" });
    expect(home.eurobucks).toBe(moveIn().eurobucks);
    expect(home.next).toBeGreaterThan(moveIn().next);
  });
});

describe("asking somebody over in so many words", () => {
  const all = [{ name: "Kit Mwangi" }, { name: 'Teodora "Teo" Vasquez' }];
  const who = (text: string) => askedOver(text, all).map((c) => c.name.split(" ")[0]);
  it("hears an invitation", () => {
    expect(who("invite Kit over")).toEqual(["Kit"]);
    expect(who("I call Teo and ask her to come over")).toEqual(["Teodora"]);
    expect(who("Text Kit: come round tonight")).toEqual(["Kit"]);
    expect(who("Ask Kit and Teo to come over")).toEqual(["Kit", "Teodora"]);
    expect(who("Have Vasquez round for a drink")).toEqual(["Teodora"]);
  });
  it("does not hear one that isn't there", () => {
    for (const text of [
      "Ask Kit if it's over",
      "Call Kit about the job",
      "Don't invite Kit over",
      "Kit came over yesterday",
      "I head over to Kit's",
      "invite somebody over",
      "ask Kit about the kitten",
    ])
      expect(who(text), text).toEqual([]);
  });
});

describe("two people in a room", () => {
  it("do not share a cushion, and stand clear of each other", () => {
    const home = furnished(["sofa", 2.2, 2.0]);
    const sofa = home.items.find((i) => i.good === "sofa")!;
    const from = { x: 4, y: 2 };
    const first = doingOf(home, from, sofa.id, "sit");
    if ("reason" in first) throw new Error(first.reason);
    const second = doingOf(home, from, sofa.id, "sit", [first.at]);
    if ("reason" in second) throw new Error(second.reason);
    expect(Math.hypot(second.at.x - first.at.x, second.at.y - first.at.y)).toBeGreaterThan(0.4);
    const third = doingOf(home, from, sofa.id, "sit", [first.at, second.at]);
    expect("reason" in third).toBe(true);
    const by = upTo(home, { x: 5.5, y: 1 }, from)!;
    const far = Math.hypot(by.stand.x - from.x, by.stand.y - from.y);
    expect(far).toBeGreaterThan(0.5);
    expect(far).toBeLessThan(1.6);
    expect(lookAt(home, from, sofa.id, [])).toBeTruthy();
  });
});

describe("what is kept", () => {
  it("comes back as it was, and rubbish comes back as nobody", () => {
    const kept = enjoyed(
      cameIn({ ...NO_GUESTS, knocked: 2 }, kit, at(3)),
      kit.key,
      "taste:music",
      3,
    ).kept;
    expect(readGuests(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
    for (const bad of [null, undefined, 4, "x", [], { here: 3, people: null }])
      expect(readGuests(bad)).toEqual(NO_GUESTS);
    expect(readGuests({ here: [{ key: 3 }, null], people: { a: { times: -1 }, b: null } })).toEqual(
      NO_GUESTS,
    );
  });
});
