import { describe, expect, it } from "vitest";
import {
  bystanderMood,
  bystanderStep,
  composeLifeFight,
  crowdLine,
  shotObstacles,
  type BystanderMood,
} from "@/engine";

const scene = (locationKey: string) =>
  composeLifeFight({
    id: "n",
    locationKey,
    name: "Somewhere",
    where: "the main room",
    fight: {
      against: [{ id: "bouncer", name: "The bouncer", kind: "pistol" }],
      others: [],
      crowd: "packed",
      wants: "beat",
    },
  });
/** Somebody of each kind, found rather than invented. */
const one = (mood: BystanderMood) =>
  Array.from({ length: 50 }, (_, i) => `person_${i}`).find((id) => bystanderMood(id) === mood)!;

const setup = (key: string) => {
  const { layout, actors } = scene(key);
  const { arena } = layout;
  const fighters = [
    arena.playerStart,
    ...actors.filter((a) => a.side === "hostile").map((a) => a.position),
  ];
  const crowd = actors.filter((a) => a.side === "neutral");
  const go = (mood: BystanderMood, at = crowd[0]!.position, round = 1) =>
    bystanderStep({
      arena,
      cover: {},
      who: one(mood),
      at,
      squares: 6,
      round,
      occupied: fighters,
      fighters,
    });
  return { arena, fighters, crowd, go };
};

describe("people with no part in it", () => {
  it("run until they are out, indoors and on the street", () => {
    for (const key of ["g6", "b1", "o3"]) {
      const { crowd, go } = setup(key);
      let at = crowd[0]!.position;
      let rounds = 0;
      for (let out = false; !out; rounds++) {
        expect(rounds, key).toBeLessThan(12);
        const step = go("run", at);
        expect(step.did).toBe("ran");
        expect(step.path[0]).toEqual(at);
        out = step.out;
        at = step.path.at(-1)!;
      }
    }
  });

  it("hide where nobody with a gun can see them, and then stay there", () => {
    const { arena, fighters, crowd, go } = setup("g6");
    let hid = 0;
    for (const { position } of crowd) {
      const step = go("hide", position);
      if (step.did !== "hid") continue;
      hid++;
      const spot = step.path.at(-1)!;
      for (const f of fighters) expect(shotObstacles(arena, f, spot, {}).length).toBeGreaterThan(0);
      expect(go("hide", spot).did).toBe("stayed");
    }
    expect(hid).toBeGreaterThan(0);
  });

  it("freeze for a round and no longer", () => {
    const { go } = setup("g6");
    expect(go("freeze").did).toBe("froze");
    expect(go("freeze", undefined, 2).did).toBe("ran");
  });

  it("are a mix, and the same people every time", () => {
    const moods = Array.from({ length: 200 }, (_, i) => bystanderMood(`crowd_${i}`));
    const share = (mood: BystanderMood) => moods.filter((m) => m === mood).length / moods.length;
    expect(share("run")).toBeCloseTo(0.5, 0.8);
    expect(share("hide")).toBeCloseTo(0.3, 0.8);
    expect(share("freeze")).toBeCloseTo(0.2, 0.8);
    expect(bystanderMood("gio")).toBe(bystanderMood("gio"));
  });

  it("are counted when nobody knows them and named when somebody does", () => {
    const did = (key: string, name: string, what: "ran" | "hid" | "froze", out = false) => ({
      key,
      name,
      did: what,
      out,
    });
    expect(
      crowdLine([
        did("crowd_0", "Bystander 1", "ran"),
        did("crowd_1", "Bystander 2", "ran"),
        did("gio", "Gio Katz", "hid"),
        did("crowd_2", "Bystander 3", "ran", true),
        did("ana", "Ana", "ran", true),
      ]),
    ).toBe("2 strangers run for the way out. Gio Katz gets down out of sight. Ana gets out.");
    expect(crowdLine([did("crowd_0", "Bystander 1", "froze")])).toBe("A stranger freezes.");
    expect(crowdLine([])).toBe("");
  });
});
