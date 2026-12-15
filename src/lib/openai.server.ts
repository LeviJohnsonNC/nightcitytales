import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

export const OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_TEXT_MODEL = "gpt-5.6-sol";

export function textModelFor(
  narrator: "gm" | "life" | "opening",
  env: Record<string, string | undefined> = process.env,
): string {
  const override = { gm: env["GM_MODEL"], life: env["LIFE_MODEL"], opening: env["OPENING_MODEL"] }[
    narrator
  ];
  return (override?.trim() || env["GM_MODEL"]?.trim() || DEFAULT_TEXT_MODEL).replace(
    /^openai\//,
    "",
  );
}

export function createOpenAIProvider(apiKey: string, mode: "turn" | "review" = "turn") {
  return createOpenAICompatible({
    name: "openai",
    baseURL: OPENAI_BASE_URL,
    apiKey,
    // The turn prompts describe the wire shape. The app validates and normalizes the JSON.
    supportsStructuredOutputs: mode === "review",
    transformRequestBody: ({ max_tokens, ...body }) => ({
      ...body,
      max_completion_tokens: max_tokens,
      reasoning_effort:
        body["reasoning_effort"] ?? (body["model"] === DEFAULT_TEXT_MODEL ? "low" : undefined),
    }),
  });
}

export function outOfOpenAICredit(code: unknown): boolean {
  return code === "insufficient_quota" || code === "billing_hard_limit_reached";
}

/** Upstream messages can include account details. Only known failure categories reach players. */
export function textGenerationError(error: unknown, model: string): Error {
  const failure = ((error as { lastError?: unknown } | null)?.lastError ?? error) as {
    statusCode?: number;
    data?: { error?: { code?: string } };
  } | null;
  const status = failure?.statusCode;
  if (outOfOpenAICredit(failure?.data?.error?.code))
    return new Error("This app is out of OpenAI credits.");
  if (status === 404) return new Error(`The configured OpenAI model "${model}" is unavailable.`);
  if (status === 401 || status === 403)
    return new Error("OpenAI access is not configured for this app.");
  if (status === 429) return new Error("The GM is busy. Try again in a moment.");
  if (status === 400) return new Error("OpenAI could not accept this request.");
  return new Error("The GM could not finish the response. Try again.");
}
