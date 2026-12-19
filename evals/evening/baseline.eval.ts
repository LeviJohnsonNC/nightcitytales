// Explicit opt-in only. Run this file alone with vitest.evals.config.ts.
// M5_BASELINE=offline exercises the same in-memory turn with scripted replies.
// M5_BASELINE=live reads the private E/baseline-input.json once, in order.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generateObject, NoObjectGeneratedError, type LanguageModelUsage } from "ai";
import { expect, it, vi } from "vitest";
import { z } from "zod";
import { CAST_PLAN_KEY, resolvePosition, seededRng } from "@/engine";
import {
  CAMPAIGN_ID,
  fakeBackend,
  freshDb,
  reply,
} from "@/features/life/__tests__/lifeTurnHarness";
import {
  LifeWireResponseSchema,
  normalizeLifeResponse,
  type LifeWireResponse,
} from "@/features/life/lifeResponse";
import { LIFE_PROMPT_VERSION, LIFE_SYSTEM_PROMPT } from "@/features/life/lifeSystemPrompt";
import type { LifeTurnResult } from "@/features/life/lifeTurn.server";
import { receiptsBetween, snapshotOf } from "@/features/status/receipts";
import { MAX_TURN_PROMPT_CHARS } from "@/lib/aiMeter";
import type { SceneItem } from "@/lib/backend/chatInventory";
import { createOpenAIProvider, textModelFor } from "@/lib/openai.server";

let db = freshDb();
let items: SceneItem[] = [];
let request: (prompt: string) => Promise<LifeTurnResult>;
vi.mock("@/lib/backend", () => fakeBackend(() => db));
vi.mock("@/lib/backend/campaigns", () => fakeBackend(() => db));
vi.mock("@/lib/backend/life", () => fakeBackend(() => db));
vi.mock("@/lib/backend/chatInventory", () => ({
  listSceneItems: async (_campaignId: string, at: string) =>
    items.filter((row) => row.location_key === at),
  putSceneItems: async (offers: SceneItem[]) => {
    for (const row of offers) items.push({ ...row, id: `item-${items.length}` });
  },
  commitChatInventory: async () => {
    throw new Error("Inventory RPC unavailable in fixture");
  },
}));
// Pin the world tick, wire and walk-ups as in liveTurn.test.ts.
vi.mock("@/features/life/lifeOracleOps", () => ({ consultOracles: async () => ({}) }));
vi.mock("@/features/life/lifeTurn.server", () => ({
  lifeTurnFn: ({ data }: { data: { userPrompt: string } }) => request(data.userPrompt),
}));

const { loadLife, liveTurn } = await import("@/features/life/lifeOps");
const mode = process.env["M5_BASELINE"];
const opening = z.object({
  id: z.string().trim().min(1),
  location: z.string().refine((at) => !!resolvePosition(at)),
  text: z.string().max(MAX_TURN_PROMPT_CHARS),
});
type Opening = z.infer<typeof opening>;
type Call = {
  label: string;
  latencyMs: number;
  servedModel: string | null;
  usage: LanguageModelUsage | null;
  normalized?: LifeTurnResult;
};

async function play(input: Opening, scripted?: LifeWireResponse[]) {
  db = freshDb({ location: input.location });
  db.character.lifepath!.general = { [CAST_PLAN_KEY]: { seed: 4242, picks: {} } };
  items = [];
  const started = performance.now();
  const calls: Call[] = [];
  const model = scripted ? "scripted" : textModelFor("life");
  let stage = "load";
  let error: string | null = null;
  let receipts: ReturnType<typeof receiptsBetween> = [];
  const random = Math.random;
  const dice = seededRng(4242);
  const rng = vi.spyOn(Math, "random").mockImplementation(dice);

  request = async (prompt) => {
    stage = "call-limit";
    if (calls.length >= 2) throw new Error();
    stage = "prompt";
    if (!prompt || prompt.length > MAX_TURN_PROMPT_CHARS) throw new Error();
    const label = `baseline:${input.id}:${calls.length + 1}`;
    const call: Call = { label, latencyMs: 0, servedModel: null, usage: null };
    const start = performance.now();
    rng.mockImplementation(random);
    try {
      let wire: LifeWireResponse;
      if (scripted) {
        calls.push(call);
        wire = LifeWireResponseSchema.parse(scripted.shift());
        call.servedModel = model;
      } else {
        stage = "configuration";
        const key = process.env["OPENAI_API_KEY"];
        if (mode !== "live" || !key) throw new Error();
        const provider = createOpenAIProvider(key);
        const { charge } = await import("./budget");
        stage = "budget";
        charge(label);
        calls.push(call);
        stage = "provider";
        const result = await generateObject({
          model: provider(model),
          schema: LifeWireResponseSchema,
          system: LIFE_SYSTEM_PROMPT,
          prompt,
          maxRetries: 0,
          abortSignal: AbortSignal.timeout(90_000),
        });
        call.usage = result.usage;
        call.servedModel = result.response.modelId;
        wire = result.object;
      }
      stage = "normalize";
      call.normalized = {
        ...normalizeLifeResponse(wire, { onWarn: () => {} }),
        provenance: {
          narrator: "life",
          promptVersion: LIFE_PROMPT_VERSION,
          model,
          servedModel: call.servedModel,
        },
      };
      stage = "apply";
      return call.normalized;
    } catch (cause) {
      if (NoObjectGeneratedError.isInstance(cause)) {
        stage = "invalid-response";
        call.usage = cause.usage ?? null;
        call.servedModel = cause.response?.modelId ?? null;
      }
      // Provider exceptions may contain account details, headers or raw text.
      throw new Error(stage);
    } finally {
      call.latencyMs = Math.round(performance.now() - start);
      rng.mockImplementation(dice);
    }
  };

  const snapshot = ({
    clock,
    vitals,
    npcs,
    pressure,
    sheet,
  }: Awaited<ReturnType<typeof loadLife>>) => snapshotOf({ clock, vitals, npcs, pressure, sheet });
  try {
    const bundle = await loadLife(CAMPAIGN_ID);
    const before = snapshot(bundle);
    stage = "turn";
    await liveTurn(bundle, input.text);
    stage = "reload";
    receipts = receiptsBetween(before, snapshot(await loadLife(CAMPAIGN_ID)));
  } catch {
    error = stage;
  } finally {
    rng.mockRestore();
  }
  // Like useLife, never report the pre-trip narration as the arrival.
  const latest = [...db.events]
    .reverse()
    .find((e) => ["life_narration", "travelled", "neighborhood_action"].includes(e.type));
  return {
    id: input.id,
    input: input.text,
    location: input.location,
    response: latest?.type === "life_narration" ? latest.summary : null,
    receipts,
    mechanics: {
      location: db.campaign.location_key,
      phase: db.campaign.phase,
      day: db.campaign.day,
      minute: db.campaign.minute,
      eurobucks: db.vitals.eurobucks,
      events: db.events.map(({ type, summary, data, roll }) => ({ type, summary, data, roll })),
    },
    latencyMs: Math.round(performance.now() - started),
    calls,
    error,
  };
}

it.runIf(mode === "offline")("keeps the delivered response and applied receipts", async () => {
  const input = opening.parse({ id: "fixture", location: "o3", text: "Take me to Atlantis." });
  const result = await play(input, [
    reply({ proposedActions: [{ kind: "travel", destination: "the lost city of Atlantis" }] }),
    reply({ resolution: "You stay put." }),
  ]);
  expect(result.error).toBeNull();
  expect(result.calls).toHaveLength(2);
  expect(result.response).toBe("You stay put.");
  expect(result.mechanics.events.some((e) => e.type === "action_refused")).toBe(true);
  await expect(request("third")).rejects.toThrow();
  const paid = await play({ ...input, text: "I buy noodles." }, [
    reply({ proposedActions: [{ kind: "spend", amount: 30, reason: "noodles" }] }),
  ]);
  expect(paid.error).toBeNull();
  expect(paid.receipts.some((r) => r.key === "money")).toBe(true);
  expect(paid.mechanics.eurobucks).toBe(470);
});

it.runIf(mode === "live")(
  "records isolated Life openings",
  async () => {
    const root = process.env["E"];
    if (!root || !process.env["OPENAI_API_KEY"]) throw new Error("Missing run configuration.");
    const rows = z
      .array(opening)
      .nonempty()
      .safeParse(JSON.parse(readFileSync(join(root, "baseline-input.json"), "utf8")));
    if (!rows.success || new Set(rows.data.map((row) => row.id)).size !== rows.data.length)
      throw new Error("Invalid baseline inputs or duplicate IDs.");
    const output = join(root, "baseline-results.jsonl");
    writeFileSync(output, "", { flag: "wx", mode: 0o600 });
    for (const row of rows.data) {
      const result = await play(row);
      appendFileSync(output, JSON.stringify(result) + "\n");
      if (result.error) throw new Error(`Baseline stopped at stage ${result.error}.`);
    }
  },
  3_600_000,
);
