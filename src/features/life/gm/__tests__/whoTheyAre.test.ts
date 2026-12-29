/** What the Game Master is told about who somebody is: the player's own words, and their clothes. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IDENTITY_KEY, presetsFor, seededRng } from "@/engine";
import { storyOf } from "@/features/campaign/you";
import { useChargenStore, type ChargenState } from "@/features/chargen/store";
import { decide } from "@/features/creator/dice";
import { CARDS, lineNow, LINE_MAX, rewrite, unmarked } from "@/features/creator/readback";
import { ROLE_IDS } from "@/features/creator/roleCards";
import { ANSWERED } from "@/features/creator/scenes";
import { workAs } from "@/features/creator/answers";
import { PACKET_BUDGET } from "@/features/narration/packetBudget";
import { buildOpeningFacts } from "@/features/opening/openingContext";
import type { FullCharacter } from "@/lib/backend";
import { CAMPAIGN_ID, freshDb, makeCharacter, type Db } from "../../__tests__/lifeTurnHarness";
import type { GmAsk } from "../schema";

let db: Db = freshDb();
vi.mock("@/lib/backend", async () =>
  (await import("../../__tests__/lifeTurnHarness")).fakeBackend(() => db),
);
vi.mock("@/lib/backend/campaigns", async () =>
  (await import("../../__tests__/lifeTurnHarness")).fakeBackend(() => db),
);
vi.mock("@/lib/backend/life", async () =>
  (await import("../../__tests__/lifeTurnHarness")).fakeBackend(() => db),
);
vi.mock("@/lib/backend/chatInventory", () => ({ listSceneItems: async () => [] }));
let you: GmAsk["you"];
vi.mock("../gmTurn.server", async () => {
  const { answerGm } = await import("../answer.server");
  const { askSchema, turnSchema } = await import("../schema");
  const quiet = {
    ...{
      speaker: "",
      area: "",
      after: "a look",
      scene: "Nothing stirs.",
      roll: null,
      earn: null,
      go: null,
    },
    ...{ does: [], buys: [], pays: [], hands: [], call: "", offer: "none", job: null, story: null },
    ...{ time: "moments", where: "the door", met: [], remember: [], settled: [], numbers: [] },
    ...{ warmer: [], room: null, faces: [], noticed: [], threat: null, fight: null },
  };
  return {
    gmLifeTurnFn: ({ data }: { data: GmAsk }) => {
      const ask = askSchema.parse(data);
      you = ask.you;
      const turn = turnSchema.parse(quiet);
      return answerGm(ask, "test-model", async () => ({ turn, servedModel: "served" }));
    },
  };
});
vi.mock("@/features/campaign/oracles", async (original) => ({
  ...(await original<object>()),
  askOracle: vi.fn(async () => {}),
  answerPendingQuestion: vi.fn(async () => null),
  consultWire: vi.fn(async () => ({ offered: false })),
  consultStreet: vi.fn(async () => null),
  spendWire: vi.fn(async () => {}),
}));
const { liveTurn, loadLife } = await import("../../lifeOps");

const store = () => useChargenStore.getState();
const patch = (more: Partial<ChargenState>) => store().patch(more);
/** Somebody out of the creator, whole, with the dice answering everything. */
function made(roleId: string, seed: number): void {
  store().reset();
  patch({ method: "complete_package", castPlan: { seed, picks: {} } });
  const rng = seededRng(seed);
  for (const page of ANSWERED) {
    patch(decide(page, store(), rng).patch);
    if (page !== "role") continue;
    store().selectRole(roleId);
    patch(workAs(store(), presetsFor(roleId)[0]!.id));
  }
}
/** The way the creator will save them. */
function saved(): FullCharacter {
  const { lifepath, castPlan, sex, age, handle, roleId } = store();
  const base = makeCharacter();
  return {
    ...base,
    character: { ...base.character, handle, name: handle, role: roleId },
    lifepath: { general: { ...lifepath.general, castPlan, [IDENTITY_KEY]: { sex, age } } },
  } as unknown as FullCharacter;
}
const left = () =>
  CARDS.flatMap((card) => lineNow(card, store()) ?? [])
    .map(unmarked)
    .join(" ");
async function told(at?: string) {
  db = freshDb({ day: 1, ...(at && { location: at }) });
  db.character = saved();
  await liveTurn(await loadLife(CAMPAIGN_ID), "Look around.");
  return you;
}

beforeEach(() => made("medtech", 41));
describe("who they are", () => {
  it("is word for word what was read back to them, whoever the dice make", () => {
    let longest = 0;
    for (const roleId of ROLE_IDS)
      for (let seed = 1; seed < 12; seed += 1) {
        made(roleId, seed);
        const said = storyOf(saved())!;
        expect(said.startsWith(left()), `${left()}\n${said}`).toBe(true);
        expect(said).not.toMatch(/\*|undefined|null|[{}]/);
        longest = Math.max(longest, said.length);
      }
    expect(longest).toBeLessThan(PACKET_BUDGET.whoTheyAre);
  });

  it("reaches the Game Master in the player's own words, less what they struck out", async () => {
    expect((await told()).whoTheyAre).toContain(unmarked(lineNow("from", store())!));
    patch(rewrite(store(), "from", "I was never from anywhere."));
    patch(rewrite(store(), "night", null));
    const night = unmarked(lineNow("want", store())!);
    const { whoTheyAre } = await told();
    expect(whoTheyAre).toContain("I was never from anywhere.");
    expect(whoTheyAre).toContain(night);
    expect(whoTheyAre).not.toContain("came for");
  });

  it("is never cut, even with every line as long as a line can be", async () => {
    for (const card of CARDS) patch(rewrite(store(), card, "x".repeat(LINE_MAX)));
    const { whoTheyAre } = await told();
    expect(whoTheyAre).toMatch(/The way you carry yourself: .*[.]$/);
  });

  it("is in the first screen of the campaign too", async () => {
    await told();
    const { campaign, vitals, character } = await loadLife(CAMPAIGN_ID);
    const facts = buildOpeningFacts({ campaign, vitals, character, cast: [] });
    expect(facts.whoTheyAre).toBe(storyOf(saved()));
  });

  it("says what they have on, and how it goes down here", async () => {
    const wear = (outfit: string) => {
      const general = store().lifepath.general as Record<string, object>;
      patch({
        lifepath: {
          ...store().lifepath,
          general: { ...general, you: { ...general["you"], outfit } },
        },
      } as Partial<ChargenState>);
    };
    wear("nomad_leathers");
    expect((await told("v1")).wears).toBe("Nomad Leathers, just right for this place");
    expect((await told("n4")).wears).toBe("Nomad Leathers, and they stand out in here");
    expect((await told("g5")).wears).toBe("Nomad Leathers");
  });

  it("is not there for a character who was never asked", async () => {
    db = freshDb({ day: 1 });
    await liveTurn(await loadLife(CAMPAIGN_ID), "Look around.");
    expect(you).not.toHaveProperty("whoTheyAre");
    expect(you).not.toHaveProperty("wears");
  });
});
