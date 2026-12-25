/** Slipping out of sight, being found again, and talking somebody into putting it down. Told
 * by the director like the rest of a fight. Nothing is decided here. */
import type { Skirmish, SkirmishEvent } from "@/engine/skirmish";
import { OFFER } from "../figures/moves";
import type { Director } from "./director";
import type { Beat } from "./script";
import { done, face } from "./special";

type Of<T extends SkirmishEvent["type"]> = Extract<SkirmishEvent, { type: T }>;
/** How much of the player there is to see, once nobody else can see any. */
export const DIM = 0.6;

export function* unseen(d: Director, e: SkirmishEvent, after: Skirmish): Beat {
  switch (e.type) {
    case "hide":
      return yield* hide(d, e, after);
    case "seen":
      return yield* seen(d, e);
    case "talk":
      return yield* talk(d, e);
  }
}
/** Down, still, and gone. */
function* hide(d: Director, e: Of<"hide">, after: Skirmish): Beat {
  const you = d.troupe.get(e.id);
  d.acting = e.id;
  d.camera.frame([you.body.at], 1.9, 460, { snap: true, roll: -1.8, creep: 0.05 });
  d.sound.play("cloth", d.pan(e.id));
  yield 200;
  // What they are all still looking at.
  d.troupe.leave(you, d.script.now, { color: [0.55, 0.45, 1] });
  d.tell(() => {}, { hidden: after.hidden ?? { at: d.told.fighters[e.id]!.tile } });
  d.lens?.set({ cold: 0.3, dark: 0.7 });
  d.script.tween(420, (t) => (you.alpha = 1 - (1 - DIM) * t));
  yield 260;
  d.sound.play("breath");
  d.pop(e.id, "Out of sight", "good");
  yield 520;
  done(d);
}
function* seen(d: Director, e: Of<"seen">): Beat {
  const you = d.troupe.get(e.id);
  const by = e.by ? d.troupe.get(e.by) : null;
  d.tell(() => {}, { hidden: null });
  d.script.tween(180, (t) => (you.alpha = DIM + (1 - DIM) * t));
  if (!by) return void (yield 60);
  by.eye = e.id;
  d.pop(by.id, "There!", "bad");
  d.sound.play("alarm", d.pan(by.id), 0.6);
  d.camera.frame([by.body.at, you.body.at], 1.5, 300, { snap: true, roll: 2 });
  d.freeze(60);
  yield 620;
  d.mood();
}
/** It is over, and one of them says so. */
function* talk(d: Director, e: Of<"talk">): Beat {
  const [you, target] = [d.troupe.get(e.id), d.troupe.get(e.targetId)];
  const { body } = target;
  d.acting = e.id;
  d.cinema(true);
  face(you, body.at);
  target.eye = you.id;
  target.busy = true;
  body.face = Math.atan2(you.body.at.y - body.at.y, you.body.at.x - body.at.x);
  d.lens?.set({ dark: 0.6 });
  d.camera.frame([you.body.at, body.at], 1.8, 520, { snap: true, roll: -1.6, creep: 0.06 });
  const about = { id: e.targetId, tenths: e.tenths, need: e.need, mine: true };
  d.chance?.({ ...about, roll: null });
  yield 240;
  you.body.play(OFFER);
  d.pop(e.id, "It's over", "note");
  d.sound.play("breath");
  // As long as it takes somebody to count who is left.
  for (let i = 0; i < 2; i++) {
    yield 400;
    d.sound.play("heart", 0, 0.7);
  }
  yield 260;
  d.chance?.({ ...about, roll: e.roll });
  d.sound.play("tick");
  if (e.won) {
    d.camera.frame([body.at], 2.2, 560, { roll: 1.4, creep: 0.05 });
    const [x, y] = [Math.cos(body.heading), Math.sin(body.heading)];
    body.lose([x * 1.1, y * 1.1, 0.5]);
    yield 330;
    d.sound.play("bounce", d.pan(e.targetId));
    body.mode = "yield";
    d.tell((f) => {
      const now = f[e.targetId]!;
      now.down = now.gaveUp = true;
      now.staggered = false;
      now.marks = null;
    });
    target.down = true;
    d.sound.play("cloth", d.pan(e.targetId));
    d.pop(e.targetId, "Gives up", "good");
    yield 1000;
  } else {
    body.kick({ hip: [0, -0.6, 0.2], lean: [-120], head: [90, 160] });
    d.sound.play("cock", d.pan(e.targetId));
    d.pop(e.targetId, "Not a chance", "bad");
    yield 720;
  }
  d.chance?.(null);
  done(d);
}
