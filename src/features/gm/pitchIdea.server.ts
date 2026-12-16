import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { PitchReading } from "@/engine/pitchReview";
import type { ReviewFailure } from "./reviewIssue";
import { pitchInput, pitchRequest } from "./pitchIdea";

export const pitchIdeaFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => pitchInput.parse(input))
  .handler(async ({ data, context }): Promise<PitchReading | ReviewFailure> => {
    const { withReviewModel } = await import("./reviewRequest.server");
    return withReviewModel(
      context.userId,
      process.env["OPENAI_API_KEY"],
      async (model, abortSignal) => {
        const { generateObject } = await import("ai");
        return (await generateObject({ model, ...pitchRequest(data), abortSignal })).object;
      },
    );
  });
