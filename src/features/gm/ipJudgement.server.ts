/**
 * The end-of-session I.P. judgement, run server-side so the AI key stays there.
 * Thin wrapper: the schema, prompts and normalization live in ipJudgement.ts.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MAX_TURN_PROMPT_CHARS, meterTurn } from "@/lib/aiMeter";
import {
  IP_JUDGEMENT_SYSTEM_PROMPT,
  IpJudgementWireSchema,
  normalizeIpJudgement,
  type IpJudgement,
} from "./ipJudgement";

const IpJudgementInput = z.object({ userPrompt: z.string().min(1).max(MAX_TURN_PROMPT_CHARS) });

export const ipJudgementFn = createServerFn({ method: "POST" })
  // Spends AI credits — see gmTurn.server.ts.
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => IpJudgementInput.parse(input))
  .handler(async ({ data, context }): Promise<IpJudgement> => {
    const key = process.env["OPENAI_API_KEY"];
    if (!key) throw new Error("AI is not configured for this app.");
    await meterTurn("ip", context.userId);
    const { generateObject } = await import("ai");
    const { createOpenAIProvider, textGenerationError, textModelFor } =
      await import("@/lib/openai.server");
    const model = textModelFor("gm");
    const openai = createOpenAIProvider(key);
    try {
      const { object } = await generateObject({
        model: openai(model),
        schema: IpJudgementWireSchema,
        system: IP_JUDGEMENT_SYSTEM_PROMPT,
        prompt: data.userPrompt,
      });
      return normalizeIpJudgement(object);
    } catch (error) {
      throw textGenerationError(error, model);
    }
  });
