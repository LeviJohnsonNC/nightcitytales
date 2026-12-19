import { generateObject } from "ai";
import { createOpenAIProvider, textGenerationError, textModelFor } from "@/lib/openai.server";
import { meterTurn, MAX_TURN_PROMPT_CHARS } from "@/lib/aiMeter";
import { turnProvenanceData } from "@/engine/ledger";
import {
  planSchema,
  answerSchema,
  experienceSchema,
  EXPERIENCE,
  voiceDecision,
  READER,
  SPEAKER,
  EVENING_PROMPT_VERSION,
} from "./reader";
import type { EveningGM } from "./session";

type Stage = "read" | "voice" | "describe";
export function eveningModel(
  key: string | undefined,
  before: (stage: Stage) => Promise<void>,
  report?: (stage: Stage, ms: number, tokens: number) => void,
): EveningGM {
  if (!key) throw Error("The GM is unavailable.");
  const model = textModelFor("life");
  const provider = createOpenAIProvider(key, "review");
  let servedModel: string | null = null;
  async function call(stage: Stage, packet: unknown) {
    const prompt = JSON.stringify(packet);
    if (prompt.length > MAX_TURN_PROMPT_CHARS) throw Error("This conversation is too long.");
    await before(stage);
    const started = Date.now();
    const options = {
      model: provider(model),
      prompt,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(35000),
    };
    try {
      const out =
        stage === "read"
          ? await generateObject({ ...options, schema: planSchema, system: READER })
          : stage === "describe"
            ? await generateObject({ ...options, schema: experienceSchema, system: EXPERIENCE })
            : await generateObject({ ...options, schema: answerSchema, system: SPEAKER });
      servedModel = out.response.modelId;
      report?.(stage, Date.now() - started, out.usage.totalTokens ?? 0);
      return out.object;
    } catch (e) {
      throw textGenerationError(e, model);
    }
  }
  return {
    async read(p) {
      return planSchema.parse(await call("read", p));
    },
    async describe(p) {
      return experienceSchema.parse(await call("describe", p));
    },
    async voice(p) {
      return voiceDecision(answerSchema.parse(await call("voice", p)));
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
