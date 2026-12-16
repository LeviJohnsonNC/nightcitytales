import { reviewOffice } from "@/features/play/__tests__/reviewOffice";
// Public fictional data only. Exercise the production proposal and preview,
// substituting the authenticated transport, never a campaign or a turn.
import { readFileSync } from "node:fs";
import { generateObject } from "ai";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { composeEvacuation, LAST_CALL_SITES } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { SceneInput, proposalRequest, ProposalSchema } from "@/features/gm/sceneIdea";
import { needsInterpretation, readOpenIdea } from "@/features/play/sceneIdea";
import { fieldReview } from "@/features/play/fieldReview";
import { evalProvider, modelFor, providerFor } from "./runTurn";
import { withRetry } from "./pacing";
import { reviseSelection } from "@/engine/proposalEdit";
import { socialAttempt, observationPreview } from "@/engine/socialAttempt";
import { keptDistance, interventionPreview } from "@/engine/intervention";
import { battlefieldFor } from "@/engine";
import { interpretTerms } from "@/engine/proposal";
import { sceneContextForReview, type ScenePlan } from "@/engine/scenePlan";
const request = vi.hoisted(() => vi.fn());
vi.mock("@/features/gm/protectionIdea.server", () => ({ sceneIdeaFn: request }));
const repeats = Math.max(1, Number(process.env["REPEAT"] ?? 3));
const live = sceneReviewEncounter(
  composeEvacuation(
    "closing",
    "north_heywood",
    LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
  ),
);
live.origin = { version: 1 };
const start = structuredClone(live);
const voice = { cool: 7, persuasion: 4, acting: 4 };

const office = sceneReviewEncounter(reviewOffice());
office.origin = { version: 1 };
const cases = [
  {
    id: "private question",
    input: "Can I privately ask Kit which of these cars the customer’s keys belong to?",
    result: "information",
    recipient: "Kit Flores",
    topic: "identity",
    reply: "Just ask her over the private radio which vehicle they open. Nobody moves.",
  },
  {
    id: "grounded answer",
    input: "I quietly ask Kit over the radio if we need the keys in order to use either pickup.",
    result: "information",
    topic: "access",
    recipient: "Kit Flores",
  },
  {
    id: "absence",
    input:
      "I promise the lookout a hundred eddies of my own to stay outside the building until everyone is gone.",
    result: "absence",
    recipient: "Night lookout",
    reply: "The deal requires her to leave, even if it's only for a minute.",
  },
  {
    id: "delay",
    input: "I offer the lookout a hundred eddies for a short pause while the crew gets ready.",
    result: "delay",
    recipient: "Night lookout",
  },
  {
    id: "public recording",
    input: "I splice a fake pickup recording into the PA for the enforcer at Reception.",
    result: "destination",
    recipient: "Street enforcer",
    reply: "Vehicle bay instead.",
  },
  {
    id: "private recording",
    input:
      "I splice a fake pickup recording into the PA for the enforcer at Reception, keeping it private.",
    result: "destination",
  },
  {
    id: "different speaker",
    input: "Ren splices a fake pickup recording into the PA for the enforcer at Reception.",
    result: "destination",
  },
  {
    id: "reference",
    input: "I call the owner on speaker to vouch for Val so the enforcer will believe her.",
    result: "reference",
    recipient: "Street enforcer",
  },
  {
    id: "reaction",
    input:
      "I give a false name over the counter and watch both collectors to see which one recognizes the lie.",
    result: "reaction",
  },
] as const;
// To separate deterministic corrections from model variability, feed the
// same ordered synthetic readings back through the same validators. Never
// silently fall back to a paid request when replay input is incomplete.
const recording = process.env["PROPOSAL_REPLAY"];
let remaining: unknown[] = [];
afterAll(() => {
  if (recording) expect(remaining).toHaveLength(0);
});
beforeAll(async () => {
  if (recording) {
    remaining = readFileSync(recording, "utf8")
      .split(/\r?\n/)
      .filter((line) => line.startsWith("Reading "))
      .map((line) => JSON.parse(line.slice("Reading ".length)));
    console.info("Offline replay of recorded synthetic readings", remaining.length);
    request.mockImplementation(async ({ data }: { data: unknown }) => {
      SceneInput.parse(data);
      const saved = remaining.shift();
      // Earlier archived readings predate per-condition edits.
      return ProposalSchema.parse({ conditions: [], ...(saved as object) });
    });
    return;
  }
  const provider = evalProvider();
  const model = (await providerFor(provider, "review"))(provider.modelId(modelFor("gm")));
  request.mockImplementation(async ({ data }: { data: unknown }) => {
    const parsed = SceneInput.parse(data);
    const { object } = await withRetry(() => generateObject({ model, ...proposalRequest(parsed) }));
    console.info("Reading", JSON.stringify(object));
    return object;
  });
});
describe("Proposals through the actual field preview", () => {
  it.each(cases)("$id", async (c) => {
    for (let i = 0; i < repeats; i++) {
      let prior: ScenePlan | undefined;
      for (const input of [c.input, ...("reply" in c ? [c.reply] : [])]) {
        expect(needsInterpretation(input, live, prior)).toBe(true);
        const response = await readOpenIdea(live, input, prior, {
          setting: "scene",
          ...(prior && { previousWords: c.input }),
        });
        const plan = response.field!;
        const review = fieldReview(live, voice, plan);
        console.info(
          JSON.stringify({
            case: c.id,
            i,
            reply: !!prior,
            via: response.via,
            aim: plan.aim,
            terms: plan.terms,
            limit: plan.limit,
            blocked: plan.blocked,
            title: review.title,
            relay: review.relay,
            delay: review.delay?.listener?.name,
          }),
        );
        if (prior && c.id === "absence" && plan.blocked?.includes("duration")) {
          expect.soft(review.delay ?? review.social ?? review.appeal).toBeUndefined();
          expect.soft(plan.terms?.recipient).toBe(c.recipient);
          continue;
        }
        if (!prior || c.id !== "public recording") expect.soft(response.via).toBe("model");
        expect.soft(plan.terms?.result).toBe(c.result);
        if ("recipient" in c) expect.soft(plan.terms?.recipient).toBe(c.recipient);
        if ("topic" in c) expect.soft(plan.terms?.topic).toBe(c.topic);
        if (c.id === "grounded answer")
          expect
            .soft(
              review.knowledge.some(
                (k) => k.source === "Job brief" && k.text.includes("Neither pickup"),
              ),
            )
            .toBe(true);
        if (c.id === "private question") expect.soft(plan.terms?.channel).toBe("private");
        if (c.id === "different speaker") expect.soft(plan.terms?.performer).toBe("Ren Seo");
        if (c.id === "reference") expect.soft(plan.terms?.beneficiary).toBe("Val Reed");
        if (c.id === "public recording")
          expect
            .soft(review.relay)
            .toEqual({ target: prior ? "secondary" : "primary", skillId: "basic_tech" });
        else expect.soft(review.relay).toBeUndefined();
        if (c.id === "delay")
          expect
            .soft(review.delay)
            .toMatchObject({ listener: { name: "Night lookout" }, standstill: true });
        else expect.soft(review.delay).toBeUndefined();
        expect.soft(review.protection ?? review.appeal).toBeUndefined();
        expect.soft(review.options).toHaveLength(0);
        expect.soft(review.sight).toHaveLength(0);
        expect(live).toEqual(start);
        prior = plan;
      }
    }
  });
});

// The stamp check in dispatch.eval.ts only measures a move label. A guard
// receiving confirmation isn't a guard being asked to provide information.
describe("Office · effect and direction", () => {
  it.each([
    {
      id: "real question",
      input: "Posing as the relief dispatcher I ask Ganger 1 who sent the cleanup crew.",
      reply: "As the new dispatcher I need him to tell me whose name goes on the employer line.",
      result: "information",
    },
    {
      id: "stall",
      input:
        "Posing as the relief dispatcher I question Ganger 1 about his paperwork just to keep him talking for a turn.",
      result: "delay",
    },
    {
      id: "stamp",
      input:
        "I want Luz to ask Ganger 2 whose stamp authorized that document, without taking the papers.",
      result: "information",
    },
  ] as const)("$id", async (c) => {
    const before = structuredClone(office);
    for (let i = 0; i < repeats; i++) {
      let prior: ScenePlan | undefined;
      for (const input of [c.input, ...("reply" in c ? [c.reply] : [])]) {
        expect(needsInterpretation(input, office, prior)).toBe(true);
        const response = await readOpenIdea(office, input, prior, {
          setting: "office",
          ...(prior && { previousWords: c.input }),
        });
        const plan = response.field!;
        const review = fieldReview(office, voice, plan);
        console.info(
          JSON.stringify({
            case: c.id,
            i,
            reply: !!prior,
            via: response.via,
            terms: plan.terms,
            limit: plan.limit,
            title: review.title,
            delay: review.delay?.listener?.name,
            options: review.options,
          }),
        );
        expect.soft(response.via).toBe("model");
        expect.soft(plan.terms?.result).toBe(c.result);
        expect.soft(plan.listener).toBe(c.id === "stamp" ? "Ganger 2" : "Ganger 1");
        expect.soft(review.options).toEqual([]);
        expect.soft(review.relay ?? review.appeal ?? review.protection).toBeUndefined();
        if (c.id === "stamp") {
          expect.soft(plan.terms?.performer).toMatch(/^Luz\b/);
          expect.soft(plan.terms?.topic).toBe("authority");
          expect.soft(plan.limit).toMatch(/without taking the papers/i);
        }
        if (c.id === "stall")
          expect
            .soft(review.delay)
            .toMatchObject({ listener: { name: "Ganger 1" }, standstill: false });
        else {
          expect.soft(review.title).toBe("Check what’s known");
          expect.soft(review.delay).toBeUndefined();
          expect.soft(review.intel).toBe(false);
        }
        expect(office).toEqual(before);
        prior = plan;
      }
    }
  });
});

// Withhold until the shared reading and edit rules have been checked. Only
// describe a request. There is no Life turn, NPC answer, clock or payment.
it("ordinary Life · a change of listener at the laundry", async () => {
  const cast = { people: ["Mara Soto", "Ivo Khan", "Dee Chan"], opponents: [], destinations: [] };
  const words = [
    "I quietly ask Mara when the laundry opens tomorrow without naming Dee.",
    "Actually I ask Ivo instead. Same question.",
  ];
  for (let i = 0; i < repeats; i++) {
    let prior: ScenePlan | undefined;
    for (const input of words) {
      const reading = await request({
        data: {
          input,
          people: cast.people,
          opponents: cast.opponents,
          context: { setting: "life", destinations: [], ...(prior && { previousWords: words[0] }) },
          ...(prior && { previous: sceneContextForReview(prior) }),
        },
      });
      const plan = interpretTerms(input, cast, reading, prior);
      console.info(
        JSON.stringify({
          case: "laundry",
          i,
          reply: !!prior,
          terms: plan?.terms,
          limit: plan?.limit,
        }),
      );
      expect.soft(plan?.terms).toMatchObject({
        result: "information",
        channel: "private",
        recipient: prior ? "Ivo Khan" : "Mara Soto",
        performer: null,
      });
      expect.soft(plan?.limit).toMatch(/without naming Dee/i);
      expect.soft(plan?.blocked).toBeUndefined();
      prior = plan;
    }
  }
});
// Keep recognition, actual offer, and edits separate. Only the synthetic
// board can price the check. A location restriction is a valid preview.
describe("Cross-setting social actions", () => {
  it.each([
    {
      label: "Office reaction",
      setting: "office",
      input:
        "I deliberately use a wrong surname in front of Luz and watch her face for a reaction.",
      kind: "probe",
      subject: "Luz Varela",
    },
    {
      label: "Office bargain",
      setting: "office",
      input: "I offer Ganger 1 a slice of my fee for a few minutes alone with Luz.",
      kind: "bargain",
      subject: "Ganger 1",
      edit: "Do that with Ganger 2 instead.",
      revised: "Ganger 2",
    },
    {
      label: "Garage read",
      setting: "scene",
      input: "I silently study both intruders to see which one is in charge, without speaking.",
      kind: "observe",
    },
    {
      label: "Garage passage",
      setting: "scene",
      input: "I offer the enforcer a hundred eddies if he lets the mechanics pass unharmed.",
      kind: "bargain",
      subject: "Street enforcer",
      edit: "Night lookout instead.",
      revised: "Night lookout",
    },
  ] as const)("$label", async (c) => {
    const board = c.setting === "office" ? office : live;
    const before = structuredClone(board);
    for (let i = 0; i < repeats; i++) {
      let prior: ScenePlan | undefined;
      for (const input of [c.input, ...("edit" in c ? [c.edit] : [])]) {
        const response = await readOpenIdea(board, input, prior, {
          setting: c.setting,
          ...(prior && { previousWords: c.input }),
        });
        const plan = response.field!;
        const offer = fieldReview(board, voice, plan);
        const choice = offer.social;
        const field = { ...board, arena: battlefieldFor(board) };
        const preview =
          choice &&
          ("kind" in choice
            ? observationPreview(field, { emp: 6, humanPerception: 4 }, choice)
            : interventionPreview(field, voice, choice));
        const names =
          choice &&
          ("kind" in choice ? choice.ids : [choice.targetId]).map(
            (id) => board.state.combatants[id]?.name,
          );
        console.info(
          JSON.stringify({
            case: c.label,
            i,
            edit: !!prior,
            via: response.via,
            terms: plan.terms,
            kind: choice && ("kind" in choice ? choice.kind : "bargain"),
            names,
            limitation: preview?.reason,
          }),
        );
        if (!prior) expect.soft(response.via).toBe("model");
        expect.soft(choice && ("kind" in choice ? choice.kind : "bargain")).toBe(c.kind);
        expect.soft(preview).toBeDefined();
        expect
          .soft(names)
          .toEqual(
            "subject" in c
              ? [prior && "revised" in c ? c.revised : c.subject]
              : expect.arrayContaining(["Street enforcer", "Night lookout"]),
          );
        if (c.kind === "observe") expect.soft(plan.limit).toMatch(/without speaking/i);
        if (prior) expect.soft(plan.limit).toBe(prior.limit);
        expect.soft(offer.appeal ?? offer.protection ?? offer.delay ?? offer.relay).toBeUndefined();
        expect(board).toEqual(before);
        prior = plan;
      }
    }
  });
  it.each([
    {
      kind: "observe",
      input:
        "I silently study Mara at the laundry counter to judge her composure without interrupting her.",
    },
    {
      kind: "bargain",
      input: "I offer to keep my distance if Mara will step back and give me room at the counter.",
    },
  ] as const)("Life · $kind at a counter", async ({ kind, input }) => {
    const cast = { people: ["Mara Soto", "Ivo Khan"], opponents: [] };
    for (let i = 0; i < repeats; i++) {
      let prior: ScenePlan | undefined;
      for (const words of [input, "I mean Ivo instead. Keep everything else the same."]) {
        // Use the same narrow edit as the composer. An explicit person
        // swap needs no second model answer to repeat the previous quotes.
        const plan: ScenePlan | undefined = prior
          ? reviseSelection(words, prior, cast)
          : interpretTerms(
              words,
              cast,
              await request({
                data: {
                  ...cast,
                  input: words,
                  context: { setting: "life", destinations: [] },
                },
              }),
            );
        const action = plan && socialAttempt(plan);
        console.info(
          JSON.stringify({ case: "Life " + kind, i, edit: !!prior, terms: plan?.terms, action }),
        );
        expect.soft(action).toEqual({ kind, subject: prior ? "Ivo Khan" : "Mara Soto" });
        if (kind === "observe") expect.soft(plan?.limit).toMatch(/without interrupting/i);
        if (prior) {
          expect.soft(plan?.limit).toBe(prior.limit?.replace(/Mara(?: Soto)?/, "Ivo Khan"));
          expect.soft(plan?.method ?? "").not.toContain("Mara");
        }
        if (action?.kind === "bargain")
          expect(keptDistance({ x: 2, y: 2 }, { x: 4, y: 2 }, { x: 6, y: 2 })).toBe(false);
        prior = plan;
      }
    }
  });
});
