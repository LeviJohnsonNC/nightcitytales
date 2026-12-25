/**
 * A campaign's Role Ability as the play loop reads it. What matters: the Rank
 * comes off the sheet, a Solo's division survives in campaign state, and the
 * modifiers a Role contributes appear on the checks the fiction says they
 * should — and on no others.
 */
import { describe, expect, it } from "vitest";
import type { Campaign, FullCharacter } from "@/lib/backend";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import {
  combatAwarenessAllocation,
  combatAwarenessFor,
  combatRoleEffects,
  liveMotorpool,
  liveVehicleRule,
  motorpoolSwapState,
  withPlayerRoleEffects,
  liveRoleAbility,
  execTeam,
  makerSpecialtyBudget,
  medicineDoses,
  medicineSkills,
  pendingBackup,
  roleCheckModifiers,
  withAbilityState,
} from "../roleAbilityModel";

const character = (role: string, rank?: number): FullCharacter =>
  ({
    character: { name: "Vincent Kang", role },
    stats: { cool: 6 },
    skills: [],
    roleAbility: rank === undefined ? null : { rank },
  }) as unknown as FullCharacter;

const campaign = (roleState: unknown = {}): Campaign =>
  ({ id: "c1", role_state: roleState }) as Campaign;

describe("liveRoleAbility", () => {
  it("reads the ability and the Rank on the sheet", () => {
    expect(liveRoleAbility(character("solo", 7))).toMatchObject({
      rank: 7,
      info: { abilityId: "combat_awareness" },
    });
  });

  it("falls back to the Role's starting Rank when the sheet has none", () => {
    expect(liveRoleAbility(character("solo"))?.rank).toBe(4);
  });

  it("is null for a Role the rules data does not know", () => {
    expect(liveRoleAbility(character("gunslinger", 4))).toBeNull();
  });
});

describe("a Solo's division", () => {
  const solo = character("solo", 6);

  it("reads back what was stored", () => {
    const stored = campaign({ combat_awareness: { allocation: { precision_attack: 3 } } });
    expect(combatAwarenessAllocation(stored)).toEqual({ precision_attack: 3 });
  });

  it("is empty for a campaign that has never set one", () => {
    expect(combatAwarenessAllocation(campaign())).toEqual({});
  });

  it("ignores junk rather than trusting it as points", () => {
    const junk = campaign({
      combat_awareness: { allocation: { precision_attack: "lots", spot_weakness: -2 } },
    });
    expect(combatAwarenessAllocation(junk)).toEqual({});
  });

  it("resolves into the effects the engine applies", () => {
    const stored = campaign({
      combat_awareness: { allocation: { precision_attack: 3, threat_detection: 2 } },
    });
    expect(combatAwarenessFor(stored, solo)).toMatchObject({ attack: 1, perception: 2, rank: 6 });
  });

  it("is null for anyone who is not a Solo", () => {
    expect(combatAwarenessFor(campaign(), character("fixer", 4))).toBeNull();
  });

  it("writes one ability's state without disturbing another's", () => {
    const existing = campaign({ operator: { deals: 2 } });
    const next = withAbilityState(existing, "combat_awareness", {
      allocation: { spot_weakness: 1 },
    });
    expect(next).toEqual({
      operator: { deals: 2 },
      combat_awareness: { allocation: { spot_weakness: 1 } },
    });
  });
});

describe("what a Role brings to a check", () => {
  it("gives a Solo their Threat Detection on Perception", () => {
    const stored = campaign({ combat_awareness: { allocation: { threat_detection: 2 } } });
    expect(
      roleCheckModifiers({
        campaign: stored,
        character: character("solo", 6),
        skillId: "perception",
      }),
    ).toEqual([{ label: "Threat Detection", value: 2 }]);
  });

  it("gives them nothing on a check Threat Detection has no claim on", () => {
    const stored = campaign({ combat_awareness: { allocation: { threat_detection: 2 } } });
    expect(
      roleCheckModifiers({
        campaign: stored,
        character: character("solo", 6),
        skillId: "persuasion",
      }),
    ).toEqual([]);
  });

  it("puts a Fixer's Operator Rank on a Trading deal", () => {
    expect(
      roleCheckModifiers({
        campaign: campaign(),
        character: character("fixer", 5),
        skillId: "trading",
      }),
    ).toEqual([{ label: "Operator", value: 5 }]);
  });

  it("gives a Fixer nothing on someone else's kind of check", () => {
    expect(
      roleCheckModifiers({
        campaign: campaign(),
        character: character("fixer", 5),
        skillId: "perception",
      }),
    ).toEqual([]);
  });

  it("puts a Nomad's Moto Rank on anything they drive", () => {
    expect(
      roleCheckModifiers({
        campaign: campaign(),
        character: character("nomad", 4),
        skillId: "drive_land_vehicle",
      }),
    ).toEqual([{ label: "Moto", value: 4 }]);
  });

  it("gives a Medtech the Skill their Specialty points bought", () => {
    const stored = campaign({ medicine: { specialties: { surgery: 3 } } });
    expect(
      roleCheckModifiers({
        campaign: stored,
        character: character("medtech", 4),
        skillId: "surgery",
      }),
    ).toEqual([{ label: "Medicine", value: 6 }]);
  });

  it("says nothing at all for a Role that is not modelled yet", () => {
    // The Netrunner needs the NET, which this app does not have.
    expect(
      roleCheckModifiers({
        campaign: campaign(),
        character: character("netrunner", 4),
        skillId: "interface",
      }),
    ).toEqual([]);
  });
});

describe("Tech — Maker specialties", () => {
  const tech = character("tech", 4);

  it("gives two Specialty ranks per Rank of Maker", () => {
    expect(makerSpecialtyBudget(campaign(), tech)).toEqual({ pool: 8, spent: 0 });
  });

  it("counts what has been spent", () => {
    const stored = campaign({
      maker: { specialties: { field_expertise: 3, upgrade_expertise: 2 } },
    });
    expect(makerSpecialtyBudget(stored, tech)?.spent).toBe(5);
  });

  it("is null for anyone who is not a Tech", () => {
    expect(makerSpecialtyBudget(campaign(), character("solo", 4))).toBeNull();
  });

  it("puts Field Expertise on a Tech Skill and nowhere else", () => {
    const stored = campaign({ maker: { specialties: { field_expertise: 3 } } });
    expect(
      roleCheckModifiers({ campaign: stored, character: tech, skillId: "basic_tech" }),
    ).toEqual([{ label: "Field Expertise", value: 3 }]);
    expect(
      roleCheckModifiers({ campaign: stored, character: tech, skillId: "persuasion" }),
    ).toEqual([]);
  });

  it("adds nothing when the ranks went to a Specialty that is not Field Expertise", () => {
    const stored = campaign({ maker: { specialties: { fabrication_expertise: 4 } } });
    expect(
      roleCheckModifiers({ campaign: stored, character: tech, skillId: "basic_tech" }),
    ).toEqual([]);
  });
});

describe("Lawman — Backup on its way", () => {
  it("reads a call that landed", () => {
    const stored = campaign({
      backup: { pending: { tierName: "Local Beat Cops", arrivesOnRound: 5, groups: 1 } },
    });
    expect(pendingBackup(stored)).toEqual({
      tierName: "Local Beat Cops",
      arrivesOnRound: 5,
      groups: 1,
    });
  });

  it("is null when nothing is inbound, or the record is junk", () => {
    expect(pendingBackup(campaign())).toBeNull();
    expect(pendingBackup(campaign({ backup: { pending: { tierName: 12 } } }))).toBeNull();
  });
});

describe("Exec — the team", () => {
  it("reads the roster and the slots the Rank supports", () => {
    const stored = campaign({
      teamwork: {
        members: [{ id: "m1", name: "Ito", memberClass: "Bodyguard", statRoll: 4, loyalty: 5 }],
      },
    });
    expect(execTeam(stored, character("exec", 5))).toEqual({
      members: [{ id: "m1", name: "Ito", memberClass: "Bodyguard", statRoll: 4, loyalty: 5 }],
      slots: 2,
    });
  });

  it("has no team below the Rank that grants one", () => {
    expect(execTeam(campaign(), character("exec", 2))).toEqual({ members: [], slots: 0 });
  });

  it("drops a roster entry missing a name or an id", () => {
    const junk = campaign({ teamwork: { members: [{ id: "m1" }, "Ito", null] } });
    expect(execTeam(junk, character("exec", 5))?.members).toEqual([]);
  });

  it("is null for anyone who is not an Exec", () => {
    expect(execTeam(campaign(), character("solo", 4))).toBeNull();
  });
});

describe("Medtech — doses and Skills", () => {
  it("turns Specialty points into Skill Levels", () => {
    const stored = campaign({ medicine: { specialties: { pharmaceuticals: 3, cryosystem: 2 } } });
    expect(medicineSkills(stored)["medical_tech"]).toBe(5);
  });

  it("reads synthesized doses back, ignoring junk", () => {
    const stored = campaign({ medicine: { doses: { speedheal: 3, stim: "lots" } } });
    expect(medicineDoses(stored)).toEqual({ speedheal: 3 });
  });
});

describe("carrying a Solo's division into a fight that was saved and read back", () => {
  /**
   * Combatant rows carry no Role effects, so an encounter rehydrated from the
   * database came back with the Solo's whole Role Ability switched off. Only
   * Initiative survived, because Initiative is rolled once at the start and
   * stored as a number — Precision Attack, Spot Weakness, Damage Deflection and
   * Fumble Recovery all quietly stopped applying from the second turn onward.
   *
   * The fix recomputes rather than persists, which is also what lets a division
   * made between fights reach the next one.
   */
  // Rank 10: three points into Precision Attack (+1), four into Fumble
  // Recovery, and the last three on Spot Weakness.
  const solo = character("solo", 10);
  const divided = campaign({
    combat_awareness: {
      allocation: { precision_attack: 3, fumble_recovery: 4, spot_weakness: 3 },
    },
  });

  const live = (): LiveEncounter =>
    ({
      id: "e1",
      state: {
        round: 2,
        order: ["pc", "goon"],
        activeIndex: 0,
        status: "active",
        combatants: {
          pc: { id: "pc", isPlayer: true, name: "Vincent" },
          goon: { id: "goon", isPlayer: false, name: "Scav" },
        },
      },
      data: {},
      arena: null,
      cover: {},
      version: 3,
    }) as unknown as LiveEncounter;

  it("hands the combat engine every effect the division bought", () => {
    const effects = combatRoleEffects(divided, solo, []);
    expect(effects).toEqual({
      initiative: 0,
      attack: 1,
      damageDeflection: 0,
      spotWeakness: 3,
      fumbleRecovery: true,
    });
    // The one that was being dropped: points spent on hitting things.
    expect(effects!.attack).toBeGreaterThan(0);
  });

  it("is null for every Role that changes nothing in a fight", () => {
    expect(combatRoleEffects(campaign(), character("fixer", 6), [])).toBeNull();
  });

  it("puts the effects back on the player and on nobody else", () => {
    const restored = withPlayerRoleEffects(live(), combatRoleEffects(divided, solo, []));
    expect(restored!.state.combatants["pc"]!.roleEffects).toMatchObject({ fumbleRecovery: true });
    expect(restored!.state.combatants["goon"]!.roleEffects).toBeUndefined();
    // Everything else about the fight is untouched.
    expect(restored!.version).toBe(3);
    expect(restored!.state.round).toBe(2);
  });

  it("leaves the encounter alone when there is nothing to put back", () => {
    const before = live();
    expect(withPlayerRoleEffects(before, null)).toBe(before);
    expect(withPlayerRoleEffects(null, { attack: 2 })).toBeNull();
  });
});

describe("a Nomad's Family Motorpool", () => {
  /**
   * One vehicle out at a time, and the Family bring another the next morning.
   * The swap lands on READ rather than on a tick somebody has to remember to
   * run, which is what these hold.
   */
  const nomad = character("nomad", 7);
  const day = (d: number, minute = 12 * 60): Campaign =>
    ({ id: "c1", role_state: {}, day: d, minute }) as unknown as Campaign;
  const withMoto = (state: Record<string, unknown>, d = 5, minute = 12 * 60): Campaign =>
    ({ id: "c1", role_state: { moto: state }, day: d, minute }) as unknown as Campaign;

  it("is null for every other Role", () => {
    expect(liveMotorpool(day(1), character("solo", 4))).toBeNull();
    expect(liveVehicleRule(day(1), character("solo", 4))).toBeNull();
  });

  it("puts a Nomad who has never chosen in the first thing their Rank reaches", () => {
    const pool = liveMotorpool(day(1), nomad);
    expect(pool?.out).not.toBeNull();
    expect(pool?.available.length).toBeGreaterThan(0);
    expect(liveVehicleRule(day(1), nomad)).not.toBeNull();
  });

  it("drives what they chose", () => {
    expect(liveMotorpool(withMoto({ vehicleId: "superbike" }), nomad)?.out?.id).toBe("superbike");
  });

  it("will not drive something their Rank does not reach", () => {
    // av_9 is a Rank 9 machine and this Nomad is Rank 7.
    const pool = liveMotorpool(withMoto({ vehicleId: "av_9" }), nomad);
    expect(pool?.out?.id).not.toBe("av_9");
    expect(pool?.available.map((v) => v.id)).not.toContain("av_9");
  });

  it("keeps the old vehicle until the morning the new one is promised for", () => {
    const pending = withMoto({ vehicleId: "roadbike", swapId: "helicopter", swapDay: 6 }, 5);
    const pool = liveMotorpool(pending, nomad);
    expect(pool?.out?.id).toBe("roadbike");
    expect(pool?.incoming?.vehicle.id).toBe("helicopter");
    expect(pool?.incoming?.arrivesOnDay).toBe(6);
  });

  it("hands it over on the day, without anything having to run", () => {
    const arrived = withMoto({ vehicleId: "roadbike", swapId: "helicopter", swapDay: 6 }, 6);
    const pool = liveMotorpool(arrived, nomad);
    expect(pool?.out?.id).toBe("helicopter");
    expect(pool?.incoming).toBeNull();
    expect(liveVehicleRule(arrived, nomad)?.label).toBe("by helicopter");
  });

  it("calls for the next morning, and for today when called before dawn", () => {
    const afternoon = motorpoolSwapState(day(5, 15 * 60), nomad, "superbike");
    expect(afternoon["swapDay"]).toBe(6);
    const smallHours = motorpoolSwapState(day(5, 3 * 60), nomad, "superbike");
    expect(smallHours["swapDay"]).toBe(5);
  });

  it("settles a landed swap on the way past, so a second call keeps the right one", () => {
    // The helicopter arrived on day 6; calling for a superbike on day 8 must
    // leave them in the helicopter, not back in the Roadbike they swapped out.
    const landed = withMoto({ vehicleId: "roadbike", swapId: "helicopter", swapDay: 6 }, 8);
    const next = motorpoolSwapState(landed, nomad, "superbike");
    expect(next["vehicleId"]).toBe("helicopter");
    expect(next["swapId"]).toBe("superbike");
  });
});
