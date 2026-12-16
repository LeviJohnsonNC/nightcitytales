// Public fictional data only. Exercise the production proposal and preview,
// substituting the authenticated transport, never a campaign or a turn.
import { generateObject } from "ai";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { composeEvacuation, LAST_CALL_SITES } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { SceneInput, proposalRequest } from "@/features/gm/sceneIdea";
import { needsInterpretation, readOpenIdea } from "@/features/play/sceneIdea";
import { fieldReview } from "@/features/play/fieldReview";
import { evalProvider, modelFor, providerFor } from "./runTurn";
import { withRetry } from "./pacing";
import type { ScenePlan } from "@/engine/scenePlan";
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
describe("Proposals through the actual field preview", () => {
  beforeAll(async () => {
    const provider = evalProvider();
    const model = (await providerFor(provider, "review"))(provider.modelId(modelFor("gm")));
    request.mockImplementation(async ({ data }: { data: unknown }) => {
      const parsed = SceneInput.parse(data);
      const { object } = await withRetry(() =>
        generateObject({ model, ...proposalRequest(parsed) }),
      );
      console.info("Reading", JSON.stringify(object));
      return object;
    });
  });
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
