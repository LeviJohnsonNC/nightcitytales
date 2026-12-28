import { describe, expect, it } from "vitest";
import { judgeAction, type CapabilitySnapshot, type WeaponCapability } from "../index";

const pistol: WeaponCapability = {
  itemId: "heavy_pistol",
  name: "Heavy Pistol",
  melee: false,
  rof: 2,
  magazine: 8,
  roundsLoaded: 8,
  spareRounds: 20,
  rangeType: "pistol",
  damageDice: 3,
  broken: false,
};

const base: CapabilitySnapshot = {
  hp: 30,
  hpMax: 35,
  woundState: "none",
  incapacitated: false,
  eurobucks: 100,
  luck: 3,
  move: 6,
  weapons: [pistol],
  items: [{ itemId: "airhypo", name: "Airhypo", kind: "gear", quantity: 1 }],
  cyberware: [
    { itemId: "cybereye", name: "Cybereye", requires: null, prerequisiteMet: true },
    {
      itemId: "image_enhance",
      name: "Image Enhance",
      requires: "cybereye",
      prerequisiteMet: true,
    },
  ],
  roleAbility: { abilityId: "combat_awareness", abilityName: "Combat Awareness", rank: 4 },
  vehicle: null,
};

const snap = (patch: Partial<CapabilitySnapshot>): CapabilitySnapshot => ({ ...base, ...patch });

describe("judgeAction", () => {
  it("refuses an item they do not have and one that is used up", () => {
    const missing = judgeAction(base, { kind: "use_item", item: "grenade" });
    if (!missing.ok) expect(missing.code).toBe("item_not_possessed");
    const gone = judgeAction(snap({ items: [{ ...base.items[0]!, quantity: 0 }] }), {
      kind: "use_item",
      item: "airhypo",
    });
    // A zero-quantity line is dropped from the snapshot in practice; either
    // refusal is correct, but it must never be allowed.
    expect(gone.ok).toBe(false);
  });

  it("refuses spending resources they do not have", () => {
    const luck = judgeAction(base, { kind: "spend", resource: "luck", amount: 9 });
    if (!luck.ok) expect(luck.code).toBe("resource_unavailable");
    const cash = judgeAction(base, { kind: "spend", resource: "eurobucks", amount: 5000 });
    expect(cash.ok).toBe(false);
    expect(luck.ok).toBe(false);
  });

  it("refuses anything done with your hands while down", () => {
    const down = snap({ incapacitated: true });
    const v = judgeAction(down, { kind: "use_item", item: "airhypo" });
    if (!v.ok) expect(v.code).toBe("physically_incapable");
    expect(v.ok).toBe(false);
  });
});

describe("reloading", () => {
  const half: WeaponCapability = { ...pistol, roundsLoaded: 3, spareRounds: 20 };

  it("refuses a gun that is already full, in the words engine/reload.ts uses", () => {
    const v = judgeAction(snap({ weapons: [pistol] }), { kind: "reload", weapon: "heavy_pistol" });
    expect(v.ok).toBe(false);
    if (v.ok) throw new Error("unreachable");
    expect(v.code).toBe("resource_unavailable");
    expect(v.reason).toContain("already full");
  });

  it("refuses when there is nothing left to load", () => {
    const dry: WeaponCapability = { ...pistol, roundsLoaded: 0, spareRounds: 0 };
    const v = judgeAction(snap({ weapons: [dry] }), { kind: "reload", weapon: "heavy_pistol" });
    expect(v.ok).toBe(false);
    if (v.ok) throw new Error("unreachable");
    expect(v.reason).toContain("No spare rounds");
  });

  it("refuses a weapon they are not carrying, and a broken one", () => {
    expect(judgeAction(base, { kind: "reload", weapon: "sniper_rifle" }).ok).toBe(false);
    const broken = judgeAction(snap({ weapons: [{ ...half, broken: true }] }), {
      kind: "reload",
      weapon: "heavy_pistol",
    });
    expect(broken.ok).toBe(false);
    if (broken.ok) throw new Error("unreachable");
    expect(broken.code).toBe("weapon_broken");
  });
});
