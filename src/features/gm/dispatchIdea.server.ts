import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ReviewFailure } from "./reviewIssue";
import type { DispatchIdea } from "@/engine/dispatchIntent";
import { DispatchInput, dispatchRequest, reviewInterpretation } from "./dispatchIdea";

export const dispatchIdeaFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DispatchInput.parse(input))
  .handler(async ({ data, context }): Promise<DispatchIdea | ReviewFailure> => {
    const { withReviewModel } = await import("./reviewRequest.server");
    return withReviewModel(
      context.userId,
      process.env["OPENAI_API_KEY"],
      async (model, abortSignal) => {
        const { generateObject } = await import("ai");
        const { object } = await generateObject({ model, ...dispatchRequest(data), abortSignal });
        return reviewInterpretation(data, object);
      },
    );
  });
