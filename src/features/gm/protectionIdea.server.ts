import { SceneInput, sceneRequest, proposalRequest } from "./sceneIdea";
import type { SceneReading } from "@/engine/scenePlan";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ReviewFailure } from "./reviewIssue";
import type { ProtectionSuggestion } from "@/engine/protectionIntent";
import { ProtectionInput, protectionRequest } from "./protectionIdea";

export const protectionIdeaFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ProtectionInput.parse(input))
  .handler(async ({ data, context }): Promise<ProtectionSuggestion | ReviewFailure> => {
    const { withReviewModel } = await import("./reviewRequest.server");
    return withReviewModel(
      context.userId,
      process.env["OPENAI_API_KEY"],
      async (model, abortSignal) => {
        const { generateObject } = await import("ai");
        const { object } = await generateObject({ model, ...protectionRequest(data), abortSignal });
        return object;
      },
    );
  });

export const sceneIdeaFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SceneInput.parse(input))
  .handler(
    async ({
      data,
      context,
    }): Promise<SceneReading | import("@/engine/proposal").ProposalReading | ReviewFailure> => {
      const { withReviewModel } = await import("./reviewRequest.server");
      return withReviewModel(
        context.userId,
        process.env["OPENAI_API_KEY"],
        async (model, abortSignal) => {
          const { generateObject } = await import("ai");
          if (data.context)
            return (await generateObject({ model, ...proposalRequest(data), abortSignal })).object;
          const { object } = await generateObject({ model, ...sceneRequest(data), abortSignal });
          return object;
        },
      );
    },
  );
