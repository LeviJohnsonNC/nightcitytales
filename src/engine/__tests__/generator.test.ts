import { describe, expect, it } from "vitest";
import {
  advance,
  availableExits,
  currentBeat,
  generateJob,
  getMission,
  isSiteCombatClimax,
  resolveSiteCombat,
  isGeneratedJobId,
  jobFromId,
  jobIdForSeed,
  missionOffer,
  missionPayout,
  rollJobSeed,
  seedFromJobId,
  startMission,
  validateMission,
  NIGHT_AT_THE_OPERA,
  OPEN_BEAT,
  type Mission,
  weighForce,
} from "../index";
import content from "@/data/missions/job-content.json";
import { DISTRICTS, getDistrict } from "../geography";
import { seededRng } from "../dice";
import { fillSlots } from "../missions/generator";

const JOB_DISTRICTS = (content as unknown as { districts: { key: string; name: string }[] })
  .districts;

/** A spread of seeds, fixed so a failure is always reproducible. */
const SEEDS = Array.from({ length: 250 }, (_, i) => i * 7919 + 13);

describe("job ids carry their own seed", () => {
  it("round-trips a seed through an id", () => {
    for (const seed of [0, 1, 42, 0xdeadbeef, 0xffffffff]) {
      expect(seedFromJobId(jobIdForSeed(seed))).toBe(seed >>> 0);
    }
  });

  it("recognises generated ids and rejects authored ones", () => {
    expect(isGeneratedJobId(jobIdForSeed(7))).toBe(true);
    expect(isGeneratedJobId("night-at-the-opera")).toBe(false);
    expect(isGeneratedJobId("job-")).toBe(false);
    expect(isGeneratedJobId("job-nothex!")).toBe(false);
    expect(isGeneratedJobId("job-1234567")).toBe(false); // too short
    expect(seedFromJobId("night-at-the-opera")).toBeNull();
  });

  it("gives every job an id that regenerates it", () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const job = generateJob(seed);
      expect(jobFromId(job.id)).toEqual(job);
    }
  });
});

describe("generation is deterministic", () => {
  it("produces an identical mission for the same seed", () => {
    for (const seed of SEEDS.slice(0, 40)) {
      expect(generateJob(seed)).toEqual(generateJob(seed));
    }
  });

  it("does not depend on call order", () => {
    const a = generateJob(101);
    generateJob(999); // advance nothing shared
    expect(generateJob(101)).toEqual(a);
  });

  it("truncates a seed to 32 bits consistently", () => {
    expect(generateJob(0)).toEqual(generateJob(0x100000000));
  });
});

describe("every generated job is walkable", () => {
  it("passes structural validation for every seed tried", () => {
    for (const seed of SEEDS) {
      const problems = validateMission(generateJob(seed));
      expect(problems, `seed ${seed}: ${problems.join("; ")}`).toEqual([]);
    }
  });

  it("can be played from start to a completed Resolution down either branch", () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const mission = generateJob(seed);
      for (const branch of [0, 1]) {
        let runtime = startMission(mission);
        let guard = 0;
        while (runtime.status === "active" && guard < 20) {
          if (isSiteCombatClimax(mission, runtime.currentBeatId)) {
            runtime = resolveSiteCombat(mission, runtime, true);
            break;
          }
          // The other way to run one is played in Life (openJob.test.ts).
          const exits = availableExits(mission, runtime).filter((exit) => exit.to !== OPEN_BEAT);
          if (exits.length === 0) break;
          const exit = exits[Math.min(branch, exits.length - 1)];
          runtime = advance(mission, runtime, exit!.to);
          guard += 1;
        }
        expect(runtime.status, `seed ${seed} branch ${branch}`).toBe("completed");
        expect(currentBeat(mission, runtime).type).toBe("resolution");
        // And it arrives with its objective actually closed. Settlement counts
        // these to decide both what it prints and whether the job went badly
        // (`messy: done < total`), so an objective stuck on "active" made every
        // finished job report 0/N closed and settle as a mess.
        expect(runtime.objectives.length, `seed ${seed} branch ${branch}`).toBe(1);
        expect(runtime.objectives.every((o) => o.status === "done")).toBe(true);
      }
    }
  });

  it("offers a real choice at the legwork beat, and the two lead somewhere different", () => {
    const mission = generateJob(2024);
    const legwork = mission.beats.find((b) => b.id === "legwork");
    expect(legwork?.exits).toHaveLength(2);
    expect(legwork?.exits[0]?.to).not.toBe(legwork?.exits[1]?.to);
    expect(legwork?.exits[0]?.sets).not.toEqual(legwork?.exits[1]?.sets);
  });

  it("always carries an objective and a payout", () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const mission = generateJob(seed);
      const start = mission.beats.find((b) => b.id === mission.startBeatId);
      expect(start?.objectives?.length).toBeGreaterThan(0);
      const payout = missionPayout(mission);
      expect(payout?.total).toBeGreaterThan(0);
      expect(payout!.upfront).toBeLessThan(payout!.total);
    }
  });
});

describe("generated prose is fully filled in", () => {
  it("leaves no unresolved {slot} anywhere in any job", () => {
    for (const seed of SEEDS) {
      const mission = generateJob(seed);
      const text = JSON.stringify(mission);
      expect(text, `seed ${seed}`).not.toMatch(/\{[a-zA-Z_]\w*\}/);
    }
  });

  it("throws on a template naming a slot that was never supplied", () => {
    expect(() => fillSlots("a {nope} b", { patron: "x" })).toThrow(/unknown slot/);
  });

  it("never starts a sentence with a lowercase word", () => {
    // Slot values spliced after a period used to read "...turns. it was never
    // meant to be edited". Structure tests cannot see that; this can.
    for (const seed of SEEDS) {
      const mission = generateJob(seed);
      for (const beat of mission.beats) {
        for (const prose of [beat.readAloud, beat.gmBrief]) {
          if (!prose) continue;
          const bad = prose.match(/[.!?]\s+[a-z]\w+/g) ?? [];
          expect(bad, `seed ${seed}, beat ${beat.id}`).toEqual([]);
        }
      }
    }
  });

  it("does not splice the full target name where a short reference belongs", () => {
    // "a room with a braindance master recording in it" reads like a stutter;
    // the later beats use the short form ({the}) instead.
    for (const seed of SEEDS.slice(0, 80)) {
      const mission = generateJob(seed);
      const climax = mission.beats.find((b) => b.id === "climax");
      expect(climax?.gmBrief).not.toMatch(/\ba (?:sealed|prototype|crate|braindance|witness)/);
    }
  });

  it("does not claim a book as its source", () => {
    const mission = generateJob(5);
    expect(mission.source).toBe("Procedurally generated job");
    expect(mission.source).not.toMatch(/pg\.|page/i);
  });
});

describe("generated checks stay inside the printed rules", () => {
  it("names only printed Skills and published DVs", () => {
    // checkFrom throws on either, so a clean run over many seeds is the
    // assertion; this also pins the DVs to the published set explicitly.
    const published = new Set([9, 13, 15, 17, 21, 24, 29]);
    for (const seed of SEEDS) {
      for (const beat of generateJob(seed).beats) {
        for (const check of beat.checks ?? []) {
          expect(published.has(check.dv), `seed ${seed}: DV ${check.dv}`).toBe(true);
        }
      }
    }
  });
});

describe("getMission resolves generated and authored alike", () => {
  it("returns an authored mission unchanged", () => {
    expect(getMission(NIGHT_AT_THE_OPERA.id)).toBe(NIGHT_AT_THE_OPERA);
  });

  it("rebuilds a generated job from its id alone", () => {
    const id = jobIdForSeed(31337);
    expect(getMission(id).id).toBe(id);
    expect(getMission(id)).toEqual(generateJob(31337));
  });

  it("still throws on an id that is neither", () => {
    expect(() => getMission("no-such-mission")).toThrow(/No registered mission/);
  });
});

describe("the authored mission is well-formed too", () => {
  it("validates, which is what makes the validator worth trusting", () => {
    expect(validateMission(NIGHT_AT_THE_OPERA)).toEqual([]);
  });
});

describe("validateMission catches what it claims to", () => {
  const base = (): Mission => ({
    id: "t",
    title: "T",
    source: "test",
    startBeatId: "a",
    beats: [
      { id: "a", type: "hook", title: "A", gmBrief: "", exits: [{ to: "b", label: "on" }] },
      { id: "b", type: "resolution", title: "B", gmBrief: "", exits: [] },
    ],
  });

  it("accepts a sound graph", () => {
    expect(validateMission(base())).toEqual([]);
  });

  it("catches an exit to nowhere", () => {
    const m = base();
    m.beats[0]!.exits = [{ to: "ghost", label: "on" }];
    expect(validateMission(m).join()).toMatch(/does not exist/);
  });

  it("catches a start beat that is not in the mission", () => {
    const m = base();
    m.startBeatId = "elsewhere";
    expect(validateMission(m).join()).toMatch(/not a beat/);
  });

  it("catches an unreachable beat", () => {
    const m = base();
    m.beats.push({ id: "orphan", type: "dev", title: "O", gmBrief: "", exits: [] });
    expect(validateMission(m).join()).toMatch(/unreachable/);
  });

  it("catches a mission that can never complete", () => {
    const m = base();
    m.beats[1]!.type = "dev";
    m.beats[1]!.exits = [{ to: "a", label: "back" }];
    expect(validateMission(m).join()).toMatch(/never complete/);
  });

  it("catches a duplicate beat id", () => {
    const m = base();
    m.beats.push({ id: "a", type: "dev", title: "dupe", gmBrief: "", exits: [] });
    expect(validateMission(m).join()).toMatch(/Duplicate beat id/);
  });
});

describe("rollJobSeed", () => {
  it("is a 32-bit unsigned integer", () => {
    for (const value of [0, 0.5, 0.999999]) {
      const seed = rollJobSeed(() => value);
      expect(Number.isInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThanOrEqual(0xffffffff);
    }
  });

  it("produces ids that regenerate, drawn from a seeded stream", () => {
    const rng = seededRng(4);
    for (let i = 0; i < 25; i += 1) {
      const id = jobIdForSeed(rollJobSeed(rng));
      expect(validateMission(getMission(id))).toEqual([]);
    }
  });
});

describe("variety", () => {
  it("does not hand every player the same job", () => {
    const titles = new Set(SEEDS.map((seed) => generateJob(seed).title));
    expect(titles.size).toBeGreaterThan(5);
    const signatures = new Set(
      SEEDS.map((seed) => {
        const m = generateJob(seed);
        return `${m.title}|${m.subtitle}|${m.patron}`;
      }),
    );
    // Distinct jobs across 250 seeds — the pools multiply out to far more.
    expect(signatures.size).toBeGreaterThan(100);
  });
});

describe("the offer a generated job is pitched as", () => {
  it("gives every job a broker, a pitch and something being asked for", () => {
    for (const seed of SEEDS) {
      const offer = missionOffer(generateJob(seed));
      expect(offer.brokerName).not.toBe("");
      expect(offer.brokerKey).toMatch(/^[a-z0-9_]+$/);
      expect(offer.pitch).not.toContain("{");
      expect(offer.ask).not.toContain("{");
      expect(offer.patronName).not.toBe("");
      expect(offer.opposition).not.toBe("");
    }
  });

  it("never names the client, or what is waiting, in the pitch", () => {
    // The pitch is what the player hears for free. Both of these are what
    // negotiating an offer BUYS (engine/negotiation.ts), so a template that
    // leaks either one quietly makes an ask worthless. Guarded across every
    // seed because it is a property of the content, not of one job.
    for (const seed of SEEDS) {
      const offer = missionOffer(generateJob(seed));
      expect(offer.pitch).not.toContain(offer.patronName);
      expect(offer.pitch).not.toContain(offer.patronOrg);
      expect(offer.pitch).not.toContain(offer.opposition);
    }
  });

  it("pays what the mission's printed reward pays", () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const job = generateJob(seed);
      expect(missionPayout(job)?.total).toBeGreaterThan(0);
    }
  });
});

describe("the opposition waiting in a generated job", () => {
  it("is decided when the job is, not when it is described", () => {
    const job = generateJob(42);
    expect(job.force).toBeTruthy();
    expect(job.force!.members.length).toBeGreaterThan(0);
  });

  it("is the same fight every time the same job is read", () => {
    // A job the campaign stores by id alone must reconstitute to the same
    // people, or pushing the fee could quietly change what is in the building.
    const a = generateJob(123456).force!;
    const b = jobFromId(jobIdForSeed(123456))!.force!;
    expect(b.forceKey).toBe(a.forceKey);
    expect(b.size).toBe(a.size);
    expect(b.members.map((m) => `${m.key}:${m.profile.key}`)).toEqual(
      a.members.map((m) => `${m.key}:${m.profile.key}`),
    );
  });

  it("matches the opposition the offer names", () => {
    // The fiction picks who; the seed only picks how many. A job pitched as
    // "corporate security" that fields a scavver crew is two different jobs.
    for (let seed = 0; seed < 60; seed += 1) {
      const job = generateJob(seed);
      const named = job.offer!.opposition.toLowerCase();
      const force = job.force!;
      if (named.startsWith("corporate security")) expect(force.forceKey).toBe("corporate");
      if (named.startsWith("a scavver crew")) expect(force.forceKey).toBe("scavvers");
      if (named.startsWith("maelstrom")) expect(force.forceKey).toBe("boostergang");
      if (named.startsWith("militech")) expect(force.forceKey).toBe("military");
    }
  });

  it("carries real stat blocks, not names", () => {
    const first = generateJob(7).force!.members[0]!;
    expect(first.profile.hp).toBeGreaterThan(0);
    expect(first.profile.ref).toBeGreaterThan(0);
    expect(first.profile.rangeType).toBeTruthy();
  });

  it("fields fights of different sizes across seeds", () => {
    const sizes = new Set<string>();
    for (let seed = 0; seed < 200; seed += 1) sizes.add(generateJob(seed).force!.size);
    expect(sizes.size).toBeGreaterThan(1);
  });

  it("never fields a fight nobody could survive, or nobody would notice", () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const n = generateJob(seed).force!.members.length;
      // ONE is now a real fight, not an empty room. The floor used to be two,
      // from when force sizes were budgeted for a crew; against a single
      // Edgerunner one Mook is the printed baseline for a challenging but
      // winnable encounter, and two is already over their share.
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(8);
    }
  });

  it("keeps generated opposition inside the rollable ladder", () => {
    // Deliberately NOT "never a situation". For one Edgerunner the printed
    // ratio leaves only two fair rungs — a Mook is fair, two is dangerous, and
    // three is already a situation — so a "heavy" job genuinely is one, and
    // pretending otherwise would be the fudge this whole change exists to
    // avoid. What must never be rolled is the crew-sized set above it, and what
    // must never happen is a situation arriving UNANNOUNCED: beginEncounter
    // writes the verdict into the ledger before the first shot.
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed += 1) {
      const members = generateJob(seed).force!.members;
      const weight = weighForce(members);
      seen.add(weight.verdict);
      // The old crew "heavy" was six bodies and 8+ Mook-equivalents.
      expect(weight.load).toBeLessThanOrEqual(4);
    }
    // And the ladder is a ladder: not every night in Night City is the same.
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe("work reaches the whole city", () => {
  it("can put a job in every district on the map", () => {
    // The wire used to draw from eight districts of twenty-four, so two thirds
    // of Night City could never be where the work was — including everywhere
    // the player had gone out of their way to get to know.
    const covered = new Set(JOB_DISTRICTS.map((d) => d.key));
    const missing = DISTRICTS.filter((d) => !covered.has(d.key)).map((d) => d.key);
    expect(missing).toEqual([]);
  });

  it("names each of them the way the atlas does", () => {
    // A colour line is written by hand beside a key, so a key that drifts or a
    // name that disagrees with the atlas shows up here rather than in a job.
    for (const row of JOB_DISTRICTS) {
      const district = getDistrict(row.key);
      expect(district, `${row.key} is not a district`).toBeDefined();
      expect(district!.name, row.key).toBe(row.name);
    }
  });

  it("has somewhere in every one of them for the work to actually be at", () => {
    // pickPlaceIn returns null for a district the atlas gives no locations, and
    // a job with no address is a job on a map pin and nowhere else.
    for (const row of JOB_DISTRICTS) {
      expect(getDistrict(row.key)!.locations.length, row.key).toBeGreaterThan(0);
    }
  });
});
