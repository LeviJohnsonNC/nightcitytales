/**
 * Server-side prose generation for the chargen steps that use the model.
 *
 * The model call and the API key stay on the server. So does the SYSTEM prompt:
 * the browser names a job from the closed list in background.jobs.ts and
 * sends only the facts, because an endpoint that accepts a caller-supplied
 * system prompt is not a background generator, it is whatever the caller wants
 * it to be. See background.prompts.ts.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { BACKGROUND_JOBS } from "./background.jobs";

/**
 * The facts payload is JSON the wizard assembled, so it has a real ceiling. The
 * cap is generous enough for a fully answered Lifepath and small enough that
 * this cannot be used to push an essay to the model.
 */
const MAX_USER_CHARS = 20_000;

/**
 * Backgrounds, one-liners and handle suggestions are asked for a few times in
 * a sitting, and the handle button invites repeated clicks, so the endpoint is
 * metered like the portrait route. See rate-limit.server.ts for what an
 * in-memory limit does and does not promise.
 */
const PROSE_LIMIT = { limit: 30, windowMs: 5 * 60_000 };

const PromptInput = z.object({
  job: z.enum(BACKGROUND_JOBS),
  user: z.string().min(1).max(MAX_USER_CHARS),
});

export const generateBackgroundFn = createServerFn({ method: "POST" })
  // Spends AI credits — see gmTurn.server.ts.
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PromptInput.parse(input))
  .handler(async ({ data, context }): Promise<{ text: string }> => {
    const key = process.env["OPENAI_API_KEY"];
    if (!key) throw new Error("AI is not configured for this app.");

    const { takeToken } = await import("./rate-limit.server");
    if (!takeToken(`prose:${context.userId}`, PROSE_LIMIT).allowed) {
      throw new Error("That is a lot of writing in a short time. Try again in a few minutes.");
    }

    const { streamText } = await import("ai");
    const { createOpenAIProvider, textGenerationError, textModelFor } =
      await import("./openai.server");
    const { systemPromptFor } = await import("./background.prompts");

    const model = textModelFor("gm");
    const openai = createOpenAIProvider(key);
    try {
      const result = streamText({
        model: openai(model),
        system: systemPromptFor(data.job),
        prompt: data.user,
      });

      // Streaming keeps bytes flowing; we only need the finished prose.
      const text = (await result.text).trim();
      if (!text) throw new Error("The model returned an empty background.");
      return { text };
    } catch (error) {
      throw textGenerationError(error, model);
    }
  });
