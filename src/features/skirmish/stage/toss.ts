/** Hand throws, including a live grenade being thrown back. The engine
 * has already picked the landing tile and everyone caught in the blast. */
import type { Point } from "@/engine";
import { LOB, THROW } from "../figures/moves";
import type { Director } from "./director";
import { unit, type Spot } from "./effects";
import type { PlanFloor } from "./planning";
import { ease, type Beat } from "./script";
import type { Actor } from "./troupe";

export type Grenade = Spot & { flight?: { at: (t: number) => Spot; t: number } };

export function arc(a: Spot, b: Spot, high: number) {
  return (t: number): Spot => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t + 4 * high * t * (1 - t),
  });
}

// The script carries spare time into its next beat. A tween starts on the
// actual frame instead, so its last sample can arrive after the next beat
// has already caught, bounced or planted the grenade.
function* motion(d: Director, ms: number, draw: (t: number) => void): Beat {
  let active = true;
  d.script.tween(ms, (t) => {
    if (active && t < 1) draw(t);
  });
  yield ms;
  active = false;
}

export function* toss(d: Director, actor: Actor, at: Point, how: "hand" | "belt" | Point): Beat {
  const { body } = actor;
  const back = typeof how === "object" ? how : null;
  const side = d.screenWay(at.x - body.at.x, at.y - body.at.y).x;
  const track = !d.calm() && !d.hurried && !d.camera.held;
  if (track) d.camera.frame([body.at], 2.1, 460, { snap: true, roll: side * -3, toward: at });
  else if (!d.camera.held) d.camera.frame([body.at, at], 1.42, 460, { fitAll: true, snap: true });
  actor.busy = true;
  body.face = Math.atan2(at.y - body.at.y, at.x - body.at.x);
  body.mode = "ready";
  body.look = at;
  d.sound.play("pin", d.pan(actor.id));
  yield back ? 60 : how === "hand" ? 160 : 200;
  actor.empty = true;
  body.play(THROW);
  yield* motion(d, LOB, () => {
    d.lob = d.troupe.hand(actor);
  });
  d.sound.play("swing", d.pan(actor.id), 0.6);
  const from = d.troupe.hand(actor);
  if (back) {
    const was = { ...body.at };
    d.script.tween(300, (t) => {
      body.at = { x: was.x + (back.x - was.x) * t, y: was.y + (back.y - was.y) * t };
    });
  }

  const [dx, dy] = unit(from, at);
  const distance = Math.hypot(at.x - from.x, at.y - from.y);
  const hop = Math.min(distance * 0.3, how === "hand" ? 0.8 : 0.7);
  const first = { x: at.x - dx * hop, y: at.y - dy * hop, z: 0.08 };
  const rests = { ...at, z: 0.08 };
  const flight = 380 + distance * 26;
  const throwTo = arc(from, first, 1.7);
  const chase = d.camera.track(at, flight, side * 5);
  yield* motion(d, flight, (t) => {
    const p = throwTo(t);
    d.lob = { ...p, flight: { at: throwTo, t } };
    if (track) chase(t, p, 0.48 + p.z * 0.64, 1.83 + 0.52 * ease.both(t));
  });
  d.lob = first;
  actor.empty = actor.busy = false;
  d.sound.play("bounce", 0, 0.9);
  const bounce = arc(first, rests, how === "hand" ? 0.32 : 0.3);
  const ms = how === "hand" ? 210 : 200;
  // Hold low for the bounce. The landing must stay in view if the
  // player hurries halfway through a long throw.
  if (track && !d.camera.held)
    d.camera.frame([at], d.hurried ? 1.5 : 2.36, ms + 150, {
      roll: d.hurried ? 0 : -side * 2.1,
      tight: true,
    });
  yield* motion(d, ms, (t) => {
    d.lob = { ...bounce(t), flight: { at: bounce, t } };
  });
  d.lob = rests;
  d.sound.play("bounce", 0, 0.6);
}

/** Sample the actual path behind the fuse, including on slow frames.
 * The ground shadow stays beneath the casing and softens at the apex. */
export function drawGrenade(
  { over, paint, map }: PlanFloor,
  lob: Grenade,
  scale: number,
  now: number,
  calm: boolean,
) {
  const p = map.project(lob);
  const m = map.pixelsPerMetre;
  const r = m * Math.max(0.095, 4 / scale);
  const y = p.y - lob.z * m;
  const shadow = r * (2.2 + 0.45 * lob.z);
  paint.fillStyle(0x07030b, 0.72 / (1 + lob.z)).fillEllipse(p.x, p.y, shadow, shadow * 0.56);
  const path = !calm && lob.flight;
  if (path) {
    let end = { x: p.x, y };
    for (let i = 0; i < 9; i++) {
      const z = path.t - (i + 1) * 0.024;
      const point = path.at(Math.max(0, z));
      const floor = map.project(point);
      const start = { x: floor.x, y: floor.y - point.z * m };
      const k = 1 - i / 9;
      over.lineStyle(r * k, 0xff3421, 0.25 * k).lineBetween(start.x, start.y, end.x, end.y);
      over.lineStyle(r * 0.3, 0xffbd6c, 0.94 * k * k).lineBetween(start.x, start.y, end.x, end.y);
      end = start;
      if (z <= 0) break;
    }
  }

  const pulse = calm ? 0.6 : (1 + Math.cos(now / 41)) / 2;
  const tilt = path ? 0.7 + path.t * Math.PI * 4 : 0.7;
  const x = Math.cos(tilt) * r,
    dy = Math.sin(tilt) * r;
  over.fillStyle(0xff3920, 0.18 * pulse).fillCircle(p.x, y, 2.4 * r);
  over.fillStyle(0x0a0d14, 1).fillCircle(p.x, y, r);
  over.lineStyle(r * 0.14, 0xe9f1f4, 0.88).strokeCircle(p.x, y, r * 0.94);
  over.lineStyle(r * 0.89, 0x6a7474).lineBetween(p.x - x, y - dy, p.x + x, y + dy);
  over.lineStyle(r * 0.54, 0x2b3739).lineBetween(p.x - dy, y + x, p.x + dy, y - x);
  over.fillStyle(0xff4122, 0.85).fillCircle(p.x, y, (0.53 + pulse * 0.27) * r);
  over.fillStyle(0xffefd4, 1).fillCircle(p.x, y, (0.21 + pulse * 0.2) * r);
}
