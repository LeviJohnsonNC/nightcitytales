/** What chrome looks like, what each Role can do that nobody else can, and everything that
 * goes wrong with somebody besides being shot. Told by the director, one after another, like
 * the rest of a fight: nothing is decided here either. */
import { centreOf, type Point, type Tile } from "@/engine";
import type { Skirmish, SkirmishEvent } from "@/engine/skirmish";
import { FLING, FLUNG, HURL, INJECT, JUMP, LEAP, LOB, OFFER } from "../figures/moves";
import { barrel, movingPart, sided } from "./implantPlayback";
import { CALL, PLACE, REACH, RELOAD, SHOUT, STAB, STUMBLE, THROW, WEAVE } from "../figures/moves";
import { holdIt } from "../figures/moves";
import { Flying } from "../figures/flying";
import { Standing } from "../figures/standing";
import { heldBy, nameOf } from "../skirmishCast";
import type { Director } from "./director";
import { bandage } from "./pockets";
import { unit, type Spot } from "./effects";
import { ease, type Beat } from "./script";
import type { Actor } from "./troupe";

type Of<T extends SkirmishEvent["type"]> = Extract<SkirmishEvent, { type: T }>;
const COLD = 0x4ff2ff,
  HOT = 0xff3d7a,
  SICK = 0x9dff5a,
  GOLD = 0xffd45a;

export function* special(d: Director, e: SkirmishEvent, after: Skirmish): Beat {
  switch (e.type) {
    case "trouble":
      return yield* trouble(d, e);
    case "recover":
      return yield* recover(d, e);
    case "injury":
      return yield* injury(d, e);
    case "dodge":
      return yield* dodge(d, e.id);
    case "lunge":
      return yield* lunge(d, e);
    case "leap":
      return yield* leap(d, e);
    case "hurl":
      return yield* hurl(d, e, after);
    case "volley":
      return yield* volley(d, e);
    case "hack":
      return yield* hack(d, e);
    case "deploy":
      return yield* deploy(d, e, after);
    case "patch":
      return yield* e.with === "bag" ? bandage(d, e, after) : patch(d, e);
    case "dose":
      return yield* dose(d, e);
    case "burst":
      return yield* burst(d, e);
    case "noise":
      return yield* noise(d, e);
    case "live":
      return yield* live(d, e.id, after);
    case "dark":
      return yield* dark(d);
    case "backup":
      return yield* backup(d, e, after);
    case "offer":
      yield* offer(d, e);
      return done(d);
    case "paid":
      return yield* paid(d, e);
    case "ride":
      return yield* ride(d, e, after);
    case "blast":
      return yield* launch(d, e, after);
  }
}

/** Two of them, face to face, with the picture on both. */
export function face(one: Actor, to: Point) {
  const [x, y] = unit(one.body.at, to);
  one.busy = true;
  one.body.face = Math.atan2(y, x);
  return { x, y };
}
/** Everybody goes back to what they were doing. */
export function done(d: Director) {
  d.relax();
  for (const a of d.troupe.actors.values()) if (!a.down) a.busy = false;
  d.cinema(false);
  d.mood();
  d.pace = 1;
}

// --- what goes wrong ----------------------------------------------------------------------
function* trouble(d: Director, e: Of<"trouble">): Beat {
  const actor = d.troupe.get(e.id);
  const { body } = actor;
  const head = () => body.spot("head", [0, 0.08, 0.1]);
  const about = (n: number, color: number) => {
    for (let i = 0; i < n; i++) {
      const by = () => (Math.random() - 0.5) * 0.7;
      const [x, y, z] = [by(), by(), by()];
      const from = head();
      d.effects?.arc(
        head,
        () => ({ x: from.x + x, y: from.y + y, z: from.z + z }),
        color,
        260,
        0.05,
      );
    }
  };
  const note = (text: string) => d.pop(e.id, text, "good");
  switch (e.what) {
    case "dropped": {
      const [x, y] = [Math.cos(body.heading), Math.sin(body.heading)];
      body.lose([-y * 1.2 + x * 0.6, x * 1.2 + y * 0.6, 0.6]);
      body.kind = null;
      d.sound.play("bounce", d.pan(e.id));
      note("Gun gone");
      break;
    }
    case "maimed": {
      const way = { x: -Math.sin(body.heading), y: Math.cos(body.heading) };
      const from = d.troupe.sever(actor, "foreL", [way.x * 2.2, way.y * 2.2, 3.1]);
      if (from) d.effects?.gib(from, way, 0.6);
      d.sound.play("tear", d.pan(e.id));
      d.sound.play(d.voiceOf(actor, true), d.pan(e.id));
      body.jolt(way, 0.9, 1);
      d.freeze(90);
      note("Arm off");
      break;
    }
    case "jammed":
      d.effects?.chips(d.troupe.muzzle(actor), 0x9df6ff, 14, true);
      d.effects?.smoke(d.troupe.muzzle(actor), 5, 0.8);
      d.sound.play("empty", d.pan(e.id), 1.4);
      note("Gun jammed");
      break;
    case "blind":
      about(5, COLD);
      body.kick({ head: [0, 420], lean: [-160] });
      note("Blinded");
      break;
    case "deaf":
      note("Ears gone");
      break;
    case "turned":
      if (body instanceof Flying) {
        if (!d.calm() && !d.hurried) body.takeOver();
        d.effects?.ring(body.at, 1.12, COLD, 400);
        d.effects?.glow({ ...body.at, z: 0 }, 2.2, COLD, 410, 0.68, true);
      } else {
        about(7, HOT);
        body.kick({ head: [260, -300], lean: [200], roll: [180] });
      }
      note("Yours for a turn");
      break;
    case "lame":
      body.lame = true;
      d.effects?.blood(body.spot("shinR"), { x: 0, y: 0 }, 0.4);
      body.kick({ hip: [0.4, 0, -2.4], roll: [260] });
      note("Leg gone");
      break;
  }
  d.tell((f) => {
    const now = f[e.id]!;
    if (e.what === "dropped" || e.what === "jammed") now.trouble = e.what;
    else if (e.what === "blind" || e.what === "deaf") now.dazed = e.what;
    else now[e.what] = true;
  });
  yield d.quick ? 60 : 460;
  if (!d.quick) done(d);
}
function* recover(d: Director, e: Of<"recover">): Beat {
  const actor = d.troupe.get(e.id);
  const { body } = actor;
  d.acting = e.id;
  d.camera.frame([body.at], 1.35, 380, { snap: true });
  yield 260;
  if (e.what === "dropped") {
    actor.busy = true;
    body.play(PLACE);
    yield 330;
    body.dropped = null;
    body.kind = heldBy(d.told.fighters[e.id]!);
    d.sound.play("cock", d.pan(e.id));
    yield 330;
    actor.busy = false;
  } else {
    body.play(RELOAD[holdIt(body.kind) === "pistol" ? "pistol" : "long"]);
    d.sound.play("reload", d.pan(e.id));
    yield 720;
  }
  d.pop(e.id, e.what === "dropped" ? "Picks it up" : "Clears it", "note");
  d.tell((f) => (f[e.id]!.trouble = null));
  yield 260;
}
/** This one they will still have tomorrow. */
function* injury(d: Director, e: Of<"injury">): Beat {
  const actor = d.troupe.get(e.id);
  const { body } = actor;
  const bone = ({ arm: "foreL", leg: "shinR", eye: "head" } as const)[e.part];
  const at = body.spot(bone, e.part === "eye" ? [0.03, 0.1, 0.1] : [0, 0.05, 0]);
  d.slow(0.3);
  d.stare(e.id);
  d.lens?.hit({ split: 0.16, dark: 1, smear: 0.2 });
  d.lens?.tint(1, 0.1, 0.1, 0.7);
  d.effects?.gib(at, { x: Math.cos(body.heading) * -0.6, y: Math.sin(body.heading) * -0.6 }, 0.35);
  actor.open.push({ bone, left: 2600, beat: 0 });
  if (e.part === "leg") body.lame = true;
  d.sound.play("tear", d.pan(e.id), 0.8);
  d.sound.play(d.voiceOf(actor, true), d.pan(e.id));
  d.sound.play("heart");
  d.camera.shake(20);
  d.pop(e.id, `${e.part[0]!.toUpperCase()}${e.part.slice(1)} ruined`, "critical");
  d.tell(() => {}, { injury: e.part });
  yield 330;
  done(d);
  yield 420;
}

// --- chrome ---------------------------------------------------------------------------------
function* dodge(d: Director, id: string): Beat {
  const actor = d.troupe.get(id);
  const { body } = actor;
  d.acting = id;
  actor.busy = true;
  d.camera.frame([body.at], 2, 380, { snap: true, roll: 2.6, creep: 0.1 });
  d.sound.play("breath");
  yield 240;
  body.play(WEAVE);
  d.sound.play("reflex");
  d.effects?.ring(body.at, 1.6, COLD, 420);
  d.effects?.glow({ ...body.at, z: 1.2 }, 1.7, COLD, 360, 0.7);
  d.lens?.hit({ split: 0.05, cold: 0.6 });
  d.script.tween(360, () => d.troupe.ghost(actor, d.script.now, 0.1));
  d.tell((f) => (f[id]!.dodging = true));
  d.pop(id, "Reflexes up", "good");
  yield 620;
  done(d);
}
/** The blades are out before they are there. */
function* lunge(d: Director, e: Of<"lunge">): Beat {
  const you = d.troupe.get(e.id);
  const target = d.troupe.get(e.targetId);
  d.acting = e.id;
  d.cinema(true);
  d.lens?.set({ dark: 0.6 });
  d.camera.frame([you.body.at, target.body.at], 1.9, 360, { snap: true, roll: 2.6 });
  face(you, target.body.at);
  yield 170;
  you.body.kind = "claws";
  d.sound.play("claws", d.pan(e.id));
  d.effects?.glow(you.body.spot("handR"), 0.5, 0xd26bff, 220, 0.9);
  d.effects?.glow(you.body.spot("handL"), 0.5, 0xd26bff, 220, 0.9);
  yield 210;
  if (e.path.length > 1) {
    d.script.tween(420, () => d.troupe.ghost(you, d.script.now, 0.5));
    yield* d.run(you, e.path, false, false, 10.5);
    d.tell((f) => (f[e.id]!.tile = e.path.at(-1)!));
  }
}
function* leap(d: Director, e: Of<"leap">): Beat {
  const you = d.troupe.get(e.id);
  const { body } = you;
  const from = { ...body.at };
  const land = centreOf(e.to);
  d.acting = e.id;
  you.lean = null;
  face(you, land);
  d.cinema(true);
  d.camera.frame([from, land], 1.7, 420, { snap: true, roll: -2.4 });
  yield 200;
  body.play(JUMP);
  yield LEAP.crouch;
  const long = Math.hypot(land.x - from.x, land.y - from.y);
  const high = 1.5 + long * 0.11;
  d.sound.play("leap", d.pan(e.id));
  d.effects?.dust(from, 1.8);
  d.effects?.ring(from, 1.5, 0xffa64a, 320);
  d.camera.shake(8);
  d.script.tween(LEAP.fly, (t) => {
    body.at = { x: from.x + (land.x - from.x) * t, y: from.y + (land.y - from.y) * t };
    body.lift = 4 * high * t * (1 - t);
    if (t < 0.45)
      for (const foot of ["footR", "footL"] as const) {
        const at = body.spot(foot);
        d.effects?.chips(at, 0xffa64a, 1, true);
      }
    d.camera.follow(body.at, 1.5, 16, 110);
  });
  yield LEAP.fly * 0.42;
  // Hangs there, a moment longer than anybody should.
  d.slow(0.5);
  yield 60;
  d.pace = 1;
  yield LEAP.fly * 0.58 - 60;
  body.lift = 0;
  body.at = land;
  d.sound.play("land", d.pan(e.id));
  d.effects?.dust(land, 2.4);
  d.effects?.ring(land, 3.4, 0xffc88a, 480, 0.14);
  d.effects?.chips({ ...land, z: 0.05 }, 0x8d8a92, 16, false);
  d.lens?.wave(land, 0, 3.6, 0.03, 420);
  d.camera.shake(18);
  d.camera.thump(0.05);
  d.tell((f) => (f[e.id]!.tile = e.to));
  yield LEAP.land;
  const rest = d.troupe.spot(e.to);
  d.script.tween(220, (t) => {
    body.at = { x: land.x + (rest.x - land.x) * t, y: land.y + (rest.y - land.y) * t };
  });
  yield 240;
  done(d);
}
function* hurl(d: Director, e: Of<"hurl">, after: Skirmish): Beat {
  const [you, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  const { body } = target;
  const from = { ...body.at };
  const way = face(you, from);
  target.busy = true;
  target.lean = null;
  d.acting = e.id;
  d.cinema(true);
  d.lens?.set({ dark: 0.7 });
  d.camera.frame([you.body.at, from], 2.7, 460, { snap: true, tight: true, roll: -3, creep: 0.1 });
  yield 230;
  you.body.play(FLING);
  yield 170;
  // Hold of them.
  d.sound.play("grab", d.pan(e.id));
  body.mode = "stagger";
  body.face = Math.atan2(-way.y, -way.x);
  body.kick({ head: [0, -300], lean: [260] });
  const held = { x: you.body.at.x + way.x * 0.82, y: you.body.at.y + way.y * 0.82 };
  d.script.tween(150, (t) => {
    body.at = { x: from.x + (held.x - from.x) * t, y: from.y + (held.y - from.y) * t };
    body.lift = 0.14 * t;
  });
  yield HURL.go - 170;
  const ends = centreOf(e.path.at(-1)!);
  // What stops them short is beyond the last square they were on.
  const stop = e.into ? { x: ends.x + way.x * 0.45, y: ends.y + way.y * 0.45 } : ends;
  const long = Math.hypot(stop.x - held.x, stop.y - held.y);
  const ms = Math.max(170, (long / 12.5) * 1000);
  // Time the brace for impact to the actual crossing, even through cover.
  body.play(FLUNG, FLUNG.keys.at(-1)![0] / ms);
  d.sound.play("swing", d.pan(e.id));
  d.sound.play(d.voiceOf(target, false), d.pan(e.targetId));
  d.camera.shake(12);
  const track = !d.hurried && !d.calm() && !d.camera.held;
  const chase = d.camera.track(stop, ms, d.screenWay(way.x, way.y).x * 4.5);
  if (track) d.stare(e.targetId);
  else if (!d.camera.held) d.camera.frame([held, stop], 1.9, 260, { snap: true, fitAll: true });
  const kills = e.hp <= 0;
  const broken = e.cover.map((c) => ({
    ...c,
    piece: d.told.arena.cover!.find((p) => p.id === c.id)!,
    done: false,
  }));
  let inFlight = true;
  d.script.tween(ms, (t) => {
    // The last small step of a tween can fall after the beat has
    // ended. Never lift a body back up or cancel the impact framing.
    if (!inFlight) return;
    body.at = { x: held.x + (stop.x - held.x) * t, y: held.y + (stop.y - held.y) * t };
    body.lift = 0.14 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.02)) * Math.min(1, long / 4);
    if (track && !d.camera.held && !d.hurried) {
      const high = Math.sin(t * Math.PI);
      d.slow(1 - high * 0.44);
      chase(t, body.at, 0.9 + body.lift, 2.26 - high * 0.29);
    }
    for (const b of broken) {
      const { rect } = b.piece;
      const at = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, z: 0.7 };
      if (b.done || Math.hypot(at.x - body.at.x, at.y - body.at.y) > 1.5) continue;
      b.done = true;
      d.thud(b.piece, at, b.destroyed, held);
      d.camera.shake(16);
      d.tell(() => {}, {
        cover: { ...d.told.cover, [b.id]: Math.max(d.told.cover[b.id] ?? 0, after.cover[b.id]!) },
      });
    }
  });
  yield ms;
  inFlight = false;
  body.at = stop;
  d.slow(1);
  if (track && !d.camera.held)
    d.camera.frame([stop, ...(e.other ? [d.troupe.get(e.other.id).body.at] : [])], 2.32, 200, {
      snap: true,
      fitAll: true,
    });
  const hit = { ...body.at, z: 1 };
  d.effects?.dust(body.at, 1.25);
  if (e.into === "wall") {
    d.effects?.chips(hit, 0x8d8a92, 26, false);
    d.sound.play("hit_stone", d.pan(e.targetId));
  }
  d.sound.play("body", d.pan(e.targetId));
  d.sound.play("crack", d.pan(e.targetId));
  body.lift = 0;
  d.land(target, { damage: e.damage, hp: e.hp, grade: "critical" }, way, true, kills ? 0.9 : null);
  d.freeze(kills ? 130 : 90);
  d.camera.shake(24);
  d.camera.thump(0.06);
  d.tell((f) => (f[e.targetId]!.tile = e.path.at(-1)!));
  if (e.other) {
    const other = d.troupe.get(e.other.id);
    const dies = e.other.hp <= 0;
    d.land(other, { ...e.other, grade: "hit" }, way, true, dies ? 1 : null);
    if (dies) d.collapse(other, [way.x * 4, way.y * 4, 1.6], 1.1, { slack: 0.2, reach: 0.6 });
  }
  if (kills)
    d.collapse(target, [way.x * (e.into ? -1.4 : 3), way.y * (e.into ? -1.4 : 3), 0.8], 1.2, {
      slack: 0.6,
      reach: 0.5,
      spin: 4,
    });
  yield kills ? 60 : 260;
}

// --- the Roles ------------------------------------------------------------------------------
/** Everybody in sight, before the first of them has finished turning round. */
function* volley(d: Director, e: Of<"volley">): Beat {
  const you = d.troupe.get(e.id);
  const all = e.targets.map((id) => d.troupe.get(id).body.at);
  d.acting = e.id;
  d.cinema(true);
  you.busy = true;
  you.lean = null;
  you.body.mode = "aim";
  face(you, all[0]!);
  d.camera.frame([you.body.at, ...all], 1.5, 460, { snap: true, roll: -2.8 });
  d.lens?.set({ dark: 0.35, split: 0.01 });
  d.sound.play("breath");
  d.sound.play("cock", d.pan(e.id));
  d.pop(e.id, "Everybody", "good");
  for (const id of e.targets) {
    yield 120;
    d.sound.play("tick", d.pan(id), 0.9);
    d.effects?.ring(d.troupe.get(id).body.at, 0.8, HOT, 700, 0.06);
  }
  yield 260;
}
function* hack(d: Director, e: Of<"hack">): Beat {
  const [you, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  const takeover = e.how === "turn" && target.body instanceof Flying;
  const color = e.how === "turn" ? HOT : COLD;
  d.acting = e.id;
  d.cinema(true);
  face(you, target.body.at);
  d.camera.frame([you.body.at, target.body.at], 1.9, 520, { snap: true, roll: 2.2, creep: 0.08 });
  d.lens?.set({ dark: 0.7, cold: 0.45, split: 0.012 });
  yield 170;
  you.body.play(REACH);
  const palm = () => you.body.spot("handL", [0, 0.1, 0]);
  const skull = () => target.body.spot("head", [0, 0, 0.12]);
  yield 400;
  d.sound.play("hack", d.pan(e.targetId));
  d.effects?.ring(target.body.at, 1.3, color, 620);
  for (let i = 0; i < 7; i++) {
    // It gets there a little further along each time.
    const t = Math.min(1, 0.3 + i * 0.18);
    const to = (): Spot => {
      const [a, b] = [palm(), skull()];
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
    };
    d.effects?.arc(palm, to, color, 150, 0.13);
    if (i === 4)
      d.camera.frame([target.body.at], takeover ? 3.2 : 2.1, 300, { snap: true, roll: -2 });
    if (t >= 1) {
      target.body.kick({ head: [(i % 2 ? -1 : 1) * 260, 160], lean: [90] });
      d.effects?.glow(skull(), 0.5, color, 160, 0.9);
      d.stare(e.targetId);
      if (!takeover) d.lens?.hit({ split: 0.06 });
    }
    yield 72;
  }
  d.sound.play("zap", d.pan(e.targetId));
  d.effects?.chips(skull(), color, takeover ? 4 : 14, true);
  if (!takeover) d.camera.shake(8);
  yield 60;
}
function* deploy(d: Director, e: Of<"deploy">, after: Skirmish): Beat {
  const you = d.troupe.get(e.id);
  const at = centreOf(e.at);
  const far = Math.hypot(at.x - you.body.at.x, at.y - you.body.at.y);
  d.acting = e.id;
  face(you, at);
  d.camera.frame([you.body.at, at], 1.9, 420, { snap: true, roll: 1.6 });
  yield 160;
  if (far > 3) {
    you.body.play(THROW);
    yield LOB;
    const from = d.troupe.hand(you);
    const ms = 300 + far * 34;
    d.sound.play("swing", d.pan(e.id), 0.6);
    d.script.tween(ms, (t) => {
      d.lob =
        t < 1
          ? {
              x: from.x + (at.x - from.x) * t,
              y: from.y + (at.y - from.y) * t,
              z: from.z * (1 - t) + 4 * 1.1 * t * (1 - t) + 0.1,
            }
          : null;
    });
    yield ms;
  } else {
    you.body.play(PLACE);
    yield 300;
  }
  const made = after.fighters[e.made]!;
  d.tell((f) => (f[e.made] = { ...made, hp: made.hpMax, tile: e.at }), {
    order: [...d.told.order, e.made],
  });
  const gun = d.troupe.enter(made, at);
  gun.busy = true;
  gun.body.face = gun.body.heading = you.body.face;
  d.sound.play("deploy", d.pan(e.made));
  d.effects?.dust(at, 1);
  d.effects?.ring(at, 1.2, GOLD, 420);
  d.script.tween(430, (t) => {
    if (gun.body instanceof Standing) gun.body.up = ease.out(t);
  });
  yield 430;
  d.camera.shake(5);
  d.pop(e.made, "Turret up", "good");
  yield 330;
  done(d);
}
function* patch(d: Director, e: Of<"patch">): Beat {
  const you = d.troupe.get(e.id);
  d.acting = e.id;
  you.busy = true;
  d.camera.frame([you.body.at], 2.2, 420, { snap: true, roll: -1.6, creep: 0.08 });
  yield 220;
  you.body.play(INJECT);
  yield 350;
  d.sound.play("inject", d.pan(e.id));
  d.stare(e.id);
  d.effects?.glow(you.body.spot("head", [0, 0, 0]), 0.9, SICK, 460, 0.9);
  d.effects?.ring(you.body.at, 1.4, SICK, 520);
  d.lens?.hit({ split: 0.05 });
  d.lens?.tint(0.6, 1, 0.5, 0.35);
  d.tell((f) => (f[e.id]!.hp = e.hp));
  d.pop(e.id, `+${e.healed}`, "good");
  // It stops running, for now.
  you.open.length = 0;
  yield 300;
  d.sound.play("breath");
  yield 420;
  done(d);
}
/** The round that was in it goes off where they are holding it. */
function* burst(d: Director, e: Of<"burst">): Beat {
  const actor = d.troupe.get(e.id);
  const { body } = actor;
  const hand = () => body.spot("handR", [0, 0.1, 0]);
  const back = { x: Math.sin(body.heading), y: -Math.cos(body.heading) };
  const kills = e.hp <= 0;
  d.cinema(true);
  d.camera.frame([body.at], 2.7, 280, { snap: true, roll: -2.4 });
  // Long enough for them to look down at it.
  d.effects?.arc(hand, () => body.spot("head", [0, 0, 0]), 0x9df6ff, 260, 0.05);
  yield 300;
  d.effects?.muzzle(hand, { x: body.at.x + back.x, y: body.at.y + back.y }, 1.6);
  d.effects?.flash(hand(), [1, 0.72, 0.4], 4, 160);
  d.effects?.smoke(hand(), 5);
  d.effects?.blood(hand(), back, 0.8);
  d.sound.play("shotgun", d.pan(e.id));
  d.sound.play("flesh", d.pan(e.id));
  d.sound.play(d.voiceOf(actor, kills), d.pan(e.id));
  body.jolt(back, 0.9, 1);
  d.freeze(80);
  d.tell((f) => (f[e.id]!.hp = e.hp));
  d.pop(e.id, `${e.damage}`, "critical");
  yield 620;
}

function* dose(d: Director, e: Of<"dose">): Beat {
  if (e.far) return yield* dart(d, e);
  const [you, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  const home = { ...you.body.at };
  const way = face(you, target.body.at);
  target.busy = true;
  d.acting = e.id;
  d.cinema(true);
  d.lens?.set({ dark: 0.75 });
  d.camera.frame([home, target.body.at], 2.8, 460, {
    snap: true,
    tight: true,
    roll: 3,
    creep: 0.1,
  });
  yield 260;
  you.body.play(STAB);
  const near = Math.max(0, Math.hypot(target.body.at.x - home.x, target.body.at.y - home.y) - 0.86);
  d.script.tween(230, (t) => {
    you.body.at = { x: home.x + way.x * near * ease.in(t), y: home.y + way.y * near * ease.in(t) };
  });
  yield 238;
  const neck = () => target.body.spot("head", [0, 0, 0]);
  const kills = e.hp <= 0;
  d.sound.play("flesh", d.pan(e.targetId));
  d.sound.play("inject", d.pan(e.targetId));
  d.effects?.blood(neck(), way, 0.35);
  d.effects?.glow(neck(), 0.7, SICK, 400, 1);
  d.lens?.tint(0.6, 1, 0.4, 0.3);
  d.freeze(80);
  for (let i = 0; i < 5; i++) {
    target.body.kick({
      head: [(i % 2 ? 1 : -1) * 420, 260],
      lean: [(i % 2 ? 1 : -1) * 220],
      right: [1.4, 1, 2.6],
      left: [-1.4, 1, 2.2],
      hip: [i % 2 ? 0.9 : -0.9, 0, -0.5],
    });
    d.effects?.drip(target.body.at);
    yield 92;
  }
  d.sound.play(d.voiceOf(target, kills), d.pan(e.targetId));
  d.tell((f) => (f[e.targetId]!.hp = e.hp));
  d.pop(e.targetId, `${e.damage}`, "critical");
  d.effects?.blood(target.body.spot("head", [0, 0.1, 0.05]), { x: -way.x, y: -way.y }, 0.5);
  if (kills)
    d.collapse(target, [way.x * 0.9, way.y * 0.9, 0], 1.6, { slack: 0.7, reach: 0.3, spin: 2 });
  d.script.tween(260, (t) => {
    const back = near * (1 - t);
    you.body.at = { x: home.x + way.x * back, y: home.y + way.y * back };
  });
  yield kills ? 60 : 260;
}
/** Part of one, thrown: end over end, and into the side of a neck. */
function* dart(d: Director, e: Of<"dose">): Beat {
  const [you, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  const way = face(you, target.body.at);
  target.busy = true;
  d.acting = e.id;
  d.cinema(true);
  d.lens?.set({ dark: 0.5 });
  d.camera.frame([you.body.at, target.body.at], 2.1, 420, { snap: true, roll: 2.2, creep: 0.06 });
  yield 240;
  you.body.play(THROW);
  yield LOB;
  const from = d.troupe.hand(you);
  const neck = () => target.body.spot("head", [0, 0, 0]);
  d.sound.play("swing", d.pan(e.id), 0.7);
  d.effects?.bolt(from, neck(), SICK, 190, 0.04);
  yield 130;
  const kills = e.hp <= 0;
  d.sound.play("flesh", d.pan(e.targetId), 0.8);
  d.sound.play("inject", d.pan(e.targetId));
  d.effects?.blood(neck(), way, 0.3);
  d.effects?.glow(neck(), 0.7, SICK, 420, 1);
  d.lens?.tint(0.6, 1, 0.4, 0.25);
  for (let i = 0; i < 3; i++) {
    target.body.kick({
      head: [(i % 2 ? 1 : -1) * 380, 220],
      lean: [(i % 2 ? 1 : -1) * 180],
      hip: [i % 2 ? 0.7 : -0.7, 0, -0.4],
    });
    d.effects?.drip(target.body.at);
    yield 92;
  }
  d.sound.play(d.voiceOf(target, kills), d.pan(e.targetId));
  d.tell((f) => (f[e.targetId]!.hp = e.hp));
  d.pop(e.targetId, `${e.damage}`, "critical");
  if (kills)
    d.collapse(target, [way.x * 0.9, way.y * 0.9, 0], 1.6, { slack: 0.7, reach: 0.3, spin: 2 });
  yield kills ? 60 : 260;
}
/** Every amplifier in the building, all at once. */
function* noise(d: Director, e: Of<"noise">): Beat {
  const you = d.troupe.get(e.id);
  d.acting = e.id;
  d.cinema(true);
  you.busy = true;
  const all = e.hit.map((h) => d.troupe.get(h.id));
  if (all[0]) face(you, all[0].body.at);
  d.camera.frame([you.body.at], 2.2, 380, { snap: true, roll: -3, creep: 0.12 });
  d.lens?.set({ dark: 0.8 });
  d.sound.play("breath");
  yield 200;
  you.body.play(SHOUT);
  yield 330;
  d.sound.play("noise");
  const { at } = you.body;
  d.camera.frame([at, ...all.map((a) => a.body.at)], 1.25, 300, { snap: true, roll: 2 });
  d.freeze(60);
  d.camera.shake(30);
  d.camera.thump(0.1);
  d.lens?.look(d.placeOf(e.id, 1.2), d.camera.size);
  d.lens?.hit({ split: 0.16, smear: 0.3 });
  for (const [i, color] of [0xff4fd8, 0xffffff, 0x8f5bff].entries())
    d.script.tween(1 + i * 90, (t) => {
      if (t < 1) return;
      d.effects?.ring(at, 11, color, 720, 0.2);
      d.lens?.wave(at, 0.9, 12, 0.055, 760);
    });
  yield 130;
  for (const h of e.hit) {
    const actor = d.troupe.get(h.id);
    const { body } = actor;
    const [x, y] = unit(at, body.at);
    const kills = h.hp <= 0;
    const was = { ...body.at };
    actor.busy = true;
    actor.lean = null;
    d.sound.play(d.voiceOf(actor, kills), d.pan(h.id), 0.7);
    d.effects?.blood(body.spot("head", [0, 0, 0.05]), { x, y }, 0.25);
    d.pop(h.id, `${h.damage}`, "hurt");
    body.play(STUMBLE);
    body.jolt({ x, y }, 1.1, 1);
    if (h.to) {
      const to = d.troupe.spot(h.to);
      d.script.tween(340, (t) => {
        const k = ease.out(t);
        body.at = { x: was.x + (to.x - was.x) * k, y: was.y + (to.y - was.y) * k };
      });
    }
    if (kills) d.collapse(actor, [x * 3, y * 3, 0.8], 1.3, { slack: 0.3, reach: 0.5 });
  }
  d.tell((f) => {
    for (const h of e.hit) {
      f[h.id]!.hp = h.hp;
      if (h.to) f[h.id]!.tile = h.to;
    }
  });
  yield 620;
  done(d);
  yield 80;
}
function* live(d: Director, id: string, after: Skirmish): Beat {
  const you = d.troupe.get(id);
  d.acting = id;
  you.busy = true;
  d.camera.frame([you.body.at], 2.1, 420, { snap: true, roll: 2, creep: 0.06 });
  yield 200;
  you.body.play(CALL);
  yield 360;
  const them = [...d.troupe.actors.values()].filter((a) => !a.down && a.side === "them");
  const to = them.length
    ? {
        x: them.reduce((n, a) => n + a.body.at.x, 0) / them.length,
        y: them.reduce((n, a) => n + a.body.at.y, 0) / them.length,
      }
    : you.body.at;
  const from = { ...you.body.at };
  const drone = {
    kind: "drone" as const,
    at: from,
    heading: Math.atan2(to.y - from.y, to.x - from.x),
    colors: you.part.look.colors,
    alpha: 0,
    spin: 0,
    high: 1.3,
    tip: [0, 0] as [number, number],
    steer: 0,
  };
  d.troupe.props.set("drone", drone);
  d.sound.play("drone", d.pan(id));
  d.camera.frame([from, to, ...them.map((a) => a.body.at)], 1.2, 900);
  d.script.tween(1000, (t) => {
    const k = ease.both(t);
    drone.at = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
    drone.high = 1.3 + 2 * ease.out(t);
    drone.tip = [0.35 * Math.sin(Math.PI * t), 0];
    drone.alpha = Math.min(1, t * 5);
  });
  yield 1000;
  d.sound.play("rush");
  d.lens?.tint(0.8, 0.95, 1, 0.5);
  for (const a of them) {
    d.effects?.glow({ ...a.body.at, z: 0 }, 2.4, 0xbfe6ff, 500, 0.7, true);
    d.pop(a.id, "Lit up", "good");
  }
  d.tell(() => {}, { lit: after.lit });
  yield 620;
  done(d);
}
function* dark(d: Director): Beat {
  const drone = d.troupe.props.get("drone");
  d.tell(() => {}, { lit: 0 });
  if (!drone) return;
  const { high } = drone;
  d.script.tween(700, (t) => {
    drone.high = high + 2.5 * ease.in(t);
    drone.alpha = 1 - t;
    if (t >= 1) d.troupe.props.delete("drone");
  });
  yield 220;
}
function* backup(d: Director, e: Of<"backup">, after: Skirmish): Beat {
  const you = d.troupe.get(e.id);
  d.acting = e.id;
  you.busy = true;
  d.camera.frame([you.body.at], 2, 380, { snap: true, roll: -1.6, creep: 0.05 });
  yield 180;
  you.body.play(CALL);
  d.sound.play("radio", d.pan(e.id));
  yield 760;
  if (e.back) return yield* roundTheBack(d, e, after);
  const { street } = d.told;
  // In the doorway, not out in the dark beyond it.
  const out: Tile = { col: -0.62, row: street.row };
  const door = { x: 0.2, y: centreOf(street).y };
  d.camera.frame([centreOf(street)], 1.6, 420, { snap: true, roll: 2.4 });
  d.sound.play("siren", -0.4);
  yield 380;
  d.sound.play("bang", -0.4);
  d.effects?.dust(door, 2);
  d.effects?.glow({ ...door, z: 1 }, 2.6, 0x4a8cff, 420, 0.9);
  d.camera.shake(11);
  for (const o of e.officers) {
    const f = after.fighters[o.id]!;
    d.tell((all) => (all[o.id] = { ...f, hp: f.hpMax, tile: o.at }), {
      order: [...d.told.order, o.id],
    });
    const actor = d.troupe.enter(f, centreOf(out));
    actor.busy = true;
    actor.alpha = 0;
    d.settle(actor);
    d.script.tween(200, (t) => (actor.alpha = t));
    const first: Tile = { col: 0, row: street.row };
    const path = o.at.col === 0 && o.at.row === street.row ? [out, o.at] : [out, first, o.at];
    yield* d.run(actor, path, false, true);
    actor.busy = false;
    d.pop(o.id, nameOf(f), "good");
  }
  yield 320;
  done(d);
}
/** Already in there, behind them, before anybody has looked round. */
function* roundTheBack(d: Director, e: Of<"backup">, after: Skirmish): Beat {
  const spots = e.officers.map((o) => centreOf(o.at));
  d.camera.frame(spots, 1.7, 420, { snap: true, roll: 2.4 });
  d.sound.play("siren", 0.4);
  yield 380;
  d.sound.play("bang", 0.4);
  d.camera.shake(11);
  for (const [i, o] of e.officers.entries()) {
    const at = spots[i]!;
    d.effects?.dust(at, 2);
    d.effects?.glow({ ...at, z: 1 }, 2.6, i % 2 ? 0xff4a4a : 0x4a8cff, 420, 0.9);
    const f = after.fighters[o.id]!;
    d.tell((all) => (all[o.id] = { ...f, hp: f.hpMax, tile: o.at }), {
      order: [...d.told.order, o.id],
    });
    const actor = d.troupe.enter(f, at);
    actor.alpha = 0;
    d.settle(actor);
    d.script.tween(220, (t) => (actor.alpha = t));
    d.pop(o.id, nameOf(f), "good");
    yield 260;
  }
  yield 320;
  done(d);
}
/** The money going across the room. */
function* offer(d: Director, e: Of<"offer" | "paid">): Beat {
  const [you, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  const { body } = target;
  d.acting = e.id;
  d.cinema(true);
  face(you, body.at);
  target.eye = you.id;
  target.busy = true;
  body.face = Math.atan2(you.body.at.y - body.at.y, you.body.at.x - body.at.x);
  body.mode = "aim";
  d.camera.frame([you.body.at, body.at], 1.8, 520, { snap: true, roll: -1.6, creep: 0.06 });
  yield 260;
  you.body.play(OFFER);
  yield 620;
  d.effects?.tracer(you.body.spot("handL", [0, 0.1, 0]), d.troupe.heart(target), GOLD, 420, 0.03);
  d.sound.play("cash", d.pan(e.targetId));
  yield 330;
  d.effects?.glow(d.troupe.heart(target), 0.8, GOLD, 420, 0.9);
  d.camera.frame([body.at], 2, 520, { roll: 1.4 });
  d.pop(e.targetId, "Paid", "good");
  yield 420;
}
function* paid(d: Director, e: Of<"paid">): Beat {
  const target = d.troupe.get(e.targetId);
  const { body } = target;
  if (!e.earned) yield* offer(d, e);
  d.acting = e.id;
  // They think about it for about as long as it deserves.
  body.kind = null;
  body.mode = "calm";
  d.sound.play("cloth", d.pan(e.targetId));
  yield 300;
  target.down = true;
  target.busy = true;
  d.tell((f) => {
    f[e.targetId]!.down = true;
    f[e.targetId]!.gone = true;
  });
  const path = e.path.slice(0, 5);
  d.script.tween(1500, (t) => (target.alpha = Math.min(1, (1 - t) * 3)));
  if (path.length > 1) {
    const way = path.map(centreOf);
    const from = { ...body.at };
    way[0] = from;
    const far = way
      .slice(1)
      .reduce((n, p, i) => n + Math.hypot(p.x - way[i]!.x, p.y - way[i]!.y), 0);
    d.script.tween(1500, (t) => {
      let left = Math.min(far, 3.4 * 1.5 * t);
      for (let i = 1; i < way.length; i++) {
        const [a, b] = [way[i - 1]!, way[i]!];
        const long = Math.hypot(b.x - a.x, b.y - a.y);
        if (left > long && i < way.length - 1) {
          left -= long;
          continue;
        }
        const k = Math.min(1, left / (long || 1));
        body.at = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
        body.face = Math.atan2(b.y - a.y, b.x - a.x);
        break;
      }
      body.pace = t < 1 ? 3.4 : 0;
    });
  }
  yield 1150;
  done(d);
}
/** Two tonnes of it, sideways, through whatever is there. */
function* ride(d: Director, e: Of<"ride">, after: Skirmish): Beat {
  const you = d.troupe.get(e.id);
  const { width } = d.told.arena.extent;
  const last = centreOf(e.path.at(-1)!);
  const row = last.y;
  // Its middle, between the two squares it is left standing on.
  const stop = { x: last.x + 1, y: row };
  const start = { x: width + 5, y: row };
  const nose = 2.35;
  d.acting = e.id;
  you.busy = true;
  d.camera.frame([you.body.at], 2, 360, { snap: true, roll: 1.8, creep: 0.05 });
  yield 160;
  you.body.play(CALL);
  d.sound.play("radio", d.pan(e.id));
  yield 620;
  d.cinema(true);
  d.sound.play("engine", 0.6);
  d.camera.frame([{ x: width - 2, y: row }, stop], 1.25, 480, { snap: true, roll: -3 });
  for (let i = 0; i < 5; i++) {
    d.camera.shake(3 + i * 2.4);
    d.effects?.dust({ x: width - 1, y: row + (Math.random() - 0.5) * 2 }, 0.8);
    d.effects?.glow({ x: width - 0.5, y: row, z: 0 }, 1 + i * 0.7, 0xffe2a8, 200, 0.5, true);
    yield 110;
  }
  const car = {
    kind: "car" as const,
    at: { ...start },
    heading: Math.PI,
    colors: you.part.look.colors,
    alpha: 1,
    spin: 0,
    high: 0,
    tip: [0, 0] as [number, number],
    steer: 0,
  };
  d.troupe.props.set("ride", car);
  const long = start.x - stop.x;
  const ms = 260 + long * 44;
  const broken = e.cover.map((c) => {
    const piece = d.told.arena.cover!.find((p) => p.id === c.id)!;
    return { ...c, piece, x: piece.rect.x + piece.rect.width, done: false };
  });
  /** Whoever called it, until it gets to them. */
  let waiting = !!e.got;
  const under = e.hit.map((h) => ({ h, actor: d.troupe.get(h.id), done: false }));
  let through = false;
  let was = car.at.x;
  d.script.tween(ms, (t) => {
    // Flat out, and then everything on the brakes.
    const k = t < 0.62 ? (t / 0.62) * 0.8 : 0.8 + 0.2 * ease.out((t - 0.62) / 0.38);
    car.at = { x: start.x - long * k, y: row };
    car.spin += (was - car.at.x) / 0.4;
    const braking = t > 0.62 ? 1 - (t - 0.62) / 0.38 : 0;
    car.tip = [0.075 * braking - 0.03 * (t < 0.62 ? 1 : 0), Math.sin(t * 40) * 0.02 * (1 - t)];
    car.steer = braking * 0.4;
    car.heading = Math.PI + braking * 0.07;
    const front = car.at.x - nose;
    if (braking && was !== car.at.x)
      for (const y of [-0.84, 0.84])
        d.effects?.skid({ x: was - 1.2, y: row + y }, { x: car.at.x - 1.2, y: row + y });
    if (Math.random() < 0.5) d.effects?.dust({ x: car.at.x + 2, y: row }, 1);
    was = car.at.x;
    if (!through && front < width) {
      through = true;
      d.sound.play("crash", 0.5);
      d.effects?.chips({ x: width - 0.4, y: row, z: 1.1 }, 0x8a6a58, 54, false);
      d.effects?.chips({ x: width - 0.4, y: row, z: 0.7 }, 0xffc36b, 20, true);
      for (let i = 0; i < 5; i++)
        d.effects?.dust({ x: width - 0.6, y: row + (Math.random() - 0.5) * 2.6 }, 2.4);
      d.camera.shake(34);
      d.camera.thump(0.1);
      d.lens?.hit({ split: 0.12, smear: 0.2 });
    }
    for (const b of broken) {
      if (b.done || front > b.x) continue;
      b.done = true;
      const { rect } = b.piece;
      const at = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, z: 0.7 };
      d.effects?.shatter(b.id, { x: at.x + 2.4, y: at.y }, 9);
      d.sound.play("break", d.pan(e.id));
      d.camera.shake(16);
      d.tell(() => {}, { cover: { ...d.told.cover, [b.id]: after.cover[b.id]! } });
    }
    if (waiting && front <= you.body.at.x + 0.3) {
      waiting = false;
      you.alpha = 0;
      d.sound.play("rush");
      d.pop(e.id, "In", "good");
    }
    for (const u of under) {
      const { h, actor } = u;
      if (u.done || front > actor.body.at.x + 0.3) continue;
      u.done = true;
      const way = { x: -1, y: Math.sign(centreOf(h.to).y - row) * 0.35 };
      const kills = h.hp <= 0;
      actor.busy = true;
      actor.lean = null;
      d.sound.play("body", d.pan(h.id));
      d.sound.play("flesh_big", d.pan(h.id));
      d.land(
        actor,
        { damage: h.damage, hp: h.hp, grade: "critical" },
        way,
        true,
        kills ? 1.2 : null,
      );
      d.freeze(110);
      if (kills) {
        d.tear(actor, { by: "car" }, way);
        d.collapse(actor, [way.x * 10, way.y * 9, 4.6], 0.8, { slack: 0, reach: 1.1, spin: 6 });
      } else {
        const from = { ...actor.body.at };
        const to = d.troupe.spot(h.to);
        actor.body.play(STUMBLE);
        d.script.tween(300, (s) => {
          const j = ease.out(s);
          actor.body.at = { x: from.x + (to.x - from.x) * j, y: from.y + (to.y - from.y) * j };
        });
      }
      d.tell((f) => (f[h.id]!.tile = h.to));
    }
  });
  yield ms * 0.55;
  d.sound.play("skid", 0.2);
  yield ms * 0.45 + 40;
  d.pace = 1;
  car.tip = [0, 0];
  d.camera.shake(8);
  d.effects?.smoke({ x: stop.x - 1.6, y: row, z: 0.9 }, 10, 1.4);
  d.tell(() => {}, { arena: after.arena, cover: after.cover });
  if (e.got) {
    const { to } = e.got;
    d.tell((f) => (f[e.id]!.tile = to));
    you.lean = null;
    you.body.at = { x: stop.x, y: row };
    const out = d.troupe.spot(to);
    d.sound.play("cloth", d.pan(e.id));
    d.script.tween(420, (t) => {
      const k = ease.out(t);
      you.alpha = Math.min(1, t * 3);
      you.body.at = { x: stop.x + (out.x - stop.x) * k, y: row + (out.y - row) * k };
    });
    yield 460;
    d.settle(you);
  }
  yield 520;
  done(d);
}
/** Out of the wall, onto the shoulder. */
function* launch(d: Director, e: Of<"blast">, after: Skirmish): Beat {
  d.tell(() => {}, { stash: null });
  yield* fromTheShoulder(d, e, "There you are");
  d.tell(() => {}, { special: after.special });
  yield* d.burst(e, after, centreOf(e.at), 4.2);
  done(d);
}
/** Something out of a launcher, from the ground or off their back or folded out of a forearm,
 * as far as where it lands. */
export function* fromTheShoulder(d: Director, e: Of<"blast">, says?: string): Beat {
  const you = d.troupe.get(e.id);
  const { body } = you;
  const at = centreOf(e.at);
  const held = body.kind;
  d.acting = e.id;
  you.busy = true;
  d.camera.frame([body.at], 2.1, 420, { snap: true, roll: -2, creep: 0.06 });
  d.cinema(true);
  const fitted = e.by === "arm";
  const end = () => (fitted ? barrel(you) : d.troupe.muzzle(you));
  if (fitted) face(you, at);
  body.play(fitted ? sided(REACH, movingPart(you), "left") : PLACE);
  yield 340;
  if (!fitted) body.kind = "launcher";
  d.sound.play("grab", d.pan(e.id));
  if (says) d.pop(e.id, says, "good");
  yield 330;
  face(you, at);
  if (!fitted) body.mode = "aim";
  body.look = at;
  d.lens?.set({ dark: 0.65 });
  d.camera.frame([body.at, at], 1.5, 460, { snap: true, roll: 1.6 });
  d.sound.play("cock", d.pan(e.id));
  d.sound.play("breath");
  yield fitted ? 170 : 560;
  const from = end();
  const [dx, dy] = unit(from, at);
  d.effects?.muzzle(end, at, 2);
  // What comes out of the back of it.
  for (let i = 0; i < 4; i++)
    d.effects?.smoke(
      { x: from.x - dx * (1.1 + i * 0.3), y: from.y - dy * (1.1 + i * 0.3), z: from.z },
      3,
      1.4,
    );
  d.sound.play("launch", d.pan(e.id));
  body.recoil(2.2);
  d.camera.shake(18);
  const ms = 90 + Math.hypot(at.x - from.x, at.y - from.y) * 21;
  d.camera.frame([at], 1.55, ms + 60, { snap: true });
  let trail = 0;
  d.script.tween(ms, (t) => {
    const k = ease.in(t) * 0.6 + t * 0.4;
    const spot = {
      x: from.x + (at.x - from.x) * k,
      y: from.y + (at.y - from.y) * k,
      z: from.z + (0.25 - from.z) * k,
    };
    d.lob = t < 1 ? spot : null;
    if (k - trail < 0.03) return;
    trail = k;
    d.effects?.smoke(spot, 2, 0.8, [0xffb060, 0x8a8790]);
    d.effects?.glow(spot, 0.6, 0xffa64a, 130, 0.9);
  });
  yield ms;
  d.lob = null;
  body.kind = held;
}
