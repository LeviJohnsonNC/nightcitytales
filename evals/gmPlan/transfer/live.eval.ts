import { appendFileSync, writeFileSync } from "node:fs";
import { generateObject } from "ai";
import { expect, it } from "vitest";
import { type ZodTypeAny } from "zod";
import { createOpenAIProvider, textModelFor } from "@/lib/openai.server";
import { paced } from "../../pacing";
import { boards, menus } from "../menu";
import { visit } from "../structured/social";
import { apply, arms, prompt, schemas, type Reading, type Setting } from "./reader";

const dest = process.env["GM_TRANSFER_LOG"];
type Script = { id: string; scene: Setting; words: readonly [string, string] };
const smoke: Script = {
  id: "check",
  scene: "life",
  words: ["How much is outstanding on my hold?", "And the deposit?"],
};

it.skipIf(!dest)(
  "runs the authorized matched reader comparison once",
  async () => {
    const key = process.env["OPENAI_API_KEY"];
    if (!key || !dest) throw Error("Missing configuration");
    const name = textModelFor("gm"),
      model = createOpenAIProvider(key, "review")(name);
    const snapshot = structuredClone({ boards, menus, visit });
    const trial = process.env["GM_TRANSFER_CHECK"] === "1";
    const cases: Script[] = trial ? [smoke] : (await import("./cases")).cases;
    expect(cases.length).toBe(trial ? 1 : 60);
    const pending = cases.flatMap(({ id, scene, words }, i) =>
      (i % 2 ? [...arms].reverse() : arms).map((arm) => ({ id, scene, words, arm })),
    );
    writeFileSync(dest, "", { flag: "wx", mode: 0o600 });
    let issued = 0,
      errors = 0,
      invalid = 0,
      abort = false;
    async function worker() {
      while (!abort) {
        const job = pending.shift();
        if (!job) return;
        const { id, scene, words, arm } = job;
        let prior: Reading | undefined;
        for (const turn of [0, 1] as const) {
          if (abort) return;
          const req = prompt(arm, scene, words[turn], prior, turn ? words[0] : undefined);
          await paced();
          if (abort) return;
          const seq = ++issued,
            started = performance.now();
          let raw: unknown = null,
            usage: unknown = null,
            error: string | null = null;
          try {
            const res = await generateObject({
              model,
              ...req,
              schema: schemas[arm] as ZodTypeAny,
              maxRetries: 0,
              maxOutputTokens: 1500,
              abortSignal: AbortSignal.timeout(45000),
            });
            raw = res.object;
            usage = {
              input: res.usage.inputTokens,
              output: res.usage.outputTokens,
              cached: res.usage.inputTokenDetails?.cacheReadTokens,
            };
          } catch (e) {
            const ex = e as { name?: string; statusCode?: number };
            error = (ex.name ?? "unknown") + " " + (ex.statusCode ?? "");
            if (
              ++errors >= 12 ||
              [400, 401, 402, 403, 429].includes(ex.statusCode ?? 0) ||
              (errors === 4 && seq === 4)
            )
              abort = true;
          }
          const ms = Math.round(performance.now() - started);
          const reading = apply(arm, scene, raw, prior);
          if (reading.reason === "invalid") invalid++;
          appendFileSync(
            dest!,
            JSON.stringify({
              id,
              scene,
              arm,
              turn,
              seq,
              model: name,
              ms,
              usage,
              raw,
              error,
              reading,
            }) + "\n",
          );
          prior = reading;
        }
      }
    }
    await Promise.all(Array.from({ length: trial ? 2 : 6 }, worker));
    console.info({ name, issued, errors, invalid });
    expect({ boards, menus, visit }).toEqual(snapshot);
    expect(issued).toBe(cases.length * 4);
    expect(errors).toBe(0);
    if (trial) expect(invalid).toBe(0);
  },
  1800000,
);
