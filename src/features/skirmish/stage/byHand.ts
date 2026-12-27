/** Everything anybody does to anybody without a trigger: fists, knives, clubs and swords, and
 * the end of a fight at arm's length. And everything people do to get away from it. Told by
 * the director like the rest of a fight. Nothing is decided here. */
import { movingPart, sided } from "./implantPlayback";
import { bladeOf, type BladeId, type SkirmishEvent } from "@/engine/skirmish";
import { centreOf, type Point, type Tile } from "@/engine";
import type { HeldKind } from "@/features/play/people/figureParts";
import {
  BACKHAND,
  BASH,
  BITE,
  BUTT,
  CHOKE,
  CLUB,
  CUT,
  FINISH,
  holdIt,
  HOOK,
  KICK,
  PUNCH,
  RIP,
  THRUST,
  UPPERCUT,
  type Move,
} from "../figures/moves";
import { heldBy, kindOfBlade } from "../skirmishCast";
import type { SoundName } from "../sound/skirmishSound";
import type { Director } from "./director";
import { FALLS, type Fall } from "./falls";
import { EDGE, unit } from "./effects";
import { ease, type Beat } from "./script";
import { done, face } from "./special";
import { paceOf } from "../figures/gait";
import type { Actor } from "./troupe";

type Of<T extends SkirmishEvent["type"]> = Extract<SkirmishEvent, { type: T }>;
export type ByHand = Of<"strike" | "takedown" | "charge" | "parry">;
export type Going = Of<"flee" | "scatter" | "leave" | "deathsave">;

/** How one kind of blade is swung: when the arm starts forward, when it gets there, and what
 * that sounds like. All of it in milliseconds of the move. */
type Swing = {
  move: Move;
  /** Before the move, and from its start to the step in, and the step itself. */
  before: number;
  wait: number;
  step: number;
  /** Metres between the two of them as it lands. */
  apart: number;
  drawn: SoundName | null;
  lands: SoundName;
  /** Lands a second time this long after. */
  again?: number;
};
const any = <T>(...of: T[]): T => of[Math.floor(Math.random() * of.length)]!;
function swingOf(blade: BladeId, held: HeldKind | null, kills: boolean): Swing {
  const { kind } = bladeOf(blade);
  const worn = {
    /** Out of the arm, over everything between, and back before it has finished cracking. */
    snake: {
      move: PUNCH,
      before: 90,
      wait: 190,
      step: 120,
      apart: 1,
      drawn: "claws",
      lands: "slice",
    },
    talon: {
      move: KICK,
      before: 70,
      wait: 215,
      step: 125,
      apart: 1.05,
      drawn: "claws",
      lands: "slice",
    },
    vampyres: {
      move: BITE,
      before: 80,
      wait: 230,
      step: 150,
      apart: 0.42,
      drawn: null,
      lands: "tear",
    },
  } as const satisfies Partial<Record<BladeId, Swing>>;
  if (blade in worn) return worn[blade as keyof typeof worn];
  switch (kind) {
    case "claws":
      return {
        move: RIP,
        before: 90,
        wait: 105,
        step: 110,
        apart: 1.12,
        drawn: null,
        lands: "slice",
      };
    case "knife":
      return {
        move: THRUST,
        before: 60,
        wait: 180,
        step: 120,
        apart: 0.9,
        drawn: "blade_out",
        lands: "slice",
        again: 210,
      };
    case "club":
      return {
        move: CLUB,
        before: 110,
        wait: 235,
        step: 138,
        apart: 1.02,
        drawn: null,
        lands: "club",
      };
    case "fists": {
      const long = held && holdIt(held) !== "pistol" && holdIt(held) !== "light";
      const move = long ? BUTT : kills ? any(HOOK, UPPERCUT) : held ? HOOK : any(PUNCH, HOOK);
      return {
        move,
        before: 60,
        wait: 205,
        step: 118,
        apart: 0.84,
        drawn: null,
        lands: "punch",
      };
    }
    default:
      return {
        move: CUT,
        before: 170,
        wait: 262,
        // The arm follows the pose on a spring. Start the hit on the
        // last frame before the edge crosses the centre line at 416 ms.
        step: 143,
        apart: 1.12,
        drawn: "blade_out",
        lands: "slice",
      };
  }
}

export function* byHand(d: Director, e: ByHand, kills: boolean): Beat {
  switch (e.type) {
    case "strike":
      return yield* strike(d, e, kills);
    case "takedown":
      return yield* takedown(d, e);
    case "charge":
      return yield* charge(d, e);
    case "parry":
      return yield* parry(d, e);
  }
}

/** Straight at them, from as far off as that ever works. */
function* charge(d: Director, e: Of<"charge">): Beat {
  const [who, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  d.acting = e.id;
  target.eye = who.id;
  if (e.path.length < 2) return;
  d.cinema(true);
  d.lens?.set({ dark: 0.5 });
  d.camera.frame([who.body.at, target.body.at], 1.7, 320, { snap: true, roll: 2.2 });
  face(who, target.body.at);
  yield 110;
  yield* d.run(who, e.path, false, false, paceOf(who.body.manner) * 1.25);
  d.tell((f) => (f[e.id]!.tile = e.path.at(-1)!));
}

function* strike(d: Director, e: Of<"strike">, kills: boolean): Beat {
  const [striker, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  d.acting = e.id;
  const { body } = striker;
  const home = { ...body.at };
  const [dx, dy] = unit(home, target.body.at);
  const { kind, spares } = bladeOf(e.blade);
  const whip = e.blade === "snake";
  const claws = kind === "claws" && !whip;
  const bare = kind === "fists";
  const worn = !bare && !kindOfBlade(e.blade);
  // Whatever they do it with is in their hand for as long as it takes.
  const was = body.kind;
  if (!bare && !worn) body.kind = kindOfBlade(e.blade);
  const { move, before, wait, step, apart, drawn, lands, again } = swingOf(e.blade, was, kills);
  striker.busy = true;
  body.face = Math.atan2(dy, dx);
  body.look = target.body.at;
  target.eye = striker.id;
  d.cinema(true);
  const side = d.screenWay(dx, dy).x >= 0 ? 1 : -1;
  d.lens?.set({ dark: 0.54 });
  d.camera.frame([home, target.body.at], 2.55, claws ? 260 : 420, {
    snap: true,
    tight: true,
    roll: side * 2.6,
  });
  const about = { id: e.targetId, tenths: e.tenths, need: e.impact.need, mine: e.id === "you" };
  d.chance?.({ ...about, roll: null });
  if (drawn) d.sound.play(drawn, d.pan(e.id));
  yield before;
  const device = movingPart(striker);
  body.play(sided(claws && device ? BACKHAND : move, device));
  const featured = wait >= 180 && !whip && d.duel(striker, target, wait);
  if (featured) d.slow(0.69);
  yield wait;
  if (featured) d.slow(1);
  const far = Math.hypot(target.body.at.x - home.x, target.body.at.y - home.y);
  // A whip is as long as it needs to be.
  const gap = claws && device ? 0.97 : apart;
  const reach = whip && far > 2 ? 0 : Math.max(0, far - gap);
  d.script.tween(step - 2, (t) => {
    body.at = { x: home.x + dx * reach * ease.in(t), y: home.y + dy * reach * ease.in(t) };
  });
  // Meet the lunge at the point where the two bodies will be closest.
  if (!d.camera.held && !d.calm() && !d.hurried) {
    const foot = { x: home.x + dx * reach, y: home.y + dy * reach };
    d.camera.frame([foot, target.body.at], Math.max(2.62, 105 / d.camera.resting), step + 60, {
      tight: true,
      fitAll: true,
      roll: -side * 3.8,
    });
    d.stare(e.targetId);
    d.slow(0.76);
  }
  // Slip just outside the arc, then come back to the same footing.
  // A shield takes the blow in place.
  const evades = e.impact.ward === undefined && !e.impact.damage;
  const stood = target.body.at;
  const lean = (t: number) => {
    target.body.at = { x: stood.x + dx * 0.35 * t, y: stood.y + dy * 0.35 * t };
  };
  if (evades) d.script.tween(step - 2, (t) => lean(ease.in(t)));
  // A blade leaves its own light behind it.
  if (whip) lash(d, striker, target);
  if (e.blade === "talon")
    d.effects?.sweep(
      230,
      () => [
        body.spot(device?.side === "left" ? "shinL" : "shinR"),
        body.spot(device?.side === "left" ? "footL" : "footR", [0, 0.33, 0]),
      ],
      EDGE.claw,
    );
  if (claws) d.effects?.sweep(210, () => d.troupe.claw(striker, "handR"), EDGE.claw);
  else if (kind === "sword") d.effects?.sweep(330, () => d.troupe.edge(striker));
  d.sound.play("swing", d.pan(e.id), bare ? 0.6 : 1);
  yield step;
  d.slow(1);
  const { impact } = e;
  d.chance?.({ ...about, need: impact.need, roll: impact.roll, grade: impact.grade });
  if (impact.ward !== undefined) d.stopped(target, impact.ward, { x: dx, y: dy });
  else if (impact.damage) {
    const cuts = kind === "sword" || claws;
    // An edge goes across them, and everything else goes straight in.
    const way = cuts
      ? { x: dx * 0.75 - dy * 0.66, y: dy * 0.75 + dx * 0.66 }
      : { x: dx * 0.94 - dy * 0.34, y: dy * 0.94 + dx * 0.34 };
    const dies = kills && !claws && !again;
    d.sound.play(lands, d.pan(e.targetId));
    if (e.blade === "baton") d.shock(target);
    const fall: Fall = spares ? any<Fall>(FALLS.back, FALLS.round, FALLS.head) : FALLS.round;
    d.land(target, impact, way, true, dies ? fall.jolt : null, 0, spares ? jaw(target) : undefined);
    d.freeze(dies ? 130 : bare ? 70 : 100);
    d.camera.shake(bare ? 6 : 9);
    if (dies) {
      if (!spares) d.tear(target, { by: kindOfBlade(e.blade) ?? "hands" }, way);
      d.drop(target, spares ? fall : { ...fall, push: [3, 1, 0.7] }, way);
    }
    if (again) {
      // Once is never enough with one of these.
      yield again;
      d.sound.play(lands, d.pan(e.targetId));
      if (!d.hurried)
        d.effects?.contact(d.troupe.heart(target), d.screenWay(way.x, way.y), 0.69, EDGE.steel[1]);
      d.effects?.blood(d.troupe.heart(target), way, 0.9);
      d.troupe.wound(target, way, false);
      d.camera.shake(12);
      d.freeze(kills ? 120 : 60);
      if (kills) d.drop(target, FALLS.double, way);
      else target.body.jolt(way, 0.8, -1);
    }
    if (claws) {
      // And back the other way.
      yield 95;
      d.effects?.sheathe();
      const back = { x: dx * 0.75 + dy * 0.66, y: dy * 0.75 - dx * 0.66 };
      d.effects?.sweep(190, () => d.troupe.claw(striker, "handL"), EDGE.claw);
      d.sound.play("swing", d.pan(e.id));
      yield 95;
      d.sound.play("slice", d.pan(e.targetId));
      if (!d.hurried)
        d.effects?.contact(d.troupe.heart(target), d.screenWay(back.x, back.y), 1.05, EDGE.claw[1]);
      d.effects?.blood(d.troupe.heart(target), back, 1);
      d.troupe.wound(target, back, true);
      d.camera.shake(19);
      d.freeze(kills ? 150 : 90);
      if (kills) {
        d.tear(target, { by: "claws" }, back);
        d.drop(target, { ...FALLS.round, push: [3.4, 1, 0.9] }, back);
      } else target.body.jolt(back, 1, 1);
    }
  } else {
    d.pop(e.targetId, e.targetId === "you" ? "Missed you" : "Miss", "miss");
    target.body.kick({ hip: [0, -3, -0.8], lean: [-420], head: [0, -200], roll: [220] });
    d.script.tween(315, (t) => lean(1 - ease.both(t)));
  }
  if (!kills && impact.damage && !again && !claws && !d.hurried) {
    d.slow(0.45);
    yield 64;
    d.slow(1);
    yield 210;
  } else yield kills ? 60 : 360;
  d.script.tween(260, (t) => {
    const back = reach * (1 - ease.both(t));
    body.at = { x: home.x + dx * back, y: home.y + dy * back };
  });
  if (body.kind !== was)
    d.script.tween(700, (t) => {
      if (t >= 1) body.kind = heldBy(d.told.fighters[e.id]!);
    });
  if (kills) return;
  if (!d.camera.held && !d.calm() && !d.hurried)
    d.camera.frame([home, target.body.at], 2.12, 275, { fitAll: true });
  yield 260;
  d.relax();
  striker.busy = false;
  d.cinema(false);
  d.mood();
  d.chance?.(null);
}
/** A length of something with an edge on it, out of the end of somebody's arm. */
function lash(d: Director, striker: Actor, target: Actor) {
  const side = Math.random() < 0.5 ? 1 : -1;
  d.script.tween(300, (t) => {
    const [a, b] = [striker.body.spot("handR", [0, 0.1, 0]), d.troupe.heart(target)];
    const [dx, dy] = unit(a, b);
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    // Out to them by a little under half of it, straight as it lands, and back.
    const out = t < 0.42 ? t / 0.42 : 1 - (t - 0.42) / 0.58;
    const bow = side * (1 - out) * Math.min(1.6, long * 0.35);
    const line: (typeof a)[] = [];
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      const off = bow * Math.sin(Math.PI * k) + 0.12 * (1 - out) * Math.sin(k * 14 + t * 30);
      line.push({
        x: a.x + dx * long * out * k - dy * off,
        y: a.y + dy * long * out * k + dx * off,
        z: a.z + (b.z - a.z) * k * out + 0.3 * (1 - out) * Math.sin(Math.PI * k),
      });
    }
    d.effects?.wire(line, 0xb23cff, 0.022, true);
  });
}
const jaw = (target: Actor) => target.body.spot("head", [0, 0.08, 0.04]);
/** They were ready for it. */
function* parry(d: Director, e: Of<"parry">): Beat {
  const [who, striker] = [d.troupe.get(e.id), d.troupe.get(e.by)];
  who.busy = true;
  face(who, striker.body.at);
  d.camera.frame([who.body.at, striker.body.at], 2.4, 260, { snap: true, roll: -2.6 });
  who.body.play(BASH, 1.5);
  yield 150;
  d.sound.play("stagger", d.pan(e.id));
  d.sound.play("punch", d.pan(e.by), 0.6);
  const hit = d.troupe.heart(striker);
  const [dx, dy] = unit(who.body.at, hit);
  d.effects?.chips(hit, 0xd8dde6, 10, true);
  if (!d.hurried && !d.quick) {
    const way = d.screenWay(dx, dy);
    d.effects?.contact(hit, way, 0.72, 0x7edfff);
    d.camera.shove(way, 14);
  }
  d.freeze(80);
  d.camera.shake(9);
  d.tell((f) => (f[e.id]!.hunkered = false));
  d.pop(e.id, "Blocked", e.id === "you" ? "good" : "bad");
  yield 220;
  who.busy = false;
}

/** Close, quiet and certain. */
function* takedown(d: Director, e: Of<"takedown">): Beat {
  const [you, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  d.acting = e.id;
  const { body } = you;
  const home = { ...body.at };
  const [dx, dy] = unit(home, target.body.at);
  const held = body.kind;
  const f = d.told.fighters[e.id]!;
  const armed = f.gun >= 0 && f.guns.length > 0;
  // Whoever has blades does it with them.
  const claws = d.told.fitted.includes("wolvers") && !e.spares;
  // A gun is the last thing anybody wants who has got this far without being heard.
  const blade = e.quiet ? (f.blade ?? "fists") : armed ? null : f.blade;
  if (claws) body.kind = "claws";
  else if (e.quiet && armed) body.kind = kindOfBlade(blade!);
  const kind = claws ? "claws" : blade ? bladeOf(blade).kind : null;
  const long = !kind && holdIt(body.kind) !== "pistol";
  you.busy = target.busy = true;
  body.face = Math.atan2(dy, dx);
  // From behind, when it is only their lights going out.
  target.body.face = Math.atan2(-dy, -dx) + (e.spares || e.quiet ? Math.PI : 0);
  target.body.mode = "stagger";
  d.cinema(true);
  d.lens?.set({ dark: 0.85, split: 0.01, ...(d.told.boosted && { cold: 0.5 }) });
  d.camera.frame([home, target.body.at], 3, 640, {
    snap: true,
    tight: true,
    roll: -3.6,
    creep: 0.09,
  });
  const apart = e.spares ? 0.34 : kind && kind !== "claws" ? 0.95 : long ? 1.12 : 0.92;
  const near = Math.max(
    0,
    Math.hypot(target.body.at.x - home.x, target.body.at.y - home.y) - apart,
  );
  body.pace = near > 0.4 ? 3.4 : 0;
  d.script.tween(300, (t) => {
    body.at = { x: home.x + dx * near * ease.both(t), y: home.y + dy * near * ease.both(t) };
    if (t >= 1) body.pace = 0;
  });
  d.sound.play("cloth", d.pan(e.id));
  yield 250;
  if (e.spares) return yield* choke(d, you, target, held);
  const way = { x: dx, y: dy };
  if (kind) {
    const { move, wait, step } =
      kind === "claws" ? { move: RIP, wait: 105, step: 110 } : swingOf(blade!, null, true);
    d.sound.play("blade_out", d.pan(e.id));
    d.sound.play("breath");
    yield 420;
    body.play(sided(move, movingPart(you)));
    yield wait;
    d.sound.play("swing", d.pan(e.id));
    if (kind === "claws") d.effects?.sweep(210, () => d.troupe.claw(you, "handR"), EDGE.claw);
    else if (kind === "sword") d.effects?.sweep(300, () => d.troupe.edge(you));
    yield step;
    d.sound.play("slice", d.pan(e.targetId));
  } else {
    body.play(FINISH[long ? "long" : "pistol"], 1);
    yield 420;
    d.sound.play("cock", d.pan(e.id));
    d.sound.play("breath");
    yield 420;
    d.effects?.muzzle(() => d.troupe.muzzle(you), target.body.at, 1.4);
    d.sound.play(body.kind === "shotgun" ? "shotgun" : "heavyPistol", d.pan(e.id));
    body.recoil(1.2);
  }
  d.sound.play("flesh_big", d.pan(e.targetId));
  const head = target.body.spot("head", [0, 0, 0.05]);
  d.effects?.blood(head, way, 1);
  d.troupe.wound(target, way, true);
  d.tear(
    target,
    kind ? { by: kind === "fists" ? "hands" : kind } : { by: "shotgun", how: "head" },
    way,
  );
  d.stare(e.targetId);
  d.camera.shake(16);
  d.camera.thump(0.05);
  d.freeze(140);
  d.tell((all) => (all[target.id]!.hp = 0));
  d.pop(e.targetId, "Finished", "critical");
  d.collapse(target, [dx * 3.2, dy * 3.2, 0.2], head.z, { slack: 0.1, reach: 0.3 }, 2.7);
  yield 60;
  body.kind = held;
}
/** An arm round the neck, and a count of three. */
function* choke(d: Director, you: Actor, target: Actor, held: HeldKind | null): Beat {
  const { body } = you;
  body.kind = null;
  body.play(CHOKE);
  d.sound.play("grab", d.pan(target.id), 0.7);
  yield 260;
  d.sound.play("breath");
  d.freeze(40);
  for (const by of [1, 0.8, 0.5]) {
    target.body.kick({ hip: [by, -by, -1.2 * by], roll: [220 * by], head: [260 * by, 200 * by] });
    d.sound.play("cloth", d.pan(target.id), by);
    d.camera.shake(3 * by);
    yield 230;
  }
  d.tell((f) => (f[target.id]!.hp = 0));
  d.stare(target.id);
  d.pop(target.id, "Out cold", "critical");
  d.collapse(target, [0, 0, -0.4], 1.1, { slack: 0.15, reach: 0.15 }, 2.7);
  yield 60;
  body.kind = held;
}

// --- getting away from it --------------------------------------------------------------------
export function* going(d: Director, e: Going): Beat {
  switch (e.type) {
    case "flee":
      return yield* flee(d, e);
    case "scatter":
      return yield* scatter(d, e);
    case "leave":
      return yield* leave(d, e.id);
    case "deathsave":
      return yield* deathsave(d, e);
  }
}
/** The last anybody sees of them. */
const fade = (d: Director, actor: Actor) => {
  actor.down = actor.busy = true;
  d.script.tween(240, (t) => (actor.alpha = 1 - t));
};
function* flee(d: Director, e: Of<"flee">): Beat {
  const actor = d.troupe.get(e.id);
  const { body } = actor;
  const first = !d.told.fighters[e.id]!.broken;
  d.acting = e.id;
  d.camera.frame([body.at], first ? 1.7 : 1.3, 380, { snap: true, roll: first ? 2.4 : 0 });
  yield 240;
  if (first) {
    body.mode = "fright";
    actor.busy = true;
    body.kick({ hip: [0, -2.4, -0.6], lean: [-260], head: [160, 120] });
    d.sound.play(d.voiceOf(actor, false), d.pan(e.id), 0.7);
    d.pop(e.id, "Had enough", "good");
    yield 520;
  }
  if (e.path.length > 1)
    yield* d.run(actor, e.path, false, !e.out, paceOf(body.manner) * (body.lame ? 0.6 : 1.12));
  if (e.out) {
    d.pop(e.id, "Gone", "good");
    fade(d, actor);
    yield 240;
  }
  d.tell((f) => {
    const now = f[e.id]!;
    now.broken = true;
    now.watching = 0;
    now.tile = e.path.at(-1)!;
    if (e.out) now.down = now.gone = true;
  });
  yield 160;
  if (!e.out) actor.busy = false;
  d.mood();
}
/** The way somebody goes, as somewhere to be at every moment of it. */
function dash(d: Director, actor: Actor, tiles: readonly Tile[], speed: number, late: number) {
  const { body } = actor;
  const way: Point[] = [{ ...body.at }, ...tiles.slice(1).map(centreOf)];
  const legs = way.slice(1).map((p, i) => Math.hypot(p.x - way[i]!.x, p.y - way[i]!.y));
  const far = legs.reduce((a, b) => a + b, 0);
  const ms = (far / speed) * 1000;
  if (far < 0.1) return 0;
  actor.busy = true;
  let stepped = 0;
  d.script.tween(late + ms, (t) => {
    const gone = t * (late + ms) - late;
    if (gone <= 0) return;
    let left = Math.min(far, (gone / 1000) * speed);
    for (const [i, long] of legs.entries()) {
      if (left > long && i < legs.length - 1) {
        left -= long;
        continue;
      }
      const [a, b] = [way[i]!, way[i + 1]!];
      const k = Math.min(1, left / (long || 1));
      body.at = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      body.face = Math.atan2(b.y - a.y, b.x - a.x);
      break;
    }
    body.pace = t < 1 ? speed : 0;
    if (gone > stepped) {
      stepped += 270;
      d.sound.play("step", d.pan(actor.id), 0.4);
    }
    if (t >= 1) actor.busy = false;
  });
  return late + ms;
}
/** Everybody with no part in it, all at once, as loud as they can. */
function* scatter(d: Director, e: Of<"scatter">): Beat {
  const all = e.moves.map((m) => ({ ...m, actor: d.troupe.get(m.id) }));
  const moving = all.filter((m) => m.path.length > 1);
  d.acting = null;
  const seen = (moving.length ? moving : all).flatMap((m) => [
    m.actor.body.at,
    centreOf(m.path.at(-1)!),
  ]);
  d.camera.frame([d.troupe.get("you").body.at, ...seen], 1.1, 420, { snap: true });
  yield 180;
  const loud = all.find((m) => m.did !== "hid") ?? all[0]!;
  const starting = all.some((m) => !d.told.fighters[m.id]!.broken);
  if (starting) d.sound.play("scream", d.pan(loud.id));
  let last = 0;
  for (const [i, m] of all.entries()) {
    const { body } = m.actor;
    if (m.did === "froze") {
      body.kick({ hip: [0, -1.6, -1.4], lean: [-200], head: [120, -160] });
      last = Math.max(last, 420);
      continue;
    }
    const long = m.path.length * 2;
    // Whatever it takes to be seen doing it in the time there is.
    last = Math.max(last, dash(d, m.actor, m.path, Math.max(4.6, long / 2), i * 90));
  }
  const ends = Math.min(2400, last);
  yield ends;
  d.tell((f) => {
    for (const m of all) {
      const now = f[m.id]!;
      now.tile = m.path.at(-1)!;
      now.broken = true;
      now.hunkered = m.did === "hid";
      if (m.out) now.down = now.gone = true;
    }
  });
  for (const m of all) if (m.out) fade(d, m.actor);
  yield 260;
}
/** Out of there. */
function* leave(d: Director, id: string): Beat {
  const you = d.troupe.get(id);
  const { body } = you;
  you.busy = true;
  d.cinema(true);
  d.camera.frame([body.at], 2, 520, { snap: true, roll: -2 });
  // Over whichever edge is nearest.
  const { width, height } = d.told.arena.extent;
  const from = { ...body.at };
  const [, dx, dy] = (
    [
      [from.x, -1, 0],
      [width - from.x, 1, 0],
      [from.y, 0, -1],
      [height - from.y, 0, 1],
    ] as const
  ).reduce((a, b) => (b[0] < a[0] ? b : a));
  body.face = Math.atan2(dy, dx);
  d.script.tween(520, (t) => {
    body.at = { x: from.x + dx * 1.9 * t, y: from.y + dy * 1.9 * t };
    body.pace = t < 1 ? 4 : 0;
  });
  yield 260;
  d.sound.play("cloth", d.pan(id));
  d.pop(id, "Out", "good");
  fade(d, you);
  yield 660;
  done(d);
}
/** One die, and nothing else to look at. */
function* deathsave(d: Director, e: Of<"deathsave">): Beat {
  const you = d.troupe.get(e.id);
  d.camera.frame([you.body.at], 2.9, 1400, { tight: true, roll: 3, creep: 0.2 });
  d.lens?.set({ dark: 1, split: 0.02 });
  d.pop(e.id, "Death Save", "note", 1.1);
  for (let i = 0; i < 3; i++) {
    d.sound.play("heart", 0, 1 - i * 0.18);
    d.camera.thump(0.02);
    yield 620;
  }
  d.sound.play("tick");
  d.pop(e.id, `${e.roll} against BODY ${e.body}`, e.died ? "critical" : "good", 1.5);
  if (e.died) {
    d.sound.play("die_low", 0, 0.5);
    d.lens?.tint(1, 0.1, 0.08, 0.5);
  } else d.sound.play("breath");
  yield 1300;
}
