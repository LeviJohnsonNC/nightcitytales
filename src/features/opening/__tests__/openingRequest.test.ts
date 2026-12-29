import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { openingFn } from "../opening.server";
import { OPENING_PROMPT_VERSION } from "../openingPrompt";
import { meterTurn } from "@/lib/aiMeter";

// Run the actual handler and SDK in process. Supply only the already-authenticated
// request boundary and replace the network before making any requests.
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    middleware() {
      return this;
    },
    inputValidator() {
      return this;
    },
    handler(run: (args: unknown) => unknown) {
      return ({ data }: { data: unknown }) => run({ data, context: { userId: "player" } });
    },
  }),
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/aiMeter", () => ({ MAX_TURN_PROMPT_CHARS: 60_000, meterTurn: vi.fn() }));

const send = vi.fn<typeof fetch>();
const ask = () => openingFn({ data: { userPrompt: "The whistle in the yard." } });
const reply = {
  title: "The second whistle",
  opening: "The tape winds back.\n\nOut in the yard, somebody whistles.",
  replies: { see_someone: "Still up?", just_living: "A click.", role_action: "The needle jumps." },
};
function response(object: unknown) {
  return Response.json({
    id: "night",
    created: 1,
    model: "served",
    choices: [
      {
        index: 0,
        finish_reason: "stop",
        message: { role: "assistant", content: JSON.stringify(object) },
      },
    ],
  });
}
beforeEach(() => {
  vi.stubGlobal("fetch", send);
  vi.stubEnv("OPENAI_API_KEY", "local-test");
  vi.stubEnv("OPENING_MODEL", "requested");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("asks for exactly the room and the three answers in one strict, metered request", async () => {
  send.mockResolvedValueOnce(response(reply));
  const scene = await ask();
  expect(meterTurn).toHaveBeenCalledExactlyOnceWith("opening", "player");
  expect(send).toHaveBeenCalledTimes(1);
  const request = JSON.parse(String(send.mock.calls[0]![1]?.body));
  expect(request.response_format).toMatchObject({
    type: "json_schema",
    json_schema: {
      strict: true,
      schema: {
        additionalProperties: false,
        required: ["title", "opening", "replies"],
        properties: {
          replies: {
            additionalProperties: false,
            required: ["see_someone", "just_living", "role_action"],
          },
        },
      },
    },
  });
  expect(scene.replies).toEqual(reply.replies);
  expect(scene.paragraphs).toHaveLength(2);
  expect(scene.provenance).toMatchObject({
    model: "requested",
    servedModel: "served",
    promptVersion: OPENING_PROMPT_VERSION,
  });
});

it("never buys a second attempt for an incomplete response or a busy server", async () => {
  send.mockResolvedValueOnce(response({ ...reply, replies: { just_living: "A click." } }));
  await expect(ask()).rejects.toThrow(/could not finish/);
  expect(send).toHaveBeenCalledTimes(1);
  send.mockResolvedValueOnce(Response.json({ error: { message: "private" } }, { status: 429 }));
  await expect(ask()).rejects.toThrow(/busy/);
  expect(send).toHaveBeenCalledTimes(2);
  expect(meterTurn).toHaveBeenCalledTimes(2);
});
