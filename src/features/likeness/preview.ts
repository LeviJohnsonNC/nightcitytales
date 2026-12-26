import type { Device } from "./chrome";
import { BUILT } from "../play/people/figureParts";
import { unit } from "../play/people/frames";
import type { Appearance } from "../play/people/appearance";
import { Studio } from "../skirmish/figures/studio";
import { Body } from "../skirmish/figures/body";
import { figureOf } from "../skirmish/skirmishCast";
import { IDLE } from "../home/stage/acts";
import { clothing } from "./dress";

/** A straight-on inspection camera in the same figure studio as the apartment. */
export class Preview {
  private studio: Studio;
  private gl: WebGL2RenderingContext;
  private body?: Body;
  private parts: ReturnType<typeof clothing> = [];
  private wanted = 0;
  private frame = 0;
  private until = 0;
  private zoom = true;
  private angle = 0;
  private neon = false;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      depth: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) throw new Error("WebGL 2 is unavailable");
    this.gl = gl;
    this.studio = new Studio(0, 0, gl);
    gl.enable(gl.DEPTH_TEST);
  }
  async dress(look: Appearance) {
    const request = ++this.wanted;
    const { body, head } = figureOf(look, null);
    const layers = clothing(look, body, head);
    await this.studio.load(layers.map((p) => p.part));
    if (request !== this.wanted) return;
    const pose = new Body({ x: 0, y: 0 }, Math.PI / 2, BUILT[body]!, "runner", null, look.size);
    pose.as = { ...IDLE(0), head: [0, 0] };
    pose.settle();
    this.body = pose;
    this.parts = layers;
    this.draw();
  }
  view(angle: number, zoom: boolean, neon: boolean) {
    const turned = angle !== this.angle;
    this.angle = angle;
    this.zoom = zoom;
    this.neon = neon;
    if (turned && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      this.until = performance.now() + 490;
    this.draw();
  }
  private deployed: Device | undefined;
  private previous = 0;
  deploy(device?: Device) {
    this.deployed = device;
    this.previous = performance.now();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const p of this.parts) if (p.device) p.extension = p.device === device ? 1 : 0;
    } else this.until = Math.max(this.until, this.previous + 330);
    this.draw();
  }
  private draw = () => {
    cancelAnimationFrame(this.frame);
    const { studio, gl, body, neon, zoom } = this;
    if (!body) return;
    const now = performance.now();
    const step = (now - this.previous) / 260;
    this.previous = now;
    for (const p of this.parts)
      if (p.device) {
        p.extension = Math.max(
          0,
          Math.min(1, (p.extension ?? 0) + (p.device === this.deployed ? step : -step)),
        );
      }
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const k = zoom ? body.size : 1;
    const v = zoom ? 0.54 : 2.29,
      y = zoom ? 1.64 : 1.07;
    const sx = ((2 / v) * gl.canvas.height) / gl.canvas.width;
    const sy = 2 / v;
    const matrix = [-sx / k, 0, 0, 0, 0, 0, -0.37, 0, 0, sy / k, 0, 0, 0, -y * sy, 0, 1];
    studio.rims = neon
      ? [
          [1, 0.03, 0.38],
          [0.15, 0.85, 1],
        ]
      : [
          [0.7, 0.49, 0.39],
          [0.38, 0.68, 0.89],
        ];
    studio.into(
      {
        id: "preview",
        parts: this.parts,
        bones: body.bones,
        rest: body.rest,
        heading: Math.PI / 2 + (this.angle * Math.PI) / 180,
        size: body.size,
        low: neon ? [0.65, 0.38, 0.81] : [0.92, 0.94, 1.03],
        high: neon ? [0.58, 0.81, 1.1] : [0.89, 0.87, 0.87],
      },
      matrix,
      [0, 0, 0],
      {
        right: [-1, 0, 0],
        up: [0, 0, 1],
        to: [0, 1, 0],
        key: unit(neon ? [-0.96, 0.35, 0.62] : [0.54, 0.84, 0.68]),
      },
    );
    if (this.until > performance.now()) this.frame = requestAnimationFrame(this.draw);
  };
  dispose() {
    this.wanted++;
    cancelAnimationFrame(this.frame);
    this.studio.dispose();
  }
}
