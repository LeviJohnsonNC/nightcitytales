/** Everything that hangs up with writing on it: what was earned, with the names and the
 * headline that go with it. `words` is what the campaign's record says and `kind` which of its
 * shapes it is, and each is painted once, like the rest of the pictures. */
import type { Hex } from "@/engine/homeRoom";
import { mixed, shaded } from "./build";

type Ctx = CanvasRenderingContext2D;
export type Paper = (c: Ctx, w: number, h: number, color: Hex, words: string, kind: number) => void;

const BOLD = '"Archivo", "Arial Narrow", Arial, sans-serif';
const TYPED = '"IBM Plex Mono", "Courier New", monospace';
const INK = "#1a1613";
const some = (n: number) => {
  const v = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return v - Math.floor(v);
};
const fill = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
const dot = (c: Ctx, x: number, y: number, r: number, color: string, tall = r) => {
  c.beginPath();
  c.ellipse(x, y, r, tall, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
};
/** As big as it will go in this box, on as many lines as it takes. */
function set(
  c: Ctx,
  text: string,
  [x, y, w, h]: readonly [number, number, number, number],
  { color = INK, face = BOLD, most = h, weight = 800, left = false } = {},
) {
  const words = text.trim().split(/\s+/);
  let lines: string[] = [];
  let size = most;
  for (; size > 6; size *= 0.94) {
    c.font = `${weight} ${size}px ${face}`;
    lines = [];
    for (const word of words) {
      const last = lines.at(-1);
      if (last !== undefined && c.measureText(`${last} ${word}`).width <= w)
        lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    if (lines.length * size * 1.04 <= h && lines.every((l) => c.measureText(l).width <= w)) break;
  }
  c.fillStyle = color;
  c.textBaseline = "middle";
  c.textAlign = left ? "left" : "center";
  const top = y + (h - lines.length * size * 1.04) / 2;
  lines.forEach((l, i) => c.fillText(l, left ? x : x + w / 2, top + (i + 0.54) * size * 1.04, w));
}
/** Lines of print too small to read. */
const print = (c: Ctx, x: number, y: number, w: number, h: number, by = 5, color = INK) => {
  c.globalAlpha = 0.5;
  for (let i = 0; i * by < h; i++)
    fill(c, color, x, y + i * by, w * (some(i * 3 + x) > 0.8 ? 0.6 : 0.97), by * 0.42);
  c.globalAlpha = 1;
};
const aged = (c: Ctx, w: number, h: number) => {
  for (let i = 0; i < 18; i++)
    dot(c, some(i) * w, some(i + 30) * h, w * (0.03 + some(i + 60) * 0.1), "rgba(90,60,20,.05)");
};
/** Head and shoulders, with nobody's face on them. */
const somebody = (c: Ctx, x: number, y: number, r: number, color: string, seed = 0) => {
  dot(c, x, y + r * 2.15, r * 1.75, color, r * 1.15);
  fill(c, color, x - r * 0.36, y + r * 0.6, r * 0.72, r);
  dot(c, x, y, r * 0.82, color, r);
  const way = Math.floor(some(seed + 5) * 4);
  if (way === 0)
    for (let i = -3; i < 4; i++) dot(c, x + i * r * 0.2, y - r * 0.95, r * 0.24, color, r * 0.6);
  if (way === 1) dot(c, x + r * 0.5, y + r * 0.35, r * 0.6, color, r * 1.05);
  if (way === 2) fill(c, color, x - r * 0.95, y - r * 0.72, r * 1.9, r * 0.24);
};

export const PAPERS: Record<string, Paper> = {
  t_page(c, w, h, _color, words) {
    fill(c, "#d9d2bf", 0, 0, w, h);
    set(c, "SCREAMSHEET", [w * 0.06, h * 0.025, w * 0.88, h * 0.1], { color: "#8c1c1c" });
    fill(c, INK, w * 0.06, h * 0.135, w * 0.88, 2);
    set(c, words || "NIGHT CITY", [w * 0.06, h * 0.15, w * 0.88, h * 0.27]);
    // Whoever it was, going round a corner, with the lights behind them.
    const [x, y, a, b] = [w * 0.06, h * 0.45, w * 0.56, h * 0.36];
    fill(c, "#2b2a2c", x, y, a, b);
    for (let i = 0; i < 34; i++)
      fill(
        c,
        some(i) > 0.7 ? "#9a948a" : "#55524f",
        x + some(i + 7) * a * 0.95,
        y + some(i + 90) * b * 0.55,
        4,
        6,
      );
    c.save();
    c.beginPath();
    c.rect(x, y, a, b);
    c.clip();
    somebody(c, x + a * 0.45, y + b * 0.42, b * 0.17, "#0c0b0c", 1);
    fill(c, "rgba(240,235,220,.5)", x + a * 0.72, y, a * 0.03, b);
    c.restore();
    print(c, w * 0.66, h * 0.455, w * 0.28, h * 0.35);
    print(c, w * 0.06, h * 0.84, w * 0.42, h * 0.12);
    print(c, w * 0.52, h * 0.84, w * 0.42, h * 0.12);
    aged(c, w, h);
  },
  t_sign(c, w, h, color, words) {
    fill(c, shaded(color, 0.55), 0, 0, w, h);
    fill(c, color, w * 0.012, h * 0.03, w * 0.976, h * 0.94);
    c.strokeStyle = "#e9dcb8";
    c.lineWidth = h * 0.025;
    c.strokeRect(w * 0.035, h * 0.09, w * 0.93, h * 0.82);
    set(c, words || "OPEN", [w * 0.08, h * 0.15, w * 0.84, h * 0.7], { color: "#f3e7c6" });
    // Rust from the screws down.
    for (const [x, y] of [
      [0.02, 0.06],
      [0.98, 0.06],
      [0.02, 0.94],
      [0.98, 0.94],
    ] as const)
      for (let i = 0; i < 6; i++)
        dot(
          c,
          w * x + (some(i + x) - 0.5) * 16,
          h * y + some(i) * 14,
          3 + some(i + 9) * 7,
          "rgba(110,52,20,.4)",
        );
    for (let i = 0; i < 12; i++)
      fill(c, "rgba(20,14,8,.12)", some(i) * w, some(i + 4) * h, 2 + some(i + 8) * 26, 1.5);
  },
  t_chit(c, w, h, _color, words) {
    fill(c, "#cfd8c2", 0, 0, w, h);
    c.strokeStyle = "#4d6a48";
    c.lineWidth = 3;
    c.strokeRect(6, 6, w - 12, h - 12);
    print(c, w * 0.08, h * 0.16, w * 0.4, h * 0.12, 6, "#34482f");
    set(c, `${words || "0"} eb`, [w * 0.08, h * 0.32, w * 0.84, h * 0.36], {
      face: TYPED,
      color: "#23331f",
    });
    print(c, w * 0.08, h * 0.76, w * 0.5, h * 0.08, 6, "#34482f");
    c.strokeStyle = "rgba(160,30,30,.75)";
    c.lineWidth = 4;
    c.save();
    c.translate(w * 0.8, h * 0.76);
    c.rotate(-0.25);
    c.strokeRect(-w * 0.13, -h * 0.09, w * 0.26, h * 0.18);
    set(c, "PAID", [-w * 0.12, -h * 0.08, w * 0.24, h * 0.16], { color: "rgba(160,30,30,.8)" });
    c.restore();
  },
  t_wanted(c, w, h, color, words) {
    fill(c, color, 0, 0, w, h);
    set(c, "WANTED", [w * 0.07, h * 0.03, w * 0.86, h * 0.15], { color: "#4a1410" });
    const [x, y, a, b] = [w * 0.14, h * 0.2, w * 0.72, h * 0.48];
    fill(c, mixed(color, "#8a7f66", 0.55), x, y, a, b);
    c.save();
    c.beginPath();
    c.rect(x, y, a, b);
    c.clip();
    somebody(c, w * 0.5, h * 0.4, w * 0.15, "#2c2620", words.length + 3);
    // It has been drawn by somebody who was not there.
    c.strokeStyle = color;
    c.lineWidth = 3;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.arc(w * 0.5 + s * w * 0.05, h * 0.385, w * 0.022, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(w * 0.45, h * 0.455);
    c.lineTo(w * 0.56, h * 0.44);
    c.stroke();
    c.restore();
    set(c, words || "UNKNOWN", [w * 0.07, h * 0.7, w * 0.86, h * 0.13], { color: "#2c1a10" });
    set(c, "NCPD", [w * 0.3, h * 0.84, w * 0.4, h * 0.05], { face: TYPED, color: "#4a1410" });
    print(c, w * 0.16, h * 0.91, w * 0.68, h * 0.06);
    aged(c, w, h);
  },
  t_number(c, w, h, color, words) {
    fill(c, shaded(color, 0.45), 0, 0, w, h);
    fill(c, "#1d2a3a", w * 0.02, h * 0.035, w * 0.96, h * 0.93);
    c.strokeStyle = color;
    c.lineWidth = h * 0.03;
    c.strokeRect(w * 0.06, h * 0.1, w * 0.88, h * 0.8);
    set(c, words || "0", [w * 0.12, h * 0.16, w * 0.76, h * 0.7], { color: "#f2ead6" });
  },
  w_name(c, w, h, color, words) {
    fill(c, "#17131c", 0, 0, w, h);
    fill(c, color, w * 0.05, h * 0.035, w * 0.9, h * 0.93);
    c.strokeStyle = "#e0b45a";
    c.lineWidth = 3;
    c.strokeRect(w * 0.08, h * 0.055, w * 0.84, h * 0.89);
    set(c, "DRINKS", [w * 0.16, h * 0.08, w * 0.68, h * 0.12], { color: "#e0b45a" });
    for (let i = 0; i < 5; i++) {
      const y = h * (0.26 + i * 0.135);
      const theirs = i === 2;
      if (theirs) {
        fill(c, "#ff3d6e", w * 0.11, y - h * 0.025, w * 0.78, h * 0.12);
        set(c, words || "YOU", [w * 0.14, y - h * 0.02, w * 0.72, h * 0.11], { color: "#fff4ea" });
        continue;
      }
      fill(c, "#d9cfe0", w * 0.14, y, w * (0.3 + some(i + 2) * 0.2), h * 0.022);
      fill(c, "#8f8798", w * 0.14, y + h * 0.04, w * (0.46 + some(i + 9) * 0.16), h * 0.012);
      fill(c, "#e0b45a", w * 0.78, y, w * 0.08, h * 0.022);
    }
  },
  w_inside(c, w, h, color, words) {
    fill(c, color, 0, 0, w, h);
    fill(c, "rgba(255,255,255,.2)", 0, 0, w, h * 0.35);
    c.strokeStyle = "#5a4312";
    c.lineWidth = 3;
    c.strokeRect(w * 0.02, h * 0.1, w * 0.96, h * 0.8);
    set(c, words || "YOU", [w * 0.06, h * 0.16, w * 0.88, h * 0.68], { color: "#241a06" });
  },
  w_truth(c, w, h) {
    fill(c, "#e9e2cf", 0, 0, w, h);
    c.strokeStyle = "#8c2a22";
    c.lineWidth = 4;
    c.strokeRect(w * 0.05, h * 0.1, w * 0.9, h * 0.8);
    set(c, "DO NOT COPY", [w * 0.1, h * 0.16, w * 0.8, h * 0.4], { color: "#8c2a22" });
    print(c, w * 0.12, h * 0.64, w * 0.76, h * 0.2, 7);
  },
  t_deed(c, w, h) {
    fill(c, "#ece2c8", 0, 0, w, h);
    c.strokeStyle = "#7d6a3a";
    c.lineWidth = 4;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.lineWidth = 1.5;
    c.strokeRect(18, 18, w - 36, h - 36);
    set(c, "DEED", [w * 0.2, h * 0.1, w * 0.6, h * 0.17], {
      face: "Georgia, serif",
      color: "#3a2c14",
    });
    print(c, w * 0.14, h * 0.34, w * 0.72, h * 0.26, 9, "#3a2c14");
    set(c, "PAID IN FULL", [w * 0.14, h * 0.62, w * 0.72, h * 0.1], {
      face: "Georgia, serif",
      color: "#3a2c14",
    });
    c.strokeStyle = "#1d3a6a";
    c.lineWidth = 3;
    c.beginPath();
    for (let i = 0; i < 24; i++)
      c.lineTo(w * (0.14 + i * 0.014), h * (0.84 + Math.sin(i * 1.7) * 0.03 * (1 - i / 30)));
    c.stroke();
    for (let i = 0; i < 16; i++)
      dot(
        c,
        w * 0.78 + Math.cos(i / 2.55) * h * 0.075,
        h * 0.82 + Math.sin(i / 2.55) * h * 0.075,
        h * 0.022,
        "#a3201d",
      );
    dot(c, w * 0.78, h * 0.82, h * 0.08, "#b42a25");
    dot(c, w * 0.78, h * 0.82, h * 0.05, "#8c1a17");
  },
  t_cup(c, w, h, color, words) {
    fill(c, color, 0, 0, w, h);
    fill(c, "rgba(255,255,255,.18)", 0, 0, w, h * 0.3);
    set(c, words || "FIRST", [w * 0.05, h * 0.1, w * 0.9, h * 0.8], { color: "#2a1e08" });
  },
  t_photo(c, w, h) {
    fill(c, "#efeadd", 0, 0, w, h);
    const [x, y, a, b] = [w * 0.07, h * 0.06, w * 0.86, h * 0.7];
    const g = c.createLinearGradient(0, y, 0, y + b);
    g.addColorStop(0, "#3a1f4f");
    g.addColorStop(0.6, "#b0486e");
    g.addColorStop(1, "#f0a35e");
    c.fillStyle = g;
    c.fillRect(x, y, a, b);
    c.save();
    c.beginPath();
    c.rect(x, y, a, b);
    c.clip();
    for (let i = 0; i < 9; i++)
      fill(c, "rgba(24,12,34,.7)", x + i * a * 0.12, y + b * (0.3 + some(i) * 0.3), a * 0.1, b);
    somebody(c, x + a * 0.34, y + b * 0.52, a * 0.13, "#150b1c", 2);
    somebody(c, x + a * 0.64, y + b * 0.47, a * 0.13, "#22102a", 6);
    fill(c, "rgba(255,240,220,.16)", x, y, a, b * 0.12);
    c.restore();
    c.strokeStyle = "#39424f";
    c.lineWidth = 2.4;
    c.beginPath();
    for (let i = 0; i < 26; i++)
      c.lineTo(w * (0.2 + i * 0.023), h * (0.87 + Math.sin(i * 1.3) * 0.022 * (1 + some(i))));
    c.stroke();
  },
  t_calendar(c, w, h, color) {
    fill(c, "#e9e4d8", 0, 0, w, h);
    fill(c, color, 0, 0, w, h * 0.32);
    for (let i = 0; i < 5; i++)
      fill(
        c,
        shaded(color, 0.5 + 0.1 * i),
        w * (0.06 + i * 0.18),
        h * (0.1 + some(i + 3) * 0.1),
        w * 0.15,
        h * (0.22 - some(i + 3) * 0.1),
      );
    dot(c, w * 0.72, h * 0.1, w * 0.07, "#ffe3a0");
    const [a, b] = [(w * 0.88) / 6, (h * 0.6) / 5];
    for (let i = 0; i < 30; i++) {
      const [x, y] = [w * 0.06 + (i % 6) * a, h * 0.36 + Math.floor(i / 6) * b];
      c.strokeStyle = "#a59d8b";
      c.lineWidth = 1.5;
      c.strokeRect(x, y, a, b);
      set(c, String(i + 1), [x + 2, y + 2, a * 0.42, b * 0.4], { weight: 600 });
      c.strokeStyle = "#a3201d";
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(x + a * 0.2, y + b * 0.25);
      c.lineTo(x + a * 0.82, y + b * (0.75 + some(i) * 0.15));
      c.moveTo(x + a * 0.8, y + b * 0.22);
      c.lineTo(x + a * (0.2 + some(i) * 0.1), y + b * 0.85);
      c.stroke();
    }
  },
  t_xray(c, w, h, _color, _words, kind) {
    fill(c, "#0c1a24", 0, 0, w, h);
    c.shadowColor = "#bfe6ff";
    c.shadowBlur = 14;
    c.lineCap = "round";
    const bone = (points: readonly (readonly [number, number])[], thick: number, clear = 0.75) => {
      c.strokeStyle = `rgba(214,238,250,${clear})`;
      c.lineWidth = thick * w;
      c.beginPath();
      points.forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h)));
      c.stroke();
    };
    if (kind === 2) {
      // A head, side on, with something where the eye was.
      dot(c, w * 0.52, h * 0.4, w * 0.32, "rgba(170,212,232,.4)", h * 0.24);
      dot(c, w * 0.52, h * 0.4, w * 0.27, "#122634", h * 0.2);
      bone(
        [
          [0.3, 0.55],
          [0.34, 0.72],
          [0.52, 0.76],
        ],
        0.07,
        0.6,
      );
      for (let i = 0; i < 6; i++)
        bone(
          [
            [0.27 + i * 0.045, 0.63],
            [0.27 + i * 0.045, 0.67],
          ],
          0.022,
          0.9,
        );
      bone(
        [
          [0.6, 0.62],
          [0.62, 0.95],
        ],
        0.1,
        0.45,
      );
      dot(c, w * 0.35, h * 0.41, w * 0.075, "rgba(214,238,250,.95)", h * 0.056);
      dot(c, w * 0.35, h * 0.41, w * 0.03, "#0c1a24");
    } else if (kind === 1) {
      bone(
        [
          [0.5, 0.05],
          [0.47, 0.42],
        ],
        0.13,
      );
      dot(c, w * 0.47, h * 0.47, w * 0.1, "rgba(224,242,252,.85)", h * 0.05);
      bone(
        [
          [0.44, 0.55],
          [0.47, 0.68],
        ],
        0.1,
      );
      bone(
        [
          [0.53, 0.72],
          [0.5, 0.95],
        ],
        0.1,
      );
      bone(
        [
          [0.6, 0.56],
          [0.61, 0.95],
        ],
        0.035,
        0.6,
      );
    } else {
      bone(
        [
          [0.36, 0.03],
          [0.4, 0.3],
        ],
        0.1,
      );
      bone(
        [
          [0.47, 0.35],
          [0.45, 0.62],
        ],
        0.1,
      );
      bone(
        [
          [0.56, 0.04],
          [0.55, 0.62],
        ],
        0.06,
        0.6,
      );
      for (let i = 0; i < 5; i++) {
        const x = 0.36 + i * 0.075;
        bone(
          [
            [x + 0.02, 0.68],
            [x + (i - 2) * 0.02, 0.8],
          ],
          0.042,
          0.85,
        );
        if (i)
          bone(
            [
              [x + (i - 2) * 0.025, 0.83],
              [x + (i - 2) * 0.035, 0.94],
            ],
            0.034,
            0.85,
          );
      }
    }
    if (kind !== 2)
      for (let i = 0; i < 4; i++)
        fill(
          c,
          "rgba(245,252,255,.95)",
          w * (0.38 + (i % 2) * 0.12),
          h * (0.26 + i * 0.045 + (kind === 1 ? 0.34 : 0)),
          w * 0.06,
          h * 0.012,
        );
    c.shadowBlur = 0;
    set(c, "L", [w * 0.84, h * 0.04, w * 0.1, h * 0.08], { color: "#d6eefa" });
  },
  t_board(c, w, h, color, _words, kind) {
    fill(c, color, 0, 0, w, h);
    for (let i = 0; i < 500; i++)
      fill(
        c,
        some(i) > 0.5 ? "rgba(60,36,14,.2)" : "rgba(255,230,180,.14)",
        some(i + 1) * w,
        some(i + 2) * h,
        3,
        2,
      );
    const many = [5, 9, 14][kind] ?? 5;
    const pins: [number, number][] = [];
    for (let i = 0; i < many; i++) {
      const [cols, rows] = kind ? [5, 3] : [3, 2];
      const at = (i * 7) % (cols * rows);
      const x = w * (0.1 + ((at % cols) + 0.15 + some(i) * 0.4) * (0.82 / cols));
      const y = h * (0.08 + (Math.floor(at / cols) + 0.1 + some(i + 5) * 0.25) * (0.84 / rows));
      const [a, b] = [w * (0.085 + some(i + 2) * 0.05), h * (0.14 + some(i + 3) * 0.08)];
      c.save();
      c.translate(x, y);
      c.rotate((some(i + 8) - 0.5) * 0.3);
      fill(c, "rgba(0,0,0,.25)", 3, 4, a, b);
      fill(c, ["#ece6d6", "#d8e0c8", "#e6d9b0", "#cfd8e2"][i % 4]!, 0, 0, a, b);
      if (i % 2) print(c, a * 0.1, b * 0.15, a * 0.8, b * 0.7);
      else {
        fill(c, "#3a4048", a * 0.08, b * 0.08, a * 0.84, b * 0.68);
        c.beginPath();
        c.rect(a * 0.08, b * 0.08, a * 0.84, b * 0.68);
        c.clip();
        somebody(c, a * 0.5, b * 0.36, b * 0.15, "#c9c2b4", i);
      }
      c.restore();
      pins.push([x + a / 2, y + 3]);
    }
    c.strokeStyle = "#b3201c";
    c.lineWidth = 2.6;
    c.beginPath();
    pins.forEach(([x, y], i) => {
      const [p, q] = pins[(i * 3 + 1) % pins.length]!;
      c.moveTo(x, y);
      c.lineTo(p, q);
    });
    c.stroke();
    for (const [x, y] of pins) dot(c, x, y, 5, "#d4322b");
  },
  t_map(c, w, h, color, _words, kind) {
    fill(c, color, 0, 0, w, h);
    fill(c, "#1f6a86", 0, 0, w * 0.2, h);
    c.fillStyle = "#1f6a86";
    c.beginPath();
    c.moveTo(w * 0.2, h * 0.52);
    c.quadraticCurveTo(w * 0.42, h * 0.44, w * 0.48, h * 0.62);
    c.quadraticCurveTo(w * 0.4, h * 0.72, w * 0.2, h * 0.68);
    c.fill();
    const grid = c.createLinearGradient(0, 0, w, 0);
    grid.addColorStop(0, "rgba(130,225,245,.8)");
    grid.addColorStop(1, "rgba(255,205,120,.8)");
    c.strokeStyle = grid;
    for (let i = 0; i < 34; i++) {
      c.lineWidth = i % 6 ? 1.2 : 4;
      c.beginPath();
      if (i % 2) {
        c.moveTo(w * (0.22 + (i / 34) * 0.8), 0);
        c.lineTo(w * (0.18 + (i / 34) * 0.86), h);
      } else {
        c.moveTo(w * 0.24, h * (i / 34));
        c.lineTo(w, h * (i / 34 + 0.04));
      }
      c.stroke();
    }
    fill(c, "rgba(240,232,210,.08)", w / 3, 0, 2, h);
    fill(c, "rgba(240,232,210,.08)", (w * 2) / 3, 0, 2, h);
    const many = [20, 44, 80][kind] ?? 20;
    for (let i = 0; i < many; i++) {
      const [x, y] = [w * (0.26 + some(i + 11) * 0.7), h * (0.06 + some(i + 47) * 0.88)];
      if (x < w * 0.5 && y > h * 0.45 && y < h * 0.74) continue;
      dot(c, x + 2, y + 3, 6, "rgba(0,0,0,.4)");
      dot(c, x, y, 6, ["#ff4a3a", "#ffcb4a", "#5ad0ff", "#f2f2ea"][i % 4]!);
      dot(c, x - 2, y - 2, 2, "rgba(255,255,255,.7)");
    }
  },
};
