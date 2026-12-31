import { presenceOf } from "@/features/likeness/models/stance";
import type { Injury } from "@/engine/skirmish";
import type { Device } from "./chrome";
import { BUILT, type HeldKind } from "../play/people/figureParts";
import { unit } from "../play/people/frames";
import { castBearing } from "../skirmish/figures/castBearing";
import { Studio, type Rgb, type Sitter } from "../skirmish/figures/studio";
import { bearing } from "../skirmish/figures/bearing";
import { changeHands, EXCHANGE } from "../skirmish/figures/handling";
import { Body, turnBy } from "../skirmish/figures/body";
import { CAST, figureOf, type Look } from "../skirmish/skirmishCast";
import { IDLE } from "../home/stage/acts";
import { clothing } from "./dress";
import { portraitView, PreviewPace, previewCentre } from "./previewSurface";

export type Light = "day" | "neon" | "amber" | "frost";
export type Pose = "still" | "idle" | "walk" | "ready";
/** A paused, unsaved fitting can supply its own animation clock and a
 * presentation pose. No direction is retained for subsequent views. */
export type Fitting = {
  span: number;
  z: number;
  x: number;
  direct: (
    body: Body,
  ) => Pick<
    Sitter,
    | "bones"
    | "expression"
    | "fingers"
    | "pocket"
    | "projection"
    | "placed"
    | "sight"
    | "drape"
    | "hairTips"
  >;
};
type Lighting = { key: Rgb; low: Rgb; high: Rgb; rims: [Rgb, Rgb] };
// Give the hands and holster time to read in the mirror. The board keeps its own clock.
const DRAW_RATE = 0.56;
export const lights: Record<Light, Lighting> = {
  day: {
    key: [0.54, 0.84, 0.68],
    low: [0.85, 0.9, 1.01],
    high: [0.94, 0.92, 0.92],
    rims: [
      [0.88, 0.59, 0.44],
      [0.4, 0.75, 0.99],
    ],
  },
  neon: {
    key: [-0.96, 0.47, 0.72],
    low: [0.8, 0.41, 0.82],
    high: [0.67, 0.84, 1.14],
    rims: [
      [1.58, 0.045, 0.65],
      [0.16, 1.3, 1.5],
    ],
  },
  amber: {
    key: [0.82, 0.6, 0.72],
    low: [0.77, 0.56, 0.6],
    high: [1.1, 0.83, 0.7],
    rims: [
      [1.56, 0.64, 0.21],
      [0.15, 0.88, 1.11],
    ],
  },
  frost: {
    key: [-0.6, 0.33, 0.66],
    low: [0.42, 0.57, 0.78],
    high: [0.7, 0.97, 1.04],
    rims: [
      [0.4, 1.18, 1.02],
      [0.58, 0.35, 1.54],
    ],
  },
};

/** The same body and equipment as the moving board. Render on demand
 * for a still and cap the moving mirror so it can share a phone with the room. */
export class Preview {
  private studio: Studio;
  private gl: WebGL2RenderingContext;
  private body?: Body;
  private parts: ReturnType<typeof clothing> = [];
  private swap?:
    { left: number; kind: HeldKind | null; parts: ReturnType<typeof clothing> } | undefined;
  private wanted = 0;
  private frame = 0;
  private suspended = false;
  private zoom = true;
  private angle = 0;
  private light: Light = "day";
  private pose: Pose = "still";
  private elapsed = 0;
  private previous = 0;
  private paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private deployed: Device | undefined;

  private pace = new PreviewPace();

  constructor(
    canvas: HTMLCanvasElement,
    private readonly rest?: () => void,
    corrective = "",
  ) {
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      depth: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) throw new Error("WebGL 2 is unavailable");
    this.gl = gl;
    this.studio = new Studio(0, 0, gl, true, corrective);
    gl.enable(gl.DEPTH_TEST);
  }
  async dress(
    look: Look,
    pose: Pose = "still",
    injury: Injury | null = null,
    hurt = 0,
    weapon?: HeldKind | null,
  ) {
    const request = ++this.wanted;
    const manner = CAST[look.style?.role ?? look.signature ?? "solo"].manner;
    const kit = look.kit?.weapons;
    const kind =
      pose !== "ready" || weapon === null
        ? null
        : (kit?.find((w) => w.kind === weapon)?.kind ?? kit?.[0]?.kind ?? null);
    const { body, head, held } = figureOf(look, kind);
    const layers = clothing(look, body, head, kind);
    if (held) layers.push({ part: held, colors: look.colors });
    await this.studio.load(
      layers.map((p) => p.part),
      [look],
      "portrait",
    );
    if (request !== this.wanted) return;
    const style = look.style
      ? bearing(
          look.style.role,
          look.kit,
          look.style.wardrobe.attitude,
          injury,
          hurt,
          look.likeness?.build,
        )
      : { ...castBearing(look, manner), injury, hurt };
    style.presence = pose === "still" ? "inspection" : presenceOf(look);
    const spec = BUILT[body]!;
    const previous = this.body;
    // Keep the exact stride, expression and spring offsets when the player
    // recolors the same garment. Respect pause even half way through a step.
    const keep =
      previous &&
      this.pose === pose &&
      previous.spec === spec &&
      previous.size === look.size &&
      previous.manner === manner &&
      previous.bearing?.role === style.role &&
      previous.bearing.presence === style.presence &&
      previous.bearing.offset === style.offset &&
      previous.bearing.mood === style.mood &&
      previous.bearing.waist === style.waist &&
      previous.bearing.front === style.front &&
      previous.bearing.load === style.load &&
      previous.bearing.coat === style.coat &&
      previous.bearing.beltRig === style.beltRig &&
      previous.bearing.toolRoll === style.toolRoll &&
      previous.bearing.injury === injury &&
      previous.bearing.hurt === hurt;
    this.pose = pose;
    this.deployed = undefined;
    if (keep && previous) {
      const rig = previous;
      rig.bearing = style;
      if (rig.kind !== kind && !this.paused) {
        if (this.swap?.kind === kind) this.swap.parts = layers;
        else {
          rig.play(changeHands(rig.kind, kind, rig.behind), DRAW_RATE);
          this.swap = { left: EXCHANGE / DRAW_RATE, kind, parts: layers };
        }
        this.draw();
        return;
      }
      if (this.swap || rig.kind !== kind) {
        rig.stop();
        rig.kind = kind;
        rig.settle();
      }
    } else {
      const rig = new Body({ x: 0, y: 0 }, Math.PI / 2, spec, manner, kind, look.size);
      rig.bearing = style;
      rig.strolls = pose !== "ready";
      rig.quiet = this.paused;
      if (pose === "walk") rig.pace = 1.44;
      else if (pose !== "ready") {
        rig.as = { ...IDLE(0), head: [0, 0] };
        // Hold the fitting pose at the start of the idle. Breathing and
        // blinking continue, but no gesture covers an implant or garment.
        rig.idleAt = 0;
      }
      rig.settle();
      this.elapsed = 0;
      this.previous = performance.now();
      this.body = rig;
    }
    this.swap = undefined;
    this.parts = layers;
    this.draw();
  }
  view(angle: number, zoom: boolean, light: Light, paused = false, fitting?: Fitting) {
    this.angle = angle;
    this.zoom = zoom;
    this.light = light;
    if (this.paused !== paused) this.previous = performance.now();
    if (this.paused && !paused) this.pace.optIn();
    this.paused = paused;
    this.draw(paused ? fitting : undefined);
  }
  redraw() {
    this.draw();
  }
  deploy(device?: Device) {
    this.deployed = device;
    this.draw();
  }
  private tick = () => {
    const now = performance.now();
    const delay = now - this.previous;
    if (delay < 1000 / 30 - 1 || (this.rest && this.pace.yieldToInput(now, delay))) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    if (this.rest) {
      const inspecting =
        this.pose === "still" &&
        !this.parts.some(
          (p) => p.device && (p.device === this.deployed ? 1 : 0) !== (p.extension ?? 0),
        );
      if (this.pace.hold(delay, inspecting)) {
        this.rest();
        return;
      }
    }
    this.draw();
  };
  private draw = (fitting?: Fitting) => {
    cancelAnimationFrame(this.frame);
    const { studio, gl, body, zoom } = this;
    if (!body || this.suspended || gl.isContextLost()) return;
    const now = performance.now();
    const ms = Math.min(90, Math.max(0, now - this.previous));
    this.previous = now;
    const animate = !this.paused;
    if (animate) {
      body.quiet = false;
      this.elapsed += ms * 0.001;
      if (this.pose === "idle") body.idleAt = this.elapsed;
      // The mirror tracks the root. Let the rig travel at its true speed
      // so the back of a long coat catches air just as it does in the room.
      if (this.pose === "walk") body.at.y += body.pace * ms * 0.001;
      const draw = this.swap;
      if (draw && ms >= draw.left) {
        body.update(draw.left);
        body.kind = draw.kind;
        this.parts = draw.parts;
        this.swap = undefined;
        body.update(ms - draw.left);
      } else {
        if (draw) draw.left -= ms;
        body.update(ms);
      }
    }
    for (const p of this.parts)
      if (p.device) {
        const step = animate ? ms / 260 : 1;
        p.extension = Math.max(
          0,
          Math.min(1, (p.extension ?? 0) + (p.device === this.deployed ? step : -step)),
        );
      }
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const take = fitting?.direct(body);
    const heading = Math.PI / 2 + (this.angle * Math.PI) / 180;
    const { width, height } = gl.canvas;
    const portrait = zoom
      ? portraitView(width, height, turnBy(heading)(body.bones.head.o), body.size)
      : null;
    const sy = 2 / (fitting?.span ?? 2.31),
      sx = (sy * height) / width;
    const held =
      !zoom && body.kind
        ? this.parts.find((p) => !p.mount && p.part === "held-" + body.kind)
        : undefined;
    const stow = body.stow;
    const x = held
      ? previewCentre(body.bones.grip, studio.tip(held.part), heading, body.size, 1 / sx, stow)
      : 0;
    const matrix = portrait?.matrix ?? [
      -sx,
      0,
      0,
      0,
      0,
      0,
      -0.37,
      0,
      0,
      sy,
      0,
      0,
      (fitting?.x ?? x) * sx,
      -(fitting?.z ?? 1.038) * sy,
      0,
      1,
    ];
    const { rims, low, high, key } = lights[this.light];
    studio.rims = rims;
    studio.into(
      {
        id: "preview",
        parts: this.parts,
        bones: take?.bones ?? body.bones,
        rest: body.rest,
        heading,
        size: body.size,
        fingers: body.fingers,
        projection: body.projection,
        pocket: body.pocket,
        sight: body.sight,
        release: body.release,
        stow,
        clenched: body.clenched,
        drape: body.drape,
        hairTips: body.hairTips,
        expression: body.expression,
        ...take,
        low,
        high,
      },
      matrix,
      [0, 0, 0],
      {
        right: [-1, 0, 0],
        up: portrait?.up ?? [0, 0, 1],
        to: portrait?.to ?? [0, 1, 0],
        key: unit(key),
      },
    );
    if (animate) this.frame = requestAnimationFrame(this.tick);
  };
  suspend() {
    this.suspended = true;
    this.wanted++;
    cancelAnimationFrame(this.frame);
  }
  dispose() {
    this.suspend();
    this.studio.dispose();
  }
}
