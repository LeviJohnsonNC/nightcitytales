/**
 * The one live figure of the person being made.
 *
 * One WebGL surface for the whole visit: warmed up while a Role is being picked, so the
 * figure is there when somebody stands up, and closed on the way out. A device that
 * cannot draw it gets null, and the page falls back to a still.
 */
import { Preview, type Light } from "@/features/likeness/preview";
import type { figureOfNow } from "./figureLook";

type Look = ReturnType<typeof figureOfNow>;
export type StageState = "warming" | "up" | "down";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export class Stage {
  readonly canvas = document.createElement("canvas");
  private readonly view: Preview;
  private worn = "";
  private angle = 14;
  private close = false;
  private still = reduced();
  private spin = 0;
  private light: Light = "neon";
  state: StageState = "warming";
  private readonly told = new Set<() => void>();

  constructor() {
    this.canvas.setAttribute("role", "img");
    this.view = new Preview(this.canvas, () => {
      this.still = true;
      this.look();
    });
    this.canvas.addEventListener("webglcontextlost", this.gone);
  }
  private readonly gone = (event: Event) => {
    event.preventDefault();
    this.view.suspend();
    this.become("down");
  };
  private become(state: StageState) {
    if (this.state === state) return;
    this.state = state;
    for (const tell of this.told) tell();
  }
  /** Hear about it when the figure turns up, or goes. Returns how to stop. */
  watch(tell: () => void): () => void {
    this.told.add(tell);
    return () => void this.told.delete(tell);
  }
  /** Put this on them. Resolves once it is what the surface shows. */
  async dress(look: Look): Promise<void> {
    const wanted = JSON.stringify(look);
    if (wanted === this.worn || this.state === "down") return;
    this.worn = wanted;
    try {
      await this.view.dress(look, "idle");
      if (this.worn === wanted) this.become("up");
    } catch {
      if (this.worn === wanted) {
        this.worn = "";
        this.become("down");
      }
    }
  }
  size(width: number, height: number) {
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.look();
  }
  /** Nothing moves while nobody is looking at it. */
  rest(still: boolean) {
    this.still = still || reduced();
    this.look();
  }
  zoom(close: boolean) {
    this.close = close;
    this.look();
  }
  /** The more metal, the colder the room looks on them. */
  chill(cold: boolean) {
    const light = cold ? "frost" : "neon";
    if (light === this.light) return;
    this.light = light;
    this.look();
  }
  turn(by: number) {
    this.angle += by;
    this.look();
  }
  /** Come round to face front, for clothes that were just put on. */
  twirl() {
    cancelAnimationFrame(this.spin);
    const from = 14 - 70;
    const start = performance.now();
    if (this.still || this.close) return this.face();
    const move = () => {
      const t = Math.min(1, (performance.now() - start) / 650);
      this.angle = from + 70 * (1 - (1 - t) ** 3);
      this.look();
      if (t < 1) this.spin = requestAnimationFrame(move);
    };
    move();
  }
  face() {
    cancelAnimationFrame(this.spin);
    this.angle = 14;
    this.look();
  }
  private look() {
    if (this.state === "up") this.view.view(this.angle, this.close, this.light, this.still);
  }
  /** One frame of them from the chest up, for the camera over the door. */
  shot(width: number, height: number): HTMLCanvasElement {
    const { canvas } = this;
    const [w, h] = [canvas.width, canvas.height];
    const print = document.createElement("canvas");
    [print.width, print.height] = [width, height];
    [canvas.width, canvas.height] = [width, height];
    this.view.view(24, true, this.light, true);
    print.getContext("2d")!.drawImage(canvas, 0, 0);
    [canvas.width, canvas.height] = [w, h];
    // A restored file can request both prints offscreen. Only redraw
    // the mirror if it is actually open. Figure sets the view on mount.
    if (canvas.isConnected) this.look();
    return print;
  }
  dispose() {
    cancelAnimationFrame(this.spin);
    this.canvas.removeEventListener("webglcontextlost", this.gone);
    this.told.clear();
    this.view.dispose();
    this.canvas.remove();
  }
}

let stage: Stage | null | undefined;
let closing: ReturnType<typeof setTimeout> | undefined;
/** The stage, made the first time it is asked for. Null where nothing can be drawn. */
export function theStage(): Stage | null {
  clearTimeout(closing);
  if (stage === undefined) {
    try {
      stage = new Stage();
    } catch {
      stage = null;
    }
  }
  return stage;
}
/** Held a moment, because React can take a page down and put it straight back. */
export function closeStage() {
  clearTimeout(closing);
  closing = setTimeout(() => {
    stage?.dispose();
    stage = undefined;
  }, 400);
}
