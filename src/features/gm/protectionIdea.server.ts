import { SceneInput, sceneRequest } from "./sceneIdea";
import type { SceneReading } from "@/engine/scenePlan";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { meterTurn } from "@/lib/aiMeter";
import type { ProtectionSuggestion } from "@/engine/protectionIntent";
import { ProtectionInput, protectionRequest } from "./protectionIdea";

export const protectionIdeaFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ProtectionInput.parse(input))
  .handler(async ({ data, context }): Promise<ProtectionSuggestion> => {
    const key = process.env["OPENAI_API_KEY"];
    if (!key) throw new Error("AI is not configured for this app.");
    await meterTurn("gm", context.userId);
    const { generateObject } = await import("ai");
    const { createOpenAIProvider, textModelFor, textGenerationError } =
      await import("@/lib/openai.server");
    const model = textModelFor("gm");
    try {
      const { object } = await generateObject({
        model: createOpenAIProvider(key)(model),
        ...protectionRequest(data),
        abortSignal: AbortSignal.timeout(10000),
      });
      return object;
    } catch (error) {
      throw textGenerationError(error, model);
    }
  });

export const sceneIdeaFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SceneInput.parse(input))
  .handler(async ({ data, context }): Promise<SceneReading> => {
    const key = process.env["OPENAI_API_KEY"];
    if (!key) throw new Error("AI is not configured for this app.");
    await meterTurn("gm", context.userId);
    const { generateObject } = await import("ai");
    const { createOpenAIProvider, textModelFor, textGenerationError } =
      await import("@/lib/openai.server");
    const model = textModelFor("gm");
    try {
      const { object } = await generateObject({
        model: createOpenAIProvider(key)(model),
        ...sceneRequest(data),
        abortSignal: AbortSignal.timeout(10000),
      });
      return object;
    } catch (error) {
      throw textGenerationError(error, model);
    }
  });
