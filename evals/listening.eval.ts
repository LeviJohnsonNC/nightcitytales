// Optional, private holdouts. Write expectations BEFORE playing them. Never
// send expected grades, potential replies or other cases to the interpreter.
import { readFileSync } from "node:fs";
import { generateObject } from "ai";
import { z } from "zod";
import { expect, it, vi } from "vitest";
import { contactIntent } from "@/engine/closeContact";
import { protectionIntent } from "@/engine/protectionIntent";
import { DISPATCH_MOVES, type DispatchPlan } from "@/engine/dispatch";
import { DispatchInput, dispatchRequest, reviewInterpretation } from "@/features/gm/dispatchIdea";
import { interpretDispatch, type DispatchIdea } from "@/features/play/dispatchIdea";
import { evalProvider, modelFor, providerFor } from "./runTurn";

// Replace only the authenticated transport. The model request, response
// constraints, fallback and conversation are the ones used by play.
const request = vi.hoisted(() => vi.fn());
vi.mock("@/features/gm/dispatchIdea.server", () => ({ dispatchIdeaFn: request }));
const scenario = z
  .object({
    input: z.string().trim().min(1).max(1200),
    reply: z.string().trim().min(1).max(360).optional(),
    exact: z.array(z.enum(DISPATCH_MOVES)),
    useful: z.array(z.enum(DISPATCH_MOVES)),
    guard: z.string().optional(),
    exit: z.enum(["reception", "staff"]).optional(),
  })
  .strict();
const witness = "Luz Varela";
const opponents = [
  { id: "a", name: "Ganger 1" },
  { id: "b", name: "Ganger 2" },
];
const roster = { courier: "c", people: [{ id: "c", name: witness }], opponents };
const scene = {
  listeners: opponents.map((o) => o.name),
  custody: "desk" as const,
  dispatcherPresent: true,
  tried: [],
};

function compare(idea: DispatchIdea, target: z.infer<typeof scenario>) {
  const sameScope = (p: Partial<DispatchPlan>) =>
    p.guard === target.guard && p.exit === target.exit;
  if (idea.later?.length) return "miss";
  if (idea.move) {
    if (!sameScope(idea)) return "miss";
    if (target.exact.includes(idea.move)) return "exact";
    if (idea.clarification && target.useful.includes(idea.move)) return "offer";
    return "miss";
  }
  if (
    idea.clarification &&
    idea.advice?.choices.some(
      (choice) =>
        sameScope(choice) &&
        (target.exact.includes(choice.move) || target.useful.includes(choice.move)),
    )
  )
    return "offer";
  return "miss";
}

const file = process.env["OFFICE_HOLDOUT"];
const local = process.env["DISPATCH_ROUTES_ONLY"] === "1";
it.skipIf(!file)(
  "compares ten frozen Dispatch proposals and only then checks replies",
  async () => {
    const cases = z
      .array(scenario)
      .length(10)
      .parse(JSON.parse(readFileSync(file!, "utf8")));
    expect(new Set(cases.map((c) => c.input)).size).toBe(10);
    let errors = 0;
    if (local) request.mockRejectedValue(new Error("Offline"));
    else {
      const provider = evalProvider();
      const gateway = await providerFor(provider, "review");
      const model = gateway(provider.modelId(modelFor("gm")));
      request.mockImplementation(async ({ data }: { data: unknown }) => {
        try {
          const input = DispatchInput.parse(data);
          const { object } = await generateObject({
            model,
            ...dispatchRequest(input),
            abortSignal: AbortSignal.timeout(15000),
          });
          return reviewInterpretation(input, object);
        } catch (error) {
          errors++;
          throw error;
        }
      });
    }
    const first: (DispatchIdea | null)[] = [];
    for (const { input } of cases) {
      if (contactIntent(input, opponents) || protectionIntent(input, roster)) first.push(null);
      else first.push(await interpretDispatch(input, witness, [], undefined, scene));
    }
    let exact = 0,
      offers = 0,
      recovered = 0;
    for (const [index, target] of cases.entries()) {
      const idea = first[index];
      const grade = idea ? compare(idea, target) : "other route";
      if (grade === "exact") exact++;
      if (grade === "offer") offers++;
      let repair = "—";
      if (grade !== "exact" && grade !== "offer" && idea && target.reply) {
        const result = await interpretDispatch(
          target.reply,
          witness,
          [],
          { idea: target.input, intent: idea },
          scene,
        );
        repair = result ? compare(result, target) : "miss";
        if (repair === "exact" || repair === "offer") recovered++;
      }
      console.log(index + 1, idea?.via ?? (idea ? "local" : "outside Dispatch"), grade, repair);
    }
    const misses = cases.length - exact - offers;
    console.log({ mode: local ? "offline" : "provider", exact, offers, misses, recovered, errors });
    // This is a structural floor. A human must still judge whether the
    // explanation, method, actor and costs genuinely preserve the proposal.
    expect(errors).toBe(0);
    expect.soft(exact).toBeGreaterThanOrEqual(6);
    expect.soft(exact + offers).toBeGreaterThanOrEqual(9);
    expect.soft(recovered).toBeGreaterThanOrEqual(Math.ceil(misses * 0.75));
  },
  260_000,
);
