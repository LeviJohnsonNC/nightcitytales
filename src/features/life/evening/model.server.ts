import { generateObject } from "ai";
import type { z } from "zod";
import { createOpenAIProvider, textGenerationError, textModelFor } from "@/lib/openai.server";
import { meterTurn, MAX_TURN_PROMPT_CHARS } from "@/lib/aiMeter";
import { turnProvenanceData } from "@/engine/ledger";
import { planSchema, READER, EVENING_PROMPT_VERSION } from "./reader";
import { sceneSchema, SCENE } from "./scene";
import type { EveningGM } from "./session";

type Stage = "read" | "write";
/** A turn waits on the reader and then on the scene. Past this, no second try. */
const PATIENCE_MS = 45_000;

export function eveningModel(
  key: string | undefined,
  before: (stage: Stage) => Promise<void>,
  report?: (stage: Stage, ms: number, tokens: number) => void,
): EveningGM {
  if (!key) throw Error("The GM is unavailable.");
  const model = textModelFor("life");
  const provider = createOpenAIProvider(key, "review");
  const began = Date.now();
  let servedModel: string | null = null;
  async function call<T>(stage: Stage, packet: unknown, schema: z.ZodType<T>) {
    const prompt = JSON.stringify(packet);
    if (prompt.length > MAX_TURN_PROMPT_CHARS) throw Error("This conversation is too long.");
    await before(stage);
    const started = Date.now();
    try {
      const out = await generateObject({
        model: provider(model),
        schema,
        system: stage === "read" ? READER : SCENE,
        prompt,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(30_000),
      });
      servedModel = out.response.modelId;
      report?.(stage, Date.now() - started, out.usage.totalTokens ?? 0);
      return schema.parse(out.object);
    } catch (e) {
      throw textGenerationError(e, model);
    }
  }
  return {
    async read(packet) {
      try {
        return await call("read", packet, planSchema);
      } catch (e) {
        if (Date.now() - began > PATIENCE_MS / 2) throw e;
        return call("read", packet, planSchema);
      }
    },
    async write(packet) {
      // The turn is settled by now. Better a plain account of it than a long wait.
      if (packet.fix && Date.now() - began > PATIENCE_MS) throw Error("Out of time.");
      return call("write", packet, sceneSchema);
    },
    provenance: () =>
      turnProvenanceData({
        narrator: "life",
        promptVersion: EVENING_PROMPT_VERSION,
        model,
        servedModel,
      }),
  };
}
export const liveEveningGM = (userId: string, key: string | undefined) =>
  eveningModel(key, () => meterTurn("life", userId));
