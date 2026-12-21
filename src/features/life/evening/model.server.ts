import { generateObject } from "ai";
import { createOpenAIProvider, textGenerationError, textModelFor } from "@/lib/openai.server";
import { meterTurn, MAX_TURN_PROMPT_CHARS } from "@/lib/aiMeter";
import { turnProvenanceData } from "@/engine/ledger";
import {
  basicPlanSchema,
  candidatePlanSchema,
  candidateAnswerSchema,
  candidateSpeaker,
  readerInstructions,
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
  enhanced = false,
): EveningGM {
  if (!key) throw Error("The GM is unavailable.");
  const model = textModelFor("life");
  const schema = enhanced ? candidatePlanSchema : basicPlanSchema;
  const reply = enhanced ? candidateAnswerSchema : answerSchema;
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
          ? await generateObject({
              ...options,
              schema,
              system: enhanced ? READER : readerInstructions(false),
            })
          : stage === "describe"
            ? await generateObject({ ...options, schema: experienceSchema, system: EXPERIENCE })
            : await generateObject({
                ...options,
                schema: reply,
                system: enhanced ? candidateSpeaker : SPEAKER,
              });
      servedModel = out.response.modelId;
      report?.(stage, Date.now() - started, out.usage.totalTokens ?? 0);
      return out.object;
    } catch (e) {
      throw textGenerationError(e, model);
    }
  }
  return {
    enhanced,
    async read(p) {
      return schema.parse(await call("read", p));
    },
    ...(enhanced && {
      describe: async (p: unknown) => experienceSchema.parse(await call("describe", p)),
    }),
    async voice(p) {
      const answer = await call("voice", p);
      if (!enhanced) return voiceDecision(answerSchema.parse(answer));
      const parsed = candidateAnswerSchema.parse(answer);
      return { ...voiceDecision(parsed), performance: parsed.performance, move: parsed.move };
    },
    provenance: () =>
      turnProvenanceData({
        narrator: "life",
        promptVersion: enhanced ? EVENING_PROMPT_VERSION : "evening-3.1.1",
        model,
        servedModel,
      }),
  };
}
export const liveEveningGM = (userId: string, key: string | undefined, enhanced: boolean) =>
  eveningModel(key, () => meterTurn("life", userId), undefined, enhanced);
