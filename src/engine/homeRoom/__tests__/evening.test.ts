import { describe, it, expect } from "vitest";
import { homeSequenceEventData, readHomeSequence } from "@/engine/ledger";
import {
  HOME_PLANS,
  moveIn,
  onTheMat,
  groundOfHome,
  openAt,
  wallBetween,
  planOf,
  seatsFor,
  readGuests,
  cameIn,
  NO_GUESTS,
  rememberEvening,
  seatedNow,
  leaveTable,
  wentHome,
  welcomes,
  switchLights,
  type HomeSequence,
  type KeptGuests,
  type Cue,
  type Companion,
  type Spot,
  earn,
  buy,
  squareUp,
  type HomeRoom,
} from "..";

const now = { visit: 6, day: 25, minute: 1080, seed: "apt" };
const y = { key: "y", name: "Yuri", visitor: true } as const;
const s = { key: "s", name: "Sal", door: true } as const;
const visit: KeptGuests = { ...cameIn(NO_GUESTS, y, now), spare: { ...y, day: 20, lives: true } };
const together = (steps: Cue[], cast: Companion[] = [y]): HomeSequence => ({
  visit: now.visit,
  cast,
  steps,
});
const meal = together(
  [
    { kind: "welcome", keys: ["s"] },
    { kind: "dinner", host: true, keys: ["y", "s"] },
    { kind: "light", keys: [], lamp: { id: 2, on: false, was: true } },
  ],
  [y, s],
);
const stayed = rememberEvening(visit, meal, now, "flat");
const save = (k: KeptGuests) => readGuests(JSON.parse(JSON.stringify(k)));
const doing = (k: KeptGuests, kind: Cue["kind"]) =>
  rememberEvening(k, together([{ kind, keys: ["y"] }]), now, "flat");

describe("a shared evening", () => {
  it("remembers only the meal and the actual visitors, including after reload", () => {
    const kept = save(stayed);
    expect(kept.here).toHaveLength(1);
    expect(kept.people["s"]).toBeUndefined();
    expect(kept.people["y"]?.memories?.dinner).toEqual({ first: 25, last: 25 });
    expect(kept.evening?.left).toEqual({ bowls: 3 });
    expect(seatedNow(kept, now, "flat")?.people).toEqual([y, { key: "s", name: "Sal" }]);
    expect(kept.here[0]?.enjoyed).toEqual([]);
    expect(rememberEvening(kept, meal, now, "flat")).toEqual(kept);
    expect(seatedNow(kept, { ...now, visit: 8 }, "flat")).toBeUndefined();
    expect(seatedNow(kept, { ...now, minute: 1290 }, "flat")).toBeUndefined();
    expect(seatedNow(kept, { ...now, day: 26 }, "flat")).toBeUndefined();
    expect(seatedNow(kept, now, "new")).toBeUndefined();
    expect(rememberEvening(kept, meal, { ...now, visit: 8 }, "flat")).toBe(kept);
    expect(seatedNow(wentHome(kept, "y"), now, "flat")?.people).toEqual([
      { key: "s", name: "Sal" },
    ]);
    expect(leaveTable(kept).evening?.table).toBeUndefined();
    expect(leaveTable(kept).evening?.left).toEqual({ bowls: 3 });
  });
  it("resumes the actual show across a conversation, then clears the plates separately from the cards", () => {
    let k = save(doing(stayed, "watch"));
    k = save(doing(doing(k, "pause"), "comfort"));
    expect(k.evening?.table).toMatchObject({ kind: "watch", paused: true });
    expect(doing(k, "resume").evening?.table?.paused).toBeUndefined();
    k = save(doing(doing(k, "coffee"), "cards"));
    expect(k.evening?.left).toEqual({ cards: true, bowls: 3, cups: 2 });
    expect(doing(k, "wash").evening?.left).toEqual({ cards: true });
    expect(doing(k, "tidy").evening?.left).toBeUndefined();
    expect(doing(k, "stand").evening?.table).toBeUndefined();
    expect(doing(visit, "hug").people).toEqual(visit.people);
  });
  it("bounds touch by the existing relationship and a reciprocal response", () => {
    expect(welcomes("hug", { disposition: 0 })).toBe(false);
    expect(welcomes("comfort", { disposition: 2 })).toBe(true);
    expect(welcomes("hug", { disposition: -1 }, true)).toBe(false);
    expect(welcomes("handshake", { disposition: 0 })).toBe(true);
    expect(welcomes("close", { disposition: 1, trusted: true })).toBe(true);
  });
  it("can only switch an actual lamp and can stage the earlier light without changing the room", () => {
    const home = moveIn();
    const lamp = { ...home.items[0]!, id: 2, good: "sign_cat", on: true };
    const room = { ...home, items: [lamp] };
    const dark = switchLights(room, meal.steps);
    expect(dark.items[0]?.on).toBe(false);
    expect(switchLights(dark, meal.steps)).toBe(dark);
    expect(switchLights(dark, meal.steps, true)).toEqual(room);
    expect(switchLights(home, meal.steps)).toBe(home);
  });
  it("reads the closed ledger and drops invalid or out-of-order directions", () => {
    expect(readHomeSequence(homeSequenceEventData(meal))).toEqual(meal);
    for (const seq of [
      null,
      { steps: [] },
      { ...meal, cast: [y, y] },
      { ...meal, steps: meal.steps.slice(1) },
      together([{ kind: "hug", keys: [] }]),
      { ...meal, steps: [{ kind: "buy", keys: ["y"] }] },
      { ...meal, steps: [{ kind: "light", keys: [], lamp: { id: 1 } }] },
      together([{ kind: "hug", keys: ["other"] }]),
    ])
      expect(readHomeSequence({ homeSequence: seq })).toBeNull();
    const kept = readGuests({
      ...stayed,
      evening: {
        address: "flat",
        table: { people: [undefined] },
        left: { bowls: 900, cups: -1, cards: "no" },
      },
    });
    expect(kept.evening).toEqual({ address: "flat" });
    expect(kept.here).toEqual(stayed.here);
  });
});
describe("making room", () => {
  const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
  it.each(Object.keys(HOME_PLANS))(
    "seats up to four in %s, with separate reachable spots",
    (plan) => {
      const home = moveIn(plan);
      const start = onTheMat(home);
      const g = groundOfHome(home);
      for (const n of [3, 4]) {
        const all = seatsFor(home, Array(n).fill(start), [start])!;
        expect(all).toHaveLength(n);
        for (const d of all) {
          expect(openAt(g, d.stand)).toBe(true);
          expect(gap(d.way.at(-1)!, d.stand)).toBeCloseTo(0);
          expect(gap(start, d.at)).toBeGreaterThan(0.6);
          for (const other of all.filter((p) => p !== d)) {
            expect(gap(d.at, other.at)).toBeGreaterThan(0.54);
            expect(wallBetween(planOf(home.plan), d.at, other.at)).toBe(false);
          }
        }
      }
    },
  );
  it("saves both cushions and finds the third person floor space", () => {
    const room = earn(moveIn(), 12000);
    const b = buy(
      room,
      squareUp(room, { good: "sofa", turn: 2, x: 4.25, y: 1.25 }),
      {},
      { anywhere: true },
    );
    expect(b.ok).toBe(true);
    if (!b.ok) return;
    const home: HomeRoom = b.home;
    const all = seatsFor(home, Array(3).fill(onTheMat(home)), [], { seat: "sofa" })!;
    expect(all.filter((d) => d.item >= 0)).toHaveLength(2);
    expect(all[2]?.at.z).toBe(0);
    expect(seatsFor(home, Array(5).fill(onTheMat(home)), [])).toBeUndefined();
    expect(seatsFor(home, [onTheMat(home)], [], { screen: 568 })).toBeUndefined();
  });
});
