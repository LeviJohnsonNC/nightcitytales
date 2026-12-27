/** Short exposures for the original board. Its figures change poses
 * at fixed times, so use that clock for the weapon and the impact too. */
import type Phaser from "phaser";
import type { Point } from "@/engine";
import type { PlaybackFrame } from "../combatPlayback";
import { SHOT_TIMING } from "./characterAnimation";
import { drawContact } from "./impactFlash";

const { fire, impact } = SHOT_TIMING;
const linger = 190;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function attackCue(frame: PlaybackFrame, elapsed: number, calm: boolean) {
  if (
    calm ||
    frame.animate === false ||
    (frame.kind !== "attack" && frame.kind !== "cover") ||
    elapsed < fire ||
    elapsed >= impact + linger
  )
    return null;
  return {
    progress: clamp((elapsed - fire) / (impact - fire)),
    age: elapsed - impact,
    landed: frame.hit === true && elapsed >= impact,
  };
}

type Pen = Phaser.GameObjects.Graphics;
type Cue = NonNullable<ReturnType<typeof attackCue>>;

export function drawAttack(
  g: Pen,
  frame: PlaybackFrame,
  cue: Cue,
  from: Point,
  target: Point,
  height: number,
) {
  const { age, progress } = cue;
  const x = target.x - from.x,
    y = target.y - from.y;
  const span = Math.hypot(x, y) || 1;
  const way = { x: x / span, y: y / span };
  const melee = frame.attackStyle === "melee";
  // Let a missed round clear the silhouette on either diagonal.
  const off = frame.hit === false ? height * 0.58 : 0;
  const to = { x: target.x - way.y * off, y: target.y + way.x * off };
  const heavy = frame.weaponRange === "shotgun_slug" || frame.weaponRange === "sniper_rifle";
  if (melee) {
    // Sweep from the registered tip of the strike pose, reaching the
    // point of contact on the same frame as the hit sound.
    const reach = progress + 0.22 * (1 - (1 - clamp(age / 110)) ** 2);
    const bow = Math.min(height * 0.4, span * 0.45) * (x < 0 ? -1 : 1);
    const fade = 1 - clamp(age / 165);
    const edge = (k: number) => {
      const t = reach - k * progress;
      const bend = bow * t * (1 - t) * 4;
      return {
        x: from.x + (to.x - from.x) * t + way.y * bend,
        y: from.y + (to.y - from.y) * t - way.x * bend,
      };
    };
    for (let i = 0; i < 14 && fade > 0; i++) {
      const a = edge(i / 14),
        b = edge((i + 1) / 14);
      const k = (1 - i / 14) * fade;
      const width = height * k;
      g.lineStyle(width * 0.22, 0xff2a4d, k * 0.42).lineBetween(a.x, a.y, b.x, b.y);
      g.lineStyle(width * 0.046, 0xfff4d2, k * 0.95).lineBetween(a.x, a.y, b.x, b.y);
    }
  } else if (age < 76) {
    const light = 1 - clamp(age / 76);
    const dx = to.x - from.x,
      dy = to.y - from.y;
    const head = { x: from.x + dx * progress, y: from.y + dy * progress };
    const back = Math.max(0, progress - light * 0.72);
    const size = height * (heavy ? 0.33 : 0.23) * light;
    for (const [r, color, alpha] of [
      [1, 0xff652c, 0.35],
      [0.5, 0xffd57a, 0.94],
      [0.19, 0xffffef, 1],
    ] as const) {
      const w = r * size;
      g.fillStyle(color, alpha * light)
        .fillTriangle(
          from.x - way.y * w * 0.43,
          from.y + way.x * w * 0.43,
          from.x + way.y * w * 0.43,
          from.y - way.x * w * 0.43,
          from.x + way.x * w * 1.94,
          from.y + way.y * w * 1.94,
        )
        .fillCircle(from.x, from.y, w * 0.4);
      g.lineStyle(w * 0.39, color, alpha * light).lineBetween(
        from.x + dx * back,
        from.y + dy * back,
        head.x,
        head.y,
      );
    }
  }
  if (!cue.landed) return;
  const actor = frame.targetId && frame.live.state.combatants[frame.targetId];
  const hurt = actor && frame.targetHpBefore !== undefined && actor.hp < frame.targetHpBefore;
  drawContact(
    g,
    target,
    {
      direction: way,
      age,
      ms: linger,
      size: heavy ? 0.76 : 0.58,
      color: frame.kind === "cover" ? 0xffac42 : hurt ? 0xff6342 : 0x77e4ff,
    },
    height,
    false,
  );
}
