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
  hairTips: body.hairTips,
  rest: body.rest,
  heading: body.heading,
  size: body.size,
  low: [0.92, 0.94, 1.02],
  high: [1.12, 1.1, 1.12],
});

/** The file has only one sitter. Its small canvas can keep the figure directly
 * instead of copying a whole character sheet to another context every frame. */
export class Portrait {
  private readonly studio = new Studio(1, 1);
  readonly canvas = this.studio.canvas;
  private body: Body | null = null;
  private wanted: CharacterId | null = null;
  private revision = 0;
  private frame = 0;
  private last = 0;
  private lost = false;
  private spread = 0;

  constructor(
    private readonly calm: boolean,
    private readonly fallback: (unavailable: boolean) => void,
  ) {
    this.canvas.addEventListener("webglcontextlost", this.retire);
    this.canvas.addEventListener("webglcontextrestored", this.resume);
  }
  resize() {
    const { canvas } = this;
    const bounds = canvas.getBoundingClientRect();
    const density = Math.min(2, Math.max(1.25, devicePixelRatio || 1));
    const width = Math.round(bounds.width * density);
    const height = Math.round(bounds.height * density);
    if (!width || !height || (width === canvas.width && height === canvas.height)) return;
    canvas.width = width;
    canvas.height = height;
    this.draw();
  }
  private readonly retire = () => {
    this.lost = true;
    this.revision++;
    cancelAnimationFrame(this.frame);
    this.body = null;
    this.fallback(true);
  };
  private readonly resume = () => {
    this.lost = false;
    if (this.wanted) void this.show(this.wanted);
  };
  async show(who: CharacterId) {
    this.wanted = who;
    if (this.lost) return;
    const request = ++this.revision;
    cancelAnimationFrame(this.frame);
    this.body = null;
    try {
      await this.studio.load(
        partsOf(who, true).map((p) => p.part),
        [CAST[who].look],
        "brief",
      );
      if (this.revision !== request) return;
      this.body = bodyOf(who, true, 0.42);
      this.spread = !this.calm && who === "rockerboy" ? 1 : 0;
      this.last = performance.now();
      if (!this.calm) this.body.play(FLOURISH[who]);
      this.draw();
      this.fallback(false);
      if (!this.calm) this.frame = requestAnimationFrame(this.step);
    } catch {
      if (this.revision === request) {
        this.body = null;
        this.fallback(true);
      }
    }
  }
  dispose() {
    this.revision++;
    cancelAnimationFrame(this.frame);
    this.canvas.removeEventListener("webglcontextlost", this.retire);
    this.canvas.removeEventListener("webglcontextrestored", this.resume);
    this.studio.dispose();
  }
  private readonly step = (now: number) => {
    const elapsed = now - this.last;
    if (elapsed >= 1000 / 30 - 1) {
      const step = Math.min(50, elapsed);
      this.body?.update(step);
      if (!this.body?.playing) this.spread = Math.max(0, this.spread - step / 480);
      this.last = now;
      this.draw();
    }
    this.frame = requestAnimationFrame(this.step);
  };
  private draw() {
    const { canvas, studio, body, wanted } = this;
    if (!body || !wanted) return;
    const { width, height } = canvas;
    // Allow for Diesel's long barrel and Rivet kneeling. Howl throws both
    // arms wide. Ease closer once the gesture ends, without chasing the hands.
    const wide = this.spread * this.spread * (3 - 2 * this.spread);
    const fit = Math.min(height * 0.96, width * (1.44 - 0.43 * wide));
    const shift = wanted === "nomad" ? -0.067 : 0.052 * wide;
    studio.stamp(sitterOf(wanted, body, true), width, height, (fit / 2.52) * WIDE, {
      x: width / 2 + fit * shift,
      y: height / 2 + fit * (wanted === "tech" ? 0.397 : 0.42),
    });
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
