/** What is really waiting on a job the Game Master of Life runs: always the same for the
 * same job, always something the player can get past, and never a loose end. */
import { describe, expect, it } from "vitest";
import data from "@/data/missions/open-jobs.json";
import {
  startMission,
  DIFFICULTY_VALUES,
  FACTIONS,
  FIGHTER_KINDS,
  findFactionIn,
  finishOpenJob,
  foldJob,
  generateJob,
  isOpenJob,
  isRunOpen,
  isTheThing,
  JOB_ENDINGS,
  JOB_PARTS,
  jobClosing,
  jobFile,
  jobNow,
  LOOK_IDS,
  nextToLearn,
  OPEN_BEAT,
  openTheJob,
  readFighters,
  readJobMoved,
  jobMovedEventData,
  type JobMove,
  type Mission,
} from "@/engine";
import { roomNames } from "../placeLayout";

const jobs: Mission[] = [];
for (let seed = 0; jobs.length < 260; seed++) {
  const mission = generateJob(seed);
  if (isOpenJob(mission)) jobs.push(mission);
}
const files = jobs.map((mission) => jobFile(mission)!);
const [mission, file] = [jobs[0]!, files[0]!];
const move = (more: Partial<JobMove>, day = 10): JobMove => ({
  missionId: mission.id,
  day,
  ...more,
});

describe("what a job is made of", () => {
  it("comes out the same every time, and fills in every blank it has", () => {
    for (const [i, f] of files.entries()) {
      expect(generateJob(jobs[i]!.retrieval!.open!.seed).id).toBe(jobs[i]!.id);
      // The broker is the campaign's own, and is filled in where they are known.
      const text = JSON.stringify(f).replaceAll("{broker}", "");
      expect(text).not.toMatch(/\{[A-Za-z]+\}|undefined/);
      expect(Object.values(roomNames(f.placeKey))).toContain(f.room);
    }
    expect(new Set(files.map((f) => f.placeKey)).size).toBeGreaterThan(9);
    expect(new Set(files.map((f) => f.wrinkle.id)).size).toBe(data.wrinkles.length);
  });

  it("has printed difficulties, and guards a fight can be made of", () => {
    const ladder = DIFFICULTY_VALUES.map((d) => d.dv);
    for (const f of files) {
      for (const part of JOB_PARTS) expect(ladder).toContain(f.parts[part].dv);
      expect(readFighters(f.guards)).toEqual(f.guards);
      expect(new Set(f.guards.map((g) => g.id)).size).toBe(f.guards.length);
      for (const g of f.guards) {
        expect(FIGHTER_KINDS).toContain(g.kind);
        expect(LOOK_IDS).toContain(g.look.as);
        expect(g.name.length).toBeLessThanOrEqual(40);
      }
    }
  });

  it("says whose people they are whenever the offer does, so the city can hold it against them", () => {
    for (const [i, f] of files.entries()) {
      const whose = findFactionIn(jobs[i]!.offer!.opposition);
      expect(f.guards.map((g) => findFactionIn(g.name))).toEqual(f.guards.map(() => whose));
      expect(jobs[i]!.offer!.opposition).toContain(f.guards.length === 2 ? "two" : "three");
    }
    expect(FACTIONS.length).toBeGreaterThan(0);
  });

  it("knows the thing by any of its names", () => {
    expect(isTheThing("a sealed data shard", "the Shard")).toBe(true);
    expect(isTheThing("a sealed data shard", "a set of keys")).toBe(false);
    for (const m of jobs) {
      expect(isTheThing(m.retrieval!.open!.target, m.retrieval!.item)).toBe(true);
      expect(isTheThing(m.retrieval!.open!.target, m.retrieval!.open!.the)).toBe(true);
    }
  });
});

describe("where a job stands", () => {
  const at = (moves: JobMove[], day = 10) => jobNow(file, moves, day);

  it("starts with everything in the way and nobody any the wiser", () => {
    const now = at([move({})]);
    expect(now.left.map((o) => o.part)).toEqual([...JOB_PARTS]);
    expect(now).toMatchObject({ alarm: 0, inHand: false, over: null, wrinkle: null, due: 14 });
  });

  it("gets harder once they are looking, and calms down overnight", () => {
    const calm = at([move({})]).left[0]!.dv;
    const noisy = [move({}), move({ alarm: 1 }), move({ alarm: 1 })];
    expect(at(noisy).left[0]!.dv).toBeGreaterThan(calm);
    expect(at(noisy, 11).left[0]!.dv).toBe(calm);
    expect(at([...noisy, move({ alarm: 9 })]).alarm).toBe(3);
  });

  it("lets nobody stay past the guards once the alarm is up, or overnight", () => {
    const past = [move({}), move({ past: ["eyes", "way"] })];
    expect(at(past).past).toEqual(["eyes", "way"]);
    expect(at(past, 11).past).toEqual(["way"]);
    expect(at([...past, move({ alarm: 3 })]).past).toEqual(["way"]);
    // Unless there is nobody left to stay past.
    const beaten = at([...past, move({ alarm: 3, out: file.guards.map((g) => g.id) })]);
    expect(beaten.left.map((o) => o.part)).toEqual(["hold"]);
  });

  it("gives the easy ways past one at a time, and never one they have no use for", () => {
    expect(nextToLearn(at([move({})]), true)!.part).toBe("way");
    expect(nextToLearn(at([move({})]), false)!.part).toBe("eyes");
    const known = at([move({ learned: ["way"], past: ["hold"] })]);
    expect(nextToLearn(known, true)!.part).toBe("eyes");
    expect(nextToLearn(known, true, "hold")).toBeNull();
    expect(nextToLearn(at([move({})]), true, "hold")!.part).toBe("hold");
    expect(nextToLearn(known, true, "way")).toBeNull();
    expect(nextToLearn(at([move({ learned: ["way", "eyes", "hold"] })]), true)).toBeNull();
  });

  it("goes wrong only once they have it, and stops when they have seen to it", () => {
    const taken = [move({}), move({ past: ["way", "eyes", "hold"], taken: true })];
    expect(at(taken)).toMatchObject({ inHand: true, left: [], wrinkle: file.wrinkle });
    expect(at([...taken, move({ settled: true })]).wrinkle).toBeNull();
    const lost = at([...taken, move({ lost: true, alarm: 3 })]);
    expect(lost).toMatchObject({ inHand: false, wrinkle: null });
    expect(lost.left).toHaveLength(3);
  });

  it("is over when it ends, or when the client has stopped waiting", () => {
    expect(at([move({})], 14).over).toBeNull();
    expect(at([move({})], 15).over).toBe("late");
    // Somebody holding what the client paid for is never too late to be paid for it.
    expect(at([move({}), move({ taken: true })], 20).over).toBeNull();
    expect(at([move({}), move({ ended: "sold" }), move({ ended: "delivered" })]).over).toBe("sold");
    // A job started before anybody wrote the day down has no last day.
    expect(foldJob([], 40, 3).startedOn).toBe(40);
  });

  it("reads back off the ledger exactly as it was written", () => {
    const full = move({
      past: ["way"],
      learned: ["eyes"],
      alarm: 2,
      out: ["job_dobrev"],
      taken: true,
      lost: true,
      settled: true,
      ended: "gone",
    });
    expect(readJobMoved(JSON.parse(JSON.stringify(jobMovedEventData(full))))).toEqual(full);
    expect(readJobMoved({ job: { missionId: "x" } })).toBeNull();
    expect(readJobMoved({ job: { missionId: "x", day: 1, past: ["door"], ended: "won" } })).toEqual(
      { missionId: "x", day: 1 },
    );
  });
});

describe("a job from the beat graph’s side", () => {
  const taken = openTheJob(mission, startMission(mission));

  it("is one beat from the handshake to the payout", () => {
    expect(taken.currentBeatId).toBe(OPEN_BEAT);
    expect(isRunOpen(taken.currentBeatId, taken.completedBeats)).toBe(true);
    const done = finishOpenJob(mission, taken, true);
    expect(done).toMatchObject({ status: "completed", currentBeatId: "resolution" });
    expect(done.objectives.map((o) => o.status)).toEqual(["done"]);
    expect(isRunOpen(done.currentBeatId, done.completedBeats)).toBe(true);
    // Settling twice is settling once.
    expect(finishOpenJob(mission, done, true)).toBe(done);
    expect(finishOpenJob(mission, taken, false).currentBeatId).toBe("withdrawn");
  });

  it("leaves every other kind of job, and every job already started, as it was", () => {
    const other = Array.from({ length: 60 }, (_, i) => generateJob(i)).find((m) => !isOpenJob(m))!;
    const runtime = startMission(other);
    expect(openTheJob(other, runtime)).toBe(runtime);
    expect(jobFile(other)).toBeNull();
    expect(isRunOpen("background", ["hook"])).toBe(false);
  });

  it("has something to say about every way it can end", () => {
    for (const over of [...JOB_ENDINGS, "late"] as const) {
      const said = jobClosing(file, over, "Padre");
      expect(said.summary).toBeTruthy();
      if (over === "delivered") expect(said.summary).toContain(`Padre has ${file.item}`);
      expect(JSON.stringify(said)).not.toMatch(/[{}]\w|undefined/);
      expect(said.brokerStanding).toBeLessThanOrEqual(0);
    }
  });
});
