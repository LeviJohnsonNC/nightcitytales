/** The jobs the game puts together by itself, held to what the written ones are held to, for
 * every plot and everything that could be true in it. Reads no plot out loud. */
import { describe, expect, it } from "vitest";
import {
  getMission,
  isOpenJob,
  PLOTS,
  readTaleId,
  storyNow,
  stepsHere,
  storyOf,
  taleId,
  taleStory,
  truthIn,
  type Story,
  type TaleTie,
  type TaleTier,
} from "@/engine";
import {
  everyFlag,
  isWellMade,
  namesOnlyWhatIsThere,
  playedAtRandom,
} from "../../stories/__tests__/storyChecks";

const WARM: TaleTie = {
  feels: "warm",
  key: "met_ruth_calloway",
  name: "Ruth Calloway",
  is: "tends bar, and owes the player one",
  gender: "female",
};
const SOUR: TaleTie = { ...WARM, feels: "sour", key: "vega", name: "Vega", is: "an old enemy" };

/** For each thing that could be true, several of them, with and without somebody they know. */
function some(plot: string, truth: string, most: number): Story[] {
  const out: Story[] = [];
  for (let n = 1; out.length < most; n++) {
    const tier = (out.length % 3) as TaleTier;
    const tie = [WARM, SOUR, undefined][out.length % 3];
    const id = taleId({ plot, seed: Math.imul(n, 2654435761) >>> 0, tier, ...(tie && { tie }) });
    if (truthIn(id) === truth) out.push(taleStory(id)!);
  }
  return out;
}

const ONLY = process.env["PLOT"];
describe.each(
  PLOTS.filter((p) => !ONLY || ONLY.includes(p.id)).flatMap((p) =>
    p.truths.map((t, i) => [p.id, i + 1, t] as const),
  ),
)("%s, %i", (plot, _, truth) => {
  const all = some(plot, truth, 6);

  it("names nothing that is not there, and is well made", () => {
    // What is so in one of its kind may be asked after in another.
    const kinds = PLOTS.find((p) => p.id === plot)!.truths.flatMap((t) => some(plot, t, 6));
    const known = kinds.flatMap((s) => [...everyFlag(s)]);
    for (const story of all) {
      namesOnlyWhatIsThere(story, new Set([...known, ...everyFlag(story)]));
      isWellMade(story);
      expect(new Set(story.spots.map((s) => s.placeKey)).size).toBe(story.spots.length);
      expect(JSON.stringify(story)).not.toMatch(/undefined|\[object|NaN|\$\{/);
    }
  });

  it("can be played to an end every way there is, and none of it is out of reach", () => {
    const there = new Set<string>();
    const seen = new Set<string>();
    for (const story of all) {
      const { ended, seenSteps, seenEvents } = playedAtRandom(story, 80);
      for (const id of [...seenSteps, ...seenEvents]) seen.add(id);
      for (const { id } of [...story.steps, ...story.events]) there.add(id);
      if (process.env["SEE_ENDS"])
        console.log(story.id.slice(0, 22), truth, JSON.stringify(Object.fromEntries(ended)));
      expect(ended.size, story.id).toBeGreaterThan(2);
      expect(Math.max(...ended.values()), story.id).toBeLessThan(60);
    }
    // Something nobody happened on in those is looked for in earnest.
    const lost = [...there].filter((id) => !seen.has(id));
    const never = lost.filter((id) => {
      const in_ = all.filter((s) => [...s.steps, ...s.events].some((x) => x.id === id));
      return !in_.some((s) => {
        const { seenSteps, seenEvents } = playedAtRandom(s, 500);
        return seenSteps.has(id) || seenEvents.has(id);
      });
    });
    expect(never).toEqual([]);
  }, 30_000);

  it("is a job like any other to the rest of the game", () => {
    for (const story of all) {
      const mission = getMission(story.id);
      expect(mission.story).toBe(story.id);
      expect(isOpenJob(mission)).toBe(true);
      expect(storyOf(story.id)).toEqual(taleStory(story.id));
      const now = storyNow(story, [{ missionId: story.id, day: 1 }], 1);
      expect(stepsHere(story, now, { placeKey: "nowhere" })).toEqual([]);
    }
  });
});

it("carries everything about itself in its id, and nothing else is one", () => {
  const seed = {
    plot: PLOTS[0]!.id,
    seed: 0xdeadbeef,
    tier: 2 as const,
    tie: { ...WARM, name: "Zoë “Two” Ōkami" },
    foe: "maelstrom",
    after: "A Night at the Opera",
  };
  expect(readTaleId(taleId(seed))).toEqual(seed);
  expect(taleId(seed)).toMatch(/^[A-Za-z0-9_.-]+$/);
  for (const id of ["tale-", "tale-nights-1-0", "tale-nowhere-00000001-0", "job-00000001", ""])
    expect(readTaleId(id), id).toBeNull();
});

it("leaves the opening question the same while changing which evidence makes a final choice possible", () => {
  const options = ["ran", "held", "gone"].map((truth) => {
    const [story] = some("nights", truth, 1) as [Story];
    const ring = story.events.find((e) => e.call)!;
    const at = { placeKey: story.spots.find((s) => s.id === "meet")!.placeKey };
    const opts = (...did: string[]) =>
      stepsHere(
        story,
        storyNow(story, [{ day: 0, missionId: story.id, seen: [ring.id], did }], 0),
        at,
      ).find((s) => s.id === "tell.truth");
    expect(opts("friend.tells")).toBeUndefined();
    // Feed an actual reachable discovery into the story. A fabricated flag
    // from another version can also imply the same common milestone.
    const gate = story.steps
      .filter((s) => ["lost.talks", "end.back", "mate.owns"].includes(s.id))
      .map((s) => s.id)
      .filter((f) => opts(f));
    expect(gate).toHaveLength(1);
    const ending = opts(gate[0]!)!;
    expect(ending.final).toBe(true);
    return { ask: ring.call!.asks, gate: gate[0]!, ends: ending.ends };
  });
  expect(new Set(options.map((o) => o.ask)).size).toBe(1);
  expect(new Set(options.map((o) => o.gate)).size).toBe(3);
  expect(new Set(options.map((o) => o.ends)).size).toBe(3);
});
