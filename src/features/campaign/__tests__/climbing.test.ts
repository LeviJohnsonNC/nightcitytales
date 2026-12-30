/** Points, Ranks and cards, written down over an in-memory save that keeps the rules the
 * database does. What they come to is `engine/__tests__/climb.test.ts`. */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { attackEventData, type CardId } from "@/engine";
import type { AwardImprovementPointsPayload, CampaignEvent } from "@/lib/backend";
import { CAMPAIGN_ID, freshDb, type Db } from "@/features/life/__tests__/lifeTurnHarness";

let db: Db = freshDb();
const backend = vi.hoisted(() => async () => {
  const { fakeBackend } = await import("@/features/life/__tests__/lifeTurnHarness");
  return fakeBackend(() => db);
});
vi.mock("@/lib/backend", () => backend());
const api = await import("@/lib/backend");
const { loadClimbing, takeCard } = await import("../climbing");

const add = (type: string, data: unknown = {}) =>
  db.events.push({
    ...{ id: `row-${db.events.length}`, campaign_id: CAMPAIGN_ID, summary: type, beat_id: null },
    ...{ seq: (db.events.at(-1)?.seq ?? 0) + 1, type, data, created_at: "" },
  } as unknown as CampaignEvent);
const settle = () => {
  add("mission_started");
  add("job_settled", { noticed: {}, day: 3 });
};
/** The way it is between jobs: put away, so the next one can be paid for. */
const away = () => void (db.campaign.ip_awarded = null);
const all = (type: string) => db.events.filter((e) => e.type === type);
const load = () => loadClimbing(CAMPAIGN_ID);
const owed = async () => (await load()).hand.owed.map((d) => d.rank);

beforeEach(() => {
  db = freshDb();
  Object.assign(db.character.character, { role: "fixer" });
  db.character.roleAbility = { rank: 4, ability_id: "operator" } as never;
  vi.restoreAllMocks();
});

describe("a job that is over", () => {
  it("is paid for once, brings the Rank, and puts two cards on the table", async () => {
    settle();
    const first = await load();
    expect(first).toMatchObject({
      changed: true,
      ranks: [5],
      climb: { rank: 5, points: expect.any(Number) },
    });
    expect(first.last!.lines[0]).toEqual({ says: "You saw the job through", ip: 20 });
    expect(first.hand.owed).toHaveLength(1);
    expect(db.character.finance!.improvement_points).toBe(first.last!.ip);
    const again = await load();
    expect(again).toEqual({ ...first, changed: false });
    expect(all("ip_awarded")).toHaveLength(1);
    expect(all("role_rank_raised")).toHaveLength(1);
  });

  it("gives two tabs one between them", async () => {
    settle();
    const both = await Promise.all([load(), load()]);
    expect(all("ip_awarded")).toHaveLength(1);
    expect(all("role_rank_raised")).toHaveLength(1);
    expect(both[0]!.climb).toEqual(both[1]!.climb);
  });

  it("is finished by the next look when a write is lost halfway", async () => {
    settle();
    vi.spyOn(api, "commitIpAward").mockRejectedValueOnce(new Error("offline"));
    await expect(load()).rejects.toThrow("offline");
    expect(all("ip_awarded")).toHaveLength(0);
    vi.spyOn(api, "spendIpOnRoleRank").mockRejectedValueOnce(new Error("offline"));
    await expect(load()).rejects.toThrow("offline");
    expect(all("ip_awarded")).toHaveLength(1);
    expect(await load()).toMatchObject({ climb: { rank: 5 }, ranks: [5] });
    expect(await owed()).toEqual([5]);
  });

  it("is worth ten to somebody who died on it, and no Rank", async () => {
    add("mission_started");
    db.campaign.status = "lost";
    expect(await load()).toMatchObject({ last: { ip: 10 }, over: true, ranks: [] });
    await load();
    expect(all("ip_awarded")).toHaveLength(1);
  });

  it("can be put away before it was paid for, and is paid for all the same", async () => {
    settle();
    away();
    db.campaign.phase = "life";
    expect(await load()).toMatchObject({ climb: { rank: 5 } });
  });
});

describe("a life with no job in it", () => {
  it("earns nothing, however long it goes on", async () => {
    settle();
    await load();
    away();
    for (let day = 0; day < 30; day += 1) {
      db.campaign.day += 1;
      add("life_action");
      add("skill_check", { skill_id: "persuasion", success: true });
      await load();
    }
    expect(all("ip_awarded")).toHaveLength(1);
  });

  it("is worth nothing to die in, either", async () => {
    db.campaign.status = "lost";
    expect(await load()).toMatchObject({ last: null, changed: false });
  });
});

describe("picking one", () => {
  it("is for good, once, and only off the table", async () => {
    settle();
    const { hand } = await load();
    const [one, two] = hand.owed[0]!.cards;
    const other = (["next", "slip_away", "heads_up"] as CardId[]).find(
      (id) => id !== one.id && id !== two.id,
    )!;
    await expect(takeCard(CAMPAIGN_ID, 5, other)).rejects.toThrow("not one of the two");
    await Promise.all([takeCard(CAMPAIGN_ID, 5, one.id), takeCard(CAMPAIGN_ID, 5, two.id)]);
    expect(all("card_taken")).toHaveLength(1);
    await takeCard(CAMPAIGN_ID, 5, two.id);
    const after = (await load()).hand;
    expect(after.taken).toHaveLength(1);
    expect(after.owed).toEqual([]);
    expect(after.next!.cards.map((c) => c.id)).not.toContain(one.id);
    expect(after.next!.cards.map((c) => c.id)).not.toContain(two.id);
  });

  it("can wait while they go on playing, and nothing on the table moves", async () => {
    settle();
    const before = (await load()).hand.owed;
    away();
    for (let i = 0; i < 6; i += 1) {
      add(
        "attack",
        attackEventData({
          ...{ attacker: "V", target: "a ganger", hit: true, margin: 1 },
          ...{ playerAttack: true, attackStyle: "melee" },
        }),
      );
      add("skill_check", { skill_id: "stealth", success: true });
    }
    settle();
    const { hand } = await load();
    expect(hand.owed[0]).toEqual(before[0]);
  });
});

describe("a campaign from before", () => {
  it("opens as it was, with what its points come to, one pick after another", async () => {
    // Judged by a model, spent on Skills since, and nothing bought.
    add("ip_awarded", { award: { ip: 60, source: "group" }, playstyles: {}, kind: "life", day: 9 });
    add("ip_awarded", { award: { ip: 40, source: "group" }, playstyles: {} });
    db.character.finance!.improvement_points = 7;
    const now = await load();
    expect(now).toMatchObject({ last: null, climb: { rank: 6, began: 4, points: 100 } });
    expect(await owed()).toEqual([5, 6]);
    expect(db.character.finance!.improvement_points).toBe(7);
    await takeCard(CAMPAIGN_ID, 5, now.hand.owed[0]!.cards[0].id);
    expect(await owed()).toEqual([6]);
  });

  it("never takes a Rank away from somebody who paid for one", async () => {
    db.character.roleAbility!.rank = 6;
    add("role_rank_raised", { ability_id: "operator", from_rank: 4, to_rank: 5, cost: 300 });
    add("role_rank_raised", { ability_id: "operator", from_rank: 5, to_rank: 6, cost: 360 });
    expect(await load()).toMatchObject({ climb: { rank: 6, points: 80 }, changed: false });
    expect(await owed()).toEqual([5, 6]);
  });

  it("keeps the Rank when they start over, and lets them pick again", async () => {
    db.character.roleAbility!.rank = 7;
    expect(await load()).toMatchObject({
      climb: { rank: 7, began: 7, next: { rank: 8 } },
      changed: false,
    });
    expect(await owed()).toEqual([5, 6, 7]);
  });
});

describe("the last five Roles", () => {
  it("are owed the card for the Rank they have", async () => {
    Object.assign(db.character.character, { role: "nomad" });
    db.character.roleAbility = { rank: 4, ability_id: "moto" } as never;
    settle();
    expect(await load()).toMatchObject({
      climb: { rank: 5 },
      hand: { owed: [{ rank: 5, cards: [{ id: "get_in" }, {}] }], waiting: 0 },
    });
  });
});

/** The last migration that defines this function — the one that is deployed. */
function newestDefinitionOf(fn: string): string {
  const dir = join(process.cwd(), "supabase/migrations");
  let body: string | null = null;
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    const sql = readFileSync(join(dir, file), "utf8");
    const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${fn}`);
    if (start === -1) continue;
    const end = sql.indexOf("$$;", start);
    if (end !== -1) body = sql.slice(start, end);
  }
  if (!body) throw new Error(`No migration defines ${fn}.`);
  return body;
}

describe("award_improvement_points reads the payload the client sends", () => {
  // Every key of the type, so renaming one there is a type error here.
  const sent: Record<keyof AwardImprovementPointsPayload, true> = {
    campaign_id: true,
    kind: true,
    ip: true,
    summary: true,
    data: true,
    expected_last_award_seq: true,
  };

  it("reads exactly those keys", () => {
    const body = newestDefinitionOf("award_improvement_points");
    const read = new Set([...body.matchAll(/payload\s*->>?\s*'([a-z_]+)'/g)].map((m) => m[1]));
    expect([...read].sort()).toEqual(Object.keys(sent).sort());
  });

  it("writes the award as the ledger type the engine reads back", () => {
    expect(newestDefinitionOf("award_improvement_points")).toContain("'ip_awarded'");
  });
});
