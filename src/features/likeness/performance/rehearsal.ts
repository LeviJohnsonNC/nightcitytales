/** Unsaved review only. The comparison is built from real Preview bodies
 * and the original Totentanz director. It never identifies a person by
 * display name, skin, face plate or a campaign record. */
import { BASE_FACE, type Likeness } from "@/engine/likeness";
import { dressed } from "@/features/creator/figureLook";
import { IDLE } from "@/features/home/stage/acts";
import { rad } from "@/features/play/people/frames";
import { Body } from "@/features/skirmish/figures/body";
import type { Look } from "@/features/skirmish/skirmishCast";
import { ease, type Moment } from "@/features/skirmish/totentanz/score";
import { exampleFor } from "../examples";
import { Preview, type Fitting } from "../preview";
import { echo, ember, koa } from "./pilot";
import { comb, relaxed } from "./stock";

export type Lead = "koa" | "echo" | "ember";
export const length = { koa: 480, echo: 188, ember: 249 };
export const start = { koa: 0, echo: -65, ember: 0 };
export type Shot = { frame: number; angle: number; wide: boolean };
type Skin = ReturnType<Fitting["direct"]>;

// Koa's exact creator recipe from the body language review. A shared
// portrait plate alone is deliberately insufficient to select a take.
export const koaLook: Likeness = {
  ...BASE_FACE,
  skin: "#935741",
  face: "square",
  nose: "wide",
  brow: "heavy",
  eyes: "narrow",
  hair: "bun",
  color: "#2fe8ff",
  ink: "teardrop",
  scar: "cheek",
};
export function wardrobe(lead: Exclude<Lead, "ember">): Look {
  const look = dressed({
    face: lead === "koa" ? koaLook : exampleFor("echo")!.traits,
    role: lead === "koa" ? "tech" : "solo",
    outfit: "asia_pop",
    manner: "steady",
  });
  if (lead === "koa") return look;
  return {
    ...look,
    kit: {
      ...look.kit!,
      weapons: [{ kind: "rifle", name: "Rifle", id: "assault_rifle", mount: "sling" }],
    },
  };
}

// Advance the same body once, even with two views. Seeking backwards
// resets the real springs, planted soles and cloth from the same pose.
export function rehearsal(lead: Exclude<Lead, "ember">) {
  let body: Body;
  let tick = -1;
  return (seed: Body, frame: number, pilot: boolean): Skin => {
    if (tick < 0 || frame < tick) {
      body = new Body({ ...seed.at }, seed.heading, seed.spec, seed.manner, seed.kind, seed.size);
      body.bearing = seed.bearing;
      if (lead === "koa") {
        body.strolls = true;
        body.as = { ...IDLE(0), head: [0, 0] };
        body.idleAt = 0;
      }
      body.settle();
      tick = 0;
    }
    while (tick < frame) {
      tick++;
      if (lead === "koa") body.idleAt = tick / 60;
      else {
        body.mode = tick >= 36 && tick < 126 ? "aim" : "ready";
        body.brace = body.mode === "aim" ? 1 : 0;
        if (tick === 90) body.recoil(1);
      }
      body.update(1000 / 60);
    }
    // The shot still breaks at 1.5s. Give the prop time to accelerate
    // and settle before it, and the stock time to leave the cheek after.
    const raise = ease(36, 67, tick) * (1 - ease(126, 162, tick));
    const take = pilot ? (lead === "koa" ? koa(body) : echo(body, raise, tick / 60)) : undefined;
    return {
      bones: body.bones,
      expression: body.expression,
      pocket: body.pocket,
      projection: body.projection,
      fingers: body.fingers,
      sight: body.sight,
      drape: body.drape,
      hairTips: body.hairTips,
      ...take,
    };
  };
}

/** Editorial cuts only. Both versions enter each scene at the same instant. */
export function moment(frame: number): Moment {
  const clip = frame < 155 ? "enter" : "win";
  const t =
    frame < 155 ? 8.81 + frame / 60 : frame < 205 ? (frame - 155) / 60 : 5.62 + (frame - 205) / 60;
  return {
    clip,
    t,
    clock: t + (clip === "enter" ? 0 : 11.4),
    alone: false,
    first: false,
    door: false,
  };
}

export function framing(lead: Exclude<Lead, "ember">, { angle, wide }: Shot) {
  if (wide)
    return {
      span: lead === "koa" ? 2.03 : 1.86,
      z: lead === "koa" ? 0.98 : 0.885,
      x: lead === "koa" ? 0 : -0.15 * Math.sin(angle * rad),
    };
  if (lead === "koa") return { span: 1.32, z: 1.24, x: 0 };
  // Leave room around the muzzle at the hold and at peak recoil on
  // either shoulder. Use one frame for both versions throughout.
  return { span: 1.17, z: 1.115, x: 0.046 * Math.cos(angle * rad) - 0.36 * Math.sin(angle * rad) };
}

export async function prepare(
  lead: Lead,
  pair: [HTMLCanvasElement, HTMLCanvasElement],
  lean: boolean,
) {
  if (lead === "ember") {
    const [{ openClub }, { barFight, opening }] = await Promise.all([
      import("@/features/skirmish/totentanz/stage"),
      import("@/features/skirmish/totentanz/case"),
    ]);
    const game = barFight(opening());
    const paint = await Promise.all(
      pair.map((canvas, i) => {
        const gl = canvas.getContext("webgl2", {
          alpha: false,
          antialias: false,
          powerPreference: "high-performance",
          preserveDrawingBuffer: true,
        });
        if (!gl) throw Error("WebGL 2 is unavailable");
        return openClub(gl, game, i === 1 ? ember : undefined);
      }),
    );
    return ({ frame }: Shot) => {
      const now = moment(frame);
      for (const draw of paint) draw(now, lean);
    };
  }
  const actors = pair.map(
    (canvas, i) =>
      new Preview(canvas, undefined, i === 1 ? (lead === "echo" ? comb : relaxed) : undefined),
  );
  const look = wardrobe(lead);
  const pose = rehearsal(lead);
  await Promise.all(
    actors.map((actor) => {
      actor.view(0, false, "neon", true);
      return actor.dress(look, lead === "koa" ? "idle" : "ready");
    }),
  );
  return (shot: Shot) => {
    const camera = framing(lead, shot);
    actors.forEach((actor, i) =>
      actor.view(shot.angle, false, "neon", true, {
        ...camera,
        direct: (seed) => pose(seed, shot.frame, i === 1),
      }),
    );
  };
}
