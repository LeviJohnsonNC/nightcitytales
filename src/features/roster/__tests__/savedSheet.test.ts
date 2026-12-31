import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { assembleCharacter, EMPTY_LOADOUT, type CharacterBuild } from "@/engine";
import { BASE_FACE } from "@/engine/likeness";
import roles from "@/data/rules/roles.json";
import type { CharacterCyberware, FullCharacter } from "@/lib/backend";
import { savePayload } from "@/features/chargen/saveCharacter";
import { BLANK } from "@/features/chargen/store";
import { installedChrome, pinnedSkills, savedSheet, scanItems } from "../sheet/saved";
import { prepare } from "../sheet/scan/anatomy";
import {
  inspection,
  labelsFor,
  markersFor,
  projection,
  wideCamera,
} from "../sheet/scan/projection";

vi.mock("@/lib/backend", () => ({ saveCompleteCharacter: vi.fn() }));

function installed(
  item_id: string,
  id = item_id,
  foundational_for: string | null = null,
): CharacterCyberware {
  return {
    character_id: "saved",
    id,
    item_id,
    foundational_for,
    humanity_loss_rolled: null,
    install_location: null,
  };
}

const stats = {
  int: 6,
  ref: 6,
  dex: 7,
  tech: 7,
  cool: 6,
  will: 4,
  luck: 7,
  move: 6,
  body: 7,
  emp: 6,
};

/** The same package conversion as a completed save, with local ids standing
 * in for the ones the transaction normally assigns. */
function roundTrip(roleId: string, method: CharacterBuild["method"]) {
  const build: CharacterBuild = {
    roleId,
    method,
    name: "Zero",
    handle: "Zero",
    pronouns: "",
    selfDescription: "",
    roleAbility: null,
    portraitId: null,
    loadout: EMPTY_LOADOUT,
    stats,
    skills: [],
    lifestyleLocation: null,
  };
  const initial = assembleCharacter(build);
  const payload = savePayload(
    { ...BLANK, name: build.name, roleId, method, stats },
    build,
    initial,
  );
  const data = {
    ...payload,
    character: { ...payload.character, id: "saved" },
    roleAbility: null,
    cyberware: payload.cyberware.map((c) => ({
      ...c,
      id: c.key,
      foundational_for: c.foundation_key,
    })),
    gear: payload.gear.map((g, i) => ({ ...g, id: "gear-" + i })),
  } as unknown as FullCharacter;
  return { data, initial };
}

describe("the saved sheet", () => {
  it.each(Object.keys(roles.roles))("reads the %s fixed package exactly once", (role) => {
    const { data, initial } = roundTrip(role, "streetrat");
    const before = structuredClone(data);
    const file = savedSheet(data);
    expect(file.gear.length).toBe(data.gear.length);
    expect(file.implants.length + file.unmatched.length).toBe(data.cyberware.length);
    expect(file.vitals.lost).toBe(initial.humanity?.humanityLost);
    expect(file.vitals.emp).toBe(data.stats?.emp);
    expect(file.sheet.humanity).toEqual(initial.humanity);
    expect(file.sheet.finance.eurobucks).toBe(data.finance?.eurobucks);
    expect(
      file.sheet.packageWeaponsArmor.length + file.sheet.weapons.length + file.sheet.armor.length,
    ).toBeLessThanOrEqual(data.gear.length);
    expect(data).toEqual(before);
  });

  it("retains the filed values, including zero, when they differ from creation defaults", () => {
    const { data } = roundTrip("netrunner", "complete_package");
    Object.assign(data.stats!, { hp_current: 0, humanity_current: 46, emp: 4, emp_max: 6 });
    Object.assign(data.finance!, { eurobucks: 0, improvement_points: 120 });
    data.skills = [
      { skill_id: "conversation", level: 5, specialization: null },
    ] as FullCharacter["skills"];
    data.cyberware = [
      installed("Neural Link", "n"),
      installed("Sandevistan"),
      installed("skinwatch"),
      installed("Techhair"),
    ];
    const file = savedSheet(data);
    expect(file).toMatchObject({
      cash: 0,
      ip: 120,
      vitals: { hp: 0, emp: 4, humanity: 46, lost: 14 },
    });
    expect(file.skills[0]).toMatchObject({ stat: "emp", base: 9 });
    expect(file.sheet.skillsByCategory[0]?.lines).toEqual(file.skills);
    expect(file.implants.find((c) => c.id === "n")?.capacity).toMatchObject({ used: 1, slots: 5 });
    expect(file.implants.find((c) => c.id === "Sandevistan")?.foundational_for).toBe("n");
    expect(
      file.sheet.cyberware.flatMap((c) => c.installs).find((c) => c.lineId === "n")?.options,
    ).toHaveLength(1);
  });

  it("keeps older printed labels and unknown entries out of the rules without hiding them", () => {
    const { data } = roundTrip("solo", "edgerunner");
    data.gear = [
      {
        id: "a",
        item_id: "Light Armorjack Head Armor",
        slot: "package:weaponsArmor",
        quantity: 1,
        current_sp: 5,
      },
      { id: "b", item_id: "Basic Ammunition x30", slot: "package:gear", quantity: 1 },
      { id: "c", item_id: "Retired item", slot: "gear", quantity: 2 },
      { id: "d", item_id: "Urban Flash: Jacket", slot: "package:outfit", quantity: 1 },
    ] as FullCharacter["gear"];
    data.cyberware = [
      { ...installed("Legacy optic"), install_location: "Clinic", humanity_loss_rolled: 3 },
    ];
    data.skills = [{ skill_id: "obsolete", level: 3 }] as FullCharacter["skills"];
    const file = savedSheet(data);
    expect(file.gear[0]).toMatchObject({ kind: "armor", location: "head", currentSp: 5 });
    expect(file.gear[1]).toMatchObject({ kind: "ammunition", count: 30 });
    expect(file.gear[2]).toMatchObject({ name: "Retired item", count: 2, item: null });
    expect(file.gear[3]).toMatchObject({ kind: "fashion" });
    expect(file.unmatched).toEqual(["Legacy optic"]);
    expect(file.vitals.lost).toBe(3);
    expect(file.unknownSkills).toHaveLength(1);
  });

  it("remembers the requested order including an intentionally empty pin list", () => {
    const { data } = roundTrip("solo", "complete_package");
    data.skills = ["brawling", "evasion", "athletics", "stealth", "basic_tech", "perception"].map(
      (skill_id, i) => ({ skill_id, level: i + 1, specialization: null }),
    ) as FullCharacter["skills"];
    const { skills } = savedSheet(data);
    const best = pinnedSkills(skills, undefined);
    expect(best).toHaveLength(5);
    expect(best.map((s) => s.base)).toEqual(best.map((s) => s.base).sort((a, b) => b! - a!));
    expect(pinnedSkills(skills, [])).toEqual([]);
    expect(
      pinnedSkills(skills, ["stealth", "gone", "stealth", "evasion"]).map((s) => s.key),
    ).toEqual(["stealth", "evasion"]);
  });
});

describe("the anatomical scan", () => {
  it("follows the saved side and parent even with the option listed first, never guessing between eyes", () => {
    const rows = [
      installed("targeting_scope", "a", "right"),
      installed("cybereye", "right"),
      installed("cybereye", "left"),
      installed("targeting_scope", "loose"),
    ];
    const items = scanItems(installedChrome(rows).installed, { eye: "left" });
    expect(items.find((i) => i.id === "a")?.side).toBe("right");
    expect(items.find((i) => i.id === "loose")?.side).toBeUndefined();
    expect(items.find((i) => i.id === "loose")?.foundational_for).toBeNull();
    expect(scanItems(installedChrome(rows.reverse()).installed, { eye: "left" })).toEqual(items);
  });

  it("decodes the shipped geometry and rejects an incomplete model", () => {
    const bytes = gunzipSync(readFileSync("public/models/scan.bin"));
    const model = prepare(Uint8Array.from(bytes).buffer, { ...BASE_FACE, hair: "mohawk" });
    expect(model.vertices.length % 7).toBe(0);
    expect(model.triangles.length % 3).toBe(0);
    expect(model.vertices.length).toBeGreaterThan(10000);
    expect(model.triangles.length).toBeGreaterThan(10000);
    expect(model.hair.length).toBeGreaterThan(0);
    expect(model.vertices.every(Number.isFinite)).toBe(true);
    expect(() => prepare(new ArrayBuffer(20), BASE_FACE)).toThrow();
  });

  it("keeps each hotspot on its projected site, with the focused implant in the middle", () => {
    const items = scanItems(
      installedChrome(
        ["neural_link", "techhair", "sandevistan", "skinwatch", "cyberleg"].map((id) =>
          installed(id),
        ),
      ).installed,
      {},
    );
    const markers = markersFor(items, BASE_FACE);
    const size = { width: 350, height: 500 };
    const wide = projection(size, wideCamera(markers));
    expect(labelsFor(markers, undefined, wide, size)).toHaveLength(markers.length);
    for (const m of markers) {
      const view = projection(size, inspection(m.site));
      const point = view.point(m.site.at);
      expect(point.x).toBeCloseTo(size.width / 2);
      expect(point.y).toBeCloseTo(size.height / 2);
      const [x, y, z] = m.site.at;
      const v = wide.matrix;
      expect(wide.point(m.site.at).x).toBeCloseTo(
        ((v[0]! * x + v[8]! * z + v[12]! + 1) * size.width) / 2,
        3,
      );
      expect(wide.point(m.site.at).y).toBeCloseTo(((1 - v[5]! * y - v[13]!) * size.height) / 2, 3);
    }
  });
  it("gives the selected implant priority in a crowded cluster", () => {
    const rows = Array.from({ length: 28 }, (_, i) => installed("targeting_scope", String(i)));
    const markers = markersFor(scanItems(installedChrome(rows).installed, {}), BASE_FACE);
    const size = { width: 292, height: 295 };
    const labels = labelsFor(markers, "27", projection(size, wideCamera(markers)), size);
    expect(labels[0]?.id).toBe("27");
    expect(labels).toHaveLength(1);
  });
  it.each([
    { width: 292, height: 327 },
    { width: 390, height: 480 },
    { width: 540, height: 660 },
  ])("separates callouts around the selected point at $width px", (size) => {
    const rows = [
      "neural_link",
      "sandevistan",
      "skinwatch",
      "techhair",
      "light_tattoo",
      "cyberarm",
      "cyberleg",
      "cybereye",
      "cyberaudio_suite",
      "wolvers",
    ].map((id) => installed(id));
    const markers = markersFor(scanItems(installedChrome(rows).installed, {}), BASE_FACE);
    const labels = labelsFor(markers, "neural_link", projection(size, wideCamera(markers)), size);
    expect(labels.map((l) => l.id)).toContain("sandevistan");
    expect(labels.map((l) => l.id)).toContain("cyberleg");
    for (const l of labels) {
      expect(l.labelY).toBeGreaterThanOrEqual(22);
      expect(l.labelY).toBeLessThanOrEqual(size.height - 22);
      expect(
        labels.some(
          (a) => a.id !== l.id && l.left === a.left && Math.abs(a.labelY - l.labelY) < 43.99,
        ),
      ).toBe(false);
    }
  });
});
