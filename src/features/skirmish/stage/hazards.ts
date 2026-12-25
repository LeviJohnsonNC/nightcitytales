/** The room joining in, told so it can be watched: things shot at, cars burning and then going
 * up, current jumping, fire taking hold, shelves coming down. What it all came to was settled
 * before any of it (`engine/skirmish/room.ts`). */
import { centreOf, tileKey, type Point, type Tile } from "@/engine";
import { gunOf, type Skirmish, type SkirmishEvent } from "@/engine/skirmish";
import { BASH, PLACE } from "../figures/moves";
import type { Beat } from "./script";
import type { Director } from "./director";
import { ease } from "./script";
import { done, face } from "./special";
import type { Actor } from "./troupe";
import { unit, type Spot } from "./effects";

type Of<T extends SkirmishEvent["type"]> = Extract<SkirmishEvent, { type: T }>;
const CURRENT = 0x8fe8ff;
const any = (by: number) => (Math.random() - 0.5) * 2 * by;
/** The middle of something standing about, so high up. */
const middle = (d: Director, id: string, z = 0.7): Spot => {
  const { x, y, width, height } = d.told.arena.cover!.find((c) => c.id === id)!.rect;
  return { x: x + width / 2, y: y + height / 2, z };
};
const panOf = (d: Director, at: Point) => (d.camera.toScreen(at).x / d.camera.size.width) * 2 - 1;

export function* hazard(d: Director, e: SkirmishEvent, after: Skirmish): Beat {
  switch (e.type) {
    case "wreck":
      return yield* wreck(d, e, after);
    case "fuse":
      return yield* fuse(d, e);
    case "boom":
      return yield* boom(d, e, after);
    case "spark":
      return yield* spark(d, e);
    case "blaze":
      return yield* blaze(d, e);
    case "embers":
      d.tell(() => {}, {
        fires: d.told.fires.filter((f) => !e.tiles.some((t) => tileKey(t) === tileKey(f.tile))),
      });
      return;
    case "cloud":
      // It is already coming out. This is it filling the room.
      d.tell(() => {}, {
        clouds: [...d.told.clouds, { kind: e.kind, tiles: e.tiles, left: 1 }],
      });
      return void (yield 620);
    case "thins":
      return d.tell(() => {}, {
        clouds: d.told.clouds.filter((c) => !sameSquares(c.tiles, e.tiles)),
      });
    case "alight":
      return yield* alight(d, e.id);
    case "burn":
      return yield* burn(d, e);
    case "douse":
      return yield* douse(d, e.id);
    case "topple":
      return yield* topple(d, e, after);
  }
}

const sameSquares = (a: readonly Tile[], b: readonly Tile[]) =>
  a.length === b.length && a.every((t, i) => tileKey(t) === tileKey(b[i]!));

/** A round into a thing instead of a person. Nobody misses a car. */
function* wreck(d: Director, e: Of<"wreck">, after: Skirmish): Beat {
  const shooter = d.troupe.get(e.id);
  const { body } = shooter;
  const to = middle(d, e.coverId, 0.75);
  const mine = e.id === "you";
  d.acting = e.id;
  const way = face(shooter, to);
  shooter.lean = null;
  if (!shooter.thing) {
    body.mode = "aim";
    body.look = to;
  }
  d.cinema(true);
  d.lens?.set({ dark: 0.55 });
  d.camera.frame([body.at, to], 1.7, 430, {
    snap: true,
    roll: way.x > way.y ? -1.8 : 1.8,
    creep: 0.05,
  });
  d.sound.play("raise", d.pan(e.id));
  yield mine ? 520 : 430;
  const kind = gunOf(e.gun).kind;
  const shots = kind === "rifle" || kind === "smg" || kind === "gatling" ? 3 : 1;
  const heavy = kind === "shotgun" || kind === "sniper" ? 1.8 : 1;
  for (let i = 0; i < shots; i++) {
    const from = d.troupe.muzzle(shooter);
    const hit = { x: to.x + any(0.3), y: to.y + any(0.3), z: to.z + any(0.25) };
    d.effects?.muzzle(() => d.troupe.muzzle(shooter), to, heavy);
    d.effects?.tracer(from, hit, mine ? 0x9ff6ff : 0xff9a6a, 80);
    d.effects?.casing(from, { x: way.y, y: -way.x });
    d.sound.play(
      kind === "pistol" || kind === "spit"
        ? "heavyPistol"
        : kind === "rail"
          ? "sniper"
          : kind === "shotgun" || kind === "smg" || kind === "sniper" || kind === "heavyPistol"
            ? kind
            : "rifle",
      d.pan(e.id),
    );
    body.recoil(heavy);
    d.camera.shake(6 * heavy);
    d.camera.thump(0.02 * heavy);
    yield 34;
    d.effects?.chips(hit, 0xffc36b, 9, true);
    d.sound.play("hit_metal", panOf(d, to), 0.8);
    yield 62;
  }
  if (e.broken?.destroyed) {
    const piece = d.told.arena.cover!.find((c) => c.id === e.coverId)!;
    d.thud(piece, to, true, body.at);
    d.tell(() => {}, { cover: { ...d.told.cover, [e.coverId]: after.cover[e.coverId]! } });
  }
  yield 120;
}
/** It has caught. There is time to get clear of it, and not a lot. */
function* fuse(d: Director, e: Of<"fuse">): Beat {
  const at = middle(d, e.coverId, 0.6);
  d.effects?.glow(at, 1.8, 0xff8a34, 260, 1);
  d.effects?.chips(at, 0xffb45c, 14, true);
  d.sound.play("ignite", panOf(d, at));
  d.tell(() => {}, {
    fuses: [
      ...d.told.fuses,
      { id: e.coverId, pieces: e.pieces, kind: "cooks", by: e.by, side: e.side },
    ],
  });
  d.camera.frame([at], 1.6, 380, { snap: true, roll: 1.4, creep: 0.08 });
  d.shout({ ...at, z: 1.7 }, "It’s going up", e.side === "them" ? "bad" : "good");
  yield 820;
  done(d);
}
/** The whole of it, all at once. A car goes twice: what is in the tank, and then the rest. */
function* boom(d: Director, e: Of<"boom">, after: Skirmish): Beat {
  const spots = e.from.map(centreOf);
  const at = {
    x: spots.reduce((n, p) => n + p.x, 0) / spots.length,
    y: spots.reduce((n, p) => n + p.y, 0) / spots.length,
  };
  const caught = e.hurt.map((h) => d.troupe.get(h.id).body.at);
  d.cinema(true);
  d.lens?.set({ dark: 0.5 });
  d.camera.frame([at, ...caught], 1.45, 400, { snap: true, roll: -2.2, creep: 0.1 });
  yield 300;
  if (e.kind === "cooks") {
    // It says so first.
    d.sound.play("ignite", panOf(d, at));
    d.effects?.glow({ ...at, z: 0.5 }, 2.6, 0xfff0d0, 200, 1);
    for (let i = 0; i < 3; i++) d.effects?.smoke({ ...at, z: 0.8 }, 6, 2, [0xffa040, 0x3a3030]);
    d.camera.shake(9);
    yield 210;
  }
  const own = e.cover.map((c) => c.id);
  d.tell(() => {}, { fuses: d.told.fuses.filter((f) => !f.pieces.some((p) => own.includes(p))) });
  d.sound.play("fireball");
  yield* d.burst(e, after, at, e.radius * 0.92);
}
/** Current looking for somewhere to go, along the floor. */
export function crawl(d: Director, at: Spot, n: number, far: number, life: number) {
  for (let i = 0; i < n; i++) {
    const way = Math.random() * 7,
      out = far * (0.4 + Math.random() * 0.6);
    const from = { x: at.x + any(0.5), y: at.y + any(0.5), z: Math.random() * 1.3 };
    const to = { x: at.x + Math.cos(way) * out, y: at.y + Math.sin(way) * out, z: 0.04 };
    d.effects?.arc(
      () => from,
      () => to,
      CURRENT,
      life,
      0.14,
    );
  }
}
/** Everything in it, all at once. */
function* spark(d: Director, e: Of<"spark">): Beat {
  const at = middle(d, e.coverId, 0.9);
  const caught = e.hurt.map((h) => d.troupe.get(h.id));
  const rack = d.told.arena.environment?.props.some(
    (p) => p.coverId === e.coverId && p.art === "server",
  );
  const still = d.calm();
  d.cinema(true);
  d.lens?.set({ dark: 0.7, cold: 0.4 });
  d.camera.frame([at, ...caught.map((a) => a.body.at)], 1.9, 380, { snap: true, roll: 2.2 });
  if (rack) d.sound.play("tick", panOf(d, at), 0.7);
  yield still ? 40 : rack ? 100 : 240;
  d.sound.play("current", panOf(d, at));
  if (!still) {
    d.lens?.hit({ split: rack ? 0.025 : 0.09 });
    d.lens?.tint(0.62, 0.86, 1, rack ? 0.22 : 0.6);
  }
  d.effects?.glow(at, 3.2, 0xbff2ff, 220, 1);
  d.effects?.glow({ ...at, z: 0 }, e.radius * 2.1, 0x4fb8ff, 720, 0.8, true);
  if (!still) d.effects?.flash(at, [0.5, 0.85, 1], rack ? 8 : 14, rack ? 360 : 640);
  d.effects?.chips(at, 0xcdf4ff, 26, true);
  crawl(d, at, 6, e.radius, 260);
  d.camera.shake(rack ? 5 : 12);
  d.freeze(rack ? 40 : 60);
  for (const [i, h] of e.hurt.entries()) {
    const actor = caught[i]!;
    const [x, y] = unit(at, actor.body.at);
    actor.busy = true;
    actor.lean = null;
    if (rack && !still) {
      d.effects?.flash(d.troupe.heart(actor), [0.42, 0.77, 1], 2.4, 320);
      d.effects?.glow({ ...actor.body.at, z: 0 }, 2, CURRENT, 490, 0.56, true);
    }
    for (let k = 0; k < (rack ? 1 : 2); k++)
      d.effects?.arc(
        () => ({ x: at.x + any(0.3), y: at.y + any(0.3), z: 0.5 + Math.random() * 0.8 }),
        () => d.troupe.heart(actor),
        CURRENT,
        still ? 90 : rack ? 295 : 420 + k * 90,
        0.15,
      );
    if (!actor.thing) actor.body.mode = "stagger";
    d.land(actor, { ...h, grade: "hit" }, { x, y }, false, h.hp <= 0 ? 1 : null);
  }
  // It has hold of them.
  for (let i = 0; i < (still ? 0 : rack ? 4 : 6); i++) {
    crawl(d, at, 3, e.radius, 160);
    for (const a of caught) {
      if (a.thing) d.effects?.chips(d.troupe.heart(a), 0xcdf4ff, 5, true);
      else
        a.body.kick({ hip: [any(1.2), any(1.2), 0], lean: [any(260)], head: [any(300), any(300)] });
      const heart = d.troupe.heart(a);
      const by = { x: heart.x + any(0.45), y: heart.y + any(0.45), z: heart.z + any(0.6) };
      d.effects?.arc(
        () => d.troupe.heart(a),
        () => by,
        CURRENT,
        130,
        0.06,
      );
    }
    yield 80;
  }
  for (const [i, h] of e.hurt.entries())
    if (h.hp <= 0) {
      const [x, y] = unit(at, caught[i]!.body.at);
      d.collapse(caught[i]!, [x * 1.6, y * 1.6, 0.6], 1.1, { slack: 0.1 });
    }
  yield still ? 60 : 120;
  if (e.hurt.every((h) => h.hp > 0)) done(d);
}
/** It runs out from the middle, square by square. */
function* blaze(d: Director, e: Of<"blaze">): Beat {
  const from = centreOf(e.from);
  const far = (t: Tile) => Math.hypot(centreOf(t).x - from.x, centreOf(t).y - from.y);
  const all = [...e.tiles].sort((a, b) => far(a) - far(b));
  d.sound.play("ignite", panOf(d, from), 0.8);
  if (d.camera.fit(all.map(centreOf)) < 2.4) d.camera.frame(all.map(centreOf), 1.6, 420);
  for (const [i, tile] of all.entries()) {
    const at = centreOf(tile);
    d.tell(() => {}, { fires: [...d.told.fires, { tile, left: 3, by: e.by }] });
    d.effects?.glow({ ...at, z: 0 }, 2.4, 0xff8a34, 420, 0.9, true);
    if (!i || far(tile) > far(all[i - 1]!) + 0.4) yield 90;
  }
  yield 380;
}
function* alight(d: Director, id: string): Beat {
  const actor = d.troupe.get(id);
  d.stare(id);
  d.sound.play("ignite", d.pan(id));
  d.sound.play(d.voiceOf(actor, false), d.pan(id));
  d.effects?.flash(d.troupe.heart(actor), [1, 0.6, 0.25], 6, 400);
  d.tell((f) => (f[id]!.burning ??= id));
  d.pop(id, "On fire", id === "you" ? "bad" : "good");
  actor.body.kick({ hip: [any(1), any(1), 0], lean: [-160], head: [200, any(200)] });
  yield 420;
}
/** Another turn of it. */
function* burn(d: Director, e: Of<"burn">): Beat {
  const actor = d.troupe.get(e.id);
  d.camera.frame([actor.body.at], 1.7, 340, { snap: true });
  yield 200;
  d.stare(e.id);
  d.sound.play("sizzle", d.pan(e.id));
  d.sound.play(d.voiceOf(actor, e.hp <= 0), d.pan(e.id), 0.8);
  d.effects?.glow(d.troupe.heart(actor), 1.6, 0xff8a34, 300, 0.9);
  d.tell((f) => (f[e.id]!.hp = e.hp));
  d.pop(e.id, `${e.damage}`, "hurt");
  if (e.id === "you") d.lens?.tint(1, 0.42, 0.14, 0.34);
  actor.body.kick({ hip: [any(1.4), any(1.4), 0], lean: [180], head: [any(260), any(260)] });
  if (e.hp <= 0) return void (yield 60);
  yield 380;
}
/** Down on the floor with it, until it goes out. */
function* douse(d: Director, id: string): Beat {
  const actor = d.troupe.get(id);
  const { body } = actor;
  actor.busy = true;
  d.camera.frame([body.at], 1.8, 320, { snap: true });
  body.play(PLACE);
  yield 220;
  d.sound.play("cloth", d.pan(id));
  yield 160;
  d.sound.play("sizzle", d.pan(id), 0.7);
  d.tell((f) => {
    f[id]!.burning = null;
    f[id]!.staggered = false;
  });
  d.effects?.smoke(d.troupe.heart(actor), 14, 1.5, [0x9a8f8a, 0x4a4548]);
  d.pop(id, "Out", id === "you" ? "good" : "note");
  yield 420;
  done(d);
}
/** A shoulder to it, and it goes over on whoever is on the other side. */
function* topple(d: Director, e: Of<"topple">, after: Skirmish): Beat {
  const actor = d.troupe.get(e.id);
  const { body } = actor;
  const home = { ...body.at };
  const to = middle(d, e.coverId);
  const way = { x: e.dir.col, y: e.dir.row };
  const lands = e.tiles.map(centreOf);
  d.acting = e.id;
  actor.lean = null;
  face(actor, to);
  d.cinema(true);
  d.lens?.set({ dark: 0.55 });
  d.camera.frame([home, ...lands], 1.75, 420, { snap: true, roll: 2.6, creep: 0.06 });
  yield 320;
  body.play(BASH);
  d.script.tween(300, (t) => {
    const k = ease.in(t) * 0.42;
    body.at = { x: home.x + (to.x - home.x) * k * 0.5, y: home.y + (to.y - home.y) * k * 0.5 };
  });
  yield 300;
  d.sound.play("bash", d.pan(e.id), 0.7);
  d.effects?.dust(to, 1.4);
  d.camera.shake(8);
  const falls = e.pieces.map((id) => d.effects?.falling(id, way) ?? null);
  const down = Object.fromEntries(e.pieces.map((id) => [id, after.cover[id]!]));
  d.tell(() => {}, { cover: { ...d.told.cover, ...down } });
  const under: Actor[] = e.hurt.map((h) => d.troupe.get(h.id));
  for (const a of under) {
    a.busy = true;
    a.lean = null;
    if (!a.thing) a.body.mode = "stagger";
  }
  // Slowly, and then not slowly at all.
  const ms = 520;
  d.script.tween(ms, (t) => falls.forEach((f) => f?.to(t ** 2.3)));
  d.script.tween(260, (t) => {
    body.at = {
      x: body.at.x + (home.x - body.at.x) * t,
      y: body.at.y + (home.y - body.at.y) * t,
    };
  });
  yield ms;
  falls.forEach((f) => f?.lands());
  d.sound.play("topple", panOf(d, lands[0] ?? to));
  for (const at of lands) {
    d.effects?.dust(at, 2.6);
    d.effects?.chips({ ...at, z: 0.2 }, 0x8d8a92, 20, false);
    d.effects?.chips({ ...at, z: 0.3 }, 0xe8f4ff, 9, true);
  }
  d.camera.shake(24);
  d.camera.thump(0.06);
  d.freeze(70);
  for (const [i, h] of e.hurt.entries()) {
    const kills = h.hp <= 0;
    d.land(under[i]!, { ...h, grade: "critical" }, way, true, kills ? 0.9 : null);
    if (kills)
      d.collapse(under[i]!, [way.x * 1.8, way.y * 1.8, -1], 1.4, { slack: 0.5, reach: 0.7 });
  }
  yield 420;
  if (e.hurt.every((h) => h.hp > 0)) done(d);
}
