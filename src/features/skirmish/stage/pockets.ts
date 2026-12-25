/** What is in the player's pockets, or folded away in one of their arms, when it comes out: a
 * flare, a line, a vial, a hand on a cable, and everything that does nothing to somebody with
 * the right thing fitted. Told by the director like the rest of a fight, and nothing is decided
 * here (`engine/skirmish/items.ts`). */
import { centreOf, tileKey } from "@/engine";
import type { Skirmish, SkirmishEvent } from "@/engine/skirmish";
import { FLUNG, INJECT, JUMP, LOB, PLACE, REACH, THROW } from "../figures/moves";
import type { Director } from "./director";
import { unit, type Spot } from "./effects";
import { ease, type Beat } from "./script";
import { done, face } from "./special";

type Of<T extends SkirmishEvent["type"]> = Extract<SkirmishEvent, { type: T }>;
const CABLE = 0xb4c8d8,
  RED = 0xff4a3a,
  COLD = 0x4ff2ff;
/** Where a line is tied to, over anybody's head. */
const HIGH = 5.4;

export function* pockets(d: Director, e: SkirmishEvent, after: Skirmish): Beat {
  switch (e.type) {
    case "coat":
      return yield* coat(d, e, after);
    case "flare":
      return yield* flare(d, e, after);
    case "fades":
      return yield* fades(d, e, after);
    case "zip":
      return yield* zip(d, e, after);
    case "reel":
      return yield* reel(d, e, after);
    case "immune":
      return yield* immune(d, e);
  }
}
/** Both ends of a line, pulled tight, for as long as this is asked for. */
const cable = (d: Director, a: Spot, b: Spot) => d.effects?.wire([a, b], CABLE, 0.013);

function* coat(d: Director, e: Of<"coat">, after: Skirmish): Beat {
  const you = d.troupe.get(e.id);
  const color = e.round === "biotoxin" ? 0xc4ff3a : 0x9dff5a;
  d.acting = e.id;
  you.busy = true;
  d.camera.frame([you.body.at], 2.2, 420, { snap: true, roll: 1.6, creep: 0.08 });
  yield 200;
  you.body.play(INJECT);
  yield 300;
  d.sound.play("sizzle", d.pan(e.id), 0.6);
  const hand = () => you.body.spot("handL", [0, 0.1, 0]);
  for (let i = 0; i < 4; i++) {
    d.effects?.chips(hand(), color, 3, false);
    d.effects?.glow(hand(), 0.45, color, 240, 0.8);
    yield 80;
  }
  d.sound.play("blade_out", d.pan(e.id), 0.7);
  d.tell(() => {}, { coat: after.coat ?? null, ...(after.items && { items: after.items }) });
  d.pop(e.id, e.round === "biotoxin" ? "Biotoxin" : "Poisoned", "good");
  yield 480;
  done(d);
}
/** Struck, thrown, and everybody near it the color of it. */
function* flare(d: Director, e: Of<"flare">, after: Skirmish): Beat {
  const you = d.troupe.get(e.id);
  const at = centreOf(e.at);
  d.acting = e.id;
  you.busy = true;
  face(you, at);
  d.cinema(true);
  d.camera.frame([you.body.at, at], 1.5, 480, { snap: true, roll: 1.4 });
  yield 160;
  d.sound.play("ignite", d.pan(e.id));
  const lit = (p: Spot) => {
    d.effects?.glow(p, 0.55, RED, 90, 1);
    d.effects?.flash(p, [1, 0.3, 0.22], 2.2, 110);
    d.effects?.chips(p, 0xffb0a0, 1, true);
  };
  you.body.play(THROW);
  d.script.tween(LOB, (t) => t > 0.2 && lit(d.troupe.hand(you)));
  yield LOB;
  d.sound.play("swing", d.pan(e.id), 0.6);
  const from = d.troupe.hand(you);
  const ms = 360 + Math.hypot(at.x - from.x, at.y - from.y) * 28;
  d.script.tween(ms, (t) =>
    lit({
      x: from.x + (at.x - from.x) * t,
      y: from.y + (at.y - from.y) * t,
      z: from.z * (1 - t) + 4 * 1.6 * t * (1 - t) + 0.08,
    }),
  );
  yield ms;
  you.busy = false;
  d.sound.play("bounce", 0, 0.8);
  d.sound.play("flames", 0, 0.45);
  d.camera.frame([at], 1.45, 420, { snap: true, roll: -1.6 });
  d.tell(() => {}, { flares: after.flares ?? [], ...(after.items && { items: after.items }) });
  d.effects?.ring(at, 5.2, RED, 620, 0.08);
  d.lens?.tint(1, 0.3, 0.25, 0.4);
  yield 640;
  done(d);
}
function* fades(d: Director, e: Of<"fades">, after: Skirmish): Beat {
  const out = new Set(e.tiles.map(tileKey));
  d.tell(() => {}, { flares: (after.flares ?? []).filter((f) => !out.has(tileKey(f.tile))) });
  for (const t of e.tiles) d.effects?.smoke({ ...centreOf(t), z: 0.1 }, 6, 1.2);
  d.sound.play("sizzle", 0, 0.4);
  yield 160;
}
/** Up, over all of it, and down on the other side with a knee on the floor. */
function* zip(d: Director, e: Of<"zip">, after: Skirmish): Beat {
  const you = d.troupe.get(e.id);
  const { body } = you;
  const [from, land] = [{ ...body.at }, centreOf(e.to)];
  const top: Spot = {
    x: from.x + (land.x - from.x) * 0.62,
    y: from.y + (land.y - from.y) * 0.62,
    z: HIGH,
  };
  d.acting = e.id;
  you.lean = null;
  face(you, land);
  d.cinema(true);
  d.camera.frame([from, top, land], 1.35, 420, { snap: true, roll: -2.2 });
  body.play(REACH);
  yield 330;
  const hand = () => body.spot("handL", [0, 0.1, 0]);
  d.sound.play("launch", d.pan(e.id), 0.55);
  body.recoil(0.6);
  d.script.tween(130, (t) => {
    const a = hand();
    cable(d, a, {
      x: a.x + (top.x - a.x) * t,
      y: a.y + (top.y - a.y) * t,
      z: a.z + (HIGH - a.z) * t,
    });
  });
  yield 130;
  d.effects?.chips(top, 0xffc36b, 10, true);
  d.sound.play("hit_metal", d.pan(e.id), 0.7);
  d.script.tween(120, () => cable(d, hand(), top));
  yield 110;
  const long = Math.hypot(land.x - from.x, land.y - from.y);
  const ms = 480 + long * 22;
  body.play(JUMP);
  d.sound.play("spool", d.pan(e.id), 0.6);
  d.effects?.dust(from, 1.4);
  d.lens?.hit({ smear: 0.12 });
  d.script.tween(ms, (t) => {
    const k = ease.both(t);
    body.at = { x: from.x + (land.x - from.x) * k, y: from.y + (land.y - from.y) * k };
    body.lift = Math.sin(Math.PI * Math.min(1, t * 0.96 + 0.02)) * (1.7 + long * 0.06);
    // They let go of it over the top.
    if (t < 0.72) cable(d, hand(), top);
  });
  yield ms;
  body.lift = 0;
  body.at = land;
  d.sound.play("land", d.pan(e.id), 0.8);
  d.effects?.dust(land, 1.8);
  d.effects?.ring(land, 1.8, CABLE, 320, 0.07);
  d.camera.shake(9);
  d.tell((f) => (f[e.id]!.tile = e.to), after.items ? { items: after.items } : {});
  yield 220;
  const rest = d.troupe.spot(e.to);
  d.script.tween(200, (t) => {
    body.at = { x: land.x + (rest.x - land.x) * t, y: land.y + (rest.y - land.y) * t };
  });
  yield 220;
  done(d);
}
/** A hand, at the end of a great deal of wire, and then whoever it has hold of. */
function* reel(d: Director, e: Of<"reel">, after: Skirmish): Beat {
  const [you, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  const { body } = target;
  const from = { ...body.at };
  const to = centreOf(e.to);
  const way = face(you, from);
  d.acting = e.id;
  d.cinema(true);
  d.lens?.set({ dark: 0.6 });
  d.camera.frame([you.body.at, from], 1.7, 420, { snap: true, roll: 2.4 });
  yield 120;
  you.body.play(REACH);
  yield 330;
  const hand = () => you.body.spot("handL", [0, 0.1, 0]);
  const chest = () => d.troupe.heart(target);
  d.sound.play("launch", d.pan(e.id), 0.6);
  you.body.recoil(0.8);
  d.script.tween(120, (t) => {
    const [a, b] = [hand(), chest()];
    const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
    cable(d, a, p);
    d.effects?.glow(p, 0.3, 0xffc36b, 60, 0.9);
  });
  yield 120;
  target.busy = true;
  target.lean = null;
  d.sound.play("grab", d.pan(e.targetId));
  d.sound.play(d.voiceOf(target, false), d.pan(e.targetId));
  d.effects?.chips(chest(), 0xffc36b, 8, true);
  body.kick({ head: [300, -200], lean: [340], hip: [0, 1.2, -0.6] });
  d.freeze(80);
  d.camera.shake(9);
  d.script.tween(150, () => cable(d, hand(), chest()));
  yield 140;
  const ms = Math.max(210, (Math.hypot(to.x - from.x, to.y - from.y) / 15) * 1000);
  // Back first: whatever has hold of them has gone round behind.
  body.face = Math.atan2(way.y, way.x);
  body.play(FLUNG);
  d.sound.play("spool", d.pan(e.id), 0.8);
  d.camera.frame([you.body.at, to], 2.3, ms + 80, { snap: true, roll: -2.6 });
  d.script.tween(ms, (t) => {
    const k = ease.in(t);
    body.at = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
    body.lift = 0.36 * Math.sin(Math.PI * t);
    cable(d, hand(), chest());
    if (Math.random() < 0.4) d.effects?.dust(body.at, 0.5);
  });
  yield ms;
  body.lift = 0;
  body.at = to;
  d.sound.play("body", d.pan(e.targetId), 0.7);
  d.effects?.dust(to, 1.3);
  d.camera.shake(12);
  d.tell(
    (f) => {
      const [now, will] = [f[e.targetId]!, after.fighters[e.targetId]!];
      Object.assign(now, { tile: e.to, hunkered: false, watching: 0, marks: will.marks });
      if (will.facing) now.facing = will.facing;
    },
    after.items ? { items: after.items } : {},
  );
  d.pop(e.targetId, "Come here", "good");
  body.mode = "stagger";
  body.kick({ hip: [0, -1.4, -1], lean: [-260], head: [0, 260] });
  yield 460;
  done(d);
}
const SAYS = { flash: "Filtered", gas: "Breathing fine", emp: "Shielded" } as const;
function* immune(d: Director, e: Of<"immune">): Beat {
  const you = d.troupe.get(e.id);
  d.pop(e.id, SAYS[e.to], "good");
  d.effects?.ring(you.body.at, 1.2, COLD, 420, 0.07);
  d.effects?.glow(you.body.spot("head"), 0.6, COLD, 380, 0.7);
  d.sound.play("reflex", d.pan(e.id), 0.5);
  yield 260;
}
/** A bag takes longer than a hypo, and both hands. */
export function* bandage(d: Director, e: Of<"patch">, after: Skirmish): Beat {
  const you = d.troupe.get(e.id);
  d.acting = e.id;
  you.busy = true;
  d.camera.frame([you.body.at], 2.3, 460, { snap: true, roll: -1.8, creep: 0.1 });
  d.lens?.set({ dark: 0.4 });
  yield 200;
  for (let i = 0; i < 2; i++) {
    you.body.play(PLACE);
    yield 260;
    d.sound.play("cloth", d.pan(e.id));
    if (i) d.sound.play("inject", d.pan(e.id));
    yield 280;
  }
  you.open.length = 0;
  d.sound.play("breath");
  d.effects?.glow(d.troupe.heart(you), 1.1, 0x9dff5a, 520, 0.8);
  d.effects?.ring(you.body.at, 1.5, 0x9dff5a, 520);
  d.tell((f) => (f[e.id]!.hp = e.hp), after.items ? { items: after.items } : {});
  d.pop(e.id, `+${e.healed}`, "good");
  yield 620;
  done(d);
}
