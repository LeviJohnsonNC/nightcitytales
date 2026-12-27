/** What the harder ones do that nobody else does: a red line on somebody, a shield in the
 * face, a gun that has to cool, somebody else's hands in your chrome, and the dead getting up.
 * Told by the director like the rest of a fight. Nothing is decided here. */
import { centreOf, type Tile } from "@/engine";
import type { SkirmishEvent } from "@/engine/skirmish";
import type { V } from "@/features/play/people/frames";
import { BASH, INJECT, REACH, REVIVE, STUMBLE } from "../figures/moves";
import type { Director } from "./director";
import { unit, type Spot } from "./effects";
import { ease, type Beat } from "./script";
import { done, face } from "./special";
import type { Actor } from "./troupe";

type Of<T extends SkirmishEvent["type"]> = Extract<SkirmishEvent, { type: T }>;
export type Theirs = Of<"mark" | "unmark" | "shove" | "cool" | "breach" | "raise" | "mend">;
export const LASER = 0xff2a24;
const VENOM = 0xff3df2,
  MENDS = 0x4dff8d,
  FIRE = 0xff7a2e;

export function* theirs(d: Director, e: Theirs, kills: boolean): Beat {
  switch (e.type) {
    case "mark":
      return yield* mark(d, e);
    case "unmark":
      d.tell((f) => (f[e.id]!.marks = null));
      d.pop(e.id, "Loses the shot", "good");
      return void (yield d.quick ? 40 : 260);
    case "shove":
      return yield* shove(d, e);
    case "cool":
      return yield* cool(d, e.id);
    case "breach":
      return yield* breach(d, e, kills);
    case "raise":
      return yield* raise(d, e);
    case "mend":
      return yield* mend(d, e);
  }
}

/** It starts at the far end of the room and finishes on somebody's chest. */
function* mark(d: Director, e: Of<"mark">): Beat {
  const [who, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  d.acting = e.id;
  who.eye = e.targetId;
  who.aiming = true;
  d.cinema(true);
  d.lens?.set({ dark: 0.7 });
  d.camera.frame([who.body.at], 1.85, 420, { snap: true, roll: -2, creep: 0.05 });
  d.sound.play("raise", d.pan(e.id));
  yield 430;
  d.sound.play("laser");
  d.tell((f) => (f[e.id]!.marks = e.targetId));
  yield 260;
  if (d.told.arena.key === "skirmish:yard")
    d.camera.frame([who.body.at, target.body.at], 1.4, 520, { snap: true, fitAll: true });
  else d.camera.frame([target.body.at], 1.75, 520, { snap: true, roll: 1.6, creep: 0.05 });
  yield 420;
  d.stare(e.targetId);
  d.lens?.hit({ split: 0.05 });
  if (e.targetId === "you") d.lens?.tint(1, 0.1, 0.08, 0.3);
  d.pop(e.targetId, "Lined up", "bad");
  yield 640;
  done(d);
}

/** The whole weight of somebody behind a steel plate. */
export function* bash(d: Director, e: Of<"strike">, kills: boolean): Beat {
  const [who, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  const { body } = who;
  const home = { ...body.at };
  const way = face(who, target.body.at);
  d.acting = e.id;
  target.eye = who.id;
  d.cinema(true);
  d.lens?.set({ dark: 0.6 });
  d.camera.frame([home, target.body.at], 2.6, 420, { snap: true, tight: true, roll: 3 });
  const about = { id: e.targetId, tenths: e.tenths, need: e.impact.need, mine: false };
  d.chance?.({ ...about, roll: null });
  yield 330;
  body.play(BASH);
  yield 215;
  d.sound.play("swing", d.pan(e.id));
  const reach = Math.max(
    0,
    Math.hypot(target.body.at.x - home.x, target.body.at.y - home.y) - 0.95,
  );
  d.script.tween(100, (t) => {
    body.at = { x: home.x + way.x * reach * ease.in(t), y: home.y + way.y * reach * ease.in(t) };
  });
  yield 100;
  const { impact } = e;
  d.chance?.({ ...about, need: impact.need, roll: impact.roll, grade: impact.grade });
  if (impact.ward !== undefined) d.stopped(target, impact.ward, way);
  else if (impact.damage) {
    d.sound.play("bash", d.pan(e.targetId));
    d.land(target, impact, way, true, kills ? 1.5 : null);
    d.effects?.ring(target.body.at, 1.5, 0xbfe6ff, 260, 0.05);
    d.freeze(110);
    d.camera.shake(19);
    if (kills)
      d.collapse(target, [way.x * 3.4, way.y * 3.4, 1.4], 1.25, { slack: 0.3, reach: 0.6 });
  } else {
    d.pop(e.targetId, "Missed you", "miss");
    target.body.kick({ hip: [0, -3, -0.8], lean: [-420], roll: [240] });
  }
  // Whoever it was meant for is already on the way back from it.
  yield 60;
  d.script.tween(300, (t) => {
    const back = reach * (1 - ease.both(t));
    body.at = { x: home.x + way.x * back, y: home.y + way.y * back };
    if (t >= 1) who.busy = false;
  });
  if (kills) return;
  if (!impact.damage) yield 260;
  d.chance?.(null);
}
function* shove(d: Director, e: Of<"shove">): Beat {
  const target = d.troupe.get(e.id);
  const { body } = target;
  const from = { ...body.at };
  const to = d.troupe.spot(e.path.at(-1)!);
  target.busy = true;
  target.lean = null;
  body.play(STUMBLE);
  d.sound.play("stagger", d.pan(e.id));
  d.pop(e.id, "Thrown back", "bad");
  d.script.tween(360, (t) => {
    const k = ease.out(t);
    body.at = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
    if (t < 0.7) d.effects?.dust(body.at, 0.35);
  });
  d.camera.frame([from, to], 1.9, 360, { snap: true });
  yield 380;
  d.tell((f) => (f[e.id]!.tile = e.path.at(-1)!));
  yield 260;
  done(d);
}

function* cool(d: Director, id: string): Beat {
  const who = d.troupe.get(id);
  d.acting = id;
  d.camera.frame([who.body.at], 1.4, 380, { snap: true });
  yield 260;
  d.sound.play("vent", d.pan(id));
  d.pop(id, "Too hot to fire", "good");
  for (let i = 0; i < 6; i++) {
    d.cooling = { id, progress: (i + 1) / 6 };
    const at = d.troupe.muzzle(who);
    d.effects?.smoke(at, 3, 0.7, [0xd9e2ea, 0x9aa6b4]);
    if (i < 3) d.effects?.glow(at, 0.35, FIRE, 160, 0.6);
    yield 80;
  }
  d.cooling = null;
  d.tell((f) => (f[id]!.spent = false));
  yield 160;
}

/** Through the walls, and in at the back of the neck. */
function* breach(d: Director, e: Of<"breach">, kills: boolean): Beat {
  const [who, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  const mine = e.targetId === "you";
  d.acting = e.id;
  face(who, target.body.at);
  d.camera.frame([who.body.at], 1.9, 420, { snap: true, roll: 2.4, creep: 0.06 });
  d.cinema(true);
  d.lens?.set({ dark: 0.7, split: 0.012 });
  yield 330;
  who.body.play(REACH);
  const palm = () => who.body.spot("handL", [0, 0.1, 0]);
  const skull = () => target.body.spot("head", [0, -0.02, 0.1]);
  yield 420;
  d.sound.play("breach", mine ? 0 : d.pan(e.targetId));
  d.effects?.glow(palm(), 0.7, VENOM, 260, 0.9);
  d.effects?.ring(who.body.at, 1.6, VENOM, 420);
  d.camera.frame([target.body.at], 2.05, 420, { snap: true, roll: -2.8, creep: 0.08 });
  for (let i = 0; i < 6; i++) {
    const t = Math.min(1, 0.35 + i * 0.2);
    const to = (): Spot => {
      const [a, b] = [palm(), skull()];
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
    };
    d.effects?.arc(palm, to, VENOM, 150, 0.16);
    if (t >= 1) {
      target.body.kick({ head: [(i % 2 ? -1 : 1) * 280, 180], lean: [120] });
      d.effects?.glow(skull(), 0.5, VENOM, 160, 0.9);
      d.stare(e.targetId);
      d.lens?.hit({ split: 0.1, smear: 0.12 });
    }
    yield 72;
  }
  const { body } = target;
  if (mine) d.lens?.tint(1, 0.2, 0.9, 0.4);
  if (e.how === "eject") {
    const hand = body.spot("grip", [0, 0, -0.1]);
    d.sound.play("bounce", d.pan(e.targetId));
    for (let i = 0; i < 9; i++) {
      const round = (i / 9) * Math.PI * 2;
      d.effects?.casing(hand, { x: Math.cos(round), y: Math.sin(round) });
    }
    d.tell((f) => {
      const now = f[e.targetId]!;
      now.loaded = now.loaded.map((n, i) => (i === now.gun ? 0 : n));
    });
    d.pop(e.targetId, "Gun emptied", "bad");
  } else if (e.how === "lock") {
    d.sound.play("empty", d.pan(e.targetId));
    d.effects?.ring(body.at, 1.3, VENOM, 520);
    d.tell(() => {}, { locked: true });
    d.pop(e.targetId, "Chrome locked", "bad");
  } else {
    const way = unit(who.body.at, body.at);
    d.sound.play("zap", d.pan(e.targetId));
    d.land(
      target,
      { damage: e.damage, hp: e.hp, grade: "hit" },
      { x: way[0] * 0.3, y: way[1] * 0.3 },
      true,
      kills ? 0.8 : null,
    );
    for (const bone of ["chest", "foreR", "foreL", "head"] as const) {
      const at = body.spot(bone, [0, 0.06, 0.06]);
      d.effects?.glow(at, 0.45, FIRE, 320, 0.9);
      d.effects?.smoke(at, 3, 0.6);
      d.effects?.chips(at, FIRE, 6, true);
    }
    d.camera.shake(12);
  }
  if (kills) return void (yield 60);
  yield 620;
  done(d);
}

/** Up, whether they feel like it or not. */
function* raise(d: Director, e: Of<"raise">): Beat {
  const [who, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  const { body } = target;
  const way = face(who, body.at);
  d.acting = e.id;
  d.cinema(true);
  d.lens?.set({ dark: 0.75 });
  d.camera.frame([who.body.at, body.at], 2.4, 460, {
    snap: true,
    tight: true,
    roll: 2.6,
    creep: 0.09,
  });
  // Down beside them, wherever they ended up.
  const home = { ...who.body.at };
  const near = Math.max(0, Math.hypot(body.at.x - home.x, body.at.y - home.y) - 0.72);
  d.script.tween(300, (t) => {
    const k = near * ease.both(t);
    who.body.at = { x: home.x + way.x * k, y: home.y + way.y * k };
  });
  yield 260;
  who.body.play(REVIVE);
  yield 330;
  const chest = () => body.spot("chest", [0, 0.1, 0]);
  const palms = [
    () => who.body.spot("handR", [0, 0.08, 0]),
    () => who.body.spot("handL", [0, 0.08, 0]),
  ] as const;
  d.sound.play("revive", d.pan(e.targetId));
  for (const hard of [0.6, 1]) {
    yield 250;
    for (const palm of palms) d.effects?.arc(palm, chest, MENDS, 220, 0.12);
    d.effects?.glow(chest(), 0.9 * hard, MENDS, 260, 1);
    d.effects?.ring(body.at, 1.8 * hard, MENDS, 380);
    d.effects?.chips(chest(), 0xb8ffd4, 8, true);
    body.rag?.push(body.rag.at.neck as unknown as V, [0, 0, 2.6 * hard], 0.7);
    d.camera.shake(9 * hard);
    d.stare(e.targetId);
    d.lens?.hit({ split: 0.05 * hard });
    d.lens?.tint(0.4, 1, 0.6, 0.2 * hard);
    yield 210;
  }
  getsUp(d, target, { id: e.targetId, at: e.at, hp: e.hp });
  yield RISES * 0.55;
  d.pop(e.targetId, "Back up", d.ours(e.targetId) ? "good" : "bad");
  d.sound.play("cloth", d.pan(e.targetId));
  yield RISES * 0.45 + 60;
  const back = centreOf(d.told.fighters[e.id]!.tile);
  who.body.stop();
  if (Math.hypot(back.x - who.body.at.x, back.y - who.body.at.y) > 0.1) yield 120;
  done(d);
  yield 180;
}
/** Milliseconds from flat out to upright. */
export const RISES = 1150;
/** Off the floor and on to their feet, and not at their best. */
export function getsUp(d: Director, who: Actor, now: { id: string; at: Tile; hp: number }) {
  const { body } = who;
  const other = d.troupe.minds(who);
  const at = other ? Math.atan2(other.body.at.y - body.at.y, other.body.at.x - body.at.x) : 0;
  who.down = false;
  who.busy = true;
  who.open.length = 0;
  body.rise(at, RISES);
  d.sound.play(d.voiceOf(who, false), d.pan(now.id));
  d.tell((f) => {
    const one = f[now.id]!;
    one.down = false;
    one.staggered = true;
    one.hp = now.hp;
    one.tile = now.at;
    one.trouble = one.dazed = one.pinnedBy = null;
  });
  const from = { ...body.at },
    to = d.troupe.spot(now.at);
  d.script.tween(RISES, (t) => {
    const k = ease.both(t);
    body.at = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
    if (t > 0.4) body.dropped = null;
    if (Math.random() < 0.05) d.effects?.drip(body.at);
  });
}

function* mend(d: Director, e: Of<"mend">): Beat {
  const [who, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  d.acting = e.id;
  if (who !== target) face(who, target.body.at);
  who.busy = true;
  d.camera.frame([who.body.at, target.body.at], 2, 420, { snap: true, roll: -1.8, creep: 0.06 });
  yield 280;
  who.body.play(who === target ? INJECT : REACH);
  yield 380;
  d.sound.play("inject", d.pan(e.targetId));
  d.effects?.glow(d.troupe.heart(target), 1, MENDS, 420, 0.9);
  d.effects?.ring(target.body.at, 1.4, MENDS, 520);
  d.tell((f) => (f[e.targetId]!.hp = e.hp));
  target.open.length = 0;
  d.pop(e.targetId, `+${e.healed}`, d.ours(e.targetId) ? "good" : "bad");
  yield 560;
  done(d);
}
