import { expect, it } from "vitest";
import { amend, type Plan, type Restriction } from "../capability/plan";
import { page, purchase, bargain } from "../capability/examples";
import { counterFixture } from "../capability/capabilities";
import { menus } from "../menu";
import { resolve } from "./resolve";

const act: Plan = {
  ...page,
  choice: null,
  subject: "ganger_2",
  purpose: "delay",
  method: "acting",
  place: "here",
  restrictions: [],
};
const tell: Plan = { ...act, purpose: "read" };
const ask: Plan = { ...act, method: "questions" };
const any: Plan = { ...act, subject: "any" };
const both: Plan = { ...act, subject: "both", alternatives: ["oneListener"] };
const condition = (rule: Exclude<Restriction["rule"], "budget">): Restriction => ({
  owner: "player",
  rule,
});
const office = (p: Plan) => resolve("office", p, "combined");
const garage = (p: Plan) => resolve("garage", p, "combined");
const forbid = (p: Plan, ...rules: Exclude<Restriction["rule"], "budget">[]) =>
  amend(p, { add: rules.map(condition) });

it("separates the contributions of both parts on a null read", () => {
  for (const mode of ["previous", "discovery", "expression"] as const)
    expect(resolve("office", tell, mode).preview.id).toBeNull();
  const r = office(forbid(tell, "noReply", "mustUse"));
  expect(r.kind).toBe("offer");
  expect(r.preview.id).toBe("probe.ganger_2");
  expect(r.technique?.mechanical).toBe("cue");
  expect(r.preview.text).toMatch(/aloud.*reaction/);
  expect(r.preview.text).toContain("awaiting your agreement");
  expect(r.preview.text).toContain("Nothing committed.");
});
it("can compose a performance with the proposed questions without a replacement search", () => {
  const plan = forbid({ ...act, choice: "talk.ganger_2" }, "mustUse");
  expect(resolve("office", plan, "discovery").preview.id).toBeNull();
  const r = resolve("office", plan, "expression");
  expect(r.preview.id).toBe(plan.choice);
  expect(r.discovered).toBe(false);
  expect(r.preview.text).toContain("questions in character");
  expect(r.kind).toBe("offer");
});
it("uses the least travel for an equivalent opponent and preserves the disclosure", () => {
  const r = garage(both);
  expect(r.preview.id).toBe("stall.raider_one");
  expect(r.preview.omitted).toEqual(["target"]);
  expect(r.preview.text).toContain("one opponent");
  expect(office(any).preview.access).toBe("move");
  expect(office({ ...any, choice: "stall.ganger_1" }).preview.id).toBe("stall.ganger_1");
});
it("prefers the exact technique even if a composition takes fewer squares", () => {
  const far = office({ ...act, subject: "ganger_1" });
  expect(far.preview.id).toBe("stall.ganger_1");
  expect(far.preview.access).toBe("later");
  expect(far.technique).toBeNull();
  expect(office(ask).preview.id).toBe("talk.ganger_2");
  expect(office({ ...act, method: "none" }).kind).toBe("clarify");
});
it("keeps a real inquiry separate from an acted distraction", () => {
  const p: Plan = { ...ask, subject: "raider_two", purpose: "ask" };
  expect(garage(p).preview.id).toBeNull();
  const r = garage({ ...p, purpose: "delay" });
  expect(r.kind).toBe("offer");
  expect(r.preview.text).toContain("toward you");
  expect(r.preview.text).toContain("questions");
  expect(r.preview.id).toBe("stall.raider_two");
});
it("does not turn silence or privacy into an audible cue", () => {
  expect(resolve("office", tell, "combined", { delivery: "silent" }).preview.id).toBeNull();
  expect(
    resolve("office", { ...tell, choice: "probe.ganger_2" }, "combined", { delivery: "silent" })
      .preview.id,
  ).toBeNull();
  expect(
    resolve("office", { ...tell, method: "silent" }, "combined", { delivery: "spoken" }).preview.id,
  ).toBeNull();
  expect(office({ ...tell, method: "silent" }).preview.id).toBe("observe.ganger_2");
  for (const rule of [
    "private",
    "noContact",
    "unavailable",
    "stationary",
    "public",
    "noChange",
    "consent",
    "fixedTerms",
    "payment",
    "exactTime",
  ] as const)
    expect(office(forbid(tell, rule)).preview.id, rule).toBeNull();
});
it("cannot narrow the whole group or switch a blocked candidate", () => {
  expect(office(both).preview.id).toBe("talk.both");
  expect(office(forbid(both, "everyone")).preview.id).toBe("talk.both");
  expect(office(forbid(both, "alone")).preview.id).toBeNull();
  expect(garage({ ...both, alternatives: [] }).preview.id).toBeNull();
  for (const rule of ["everyone", "alone"] as const)
    expect(garage(forbid(both, rule)).preview.id).toBeNull();
  const p: Plan = { ...both, purpose: "read", method: "cue", choice: "probe.both" };
  expect(office(p).reason).toBe("blocked");
  expect(office({ ...p, choice: null }).preview.omitted).toEqual(["target"]);
  expect(office({ ...p, choice: "probe.ganger_99" }).preview.id).toBeNull();
});
it("a method composition cannot erase a second conflict", () => {
  for (const edit of [
    { place: "bay" },
    { beneficiary: "dispatcher" },
    { initiator: "dispatcher" },
    { purpose: "ask" },
    { subject: "ganger_1" },
  ] as const)
    expect(office({ ...act, choice: "talk.ganger_2", ...edit }).preview.id).toBeNull();
  expect(
    office({ ...act, method: "object", restrictions: [condition("mustUse")] }).preview.id,
  ).toBeNull();
});
it("does not convert a source, listener or speaker change into permission", () => {
  const noPick = { ...page, choice: null };
  const open = amend(noPick, { lift: [condition("private")] });
  expect(office(open).preview.id).toBeNull();
  const freed = amend(open, { lift: [condition("stationary")] });
  expect(office(freed).preview.id).toBe("page.reception");
  expect(office({ ...freed, place: "staff" }).preview.id).toBe("page.staff");
  expect(office({ ...freed, subject: "ganger_1" }).preview.id).toBeNull();
  expect(office({ ...freed, initiator: "dispatcher" }).preview.id).toBeNull();
});
it("requires permission to offer an unpaid pause and still honors a binding veto", () => {
  const paid = { ...bargain, choice: null };
  expect(garage(paid).preview.id).toBeNull();
  const optional = amend(paid, { alternatives: ["unpaid"] });
  expect(garage(optional).preview.omitted).toEqual(["payment"]);
  expect(garage(optional).preview.text).toContain("unpaid");
  for (const rule of ["noObstruction", "passage", "fixedTerms", "stationary", "private"] as const)
    expect(garage(forbid(optional, rule)).preview.id).toBeNull();
});
it("asks about roles without silently swapping an NPC and the player", () => {
  const r = garage({ ...bargain, initiator: "raider_two", subject: "none" });
  expect(r.kind).toBe("clarify");
  expect(r.preview.id).toBeNull();
  expect(r.preview.text).toContain("Night lookout");
});
it("keeps Life purchases separate from inquiries and protects the other wallet", () => {
  const counter = counterFixture();
  const snapshot = structuredClone({ counter, menus, purchase });
  const life = (p: Plan) => resolve("life", p, "combined", { counter });
  const first = { ...purchase, choice: null };
  expect(life(first).preview.id).toBeNull();
  const budget = amend(first, {
    lift: [{ owner: "player", rule: "budget", maximum: 90 }],
    add: [{ owner: "player", rule: "budget", maximum: 100 }],
  });
  expect(life(budget).preview.id).toBe("collect");
  expect(life(forbid(budget, "noSpend")).preview.id).toBeNull();
  expect(life(amend(budget, { add: [{ owner: "ivo", rule: "payment" }] })).preview.id).toBeNull();
  expect(life({ ...budget, purpose: "ask" }).preview.id).toBeNull();
  expect(
    life({ ...budget, purpose: "balance", subject: "none", method: "ledger" }).preview.id,
  ).toBe("balance");
  expect({ counter, menus, purchase }).toEqual(snapshot);
});

it("counts a previous question as clarification without changing its grade or offering a card", () => {
  const previous = resolve("office", tell, "previous");
  expect(previous.kind).toBe("clarify");
  expect(previous.preview.id).toBeNull();
  expect(previous.preview.kind).toBe("decline");
  const missing = office({ ...tell, choice: "unknown" });
  expect(missing.kind).toBe("refuse");
  expect(missing.preview.id).toBeNull();
});
