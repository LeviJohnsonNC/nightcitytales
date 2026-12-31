import { BONES, bonesOf } from "@/features/play/people/bones";
import { BUILT } from "@/features/play/people/figureParts";
import { add, along, at, mix, mul, rad, type V } from "@/features/play/people/frames";
import { skeleton, type Pose } from "@/features/play/people/skeleton";
import { clothing } from "@/features/likeness/dress";
import { supporting } from "@/features/likeness/models/hands";
import { holsterFrame } from "@/features/likeness/mounts";
import { Models } from "@/features/likeness/models/renderer";
import { printAtlas } from "@/features/likeness/prints";
import { restOf, turnBy } from "../figures/body";
import { WOUNDS } from "../figures/shaders";
import type { Sitter, Dressed } from "../figures/studio";
import { figureOf, type Look } from "../skirmishCast";
import type { BarFight } from "./case";
import { beat, ease, type Moment } from "./score";
import { footlights } from "./portraitLight";
import type { Shot } from "./lens";
import {
  stance,
  leave,
  measure,
  departure,
  facing,
  stepIn as approachRail,
  type Role,
} from "./steps";

function dress(role: Role, look: Look) {
  const { body, head } = figureOf(look, null),
    build = BUILT[body]!;
  const rest = restOf(build);
  const pieces = clothing(look, body, head);
  const gun: Dressed = { part: "held-heavyPistol", colors: look.colors };
  return {
    role,
    look,
    build,
    rest,
    measures: measure(rest),
    holstered: [...pieces, { ...gun, mount: "hip" as const }],
    drawn: [...pieces, gun],
  };
}
type Actor = ReturnType<typeof dress>;
export function company({ state, cast }: BarFight) {
  const pick = (id: Role) => dress(id, cast(state.fighters[id]!, state.who).look);
  return { you: pick("you"), krail: pick("krail"), pin: pick("pin") };
}
type Company = ReturnType<typeof company>;

export const barTop = 1.046;
export const knuckles: V = [-0.27, 0.382, barTop + 0.028];
const base: Record<Role, V> = {
  you: [-0.6, 0, 0],
  krail: [0.55, -0.025, 0],
  pin: [1.24, -0.77, 0],
};
const still: Pose = {
  hip: [0, 0, 0.92],
  ...stance,
  right: [0.282, 0.052, 0.91],
  left: [-0.29, 0.054, 0.92],
  give: 0.55,
};

const blink = (t: number, v: number) => beat(t, v, v + 0.079, 0.065, 0.109);

function perform(actor: Actor, m: Moment) {
  const { clip, t, clock, alone, door } = m;
  const { look, build, role: id } = actor,
    size = look.size;
  const intro = clip === "enter",
    win = clip === "win",
    split = clip === "split",
    warning = clip === "warn";
  const draw = clip === "draw",
    run = clip === "flee" || door;
  const walk = t - departure(id, m);
  const shift = clock + (id === "pin" ? 7.41 : id === "you" ? 0 : 3.06);
  const breath = Math.sin(shift * 2.18 + 0.32 * Math.sin(shift * 1.1));
  const beatTime = shift % 6.71;
  const micro = 0.087 * Math.sin(shift * 5.4) + 0.13 * beat(shift % 3.16, 0.09, 0.57, 0.076);
  let eyelid = blink(beatTime, 3.97);
  let glance = micro,
    brow = -0.17,
    mouth = -0.19;
  const pose: Pose = { ...still };
  const fingers = new Float32Array([0.94, 0.85, 0.76, 0.71, 0.91, 0.85, 0.77, 0.69]);
  let offset: V = [0, 0, 0],
    heading = facing[id] * rad;
  const pull = draw && !door ? ease(m.first ? 0.35 : 1.18, m.first ? 0.76 : 1.63, t) : 0;
  const aim = draw && !door ? ease(m.first ? 0.65 : 1.55, m.first ? 1.12 : 2.14, t) : 0;
  const reaching = draw && !door ? ease(m.first ? 0.05 : 0.64, m.first ? 0.33 : 1.16, t) : 0;
  const brace = draw ? ease(1.36, 2.55, t) : 0;
  const ready = (id === "you" && m.first) || (id === "krail" && !m.first);
  const drawing = ready && pull > 0;

  if (id === "you") {
    const down = intro ? 1 - ease(8.8, 9.65, t) : 0;
    const focus = (win || split || warning) && !m.talk ? beat(t, 0.07, 0.91, 0.38, 0.35) : 0;
    const brave = intro ? beat(t, 9.35, 10.94, 0.55, 0.47) : 0;
    const touch = intro ? beat(t, 7.46, 8.01, 0.25, 0.35) : 0;
    const check = split ? beat(t, 1.26, 3.47, 0.14, 0.32) : 0;
    const relax = win ? ease(3.52, 4.86, t) : 0;
    const set = draw ? ease(1.41, 1.95, t) : 0;
    const knuckle = add(knuckles, [-0.016 * touch, 0, 0.016 * touch]);
    pose.hip = [
      0.012 + 0.011 * breath,
      -0.018 - 0.083 * brace,
      0.915 + 0.004 * breath - 0.108 * brace,
    ];
    pose.lean = 6 + breath * 0.72 + down * 3.8 + 3.2 * brace - 3 * relax;
    pose.yaw = 7 + breath - 13 * set;
    pose.hipYaw = -7;
    pose.roll = -3 + breath * 0.55;
    pose.head = [
      -9 - 13 * check + 2 * relax + 0.89 * focus,
      down * 17 - 5.2 + breath * 0.72 + 3 * relax - 1.7 * brave + 0.96 * focus,
    ];
    pose.left = mix(
      [-knuckle[1] / size, (knuckle[0] - base.you[0]) / size, knuckle[2] / size],
      [-0.27, 0.25, 1.15],
      set,
    );
    pose.leftElbow = [-0.96, -0.64, -0.78];
    pose.right = [0.248, 0.053, 0.944 + 0.009 * breath];
    if (draw && !ready) pose.right = mix(pose.right, [0.256, 0.044, 1.011], brace);
    const spread = draw ? 0.8 : ease(7.29, 8.7, intro ? t : 10);
    for (let i = 0; i < 4; i++)
      fingers[4 + i] =
        0.985 +
        0.015 * spread -
        0.108 * (intro ? beat(t, 7.54 + 0.055 * i, 8.04 + 0.045 * i, 0.174, 0.18) : 0);
    if (intro) eyelid = Math.max(blink(t, 8.84), eyelid * (1 - ease(8.5, 9.1, t)));
    if (!intro && !m.talk && t < 0.78) eyelid = warning ? blink(t, 0.456) : 0;
    if (intro && t > 11.34) eyelid = blink((clock - 11.34) % 5.76, 3.4);
    glance += -0.7 * check + 0.31 * down + 0.23 * beat(t, 9.23, 9.48, 0.06, 0.14) - 0.11 * focus;
    brow = -0.46 - 0.38 * ease(8.76, 9.76, intro ? t : 12) + relax * 0.8 - 0.22 * focus;
    mouth = -0.2 + 0.84 * relax + 0.23 * check - 0.26 * focus - 0.11 * brave;
  } else if (id === "krail") {
    const lean = intro ? ease(0.27, 3.51, t) : 1;
    const stepIn = intro ? 1 - ease(0.23, 1.61, t) : 0;
    const pressure = warning ? ease(0.15, 1.3, t) : 0;
    const inspect = intro ? beat(t, 3.9, 4.88, 0.32, 0.34) : 0;
    const back = win ? ease(0.84, 2.69, t) : 0;
    const snap = split ? beat(t, 1.59, 4.16, 0.623, 0.871) : 0;
    const shock = split ? ease(1.5, 2.26, t) : 0;
    const dart = win ? ease(0.79, 1.34, t) : 0;
    const glanceAtPin = !alone && win ? beat(t, 1.65, 2.98, 0.53, 0.34) : 0;
    pose.hip = [
      -0.015 + 0.01 * breath,
      0.019 + 0.039 * lean - 0.065 * shock - 0.062 * back - 0.083 * brace,
      0.913 + 0.005 * breath - 0.079 * brace,
    ];
    pose.hipYaw = -6;
    pose.lean = 6 + lean * 10 + breath * 0.85 + pressure * 4 - 15 * back - 9 * shock - 8 * brace;
    if (intro && t < 1.7) offset = approachRail(pose, t, size, stepIn, actor.measures);
    pose.roll = 3.57 + 1.12 * breath + pressure * 3;
    pose.yaw = 4 + 1.2 * breath + 39 * snap + 31 * glanceAtPin - 8 * stepIn - 6 * aim;
    pose.head = [
      -5 + 7 * aim + 67 * snap + 51 * glanceAtPin - 2 * inspect + 2 * pressure,
      -3.1 + 4 * inspect + 3 * dart + 1.06 * breath + pressure * 1.5,
    ];
    pose.right = [0.253, 0.126 + 0.017 * breath, 1.026 - 0.023 * inspect];
    const yieldHand = win ? beat(t, 1.28, 2.283, 0.46, 0.36) : 0;
    pose.left = [
      -0.288 - 0.075 * yieldHand,
      0.063 + 0.197 * yieldHand + 0.102 * stepIn,
      0.939 + 0.013 * breath + 0.27 * yieldHand,
    ];
    fingers.fill(0.72 + 0.255 * yieldHand - 0.155 * pressure, 4);
    fingers.fill(0.848 - 0.26 * back - 0.17 * shock, 0, 4);
    pose.leftElbow = [-0.66, -1, -0.31];
    if (draw && !ready) pose.left = mix(pose.left, [-0.28, 0.39, 1.42], brace);
    glance += 0.54 * inspect + 0.86 * (snap + glanceAtPin) - 0.84 * dart;
    eyelid = Math.max(blink(beatTime, 1.28), win ? blink(t, 0.82) : split ? blink(t, 1.62) : 0);
    brow = -0.64 - 0.21 * pressure + 0.84 * shock + 0.69 * dart - 0.25 * pull;
    mouth = warning ? 0.69 : 0.18 - 0.7 * dart - 0.57 * shock - 0.44 * pull;
    if (intro) {
      mouth -= 0.53 * beat(t, 3.19, 3.84, 0.24, 0.26) + 0.45 * beat(t, 4.88, 5.49, 0.27, 0.23);
      brow += 0.61 * beat(t, 4.31, 4.79, 0.19, 0.25);
    }
    if (draw) eyelid = blink(t, 1.1);
  } else {
    const eye = intro ? beat(t, 5.63, 6.6, 0.13, 0.26) : 0.12;
    const flinch = split || win ? ease(0.8, 1.35, t) : 0;
    const recoil = draw ? ease(1.42, 2.11, t) : 0;
    pose.hip = [0.042, -0.061 * flinch, 0.907 + 0.006 * breath - 0.095 * recoil];
    pose.lean = 9 + breath * 1.52 - 11 * flinch - 4 * recoil;
    pose.yaw = -8 + 2 * breath;
    pose.roll = -3.1;
    pose.head = [14 - 10 * eye - 18 * flinch, -1 + 10 * eye - 1 * flinch + breath * 1.36];
    const stop = split ? beat(t, 0.98, 1.72, 0.42, 0.4) : 0;
    pose.right = [
      0.158 + 0.104 * stop,
      0.122 + 0.143 * stop,
      1.103 + 0.01 * breath + 0.147 * flinch + 0.16 * stop,
    ];
    fingers.fill(0.64 + 0.35 * stop, 0, 4);
    pose.left = [-0.249, 0.024, 0.939 - 0.01 * breath];
    if (draw) pose.right = mix(pose.right, [0.27, 0.03, 0.99], recoil);
    glance += -0.72 * eye + (flinch ? -0.57 : 0.19);
    eyelid = Math.max(eyelid, blink(t, intro ? 6.51 : 1.04), blink(beatTime, 1.48));
    brow = 0.36 + flinch * 0.55;
    mouth = -0.26 - flinch * 0.48;
  }
  if (ready && draw && !door) {
    pose.right = mix(
      mix(mix(pose.right, [0.237, 0.028, 1.071], reaching), [0.264, 0.182, 1.269], pull),
      [0.091, 0.503, 1.341],
      aim,
    );
    pose.rightElbow = mix([0.55, -0.55, -1], [0.56, -0.74, -1], reaching);
    pose.aim = mix([0, -0.15, -1], [-0.176, 1, 0.113], ease(0.1, 1, pull * 0.65 + aim * 0.35));
    fingers.fill(1 - reaching, 0, 4);
  }
  if (walk >= 0) ({ offset, heading } = leave(pose, id, walk, size, actor.measures));
  const bones = bonesOf(skeleton(pose, build), undefined, drawing ? 0.17 : undefined);
  // Use the very same grip on the last frame on the belt and the first
  // frame in the hand. Ease into the renderer's fitted grasp before lifting.
  const belt = holsterFrame(bones.pelvis);
  if (!drawing) {
    bones.grip = belt;
    if (ready && reaching > 0) {
      const fit = supporting(bones, "held-heavyPistol").bones;
      for (const joint of ["armR", "foreR", "handR"] as const) {
        const from = bones[joint],
          to = fit[joint];
        bones[joint] = along(
          mix(from.o, to.o, reaching),
          mix(from.y, to.y, reaching),
          mix(from.z, to.z, reaching),
        );
      }
    }
  } else if (pull < 1) {
    const u = pull * (2 - pull);
    const to = bones.grip;
    bones.grip = along(mix(belt.o, to.o, u), mix(belt.y, to.y, u), mix(belt.z, to.z, u));
  }
  if (id === "you") {
    const release = run ? ease(0, 0.376, walk) : draw ? ease(1.41, 1.95, t) : 0;
    if (release < 1) {
      const hand = bones.handL;
      const hold = along(hand.o, [0.11, 1, 0.094], [-1, 0, -0.34]);
      bones.handL = along(hand.o, mix(hold.y, hand.y, release), mix(hold.z, hand.z, release));
    }
  }
  const pulse = Math.pow(0.5 + 0.5 * Math.cos(clock * 2.62 + base[id][0] * 1.92), 3);
  const sitter: Sitter = {
    id,
    parts: drawing ? actor.drawn : actor.holstered,
    bones,
    rest: actor.rest,
    heading,
    size,
    low: [0.27, 0.22, 0.4],
    high: [0.75, 0.54, 0.69],
    source: { way: [-0.34, 0.75, 0.56], color: [0.32 + 0.46 * pulse, 0.03, 0.076 + 0.16 * pulse] },
    // Free ends lag the lifted chin and the glance past Krail. The
    // tie, braid roots and cuffs stay on their own moving strands.
    drape:
      id === "you"
        ? [
            0.0028 * Math.sin(shift * 2.18 - 0.49) +
              (split
                ? 0.014 * beat(t, 1.49, 1.86, 0.22, 0.39) - 0.011 * beat(t, 3.7, 4.04, 0.24, 0.37)
                : 0) +
              (run ? 0.015 * ease(0, 0.55, walk) * Math.sin((walk - 0.14) * 8.8) : 0),
            0.0021 * breath + (intro ? -0.012 * beat(t, 9.27, 9.78, 0.39, 0.48) : 0.014 * brace),
            0.0015 * breath + (run ? 0.014 * ease(0, 0.65, walk) : 0),
            0,
          ]
        : undefined,
    expression: [eyelid, glance, brow, mouth],
    fingers,
  };
  const origin = add(base[id], offset);
  const world = (p: V) => add(origin, mul(turnBy(heading)(p), size));
  return {
    id,
    sitter,
    origin,
    world,
    eye: world(at(bones.head, [0, 0.08, 0.004])),
    wrist: world(bones.handL.o),
    gun: world(bones.grip.o),
  };
}

export function tableau(company: Company, m: Moment) {
  return {
    you: perform(company.you, m),
    krail: perform(company.krail, m),
    pin: perform(company.pin, m),
  };
}
export type Tableau = ReturnType<typeof tableau>;

export const fittings = new Map([
  ["board-kaia", "board-totentanz/ember"],
  ["board-rusk", "board-totentanz/krail"],
  ["fitted-kaia", "totentanz/ember"],
  ["fitted-kaia-braids", "totentanz/ember"],
  ["fitted-kaia-optics", "totentanz/ember"],
  ["fitted-rusk", "totentanz/krail"],
  ["fitted-rusk-whiskers", "totentanz/krail"],
  ["fitted-rusk-optics", "totentanz/krail"],
]);

export type CloseUp = {
  model: string;
  finish: string;
  perform: (sitter: Sitter, moment: Moment, toPartner: V) => void;
};

export async function castModels(gl: WebGL2RenderingContext, company: Company, closeUp?: CloseUp) {
  const bank = new Models(gl, closeUp ? footlights + closeUp.finish : footlights);
  const models = closeUp ? new Map(fittings) : fittings;
  if (closeUp) {
    for (const [key, file] of fittings) {
      if (file === "totentanz/ember") models.set(key, closeUp.model);
      if (file === "board-totentanz/ember") models.set(key, "board-" + closeUp.model);
    }
  }
  const looks = Object.values(company).map((a) => a.look);
  // Both camera distances use the same sculpt. The far pack leaves out
  // individual fibres that only the portrait lens can resolve.
  await bank.load(looks, "board", ["held-heavyPistol"], models);
  if (!looks.every((look) => bank.covers(look))) throw new Error("Missing cast");
  printAtlas(gl);
  const limbs = new Float32Array(BONES.length),
    wounds = new Float32Array(WOUNDS * 4);
  return (scene: Tableau, shot: Shot, m: Moment) => {
    for (const actor of Object.values(scene)) {
      if (m.alone && actor.id === "pin") continue;
      const { origin, sitter } = actor;
      const mat = shot.view.slice();
      for (let i = 0; i < 4; i++) {
        mat[12 + i]! += mat[i]! * origin[0] + mat[4 + i]! * origin[1] + mat[8 + i]! * origin[2];
        for (let c = 0; c < 12; c += 4) mat[c + i]! *= sitter.size;
      }
      bank.draw(
        sitter,
        mat,
        // The existing insert path selects the full mesh. Side zero keeps
        // its generic combat flash off the dedicated club lighting.
        shot.close ? { ...shot, side: 0 } : shot,
        1,
        [
          [1.01, 0.18, 0.37],
          [0.282, 0.33, 0.878],
        ],
        limbs,
        wounds,
      );
    }
  };
}
