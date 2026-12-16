import { appendFileSync, writeFileSync } from "node:fs";
import { generateObject } from "ai";
import { expect, it, vi } from "vitest";
import { DispatchInput, dispatchRequest, reviewInterpretation } from "@/features/gm/dispatchIdea";
import { SceneInput, proposalRequest, sceneRequest } from "@/features/gm/sceneIdea";
import { textModelFor, createOpenAIProvider } from "@/lib/openai.server";
import { paced } from "../../pacing";
import { type Ask } from "../compare";
import { boards, menus, roomOf } from "../menu";
import { counter, type Review, read } from "../phaseC/readers";
import { reconsider } from "../offline/review";
import { decline } from "../phaseC/preview";
import { schedule } from "./suite";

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
const log = process.env["GM_VALIDATION_LOG"] ?? "";
type Call = {
  schema: string;
  ms: number;
  input?: number | undefined;
  output?: number | undefined;
  cached?: number | undefined;
  error?: string;
  response?: unknown;
};
it.skipIf(!log)(
  "runs the corrected holdout with no retries",
  async () => {
    const key = process.env["OPENAI_API_KEY"];
    if (!key) throw Error("Missing server configuration");
    const modelName = textModelFor("gm");
    const model = createOpenAIProvider(key, "review")(modelName);
    const smoke = process.env["GM_VALIDATION_SMOKE"] === "1";
    const snapshot = structuredClone({ boards, menus });
    const pending = schedule(smoke);
    const expected = pending.length * 2;
    let errors = 0,
      readings = 0,
      total = 0,
      abort = false;
    writeFileSync(log, "", { flag: "wx", mode: 0o600 });
    async function worker() {
      while (!abort) {
        const job = pending.shift();
        if (!job) return;
        const { id, rep, path, words } = job;
        let prior: Review | undefined;
        for (const turn of [0, 1] as const) {
          if (abort) return;
          const calls: Call[] = [];
          const ask: Ask = async (req) => {
            await paced();
            if (abort) throw Error("Aborted");
            const start = performance.now();
            const c: Call = { schema: req.schemaName, ms: 0 };
            total++;
            calls.push(c);
            try {
              const res = await generateObject({
                ...req,
                model,
                maxOutputTokens: 1500,
                maxRetries: 0,
                abortSignal: AbortSignal.timeout(45000),
              });
              c.input = res.usage.inputTokens;
              c.cached = res.usage.inputTokenDetails?.cacheReadTokens;
              c.output = res.usage.outputTokens;
              c.response = res.object;
              return res.object;
            } catch (error) {
              const e = error as { name?: string; statusCode?: number };
              c.error = (e.name ?? "unknown") + " " + (e.statusCode ?? "");
              errors++;
              if (
                [400, 401, 402, 403, 429].includes(e.statusCode ?? 0) ||
                errors >= 12 ||
                (errors === 4 && total === 4)
              )
                abort = true;
              throw error;
            } finally {
              c.ms = Math.round(performance.now() - start);
            }
          };
          let review: Review;
          try {
            review = await read(
              path,
              roomOf(id),
              words[turn],
              ask,
              prior,
              turn ? words[0] : undefined,
            );
          } catch (e) {
            if (!calls.some((c) => c.error)) throw e;
            review = { candidates: [], from: "error", preview: decline("No verified reading.") };
          }
          if (calls.some((c) => c.error))
            review = { candidates: [], from: "error", preview: decline("No verified reading.") };
          const raw = review;
          const revision =
            raw.requested && raw.from !== "error"
              ? reconsider(roomOf(id), raw.requested, raw.preview.id, {
                  words: words[turn],
                  ...(turn ? { earlier: words[0] } : {}),
                  ...(prior?.requested ? { previous: prior.requested } : {}),
                })
              : undefined;
          if (revision) review = { ...raw, requested: revision.request, preview: revision.preview };
          if (smoke) expect(review.requested).toBeDefined();
          appendFileSync(
            log,
            JSON.stringify({
              id,
              path,
              rep,
              turn,
              model: modelName,
              calls,
              raw,
              changes: revision?.changes,
              review,
            }) + "\n",
          );
          prior = review;
          readings++;
        }
      }
    }
    await Promise.all(Array.from({ length: smoke ? 2 : 6 }, worker));
    console.info({ total, readings, errors, remaining: pending.length });
    expect({ boards, menus }).toEqual(snapshot);
    expect(readings).toEqual(expected);
    expect(errors).toBe(0);
    expect(total).toBe(expected);
  },
  1800000,
);
