import { expect, it } from "vitest";
import { reviewScenePlan, sceneAim, groundedReading, type SceneReading } from "../scenePlan";
import { protectionIntent, reviseProtection } from "../protectionIntent";
import { officePairs, rescuePairs } from "./proposals493";

const cast = { people: ["Luz Varela"], opponents: ["Ganger 1", "Ganger 2"] };
const aims = [
  "identify",
  "payment",
  "diversion",
  "observe",
  "hideInPlace",
  "solidarity",
  "reference",
  "keepOpen",
  "question",
  "shelter",
];
it.each(officePairs.map(([first, reply], i) => ({ first, reply, aim: aims[i] })))(
  "understands $aim and the clarification without substituting a command",
  ({ first, reply, aim }) => {
    const before = reviewScenePlan(first, cast);
    const after = reviewScenePlan(reply, cast, undefined, before);
    for (const plan of [before, after]) {
      expect(plan?.aim).toBe(aim);
      expect(plan?.blocked).toBeUndefined();
      if (aim && ["identify", "hideInPlace", "shelter", "reference"].includes(aim))
        expect(plan?.participant).toEqual({
          name: cast.people[0],
          role: aim === "reference" ? "audience" : "performer",
        });
    }
    if (aim === "payment")
      expect(after).toMatchObject({ scope: "individual", listener: "Ganger 2" });
    if (aim === "diversion")
      expect(after).toMatchObject({
        scope: "group",
        approach: "acting",
        participant: { name: cast.people[0], role: "beneficiary" },
      });
    if (aim === "solidarity") expect(after?.scope).toBe("group");
    if (aim === "observe") expect(after?.listener).toBe("Ganger 1");
  },
);
const people = (...names: string[]) => names.map((name) => ({ id: name, name }));
const garage = {
  people: people("Kit Flores", "Ren Seo", "Val Reed"),
  opponents: people("Night lookout", "Street enforcer"),
};
const expected = [
  ["Ren Seo", "Night lookout", "acting", "Kit Flores", "Night lookout"],
  ["Val Reed", "Street enforcer", "persuasion", "Val Reed", "Street enforcer"],
  ["Kit Flores", "Street enforcer", "acting", "Kit Flores", "Night lookout"],
];
it.each(rescuePairs.map(([first, reply], i) => ({ first, reply, fields: expected[i]! })))(
  "preserves unaffected roles through $reply",
  ({ first, reply, fields }) => {
    const [personId, targetId, method, newPerson, newTarget] = fields;
    const before = protectionIntent(first, garage);
    expect(before).toMatchObject({ personId, targetId, method });
    expect(reviseProtection(reply, garage, before!)).toMatchObject({
      personId: newPerson,
      targetId: newTarget,
      method,
    });
  },
);
it.each([
  ["older bouncer", "floor manager", "bartender", "cloakroom attendant"],
  ["chorister", "conductor", "violinist", "pianist"],
])("transfers roles in a room with a %s", (first, second, one, two) => {
  const roster = { people: people(one, two), opponents: people(first, second) };
  const a = protectionIntent(
    "I mime a faint so the " + first + " notices me and the " + one + " can slip through.",
    roster,
  );
  expect(a).toMatchObject({ personId: one, targetId: first, method: "acting" });
  const b = reviseProtection(
    "Keep the performance, but give the " + two + " a chance instead.",
    roster,
    a!,
  );
  expect(b).toMatchObject({ personId: two, targetId: first, method: "acting" });
  expect(
    reviseProtection("This time the " + second + " gets the same performance.", roster, b!),
  ).toMatchObject({ personId: two, targetId: second, method: "acting" });
});
it("provides no permission through a veto, extra step or a different goal", () => {
  const before = reviewScenePlan("Convince everyone to walk away", cast)!;
  expect(before.aim).toBe("withdraw");
  for (const reply of ["Don't ask everyone to walk away", "Ask both to withdraw then move"]) {
    expect(reviewScenePlan(reply, cast, undefined, before)?.blocked).toBeTruthy();
  }
  expect(reviewScenePlan("Ganger 2 alone", cast, undefined, before)).toMatchObject({
    scope: "individual",
    listener: "Ganger 2",
  });
  expect(reviewScenePlan("Check my line of sight instead", cast, undefined, before)?.scope).toBe(
    "unknown",
  );
  expect(sceneAim("Tell them their partner stole the money")).toBeUndefined();
  expect(sceneAim("Block the doorway with a table")).toBeUndefined();
});
it("keeps the original language when a provider recognizes an unfamiliar method", () => {
  const phrase = "By lantern light I trace their silhouettes in the chrome.";
  const hint: SceneReading = {
    aim: "observe",
    actor: "player",
    scope: "unknown",
    purpose: "trace their silhouettes",
    method: "in the chrome",
    limit: null,
    approach: null,
  };
  expect(sceneAim(phrase)).toBeUndefined();
  expect(reviewScenePlan(phrase, cast, hint)).toMatchObject({
    aim: "observe",
    purpose: hint.purpose,
    method: hint.method,
  });
  for (const key of ["method", "purpose", "limit"])
    expect(groundedReading(phrase, { ...hint, [key]: "imaginary roll" })).toBe(false);
});

it("separates a GM command from the intended consequence of a deal", () => {
  const plan = reviewScenePlan(
    "I float a hundred eddies to Ganger 2 to walk out and forget he saw us.",
    cast,
  )!;
  expect(plan).toMatchObject({ aim: "payment", listener: "Ganger 2" });
  expect(plan.blocked).toBeUndefined();
  const revision = reviewScenePlan(
    "Forget the secrecy, the hundred is just for him to leave.",
    cast,
    undefined,
    plan,
  );
  expect(revision).toMatchObject({ aim: "payment", listener: "Ganger 2" });
  expect(revision?.blocked).toBeUndefined();
  for (const text of ["Cancel", "Forget it.", "Forget that plan, please.", "Never mind"]) {
    expect(reviewScenePlan(text, cast, undefined, plan)).toMatchObject({
      aim: "unknown",
      blocked: expect.stringContaining("Set aside"),
    });
  }
  const fresh = reviewScenePlan("New plan, I ask both guards to withdraw", cast, undefined, plan);
  expect(fresh).toMatchObject({ aim: "withdraw", scope: "group" });
  expect(fresh?.listener).toBeUndefined();
  expect(fresh?.blocked).toBeUndefined();
});

it("keeps refusals distinct from what a disguise should achieve", () => {
  const text =
    "I pull a canvas cover over the sedan to disguise it so the enforcer won’t recognize the vehicle.";
  expect(reviewScenePlan(text, cast)?.aim).toBe("disguise");
  expect(reviewScenePlan(text, cast)?.blocked).toBeUndefined();
  expect(reviewScenePlan("I won't ask both guards for a truce.", cast)?.blocked).toBeTruthy();
});

it("keeps the group when the thing left alone is the evidence", () => {
  const first = reviewScenePlan(
    "I ask both guards for a temporary truce, with the signed paper staying on the desk and nobody taking it.",
    cast,
  )!;
  expect(first.limit).toContain("signed paper staying on the desk and nobody taking it");
  for (const text of [
    "A brief truce is fine, long enough for Luz to speak while everyone leaves the papers alone.",
    "I invite them to work with me against their employer.",
  ]) {
    const revised = reviewScenePlan(text, cast, undefined, first)!;
    expect(revised.scope).toBe("group");
    expect(revised.limit).toContain("nobody taking it");
    expect(revised.blocked).toBeUndefined();
  }
});

it("checks both ends of a replacement against the current selections", () => {
  const previous = {
    personId: "Kit Flores",
    targetId: "Street enforcer",
    method: "acting" as const,
  };
  expect(reviseProtection("Make that Val instead of Kit, please.", garage, previous)).toMatchObject(
    { ...previous, personId: "Val Reed" },
  );
  expect(reviseProtection("The lookout rather than the enforcer.", garage, previous)).toMatchObject(
    { ...previous, targetId: "Night lookout" },
  );
  for (const text of [
    "Val instead of Ren",
    "Val instead of the enforcer",
    "Val or Ren instead of Kit",
    "Can I check who can see Val from here instead?",
  ]) {
    expect(reviseProtection(text, garage, previous)).toBeUndefined();
  }
  expect(sceneAim("Which guard looks closest to giving up?")).toBe("leadership");
});
