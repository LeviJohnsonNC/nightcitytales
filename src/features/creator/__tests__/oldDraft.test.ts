/**
 * Somebody begun before, back in the chair. Whatever was rolled, bought or picked is still
 * there, the scenes with nothing in them are asked, and somebody on file comes apart into the
 * same answers that made them.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  EMPTY_LIFESTYLE,
  EMPTY_LOADOUT,
  getStatTemplateRow,
  leftIn,
  matchingPreset,
  presetEntries,
  presetsFor,
  PURSE,
  readTenDice,
  seededRng,
  STAT_ORDER,
  type CartLine,
  type CreationMethod,
  type StatBlock,
} from "@/engine";

vi.mock("@/lib/backend", () => ({ saveCompleteCharacter: vi.fn() }));

import { savePayload } from "@/features/chargen/saveCharacter";
import { assembledFromState, buildFromState } from "@/features/chargen/sheetModel";
import { BLANK, draftPayload, useChargenStore, type ChargenState } from "@/features/chargen/store";
import { draftStateFromCharacter, stateFromCharacter } from "@/features/roster/characterState";
import type { FullCharacter } from "@/lib/backend";
import { workAs, youOf } from "../answers";
import { decide } from "../dice";
import { inTheWay } from "../gate";
import { reopened } from "../oldDraft";
import { ROLE_IDS } from "../roleCards";
import { ANSWERED, furthest } from "../scenes";
import { asSaved, belongings, chromeNow, shelfNow } from "../street";

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const bought = (kind: CartLine["kind"], itemId: string, more: Partial<CartLine> = {}) => ({
  ...{
    lineId: `l-${itemId}-${more.location ?? ""}`,
    kind,
    itemId,
    qty: 1,
    budget: "gear" as const,
  },
  ...more,
});
const POINTS = {
  ...{ int: 6, ref: 8, dex: 7, tech: 5, cool: 6 },
  ...{ will: 6, luck: 5, move: 6 },
};
const SPENT = { ...POINTS, body: 7, emp: 6 } as StatBlock;

/** A draft as the creator before this one kept it. */
function old(method: CreationMethod | null, more: Record<string, unknown> = {}) {
  const roleId = "solo";
  return json({
    draftId: "draft-old",
    step: "gear",
    method,
    roleId,
    roleAbility: { id: "combat_awareness", name: "Combat Awareness", rank: 4 },
    name: "Vic Salas",
    handle: "Static",
    pronouns: "she/her",
    age: 33,
    selfDescription: "",
    portrait: null,
    portraitPath: null,
    portraitTakes: ["u/a.png"],
    portraitGenerations: 2,
    stats: SPENT,
    statRolls: { row: null, rows: {} },
    skills: presetEntries({
      method: "complete_package",
      roleId,
      preset: presetsFor(roleId)[1]!,
    }),
    lifepath: { general: { entries: {}, friends: [], enemies: [], tragicLove: [] } },
    loadout: EMPTY_LOADOUT,
    lifestyle: EMPTY_LIFESTYLE,
    visited: ["fixer"],
    rollLog: [],
    background: "Woven.",
    castPlan: { seed: 41, picks: { fixer: "Kit Mwangi" } },
    statRerollsUsed: 1,
    ...more,
  });
}

describe("a draft from the creator before", () => {
  it("keeps who they are, how they work and the points they spent", () => {
    const state = reopened(old("complete_package"), 1);
    expect(state).toMatchObject({
      method: "complete_package",
      roleId: "solo",
      name: "Vic Salas",
      handle: "Static",
      sex: "female",
      age: 33,
      stats: SPENT,
      portraitGenerations: 2,
      castPlan: { seed: 41, picks: { fixer: "Kit Mwangi" } },
    });
    expect(youOf(state)).toMatchObject({ way: presetsFor("solo")[1]!.id });
    expect(youOf(state).numbers).toMatchObject({ by: "points", points: SPENT });
    expect(state).not.toHaveProperty("background");
    expect(state).not.toHaveProperty("visited");
    // The first thing nobody ever asked them.
    expect(furthest(state, true)).toBe("from");
    expect(furthest(state, false)).toBe("look");
  });

  it("keeps every number that was rolled, whichever way it was rolled", () => {
    const row = getStatTemplateRow("solo", 7);
    const rat = reopened(old("streetrat", { stats: row, statRolls: { row: 7, rows: {} } }), 1);
    expect(rat.stats).toEqual(row);
    expect(youOf(rat).numbers!.by).toBe("dice");

    const rows = Object.fromEntries(STAT_ORDER.map((stat, i) => [stat, (i % 10) + 1]));
    const stats = Object.fromEntries(
      STAT_ORDER.map((stat) => [stat, getStatTemplateRow("solo", rows[stat]!)[stat]]),
    );
    const runner = reopened(old("edgerunner", { stats, statRolls: { row: null, rows } }), 1);
    expect(runner.stats).toEqual(stats);
    expect(readTenDice(youOf(runner).numbers!.dice)).toEqual(youOf(runner).numbers!.dice);
    // Rolled before the creator wrote down which face it was.
    const lost = reopened(old("edgerunner", { stats, statRolls: undefined }), 1);
    expect(lost.stats).toEqual(stats);
  });

  it("asks again for numbers that were never finished", () => {
    const half = reopened(old("complete_package", { stats: { int: 8 } }), 1);
    expect(half.stats).toEqual({});
    expect(youOf(half).numbers).toBeNull();
    expect(youOf(reopened(old("edgerunner", { stats: { int: 4 } }), 1)).numbers).toBeNull();
  });

  it("keeps what they bought: what this kit would have given them, and the rest off the shelves", () => {
    const eye = bought("cyberware", "cybereye");
    const state = reopened(
      old("complete_package", {
        loadout: {
          packageChoices: {},
          lines: [
            eye,
            bought("cyberware", "low_light_infrared_uv", { foundationLineId: eye.lineId }),
            bought("armor", "light_armorjack", { location: "head", currentSp: 11 }),
            bought("armor", "light_armorjack", { location: "body", currentSp: 11 }),
            bought("gear", "binoculars", { qty: 3 }),
            bought("weapon", "bows_crossbows"),
            bought("fashion", "leisurewear.top", { budget: "fashion" }),
          ],
        },
      }),
      1,
    );
    expect(chromeNow(state).map((l) => [l.lineId, l.itemId, l.foundationLineId])).toEqual([
      ["chrome-0", "cybereye", null],
      ["chrome-1", "low_light_infrared_uv", "chrome-0"],
    ]);
    const { slots, loadout, purse } = belongings(state);
    expect(slots.find((s) => s.id === "back")!.in!.lines[0]!.itemId).toBe("light_armorjack");
    expect(slots.find((s) => s.id === "trade")!.in!.lines[0]!.itemId).toBe("binoculars");
    expect(slots.find((s) => s.id === "hands")!.in).toBeNull();
    expect(shelfNow(state).map((l) => [l.itemId, l.qty])).toEqual([
      ["binoculars", 2],
      ["bows_crossbows", 1],
    ]);
    const have = (id: string) =>
      loadout.lines.filter((l) => l.itemId === id).reduce((sum, l) => sum + l.qty, 0);
    expect(have("light_armorjack")).toBe(2);
    expect(have("binoculars")).toBe(3);
    expect(leftIn(purse)).toBeLessThan(PURSE);
  });

  it("packs somebody again who was handed a Role's own kit", () => {
    const lines = [bought("gear", "glow_stick", { qty: 4, budget: "gear" })];
    const loadout = { packageChoices: { "gear.0": "Agent" }, lines };
    const state = reopened(old("streetrat", { loadout }), 1);
    expect(youOf(state).kit).toBeNull();
    expect(state.loadout.packageChoices).toEqual({});
    expect(shelfNow(state)).toMatchObject([{ itemId: "glow_stick", qty: 4 }]);
  });

  it("goes on with the picture they had, as a picture of them", () => {
    const state = reopened(old("complete_package", { portraitPath: "u/face.png" }), 1);
    expect(state.portraitPath).toBe("u/face.png");
    expect(state.sitting).toMatchObject({ moment: "file", painted: true });
    expect(state.likeness).not.toBeNull();
    expect(furthest(state, true)).toBe("from");
  });

  it("makes something of anything, and the same thing of it twice", () => {
    for (const raw of [null, 4, "no", {}, { roleId: "wizard", castPlan: 9 }, old(null)]) {
      const state = reopened(raw, 77);
      expect(state.castPlan).toBeTruthy();
      expect(() => furthest(state, true)).not.toThrow();
      // Which draft it is stays with the row it was kept in.
      const { draftId: _, ...kept } = state;
      expect(reopened(json(draftPayload(state)), 5)).toMatchObject(kept);
    }
    expect(reopened({}, 77).castPlan).toEqual({ seed: 77, picks: {} });
    expect(reopened({ roleId: "wizard" }, 77).roleId).toBeNull();
  });
});

// ── On file ──────────────────────────────────────────────────────────────

const store = () => useChargenStore.getState();
function make(roleId: string, way: string, seed: number): ChargenState {
  const rng = seededRng(seed);
  store().reset();
  store().patch({ method: "complete_package", castPlan: { seed, picks: {} } });
  for (const page of ANSWERED) {
    store().patch(decide(page, store(), rng).patch);
    if (page === "role") store().selectRole(roleId);
    if (page === "way") store().patch(workAs(store(), way));
  }
  return { ...store() };
}
/** Somebody saved, as the database hands them back. */
function onFile(state: ChargenState): FullCharacter {
  const whole = asSaved(state);
  const saved = json(savePayload(whole, buildFromState(whole), assembledFromState(whole)));
  return {
    character: { id: "c1", ...saved.character },
    stats: saved.stats,
    skills: saved.skills,
    roleAbility: saved.role_ability,
    gear: saved.gear.map((g, i) => ({ id: `g${i}`, ...g })),
    cyberware: saved.cyberware.map((c) => ({
      ...c,
      id: c.key,
      foundational_for: c.foundation_key,
    })),
    lifepath: saved.lifepath,
    finance: saved.finance,
  } as unknown as FullCharacter;
}
const inBag = (state: ChargenState) =>
  belongings(state)
    .loadout.lines.map((l) => [l.itemId, l.qty, l.variant ?? "", l.location ?? ""].join(" "))
    .sort();

describe("somebody on file, made over", () => {
  beforeEach(() => store().reset());

  it("comes apart into the answers that made them, for every Role and every way", () => {
    for (const roleId of ROLE_IDS)
      for (const way of presetsFor(roleId))
        for (const seed of [3, 58]) {
          const at = `${roleId} ${way.id} ${seed}`;
          const made = make(roleId, way.id, seed);
          const again = reopened(json(draftPayload(draftStateFromCharacter(onFile(made)))), 1);
          expect(inTheWay(again), at).toEqual([]);
          for (const key of ["stats", "sex", "age", "handle", "castPlan", "roleId"] as const)
            expect(again[key], `${at} ${key}`).toEqual(made[key]);
          expect(youOf(again).numbers, at).toEqual(youOf(made).numbers);
          expect(inBag(again), at).toEqual(inBag(made));
          expect(leftIn(belongings(again).purse), at).toBe(leftIn(belongings(made).purse));
          // The street taught them those two levels, so they are not paid for twice.
          const levels = (state: ChargenState) =>
            asSaved(state)
              .skills.map((e) => `${e.skillId} ${e.specialization ?? ""} ${e.level}`)
              .sort();
          expect(levels(again), at).toEqual(levels(made));
          expect(again.lifestyle, at).toMatchObject({ placeKey: asSaved(made).lifestyle.placeKey });
          expect(again.name, at).toBe("");
          expect(again.page).toBe("file");
        }
  });

  it("puts nobody on file with the file's own notes inside their Lifepath twice", () => {
    const [way] = presetsFor("tech");
    const { general } = draftStateFromCharacter(onFile(make("tech", way!.id, 9))).lifepath;
    expect(Object.keys(general)).not.toEqual(expect.arrayContaining(["castPlan"]));
    for (const key of ["castPlan", "identity", "likeness"]) expect(general).not.toHaveProperty(key);
  });

  it("goes on with somebody made the old way, from the first thing they were never asked", () => {
    const before = reopened(old("complete_package"), 1);
    const file = {
      character: { id: "c2", name: "Vic", handle: "Static", role: "solo" },
      stats: { ...SPENT, emp: 4, emp_max: SPENT.emp },
      skills: before.skills.map((e) => ({ ...e, skill_id: e.skillId })),
      ...{ roleAbility: null, gear: [], cyberware: [], finance: null },
      lifepath: { general: { entries: {}, identity: { sex: "male", age: 40 } } },
    } as unknown as FullCharacter;
    file.character.creation_method = "complete_package";
    const again = reopened(json(draftPayload(draftStateFromCharacter(file))), 1);
    expect(again).toMatchObject({ sex: "male", age: 40, stats: SPENT, handle: "Static" });
    expect(furthest(again, true)).toBe("meet");
    // The saved one is still read as it was made.
    expect(stateFromCharacter(file).method).toBe("complete_package");
    const { skills } = again;
    expect(
      matchingPreset({ method: "complete_package", roleId: "solo", entries: skills }),
    ).toBeTruthy();
  });

  it("starts from nobody at all when there is nothing there", () => {
    expect(reopened(BLANK, 3)).toMatchObject({ roleId: null, stats: {}, castPlan: { seed: 3 } });
  });
});
