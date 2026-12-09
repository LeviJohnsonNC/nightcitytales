import { generateObject } from "ai";
import { afterEach, expect, it, vi } from "vitest";
import { IP_JUDGEMENT_SYSTEM_PROMPT, IpJudgementWireSchema } from "@/features/gm/ipJudgement";
import { evalProvider, modelFor, providerFor } from "../../../evals/runTurn";

const { createOpenAIProvider, textGenerationError, textModelFor } =
  await import("../openai.server");

afterEach(() => vi.unstubAllGlobals());

it("uses one text model by default and respects nonblank per-loop overrides", () => {
  const env = { GM_MODEL: " openai/gpt-4.1 ", LIFE_MODEL: "", OPENING_MODEL: "gpt-4.1-mini" };
  expect(modelFor("gm", {})).toBe("gpt-5.6-sol");
  expect(textModelFor("life", {})).toBe("gpt-5.6-sol");
  expect(textModelFor("opening", {})).toBe("gpt-5.6-sol");
  expect(textModelFor("gm", env)).toBe("gpt-4.1");
  expect(modelFor("life", env)).toBe("gpt-4.1");
  expect(textModelFor("opening", env)).toBe("gpt-4.1-mini");
  expect(modelFor("life", { ...env, LIFE_MODEL: "gpt-4.1-mini" })).toBe("gpt-4.1-mini");
});

it("sends the same authenticated JSON request to direct OpenAI in play and evals", async () => {
  const apiKey = "test-project-key";
  const env = { OPENAI_API_KEY: apiKey, OPENROUTER_API_KEY: "other-test-key" };
  const requested = textModelFor("gm", {});
  const provider = evalProvider(env);
  expect(provider.name).toBe("openai");
  const transport = vi.fn(async (url: string, init: RequestInit) => {
    expect(String(url)).toBe("https://api.openai.com/v1/chat/completions");
    expect(new Headers(init.headers).get("authorization")).toBe(`Bearer ${apiKey}`);
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({
      model: requested,
      reasoning_effort: "low",
      max_completion_tokens: 400,
      response_format: { type: "json_object" },
    });
    expect(body).not.toHaveProperty("max_tokens");
    expect(body.messages[0].content).toContain("JSON");
    return Response.json({
      model: "served-model",
      choices: [
        {
          index: 0,
          finish_reason: "stop",
          message: { role: "assistant", content: '{"groupIp":20}' },
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });
  });
  vi.stubGlobal("fetch", transport);

  for (const client of [createOpenAIProvider(apiKey), await providerFor(provider)]) {
    const { object, response } = await generateObject({
      model: client(requested),
      system: IP_JUDGEMENT_SYSTEM_PROMPT,
      schema: IpJudgementWireSchema,
      prompt: "Judge the completed session.",
      maxOutputTokens: 400,
      maxRetries: 0,
    });
    expect(object.groupIp).toBe(20);
    expect(response.modelId).toBe("served-model");
  }
  expect(transport).toHaveBeenCalledTimes(2);
});

it("distinguishes an exhausted account from a transient rate limit after SDK retries", () => {
  const quota = { statusCode: 429, data: { error: { code: "insufficient_quota" } } };
  expect(textGenerationError({ lastError: quota }, "test").message).toMatch(/credits/);
  expect(textGenerationError({ statusCode: 429 }, "test").message).toMatch(/busy/);
});
