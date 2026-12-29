// A friend from the first evening, one typed message after another, with the game's own GM.
// ONE_GM=offline or live. SAYS is a JSON file: [{ "say": "...", "day": 2, "hurt": 9 }].
// Replies are kept (meter.ts), so adding a message to the end pays only for the new one.
// REPLAY is a JSON list of kept replies to give first, in order, once a prompt has changed.
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it, vi } from "vitest";
import { friendsOffered, seededRng } from "@/engine";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import { madeCharacter, seedWhere } from "@/features/campaign/__tests__/startingCharacter";
import { CAMPAIGN_ID, freshDb, type Db } from "@/features/life/__tests__/lifeTurnHarness";
import type { Ground } from "@/features/life/__tests__/fightHarness";
import type { GmAsk } from "@/features/life/gm/schema";
import { pendingChecksFrom } from "@/features/play/checkPrompt";
import { rollPendingCheck } from "@/features/play/rollCheck";
import { labelled, meteredFetch, OUT, rows, spent } from "./meter";

const mode = process.env["ONE_GM"];
const MODEL = "openai/gpt-5.6-sol";
const FRIEND = process.env["FRIEND"] ?? "Nnamdi Cole";
let db: Db = freshDb();
let asked: GmAsk[] = [];
const replay: string[] = JSON.parse(
  readFileSync(process.env["REPLAY"] ?? "/dev/null", "utf8") || "[]",
);
const ground: Ground = { scene: null, fight: null };
const backend = vi.hoisted(() => async () => {
  const { withFights } = await import("@/features/life/__tests__/fightHarness");
  return withFights(
    () => db,
    () => ground,
  );
});
vi.mock("@/lib/backend", () => backend());
vi.mock("@/lib/backend/campaigns", () => backend());
vi.mock("@/lib/backend/life", () => backend());
vi.mock("@/lib/backend/chatInventory", () => ({
  listSceneItems: async () => [],
  putSceneItems: async () => {},
  /** Handing something over, which is all these messages do with their pockets. */
  commitChatInventory: async (p: Record<string, unknown>) => {
    const quantity = p["quantity"] as number;
    const from = db.inventory.find((r) => r.id === p["inventory_item_id"]);
    if (p["mode"] === "take" || !from || from.quantity < quantity)
      return { ok: false, summary: `That quantity of ${p["name"]} is not there.` };
    from.quantity -= quantity;
    const summary = `−${quantity} × ${p["name"]}`;
    const data = { ...p, item_id: from.item_id, remaining: from.quantity } as never;
    const { appendCampaignEvent } = await backend();
    const row = { campaign_id: CAMPAIGN_ID, type: "inventory_changed", summary, data };
    await appendCampaignEvent(row);
    return { ok: true, summary };
  },
}));
vi.mock("@/features/campaign/oracles", async (original) => ({
  ...(await original<object>()),
  consultWire: async () => ({ offered: false }),
  consultStreet: async () => null,
}));
vi.mock("@/features/life/gm/gmTurn.server", async () => {
  const { answerGm, gmModel } = await import("@/features/life/gm/answer.server");
  const { askSchema } = await import("@/features/life/gm/schema");
  return {
    gmLifeTurnFn: ({ data }: { data: unknown }) => {
      const ask = askSchema.parse(data);
      asked.push(ask);
      return answerGm(
        ask,
        MODEL,
        gmModel("proxied", MODEL, async () => {}),
      );
    },
  };
});
const canned = () => ({
  ...{ speaker: "", area: "", after: "a chat", scene: "Nnamdi nods.", roll: null, go: null },
  earn: null,
  ...{ does: [], buys: [], pays: [], hands: [], call: "", offer: "none", job: null, story: null },
  ...{ time: "moments", where: "the bar", met: [], remember: [], settled: [], numbers: [] },
  ...{ warmer: [], room: null, faces: [], noticed: [], threat: null, fight: null },
});
const JSON_TYPE = { "content-type": "application/json" };
const random = Math.random;
let dice = random;
vi.mock("@/lib/openai.server", async (original) => ({
  ...(await original<object>()),
  createOpenAIProvider: (_key: string, kind: "turn" | "review" = "turn") =>
    createOpenAICompatible({
      name: "openrouter",
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: "proxied",
      supportsStructuredOutputs: kind === "review",
      fetch: (async (url: string, init: RequestInit) => {
        const kept = mode === "live" && replay.shift();
        if (kept) return new Response(readFileSync(kept), { headers: JSON_TYPE });
        Math.random = random;
        try {
          return await meteredFetch(mode === "offline" ? canned : undefined)(url, init);
        } finally {
          Math.random = dice;
        }
      }) as unknown as typeof fetch,
      transformRequestBody: (body) => ({
        ...body,
        model: MODEL,
        max_tokens: 4000,
        reasoning: { effort: "low" },
        usage: { include: true },
      }),
    }),
}));
const { liveTurn, loadLife, commitLifeCheck } = await import("@/features/life/lifeOps");
const { friendPage } = await import("@/features/life/friendOps");

it.runIf(mode === "offline" || mode === "live")(
  "a friend, from the first evening",
  async () => {
    labelled("friend");
    const says = JSON.parse(readFileSync(process.env["SAYS"]!, "utf8")) as {
      say: string;
      day?: number;
      hurt?: number;
    }[];
    const roll = (n: number) => (Math.random = dice = seededRng(7000 + n));
    roll(0);
    const seed = seedWhere((s) => friendsOffered(s).includes(FRIEND));
    db = freshDb({ day: 1, location: "g6" });
    db.character = madeCharacter({ seed, friend: FRIEND });
    const load = () => loadLife(CAMPAIGN_ID);
    await load();
    const key = db.npcs.find((n) => castMemberFrom(n)?.role === "friend")!.npc_id!;
    const out: object[] = [];
    try {
      for (const [i, { say, day, hurt }] of says.entries()) {
        roll(i + 1);
        if (day) Object.assign(db.campaign, { day, minute: 18 * 60 });
        if (hurt) db.vitals.hp_current -= hurt;
        const from = db.events.length;
        asked = [];
        await liveTurn(await load(), say);
        for (let press = 0; press < 2; press++) {
          const b = await load();
          const mine = new Set(db.events.slice(from).map((e) => e.id));
          const pending = pendingChecksFrom(b.events, b.character, "none", {
            ...{ vitals: b.vitals, inventory: b.inventory, cyberware: b.cyberware },
            ...{ districtKey: null, reputation: b.climb.reputation.level },
          }).find((p) => mine.has(p.eventId));
          if (!pending) break;
          const { campaign, character, vitals, inventory, cyberware } = b;
          const who = { campaign, character, vitals, inventory, cyberware, pending };
          await commitLifeCheck(b, pending, rollPendingCheck(who, dice));
        }
        const page = friendPage(await load(), key)!;
        out.push({
          say,
          rows: db.events
            .slice(from)
            .filter((e) => e.type !== "player_input")
            .map((e) => `${e.type}: ${e.summary}`),
          toldOfTrust: asked.map((a) => a.contacts.find((c) => c.id === key)?.trust ?? null),
          page: {
            trusts: page.trusts,
            been: page.been,
            offer: page.offer?.reason,
            hint: page.hint,
          },
          hp: db.vitals.hp_current,
          at: db.campaign.location_key,
          day: db.campaign.day,
        });
      }
    } finally {
      Math.random = random;
      writeFileSync(join(OUT, `${mode}-friend.json`), JSON.stringify(out, null, 2));
      console.log("calls", rows().length, "spent $" + spent().toFixed(3));
    }
  },
  600_000,
);
