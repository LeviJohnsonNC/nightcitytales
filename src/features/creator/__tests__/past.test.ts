/**
 * Act two's answers, as a draft holds them. The engine's own tests hold the numbers; these
 * hold the way in and out: whatever is answered in whatever order, what is left is a
 * character the game would save, with the people the campaign will go on to seed.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  dangerOf,
  fixerCandidates,
  generateCast,
  nightOf,
  ORIGINS,
  PINS,
  presetsFor,
  SAYINGS_PICKED,
  seededRng,
  getStatTemplateRow,
  statsThrown,
  STREET_LEVELS,
  validateCompletePackageStats,
  validateSkillEntries,
  WANTS,
  type Pin,
} from "@/engine";
import { castPlanFrom, lifepathTiesFrom } from "@/features/campaign/castSeeding";
import { generalLifepathComplete, readGeneralLifepath } from "@/features/chargen/lifepathState";
import { useChargenStore, type ChargenState } from "@/features/chargen/store";
import type { FullCharacter } from "@/lib/backend";
import { faceNow, lookLike, numbered, sitWith, walkIn, workAs, youOf } from "../answers";
import { again, decide, throwStats } from "../dice";
import {
  actOut,
  bornIn,
  byHand,
  faceAt,
  facesFor,
  nightNow,
  peopleNow,
  pinUp,
  saidNow,
  sayOf,
  skillsNow,
  wanting,
} from "../past";
import { baseLine, CARDS, lineNow, rewrite, unmarked } from "../readback";
import { ROLE_IDS } from "../roleCards";
import { ANSWERED, answered, askOf, nextPin } from "../scenes";
import { toldSoFar } from "../told";

const store = () => useChargenStore.getState();
const patch = (more: Partial<ChargenState>) => store().patch(more);
const rng = seededRng(19);
const showing = {
  role: "solo",
  photographed: true,
  developing: false,
  morning: false,
  filed: false,
  account: false,
  pin: null,
  came: false,
  back: false,
  card: 0,
};
const ID: { [P in Pin]: (face: never) => string } = {
  friend: (name: string) => name,
  enemy: (enemy: { name: string }) => enemy.name,
  payer: (payer: { id: string }) => payer.id,
  supplier: (shop: { id: string }) => shop.id,
};
const idOf = (pin: Pin, n: number) => ID[pin](facesFor(store())[pin][n] as never);

function sitDown(roleId = "medtech", seed = 41) {
  store().reset();
  patch({ method: "complete_package", castPlan: { seed, picks: {} } });
  patch(sitWith(store(), fixerCandidates(seed)[0]!));
  patch({ handle: "Ember", ...walkIn(store(), { sex: "female", age: 27 }) });
  store().selectRole(roleId);
  patch(workAs(store(), presetsFor(roleId)[0]!.id));
  patch(lookLike(store()));
}
/** Everything after the first picture, answered by hand. */
function answerAll({ from = ORIGINS[3]!.id, want = WANTS[2]!.id, who = 0 } = {}) {
  patch(bornIn(store(), from));
  for (const pin of PINS) patch(pinUp(store(), pin, idOf(pin, who)));
  patch(wanting(store(), want));
  patch(numbered(store(), { by: "points" }));
  for (const { id } of saidNow(store()).offered.slice(0, SAYINGS_PICKED)) patch(sayOf(store(), id));
}
function playOut(luck: () => number) {
  const night = nightOf(nightNow(store())!.soFar.id)!;
  while (nightNow(store())!.soFar.turns.length < night.beats.length)
    patch(actOut(store(), night, 0, luck).patch);
}
const saved = () =>
  ({
    lifepath: { general: { ...store().lifepath.general, castPlan: store().castPlan } },
  }) as unknown as FullCharacter;

beforeEach(() => sitDown());

describe("a character out of act two", () => {
  it("is one the game would save, whoever the dice make", () => {
    for (let round = 0; round < 30; round += 1)
      for (const roleId of ROLE_IDS) {
        store().reset();
        patch({ method: "complete_package", castPlan: { seed: round * 7 + 1, picks: {} } });
        for (const page of ANSWERED) {
          patch(decide(page, store(), rng).patch);
          if (page === "role") store().selectRole(roleId);
          expect(answered(page, store(), true), page).toBe(true);
        }
        const { stats, skills } = store();
        expect(validateSkillEntries({ method: "complete_package", entries: skills }).valid).toBe(
          true,
        );
        expect(stats).toEqual(statsThrown(roleId, youOf(store()).numbers!.dice!));
        expect(generalLifepathComplete(readGeneralLifepath(store().lifepath.general))).toEqual([]);

        const plan = castPlanFrom(saved())!;
        const cast = generateCast({ ...plan, ties: lifepathTiesFrom(saved()) });
        const { friend, enemy } = peopleNow(store());
        const sent = (role: string) => cast.find((m) => m.role === role)!.name;
        expect(sent("fixer")).toBe(plan.picks.fixer);
        expect(sent("friend")).toBe(friend);
        expect(sent("enemy")).toBe(enemy!.name);

        for (const card of CARDS) {
          const line = baseLine(card, store());
          expect(line).not.toMatch(/[{}]|undefined|null|—/);
          expect(line.split("**").length % 2, line).toBe(1);
          expect(unmarked(line).split(/\s+/).length, line).toBeLessThanOrEqual(36);
        }
        expect(toldSoFar(store(), true)).toHaveLength(ANSWERED.length);
      }
  });

  it("is one the game would save when every point is where the work wants it", () => {
    for (const roleId of ROLE_IDS)
      for (const way of presetsFor(roleId)) {
        sitDown(roleId);
        patch(workAs(store(), way.id));
        answerAll();
        expect(validateCompletePackageStats(store().stats).valid).toBe(true);
        expect(answered("numbers", store(), true)).toBe(true);
        expect(answered("skills", store(), true)).toBe(true);
      }
  });
});

describe("the people", () => {
  it("asks for one after another, and then for all of them", () => {
    const label = (pin: Pin | null) => askOf("people", store(), { ...showing, pin });
    expect(nextPin(store())).toBe("friend");
    expect(label("friend")).toEqual({ ready: false, label: "Pick a friend" });
    patch(pinUp(store(), "friend", idOf("friend", 0)));
    expect(label("friend")).toEqual({ ready: true, label: "Who wants you dead?" });
    for (const pin of PINS.slice(1)) patch(pinUp(store(), pin, idOf(pin, 1)));
    expect(label("supplier").label).toBe("Pin them up");
    expect(label(null).label).toBe("That's everybody");
  });

  it("makes the worst enemy the one with the most to give back", () => {
    const dangers = facesFor(store()).enemy.map((e) => e.danger);
    expect(new Set(dangers).size).toBe(dangers.length);
    for (const { name, danger } of facesFor(store()).enemy) {
      patch(pinUp(store(), "enemy", name));
      expect(peopleNow(store()).enemy).toEqual({ name, danger });
      expect(dangerOf(danger).says).toBeTruthy();
    }
  });

  it("lets go of a second fixer who turns out to be the first", () => {
    answerAll();
    const { payer } = peopleNow(store());
    expect(payer?.kind).toBe("fixer");
    patch(sitWith(store(), payer!.name));
    expect(peopleNow(store()).payer).toBeNull();
    expect(nextPin(store())).toBe("payer");
  });
});

describe("the numbers and the Skills", () => {
  it("keeps whatever a reroll comes to, and there are only so many", () => {
    patch(numbered(store(), { by: "dice" }));
    expect(askOf("numbers", store(), showing)).toEqual({ ready: true, label: "Throw all ten" });
    patch(decide("numbers", store(), rng).patch);
    const first = { ...store().stats };
    expect(first).toEqual(statsThrown("medtech", youOf(store()).numbers!.dice!));
    // Pressing the dice again is not another throw.
    expect(decide("numbers", store(), rng).dice).toEqual([]);
    for (const stat of ["int", "body"] as const) {
      patch(again(store(), stat, rng)!.patch);
      const face = youOf(store()).numbers!.dice![stat].at(-1)!;
      expect(store().stats[stat]).toBe(getStatTemplateRow("medtech", face)[stat]);
    }
    expect(again(store(), "ref", rng)).toBeNull();
  });

  it("throws them one at a time, or whatever is left all together", () => {
    patch(numbered(store(), { by: "dice" }));
    const one = throwStats(store(), rng, "body");
    expect(one.dice.map((d) => d.label)).toEqual(["BODY"]);
    patch(one.patch);
    expect(Object.keys(store().stats)).toEqual(["body"]);
    expect(answered("numbers", store(), true)).toBe(false);
    expect(askOf("numbers", store(), showing)).toEqual({ ready: true, label: "Throw the other 9" });
    // It is not thrown twice by pressing it again: that is what a reroll is for.
    expect(throwStats(store(), rng, "body").dice).toEqual([]);
    expect(again(store(), "int", rng)).toBeNull();
    const { body } = store().stats;
    const rest = decide("numbers", store(), rng);
    expect(rest.dice).toHaveLength(9);
    patch(rest.patch);
    expect(store().stats.body).toBe(body);
    expect(answered("numbers", store(), true)).toBe(true);
  });

  it("keeps the dice and the points apart, and neither is lost by looking at the other", () => {
    patch(numbered(store(), { by: "points" }));
    const points = { ...store().stats };
    patch(decide("numbers", store(), rng).patch);
    const dice = { ...store().stats };
    patch(numbered(store(), { by: "points" }));
    expect(store().stats).toEqual(points);
    patch(numbered(store(), { by: "dice" }));
    expect(store().stats).toEqual(dice);
  });

  it("reads the same dice on the new table when the Role changes", () => {
    patch(decide("numbers", store(), rng).patch);
    const { dice } = youOf(store()).numbers!;
    store().selectRole("netrunner");
    patch(workAs(store(), presetsFor("netrunner")[1]!.id));
    expect(youOf(store()).numbers!.dice).toEqual(dice);
    expect(store().stats).toEqual(statsThrown("netrunner", dice!));
  });

  it("does not undo a point moved by hand because the same work was tapped again", () => {
    answerAll();
    expect(byHand(store())).toBe(false);
    const [first, ...rest] = store().skills.filter((e) => e.level > 2);
    patch({
      skills: store().skills.map((e) => (e === first ? { ...e, level: e.level - 1 } : e)),
    });
    expect(rest.length).toBeGreaterThan(0);
    expect(byHand(store())).toBe(true);
    const moved = store().skills;
    patch(workAs(store(), youOf(store()).way!));
    expect(store().skills).toBe(moved);
    expect(askOf("skills", store(), showing).label).toMatch(/^Spend \d more$/);
  });

  it("teaches the street's Skill on top of the points", () => {
    answerAll({ from: "combat_zone" });
    const sum = (list: { level: number }[]) => list.reduce((n, e) => n + e.level, 0);
    expect(sum(skillsNow(store())) - sum(store().skills)).toBe(STREET_LEVELS);
  });

  it("takes a fourth saying in place of the first", () => {
    const { offered } = saidNow(store());
    for (const { id } of offered.slice(0, 4)) patch(sayOf(store(), id));
    expect(saidNow(store()).picked.map((s) => s.id)).toEqual(offered.slice(1, 4).map((s) => s.id));
  });
});

describe("the bad night", () => {
  it("leaves a scar on the morning's picture and never on the one before it", () => {
    answerAll();
    const before = faceNow(store());
    playOut(() => 0);
    expect(youOf(store()).night!.turns.map((t) => t.won)).toEqual([false, false, null]);
    expect(faceAt(store(), "door")).toEqual(before);
    expect(faceAt(store(), "morning").scar).not.toBe(before.scar);
    expect(baseLine("night", store())).toMatch(/a scar\*\* and a \*\*\d+eb\*\* bill/);
  });

  it("stays played, whatever is changed after it", () => {
    answerAll();
    playOut(rng);
    const { night } = youOf(store());
    expect(decide("night", store(), rng)).toEqual({ dice: [], patch: {} });
    patch(pinUp(store(), "enemy", idOf("enemy", 2)));
    patch(bornIn(store(), "towers"));
    expect(youOf(store()).night).toEqual(night);
    expect(answered("night", store(), true)).toBe(true);
  });
});

describe("reading it back", () => {
  it("keeps their words until the answer under them changes", () => {
    answerAll();
    const was = baseLine("from", store());
    patch(rewrite(store(), "from", "  I don't talk about it.  "));
    expect(lineNow("from", store())).toBe("I don't talk about it.");
    patch(bornIn(store(), "towers"));
    expect(lineNow("from", store())).toBe(baseLine("from", store()));
    expect(lineNow("from", store())).not.toBe(was);
  });

  it("leaves a struck line out of the story, and can put it back", () => {
    answerAll();
    const pages = () => toldSoFar(store(), true).map((t) => t.page);
    patch(rewrite(store(), "want", null));
    expect(lineNow("want", store())).toBeNull();
    expect(pages()).not.toContain("want");
    patch(rewrite(store(), "want"));
    expect(pages()).toContain("want");
  });
});
