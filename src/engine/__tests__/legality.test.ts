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
  targets: [
    { key: "scav_1", id: "c1", name: "Scav", distance: 12, defeated: false, perceivable: true },
  ],
  turn: {
    inCombat: true,
    actionUsed: false,
    shotsThisRound: 0,
    shotWeaponId: null,
    metresMoved: 0,
    move: 6,
  },
  failedAttempts: [],
};

const snap = (patch: Partial<CapabilitySnapshot>): CapabilitySnapshot => ({ ...base, ...patch });

describe("judgeAction", () => {
  it("allows a normal shot", () => {
    expect(judgeAction(base, { kind: "attack", targetKey: "scav_1", distance: 12 }).ok).toBe(true);
  });

  it("refuses firing an empty weapon", () => {
    const v = judgeAction(snap({ weapons: [{ ...pistol, roundsLoaded: 0 }] }), {
      kind: "attack",
      targetKey: "scav_1",
      distance: 12,
      weapon: "heavy_pistol",
    });
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.code).toBe("weapon_empty");
  });

  it("refuses a broken weapon", () => {
    const v = judgeAction(snap({ weapons: [{ ...pistol, broken: true }] }), {
      kind: "attack",
      targetKey: "scav_1",
      distance: 12,
      weapon: "heavy_pistol",
    });
    if (!v.ok) expect(v.code).toBe("weapon_broken");
    expect(v.ok).toBe(false);
  });

  it("refuses more attacks than the weapon's ROF", () => {
    const v = judgeAction(
      snap({
        turn: { ...base.turn, shotsThisRound: 2, shotWeaponId: "heavy_pistol", actionUsed: true },
      }),
      { kind: "attack", targetKey: "scav_1", distance: 12, weapon: "heavy_pistol" },
    );
    if (!v.ok) expect(v.code).toBe("rof_exceeded");
    expect(v.ok).toBe(false);
  });

  it("refuses a target beyond the weapon's printed range", () => {
    const v = judgeAction(base, {
      kind: "attack",
      targetKey: "scav_1",
      distance: 2000,
      weapon: "heavy_pistol",
    });
    if (!v.ok) expect(v.code).toBe("out_of_range");
    expect(v.ok).toBe(false);
  });

  it("refuses a melee swing at a target across the room", () => {
    const bat: WeaponCapability = {
      ...pistol,
      itemId: "heavy_melee_weapon",
      name: "Heavy Melee Weapon",
      melee: true,
      magazine: null,
      roundsLoaded: null,
      rangeType: null,
    };
    const v = judgeAction(snap({ weapons: [bat] }), {
      kind: "attack",
      targetKey: "scav_1",
      distance: 12,
      weapon: "heavy_melee_weapon",
    });
    if (!v.ok) expect(v.code).toBe("out_of_reach");
    expect(v.ok).toBe(false);
  });

  it("refuses an Aimed Shot with a melee attack", () => {
    const bat: WeaponCapability = {
      ...pistol,
      itemId: "bat",
      name: "Bat",
      melee: true,
      magazine: null,
      roundsLoaded: null,
      rangeType: null,
    };
    const v = judgeAction(snap({ weapons: [bat] }), {
      kind: "attack",
      targetKey: "scav_1",
      distance: 1,
      weapon: "bat",
      aimed: true,
    });
    if (!v.ok) expect(v.code).toBe("aimed_shot_incompatible");
    expect(v.ok).toBe(false);
  });

  it("refuses a target that cannot be seen or is already down", () => {
    const hidden = judgeAction(snap({ targets: [{ ...base.targets[0]!, perceivable: false }] }), {
      kind: "attack",
      targetKey: "scav_1",
      distance: 12,
    });
    if (!hidden.ok) expect(hidden.code).toBe("target_not_perceived");
    const down = judgeAction(snap({ targets: [{ ...base.targets[0]!, defeated: true }] }), {
      kind: "attack",
      targetKey: "scav_1",
      distance: 12,
    });
    if (!down.ok) expect(down.code).toBe("target_defeated");
    expect(hidden.ok || down.ok).toBe(false);
  });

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

  it("refuses cyberware that is not installed and chrome missing its foundation", () => {
    const absent = judgeAction(base, { kind: "use_cyberware", cyberware: "sandevistan" });
    if (!absent.ok) expect(absent.code).toBe("cyberware_not_installed");
    const unmet = judgeAction(
      snap({
        cyberware: [
          {
            itemId: "image_enhance",
            name: "Image Enhance",
            requires: "cybereye",
            prerequisiteMet: false,
          },
        ],
      }),
      { kind: "use_cyberware", cyberware: "image_enhance" },
    );
    if (!unmet.ok) expect(unmet.code).toBe("prerequisite_unmet");
    expect(absent.ok || unmet.ok).toBe(false);
  });

  it("refuses another Role's ability and a feature above their Rank", () => {
    const other = judgeAction(base, { kind: "role_ability", abilityId: "maker" });
    if (!other.ok) expect(other.code).toBe("role_ability_absent");
    const tooHigh = judgeAction(base, {
      kind: "role_ability",
      abilityId: "combat_awareness",
      rank: 6,
    });
    if (!tooHigh.ok) expect(tooHigh.code).toBe("rank_too_low");
    expect(other.ok || tooHigh.ok).toBe(false);
  });

  it("lets moves share one allowance but rejects any excess", () => {
    const far = judgeAction(base, { kind: "move", metres: 20 });
    if (!far.ok) expect(far.code).toBe("move_exceeded");
    const twice = judgeAction(snap({ turn: { ...base.turn, metresMoved: 6 } }), {
      kind: "move",
      metres: 4,
    });
    expect(twice).toEqual({ ok: true, cost: { action: false, shots: 0, metres: 4 } });
    expect(far.ok).toBe(false);
    const partial = snap({ turn: { ...base.turn, metresMoved: 10, actionUsed: true } });
    expect(judgeAction(partial, { kind: "move", metres: 3 })).toMatchObject({
      ok: false,
      code: "move_exceeded",
    });
    expect(judgeAction(partial, { kind: "move", metres: 2 }).ok).toBe(true);
  });

  it("refuses netrunning without plugs and a deck, and allows it with both", () => {
    expect(judgeAction(base, { kind: "netrun" }).ok).toBe(false);
    const jacked = snap({
      cyberware: [
        {
          itemId: "interface_plugs",
          name: "Interface Plugs",
          requires: null,
          prerequisiteMet: true,
        },
      ],
      items: [{ itemId: "cyberdeck", name: "Cyberdeck", kind: "gear", quantity: 1 }],
    });
    expect(judgeAction(jacked, { kind: "netrun" }).ok).toBe(true);
  });

  it("refuses spending resources they do not have", () => {
    const luck = judgeAction(base, { kind: "spend", resource: "luck", amount: 9 });
    if (!luck.ok) expect(luck.code).toBe("resource_unavailable");
    const cash = judgeAction(base, { kind: "spend", resource: "eurobucks", amount: 5000 });
    expect(cash.ok).toBe(false);
    expect(luck.ok).toBe(false);
  });

  it("refuses retrying the same failed check unchanged", () => {
    const s = snap({ failedAttempts: [{ skillId: "pick_lock", intent: "force the door" }] });
    const again = judgeAction(s, {
      kind: "skill_check",
      skillId: "pick_lock",
      intent: "Force the door",
    });
    if (!again.ok) expect(again.code).toBe("retry_unchanged");
    expect(again.ok).toBe(false);
    expect(
      judgeAction(s, { kind: "skill_check", skillId: "pick_lock", intent: "cut the hinges" }).ok,
    ).toBe(true);
  });

  it("refuses everything but a Death Save while down", () => {
    const down = snap({ incapacitated: true });
    const v = judgeAction(down, { kind: "attack", targetKey: "scav_1", distance: 12 });
    if (!v.ok) expect(v.code).toBe("physically_incapable");
    expect(v.ok).toBe(false);
  });
});

/**
 * What an action COSTS, which is now the gate's answer rather than something
 * each caller decides for itself. These pin the prices; the two spend paths
 * (an attack, a Move) read them rather than repeating the rule.
 */
describe("what an action costs", () => {
  const cost = (action: Parameters<typeof judgeAction>[1]) => {
    const verdict = judgeAction(base, action);
    if (!verdict.ok) throw new Error(`expected allowed, got: ${verdict.reason}`);
    return verdict.cost;
  };

  it("charges an attack the Action and one shot against ROF", () => {
    expect(cost({ kind: "attack", targetKey: "scav_1", distance: 12 })).toEqual({
      action: true,
      shots: 1,
      metres: 0,
    });
  });

  it("charges a Move metres, never the Action — you get both in a Turn", () => {
    expect(cost({ kind: "move", metres: 4 })).toEqual({ action: false, shots: 0, metres: 4 });
  });

  it("charges Luck and money nothing: neither is an Action", () => {
    expect(cost({ kind: "spend", resource: "luck", amount: 1 })).toEqual({
      action: false,
      shots: 0,
      metres: 0,
    });
  });

  it("charges everything else the Action, and only the Action", () => {
    expect(cost({ kind: "use_item", item: "airhypo" })).toEqual({
      action: true,
      shots: 0,
      metres: 0,
    });
    expect(cost({ kind: "skill_check", skillId: "athletics", intent: "vault the bar" })).toEqual({
      action: true,
      shots: 0,
      metres: 0,
    });
  });
});

/**
 * Reloading, which had never been an Action because it had never been
 * reachable in a fight — it lived in Life's shop, where nothing budgets a Turn.
 */
describe("reloading", () => {
  const half: WeaponCapability = { ...pistol, roundsLoaded: 3, spareRounds: 20 };

  it("costs the Action, like anything else you do with your Turn", () => {
    const v = judgeAction(snap({ weapons: [half] }), { kind: "reload", weapon: "heavy_pistol" });
    expect(v.ok).toBe(true);
    if (!v.ok) throw new Error("unreachable");
    expect(v.cost).toEqual({ action: true, shots: 0, metres: 0 });
  });

  it("refuses once the Action is spent", () => {
    const v = judgeAction(snap({ weapons: [half], turn: { ...base.turn, actionUsed: true } }), {
      kind: "reload",
      weapon: "heavy_pistol",
    });
    expect(v.ok).toBe(false);
    if (v.ok) throw new Error("unreachable");
    expect(v.code).toBe("action_spent");
  });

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

  it("is allowed outside a fight, where no Turn is being budgeted", () => {
    const resting = snap({
      weapons: [{ ...half, roundsLoaded: 0 }],
      turn: { ...base.turn, inCombat: false, actionUsed: true },
    });
    expect(judgeAction(resting, { kind: "reload", weapon: "heavy_pistol" }).ok).toBe(true);
  });
});
