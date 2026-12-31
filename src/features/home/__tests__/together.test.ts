import { describe, expect, it, vi } from "vitest";
import {
  buy,
  earn,
  goodOf,
  groundOfHome,
  HOME_PLANS,
  moveIn,
  onTheMat,
  openAt,
  seats,
  squareUp,
  type HomeRoom,
} from "@/engine/homeRoom";
import { MAX_HEIGHT, MIN_HEIGHT } from "@/engine/likeness";
import { Body } from "@/features/skirmish/figures/body";
import type { Host } from "../stage/pets/company";
import type { Person } from "../stage/person";
import { Performance } from "../stage/guests/perform";
import { canShow } from "../homeActivity";
import { servingGrip } from "../stage/grasp";
import { actFor, hands, TRANSFER } from "../stage/guests/atTable";
import { mugsOn, planAtHome, type Motion } from "../stage/guests/plan";
import { alreadyHome, sceneSpot } from "../stage/guests/scene";

function add(home: HomeRoom, good: string, x: number, y: number, turn: 0 | 2 = 0) {
  const result = buy(home, squareUp(home, { good, x, y, turn }), {}, { anywhere: true });
  if (!result.ok) throw new Error(good + " " + result.reason);
  return result.home;
}
function kitchen() {
  let room = earn(moveIn(), 12000);
  room = add(room, "table", 4.5, 4.5);
  room = add(room, "coffee_maker", 4.25, 4.5);
  room = add(room, "cooker", 6, 4.5);
  return add(room, "sofa", 4.25, 1.25, 2);
}
const here = { x: 4.3, y: 2.7 },
  guest = { x: 6.5, y: 2.9 };
const spacing = () => 0;
const forTwo = (home: HomeRoom, activity: "coffee" | "dinner" = "coffee") =>
  planAtHome(home, { activity, with: "yuri" }, here, guest, [], undefined, spacing);

describe("what the two of them do", () => {
  it.each(["coffee", "dinner"] as const)(
    "walks to the right fixture, passes one serving and occupies two different cushions for %s",
    (activity) => {
      const home = kitchen(),
        before = JSON.stringify(home);
      const steps = forTwo(home, activity);
      expect(steps).toHaveLength(3);
      const [start, meet, last] = steps;
      expect(home.items.find((it) => it.id === start!.you.item)?.good).toBe(
        activity === "coffee" ? "coffee_maker" : "cooker",
      );
      expect(meet?.you.part?.role).toBe("pass");
      expect(meet?.guest?.part?.role).toBe("take");
      for (const elapsed of [0, TRANSFER - 0.05, TRANSFER, TRANSFER + 0.05]) {
        const props = [meet!.you, meet!.guest!]
          .flatMap((d) => Object.values(hands({ ...d.part!, elapsed })))
          .filter(Boolean);
        expect(props).toHaveLength(2);
        const received = hands({ ...meet!.guest!.part!, elapsed });
        expect(received.right).toBe(activity === "coffee" && elapsed >= TRANSFER);
        expect(received.left).toBe(activity === "dinner" && elapsed >= TRANSFER);
      }
      expect(last!.guest!.item).toBe(last!.you.item);
      const cushions = seats(home.items.find((it) => it.good === "sofa")!);
      expect(cushions).toContainEqual(last!.you.at);
      expect(cushions).toContainEqual(last!.guest!.at);
      expect(last!.you.at).not.toEqual(last!.guest!.at);
      const [a, b] = [last!.you.stand, last!.guest!.stand] as const;
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.55);
      for (const d of [last!.you, last!.guest!]) {
        expect(d.stand.x).toBeCloseTo(d.at.x);
        expect(d.way.at(-1)).toMatchObject({ x: d.stand.x, y: d.stand.y });
      }
      expect(last!.you.way[0]).toEqual(meet!.you.stand);
      expect(JSON.stringify(home)).toBe(before);
    },
  );
  it.each(Object.keys(HOME_PLANS))(
    "fits dinner on the existing seats or reachable floor in %s",
    (id) => {
      const home = moveIn(id),
        mat = onTheMat(home),
        me = alreadyHome(home, false);
      const friend = sceneSpot(home, "room", me, [me, mat])!;
      const steps = planAtHome(
        home,
        { activity: "dinner", with: "y" },
        me,
        friend,
        [],
        undefined,
        spacing,
      );
      expect(steps.length).toBeGreaterThan(1);
      for (const step of steps)
        for (const motion of [step.you, step.guest!]) {
          expect(openAt(groundOfHome(home), motion.stand)).toBe(true);
          expect(motion.part).toBeDefined();
        }
      expect(steps.at(-1)?.you.at).not.toEqual(steps.at(-1)?.guest?.at);
    },
  );
  const projected = (a: typeof here, b: typeof here) =>
    Math.abs(a.x - b.x + a.y - b.y) / Math.SQRT2;
  const apart = (a: typeof here, b: typeof here) => 4 * Math.max(0, 0.95 - projected(a, b));
  it("keeps the coffee maker in view and within reach on the far side of the table", () => {
    const room = kitchen();
    const maker = room.items.find((it) => it.good === "coffee_maker")!;
    const prep = planAtHome(
      room,
      { activity: "coffee", with: "yuri" },
      alreadyHome(room, false),
      guest,
      [],
      undefined,
      apart,
    )[0]!.you;
    expect(prep.item).toBe(maker.id);
    expect(projected(prep.stand, maker)).toBeGreaterThan(0.4);
    expect(Math.hypot(prep.stand.x - maker.x, prep.stand.y - maker.y)).toBeLessThan(0.8);
  });
  it("keeps both faces visible across the floor, even if they started on the other side", () => {
    const pair = planAtHome(
      kitchen(),
      { activity: "dinner", with: "yuri", seat: "floor" },
      here,
      guest,
      [],
      undefined,
      apart,
    ).at(-1)!;
    expect(projected(pair.you.at, pair.guest!.at)).toBeGreaterThan(0.8);
  });
  it("puts the familiar mug on a clear surface, never inside the coffee maker", () => {
    const home = kitchen();
    const people = { yuri: { mug: true as const, times: 1, last: 1, likes: [] } };
    const mug = mugsOn(home, people)[0]!;
    expect(mug.key).toBe("yuri");
    const table = home.items.find((it) => it.good === "table")!;
    expect(mug.z).toBeCloseTo(goodOf(table.good)!.holds! + 0.046);
    const maker = home.items.find((it) => it.good === "coffee_maker")!;
    expect(Math.abs(mug.x - maker.x)).toBeGreaterThan(goodOf(maker.good)!.size[0] / 2);
    expect(mugsOn(moveIn(), people)).toEqual([]);
    expect(mugsOn(home, {})).toEqual([]);
  });
  it.each([
    ["watch", "tv"],
    ["dance", "radio"],
  ] as const)(
    "gives both people room to %s without changing the power switch",
    (activity, device) => {
      let room = add(earn(moveIn(), 12000), "table", 4.5, 4.5);
      room = add(room, device, 4.5, 4.5);
      room = add(room, "sofa", 4.25, 1.25, 2);
      const set = room.items.find((it) => it.good === device)!;
      set.on = false;
      const [step] = planAtHome(
        room,
        { activity, with: "yuri" },
        here,
        guest,
        [],
        undefined,
        apart,
      );
      expect(step?.power).toBe(set.id);
      expect(set.on).toBe(false);
      const seat = step!.you.at,
        other = step!.guest!.at;
      expect(Math.hypot(seat.x - other.x, seat.y - other.y)).toBeGreaterThan(0.55);
      if (activity === "watch") {
        expect(step!.guest!.item).toBe(room.items.find((it) => it.good === "sofa")!.id);
        expect(step!.you.item).toBe(step!.guest!.item);
        expect(step!.guest!.screen).toBe(set.id);
      }
    },
  );
  it("advertises only activities the room can show", () => {
    expect(canShow(moveIn(), "watch")).toBe(false);
    expect(canShow(moveIn(), "shower")).toBe(false);
    expect(canShow(moveIn(), "coffee")).toBe(true);
    expect(canShow(moveIn(), "dinner")).toBe(true);
    expect(canShow({ ...moveIn(), items: [] }, "coffee")).toBe(false);
    expect(canShow({ ...moveIn(), items: [] }, "sleep")).toBe(false);
  });
  it("uses instant coffee at the sink and the floor when a single chair or an occupied couch won't do", () => {
    const bare = moveIn();
    const steps = forTwo(bare);
    expect(steps[0]?.title).toContain("instant");
    expect(steps.at(-1)?.you.item).toBeLessThan(0);
    const home = kitchen();
    const couch = home.items.find((it) => it.good === "sofa")!;
    const taken = seats(couch);
    const sat = planAtHome(
      home,
      { activity: "sit", with: "y" },
      here,
      guest,
      taken,
      undefined,
      spacing,
    );
    expect(sat[0]?.guest?.item).toBeLessThan(0);
    expect(
      planAtHome(bare, { activity: "watch", with: "y" }, here, guest, [], undefined, spacing),
    ).toEqual([]);
    expect(
      planAtHome(bare, { activity: "coffee", with: "y" }, here, undefined, [], undefined, spacing),
    ).toEqual([]);
  });
  it("keeps awake and sleeping poses separate from any real bed command", () => {
    const home = moveIn();
    const steps = planAtHome(
      home,
      { activity: "sleep", shout: true },
      here,
      undefined,
      [],
      undefined,
      spacing,
    );
    expect(steps[0]?.you).toMatchObject({ use: "sleep", part: { role: "act" } });
    expect(steps[0]?.guest).toBeUndefined();
  });
});

it("waits for a delayed partner, transfers once, then releases both walkers", () => {
  function walker() {
    return {
      doing: null as Motion | null,
      using: null as Motion | null,
      use(d: Motion) {
        this.doing = d;
        this.using = null;
      },
      arrive() {
        this.using = this.doing;
      },
      stop() {
        this.using = this.doing = null;
      },
    };
  }
  const you = walker(),
    friend = walker(),
    settle = vi.fn();
  const host = { person: you, set: vi.fn() };
  const steps = forTwo(kitchen());
  const scene = new Performance(
    host as unknown as Host,
    steps,
    { activity: "coffee", with: "yuri" },
    friend as unknown as Person,
    settle,
  );
  expect(scene.reserved).toEqual([steps.at(-1)!.you.at, steps.at(-1)!.guest!.at]);
  you.arrive();
  expect(scene.live(10)).toBe(true);
  expect(you.using?.part?.role).toBe("brew");
  friend.arrive();
  scene.live(3);
  you.arrive();
  scene.live(2);
  expect(you.using?.part?.elapsed).toBe(0);
  friend.arrive();
  scene.live(TRANSFER);
  expect(you.using?.part?.elapsed).toBe(friend.using?.part?.elapsed);
  expect(hands(you.using!.part!).left).toBe(false);
  expect(hands(friend.using!.part!).right).toBe(true);
  scene.live(1);
  expect(settle).not.toHaveBeenCalled();
  you.arrive();
  friend.arrive();
  scene.live(0.1);
  expect(scene.live(13)).toBe(false);
  expect(settle).toHaveBeenCalledExactlyOnceWith(steps.at(-1));
  scene.end(true);
  expect(you.using).toBeNull();
  expect(friend.using).toBeNull();
  expect(host.set).toHaveBeenLastCalledWith({ playing: null });
});

describe.each([MIN_HEIGHT, 180, MAX_HEIGHT])("sharing at %i cm", (height) => {
  it("keeps hands, feet and props above the floor and brings the mug up to the face", () => {
    for (const home of [kitchen(), moveIn()]) {
      const last = forTwo(home).at(-1)!;
      for (const d of [last.you, last.guest!] as Motion[]) {
        const b = new Body(
          { x: 0, y: 0 },
          0,
          { woman: false, build: 1 },
          "runner",
          null,
          height / 180,
        );
        const seat = home.items.find((it) => it.id === d.item);
        if (seat) expect(goodOf(seat.good)?.uses).toContain("sit");
        for (const t of [0, 0.6, 1, 2.25, 3, 4.2]) {
          b.as = { ...actFor(d).pose(t, d.at.z / b.size, seat?.good, b.size), loose: true };
          b.settle();
          const grip = servingGrip(b.bones, b.size, false, true);
          expect(grip.o.every(Number.isFinite)).toBe(true);
          expect(Math.min(b.bones.footL.o[2], b.bones.footR.o[2])).toBeGreaterThan(0);
          expect(grip.o[2] * b.size).toBeGreaterThan(d.at.z + 0.19);
          if (t === (d.part?.guest ? 0.6 : 2.25))
            expect(Math.abs(b.bones.head.o[2] - grip.o[2])).toBeLessThan(0.21);
        }
      }
    }
  });
});
