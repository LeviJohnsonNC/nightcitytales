import { meterTurn } from "@/lib/aiMeter";
import { createOpenAIProvider, textModelFor, outOfOpenAICredit } from "@/lib/openai.server";
import type { ReviewIssue, ReviewFailure } from "./reviewIssue";
import type { LanguageModel } from "ai";

export function reviewFailure(error: unknown): ReviewIssue {
  const e = (error as { lastError?: unknown } | null)?.lastError ?? error;
  const cause = e as {
    statusCode?: number;
    data?: { error?: { code?: string } };
    name?: string;
    finishReason?: string;
  } | null;
  if (outOfOpenAICredit(cause?.data?.error?.code)) return "credits";
  if (cause?.name === "TimeoutError" || cause?.name === "AbortError") return "timeout";
  if (cause?.finishReason === "length") return "incomplete";
  if (cause?.name === "AI_NoObjectGeneratedError") return "format";
  switch (cause?.statusCode) {
    case 400:
    case 422:
      return "request";
    case 401:
    case 403:
      return "access";
    case 404:
      return "model";
    case 429:
      return "busy";
    default:
      return cause?.statusCode ? "provider" : "unavailable";
  }
}

/** Only combat readers use strict schemas. Narration has its own output contract. */
export async function withReviewModel<T>(
  userId: string,
  generate: (model: LanguageModel, signal: AbortSignal) => Promise<T>,
): Promise<T | ReviewFailure> {
  const key = process.env["OPENAI_API_KEY"];
  if (!key) return { failure: "configuration" };
  try {
    await meterTurn("gm", userId);
  } catch (error) {
    return {
      failure:
        error instanceof Error && error.message.startsWith("That is a lot of turns")
          ? "busy"
          : "unavailable",
    };
  }
  const signal = AbortSignal.timeout(15000);
  try {
    return await generate(createOpenAIProvider(key, "review")(textModelFor("gm")), signal);
  } catch (error) {
    return { failure: signal.aborted ? "timeout" : reviewFailure(error) };
  }
}
