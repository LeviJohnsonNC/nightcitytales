import { expect, it, vi } from "vitest";
import { doingOf, moveIn, type Spot } from "@/engine/homeRoom";
import { CAST } from "@/features/skirmish/skirmishCast";
import { Person } from "../stage/person";
import { viewFrom } from "../stage/view";
import type { Live } from "../stage/painter";
import type { Sitter } from "@/features/skirmish/figures/studio";

// Keep the real route, pose clock, skeleton and hand-off to the next action.
// Only loading WebGL geometry is outside this test.
const draw = vi.hoisted(() => vi.fn<(sitter: Sitter) => void>());
vi.mock("@/features/skirmish/figures/studio", async (original) => ({
  ...(await original<typeof import("@/features/skirmish/figures/studio")>()),
  Studio: class {
    async load() {}
    into = draw;
  },
}));

function stage() {
  const spot = vi.fn<Live["spot"]>();
  const mesh = vi.fn<Live["mesh"]>();
  const flat = vi.fn<Live["flat"]>();
  const live = {
    gl: { disable: vi.fn() },
    view: viewFrom(0),
    hour: "day",
    mesh,
    spot,
    flat,
    lampsNear: () => ({ lamps: [], low: [1, 1, 1], high: [1, 1, 1], sun: 0 }),
  } as unknown as Live;
  return { spot, mesh, flat, live };
}

it("already faces the speaker on the first frame of an ongoing conversation", async () => {
  const person = new Person({} as WebGL2RenderingContext);
  await person.become(CAST.solo, { x: 4, y: 2 });
  person.faceNow({ x: 3, y: 3 });
  draw.mockClear();
  person.draw(stage().live, moveIn(), 0);
  expect(draw.mock.calls[0]![0].heading).toBeCloseTo((3 * Math.PI) / 4);
  expect(person.walking).toBe(false);
  expect(person.doing).toBeNull();
});

it.each(["shower", "tub", "hottub"])(
  "shows only a blurred pose in the %s, even on interruption",
  async (good) => {
    const room = moveIn("studio");
    const fixture = { ...room.items[0]!, good, x: 3, y: 3, turn: 1 as const };
    const home = { ...room, items: [fixture] };
    const action = doingOf(home, { x: 2, y: 1 }, fixture.id, good === "shower" ? "shower" : "soak");
    if ("reason" in action) throw Error(action.reason);
    const person = new Person({} as WebGL2RenderingContext);
    await person.become(CAST.solo, action.stand);
    const { live, mesh, spot, flat } = stage();
    const step = (n: number) => {
      for (let i = 0; i < n; i++) person.update(40, home);
      draw.mockClear();
      spot.mockClear();
      flat.mockClear();
      person.draw(live, home, 0);
    };
    step(1);
    const clothes = draw.mock.calls[0]![0].parts;
    for (const frames of [10, 35]) {
      person.use({ ...action, way: [action.stand] });
      step(frames);
      expect(draw).not.toHaveBeenCalled();
      expect(mesh).not.toHaveBeenCalled();
      expect(spot.mock.calls.length).toBeGreaterThan(10);
      const first = spot.mock.calls[0]![0];
      if (frames === 35) {
        if (good === "shower") expect(flat).toHaveBeenCalled();
        person.draw(live, home, 0, true);
        expect(draw).not.toHaveBeenCalled();
        live.view = viewFrom(Math.PI);
        step(10);
        expect(draw).not.toHaveBeenCalled();
        expect(spot.mock.calls[0]![0]).not.toEqual(first);
      }
      person.stop();
      step(1);
      expect(draw).not.toHaveBeenCalled();
      step(18);
      expect(person.doing).toBeNull();
      expect(draw.mock.calls[0]![0].parts).toBe(clothes);
    }
  },
);

it("moves the guitar from its stand to the hands and back as the grip changes", async () => {
  const room = moveIn("studio");
  const guitar = { ...room.items[0]!, good: "guitar", x: 3, y: 3 };
  const home = { ...room, items: [guitar] };
  const action = doingOf(home, { x: 2, y: 1 }, guitar.id, "play");
  if ("reason" in action) throw Error(action.reason);
  const person = new Person({} as WebGL2RenderingContext);
  await person.become(CAST.rockerboy, action.stand);
  const { live, mesh } = stage();
  const holding = (frames: number, held: boolean) => {
    for (let i = 0; i < frames; i++) person.update(40, home);
    mesh.mockClear();
    person.draw(live, home, 0);
    expect(mesh.mock.calls.some(([key]) => key === "prop/guitar")).toBe(held);
    expect(person.hides(home).includes(guitar.id)).toBe(held);
  };
  person.use({ ...action, way: [action.stand] });
  holding(4, false);
  holding(5, true);
  holding(15, true);
  person.stop();
  holding(1, true);
  holding(4, false);
});

it.each(["mattress", "cot", "futon", "bed", "canopy", "pod"])(
  "uses only the %s's own bedding",
  async (good) => {
    const room = moveIn("studio");
    const bed = { ...room.items[0]!, good, x: 3, y: 3 };
    const home = { ...room, items: [bed] };
    const action = doingOf(home, { x: 2, y: 1 }, bed.id, "sleep");
    if ("reason" in action) throw Error(action.reason);
    const person = new Person({} as WebGL2RenderingContext);
    await person.become(CAST.solo, action.stand);
    person.use({ ...action, way: [action.stand] });
    for (let i = 0; i < 60; i++) person.update(40, home);
    const { live, mesh } = stage();
    draw.mockClear();
    person.draw(live, home, 0);
    expect(mesh).toHaveBeenCalled();
    expect(mesh.mock.calls.every(([key]) => key === "prop/zed")).toBe(true);
    const { only } = draw.mock.calls[0]![0];
    if (good === "pod") expect(only).toBeUndefined();
    else {
      expect(only).toContain("head");
      expect(only).not.toContain("footR");
    }
    expect(person.tall.reclining).toBe(true);
    expect(person.tall.feet).toBe(action.at.z);
    person.stop();
    mesh.mockClear();
    person.draw(live, home, 0);
    expect(mesh).not.toHaveBeenCalled();
  },
);

it.each([
  ["crate", "sit"],
  ["mattress", "sleep"],
] as const)(
  "reverses an interrupted approach to the %s without jumping onto it",
  async (good, use) => {
    const home = moveIn();
    const item = home.items.find((i) => i.good === good)!;
    const action = doingOf(home, { x: 2.3, y: 2.3 }, item.id, use);
    if ("reason" in action) throw Error(action.reason);
    const person = new Person({} as WebGL2RenderingContext);
    const distance = (p: Spot) => Math.hypot(p.x - action.stand.x, p.y - action.stand.y);
    const done = vi.fn();
    person.done = done;
    await person.become(CAST.solo, action.stand);
    for (const elapsed of [0, 6, 17, 27]) {
      person.use({ ...action, way: [action.stand] });
      const step = () => person.update(1000 / 60, home);
      step();
      for (let i = 0; i < elapsed; i++) step();
      const from = distance(person.tall.at);
      expect(from).toBeLessThan(distance(action.at));
      expect(person.using).toBeNull();
      person.stop();
      for (let i = 0; i < 60 && person.doing; i++) {
        step();
        expect(distance(person.tall.at)).toBeLessThanOrEqual(from + 1e-6);
        expect(person.using).toBeNull();
      }
      expect(person.doing).toBeNull();
      expect(distance(person.tall.at)).toBeCloseTo(0);
      expect(done).toHaveBeenCalledOnce();
      done.mockClear();
    }
  },
);

it.each([false, true])(
  "takes the latest destination after an interrupted sit (still %s)",
  async (still) => {
    const home = moveIn();
    const seat = home.items.find((i) => i.good === "crate")!;
    const bed = home.items.find((i) => i.good === "mattress")!;
    const sit = doingOf(home, { x: 2.3, y: 2.3 }, seat.id, "sit");
    if ("reason" in sit) throw Error(sit.reason);
    const lie = doingOf(home, sit.stand, bed.id, "sleep");
    if ("reason" in lie) throw Error(lie.reason);
    const person = new Person({} as WebGL2RenderingContext, still);
    const done = vi.fn();
    person.done = done;
    await person.become(CAST.netrunner, sit.stand);
    person.use({ ...sit, way: [sit.stand] });
    for (let i = 0; i < 7; i++) person.update(1000 / 30, home);
    person.stop();
    person.update(1000 / 30, home);
    person.use(lie);
    // Track the rendered root, including the turn, walk and lowering onto the bed.
    let longest = 0;
    for (let i = 0; i < 300 && !person.using; i++) {
      const { x, y } = person.tall.at;
      person.update(1000 / 30, home);
      const to = person.tall.at;
      longest = Math.max(longest, Math.hypot(to.x - x, to.y - y));
    }
    expect(person.using?.item).toBe(bed.id);
    expect(longest).toBeLessThan(0.13);
    expect(done).toHaveBeenCalledOnce();
    person.stop();
    for (let i = 0; i < 30; i++) person.update(1000 / 30, home);
    expect(person.doing).toBeNull();
    expect(person.tall.at.x).toBeCloseTo(lie.stand.x);
    expect(person.tall.at.y).toBeCloseTo(lie.stand.y);
    expect(done).toHaveBeenCalledTimes(2);
  },
);
