import { afterEach, expect, it, vi } from "vitest";
import { generateObject } from "ai";
import { sceneRequest } from "../sceneIdea";
import { dispatchRequest } from "../dispatchIdea";
import { protectionRequest } from "../protectionIdea";

const { createOpenAIProvider } = await import("@/lib/openai.server");
const { reviewFailure, withReviewModel } = await import("../reviewRequest.server");
const scene = {
  listeners: ["Orchid"],
  dispatcherPresent: true,
  custody: "desk" as const,
  tried: [],
};
const input = "Could the greeter see the usher over the rail?";
const cast = { people: ["Usher"], opponents: ["Greeter"], input };
const model = createOpenAIProvider("local-test", "review")("test");
afterEach(() => vi.unstubAllGlobals());

type Schema = {
  type?: string;
  required?: string[];
  properties?: Record<string, Schema>;
  additionalProperties?: boolean;
  anyOf?: Schema[];
  items?: Schema;
};
function assertStrict(schema: Schema) {
  expect(schema).not.toHaveProperty("minLength");
  expect(schema).not.toHaveProperty("maxLength");
  if (schema.type === "object") {
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toEqual(Object.keys(schema.properties!));
    Object.values(schema.properties!).forEach(assertStrict);
  }
  if (schema.items) assertStrict(schema.items);
  schema.anyOf?.forEach(assertStrict);
}
function transport(reply: unknown) {
  const send = vi.fn(async (_url: string, options: RequestInit) => {
    const body = JSON.parse(String(options.body));
    expect(body.response_format).toMatchObject({
      type: "json_schema",
      json_schema: { strict: true },
    });
    const wire = body.response_format.json_schema;
    assertStrict(wire.schema);
    expect(body.messages[0].content).toMatch(/JSON/);
    expect(body.messages[0].content).not.toContain(input);
    expect(JSON.parse(body.messages[1].content).input).toBe(input);
    expect(wire.name).toMatch(/^combat_/);
    return Response.json({
      model: "test",
      choices: [
        {
          index: 0,
          finish_reason: "stop",
          message: { role: "assistant", content: JSON.stringify(reply) },
        },
      ],
    });
  });
  vi.stubGlobal("fetch", send);
  return send;
}
it.each([false, true])(
  "accepts the exact office prompt example, scene present %s",
  async (active) => {
    const req = dispatchRequest({ input, witness: "Usher", ...(active && { scene }) });
    const sample = JSON.parse(req.system.split("\n").find((l) => l.startsWith('{"meaning"'))!);
    const send = transport(sample);
    const { object } = await generateObject({ model, ...req });
    expect(object).toEqual(sample);
    expect("field" in object).toBe(active);
    expect(send).toHaveBeenCalledTimes(1);
  },
);
it("uses strict requests with the real SDK for scene and protection readers", async () => {
  const reading = {
    aim: "observe",
    actor: "player",
    scope: "individual",
    approach: null,
    purpose: "see the usher",
    method: null,
    limit: null,
    perspective: "opponentToPeople",
  };
  transport(reading);
  expect((await generateObject({ model, ...sceneRequest(cast) })).object).toEqual(reading);
  transport({ ...reading, purpose: "x".repeat(221) });
  expect(await generateObject({ model, ...sceneRequest(cast) }).catch(reviewFailure)).toBe(
    "format",
  );
  const protection = {
    edit: "fresh",
    method: "unknown",
    beneficiary: "Usher",
    listener: "Greeter",
  };
  transport(protection);
  expect((await generateObject({ model, ...protectionRequest(cast) })).object).toEqual(protection);
});
it("reports an invalid object separately from provider rejection", async () => {
  transport({ secret: "private text" });
  const fail = await generateObject({ model, ...sceneRequest(cast) }).catch(reviewFailure);
  expect(fail).toBe("format");
  vi.stubGlobal("fetch", async () =>
    Response.json({ error: { message: "secret", type: "invalid_request_error" } }, { status: 400 }),
  );
  expect(await generateObject({ model, ...sceneRequest(cast) }).catch(reviewFailure)).toBe(
    "request",
  );
});
it.each([
  [{ statusCode: 401 }, "access"],
  [{ statusCode: 429 }, "busy"],
  [{ statusCode: 404 }, "model"],
  [{ lastError: { statusCode: 429, data: { error: { code: "insufficient_quota" } } } }, "credits"],
  [{ finishReason: "length" }, "incomplete"],
  [{ name: "TimeoutError" }, "timeout"],
  [new Error("personal text"), "unavailable"],
] as const)("returns only the safe category %#", (error, code) =>
  expect(reviewFailure(error)).toBe(code),
);

it("reports a missing server configuration without making a paid call", async () => {
  const generate = vi.fn();
  expect(await withReviewModel("fixture", undefined, generate)).toEqual({
    failure: "configuration",
  });
  expect(generate).not.toHaveBeenCalled();
});
