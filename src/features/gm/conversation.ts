import { z } from "zod";
import { conversationRules } from "@/engine/conversation";

const condition = z
  .object({
    rule: z.enum(conversationRules),
    quote: z.string().refine((s) => s.trim().length >= 2 && s.length <= 220),
  })
  .strict();
export const activeConditions = z.array(condition).max(conversationRules.length);
export const conditionEdits = z
  .array(
    condition.extend({
      operation: z.enum(["add", "lift"]),
    }),
  )
  .refine((edits) => edits.length <= conversationRules.length);

export const conditionInstructions = `
conditions contains only explicit CHANGES to constraints, each supported by a short exact continuous quote of the CURRENT input. Return [] if unchanged. One edit per rule. Add a restriction, lift it ONLY when the player explicitly releases that specific condition. Never infer releases from changing tactics, subjects, or naming a person. Unmentioned conditions stay active. Include the words granting permission in a lift.
noReply means no answer is needed. It does not forbid a spoken cue. answer means an actual answer is required, not just a reaction. noContact means no interaction whatsoever. Watching silently is compatible with it. private means nobody else can hear the exchange. noSpend means no money may be spent. payment means a stated payment or specific price is required. Don't infer payment from mentioning a discount. guarantee means an explicit guarantee is required, not a wish to succeed. wholeGroup means every member is essential. Do not add constraints based on guesses, available options or ordinary roleplay.`;
