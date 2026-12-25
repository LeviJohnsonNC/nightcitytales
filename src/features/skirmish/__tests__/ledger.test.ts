/** What a fight writes down: everything anybody lost, whatever took it off them. */
import { describe, expect, it, vi } from "vitest";
import { LEDGER_EVENTS, readAttackEventData, seededRng } from "@/engine";
import {
  act,
  gunOf,
  refusal,
  SHELF,
  standing,
  startSkirmish,
  youIn,
  type Fighter,
  type GunId,
  type Skirmish,
  type SkirmishAction,
} from "@/engine/skirmish";
import { anything } from "@/engine/skirmish/__tests__/fixtures";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { ledgerOf } from "../fightLedger";
import type { SavedFight } from "../fightState";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

const but = (s: Skirmish, id: string, with_: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...with_ } },
});
/** One turn, written down, with everybody called by their id. */
function told(before: Skirmish, action: SkirmishAction, seed = 1) {
  const { state: now, events } = act(before, action, seededRng(seed));
  const combatants = Object.fromEntries(
    Object.keys(now.fighters).map((name) => {
      const id = name === "you" ? "row" : name;
      return [id, { id, name, isPlayer: name === "you" }];
    }),
  );
  const from = {
    sp: 11,
    guns: youIn(before).guns.map((g) => ({
      id: g,
      name: g,
      loaded: null,
      magazine: 4,
      per: 1,
    })),
    was: youIn(before).loaded,
    rounds: [],
    grenades: [],
    injury: null,
  } satisfies SavedFight["from"];
  const rows = ledgerOf({
    campaignId: "c",
    live: { id: "e", state: { combatants }, data: {} } as unknown as LiveEncounter,
    from,
    before,
    now,
    events,
  });
  const blows = rows
    .filter((r) => r.type === LEDGER_EVENTS.attack)
    .map((r) => ({ ...readAttackEventData(r.data)!, summary: r.summary }));
  return { now, events, blows };
}
/** The club, with one of them in the open and a gun that will not miss much. */
function facing(gun: GunId, foe: Partial<Fighter> = {}, you: Partial<Fighter> = {}) {
  const s = startSkirmish("club", seededRng(4), "solo", gun);
  const [one] = standing(s, "them");
  const placed = but({ ...s, cover: {} }, one!.id, { tile: { col: 8, row: 5 }, ...foe });
  return { s: but(placed, "you", { tile: { col: 6, row: 5 }, ...you }), id: one!.id };
}

describe("what is written down", () => {
  it.each(SHELF)("is everything a %s takes off anybody, and never twice", (gun) => {
    const rng = seededRng(SHELF.indexOf(gun) + 5);
    let s = startSkirmish("club", rng, "solo", gun);
    for (let i = 0; i < 40 && !s.outcome; i++) {
      const foe = standing(s, "them").find((f) => !refusal(s, { kind: "shoot", targetId: f.id }));
      const action =
        i % 2 === 0 && foe ? ({ kind: "shoot", targetId: foe.id } as const) : anything(s, rng);
      const { now, events, blows } = told(s, action, i + 1);
      const healed = events.some((e) => ["patch", "mend", "raise"].includes(e.type));
      for (const f of Object.values(s.fighters)) {
        const lost = f.hp - now.fighters[f.id]!.hp;
        const said = blows
          .filter((b) => b.target === f.id && b.hit)
          .reduce((n, b) => n + ((b.hpBefore ?? 0) - (b.hpAfter ?? 0)), 0);
        if (!healed) expect(said, `${action.kind} on ${f.id}`).toBe(lost);
      }
      // And what it has done to the player's armor is the same in both places.
      const mine = blows.filter((b) => b.target === "you" && b.hit).at(-1);
      if (mine) expect(mine.spAfter).toBe(Math.max(0, 11 - now.tally.struck));
      s = now;
    }
  });
  it("says a gun that does no damage hit them, when it did", () => {
    const { s, id } = facing("air_pistol", { armor: 7 }, { aims: [20, 20] });
    const { blows } = told(s, { kind: "shoot", targetId: id }, 2);
    expect(blows).toHaveLength(1);
    expect(blows[0]).toMatchObject({ target: id, weapon: "air_pistol", hit: true });
    expect(blows[0]!.summary).toMatch(/hit\.$/);
  });
  it("names what is working on them, and who put it there", () => {
    const sick = { kind: "poison" as const, left: 2, by: "you" };
    const { s, id } = facing("dartgun", { sick });
    const { blows } = told(s, { kind: "end" });
    expect(blows.find((b) => b.target === id)).toMatchObject({
      weapon: "Poison",
      playerAttack: true,
      hit: true,
    });
  });
  it("says a shot out of an arm was that, and not the gun in their hand", () => {
    const { s, id } = facing("crossbow");
    const armed = { ...s, items: { popgun: 1 }, handy: 20 };
    const { blows } = told(armed, { kind: "item", what: "popgun", targetId: id });
    expect(blows[0]).toMatchObject({ target: id, weapon: gunOf("popgun").name });
    expect(blows[0]!.ammo).toBeNull();
  });
  it("has one row for everybody in a jet of fire", () => {
    const { s, id } = facing("flamethrower");
    const other = standing(s, "them")[1]!.id;
    const both = but(s, other, { tile: { col: 9, row: 5 } });
    const { blows } = told(both, { kind: "shoot", targetId: id });
    expect(blows.map((b) => b.target).sort()).toEqual([id, other].sort());
    expect(blows.every((b) => b.weapon === "flamethrower")).toBe(true);
    // One pull of the trigger, so one row says what came out of the tank.
    expect(blows.filter((b) => b.ammo)).toHaveLength(1);
  });
});
