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
