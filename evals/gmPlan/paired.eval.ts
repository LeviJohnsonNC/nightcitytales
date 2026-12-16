import { AsyncLocalStorage } from "node:async_hooks";
import { appendFileSync, writeFileSync } from "node:fs";
import { generateObject } from "ai";
import { expect, it, vi } from "vitest";
import { DispatchInput, dispatchRequest, reviewInterpretation } from "@/features/gm/dispatchIdea";
import { SceneInput, proposalRequest, sceneRequest } from "@/features/gm/sceneIdea";
import { textModelFor, createOpenAIProvider } from "@/lib/openai.server";
import { paced } from "../pacing";
import { cases, type Pair } from "./cases";
import { ceiling } from "./ceiling";
import { boards, roomOf, menus } from "./menu";
import { type Ask, type Arm, type Reading, classify, propose, context, validate } from "./compare";

const counter = new AsyncLocalStorage<Ask>();
vi.mock("@/features/gm/protectionIdea.server", () => ({
  sceneIdeaFn: async ({ data }: { data: unknown }) => {
    const q = SceneInput.parse(data);
    return q.context
      ? counter.getStore()!(proposalRequest(q))
      : counter.getStore()!(sceneRequest(q));
  },
}));
vi.mock("@/features/gm/dispatchIdea.server", () => ({
  dispatchIdeaFn: async ({ data }: { data: unknown }) => {
    const q = DispatchInput.parse(data);
    return reviewInterpretation(q, await counter.getStore()!(dispatchRequest(q)));
  },
}));

it("checks the fixed opportunity set, menus and rejection paths without a model", () => {
  const eligible = ceiling()
    .slice(0, 20)
    .filter((c) => c.best);
  expect(eligible).toHaveLength(9);
  const example = {
    goal: "make space",
    performer: "player",
    listener: null,
    affected: null,
    method: null,
    conditions: [],
    disposition: "direct",
    choice: "made.up",
    difference: null,
  } as const;
  const test = { ...example, conditions: [] };
  expect(validate("garage", test).ids).toEqual([]);
  expect(validate("office", { ...test, choice: "probe.both" }).ids).toEqual([]);
  expect(validate("office", { ...test, choice: "desk" }).ids).toEqual([]);
  expect(
    validate("office", { ...test, choice: "page.staff", disposition: "alternative" }).ids,
  ).toEqual([]);
  expect(validate("office", { ...test, choice: "page.staff" }).ids).toEqual(["page.staff"]);
  expect(menus.office.find((c) => c.id === "page.staff")?.access).toBe("move");
  expect(menus.garage.find((c) => c.id === "pause.raider_two")?.access).toBe("later");
});

type Call = {
  schema: string;
  ms: number;
  input?: number | undefined;
  output?: number | undefined;
  cached?: number | undefined;
  response?: unknown;
  error?: string;
};
const log = process.env["GM_PLAN_LOG"] ?? "";
it.skipIf(!log)(
  "paired live trial, requires a new private output path",
  async () => {
    const key = process.env["OPENAI_API_KEY"];
    if (!key || !log) throw Error("Missing live run configuration");
    const snapshot = structuredClone(boards);
    const name = textModelFor("gm");
    const model = createOpenAIProvider(key, "review")(name);
    writeFileSync(log, "", { flag: "wx", mode: 0o600 });
    const smoke = process.env["GM_PLAN_SMOKE"] === "1";
    const runs: { pair: Pair; rep: number; arm: Arm }[] = [];
    const order: Arm[] = ["match", "plan"];
    for (let rep = 0; rep < 3; rep++)
      for (const [i, pair] of cases.entries()) {
        const arms = (rep + i) % 2 ? [...order].reverse() : [...order];
        if (!rep && roomOf(pair.id) !== "life") arms.splice(i % 3, 0, "stock");
        for (const arm of arms) runs.push({ pair, rep, arm });
      }
    // Smoke uses different inputs and has no acceptance labels.
    if (smoke)
      runs.splice(
        0,
        runs.length,
        ...order.map((arm) => ({
          pair: {
            id: "Gsmoke",
            words: [
              "I want to study Kit in silence to see how composed she is.",
              "Look at Ren instead, still in silence.",
            ],
            accepted: [[], []],
            note: "",
          } as Pair,
          arm,
          rep: 0,
        })),
      );
    let failures = 0,
      successes = 0,
      abort = false;
    async function worker() {
      while (!abort) {
        const run = runs.shift();
        if (!run) return;
        const { pair, rep, arm } = run;
        const room = roomOf(pair.id);
        let previous: Reading | undefined;
        for (const turn of [0, 1] as const) {
          if (abort) return;
          const input = pair.words[turn],
            previousWords = turn ? pair.words[0] : undefined;
          const calls: Call[] = [];
          const ask: Ask = async (req) => {
            await paced();
            const start = performance.now();
            const call: Call = { schema: req.schemaName, ms: 0 };
            calls.push(call);
            try {
              const prompt =
                req.prompt +
                (arm === "stock"
                  ? ""
                  : "\nPublic context and engine options, for reference only:\n" +
                    JSON.stringify(context(room)));
              const response = await generateObject({
                ...req,
                prompt,
                model,
                maxOutputTokens: 1024,
                maxRetries: 0,
                abortSignal: AbortSignal.timeout(45000),
              });
              call.input = response.usage.inputTokens;
              call.output = response.usage.outputTokens;
              call.cached = response.usage.inputTokenDetails?.cacheReadTokens;
              call.response = response.object;
              successes++;
              return response.object;
            } catch (err) {
              const e = err as { name?: string; statusCode?: number };
              call.error = (e.name ?? "unknown") + " " + (e.statusCode ?? "");
              failures++;
              if (
                [401, 403, 429].includes(e.statusCode ?? 0) ||
                (failures >= 4 && successes === 0) ||
                failures >= 12
              )
                abort = true;
              throw err;
            } finally {
              call.ms = Math.round(performance.now() - start);
            }
          };
          let review: Reading;
          try {
            review = await counter.run(ask, () =>
              arm === "plan"
                ? propose(room, input, ask, previous, previousWords)
                : classify(arm, room, input, ask, previous, previousWords),
            );
          } catch (e) {
            if (!calls.some((c) => c.error)) throw e;
            review = { ids: [], source: "error", explanation: "No verified response" };
          }
          const row = { id: pair.id, model: name, arm, rep, turn, calls, review };
          appendFileSync(log, JSON.stringify(row) + "\n");
          previous = review;
        }
      }
    }
    await Promise.all(Array.from({ length: smoke ? 2 : 5 }, worker));
    expect(boards).toEqual(snapshot);
    console.info({ successes, failures, remaining: runs.length });
    expect(abort).toBe(false);
    expect(failures).toBe(0);
  },
  1800000,
);
