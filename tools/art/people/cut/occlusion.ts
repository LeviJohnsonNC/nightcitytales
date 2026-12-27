/** Bake contact shadows into the existing open-sky byte. Use orthographic
 * depth from a Fibonacci sphere. Distant occluders are left to live lights
 * so a hand lifted above the belt doesn't leave a dark glove on the coat. */
import { PLACE, type MeshData } from "@/features/play/people/meshFile";
import { cross, unit, type V } from "@/features/play/people/frames";

export function shaded<T extends MeshData>(m: T, radius = 82, samples = 36): T {
  const n = m.corners,
    xyz = m.place,
    normal = m.normal,
    faces = m.tris;
  let size = 0;
  const origin = [0, 0, 0];
  for (let i = 0; i < 3 * n; i++) origin[i % 3]! += xyz[i]! / n;
  for (let i = 0; i < 3 * n; i += 3)
    size = Math.max(
      size,
      Math.hypot(xyz[i]! - origin[0]!, xyz[i + 1]! - origin[1]!, xyz[i + 2]! - origin[2]!),
    );
  const pitch = Math.max(1.35, (((2 * size) / PLACE) * 1000) / 704);
  const side = Math.ceil((((2 * size) / PLACE) * 1000) / pitch) + 6,
    center = side / 2;
  const depth = new Float32Array(side * side);
  const x = new Float32Array(n),
    y = new Float32Array(n),
    z = new Float32Array(n);
  const rays = new Float32Array(n),
    shade = new Float32Array(n);
  const scale = 1000 / PLACE;
  for (let s = 0; s < samples; s++) {
    const h = (2 * (s + 0.5)) / samples - 1,
      r = Math.sqrt(1 - h * h),
      a = 2.399963 * s;
    const dir: V = [r * Math.cos(a), r * Math.sin(a), h];
    const right = unit(cross(dir, [0, 0, 1])),
      up = cross(right, dir);
    depth.fill(-1e5);
    for (let i = 0; i < n; i++) {
      const j = i * 3,
        px = (xyz[j]! - origin[0]!) * scale,
        py = (xyz[j + 1]! - origin[1]!) * scale,
        pz = (xyz[j + 2]! - origin[2]!) * scale;
      x[i] = center + (px * right[0] + py * right[1] + pz * right[2]) / pitch;
      y[i] = center + (px * up[0] + py * up[1] + pz * up[2]) / pitch;
      z[i] = px * dir[0] + py * dir[1] + pz * dir[2];
    }
    for (let j = 0; j < faces.length; j += 3) {
      const p = faces[j]!,
        q = faces[j + 1]!,
        k = faces[j + 2]!;
      const u = x[p]!,
        v = y[p]!,
        dx = x[q]! - u,
        dy = y[q]! - v,
        ex = x[k]! - u,
        ey = y[k]! - v,
        area = dx * ey - dy * ex;
      if (Math.abs(area) < 0.001) continue;
      const x0 = Math.ceil(Math.min(u, x[q]!, x[k]!)),
        x1 = Math.floor(Math.max(u, x[q]!, x[k]!));
      const y0 = Math.ceil(Math.min(v, y[q]!, y[k]!)),
        y1 = Math.floor(Math.max(v, y[q]!, y[k]!));
      const scale = 1 / area;
      for (let row = y0; row <= y1; row++) {
        const o = row * side;
        for (let col = x0; col <= x1; col++) {
          const f = ((col - u) * ey - (row - v) * ex) * scale;
          const g = ((row - v) * dx - (col - u) * dy) * scale;
          if (f < 0 || g < 0 || f + g > 1) continue;
          const d = z[p]! * (1 - f - g) + z[q]! * f + z[k]! * g;
          if (d > depth[o + col]!) depth[o + col] = d;
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const j = i * 3;
      const cos = (normal[j]! * dir[0] + normal[j + 1]! * dir[1] + normal[j + 2]! * dir[2]) / 127;
      if (cos < 0.015) continue;
      const gap = depth[Math.round(y[i]!) * side + Math.round(x[i]!)]! - z[i]!;
      rays[i]! += cos;
      if (gap > pitch * (0.72 + 0.72 / cos)) shade[i]! += cos / (1 + (gap / radius) ** 2);
    }
  }
  // Filter over actual neighbours, never across skin, hair or separate layers.
  const sum = new Float32Array(n),
    count = new Float32Array(n);
  for (let k = 0; k < faces.length; k += 3) {
    for (let j = 0; j < 3; j++) {
      const i = faces[k + j]!,
        p = faces[k + ((j + 1) % 3)]!;
      sum[i]! += shade[p]!;
      count[i]! += rays[p]!;
    }
  }
  for (let i = 0; i < n; i++) {
    const ao = (3 * shade[i]! + sum[i]!) / (3 * rays[i]! + count[i]! || 1);
    m.open[i] = Math.round(m.open[i]! * (1 - Math.min(0.89, ao * 1.38)));
  }
  return m;
}
