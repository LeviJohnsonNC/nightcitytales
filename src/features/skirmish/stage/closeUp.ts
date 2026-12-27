/** A brief reverse angle on the shooter. The same rig that plays the action
 * is seen through a perspective lens. The board continues underneath, out
 * of focus, and takes over again at the instant of firing. */
import { add, cross, dot, mix, mul, sub, unit, type V } from "@/features/play/people/frames";
import type { Size } from "./camera";
import { ease } from "./script";

export type Insert = {
  layer: HTMLElement;
  size: Size;
  side: number;
  t: number;
  flash: number;
};

/** Eye and muzzle in metres from the figure's feet. Orbit on the same side
 * of the line of fire as the board, keeping the gun pointed down-screen. */
export function firingAngle(
  { width, height }: Size,
  ratio: number,
  head: V,
  muzzle: V,
  heading: number,
  side: number,
  t: number,
) {
  const aspect = width / height;
  const narrow = Math.min(1, Math.max(0, (1.25 - aspect) / 0.8));
  const sweep = ease.out(t) * 0.55 + t * 0.45;
  const yaw = heading - side * (1.38 + 0.99 * sweep + 0.14 * narrow);
  const to = unit([Math.cos(yaw), Math.sin(yaw), -0.24 + 0.36 * sweep]);
  const across: V = [-Math.sin(yaw), Math.cos(yaw), 0];
  const right = unit(add(across, mul(cross(to, across), -side * (0.22 - t * 0.15))));
  const up = cross(to, right);
  const key = unit(add(add(mul(right, side * 0.93), up), mul(to, -0.42)));

  const centre = add(mix(head, muzzle, 0.38), [0, 0, -0.09 - narrow * 0.14]);
  const distance = 2.15 - sweep * 0.76;
  const span = Math.abs(dot(sub(muzzle, head), right));
  const high = Math.max(
    1.15 - sweep * 0.24,
    (span * 1.12 + 0.33) / aspect,
    Math.abs(dot(sub(head, muzzle), up)) + 0.74,
  );
  const eye = add(centre, mul(to, distance));
  const far = 12,
    near = 0.12;
  const depth = (far + near) / (far - near);
  const row = (v: V, k: number) => [...mul(v, k), -dot(eye, v) * k];
  const w = row(to, -1);
  const x = row(right, (2 * distance) / (high * aspect));
  const y = row(up, (2 * distance) / high);
  const view = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    view[i * 4] = x[i]!;
    view[i * 4 + 1] = y[i]!;
    view[i * 4 + 2] = w[i]! * depth - (i === 3 ? (2 * far * near) / (far - near) : 0);
    view[i * 4 + 3] = w[i]!;
  }
  const density = Math.min(ratio, 1600 / width, 1280 / height);
  const project = (p: V) => {
    const delta = sub(p, eye);
    const scale = distance / (-dot(delta, to) * high);
    return {
      x: (0.5 + (dot(delta, right) * scale) / aspect) * width,
      y: (0.5 - dot(delta, up) * scale) * height,
    };
  };
  return {
    width: Math.max(1, Math.round(width * density)),
    height: Math.max(1, Math.round(height * density)),
    view,
    to,
    right,
    up,
    key,
    side,
    t,
    project,
  };
}

/** Defocused signs slipping behind the shoulder, then a flash in front of
 * it. Project both ends of the recoiling gun through the same lens. */
export function lightCloseUp(
  glass: HTMLCanvasElement,
  { size: { width, height }, side, t, flash }: Insert,
  shot: ReturnType<typeof firingAngle>,
  muzzle: V,
  grip: V,
) {
  const scale = Math.min(1, 1080 / Math.max(width, height));
  const w = Math.round(width * scale),
    h = Math.round(height * scale);
  if (glass.width !== w) glass.width = w;
  if (glass.height !== h) glass.height = h;
  const ctx = glass.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.scale(scale, scale);
  const m = Math.min(height, width * 1.25);
  ctx.globalCompositeOperation = "lighter";
  if (flash) {
    const end = shot.project(muzzle),
      start = shot.project(grip);
    ctx.translate(end.x, end.y);
    ctx.rotate(Math.atan2(end.y - start.y, end.x - start.x));
    ctx.scale(m, m);
    const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.6);
    bloom.addColorStop(0, "#ffffe5");
    bloom.addColorStop(0.11, "#ffcd74df");
    bloom.addColorStop(0.26, "#ff72195c");
    bloom.addColorStop(1, "#ff450000");
    ctx.fillStyle = bloom;
    ctx.globalAlpha = flash;
    ctx.fillRect(-0.61, -0.61, 1.22, 1.22);
    for (let i = 0; i < 30; i++) {
      const direction = Math.sin(i * 17.3) * 1.2;
      const speed = 0.6 + 0.38 * Math.cos(47 * i);
      const reach = (0.16 + (1 - flash) * 0.27) * speed;
      const x = Math.cos(direction),
        y = Math.sin(direction);
      ctx.beginPath();
      ctx.moveTo(reach * x, reach * y);
      ctx.lineTo((reach + 0.064 * speed) * x, (reach + 0.064 * speed) * y);
      ctx.lineWidth = 0.001 + 0.002 * speed;
      ctx.strokeStyle = "#ffcd83";
      ctx.stroke();
    }
    ctx.scale(flash, flash);
    for (let i = 0; i < 17; i++) {
      ctx.save();
      ctx.rotate(Math.sin(i * 24.2) * 1.06);
      ctx.beginPath();
      ctx.moveTo(-0.012, 0.039);
      const length = i === 0 ? 0.5 : 0.19 + 0.13 * Math.cos(i * 31.8);
      ctx.quadraticCurveTo(length * 0.42, 0.056, length, 0);
      ctx.quadraticCurveTo(length * 0.28, 0.006, -0.012, -0.046);
      ctx.fillStyle = i % 2 ? "#ffb635" : "#fffbe5";
      ctx.fill();
      ctx.restore();
    }
  } else {
    const travel = 0.25 * (ease.out(t) + t);
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-side * (0.22 - t * 0.15));
    for (let i = 0; i < 95; i++) {
      const seed = Math.sin(i * 17.3) * 0.5 + 0.5;
      const x = (((i * 0.618034 + travel * (0.12 + 0.35 * seed)) % 1) - 0.5) * width * 1.5 * side;
      const y = (((i * 0.41421) % 1) - 0.5) * height * 1.28;
      const r = (0.003 + 0.042 * seed ** 4) * m;
      const color = x * side < 0 ? "#fe255b" : i % 4 ? "#38d8ff" : "#ffb245";
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.09 + 0.19 * (1 - seed);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (i % 9 === 0) {
        ctx.globalAlpha = 0.7;
        ctx.fillRect(x, y, side * (0.05 + seed * 0.19) * m, 1 + seed * 5);
      }
    }
  }
  ctx.restore();
}
