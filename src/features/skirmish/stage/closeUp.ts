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
  gun?: { power: number; charge: "rail" | "zap" | "scream" | null } | undefined;
  duel?: { id: string; target: string } | undefined;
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
  const centre = add(mix(head, muzzle, 0.38), [0, 0, -0.09 - narrow * 0.14]);
  const distance = 2.15 - sweep * 0.76;
  const span = Math.abs(dot(sub(muzzle, head), right));
  const high = Math.max(
    1.15 - sweep * 0.24,
    (span * 1.12 + 0.33) / aspect,
    Math.abs(dot(sub(head, muzzle), up)) + 0.74,
  );
  return perspective({ width, height }, ratio, side, t, { to, right, up, centre, distance, high });
}

/** Sweep from the face toward the weapon in profile, on the same side
 * of the line throughout. Rise above the scope on long guns. */
export function portraitAngle(
  size: Size,
  ratio: number,
  head: V,
  muzzle: V,
  heading: number,
  side: number,
  t: number,
) {
  const aspect = size.width / size.height;
  const narrow = Math.min(1, Math.max(0, (1.25 - aspect) / 0.8));
  const reach = sub(muzzle, head);
  const long = Math.min(1, Math.max(0, (Math.hypot(...reach) - 0.76) / 0.35));
  const sweep = t * (0.6 + 0.4 * t);
  const yaw = heading - side * (0.54 + 1.08 * sweep - 0.12 * long * narrow);
  const slope = 0.169 - 0.224 * sweep + long * (0.284 - 0.17 * sweep);
  const to = unit([Math.cos(yaw), Math.sin(yaw), slope]);
  const across: V = [-Math.sin(yaw), Math.cos(yaw), 0];
  const roll = 0.118 - 0.23 * long + 0.08 * sweep;
  const right = unit(add(across, mul(cross(to, across), -side * roll)));
  const up = cross(to, right);
  const distance = 2.36 - 0.4 * sweep;
  const bias = 0.424 + (0.23 * dot(reach, to)) / distance;
  const centre = add(mix(head, muzzle, bias), [
    0,
    0,
    -0.093 - narrow * 0.091 + 0.047 * long * (1 - narrow),
  ]);
  // Fit both anchors in perspective. Allow room for hair at the far end,
  // and for the flash at the near end without losing the muzzle offscreen.
  const margin = (v: V, x: number, y: number) => {
    const offset = sub(v, centre);
    const scale = distance / Math.max(0.26, distance - dot(offset, to));
    return (
      2 *
      scale *
      Math.max((Math.abs(dot(offset, right)) + x) / aspect, Math.abs(dot(offset, up)) + y)
    );
  };
  const high = Math.max(
    0.946 - 0.142 * sweep,
    margin(head, 0.176, 0.248),
    margin(muzzle, 0.088, 0.161),
  );
  return perspective(size, ratio, side, t, { to, right, up, centre, distance, high });
}

/** Move from the side of the pair toward the defender's shoulder as
 * the blade rises. In portrait look along the line from the outset. */
export function duelAngle(
  size: Size,
  ratio: number,
  attacker: V,
  defender: V,
  side: number,
  t: number,
) {
  const across = sub(defender, attacker);
  const separation = Math.hypot(across[0], across[1]);
  const aspect = size.width / size.height;
  const narrow = Math.min(1, Math.max(0, (1.48 - aspect) / 1.04));
  const turn = ease.both(t) * 0.58 + t * 0.42;
  const heading = Math.atan2(across[1], across[0]);
  const high = 1.88 - 0.96 * turn + 0.12 * narrow;
  const distance = separation + 1.32;
  const anchor = 0.3 - 0.18 * turn;
  const depth = separation / (2 * distance);
  const span =
    high *
    aspect *
    (anchor * (1 + depth) + (0.33 + 0.19 * turn + 0.2 * narrow * (1 - turn)) * (1 - depth));
  const yaw = heading - side * Math.asin(Math.min(0.94, span / Math.max(0.01, separation)));
  const to = unit([Math.cos(yaw), Math.sin(yaw), -0.095 + 0.18 * turn]);
  const horizontal: V = [-Math.sin(yaw), Math.cos(yaw), 0];
  const right = unit(add(horizontal, mul(cross(to, horizontal), side * (0.14 - 0.22 * turn))));
  const up = cross(to, right);
  // The near head grows faster than the far one. Anchor the striker
  // after perspective division and only let the near shoulder leave.
  const inset = dot(across, to) / 2;
  const far = high * (1 + inset / distance);
  const centre = add(
    add(attacker, mul(to, inset)),
    add(mul(right, side * anchor * far * aspect), mul(up, (turn * 0.11 - 0.066) * far)),
  );
  return perspective(size, ratio, side, t, { to, right, up, centre, distance, high });
}

function perspective(
  { width, height }: Size,
  ratio: number,
  side: number,
  t: number,
  {
    to,
    right,
    up,
    centre,
    distance,
    high,
  }: { to: V; right: V; up: V; centre: V; distance: number; high: number },
) {
  const aspect = width / height;
  const key = unit(add(add(mul(right, side * 0.93), up), mul(to, -0.42)));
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

/** Gather light along the rail, or inside a dish. Both the lens and
 * the reflection on the hands follow the same point in space. */
export function charging({ gun, t }: Pick<Insert, "gun" | "t">, grip: V, muzzle: V) {
  const kind = gun?.charge;
  if (!kind) return;
  const power = t * t;
  const color: V =
    kind === "rail" ? [0.08, 0.61, 1] : kind === "scream" ? [1, 0.71, 0.16] : [0.94, 0.13, 1];
  const at = mix(grip, muzzle, kind === "rail" ? 0.24 + 0.76 * ease.both(t) : 0.77 + 0.23 * power);
  return { at, power, color };
}

/** Defocused signs slipping behind the shoulder, then a flash in front of
 * it. Project both ends of the recoiling gun through the same lens. */
export function lightCloseUp(
  glass: HTMLCanvasElement,
  { size: { width, height }, side, t, flash, gun }: Insert,
  shot: ReturnType<typeof firingAngle>,
  muzzle: V,
  grip: V,
  sword: boolean,
  charge: ReturnType<typeof charging>,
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
    const power = Math.min(1.12, 0.63 + (gun?.power ?? 1) * 0.24);
    ctx.scale(m * power, m * power);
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
    // An incandescent core runs down the bore, with shorter jets to either side.
    ctx.scale(flash, flash);
    for (let i = 0; i < 13; i++) {
      ctx.save();
      ctx.rotate(Math.sin(i * 24.2) * 0.77);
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
  if (charge || (sword && t > 0.24 && t < 0.98)) {
    // The strip light catches the blade from its guard to its tip.
    const travel = (t - 0.24) / 0.74;
    const p = shot.project(charge?.at ?? mix(grip, muzzle, 0.13 + 0.87 * travel));
    const tint = charge
      ? `rgb(${charge.color.map((c) => Math.round(c * 255)).join(" ")})`
      : "#87e8ff";
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.translate(p.x, p.y);
    ctx.rotate(-side * 0.21);
    ctx.globalAlpha = charge?.power ?? Math.sin(Math.PI * travel);
    ctx.scale(m, m);
    if (charge) {
      for (let i = 0; i < 23; i++) {
        const a = i * 2.4 + t * 0.77;
        const r = 0.009 + 0.22 * (1 - t) * (0.6 + 0.4 * Math.cos(i * 52));
        const x = Math.cos(a),
          y = Math.sin(a);
        ctx.strokeStyle = i % 4 ? tint : "#ffffff";
        ctx.lineWidth = 0.003;
        ctx.beginPath();
        ctx.moveTo(x * r, y * r);
        ctx.lineTo(x * r * 1.46, y * r * 1.46);
        ctx.stroke();
      }
    }
    const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.14);
    bloom.addColorStop(0, "#ffffff");
    bloom.addColorStop(0.18, tint);
    bloom.addColorStop(1, "transparent");
    ctx.fillStyle = bloom;
    ctx.fillRect(-0.15, -0.15, 0.3, 0.3);
    ctx.scale(3, 0.08);
    ctx.fillRect(-0.15, -0.15, 0.3, 0.3);
  }
  ctx.restore();
}
