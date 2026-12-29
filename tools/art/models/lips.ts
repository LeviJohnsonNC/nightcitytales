import { cross, sub, unit } from "@/features/play/people/frames";
import { LIP_FLEX } from "@/features/likeness/models/format";
import { bell, clamp, lerp, section, smooth, type Sections, type Vertex } from "./mesh";

type Skull = (angle: number, row: number) => Vertex;

/** Two loops of the same head meet at the measured lip line. The
 * intervening faces roll in as the jaw opens, giving the mouth a
 * recessed interior even at three quarters. No cut reaches the cheeks.
 * The close mesh has three steps between the loops, the board has one. */
export function mouth(side: Skull, rows: Sections, seam: Sections) {
  const top = 0.8,
    bottom = 0.82;
  const upper = section(rows, top, 1),
    lower = section(rows, bottom, 1);
  const high = 558,
    low = 691;
  return (a: number, t: number): Vertex => {
    const row = section(rows, t, 1);
    if (Math.abs(a) > 0.72 || row < high || row > low) return side(a, row);
    const [u, v] = side(a, upper).uv!;
    const x = u - 447.5;
    const width = smooth(98, 66, Math.abs(x));
    if (width === 0) return side(a, row);
    const line = upper + section(seam, x, 1) - v;
    const outer =
      row < upper
        ? lerp(high, line, (row - high) / (upper - high))
        : row > lower
          ? lerp(line, low, (row - lower) / (low - lower))
          : line;
    const at = lerp(row, outer, width);
    const src = side(a, at);
    // Seat the opening inside two rounded edges. Follow the measured
    // seam, including the dip under the Cupid's bow on both sides.
    const dy = at - line;
    const upperRoll = bell(dy + 12 + 2.8 * bell(Math.abs(x) - 17, 11), 8.7);
    const lowerRoll = bell(dy - 16.4, 10.2);
    const roll = 1.55 * upperRoll + 1.98 * lowerRoll - 0.86 * bell(dy, 4.8);
    const [left, forward, up] = src.p;
    const stretch = width * 1.42 * bell(Math.abs(x) - 49, 31) * bell(dy, 20);
    src.p = [
      left + stretch * Math.tanh(left / 6),
      forward + smooth(69, 38, Math.abs(x)) * roll,
      up,
    ];
    // Preserve a smooth surface normal across the rolled edge even
    // when all the inner vertices are coincident in the resting pose.
    if (t >= top && t <= bottom) {
      const along = sub(side(a + 0.012, at).p, side(a - 0.012, at).p);
      const down = sub(side(a, at + 3.6).p, side(a, at - 3.6).p);
      src.normal = unit(cross(along, down));
    }
    const arc = clamp(1 - (x / 65) ** 2);
    const phase = clamp((t - top) / (bottom - top), -1, 2);
    const edge = clamp(phase);
    const fade = row < upper ? smooth(high, upper, row) : smooth(low, lower, row);
    const depth = -3.65 * Math.sin(Math.PI * edge);
    const travel = lerp(1.27, -5.82, edge) * fade;
    return { ...src, flex: [LIP_FLEX, arc * depth, arc * travel, phase] };
  };
}
