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
import { Guests, type Friend, type Visiting } from "../stage/guests/guests";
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
      return Promise.resolve(true);
    }
    stay() {
      return false;
    }
    faceNow() {}
    react = vi.fn();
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

async function start(kept: KeptGuests = resident, by: Partial<Visiting> = {}) {
  vi.stubGlobal("document", { activeElement: null });
  const seen = { mode: "live", guests: [], pets: [] } as unknown as Seen;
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
    { friends: [friend], when, open: true, kept, ...by },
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

describe("an evening for the whole room", () => {
  const sal = { ...friend, key: "s", name: "Sal", who: "s" };
  const cast = [
    { key: "s", name: "Sal", door: true as const },
    { key: "y", name: "Yuri", visitor: true as const },
  ];
  const people = [{ friend: sal, speaking: true, by: "room" as const }];
  const visiting = cameIn(NO_GUESTS, friend, when);
  it("walks a story guest in, shares with both and never replays credit", async () => {
    const watched = vi.fn();
    const { guests, all, player, seen } = await start(visiting, {
      scene: {
        people,
        seq: 30,
        watched,
        sequence: {
          visit: 4,
          cast,
          steps: [
            { kind: "welcome", keys: ["s"] },
            { kind: "dinner", keys: ["y", "s"], host: true },
            { kind: "cards", keys: ["s", "y"] },
          ],
        },
      },
    });
    guests.live(0.1);
    expect(guests.groupShot?.kind).toBe("welcome");
    expect(guests.companyInView).toHaveLength(2);
    for (let t = 0; t < 32; t++) guests.live(1);
    expect(player.using?.part?.cards).toBe(0);
    expect(seen.playing).toBeNull();
    expect(watched).toHaveBeenCalledExactlyOnceWith(30);
    const place = player.at;
    guests.now({
      scene: { people, seq: 31, watched, lines: [{ key: "s", line: "Your deal.", to: "y" }] },
    });
    guests.live(0.5);
    expect(seen.guests.find((p) => p.key === "s")?.said).toBe("Your deal.");
    expect(player.react).toHaveBeenCalled();
    expect(player.at).toEqual(place);
    expect(all).toEqual([]);
    guests.now({ scene: { people: [], seq: 32, watched } });
    expect(guests.companyInView).toHaveLength(0);
    expect(player.doing).toBeNull();
  });
  it("restores the table quietly with the dishes, then lets people get up", async () => {
    const friends = [friend, sal];
    const first = await start(cameIn(visiting, sal, when), { friends });
    expect(first.guests.together({ kind: "dinner", keys: ["y", "s"] })).toBe(true);
    first.guests.live(0.2);
    expect(first.all).toHaveLength(1);
    const saved = first.all[0]!;
    expect(saved.evening?.left?.bowls).toBe(3);
    const { guests, all, player, seen } = await start(saved, { friends });
    guests.live(1);
    expect(seen.playing).toBeNull();
    expect(player.using?.part?.meal).toBe("dinner");
    guests.live(30);
    expect(all).toEqual([]);
    guests.interrupt(false);
    expect(all).toHaveLength(1);
    expect(all[0]?.evening?.table).toBeUndefined();
    expect(all[0]?.evening?.left?.bowls).toBe(3);
  });
  it("lets one guest go home without interrupting the remaining hand of cards", async () => {
    const friends = [friend, sal];
    const { guests, player, all } = await start(cameIn(visiting, sal, when), { friends });
    expect(guests.together({ kind: "cards", keys: ["y", "s"] })).toBe(true);
    guests.live(9);
    const chair = player.using;
    expect(chair?.part?.cards).toBe(0);
    guests.goodnight("s");
    guests.live(2);
    expect(player.using).toBe(chair);
    expect(guests.companyInView).toHaveLength(1);
    expect(guests.table?.people.map((p) => p.key)).toEqual(["y"]);
    expect(guests.groupShot?.keys).toEqual(["y"]);
    expect(all.at(-1)?.evening?.left?.cards).toBe(true);
    guests.goodnight("y");
    expect(guests.companyInView).toHaveLength(0);
    expect(player.using).toBeNull();
  });
  it("keeps both seats when the handoff finishes and waits for the guest before the shutter", async () => {
    const { guests, player, all, seen } = await start(visiting);
    const photo = vi.fn();
    guests.picture = photo;
    expect(guests.share("y", "coffee")).toBe(true);
    expect(guests.gathering).toBe(true);
    expect(guests.together({ kind: "photo", keys: ["y"] })).toBe(false);
    expect(all).toHaveLength(0);
    for (let t = 0; t < 40; t++) guests.live(1);
    expect(guests.gathering).toBe(false);
    expect(guests.table?.kind).toBe("coffee");
    expect(seen.playing).toBeNull();
    expect(player.using?.part?.meal).toBe("coffee");
    const after = [...all];
    expect(guests.together({ kind: "photo", keys: ["y"] })).toBe(true);
    guests.live(1);
    guests.live(15);
    expect(photo).toHaveBeenCalledOnce();
    expect(all).toEqual(after);
    expect(player.using?.part?.meal).toBe("coffee");
    expect(guests.together({ kind: "stand", keys: [] })).toBe(true);
    guests.live(1);
    expect(guests.table).toBeUndefined();
    expect(player.doing).toBeNull();
    expect(all.at(-1)?.evening?.left?.cups).toBe(2);
  });
  it.each(["soak", "shower"] as const)(
    "keeps the album shutter closed during a %s",
    async (use) => {
      const { guests, player, all } = await start(visiting);
      const photo = vi.fn();
      guests.picture = photo;
      expect(guests.together({ kind: "cards", keys: ["y"] })).toBe(true);
      guests.live(1);
      guests.live(20);
      player.use({ ...player.using!, use });
      const before = [...all];
      expect(guests.privateMoment).toBe(true);
      expect(guests.together({ kind: "photo", keys: ["y"] })).toBe(false);
      expect(player.doing?.use).toBe(use);
      expect(photo).not.toHaveBeenCalled();
      expect(all).toEqual(before);
    },
  );
  it("lets story company keep their seat without making them a visitor", async () => {
    const { guests, all, player } = await start(NO_GUESTS, {
      scene: { people, seq: 1, watched: vi.fn() },
    });
    expect(guests.share("s", "sit")).toBe(true);
    guests.live(1);
    guests.live(20);
    expect(player.using?.use).toBe("sit");
    expect(guests.table?.people).toEqual([{ key: "s", name: "Sal" }]);
    expect(all.at(-1)?.here).toEqual([]);
    expect(all.at(-1)?.people).toEqual({});
    expect(guests.news).not.toHaveBeenCalled();
  });
  it("allows a greeting with a willing friend, cancelling before arrival records nothing", async () => {
    const { guests, all } = await start(visiting);
    expect(guests.together({ kind: "hug", keys: ["gone"] })).toBe(false);
    expect(guests.together({ kind: "hug", keys: ["y"] })).toBe(true);
    guests.interrupt();
    expect(all).toEqual([]);
  });
});
