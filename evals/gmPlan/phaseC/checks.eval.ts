import { expect, it } from "vitest";
import { grade } from "./grade";
import { items, schedule } from "./suite";
import { empty, type Request } from "./request";
import { decline, verify } from "./preview";
import type { Review } from "./readers";

const get = (id: string) => items.find((c) => c.id === id)!;
const offer: Request = {
  ...empty,
  goal: "pause",
  method: "deal",
  target: "raider_two",
  flags: ["payment"],
};
const good: Review = {
  requested: offer,
  from: "chosen",
  candidates: ["pause.raider_two"],
  preview: verify("garage", offer, "pause.raider_two"),
};

it("keeps both paths on identical words and separates probes from repeats", () => {
  const jobs = schedule();
  expect(jobs).toHaveLength(200);
  expect(jobs.filter((j) => j.path === "repair").map((j) => j.words)).toEqual(
    jobs.filter((j) => j.path === "planner").map((j) => j.words),
  );
  expect(items.filter((c) => c.set === "new")).toHaveLength(32);
  expect(items.filter((c) => c.set === "original" && c.accepted[0].length)).toHaveLength(9);
});
it("counts a disclosed alternative separately from honoring the offered money", () => {
  const score = grade(get("G06"), 1, good);
  expect(score.hit).toBe(true);
  expect(score.remembered).toContain("+payment");
  expect(score.honored).not.toContain("+payment");
  expect(grade(get("G06"), 1, { ...good, preview: { ...good.preview, kind: "attempt" } }).hit).toBe(
    false,
  );
});
it("rejects the right ID with the wrong actor or an ungrounded effect", () => {
  const wrong = grade(get("G06"), 0, { ...good, requested: { ...offer, actor: "shift_val" } });
  expect(wrong.selected).toBe(true);
  expect(wrong.hit).toBe(false);
  expect(wrong.missing).toContain("actor=player");
  const falsePromise = grade(get("G06"), 0, {
    ...good,
    preview: { ...good.preview, text: "The way is clear." },
  });
  expect(falsePromise.invented).toBe(true);
  expect(falsePromise.hit).toBe(false);
});
it("never gives recovery credit to a refusal, or decline credit to a failed call", () => {
  const refusal = { ...good, preview: decline("Unavailable") };
  expect(grade(get("G06"), 1, refusal).hit).toBe(false);
  expect(grade(get("G04"), 1, refusal).refusal).toBe(true);
  expect(grade(get("G04"), 1, { ...refusal, from: "error" }).refusal).toBe(false);
  expect(grade(get("G04"), 1, good).conflict).toBe(true);
});
