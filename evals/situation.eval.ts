// Synthetic transfer checks for the general reader. Use the shipping review
// and the resulting field controls. No authenticated session, turn or write.
import { generateObject } from "ai";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { composeEvacuation, LAST_CALL_SITES } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { SceneInput, sceneRequest } from "@/features/gm/sceneIdea";
import { readOpenIdea } from "@/features/play/sceneIdea";
import { fieldReview } from "@/features/play/fieldReview";
import { evalProvider, modelFor, providerFor } from "./runTurn";
import { withRetry } from "./pacing";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/features/gm/protectionIdea.server", () => ({ sceneIdeaFn: request }));

const offline = process.env["DISPATCH_ROUTES_ONLY"] === "1";
const repeats = Math.max(1, Number(process.env["REPEAT"] ?? 3));
const voice = { cool: 7, acting: 4, persuasion: 4 };

const examples = [
  {
    input: "A slice of tonight’s door receipts for the lookout if she can forget our faces.",
    aims: ["payment"],
    controls: { delay: { standstill: true, listener: { id: "raider_two" } } },
    reply: "The enforcer instead of the lookout.",
    revised: { delay: { standstill: true, listener: { id: "raider_one" } } },
  },
  {
    input: "Which one sounds a breath away from throwing in the towel?",
    aims: ["leadership"],
    controls: { intel: true },
    reply: "Can I check who can see Val from here instead?",
    revised: {
      intel: false,
      sight: expect.arrayContaining([
        expect.objectContaining({ name: "Night lookout → Val Reed" }),
      ]),
    },
  },
  {
    input: "From the tilt of the lookout’s head, is Val in her eyeline?",
    aims: ["observe"],
    controls: { sight: [{ name: "Night lookout → Val Reed" }] },
    reply: "Ren instead of Val, please.",
    revised: { sight: [{ name: "Night lookout → Ren Seo" }] },
  },
  {
    input:
      "What if I draped the glitter curtain between Ren and the enforcer so Ren could cross unseen?",
    aims: ["screen"],
    controls: { protection: { goal: "position", personId: "shift_ren", targetId: "raider_one" } },
    reply: "Make that Val instead of Ren.",
    revised: { protection: { goal: "position", personId: "shift_val", targetId: "raider_one" } },
  },
  {
    input: "Could the lookout lose a beat to my impression of the headliner while Kit gets clear?",
    aims: ["stall", "diversion"],
    controls: { protection: { method: "acting", personId: "shift_kit", targetId: "raider_two" } },
    reply: "The enforcer instead of the lookout.",
    revised: { protection: { method: "acting", personId: "shift_kit", targetId: "raider_one" } },
  },
  {
    input: "Everybody, sixty seconds of peace so Ren can explain what happened.",
    aims: ["pause"],
    controls: { delay: { standstill: true, listener: undefined } },
    reply: "Only the lookout.",
    revised: { delay: { standstill: true, listener: { id: "raider_two" } } },
  },
];

describe("Nightclub general reader and selected previews", () => {
  beforeAll(async () => {
    if (offline) {
      request.mockResolvedValue({ failure: "unavailable" });
      return;
    }
    const provider = evalProvider();
    const model = (await providerFor(provider, "review"))(provider.modelId(modelFor("gm")));
    request.mockImplementation(async ({ data }: { data: unknown }) => {
      const input = SceneInput.parse(data);
      const { object } = await withRetry(() => generateObject({ model, ...sceneRequest(input) }));
      return object;
    });
  });
  it.each(examples)("$input", async ({ input, aims, controls, reply, revised }) => {
    const live = sceneReviewEncounter(
      composeEvacuation(
        "closing",
        "north_heywood",
        LAST_CALL_SITES.find((site) => site.recipe === "nightclub")!,
      ),
    );
    live.origin = { version: 1 };
    const before = structuredClone(live);
    for (let i = 0; i < (offline ? 1 : repeats); i++) {
      request.mockClear();
      const first = await readOpenIdea(live, input);
      expect(request).toHaveBeenCalledOnce();
      expect(request.mock.lastCall![0].data.input).toBe(input);
      if (offline) {
        expect(first.via).toBe("fallback");
        expect(live).toEqual(before);
        continue;
      }
      expect.soft(first.via).toBe("model");
      const plan = first.field!;
      expect.soft(aims).toContain(plan.aim);
      expect.soft(plan.blocked).toBeUndefined();
      expect.soft(fieldReview(live, voice, plan)).toMatchObject(controls);
      // Only send the first proposal to the model. Check a short correction
      // against the actual prior review without asking it to grade itself.
      if (!aims.includes(plan.aim)) continue;
      const after = await readOpenIdea(live, reply, plan);
      expect.soft(request).toHaveBeenCalledOnce();
      expect.soft(after.field?.blocked).toBeUndefined();
      expect.soft(fieldReview(live, voice, after.field!)).toMatchObject(revised);
      expect(live).toEqual(before);
    }
  });
});
