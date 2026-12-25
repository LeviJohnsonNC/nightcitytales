import { describe, expect, it } from "vitest";
import {
  CAST_ROLES,
  castSuccessor,
  districtProfile,
  fightAftermath,
  generateCast,
  screamsheet,
  successionNews,
  whatTheRoomDid,
  type LifeFight,
  type LifeFightResult,
} from "@/engine";
import {
  attackEventData,
  lifeFightSettledEventData,
  readLifeFightMarks,
  thingWentData,
  type ThingWent,
} from "../ledger";
import type { SettlementEvent } from "../settlement";

const bouncer = { id: "the_bouncer", name: "The bouncer" };
const gio = { id: "gio", name: "Gio Katz" };
const fight = (over: Partial<LifeFight> = {}): LifeFight => ({
  against: [{ ...bouncer, kind: "fists" }],
  others: [gio],
  crowd: "few",
  wants: "beat",
  ...over,
});
const result = (over: Partial<LifeFightResult> = {}): LifeFightResult => ({
  ending: "won",
  dead: [],
  down: [bouncer],
  ran: [],
  standing: [],
  beside: [],
  watched: [gio],
  broken: [],
  wrecked: [],
  ...over,
});
const shot = {
  type: "attack",
  data: attackEventData({
    attacker: "V",
    target: "The bouncer",
    hit: true,
    margin: 2,
    applied: {
      damageThroughArmor: 6,
      bonusDamage: 0,
      hpAfter: 10,
      totalHpLoss: 6,
      spBefore: 7,
      spAfter: 6,
      ablated: true,
      criticalInjury: false,
      armorLocation: "body",
    },
  }),
};
const after = (f = fight(), r = result(), shots = 0, district = "the_glen") =>
  fightAftermath({
    fight: f,
    result: r,
    events: Array.from({ length: shots }, () => shot),
    playerName: "V",
    at: "g6",
    day: 4,
    response: districtProfile(district)?.response,
  });
const heard = (a: ReturnType<typeof after>) =>
  a.reports.map((r) => `${r.observation}:${r.factionId ?? ""}`);

describe("what a fight leaves behind", () => {
  it("only reaches the city when there was something to hear", () => {
    expect(heard(after())).toEqual([]);
    expect(after().police).toBe("");
    expect(heard(after(fight(), result(), 3))).toEqual(["wounded:", "loud:", "witness:"]);
    // Nobody saw it who was not in it.
    expect(heard(after(fight(), result({ watched: [] }), 1))).toEqual(["wounded:"]);
    expect(heard(after(fight(), result({ dead: [bouncer], down: [], watched: [] })))).toEqual([
      "killed:",
    ]);
  });

  it("hears a car go up, and not a shelf come down", () => {
    const went = (how: ThingWent, label: string) => ({
      type: "cover_damaged",
      data: thingWentData({ attacker: "V", playerAttack: true, cover: "a", label, went: how }),
    });
    const by = (...events: SettlementEvent[]) => {
      const { reports, police } = fightAftermath({
        ...{ fight: fight(), result: result({ watched: [] }), events, playerName: "V", at: "g6" },
        ...{ day: 4, response: districtProfile("the_glen")?.response },
      });
      return [reports.map((r) => r.observation), !!police];
    };
    expect(by(went("blew up", "car"))).toEqual([["loud"], true]);
    expect(by(went("pushed over", "shelf"))).toEqual([[], false]);
    expect(whatTheRoomDid([went("set burning", "car"), went("blew up", "car")])).toEqual([
      "The car blew up.",
    ]);
    expect(whatTheRoomDid([went("set burning", "car"), went("blew up", "oil drums")])).toEqual([
      "The oil drums blew up.",
      "The car had been set alight, and had not gone up when it ended.",
    ]);
  });

  it("is laid at the door of whoever they plainly were, and nobody’s else", () => {
    const against = (name: string, kind: "smg" | "cop") => [{ id: "x", name, kind }];
    const shoot = (name: string, kind: "smg" | "cop") =>
      heard(after(fight({ against: against(name, kind) }), result({ watched: [] }), 1));
    expect(shoot("Tyger Claw with the sword", "smg")).toEqual(["wounded:tyger_claws"]);
    expect(shoot("Officer Bell", "cop")).toEqual(["wounded:ncpd"]);
    expect(shoot("A ganger", "smg")).toEqual(["wounded:"]);
    // Putting a police officer on the floor with bare hands is heard about too.
    expect(after(fight({ against: against("Officer Bell", "cop") })).police).toBe("");
  });

  it("says who is coming the way the district would, and only to somebody still there", () => {
    const line = (district: string, over?: Partial<LifeFightResult>) =>
      after(fight(), result(over), 1, district).police;
    expect(line("the_glen")).toBe("Somebody has called it in, and NCPD are on their way.");
    expect(line("charter_hill")).toBe("Militech are already pulling up outside.");
    expect(line("rancho_coronado")).toMatch(/^Nobody is coming/);
    expect(line("the_glen", { ending: "lost" })).toBe("");
    for (const d of ["the_glen", "charter_hill", "rancho_coronado", "santo_domingo"])
      expect(line(d)).not.toMatch(/\d|\{|\(/);
  });

  it("is one thing each to remember, and no stranger’s name to forget", () => {
    const facts = Object.fromEntries(
      after(
        fight({ others: [gio, { id: "ann", name: "Ann" }] }),
        result({
          dead: [bouncer, { id: "crowd_1", name: "Bystander 2" }],
          down: [{ id: "ann", name: "Ann" }],
          beside: [gio],
        }),
      ).marks.remember.map((r) => [r.who, r.fact]),
    );
    expect(facts).toEqual({
      gio: "took the player’s side in a fight, day 4",
      ann: "was badly hurt in the player’s fight, with no part in it, day 4",
    });
  });

  it("survives the ledger", () => {
    const { marks } = after(fight(), result({ broken: ["pool table"], wrecked: ["p1"] }), 3);
    const data = lifeFightSettledEventData({ encounterId: "e", report: "r", day: 4, marks });
    expect(readLifeFightMarks(JSON.parse(JSON.stringify(data)))).toEqual({ ...marks, day: 4 });
    expect(readLifeFightMarks({ encounterId: "e", report: "r", day: 4 })).toBeNull();
  });

  it("makes the news for bodies and gunfire, never with a name in it", () => {
    const print = (a: ReturnType<typeof after>) =>
      screamsheet({
        handle: "Vex",
        events: [
          {
            id: "e1",
            seq: 1,
            type: "life_fight_settled",
            data: lifeFightSettledEventData({
              encounterId: "e",
              report: "r",
              day: 4,
              marks: a.marks,
            }),
          },
        ],
      });
    expect(print(after())).toEqual([]);
    const [item] = print(after(fight(), result({ dead: [bouncer] }), 3));
    expect(item).toMatchObject({ kind: "fight", kicker: "BODIES", day: 4, placeKey: "g6" });
    expect(`${item!.headline} ${item!.deck}`).not.toMatch(/Vex|bouncer|\{/i);
    expect(print(after(fight(), result(), 3))[0]).toMatchObject({ kicker: "NOISE" });
  });
});

describe("whoever takes over", () => {
  it("is somebody new, says so, and only for a job that needs doing", () => {
    for (let seed = 1; seed < 40; seed++) {
      const cast = generateCast({ seed });
      const met = cast.map((m) => m.name);
      for (const role of CAST_ROLES) {
        const { name: dead } = cast.find((m) => m.role === role)!;
        const next = castSuccessor({ seed, role, dead, met });
        if (!["fixer", "ripperdoc", "landlord"].includes(role)) {
          expect(next).toBeNull();
          continue;
        }
        expect(met).not.toContain(next!.name);
        expect(next).toEqual(castSuccessor({ seed, role, dead, met }));
        expect(next!.standing).toContain(dead);
        expect(successionNews(next!, dead)).toContain(next!.name);
        expect(next!.standing + successionNews(next!, dead)).not.toMatch(/[{}]/);
      }
    }
  });

  it("runs out in the end rather than inventing anybody", () => {
    const met: string[] = [];
    let dead = "";
    for (let i = 0; i < 20; i++) {
      const next = castSuccessor({ seed: 7, role: "fixer", dead, met });
      if (!next) break;
      expect(met).not.toContain(next.name);
      met.push(next.name);
      dead = next.name;
    }
    expect(met.length).toBeGreaterThan(3);
    expect(castSuccessor({ seed: 7, role: "fixer", dead, met })).toBeNull();
  });
});
