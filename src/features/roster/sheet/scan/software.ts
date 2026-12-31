import type { ScanModel } from "./anatomy";
import type { Painter } from "./renderer";

/** A transmission image for browsers without GPU acceleration. Project once
 * per vertex, then accumulate the light passing through each thin surface.
 * A point cloud alone loses the outlines as the camera gets close. */
export function softwareScan(
  canvas: HTMLCanvasElement,
  { vertices, triangles, hair }: ScanModel,
): Painter {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("No canvas");
  const projected = new Float32Array((vertices.length / 7) * 3);
  let frame: ImageData | undefined;
  let energy: Uint16Array;
  return {
    software: true,
    dispose: () => {},
    draw: ({ matrix: m, s, c }, techhair) => {
      const { width, height } = canvas;
      if (!frame || frame.width !== width || frame.height !== height) {
        frame = ctx.createImageData(width, height);
        energy = new Uint16Array(width * height);
      } else energy.fill(0);
      const ax = (m[0]! * width) / 2,
        az = (m[8]! * width) / 2,
        bx = ((m[12]! + 1) * width) / 2;
      const ay = (-m[5]! * height) / 2,
        by = ((1 - m[13]!) * height) / 2;
      for (let i = 0, p = 0; i < vertices.length; i += 7, p += 3) {
        const x = vertices[i]!,
          y = vertices[i + 1]!,
          z = vertices[i + 2]!;
        const nx = vertices[i + 3]!,
          ny = vertices[i + 4]!,
          nz = vertices[i + 5]!;
        const rim = 1 - Math.min(1, Math.abs(nx * s + nz * c));
        const light = Math.max(0, ny * 0.69 - nx * c * 0.72 + nz * s * 0.72);
        projected[p] = ax * x + az * z + bx;
        projected[p + 1] = ay * y + by;
        projected[p + 2] = vertices[i + 6]
          ? 3 + 91 * rim * rim * rim
          : 10 + 99 * rim * rim + 15 * light * light;
      }
      for (let i = 0; i < triangles.length; i += 3) {
        const a = triangles[i]! * 3,
          b = triangles[i + 1]! * 3,
          d = triangles[i + 2]! * 3;
        const x = projected[a]!,
          y = projected[a + 1]!,
          u = projected[b]!,
          v = projected[b + 1]!,
          r = projected[d]!,
          t = projected[d + 1]!;
        const lo = Math.max(0, Math.ceil(Math.min(x, u, r))),
          hi = Math.min(width, Math.ceil(Math.max(x, u, r)));
        if (lo >= hi) continue;
        const top = Math.max(0, Math.ceil(Math.min(y, v, t))),
          end = Math.min(height, Math.ceil(Math.max(y, v, t)));
        if (top >= end) continue;
        // Barycentric coordinates are affine here. Step by a constant for
        // each pixel, interpolating the rim light across the triangle.
        const area = (u - x) * (t - y) - (v - y) * (r - x);
        if (Math.abs(area) < 0.001) continue;
        const du = (t - y) / area,
          dv = (y - v) / area;
        const l = projected[a + 2]!,
          dl = projected[b + 2]! - l,
          dr = projected[d + 2]! - l;
        for (let row = top; row < end; row++) {
          let left = (lo - x) * du + ((row - y) * (x - r)) / area;
          let right = (lo - x) * dv + ((row - y) * (u - x)) / area;
          for (let col = lo; col < hi; col++, left += du, right += dv) {
            if (left >= 0 && right >= 0 && left + right < 1)
              energy[row * width + col]! += l + dl * left + dr * right;
          }
        }
      }
      const data = frame.data;
      for (let i = 0; i < energy.length; i++) {
        const light = energy[i]!;
        data[4 * i] = light * 0.055 + Math.max(0, light - 165) * 0.72;
        data[4 * i + 1] = light * 0.92;
        data[4 * i + 2] = light * 1.29;
        data[4 * i + 3] = light ? 255 : 0;
      }
      for (let i = 0; i < hair.length; i += 6) {
        const x = hair[i]! * ax + hair[i + 2]! * az + bx,
          y = hair[i + 1]! * ay + by;
        const dx = hair[i + 3]! * ax + hair[i + 5]! * az + bx - x,
          dy = hair[i + 4]! * ay + by - y;
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
        for (let j = 0; j < steps; j++) {
          const u = Math.floor(x + (dx * j) / steps),
            v = Math.floor(y + (dy * j) / steps);
          if (u >= 0 && u < width && v >= 0 && v < height) {
            const p = (u + v * width) * 4;
            data[p]! += techhair ? 26 : 1;
            data[p + 1]! += techhair ? 1 : 13;
            data[p + 2]! += techhair ? 10 : 17;
            data[p + 3] = 255;
          }
        }
      }
      ctx.putImageData(frame, 0, 0);
    },
  };
}
