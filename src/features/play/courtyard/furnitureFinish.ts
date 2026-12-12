/** Surface details on the existing furniture faces. A unit square is mapped
 * to three corners from the same projection as the slab, at either rotation.
 * Everything is baked into the intact/damaged texture, before damage marks. */
import type { Point } from "@/engine";
import type { PropKind } from "./propPresentation";

type Context = CanvasRenderingContext2D;
type Vertex = (x: number, y: number, z: number) => Point;

function panel(ctx: Context, a: Point, b: Point, d: Point, draw: () => void) {
  ctx.save();
  ctx.transform(b.x - a.x, b.y - a.y, d.x - a.x, d.y - a.y, a.x, a.y);
  ctx.beginPath();
  ctx.rect(0, 0, 1, 1);
  ctx.clip();
  draw();
  ctx.restore();
}

export function furnish(ctx: Context, kind: PropKind, vertex: Vertex, rotation: 0 | 90) {
  const box = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const disc = (x: number, y: number, r: number, c: string) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  };
  const front = (x: number, y: number, w: number, z: number, h: number, draw: () => void) =>
    panel(ctx, vertex(x, y, z + h), vertex(x + w, y, z + h), vertex(x, y, z), draw);
  const top = (x: number, y: number, w: number, d: number, z: number, draw: () => void) =>
    panel(ctx, vertex(x, y + d, z), vertex(x + w, y + d, z), vertex(x, y, z), draw);
  const vents = () => {
    box(0.04, 0.1, 0.92, 0.78, "#09152066");
    box(0.04, 0.1, 0.92, 0.025, "#c1d4cd77");
    for (let i = 0; i < 9; i++) {
      box(0.13, 0.17 + i * 0.065, 0.72, 0.035, "#091420c9");
      box(0.13, 0.204 + i * 0.065, 0.72, 0.012, "#b9e5ea66");
    }
    box(0.13, 0.79, 0.19, 0.044, "#e27332");
    box(0.36, 0.79, 0.05, 0.044, "#febc51");
  };
  const consolePanel = () => {
    box(0, 0, 1, 1, "#101e27");
    box(0.04, 0.06, 0.92, 0.88, "#0d414e");
    box(0.04, 0.06, 0.92, 0.12, "#58c5bf");
    for (let i = 0; i < 5; i++) box(0.11, 0.29 + i * 0.13, i % 2 ? 0.38 : 0.23, 0.05, "#99eecc");
    for (let i = 0; i < 4; i++)
      box(
        0.61 + i * 0.08,
        0.4 + (i % 3) * 0.14,
        0.05,
        0.4 - (i % 3) * 0.14,
        i === 2 ? "#ffc563" : "#4adad9",
      );
  };
  if (kind === "workbench" || kind === "reception" || kind === "cabinet") {
    const x = kind === "cabinet" ? 0.12 : 0.05,
      y = kind === "cabinet" ? 0.35 : 0.15;
    const right = rotation ? x : 2 - x;
    const h = kind === "cabinet" ? 64 : 48;
    panel(ctx, vertex(right, y, h), vertex(right, 2 - y, h), vertex(right, y, 0), vents);
    if (kind === "reception") {
      front(0.68, 1.14, 0.68, 57, 18, consolePanel);
      front(0.09, 0.1, 1.82, 12, 30, () => {
        box(0, 0, 1, 1, "#1226398c");
        for (let i = 0; i < 20; i++) box(i * 0.05, 0, 0.019, 1, "#1a2732a8");
        box(0, 0.03, 1, 0.075, "#a9eeee");
        box(0, 0.13, 1, 0.12, "#3de4dc5c");
        box(0.75, 0.43, 0.12, 0.25, "#b6a584");
      });
    } else {
      const red = kind === "cabinet";
      front(x, 0.11, 2 - 2 * x, 3, h - 5, () => {
        box(0, 0, 1, 1, "#0b1c24");
        for (let n = 0; n < 4; n++) {
          const y = 0.03 + n * 0.24;
          box(0.025, y, 0.95, 0.21, red ? "#a23c30" : "#375064");
          box(0.025, y, 0.95, 0.021, red ? "#ef8663" : "#84a8ae");
          box(0.15, y + 0.035, 0.7, 0.074, "#14202c");
          box(0.16, y + 0.038, 0.68, 0.028, "#c8bfac");
          box(0.055, y + 0.1, 0.06, 0.046, "#f0e2b7");
        }
      });
    }
  }
  if (kind === "shelf") {
    // X-brace on the narrow end and the three pallet stops.
    const x = rotation ? 0.1 : 1.89;
    panel(ctx, vertex(x, 0.24, 94), vertex(x, 1.65, 94), vertex(x, 0.24, 0), () => {
      for (const side of [0, 1]) {
        ctx.beginPath();
        ctx.moveTo(side, 0.07);
        ctx.lineTo(1 - side, 0.9);
        ctx.strokeStyle = "#344953";
        ctx.lineWidth = 0.045;
        ctx.stroke();
        ctx.strokeStyle = "#92acae";
        ctx.lineWidth = 0.016;
        ctx.stroke();
      }
    });
    for (const z of [12, 45, 78])
      front(0.17, 0.18, 1.66, z, 3, () => {
        box(0, 0, 1, 1, "#ea8232");
        box(0.36, 0.11, 0.28, 0.78, "#eadeac");
        box(0.015, 0.04, 0.09, 0.92, "#654030");
      });
  }
  if (kind === "speaker") {
    front(0.27, 0.39, 1.46, 1, 78, () => {
      box(0, 0, 1, 1, "#101623");
      for (const y of [0.24, 0.72]) {
        disc(0.5, y, 0.23, "#646079");
        disc(0.5, y, 0.2, "#100f1d");
        disc(0.5, y, 0.16, "#3e314b");
        disc(0.5, y, 0.095, "#141326");
        disc(0.5, y, 0.072, "#9d577e");
      }
      for (let i = 0; i < 24; i++) box(0, i / 24, 1, 0.018, "#0a142472");
      box(0.83, 0.05, 0.1, 0.025, "#7ffffc");
    });
  }
  if (kind === "dj") {
    top(0.2, 0.35, 1.6, 1.2, 46, () => {
      box(0, 0, 1, 1, "#151926");
      for (const x of [0.235, 0.765]) {
        disc(x, 0.45, 0.21, "#c975b7");
        disc(x, 0.45, 0.184, "#111220");
        disc(x, 0.45, 0.115, "#4d738a");
        disc(x, 0.45, 0.063, "#aad4de");
        for (let j = 0; j < 4; j++)
          box(x - 0.14 + j * 0.08, 0.81, 0.06, 0.085, j % 2 ? "#f98dce" : "#83f8e7");
      }
      for (let i = 0; i < 3; i++) box(0.46 + 0.035 * i, 0.18, 0.021, 0.57, "#98b5bc");
    });
  }
  if (kind === "bar" || kind === "backbar")
    front(0.08, 0.09, 1.84, 38, 5, () => {
      box(0, 0, 1, 1, "#411d35");
      box(0, 0.04, 1, 0.45, "#fc89bd");
    });
}
