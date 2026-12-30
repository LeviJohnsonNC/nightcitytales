import { describe, expect, it } from "vitest";
import { generateJob } from "../../missions/generator";
import { jobFile, jobNow } from "../../openJob";
import { netActionEventData, readNetAction, readJobMoved, jobMovedEventData } from "../../ledger";
import { resolvePackageItem, resolvePackageCyberware } from "../../packageCatalog";
import { jobAt, options, type Action } from "../afterHours";
import { approach, readerAt, resumeRun, runnerKit, traceOf } from "../live";
import { perform } from "../turn";

const file = jobFile(generateJob(51))!;
const first = [{ missionId: file.missionId, day: 3 }];
const ready = approach(file, first, 4, 4, 31, ["sword", "armor"]);
const unlock: Action[] = ["jack", "backdoor", "backdoor", "control", "open"];

describe("a live reader", () => {
  it("requires a matching electronic obstacle at the job site", () => {
    expect(readerAt(file, first, 4, file.placeKey)).toBe("the corridor");
    expect(readerAt(file, first, 4, "elsewhere")).toBeNull();
    expect(readerAt({ ...file, room: "outside" }, first, 4, file.placeKey)).toBeNull();
    expect(
      readerAt(
        { ...file, parts: { ...file.parts, way: { ...file.parts.eyes, part: "way" } } },
        first,
        4,
        file.placeKey,
      ),
    ).toBeNull();
    expect(
      readerAt(file, [...first, { ...first[0]!, past: ["way"] }], 4, file.placeKey),
    ).toBeNull();
  });
  it("recognizes package gear, installed alternatives and optional programs", () => {
    const gear = [
      "Cyberdeck (7 Slots)",
      "Virtuality Goggles",
      "Program: Sword",
      "Program: Armor",
    ].map((name) => resolvePackageItem(name)?.id ?? name);
    const plugs = resolvePackageCyberware("Interface Plugs")!;
    expect(runnerKit(gear, [plugs])).toEqual({ missing: [], programs: ["armor", "sword"] });
    expect(runnerKit([], ["cyberarm_cyberdeck", plugs, "virtuality"]).missing).toEqual([]);
    expect(runnerKit([], []).missing).toHaveLength(3);
    expect(options(perform(ready, "jack"))).not.toContain("worm");
    const bare = perform(approach(file, first, 4, 7, 18, []), "jack");
    expect(bare.left).toBe(3);
    expect(options(bare)).not.toContain("armor");
  });
  it.each([false, true])("reloads after every move with a deep run = %s", (deep) => {
    let run = ready;
    const saved: typeof ready.moves = [...first];
    const route: Action[] = deep
      ? [...unlock, "descend", "sword", "sword", "identify", "out"]
      : [...unlock, "out"];
    for (const action of route) {
      const next = perform(run, action);
      const receipt = readNetAction(JSON.parse(JSON.stringify(netActionEventData(traceOf(next)))))!;
      for (const move of next.moves.slice(run.moves.length))
        saved.push(readJobMoved(jobMovedEventData(move))!);
      run = resumeRun(file, saved, receipt)!;
      expect(run).toEqual(next);
    }
    const now = jobNow(file, saved, 4);
    expect(now.past).toEqual(["way"]);
    expect(now.learned).toEqual(deep ? ["eyes"] : []);
    expect(now.inHand).toBe(false);
    expect(run.hp).toBe(deep ? 15 : 31);
    expect(run.exit).toBe("safe");
    expect(options(run)).toEqual([]);
  });
  it("cannot replay an illegal move and keeps alarms and the nonlethal cutoff", () => {
    const one = approach(file, first, 4, 4, 2, []);
    const entered = perform(one, "jack");
    expect(resumeRun(file, first, { ...traceOf(entered), actions: ["jack", "open"] })).toBeNull();
    expect(jobAt(perform(entered, "pull")).alarm).toBeGreaterThan(0);
    const hit = [...unlock, "descend" as const].reduce((r, a) => perform(r, a), one);
    expect(hit.hp).toBe(1);
    expect(hit.exit).toBe("overload");
  });
});
