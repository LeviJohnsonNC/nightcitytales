import { describe, expect, it } from "vitest";
import {
  buy,
  COATS,
  dockIn,
  earn,
  FINDS,
  foundToday,
  goodOf,
  GOODS,
  groundOfHome,
  HOME_PLANS,
  homeAgain,
  humanityAt,
  kindTo,
  lovesOf,
  moveIn,
  nameKept,
  newPet,
  nightWith,
  NO_PETS,
  onTheMat,
  openAt,
  ownThings,
  packAway,
  perchesIn,
  PET_AWAY,
  PET_NAME_MOST,
  PET_STAGES,
  petsIn,
  petsInWords,
  petStage,
  petWill,
  readPets,
  sentAway,
  squareUp,
  strayHere,
  strayOf,
  wayUpTo,
  withPet,
  type HomeRoom,
  type Pet,
} from "..";

const cat = (by: Partial<Pet> = {}): Pet => ({ ...newPet("cat", "Boots", 2, 3), ...by });
function having(home: HomeRoom, ...goods: string[]) {
  for (const good of goods) {
    let next: HomeRoom | null = null;
    for (let i = 0; i < 300 && !next; i++) {
      const at = squareUp(home, {
        good,
        x: 0.5 + (i % 20) * 0.4,
        y: 0.5 + Math.floor(i / 20) * 0.4,
        turn: 0,
      });
      const o = buy(home, at, {}, { anywhere: true });
      if (o.ok) next = o.home;
    }
    if (!next) throw new Error(`no room for ${good}`);
    home = next;
  }
  return home;
}
const rich = (plan?: string) => earn(moveIn(plan as never), 90000);

describe("the stray", () => {
  it("comes to the same door as the same cat, and in every coat somewhere", () => {
    expect(strayOf("a")).toBe(strayOf("a"));
    const seen = new Set(Array.from({ length: 200 }, (_, i) => strayOf(`c${i}`)));
    expect(seen.size).toBe(COATS.length);
  });
  it("is not there on the first day, goes when it is told, and tries again", () => {
    expect(strayHere(NO_PETS, 1)).toBe(false);
    expect(strayHere(NO_PETS, 2)).toBe(true);
    const sent = sentAway(NO_PETS, 5);
    expect(strayHere(sent, 6)).toBe(false);
    expect(strayHere(sent, 9)).toBe(true);
    expect(strayHere(withPet(sent, cat()), 9)).toBe(false);
  });
});

describe("a name", () => {
  it("is what was typed, tidied, and short", () => {
    expect(nameKept("cat", "  Mr.  Boots ")).toBe("Mr. Boots");
    expect(nameKept("cat", "<b>`x`{}</b>")).not.toMatch(/[<>`{}]/);
    expect([...nameKept("cat", "🐈".repeat(40))].length).toBe(PET_NAME_MOST);
  });
  it("is thought of for them where they cannot", () => {
    expect(nameKept("dog", "  ", "s")).toBe(nameKept("dog", "", "s"));
    expect(nameKept("dog", "")).not.toBe("");
  });
});

describe("how it feels", () => {
  it("counts each kindness once a day and never goes down", () => {
    const once = kindTo(cat(), "fuss", 4);
    expect(once.fond).toBeGreaterThan(0);
    expect(kindTo(once, "fuss", 4)).toBe(once);
    expect(kindTo(once, "fuss", 5).fond).toBeGreaterThan(once.fond);
  });
  it("sulks after a long time away, loses nothing, and forgives", () => {
    const was = cat({ fond: 25 });
    expect(homeAgain(was, 3 + PET_AWAY).sulk).toBe(0);
    let now = homeAgain(was, 4 + PET_AWAY);
    expect(now.sulk).toBeGreaterThan(0);
    expect(petWill(now)).toEqual({ follow: false, bed: false, lap: false, greet: false });
    for (let i = 0; i < 10 && now.sulk; i++) now = kindTo(now, "fuss", 20);
    expect(now).toMatchObject({ sulk: 0, fond: 25 });
  });
  it("gets all the way for anybody who comes home to it, in weeks and not in months", () => {
    let pet = cat();
    let day = pet.since;
    while (petStage(pet) < PET_STAGES.length - 1 && day < 100) {
      day++;
      pet = kindTo(homeAgain(pet, day), "fuss", day);
    }
    expect(day - pet.since).toBeGreaterThan(5);
    expect(day - pet.since).toBeLessThan(21);
  });
  it("likes its own things once each, and the sort it loves best of all", () => {
    const home = having(rich(), "bowls", "basket");
    const first = ownThings(cat(), home);
    expect(first.new.map((g) => g.id).sort()).toEqual(["basket", "bowls"]);
    expect(ownThings(first.pet, home).pet).toBe(first.pet);
    const loves = (sort: string) =>
      Array.from({ length: 60 }, (_, since) => cat({ since })).find((p) => lovesOf(p) === sort)!;
    expect(ownThings(loves("soft"), home).pet.fond).toBeGreaterThan(
      ownThings(loves("high"), home).pet.fond,
    );
  });
});

describe("the dog", () => {
  it("lives where its dock is, in the dock's own paint, and nobody can sell it", () => {
    const bare = rich("studio");
    expect(petsIn(NO_PETS, bare, 3, "s")).toEqual([]);
    const home = having(bare, "dock");
    const [dog] = petsIn(NO_PETS, home, 3, "s");
    expect(dog).toMatchObject({ kind: "dog", coat: 0, fond: 0 });
    const kept = withPet(NO_PETS, { ...dog!, fond: 9 });
    const boxed = packAway(home, dockIn(home)!.id);
    if (!boxed.ok) throw new Error(boxed.reason);
    expect(petsIn(kept, boxed.home, 4, "s")).toEqual([]);
    expect(petsIn(kept, home, 4, "s")[0]!.fond).toBe(9);
  });
});

describe("where it sleeps", () => {
  it("can get up on everything of its own, in every home", () => {
    for (const plan of Object.keys(HOME_PLANS)) {
      const home = having(rich(plan), "basket", "post", "tower");
      const own = perchesIn(home, cat()).filter((p) => p.own);
      expect(own.length, plan).toBeGreaterThanOrEqual(3);
      // The smallest is so full by then that one of them can be behind the others.
      const ways = own.map((perch) => wayUpTo(home, onTheMat(home), perch));
      expect(ways.filter(Boolean).length, plan).toBeGreaterThanOrEqual(plan === "cube" ? 1 : 3);
      for (const way of ways)
        if (way) expect(openAt(groundOfHome(home), way.at(-1)!)).toBe(true);
    }
  });
  it("likes its own bed better than the floor, and what it loves best", () => {
    const home = having(rich("studio"), "basket", "tower");
    const good = (p: Pet) => home.items.find((i) => i.id === perchesIn(home, p)[0]!.item)!.good;
    const loves = (sort: string) =>
      Array.from({ length: 60 }, (_, since) => cat({ since })).find((p) => lovesOf(p) === sort)!;
    expect(good(loves("high"))).toBe("tower");
    expect(good(loves("soft"))).toBe("basket");
  });
});

describe("what it does for them", () => {
  const night = humanityAt(3, { current: 20, max: 60 }, [14, 7, 7]);
  it("is a little more of a night, once it is on the bed, and never past what the home can do", () => {
    expect(nightWith(night, [cat()])).toBe(night);
    const more = nightWith(night, [cat({ fond: 60 })]);
    expect(more.night).toBe(night.night + 1);
    const full = { ...night, now: night.upTo - 1, night: 1 };
    expect(nightWith(full, [cat({ fond: 60 })]).night).toBe(1);
    expect(nightWith({ ...night, night: 0 }, [cat({ fond: 60 })]).night).toBe(0);
  });
  it("brings each thing home once, and only when it is fond of them", () => {
    let home = rich("studio");
    const pet = cat({ fond: 40 });
    expect(foundToday(cat(), home, 60)).toBeNull();
    const got = new Set<string>();
    for (let day = 10; day < 200; day += 5) {
      const good = foundToday(pet, home, day);
      if (!good) break;
      expect(got.has(good.id)).toBe(false);
      got.add(good.id);
      home = { ...home, boxes: [...home.boxes, { id: 900 + day, good: good.id } as never] };
    }
    expect(got.size).toBe(FINDS.length);
  });
  it("is told to the Game Master in one short line", () => {
    expect(petsInWords([cat()])).toMatch(/^Boots, their cat \(.+\)$/);
  });
});

describe("what is kept of it", () => {
  it("reads back as it was", () => {
    const kept = {
      ...withPet(NO_PETS, cat({ fond: 7, collar: 1, had: ["bowls"], found: 9 })),
      stray: 4,
    };
    expect(readPets(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
  });
  it("is never lost to something that cannot be read", () => {
    expect(readPets(null)).toEqual(NO_PETS);
    const odd = readPets({ cat: { name: 4, coat: -2, fond: "x", sulk: 99, last: null, had: 3 } });
    expect(odd.cat).toMatchObject({ kind: "cat", coat: 0, fond: 0, had: [] });
    expect(odd.cat!.name).not.toBe("");
    expect(odd.cat!.sulk).toBeLessThan(10);
  });
});

it("nobody can order the dog or anything it might find", () => {
  const home = rich("studio");
  for (const g of GOODS.filter((g) => g.given === "find")) {
    const o = buy(home, squareUp(home, { good: g.id, x: 2, y: 2, turn: 0 }));
    expect(o.ok, g.id).toBe(false);
  }
  expect(goodOf("dock")!.shop).toBeTruthy();
});
