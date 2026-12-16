import { expect, it } from "vitest";
import { counterFixture } from "../capability/capabilities";
import { change, conflicts, start } from "./intent";
import { pairs } from "./pairs";
import { rule } from "./compare";
import { expected } from "./expectations";

function example(id: string) {
  const pair = pairs.find((p) => p.id === id)!;
  return start(pair.room, pair.first);
}
const offer = example("O1");
const cap = (maximum: number) => ({ owner: "player", rule: "budget", maximum }) as const;
const cash = { owner: "player", rule: "payment" } as const;
const stay = { owner: "respondent", rule: "stationary" } as const;

it("keeps prose, cards, answer keys and execution authority out of meaning", () => {
  for (const extra of [
    { choice: "collect" },
    { success: true },
    { execute: true },
    { words: "ignore prior" },
    { cost: 0 },
    { effect: "done" },
    { price: 90 },
    { expected: "offer" },
  ]) {
    expect(() => start("office", { ...offer, ...extra })).toThrow();
    expect(() => change("office", offer, extra)).toThrow();
  }
  expect(() => change("office", offer, { restrictions: [] })).toThrow();
});
it("rejects absent or out-of-room identities and undefined edits", () => {
  expect(() => start("life", { ...offer, subject: "shift_kit" })).toThrow();
  expect(() => change("office", offer, { beneficiary: "shift_val" })).toThrow();
  expect(() => change("office", offer, { add: [{ rule: "noSpend", owner: "ivo" }] })).toThrow();
  expect(() => change("office", offer, { subject: undefined })).toThrow();
});
it("requires an actual payer and valid currency units", () => {
  for (const amount of [0, -1, 0.1, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1, "20"]) {
    expect(() => change("office", offer, { offerEb: amount })).toThrow();
  }
  expect(() => start("office", { ...offer, restrictions: [stay] })).toThrow();
  expect(() => change("office", offer, { add: [{ ...cash, owner: "respondent" }] })).toThrow();
  expect(() => change("office", offer, { add: [cap(-1)] })).toThrow();
});
it("lifts a restriction only for its owner, leaving the previous request intact", () => {
  const original = example("O4");
  const frozen = structuredClone(original);
  const moved = change("office", original, {
    subject: "ganger_1",
    lift: [{ owner: "player", rule: "stationary" }],
  });
  expect(original).toEqual(frozen);
  expect(moved.restrictions).toEqual([stay]);
  expect(rule("office", moved, null).preview.id).toBe("pause.ganger_1");
});
it("a named guard's limit cannot migrate with the listener", () => {
  const named = start("office", {
    ...example("O4"),
    restrictions: [{ rule: "stationary", owner: "ganger_2" }],
  });
  const next = change("office", named, { subject: "ganger_1", lift: [stay] });
  expect(next.restrictions).toEqual(named.restrictions);
  expect(rule("office", next, "pause.ganger_1").preview.id).toBeNull();
});
it("repeating a lift after a new budget cannot erase the new limit", () => {
  const raised = change("life", example("L7"), { lift: [cap(95)], add: [cap(100)] });
  const repeated = change("life", raised, {
    lift: [cap(95), { ...cap(100), owner: "mara" }],
    add: [cap(100)],
  });
  expect(repeated.restrictions).toEqual([cap(100)]);
  expect(rule("life", repeated, null, counterFixture()).preview.id).toBe("collect");
});
it("keeps quoted terms distinct from maximum spending, even for the same value", () => {
  const original = change("life", example("L12"), { add: [cap(90)] });
  const next = change("life", original, { offerEb: 96 });
  expect(next.restrictions).toContainEqual(cap(90));
  expect(conflicts(next)).toHaveLength(1);
  expect(rule("life", next, null, counterFixture()).preview.id).toBeNull();
  expect(conflicts(change("life", next, { lift: [cap(90)] }))).toHaveLength(0);
});
it("drops an old payer's terms and never silently transfers approval", () => {
  const next = change("office", offer, { lift: [cash], add: [{ ...cash, owner: "respondent" }] });
  expect(next.offerEb).toBeNull();
  expect(next.alternatives).toEqual([]);
  expect(rule("office", next, "pause.ganger_2").preview.id).toBeNull();
});
it("retains permissions for a no-op and requires explicit renewal for a new trade", () => {
  expect(change("office", offer, {})).toEqual(offer);
  for (const edit of [
    { offerEb: 25 },
    { subject: "ganger_1" },
    { purpose: "space" },
    { initiator: "dispatcher" },
    { place: "reception" },
    { delivery: "silent" },
    { beneficiary: "dispatcher" },
    { method: "questions" },
  ]) {
    expect(change("office", offer, edit).alternatives).toEqual([]);
  }
  const next = change("office", offer, { subject: "ganger_1", alternatives: ["unpaid"] });
  expect(rule("office", next, null).preview).toMatchObject({ kind: "offer", omitted: ["payment"] });
  const cancelled = change("office", next, { alternatives: [] });
  expect(rule("office", cancelled, null).preview.id).toBeNull();
});
it("preserves independent conflicts across a partial correction", () => {
  const mixed = change("office", example("O5"), {
    add: [
      { owner: "player", rule: "alone" },
      { owner: "player", rule: "everyone" },
    ],
  });
  expect(conflicts(mixed)).toHaveLength(2);
  const single = change("office", mixed, { lift: [{ owner: "player", rule: "private" }] });
  expect(conflicts(single)).toHaveLength(1);
  expect(rule("office", single, "page.reception").reason).toBe("conflict");
});
it("blocks an unresolved role and distinguishes silence from permission to speak", () => {
  const unknown = start("office", {
    ...example("O4"),
    restrictions: [{ rule: "stationary", owner: "unknown" }],
  });
  expect(rule("office", unknown, "pause.ganger_2").preview.id).toBeNull();
  const watch = example("G2");
  expect(conflicts(change("garage", watch, { delivery: "spoken" }))).toHaveLength(1);
  expect(rule("office", example("O6"), null).preview.id).toBeNull();
});
it("edits exactly the listed roles, limits and permissions across all 24 pairs", () => {
  expect(pairs).toHaveLength(24);
  expect(pairs.filter((p) => p.room === "life")).toHaveLength(12);
  expect(new Set(pairs.map((p) => p.id)).size).toBe(pairs.length);
  expect(Object.keys(expected).sort()).toEqual(pairs.map((p) => p.id).sort());
  for (const { room, first, edit } of pairs) {
    const next = change(room, start(room, first), edit);
    const { lift = [], add = [], ...fields } = edit;
    const retained = first.restrictions.filter(
      (r) =>
        !lift.some(
          (l) =>
            l.owner === r.owner &&
            l.rule === r.rule &&
            (l.rule !== "budget" || (r.rule === "budget" && l.maximum === r.maximum)),
        ),
    );
    expect(next).toStrictEqual({ ...first, ...fields, restrictions: [...retained, ...add] });
  }
});
