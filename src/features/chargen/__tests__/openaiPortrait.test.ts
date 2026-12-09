import { afterEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/api/generate-portrait";
import { getAccessToken, uploadPortrait } from "@/lib/backend";
import { generatePortrait } from "../portraitGeneration";
import type { PortraitFacts } from "../portraitPrompt";

vi.mock("@/lib/backend", () => ({
  getAccessToken: vi.fn().mockResolvedValue("player-token"),
  uploadPortrait: vi.fn().mockResolvedValue("stored-portrait"),
}));
vi.mock("@/integrations/supabase/requestAuth.server", () => ({
  UnauthorizedError: class extends Error {},
  requireUserId: async (request: Request) => {
    expect(request.headers.get("Authorization")).toBe("Bearer player-token");
    return "player";
  },
}));

const facts: PortraitFacts = {
  handle: "Static",
  pronouns: "",
  gender: "unspecified",
  age: null,
  role: null,
  roleAbility: null,
  facts: [],
  build: null,
  wardrobe: [],
  chrome: [],
  armor: [],
  weapon: null,
  humanity: null,
  home: null,
  setting: [],
  selfDescription: "",
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("uploads the completed OpenAI image from one paid request with data-only SSE frames", async () => {
  vi.stubEnv("OPENAI_API_KEY", "portrait-test-key");
  const post = (
    Route.options as {
      server: { handlers: { POST(args: { request: Request }): Promise<Response> } };
    }
  ).server.handlers.POST;
  const transport = vi.fn(async (url: string, init: RequestInit) => {
    if (url === "/api/generate-portrait") {
      return post({ request: new Request(`http://localhost${url}`, init) });
    }
    expect(url).toBe("https://api.openai.com/v1/images/generations");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer portrait-test-key");
    expect(JSON.parse(String(init.body))).toMatchObject({
      model: "gpt-image-1-mini",
      n: 1,
      quality: "low",
      stream: true,
      partial_images: 1,
      size: "1024x1536",
    });
    return new Response(
      'data: {"type":"image_generation.partial_image","b64_json":"YQ=="}\n\n' +
        'data: {"type":"image_generation.completed","b64_json":"Yg=="}\n\n',
      { headers: { "Content-Type": "text/event-stream" } },
    );
  });
  vi.stubGlobal("fetch", transport);
  const onFrame = vi.fn();
  expect(await generatePortrait(facts, "player", null, onFrame)).toBe("stored-portrait");
  expect(onFrame.mock.calls).toEqual([
    ["data:image/png;base64,YQ==", false],
    ["data:image/png;base64,Yg==", true],
  ]);
  expect(transport).toHaveBeenCalledTimes(2);
  expect(getAccessToken).toHaveBeenCalledOnce();
  expect(uploadPortrait).toHaveBeenCalledExactlyOnceWith("player", null, expect.any(Blob));
  expect(await vi.mocked(uploadPortrait).mock.calls[0]?.[2].text()).toBe("b");
});
