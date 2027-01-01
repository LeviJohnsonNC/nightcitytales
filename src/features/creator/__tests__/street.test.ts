/**
 * The last act, and the file: whoever is made, by dice or by hand, goes on file as somebody
 * the rules allow, and what the page said they had is what they have.
 */
import { beforeEach, describe, expect, it } from "vitest";
import chairVoices from "@/data/cast/chair-voices.json";
import {
  BODY_PARTS,
  chromeFor,
  CYBERWARE,
  leftIn,
  presetsFor,
  PURSE,
  seededRng,
  validateSkillEntries,
  type Pin,
} from "@/engine";
import { asInstalled } from "@/engine/firstChrome";
import { previewCyberware } from "@/engine/cyberwarePreview";
import { assembledFromState, buildFromState } from "@/features/chargen/sheetModel";
import { itemPictures } from "@/features/life/shop/itemArt";
import { BLANK, useChargenStore, type ChargenState } from "@/features/chargen/store";
import { workAs, youOf } from "../answers";
import { decide } from "../dice";
import { inTheWay } from "../gate";
import { peopleNow } from "../past";
import { ROLE_IDS } from "../roleCards";
import { ANSWERED, answered, furthest } from "../scenes";
import { haveOf, putBack, SHELVES, stockOn, take } from "../shelves";
import {
  asSaved,
  belongings,
  canWalk,
  chromeNow,
  haveDone,
  haveNone,
  homeNow,
  jobsNow,
  pack,
  paidFor,
  putIn,
  repack,
  shelfNow,
  swapsFor,
  takeOut,
  weigh,
} from "../street";
import { whatItDoes } from "../what";

const store = () => useChargenStore.getState();
const patch = (more: Partial<ChargenState>) => store().patch(more);

/** Somebody off the dice, whose Role and way are known. */
function make(roleId: string, way: string, seed: number, until?: string): void {
  const rng = seededRng(seed);
  store().reset();
  patch({ method: "complete_package", castPlan: { seed, picks: {} } });
  for (const page of ANSWERED) {
    if (page === until) return;
    patch(decide(page, store(), rng).patch);
    if (page === "role") store().selectRole(roleId);
    if (page === "way") patch(workAs(store(), way));
  }
}
beforeEach(() => make("solo", presetsFor("solo")[0]!.id, 7));

describe("the first-night fitting", () => {
  it("the price, reserve and Humanity on the scan agree with what goes into the draft", () => {
    for (const roleId of ROLE_IDS) {
      const way = presetsFor(roleId)[0]!.id;
      make(roleId, way, 7, "chrome");
      patch(haveNone(store()));
      const current = weigh(store());
      for (const item of BODY_PARTS.flatMap((part) => chromeFor(part.id))) {
        const at = roleId + " / " + item.id;
        const estimate = previewCyberware(
          {
            chair: { roleId, way },
            installed: asInstalled(chromeNow(store())),
            cash: current.spare,
            humanity: current.toll.humanityCurrent,
          },
          item.id,
        );
        const added = putIn(store(), item.id);
        const refused = !!(
          estimate.graft?.short ||
          estimate.reason ||
          estimate.short ||
          estimate.forecast?.riskChance
        );
        expect("why" in added, at).toBe(refused);
        if ("why" in added) continue;
        const after = weigh({ ...store(), ...added.patch });
        expect([after.cost, after.spare, after.reserve, after.toll.humanitySheet], at).toEqual([
          estimate.cost,
          estimate.cashAfter,
          estimate.reserved,
          estimate.forecast?.best.humanity,
        ]);
      }
    }
  });

  it("fits the covering to the limb the player chose in the preview", () => {
    make("solo", presetsFor("solo")[0]!.id, 7, "chrome");
    patch(haveNone(store()));
    const fit = putIn(store(), "plastic_covering", [], "cyberleg");
    if ("why" in fit) throw Error(fit.why);
    patch(fit.patch);
    expect(chromeNow(store())).toMatchObject([
      { itemId: "cyberleg", lineId: "chrome-0" },
      { itemId: "plastic_covering", foundationLineId: "chrome-0" },
    ]);
  });

  it("puts a one-eye option in the selected eye, preserving a second foundation", () => {
    make("netrunner", presetsFor("netrunner")[0]!.id, 7, "chrome");
    patch(haveNone(store()));
    for (const id of ["cybereye", "cybereye", "targeting_scope"]) {
      const added = putIn(store(), id, ["chrome-1"]);
      if ("why" in added) throw Error(added.why);
      patch(added.patch);
    }
    expect(chromeNow(store()).at(-1)?.foundationLineId).toBe("chrome-1");
    patch(takeOut(store(), "cybereye"));
    expect(chromeNow(store()).map((l) => l.itemId)).toEqual(["cybereye"]);
  });
});

describe("whoever the dice make", () => {
  it("goes on file, for every Role and every way of being it", () => {
    for (const roleId of ROLE_IDS)
      for (const way of presetsFor(roleId))
        for (let seed = 1; seed <= 6; seed += 1) {
          make(roleId, way.id, seed * 31);
          const at = `${roleId} ${way.id} ${seed}`;
          expect(furthest(store(), true), at).toBe("file");
          expect(inTheWay(store()), at).toEqual([]);

          const whole = asSaved(store());
          const { loadout, purse } = belongings(store());
          expect(whole.loadout, at).toEqual(loadout);
          const sheet = assembledFromState(whole);
          // What the page says is in their pocket is what the campaign opens with.
          expect(sheet.finance.eurobucks, at).toBe(leftIn(purse));
          expect(buildFromState(whole).lifestyleLocation, at).toBe(
            homeNow(store()).choice.location,
          );
          expect(sheet.humanity!.humanitySheet, at).toBeGreaterThan(0);
          expect(whole.name).toBe(whole.handle);
          // Two levels of the street's own Skill come on top of the points, and only there.
          const points = { method: "complete_package", entries: store().skills } as const;
          expect(validateSkillEntries(points).valid, at).toBe(true);
          expect(whole.skills).not.toEqual(store().skills);
        }
  });

  it("does not go on file with anything missing or anything made up", () => {
    const whole = store();
    const wrong: [string, Partial<ChargenState>][] = [
      ["meet", { castPlan: { seed: 7, picks: {} } }],
      ["who", { handle: "  " }],
      ["who", { sex: null }],
      ["role", { roleId: null }],
      ["numbers", { stats: { ...whole.stats, ref: 8, dex: 8, int: 8, will: 8 } }],
      ["skills", { skills: whole.skills.map((e) => ({ ...e, level: 6 })) }],
      ["skills", { skills: whole.skills.slice(1) }],
    ];
    for (const [page, change] of wrong) {
      const [first] = inTheWay({ ...whole, ...change });
      expect(first?.page, JSON.stringify(change).slice(0, 60)).toBe(page);
      expect(first!.why).not.toMatch(/undefined|null/);
    }
    expect(inTheWay({ ...BLANK, castPlan: whole.castPlan })[0]!.page).toBe("who");
  });
});

describe("in the chair", () => {
  it("takes a job, a piece on top of it, and back to nothing", () => {
    make("solo", presetsFor("solo")[0]!.id, 7, "chrome");
    expect(answered("chrome", store(), true)).toBe(false);
    const [soul] = jobsNow(store());
    patch(haveDone(store(), soul!));
    expect(jobsNow(store()).map((j) => j.done)).toEqual([true, false, false]);
    const before = weigh(store());
    const extra = putIn(store(), "light_tattoo");
    expect("patch" in extra).toBe(true);
    if ("patch" in extra) patch(extra.patch);
    expect(jobsNow(store()).some((j) => j.done)).toBe(false);
    expect(weigh(store()).spare).toBeLessThan(before.spare);
    patch(takeOut(store(), "light_tattoo"));
    expect(jobsNow(store())[0]!.done).toBe(true);
    patch(haveNone(store()));
    expect(chromeNow(store())).toEqual([]);
    expect(answered("chrome", store(), true)).toBe(true);
  });

  it("stops before there is nobody left, or nothing left to carry", () => {
    const why = new Set<string>();
    for (const { id } of CYBERWARE)
      for (let n = 0; n < 2; n += 1) {
        const did = putIn(store(), id);
        if ("patch" in did) patch(did.patch);
        else why.add(did.why.replace(/\d+/, "N"));
        expect(canWalk(weigh(store()))).toBe(true);
        expect(paidFor(store())).toBe(true);
      }
    expect([...why].some((w) => /short/.test(w))).toBe(true);
  });

  it("costs them something: some of what they read people with", () => {
    make("fixer", presetsFor("fixer")[0]!.id, 7, "chrome");
    const metal = jobsNow(store()).at(-1)!;
    expect(weigh(store(), metal.lines).toll.emp).toBeLessThan(store().stats.emp!);
  });
});

describe("the bag", () => {
  it("swaps one thing for another, and says what anything too dear is short of", () => {
    for (const slot of belongings(store()).slots)
      for (const swap of swapsFor(store(), slot.id)) {
        const did = pack(store(), slot.id, swap.id);
        expect(did === null, `${slot.id} ${swap.id}`).toBe(swap.short > 0);
        if (!did) continue;
        const then = belongings({ ...store(), ...did });
        expect(then.slots.find((s) => s.id === slot.id)!.in!.id).toBe(swap.id);
        expect(leftIn(then.purse)).toBeGreaterThanOrEqual(0);
      }
  });

  it("packs itself again when it is asked to", () => {
    patch(repack(store()));
    const first = belongings(store()).loadout;
    patch(pack(store(), "belt", "")!);
    expect(youOf(store()).kit).not.toBeNull();
    expect(belongings(store()).loadout).not.toEqual(first);
    patch(repack(store()));
    expect(belongings(store()).loadout).toEqual(first);
  });
});

describe("the full shelves", () => {
  it("shows everything with a picture, a price and something to say for itself", () => {
    for (const shelf of SHELVES) {
      const all = stockOn(shelf.id, store());
      expect(all.length, shelf.id).toBeGreaterThan(5);
      expect(new Set(all.map((s) => s.key)).size, shelf.id).toBe(all.length);
      for (const item of all) {
        const { itemId } = item.goods[0]!;
        expect(item.cost, item.name).toBeGreaterThan(0);
        expect(item.cost, item.name).toBeLessThanOrEqual(PURSE);
        // Clothes are drawn as the outfit they belong to.
        if (shelf.id !== "clothes") {
          expect(itemPictures(item.goods[0]!.kind, itemId).length, item.name).toBeGreaterThan(0);
          expect(whatItDoes(itemId), item.name).toBeTruthy();
        }
      }
    }
  });

  it("gives back exactly what it took", () => {
    make("solo", presetsFor("solo")[0]!.id, 7, "carry");
    patch({ ...haveNone(store()) });
    for (const shelf of SHELVES)
      for (const item of stockOn(shelf.id, store())) {
        const before = {
          bag: belongings(store()).loadout,
          left: leftIn(belongings(store()).purse),
        };
        const did = take(store(), item);
        if ("why" in did) {
          expect(did.why, item.name).toMatch(/Needs \d+eb more|one arm|You have it on/);
          continue;
        }
        const was = store();
        patch(did.patch);
        expect(haveOf(store(), item).taken, item.name).toBe(1);
        expect(paidFor(store()), item.name).toBe(true);
        patch(putBack(store(), item));
        expect(shelfNow(store()), item.name).toEqual([]);
        expect(leftIn(belongings(store()).purse), item.name).toBe(before.left);
        expect(belongings(store()).loadout, item.name).toEqual(before.bag);
        patch({ loadout: was.loadout, lifepath: was.lifepath });
      }
  });
});

describe("what is said in the chair", () => {
  it("fits a phone, in every voice there is", () => {
    const lines: string[] = [];
    const walk = (node: unknown): void => {
      if (typeof node === "string") lines.push(node);
      else if (node && typeof node === "object") Object.values(node).forEach(walk);
    };
    const { note: _, ...said } = chairVoices;
    walk(said);
    expect(lines.length).toBeGreaterThan(30);
    for (const line of lines) {
      if (!/\s/.test(line.trim())) continue;
      expect(line, line).not.toMatch(/\d|—/);
      expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(24);
    }
  });

  it("has words for every piece on the shelf", () => {
    for (const { id } of BODY_PARTS.flatMap((part) => chromeFor(part.id))) {
      expect(whatItDoes(id), id).toBeTruthy();
      expect(whatItDoes(id).split(/\s+/).length, id).toBeLessThanOrEqual(30);
    }
  });

  it("knows everybody on the board by then", () => {
    const people = peopleNow(store());
    for (const pin of ["friend", "enemy", "payer", "supplier"] as Pin[])
      expect(people[pin], pin).toBeTruthy();
  });
});
