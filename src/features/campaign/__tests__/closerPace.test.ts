/**
 * How soon a friend's own trouble comes, over six hundred made-up campaigns: the real cast, the
 * real first day and the real world tick, with nobody playing. Only the database is a stand-in.
 */
import { expect, it, vi } from "vitest";
import { arcDone, seededRng, type LifeSituation } from "@/engine";
import { arcPersonFor } from "../arcs";
import { castMemberFrom } from "../castSeeding";
import { madeCharacter } from "./startingCharacter";
import { CAMPAIGN_ID, freshDb, type Db } from "@/features/life/__tests__/lifeTurnHarness";
import { peopleRemember } from "../people";

let db: Db = freshDb();
const backend = vi.hoisted(() => async () => {
  const { fakeBackend } = await import("@/features/life/__tests__/lifeTurnHarness");
  return fakeBackend(() => db);
});
vi.mock("@/lib/backend", () => backend());
vi.mock("@/lib/backend/campaigns", () => backend());
vi.mock("@/lib/backend/life", () => backend());
vi.mock("@/lib/backend/chatInventory", () => ({ listSceneItems: async () => [] }));
const { loadLife } = await import("@/features/life/lifeOps");
const { runWorldTick } = await import("../worldTick");

vi.setConfig({ testTimeout: 120_000 });

it("starts by the third day every time, and is over by the fifteenth nine times in ten", async () => {
  const RUNS = 600;
  const started: number[] = [];
  const over: number[] = [];
  for (let seed = 1; seed <= RUNS; seed += 1) {
    vi.spyOn(Math, "random").mockImplementation(seededRng(seed));
    db = freshDb({ day: 1, location: "g6" });
    db.character = madeCharacter({ seed });
    const { situations } = await loadLife(CAMPAIGN_ID);
    let [first, last] = [Infinity, Infinity];
    for (let day = 1; day <= 25 && last === Infinity; day += 1) {
      const live = day === 1 ? situations : (db.situations as unknown as LifeSituation[]);
      const memories = db.events.filter((e) => e.type === "people_remember");
      await runWorldTick({
        ...{ campaignId: CAMPAIGN_ID, day, minute: 540, npcs: db.npcs, situations: live },
        people: peopleRemember({ memories, events: [], npcs: db.npcs, dead: [] }),
        eurobucks: 500,
      });
      const npc = db.npcs.find((n) => castMemberFrom(n)?.role === "friend")!;
      const { arc, state } = arcPersonFor(npc, CAMPAIGN_ID)!;
      if (state.stage) first = Math.min(first, day);
      if (arcDone(arc, state)) last = day;
    }
    started.push(first);
    over.push(last);
  }
  console.log("started", Math.max(...started), "over", over.sort((a, b) => a - b)[RUNS * 0.9]);
  expect(Math.max(...started)).toBeLessThanOrEqual(3);
  expect(over.filter((d) => d <= 15).length).toBeGreaterThanOrEqual(RUNS * 0.9);
});
