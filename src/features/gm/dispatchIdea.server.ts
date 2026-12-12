import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { meterTurn } from "@/lib/aiMeter";
import type { DispatchIdea } from "@/engine/dispatchIntent";
import { DispatchInput, dispatchRequest, normalizeDispatchProposal } from "./dispatchIdea";

export const dispatchIdeaFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DispatchInput.parse(input))
  .handler(async ({ data, context }): Promise<DispatchIdea> => {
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
        ...dispatchRequest(data),
        abortSignal: AbortSignal.timeout(10000),
      });
      return normalizeDispatchProposal(data.input, object);
    } catch (error) {
      throw textGenerationError(error, model);
    }
  });
