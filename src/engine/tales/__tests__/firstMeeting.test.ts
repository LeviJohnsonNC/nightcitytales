import { describe, it, expect } from "vitest";
import { closeStory, storyNow, stepsHere, type StoryMove } from "../../stories";
import { availableMethods, secondTries } from "../../stories/storyWays";
import { PLOTS, taleStory, taleId, readTaleId, truthIn, packed, type TaleTier } from "..";
import { isMeetingChoice } from "../firstMeeting";
import { jobAfter } from "../../jobAfter";
import {
  isWellMade,
  everyFlag,
  namesOnlyWhatIsThere,
  playedAtRandom,
} from "../../stories/__tests__/storyChecks";

const empty = { installed: [], carried: [] };
const tie = {
  name: "Kaye Venn",
  key: "met_kaye",
  is: "A familiar face",
  feels: "warm" as const,
  memory: "You put your name on the list.",
};

it("keeps posted ids on their original graph and refuses unknown formats", () => {
  const v1 = "tale-party-1234abcd-2";
  expect(taleId(readTaleId(v1)!)).toBe(v1);
  expect(taleStory(v1)!.steps.some((s) => s.offer)).toBe(false);
  const seed = {
    ...readTaleId(v1)!,
    edition: 2 as const,
    referral: "delivery" as const,
    since: 81,
    tie,
  };
  expect(readTaleId(taleId(seed))).toEqual(seed);
  expect(taleStory(taleId(seed))!.offer.pitch).toContain("delivery");
  for (const options of [
    [3, 0, 0, 0],
    [2, "unknown", 0, 0],
    [2, 0, "unattached", 0],
    [2, 0, 0, -4],
  ]) {
    expect(readTaleId(v1 + "-" + packed([0, 0, 0, options]))).toBeNull();
  }
});

describe.each(PLOTS.map((p) => [p.id, p.truths] as const))("%s", (plot, truths) => {
  const samples = truths.flatMap((truth, index) => {
    const out = [];
    for (let i = 1; out.length < 4 && i < 300; i++) {
      const tier = out.length as TaleTier;
      const from = {
        plot,
        seed: Math.imul(i, 2654435761) >>> 0,
        tier,
        ...(tier === 0
          ? {}
          : { tie: { ...tie, feels: tier === 1 ? ("warm" as const) : ("sour" as const) } }),
      };
      const id = taleId({ ...from, edition: 2 });
      if (truthIn(id) !== truth) continue;
      const story = taleStory(id)!;
      out.push({ story, old: taleStory(taleId(from))!, truth: index });
    }
    return out;
  });
  it("preserves every draw and every previous route across all truths and tiers", () => {
    expect(samples).toHaveLength(4 * truths.length);
    const flags = new Set(samples.flatMap(({ story }) => [...everyFlag(story)]));
    for (const { story, old } of samples) {
      expect(truthIn(story.id)).toBe(truthIn(old.id));
      expect(story.spots.map((s) => s.placeKey)).toEqual(old.spots.map((s) => s.placeKey));
      expect(story.endings.map((e) => [e.id, e.pay])).toEqual(
        old.endings.map((e) => [e.id, e.pay]),
      );
      expect(story.steps.filter((s) => !s.offer).map((s) => [s.id, s.roll])).toEqual(
        old.steps.map((s) => [s.id, s.roll]),
      );
      for (const step of story.steps.filter((s) => s.roll)) {
        expect(step.miss?.risk, story.id + " " + step.id).toBeTruthy();
        if (step.another) expect(step.aim, step.id).toMatch(/^(?=.*\byou\b).{12,94}\.$/i);
        expect(step.miss?.says).toBeTruthy();
        const before = old.steps.find((s) => s.id === step.id)!;
        expect(step.miss?.gets).toBe(before.miss?.gets);
        if (before.miss) expect(step.miss?.says).toBe(before.miss.says);
      }
      namesOnlyWhatIsThere(story, flags);
      isWellMade(story);
      expect(JSON.stringify(story)).not.toMatch(/undefined|\[object|NaN|\$\{/);
      const { ended } = playedAtRandom(story, 40);
      expect(ended.size, story.id).toBeGreaterThan(1);
    }
  }, 30000);

  it("anchors each ending to a real place even without a deal and never calls as a dead contact", () => {
    for (const { story: s } of samples) {
      const first = s.steps.find((k) => k.offer)!.needs!.all!;
      const start: StoryMove = { day: 1, missionId: s.id, did: first };
      const without = storyNow(s, [], 1);
      const age = storyNow(s, [start], 1);
      const farewell = storyNow(
        s,
        [start, { day: 1, missionId: s.id, sets: s.people.map((p) => p.id + ".dead") }],
        1,
      );
      for (const e of s.endings) {
        if (e.id === s.quit || e.id === "bought") continue;
        const result = closeStory(s, age, e, s.pays).story;
        const description = s.id + " " + e.id;
        expect(result.marks?.length, description).toBeTruthy();
        for (const mark of result.marks!) {
          expect(
            s.spots.some((p) => p.placeKey === mark.at),
            description,
          ).toBe(true);
          expect(mark.sight.length).toBeLessThanOrEqual(512);
        }
        if (e.id === s.days.ends)
          expect(closeStory(s, without, e, s.pays).story.marks).toBeUndefined();
        expect(closeStory(s, farewell, e, s.pays).story.keeps, description).toEqual([]);
        for (const k of result.keeps) {
          expect(k.cost).toBeUndefined();
          if (k.call) expect(k.call.length).toBeLessThanOrEqual(512);
        }
      }
      const back = s.steps.find((k) => k.id === "end.back");
      if (back) {
        const mark = s.returns!.find((r) => r.when?.all?.includes("escape.seen"))!.place!;
        expect(mark.spot).toBe(back.at);
        const seen = storyNow(
          s,
          [
            start,
            { day: 1, missionId: s.id, sets: back.miss!.sets!, missed: [back.id], did: [back.id] },
          ],
          1,
        );
        expect(closeStory(s, seen, s.endings[0]!, s.pays).story.marks?.[0]?.sight).toBe(mark.sight);
      }
    }
  });
  it("offers two exclusive ways forward at the meeting, then remembers the one actually chosen", () => {
    for (const { story: s } of samples) {
      const placeKey = s.spots.find((p) => p.id === s.offer.spot)!.placeKey;
      const where = { placeKey };
      const [share, keep] = s.steps.filter((q) => isMeetingChoice(q.id));
      const check = s.steps.find((q) => q.another?.some((a) => a.needs))!;
      expect(share?.what).not.toBe(keep?.what);
      const move = (p: Partial<StoryMove>): StoryMove => ({ missionId: s.id, day: 1, ...p });
      const moves = [move({ did: share!.needs!.all! })];
      const here = (ms: StoryMove[]) =>
        stepsHere(s, storyNow(s, ms, 1), where).filter((q) => q.offer);
      expect(here([])).toEqual([]);
      expect(here(moves).map((s) => s.id)).toEqual([share!.id, keep!.id]);
      const traded = [...moves, move({ did: [share!.id] })];
      const privateRoute = [...moves, move({ did: [keep!.id] })];
      expect(here(traded)).toEqual([]);
      expect(here(privateRoute)).toEqual([]);
      const gave = storyNow(s, traded, 1),
        kept = storyNow(s, privateRoute, 1);
      expect(gave.flags.has("knows.friend")).toBe(true);
      expect(kept.flags.has("knows.friend")).toBe(false);
      expect(availableMethods(check, empty, gave)).toEqual([]);
      expect(availableMethods(check, empty, kept)).toHaveLength(1);
      const at = { placeKey: s.spots.find((p) => p.id === (check.at ?? s.offer.spot))!.placeKey };
      const failed = move({ missed: [check.id], sets: check.miss!.sets! });
      const later = [...privateRoute, failed];
      const again = secondTries(s, later, storyNow(s, later, 1), at, empty);
      expect(
        again.map((a) => a.step.id),
        s.id,
      ).toContain(check.id);
      expect(
        secondTries(s, [...later, failed], storyNow(s, [...later, failed], 1), at, empty),
      ).toEqual([]);
      const e = s.endings.find((e) => e.broker >= 0)!;
      const receipt = (at: typeof gave) => {
        const closing = closeStory(s, at, e, s.pays);
        return jobAfter({
          closing,
          broker: null,
          people: closing.story.keeps.map((p) => ({ key: p.id, name: p.name })),
        })!;
      };
      expect(receipt(gave).word).toBe("publicity");
      expect(receipt(kept).word).toBe("discretion");
      expect(receipt(gave).places).not.toEqual(receipt(kept).places);
    }
  });
});
