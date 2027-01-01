/** Everything flat that hangs, lies or stands in the home with something on it: posters, rugs,
 * the city outside. Painted once each, in whatever color was picked, onto one sheet. Signs
 * are shapes and never letters, except on what was earned (`papers.ts`). */
import type { CityView, Hex } from "@/engine/homeRoom";
import { mixed, shaded, type Rect } from "./build";
import { PAPERS } from "./papers";

type Ctx = CanvasRenderingContext2D;
type Paint = (c: Ctx, w: number, h: number, color: Hex) => void;
const SIZE = 2048;

const some = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
const blob = (c: Ctx, x: number, y: number, rx: number, ry: number, color: string) => {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
};
const shape = (c: Ctx, color: string, points: readonly (readonly [number, number])[]) => {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = color;
  c.fill();
};
const fade = (c: Ctx, h: number, w: number, stops: readonly string[]) => {
  const g = c.createLinearGradient(0, 0, 0, h);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
};
/** Years on a wall: folds, a torn corner, damp. */
const worn = (c: Ctx, w: number, h: number, torn = true) => {
  c.fillStyle = "rgba(255,250,235,.14)";
  c.fillRect(w * 0.33, 0, 2, h);
  c.fillRect(0, h * 0.5, w, 2);
  c.fillStyle = "rgba(20,14,8,.12)";
  c.fillRect(w * 0.33 + 2, 0, 3, h);
  c.fillRect(0, h * 0.5 + 2, w, 3);
  for (let i = 0; i < 26; i++)
    blob(
      c,
      some(i) * w,
      some(i + 40) * h,
      some(i + 80) * w * 0.05,
      some(i + 9) * h * 0.02,
      "rgba(30,20,10,.06)",
    );
  if (!torn) return;
  c.globalCompositeOperation = "destination-out";
  shape(c, "#000", [
    [w, 0],
    [w, h * 0.1],
    [w * 0.95, h * 0.075],
    [w * 0.92, h * 0.05],
    [w * 0.86, h * 0.03],
    [w * 0.84, 0],
  ]);
  c.globalCompositeOperation = "source-over";
};
const bars = (c: Ctx, x: number, y: number, w: number, n: number, color: string, tall = 5) => {
  c.fillStyle = color;
  for (let i = 0; i < n; i++) {
    let at = x;
    while (at < x + w * (0.6 + 0.4 * some(i * 3 + n))) {
      const long = 6 + some(at + i * 7) * 22;
      c.fillRect(at, y + i * tall * 1.9, Math.min(long, x + w - at), tall);
      at += long + 5;
    }
  }
};

const FRAMED: readonly Paint[] = [
  // Somebody on a stage, and everybody's hands.
  (c, w, h, color) => {
    fade(c, h, w, [mixed(color, "#0a0510", 0.72), color, mixed(color, "#ffe9b0", 0.55)]);
    for (let i = 0; i < 9; i++)
      shape(c, `rgba(255,240,200,${0.05 + 0.05 * (i % 2)})`, [
        [w * 0.5, h * 0.1],
        [w * (i / 8) * 1.4 - w * 0.2, h],
        [w * ((i + 0.55) / 8) * 1.4 - w * 0.2, h],
      ]);
    const ink = "#120810";
    blob(c, w * 0.5, h * 0.33, w * 0.075, h * 0.055, ink);
    for (let i = 0; i < 7; i++)
      shape(c, ink, [
        [w * 0.46 + i * w * 0.013, h * 0.31],
        [w * 0.4 + i * w * 0.033, h * 0.21 + some(i) * h * 0.03],
        [w * 0.485 + i * w * 0.011, h * 0.3],
      ]);
    shape(c, ink, [
      [w * 0.4, h * 0.4],
      [w * 0.6, h * 0.39],
      [w * 0.58, h * 0.58],
      [w * 0.68, h * 0.8],
      [w * 0.6, h * 0.8],
      [w * 0.5, h * 0.62],
      [w * 0.4, h * 0.8],
      [w * 0.31, h * 0.8],
      [w * 0.43, h * 0.57],
    ]);
    shape(c, ink, [
      [w * 0.58, h * 0.4],
      [w * 0.76, h * 0.24],
      [w * 0.79, h * 0.26],
      [w * 0.62, h * 0.45],
    ]);
    c.save();
    c.translate(w * 0.47, h * 0.53);
    c.rotate(-0.5);
    c.fillStyle = "#f3e2c0";
    c.fillRect(-w * 0.3, -h * 0.01, w * 0.34, h * 0.016);
    blob(c, w * 0.07, 0, w * 0.1, h * 0.045, "#f3e2c0");
    blob(c, w * 0.05, 0, w * 0.03, h * 0.015, ink);
    c.restore();
    for (let i = 0; i < 14; i++) {
      const x = (i / 13) * w,
        y = h * (0.84 + some(i) * 0.06);
      blob(c, x, y + h * 0.09, w * 0.07, h * 0.09, "#07040a");
      c.fillStyle = "#07040a";
      c.fillRect(x + w * 0.03, y - h * 0.05 * some(i + 5), w * 0.025, h * 0.2);
    }
    c.fillStyle = "#fff0c4";
    for (let i = 0; i < 5; i++)
      c.fillRect(w * (0.12 + i * 0.16), h * 0.045, w * (0.06 + 0.06 * some(i)), h * 0.05);
    worn(c, w, h);
  },
  // Something very big, looking over the city.
  (c, w, h, color) => {
    fade(c, h, w, ["#f2dfae", mixed(color, "#f2c36a", 0.4), mixed(color, "#1a0d14", 0.45)]);
    blob(c, w * 0.52, h * 0.34, w * 0.36, w * 0.36, mixed(color, "#ffd98a", 0.5));
    const ink = mixed(color, "#0b0a14", 0.86);
    shape(c, ink, [
      [w * 0.2, h],
      [w * 0.24, h * 0.6],
      [w * 0.33, h * 0.4],
      [w * 0.42, h * 0.27],
      [w * 0.36, h * 0.17],
      [w * 0.49, h * 0.22],
      [w * 0.62, h * 0.18],
      [w * 0.58, h * 0.27],
      [w * 0.7, h * 0.33],
      [w * 0.86, h * 0.31],
      [w * 0.82, h * 0.37],
      [w * 0.7, h * 0.41],
      [w * 0.77, h * 0.62],
      [w * 0.84, h],
    ]);
    blob(c, w * 0.52, h * 0.27, w * 0.028, h * 0.014, "#ff4a2a");
    blob(c, w * 0.61, h * 0.265, w * 0.022, h * 0.012, "#ff4a2a");
    for (let i = 0; i < 6; i++)
      shape(c, "#f6e9c6", [
        [w * (0.56 + i * 0.035), h * 0.325],
        [w * (0.575 + i * 0.035), h * 0.35],
        [w * (0.59 + i * 0.035), h * 0.325],
      ]);
    for (let i = 0; i < 13; i++) {
      const x = (i / 13) * w,
        t = h * (0.72 + some(i * 2) * 0.16);
      c.fillStyle = "#0a0812";
      c.fillRect(x, t, w / 12, h - t);
      c.fillStyle = "#ffcf6a";
      for (let k = 0; k < 9; k++)
        if (some(i * 9 + k) > 0.5)
          c.fillRect(x + 4 + (k % 3) * (w / 42), t + 7 + Math.floor(k / 3) * 13, 3, 5);
    }
    shape(c, "#ffe08a", [
      [0, h * 0.12],
      [w * 0.27, h * 0.33],
      [0, h * 0.17],
    ]);
    worn(c, w, h);
  },
  // A great many trains.
  (c, w, h, color) => {
    c.fillStyle = "#e9e3d2";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#b9cfd6";
    shape(c, "#b9cfd6", [
      [0, 0],
      [w * 0.24, 0],
      [w * 0.17, h * 0.4],
      [w * 0.27, h * 0.7],
      [w * 0.13, h],
      [0, h],
    ]);
    const lines = [color, "#2f8f86", "#3d5fa8", "#e0a32e", "#8a3d7c", "#23272f"];
    c.lineWidth = h * 0.024;
    c.lineCap = c.lineJoin = "round";
    lines.forEach((line, i) => {
      const y = h * (0.17 + i * 0.13);
      const pts: [number, number][] = [
        [w * 0.24, y],
        [w * (0.36 + 0.06 * (i % 3)), y],
        [w * (0.52 + 0.05 * (i % 2)), h * (0.78 - i * 0.12)],
        [w * (0.72 + 0.03 * i), h * (0.78 - i * 0.12)],
        [w * 0.95, h * (0.2 + ((i * 3) % 6) * 0.12)],
      ];
      c.beginPath();
      pts.forEach(([x, q], k) => (k ? c.lineTo(x, q) : c.moveTo(x, q)));
      c.strokeStyle = line;
      c.stroke();
      for (let k = 0; k < 4; k++) {
        const [a, b] = [pts[k]!, pts[k + 1]!];
        for (const t of [0.3, 0.72]) {
          const [x, q] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          blob(c, x, q, h * 0.019, h * 0.019, "#1a1c22");
          blob(c, x, q, h * 0.011, h * 0.011, "#fff");
        }
      }
    });
    c.strokeStyle = "#d3202a";
    c.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const [x, y, r] = [w * (0.34 + some(i) * 0.55), h * (0.2 + some(i + 7) * 0.6), h * 0.035];
      c.beginPath();
      c.moveTo(x - r, y - r);
      c.lineTo(x + r, y + r);
      c.moveTo(x + r, y - r);
      c.lineTo(x - r, y + r);
      c.stroke();
    }
    c.fillStyle = "#23272f";
    c.fillRect(w * 0.03, h * 0.05, w * 0.15, h * 0.07);
    bars(c, w * 0.03, h * 0.8, w * 0.12, 5, "#23272f", 4);
    worn(c, w, h, false);
  },
  // A very good employee. Somebody has been at it with a spray can.
  (c, w, h, color) => {
    fade(c, h, w, ["#f1efe6", mixed(color, "#ffffff", 0.55), color]);
    blob(c, w * 0.5, h * 0.3, w * 0.4, w * 0.4, mixed(color, "#ffffff", 0.75));
    shape(c, "#26304a", [
      [w * 0.12, h * 0.84],
      [w * 0.2, h * 0.58],
      [w * 0.42, h * 0.5],
      [w * 0.58, h * 0.5],
      [w * 0.8, h * 0.58],
      [w * 0.88, h * 0.84],
    ]);
    shape(c, "#f4f2ea", [
      [w * 0.42, h * 0.5],
      [w * 0.58, h * 0.5],
      [w * 0.5, h * 0.68],
    ]);
    shape(c, "#b3262e", [
      [w * 0.47, h * 0.53],
      [w * 0.53, h * 0.53],
      [w * 0.54, h * 0.67],
      [w * 0.5, h * 0.71],
      [w * 0.46, h * 0.67],
    ]);
    c.fillStyle = "#c98f6e";
    c.fillRect(w * 0.44, h * 0.42, w * 0.12, h * 0.1);
    blob(c, w * 0.5, h * 0.32, w * 0.145, h * 0.12, "#dca583");
    blob(c, w * 0.5, h * 0.235, w * 0.155, h * 0.05, "#2a1c16");
    c.fillStyle = "#fff";
    c.fillRect(w * 0.44, h * 0.375, w * 0.12, h * 0.02);
    // Eyes, crossed out, and horns.
    c.strokeStyle = "#ff2f6a";
    c.lineCap = "round";
    c.lineWidth = w * 0.028;
    for (const x of [0.44, 0.56]) {
      c.beginPath();
      c.moveTo(w * (x - 0.035), h * 0.29);
      c.lineTo(w * (x + 0.035), h * 0.33);
      c.moveTo(w * (x + 0.035), h * 0.29);
      c.lineTo(w * (x - 0.035), h * 0.33);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(w * 0.38, h * 0.2);
    c.quadraticCurveTo(w * 0.27, h * 0.17, w * 0.3, h * 0.08);
    c.moveTo(w * 0.62, h * 0.2);
    c.quadraticCurveTo(w * 0.73, h * 0.17, w * 0.7, h * 0.08);
    c.stroke();
    for (const x of [0.38, 0.57, 0.66])
      c.fillRect(w * x, h * 0.33, w * 0.012, h * (0.06 + some(x * 50) * 0.13));
    c.fillStyle = "#ff2f6a";
    for (const x of [0.375, 0.435, 0.555, 0.62])
      c.fillRect(w * x, h * 0.34, w * 0.011, h * (0.06 + some(x * 50) * 0.12));
    c.fillStyle = "#f4f2ea";
    c.fillRect(w * 0.12, h * 0.88, w * 0.76, h * 0.06);
    c.beginPath();
    c.moveTo(w * 0.08, h * 0.93);
    c.quadraticCurveTo(w * 0.5, h * 0.86, w * 0.93, h * 0.92);
    c.stroke();
    worn(c, w, h);
  },
  // A mountain and a sun, in four inks.
  (c, w, h) => {
    c.fillStyle = "#efe6d2";
    c.fillRect(0, 0, w, h);
    c.save();
    c.beginPath();
    c.rect(w * 0.09, h * 0.11, w * 0.82, h * 0.78);
    c.clip();
    fade(c, h, w, ["#23405a", "#5f8a94", "#f0c08a"]);
    blob(c, w * 0.67, h * 0.4, h * 0.17, h * 0.17, "#d5452e");
    shape(c, "#2f5468", [
      [0, h * 0.8],
      [w * 0.36, h * 0.22],
      [w * 0.43, h * 0.23],
      [w * 0.86, h * 0.8],
    ]);
    shape(c, "#efe6d2", [
      [w * 0.36, h * 0.22],
      [w * 0.43, h * 0.23],
      [w * 0.52, h * 0.36],
      [w * 0.45, h * 0.33],
      [w * 0.41, h * 0.4],
      [w * 0.36, h * 0.33],
      [w * 0.28, h * 0.38],
    ]);
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(0, h * (0.72 + i * 0.05));
      for (let x = 0; x <= 12; x++)
        c.quadraticCurveTo(
          w * ((x + 0.5) / 12),
          h * (0.68 + i * 0.05 + (x % 2) * 0.02),
          w * ((x + 1) / 12),
          h * (0.72 + i * 0.05),
        );
      c.lineTo(w, h);
      c.lineTo(0, h);
      c.fillStyle = ["#1c3448", "#27506a", "#3a7088", "#1c3448", "#122433"][i]!;
      c.fill();
    }
    c.restore();
    c.fillStyle = "#b3262e";
    c.fillRect(w * 0.84, h * 0.79, w * 0.04, h * 0.07);
  },
  // Three stripes and a star, not all of them still there.
  (c, w, h, color) => {
    const band = [color, "#e9e0c8", mixed(color, "#1a1c28", 0.6)];
    band.forEach((b, i) => {
      c.fillStyle = b;
      c.fillRect(0, (i * h) / 3, w, h / 3 + 1);
    });
    const star: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const r = (i % 2 ? 0.1 : 0.25) * h,
        a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      star.push([w * 0.36 + Math.cos(a) * r, h * 0.5 + Math.sin(a) * r]);
    }
    shape(c, mixed(color, "#ffcf5a", 0.75), star);
    for (let i = 0; i < 11; i++) {
      c.fillStyle = i % 2 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.13)";
      c.fillRect((i / 11) * w, 0, w / 11, h);
    }
    c.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 9; i++) {
      const y = (i / 9) * h;
      shape(c, "#000", [
        [w, y],
        [w - some(i + 3) * w * 0.17, y + h * 0.05],
        [w, y + h * 0.11],
      ]);
    }
    for (const [x, y, r] of [
      [0.7, 0.3, 0.035],
      [0.62, 0.74, 0.024],
      [0.15, 0.8, 0.03],
    ] as const)
      blob(c, w * x, h * y, h * r, h * r * 1.3, "#000");
    c.globalCompositeOperation = "source-over";
  },
  // Sprayed on a wall that is not a wall any more: a rat, crowned, and pleased about it.
  (c, w, h, color) => {
    const mist = (x: number, y: number, r: number, ink: string, thick: number) => {
      for (let i = 0; i < 260 * thick; i++) {
        const a = some(i + x) * Math.PI * 2;
        const far = some(i * 3 + y) ** 0.7 * r;
        c.fillStyle = ink;
        c.globalAlpha = 0.5 * (1 - far / r) + 0.1;
        c.fillRect(x + Math.cos(a) * far, y + Math.sin(a) * far, 2.4, 2.4);
      }
      c.globalAlpha = 0.75;
      blob(c, x, y, r * 0.62, r * 0.62, ink);
      c.globalAlpha = 1;
    };
    mist(w * 0.52, h * 0.46, w * 0.42, color, 5);
    mist(w * 0.2, h * 0.78, w * 0.2, mixed(color, "#ffe04a", 0.7), 2);
    for (let i = 0; i < 9; i++) {
      const x = w * (0.24 + i * 0.066);
      c.fillStyle = color;
      c.fillRect(x, h * 0.6, 3 + some(i) * 3, h * (0.12 + some(i + 4) * 0.26));
    }
    const ink = "#101015";
    blob(c, w * 0.5, h * 0.6, w * 0.17, h * 0.2, ink);
    blob(c, w * 0.52, h * 0.37, w * 0.12, h * 0.1, ink);
    shape(c, ink, [
      [w * 0.58, h * 0.3],
      [w * 0.78, h * 0.4],
      [w * 0.76, h * 0.43],
      [w * 0.56, h * 0.45],
    ]);
    for (const x of [0.43, 0.56]) {
      blob(c, w * x, h * 0.28, w * 0.055, h * 0.05, ink);
      blob(c, w * x, h * 0.283, w * 0.03, h * 0.028, color);
    }
    blob(c, w * 0.585, h * 0.355, w * 0.016, w * 0.016, "#f4f0e2");
    c.strokeStyle = ink;
    c.lineWidth = w * 0.022;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(w * 0.36, h * 0.72);
    c.bezierCurveTo(w * 0.1, h * 0.86, w * 0.08, h * 0.5, w * 0.22, h * 0.52);
    c.moveTo(w * 0.6, h * 0.53);
    c.lineTo(w * 0.74, h * 0.56);
    c.moveTo(w * 0.44, h * 0.78);
    c.lineTo(w * 0.36, h * 0.82);
    c.moveTo(w * 0.57, h * 0.78);
    c.lineTo(w * 0.66, h * 0.82);
    c.stroke();
    shape(c, "#ffd83a", [
      [w * 0.4, h * 0.24],
      [w * 0.37, h * 0.1],
      [w * 0.45, h * 0.17],
      [w * 0.5, h * 0.07],
      [w * 0.55, h * 0.17],
      [w * 0.63, h * 0.1],
      [w * 0.6, h * 0.24],
    ]);
    c.strokeStyle = "#f4f0e2";
    c.lineWidth = w * 0.016;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      c.moveTo(w * (0.62 + i * 0.045), h * 0.92);
      c.quadraticCurveTo(w * (0.6 + i * 0.05), h * 0.82, w * (0.66 + i * 0.045), h * 0.88);
    }
    c.stroke();
  },
  // Enormous, and nobody agrees what of: a city, or somebody lying down.
  (c, w, h, color) => {
    c.fillStyle = "#ece6d6";
    c.fillRect(0, 0, w, h);
    const other = mixed(color, "#1c2a5a", 0.62);
    c.lineCap = "round";
    c.lineJoin = "round";
    const stroke = (ink: string, wide: number, points: readonly (readonly [number, number])[]) => {
      // Bristles, side by side.
      for (let b = 0; b < 16; b++) {
        const off = (b / 15 - 0.5) * wide;
        c.strokeStyle = mixed(ink, some(b) > 0.5 ? "#ffffff" : "#000000", some(b + 3) * 0.16);
        c.globalAlpha = 0.72 + some(b + 8) * 0.28;
        c.lineWidth = wide / 11;
        c.beginPath();
        points.forEach(([x, y], i) =>
          i
            ? c.quadraticCurveTo(
                ((points[i - 1]![0] + x) / 2) * w + off * 0.3,
                points[i - 1]![1] * h + off,
                x * w + off * 0.4,
                y * h + off,
              )
            : c.moveTo(x * w, y * h + off),
        );
        c.stroke();
      }
      c.globalAlpha = 1;
    };
    c.fillStyle = mixed(color, "#ece6d6", 0.35);
    c.fillRect(0, h * 0.62, w, h * 0.38);
    stroke(other, h * 0.24, [
      [-0.02, 0.3],
      [0.28, 0.2],
      [0.5, 0.42],
      [1.02, 0.24],
    ]);
    stroke(color, h * 0.3, [
      [0.06, 0.78],
      [0.34, 0.5],
      [0.62, 0.72],
      [0.98, 0.56],
    ]);
    stroke("#14131a", h * 0.055, [
      [0.1, 0.7],
      [0.2, 0.34],
      [0.32, 0.6],
      [0.44, 0.3],
      [0.62, 0.62],
      [0.9, 0.44],
    ]);
    stroke("#f4efe2", h * 0.05, [
      [0.5, 0.86],
      [0.7, 0.78],
      [0.94, 0.88],
    ]);
    blob(c, w * 0.8, h * 0.24, h * 0.13, h * 0.13, "#e8452f");
    for (let i = 0; i < 70; i++) {
      const r = some(i + 5) ** 3 * h * 0.02 + 1;
      blob(c, some(i) * w, some(i + 31) * h, r, r, [color, other, "#14131a", "#e8452f"][i % 4]!);
    }
    c.fillStyle = other;
    for (let i = 0; i < 12; i++)
      c.fillRect(
        w * (0.04 + some(i + 60) * 0.92),
        h * 0.32,
        2 + some(i) * 2,
        h * (0.1 + some(i + 7) * 0.32),
      );
  },
];

const PERSIAN: Paint = (c, w, h, color) => {
  const deep = shaded(color, 0.55),
    pale = "#d9c295",
    other = mixed(color, "#1d2b45", 0.7);
  c.fillStyle = "#cdb88c";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#8a754e";
  for (let y = 0; y < h; y += 4) {
    c.fillRect(0, y, w * 0.022, 2);
    c.fillRect(w * 0.978, y, w * 0.022, 2);
  }
  const x0 = w * 0.022;
  const frames: [number, string][] = [
    [0, deep],
    [0.03, pale],
    [0.042, other],
    [0.115, pale],
    [0.128, color],
  ];
  for (const [inset, ink] of frames) {
    c.fillStyle = ink;
    c.fillRect(x0 + inset * h, inset * h, w - 2 * x0 - 2 * inset * h, h - 2 * inset * h);
  }
  // Flowers all round the border.
  const flower = (x: number, y: number, r: number, a: string, b: string) => {
    for (let i = 0; i < 4; i++) {
      const t = (i * Math.PI) / 2 + Math.PI / 4;
      blob(c, x + Math.cos(t) * r * 0.55, y + Math.sin(t) * r * 0.55, r * 0.42, r * 0.42, a);
    }
    blob(c, x, y, r * 0.3, r * 0.3, b);
  };
  const b = h * 0.079;
  const across = Math.round((w - 2 * x0) / (h * 0.1));
  for (let i = 0; i < across; i++) {
    const x = x0 + b + ((w - 2 * x0 - 2 * b) * i) / (across - 1);
    for (const y of [b, h - b])
      flower(x, y, h * 0.03, i % 2 ? pale : mixed(color, "#ffb27a", 0.4), i % 2 ? color : pale);
  }
  for (let i = 1; i < 9; i++)
    for (const x of [x0 + b, w - x0 - b])
      flower(
        x,
        b + ((h - 2 * b) * i) / 9,
        h * 0.03,
        i % 2 ? pale : mixed(color, "#ffb27a", 0.4),
        i % 2 ? color : pale,
      );
  for (let i = 0; i < 90; i++) {
    const [x, y] = [w * (0.13 + 0.74 * some(i)), h * (0.18 + 0.64 * some(i + 50))];
    flower(x, y, h * 0.016, i % 3 ? mixed(color, pale, 0.45) : other, pale);
  }
  const diamond = (kx: number, ky: number, ink: string) =>
    shape(
      c,
      ink,
      Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        const r = 1 + 0.09 * Math.cos(a * 12);
        const k = 1 / (Math.abs(Math.cos(a)) ** 1.35 + Math.abs(Math.sin(a)) ** 1.35) ** (1 / 1.35);
        return [
          w / 2 + Math.cos(a) * k * r * w * kx,
          h / 2 + Math.sin(a) * k * r * h * ky,
        ] as const;
      }),
    );
  diamond(0.27, 0.34, pale);
  diamond(0.255, 0.32, other);
  diamond(0.17, 0.21, pale);
  diamond(0.155, 0.19, color);
  diamond(0.07, 0.085, pale);
  flower(w / 2, h / 2, h * 0.045, other, "#fff2cf");
  for (const sx of [-1, 1]) flower(w / 2 + sx * w * 0.3, h / 2, h * 0.05, pale, color);
  c.fillStyle = "rgba(20,10,5,.12)";
  c.fillRect(w * 0.55, h * 0.1, w * 0.24, h * 0.8);
};
const PLAIN: Paint = (c, w, h, color) => {
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
  c.fillStyle = mixed(color, "#fff2dc", 0.3);
  for (const x of [0.06, 0.1, 0.9 - 0.012, 0.94 - 0.012]) c.fillRect(w * x, 0, w * 0.012, h);
  c.fillStyle = shaded(color, 0.72);
  c.fillRect(w * 0.075, 0, w * 0.022, h);
  c.fillRect(w * 0.905, 0, w * 0.022, h);
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = some(i) > 0.5 ? "rgba(255,245,225,.07)" : "rgba(0,0,0,.1)";
    c.fillRect(some(i + 1) * w, some(i + 7) * h, 5, 2);
  }
};
const ROUND: Paint = (c, w, h, color) => {
  c.clearRect(0, 0, w, h);
  const rings = [color, "#e6d9be", shaded(color, 0.7), "#e6d9be", color, shaded(color, 0.55)];
  rings.forEach((ink, i) => {
    const r = (w / 2 - 2) * (1 - i / rings.length);
    blob(c, w / 2, h / 2, r, r, ink);
  });
  c.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 2200; i++) {
    c.fillStyle = some(i) > 0.5 ? "rgba(255,245,225,.07)" : "rgba(0,0,0,.1)";
    c.fillRect(some(i + 1) * w, some(i + 7) * h, 3, 3);
  }
  c.globalCompositeOperation = "source-over";
};
/** What is out of the window. `rise` is how far up the glass the buildings come, from the furthest
 * row to the nearest, and `wide` how much of it each takes. */
type City = {
  many: number;
  wide: readonly [number, number];
  rise: readonly [number, number, number];
  /** How much they differ. */
  uneven: number;
  /** How many of their windows are lit, and how many of them have a sign. */
  lit: number;
  neon: number;
  night: readonly [string, string, string];
  over?: (c: Ctx, w: number, h: number, day: boolean) => void;
};
const HOURS = ["night", "day"] as const;
const DUSK = ["#0a0f26", "#2a1a48", "#7a2a5a"] as const;
const VIEWS: Record<CityView, City> = {
  neon: {
    many: 16,
    wide: [0.035, 0.045],
    rise: [0.9, 0.7, 0.5],
    uneven: 0.32,
    lit: 0.44,
    neon: 0.4,
    night: DUSK,
  },
  // From up among them, with the street somewhere far below.
  towers: {
    many: 11,
    wide: [0.05, 0.05],
    rise: [1.02, 0.94, 0.62],
    uneven: 0.5,
    lit: 0.62,
    neon: 0.2,
    night: ["#070c1e", "#1b2350", "#3d3a78"],
  },
  // Low roofs, tanks and chimneys, and the good part of town a long way off.
  sprawl: {
    many: 13,
    wide: [0.06, 0.06],
    rise: [0.62, 0.42, 0.3],
    uneven: 0.2,
    lit: 0.3,
    neon: 0.12,
    night: ["#0b0f1e", "#2b2233", "#84503a"],
    over: (c, w, h, day) => {
      c.fillStyle = day ? "#6f665f" : "#0a0a14";
      for (const [x, wide, top] of [
        [0.13, 0.022, 0.3],
        [0.18, 0.018, 0.4],
        [0.78, 0.026, 0.34],
      ] as const) {
        c.fillRect(w * x, h * top, w * wide, h);
        blob(c, w * (x + 0.03), h * (top - 0.05), w * 0.05, h * 0.03, "rgba(190,170,160,.28)");
        blob(c, w * (x + 0.09), h * (top - 0.1), w * 0.08, h * 0.045, "rgba(190,170,160,.16)");
        c.fillStyle = "#ff4a3a";
        c.fillRect(w * (x + 0.007), h * top, 4, 4);
        c.fillStyle = day ? "#6f665f" : "#0a0a14";
      }
      for (const x of [0.42, 0.6]) {
        c.fillRect(w * x, h * 0.62, w * 0.07, h * 0.12);
        for (const leg of [0.006, 0.058]) c.fillRect(w * (x + leg), h * 0.72, 4, h * 0.2);
      }
    },
  },
  // What is left standing, and somebody's fire.
  stacks: {
    many: 12,
    wide: [0.06, 0.07],
    rise: [0.66, 0.5, 0.34],
    uneven: 0.36,
    lit: 0.07,
    neon: 0.05,
    night: ["#0a0c16", "#241c26", "#5e2f24"],
    over: (c, w, h, day) => {
      const wall = day ? "#5b544f" : "#0b0a10";
      for (const [x, wide, top] of [
        [0.08, 0.2, 0.62],
        [0.5, 0.26, 0.7],
        [0.82, 0.2, 0.6],
      ] as const) {
        c.fillStyle = wall;
        c.beginPath();
        c.moveTo(w * x, h);
        for (let i = 0; i <= 8; i++)
          c.lineTo(w * (x + (wide * i) / 8), h * (top + some(i + x * 90) * 0.13));
        c.lineTo(w * (x + wide), h);
        c.fill();
      }
      for (const [x, y] of [
        [0.4, 0.86],
        [0.76, 0.9],
      ] as const) {
        c.save();
        c.globalCompositeOperation = "lighter";
        const glow = c.createRadialGradient(w * x, h * y, 2, w * x, h * y, w * 0.13);
        glow.addColorStop(0, day ? "rgba(255,170,80,.6)" : "rgba(255,140,50,.95)");
        glow.addColorStop(1, "rgba(255,90,20,0)");
        c.fillStyle = glow;
        c.fillRect(0, 0, w, h);
        c.restore();
        c.fillStyle = "#ffd98a";
        c.fillRect(w * x - 4, h * y - 8, 8, 12);
      }
    },
  },
  // The bay, with whatever is on the other side of it lying along the water.
  water: {
    many: 20,
    wide: [0.02, 0.035],
    rise: [0.8, 0.68, 0.56],
    uneven: 0.12,
    lit: 0.5,
    neon: 0.35,
    night: ["#081024", "#1d2450", "#6a3a6a"],
    over: (c, w, h, day) => {
      const from = 0.56;
      const at = Math.round(h * from);
      // The city again, upside down and shaken.
      c.save();
      for (let y = at; y < h; y += 3) {
        const k = (y - at) / (h - at);
        const back = Math.max(0, Math.round(at - (y - at) * 0.9 - 3));
        const spot = c.getTransform();
        c.drawImage(
          c.canvas,
          spot.e,
          spot.f + back,
          w,
          3,
          (some(y) - 0.5) * 14 * (0.3 + k),
          y,
          w,
          3,
        );
        c.fillStyle = day
          ? `rgba(120,150,165,${0.45 + k * 0.3})`
          : `rgba(6,12,30,${0.35 + k * 0.4})`;
        c.fillRect(0, y, w, 3);
      }
      c.restore();
      c.fillStyle = day ? "#5a6a72" : "#080c1c";
      for (const x of [0.16, 0.3]) {
        c.fillRect(w * x, h * 0.4, 6, h * 0.24);
        c.fillRect(w * (x - 0.07), h * 0.4, w * 0.13, 5);
        c.fillStyle = "#ff4a3a";
        c.fillRect(w * x, h * 0.38, 5, 5);
        c.fillStyle = day ? "#5a6a72" : "#080c1c";
      }
      c.fillRect(w * 0.62, h * 0.69, w * 0.2, h * 0.035);
      c.fillRect(w * 0.76, h * 0.64, w * 0.04, h * 0.06);
      c.fillStyle = "#ffd98a";
      for (let i = 0; i < 7; i++) c.fillRect(w * (0.635 + i * 0.024), h * 0.7, 3, 3);
    },
  },
};
const city =
  ({ many, wide, rise, uneven, lit, neon, night, over }: City, day: boolean): Paint =>
  (c, w, h) => {
    fade(c, h, w, day ? ["#a9c4d8", "#d8d9cf", "#e8c9a0"] : night);
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < many; i++) {
        const n = row * 31 + i;
        const x = ((i + some(n) * 0.6) / (many - 1)) * w - w * 0.04,
          long = w * (wide[0] + some(n + 3) * wide[1]),
          top = h * (1 - rise[row]! + some(n + 9) * uneven);
        c.fillStyle = day
          ? (["#9db0bd", "#7f929f", "#5f707c"] as const)[row]!
          : (["#2a2550", "#1a1a3c", "#0c0e22"] as const)[row]!;
        c.fillRect(x, top, long, h - top);
        const across = Math.max(3, Math.round(long / 8));
        for (let k = 0; k < across * 22; k++)
          if (some(n * 7 + k) < (day ? 0.5 : lit)) {
            c.fillStyle = day
              ? "rgba(60,80,95,.28)"
              : some(k + n) > 0.8
                ? "#5fe6ff"
                : some(k * 3 + n) > 0.85
                  ? "#ff5f9a"
                  : "#ffcf86";
            const [a, b] = [(k % across) * (long / (across + 0.4)), Math.floor(k / across) * 11];
            c.fillRect(x + 3 + a, top + 6 + b, 3, 4);
          }
        if (!day && some(n + 21) < neon) {
          const ink = ["#ff2f6a", "#35e0ff", "#ffb02e", "#b05cff"][n % 4]!;
          c.save();
          c.shadowColor = ink;
          c.shadowBlur = 18;
          c.fillStyle = ink;
          c.fillRect(x + long * 0.2, top + h * 0.05, long * 0.6, h * (0.06 + some(n) * 0.14));
          c.fillStyle = "#fff";
          c.fillRect(x + long * 0.35, top + h * 0.065, long * 0.3, h * 0.03);
          c.restore();
        }
      }
    over?.(c, w, h, day);
  };
/** A citrus drink poster on each side of the vending cabinet. */
const FIZZ: Paint = (c, w, h, color) => {
  fade(c, h, w, ["#1c142a", mixed(color, "#b83149", 0.5), "#161423"]);
  c.save();
  c.scale(w / 100, h / 200);
  for (let i = 0; i < 4; i++)
    blob(c, 53, 86, 48 - 6 * i, 48 - 6 * i, i % 2 ? "#ffba46" : "#d53446");
  for (let i = 0; i < 7; i++) c.clearRect(4, 86 + i * 7, 96, 1 + i * 0.49);
  c.translate(50, 94);
  c.rotate(0.31);
  c.fillStyle = "#15142b";
  c.fillRect(-21, -43, 42, 86);
  for (const y of [-47, 42]) {
    c.fillStyle = "#e6eeff";
    c.fillRect(-22, y, 44, 5);
  }
  shape(c, "#71fff6", [
    [1, -36],
    [-18, 6],
    [-3, 4],
    [-13, 36],
    [18, -8],
    [3, -5],
    [14, -36],
  ]);
  c.restore();
  for (let i = 0; i < 17; i++)
    blob(c, some(3 * i) * w, some(41 + i) * h, 1 + (i % 3), 1 + (i % 3), "#ffe89d");
  c.fillStyle = "#69f8ef";
  c.fillRect(0, h * 0.893, w * 0.74, h * 0.02);
  c.fillRect(0, h * 0.936, w * 0.42, h * 0.012);
};
const LIST: Record<string, Paint> = {
  fizz: FIZZ,
  persian: PERSIAN,
  plain: PLAIN,
  round: ROUND,
  ...Object.fromEntries(
    HOURS.flatMap((hour) =>
      Object.entries(VIEWS).map(([id, v]) => [`${id}-${hour}`, city(v, hour === "day")]),
    ),
  ),
  ...Object.fromEntries(FRAMED.map((p, i) => [`framed-${i}`, p])),
};

/** One sheet with all of them on it, each put down the first time it is asked for. */
export class Pictures {
  readonly canvas = document.createElement("canvas");
  private readonly ctx: Ctx;
  private readonly spots = new Map<string, Rect>();
  private x = 2;
  private y = 2;
  private row = 0;
  /** Goes up whenever there is something new on it. */
  version = 0;
  constructor() {
    this.canvas.width = this.canvas.height = SIZE;
    this.ctx = this.canvas.getContext("2d")!;
  }
  /** Where `name` is on the sheet, painted `w` by `h` pixels. */
  of(
    name: string,
    color: Hex,
    w: number,
    h: number,
    words = "",
    kind = 0,
    print?: CanvasImageSource,
  ): Rect {
    const key = `${name}${color}/${kind}/${words}`;
    const known = this.spots.get(key);
    if (known) return known;
    if (this.x + w + 2 > SIZE) [this.x, this.y, this.row] = [2, this.y + this.row + 4, 0];
    // More than anybody will hang up; the oldest makes room.
    if (this.y + h + 2 > SIZE) [this.x, this.y, this.row] = [2, 2, 0];
    const at = { x: this.x, y: this.y };
    this.ctx.save();
    this.ctx.translate(at.x, at.y);
    this.ctx.beginPath();
    this.ctx.rect(0, 0, w, h);
    this.ctx.clip();
    this.ctx.clearRect(0, 0, w, h);
    if (print) this.ctx.drawImage(print, 0, 0, w, h);
    else if (PAPERS[name]) PAPERS[name](this.ctx, w, h, color, words, kind);
    else LIST[name]!(this.ctx, w, h, color);
    this.ctx.restore();
    this.x += w + 4;
    this.row = Math.max(this.row, h);
    const rect = {
      u: (at.x + 1) / SIZE,
      v: (at.y + 1) / SIZE,
      w: (w - 2) / SIZE,
      h: (h - 2) / SIZE,
    };
    this.spots.set(key, rect);
    this.version++;
    return rect;
  }
}
