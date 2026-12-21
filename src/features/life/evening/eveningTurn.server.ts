import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { EveningView } from "./types";

const input = z
  .object({
    preview: z.boolean().optional(),
    campaignId: z.string().uuid(),
    requestId: z.string().uuid(),
    attempt: z.number().int().min(0).max(2147483646).optional(),
    command: z.enum(["load", "recover", "say", "confirm", "nod", "decline"]),
    version: z.string().max(200).optional(),
    draft: z.string().max(24000).optional(),
    text: z.string().trim().min(1).max(800).optional(),
  })
  .strict();

export const eveningTurnFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => input.parse(data))
  .handler(async ({ data, context }): Promise<EveningView> => {
    if (import.meta.env["VITE_LIFE_EVENINGS"] !== "1") throw Error("Evenings are switched off.");
    const { playEvening, previewAccess } = await import("./play.server");
    const { canPreview, enhanced } = previewAccess(context.userId, data.command, data.preview);
    const turn = await playEvening(context.userId, data, process.env["OPENAI_API_KEY"], enhanced);
    return { ...turn, canPreview, reader: enhanced ? "expressive" : "ordinary" };
  });
