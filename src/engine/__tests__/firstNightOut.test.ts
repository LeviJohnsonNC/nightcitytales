/**
 * The chair, the kit and the door: the lists are ours, so nothing but these tests says they
 * are any good. Every Role, every way it works and every job in the chair has to leave
 * somebody who can walk, shoot, not get shot, and do what they do for a living.
 */
import { describe, expect, it } from "vitest";
import doors from "@/data/rules/first-doors.json";
import {
  BODY_PARTS,
  CHAIR_LEAVES,
  chromeCost,
  chromeFor,
  chromeJobs,
  chromeToll,
  deriveStats,
  doorOf,
  doorsOffered,
  everyDoor,
  FIRST_HOMES,
  firstDoor,
  firstLoadout,
  fitAll,
  fitChrome,
  getCyberware,
  getStatTemplateRows,
  getWeapon,
  jobDone,
  KIT_SLOTS,
  kitFloor,
  leftIn,
  lineCost,
  OUTFITS,
  outfitTerms,
  partOf,
  presetsFor,
  PRESET_ROLES,
  PURSE,
  SHELF,
  suggestedHome,
  districtOfPlace,
  takeChrome,
  weaponSkillOf,
  type StatBlock,
} from "..";

/** Every Role, and every way there is of being one. */
const EVERYBODY = PRESET_ROLES.flatMap((roleId) =>
  presetsFor(roleId).map((way) => ({ roleId, way: way.id })),
);
const names = (lines: readonly { itemId: string }[]) => lines.map((l) => l.itemId);

describe("the chair", () => {
  it("has three jobs for every Role, each with the last one in it, and all of it goes in", () => {
    for (const roleId of PRESET_ROLES) {
      const jobs = chromeJobs(roleId);
      expect(jobs.map((j) => j.id)).toEqual(["soul", "some", "metal"]);
      let before: string[] = [];
      for (const job of jobs) {
        expect(job.adds.length, `${roleId} ${job.id}`).toBeGreaterThan(0);
        expect(job.items).toEqual([...before, ...job.adds]);
        const lines = fitAll(job.items);
        // A paired piece takes both legs; anything else went in as it was asked for.
        for (const id of job.items) expect(names(lines), `${roleId} ${job.id}`).toContain(id);
        expect(jobDone(roleId, lines)).toBe(job.id);
        before = job.items;
      }
    }
  });

  it("leaves enough of anybody, down to the worst throw of the dice there is", () => {
    for (const roleId of PRESET_ROLES)
      for (const row of Object.values(getStatTemplateRows(roleId))) {
        const { humanityMax } = deriveStats(row as unknown as StatBlock);
        const [soul, some] = chromeJobs(roleId).map(
          (job) => chromeToll(humanityMax, fitAll(job.items)).humanitySheet,
        );
        expect(soul, roleId).toBeGreaterThanOrEqual(CHAIR_LEAVES);
        expect(some, roleId).toBeGreaterThanOrEqual(CHAIR_LEAVES);
      }
  });

  it("keeps back a weapon they can use, something to stop a bullet and what their work needs", () => {
    for (const { roleId, way } of EVERYBODY)
      for (const job of chromeJobs(roleId)) {
        const lines = fitAll(job.items);
        const who = { roleId, way, chrome: names(lines) };
        expect(chromeCost(lines) + kitFloor(who), `${roleId} ${way} ${job.id}`).toBeLessThanOrEqual(
          PURSE,
        );
      }
  });

  it("knows where in somebody every piece on its shelf goes", () => {
    const all = BODY_PARTS.flatMap((part) => chromeFor(part.id).map((c) => [part.id, c.id]));
    expect(new Set(all.map(([, id]) => id)).size).toBe(all.length);
    for (const [part, id] of all) {
      expect(partOf(id!)).toBe(part);
      // A frame goes over muscle they already have, and says so rather than putting it in for them.
      const frame = id!.startsWith("implanted_linear_frame");
      if (frame)
        expect(fitChrome([], id!)).toMatchObject({ reason: expect.stringMatching(/needs/) });
      const fitted = fitChrome(
        frame ? fitAll(["grafted_muscle_bone_lace", "grafted_muscle_bone_lace"]) : [],
        id!,
      );
      expect(fitted.ok, id).toBe(true);
      if (!fitted.ok) continue;
      // Whatever it sits in came with it, and all of it comes out again.
      expect(names(fitted.lines)).toContain(id);
      const needs = getCyberware(id!).requires;
      if (needs) expect(names(fitted.lines), id).toContain(needs);
      const left = takeChrome(fitted.lines, id!);
      expect(names(left)).not.toContain(id);
    }
  });
});

describe("the kit", () => {
  const packed = (roleId: string, way: string, items: string[], outfit: string | null = null) =>
    firstLoadout({ roleId, way, lines: fitAll(items), outfit });

  it("is packed for how they work, and paid for, after any job and in any clothes", () => {
    for (const { roleId, way } of EVERYBODY)
      for (const items of [[], ...chromeJobs(roleId).map((j) => j.items)])
        for (const { id: outfit } of OUTFITS) {
          const { slots, purse, loadout } = packed(roleId, way, items, outfit);
          const clothes = outfitTerms(outfit, roleId).kind === "yours" ? 0 : purse.clothes;
          expect(purse.clothes).toBe(clothes);
          const room = PURSE - purse.chrome - purse.clothes;
          if (room < kitFloor({ roleId, way, chrome: items })) continue;
          const at = `${roleId} ${way} ${outfit}`;
          expect(leftIn(purse), at).toBeGreaterThanOrEqual(0);
          const inSlot = (id: string) => slots.find((s) => s.id === id)!.in;
          const gun = inSlot("hands")!.lines.find((l) => l.kind === "weapon")!;
          expect(getWeapon(gun.itemId).skill, at).toBe(weaponSkillOf(roleId, way));
          expect(inSlot("back"), at).not.toBeNull();
          expect(inSlot("trade"), at).not.toBeNull();
          const spent = loadout.lines
            .filter((l) => l.budget === "gear")
            .reduce((sum, l) => sum + lineCost(l), 0);
          expect(spent + leftIn(purse), at).toBe(PURSE);
        }
  });

  it("fills every slot there is for somebody who left the chair as they came", () => {
    for (const { roleId, way } of EVERYBODY) {
      const { slots } = packed(roleId, way, []);
      expect(slots.map((s) => s.id)).toEqual(KIT_SLOTS.map((s) => s.id));
      for (const slot of slots) {
        expect(slot.in, `${roleId} ${way} ${slot.id}`).not.toBeNull();
        expect(slot.options.length, `${roleId} ${slot.id}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("packs what was picked, leaves out what was emptied, and never spends what is not there", () => {
    const { slots } = packed("solo", presetsFor("solo")[0]!.id, []);
    for (const slot of slots)
      for (const option of slot.options) {
        const way = presetsFor("solo")[0]!.id;
        const picks = { [slot.id]: option.id };
        const after = firstLoadout({ roleId: "solo", way, lines: [], outfit: null, picks });
        expect(after.slots.find((s) => s.id === slot.id)!.in!.id).toBe(option.id);
        expect(leftIn(after.purse)).toBeGreaterThanOrEqual(0);
        const without = { ...picks, [slot.id]: "" };
        const empty = firstLoadout({
          roleId: "solo",
          way,
          lines: [],
          outfit: null,
          picks: without,
        });
        expect(empty.slots.find((s) => s.id === slot.id)!.in).toBeNull();
      }
  });
});

describe("the door", () => {
  it("is one of three anybody could be handed the key to", () => {
    for (const roleId of PRESET_ROLES)
      for (let seed = 1; seed < 60; seed += 1) {
        const three = doorsOffered({ roleId, seed });
        expect(three).toEqual(doorsOffered({ roleId, seed }));
        expect(new Set(three.map((d) => d.placeKey)).size).toBe(3);
        for (const door of three) expect(doorOf(roleId, door.choice)).toEqual(door);
        if (roleId === "exec") expect(three.every((d) => d.rent === 0)).toBe(true);
        else expect(three.map((d) => d.kind).sort()).toEqual([...FIRST_HOMES].sort());
        expect(three).toContain(firstDoor(three));
      }
  });

  it("is near where they grew up, when that is somewhere anybody can live", () => {
    const grewUp = "Ran on The Street, with no adult supervision.";
    const near = suggestedHome(grewUp)!.districts;
    for (let seed = 1; seed < 20; seed += 1) {
      const three = doorsOffered({ roleId: "solo", seed, grewUp });
      expect(three.some((d) => near.includes(districtOfPlace(d.placeKey)!.key))).toBe(true);
    }
  });

  it("knows what to say about every kind, and every one of them can be picked", () => {
    for (const roleId of ["solo", "exec"]) {
      const all = everyDoor(roleId);
      expect(all.length).toBeGreaterThan(3);
      for (const door of all) {
        expect(doors.kinds).toHaveProperty(door.kind);
        expect(doorOf(roleId, door.choice)?.placeKey).toBe(door.placeKey);
      }
    }
  });

  it("puts something on the shelf that the room has a shape for", () => {
    expect(SHELF.length).toBeGreaterThan(5);
    for (const thing of SHELF) expect(thing.stands, thing.value).toBeTruthy();
  });
});
