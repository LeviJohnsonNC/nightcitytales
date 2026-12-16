import { reviewOffice } from "./reviewOffice";
import { expect, it, vi, beforeEach } from "vitest";
import { composeEvacuation, LAST_CALL_SITES } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { readOpenIdea, fieldQuestion, needsInterpretation } from "../sceneIdea";
import { fieldReview } from "../fieldReview";
import { readCreativePlan } from "@/engine/creativePlan";
import { interpretTerms } from "@/engine/proposal";
import { reviseSelection } from "@/engine/proposalEdit";
import { reviewScenePlan } from "@/engine/scenePlan";

const ask = vi.hoisted(() => vi.fn());
vi.mock("@/features/gm/protectionIdea.server", () => ({ sceneIdeaFn: ask }));
beforeEach(() => ask.mockReset().mockResolvedValue({ failure: "request" }));
const garage = sceneReviewEncounter(
  composeEvacuation(
    "closing",
    "north_heywood",
    LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
  ),
);
garage.origin = { version: 1 };
const voice = { cool: 7, persuasion: 4, acting: 4 };
const review = (input: string) => readOpenIdea(garage, input);
const view = (p: Awaited<ReturnType<typeof review>>) => fieldReview(garage, voice, p.field!);

it("keeps the informant and question when the player restates the cover story", () => {
  const cast = { people: ["Luz Varela"], opponents: ["Ganger 1", "Ganger 2"] };
  const prior = reviewScenePlan(
    "I bluff that I’m the relief dispatcher and try to get Ganger 1 to tell me the name of whoever sent the cleanup crew.",
    cast,
  );
  expect(
    reviewScenePlan(
      "Posing as the dispatcher taking over this shift, I ask Ganger 1 whose name goes in the box for who hired the crew.",
      cast,
      undefined,
      prior,
    ),
  ).toMatchObject({ aim: "question", listener: "Ganger 1" });
});
it.each([
  "I splice a fake pickup recording into the PA for the enforcer at Reception, keeping it private.",
  "Ren splices a fake pickup recording into the PA for the enforcer at Reception.",
  "I want Ren to make the announcement over the PA using a spliced fake pickup recording for the enforcer at Reception.",
])("never substitutes the player's public relay without permission · %s", async (input) => {
  const result = view(await review(input));
  expect(result.relay).toBeUndefined();
  expect(result.explanation).toMatch(/private|speak|public|perform/i);
});
it("keeps improvisation in free review even when its first verb resembles an order", () => {
  expect(
    fieldQuestion(
      "I want to pull the blinds at Reception so the lookout can’t see the crew coming in behind the counter.",
      garage,
    ),
  ).toBe(true);
  expect(fieldQuestion("I take the manifest", garage)).toBe(false);
});
it("never turns an absence requirement into an invitation to stay put", async () => {
  const r = view(
    await review(
      "I offer the lookout a hundred eddies out of my pocket to take a coffee break outside until the shift is clear.",
    ),
  );
  expect(r.delay).toBeUndefined();
  expect(r.explanation).toMatch(/leave|outside|absence|away/i);
});

const station = { setting: "scene" as const };
const page = "I splice a fake pickup recording into the PA for the enforcer at Reception.";
const broadcast = {
  aim: "redirect",
  actor: "player",
  scope: "individual",
  purpose: page,
  method: null,
  approach: null,
  limit: null,
  perspective: "unknown",
  change: "fresh",
  terms: {
    result: "destination",
    topic: null,
    channel: "public",
    recipient: "the enforcer at Reception",
    performer: null,
    beneficiary: null,
    place: null,
  },
} as const;

it("grounds a combined person and place, edits only the exit, and never broadcasts on a private correction", async () => {
  ask.mockResolvedValueOnce(broadcast);
  const first = await readOpenIdea(garage, page, undefined, station);
  expect(first.via).toBe("model");
  expect(first.field?.terms).toMatchObject({ recipient: "Street enforcer", place: "Reception" });
  expect(view(first).relay).toEqual({ target: "primary", skillId: "basic_tech" });
  const edit = await readOpenIdea(garage, "Vehicle bay instead.", first.field, station);
  expect(ask).toHaveBeenCalledTimes(1);
  expect(view(edit).relay).toEqual({ target: "secondary", skillId: "basic_tech" });
  const input = "Keep it private.";
  ask.mockResolvedValueOnce({
    ...broadcast,
    purpose: input,
    change: "amend",
    terms: { ...broadcast.terms, recipient: null },
  });
  const revised = await readOpenIdea(garage, input, edit.field, station);
  expect(revised.field?.terms).toMatchObject({
    channel: "private",
    recipient: "Street enforcer",
    place: "Vehicle bay",
  });
  expect(view(revised).relay).toBeUndefined();
  expect(view(edit).relay).toEqual({ target: "secondary", skillId: "basic_tech" });
});
it("blocks a mismatched outgoing participant and an offline correction, leaving the valid review unmodified", async () => {
  ask.mockResolvedValueOnce({ ...broadcast, terms: { ...broadcast.terms, recipient: "enforcer" } });
  const first = await readOpenIdea(garage, page, undefined, station);
  for (const edit of [
    "Enforcer instead of lookout.",
    "Change the arrangement and keep this private.",
  ]) {
    const revised = await readOpenIdea(garage, edit, first.field, station);
    expect(revised.field?.blocked).toBeTruthy();
    expect(view(revised).relay).toBeUndefined();
  }
  expect(ask).toHaveBeenCalledTimes(2);
  expect(view(first).relay).toEqual({ target: "primary", skillId: "basic_tech" });
});
it("rejects invented names and quotes without reviving a local public action", async () => {
  for (const reading of [
    { ...broadcast, terms: { ...broadcast.terms, recipient: "Mika" } },
    { ...broadcast, purpose: "irrelevant invented purpose" },
  ]) {
    ask.mockResolvedValueOnce(reading);
    const result = await readOpenIdea(garage, page, undefined, station);
    expect(result.fallbackReason).toBe("rejected");
    expect(view(result).relay).toBeUndefined();
  }
});
it("keeps the paper restriction across a changed invitation until an explicit reset", async () => {
  const input =
    "I ask both guards for a temporary truce while the signed paper stays on the desk. Nobody takes it.";
  const terms = { ...broadcast.terms, recipient: null, result: "agreement" };
  const original = { ...broadcast, aim: "pause", scope: "group", purpose: input, terms };
  ask.mockResolvedValueOnce(original);
  const first = await readOpenIdea(garage, input, undefined, station);
  const reply = "I invite both guards to join me against their employer.";
  const second = { ...original, change: "replace", aim: "solidarity", purpose: reply };
  ask.mockResolvedValueOnce(second);
  const revised = await readOpenIdea(garage, reply, first.field, station);
  expect(revised.field?.limit).toContain("Nobody takes it");
  const reset = "New plan. " + reply;
  ask.mockResolvedValueOnce({ ...second, change: "fresh" });
  const fresh = await readOpenIdea(garage, reset, first.field, {
    ...station,
    previousWords: input,
  });
  expect(fresh.field?.limit).toBeUndefined();
  expect(ask.mock.lastCall?.[0].data.previous).toBeUndefined();
  expect(ask.mock.lastCall?.[0].data.context.previousWords).toBeUndefined();
});

it("uses the existing Office reader for complete tactics and the shared reader for competing goals", () => {
  const office = sceneReviewEncounter(reviewOffice());
  office.origin = { version: 1 };
  for (const text of [
    "I tell Luz to give me a little longer before she bolts.",
    "I switch on the service threshold buzzer to get a heads-up when anyone crosses.",
    "I tip off Ganger 1 privately about the Staff entrance.",
    "I study both guards to work out which one could notice Luz passing me the document.",
    "I want Luz as our courier for the signed order via the staff entrance.",
    "Who looks closest to giving up, from body language alone?",
  ])
    expect(needsInterpretation(text, office), text).toBe(false);
  for (const text of [
    "I want the desk clerk to put that guard on the spot about whose stamp made the transfer legitimate.",
    "I privately ask Ganger 1 who hired him, while posing as his boss.",
    "I ask both guards for a temporary truce while the signed paper stays on the desk. Nobody takes it.",
  ])
    expect(needsInterpretation(text, office), text).toBe(true);
});

it("retains the sole informant when the reader treats a new question about them as a replacement", async () => {
  const office = sceneReviewEncounter(reviewOffice());
  office.origin = { version: 1 };
  const input = "In character as the new clerk I ask Ganger 1 who sent them.";
  const question = {
    ...broadcast,
    aim: "question",
    purpose: input,
    terms: {
      ...broadcast.terms,
      result: "information",
      recipient: "Ganger 1",
      channel: "private",
      topic: "authority",
    },
  };
  ask.mockResolvedValueOnce(question);
  const initial = await readOpenIdea(office, input, undefined, { setting: "office" });
  const reply = "What name does he put in the employer box?";
  ask.mockResolvedValueOnce({
    ...question,
    change: "replace",
    purpose: reply,
    terms: { ...question.terms, recipient: null, topic: "identity", channel: "unspecified" },
  });
  const updated = await readOpenIdea(office, reply, initial.field, {
    setting: "office",
    previousWords: input,
  });
  expect(updated.field?.terms).toMatchObject({
    channel: "private",
    recipient: "Ganger 1",
    topic: "identity",
  });
  const result = fieldReview(office, voice, updated.field!);
  expect(result.options).toEqual([]);
  expect(result.delay).toBeUndefined();
});
it("never binds a shared name, a veto, or an extra command to an enabled action", async () => {
  const clash = structuredClone(garage);
  const lookout = Object.values(clash.state.combatants).find((c) => c.name === "Night lookout")!;
  lookout.name = "Other enforcer";
  ask.mockResolvedValueOnce(broadcast);
  const duplicate = await readOpenIdea(clash, page, undefined, station);
  expect(duplicate.fallbackReason).toEqual("rejected");
  expect(fieldReview(clash, voice, duplicate.field!).relay).toBeUndefined();
  for (const input of ["Don't do this. " + page, page + " Then I move to the door."]) {
    ask.mockResolvedValueOnce(broadcast);
    const denied = await readOpenIdea(garage, input, undefined, station);
    expect(denied.field?.blocked).toBeTruthy();
    expect(view(denied).relay).toBeUndefined();
  }
});

it("clarifies the speaker or audience for an explicit pickup even when the model is uncertain", async () => {
  const delegated = page.replace("I splice", "Ren splices");
  const privatePage = page.slice(0, -1) + ", keeping it private.";
  for (const edit of [
    { actor: "player", aim: "redirect", result: "unclear", channel: "private", input: privatePage },
    { actor: "other", aim: "unknown", result: "unclear", channel: "public", input: delegated },
    { actor: "other", aim: "stall", result: "delay", channel: "public", input: delegated },
  ]) {
    ask.mockResolvedValueOnce({
      ...broadcast,
      actor: edit.actor,
      aim: edit.aim,
      purpose: "for the enforcer at Reception",
      terms: {
        ...broadcast.terms,
        result: edit.result,
        channel: edit.channel,
        performer: edit.actor === "other" ? "Ren" : null,
      },
    });
    const response = await readOpenIdea(garage, edit.input, undefined, station);
    expect(response.field?.terms).toMatchObject({
      result: "destination",
      place: "Reception",
      channel: edit.channel,
    });
    expect(view(response).explanation).toMatch(edit.actor === "other" ? /speaker/ : /private/);
    expect(view(response).relay ?? view(response).delay).toBeUndefined();
  }
});
it("edits the goal, method and actual pickup together, including a private channel change offline", async () => {
  ask.mockResolvedValueOnce({ ...broadcast, method: "splice a fake pickup recording" });
  const first = (await readOpenIdea(garage, page, undefined, station)).field!;
  const edit = await readOpenIdea(garage, "Vehicle bay instead.", first, station);
  expect(edit.field?.purpose).toContain("Vehicle bay");
  expect(edit.field?.purpose).not.toContain("Reception");
  expect(edit.field?.method).toBe(first.method);
  expect(view(edit).relay).toEqual({ target: "secondary", skillId: "basic_tech" });
  const privateEdit = await readOpenIdea(garage, "Keep this private.", edit.field, station);
  expect(privateEdit.field?.terms).toMatchObject({ place: "Vehicle bay", channel: "private" });
  expect(view(privateEdit).explanation).toContain("private");
  expect(view(privateEdit).relay).toBeUndefined();
  expect(first.purpose).toContain("Reception");
  expect(ask).toHaveBeenCalledTimes(1);
});
it("changes the informant alone in the review and holds the custody condition", async () => {
  const live = sceneReviewEncounter(reviewOffice());
  live.origin = { version: 1 };
  const input = "Have Luz ask Ganger 2 about the authorization without taking the original.";
  ask.mockResolvedValueOnce({
    ...broadcast,
    aim: "question",
    actor: "other",
    purpose: "about the authorization",
    method: "ask Ganger 2",
    limit: "without taking the original",
    terms: {
      ...broadcast.terms,
      result: "information",
      topic: "authority",
      performer: "Luz",
      recipient: "Ganger 2",
    },
  });
  const first = await readOpenIdea(live, input, undefined, { setting: "office" });
  const next = await readOpenIdea(live, "Ganger 1 instead.", first.field, { setting: "office" });
  expect(next.field).toMatchObject({
    method: "ask Ganger 1",
    listener: "Ganger 1",
    actor: "other",
    terms: { performer: "Luz Varela", recipient: "Ganger 1" },
  });
  expect(next.field?.limit).toContain("without taking");
  expect(first.field?.method).toBe("ask Ganger 2");
  const conflict = await readOpenIdea(
    live,
    "Hand me the original while those conditions still stand.",
    next.field,
    { setting: "office" },
  );
  expect(conflict.field?.blocked).toMatch(/conflicts/);
  expect(fieldReview(live, voice, conflict.field!).options).toEqual([]);
});
it("carries a cover story, audience and purpose through a short listener edit", async () => {
  const live = sceneReviewEncounter(reviewOffice());
  live.origin = { version: 1 };
  const input =
    "As the relief dispatcher I ask Ganger 1 about the forms to keep him busy for a turn.";
  ask.mockResolvedValueOnce({
    ...broadcast,
    aim: "stall",
    purpose: "keep him busy for a turn",
    method: "As the relief dispatcher I ask Ganger 1 about the forms",
    terms: { ...broadcast.terms, result: "delay", recipient: "Ganger 1" },
  });
  const first = await readOpenIdea(live, input, undefined, { setting: "office" });
  const next = await readOpenIdea(live, "Do that with Ganger 2 instead.", first.field, {
    setting: "office",
  });
  expect(next.field).toMatchObject({
    aim: "stall",
    purpose: first.field!.purpose,
    method: "As the relief dispatcher I ask Ganger 2 about the forms",
  });
  expect(fieldReview(live, voice, next.field!).delay?.listener?.name).toBe("Ganger 2");
  const group = {
    ...next.field!,
    scope: "group" as const,
    method: "invite both guards",
    terms: { ...next.field!.terms!, recipient: null },
  };
  delete group.listener;
  const narrowed = await readOpenIdea(live, "Ganger 2 alone.", group, { setting: "office" });
  expect(narrowed.field).toMatchObject({ method: "invite Ganger 2", scope: "individual" });
  expect(ask).toHaveBeenCalledTimes(1);
});
it("requires a real pair for comparisons and never makes a private cue public", () => {
  const purpose = "I silently study both guards to find out which one is in charge.";
  const reading = {
    ...broadcast,
    aim: "leadership",
    purpose,
    terms: { ...broadcast.terms, result: "observation", recipient: null, channel: "unspecified" },
  } as const;
  const cast = { people: [], opponents: ["Ganger 1", "Ganger 2"] };
  expect(interpretTerms(purpose, cast, reading)?.scope).toBe("group");
  expect(
    interpretTerms(purpose, { ...cast, opponents: [...cast.opponents, "Ganger 3"] }, reading)
      ?.blocked,
  ).toMatch(/Which two/);
  const cue = interpretTerms(purpose, cast, {
    ...reading,
    terms: { ...reading.terms, channel: "private", result: "reaction" },
  })!;
  expect(cue.scope).toBe("individual");
  expect(fieldReview(garage, voice, cue).social).toBeUndefined();
});

it("ties the bargain to a changed listener but asks about independent restrictions", () => {
  const cast = { people: ["Mara Soto", "Ivo Khan"], opponents: [] };
  const limit = "if Mara will step back and give me room";
  const purpose = "I will keep my distance " + limit;
  const first = interpretTerms(purpose, cast, {
    ...broadcast,
    aim: "terms",
    purpose,
    limit,
    terms: { ...broadcast.terms, result: "bargain", recipient: "Mara" },
  })!;
  expect(first.blocked).toBeUndefined();
  const edit = reviseSelection("Ivo instead.", first, cast);
  expect(edit?.limit).toBe("if Ivo Khan will step back and give me room");
  expect(edit?.purpose).not.toContain("Mara");
  expect(
    reviseSelection("Ivo instead.", { ...first, limit: "without naming Mara" }, cast)?.blocked,
  ).toMatch(/condition/);
  expect(readCreativePlan("Step back and give me the keys").multiple).toBe(true);
});
it("keeps an uncertain recording blocked and recovers its method after a clear destination reply", async () => {
  ask
    .mockResolvedValueOnce({
      ...broadcast,
      aim: "unknown",
      purpose: "fake pickup recording",
      method: "splice a fake pickup recording into the PA",
      terms: { ...broadcast.terms, result: "unclear", recipient: "the enforcer" },
    })
    .mockResolvedValueOnce({
      ...broadcast,
      change: "amend",
      purpose: "Vehicle bay instead.",
      terms: { ...broadcast.terms, place: "Vehicle bay", recipient: null },
    });
  const first = await readOpenIdea(garage, page, undefined, station);
  expect(first.field?.blocked).toBeTruthy();
  expect(view(first).relay).toBeUndefined();
  const corrected = await readOpenIdea(garage, "Vehicle bay instead.", first.field, station);
  expect(corrected.field?.listener).toBe("Street enforcer");
  expect(view(corrected).relay).toEqual({ target: "secondary", skillId: "basic_tech" });
});
it("respects an explicit departure or private offer even if the model suggests a bargain", () => {
  const cast = { people: [], opponents: ["Night lookout"] };
  const purpose = "I offer the lookout some space for a step back";
  for (const extra of [" if they go outside.", " in confidence."]) {
    const proposal = interpretTerms(purpose + extra, cast, {
      ...broadcast,
      aim: "terms",
      purpose,
      terms: {
        ...broadcast.terms,
        recipient: "the lookout",
        result: "bargain",
        channel: "unspecified",
      },
    })!;
    const offer = fieldReview(garage, voice, proposal);
    expect(offer.social ?? offer.delay).toBeUndefined();
    expect(offer.explanation).toMatch(extra.includes("outside") ? /leave/ : /openly/);
  }
});
