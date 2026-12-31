// The game's own GM on a set of nights, over an in-memory save, with only the model's
// address changed. Explicit opt-in: ONE_GM=offline checks the wiring with canned
// replies, ONE_GM=live spends money (see meter.ts).
//
//   NODE_USE_ENV_PROXY=1 OPENROUTER_API_KEY=placeholder ONE_GM=live VISIT=practice \
//     bunx vitest run --config vitest.evals.config.ts oneGm
//
// VISIT=money and TURNS=1 narrow it. The PRACTICE visits are for tuning only. The three
// others were scored blind against two older GMs (RESULTS.md): never tune on them.
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateObject } from "ai";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import {
  A_NIGHT_AT_THE_OPERA,
  dueArcBeat,
  generateJob,
  resolvePosition,
  seededRng,
  storyMission,
} from "@/engine";
import { CAMPAIGN_ID, fakeBackend, reply } from "@/features/life/__tests__/lifeTurnHarness";
import { LifeWireResponseSchema, normalizeLifeResponse } from "@/features/life/lifeResponse";
import { LIFE_PROMPT_VERSION, LIFE_SYSTEM_PROMPT } from "@/features/life/lifeSystemPrompt";
import type { GmTurn } from "@/features/life/gm/schema";
import { ONE_GM } from "@/features/life/gm/prompt";
import type { SceneItem } from "@/lib/backend/chatInventory";
import { actorFor } from "@/features/play/playModel";
import { pendingChecksFrom } from "@/features/play/checkPrompt";
import { rollPendingCheck } from "@/features/play/rollCheck";
import { labelled, meteredFetch, OUT, rows, spent } from "./meter";
import { nightOut, PRACTICE, VISITS, type Visit } from "./visits";

const mode = process.env["ONE_GM"];
const TURNS = Number(process.env["TURNS"] ?? 99);
const MODEL = "openai/gpt-5.6-sol";

let db = nightOut("t10");
let items: SceneItem[] = [];
/** Whether there is a job about tonight. */
let working = false;
let pilot: Visit["pilot"];
vi.mock("@/lib/backend", () => fakeBackend(() => db));
vi.mock("@/lib/backend/campaigns", () => fakeBackend(() => db));
vi.mock("@/lib/backend/life", () => fakeBackend(() => db));
vi.mock("@/lib/backend/chatInventory", () => ({
  listSceneItems: async (_c: string, at: string) => items.filter((r) => r.location_key === at),
  putSceneItems: async (offers: SceneItem[]) => {
    for (const row of offers) items.push({ ...row, id: `item-${items.length}` });
  },
  /** commit_chat_inventory, as far as one night out needs it. */
  commitChatInventory: async (p: Record<string, unknown>) => {
    const take = p["mode"] === "take";
    const quantity = p["quantity"] as number;
    const from = take
      ? items.find((r) => r.id === p["scene_item_id"])
      : db.inventory.find((r) => r.id === p["inventory_item_id"]);
    if (!from || from.quantity < quantity)
      return { ok: false, summary: `That quantity of ${p["name"]} is not there.` };
    from.quantity -= quantity;
    if (take)
      db.inventory.push({
        ...db.inventory[0]!,
        id: `taken-${db.inventory.length}`,
        kind: (from as SceneItem).item_kind,
        item_id: from.item_id,
        quantity,
        equipped: false,
        slot: from.slot,
        notes: from.notes,
      });
    const summary = `${take ? "+" : "−"}${quantity} × ${p["name"]}`;
    const data = { ...p, item_id: from.item_id, remaining: take ? quantity : from.quantity };
    await fakeBackend(() => db).appendCampaignEvent({
      campaign_id: CAMPAIGN_ID,
      type: "inventory_changed",
      summary,
      data: data as never,
    });
    return { ok: true, summary };
  },
}));
// No chance phone calls or walk-ups. Life's own
// questions still get their answer on the next message, as they do in the game.
vi.mock("@/features/life/lifeOracleOps", () => ({
  consultOracles: async () => {
    const { answerPendingQuestion } = await import("@/features/campaign/oracles");
    const answer = await answerPendingQuestion(CAMPAIGN_ID);
    return { ...(answer && { answer }), wireOffers: working };
  },
}));
vi.mock("@/features/life/lifeTurn.server", () => ({
  lifeTurnFn: ({ data }: { data: { userPrompt: string } }) => lifeCall(data.userPrompt),
}));
vi.mock("@/features/life/gm/gmTurn.server", async () => {
  const { answerGm, gmModel } = await import("@/features/life/gm/answer.server");
  const { askSchema } = await import("@/features/life/gm/schema");
  return {
    gmLifeTurnFn: ({ data }: { data: unknown }) =>
      answerGm(
        askSchema.parse(data),
        MODEL,
        gmModel("proxied", MODEL, async () => {}),
      ),
  };
});
vi.mock("@/lib/openai.server", async (original) => ({
  ...(await original<object>()),
  createOpenAIProvider: (_key: string, kind: "turn" | "review" = "turn") => provider(kind),
}));

/** Canned replies, enough to walk every branch of the wiring. */
function canned(body: { messages: { role: string; content: string }[] }): unknown {
  const system = body.messages[0]!.content;
  const user = String(body.messages.at(-1)!.content);
  if (system === ONE_GM) {
    const { rolled, prices, player, job, story } = JSON.parse(user) as {
      rolled?: object;
      prices: { id: string }[];
      player: string;
      job?: object;
      story?: object;
    };
    const answer: GmTurn = {
      after: "a favour",
      area: "",
      speaker: "",
      job: null,
      story: null,
      earn: null,
      go: null,
      does: [],
      pays: [],
      hands: [],
      call: "",
      offer: "none",
      met: [],
      faces: [],
      noticed: [],
      threat: null,
      fight: null,
      room: null,
      scene: rolled ? "It lands." : "You lean in.",
      roll: rolled
        ? null
        : {
            skill: "pick_pocket",
            against: "stranger",
            dv: 0,
            win: "w",
            lose: "l",
            cash: "small",
            item: "",
            bet: 0,
            past: [],
            learns: false,
            step: "",
          },
      buys: rolled || pilot ? [] : [{ item: prices[0]!.id, quantity: 1 }],
      time: "a while",
      where: "the bar",
      remember: [{ who: "stranger", what: "fact", fact: "Likes noodles.", days: -1 }],
      settled: [],
      numbers: [],
      warmer: [],
    };
    if (!pilot) return answer;
    if (!(pilot === "opera" ? story : job)) throw Error("No active Job in the GM packet.");
    // Deliberately misread a personal search as a lead and leaving a room as
    // quitting. The live driver and normalizer must keep both promises open.
    const quits = /walk away|back out/.test(player);
    const search = player.includes("sunglasses");
    const roll = !rolled && (search || player.includes("slip through"));
    return {
      ...answer,
      after: player,
      where: "",
      scene: quits ? "You drop the job." : rolled ? "The rain stops." : "Traffic rolls past.",
      job: job && quits ? { past: [], heard: false, thing: "none", fixed: false, quits } : null,
      story: story && quits ? { did: [], quits } : null,
      remember: [],
      time: "moments",
      roll: roll
        ? {
            skill: search ? "perception" : "stealth",
            dv: 13,
            against: "",
            win: search ? "Find your glasses." : "Get inside unseen.",
            lose: search ? "Spend another minute looking." : "Someone sees you.",
            cash: "none",
            bet: 0,
            item: search ? "sunglasses" : "",
            past: search ? [] : ["way"],
            learns: false,
            step: search ? "any" : "",
          }
        : null,
    } satisfies GmTurn;
  }
  if (system === LIFE_SYSTEM_PROMPT)
    return user.includes("ALREADY RESOLVED")
      ? reply({ resolution: "It lands." })
      : reply({
          resolution: null,
          proposedActions: [
            { kind: "skill_check", skillId: "persuasion", dv: 13, intent: "a favour" },
          ],
        } as never);
  throw Error("Nothing is written for that prompt.");
}

/** Play's own request, sent to OpenRouter because this machine holds that key. */
const provider = (kind: "turn" | "review") =>
  createOpenAICompatible({
    name: "openrouter",
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: "proxied",
    supportsStructuredOutputs: kind === "review",
    fetch: ((url: string, init: RequestInit) =>
      outsideDice(() =>
        meteredFetch(mode === "offline" ? canned : undefined)(url, init),
      )) as unknown as typeof fetch,
    transformRequestBody: (body) => ({
      ...body,
      model: MODEL,
      // Play sets no cap. OpenRouter holds back credit for the longest reply.
      max_tokens: 4000,
      reasoning: { effort: "low" },
      usage: { include: true },
    }),
  });

const random = Math.random;
let dice = random;
/** The engine's dice are fixed. Nothing the network library does may use them up. */
async function outsideDice<T>(fn: () => Promise<T>) {
  Math.random = random;
  try {
    return await fn();
  } finally {
    Math.random = dice;
  }
}
/** The same faces for the same message, every run. */
function fixDice(visit: Visit, turn: number) {
  const n = (VISITS.indexOf(visit) + 1) * 100 + turn + 1;
  dice = seededRng(7000 + n);
  Math.random = dice;
  const pressed = seededRng(9000 + n);
  return pressed;
}

async function lifeCall(prompt: string) {
  const { object, response } = await generateObject({
    model: provider("turn")(MODEL),
    schema: LifeWireResponseSchema,
    system: LIFE_SYSTEM_PROMPT,
    prompt,
  });
  return {
    ...normalizeLifeResponse(object, { onWarn: () => {} }),
    provenance: {
      narrator: "life" as const,
      promptVersion: LIFE_PROMPT_VERSION,
      model: MODEL,
      servedModel: response.modelId,
    },
  };
}

type Roll = { skill: string; success: boolean; formula: string };
export type Played = {
  player: string;
  /** What the player reads, in order. */
  parts: string[];
  rolls: Roll[];
  /** Full driver wait to the first response, before any automatic roll. */
  replyMs?: number;
  cost: number;
  minutes: number;
  notes: string[];
};
const tick = (from: { day: number; minute: number }, to: { day: number; minute: number }) =>
  (to.day - from.day) * 1440 + to.minute - from.minute;

const { jobCard } = await import("@/features/life/lifeJob");
const { storyCard } = await import("@/features/life/lifeStory");
const { postHookOffer } = await import("@/features/life/postHookOffer");
const { liveTurn, loadLife, commitLifeCheck } = await import("@/features/life/lifeOps");
const { arcPeopleFor, saveFiredBeat, situationForBeat } = await import("@/features/campaign/arcs");
/** A beat of the friend's own story, the way the world tick would send it. */
async function troubleFinds(stage: number) {
  if (stage > 1) await troubleFinds(stage - 1);
  const { npcs } = await loadLife(CAMPAIGN_ID);
  const friends = npcs.filter((n) => (n.data as { role?: string }).role === "friend");
  const fired = dueArcBeat(arcPeopleFor(friends, CAMPAIGN_ID), stage * 30)!;
  await saveFiredBeat(CAMPAIGN_ID, friends[0]!, fired);
  await fakeBackend(() => db).upsertSituation(
    CAMPAIGN_ID,
    situationForBeat(fired, db.campaign.day),
  );
}

async function life(visit: Visit): Promise<Played[]> {
  db = nightOut(visit.location);
  items = [];
  working = !!visit.work;
  pilot = visit.pilot;
  if (pilot) {
    fixDice(visit, -1);
    const mission = pilot === "opera" ? storyMission(A_NIGHT_AT_THE_OPERA) : generateJob(0x110);
    await postHookOffer(CAMPAIGN_ID, "life", mission);
  }
  if (visit.trouble) await troubleFinds(visit.trouble);
  const out: Played[] = [];
  for (const [i, player] of visit.says.slice(0, TURNS).entries()) {
    const rng = fixDice(visit, i);
    const from = db.events.length;
    const before = { cash: db.vitals.eurobucks, ...clock() };
    const bundle = await loadLife(CAMPAIGN_ID);
    const begin = performance.now();
    await liveTurn(bundle, player);
    const replyMs = Math.round(performance.now() - begin);
    // Press Roll on whatever this message put up, as the player would.
    for (let press = 0; press < 3; press++) {
      const b = await loadLife(CAMPAIGN_ID);
      const mine = new Set(db.events.slice(from).map((e) => e.id));
      const pending = pendingChecksFrom(b.events, b.character, "none", {
        vitals: b.vitals,
        inventory: b.inventory,
        cyberware: b.cyberware,
        districtKey: resolvePosition(b.campaign.location_key!)?.districtKey ?? null,
        reputation: b.climb.reputation.level,
      }).find((p) => mine.has(p.eventId));
      if (!pending) break;
      const { campaign, character, vitals, inventory, cyberware } = b;
      const roll = rollPendingCheck(
        { campaign, character, vitals, inventory, cyberware, pending },
        rng,
      );
      await commitLifeCheck(b, pending, roll);
    }
    const now = db.events.slice(from);
    out.push({
      player,
      ...(pilot && { replyMs }),
      parts: now.filter((e) => e.type === "life_narration").map((e) => e.summary!),
      rolls: now
        .filter((e) => e.type === "skill_check")
        .map((e) => {
          const r = e.roll as { success?: boolean; formula?: string } | null;
          const d = e.data as Record<string, unknown>;
          return {
            skill: String(d["skill_name"] ?? d["skill_id"] ?? "check"),
            success: r?.success === true || d["success"] === true,
            formula: r?.formula ?? e.summary ?? "",
          };
        }),
      cost: before.cash - db.vitals.eurobucks,
      minutes: tick(before, clock()),
      notes: now
        .filter((e) => !["life_narration", "player_input", "skill_check"].includes(e.type))
        .map((e) => e.type + ": " + e.summary),
    });
  }
  return out;
}
const clock = () => ({ day: db.campaign.day, minute: db.campaign.minute });

const practice = PRACTICE.filter((v) => v.id === process.env["VISIT"]);
for (const visit of practice.length ? practice : VISITS) {
  const wanted = !process.env["VISIT"] || process.env["VISIT"] === visit.id;
  it.runIf((mode === "offline" || mode === "live") && wanted)(
    visit.id,
    async () => {
      labelled(visit.id);
      try {
        const turns = await life(visit);
        expect(turns.length).toBeGreaterThan(0);
        for (const t of turns) expect(t.parts.join("").trim()).not.toBe("");
        mkdirSync(OUT, { recursive: true });
        writeFileSync(join(OUT, `${mode}-${visit.id}-life.json`), JSON.stringify(turns, null, 2));
        if (visit.pilot) {
          const loaded = await loadLife(CAMPAIGN_ID);
          const card = visit.pilot === "opera" ? storyCard(loaded) : jobCard(loaded);
          expect(card?.over).toBeNull();
          expect(db.campaign.phase).toBe("job");
          for (const kind of ["mission_started", "travelled"])
            expect(db.events.filter((e) => e.type === kind)).toHaveLength(1);
          if (turns[1] && visit.pilot === "opera") {
            // Looking for a personal item must not clear a story step.
            expect(turns[1].notes.some((line) => line.startsWith("story_moved:"))).toBe(false);
          }
          if (mode === "offline" && turns[1]) {
            expect(turns[1].rolls.map((r) => r.skill)).toEqual([
              visit.pilot === "opera" ? "Perception" : "Stealth",
            ]);
            expect(turns[1].parts.length).toBeGreaterThan(1);
            if (turns[2]) {
              expect(turns[2].parts.join(" ")).toContain("still on the job");
              expect(turns[2]).toMatchObject({ cost: 0, minutes: 0, rolls: [] });
            }
          }
        } else if (mode === "offline") {
          expect(turns.some((t) => t.rolls.length > 0)).toBe(true);
          expect(turns.some((t) => t.parts.length > 1)).toBe(true);
        }
      } finally {
        Math.random = random;
        if (mode === "live")
          console.log(visit.id, "calls", rows().length, "spent $" + spent().toFixed(3));
      }
    },
    600_000,
  );
}
