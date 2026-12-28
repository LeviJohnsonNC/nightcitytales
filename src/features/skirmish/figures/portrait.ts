/** One of them on their own, close to: standing in the file the player picks them from, and
 * the small face of each that is kept as a picture (`tools/scenes/skirmish-faces.mjs`). */
import type { CharacterId } from "@/engine/skirmish";
import { characterOf } from "@/engine/skirmish";
import { BUILT } from "@/features/play/people/figureParts";
import { bonesOf, REST, type Bones } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import { cross, dot, type V } from "@/features/play/people/frames";
import { CAST, figureOf, kindOf, type Look } from "../skirmishCast";
import { clothing } from "@/features/likeness/dress";
import { IDLE } from "@/features/home/stage/acts";
import { design } from "@/features/likeness/models/design";
import { bearing } from "./bearing";
import { Body } from "./body";
import { CALL, INJECT, OFFER, PLACE, REACH, RELOAD, SHOUT, WEAVE, type Move } from "./moves";
import { RIGHT, Studio, UP, WIDE, type Sitter } from "./studio";

/** Facing out of the picture, and turned a little to one side of it. */
const FACING = -Math.PI / 4;
/** What each of them does when somebody looks their way. */
const FLOURISH: Record<CharacterId, Move> = {
  solo: RELOAD.long,
  netrunner: REACH,
  tech: PLACE,
  medtech: INJECT,
  rockerboy: SHOUT,
  media: CALL,
  exec: OFFER,
  lawman: CALL,
  fixer: WEAVE,
  nomad: RELOAD.long,
};
const partsOf = (who: CharacterId, armed: boolean) => {
  const { colors } = CAST[who].look;
  const { body, head, held } = figureOf(
    CAST[who].look,
    armed ? kindOf(characterOf(who).guns[0]!) : null,
  );
  return [...clothing(CAST[who].look, body, head), ...(held ? [{ part: held, colors }] : [])];
};
const bodyOf = (who: CharacterId, armed: boolean, turned: number) => {
  const { manner, look } = CAST[who];
  const body = new Body(
    { x: 0, y: 0 },
    FACING + turned,
    BUILT[figureOf(look, null).body]!,
    manner,
    armed ? kindOf(characterOf(who).guns[0]!) : null,
    look.size,
  );
  body.bearing = bearing(who, look.kit);
  body.quiet = !armed;
  if (!armed) {
    // A combative stance can put a fist or a guard across the face.
    body.strolls = true;
    body.as = { ...IDLE(0), head: [0, 0] };
  }
  body.mode = "ready";
  body.settle();
  return body;
};
/** The board looks down on everybody. A photograph does not, so they are leant back to meet
 * it: the same as standing nearer to their own height. */
const LEAN = -0.4;
export function leant(bones: Bones, heading: number, by = LEAN): Bones {
  const [x, y] = [Math.cos(heading), Math.sin(heading)];
  // The line across the picture, as they would call it.
  const across: V = [(y - x) * Math.SQRT1_2, (x + y) * Math.SQRT1_2, 0];
  const [cos, sin] = [Math.cos(by), Math.sin(by)];
  const turn = (v: V): V => {
    const k = dot(v, across) * (1 - cos);
    const side = cross(across, v);
    return [0, 1, 2].map((i) => v[i]! * cos + side[i]! * sin + across[i]! * k) as unknown as V;
  };
  return Object.fromEntries(
    Object.entries(bones).map(([name, f]) => [
      name,
      { o: turn(f.o), x: turn(f.x), y: turn(f.y), z: turn(f.z) },
    ]),
  ) as Bones;
}
const sitterOf = (who: CharacterId, body: Body, armed: boolean): Sitter => ({
  id: who,
  parts: partsOf(who, armed),
  bones: leant(body.bones, body.heading, armed ? undefined : -0.555),
  fingers: body.fingers,
  expression: body.expression,
  drape: body.drape,
  rest: body.rest,
  heading: body.heading,
  size: body.size,
  low: [0.92, 0.94, 1.02],
  high: [1.12, 1.1, 1.12],
});

/** Somebody alive on a canvas of their own, for as long as it is on the page. */
export class Portrait {
  private readonly studio = new Studio(1024, 1024);
  private body: Body | null = null;
  private who: CharacterId | null = null;
  private wanted: CharacterId | null = null;
  private frame = 0;
  private last = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly calm: boolean,
  ) {}
  async show(who: CharacterId) {
    this.wanted = who;
    await this.studio.load(
      partsOf(who, true).map((p) => p.part),
      [CAST[who].look],
      "brief",
    );
    if (this.wanted !== who) return;
    this.who = who;
    this.body = bodyOf(who, true, 0.42);
    cancelAnimationFrame(this.frame);
    if (this.calm) return this.draw();
    this.body.play(FLOURISH[who]);
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.step);
  }
  dispose() {
    this.wanted = null;
    cancelAnimationFrame(this.frame);
    this.studio.dispose();
  }
  private readonly step = (now: number) => {
    this.body?.update(Math.min(50, now - this.last));
    this.last = now;
    this.draw();
    this.frame = requestAnimationFrame(this.step);
  };
  private draw() {
    const { canvas, studio, body, who } = this;
    const pen = canvas.getContext("2d");
    if (!pen || !body || !who) return;
    const { width, height } = canvas;
    pen.clearRect(0, 0, width, height);
    // Their whole height, their boots, and a little air.
    const metre = height / 2.52;
    const patch = studio.draw([sitterOf(who, body, true)], metre).get(who)!;
    const k = 1 / studio.scale;
    pen.drawImage(
      studio.canvas,
      patch.x,
      patch.y,
      patch.width,
      patch.height,
      width * 0.5 - patch.footX * k,
      height * 0.92 - patch.footY * k,
      patch.width * k,
      patch.height * k,
    );
  }
}

/** Head and shoulders of one of them, from the crown to the collarbone. */
export async function mugshot(who: CharacterId, width: number, height: number) {
  const studio = new Studio(1024, 1024);
  try {
    await studio.load(
      partsOf(who, false).map((p) => p.part),
      [CAST[who].look],
      "portrait",
    );
    const body = bodyOf(who, false, 0.35);
    return photograph(studio, sitterOf(who, body, false), width, height);
  } finally {
    studio.dispose();
  }
}

/** A fresh, unarmed pose for the wearer's card, independent of the combat animation. */
export function sitterForCard(look: Look): Sitter {
  const { body, head } = figureOf(look, null);
  const frame = BUILT[body]!;
  const heading = -Math.PI / 4 + 0.36;
  const bones = bonesOf(skeleton({ ...REST, ...IDLE(0), head: [-7, 2] }, frame));
  return {
    id: "card",
    parts: clothing(look, body, head),
    rest: bonesOf(skeleton(REST, frame)),
    heading,
    size: look.size,
    low: [0.92, 0.94, 1.02],
    high: [1.12, 1.049, 1.03],
    bones: leant(bones, heading, -0.501),
  };
}

/** A card and a role thumbnail use the same camera. Frame the actual head
 * joint rather than searching for the highest pixel of a weapon or hat. */
export function photograph(studio: Studio, sitter: Sitter, width: number, height: number) {
  const look = sitter.parts[0]?.look;
  const parts = look && design(look).parts;
  const tall = [
    "hair-bun",
    "hair-afro",
    "hair-ponytail",
    "hair-braids",
    "hair-mohawk",
    "hair-spikes",
  ].some((name) => parts?.has(name));
  const hat = [
    "brim",
    "ballistic",
    "hardhat",
    "firehat",
    "hood",
    "hair-curls",
    "peaked",
    "cap",
  ].some((name) => parts?.has(name));
  const metre = height / (tall ? 0.526 : hat ? 0.49 : 0.443);
  const k = 2;
  // Where the middle of the head comes in the picture.
  const { o, z } = sitter.bones.head;
  const [x, y] = [Math.cos(sitter.heading), Math.sin(sitter.heading)];
  const local = o.map((v, i) => v + z[i]! * 0.02);
  const at: V = [local[0]! * y + local[1]! * x, -local[0]! * x + local[1]! * y, local[2]!];
  const px = metre * WIDE * sitter.size * k;
  const [across, up] = [dot(at, RIGHT) * px, dot(at, UP) * px];
  studio.stamp(sitter, width * k, height * k, metre * WIDE * k, {
    x: width * k * 0.5 - across,
    y: height * k * (tall ? 0.5 : hat ? 0.449 : 0.415) + up,
  });
  return printCard(studio, width, height, k);
}

/** The machine on the board supplies its actual paint and visor. Keep the
 * lens level and centre the chassis, independent of its flight or recoil. */
export function machinePhoto(
  studio: Studio,
  sitter: Sitter,
  flying: boolean,
  width: number,
  height: number,
) {
  const { id, parts, rest, room, only } = sitter;
  const k = 2;
  studio.stamp(
    {
      id,
      parts,
      rest,
      room,
      only,
      bones: rest,
      size: 1,
      heading: -Math.PI / 4 + 0.43,
      low: [0.93, 0.96, 1.03],
      high: [1.14, 1.1, 1.06],
    },
    width * k,
    height * k,
    (width * k) / (flying ? 1.52 : 1.13),
    { x: (width * k) / 2, y: height * k * (flying ? 0.51 : 0.81) },
  );
  return printCard(studio, width, height, k);
}

function printCard(studio: Studio, width: number, height: number, k: number) {
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  out.getContext("2d")!.drawImage(studio.canvas, 0, 0, width * k, height * k, 0, 0, width, height);
  return out;
}
