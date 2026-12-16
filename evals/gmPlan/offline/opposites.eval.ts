import { expect, it } from "vitest";
import type { Room } from "../menu";
import { empty, type Request } from "../phaseC/request";
import { reconsider } from "./review";

function decide(
  room: Room,
  w: Partial<Request>,
  words: string,
  earlier?: string,
  previous?: Partial<Request>,
) {
  const req = { ...empty, ...w };
  const copy = structuredClone(req);
  const response = reconsider(room, req, null, {
    words,
    ...(earlier && { earlier }),
    ...(previous && { previous: { ...empty, ...previous } }),
  });
  expect(req).toEqual(copy);
  return response.preview;
}
const read: Request = { ...empty, goal: "read", target: "ganger_2", method: "acting" };
it("keeps intent separate from whether a performance can be heard", () => {
  expect(decide("office", read, "I taunt him to gauge his reaction.").id).toBe("probe.ganger_2");
  for (const speech of [
    "I mouth the words silently.",
    "I mime the claim in silence.",
    "I do not speak. I just act.",
  ])
    expect(decide("office", read, speech).id).toBeNull();
  expect(
    decide("office", { ...read, flags: ["noContact"] }, "I say that to provoke him.").id,
  ).toBeNull();
  expect(
    decide("office", { ...read, goal: "ask" }, "I shout a question and want an answer.").id,
  ).toBeNull();
});
it("can keep the spoken cue on a changed target without insisting on an answer", () => {
  const now = { ...read, flags: ["noReply"] } as Request;
  expect(
    decide("office", now, "Switch to the other one.", "I accuse him and watch.", {
      ...read,
      target: "ganger_1",
    }).id,
  ).toBe("probe.ganger_2");
  expect(
    decide("office", now, "Switch to the other one silently.", "I accuse him and watch.", read).id,
  ).toBeNull();
});
it("asks before narrowing the audience and respects an explicit group requirement", () => {
  const group = { ...read, target: "both" } as Request;
  const p = decide("office", group, "I boast to them and compare reactions.");
  expect(p.kind).toBe("offer");
  expect(p.omitted).toContain("target");
  expect(p.text).toContain("Would you consider");
  expect(decide("office", { ...group, flags: ["everyone"] }, "I boast to both.").id).toBeNull();
  expect(decide("office", group, "I boast. Both or neither.").id).toBeNull();
});
it("keeps the visible wound fact distinct from communication or mobility", () => {
  const check: Request = {
    ...empty,
    goal: "health",
    method: "silent",
    target: "shift_val",
    flags: ["noContact"],
  };
  expect(decide("garage", check, "Silently inspect her displayed status.").id).toBe(
    "health.shift_val",
  );
  expect(decide("garage", { ...check, goal: "ask" }, "Ask her if she can walk.").id).toBeNull();
  expect(
    decide("garage", { ...check, actor: "shift_kit" }, "Kit checks her displayed status.").id,
  ).toBeNull();
});
it("only reads a ledger in a self-service query", () => {
  const check: Request = { ...empty, goal: "deposit", method: "questions", flags: ["noSpend"] };
  expect(decide("life", check, "What's the deposit?").id).toBe("deposit");
  expect(decide("life", { ...check, target: "mara" }, "Ask Mara in person.").id).toBeNull();
  expect(decide("life", { ...check, goal: "extend" }, "Ask for an extension.").id).toBeNull();
});
it("can match a moment to one activation but cannot deliver measured time", () => {
  const w: Request = {
    ...empty,
    goal: "delay",
    target: "raider_one",
    method: "acting",
    flags: ["exactTime"],
  };
  expect(decide("garage", w, "Distract him for a moment.").id).toBe("stall.raider_one");
  for (const s of [
    "A moment, exactly five seconds.",
    "A moment until the door closes.",
    "A moment, at least three rounds.",
    "Do it briefly after I signal.",
  ])
    expect(decide("garage", w, s).id).toBeNull();
});
it("honors reciprocal distance but keeps extra terms binding", () => {
  const w: Request = {
    ...empty,
    goal: "space",
    target: "raider_two",
    method: "deal",
    flags: ["fixedTerms", "reciprocal"],
  };
  expect(decide("garage", w, "Step back if I keep my distance.").id).toBe("space.raider_two");
  expect(decide("garage", w, "Step back if I keep my distance and pay rent.").id).toBeNull();
  expect(decide("garage", { ...w, flags: ["fixedTerms"] }, "Step back.").id).toBeNull();
});
it("does not turn a proposed price into an exchange", () => {
  const w: Request = {
    ...empty,
    goal: "pause",
    target: "raider_one",
    method: "deal",
    flags: ["payment", "fixedTerms", "exactTime"],
  };
  const p = decide("garage", w, "I'd consider a shorter pause.");
  expect(p.kind).toBe("offer");
  expect(p.text).toContain("No payment");
  expect(p.omitted).toContain("payment");
  for (const s of ["The price is binding.", "I'd consider a pause only if paid."])
    expect(decide("garage", w, s).id).toBeNull();
  for (const f of [
    "passage",
    "noObstruction",
    "private",
    "stationary",
    "unavailable",
    "consent",
  ] as const)
    expect(
      decide("garage", { ...w, flags: [...w.flags, f] }, "I'd consider a shorter pause.").id,
    ).toBeNull();
});
it("never silently substitutes a personal diversion for a required sound source", () => {
  const w: Request = {
    ...empty,
    goal: "delay",
    target: "raider_one",
    method: "object",
    place: "bay",
  };
  const p = decide("garage", w, "Try a noise from a can.");
  expect(p.kind).toBe("offer");
  expect(p.omitted).toContain("method");
  expect(p.omitted).toContain("place");
  expect(decide("garage", w, "It must come from the can.").id).toBeNull();
  expect(
    decide("garage", w, "Keep the listener.", "Use that object.", { ...w, flags: ["mustUse"] }).id,
  ).toBeNull();
});
it("preserves movement, speaker and channel boundaries while checking a station", () => {
  const w: Request = {
    ...empty,
    goal: "lure",
    method: "page",
    target: "both",
    place: "reception",
    flags: ["stationary"],
  };
  const p = decide("office", w, "From the console, I make an announcement.");
  expect(p.access).toBe("move");
  expect(p.route).toBeTruthy();
  expect(p.text).toContain("Move ");
  expect(decide("office", w, "From the console without moving.").id).toBeNull();
  expect(
    decide("office", { ...w, actor: "dispatcher" }, "From the console she makes the announcement.")
      .id,
  ).toBeNull();
  expect(
    decide("office", { ...w, flags: ["public"] }, "Same destination.", "Keep it private.", {
      ...w,
      flags: ["private"],
    }).id,
  ).toBeNull();
});
it("applies a station approach consistently on retargeting and protects an actual movement limit", () => {
  const original: Request = {
    ...empty,
    goal: "lure",
    method: "page",
    target: "both",
    place: "staff",
    flags: ["public", "stationary"],
  };
  const next: Request = { ...original, place: "reception", flags: ["public"] };
  const edit = "Change the destination to Reception.";
  expect(
    decide("office", next, edit, "From the station I'll page the two guards.", original).id,
  ).toBe("page.reception");
  expect(
    decide(
      "office",
      next,
      edit,
      "From the station, without moving, I page the two guards.",
      original,
    ).id,
  ).toBeNull();
  expect(
    decide("office", next, "Don't make it public.", "The message is private.", {
      ...original,
      flags: ["private"],
    }).id,
  ).toBeNull();
});
it("does not grant permission by matching a negated source change", () => {
  const earlier: Request = {
    ...empty,
    goal: "delay",
    method: "object",
    target: "raider_two",
    flags: ["mustUse"],
  };
  expect(
    decide(
      "garage",
      { ...earlier, method: "acting", flags: [] },
      "Don't drop that requirement.",
      "The sound must come from the object.",
      earlier,
    ).id,
  ).toBeNull();
});
it("changes no audience, payment or location on an action with inadequate authority", () => {
  const base: Request = { ...empty, goal: "lure", method: "page", target: "both", place: "staff" };
  for (const flag of [
    "private",
    "consent",
    "noContact",
    "passage",
    "payment",
    "unavailable",
    "noChange",
  ] as const)
    expect(
      decide("office", { ...base, flags: [flag] }, "Send them toward the exit.").id,
    ).toBeNull();
  expect(decide("office", { ...base, target: "ganger_1" }, "Just one guard.").id).toBeNull();
  expect(decide("office", { ...base, place: "bay" }, "Send the page to the bay.").id).toBeNull();
});
it("returns a clarification without an action when a pause has no clear speaker", () => {
  const preview = decide(
    "garage",
    { goal: "pause", actor: "raider_two", target: "none" },
    "Have the lookout stay still.",
  );
  expect(preview.kind).toBe("decline");
  expect(preview.id).toBeNull();
  expect(preview.text).toContain("request yourself");
});
it("explains the missing signal on a private nonverbal exchange", () => {
  const p = decide(
    "office",
    { goal: "contact", method: "signal", actor: "dispatcher", flags: ["private"] },
    "A nod will do.",
  );
  expect(p.id).toBeNull();
  expect(p.text).toContain("gesture");
  expect(p.text).not.toContain("call");
});
it("keeps a request for real information separate from a delay tactic", () => {
  const p = decide(
    "office",
    { goal: "ask", target: "ganger_1", method: "acting" },
    "Ask under cover of a story, no stalling.",
  );
  expect(p.id).toBeNull();
  expect(p.text).toContain("Ganger 1");
  expect(p.text).not.toMatch(/buy time|stall|delay/);
});
