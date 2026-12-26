/** Words and numbers over somebody's head, for a moment. */
import type { Point } from "@/engine";
import type { Camera } from "./camera";

export type PopKind = "hurt" | "critical" | "graze" | "miss" | "good" | "bad" | "note";
/** Metres up that words start, just clear of the plate with somebody's Hit Points on it. */
const OVER_HEAD = 2.15;
type Pop = {
  node: HTMLElement;
  at: Point;
  up: number;
  /** Pixels above that, clear of words already there, and how tall these are. */
  over: number;
  tall: number;
  born: number;
  life: number;
};

export class Words {
  private pops: Pop[] = [];
  constructor(
    private readonly layer: () => HTMLElement | null,
    private readonly camera: Camera,
  ) {}
  say(at: Point, text: string, kind: PopKind, now: number, up = OVER_HEAD) {
    const layer = this.layer();
    if (!layer) return;
    const node = document.createElement("div");
    node.className = "sk-pop";
    const words = document.createElement("span");
    words.className = `sk-pop-${kind}`;
    words.textContent = text;
    node.append(words);
    layer.append(node);
    // Whatever is already said over them stays readable: the next words go above it.
    const tall = words.offsetHeight + 4;
    const over = this.pops
      .filter((p) => Math.hypot(p.at.x - at.x, p.at.y - at.y) < 0.6)
      .reduce(
        (top, p) => Math.max(top, p.over + (p.tall + tall) / 2),
        up === OVER_HEAD ? tall / 2 + 10 : 0,
      );
    this.pops.push({
      node,
      at: { ...at },
      up,
      over,
      tall,
      born: now,
      life: kind === "critical" ? 1500 : 1150,
    });
  }
  place(now: number, intents: boolean) {
    this.pops = this.pops.filter((pop) => {
      if (now - pop.born > pop.life) {
        pop.node.remove();
        return false;
      }
      const p = this.camera.toScreen(pop.at, pop.up);
      if (pop.up === OVER_HEAD) {
        p.y -= this.camera.plateLift;
        // The intent comes back above the bar when the player has control.
        if (intents) p.y = Math.min(p.y, this.camera.inside(p, 44).y - 22);
      }
      pop.node.style.transform = `translate(${p.x}px, ${p.y - pop.over}px)`;
      return true;
    });
  }
}
