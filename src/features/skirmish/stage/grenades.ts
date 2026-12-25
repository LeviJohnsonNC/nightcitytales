/** What each kind of grenade looks like going off, once it has landed. The one that blows up is
 * the director's own; these are the ones that do something else. */
import { centreOf } from "@/engine";
import { grenadeOf, type Skirmish, type SkirmishEvent } from "@/engine/skirmish";
import type { Beat } from "./script";
import type { Director } from "./director";
import { unit, type Spot } from "./effects";
import { crawl } from "./hazards";
import { done } from "./special";

type Blast = Extract<SkirmishEvent, { type: "blast" }>;
/** The color of what comes out of it. */
const FUMES = {
  smoke: [0xb9bdc6, 0x8b8f99],
  gas: [0xc9c25a, 0x8f9440],
  sleep: [0x9fb4ff, 0x6a78c0],
  poison: [0x8fe05a, 0x4f8a34],
  biotoxin: [0xc4f03a, 0x5f7a18],
} as const;

export function* goesOff(d: Director, e: Blast, after: Skirmish): Beat {
  const at = centreOf(e.at);
  const kind = grenadeOf(e.kind);
  d.tell(() => {}, { grenades: after.grenades });
  switch (e.kind) {
    case "flash":
      d.sound.play("explosion", 0, 0.55);
      d.effects?.glow({ ...at, z: 0.4 }, 5, 0xffffff, 420, 1);
      d.effects?.flash({ ...at, z: 0.8 }, [1, 1, 1], 30, 900);
      d.effects?.ring(at, kind.radius, 0xffffff, 420, 0.22);
      d.lens?.look(d.camera.toScreen(at, 0.5), d.camera.size);
      d.lens?.wave(at, 0.2, 10, 0.05, 520);
      d.lens?.tint(1, 1, 1, 1);
      d.lens?.hit({ split: 0.2, smear: 0.2 });
      d.camera.shake(12);
      yield 460;
      break;
    case "fire":
      d.sound.play("fireball");
      d.effects?.blast(at, 1.9);
      d.lens?.tint(1, 0.6, 0.3, 0.5);
      d.camera.shake(14);
      yield 120;
      break;
    case "emp":
      d.sound.play("current", 0);
      d.lens?.hit({ split: 0.12 });
      d.lens?.tint(0.5, 0.75, 1, 0.7);
      d.effects?.glow({ ...at, z: 0.5 }, 3.4, 0xbff2ff, 260, 1);
      d.effects?.glow({ ...at, z: 0 }, kind.radius * 2.1, 0x4fb8ff, 760, 0.8, true);
      d.effects?.flash({ ...at, z: 0.8 }, [0.5, 0.8, 1], 16, 640);
      d.effects?.ring(at, kind.radius, 0x8fe8ff, 460, 0.18);
      d.camera.shake(10);
      for (let i = 0; i < 4; i++) {
        crawl(d, { ...at, z: 0.4 }, 5, kind.radius, 170);
        yield 80;
      }
      break;
    default:
      d.sound.play("vent", 0, 0.9);
      fumes(d, { ...at, z: 0.25 }, kind.radius, FUMES[e.kind as keyof typeof FUMES]);
      yield kind.cloud ? 260 : 520;
  }
  const slept = new Set(e.slept);
  for (const h of e.hurt) {
    const actor = d.troupe.get(h.id);
    const [x, y] = unit(at, actor.body.at);
    actor.busy = true;
    actor.lean = null;
    if (slept.has(h.id)) {
      // Nothing has hurt them: they fold up where they are.
      d.tell((f) => (f[h.id]!.hp = 0));
      d.pop(h.id, "Asleep", "good");
      d.collapse(actor, [x * 0.3, y * 0.3, 0], 0.2, { slack: 0.6, reach: 0.3 });
      yield 110;
      continue;
    }
    d.land(actor, { ...h, grade: "hit" }, { x, y }, false, h.hp <= 0 ? 0.8 : null);
    if (h.hp <= 0) d.collapse(actor, [x * 1.2, y * 1.2, 0.3], 0.8, { slack: 0.3 });
    else actor.busy = false;
  }
  yield 380;
  if (e.hurt.every((h) => h.hp > 0)) done(d);
}
/** Out of it, along the floor, and up. */
function fumes(d: Director, at: Spot, far: number, colors: readonly number[]) {
  for (let i = 0; i < 9; i++) {
    const way = (i / 9) * Math.PI * 2;
    const out = far * (0.2 + (i % 3) * 0.24);
    d.effects?.smoke(
      { x: at.x + Math.cos(way) * out, y: at.y + Math.sin(way) * out, z: at.z },
      5,
      3,
      colors,
    );
  }
  d.effects?.dust(at, 1.6);
}
