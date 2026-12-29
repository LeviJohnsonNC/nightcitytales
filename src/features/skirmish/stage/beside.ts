/** Whoever is on the player's side: what they say, going down with somebody still able to get
 * to them, somebody getting there or not, and what the two of them do together. Told by the
 * director like the rest of a fight. Nothing is decided here. */
import type { SkirmishEvent } from "@/engine/skirmish";
import { CALL, REACH, SHOUT } from "../figures/moves";
import { nameOf } from "../skirmishCast";
import { learnedOf, pairOf } from "../skirmishGear";
import { turnsLeft } from "../skirmishWords";
import type { Director } from "./director";
import type { Beat } from "./script";
import { done, face } from "./special";

type Of<T extends SkirmishEvent["type"]> = Extract<SkirmishEvent, { type: T }>;
const OURS = 0x5ff0ff;

export function* besides(d: Director, e: SkirmishEvent): Beat {
  switch (e.type) {
    case "word":
      d.speak(e.id, e.line);
      return void (yield 240);
    case "bleed":
      return yield* bleeds(d, e.id, e.left);
    case "lost":
      return yield* lost(d, e);
    case "staunch":
      return yield* staunch(d, e);
    case "pair":
      return yield* together(d, e);
    case "learned":
      return yield* shown(d, e);
    case "kick":
      return yield* kicks(d, e);
  }
}

/** On the floor, with so many turns to get to them. */
export function* bleeds(d: Director, id: string, left: number): Beat {
  const { body } = d.troupe.get(id);
  d.tell((f) => (f[id]!.bleeding = left));
  const last = left === 1;
  if (last) {
    d.cinema(true);
    d.camera.frame([body.at], 2, 420, { snap: true, creep: 0.05 });
    d.lens?.set({ dark: 0.6, cold: 0.3 });
    yield 300;
  }
  d.effects?.pool(body.spot("chest"), last ? 2 : 1.4);
  d.sound.play("heart", d.pan(id), last ? 1.3 : 1);
  d.pop(id, last ? "Last turn" : turnsLeft(left), "bad");
  yield last ? 900 : 480;
  if (last) done(d);
}

/** Nobody came. */
function* lost(d: Director, e: Of<"lost">): Beat {
  const who = d.troupe.get(e.id);
  const { body } = who;
  d.acting = null;
  d.cinema(true);
  d.camera.frame([body.at], 2.7, 900, { snap: true, tight: true, roll: -1.6, creep: 0.1 });
  d.lens?.set({ dark: 0.9, cold: 0.85 });
  d.sound.play("heart", d.pan(e.id), 1.2);
  yield 760;
  d.sound.play("heart", d.pan(e.id), 0.7);
  yield 900;
  body.rag?.push(body.rag.at.neck as unknown as [number, number, number], [0, 0, -0.5], 0.5);
  d.sound.play("breath", d.pan(e.id), 0.6);
  d.tell((f) => {
    const one = f[e.id]!;
    delete one.bleeding;
    one.beyond = true;
  });
  d.pop(e.id, `${nameOf(d.told.fighters[e.id]!)} is gone`, "bad");
  yield 1500;
  done(d);
  yield 200;
}

/** Hands on it, and it stops. */
function* staunch(d: Director, e: Of<"staunch">): Beat {
  const [who, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  face(who, target.body.at);
  d.acting = e.id;
  d.cinema(true);
  d.camera.frame([who.body.at, target.body.at], 2.3, 420, { snap: true, roll: 1.8, creep: 0.07 });
  yield 300;
  who.body.play(REACH);
  yield 380;
  d.sound.play("cloth", d.pan(e.targetId));
  yield 240;
  d.sound.play("inject", d.pan(e.targetId));
  d.effects?.ring(target.body.at, 1.4, OURS, 520);
  target.open.length = 0;
  d.tell((f) => void delete f[e.targetId]!.bleeding);
  d.pop(e.targetId, "They will live", "good");
  yield 760;
  done(d);
}

/** Nobody there but them, and the name of whoever it came from. */
function* shown(d: Director, e: Of<"learned">): Beat {
  const you = d.troupe.get(e.id);
  d.tell(() => {}, { learned: { as: e.as, from: e.from, used: true } });
  d.cinema(true);
  d.acting = e.id;
  d.lens?.set({ dark: 0.55, cold: 0.3 });
  d.camera.frame([you.body.at], 2.3, 420, { snap: true, roll: -1.4, creep: 0.06 });
  if (e.targetId) face(you, d.troupe.get(e.targetId).body.at);
  d.sound.play("breath", d.pan(e.id), 0.9);
  yield 260;
  d.effects?.ring(you.body.at, 1.5, OURS, 520);
  d.pop(e.id, learnedOf(e.as).name, "good");
  yield 640;
  done(d);
  yield 80;
}

/** Everything stops, and then it does not. */
function* kicks(d: Director, e: Of<"kick">): Beat {
  const you = d.troupe.get(e.id);
  d.cinema(true);
  d.acting = e.id;
  d.lens?.set({ dark: 0.75, cold: 0.6 });
  d.camera.frame([you.body.at], 2.5, 300, { snap: true, roll: 2.4, creep: 0.03 });
  d.sound.play("heart", d.pan(e.id), 0.8);
  yield 620;
  d.tell((f) => (f[e.id]!.hp = e.hp), { kick: { from: e.from, used: d.told.round } });
  d.sound.play("revive", d.pan(e.id));
  d.lens?.set({ dark: 0.2, cold: 0 });
  d.effects?.ring(you.body.at, 2.2, OURS, 640);
  d.camera.frame([you.body.at], 1.9, 180, { snap: true });
  d.pop(e.id, `Up. ${e.from}’s work`, "good");
  yield 760;
  done(d);
  yield 80;
}

/** One look between them, and the name of it. What it comes to is told after, as it happens. */
function* together(d: Director, e: Of<"pair">): Beat {
  const [you, friend] = [d.troupe.get(e.id), d.troupe.get(e.withId)];
  const target = e.targetId ? d.troupe.get(e.targetId) : null;
  d.tell(() => {}, { pair: { id: e.withId, used: true } });
  d.cinema(true);
  d.acting = e.withId;
  d.lens?.set({ dark: 0.5, cold: 0.25 });
  d.camera.frame([you.body.at, friend.body.at], 1.9, 380, { snap: true, roll: 2, creep: 0.06 });
  face(you, friend.body.at);
  face(friend, you.body.at);
  yield 240;
  you.body.play(CALL);
  friend.body.play(e.as === "bruiser" ? SHOUT : CALL);
  d.sound.play("rush");
  for (const one of [you, friend]) d.effects?.ring(one.body.at, 1.5, OURS, 460);
  d.pop(e.id, pairOf(e.as).name, "good");
  d.sound.play("heart", d.pan(e.id), 0.8);
  yield 620;
  if (target) {
    face(you, target.body.at);
    face(friend, target.body.at);
  }
  you.body.stop();
  friend.body.stop();
  done(d);
  yield 80;
}
