/** What the guns that do not shoot bullets look like doing it, and what the odd round does on
 * its way: fire over everybody, a rail through two of them, somebody put to sleep. And their
 * grenades, which land and lie there. Nothing is decided here (`engine/skirmish/streams.ts`,
 * `rounds.ts`, `lobs.ts`). */
import { centreOf, type Point, type Tile } from "@/engine";
import {
  gunOf,
  type GunId,
  type RoundId,
  type Skirmish,
  type SkirmishEvent,
} from "@/engine/skirmish";
import { LOB, PLACE, THROW } from "../figures/moves";
import type { SoundName } from "../sound/skirmishSound";
import type { Director } from "./director";
import { unit, type Spot } from "./effects";
import { crawl } from "./hazards";
import { ease, type Beat } from "./script";
import { done, face } from "./special";
import type { Actor } from "./troupe";

type Of<T extends SkirmishEvent["type"]> = Extract<SkirmishEvent, { type: T }>;
type Kind = ReturnType<typeof gunOf>["kind"];
const COLD = 0x9fe8ff,
  SICK = 0x9dff5a,
  ACID = 0xc4ff3a,
  DOZE = 0x9fb4ff;

/** What leaves a gun: how it looks and sounds going, and what goes with it. */
export type Leaves = {
  sound: SoundName;
  /** How hard it kicks. */
  heavy: number;
  /** The color of the streak, where it is not the usual one for whoever is shooting. */
  color: number | null;
  wide: number;
  flash: boolean;
  casing: boolean;
  /** It leaves no blood. */
  clean: boolean;
};
const GUN: Record<Kind, Pick<Leaves, "sound" | "heavy"> & Partial<Leaves>> = {
  pistol: { sound: "heavyPistol", heavy: 0.8 },
  heavyPistol: { sound: "heavyPistol", heavy: 1.25 },
  smg: { sound: "smg", heavy: 0.8 },
  shotgun: { sound: "shotgun", heavy: 1.7, casing: false },
  rifle: { sound: "rifle", heavy: 0.8 },
  sniper: { sound: "sniper", heavy: 2.1 },
  gatling: { sound: "gatling", heavy: 0.95 },
  rail: { sound: "rail", heavy: 2.4, color: COLD, wide: 0.1, casing: false },
  flame: { sound: "flames", heavy: 0.4, casing: false },
  bow: { sound: "bow", heavy: 0.25, color: 0xe8f0ff, wide: 0.035, flash: false, casing: false },
  zap: { sound: "fry", heavy: 0.2, color: 0xffb0f4, flash: false, casing: false, clean: true },
  scream: {
    sound: "shriek",
    heavy: 0.5,
    color: 0xfff2a8,
    flash: false,
    casing: false,
    clean: true,
  },
  spit: { sound: "spit", heavy: 0.3, color: ACID, flash: false, casing: false, clean: true },
};
const ROUND: Partial<Record<RoundId, Partial<Leaves>>> = {
  ap: { color: 0xe6f6ff, wide: 0.08 },
  hollow: { color: 0xff7a6a, wide: 0.06 },
  fire: { color: 0xff9a2e, wide: 0.09 },
  rubber: { color: 0xb8c0c8, clean: true },
  smart: { color: 0xff5ad8 },
  poison: { color: SICK },
  biotoxin: { color: ACID, wide: 0.06 },
  sleep: { color: DOZE, clean: true },
};
/** Arrows and darts: no powder in either of them. */
const QUIET: ReadonlySet<RoundId> = new Set(["poison", "biotoxin", "sleep"]);
export function leaves(id: GunId, round?: RoundId): Leaves {
  const gun = gunOf(id);
  return {
    color: gun.spares ? 0x8fe8ff : null,
    wide: 0.05,
    flash: true,
    casing: true,
    clean: !!gun.spares,
    ...GUN[gun.kind],
    ...(round && ROUND[round]),
    ...(round &&
      QUIET.has(round) &&
      gun.kind !== "bow" && { sound: "spit", heavy: 0.35, flash: false, casing: false }),
  };
}

export function* arsenal(d: Director, e: SkirmishEvent, after: Skirmish): Beat {
  switch (e.type) {
    case "torch":
      return yield* torch(d, e);
    case "effect":
      return yield* effect(d, e, after);
    case "slept":
      return yield* slept(d, e.id);
    case "sick":
      return yield* sick(d, e);
    case "lob":
      return yield* lob(d, e, after);
    case "return":
      return yield* sendBack(d, e);
  }
}

/** Two rails, everything there is between them, and a hole in the air where it went. It does
 * not stop at whoever it was for. */
export function beam(d: Director, from: Spot, at: Spot, past: number, casts = true): Spot {
  const [dx, dy] = unit(from, at);
  const to = { x: at.x + dx * past, y: at.y + dy * past, z: at.z };
  const fx = d.effects;
  fx?.bolt(from, to, 0x3f8cff, 620, 0.2);
  fx?.bolt(from, to, COLD, 420, 0.1);
  fx?.bolt(from, to, 0xffffff, 300, 0.045);
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  for (let m = 0.6; m < long; m += 0.7) {
    const p = { x: from.x + dx * m, y: from.y + dy * m, z: from.z + (to.z - from.z) * (m / long) };
    fx?.smoke(p, 1, 0.45, [0xcfeeff, 0x7f8fa8]);
    if (casts) fx?.glow({ ...p, z: 0 }, 1.7, 0x58b8ff, 300, 0.32, true);
  }
  for (let i = 0; i < 5; i++) {
    const a = Math.random() * long * 0.8,
      b = a + 0.8 + Math.random() * 1.4;
    const spot = (m: number): Spot => ({
      x: from.x + dx * m + (Math.random() - 0.5) * 0.2,
      y: from.y + dy * m + (Math.random() - 0.5) * 0.2,
      z: from.z,
    });
    const [p, q] = [spot(a), spot(b)];
    fx?.arc(
      () => p,
      () => q,
      COLD,
      260 + i * 40,
      0.12,
    );
  }
  d.lens?.wave(at, 0.16, 7, 0.05, 420);
  d.lens?.tint(0.7, 0.92, 1, 0.55);
  return to;
}
/** What the guns with no bullet in them send instead: hoops of noise that open as they go, or
 * something nobody sees that lights up what it touches. Whether there was anything to send. */
export function wave(d: Director, gun: GunId, from: Spot, to: Spot): boolean {
  const { kind } = gunOf(gun);
  if (kind !== "scream" && kind !== "zap") return false;
  const fx = d.effects;
  const [x, y] = unit(from, to);
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  const on = (k: number): Spot => ({
    x: from.x + x * long * k,
    y: from.y + y * long * k,
    z: from.z + (to.z - from.z) * k,
  });
  if (kind === "scream") {
    const n = Math.max(4, Math.round(long / 0.7));
    let i = 0;
    d.script.tween(150, (t) => {
      for (; i < n && i / n <= t; i++)
        fx?.hoop(on((i + 0.4) / n), { x, y }, 0.3 + (i / n) * 0.75, 0xfff2a8, 380);
    });
    d.lens?.wave(from, from.z, 5, 0.05, 300);
    return true;
  }
  fx?.bolt(from, to, 0xff6ae0, 340, 0.05);
  // In short lengths, so that it keeps to the line.
  const n = Math.max(2, Math.round(long / 1.1));
  for (let i = 0; i < n; i++) {
    const [a, b] = [on(i / n), on((i + 1) / n)];
    fx?.arc(
      () => a,
      () => b,
      0xffb0f4,
      200 + Math.random() * 220,
      0.1,
    );
  }
  return true;
}
/** Whoever was behind them has it too, at the same moment. */
export function goesThrough(d: Director, e: Of<"shot">, way: Point) {
  for (const h of e.through ?? []) {
    const actor = d.troupe.get(h.id);
    actor.busy = true;
    const kills = h.hp <= 0;
    d.land(actor, { ...h, grade: "hit" }, way, true, kills ? 0.9 : null, 1);
    if (kills) d.collapse(actor, [way.x * 2.6, way.y * 2.6, 0.5], 1.2, { slack: 0.35 });
    else actor.busy = false;
  }
}

/** Out of the end of it, over everybody, for as long as anybody can stand to watch. */
function* torch(d: Director, e: Of<"torch">): Beat {
  const shooter = d.troupe.get(e.id);
  const { body } = shooter;
  const home = { ...body.at };
  const at = centreOf(e.at);
  const caught = e.hurt.map((h) => ({ h, actor: d.troupe.get(h.id) }));
  d.acting = e.id;
  const way = face(shooter, at);
  shooter.lean = null;
  body.mode = "aim";
  body.look = at;
  d.cinema(true);
  d.lens?.set({ dark: 0.72 });
  d.camera.frame([home, at], 1.7, 430, { snap: true, roll: way.x > way.y ? -2 : 2, creep: 0.08 });
  d.sound.play("ignite", d.pan(e.id), 0.6);
  const nose = () => d.troupe.muzzle(shooter);
  d.effects?.glow(nose(), 0.5, 0xffa64a, 420, 1);
  yield 430;
  const far = Math.max(
    ...e.tiles.map(centreOf).map((p) => (p.x - home.x) * way.x + (p.y - home.y) * way.y),
  );
  const long = Math.max(Math.hypot(at.x - home.x, at.y - home.y), far - 0.4);
  const end = { x: home.x + way.x * long, y: home.y + way.y * long, z: 0.75 };
  d.sound.play("flames", d.pan(e.id));
  d.effects?.stream(nose, end, 1050, 0.5 + long * 0.2);
  d.lens?.tint(1, 0.56, 0.2, 0.4);
  d.camera.shake(7);
  // From one side of it to the other and back.
  const square = Math.atan2(way.y, way.x);
  d.script.tween(1050, (t) => {
    body.face = square + Math.sin(t * Math.PI * 2) * 0.13;
    if (Math.random() < 0.5) body.recoil(0.18);
  });
  // It gets to the nearest of them first.
  const order = caught
    .map((c) => ({ ...c, far: Math.hypot(c.actor.body.at.x - home.x, c.actor.body.at.y - home.y) }))
    .sort((a, b) => a.far - b.far);
  yield 200;
  let gone = 0;
  for (const { h, actor, far: metres } of order) {
    const wait = Math.max(0, metres * 48 - gone);
    gone += wait;
    if (wait) yield wait;
    actor.busy = true;
    actor.lean = null;
    if (!actor.thing) actor.body.mode = "stagger";
    const [x, y] = unit(home, actor.body.at);
    const kills = h.hp <= 0;
    d.land(actor, { ...h, grade: "hit" }, { x, y }, false, kills ? 0.7 : null, 0, undefined, true);
    d.sound.play("sizzle", d.pan(h.id));
    if (kills) {
      d.effects?.burn(() => actor.body.spot("chest"), 14000, 0.8);
      d.collapse(actor, [x * 1.1, y * 1.1, 0], 0.9, { slack: 0.35, reach: 0.5 });
    } else writhe(d, actor, 7);
  }
  yield Math.max(120, 900 - gone);
  d.effects?.smoke(nose(), 5, 0.7);
  yield 260;
  body.face = square;
  if (e.hurt.every((h) => h.hp > 0)) done(d);
  else shooter.busy = false;
}
/** Anybody would. */
function writhe(d: Director, actor: Actor, n: number) {
  if (actor.thing) return;
  const any = (by: number) => (Math.random() - 0.5) * 2 * by;
  let did = 0;
  d.script.tween(n * 85, (t) => {
    if (t * n < did || actor.down) return;
    did++;
    actor.body.kick({ hip: [any(1.2), any(1.2), 0], lean: [any(280)], head: [any(320), any(280)] });
  });
}

/** What the ones that do no damage do. */
function* effect(d: Director, e: Of<"effect">, after: Skirmish): Beat {
  const [actor, by] = [d.troupe.get(e.id), d.troupe.get(e.by)];
  const [x, y] = unit(by.body.at, actor.body.at);
  const heart = () => d.troupe.heart(actor);
  const pan = d.pan(e.id);
  const mine = e.by === "you";
  actor.busy = true;
  d.stare(e.id);
  if (e.does === "acid") {
    d.effects?.chips(heart(), ACID, 22, false);
    d.effects?.smoke(heart(), 9, 0.9, [0xd6ff8a, 0x7f9a4a]);
    d.effects?.glow(heart(), 1, ACID, 520, 0.9);
    d.sound.play("sizzle", pan);
    actor.body.jolt({ x, y }, 0.5, 1);
    d.pop(e.id, "Armor eaten", mine ? "good" : "bad");
    d.tell((f) => (f[e.id]!.armor = after.fighters[e.id]!.armor));
    yield 620;
  } else if (e.does === "fry") {
    d.sound.play("current", pan, 0.7);
    d.lens?.hit({ split: 0.08 });
    for (let i = 0; i < 5; i++) {
      const spot = heart();
      crawl(d, spot, 2, 1.1, 150);
      d.shock(actor);
      writhe(d, actor, 1);
      yield 95;
    }
    d.effects?.smoke(heart(), 7, 0.8, [0x8a8790, 0x3a3638]);
    yield 200;
  } else {
    const reach = 2.9;
    for (let i = 0; i < 3; i++) {
      d.effects?.ring(actor.body.at, reach * (0.55 + i * 0.22), 0xfff2a8, 420 + i * 60, 0.09);
      d.lens?.wave(actor.body.at, 0.12, 8, 0.05, 420);
      yield 90;
    }
    d.lens?.hit({ split: 0.14, smear: 0.15 });
    d.camera.shake(9);
    d.sound.play(d.voiceOf(actor, false), pan, 0.7);
    if (!actor.thing) actor.body.kick({ head: [420, 0], lean: [320], hip: [0, 0, -1.4] });
    yield 340;
  }
  done(d);
}
/** Out of it, and still breathing. */
function* slept(d: Director, id: string): Beat {
  const actor = d.troupe.get(id);
  actor.busy = true;
  d.stare(id);
  d.sound.play("inject", d.pan(id));
  d.effects?.glow(d.troupe.heart(actor), 1, DOZE, 700, 0.8);
  if (!actor.thing) actor.body.kick({ head: [300, 120], hip: [0, 0, -1.2] });
  yield 420;
  d.pop(id, "Asleep", "good");
  d.tell((f) => (f[id]!.hp = 0));
  d.collapse(actor, [0.2, 0.2, 0], 0.4, { slack: 0.6, reach: 0.3 });
  yield 240;
}
/** It has not finished with them. */
function* sick(d: Director, e: Of<"sick">): Beat {
  const actor = d.troupe.get(e.id);
  d.camera.frame([actor.body.at], 1.75, 340, { snap: true });
  yield 240;
  d.stare(e.id);
  const mouth = () => actor.body.spot("head", [0, 0.1, 0.04]);
  d.sound.play("sizzle", d.pan(e.id), 0.5);
  d.sound.play(d.voiceOf(actor, e.hp <= 0), d.pan(e.id), 0.8);
  d.effects?.glow(d.troupe.heart(actor), 1.1, SICK, 420, 0.8);
  d.effects?.smoke(mouth(), 4, 0.5, [0xa8ff7a, 0x4f7a34]);
  d.effects?.blood(
    mouth(),
    { x: Math.cos(actor.body.heading), y: Math.sin(actor.body.heading) },
    0.25,
  );
  d.tell((f) => (f[e.id]!.hp = e.hp));
  d.pop(e.id, `${e.damage}`, "hurt");
  if (e.id === "you") d.lens?.tint(0.5, 1, 0.3, 0.3);
  actor.body.kick({ hip: [0, 0, -1.8], lean: [420], head: [260, 90] });
  if (e.hp <= 0) return void (yield 60);
  yield 460;
}

/** One goes up, comes down, and does not go off. That is the worst of it. */
function* lob(d: Director, e: Of<"lob">, after: Skirmish): Beat {
  const actor = d.troupe.get(e.id);
  const at = centreOf(e.at);
  d.acting = e.id;
  d.camera.frame([actor.body.at, at], 1.4, 460, { snap: true, roll: -1.4 });
  d.cinema(true);
  yield* flight(d, actor, at, null);
  const lying = after.lobs?.find((l) => l.id === e.lob) ?? {
    id: e.lob,
    kind: e.kind,
    at: e.at,
    by: e.id,
  };
  d.lob = null;
  d.tell((f) => delete f[e.id]!.belt, { lobs: [...(d.told.lobs ?? []), lying] });
  d.camera.frame([at], 1.7, 380, { snap: true, roll: 2, creep: 0.08 });
  d.shout({ ...at, z: 0.9 }, "Goes off next turn", "bad");
  for (let i = 0; i < 4; i++) {
    d.sound.play("tick", 0, 0.8);
    yield 190;
  }
  done(d);
}
/** Somebody picks it up, which takes a certain kind of person. */
function* sendBack(d: Director, e: Of<"return">): Beat {
  const you = d.troupe.get(e.id);
  const { body } = you;
  const [from, at] = [centreOf(e.from), centreOf(e.at)];
  const home = { ...body.at };
  d.acting = e.id;
  you.lean = null;
  const way = face(you, from);
  d.cinema(true);
  d.lens?.set({ dark: 0.6 });
  d.camera.frame([home, from], 2.2, 320, { snap: true, tight: true, roll: -2.4 });
  const near = Math.max(0, Math.hypot(from.x - home.x, from.y - home.y) - 0.55);
  d.script.tween(240, (t) => {
    const k = ease.in(t) * near;
    body.at = { x: home.x + way.x * k, y: home.y + way.y * k };
  });
  d.sound.play("tick", 0, 1);
  yield 230;
  body.play(PLACE);
  yield 330;
  d.tell(() => {}, { lobs: (d.told.lobs ?? []).filter((l) => l.id !== e.lob) });
  d.sound.play("grab", d.pan(e.id));
  d.pop(e.id, "Yours, I think", "good");
  d.camera.frame([body.at, at], 1.45, 420, { snap: true, roll: 1.6 });
  yield* flight(d, you, at, home);
  d.lob = { ...at, z: 0.08 };
  yield 120;
}
/** Out of somebody's hand, along to there, and once off the floor. */
function* flight(d: Director, actor: Actor, at: Point, back: Point | null): Beat {
  const { body } = actor;
  actor.busy = true;
  body.face = Math.atan2(at.y - body.at.y, at.x - body.at.x);
  body.mode = "ready";
  body.look = at;
  d.sound.play("pin", d.pan(actor.id));
  yield back ? 60 : 200;
  actor.empty = true;
  body.play(THROW);
  d.script.tween(LOB, (t) => t < 1 && (d.lob = d.troupe.hand(actor)));
  yield LOB;
  d.sound.play("swing", d.pan(actor.id), 0.6);
  const from = d.troupe.hand(actor);
  if (back) {
    const was = { ...body.at };
    d.script.tween(300, (t) => {
      body.at = { x: was.x + (back.x - was.x) * t, y: was.y + (back.y - was.y) * t };
    });
  }
  const arc = (a: Spot, b: Spot, high: number, ms: number) =>
    d.script.tween(ms, (t) => {
      d.lob = {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: a.z + (b.z - a.z) * t + 4 * high * t * (1 - t),
      };
    });
  const [dx, dy] = unit(from, at);
  const first = { x: at.x - dx * 0.7, y: at.y - dy * 0.7, z: 0.08 };
  const ms = 380 + Math.hypot(at.x - from.x, at.y - from.y) * 26;
  arc(from, first, 1.7, ms);
  yield ms;
  actor.empty = actor.busy = false;
  d.sound.play("bounce", 0, 0.9);
  arc(first, { ...at, z: 0.08 }, 0.3, 200);
  yield 200;
  d.sound.play("bounce", 0, 0.6);
}
/** One that has been lying there all this time has run out of it. */
export function* runsOut(d: Director, at: Tile): Beat {
  const spot = centreOf(at);
  const mine = d.lob !== null;
  d.camera.frame([spot], 1.55, 380, { snap: true, roll: -2, creep: 0.2 });
  d.cinema(true);
  d.lob = { ...spot, z: 0.08 };
  d.tell(() => {}, {
    lobs: (d.told.lobs ?? []).filter((l) => l.at.col !== at.col || l.at.row !== at.row),
  });
  for (const wait of mine ? [60, 50] : [160, 120, 90, 70, 50, 40]) {
    d.sound.play("tick", 0, 1);
    yield wait;
  }
  d.lob = null;
}
/** What they carry it in goes, with them still wearing it. */
export function* ruptures(d: Director, at: Tile): Beat {
  const here = Object.values(d.told.fighters).find(
    (f) => !f.down && f.tile.col === at.col && f.tile.row === at.row,
  );
  const actor = here && d.troupe.actors.get(here.id);
  const spot = centreOf(at);
  const back = (): Spot => actor?.body.spot("chest", [0, -0.25, 0.1]) ?? { ...spot, z: 1.2 };
  d.lens?.look(d.camera.toScreen(spot, 1), d.camera.size);
  d.sound.play("vent", 0, 1.2);
  d.shout({ ...spot, z: 2 }, "The tank", "good");
  const [x, y] = [Math.random() - 0.5, Math.random() - 0.5];
  d.effects?.stream(back, { x: spot.x + x * 5, y: spot.y + y * 5, z: 2.4 }, 420, 0.35);
  if (actor) writhe(d, actor, 5);
  yield 440;
  d.sound.play("fireball");
}
