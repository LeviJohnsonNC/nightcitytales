import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { askSchema, type GmAnswer } from "./schema";

/** One turn with the GM. The browser applies what comes back through the engine. */
export const gmLifeTurnFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => askSchema.parse(data))
  .handler(async ({ data, context }): Promise<GmAnswer> => {
    const { liveAnswer } = await import("./answer.server");
    return liveAnswer(context.userId, data, process.env["OPENAI_API_KEY"]);
  });
