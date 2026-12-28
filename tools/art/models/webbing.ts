import { type Sculpt, type Vertex, lerp, smooth, bell } from "./mesh";
import { mix } from "@/features/play/people/frames";

// A strap is cut against each garment. It inherits the exact torso and
// pelvis weights under it instead of moving as a single rigid chest part.
type Pattern = (angle: number, drop: number, lift: number) => Vertex;
export function webbing(m: Sculpt, name: string, surface: Pattern) {
  m.part = "sling-" + name;
  m.joint = "chest";
  const bevel = (u: number) => 1.68 * bell(Math.abs(u - 0.5) - 0.43, 0.06);
  const lift = name === "vector" || name === "bunker" || name === "kevlar" ? 12.31 : 8.2;
  const strap = (u: number, t: number, front: boolean, h = 0): Vertex => {
    const x = u - 0.5;
    const rise = smooth(0.0, 0.35, t);
    const wrap = smooth(0.79, 1, t);
    const turn = lerp(-0.79, -0.5, rise) + 1.53 * t * t + 0.24 * t + 0.34 * wrap;
    const bias = x * (0.3 - 0.14 * wrap);
    const d = lerp(12, 397, t) + x * (32 * rise + 19 * wrap);
    const at = surface(
      front ? turn + bias : Math.PI - turn - bias,
      d,
      lift + bevel(u) + h + (name === "street" ? 7.7 * smooth(94, 35, d) : 0),
    );
    return { ...at, uv: [u * 65, t * 738], occlusion: 0.86 + 0.09 * Math.sin(Math.PI * t) };
  };
  for (const front of [true, false]) {
    m.patch("webbing", 7, 42, (u, t) => strap(u, t, front), false, !front);
    m.detail = true;
    for (const u of [0, 1]) {
      m.tube(
        "ink",
        5,
        39,
        (t) => strap(u, t, front).p,
        1.81,
        (t) => ({ joint: strap(u, t, front).joint }),
      );
    }
    m.detail = false;
  }
  // A short padded yoke turns over the shoulder and into the other half.
  const crest =
    name === "street"
      ? 31
      : name === "duster"
        ? 83
        : name === "hide" || name === "bunker" || name === "vector" || name === "kevlar"
          ? 53
          : 22;
  m.patch("webbing", 9, 19, (u, t) => {
    const a = strap(u, 0, false).p,
      b = strap(u, 0, true).p;
    const [x, y, z] = mix(a, b, t);
    return {
      p: [x - 18 * Math.sin(Math.PI * t), y, z + (crest + (u - 0.5) * 12) * Math.sin(Math.PI * t)],
      uv: [65 * u, t * 343],
    };
  });
  const links = [0.386, 0.479, 0.503];
  for (const t of links) {
    m.tube(
      "nickel",
      6,
      11,
      (u) => strap(u, t, true, 3.1).p,
      3.24,
      (u) => ({ joint: strap(u, t, true).joint }),
    );
  }
  for (const u of [0.015, 0.985]) {
    m.tube(
      "frame",
      7,
      11,
      (t) => strap(u, 0.386 + t * 0.12, true, 3.34).p,
      4.3,
      (t) => ({ joint: strap(u, 0.386 + t * 0.12, true).joint }),
    );
  }
  m.patch("ink", 6, 10, (u, t) => strap(0.07 + u * 0.86, 0.394 + t * 0.081, true, 3.5));
  m.patch("trim", 6, 4, (u, t) => strap(0.25 + u * 0.5, 0.434 + t * 0.012, true, 5.12));
}
