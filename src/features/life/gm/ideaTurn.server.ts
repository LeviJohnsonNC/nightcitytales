import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ideaAskSchema, type IdeaRead } from "./ideaSchema";

/** Something the player typed to get out of a fight, read into a thing the engine can settle. */
export const readIdeaFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => ideaAskSchema.parse(data))
  .handler(async ({ data, context }): Promise<IdeaRead> => {
    const { liveIdea } = await import("./idea.server");
    return liveIdea(context.userId, data, process.env["OPENAI_API_KEY"]);
  });
