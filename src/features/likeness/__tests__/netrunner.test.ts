import { describe, expect, it, vi } from "vitest";
import { doingOf, moveIn } from "@/engine/homeRoom";
import { dressed } from "@/features/creator/figureLook";
import { Person } from "@/features/home/stage/person";
import { CAST, type Look } from "@/features/skirmish/skirmishCast";
import { exampleFor, reviewDweller } from "../examples";
import { keyTip } from "../performance/keys";
import { IDLE } from "@/features/home/stage/acts";
import { cross, dot, len, sub, unit } from "@/features/play/people/frames";
import { skeleton } from "@/features/play/people/skeleton";
import { poseOf, rowOf } from "@/features/skirmish/figures/pose";
import { atEase, bearing, type Bearing } from "@/features/skirmish/figures/bearing";

const player: Bearing = {
  ...bearing("netrunner", undefined, "steady"),
  presence: "personal",
  front: 0.11,
};
function idle(p: Bearing, seconds = 0, reduced = false) {
  const row = rowOf(IDLE(0));
  atEase(row, p, seconds, reduced);
  return poseOf(row);
}

describe("Netrunner in the creator and apartment", () => {
  it.each([-0.025, 0, 0.034])(
    "keeps the thumb at the pocket and the other arm loose at belt allowance %s",
    (waist) => {
      const runner = { ...player, waist };
      const anchor = (t: number) => {
        const pose = idle(runner, t);
        expect(pose.pocket).toBe(1);
        const { arms, pelvis } = skeleton(
          { ...pose, give: 1 },
          { woman: waist < 0, build: 1 + 4 * waist },
        );
        expect(arms.l.wrist[2]).toBeLessThan(arms.r.wrist[2] - 0.07);
        expect(arms.r.elbow[1]).toBeLessThan(arms.r.wrist[1]);
        const delta = sub(arms.r.wrist, pelvis.o);
        return [dot(delta, pelvis.x), dot(delta, pelvis.y), dot(delta, pelvis.z)] as const;
      };
      const start = anchor(0);
      for (const t of [0.8, 7.9, 10.2, 15.5, 20.1])
        expect(len(sub(anchor(t), start))).toBeLessThan(0.001);
      expect(idle(runner, 3, true)).toEqual(idle(runner, 0, true));
    },
  );

  it("frees the hip with a deck or holster and catches the opposite strap", () => {
    for (const gear of [
      { beltRig: true },
      { load: 0.51, beltRig: true },
      { load: 1 },
      { coat: true },
    ]) {
      const pose = idle({ ...player, ...gear });
      expect(pose.pocket).toBe(0);
      expect(pose.cuffs).toEqual([0, 1]);
      expect(pose.right[0] - pose.hip[0]).toBeGreaterThan(0.26);
      expect(pose.left[2]).toBeGreaterThan(pose.right[2] + 0.25);
    }
  });

  it("leaves visitors, an injured arm and inspection out of the pocket pose", () => {
    for (const p of [
      { ...player, presence: "visitor" },
      { ...player, offset: 0.3 },
      { ...player, injury: "arm" },
      { ...player, presence: "inspection" },
    ] as const) {
      expect(idle(p).pocket).toBe(0);
      expect(idle(p).cuffs).toEqual([0, 0]);
    }
  });
});

// Exercise the creator's actual dressing path and the apartment's
// motion clock. Only fetching and drawing the model is outside this test.
vi.mock("@/features/skirmish/figures/studio", () => ({
  Studio: class {
    async load() {}
  },
}));
const outfit = (model: string, manner: Parameters<typeof dressed>[0]["manner"]) =>
  dressed({ role: "netrunner", outfit: "asia_pop", manner, face: exampleFor(model)!.traits });
const home = moveIn();
const armor = reviewDweller(
  new URLSearchParams("model=echo&who=netrunner&body=light_armorjack&carry=cyberdeck"),
)!.appearance;
const wear = (look: Look) => ({ look, manner: CAST.netrunner.manner });

describe("Phantom keys", () => {
  it.each([
    ["starter", outfit("echo", "steady"), 60],
    ["broad", outfit("rook", "loose"), 30],
    ["watchful", outfit("ember", "watchful"), 30],
    ["equipped", armor, 20],
    ["stock", CAST.netrunner.look, 30],
  ] as const)("keeps three taps on the moving keyboard for the %s look", async (_, look, fps) => {
    const person = new Person({} as WebGL2RenderingContext);
    await person.become(wear(look), { x: 2.3, y: 2.3 });
    const actor = person["body"]!;
    const hits: { x: number; gap: number }[] = [];
    let lit = false,
      inspected = 0;
    for (let i = 0; i < fps * 6.6; i++) {
      person.update(1000 / fps, home);
      const screen = actor.projection;
      if (!screen || screen.opacity < 0.95) continue;
      const { handL, handR, foreR } = actor.bones;
      const normal = unit(cross(screen.across, screen.up));
      const tip = keyTip(handR, actor.fingers![0]!);
      const gap = Math.abs(dot(normal, sub(tip, screen.centre)));
      // A hovering finger must leave the light off between presses.
      if (screen.contact > 0.85 && !lit) hits.push({ x: screen.cursor[0], gap });
      lit = screen.contact > 0.85;
      expect(dot(handR.y, foreR.y)).toBeGreaterThan(0.67);
      expect(handL.o[2]).toBeLessThan(screen.centre[2]);
      expect(handR.o[2]).toBeGreaterThan(screen.centre[2]);
      expect(Math.abs(screen.cursor[1])).toBeLessThan(0.8);
      // Projected area stays readable both straight on and from the
      // apartment's elevated entrance camera.
      expect(Math.abs(normal[1])).toBeGreaterThan(0.23);
      expect(Math.abs(dot(normal, [0, Math.sqrt(2 / 3), Math.sqrt(1 / 3)]))).toBeGreaterThan(0.23);
      inspected++;
    }
    expect(inspected).toBeGreaterThan(15);
    expect(hits).toHaveLength(3);
    expect(hits.map((h) => Math.sign(h.x))).toEqual([1, -1, 1]);
    expect(Math.max(...hits.map((h) => h.gap))).toBeLessThan(0.014);
    expect(actor.projection).toBeUndefined();
  });

  it("lets a walk or sit take over mid-tap and applies a wardrobe change on the same body", async () => {
    const person = new Person({} as WebGL2RenderingContext);
    const start = { x: 2.3, y: 2.3 };
    await person.become(wear(outfit("echo", "steady")), start);
    const actor = person["body"]!;
    const step = () => person.update(1000 / 30, home);
    const type = () => {
      for (let i = 0; i < 200 && !actor.projection; i++) step();
      expect(actor.projection).toBeDefined();
    };
    type();
    const hand = actor.bones.handR.o;
    expect(person.goTo(home, { x: 3.2, y: 2.3 })).toBe(true);
    step();
    expect(actor.projection).toBeUndefined();
    expect(len(sub(actor.bones.handR.o, hand))).toBeLessThan(0.11);
    type();
    const seat = home.items.find((i) => i.good === "crate")!;
    const sit = doingOf(home, person.at, seat.id, "sit");
    if ("reason" in sit) throw Error(sit.reason);
    person.use(sit);
    for (let i = 0; i < 150; i++) {
      step();
      expect(actor.projection).toBeUndefined();
    }
    expect(person.using?.use).toBe("sit");
    await person.become(wear(armor), person.at, true);
    step();
    expect(person["body"]).toBe(actor);
    expect(person.using?.use).toBe("sit");
    expect(actor.pocket).toBeCloseTo(0);
    expect(actor.projection).toBeUndefined();
  });
});
