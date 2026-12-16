import { expect, it, vi, beforeEach } from "vitest";
import { composeEvacuation, LAST_CALL_SITES } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { readOpenIdea, fieldQuestion } from "../sceneIdea";
import { fieldReview } from "../fieldReview";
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
