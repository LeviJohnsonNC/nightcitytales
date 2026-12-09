import { describe, expect, it } from "vitest";
import { BRAWLING_WEAPON, singleShotDV, weaponProfile, type PerformAttackResult } from "@/engine";
import type { CampaignEvent, FullCharacter } from "@/lib/backend";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { liveInventory } from "../liveInventory";
import { attackOption, findTarget, pendingAttackFrom, rollPlayerShot } from "../attackPrompt";
import { armorSp, weaponChoices } from "../encounterModel";
import { describeAttack } from "../combatFlow";

const event = (over: Partial<CampaignEvent>): CampaignEvent =>
  ({
    id: "e1",
    seq: 1,
    campaign_id: "c1",
    type: "gm_narration",
    beat_id: "b1",
    summary: "",
    roll: null,
    data: {},
    created_at: new Date().toISOString(),
    ...over,
  }) as CampaignEvent;

const character = {
  character: { name: "Red", role: "Solo" },
  stats: { ref: 7 },
  skills: [{ skill_id: "handgun", level: 5 }],
  gear: [
    { item_id: "medium_pistol", slot: "weapon", equipped: true, current_sp: null },
    { item_id: "light_armorjack", slot: "body", equipped: true, current_sp: 9 },
    { item_id: "kevlar", slot: "head", equipped: true, current_sp: null },
  ],
} as unknown as FullCharacter;

const live: LiveEncounter = {
  id: "enc1",
  state: {
    round: 1,
    order: ["p", "h"],
    activeIndex: 0,
    status: "active",
    combatants: {
      p: {
        id: "p",
        name: "Red",
        side: "friendly",
        isPlayer: true,
        ref: 7,
        body: 6,
        hpMax: 40,
        hp: 40,
        seriouslyWoundedThreshold: 20,
        woundState: "none",
        deathSavePenalty: 0,
        spHead: 7,
        spBody: 9,
        defeated: false,
        initiative: 14,
      },
      h: {
        id: "h",
        name: "Scav Runner",
        side: "hostile",
        isPlayer: false,
        ref: 5,
        body: 5,
        hpMax: 30,
        hp: 30,
        seriouslyWoundedThreshold: 15,
        woundState: "none",
        deathSavePenalty: 0,
        spHead: 7,
        spBody: 7,
        defeated: false,
        initiative: 9,
      },
    },
  },
  data: {
    p: {
      key: "player",
      weaponName: "",
      damageDice: 0,
      rangeType: null,
      position: { x: 0, y: 0 },
      move: 6,
      attackSkill: 0,
    },
    h: {
      key: "scav_1",
      weaponName: "sidearm",
      damageDice: 2,
      rangeType: "pistol",
      // 12 m up the field from the player, which is where the DV now comes from.
      position: { x: 0, y: 12 },
      move: 6,
      attackSkill: 4,
    },
  },
  arena: "open_ground",
  cover: {},
  version: 0,
};

describe("attackPrompt", () => {
  it("resolves the GM's target key to a combatant", () => {
    expect(findTarget(live, "scav_1")?.id).toBe("h");
    expect(findTarget(live, "Scav Runner")?.id).toBe("h");
    expect(findTarget(live, "nobody")).toBeNull();
  });

  it("finds the attack awaiting the player's dice", () => {
    const events = [
      event({ id: "a", type: "gm_narration" }),
      event({
        id: "b",
        type: "attack_prompt",
        data: { targetId: "scav_1", intent: "two to the chest" } as never,
      }),
    ];
    const pending = pendingAttackFrom(events, character, live);
    expect(pending?.target.name).toBe("Scav Runner");
    expect(pending?.distance).toBe(12);
    expect(pending?.attacker.isPlayer).toBe(true);
  });

  it("recovers the requested melee attack and rolls both sides using saved Evasion", () => {
    const close: LiveEncounter = {
      ...live,
      data: {
        ...live.data,
        h: { ...live.data["h"]!, position: { x: 0, y: 2 }, dex: 4, evasion: 2 },
      },
    };
    const brawler = {
      ...character,
      stats: { ...character.stats, dex: 7 },
      skills: [{ skill_id: "brawling", level: 5, specialization: null }],
    } as FullCharacter;
    const pending = pendingAttackFrom(
      [event({ type: "attack_prompt", data: { targetId: "h", weaponId: BRAWLING_WEAPON } })],
      brawler,
      close,
    )!;
    expect(pending.weaponId).toBe(BRAWLING_WEAPON);
    const option = attackOption(
      pending,
      pending.weapons.find((w) => w.itemId === BRAWLING_WEAPON)!,
      brawler,
    );
    expect(option).toMatchObject({
      dv: null,
      gap: null,
      damageDice: 2,
      defense: { statValue: 4, skillValue: 2 },
    });
    const result = rollPlayerShot(close.state, pending, option, null, 0, () => 0.55);
    expect(result.attack).toMatchObject({ hit: true, defense: { total: 12 } });
    expect(result.applied).toMatchObject({ damageThroughArmor: 1, spBefore: 7, spAfter: 6 });
  });

  it("measures the range instead of believing a number in the event", () => {
    // The whole point of positions. A distance on the prompt is ignored: it is
    // either stale (somebody moved after the GM proposed the shot) or it is the
    // model setting the DV, which is the bug this replaced.
    const events = [
      event({
        id: "b",
        type: "attack_prompt",
        data: { targetId: "scav_1", distance: 400, intent: "a long one" } as never,
      }),
    ];
    expect(pendingAttackFrom(events, character, live)?.distance).toBe(12);
  });

  it("re-measures after somebody has moved", () => {
    const closed = {
      ...live,
      data: { ...live.data, h: { ...live.data["h"]!, position: { x: 0, y: 4 } } },
    };
    const events = [
      event({ id: "b", type: "attack_prompt", data: { targetId: "scav_1" } as never }),
    ];
    expect(pendingAttackFrom(events, character, closed)?.distance).toBe(4);
  });

  it("treats a resolved attack as no longer pending", () => {
    const events = [
      event({ id: "b", type: "attack_prompt", data: { targetId: "scav_1" } as never }),
      event({ id: "c", type: "attack" }),
    ];
    expect(pendingAttackFrom(events, character, live)).toBeNull();
  });

  it("builds the option from the sheet and the printed Range DV table", () => {
    const events = [
      event({ id: "b", type: "attack_prompt", data: { targetId: "scav_1" } as never }),
    ];
    const pending = pendingAttackFrom(events, character, live)!;
    const option = attackOption(pending, weaponProfile("medium_pistol"), character);
    expect(option.statLabel).toBe("REF");
    expect(option.statValue).toBe(7);
    expect(option.skillValue).toBe(5);
    expect(option.damageDice).toBe(2);
    expect(option.dv).toBe(singleShotDV("pistol", 12));
    expect(option.gap).toBeNull();
  });

  it("moves the DV when the target does", () => {
    // Position is not decoration: closing from 12 m to 4 m with a pistol is the
    // difference between DV 15 and DV 13, and nobody had to say so.
    const events = [
      event({ id: "b", type: "attack_prompt", data: { targetId: "scav_1" } as never }),
    ];
    const far = attackOption(
      pendingAttackFrom(events, character, live)!,
      weaponProfile("medium_pistol"),
      character,
    );
    const closed = {
      ...live,
      data: { ...live.data, h: { ...live.data["h"]!, position: { x: 0, y: 4 } } },
    };
    const near = attackOption(
      pendingAttackFrom(events, character, closed)!,
      weaponProfile("medium_pistol"),
      character,
    );
    expect(near.dv!).toBeLessThan(far.dv!);
  });
});

describe("encounterModel", () => {
  // The sheet projected into inventory shape, which is what a campaign that
  // started before the kit was copied across actually reads.
  const fromSheet = () => liveInventory([], character);

  it("reads armor SP from worn gear, preferring ablated current_sp", () => {
    expect(armorSp(fromSheet())).toEqual({ head: 7, body: 9 });
  });

  it("offers only catalog weapons carried on the sheet", () => {
    expect(weaponChoices(fromSheet()).map((w) => w.itemId)).toEqual(["medium_pistol"]);
  });
});

describe("describeAttack", () => {
  it("reports exactly what the engine returned", () => {
    const miss = {
      attack: { hit: false, formula: "d10(2)+REF(7)+Handgun(5)=14 vs DV 15" },
      damage: null,
      applied: null,
      targetWoundState: "none",
      targetDefeated: false,
    } as unknown as PerformAttackResult;
    expect(describeAttack("Red", "Scav Runner", "Medium Pistol", miss)).toContain("MISS");

    const hit = {
      attack: { hit: true, formula: "d10(9)+REF(7)+Handgun(5)=21 vs DV 15" },
      damage: { total: 11 },
      applied: { damageThroughArmor: 4, hpAfter: 26, criticalInjury: false },
      targetWoundState: "none",
      targetDefeated: false,
    } as unknown as PerformAttackResult;
    const line = describeAttack("Red", "Scav Runner", "Medium Pistol", hit);
    expect(line).toContain("HIT");
    expect(line).toContain("4 through armor");
    expect(line).toContain("26 HP");
  });
});

describe("saved opening intent", () => {
  const entered = (): LiveEncounter => ({
    ...structuredClone(live),
    origin: {
      version: 1,
      source: {
        initiatingIntent: {
          version: 1,
          input: "shoot the runner with my pistol",
          targetKey: "scav_1",
          weapon: "pistol",
        },
      },
    },
  });
  const start = event({ id: "entry", type: "encounter_started", data: { encounterId: "enc1" } });
  it("recovers the requested target after NPC attacks and a reload, using current positions", () => {
    const state = entered();
    state.data["h"]!.position = { x: 0, y: 8 };
    const pending = pendingAttackFrom([start, event({ type: "attack" })], character, state);
    expect(pending?.eventId).toBe("entry");
    expect(pending?.target.id).toBe("h");
    expect(pending?.distance).toBe(8);
    expect(pending?.weapons.every((weapon) => weapon.rangeType === "pistol")).toBe(true);
  });
  it("does not block NPC recovery with a premature attack card", () => {
    const state = entered();
    state.state.activeIndex = 1;
    expect(pendingAttackFrom([start], character, state)).toBeNull();
    state.state.activeIndex = 0;
    expect(pendingAttackFrom([start], character, state)?.target.id).toBe("h");
  });
  it("does not substitute another weapon when the requested pistol is missing", () => {
    const unarmed = { ...character, gear: [] };
    expect(pendingAttackFrom([start], unarmed, entered())?.weapons).toEqual([]);
  });
  it("consumes the opening request on the first Action without requiring a separate event", () => {
    const state = entered();
    state.data["p"]!.turn = {
      round: 1,
      actionUsed: true,
      shotsThisRound: 1,
      shotWeaponId: "medium_pistol",
      metresMoved: 0,
    };
    expect(pendingAttackFrom([start], character, state)).toBeNull();
    state.state.round = 2;
    delete state.data["p"]!.turn;
    expect(pendingAttackFrom([start], character, state)).toBeNull();
  });
  it("does not resurrect a cancelled request or a target who left combat", () => {
    const state = entered();
    expect(
      pendingAttackFrom(
        [start, event({ type: "attack_cancelled", data: { promptId: "entry" } })],
        character,
        state,
      ),
    ).toBeNull();
    state.state.combatants["h"]!.defeated = true;
    expect(pendingAttackFrom([start], character, state)).toBeNull();
  });
  it("does not pull a prompt from an earlier encounter", () => {
    const state = entered();
    state.origin = { version: 1 };
    expect(
      pendingAttackFrom(
        [event({ type: "attack_prompt", data: { targetId: "h" } }), start],
        character,
        state,
      ),
    ).toBeNull();
  });
  it("requires a target choice for untargeted fire and uses that choice afterwards", () => {
    const state = entered();
    state.origin = {
      version: 1,
      source: {
        initiatingIntent: { version: 1, input: "open fire", targetKey: null, weapon: null },
      },
    };
    expect(pendingAttackFrom([start], character, state)).toBeNull();
    expect(
      pendingAttackFrom(
        [start, event({ type: "attack_prompt", data: { targetId: "h" } })],
        character,
        state,
      )?.target.id,
    ).toBe("h");
  });
});

it("misses on a tie when the player rolls with one earned Precision Attack bonus", () => {
  const attacker = { ...live.state.combatants["p"]!, roleEffects: { attack: 1 } };
  const state = { ...live.state, combatants: { ...live.state.combatants, p: attacker } };
  const shotLive = { ...live, state };
  const shotCharacter = {
    ...character,
    skills: character.skills.map((skill) => ({ ...skill, level: 6 })),
  };
  const pending = pendingAttackFrom(
    [event({ type: "attack_prompt", data: { targetId: "h" } as never })],
    shotCharacter,
    shotLive,
  )!;
  const option = attackOption(pending, weaponProfile("medium_pistol"), shotCharacter);
  const result = rollPlayerShot(state, pending, option, 20, 0, () => 0.55);
  expect(result.attack).toMatchObject({ hit: false, total: 20, rolls: [6] });
  expect(result.attack.modifiers.filter(({ label }) => label === "Precision Attack")).toHaveLength(
    1,
  );
});
