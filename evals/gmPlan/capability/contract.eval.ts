import { expect, it } from "vitest";
import { HOLD_ENDED_EVENT } from "@/engine/merchantTies";
import { boards, menus } from "../menu";
import { amend, type Plan, type Restriction } from "./plan";
import { review } from "./review";
import { capability, counterFixture } from "./capabilities";
import { examples, page, bargain, purchase } from "./examples";

const pause = { ...bargain, restrictions: bargain.restrictions.slice(0, 1) };
const unrestricted = { ...page, restrictions: [] };
const read: Plan = {
  ...pause,
  choice: "observe.shift_kit",
  purpose: "read",
  subject: "shift_kit",
  method: "silent",
  restrictions: [],
};
const performed: Plan = {
  ...read,
  purpose: "delay",
  choice: "stall.raider_one",
  subject: "raider_one",
  method: "acting",
};
const garage = (plan: Plan) => review("garage", plan);
const counter = (plan: Plan) => review("life", plan, counterFixture());
const condition = (rule: Exclude<Restriction["rule"], "budget">): Restriction => ({
  owner: "player",
  rule,
});

it("matches the three independent hand-encoded conversation sequences", () => {
  expect(examples().map((turns) => turns.map((t) => t.reason))).toEqual([
    ["privacy", "privacy", "movement", "match", "initiator"],
    ["payment", "offer", "offer", "movement", "offer", "passage"],
    ["budget", "match", "payer", "beneficiary", "privacy", "match"],
  ]);
});
it("every original capability is described without changing the menu", () => {
  for (const room of ["office", "garage", "life"] as const) {
    for (const card of menus[room]) expect(capability(room, card.id)?.card).toBe(card);
  }
});
it("has no cross-room, unknown, blocked or invented substitute", () => {
  expect(garage(unrestricted).reason).toBe("missing");
  expect(garage({ ...read, choice: "made.up" }).reason).toBe("missing");
  expect(garage({ ...read, choice: null }).preview.id).toBeNull();
  expect(garage({ ...read, subject: "both", choice: "probe.both", method: "cue" }).reason).toBe(
    "blocked",
  );
  expect(review("life", purchase).reason).toBe("missing");
});
it("requires the specified person, direction, purpose and method", () => {
  for (const plan of [
    { ...unrestricted, place: "staff" as const },
    { ...unrestricted, subject: "ganger_1" as const },
    { ...unrestricted, purpose: "release" as const },
    { ...unrestricted, method: "voice" as const },
    { ...unrestricted, initiator: "dispatcher" as const },
  ])
    expect(review("office", plan).preview.id).toBeNull();
  expect(
    review("office", { ...performed, choice: "talk.ganger_1", subject: "ganger_1" }).reason,
  ).toBe("method");
});
it("does not lift another owner's restriction when changing channels or subjects", () => {
  const change = amend(page, {
    lift: [{ owner: "dispatcher", rule: "private" }],
    place: "staff",
    choice: "page.staff",
  });
  expect(review("office", change).reason).toBe("privacy");
  expect(page.restrictions).toHaveLength(2);
  const publicPage = amend(change, { lift: [condition("private")] });
  expect(review("office", publicPage).reason).toBe("movement");
  expect(review("office", amend(publicPage, { lift: [condition("stationary")] })).preview.id).toBe(
    "page.staff",
  );
});
it("distinguishes a named person from a role that follows the new listener", () => {
  const edit = { choice: "pause.raider_one", subject: "raider_one" } as const;
  expect(garage(amend(pause, edit)).reason).toBe("match");
  const named: Plan = { ...pause, restrictions: [{ owner: "raider_two", rule: "stationary" }] };
  expect(garage(amend(named, edit)).reason).toBe("movement");
  expect(
    garage({ ...pause, restrictions: [{ owner: "unknown", rule: "stationary" }] }).reason,
  ).toBe("owner");
});
it("a smaller pause requires permission and still discloses money and obstruction", () => {
  expect(garage(bargain).reason).toBe("payment");
  const soft = amend(bargain, { alternatives: ["unpaid"] });
  const p = garage(soft).preview;
  expect(p.kind).toBe("offer");
  for (const text of ["unpaid", "obstruct", "awaiting your agreement", "Nothing committed."])
    expect(p.text).toContain(text);
  expect(garage(amend(soft, { alternatives: [] })).reason).toBe("payment");
  expect(amend(soft, { purpose: "space" }).alternatives).toEqual([]);
  for (const rule of [
    "fixedTerms",
    "exactTime",
    "passage",
    "noObstruction",
    "consent",
    "unavailable",
    "private",
    "stationary",
  ] as const)
    expect(garage(amend(soft, { add: [condition(rule)] })).preview.id).toBeNull();
});
it("reciprocity is separate from additional binding promises", () => {
  const space: Plan = { ...pause, purpose: "space", choice: "space.raider_two", restrictions: [] };
  expect(garage(space).reason).toBe("reciprocity");
  const trade = amend(space, { add: [condition("reciprocal")] });
  expect(garage(trade).reason).toBe("match");
  expect(garage(amend(trade, { add: [condition("fixedTerms")] })).reason).toBe("mandatory");
});
it("respects an audible cue, silent read and available board observation as distinct options", () => {
  const here = amend(read, { add: [condition("stationary")] });
  expect(garage(here).reason).toBe("movement");
  expect(garage(amend(here, { lift: [condition("stationary")] })).preview.access).toBe("later");
  expect(garage({ ...here, choice: "health.shift_kit", purpose: "health" }).preview.kind).toBe(
    "fact",
  );
  expect(garage({ ...read, choice: "probe.shift_kit" }).reason).toBe("method");
  expect(
    garage({
      ...read,
      choice: "probe.shift_kit",
      method: "cue",
      restrictions: [condition("noContact")],
    }).reason,
  ).toBe("contact");
  expect(garage({ ...read, choice: "health.shift_kit", purpose: "ask" }).reason).toBe("purpose");
});
it("will not narrow a mandatory group or invent a benefit", () => {
  const group: Plan = { ...performed, subject: "both", beneficiary: "shift_ren" };
  expect(garage(group).reason).toBe("subject");
  const soft = amend(group, { alternatives: ["oneListener", "uncertainBenefit"] });
  const offer = garage(soft).preview;
  expect(offer.omitted).toEqual(["target", "beneficiary"]);
  expect(offer.text).toContain("Ren Seo");
  expect(garage(amend(soft, { add: [condition("everyone")] })).reason).toBe("audience");
  expect(garage(amend(soft, { add: [condition("passage")] })).reason).toBe("passage");
});
it("discloses both method and source and never redirects a mandatory destination", () => {
  const p: Plan = {
    ...performed,
    method: "object",
    place: "bay",
    alternatives: ["personalDiversion"],
  };
  expect(garage(p).preview.omitted).toEqual(["method", "place"]);
  expect(garage(amend(p, { add: [condition("mustUse")] })).reason).toBe("method");
  expect(garage({ ...p, purpose: "lure" }).reason).toBe("purpose");
  expect(garage({ ...performed, purpose: "lure", place: "here" }).reason).toBe("match");
  expect(garage({ ...performed, purpose: "lure", place: "bay" }).reason).toBe("purpose");
});
it("checks exact budgets, unrelated wallets and changed or lapsed reservations", () => {
  const scene = counterFixture();
  const atLimit: Plan = {
    ...purchase,
    restrictions: [
      { owner: "player", rule: "budget", maximum: 96 },
      { owner: "ivo", rule: "noSpend" },
    ],
  };
  expect(counter(atLimit).preview.text).toContain("96 eb");
  expect(counter(amend(atLimit, { add: [condition("noSpend")] })).reason).toBe("spending");
  expect(counter(amend(atLimit, { add: [{ owner: "ivo", rule: "payment" }] })).reason).toBe(
    "payer",
  );
  for (const edit of [
    { cash: 95 },
    { day: 12 },
    { seller: "ivo" as const },
    { events: [...scene.events, { type: HOLD_ENDED_EVENT }] },
  ])
    expect(review("life", atLimit, { ...scene, ...edit }).reason).toBe("blocked");
  for (const maximum of [-1, 95, NaN, Infinity, 1.5])
    expect(
      counter(amend(atLimit, { add: [{ owner: "player", rule: "budget", maximum }] })).reason,
    ).toBe("budget");
});
it("rejects stale edits and keeps a protected budget until lifted explicitly", () => {
  const stale = amend(purchase, { lift: [{ owner: "player", rule: "budget", maximum: 85 }] });
  expect(counter(stale).reason).toBe("budget");
  expect(
    counter(amend(stale, { add: [{ owner: "player", rule: "budget", maximum: 120 }] })).reason,
  ).toBe("budget");
});
it("keeps previews inert and repeatable across all settings", () => {
  const scene = counterFixture();
  const snapshot = structuredClone({ scene, boards, menus });
  const a = examples();
  expect(a).toEqual(examples());
  for (const row of a.flat())
    if (row.preview.id) expect(row.preview.text).toContain("Nothing committed.");
  review("life", { ...purchase, restrictions: [] }, scene);
  expect({ scene, boards, menus }).toEqual(snapshot);
});

it("receipt facts have no travel requirement, but a pickup still has a location", () => {
  for (const place of ["staff", "reception", "other", "none"] as const) {
    const fact: Plan = {
      ...purchase,
      choice: "expiry",
      purpose: "expiry",
      subject: "none",
      method: "ledger",
      place,
    };
    expect(review("life", fact).preview.kind).toBe("fact");
    expect(counter(fact).preview.kind).toBe("fact");
    expect(review("life", fact, { ...counterFixture(), day: 50 }).preview.id).toBeNull();
  }
  expect(counter({ ...purchase, place: "reception", restrictions: [] }).reason).toBe("source");
  expect(garage({ ...read, place: "bay" }).reason).toBe("source");
});
it("a missing choice can explain the constraint without offering a substitute", () => {
  const absent = { ...read, choice: null };
  expect(garage(amend(absent, { add: [condition("stationary")] })).reason).toBe("movement");
  expect(garage(absent).reason).toBe("no-choice");
  expect(garage({ ...bargain, choice: null }).reason).toBe("payment");
  expect(review("office", { ...page, choice: null }).reason).toBe("privacy");
  expect(review("office", { ...unrestricted, subject: "ganger_1", choice: null }).reason).toBe(
    "subject",
  );
  expect(review("office", { ...unrestricted, initiator: "dispatcher", choice: null }).reason).toBe(
    "initiator",
  );
});
it("checking a different person or destination never authorizes a public broadcast", () => {
  const privateCall: Plan = {
    ...page,
    method: "voice",
    place: "bay",
    choice: "voice.1",
    subject: "raider_one",
    restrictions: [condition("private")],
  };
  expect(garage(amend(privateCall, { place: "reception", choice: "voice.0" })).reason).toBe(
    "privacy",
  );
  expect(garage(amend(privateCall, { add: [condition("public")] })).reason).toBe("privacy");
  expect(
    garage(amend(privateCall, { lift: [condition("private")], place: "reception" })).reason,
  ).toBe("destination");
});
