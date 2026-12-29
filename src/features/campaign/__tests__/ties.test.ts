/**
 * The player's own people knowing each other, on a campaign the game started itself: what gets
 * about, what it does, and putting two of them right. Only the database is a stand-in.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { seededRng, tiesOf, type CastRole, type Tie } from "@/engine";
import { LEDGER_EVENTS, readWordTravelled } from "@/engine/ledger";
import { castMemberFrom } from "../castSeeding";
import { noteCloser } from "../closer";
import { HOME_VISIT } from "../homeGuests";
import { knowsLines, lastHeard, tiesForGm, wordToday } from "../ties";
import { madeCharacter } from "./startingCharacter";
import { CAMPAIGN_ID, freshDb, type Db } from "@/features/life/__tests__/lifeTurnHarness";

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

const DAY = 5;
const load = () => loadLife(CAMPAIGN_ID);
const row = (role: CastRole) => db.npcs.find((n) => castMemberFrom(n)?.role === role)!;
const all = tiesOf(CAMPAIGN_ID);
const [close, bad] = [all.find((t) => !t.bad)!, all.find((t) => t.bad)!];
const pair = (tie: Tie) => [row(tie.between[0]), row(tie.between[1])] as const;
/** Enough between them and the player to have got to one step or another. */
const been = async (role: CastRole, step: "trust" | "bleed") => {
  const had = step === "trust" ? ["word", "secret"] : ["word", "secret", "job", "fight", "evening"];
  for (const moment of had as "word"[])
    await noteCloser(CAMPAIGN_ID, { who: row(role).npc_id!, day: DAY - 1, moment }, row(role).name);
  await load();
};
/** Everything there is to hear, a day at a time, until nobody has anything new. */
async function overDays() {
  const heard = [];
  for (let day = DAY; day < DAY + 20; day++) {
    const { closer, ties } = await load();
    const word = await wordToday({ campaignId: CAMPAIGN_ID, day, closer, ties });
    if (!word) break;
    heard.push(word);
  }
  return heard;
}
const goodEvening = (role: CastRole, day: number) =>
  db.events.push({
    ...({} as (typeof db.events)[number]),
    ...{ id: `visit-${role}-${day}`, seq: 5000 + day, campaign_id: CAMPAIGN_ID, type: HOME_VISIT },
    ...{ summary: "", data: { npcKey: row(role).npc_id!, what: "warmer", day } },
  });

beforeEach(async () => {
  vi.spyOn(Math, "random").mockImplementation(seededRng(2045));
  db = freshDb({ day: DAY, location: "g6" });
  db.character = madeCharacter();
  await load();
});

describe("who knows who", () => {
  it("is not said until one of the two trusts the player, and then on both their pages", async () => {
    const [a, b] = pair(close);
    const before = await load();
    expect([a, b].flatMap((n) => knowsLines(before.ties, n, true))).toEqual([]);
    expect(tiesForGm(before.ties, a)).toEqual([]);
    await been(close.between[0], "trust");
    const { ties } = await load();
    for (const [npc, other] of [
      [a, b],
      [b, a],
    ] as const) {
      const line = knowsLines(ties, npc, true).find((k) => k.who === other.npc_id)!;
      expect(line).toMatchObject({ bad: false, hint: null });
      expect(tiesForGm(ties, npc).join(" ")).toContain(other.name);
      expect(tiesForGm(ties, npc).join(" ")).not.toMatch(/\d/);
    }
  });

  it("is over once one of them is dead and somebody else has the chair", async () => {
    await been(close.between[0], "trust");
    const [a, b] = pair(close);
    db.npcs.push({ ...structuredClone(b), id: "next", npc_id: "next", name: "Somebody New" });
    b.status = "dead";
    const { ties } = await load();
    expect(knowsLines(ties, a, true).filter((k) => k.who === b.npc_id)).toEqual([]);
  });
});

describe("what gets about", () => {
  it("reaches a friend of theirs once, and does them good", async () => {
    const [, b] = pair(close);
    const was = b.disposition;
    await been(close.between[0], "bleed");
    const heard = await overDays();
    const theirs = heard.filter((h) => h.who === b.npc_id && h.about === pair(close)[0].npc_id);
    expect(theirs).toMatchObject([{ what: "bleed", by: 1 }]);
    expect(b.disposition).toBeGreaterThanOrEqual(was);
    expect(new Set(heard.map((h) => h.day)).size).toBe(heard.length);
    const { ties } = await load();
    expect(lastHeard(ties, b)!.says).toBeTruthy();
    expect(await overDays()).toEqual([]);
    const rows = db.events.filter((e) => e.type === LEDGER_EVENTS.wordTravelled);
    expect(rows.map((e) => readWordTravelled(e.data))).toEqual(heard);
  });

  it("goes down badly with somebody who can't stand them, until the player puts it right", async () => {
    const [a, b] = pair(bad);
    b.disposition = 1;
    await been(bad.between[0], "bleed");
    const heard = await overDays();
    expect(heard.find((h) => h.who === b.npc_id && h.about === a.npc_id)).toMatchObject({ by: -1 });
    const line = async () => knowsLines((await load()).ties, b, true).find((k) => k.bad);
    expect((await line())!.hint).toContain("same day");
    // Not on two different days, and not the one of them.
    goodEvening(bad.between[0], 6);
    goodEvening(bad.between[1], 7);
    expect(await line()).toBeTruthy();
    goodEvening(bad.between[1], 6);
    expect(await line()).toBeUndefined();
    const after = await overDays();
    expect(after.filter((h) => h.what === "mended")).toHaveLength(2);
  });
});
