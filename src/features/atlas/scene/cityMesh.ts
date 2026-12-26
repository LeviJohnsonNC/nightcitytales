import type { Vec3 } from "./camera";
import { Props, venueModels, type Motion } from "./landmarks";
import type { Relief } from "./relief";

// Material codes 0–56 are the imported model. 61–68 use point sprites,
// 70–77 are stage materials, 80–85 signs and 90–92 aerodynes.
function airportTraffic(models: number[]) {
  // Aerodynes with a smoked cabin, two nacelles and running lights. Each
  // flies a fixed lane. Time changes position only, never campaign state.
  for (let i = 0; i < 18; i++) {
    const sign = i % 2 === 0 ? 1 : -1;
    const z = (i % 9) * 1.58 - 8.7;
    const y = 1.26 + (i % 4) * 0.23 + (Math.abs(z + 2.4) < 1.57 ? 1.35 : 0);
    const av = new Props({ x: -sign * 12, z });
    const path: Motion = [
      sign * 24,
      ((i % 3) - 1) * 2.8,
      (i * 0.618 + 0.5) % 1,
      0.008 + 0.0023 * (i % 4),
    ];
    av.box(0, y, 0, 0.073, 0.021, 0.032, 90, path);
    av.box(sign * 0.019, y + 0.011, 0, 0.031, 0.012, 0.028, 91, path);
    av.box(-sign * 0.013, y, 0, 0.019, 0.008, 0.098, 90, path);
    for (const side of [-1, 1]) {
      av.box(-sign * 0.008, y, 0.042 * side, 0.051, 0.017, 0.017, 90, path);
      av.box(-sign * 0.035, y, 0.042 * side, 0.014, 0.008, 0.012, 92, path);
      av.box(sign * 0.017, y, 0.042 * side, 0.007, 0.012, 0.014, 91, path);
    }
    models.push(...av.data);
  }
}

/** One static mesh, one batch of landmarks, one additive sprite pass.
 * The fixed seed merely chooses window lights and traffic phases. */
export function cityMesh({ vertices, indices, strips }: Relief) {
  const roadCount = strips.length / 5;
  // A separate, compact pair of offsets lets the shader widen streets at
  // city scale without turning the venue view into an ocean of light.
  const roadEdges = new Float32Array(roadCount * 8);
  const positions = new Float32Array(vertices.length + roadCount * 16);
  const elements = new Uint32Array(indices.length + roadCount * 6);
  positions.set(vertices);
  elements.set(indices);
  const models = venueModels();
  const dots: number[] = [];
  let seed = 447;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  const tops = new Map<number, Vec3>();
  for (let i = 0; i < vertices.length; i += 4) {
    const x = vertices[i]!,
      y = vertices[i + 1]!,
      z = vertices[i + 2]!,
      mat = vertices[i + 3]!;
    if (y <= 0.39 || mat >= 50) continue;
    const key = Math.floor(x * 4.1) + 128 * Math.floor(z * 4.1);
    if ((tops.get(key)?.[1] ?? 0) < y) tops.set(key, [x, y, z]);
  }
  const screens = new Set<number>();
  for (const [x, y, z] of tops.values()) {
    if (rand() < 0.33 && y < 0.82) continue;
    dots.push(x, y + 0.011, z, rand() < 0.66 ? 61 : 62, 0, 0, rand(), 0);
    // Small rooftop displays on high rises away from the three hero signs.
    const cell = Math.floor(x / 1.38) + 32 * Math.floor(z / 1.38);
    if (!screens.has(cell) && y > 0.64 && !(Math.abs(x) < 1.5 && Math.abs(z + 2.3) < 1.2)) {
      screens.add(cell);
      const display = new Props({ x, z });
      display.box(0, y + 0.024, 0, 0.011, 0.049, 0.009, 70);
      display.sign(3 + (screens.size % 3), y + 0.066, 0, 0.204);
      models.push(...display.data);
    }
    // Steam from industrial roofs and smokestacks above the working harbour.
    if (y > 0.5 && x > 1.72 && x < 5.55 && z > -0.98 && z < 1.4 && rand() < 0.29) {
      for (let j = 0; j < 9; j++)
        dots.push(x, y + 0.017, z, 68, 0.08 + rand() * 0.07, 0.35 + rand() * 0.19, j / 9, 0.136);
    }
  }

  for (let i = 0; i < roadCount; i++) {
    const p = 5 * i;
    const k = strips[p]!,
      x = strips[p + 1]! / 100,
      z = strips[p + 2]! / 100;
    const u = strips[p + 3]! / 100,
      v = strips[p + 4]! / 100;
    const dx = u - x,
      dz = v - z,
      len = Math.hypot(dx, dz) || 0.001;
    const major = k === 50,
      coast = k === 0;
    const radius = major ? 0.014 : k === 52 || coast ? 0.009 : k === 53 ? 0.005 : 0.0054;
    const rx = (-dz / len) * radius,
      rz = (dx / len) * radius,
      y = major ? 0.296 : coast ? 0.257 : k === 52 ? 0.283 : k === 53 ? 0.261 : 0.271;
    const start = vertices.length / 4 + i * 4;
    roadEdges.set([rx, rz, -rx, -rz, rx, rz, -rx, -rz], i * 8);
    positions.set(
      [x + rx, y, z + rz, k, x - rx, y, z - rz, k, u + rx, y, v + rz, k, u - rx, y, v - rz, k],
      start * 4,
    );
    elements.set(
      [start, start + 1, start + 2, start + 2, start + 1, start + 3],
      indices.length + i * 6,
    );
    if (k === 53) continue;
    const n = Math.floor(len * (major ? 12 : coast ? 3 : 4) + rand());
    for (let j = 0; j < n; j++) {
      const t = rand(),
        r = rand() > 0.5 ? 1 : -1;
      const mat = coast ? 62 : major ? (r > 0 ? 63 : 64) : rand() > 0.54 ? 65 : 66;
      const speed = coast || len < 0.045 ? 0 : ((major ? 0.064 : 0.029) * r) / len;
      dots.push(x + rx * r * 0.67, y + 0.006, z + rz * r * 0.67, mat, dx, dz, t, speed);
    }
  }
  airportTraffic(models);
  return {
    positions,
    elements,
    roadEdges,
    models: new Float32Array(models),
    lights: new Float32Array(dots),
  };
}
