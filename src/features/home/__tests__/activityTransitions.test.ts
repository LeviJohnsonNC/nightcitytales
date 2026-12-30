import { expect, it, vi } from "vitest";
import { doingOf, moveIn, type Spot } from "@/engine/homeRoom";
import { CAST } from "@/features/skirmish/skirmishCast";
import { Person } from "../stage/person";

// Keep the real route, pose clock, skeleton and hand-off to the next action.
// Only loading WebGL geometry is outside this test.
vi.mock("@/features/skirmish/figures/studio", () => ({
  Studio: class {
    async load() {}
  },
}));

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
