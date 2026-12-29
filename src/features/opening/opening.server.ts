/**
 * The cold open — a server function, so the AI key never reaches the browser.
 * Mirrors lifeTurn.server.ts exactly, including how OpenAI failures are turned
 * into something a player can act on.
 *
 * There is no canned opening behind this. A failure is reported and the player
 * retries, which is the call recorded in the plan: the room and its replies
 * are the experience, and a lesser version of them is worse than a retry.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MAX_TURN_PROMPT_CHARS, meterTurn } from "@/lib/aiMeter";
import { OPENING_SYSTEM_PROMPT, OPENING_PROMPT_VERSION } from "./openingPrompt";
import { OpeningWireSchema, normalizeOpening, type OpeningScene } from "./openingResponse";

const OpeningInput = z.object({
  /** The rendered fact slice (see renderOpeningPrompt). */
  userPrompt: z.string().min(1).max(MAX_TURN_PROMPT_CHARS),
});

export const openingFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => OpeningInput.parse(input))
  .handler(async ({ data, context }): Promise<OpeningScene> => {
    const key = process.env["OPENAI_API_KEY"];
    if (!key) throw new Error("AI is not configured for this app.");
    await meterTurn("opening", context.userId);

    const { generateObject } = await import("ai");
    const { createOpenAIProvider, textModelFor, textGenerationError } =
      await import("@/lib/openai.server");

    const model = textModelFor("opening");
    // Use the same strict schema transport as Life's GM. A JSON object
    // alone does not guarantee a reply is waiting behind every action.
    const openai = createOpenAIProvider(key, "review");
    try {
      const { object, response } = await generateObject({
        model: openai(model),
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(30_000),
        schema: OpeningWireSchema,
        system: OPENING_SYSTEM_PROMPT,
        prompt: data.userPrompt,
      });
      return {
        ...normalizeOpening(object),
        provenance: {
          narrator: "life",
          promptVersion: OPENING_PROMPT_VERSION,
          model,
          servedModel: response.modelId ?? null,
        },
      };
    } catch (error) {
      throw textGenerationError(error, model);
    }
  });
