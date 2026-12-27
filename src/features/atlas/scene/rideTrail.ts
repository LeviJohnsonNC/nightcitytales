import { routePath } from "../mapPins";
import { along, type Journey, type Shot } from "../journey";
import { type Frame, type Point, type View } from "./camera";

const full = Math.PI * 2;
const elevation = 0.34;
const colors = { cab: "#ffe961", foot: "#57fbff", vehicle: "#ff5087" };

/** This is an instrument layer on the glass, projected with the exact city
 * camera. Keep its pixel budget independent of the size of the print. */
export function rideTrail(
  canvas: HTMLCanvasElement,
  frame: Frame,
  view: View,
  journey: Journey,
  shot: Shot,
) {
  const { width, height } = frame;
  const scale = Math.min(1.65, window.devicePixelRatio, Math.sqrt(2_400_000 / (width * height)));
  const w = Math.round(width * scale),
    h = Math.round(height * scale);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const {
    path,
    leg: {
      request: { ride },
    },
  } = journey;
  const { point, progress, time, arrived } = shot;
  const ink = colors[ride];
  const pulse = (time % 1120) / 1120;
  const screen = (p: Point) => view.project(p, elevation);
  const cursor = screen(point);
  const drawLine = (line: Path2D, color: string, px: number, dash: number[] = []) => {
    ctx.setLineDash(dash);
    ctx.lineDashOffset = -time * 0.036;
    ctx.lineWidth = px;
    ctx.strokeStyle = color;
    ctx.stroke(line);
    ctx.setLineDash([]);
  };
  const ring = (p: Point, r: number, weight: number, color: string) => {
    const { x, y, depth } = screen(p);
    if (depth <= 0.03) return;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, full);
    ctx.lineWidth = weight;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  // Clip once per path, then reuse it for the halo, core and dashes. A
  // long leg can run through the near plane while the cursor stays in view.
  const trail = new Path2D(routePath([...path.slice(0, point.i), point], view, elevation));
  const ahead = new Path2D(routePath([point, ...path.slice(point.i)], view, elevation));
  const end = path.at(-1)!;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.globalAlpha = arrived ? 0.4 : 1;
  drawLine(ahead, "#03101de0", 5);
  drawLine(ahead, "#dbffff", 2.3, [6, 8]);
  drawLine(trail, "#02101ddb", 7);
  drawLine(trail, ink + "30", 16);
  drawLine(trail, ink + "8a", 6);
  drawLine(trail, ink, 3, ride === "foot" ? [1, 7] : []);
  if (ride !== "foot") drawLine(trail, "#fffdee", 1.4);
  for (const span of path)
    if (span.crossing) {
      ring(span, 6, 5, "#031124");
      ring(span, 6, 2, "#dcefff");
    }
  ring(end, 15 + pulse * 27, 1.7, "#ffffff77");
  ring(end, 12, 5, "#091429");
  ring(end, 12, 2, "#ffffff");
  if (arrived) {
    ctx.globalAlpha = 1;
    return;
  }

  const back = screen(along(journey, progress - 0.008));
  const front = screen(along(journey, progress + 0.008));
  ctx.save();
  ctx.translate(cursor.x, cursor.y);
  const weight = width >= 820 ? 1.35 : 1;
  ctx.scale(weight, weight);
  ctx.rotate(Math.atan2(front.y - back.y, front.x - back.x));
  ctx.shadowColor = ink;
  ctx.shadowBlur = 12;
  ctx.fillStyle = "#071024";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  if (ride === "foot") {
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, full);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    for (const step of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(step * Math.cos(time / 110) * 3, step * 3.6, 4, 1.8, 0, 0, full);
      ctx.fill();
    }
  } else {
    // Twin hot exhausts and a checked roof distinguish the two rides even in monochrome.
    const streak = ride === "cab" ? 32 : 76;
    const glow = ctx.createLinearGradient(-streak, 0, -9, 0);
    glow.addColorStop(0, ink + "00");
    glow.addColorStop(1, ink);
    ctx.fillStyle = glow;
    for (const y of [-6, 4]) ctx.fillRect(-streak, y, streak - 9, 2);
    ctx.fillStyle = "#0b162c";
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(-12, 10);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    if (ride === "cab") {
      for (let i = 0; i < 3; i++) ctx.fillRect(i * 3 - 5, i === 1 ? -3 : 0, 3, 3);
    } else {
      ctx.fillRect(-4, -1.4, 10, 2.8);
    }
  }
  ctx.restore();
}
