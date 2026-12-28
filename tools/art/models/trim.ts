import { add, unit } from "@/features/play/people/frames";
import { bell, lerp, noise, smooth, type Sculpt, type Vertex } from "./mesh";

/** Diesel's short swept moustache and tapered goatee. Leave the centre
 * over the lip and the hollow beneath it thin. The underpainting stays
 * on his chin. Only the outermost clumps need to break the silhouette. */
export function trim(m: Sculpt, front: (x: number, row: number) => Vertex) {
  const random = noise(40871);
  m.cast = false;
  for (const top of [true, false]) {
    m.part = top ? "beard-mustache" : "beard-goatee";
    for (const sign of [-1, 1]) {
      const n = top ? 44 : 66;
      const count = n + (m.room ? 0 : top ? 278 : 458);
      for (let i = 0; i < count; i++) {
        const fine = i >= n;
        m.detail = fine;
        const a = fine ? random() : (i + random()) / n;
        const distance = a ** 0.94;
        const lip = top ? distance : 0;
        const v = random();
        const flare = smooth(0.47, 1, lip);
        const taper = smooth(0.65, 1, distance);
        const x = top ? -0.29 + distance * 75 : distance * (89 - v * 28);
        const arch = 547 + 19 * lip * lip + 10 * flare + 6 * bell(lip, 0.09) + 5 * (random() - 0.5);
        const soul = 659 + 15 * smooth(0.16, 0.43, distance) - 11 * taper + 18 * (random() - 0.5);
        const y = top ? arch + v * (12 + 6 * flare) : lerp(soul, 747 - 25 * taper, v);
        const length = top
          ? lerp(12, 31, random()) * (1 + 0.23 * flare - 0.32 * v)
          : lerp(15, 32, random()) * (1 - 0.46 * taper);
        const width = (fine ? 0.2 + 0.49 * random() : 1.29 + 1.33 * random()) * (1 - 0.42 * taper);
        const sweep = top
          ? lerp(1, 13, random()) * (0.67 + 0.47 * flare)
          : lerp(-14, 6, random()) + 4 * bell(x, 18);
        const out =
          (top ? 1.32 + random() * 1.45 : 1.32 + random() * 1.73 + v) * (1.0 - 0.29 * taper);
        const bend = lerp(-1.5, 2, random());
        const salt = random();
        m.patch("scruff", 1, top ? 3 : 4, (u, t) => {
          const arc = Math.sin(Math.PI * t);
          const drift = width * (2 * u - 1) * (1 - 0.93 * t);
          const cross = sign * (x + sweep * t + drift + arc * bend);
          const row = y + length * t;
          const base = front(cross, Math.min(752, row)).p;
          const lift = -0.56 * (1 - t) + out * (0.57 * arc + t * 0.87);
          const side = cross / 145;
          const fall = top ? 0.42 : 0.56 + 0.58 * v;
          return {
            p: add(base, [side * lift, lift, -fall * lift - Math.max(0, row - 752) * 0.31]),
            normal: unit([side, 1, -fall * t]),
            uv: [136 + 165 * salt + 9 * u, 204 + 276 * t, 256 * t, 0, 1],
            occlusion: 0.72 + salt * 0.12 + t * 0.13,
          };
        });
      }
    }
    m.detail = false;
  }
}
