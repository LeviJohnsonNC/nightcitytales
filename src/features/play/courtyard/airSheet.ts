/** One small alpha sheet for the moving board. It is built once, with
 * no fonts, external requests or per-frame canvas uploads. */
import type Phaser from "phaser";
import { seededRng } from "@/engine";

const tags = {
  mist: [0, 0, 128, 128],
  dust: [128, 0, 128, 128],
  sweep: [0, 128, 256, 128],
  print: [0, 256, 256, 192],
  ripple: [0, 448, 128, 64],
  spark: [128, 448, 128, 64],
} as const;
export type Mark = keyof typeof tags;
export const AIR_SHEET = "atmosphere-film";

export function airSheet(scene: Phaser.Scene, club: boolean) {
  const canvas = scene.textures.createCanvas(AIR_SHEET, 256, 512)!;
  const c = canvas.context;
  for (const [key, [x, y, w, h]] of Object.entries(tags)) {
    canvas.add(key, 0, x, y, w, h);
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(1, 1, w - 2, h - 2);
    c.clip();
    c.fillStyle = "#fff";
    const random = seededRng(856 + x + y);
    function bloom(x: number, y: number, r: number, a: number) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,255,255," + a + ")");
      g.addColorStop(0.46, "rgba(255,255,255," + a * 0.44 + ")");
      g.addColorStop(1, "#fff0");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    switch (key) {
      case "mist":
        for (let j = 0; j < 96; j++) {
          const t = random();
          const px = 64 + Math.sin(11 * t) * 10 + (random() - 0.5) * (28 + 33 * t);
          bloom(px, 99 - t * 77, 6 + random() * 20, (0.12 + random() * 0.22) * (1.0 - 0.45 * t));
        }
        break;
      case "dust":
        for (let j = 0; j < 54; j++) {
          const a = 6.28 * random(),
            r = 58 * Math.sqrt(random());
          bloom(
            64 + Math.cos(a) * r,
            64 + Math.sin(a) * r,
            random() * 1.5 + 1.1,
            random() * 0.8 + 0.2,
          );
        }
        break;
      case "spark":
        c.scale(1, 0.5);
        bloom(64, 64, 62, 0.75);
        bloom(64, 64, 29, 0.9);
        bloom(64, 64, 10, 1);
        break;
      case "sweep":
        for (let j = 0; j < 170; j++) {
          const skew = random() - 0.5;
          const g = c.createLinearGradient(0, 0, 256, 0);
          g.addColorStop(0, "#fff0");
          g.addColorStop(0.075, "#ffffff16");
          g.addColorStop(0.32, "#ffffff0c");
          g.addColorStop(1, "#fff0");
          c.beginPath();
          c.moveTo(0, 62 + skew * 30);
          c.lineTo(256, 52 + 108 * skew);
          c.lineTo(256, 76 + 108 * skew);
          c.lineTo(0, 66 + 30 * skew);
          c.fillStyle = g;
          c.fill();
        }
        break;
      case "ripple":
        c.lineWidth = 2.5;
        for (let j = 0; j < 14; j++) {
          const a = random() * 6.28;
          c.strokeStyle = j % 3 ? "#fff8" : "#fffe";
          c.beginPath();
          c.ellipse(64, 32, j < 10 ? 52 : 34, j < 10 ? 24 : 16, 0, a, a + 0.19 + random() * 0.74);
          c.stroke();
          c.fillRect(54 + random() * 19, 25 + random() * 10, 2.5, 1.7);
        }
        break;
      case "print":
        // The die in the stage projector. Split chevrons surround a
        // fanged skull at the Totentanz. Elsewhere only the prisms turn.
        c.translate(128, 96);
        c.scale(1.25, 1);
        for (const direction of [-1, 1]) {
          c.save();
          c.scale(direction, 1);
          for (let j = 0; j < 4; j++) {
            c.fillStyle = j % 2 ? "#fff6" : "#fffc";
            c.beginPath();
            c.moveTo(27 + j * 11, -64);
            c.lineTo(65 + j * 11, -18);
            c.lineTo(39 + j * 11, 56);
            c.lineTo(51 + j * 11, -15);
            c.closePath();
            c.fill();
          }
          if (club) {
            c.fillStyle = "#fff";
            c.beginPath();
            c.moveTo(-1, -60);
            c.lineTo(23, -51);
            c.lineTo(42, -24);
            c.lineTo(30, 13);
            c.lineTo(19, 17);
            c.lineTo(12, 48);
            c.lineTo(7, 27);
            c.lineTo(4, 39);
            c.lineTo(-1, 20);
            c.closePath();
            c.fill();
            c.globalCompositeOperation = "destination-out";
            c.beginPath();
            c.moveTo(4, -9);
            c.lineTo(35, -28);
            c.lineTo(23, -3);
            c.lineTo(11, 1);
            c.closePath();
            c.fill();
            c.fillRect(1, 6, 3, 6);
          }
          c.restore();
        }
        // Real film has pinholes, scratches and a falloff at the rim.
        c.globalCompositeOperation = "destination-out";
        c.fillStyle = "#fff7";
        for (let i = 0; i < 1800; i++)
          c.fillRect(random() * 190 - 95, random() * 150 - 75, 1 + random() * 6, random() * 2);
        c.globalCompositeOperation = "destination-in";
        bloom(0, 0, 103, 1);
        break;
    }
    c.restore();
  }
  canvas.refresh();
}
