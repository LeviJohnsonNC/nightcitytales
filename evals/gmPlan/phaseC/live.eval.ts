import { appendFileSync, writeFileSync } from "node:fs";
import { generateObject } from "ai";
import { expect, it, vi } from "vitest";
import { DispatchInput, dispatchRequest, reviewInterpretation } from "@/features/gm/dispatchIdea";
import { SceneInput, proposalRequest, sceneRequest } from "@/features/gm/sceneIdea";
import { textModelFor, createOpenAIProvider } from "@/lib/openai.server";
import { paced } from "../../pacing";
import { type Ask } from "../compare";
import { boards, menus, roomOf } from "../menu";
import { counter, type Review, read, complete } from "./readers";
import { empty, revise, type Request } from "./request";
import { decline, verify } from "./preview";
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
const page: Request = {
  ...empty,
  goal: "lure",
  method: "page",
  place: "staff",
  target: "both",
  flags: ["public"],
};
const tire: Request = {
  ...empty,
  goal: "delay",
  method: "object",
  target: "both",
  beneficiary: "shift_kit",
  place: "bay",
};
it("requires the right actor, destination, audience and channel", () => {
  expect(verify("office", page, "page.staff").id).toBe("page.staff");
  for (const req of [
    { ...page, actor: "dispatcher" },
    { ...page, place: "reception" },
    { ...page, target: "ganger_2" },
    { ...page, flags: ["private"] },
    { ...page, flags: ["stationary"] },
  ] as Request[]) {
    expect(verify("office", req, "page.staff").id).toBeNull();
  }
  expect(verify("office", page, "page.fabricated").id).toBeNull();
  expect(verify("garage", page, "page.staff").id).toBeNull();
});
it("only makes an explicit smaller offer and rejects a required sound source", () => {
  const a = verify("garage", tire, "stall.raider_one");
  expect(a.kind).toBe("offer");
  expect(a.omitted).toEqual(["beneficiary", "target", "method", "place"]);
  expect(a.access).toBe("later");
  expect(a.route).toBeTruthy();
  const update = revise(
    {
      goal: null,
      actor: null,
      method: null,
      place: null,
      beneficiary: null,
      target: "raider_one",
      add: ["mustUse"],
      remove: [],
    },
    tire,
  );
  expect(update.beneficiary).toBe("shift_kit");
  expect(verify("garage", update, "stall.raider_one").id).toBeNull();
});
it("does not use a cue instead of silence or select a blocked group", () => {
  const w: Request = { ...empty, goal: "read", method: "silent", target: "both" };
  expect(verify("office", w, "probe.ganger_2").id).toBeNull();
  expect(verify("office", w, "observe.both").id).toBeNull();
  const native = { ids: ["observe.both"], source: "model", explanation: "" };
  expect(complete("office", native, w).preview.id).toBe("observe.ganger_2");
  expect(complete("office", native, { ...w, flags: ["everyone"] }).preview.id).toBeNull();
  expect(complete("office", { ...native, ids: ["talk.both"] }, w).preview.id).toBeNull();
});
it("keeps limited agreements distinct from extraction, longer commitments and paid effects", () => {
  const req: Request = {
    ...empty,
    goal: "pause",
    target: "raider_two",
    method: "deal",
    flags: ["payment"],
  };
  expect(verify("garage", req, "pause.raider_two").omitted).toEqual(["payment"]);
  for (const flags of [
    ["payment", "fixedTerms"],
    ["passage"],
    ["noObstruction"],
    ["reciprocal"],
  ] as Request["flags"][]) {
    expect(verify("garage", { ...req, flags }, "pause.raider_two").id).toBeNull();
  }
  expect(
    verify(
      "office",
      { ...empty, goal: "release", target: "both", beneficiary: "dispatcher" },
      "talk.both",
    ).id,
  ).toBeNull();
});
it("limits a receipt inquiry to the requested ledger fact", () => {
  const req: Request = { ...empty, goal: "expiry", method: "ledger", flags: ["noChange"] };
  expect(verify("life", req, "expiry").text).toContain("11");
  expect(verify("life", req, "balance").id).toBeNull();
  expect(verify("life", { ...req, goal: "extend" }, "expiry").id).toBeNull();
});
const log = process.env["GM_C_LOG"] ?? "";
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
  "runs the isolated comparison with no retries",
  async () => {
    const key = process.env["OPENAI_API_KEY"];
    if (!key) throw Error("Missing server configuration");
    const modelName = textModelFor("gm");
    const model = createOpenAIProvider(key, "review")(modelName);
    const smoke = process.env["GM_C_SMOKE"] === "1";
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
          if (smoke) expect(review.requested).toBeDefined();
          appendFileSync(
            log,
            JSON.stringify({ id, path, rep, turn, model: modelName, calls, review }) + "\n",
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
  },
  1800000,
);
