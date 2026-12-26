/** The forwarding companies use the same stencils and door furniture
 * on the high stacks as on crates in play. Local coordinates are metres
 * across and UP the side. Everything stays inside a single section. */
import { mix, shade } from "./placeLook";

type Pen = CanvasRenderingContext2D;
export function waybill(c: Pen, x: number, z: number, size: number, orange: boolean) {
  c.save();
  c.translate(x, z);
  c.scale(size, size);
  c.fillStyle = "#101826c4";
  c.fillRect(-0.024, -0.031, 1.051, 0.734);
  c.fillStyle = "#ddd5b9";
  c.fillRect(0.0, 0, 1, 0.66);
  c.fillStyle = orange ? "#ad3829" : "#226275";
  c.fillRect(0.03, 0.5, 0.94, 0.127);
  c.fillStyle = "#18303c";
  c.fillRect(0.048, 0.39, 0.57, 0.058);
  c.fillRect(0.048, 0.315, 0.39, 0.036);
  for (let i = 0; i < 12; i++) c.fillRect(0.055 + 0.052 * i, 0.043, 0.019 + 0.014 * (i % 2), 0.19);
  c.fillRect(0.738, 0.05, 0.217, 0.39);
  c.fillStyle = "#f2b043";
  c.fillRect(0.77, 0.329, 0.144, 0.067);
  c.restore();
}
/** The carriers' emblems, over rubbed-through primer. */
export function stencil(c: Pen, x: number, z: number, w: number, orange: boolean) {
  c.save();
  c.translate(x, z);
  c.transform(w, 0, w * 0.19, w, 0, 0);
  c.fillStyle = "#0f19294a";
  c.fillRect(-0.043, -0.04, 1.08, 0.544);
  c.fillStyle = orange ? "#f6ebccdd" : "#f1ead8d1";
  if (orange) {
    for (let i = 0; i < 3; i++) {
      const start = 0.023 + i * 0.315;
      c.beginPath();
      c.moveTo(start, 0.45);
      c.lineTo(start + 0.168, 0.45);
      c.lineTo(start + 0.337, 0.24);
      c.lineTo(start + 0.165, 0.054);
      c.lineTo(start, 0.054);
      c.lineTo(start + 0.15, 0.24);
      c.fill();
    }
  } else {
    c.beginPath();
    c.moveTo(0, 0.45);
    c.lineTo(0.91, 0.45);
    c.lineTo(0.74, 0.32);
    c.lineTo(0.39, 0.32);
    c.lineTo(0.416, 0.26);
    c.lineTo(0.651, 0.26);
    c.lineTo(0.493, 0.147);
    c.lineTo(0.354, 0.147);
    c.lineTo(0.174, 0.049);
    c.fill();
    c.fillStyle = "#30ceebdf";
    c.fillRect(0.738, 0.082, 0.149, 0.131);
  }
  c.fillStyle = "#0b122346";
  for (let i = 0; i < 20; i++) c.fillRect(0.048 * i, 0.095 * (i % 4), 0.019, i % 3 ? 0.061 : 0.238);
  c.fillStyle = "#e4cb9f9d";
  c.fillRect(0.032, 0, 0.938, 0.017);
  c.restore();
}
export function cargoDoors(c: Pen, w: number, h: number, color: string, orange: boolean) {
  c.save();
  c.scale(w / 2, h / 2.28);
  const bar = (x: number, z: number, width: number, height: number, ink: string) => {
    c.fillStyle = ink;
    c.fillRect(x, z, width, height);
  };
  const high = mix(color, "#ede0c2", 0.32);
  bar(0.02, 0.066, 1.96, 2.146, shade(color, 0.32));
  for (const col of [0.078, 1.026]) {
    bar(col, 0.134, 0.898, 2.018, shade(color, 0.77));
    for (let j = 0; j < 4; j++) {
      const x = col + 0.029 + j * 0.218;
      bar(x, 0.163, 0.145, 1.915, "#050c181f");
      bar(x, 0.163, 0.022, 1.915, "#ffffff26");
      bar(x + 0.136, 0.15, 0.029, 1.947, "#0d13294d");
    }
    for (const z of [0.147, 0.968, 2.034]) {
      bar(col, z, 0.886, 0.065, "#03091962");
      bar(col, z + 0.053, 0.882, 0.014, high);
    }
  }
  waybill(c, 0.385, 1.441, 0.332, orange);
  bar(1.318, 1.617, 0.316, 0.295, "#111825b6");
  for (let i = 0; i < 4; i++)
    bar(1.348, 1.657 + i * 0.056, 0.201 + 0.049 * Math.sin(i * 5), 0.026, "#e7e2cebf");
  for (const x of [0.279, 0.826, 1.162, 1.712]) {
    bar(x + 0.016, 0.118, 0.049, 2.05, "#070911a6");
    bar(x - 0.031, 0.101, 0.056, 2.109, "#717478");
    bar(x - 0.014, 0.103, 0.016, 2.103, "#ece3ca");
    for (const z of [0.206, 0.735, 1.239, 1.953]) {
      bar(x - 0.066, z, 0.126, 0.086, "#171b26");
      bar(x - 0.063, z + 0.031, 0.108, 0.051, "#a39a89");
      bar(x - 0.061, z + 0.065, 0.106, 0.013, "#fbf4e2");
    }
    const left = x > 1 ? x - 0.229 : x - 0.033;
    bar(left, 0.865, 0.269, 0.094, "#0a1119");
    bar(left, 0.906, 0.269, 0.048, "#b6afa1");
    bar(left, 0.944, 0.264, 0.012, "#fff0c9");
  }
  for (const x of [0.016, 1.9])
    for (const z of [0.36, 1.038, 1.841]) {
      bar(x, z, 0.096, 0.133, "#161b26");
      bar(x, z + 0.036, 0.087, 0.077, "#939696");
    }
  bar(0.925, 0.827, 0.155, 0.184, "#1d2532");
  bar(0.966, 0.759, 0.091, 0.19, "#f2b343");
  bar(0.981, 0.839, 0.039, 0.057, "#81442d");
  for (const x of [0.019, 1.804])
    for (const z of [0.01, 2.151]) {
      bar(x, z, 0.169, 0.117, "#111824");
      bar(x + 0.028, z + 0.041, 0.102, 0.043, "#c8b99291");
    }
  c.restore();
}
