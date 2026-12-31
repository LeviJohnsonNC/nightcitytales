import { describe, expect, it, vi } from "vitest";
import { doingOf, moveIn } from "@/engine/homeRoom";
import { firstOutfit } from "@/engine/outfits";
import { CHARACTERS, type CharacterId } from "@/engine/skirmish";
import { dressed } from "@/features/creator/figureLook";
import { Person } from "@/features/home/stage/person";
import { CAST, type Look } from "@/features/skirmish/skirmishCast";
import { exampleFor, reviewDweller } from "../examples";
import { roleAtRest } from "../performance/roles";
import { bearing } from "@/features/skirmish/figures/bearing";
import { character, expression } from "@/features/skirmish/figures/acting";
import { restingWrists } from "../models/hands";
import { indexTip } from "../performance/curves";
import { at, dot, len, sub } from "@/features/play/people/frames";

// Use the shipping dressing, pose and apartment timing code. Only the
// WebGL upload needs a real browser.
vi.mock("@/features/skirmish/figures/studio", () => ({
  Studio: class {
    async load() {}
  },
}));
const roles = CHARACTERS.filter((role) => role !== "netrunner");
const home = moveIn();
const outfit = (
  role: CharacterId,
  model: string,
  manner: Parameters<typeof dressed>[0]["manner"],
) => dressed({ role, outfit: firstOutfit(role), manner, face: exampleFor(model)!.traits });
const pack = (role: CharacterId, model: string) =>
  reviewDweller(
    new URLSearchParams({
      who: role,
      model,
      body: "heavy_armorjack",
      carry: "cyberdeck,medscanner",
      chrome: "cyberarm",
    }),
  )!.appearance;
const wear = (role: CharacterId, look: Look) => ({ look, manner: CAST[role].manner });
async function arrive(role: CharacterId, look: Look, still = false) {
  const who = new Person({} as WebGL2RenderingContext, still);
  await who.become(wear(role, look), { x: 2.3, y: 2.3 });
  return who;
}

describe("Role performances at the mirror and at home", () => {
  it.each(roles)(
    "gives %s a fitted idle without moving a visitor, injury or inspection",
    async (role) => {
      const standard = bearing(role);
      const player = { ...standard, presence: "personal" as const, front: 0.126 };
      expect(roleAtRest(player)).toBe(role);
      expect(roleAtRest({ ...standard, presence: role })).toBe(role);
      for (const p of [
        { ...player, presence: "visitor" },
        { ...player, presence: "inspection" },
        { ...player, offset: 0 },
        { ...player, injury: "arm" },
        standard,
      ] as const)
        expect(roleAtRest(p)).toBeUndefined();

      for (const model of ["echo", "rook"]) {
        const person = await arrive(role, outfit(role, model, "restless"), true);
        const body = person["body"]!;
        expect(roleAtRest(body.bearing!)).toBe(role);
        const { handR, handL } = body.bones;
        // No hands clasped together in mid-air, or behind the back.
        expect(len(sub(handR.o, handL.o))).toBeGreaterThan(0.23);
        expect(Math.min(handL.o[1], handR.o[1])).toBeGreaterThan(-0.14);
        for (let f = 0; f < 140; f++) person.update(1000 / 24, home);
        expect(body.projection).toBeUndefined();
        expect(body.bones.handR.o).toEqual(handR.o);
        expect(body.bones.handL.o).toEqual(handL.o);
        expect(body.expression).toEqual([0, 0, 0, 0]);
        await person.become(wear(role, pack(role, model)), person.at, true);
        for (let f = 0; f < 30; f++) person.update(1000 / 30, home);
        expect(person["body"]).toBe(body);
        expect(body.pocket).toBeCloseTo(0);
        const { chest, handR: r, handL: l } = body.bones;
        expect(Math.min(l.o[2], r.o[2])).toBeLessThan(chest.o[2] - 0.24);
        expect(Math.max(l.o[2], r.o[2])).toBeGreaterThan(chest.o[2] - 0.19);
      }
    },
  );
});

describe("animated Role contacts", () => {
  it.each(roles)(
    "keeps %s planted, with attached wrists and no reversal through a fast lift",
    async (role) => {
      for (const look of [
        outfit(role, "echo", "restless"),
        outfit(role, "rook", "restless"),
        pack(role, "ember"),
        CAST[role].look,
      ]) {
        const person = await arrive(role, look);
        const body = person["body"]!;
        const p = body.bearing!;
        expect(roleAtRest(p)).toBe(role);
        let previous = restingWrists(body.bones, body.pocket);
        let turn = 1,
          flex = 1,
          drift = 0,
          step = 0,
          contact = 0;
        const fps = 36;
        const cadence = character[p.mood].cadence;
        for (let i = 1; i <= Math.ceil((5.8 * fps) / cadence); i++) {
          person.update(1000 / fps, home);
          const now = restingWrists(body.bones, body.pocket);
          for (const key of ["foreR", "handR", "foreL", "handL"] as const)
            turn = Math.min(
              turn,
              dot(now[key].z, previous[key].z),
              dot(now[key].y, previous[key].y),
            );
          for (const [upper, fore, hand] of [
            [now.armL, now.foreL, now.handL],
            [now.armR, now.foreR, now.handR],
          ] as const) {
            flex = Math.min(flex, dot(hand.y, fore.y));
            drift = Math.max(
              drift,
              Math.abs(len(sub(upper.o, fore.o)) - 0.285),
              Math.abs(len(sub(fore.o, hand.o)) - 0.262),
            );
          }
          step = Math.max(step, Math.abs(now.footR.o[2] - 0.08), Math.abs(now.footL.o[2] - 0.08));
          previous = now;
          const t = (i * cadence) / fps;
          if (t < 2.74 || t > 3.9) continue;
          const right = indexTip(now.handR, body.fingers![0]!);
          const left = indexTip(now.handL, body.fingers![4]!, -1);
          const local = sub(right, now.chest.o);
          switch (role) {
            case "lawman":
              expect(len(sub(left, at(now.head, [-0.086, -0.013, -0.03])))).toBeLessThan(0.04);
              expect(now.foreL.o[2]).toBeLessThan(now.armL.o[2]);
              break;
            case "fixer":
              expect(len(sub(right, at(now.head, [0.032, 0.082, -0.086])))).toBeLessThan(0.023);
              break;
            case "solo":
              expect(dot(local, now.chest.x)).toBeLessThan(-0.062);
              expect(dot(local, now.chest.y)).toBeGreaterThan(0.066);
              break;
            case "rockerboy":
              expect(body.fingers![4]).toBeGreaterThan(0.78);
              expect(body.fingers![5]).toBeLessThan(0.17);
              expect(body.fingers![7]).toBeGreaterThan(0.72);
              break;
            case "media": {
              expect(body.projection?.finder).toBe(true);
              const screen = body.projection!;
              expect(screen.centre[2] + screen.up[2]).toBeLessThan(now.head.o[2] - 0.032);
              expect(screen.centre[0]).toBeGreaterThan(now.handL.o[0]);
              expect(screen.centre[0]).toBeLessThan(now.handR.o[0]);
              break;
            }
            case "nomad":
              expect(dot(local, now.chest.x)).toBeGreaterThan(0.05);
              expect(dot(local, now.chest.x)).toBeLessThan(0.158);
              expect(now.foreR.o[2]).toBeLessThan(now.armR.o[2]);
              break;
            case "medtech":
              expect(len(sub(right, now.handL.o))).toBeLessThan(0.063);
              expect(body.fingers![1]).toBeGreaterThan(0.6);
              break;
            case "tech":
              if (t < 2.96 || t > 3.8) expect(len(sub(left, now.handR.o))).toBeLessThan(0.079);
              if (t > 3.38 && t < 3.53) expect(len(sub(left, now.handR.o))).toBeGreaterThan(0.085);
              break;
            case "exec":
              if (t > 3.18 && t < 3.62) expect(len(sub(right, now.handL.o))).toBeLessThan(0.069);
              break;
          }
          contact++;
        }
        expect(contact).toBeGreaterThan(22);
        expect(turn).toBeGreaterThan(0.7);
        expect(flex).toBeGreaterThan(0.35);
        expect(drift).toBeLessThan(0.00001);
        expect(step).toBeLessThan(0.0001);
        expect(body.projection).toBeUndefined();
      }
    },
  );

  it.each(roles)(
    "hands %s back to the apartment for a walk, a sit and a change of clothes",
    async (role) => {
      const person = await arrive(role, outfit(role, "echo", "steady"));
      const body = person["body"]!;
      const frame = () => person.update(1000 / 30, home);
      const gesture = () => {
        for (let i = 0; i < 220 && person.resting < 3.15 / character.steady.cadence; i++) frame();
        expect(body.idleAt).not.toBeNull();
        expect(person.resting).toBeCloseTo(3.15 / character.steady.cadence, 1);
        const face = body.expression!;
        expect(face.every(Number.isFinite)).toBe(true);
        if (["tech", "medtech", "media", "exec"].includes(role)) {
          expect(face[4]).toBeGreaterThan(0.18);
          expect(face[7]).toBeGreaterThan(0.27);
        }
        const listening = expression(
          body.bearing!,
          person.resting,
          false,
          false,
          body.idleAt,
          "home",
          body.bones,
          -0.67,
        );
        expect([listening[1], listening[4], listening[7]]).toEqual([-0.67, 0, 0]);
        expect(!!body.projection).toBe(role === "media");
      };
      gesture();
      let last = body.bones;
      expect(person.goTo(home, { x: 3.2, y: 2.3 })).toBe(true);
      let step = 0,
        turn = 1;
      for (let f = 0; f < 32; f++) {
        frame();
        expect(body.projection).toBeUndefined();
        const current = body.bones;
        for (const key of ["foreR", "foreL", "handR", "handL"] as const) {
          step = Math.max(step, len(sub(current[key].o, last[key].o)));
          turn = Math.min(turn, dot(last[key].y, current[key].y));
        }
        last = current;
      }
      expect(step).toBeLessThan(0.135);
      expect(turn).toBeGreaterThan(0.61);
      gesture();
      const seat = home.items.find((i) => i.good === "crate")!;
      const sit = doingOf(home, person.at, seat.id, "sit");
      if ("reason" in sit) throw Error(sit.reason);
      person.use(sit);
      for (let i = 0; i < 150; i++) {
        frame();
        expect(body.projection).toBeUndefined();
      }
      expect(person.using?.use).toBe("sit");
      await person.become(wear(role, pack(role, "echo")), person.at, true);
      frame();
      expect(person["body"]).toBe(body);
      expect(person.using?.use).toBe("sit");
      expect(body.pocket).toBeCloseTo(0);
    },
  );
});
