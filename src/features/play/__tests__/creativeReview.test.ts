import { expect, it, vi, beforeEach } from "vitest";
import {
  composeEvacuation,
  composeWarehouseManifest,
  LAST_CALL_SITES,
  battlefieldFor,
} from "@/engine";
import { shotObstacles } from "@/engine/cover";
import { rangeMetres } from "@/engine/battlefield";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { office494, garage494 } from "@/engine/__tests__/proposals494";
import { readOpenIdea, fieldQuestion } from "../sceneIdea";
import { fieldReview } from "../fieldReview";
import { interpretDispatch } from "../dispatchIdea";
import { interpretProtection } from "../protectionIdea";
import { reviewScenePlan, sceneContextForReview } from "@/engine/scenePlan";

const ask = vi.hoisted(() => vi.fn());
vi.mock("@/features/gm/protectionIdea.server", () => ({ sceneIdeaFn: ask, protectionIdeaFn: ask }));
vi.mock("@/features/gm/dispatchIdea.server", () => ({ dispatchIdeaFn: ask }));
const office = {
  listeners: ["Ganger 1", "Ganger 2"],
  custody: "desk" as const,
  dispatcherPresent: true,
  tried: [],
};
const cast = { opponents: office.listeners, people: ["Luz Varela"] };
const garage = sceneReviewEncounter(
  composeEvacuation(
    "closing",
    "north_heywood",
    LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
  ),
);
const warehouse = sceneReviewEncounter(
  composeWarehouseManifest("warehouse-shutter", "north_heywood", 4),
);
garage.origin = warehouse.origin = { version: 1 };
const voice = { cool: 7, persuasion: 4, acting: 4 };
it.each([
  "I try to get the cashier to stall for a minute.",
  "I use a silver tray as a mirror to read the room.",
  "I pretend the backup team is late.",
  "I roll a coin across the floor to draw his attention.",
])("keeps creative methods out of ordinary turn confirmation · %s", (input) => {
  expect(fieldQuestion(input)).toBe(true);
});
beforeEach(() => {
  ask.mockReset().mockResolvedValue({ failure: "request" });
});
it.each(office494)(
  "keeps the office pair in review during a provider failure · %s",
  async (first, reply) => {
    const read = (s: string, prior?: Parameters<typeof interpretDispatch>[3]) =>
      interpretDispatch(s, "Luz Varela", [], prior, office);
    const idea = await read(first);
    expect(idea).toBeTruthy();
    const changed = await read(reply, { idea: first, intent: idea! });
    expect(changed).toBeTruthy();
    expect(idea?.via).not.toBe("model");
    expect(changed?.via).not.toBe("model");
    for (const value of [idea, changed]) {
      expect(value?.move).not.toBe("handoff");
      expect(value?.move).not.toBe("blackout");
    }
  },
);
it.each(garage494)(
  "returns a free review for the original and correction · %s",
  async (first, reply) => {
    const before = structuredClone(garage);
    expect(fieldQuestion(first)).toBe(true);
    const idea = await readOpenIdea(garage, first);
    const correction = await readOpenIdea(garage, reply, idea.field);
    for (const value of [idea, correction]) {
      expect(value.field).toBeTruthy();
      expect(value.via).not.toBe("model");
      const review = fieldReview(garage, voice, value.field!);
      expect(review.appeal).toBeUndefined();
      expect(review.explanation).toBeTruthy();
    }
    expect(garage).toEqual(before);
  },
);
it.each(["ask", "persuade", "urge"])(
  "offers a private request with no public roll (%s)",
  async (verb) => {
    const input =
      "I " + verb + " the depot guard to walk away from this fight and go home in one piece.";
    expect(fieldQuestion(input)).toBe(true);
    const idea = await readOpenIdea(warehouse, input);
    expect(idea.field).toMatchObject({
      aim: "withdraw",
      listener: "Depot guard",
      scope: "individual",
    });
    expect(fieldReview(warehouse, voice, idea.field!).appeal).toBeUndefined();
    expect(ask).not.toHaveBeenCalled();
  },
);
it("doesn't reverse a ceasefire, a selective blackout, or a private correction", () => {
  expect(reviewScenePlan(office494[9][0], cast)?.aim).toBe("pause");
  expect(reviewScenePlan(office494[5][0], cast)?.aim).toBe("lighting");
  const group = reviewScenePlan(
    "I ask both guards to work together with me against the boss",
    cast,
  );
  const individual = reviewScenePlan(
    "Actually, only Ganger 2 should hear this. I don't want Ganger 1 involved.",
    cast,
    undefined,
    group,
  );
  expect(individual).toMatchObject({
    aim: "solidarity",
    listener: "Ganger 2",
    scope: "individual",
  });
});
it("uses actual sightlines to each worker, never my view of the observer", async () => {
  const field = (await readOpenIdea(garage, garage494[1][0])).field!;
  const review = fieldReview(garage, voice, field);
  expect(field).toMatchObject({
    aim: "observe",
    perspective: "opponentToPeople",
    listener: "Night lookout",
  });
  const guard = garage.data["raider_two"]!.position;
  expect(review.sight).toHaveLength(3);
  for (const id of ["shift_ren", "shift_val", "shift_kit"]) {
    const person = garage.data[id]!.position;
    expect(review.sight).toContainEqual(
      expect.objectContaining({
        name: "Night lookout → " + garage.state.combatants[id]!.name,
        metres: rangeMetres(guard, person),
        obstructed: shotObstacles(battlefieldFor(garage), guard, person, garage.cover).length > 0,
      }),
    );
  }
});
it("offers live protection and pickup visibility, without moving scenery or summoning a vehicle", async () => {
  const cover = fieldReview(garage, voice, (await readOpenIdea(garage, garage494[2][0])).field!);
  expect(cover.protection).toMatchObject({ goal: "position", personId: "shift_ren" });
  const exits = fieldReview(garage, voice, (await readOpenIdea(garage, garage494[4][0])).field!);
  expect(exits.exits?.map((e) => e.label)).toEqual(
    garage.sceneContext!.evacuation!.exits.map((e) => e.label),
  );
  const deal = fieldReview(garage, voice, (await readOpenIdea(garage, garage494[0][0])).field!);
  expect(deal.protection).toMatchObject({
    method: "persuasion",
    targetId: "raider_one",
    personId: "shift_kit",
  });
});
it("distinguishes an unreadable answer from a validated one and shares bounded context only", async () => {
  const text = "How about a patch of shade for Ren on that final stretch?";
  const hint = {
    aim: "screen",
    purpose: "patch of shade for Ren",
    method: null,
    limit: null,
    actor: "player",
    scope: "individual",
    perspective: "unknown",
    approach: null,
  };
  ask.mockResolvedValueOnce({ ...hint, method: "invented" }).mockResolvedValueOnce(hint);
  expect(await readOpenIdea(garage, text)).toMatchObject({
    via: "fallback",
    fallbackReason: "rejected",
  });
  const read = await readOpenIdea(garage, text);
  expect(read).toMatchObject({
    via: "model",
    field: { aim: "screen", participant: { name: "Ren Seo", role: "beneficiary" } },
  });
  const context = { ...read.field!, blocked: "private hint" };
  const request = await readOpenIdea(garage, "With the least fuss possible.", context);
  expect(request).toMatchObject({ via: "fallback", fallbackReason: "request" });
  const previous = ask.mock.lastCall![0].data.previous;
  expect(previous).toEqual(sceneContextForReview(context));
  expect(previous.blocked).toBeUndefined();
});
it("distinguishes unsupported methods from service failure", async () => {
  const text = "I belt out a show tune at the enforcer while Kit gets clear";
  ask.mockResolvedValueOnce({
    method: "unknown",
    listener: "Street enforcer",
    beneficiary: "Kit Flores",
    edit: "fresh",
  });
  expect(await interpretProtection(garage, text)).toMatchObject({
    via: "fallback",
    note: expect.stringMatching(/matching interpretation/),
  });
  expect(await interpretProtection(garage, text)).toMatchObject({
    via: "fallback",
    note: expect.stringMatching(/rejected the review request/),
  });
  ask.mockResolvedValueOnce({
    method: "acting",
    listener: "Street enforcer",
    beneficiary: "Kit Flores",
    edit: "fresh",
  });
  expect(await interpretProtection(garage, text)).toMatchObject({
    via: "model",
    method: "acting",
    personId: "shift_kit",
    targetId: "raider_one",
  });
});

it("keeps a private question private while everyone else stays in place", async () => {
  const first = await readOpenIdea(
    garage,
    "Could I quietly ask Kit on our private channel whether the customer left a spare remote here, without giving the others the go-ahead?",
  );
  const change = await readOpenIdea(
    garage,
    "Could I hear from Kit herself on the private line about a spare remote, while everyone stays right where they are?",
    first.field,
  );
  expect(change.field).toMatchObject({
    aim: "access",
    scope: "individual",
    participant: { name: "Kit Flores", role: "audience" },
    limit: "while everyone stays right where they are",
  });
  expect(change.field?.blocked).toBeUndefined();
  const result = fieldReview(garage, voice, change.field!);
  expect(result.explanation).toContain("private question for Kit Flores");
  expect(result.appeal).toBeUndefined();
  expect(ask).not.toHaveBeenCalled();
});

it("recognizes the intended change before interpreting the object", async () => {
  const before = structuredClone(garage);
  const rattle = await readOpenIdea(
    garage,
    "I want to jingle my own keys at the street enforcer and see if I can get him to follow me away from Kit.",
  );
  expect(rattle.field).toMatchObject({
    aim: "diversion",
    actor: "player",
    listener: "Street enforcer",
    participant: { name: "Kit Flores", role: "beneficiary" },
  });
  expect(fieldReview(garage, voice, rattle.field!).protection).toMatchObject({
    goal: "attention",
    targetId: "raider_one",
    personId: "shift_kit",
  });
  const conceal = await readOpenIdea(
    garage,
    "Could I pull a dusty cover over the customer's ride so it looks like a long-term repair and they pass it by?",
  );
  expect(conceal.field?.aim).toBe("disguise");
  expect(fieldReview(garage, voice, conceal.field!).protection).toBeUndefined();
  const lure = await readOpenIdea(
    garage,
    "I want to get on the shop PA and announce a free tow at the vehicle bay so both of these guys go there to check it out.",
  );
  const edit = await readOpenIdea(
    garage,
    "I'm trying to draw the lookout and the enforcer to the vehicle bay with a bogus free tow announcement over the shop PA. Can I sell that?",
    lure.field,
  );
  for (const idea of [lure, edit]) {
    expect(idea.field).toMatchObject({ aim: "redirect", destination: "Vehicle bay" });
    const result = fieldReview(garage, voice, idea.field!);
    expect(result.explanation).toContain("Vehicle bay");
    expect(result.protection).toBeUndefined();
    expect(result.delay).toBeUndefined();
  }
  expect(garage).toEqual(before);
});

it("asks about a new goal even with an old name, and keeps an unverifiable edit unarmed", async () => {
  const first = await readOpenIdea(garage, "I ask Kit about the normal procedure.");
  const input = "I need Kit's recollection of the duplicate pass that disappeared yesterday.";
  const method = "Kit's recollection";
  ask.mockResolvedValueOnce({
    aim: "access",
    purpose: "duplicate pass",
    method,
    limit: null,
    scope: "individual",
    actor: "player",
    approach: null,
  });
  const second = await readOpenIdea(garage, input, first.field);
  expect(second).toMatchObject({
    via: "model",
    field: { aim: "access", method, participant: { name: "Kit Flores", role: "audience" } },
  });
  expect(ask.mock.calls[0]![0].data.previous.aim).toBe("routine");
  const pause = await readOpenIdea(garage, "I ask the enforcer for a truce while Kit stays here.");
  const failed = await readOpenIdea(
    garage,
    "I have an entirely different arrangement in mind for Kit.",
    pause.field,
  );
  expect(failed).toMatchObject({
    via: "fallback",
    field: { listener: "Street enforcer", blocked: expect.any(String), limit: pause.field?.limit },
  });
  expect(fieldReview(garage, voice, failed.field!).delay).toBeUndefined();
});

it("keeps custody restrictions across a change of pitch, a private correction and a conflicting offer", async () => {
  const idea =
    "I ask both guards for a truce, with the signed paper staying on the desk and nobody taking it.";
  const first = (await interpretDispatch(idea, "Luz Varela", [], undefined, office))!;
  const invitation = "I invite them to work with me against their employer.";
  const second = (await interpretDispatch(
    invitation,
    "Luz Varela",
    [],
    { idea, intent: first },
    office,
  ))!;
  expect(second.field).toMatchObject({ aim: "solidarity", scope: "group" });
  const privatePitch = (await interpretDispatch(
    "The second guard.",
    "Luz Varela",
    [],
    { idea: invitation, intent: second },
    office,
  ))!;
  expect(privatePitch.field).toMatchObject({
    listener: "Ganger 2",
    scope: "individual",
    limit: expect.stringContaining("nobody taking it"),
  });
  const conflict = await interpretDispatch(
    "Yes, that one.",
    "Luz Varela",
    [],
    { idea: invitation, intent: privatePitch, offers: [{ first: { move: "sign" } }] },
    office,
  );
  expect(conflict?.clarification).toContain("custody");
  expect(conflict?.move).toBeUndefined();
});

it("checks a named replacement against the selected private listener and keeps the destination", async () => {
  const draft = {
    idea: "Tip off Ganger 1",
    intent: {},
    selected: { move: "lead" as const, guard: "Ganger 1", exit: "staff" as const },
  };
  const changed = await interpretDispatch(
    "Make that Ganger 2 instead of Ganger 1, please.",
    "Luz Varela",
    [],
    draft,
    office,
  );
  expect(changed).toMatchObject({ move: "lead", guard: "Ganger 2", exit: "staff" });
  const stale = await interpretDispatch(
    "Make that Ganger 1 instead of Ganger 2.",
    "Luz Varela",
    [],
    draft,
    office,
  );
  expect(stale?.move).toBeUndefined();
  expect(stale?.clarification).toBeTruthy();
  expect(ask).not.toHaveBeenCalled();
});

it("grounds a public alternative in the current relay, method, recipient and available pickup", async () => {
  const before = structuredClone(garage);
  const input =
    "Could I use the service PA to fake a page for the enforcer to sign for a parcel at the vehicle bay?";
  const first = (await readOpenIdea(garage, input)).field!;
  expect(fieldReview(garage, voice, first).relay).toEqual({
    target: "secondary",
    skillId: "acting",
  });
  const changed = (await readOpenIdea(garage, "Reception instead.", first)).field!;
  expect(fieldReview(garage, voice, changed).relay).toEqual({
    target: "primary",
    skillId: "acting",
  });
  const tech = (
    await readOpenIdea(
      garage,
      "I splice a fake pickup recording into the PA for the enforcer at Reception.",
    )
  ).field!;
  expect(fieldReview(garage, voice, tech).relay).toEqual({
    target: "primary",
    skillId: "basic_tech",
  });
  for (const message of [
    input.replace("enforcer", "lookout"),
    input.replace("Could I use", "Could I ask Ren to use"),
    input.replace("fake", "privately fake"),
    input.replace("vehicle bay", "vehicle bay or Reception"),
    input.replace("Could I", "I won't"),
  ]) {
    const field = (await readOpenIdea(garage, message)).field!;
    expect(fieldReview(garage, voice, field).relay).toBeUndefined();
  }
  const absent = structuredClone(garage);
  absent.state.combatants["raider_one"]!.defeated = true;
  expect(fieldReview(absent, voice, first).relay).toBeUndefined();
  expect(fieldReview(warehouse, voice, first).relay).toBeUndefined();
  expect(garage).toEqual(before);
});

it("offers the named listener a limited pause without buying silence", async () => {
  const before = structuredClone(garage);
  const { field } = await readOpenIdea(
    garage,
    "I offer the lookout a hundred eddies from my cut to forget she saw anyone leave.",
  );
  expect(field).toMatchObject({ aim: "payment", listener: "Night lookout" });
  const answer = fieldReview(garage, voice, field!);
  expect(answer.delay).toMatchObject({ standstill: true, listener: { id: "raider_two" } });
  expect(answer.explanation).toContain("untouched");
  const newGoal = await readOpenIdea(
    garage,
    "Can I check who can see Ren before making the offer?",
    field,
  );
  expect(newGoal.field?.aim).toBe("observe");
  expect(fieldReview(garage, voice, newGoal.field!).delay).toBeUndefined();
  expect(garage).toEqual(before);
});
