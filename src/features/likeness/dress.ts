import type { Likeness } from "@/engine/likeness";
import type { Appearance } from "../play/people/appearance";
import { hex } from "../play/people/peoplePaint";
import type { Dressed } from "../skirmish/figures/studio";
import type { FigurePart } from "../play/people/figureParts";

const tint = (color: string, factor: number) =>
  "#" +
  hex(color)
    .map((n) =>
      Math.round(Math.min(255, n * factor))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
const palettes = new WeakMap<Likeness, Appearance["colors"]>();
export function faceColors(f: Likeness) {
  const table = palettes.get(f);
  if (table) return table;
  const dark = tint(f.color, 0.52);
  const result = {
    skin: f.skin,
    hair: f.color,
    trim: f.accent ?? f.color,
    top: f.iris,
    inner: "#e7ded3",
    bottom: dark,
    dark: "#170f1b",
    glow: f.iris,
    metal: "#7498ac",
    extra: tint(f.skin, 0.73),
    leather: "#423136",
    ...(["crimson", "plum"].includes(f.makeup)
      ? { lip: f.makeup === "crimson" ? "#b71832" : "#5d1b49" }
      : {}),
  };
  palettes.set(f, result);
  return result;
}
export function clothing(
  look: Pick<Appearance, "colors" | "hat" | "likeness">,
  body: FigurePart,
  head: FigurePart,
): Dressed[] {
  const { colors, hat, likeness } = look;
  return [
    { part: body, colors, likeness },
    { part: head, colors: likeness ? faceColors(likeness) : { ...colors, ...hat }, likeness },
  ];
}

/** An inertial bend from turning or leaning. The roots never move. Multiple
 * shadow and colour passes for a pose must sample the same spring. */
export class HairMotion {
  private turn: number | null = null;
  private offset = 0;
  private rate = 0;
  private time = 0;
  bend(now: number, heading: number) {
    const dt = (now - this.time) / 1000;
    if (this.turn !== null && dt < 0.004) return this.offset;
    if (this.turn === null || dt > 0.16) this.offset = this.rate = 0;
    else {
      const change = heading - this.turn;
      this.rate -= Math.sin(change) * 0.52;
      const h = dt / Math.ceil(dt * 120);
      for (let t = 0; t < dt - 1e-6; t += h) {
        this.rate -= (this.offset * 115 + this.rate * 13) * h;
        this.offset = Math.max(-0.037, Math.min(0.037, this.offset + this.rate * h));
      }
    }
    this.turn = heading;
    this.time = now;
    return this.offset;
  }
}
