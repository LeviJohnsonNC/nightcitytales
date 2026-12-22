// Three GMs, the same three nights. Explicit opt-in: ONE_GM=offline checks the
// wiring with canned replies, ONE_GM=live spends money (see meter.ts).
//
//   NODE_USE_ENV_PROXY=1 OPENROUTER_API_KEY=placeholder ONE_GM=live \
//     bunx vitest run --config vitest.evals.config.ts oneGm
//
// VISIT=money, GMS=one and TURNS=1 narrow it. The PRACTICE visits are for tuning only. Evenings and Life are the shipped code over
// an in-memory save, with only the model's address changed.
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateObject } from "ai";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { dueArcBeat, resolvePosition, seededRng, type WoundStateCode } from "@/engine";
import { advanceClock } from "@/engine/clock";
import { eveningVenue } from "@/engine/eveningVenue";
import { dossierForPrompt } from "@/features/atlas/placeDossiers";
import { CAMPAIGN_ID, fakeBackend, reply } from "@/features/life/__tests__/lifeTurnHarness";
import { LifeWireResponseSchema, normalizeLifeResponse } from "@/features/life/lifeResponse";
import { LIFE_PROMPT_VERSION, LIFE_SYSTEM_PROMPT } from "@/features/life/lifeSystemPrompt";
import { ONE_GM as SHIPPED_GM } from "@/features/life/gm/prompt";
import type { SceneItem } from "@/lib/backend/chatInventory";
import { actorFor } from "@/features/play/playModel";
import { pendingChecksFrom } from "@/features/play/checkPrompt";
import { rollPendingCheck } from "@/features/play/rollCheck";
import { labelled, meteredFetch, OUT, rows, spent } from "./meter";
import { ONE_GM, oneGmTurn, turnSchema, type Table } from "./gm";
import { nightOut, PRACTICE, VISITS, type Visit } from "./visits";

const mode = process.env["ONE_GM"];
const TURNS = Number(process.env["TURNS"] ?? 99);
const MODEL = "openai/gpt-5.6-sol";

let db = nightOut("t10");
let items: SceneItem[] = [];
/** Whether there is a job about tonight. */
let working = false;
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
// No chance phone calls or walk-ups: every GM gets the same quiet night. Life's own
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
// Where the GM now runs in the game, this arm plays it: the shipping turn, whole.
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
  if (system.startsWith("Read one message")) {
    const { people, recent } = JSON.parse(user) as { people: { id: string }[]; recent: unknown[] };
    // A new person each time, last first: at Xanadu one of them waits for the Roll button.
    const step = {
      kind: "persuade",
      person: people.at(-1 - (recent.length % people.length))!.id,
      area: "",
      item: "",
      focus: "",
      sense: "any",
      detail: "a favour",
      task: "none",
      words: "Do me a favour.",
      otherwise: "",
      manner: null,
      requires: null,
      quantity: 1,
      ceiling: -1,
      quiet: false,
    };
    return { steps: [step], unclear: "" };
  }
  const shipped = system === SHIPPED_GM;
  if (system === ONE_GM || shipped) {
    const { rolled, prices } = JSON.parse(user) as { rolled?: object; prices: { id: string }[] };
    return {
      after: "a favour",
      ...(shipped && {
        go: null,
        does: [],
        pays: [],
        hands: [],
        call: "",
        offer: "none",
        met: [],
        faces: [],
        noticed: [],
      }),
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
            ...(shipped && { item: "", bet: 0 }),
          },
      buys: rolled ? [] : [{ item: prices[0]!.id, quantity: 1 }],
      time: "a while",
      where: "the bar",
      remember: [{ who: "stranger", fact: "Likes noodles." }],
      warmer: [],
    };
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
  const { beats } = JSON.parse(user) as { beats: { hangs?: boolean }[] };
  return {
    passage: beats.some((b) => b.hangs) ? "You lean in." : "A shrug. “All right.”",
    offer: null,
    move: null,
  };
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
/** The same faces for the same message, whichever GM is running it. */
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
  cost: number;
  minutes: number;
  notes: string[];
};
const tick = (from: { day: number; minute: number }, to: { day: number; minute: number }) =>
  (to.day - from.day) * 1440 + to.minute - from.minute;

const { liveTurn, loadLife, commitLifeCheck } = await import("@/features/life/lifeOps");
const { arcPeopleFor, saveFiredBeat, situationForBeat } = await import("@/features/campaign/arcs");
const { eveningModel } = await import("@/features/life/evening/model.server");
const { answerChoice, eveningSession, resolveEvening } =
  await import("@/features/life/evening/session");

const rollerFor = () => {
  const a = actorFor(db.character);
  return { name: "Vin", stats: a.stats, skills: a.skills, wound: "none" as WoundStateCode };
};

async function evening(visit: Visit): Promise<Played[]> {
  db = nightOut(visit.location);
  let save: Parameters<typeof resolveEvening>[0] = {
    location: visit.location,
    day: db.campaign.day,
    minute: db.campaign.minute,
    revision: 0,
    seq: 1,
    cash: db.vitals.eurobucks,
    state: null,
    requestId: null,
    seed: CAMPAIGN_ID,
  };
  const out: Played[] = [];
  for (const [i, player] of visit.says.slice(0, TURNS).entries()) {
    const rng = fixDice(visit, i);
    const played: Played = { player, parts: [], rolls: [], cost: 0, minutes: 0, notes: [] };
    const take = (r: Awaited<ReturnType<typeof resolveEvening>>) => {
      const row = r.state.history.at(-1)!;
      played.parts.push(row.reply);
      played.cost += r.cost;
      played.minutes += r.minutes;
      for (const x of row.rolls ?? [])
        played.rolls.push({
          skill: x.skill,
          success: x.success,
          formula: x.formula + " against " + x.theirFormula,
        });
      save = {
        ...save,
        ...advanceClock(save, r.minutes),
        cash: save.cash - r.cost,
        seq: save.seq + 1,
        revision: save.revision + 1,
        state: JSON.parse(JSON.stringify(r.state)),
      };
      if (r.fight) played.notes.push("fight");
      return !!r.fight;
    };
    const opts = { roller: async () => rollerFor(), rng };
    const gm = () => eveningModel("proxied", async () => {});
    let over = take(await resolveEvening(save, gm(), player, undefined, opts));
    // A waiting roll is a button. The player always presses it.
    if (!over && eveningSession(save).view.choice?.roll)
      over = take(await answerChoice(save, gm(), true, undefined, opts));
    const left = over ? undefined : eveningSession(save).view.choice;
    if (left) played.notes.push("button left: " + left.accept);
    out.push(played);
    if (over) break;
  }
  return out;
}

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
  if (visit.trouble) await troubleFinds(visit.trouble);
  const out: Played[] = [];
  for (const [i, player] of visit.says.slice(0, TURNS).entries()) {
    const rng = fixDice(visit, i);
    const from = db.events.length;
    const before = { cash: db.vitals.eurobucks, ...clock() };
    await liveTurn(await loadLife(CAMPAIGN_ID), player);
    // Press Roll on whatever this message put up, as the player would.
    for (let press = 0; press < 3; press++) {
      const b = await loadLife(CAMPAIGN_ID);
      const mine = new Set(db.events.slice(from).map((e) => e.id));
      const pending = pendingChecksFrom(b.events, b.character, "none", {
        vitals: b.vitals,
        inventory: b.inventory,
        districtKey: resolvePosition(b.campaign.location_key!)?.districtKey ?? null,
        reputation: b.climb.reputation.level,
      }).find((p) => mine.has(p.eventId));
      if (!pending) break;
      const { campaign, character, vitals, inventory } = b;
      const roll = rollPendingCheck({ campaign, character, vitals, inventory, pending }, rng);
      await commitLifeCheck(b, pending, roll);
    }
    const now = db.events.slice(from);
    out.push({
      player,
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

async function one(visit: Visit): Promise<Played[]> {
  db = nightOut(visit.location);
  fixDice(visit, 0);
  const b = await loadLife(CAMPAIGN_ID);
  const at = resolvePosition(visit.location)!;
  const actor = actorFor(b.character, {
    vitals: b.vitals,
    inventory: b.inventory,
    districtKey: at.districtKey,
  });
  const t: Table = {
    you: {
      name: b.character.character.handle ?? b.character.character.name,
      role: b.character.character.role,
      skills: Object.fromEntries(actor.skills.map((s) => [s.skillId, s.level])),
      untrained: "Any other printed Cyberpunk RED Skill can still be tried, by its id.",
      carrying: b.inventory.map((x) => x.item_id),
    },
    actor,
    contacts: b.npcs.map((n) => {
      const d = n.data as { role?: string; standing?: string; tie?: string | null };
      return {
        id: n.npc_id!,
        name: n.name,
        role: d.role,
        standing: d.standing,
        ...(d.tie && { tie: d.tie }),
        feelsAboutThem: n.disposition,
      };
    }),
    venue: eveningVenue(visit.location)!,
    place: [dossierForPrompt(at.placeKey, at.districtKey)?.text ?? ""].filter(Boolean),
    cash: b.vitals.eurobucks,
    minutes: 0,
    where: "",
    tonight: [],
    remembered: {},
    feelings: {},
  };
  const out: Played[] = [];
  for (const [i, player] of visit.says.slice(0, TURNS).entries()) {
    const rng = fixDice(visit, i);
    const r = await oneGmTurn(
      t,
      player,
      async (packet) =>
        turnSchema.parse(
          (
            await generateObject({
              model: provider("review")(MODEL),
              schema: turnSchema,
              system: ONE_GM,
              prompt: JSON.stringify(packet),
            })
          ).object,
        ),
      rng,
    );
    out.push({
      player,
      parts: r.parts,
      rolls: r.rolled ? [r.rolled] : [],
      cost: r.cost - r.found,
      minutes: r.minutes,
      notes: [
        "after: " + r.after,
        ...(r.stakes ? ["stakes: " + JSON.stringify(r.stakes)] : []),
        ...r.refused.map((x) => "refused: " + x),
        ...(i === Math.min(TURNS, visit.says.length) - 1
          ? ["remembered: " + JSON.stringify(t.remembered)]
          : []),
      ],
    });
  }
  return out;
}

const GMS = { evening, life, one };
const practice = PRACTICE.filter((v) => v.id === process.env["VISIT"]);
for (const visit of practice.length ? practice : VISITS)
  for (const [name, play] of Object.entries(GMS)) {
    const wanted =
      (!process.env["VISIT"] || process.env["VISIT"] === visit.id) &&
      (!process.env["GMS"] || process.env["GMS"]!.split(",").includes(name));
    it.runIf((mode === "offline" || mode === "live") && wanted)(
      `${visit.id} · ${name}`,
      async () => {
        labelled(visit.id + "/" + name);
        try {
          const turns = await play(visit);
          expect(turns.length).toBeGreaterThan(0);
          for (const t of turns) expect(t.parts.join("").trim()).not.toBe("");
          mkdirSync(OUT, { recursive: true });
          writeFileSync(
            join(OUT, `${mode}-${visit.id}-${name}.json`),
            JSON.stringify(turns, null, 2),
          );
          if (mode === "offline") {
            expect(turns.some((t) => t.rolls.length > 0)).toBe(true);
            if (name !== "evening" || visit.id === "money")
              expect(turns.some((t) => t.parts.length > 1)).toBe(true);
          }
        } finally {
          Math.random = random;
          if (mode === "live")
            console.log(visit.id, name, "calls", rows().length, "spent $" + spent().toFixed(3));
        }
      },
      600_000,
    );
  }
