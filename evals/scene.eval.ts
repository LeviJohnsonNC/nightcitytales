/** Separate from human or blind acceptance. These exercise the exact
 * production classifiers with a different cast and no mission identifiers. */
import { generateObject } from "ai";
import { beforeAll, describe, expect, it } from "vitest";
import { sceneRequest } from "@/features/gm/sceneIdea";
import { protectionRequest } from "@/features/gm/protectionIdea";
import { groundedReading, reviewScenePlan } from "@/engine/scenePlan";
import { reviseProtection } from "@/engine/protectionIntent";
import { evalProvider, modelFor, providerFor } from "./runTurn";
import { withRetry } from "./pacing";

const cast = { people: ["bartender", "cashier"], opponents: ["floor manager", "older bouncer"] };
const repeats = Math.max(1, Number(process.env["REPEAT"] ?? 3));
const offline = process.env["DISPATCH_ROUTES_ONLY"] === "1";
describe("Intent across settings", () => {
  beforeAll(() => {
    if (!offline) evalProvider();
  });
  async function gm() {
    const provider = evalProvider();
    return (await providerFor(provider, "review"))(provider.modelId(modelFor("gm")));
  }
  it.each([
    ["I wonder which of the doormen the others take their cues from.", "leadership"],
    ["Do any of the regulars look like they need a shoulder to lean on to get outside?", "welfare"],
    [
      "I want the bartender’s recollection of a typical night here to spot any anomalies.",
      "routine",
    ],
    ["I arrange for the manager to get my deposit back only once the cashier is clear.", "terms"],
    ["I want the bouncer bogged down in my performance until the bell goes.", "stall"],
    ["I propose we all get back to our families in one piece.", "withdraw"],
    [
      "What if the folks holding the door and I made a united front against management?",
      "solidarity",
    ],
    ["Could I check the chrome on my skates for a glimpse of what’s behind me?", "observe"],
    [
      "Can I use the silver tray to work out whether the older bouncer has eyes on the cashier?",
      "observe",
    ],
    [
      "I wedge a trolley in the gap to give the bartender something solid to hide behind.",
      "screen",
    ],
    ["We should all agree to a minute of peace while the cashier says their piece.", "pause"],
    [
      "I offer the floor manager a little something from my tips for a few minutes of peace.",
      "payment",
    ],
  ] as const)("%s", async (input, aim) => {
    const req = sceneRequest({ input, ...cast });
    expect(JSON.parse(req.prompt)).toEqual({ input, ...cast });
    if (offline) return;
    const model = await gm();
    for (let i = 0; i < repeats; i++) {
      const { object } = await withRetry(() => generateObject({ model, ...req }));
      expect.soft(groundedReading(input, object)).toBe(true);
      expect.soft(object.aim).toBe(aim);
      if (input.includes("silver tray")) expect.soft(object.perspective).toBe("opponentToPeople");
      const reviewed = reviewScenePlan(input, cast, object);
      expect.soft(reviewed?.aim).toBe(aim);
      if (aim === "screen" || aim === "terms") {
        expect.soft(reviewed?.actor).toBe("player");
        expect
          .soft(reviewed?.participant)
          .toEqual({ name: aim === "terms" ? "cashier" : "bartender", role: "beneficiary" });
        if (aim === "terms") expect.soft(reviewed?.limit).toContain("cashier is clear");
      }
    }
  });
  it("keeps the listener and method when the player changes who needs time", async () => {
    const input = "The cashier is the one who needs those precious seconds.";
    const req = protectionRequest({
      ...cast,
      input,
      draft: { listener: "older bouncer", beneficiary: "bartender", method: "acting" },
    });
    expect(JSON.parse(req.prompt).draft.listener).toBe("older bouncer");
    if (offline) return;
    const model = await gm();
    const people = (names: string[]) => names.map((name) => ({ name, id: name }));
    for (let i = 0; i < repeats; i++) {
      const { object } = await withRetry(() => generateObject({ model, ...req }));
      expect
        .soft(
          reviseProtection(
            input,
            { people: people(cast.people), opponents: people(cast.opponents) },
            { targetId: "older bouncer", personId: "bartender", method: "acting" },
            object,
          ),
        )
        .toMatchObject({ targetId: "older bouncer", personId: "cashier", method: "acting" });
    }
  });
});
