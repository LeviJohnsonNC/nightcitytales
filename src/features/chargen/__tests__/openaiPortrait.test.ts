import { afterEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/api/generate-portrait";
import { getAccessToken, uploadPortrait } from "@/lib/backend";
import { generatePortrait } from "../portraitGeneration";
import { buildPortraitFacts } from "../portraitPrompt";
import { roleAbilityForRole, useChargenStore } from "../store";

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

// The first automatic portrait from the hosted Solo playtest.
function soloFacts() {
  const entries = Object.fromEntries(
    Object.entries({
      clothing_style: "Urban Flash",
      hairstyle: "Short and spiked",
      affectation: "Mirrorshades",
    }).map(([tableId, value]) => [tableId, { tableId, roll: 1, value, source: "rolled" }]),
  );
  return buildPortraitFacts(
    {
      ...useChargenStore.getState(),
      method: "edgerunner",
      roleId: "solo",
      roleAbility: roleAbilityForRole("solo"),
      sex: "female",
      pronouns: "she/her",
      age: 30,
      castPlan: { seed: 1234, picks: {} },
      lifepath: { general: { entries }, roleSpecific: {} },
    },
    "Solo",
  );
}

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const post = (
  Route.options as {
    server: { handlers: { POST(args: { request: Request }): Promise<Response> } };
  }
).server.handlers.POST;

it.each([
  ["", "gpt-image-2.6-flare"],
  [" gpt-image-2 ", "gpt-image-2"],
])("generates and uploads the Solo using the configured model %j", async (setting, model) => {
  vi.stubEnv("OPENAI_IMAGE_MODEL", setting);
  vi.stubEnv("OPENAI_API_KEY", "portrait-test-key");
  const transport = vi.fn(async (url: string, init: RequestInit) => {
    if (url === "/api/generate-portrait") {
      return post({ request: new Request(`http://localhost${url}`, init) });
    }
    expect(url).toBe("https://api.openai.com/v1/images/generations");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer portrait-test-key");
    const request = JSON.parse(String(init.body));
    expect(request).toEqual({
      model,
      n: 1,
      quality: "low",
      size: "1024x1536",
      prompt: expect.stringContaining("Mirrorshades"),
    });
    expect(request.prompt).toContain("Age: 30");
    expect(request.prompt).toContain("Short and spiked");
    return Response.json({ data: [{ b64_json: "Yg==" }] });
  });
  vi.stubGlobal("fetch", transport);
  const onImage = vi.fn();
  expect(await generatePortrait(soloFacts(), "player", null, onImage)).toBe("stored-portrait");
  expect(onImage).toHaveBeenCalledExactlyOnceWith("data:image/png;base64,Yg==");
  expect(transport).toHaveBeenCalledTimes(2);
  expect(getAccessToken).toHaveBeenCalledOnce();
  expect(uploadPortrait).toHaveBeenCalledExactlyOnceWith("player", null, expect.any(Blob));
  expect(await vi.mocked(uploadPortrait).mock.calls[0]?.[2].text()).toBe("b");
});

it("distinguishes upstream refusal from validation and retains a safe support reference", async () => {
  vi.stubEnv("OPENAI_API_KEY", "portrait-test-key");
  vi.stubEnv("OPENAI_IMAGE_MODEL", "");
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});
  const upstream = vi
    .fn()
    .mockResolvedValue(
      Response.json(
        { error: { code: "invalid_value", param: "model", message: "private upstream detail" } },
        { status: 400, headers: { "x-request-id": "req_portrait" } },
      ),
    );
  vi.stubGlobal("fetch", upstream);
  const send = (body: unknown) =>
    post({
      request: new Request("http://localhost/api/generate-portrait", {
        method: "POST",
        headers: { Authorization: "Bearer player-token" },
        body: JSON.stringify(body),
      }),
    });
  const invalid = await send({ gender: "female" });
  expect(invalid.status).toBe(400);
  expect(await invalid.text()).toContain("Invalid portrait");
  expect(upstream).not.toHaveBeenCalled();
  const rejected = await send({ ...soloFacts(), stream: false });
  expect(rejected.status).toBe(400);
  expect(rejected.headers.get("x-request-id")).toBe("req_portrait");
  expect(await rejected.text()).toBe(
    "This app cannot access its configured portrait model. Reference: req_portrait",
  );
  expect(upstream).toHaveBeenCalledOnce();
  expect(log).toHaveBeenCalledExactlyOnceWith("OpenAI portrait request failed", {
    model: "gpt-image-2.6-flare",
    status: 400,
    code: "invalid_value",
    param: "model",
    requestId: "req_portrait",
  });
});

describe("a picture painted from a picture", () => {
  const reference = "data:image/webp;base64,UklGRg==";
  const painted = () => Response.json({ data: [{ b64_json: "Yg==" }] });
  const ask = (upstream: ReturnType<typeof vi.fn>, more: object) => {
    vi.stubEnv("OPENAI_API_KEY", "portrait-test-key");
    vi.stubEnv("OPENAI_IMAGE_MODEL", "");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", upstream);
    return post({
      request: new Request("http://localhost/api/generate-portrait", {
        method: "POST",
        headers: { Authorization: "Bearer player-token" },
        body: JSON.stringify({ ...soloFacts(), moment: "door", stream: false, ...more }),
      }),
    });
  };
  const sent = (upstream: ReturnType<typeof vi.fn>, n: number) => ({
    url: String(upstream.mock.calls[n]![0]).split("/v1/")[1],
    body: JSON.parse(String(upstream.mock.calls[n]![1].body)),
  });

  it("sends the picture along and says to keep the person in it", async () => {
    const upstream = vi.fn(async () => painted());
    expect((await ask(upstream, { reference })).status).toBe(200);
    expect(upstream).toHaveBeenCalledOnce();
    const { url, body } = sent(upstream, 0);
    expect(url).toBe("images/edits");
    expect(body.images).toEqual([{ image_url: reference }]);
    expect(body.prompt).toContain("this exact person");
    expect(body.prompt).toContain("a doorway in from the rain");
  });

  it("falls back on words when the service will not take a picture", async () => {
    const upstream = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ error: { code: "unsupported" } }, { status: 400 }))
      .mockResolvedValueOnce(painted());
    expect((await ask(upstream, { reference })).status).toBe(200);
    const { url, body } = sent(upstream, 1);
    expect(url).toBe("images/generations");
    expect(body).not.toHaveProperty("images");
    expect(body.prompt).not.toContain("attached picture");
  });

  it("does not ask twice for what the service declined to paint", async () => {
    const upstream = vi.fn(async () =>
      Response.json({ error: { code: "moderation_blocked" } }, { status: 400 }),
    );
    expect(await (await ask(upstream, { reference })).text()).toContain("declined this");
    expect(upstream).toHaveBeenCalledOnce();
  });

  it("takes nothing that is not a picture", async () => {
    const upstream = vi.fn();
    for (const bad of ["https://example.com/a.png", "data:text/html;base64,PGI+"])
      expect((await ask(upstream, { reference: bad })).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });
});
