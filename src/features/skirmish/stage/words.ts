/** Words and numbers over somebody's head, for a moment. */
import type { Point } from "@/engine";
import type { Camera } from "./camera";

export type PopKind = "hurt" | "critical" | "graze" | "miss" | "good" | "bad" | "note" | "said";
/** Metres up that words start, just clear of the plate with somebody's Hit Points on it. */
const OVER_HEAD = 2.15;
/** Milliseconds a line somebody says is there to be read. */
const SAID = 3400;
type Pop = {
  node: HTMLElement;
  at: Point;
  up: number;
  /** Pixels above that, clear of words already there, and how tall these are. */
  over: number;
  tall: number;
  wide: number;
  born: number;
  life: number;
};

export class Words {
  private pops: Pop[] = [];
  constructor(
    private readonly layer: () => HTMLElement | null,
    private readonly camera: Camera,
  ) {}
  say(
    at: Point,
    text: string,
    kind: PopKind,
    now: number,
    up = OVER_HEAD,
    grade?: "Critical" | "Graze",
  ) {
    const layer = this.layer();
    if (!layer) return;
    const node = document.createElement("div");
    node.className = "sk-pop";
    const words = document.createElement("span");
    words.className = `sk-pop-${kind}`;
    words.textContent = text;
    if (grade) {
      const banner = document.createElement("b");
      banner.textContent = grade;
      words.prepend(banner);
    }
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
      wide: words.offsetWidth,
      born: now,
      life: kind === "said" ? SAID : kind === "critical" ? 1500 : 1150,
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
      const { width, height } = this.camera.size;
      // Keep the stack together above the action as a close camera tilts.
      // Leave the corners for the turn banner and the exit.
      const top = this.camera.wide ? Math.max(46, height * 0.09) + 6 : 8;
      const group = this.pops.filter(
        (other) =>
          Math.hypot(other.at.x - pop.at.x, other.at.y - pop.at.y) < 0.6 && other.up === pop.up,
      );
      const high = Math.max(...group.map((other) => other.over + other.tall / 2));
      const pad = pop.wide / 2 + 7;
      const x = Math.min(width - pad, Math.max(pad, p.x));
      const y = Math.max(top + high, p.y) - pop.over;
      // Do not pin old numbers to a new shot on the other side of the room.
      pop.node.hidden = p.x < -pad || p.x > width + pad || p.y < -height / 3;
      pop.node.style.transform = `translate(${x}px, ${y}px)`;
      return true;
    });
  }
}
