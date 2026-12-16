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
noReply means no answer is needed. It does not forbid a spoken cue. answer means an actual answer is required, not just a reaction. noContact means no interaction whatsoever. Watching silently is compatible with it. private means nobody else can hear the exchange. noSpend means no money may be spent. incentive = money or a fee OFFERED in hopes of cooperation, even with a named amount. payment = binding price at the counter or an explicit requirement that money MUST change hands. For a tactical payment condition, quote the words making payment mandatory. A sum alone is evidence of an incentive. Never infer that the amount is a mandatory condition. Use one of these two rules per amount. Don't infer payment from mentioning a discount. guarantee means the player requires assured success before trying. A promise the player makes as their side of an exchange is never a guarantee requirement. stayHere means the player must not reposition, never a request for someone else to stay put or a promise to keep distance. wholeGroup means every member is essential. Do not add constraints based on guesses, available options or ordinary roleplay.`;
