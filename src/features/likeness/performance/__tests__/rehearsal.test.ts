import { describe, expect, it } from "vitest";
import { BUILT } from "@/features/play/people/figureParts";
import { at, dot, len, rad, sub, unit, type V } from "@/features/play/people/frames";
import { bearing } from "@/features/skirmish/figures/bearing";
import { Body } from "@/features/skirmish/figures/body";
import { CAST, figureOf } from "@/features/skirmish/skirmishCast";
import { company, tableau } from "@/features/skirmish/totentanz/actors";
import { barFight, opening } from "@/features/skirmish/totentanz/case";
import { film } from "@/features/skirmish/totentanz/lens";
import { lengthOf, type Moment } from "@/features/skirmish/totentanz/score";
import { presenceOf } from "../../models/stance";
import { echo, ember, koa } from "../pilot";
import { length, moment, rehearsal, wardrobe } from "../rehearsal";
import takes from "../takes.json";

function seed(name: "koa" | "echo") {
  const look = wardrobe(name),
    kind = name === "koa" ? null : "rifle";
  const spec = BUILT[figureOf(look, kind).body]!;
  const { role, wardrobe: outfit } = look.style!;
  const body = new Body({ x: 0, y: 0 }, Math.PI / 2, spec, CAST[role].manner, kind, look.size);
  body.bearing = bearing(role, look.kit, outfit.attitude, null, 0, look.likeness?.build);
  body.bearing.presence = presenceOf(look);
  return body;
}
const distance = (a: V, b: V) => len(sub(a, b));
const angle = (a: V, b: V) => Math.acos(Math.min(1, Math.max(-1, dot(unit(a), unit(b))))) / rad;

describe("three unsaved performances", () => {
  it("bakes finite samples with unique increasing timestamps", () => {
    for (const group of Object.values(takes))
      for (const track of Object.values(group)) {
        let time = -1;
        for (const row of track) {
          if (row.length !== track[0]!.length || row[0]! <= time || !row.every(Number.isFinite))
            throw Error("Broken action at " + time);
          time = row[0]!;
        }
        expect(time).toBeGreaterThanOrEqual(0);
      }
  });

  it.each(["koa", "echo"] as const)(
    "keeps %s planted and fixed length through every frame and seek",
    (name) => {
      const body = seed(name),
        pose = rehearsal(name);
      const first = pose(body, 0, true);
      const sample = Math.floor(length[name] * 0.43);
      const checkpoint = pose(body, sample, true).bones;
      let previous = first.bones,
        drift = 0,
        step = 0,
        lengthError = 0,
        wrist = 0;
      for (let f = 0; f < length[name]; f++) {
        const base = pose(body, f, false);
        const { bones: k, placed } = pose(body, f, true);
        if (!placed || base.placed) throw Error("Direction leaked across the comparison");
        for (const side of ["R", "L"] as const) {
          const arm = k[`arm${side}`],
            fore = k[`fore${side}`],
            hand = k[`hand${side}`];
          lengthError = Math.max(
            lengthError,
            Math.abs(distance(arm.o, fore.o) - 0.285),
            Math.abs(distance(fore.o, hand.o) - 0.262),
          );
          step = Math.max(step, angle(fore.y, previous[`fore${side}`].y));
          drift = Math.max(drift, distance(k[`foot${side}`].o, first.bones[`foot${side}`].o));
          if (side === "R" || name === "echo") wrist = Math.max(wrist, angle(hand.y, fore.y));
        }
        previous = k;
      }
      expect(lengthError).toBeLessThan(0.0001);
      expect(drift).toBeLessThan(0.001);
      expect(step).toBeLessThan(9);
      expect(wrist).toBeLessThan(name === "koa" ? 29 : 40);
      expect(pose(body, sample, true).bones).toEqual(checkpoint);
      expect(pose(body, 0, true).bones).toEqual(first.bones);
    },
  );

  it("hooks Koa's hand to the moving belt, then looks down at the cuff", () => {
    const body = seed("koa"),
      pose = rehearsal("koa");
    let slip = 0;
    for (let f = 0; f < length.koa; f++) {
      const { bones: k, expression } = pose(body, f, true);
      slip = Math.max(slip, distance(k.handL.o, at(k.pelvis, [-0.201, 0.067, 0.13])));
      if (f === 164) {
        expect(angle(k.head.y, sub(k.handR.o, at(k.head, [0, 0.078, 0.004])))).toBeLessThan(24);
        expect(expression?.[4]).toBeGreaterThan(0.75);
      }
    }
    expect(slip).toBeLessThan(0.001);
  });

  it("keeps Echo's hands with the prop, looks along the raised sight, and responds on the shot", () => {
    const body = seed("echo"),
      pose = rehearsal("echo");
    let slip = 0,
      miss = 0;
    for (let f = 0; f < length.echo; f++) {
      const { bones: k } = pose(body, f, true),
        g = k.grip;
      slip = Math.max(
        slip,
        distance(k.handL.o, at(g, [-0.067, 0.247, -0.021])),
        distance(k.handR.o, at(g, [0.047, -0.096, -0.077])),
      );
      if (f >= 67 && f < 90) {
        const offset = sub(at(k.head, [0.031, 0.078, 0.004]), at(g, [0, 0, 0.099]));
        miss = Math.max(miss, Math.hypot(dot(offset, g.x), dot(offset, g.z)));
        expect(g.y[2]).toBeCloseTo(0, 3);
      }
      if (f === 92) {
        expect(g.y[2]).toBeGreaterThan(0.04);
        expect(g.y[2]).toBeLessThan(0.1);
      }
      if (f === 124) expect(Math.abs(g.y[2])).toBeLessThan(0.005);
    }
    expect(slip).toBeLessThan(0.001);
    expect(miss).toBeLessThan(0.016);
  });

  it("leaves other actions alone", () => {
    const tech = seed("koa"),
      solo = seed("echo");
    expect(koa(tech)).toBeUndefined();
    expect(echo(tech)).toBeUndefined();
    tech.strolls = true;
    tech.idleAt = 3;
    tech.pace = solo.pace = 1;
    expect(koa(tech)).toBeUndefined();
    expect(echo(solo)).toBeUndefined();
    solo.pace = 0;
    solo.behind = true;
    expect(echo(solo)).toBeUndefined();
  });

  it("keeps both comparison cuts inside the three intended portraits", () => {
    const actors = company(barFight(opening()));
    for (let f = 0; f < length.ember; f++) {
      const m = moment(f),
        scene = tableau(actors, m);
      expect(m.t).toBeLessThanOrEqual(lengthOf[m.clip]);
      expect(film(scene, m, 1.42).close).toBe(true);
    }
  });
  it("tracks a partner, plays the alternate reactions and leaves the draw untouched", () => {
    const actors = company(barFight(opening()));
    function stage(clip: Moment["clip"], t: number, talk = false, offset = 0) {
      const m = { ...moment(0), clip, t, talk };
      const { you, krail } = tableau(actors, m);
      const mark = sub(krail.eye, you.eye);
      const original = you.sitter.bones;
      ember.perform(you.sitter, m, [mark[0], mark[1], mark[2] + offset]);
      return { expression: you.sitter.expression!, free: original === you.sitter.bones };
    }
    expect(stage("draw", 0.8).free).toBe(true);
    expect(stage("flee", 0.3).free).toBe(true);
    expect(stage("enter", 7.8).free).toBe(true);
    expect(stage("warn", 0.43).expression[0]).toBeGreaterThan(0.9);
    expect(stage("win", 0.43).expression[0]).toBeLessThan(0.3);
    expect(stage("split", 0.57, true).expression[6]).toBeGreaterThan(0.4);
    expect(stage("win", 0.3, false, 0.04).expression[4]!).toBeLessThan(
      stage("win", 0.3, false, -0.04).expression[4]!,
    );
  });
  it("directs Ember's eyes, jaw and brow independently of the camera, props and scene partners", () => {
    const actors = company(barFight(opening()));
    const frames = [0, 10, 38, 90, 148, 172, 237].map((f) => {
      const m = moment(f);
      const scene = tableau(actors, m),
        baseline = tableau(actors, m);
      const camera = film(scene, m, 1.42);
      ember.perform(scene.you.sitter, m, sub(scene.krail.eye, scene.you.eye));
      expect(film(scene, m, 1.42)).toEqual(camera);
      expect(scene.krail.sitter.bones).toEqual(baseline.krail.sitter.bones);
      expect(scene.pin.sitter.bones).toEqual(baseline.pin.sitter.bones);
      expect(scene.you.sitter.bones.handL).toEqual(baseline.you.sitter.bones.handL);
      const expression = scene.you.sitter.expression!;
      expect(expression).toHaveLength(8);
      expect(expression.every(Number.isFinite)).toBe(true);
      return expression;
    });
    for (const channel of [0, 2, 4, 6]) {
      const values = frames.map((a) => a[channel]!);
      expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.42);
    }
  });
});
