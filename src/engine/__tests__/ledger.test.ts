import { describe, expect, it } from "vitest";
import {
  attackEventData,
  fabricationEventData,
  readFabrication,
  storyPublishedEventData,
  readStoryPublished,
  goalsPinnedEventData,
  ipAwardedEventData,
  readGoalsPinnedEventData,
  readJobSettledEventData,
  readIpAwardedEventData,
  deathSaveEventData,
  payloadOf,
  readAttackEventData,
  readDeathSaveEventData,
  readPlayerCheckData,
  readSkillCheckEventData,
  readNarrationPlace,
  readWalkOnsEventData,
  readTurnProvenance,
  turnProvenanceData,
  turnProvenanceDataIfAny,
  type TurnProvenance,
} from "../ledger";

/**
 * The drift guard.
 *
 * `campaign_events.data` is jsonb. The writer casts through `as unknown as
 * Json` and the reader narrows by hand, so nothing in the type system connects
 * them: rename a field on one side and the other does not fail, it returns
 * nothing, and the job settles with no HP cost on a receipt that reads as
 * authoritative.
 *
 * The round-trip below is the assertion that matters — whatever the writer
 * produces, the reader reads back. Every other test here pins a decision the
 * parser makes about a payload that is NOT well-formed, because those are the
 * ones a future change is most likely to get quietly wrong.
 */

const APPLIED = {
  damageThroughArmor: 9,
  bonusDamage: 0,
  hpAfter: 31,
  totalHpLoss: 9,
  spBefore: 11,
  spAfter: 10,
  ablated: true,
  criticalInjury: false,
  armorLocation: "body" as const,
};

describe("an attack survives the round trip", () => {
  it("reads back everything a full hit wrote", () => {
    const wire = attackEventData({
      attacker: "Vex",
      target: "V",
      hit: true,
      margin: 4,
      weapon: "Very Heavy Pistol",
      ammo: { inventoryId: "weapon-1", before: 8, after: 7 },
      targetWoundState: "serious",
      damage: 16,
      applied: APPLIED,
    });

    const read = readAttackEventData(wire);
    expect(read).not.toBeNull();
    expect(read).toEqual({
      attacker: "Vex",
      target: "V",
      hit: true,
      margin: 4,
      weapon: "Very Heavy Pistol",
      damage: 16,
      throughArmor: 9,
      bonusDamage: 0,
      // hp_before is reconstructed by the writer from what was lost.
      hpBefore: 40,
      hpAfter: 31,
      spBefore: 11,
      spAfter: 10,
      ablated: true,
      armorLocation: "body",
      criticalInjury: false,
      targetWoundState: "serious",
      ammo: { inventoryId: "weapon-1", before: 8, after: 7 },
    });
  });

  it("reads back a miss, which carries no damage half at all", () => {
    const wire = attackEventData({
      attacker: "V",
      target: "Vex",
      hit: false,
      margin: -3,
      weapon: "Heavy Pistol",
      ammo: { inventoryId: "weapon-2", before: 6, after: 5 },
    });

    const read = readAttackEventData(wire);
    expect(read?.hit).toBe(false);
    // A miss still spends a round, and the receipt has to show that.
    expect(read?.ammo).toEqual({ inventoryId: "weapon-2", before: 6, after: 5 });
    // Absent, not zero: nothing was applied, so there is no number to report.
    expect(read?.hpBefore).toBeNull();
    expect(read?.hpAfter).toBeNull();
    expect(read?.spBefore).toBeNull();
    expect(read?.throughArmor).toBeNull();
    expect(read?.ablated).toBe(false);
    expect(read?.criticalInjury).toBe(false);
  });

  it("carries a head hit as a head hit", () => {
    const wire = attackEventData({
      attacker: "Vex",
      target: "V",
      hit: true,
      margin: 9,
      applied: { ...APPLIED, armorLocation: "head" },
    });
    expect(readAttackEventData(wire)?.armorLocation).toBe("head");
  });

  it("carries a critical injury", () => {
    const wire = attackEventData({
      attacker: "Vex",
      target: "V",
      hit: true,
      margin: 12,
      applied: { ...APPLIED, criticalInjury: true },
    });
    expect(readAttackEventData(wire)?.criticalInjury).toBe(true);
  });
});

describe("the attack parser on payloads that are not well-formed", () => {
  it("refuses a row with no attacker or no target", () => {
    // These two are the identity of the row. Without them there is nothing to
    // price and no way to tell whose HP moved.
    expect(readAttackEventData({ target: "V", hit: true })).toBeNull();
    expect(readAttackEventData({ attacker: "Vex", hit: true })).toBeNull();
    expect(readAttackEventData({ attacker: 7, target: "V" })).toBeNull();
  });

  it("refuses something that is not an object", () => {
    expect(readAttackEventData(null)).toBeNull();
    expect(readAttackEventData("attack")).toBeNull();
    expect(readAttackEventData([{ attacker: "Vex", target: "V" }])).toBeNull();
  });

  it("keeps the damage of a row that never said whether it hit", () => {
    // The regression this file exists to prevent, in miniature: dropping the
    // row because one field is missing loses the HP with it, and the job then
    // settles as though the player was never shot.
    const read = readAttackEventData({
      attacker: "Vex",
      target: "V",
      hp_before: 40,
      hp_after: 34,
      sp_before: 11,
      sp_after: 10,
    });
    expect(read).not.toBeNull();
    expect(read?.hit).toBeNull();
    expect(read?.hpBefore).toBe(40);
    expect(read?.hpAfter).toBe(34);
  });

  it("ignores a half-written ammo bag rather than inventing a magazine", () => {
    const read = readAttackEventData({
      attacker: "V",
      target: "Vex",
      hit: true,
      ammo: { inventoryId: "weapon-1", before: 8 },
    });
    expect(read?.ammo).toBeNull();
  });

  it("treats a non-finite number as absent", () => {
    // JSON has no NaN, but a payload assembled in memory can carry one, and a
    // NaN in the receipt arithmetic is worse than a missing row.
    const read = readAttackEventData({
      attacker: "Vex",
      target: "V",
      hit: true,
      hp_before: Number.NaN,
      hp_after: 34,
    });
    expect(read?.hpBefore).toBeNull();
    expect(read?.hpAfter).toBe(34);
  });

  it("defaults an unlocated hit to the body", () => {
    const read = readAttackEventData({ attacker: "Vex", target: "V", hit: true });
    expect(read?.armorLocation).toBe("body");
    expect(
      readAttackEventData({ attacker: "Vex", target: "V", armor_location: "leg" })?.armorLocation,
    ).toBe("body");
  });
});

describe("a Death Save survives the round trip", () => {
  it("reads back a death", () => {
    const read = readDeathSaveEventData(deathSaveEventData({ combatant: "Vex", died: true }));
    expect(read).toEqual({ combatant: "Vex", died: true, survived: false });
  });

  it("reads back a survival", () => {
    const read = readDeathSaveEventData(deathSaveEventData({ combatant: "V", died: false }));
    expect(read).toEqual({ combatant: "V", died: false, survived: true });
  });

  it("refuses a row with no combatant or no verdict", () => {
    expect(readDeathSaveEventData({ died: true })).toBeNull();
    expect(readDeathSaveEventData({ combatant: "Vex" })).toBeNull();
    expect(readDeathSaveEventData(undefined)).toBeNull();
  });
});

describe("the read-only payloads", () => {
  it("reads a skill check under either spelling of the skill id", () => {
    // The ledger has rows in both, so the parser takes both rather than one
    // half of the history reading as no check at all.
    expect(readSkillCheckEventData({ skill_id: "stealth", success: false })).toEqual({
      skillId: "stealth",
      success: false,
    });
    expect(readSkillCheckEventData({ skillId: "stealth", success: true })).toEqual({
      skillId: "stealth",
      success: true,
    });
  });

  it("reports an undecided check as null rather than as a failure", () => {
    // A prompt that was never rolled is not a blown Stealth check, and pricing
    // it as one would put heat on the player for something they never did.
    expect(readSkillCheckEventData({ skill_id: "stealth" })?.success).toBeNull();
  });

  it("refuses a skill check with no skill", () => {
    expect(readSkillCheckEventData({ success: false })).toBeNull();
  });
});

describe("readNarrationPlace", () => {
  it("reads where a narration was written, and nothing from a payload without one", () => {
    expect(readNarrationPlace({ at: "r2", walkOns: [] })).toBe("r2");
    expect(readNarrationPlace({ at: "" })).toBeNull();
    expect(readNarrationPlace({ at: 7 })).toBeNull();
    expect(readNarrationPlace({})).toBeNull();
    expect(readNarrationPlace(null)).toBeNull();
    expect(readNarrationPlace([1])).toBeNull();
  });
});

describe("readWalkOnsEventData", () => {
  it("reads back a resolved list exactly as written", () => {
    const walkOns = [
      { subject: "dive-bar-tender", gender: "male" },
      { subject: "ncpd-beat-cop", gender: "female" },
    ];
    expect(readWalkOnsEventData({ walkOns })).toEqual(walkOns);
  });

  it("reads the face a walk-on was given, and ignores one that is not an id", () => {
    expect(
      readWalkOnsEventData({
        walkOns: [
          { subject: "dive-bar-tender", gender: "female", face: "dive-bar-tender-female-young" },
          { subject: "ncpd-beat-cop", gender: "male", face: "../../etc/passwd" },
          { subject: "street-vendor", gender: "male", face: 7 },
        ],
      }),
    ).toEqual([
      { subject: "dive-bar-tender", gender: "female", face: "dive-bar-tender-female-young" },
      { subject: "ncpd-beat-cop", gender: "male" },
      { subject: "street-vendor", gender: "male" },
    ]);
  });

  it("reads a name back when there is one, and ignores one that is not a short string", () => {
    expect(
      readWalkOnsEventData({
        walkOns: [
          { subject: "dive-bar-tender", gender: "female", name: "Mara Ketter" },
          { subject: "ncpd-beat-cop", gender: "male", name: 7 },
          { subject: "street-vendor", gender: "male", name: "x".repeat(41) },
        ],
      }),
    ).toEqual([
      { subject: "dive-bar-tender", gender: "female", name: "Mara Ketter" },
      { subject: "ncpd-beat-cop", gender: "male" },
      { subject: "street-vendor", gender: "male" },
    ]);
  });

  it("drops an item missing a subject or carrying an unrecognized gender", () => {
    expect(
      readWalkOnsEventData({
        walkOns: [
          { subject: "dive-bar-tender", gender: "male" },
          { gender: "male" },
          { subject: "ncpd-beat-cop", gender: "unspecified" },
          "not an object",
        ],
      }),
    ).toEqual([{ subject: "dive-bar-tender", gender: "male" }]);
  });

  it("treats a missing, non-array, null, or malformed payload as no walk-ons", () => {
    expect(readWalkOnsEventData({})).toEqual([]);
    expect(readWalkOnsEventData({ walkOns: "not an array" })).toEqual([]);
    expect(readWalkOnsEventData(null)).toEqual([]);
    expect(readWalkOnsEventData([1, 2])).toEqual([]);
  });
});

describe("payloadOf", () => {
  it("reads the data bag off an event", () => {
    expect(payloadOf({ data: { a: 1 } })).toEqual({ a: 1 });
  });

  it("treats a missing, null or array payload as empty rather than throwing", () => {
    expect(payloadOf({})).toEqual({});
    expect(payloadOf({ data: null })).toEqual({});
    expect(payloadOf({ data: [1, 2] })).toEqual({});
    expect(payloadOf({ data: "words" })).toEqual({});
  });
});

describe("turn provenance", () => {
  const written: TurnProvenance = {
    narrator: "gm",
    promptVersion: "2.8.0",
    model: "google/gemini-3.7-flash",
    servedModel: "google/gemini-3.7-flash-002",
  };

  it("round-trips whatever the writer produced", () => {
    // The assertion that matters. The wire names are snake_case and the domain
    // names are not; this is what stops the two spellings drifting apart.
    expect(readTurnProvenance(turnProvenanceData(written))).toEqual(written);
  });

  it("round-trips a Life turn whose served model the gateway never reported", () => {
    const salvaged: TurnProvenance = {
      narrator: "life",
      promptVersion: "2.13.0",
      model: "google/gemini-3.7-flash",
      servedModel: null,
    };
    expect(readTurnProvenance(turnProvenanceData(salvaged))).toEqual(salvaged);
  });

  it("defaults an omitted served model to null rather than undefined", () => {
    // jsonb has no undefined. A field written as undefined simply vanishes, and
    // a reader looking for it cannot tell "not reported" from "never recorded".
    const built = turnProvenanceData({
      narrator: "gm",
      promptVersion: "2.8.0",
      model: "m",
    });
    expect(built.provenance.served_model).toBeNull();
  });

  it("reads nothing from a turn written before the field existed", () => {
    // Every narration event already in the ledger. Null is the honest answer:
    // those turns genuinely have no provenance, and inventing one would be
    // worse than admitting it.
    expect(readTurnProvenance({ walkOns: [], title: "A quiet evening" })).toBeNull();
  });

  it("refuses a payload whose narrator is not one of the two", () => {
    expect(
      readTurnProvenance({
        provenance: { narrator: "oracle", prompt_version: "1", model: "m", served_model: null },
      }),
    ).toBeNull();
  });

  it("writes nothing rather than throwing when a turn arrives with no provenance", () => {
    // Bookkeeping must never cost a turn. By the time the narration event is
    // written the dice have been rolled and the encounter saved, so a caller
    // that did not supply a stamp loses the stamp and keeps the turn. A test
    // double returning a bare response is how this was found.
    expect(turnProvenanceDataIfAny(undefined)).toEqual({});
    expect(turnProvenanceDataIfAny(null)).toEqual({});
    expect(readTurnProvenance({ ...turnProvenanceDataIfAny(undefined) })).toBeNull();
  });

  it("writes the full stamp when there is one", () => {
    expect(turnProvenanceDataIfAny(written)).toEqual(turnProvenanceData(written));
  });

  it("treats a missing, null, array or malformed payload as no provenance", () => {
    expect(readTurnProvenance({})).toBeNull();
    expect(readTurnProvenance(null)).toBeNull();
    expect(readTurnProvenance([1, 2])).toBeNull();
    expect(readTurnProvenance({ provenance: "2.8.0" })).toBeNull();
    expect(readTurnProvenance({ provenance: { narrator: "gm" } })).toBeNull();
  });
});

describe("an Improvement Point award survives the round trip", () => {
  it("reads back what the builder writes", () => {
    const wire = ipAwardedEventData({ ip: 40, finished: true, kinds: ["won", "word"], day: 15 });
    expect(readIpAwardedEventData(JSON.parse(JSON.stringify(wire)))).toEqual({
      ip: 40,
      kind: "job",
      day: 15,
      counted: { finished: true, kinds: ["won", "word"] },
    });
  });

  it("reads the ones a model judged, and the oldest, as counted by nobody", () => {
    const award = { ip: 30, source: "explorer", descriptor: "Frequent.", fromStandout: false };
    const playstyles = { primary: "explorer", secondary: "socializer" };
    expect(readIpAwardedEventData({ award, playstyles, kind: "life", day: 15 })).toEqual({
      ip: 30,
      kind: "life",
      day: 15,
      counted: null,
    });
    expect(readIpAwardedEventData({ award, judgement: {}, playstyles })).toEqual({
      ip: 30,
      kind: "job",
      day: null,
      counted: null,
    });
  });

  it("refuses a payload with no award in it", () => {
    expect(readIpAwardedEventData({ kind: "life", day: 3 })).toBeNull();
    expect(readIpAwardedEventData({ award: { source: "group" } })).toBeNull();
    expect(readIpAwardedEventData(null)).toBeNull();
  });
});

describe("pinned goals survive the round trip", () => {
  it("reads back every kind of goal the builder writes", () => {
    const goals = [
      { kind: "skill" as const, skillId: "handgun", specialization: null, level: 7 },
      { kind: "chrome" as const, itemId: "kerenzikov", owned: 0 },
      { kind: "standing" as const, factionId: "tyger_claws" as const, atLeast: 2 },
    ];
    const wire = JSON.parse(JSON.stringify(goalsPinnedEventData(goals)));
    expect(readGoalsPinnedEventData(wire)).toEqual(goals);
  });

  it("drops an entry it cannot read rather than the whole list", () => {
    expect(
      readGoalsPinnedEventData({
        goals: [
          { kind: "rank", rank: 6 },
          { kind: "standing", factionId: "ncpd", atLeast: 2 },
          { kind: "standing", factionId: "not_a_faction", atLeast: 2 },
          { kind: "mystery" },
        ],
      }),
    ).toEqual([{ kind: "standing", factionId: "ncpd", atLeast: 2 }]);
    expect(readGoalsPinnedEventData(null)).toEqual([]);
  });
});

describe("the settlement receipt, as Reputation reads it", () => {
  // The shape settle_job stores: the whole AftermathReport as the event's data.
  const receipt = {
    findings: [
      { observation: "witness", count: 2, because: "2 walked away" },
      { observation: "loud", count: 1, because: "it was loud" },
      { observation: "not_a_thing", count: 4, because: "drift" },
    ],
    payment: { agreed: 1500, paid: 1500, roll: {} },
    mechanical: {},
    survivors: [],
  };

  it("reads what was noticed and the fee agreed", () => {
    expect(readJobSettledEventData(receipt)).toEqual({
      noticed: { witness: 2, loud: 1 },
      agreed: 1500,
    });
  });

  it("refuses something that is not a receipt", () => {
    expect(readJobSettledEventData({ payment: { agreed: 9 } })).toBeNull();
    expect(readJobSettledEventData(null)).toBeNull();
  });
});

describe("purchase and shop_seen", () => {
  it("round-trips a purchase, and reads one written before it carried a day as undated", async () => {
    const { purchaseEventData, readPurchaseEventData } = await import("../ledger");
    const written = purchaseEventData({
      vendorId: "gun_shop@d3",
      kind: "weapon",
      itemId: "sniper_rifle",
      quantity: 1,
      cost: 500,
      saved: 0,
      stockKey: "line",
      day: 9,
    });
    expect(readPurchaseEventData(JSON.parse(JSON.stringify(written)))).toEqual(written);
    const old = readPurchaseEventData({ vendorId: "street", kind: "gear", itemId: "rope_60m_yd" });
    expect(old?.day).toBeNull();
    expect(readPurchaseEventData({ kind: "gear" })).toBeNull();
  });

  it("round-trips a look at a shelf", async () => {
    const { shopSeenEventData, readShopSeenEventData } = await import("../ledger");
    const written = shopSeenEventData({ vendorId: "street@o3", day: 4, backRoom: true });
    expect(readShopSeenEventData(JSON.parse(JSON.stringify(written)))).toEqual(written);
    expect(readShopSeenEventData({ vendorId: "street@o3" })).toBeNull();
  });
});

describe("haggle", () => {
  it("round-trips, and a lost argument carries no discount", async () => {
    const { haggleEventData, readHaggleEventData } = await import("../ledger");
    const won = haggleEventData({
      vendorId: "gun_shop@d3",
      won: true,
      percent: 10,
      day: 4,
      actorTotal: 17,
      opponentTotal: 12,
      approachId: "flaws",
    });
    expect(readHaggleEventData(JSON.parse(JSON.stringify(won)))).toEqual(won);
    const lost = haggleEventData({ ...won, day: 4, won: false });
    expect(lost.percent).toBe(0);
    expect(readHaggleEventData({ vendorId: "x" })).toBeNull();
  });

  it("answers for one seller on one day, and an undated row answers for none", async () => {
    const { haggleEventData, haggleOn } = await import("../ledger");
    const row = (vendorId: string, day: number, won: boolean) => ({
      type: "haggle",
      data: haggleEventData({ vendorId, won, percent: 10, day, actorTotal: 0, opponentTotal: 0 }),
    });
    const events = [
      row("a", 1, false),
      row("a", 2, true),
      { type: "haggle", data: { vendorId: "b", won: true, percent: 10 } },
    ];
    expect(haggleOn(events, "a", 1)).toEqual({ won: false, percent: 0 });
    expect(haggleOn(events, "a", 2)).toEqual({ won: true, percent: 10 });
    expect(haggleOn(events, "a", 3)).toBeNull();
    expect(haggleOn(events, "b", 1)).toBeNull();
  });
});

describe("the player check shown after a reload", () => {
  it("keeps the prompt, skill, question and Luck cost with a saved roll", () => {
    const data = {
      prompt_event_id: "q1",
      skill_name: "Basic Tech",
      intent: "Test the reader",
      luck_spent: 2,
    };
    expect(readPlayerCheckData(data)).toEqual({
      promptId: "q1",
      skillName: "Basic Tech",
      intent: "Test the reader",
      luckSpent: 2,
    });
    expect(readPlayerCheckData({ ...data, auto: true })).toBeNull();
  });

  it("still reads old receipts without bringing back automatic rolls", () => {
    expect(readPlayerCheckData({ prompt_event_id: "q0" })).toEqual({
      promptId: "q0",
      skillName: "Skill",
      intent: "",
      luckSpent: 0,
    });
    expect(readPlayerCheckData({ skill_name: "First Aid" })).toBeNull();
    expect(readPlayerCheckData(null)).toBeNull();
  });
});

describe("bench and newsroom records", () => {
  it("keeps a failed attempt and rejects an unknown item kind", () => {
    const attempt = { kind: "gear", itemId: "techtool", built: false, dv: 17, total: 15 } as const;
    const data = fabricationEventData({
      ...attempt,
      materialsCost: 50,
      spent: 0,
      minutes: 60,
      slot: "gear",
    });
    expect(readFabrication(data)).toEqual(attempt);
    expect(readFabrication({ ...data, kind: "fashion" })).toBeNull();
    expect(readFabrication({ ...data, built: "no" })).toBeNull();
  });
  it("distinguishes a story nobody believed from one predating the result field", () => {
    const story = { day: 7, factionId: "ncpd", believed: false, evidencePieces: 0 } as const;
    const data = storyPublishedEventData({ ...story, clockSegments: 0, standing: 0 });
    expect(readStoryPublished(data)).toEqual(story);
    expect(readStoryPublished({ day: 7, factionId: "ncpd" })).toEqual({
      ...story,
      believed: null,
      evidencePieces: null,
    });
    expect(readStoryPublished({ ...data, day: "7" })).toBeNull();
    expect(readStoryPublished({ ...data, factionId: "unknown" })).toBeNull();
  });
});
