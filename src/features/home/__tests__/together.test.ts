import { describe, expect, it, vi } from "vitest";
import {
  buy,
  earn,
  goodOf,
  groundOfHome,
  HOME_PLANS,
  itemBox,
  overlap,
  type Belonging,
  type Cue,
  facing,
  type Routine,
  moveIn,
  onTheMat,
  openAt,
  seats,
  squareUp,
  type HomeRoom,
} from "@/engine/homeRoom";
import { MAX_HEIGHT, MIN_HEIGHT } from "@/engine/likeness";
import { Body, turnBy } from "@/features/skirmish/figures/body";
import { at } from "@/features/play/people/frames";
import { blocking, beatsFor } from "../stage/guests/blocking";
import { helpers } from "../stage/models/chores";
import type { Host } from "../stage/pets/company";
import type { Person } from "../stage/person";
import { Performance } from "../stage/guests/perform";
import { canShow, unavailableDuring } from "../homeActivity";
import { servingGrip } from "../stage/grasp";
import { actFor, hands, TRANSFER } from "../stage/guests/atTable";
import { mugsOn, planAtHome, type Motion } from "../stage/guests/plan";
import { thingsOn } from "../stage/guests/things";
import { personalMesh } from "../stage/models/personal";
import { onTheirOwn } from "../stage/guests/routine";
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

describe("a housemate has started without the player", () => {
  const solo = (home: HomeRoom, kind: Routine["kind"], item: number) => {
    const moment: Routine = {
      name: "Yuri",
      key: "yuri",
      kind,
      item,
      day: 2,
      from: 0,
      regular: false,
      variant: 0,
    };
    return onTheirOwn(moment, home, guest, here, [here], undefined)!;
  };
  it("lets the housemate stay on their cushion while the player sits beside them", () => {
    const home = kitchen();
    const moment: Routine = {
      kind: "sit",
      key: "y",
      name: "Yuri",
      regular: false,
      day: 1,
      from: 1380,
      variant: 0,
      invite: "sit",
    };
    const { move } = onTheirOwn(moment, home, guest, here, [here], undefined)!;
    const [join] = planAtHome(
      home,
      { activity: "sit", with: "y", hosted: true },
      here,
      move.stand,
      [],
      undefined,
      spacing,
      move,
    );
    expect(join?.guest).toBe(move);
    expect(join?.you.at).not.toEqual(move.at);
  });
  it("lets the resident read their own paperback at a seat or on the floor", () => {
    const book: Routine = {
      kind: "read",
      key: "y",
      name: "Yuri",
      regular: false,
      day: 3,
      from: 600,
      variant: 0,
    };
    for (const home of [kitchen(), moveIn()]) {
      const { move } = onTheirOwn(book, home, guest, here, [here], undefined)!;
      const act = actFor(move);
      expect(act.prop).toBe("book");
      for (const size of [0.92, 1.08]) {
        const pose = act.pose(2, move.at.z, undefined, size);
        expect(pose.left![2]).toBeGreaterThan(pose.hip![2] + 0.25);
        expect(pose.right![2]).toBeLessThan(pose.hip![2] + 0.42);
      }
    }
  });
  it("keeps private routines out of both forms of playback", () => {
    const shower: Routine = {
      kind: "shower",
      key: "y",
      name: "Yuri",
      regular: false,
      day: 3,
      from: 300,
      variant: 0,
    };
    expect(unavailableDuring(shower, { activity: "shower" })).toBe(true);
    expect(unavailableDuring(shower, { activity: "sit", with: "y" })).toBe(true);
    expect(unavailableDuring({ ...shower, kind: "doze" }, { activity: "talk", with: "y" })).toBe(
      true,
    );
    expect(unavailableDuring(shower, { activity: "sit", with: "s" })).toBe(false);
    expect(unavailableDuring(shower, { activity: "read" })).toBe(false);
  });
  it.each([
    ["coffee", "coffee_maker"],
    ["dinner", "cooker"],
  ] as const)("passes %s from resident to player only once", (activity, good) => {
    const room = kitchen();
    const item = room.items.find((it) => it.good === good)!;
    const { move, moment } = solo(room, activity, item.id);
    expect(move.item).toBe(item.id);
    expect(move.part?.guest).toBe(true);
    const action = { activity, with: "yuri", hosted: true } as const;
    const before = planAtHome(room, action, here, guest, [], undefined, spacing);
    expect(before.map((s) => s.guest?.part?.role)).toEqual([
      activity === "coffee" ? "brew" : "act",
      "pass",
      "share",
    ]);
    expect(before[0]?.you.part?.role).toBe("wait");
    const join = planAtHome(room, action, here, move.stand, [], undefined, spacing, move);
    expect(join.map((s) => s.guest?.part?.role)).toEqual(["pass", "share"]);
    expect(join.map((s) => s.you.part?.role)).toEqual(["take", "share"]);
    const pass = join[0]!;
    expect(pass.guest?.part?.guest).toBe(true);
    expect(pass.you.part?.guest).toBeUndefined();
    for (const elapsed of [0, TRANSFER - 0.01, TRANSFER, TRANSFER + 0.2]) {
      const count = (motion: Motion) =>
        Object.values(hands({ ...motion.part!, elapsed })).filter(Boolean).length;
      expect(count(pass.you)).toBe(elapsed >= TRANSFER ? 1 : 0);
      expect(count(pass.guest!) + count(pass.you)).toBe(2);
    }
    expect(join[1]?.you.at).not.toEqual(join[1]?.guest?.at);
    const alone = onTheirOwn(moment, room, move.stand, here, [here], undefined, true)!;
    expect(alone.move.part).toMatchObject({ guest: true, role: "share", meal: activity });
    expect(Object.values(hands(alone.move.part!)).filter(Boolean)).toHaveLength(1);
  });
  it.each([
    ["watch", "tv"],
    ["dance", "radio"],
  ] as const)("continues %s on the same device without saving the switch", (activity, device) => {
    let room = add(earn(moveIn(), 12000), "table", 4.5, 4.5);
    room = add(room, device, 4.5, 4.5);
    room = add(room, "sofa", 4.25, 1.25, 2);
    const set = room.items.find((it) => it.good === device)!;
    set.on = false;
    const { move, power } = solo(room, activity, set.id);
    expect(power).toBe(set.id);
    const [join] = planAtHome(
      room,
      { activity, with: "yuri", hosted: true },
      here,
      move.stand,
      [],
      undefined,
      spacing,
      move,
    );
    expect(join?.guest).toBe(move);
    expect(join?.you.at).not.toEqual(move.at);
    expect(join?.power).toBe(set.id);
    expect(set.on).toBe(false);
  });
  const things: Belonging[] = ["clothes", "books", "photo", "camera"];
  it.each(Object.keys(HOME_PLANS))(
    "fits the things in %s without taking tiles or overlapping purchases",
    (plan) => {
      const room = moveIn(plan);
      const before = JSON.stringify(room);
      const spots = thingsOn(room, things, []);
      expect(spots.map((s) => s.kind)).toEqual(things);
      expect(JSON.stringify(room)).toBe(before);
      for (const spot of spots) {
        expect(spots.some((other) => other !== spot && overlap(spot.area, other.area))).toBe(false);
        if (spot.on !== undefined) {
          const item = itemBox(room.items.find((it) => it.id === spot.on)!);
          expect(spot.area.x).toBeGreaterThanOrEqual(item.x);
          expect(spot.area.y).toBeGreaterThanOrEqual(item.y);
          expect(spot.area.x + spot.area.w).toBeLessThanOrEqual(item.x + item.w);
          expect(spot.area.y + spot.area.d).toBeLessThanOrEqual(item.y + item.d);
        } else expect(spot.shelf).toBeTruthy();
      }
      expect(thingsOn(room, [], [])).toEqual([]);
    },
  );
  it("leaves the coffee maker and mug clear, even after the table moves", () => {
    const home = kitchen();
    const people = { yuri: { times: 1, last: 1, likes: [], mug: true as const } };
    for (const dx of [0, -0.5]) {
      const room = {
        ...home,
        items: home.items.map((it) =>
          ["table", "coffee_maker"].includes(it.good) ? { ...it, x: it.x + dx } : it,
        ),
      };
      const mugs = mugsOn(room, people);
      const spots = thingsOn(room, things, mugs);
      const maker = itemBox(room.items.find((it) => it.good === "coffee_maker")!);
      for (const { area } of spots) {
        expect(overlap(area, maker)).toBe(false);
        expect(
          mugs.some(({ x, y }) => overlap(area, { x: x - 0.08, y: y - 0.08, w: 0.16, d: 0.16 })),
        ).toBe(false);
      }
    }
  });
  it("builds a finite mesh for every personal item on either support", () => {
    for (const kind of [...things, "headphones", "sprout", "dice"] as Belonging[])
      for (const shelf of [true, false]) {
        const mesh = personalMesh(kind, shelf);
        expect(mesh.index.length).toBeGreaterThan(60);
        const floats = new Float32Array(mesh.data);
        for (let i = 0; i < floats.length; i += 8)
          if (!Number.isFinite(floats[i]! + floats[i + 1]! + floats[i + 2]!)) throw Error(kind);
      }
  });
});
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

describe("sharing the work and getting close", () => {
  const kitchenFloor = {
    home: add(kitchen(), "plant_big", 0.6, 2.1),
    starts: [here, guest],
    taken: [],
    apart: spacing,
  };
  const act = (kind: Cue["kind"]) => blocking({ cue: { kind, keys: ["y"] } }, kitchenFloor);
  it("does not cook twice and overlaps a host at the stove with the player's light switch", () => {
    const supper: Cue = { kind: "dinner", keys: ["y", "s"], host: true };
    const lamp: Cue = { kind: "light", keys: [], lamp: { id: 2, on: false, was: true } };
    expect(beatsFor([supper, lamp])).toEqual([
      { cue: supper, prepare: true },
      { cue: lamp },
      { cue: supper },
    ]);
    const cook: Cue = { kind: "cook", keys: ["y", "s"] };
    expect(beatsFor([cook, supper])).toEqual([{ cue: cook }, { cue: supper }]);
  });
  it.each([
    ["cook", "stir", "cook"],
    ["wash", "dry", "wash"],
    ["water", "care", "water"],
    ["tidy", "wipe", "look"],
  ] as const)(
    "uses two reachable spots for %s and gives the helper a %s motion",
    (kind, task, use) => {
      const plan = act(kind)!;
      expect(plan.moves).toHaveLength(2);
      const [me, them] = plan.moves as Motion[];
      expect(me!.use).toBe(use);
      if (kind === "wash") expect(me!.part?.work).toBe("scrub");
      expect(them!.part?.work).toBe(task);
      const floor = groundOfHome(kitchenFloor.home);
      for (const d of plan.moves) {
        expect(openAt(floor, d!.stand)).toBe(true);
        expect(actFor(d!).ends).toBeUndefined();
        expect(actFor(d!).pose(1, d!.at.z, undefined, 1).right?.every(Number.isFinite)).toBe(true);
      }
      expect(Math.hypot(me!.at.x - them!.at.x, me!.at.y - them!.at.y)).toBeGreaterThan(0.45);
    },
  );
  it("uses the pet's real position and cancels if it is unavailable", () => {
    const cue: Cue = { kind: "pet", keys: ["y"], pet: "cat" };
    expect(blocking({ cue }, kitchenFloor)).toBeUndefined();
    const pet = vi.fn(() => facing(here, guest));
    expect(blocking({ cue }, { ...kitchenFloor, pet })?.moves[1]?.part?.work).toBe("play");
    expect(pet).toHaveBeenCalledExactlyOnceWith(here, "cat");
  });
  it("builds solid, finite hand props for the chores", () => {
    for (const gear of Object.values(helpers))
      for (const model of Object.values(gear)) {
        const mesh = model!();
        expect(mesh.index.length).toBeGreaterThan(60);
        const v = new Float32Array(mesh.data);
        for (let i = 0; i < v.length; i += 8)
          if (!Number.isFinite(v[i]! + v[i + 1]! + v[i + 2]!)) throw Error(model?.name);
      }
  });
  it.each(["handshake", "bump", "hug", "comfort", "close"] as const)(
    "lets different height actors meet for %s",
    (kind) => {
      const plan = act(kind)!;
      expect(plan.moves).toHaveLength(2);
      const arms = plan.moves.map((motion, i) => {
        const d = motion!;
        const size = (i ? MIN_HEIGHT : MAX_HEIGHT) / 180;
        const b = new Body({ x: 0, y: 0 }, 0, { woman: !!i, build: 1 }, "runner", null, size);
        const seat = kitchenFloor.home.items.find((it) => it.id === d.item);
        d.part!.elapsed = 1.12;
        const pose = actFor(d).pose(1.12, d.at.z / size, seat?.good, size);
        b.as = { ...pose, loose: true };
        b.settle();
        const world = (p: readonly [number, number, number]) => {
          const [x, y, z] = turnBy(Math.atan2(d.face.y, d.face.x))(p);
          return { x: d.at.x + x * size, y: d.at.y + y * size, z: z * size };
        };
        return {
          right: world(at(b.bones.handR, [0, 0.065, 0])),
          left: world(at(b.bones.handL, [0, 0.065, 0])),
          head: world(b.bones.head.o),
          hips: world(b.bones.pelvis.o),
          at: d.at,
        };
      });
      const gap = (a: (typeof arms)[0]["right"], b: (typeof arms)[0]["right"]) =>
        Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      const a = arms[0]!,
        b = arms[1]!;
      if (kind === "handshake" || kind === "bump") expect(gap(a.right, b.right)).toBeLessThan(0.24);
      if (kind === "hug") expect(Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y)).toBeCloseTo(0.39);
      if (kind === "comfort" || kind === "close") {
        // Scoot in on the cushion and lean towards each other. Even the
        // tallest and shortest figures should keep their heads apart.
        const apart = (p: typeof a.head, q: typeof a.head) => Math.hypot(p.x - q.x, p.y - q.y);
        const seats = apart(a.hips, b.hips);
        expect(seats).toBeGreaterThan(0.48);
        expect(seats).toBeLessThan(0.61);
        expect(apart(a.head, b.head)).toBeLessThan(seats - 0.06);
      }
      if (kind === "comfort")
        expect(Math.min(gap(a.left, b.head), gap(a.right, b.head))).toBeLessThan(0.46);
      expect(gap(a.head, b.head)).toBeGreaterThan(0.18);
    },
  );
});
