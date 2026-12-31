import { describe, expect, it } from "vitest";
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
import { servingGrip } from "../stage/grasp";
import { actFor, hands, TRANSFER } from "../stage/guests/atTable";
import { planAtHome, type Motion } from "../stage/guests/plan";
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
      }
      expect(last!.guest!.item).toBe(last!.you.item);
      const cushions = seats(home.items.find((it) => it.good === "sofa")!);
      expect(cushions).toContainEqual(last!.you.at);
      expect(cushions).toContainEqual(last!.guest!.at);
      expect(last!.you.at).not.toEqual(last!.guest!.at);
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
