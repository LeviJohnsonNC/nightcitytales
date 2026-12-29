/**
 * How soon the trouble of the friend, the fixer and the ripperdoc comes, over six hundred made-up campaigns: the real cast, the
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

it("comes to the friend, then the fixer, then the ripperdoc, and is over in good time", async () => {
  const RUNS = 600;
  const ROLES = ["friend", "fixer", "ripperdoc"] as const;
  const started = ROLES.map((): number[] => []);
  const over = ROLES.map((): number[] => []);
  for (let seed = 1; seed <= RUNS; seed += 1) {
    vi.spyOn(Math, "random").mockImplementation(seededRng(seed));
    db = freshDb({ day: 1, location: "g6" });
    db.character = madeCharacter({ seed });
    const { situations } = await loadLife(CAMPAIGN_ID);
    const first = ROLES.map(() => Infinity);
    const last = ROLES.map(() => Infinity);
    for (let day = 1; day <= 40 && last.includes(Infinity); day += 1) {
      const live = day === 1 ? situations : (db.situations as unknown as LifeSituation[]);
      const memories = db.events.filter((e) => e.type === "people_remember");
      await runWorldTick({
        ...{ campaignId: CAMPAIGN_ID, day, minute: 540, npcs: db.npcs, situations: live },
        people: peopleRemember({ memories, events: [], npcs: db.npcs, dead: [] }),
        eurobucks: 500,
      });
      for (const [i, role] of ROLES.entries()) {
        const npc = db.npcs.find((n) => castMemberFrom(n)?.role === role)!;
        const { arc, state } = arcPersonFor(npc, CAMPAIGN_ID)!;
        if (state.stage) first[i] = Math.min(first[i]!, day);
        if (arcDone(arc, state)) last[i] = Math.min(last[i]!, day);
      }
    }
    ROLES.forEach((_, i) => {
      started[i]!.push(first[i]!);
      over[i]!.push(last[i]!);
    });
  }
  const by = (all: number[], day: number) => all.filter((d) => d <= day).length / RUNS;
  if (process.env["SEE_PACE"])
    for (const [i, role] of ROLES.entries())
      for (const [what, all] of [
        ["starts", started[i]!],
        ["is over", over[i]!],
      ] as const) {
        const days = [...all].sort((a, b) => a - b);
        const at = [0, 0.1, 0.5, 0.9, 1].map((p) => days[Math.floor(p * (RUNS - 1))]);
        console.log(role, what, at.join(" "));
      }
  expect(Math.max(...started[0]!)).toBeLessThanOrEqual(3);
  expect(by(over[0]!, 15)).toBeGreaterThanOrEqual(0.9);
  expect(Math.max(...started[1]!)).toBeLessThanOrEqual(8);
  expect(by(over[1]!, 20)).toBeGreaterThanOrEqual(0.9);
  expect(Math.max(...started[2]!)).toBeLessThanOrEqual(12);
  expect(by(over[2]!, 24)).toBeGreaterThanOrEqual(0.9);
});
