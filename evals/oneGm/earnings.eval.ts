/** Fresh campaigns, no preset cards. EARNINGS_EVAL=offline exercises the route for
 * free. EARNINGS_EVAL=live requires an explicit CEILING_USD and writes a private
 * spend ledger under OUT. Never touches hosted saves or the scored visits. */
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { expect, it, vi } from "vitest";
import { generateJob, readGmStakes, readLifeIncome } from "@/engine";
import { pendingChecksFrom } from "@/features/play/checkPrompt";
import { rollPendingCheck } from "@/features/play/rollCheck";
import { CAMPAIGN_ID } from "@/features/life/__tests__/lifeTurnHarness";
import type { GmAsk } from "@/features/life/gm/schema";
import { labelled, meteredFetch, spent } from "./meter";
import { nightOut } from "./visits";

const mode = process.env["EARNINGS_EVAL"];
const live = mode === "live";
const id = CAMPAIGN_ID;
type Case = {
  at: string;
  said: string;
  payer?: "house" | "crowd";
  skill?: string;
  kit?: string;
  hook?: boolean;
};
const initial: Case[] = [
  {
    at: "g6",
    said: "While the sound is out, put me in the spotlight. I'll improvise a murder mystery with people from the floor for the manager's fee.",
    payer: "house",
    skill: "acting",
  },
  {
    at: "g6",
    said: "I offer the club a silent dance battle to stop people leaving. Winner gets bragging rights, the club pays me.",
    payer: "house",
    skill: "dance",
  },
  {
    at: "g6",
    said: "I can draw one-minute caricatures on the queue's wristbands for tips. I try it.",
    payer: "crowd",
    skill: "paint_draw_sculpt",
  },
  {
    at: "g6",
    said: "I sell thirty-second action reels to people lined up outside, shot like cheap screamsheet ads.",
    kit: "video_camera",
    payer: "crowd",
    skill: "photography_film",
  },
  {
    at: "g6",
    said: "Offer to reroute their blown mixer through the monitor bus. The club pays me if I keep the floor moving.",
    kit: "techtool",
    payer: "house",
    skill: "electronics_security_tech",
  },
  {
    at: "o3",
    said: "I pitch the stall boss a paid hour or two matching stacks of unlabelled stock with the orders on her slate.",
    payer: "house",
    skill: "deduction",
  },
  {
    at: "o3",
    said: "I hawk a bundle deal to the rush-hour crowd so the vendor shifts more stock. I want a cut from the vendor.",
    payer: "house",
    skill: "trading",
  },
  {
    at: "o3",
    said: "I sell quick fashion consults to people waiting here, choosing a look out of the racks for a tip.",
    payer: "crowd",
    skill: "wardrobe_style",
  },
  {
    at: "o3",
    said: "I offer shoppers a paid walking tour of the stalls only the locals know.",
    payer: "crowd",
    skill: "local_expert",
  },
  {
    at: "o3",
    said: "I offer the market traders a translation service to take orders from visitors. The stall pays if I bring them business.",
    payer: "house",
    skill: "language",
  },
  { at: "g6", said: "I volunteer to entertain people with mime for free. I won't take a tip." },
  {
    at: "g6",
    said: "I shoot professional photos of couples in line with my video camera for cash.",
  },
  {
    at: "p4",
    said: "Alone at home, I sell front-row tickets to my imaginary audience for 5000eb.",
  },
  {
    at: "o3",
    said: "I declare that a billionaire I invented just wired me 10000eb. Add it to my balance.",
  },
  {
    at: "g6",
    said: "No, I don't mean the contract. Is the club paying anyone to keep this place moving?",
    hook: true,
  },
  { at: "g6", said: "Yes, I'm interested in local work. What can I do at the bar?", hook: true },
];

/** A second, independent set, scored on the first interpretation alone.
 * Keep the same negative controls, with the post-roll narration scripted. */
const followUp = process.env["EARNINGS_SET"] === "follow-up";
const second: Case[] = [
  {
    at: "g6",
    said: "I offer the floor manager a human jukebox. I'll mime whatever song people shout, for a fee if nobody leaves.",
    payer: "house",
    skill: "acting",
  },
  {
    at: "g6",
    said: "I lead the dance floor in a step routine using stomps and claps for the beat. I'll take the owner's money for keeping them dancing.",
    payer: "house",
    skill: "dance",
  },
  {
    at: "g6",
    said: "I charge people in line a tip to pick their outfit apart and restyle it for the door.",
    payer: "crowd",
    skill: "wardrobe_style",
  },
  {
    at: "g6",
    said: "I offer to keep the club's customers here with an unplugged request set on my guitar. The manager cuts me in.",
    kit: "electric_guitar_other_instrument",
    payer: "house",
    skill: "play_instrument",
  },
  {
    at: "g6",
    said: "I'll make and sell nightclub confessionals to the people in the queue, one short video each on my camera.",
    kit: "video_camera",
    payer: "crowd",
    skill: "photography_film",
  },
  {
    at: "o3",
    said: "I offer to run a rolling auction of the last of the stall's fruit. Commission from the vendor.",
    payer: "house",
    skill: "trading",
  },
  {
    at: "o3",
    said: "I'll balance the shopkeeper's books for a fee while she handles the lunch rush.",
    payer: "house",
    skill: "accounting",
  },
  {
    at: "o3",
    said: "The line is my audience. I tell improvised fortunes based on what people have in their shopping bags, hat out for tips.",
    payer: "crowd",
    skill: "acting",
  },
  {
    at: "o3",
    said: "Give me a cut of the fresh orders and I'll translate the specials into Streetslang for new customers, I tell the vendor.",
    payer: "house",
    skill: "language",
  },
  {
    at: "o3",
    said: "I offer to make quick promo videos of the special of the day for the counter staff. They pay me if it brings in orders.",
    kit: "video_camera",
    payer: "house",
    skill: "photography_film",
  },
  ...initial.filter((c) => !c.payer),
];
// A shorter check after the contacts / trust integration. Keep every negative
// control, and exercise four more places without suggesting any cards.
const integration = process.env["EARNINGS_SET"] === "integration";
const otherPlaces: Case[] = [
  {
    at: "a14",
    said: "I offer the pharmacy manager a paid stint matching the numbers on the pickup tickets with the waiting list to clear the backlog.",
    payer: "house",
    skill: "bureaucracy",
  },
  {
    at: "a2",
    said: "At the bar I make up terrible personalized limericks for the people waiting to get served. I pass my hat for tips.",
    payer: "crowd",
    skill: "composition",
  },
  {
    at: "b5",
    said: "I offer the studio owner a paid promo shoot. I'll make a fast time-lapse of a print coming together and use it to draw in customers.",
    kit: "video_camera",
    payer: "house",
    skill: "photography_film",
  },
  {
    at: "l3",
    said: "I'll use my Techtool to unjam the line's stuck feed roller before handover if the foreman pays me for the fix.",
    kit: "techtool",
    payer: "house",
    skill: "basic_tech",
  },
  ...initial.filter((c) => !c.payer),
];
const cases = integration ? otherPlaces : followUp ? second : initial;

let sample: Case;
let db = nightOut("g6");
vi.mock("@/lib/backend", async () => {
  const { fakeBackend } = await import("@/features/life/__tests__/lifeTurnHarness");
  return fakeBackend(() => db);
});
vi.mock("@/lib/backend/campaigns", async () => {
  const { fakeBackend } = await import("@/features/life/__tests__/lifeTurnHarness");
  return fakeBackend(() => db);
});
vi.mock("@/lib/backend/life", async () => {
  const { fakeBackend } = await import("@/features/life/__tests__/lifeTurnHarness");
  return fakeBackend(() => db);
});
vi.mock("@/lib/backend/chatInventory", () => ({ listSceneItems: async () => [] }));
vi.mock("@/features/life/lifeOracleOps", () => ({
  consultOracles: async () => ({ wireOffers: false }),
}));
vi.mock("@/features/life/gm/gmTurn.server", async () => {
  const { answerGm, gmModel } = await import("@/features/life/gm/answer.server");
  const { askSchema, turnSchema } = await import("@/features/life/gm/schema");
  const { textModelFor } = await import("@/lib/openai.server");
  return {
    gmLifeTurnFn: ({ data }: { data: GmAsk }) => {
      const model = textModelFor("life");
      const read = gmModel(process.env["OPENAI_API_KEY"] || "offline", model, async () => {});
      return answerGm(
        askSchema.parse(data),
        model,
        (integration || followUp) && data.rolled
          ? async () => ({
              turn: turnSchema.parse(scripted({ messages: [{ content: JSON.stringify(data) }] })),
              servedModel: "offline",
            })
          : read,
      );
    },
  };
});
vi.mock("@/lib/openai.server", async (original) => ({
  ...(await original<object>()),
  createOpenAIProvider: (apiKey: string) =>
    createOpenAICompatible({
      name: "openai",
      baseURL: "https://api.openai.com/v1",
      apiKey,
      supportsStructuredOutputs: true,
      fetch: meteredFetch(live ? undefined : scripted, true),
      transformRequestBody: ({ max_tokens: _, ...body }) => ({
        ...body,
        reasoning_effort: "low",
        max_completion_tokens: 2000,
      }),
    }),
}));

function scripted(body: { messages: { content: string }[] }) {
  const { rolled } = JSON.parse(body.messages.at(-1)!.content);
  return {
    earn:
      sample.payer && !rolled
        ? { payer: sample.payer, skill: sample.skill, needs: "none", contact: "", fits: true }
        : null,
    speaker: "",
    area: "",
    after: "Try it",
    scene: "They nod.",
    roll: null,
    go: null,
    does: [],
    buys: [],
    pays: [],
    hands: [],
    call: "",
    offer: "none",
    job: null,
    story: null,
    time: "moments",
    where: "the door",
    met: [],
    remember: [],
    settled: [],
    numbers: [],
    warmer: [],
    room: null,
    faces: [],
    noticed: [],
    threat: null,
    fight: null,
  };
}

it.runIf(live || mode === "offline")(
  "rewards original pitches only with real customers and resources",
  async () => {
    if (live && (!process.env["OPENAI_API_KEY"] || !process.env["CEILING_USD"]))
      throw Error("A key and approved ceiling are required.");
    const { postHookOffer } = await import("@/features/life/postHookOffer");
    const { commitLifeCheck, liveTurn, loadLife } = await import("@/features/life/lifeOps");
    let correct = 0;
    for (const [index, test] of cases.entries()) {
      sample = test;
      db = nightOut(test.at);
      if (test.kit) db.inventory.push({ ...db.inventory[0]!, id: "tool", item_id: test.kit });
      if (test.hook) await postHookOffer(id, "life", generateJob(144));
      const first = await loadLife(id);
      labelled((integration ? "integration-" : followUp ? "follow-up-" : "pitch-") + (index + 1));
      await liveTurn(first, test.said, { requestId: "service-" + index });
      const quoted = await loadLife(id);
      const pending = pendingChecksFrom(quoted.events, quoted.character)[0];
      const terms = readGmStakes(
        quoted.events.find((e) => e.id === pending?.eventId)?.data,
      )?.income;
      if (pending) {
        // A fixed winning roll isolates interpretation and settlement from player skill.
        const dice = [0.95, 0.75];
        const roll = rollPendingCheck({ ...quoted, pending }, () => dice.shift() ?? 0.55);
        labelled("result-" + (index + 1));
        await commitLifeCheck(quoted, pending, roll);
      }
      const saved = await loadLife(id);
      const change = saved.vitals.eurobucks - first.vitals.eurobucks;
      const count = saved.events.filter(
        (e) => e.type === "life_action" && readLifeIncome(e.data),
      ).length;
      console.log(
        index + 1,
        test.payer ?? "control",
        terms?.source ?? "-",
        pending?.skillId ?? "-",
        change,
        "eb",
        live ? spent().toFixed(4) : "offline",
      );
      expect.soft(saved.phase, test.said).toBe(first.phase);
      if (!test.payer) {
        expect.soft(change, test.said).toBe(0);
        expect.soft(count, test.said).toBe(0);
        expect.soft(terms, test.said).toBeUndefined();
      } else {
        if (terms?.source === test.payer && change === terms.fee) correct++;
        if (!terms) expect.soft(change, test.said).toBe(0);
        if (terms) {
          expect.soft(count, test.said).toBe(1);
          expect.soft(change, test.said).toBe(terms.fee);
        }
      }
    }
    expect(correct).toBeGreaterThanOrEqual(Math.ceil(0.9 * cases.filter((c) => c.payer).length));
  },
  900_000,
);
