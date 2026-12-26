/** Refit the car in the art pack, beneath the existing material pass.
 * Each worn part owns its paint. The two attackable halves can be lost
 * independently and source-atop preserves every silhouette pixel. */
import type { Point } from "@/engine";
import { panel } from "./furnitureFinish";
import { SEDAN, SEDAN_ART_PAD, FRAME, sedanPoint, cabinFrameOffset } from "./streetPropPack";
import type { PropKind } from "./propPresentation";

export function vehicleTrim(c: CanvasRenderingContext2D, kind: PropKind, key: string) {
  if (kind !== "sedan-engine" && kind !== "sedan-cabin") return;
  const engine = kind === "sedan-engine";
  const angle = key.includes("-90") ? 90 : 0;
  const wreck = key.includes("-wrecked"),
    broken = key.includes("-damaged");
  const stripe = key.endsWith("burgundy")
    ? "#ffd67c"
    : key.endsWith("charcoal")
      ? "#ff644a"
      : "#49dcde";
  const o = engine ? { x: 0, y: 0 } : cabinFrameOffset(angle);
  const scale = c.canvas.width / (FRAME.width + 2 * SEDAN_ART_PAD.side);
  const at = (x: number, y: number, z: number) => sedanPoint(x, y, z, angle);
  const line = (ink: string, weight: number, ...pts: Point[]) => {
    c.strokeStyle = ink;
    c.lineWidth = weight;
    c.beginPath();
    for (const p of pts) c.lineTo(p.x, p.y);
    c.stroke();
  };
  const rect = (x: number, y: number, w: number, h: number, ink: string) => {
    c.fillStyle = ink;
    c.fillRect(x, y, w, h);
  };
  c.save();
  c.scale(scale, scale);
  c.translate(SEDAN_ART_PAD.side - o.x, SEDAN_ART_PAD.top - o.y);
  c.globalCompositeOperation = "source-atop";
  c.lineJoin = "round";
  const wheel = SEDAN.wheel.centres[engine ? 0 : 1];
  if (wreck) {
    // Scorched streaks. No bright lamps or floating roof hardware.
    for (let i = 0; i < 5; i++) {
      const x = (engine ? 1.138 : 2.33) + 0.1 * i;
      line(
        i % 2 ? "#120e149b" : "#c8652f65",
        3,
        at(x, 0.16, 0.616),
        at(x - 0.035, 0.16, 0.39),
        at(x + 0.018, 0.16, 0.271),
      );
    }
  } else {
    // Each door has its own inset and three slits near the wheel arch.
    const side = (x: number, z: number) => at(x, 0.21, z);
    const a = engine ? 1.18 : 2.165,
      b = engine ? 1.835 : 2.88;
    line("#19172ad9", 6.4, side(a, 0.432), side(b, 0.432));
    line("#899599b8", 1.2, side(a, 0.462), side(b, 0.462));
    line(
      stripe + "c6",
      1.55,
      side(a + 0.02, 0.452),
      side(a + 0.066, 0.405),
      side(b - 0.076, 0.405),
      side(b - 0.02, 0.452),
    );
    const trim = engine ? 1.276 : 2.645;
    for (let i = 0; i < 3; i++)
      line("#161d28db", 2, side(trim + i * 0.058, 0.519), side(trim + 0.055 + i * 0.058, 0.61));
    if (engine) {
      // Slotted heat extractor set into the actual bonnet.
      const h = SEDAN.hood + 0.007;
      panel(c, at(0.474, 0.615, h), at(1.165, 0.615, h), at(0.474, 1.395, h), () => {
        rect(0.016, 0.037, 0.976, 0.923, "#1d1d2acc");
        rect(0.018, 0.037, 0.91, 0.032, "#d4c9b3b1");
        for (let j = 0; j < 6; j++) {
          rect(0.105 + j * 0.131, 0.094, 0.092, 0.805, "#080a1287");
          rect(0.105 + j * 0.131, 0.094, 0.024, 0.805, "#b6b3b576");
        }
        for (const z of [0.131, 0.776]) rect(0.086, z, 0.066, 0.091, broken ? "#524337" : stripe);
      });
      for (const y of [0.37, 1.62]) {
        line("#202331db", 3.7, at(0.149, y, h), at(1.4, y, h));
        line(stripe + "c8", 1.13, at(0.167, y, h), at(1.405, y, h));
      }
      if (angle) {
        // This end is visible head-on only in the second orientation.
        for (const y of [0.228, 1.382]) {
          line("#0a121eff", 7.8, at(0.105, y, 0.601), at(0.105, y + 0.354, 0.601));
          if (!broken || y > 1) {
            line(stripe, 3.45, at(0.094, y, 0.618), at(0.094, y + 0.353, 0.618));
            line("#ecfeff", 1.7, at(0.087, y, 0.634), at(0.087, y + 0.348, 0.634));
          }
        }
        line("#382e2b", 3.4, at(0.075, 0.248, 0.324), at(0.075, 1.705, 0.324));
        for (let i = 0; i < 8; i++)
          line(
            "#a9acac93",
            1.1,
            at(0.11, 0.65 + i * 0.096, 0.64),
            at(0.11, 0.65 + i * 0.096, 0.508),
          );
      }
    } else {
      const h = SEDAN.roof;
      // Ceramic insert with fasteners and a slim receiver. Keep clear
      // of the projecting windscreen and of the broken window art.
      // The painted roof is inset from the projection guide in both views.
      c.save();
      c.translate(angle ? -13 : -3, angle ? 20 : 8);
      panel(c, at(2.282, 0.625, h), at(2.988, 0.625, h), at(2.282, 1.365, h), () => {
        rect(0, 0, 1, 1, "#161f2bdc");
        rect(0.041, 0.045, 0.922, 0.91, "#111525ae");
        rect(0.081, 0.081, 0.825, 0.799, "#223146bb");
        for (const x of [0.04, 0.91])
          for (const y of [0.04, 0.89]) rect(x, y, 0.051, 0.058, "#d8cebbbd");
        const g = c.createLinearGradient(0, 0, 0.7, 1);
        g.addColorStop(0, "#b0c7d589");
        g.addColorStop(0.59, "#91a7be04");
        g.addColorStop(0.64, "#75b5c535");
        g.addColorStop(0.81, "#55616d10");
        c.fillStyle = g;
        c.fillRect(0.085, 0.083, 0.815, 0.809);
        if (!broken) rect(0.838, 0.192, 0.028, 0.622, stripe + "88");
        else
          line(
            "#adbbcc96",
            0.017,
            { x: 0.21, y: 0.09 },
            { x: 0.44, y: 0.51 },
            { x: 0.29, y: 0.62 },
            { x: 0.665, y: 0.913 },
          );
      });
      c.restore();
      if (!angle) {
        line("#151626e6", 8, at(3.875, 0.242, 0.625), at(3.875, 1.74, 0.625));
        for (const y of [0.232, 1.374]) {
          line("#ee3949", 3.9, at(3.88, y, 0.639), at(3.88, y + 0.369, 0.639));
          line("#ffa567", 1.36, at(3.88, y, 0.66), at(3.88, y + 0.369, 0.66));
        }
      }
    }
  }
  if (wreck) {
    c.restore();
    return;
  }
  // Match the centres of the painted hubs, in frame pixels before scaling.
  // The illustrated axles sit a little closer together than the 3D guide.
  const hub = at(wheel, 0.138, 0.299);
  const [dx, dy]: [number, number] = angle
    ? engine
      ? [5, -6]
      : [-17, 17]
    : engine
      ? [6, 4]
      : [-10, -4];
  c.translate(hub.x + dx, hub.y + dy);
  c.scale(0.86, 0.86);
  c.transform(0.75, angle ? -0.422 : 0.422, 0, 0.906, 0, 0);
  for (const [r, w, ink] of [
    [14.5, 2.25, "#171824ca"],
    [12.8, 1, "#a3b2bd"],
    [9.4, 1.7, broken ? "#332832bb" : stripe + "cd"],
  ] as const) {
    c.strokeStyle = ink;
    c.lineWidth = w;
    c.beginPath();
    c.arc(0, 0, r, 0, 6.284);
    c.stroke();
  }
  c.restore();
}
