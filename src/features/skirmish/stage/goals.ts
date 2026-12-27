/** Fights that are about something: whatever has to be seen to, somebody worth a fight to
 * themselves, what they mark on the floor and what comes down on it, and the ones they are
 * running. Told by the director like the rest of a fight. Nothing is decided here. */
import { centreOf } from "@/engine";
import type { Skirmish, SkirmishEvent } from "@/engine/skirmish";
import { CALL, JUMP, LEAP, REACH, SHOUT } from "../figures/moves";
import { nameOf } from "../skirmishCast";
import { goalSaid } from "../goalWords";
import type { Director } from "./director";
import { unit, type Spot } from "./effects";
import { ease, type Beat } from "./script";
import { done, face } from "./special";
import { getsUp, RISES } from "./theirs";
import type { Actor } from "./troupe";

type Of<T extends SkirmishEvent["type"]> = Extract<SkirmishEvent, { type: T }>;
const STRING = 0xff3df2,
  DONE = 0x5dffa0,
  HOT = 0xff3a2a,
  COLD = 0x5ff0ff;

export function* aboutIt(d: Director, e: SkirmishEvent, after: Skirmish): Beat {
  switch (e.type) {
    case "goal":
      return yield* goal(d, e, after);
    case "work":
      return yield* work(d, e);
    case "phase":
      return yield* phase(d, e);
    case "shrug":
      d.sound.play("hit_metal", d.pan(e.id), 0.8);
      d.pop(e.id, "Shrugs it off", "bad");
      return void (yield 420);
    case "omen":
      return yield* omen(d, e, after);
    case "slam":
      return yield* e.what === "leap" ? crash(d, e, after) : pulse(d, e, after);
    case "wake":
      return yield* wake(d, e);
    case "box":
      return yield* box(d, e);
    case "drop":
      return yield* drop(d, e);
  }
}

/** Where what they are doing it with sits, between their shoulders. */
const onTheirBack = (who: Actor): Spot => who.body.spot("chest", [0, -0.2, 0.06]);

function* goal(d: Director, e: Of<"goal">, after: Skirmish): Beat {
  const said = goalSaid(after, e.now);
  d.tell(() => {}, { goal: after.goal! });
  if (e.now === "met") {
    d.sound.play("turn_you");
    d.lens?.tint(0.4, 1, 0.7, 0.3);
    d.pop("you", said, "good");
    return void (yield 900);
  }
  const { guard } = after.goal!;
  d.sound.play("alarm", 0, 0.7);
  d.lens?.tint(1, 0.2, 0.15, 0.35);
  d.pop(e.now === "lost" && guard ? guard : "you", said, "bad");
  yield 1000;
}

/** Hands in it, or through the wall at it. */
function* work(d: Director, e: Of<"work">): Beat {
  const who = d.troupe.get(e.id);
  const piece = d.told.arena.cover?.find((c) => c.id === e.coverId);
  if (!piece) return;
  const { x, y, width, height } = piece.rect;
  const middle = { x: x + width / 2, y: y + height / 2 };
  const near = Math.hypot(middle.x - who.body.at.x, middle.y - who.body.at.y) < 3;
  d.acting = e.id;
  who.lean = null;
  face(who, middle);
  d.cinema(true);
  d.lens?.set({ dark: 0.6 });
  d.camera.frame(near ? [who.body.at, middle] : [who.body.at, middle], near ? 2.2 : 1.6, 420, {
    snap: true,
    roll: 1.8,
    creep: 0.06,
  });
  yield 300;
  who.body.play(REACH);
  yield 360;
  d.sound.play(near ? "zap" : "hack", d.pan(e.id));
  const palm = () => who.body.spot("handL", [0, 0.1, 0]);
  for (let i = 0; i < 5; i++) {
    const by = () => (Math.random() - 0.5) * 0.7;
    const to = { x: middle.x + by(), y: middle.y + by(), z: 0.5 + Math.random() * 0.7 };
    d.effects?.arc(palm, () => to, near ? 0xffc36b : COLD, 150, near ? 0.09 : 0.2);
    d.effects?.chips(to, near ? 0xffc36b : COLD, 5, true);
    if (i === 2) d.sound.play("current", d.pan(e.id), 0.5);
    yield 90;
  }
  const { goal: about } = d.told;
  if (about?.work) d.tell(() => {}, { goal: { ...about, work: { ...about.work, done: e.done } } });
  d.effects?.ring(middle, 1.6, DONE, 420);
  d.shout({ ...middle, z: 1.5 }, `${e.done} of ${e.need}`, "good");
  d.sound.play("cock", d.pan(e.id));
  yield 520;
  done(d);
}

/** They have been taken through one, and they are not pleased. */
function* phase(d: Director, e: Of<"phase">): Beat {
  const who = d.troupe.get(e.id);
  const { body } = who;
  who.busy = true;
  d.acting = e.id;
  d.cinema(true);
  d.freeze(120);
  d.lens?.set({ dark: 0.9, split: 0.01 });
  d.camera.frame([body.at], 2.7, 420, { snap: true, tight: true, roll: -4, creep: 0.14 });
  yield 320;
  body.play(SHOUT);
  yield 260;
  d.stare(e.id);
  d.sound.play("scream", d.pan(e.id));
  d.sound.play("shriek", d.pan(e.id), 0.5);
  d.lens?.hit({ split: 0.16, smear: 0.2 });
  d.lens?.tint(1, 0.12, 0.1, 0.4);
  d.lens?.wave(body.at, 0.9, 9, 0.06, 700);
  d.effects?.ring(body.at, 4.6, HOT, 620, 0.18);
  d.effects?.glow({ ...body.at, z: 0 }, 6, HOT, 760, 0.6, true);
  d.effects?.dust(body.at, 2);
  d.camera.shake(22);
  d.camera.thump(0.08);
  d.tell((f) => {
    const now = f[e.id]!;
    now.boss = { ...now.boss!, bar: e.bar };
    now.staggered = false;
    now.trouble = now.dazed = now.pinnedBy = null;
  });
  const { bars } = d.told.fighters[e.id]!.boss!;
  d.pop(e.id, e.bar >= bars - 1 ? "Last of it" : "Angry now", "bad");
  yield 980;
  done(d);
}

/** Red on the floor, and a turn to be somewhere else. */
function* omen(d: Director, e: Of<"omen">, after: Skirmish): Beat {
  const who = d.troupe.get(e.id);
  const { body } = who;
  const at = e.omens.map((o) => centreOf(o.at));
  d.acting = e.id;
  face(who, at[0]!);
  d.cinema(true);
  d.camera.frame([body.at], 1.9, 400, { snap: true, roll: 2.2, creep: 0.06 });
  yield 340;
  body.play(e.what === "leap" ? SHOUT : CALL);
  d.sound.play(e.what === "leap" ? "spool" : "hack", d.pan(e.id));
  if (e.what === "pulse")
    for (let i = 0; i < 4; i++) {
      const up = { x: body.at.x, y: body.at.y, z: 2.5 };
      d.effects?.arc(
        () => onTheirBack(who),
        () => up,
        STRING,
        200,
        0.3,
      );
      yield 90;
    }
  else yield 360;
  d.camera.frame([body.at, ...at], 1.3, 460, { snap: true, fitAll: true });
  yield 240;
  d.tell(() => {}, { omens: after.omens ?? [] });
  for (const [i, o] of e.omens.entries()) {
    d.sound.play("laser", 0, 0.8);
    d.effects?.ring(at[i]!, Math.sqrt(o.tiles.length) * 1.1, HOT, 520, 0.16);
    d.effects?.glow({ ...at[i]!, z: 0 }, 4, HOT, 420, 0.6, true);
    d.shout(
      { ...at[i]!, z: 0.8 },
      e.what === "leap" ? "Coming down here" : "Going off here",
      "bad",
    );
    yield 260;
  }
  yield 640;
  done(d);
}

/** Whoever was on it, once it has landed. */
function caught(d: Director, e: Of<"slam">, from: { x: number; y: number }, hard: number) {
  for (const h of e.hurt) {
    const actor = d.troupe.get(h.id);
    const [x, y] = unit(from, actor.body.at);
    const kills = h.hp <= 0;
    actor.busy = true;
    actor.lean = null;
    d.land(actor, { ...h, grade: "hit" }, { x, y }, true, kills ? hard : null);
    if (kills) d.collapse(actor, [x * 4 * hard, y * 4 * hard, 2.4 * hard], 1.1, { slack: 0.2 });
    else {
      actor.body.jolt({ x, y }, 1.4 * hard, 1);
      actor.busy = false;
    }
  }
}
const without = (d: Director, id: string) => ({
  omens: (d.told.omens ?? []).filter((o) => o.id !== id),
});

/** From wherever they were to on top of it, by the ceiling. */
function* crash(d: Director, e: Of<"slam">, after: Skirmish): Beat {
  const who = d.troupe.get(e.id);
  const { body } = who;
  const from = { ...body.at };
  const land = centreOf(e.at);
  d.acting = e.id;
  who.lean = null;
  face(who, land);
  d.cinema(true);
  d.lens?.set({ dark: 0.7 });
  d.camera.frame([from], 1.9, 380, { snap: true, roll: -3 });
  yield 260;
  body.play(JUMP);
  d.sound.play("spool", d.pan(e.id), 0.7);
  yield LEAP.crouch;
  const long = Math.hypot(land.x - from.x, land.y - from.y);
  const high = 2.6 + long * 0.12;
  d.sound.play("leap", d.pan(e.id));
  d.effects?.dust(from, 2.4);
  d.effects?.ring(from, 2, HOT, 320);
  d.camera.shake(14);
  d.script.tween(LEAP.fly, (t) => {
    body.at = { x: from.x + (land.x - from.x) * t, y: from.y + (land.y - from.y) * t };
    body.lift = 4 * high * t * (1 - t);
    d.camera.follow(body.at, 1.6, 16, 110);
  });
  yield LEAP.fly * 0.5;
  d.slow(0.32);
  yield 130;
  d.pace = 1;
  yield LEAP.fly * 0.5 - 130;
  body.lift = 0;
  body.at = land;
  const cover = { ...d.told.cover };
  for (const { id, destroyed } of e.cover) {
    cover[id] = after.cover[id] ?? 0;
    const piece = d.told.arena.cover!.find((c) => c.id === id)!;
    const { x, y, width, height } = piece.rect;
    d.thud(piece, { x: x + width / 2, y: y + height / 2, z: 0.5 }, destroyed, land);
  }
  d.sound.play("land", d.pan(e.id), 1.3);
  d.sound.play("crash", d.pan(e.id), 0.9);
  d.effects?.dust(land, 4);
  d.effects?.ring(land, 4.4, 0xffc88a, 520, 0.22);
  d.effects?.chips({ ...land, z: 0.05 }, 0x8d8a92, 34, false);
  d.lens?.look(d.camera.toScreen(land, 0.4), d.camera.size);
  d.lens?.wave(land, 0, 7, 0.07, 560);
  d.lens?.hit({ split: 0.12, smear: 0.3 });
  d.freeze(90);
  d.camera.shake(34);
  d.camera.thump(0.12);
  d.tell((f) => (f[e.id]!.tile = e.to), { cover, ...without(d, e.omen) });
  if (e.hurt.length) caught(d, e, land, 1.3);
  else d.pop(e.id, "Hits nothing", "good");
  yield LEAP.land + 160;
  const rest = d.troupe.spot(e.to);
  d.script.tween(300, (t) => {
    const k = ease.both(t);
    body.at = { x: land.x + (rest.x - land.x) * k, y: land.y + (rest.y - land.y) * k };
  });
  yield 460;
  if (e.hurt.every((h) => h.hp > 0)) done(d);
}
/** Every speaker over there, all at once. */
function* pulse(d: Director, e: Of<"slam">, after: Skirmish): Beat {
  const at = centreOf(e.at);
  d.acting = e.id;
  d.cinema(true);
  d.camera.frame([at], 1.5, 420, { snap: true, roll: 2, creep: 0.1 });
  for (let i = 0; i < 4; i++) {
    d.effects?.ring(at, 3.4 - i * 0.7, STRING, 200, 0.08);
    d.sound.play("tick", 0, 0.8);
    yield 100;
  }
  d.sound.play("noise");
  d.sound.play("explosion", 0, 0.5);
  d.lens?.look(d.camera.toScreen(at, 0.5), d.camera.size);
  d.lens?.wave(at, 0.1, 10, 0.08, 700);
  d.lens?.hit({ split: 0.22, smear: 0.25 });
  d.lens?.tint(1, 0.4, 0.95, 0.4);
  for (const far of [2, 3.4, 5]) d.effects?.ring(at, far, STRING, 480, 0.2);
  d.effects?.glow({ ...at, z: 0 }, 9, STRING, 620, 0.7, true);
  d.effects?.flash({ ...at, z: 0.8 }, [1, 0.4, 0.95], 14, 520);
  d.effects?.dust(at, 3);
  d.freeze(70);
  d.camera.shake(26);
  d.camera.thump(0.07);
  d.tell(() => {}, { ...without(d, e.omen), cover: { ...d.told.cover, ...coverOf(e, after) } });
  if (e.hurt.length) caught(d, e, at, 0.9);
  else d.shout({ ...at, z: 1 }, "Catches nobody", "good");
  yield 760;
  if (e.hurt.every((h) => h.hp > 0)) done(d);
}
const coverOf = (e: Of<"slam">, after: Skirmish) =>
  Object.fromEntries(e.cover.map(({ id }) => [id, after.cover[id] ?? 0]));

/** A pull on every string that has gone slack. */
function* wake(d: Director, e: Of<"wake">): Beat {
  const who = d.troupe.get(e.id);
  const up = e.up.map((u) => ({ ...u, actor: d.troupe.get(u.id) }));
  d.acting = e.id;
  who.busy = true;
  d.cinema(true);
  d.lens?.set({ dark: 0.75 });
  d.camera.frame([who.body.at], 1.9, 400, { snap: true, roll: 2.4 });
  yield 320;
  who.body.play(CALL);
  d.sound.play("breach", d.pan(e.id));
  yield 260;
  d.camera.frame([who.body.at, ...up.map((u) => u.actor.body.at)], 1.7, 460, {
    snap: true,
    fitAll: true,
  });
  for (let i = 0; i < 5; i++) {
    for (const { actor } of up)
      d.effects?.arc(
        () => onTheirBack(who),
        () => actor.body.spot("head", [0, 0, 0.1]),
        STRING,
        170,
        0.24,
      );
    yield 85;
  }
  d.sound.play("revive");
  for (const { id, at, hp, actor } of up) {
    d.effects?.glow(actor.body.spot("chest"), 0.9, STRING, 300, 1);
    d.lens?.hit({ split: 0.06 });
    getsUp(d, actor, { id, at, hp });
    d.pop(id, "Back up", "bad");
    yield 180;
  }
  yield RISES;
  done(d);
  yield 160;
}
/** What is on their back has had a round through it. */
function* box(d: Director, e: Of<"box">): Beat {
  const who = d.troupe.get(e.id);
  const at = onTheirBack(who);
  d.sound.play("hit_metal", d.pan(e.id));
  d.sound.play("zap", d.pan(e.id), 0.8);
  d.effects?.chips(at, 0xffd9f8, 22, true);
  d.effects?.glow(at, 0.7, STRING, 260, 1);
  for (let i = 0; i < 3; i++) {
    const by = () => (Math.random() - 0.5) * 1.1;
    const to = { x: at.x + by(), y: at.y + by(), z: at.z + by() * 0.6 };
    d.effects?.arc(
      () => onTheirBack(who),
      () => to,
      STRING,
      220,
      0.14,
    );
  }
  d.tell((f) => (f[e.id]!.boss = { ...f[e.id]!.boss!, box: e.left }));
  if (e.left) {
    d.pop(e.id, `Box cracked. ${e.left} more`, "good");
    return void (yield 460);
  }
  d.stare(e.id);
  d.freeze(80);
  d.sound.play("fry", d.pan(e.id));
  d.sound.play("explosion", d.pan(e.id), 0.4);
  d.lens?.hit({ split: 0.2, smear: 0.2 });
  d.lens?.wave(who.body.at, 0.9, 8, 0.06, 620);
  d.effects?.ring(who.body.at, 5.5, STRING, 700, 0.14);
  d.effects?.smoke(at, 10, 1.1);
  d.effects?.burn(() => onTheirBack(who), 5200, 0.5);
  d.camera.shake(20);
  d.pop(e.id, "The box is gone", "good");
  yield 620;
}
/** Every string at once. */
function* drop(d: Director, e: Of<"drop">): Beat {
  const all = e.ids.map((id) => d.troupe.get(id));
  d.camera.frame(
    all.map((a) => a.body.at),
    1.5,
    420,
    { snap: true, fitAll: true },
  );
  yield 300;
  for (const [i, actor] of all.entries()) {
    actor.busy = true;
    actor.lean = null;
    d.collapse(actor, [0, 0, 0], 0.3, { slack: 0.9, reach: 0.2 });
    d.tell((f) => {
      f[e.ids[i]!]!.down = true;
      f[e.ids[i]!]!.staggered = false;
    });
    yield 110;
    d.sound.play("body", d.pan(actor.id), 0.7);
  }
  if (all[0])
    d.pop(
      all[0].id,
      all.length > 1 ? "All of them drop" : `${nameOf(d.told.fighters[e.ids[0]!]!)} drops`,
      "good",
    );
  yield 700;
  done(d);
}
