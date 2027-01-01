/** Run the actual guest director with instant arrivals. Only the GPU
 * walker is replaced so the full idle interval can run in a unit test. */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cameIn,
  moveIn,
  NO_GUESTS,
  sharedWith,
  type KeptGuests,
  type When,
} from "@/engine/homeRoom";
import { Guests, type Friend } from "../stage/guests/guests";
import { routineWords } from "../routineWords";
import type { Motion } from "../stage/guests/plan";
import type { Seen } from "../stage/stage";
import type { Person } from "../stage/person";

vi.mock("../stage/person", () => ({
  Person: class Instant {
    at = { x: 1, y: 1 };
    using: Motion | null = null;
    get tall() {
      return { at: this.at };
    }
    get holds() {
      return [this.at];
    }
    get doing() {
      return this.using;
    }
    become(_who: unknown, at: typeof this.at) {
      this.at = at;
      return true;
    }
    use(move: Motion) {
      this.using = move;
      this.at = move.at;
    }
    already(move: Motion) {
      this.use(move);
    }
    stop() {
      this.using = null;
    }
    update() {}
    nudge() {}
    clear() {}
    check() {}
    shove() {}
    goTo() {
      this.stop();
      return true;
    }
  },
}));

const when: When = { day: 6, minute: 480, visit: 4, seed: "our-place" };
const friend = {
  key: "y",
  name: "Yuri",
  who: "y",
  role: "friend",
  disposition: 3,
  trusted: true,
  face: null,
} as Friend;
const resident = {
  ...cameIn(NO_GUESTS, friend, when),
  spare: { key: "y", name: "Yuri", lives: true as const, day: 3 },
};

async function start(kept: KeptGuests = resident) {
  vi.stubGlobal("document", { activeElement: null });
  const seen = { mode: "live", guests: [] } as unknown as Seen;
  const { Person: Walker } = await import("../stage/person");
  const gl = {} as WebGL2RenderingContext;
  const player: Person = new Walker(gl, false);
  const all: KeptGuests[] = [];
  const host = {
    seen,
    gl,
    home: moveIn(),
    closed: false,
    person: player,
    set: (by: Partial<Seen>) => Object.assign(seen, by),
    company: { petFor: () => null },
    tell: vi.fn(),
    noise: vi.fn(),
    switchOn: vi.fn(),
    busyNow: vi.fn(),
    onPage: ([x, y]: [number, number, number]) => ({ x: x * 100, y: y * 100, metre: 100 }),
  };
  const guests = new Guests(
    host as unknown as ConstructorParameters<typeof Guests>[0],
    { friends: [friend], when, open: true, kept },
    false,
  );
  guests.kept = (k) => all.push(k);
  guests.news = vi.fn();
  guests.open();
  await Promise.resolve();
  return { host, guests, seen, all, player };
}
afterEach(() => vi.unstubAllGlobals());

describe("the resident's side of an invitation", () => {
  it("lets a housemate finish alone once, pauses while the player answers, and reopens on the next period", async () => {
    const { seen, guests, all, host, player } = await start();
    expect(guests.routine?.invite).toBe("coffee");
    expect(guests.inConversation).toBe(true);
    guests.live(1);
    expect(seen.guests[0]?.said).toBe(routineWords(guests.routine!).line);
    seen.guest = "y";
    guests.live(60);
    seen.guest = null;
    seen.locked = true;
    guests.live(60);
    seen.locked = false;
    const box = { matches: () => true, value: "I’ll join" };
    vi.stubGlobal("document", { activeElement: box });
    guests.live(60);
    box.value = "";
    expect(all).toEqual([]);
    expect(guests.routine?.invite).toBe("coffee");
    guests.live(45);
    expect(guests.routine).toBeUndefined();
    expect(guests.inConversation).toBe(false);
    expect(all).toHaveLength(1);
    const saved = all[0]!;
    expect(saved.people).toEqual(resident.people);
    expect(saved.here).toEqual(resident.here);
    expect(saved.spare?.finished?.day).toBe(6);
    expect(guests.news).not.toHaveBeenCalled();
    expect(host.switchOn).not.toHaveBeenCalled();
    expect(player.doing).toBeNull();
    const again = await start(saved);
    expect(again.guests.routine).toBeUndefined();
    again.guests.now({ when: { ...when, minute: 1100 } });
    again.guests.live(8);
    expect(again.guests.routine?.kind).toBe("dinner");
    expect(again.all).toEqual([]);
  });
  it("never writes shared credit for a decline or a handoff interrupted before sitting", async () => {
    const { guests, all } = await start();
    expect(guests.joinRoutine("someone-else")).toBe(false);
    expect(guests.joinRoutine("y")).toBe(true);
    guests.live(0.2);
    guests.interrupt();
    expect(all).toEqual([]);
    guests.live(6);
    guests.passRoutine("y");
    expect(guests.joinRoutine("y")).toBe(false);
    expect(all).toHaveLength(1);
    expect(all[0]?.people).toEqual(resident.people);
    expect(guests.news).not.toHaveBeenCalled();
  });
  it("uses the saved reply for the next manual interaction and gives nothing for playback", async () => {
    const { guests, all, player } = await start();
    const kept = sharedWith(resident, "y", "coffee", undefined, when);
    const watched = vi.fn();
    const scene = {
      seq: 20,
      people: [],
      action: { activity: "coffee" as const, with: "y", hosted: true as const },
      watched,
    };
    guests.now({ scene, answered: { seq: 20, kept, passed: false } });
    guests.live(0.2);
    expect(player.doing?.part?.role).toBe("take");
    guests.live(2);
    guests.live(1);
    expect(player.doing?.part?.role).toBe("share");
    expect(all).toEqual([]);
    guests.interrupt();
    guests.live(1);
    expect(watched).toHaveBeenCalledTimes(1);
    expect(guests.routine).toBeUndefined();
    expect(guests.share("y", "sit")).toBe(true);
    guests.live(1);
    expect(all.at(-1)?.people["y"]?.memories).toEqual({
      coffee: { first: 6, last: 6 },
      sit: { first: 6, last: 6 },
    });
  });
  it("leaves personal things during a request for space and removes them with the key", async () => {
    const { guests } = await start();
    const items = guests.personalItems;
    expect(items).toHaveLength(4);
    guests.goodnight("y");
    expect(guests.routine).toBeUndefined();
    expect(guests.personalItems).toEqual(items);
    guests.takeBack("y");
    expect(guests.personalItems).toEqual([]);
  });
});
