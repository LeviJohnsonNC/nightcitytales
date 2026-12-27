import { renderer, pictures } from "./renderer";
import { Body, SQUARE } from "@/features/skirmish/figures/body";
import { bearing } from "@/features/skirmish/figures/bearing";
import { unit, cross, dot, mul, add, type V, rad } from "@/features/play/people/frames";
import { IDLE } from "@/features/home/stage/acts";

export async function study(canvas: HTMLCanvasElement, art: [string, string, string]) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    depth: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) throw Error("Requires WebGL 2");
  const sample = renderer(gl, await pictures(...art));
  const body = new Body({ x: 0, y: 0 }, SQUARE, { woman: false, build: 1 }, "runner", null, 1);
  body.bearing = bearing("solo");
  body.strolls = true;
  body.quiet = true;
  body.as = { ...IDLE(0), hip: [0, 0, 0.936], head: [0, 0], roll: 0, yaw: 0 };
  body.settle();
  gl.enable(gl.DEPTH_TEST);
  const draw = ({
    angle = 28,
    pitch = 1,
    centre = 1.64,
    height = 0.35,
    glasses = false,
    blink = 0,
    light = 0,
  } = {}) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const a = angle * rad,
      e = pitch * rad,
      c = Math.cos(e),
      s = Math.sin(e);
    const to: V = [c * Math.sin(a), c * Math.cos(a), s];
    const right: V = [-Math.cos(a), Math.sin(a), 0];
    const up = cross(to, right);
    const centrePoint: V = [0, 0, centre];
    const key = unit(add(mul(up, 0.67), add(mul(right, light ? 0.84 : -0.64), mul(to, 0.64))));
    const x = (2 * canvas.height) / (canvas.width * height),
      y = 2 / height;
    const matrix = [
      right[0] * x,
      up[0] * y,
      -to[0] * 0.37,
      0,
      right[1] * x,
      up[1] * y,
      -to[1] * 0.37,
      0,
      right[2] * x,
      up[2] * y,
      -to[2] * 0.37,
      0,
      -dot(centrePoint, right) * x,
      -dot(centrePoint, up) * y,
      0,
      1,
    ];
    sample.glasses = glasses;
    sample.into(
      {
        id: "study",
        parts: [],
        bones: body.bones,
        rest: body.rest,
        heading: SQUARE,
        size: 1,
        low: [0.86, 0.79, 0.96],
        high: [1.02, 0.934, 0.9],
        fingers: body.fingers,
        expression: [blink, 0, 0, 0],
      },
      matrix,
      [0, 0, 0],
      { key, right, up, to },
    );
    if (gl.getError() !== gl.NO_ERROR) throw Error("Render error");
  };
  return { draw, body, sample };
}
declare global {
  interface Window {
    art: [string, string, string];
    model: Awaited<ReturnType<typeof study>>;
  }
}
const here = window;
const canvas = document.querySelector("canvas")!;
canvas.width = window.innerWidth * 2;
canvas.height = window.innerHeight * 2;
void study(canvas, here.art).then((m) => {
  here.model = m;
  let angle = 22,
    glasses = false;
  const render = () => m.draw({ angle, glasses, height: 0.286, centre: 1.663, pitch: 3 });
  render();
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    angle -= e.movementX * 0.43;
    render();
  };
  window.onkeydown = (e) => {
    if (e.key === "g") glasses = !glasses;
    else if (e.key === "ArrowLeft") angle -= 12;
    else if (e.key === "ArrowRight") angle += 12;
    else return;
    render();
  };
});
