import { seededRng, type Point } from "@/engine";

type Canvas = CanvasRenderingContext2D;
type Vendor = "tech" | "greens" | "cloth";

/** Three screen prints on the actual fabric. No font loading, no extra
 * sprites and no bright writing to compete with names and combat numbers. */
function silk(c: Canvas, goods: Vendor) {
  const ink = goods === "greens" ? "#ffbe42" : goods === "tech" ? "#41e7ed" : "#ff588c";
  c.save();
  c.translate(79, 63);
  c.transform(1, 0, -0.16, 1, 0, 0);
  c.fillStyle = "#0c1124cd";
  c.fillRect(-50, -76, 99, 152);
  c.fillStyle = ink;
  c.fillRect(-57, -76, 3, 152);
  c.fillRect(52, -76, 1, 152);
  for (let i = -3; i <= 3; i++) {
    c.fillRect(i * 10 - 3, 44, 7, 5);
    c.fillRect(i * 10 - 3, -51, 7, 1);
  }
  function shape(color: string, points: number[]) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i]!, points[i + 1]!);
    c.fill();
  }
  const paper = "#f1dfc7";
  if (goods === "tech") {
    // A broken iris with a circuit trace on each side.
    for (let i = 0; i < 2; i++) {
      shape(paper, [-44, 1, -23, -24, 20, -24, 29, -15, -18, -15, -33, 1]);
      shape(ink, [0, -10, 17, -10, 9, -1, -9, -1]);
      c.rotate(Math.PI);
    }
    c.fillStyle = ink;
    for (let i = 0; i < 3; i++) {
      c.fillRect(-22 + 10 * i, -37, 5, 9);
      c.fillRect(-3 + 10 * i, 28, 5, 9);
    }
  } else if (goods === "cloth") {
    // Pinions cut into two layers of reflective ink.
    for (let i = 0; i < 2; i++) {
      shape(paper, [0, 11, 16, -21, 47, -31, 38, -13, 20, -8, 31, -6, 22, 5, 12, 8, 19, 10, 0, 34]);
      shape(ink, [0, 0, 1, -33, 11, -22]);
      c.scale(-1, 1);
    }
  } else {
    shape(ink, [0, 1, -30, -3, -40, -34, -13, -25, 1, -7]);
    shape(paper, [3, -6, 18, -32, 42, -36, 28, -13, 4, 0]);
    shape(paper, [-35, 1, 31, 1, 23, 14, 10, 25, -5, 33, -19, 17, -21, 13, 4, 10, -25, 9]);
  }
  c.restore();
}

/** A folded tarp, in its pitched plane. The corner seams pull the fabric
 * tight, rain gathers between ribs and the edges have a double hem. */
export function canopy(c: Canvas, o: Point, across: Point, down: Point, goods?: Vendor) {
  c.save();
  c.transform(
    (across.x - o.x) / 160,
    (across.y - o.y) / 160,
    (down.x - o.x) / 128,
    (down.y - o.y) / 128,
    o.x,
    o.y,
  );
  c.beginPath();
  c.rect(0, 0, 160, 128);
  c.clip();
  if (goods) silk(c, goods);
  const g = c.createLinearGradient(0, 0, 160, 0);
  for (let i = 0; i < 4; i++) {
    for (const [x, v] of [
      [0, "#050c188c"],
      [0.1, "#b7ebff45"],
      [0.18, "#ffffff10"],
      [0.48, "#130b1a28"],
      [0.72, "#150b194e"],
      [0.96, "#f7fbff12"],
    ] as const)
      g.addColorStop((x + i) * 0.25, v);
  }
  c.fillStyle = g;
  c.fillRect(0, 0, 160, 128);
  c.fillStyle = "#080c1c3a";
  for (let y = 2; y < 128; y += 3) c.fillRect(0, y, 160, 0.6);
  // Loose threads and chafe, fixed in cloth space.
  const rand = seededRng(2186);
  for (let i = 0; i < 136; i++) {
    c.fillStyle = i % 4 ? "#060a164c" : "#ffe0ab66";
    c.fillRect(rand() * 160, rand() * 128, rand() * 4 + 0.5, rand() + 0.5);
  }
  for (let i = 0; i < 4; i++) {
    c.save();
    if (i & 1) {
      c.translate(160, 0);
      c.scale(-1, 1);
    }
    if (i & 2) {
      c.translate(0, 128);
      c.scale(1, -1);
    }
    for (let j = 0; j < 3; j++) {
      const y = 14 + j * 16;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(45 - j * 12, y);
      c.lineTo(0, 7);
      c.fillStyle = "#0e122742";
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = "#ffeed748";
      c.stroke();
    }
    c.restore();
  }
  c.strokeStyle = "#050a199c";
  c.lineWidth = 5;
  c.strokeRect(2.5, 2.5, 155, 123);
  c.strokeStyle = "#f7e4c582";
  c.lineWidth = 1;
  c.strokeRect(5, 5, 150, 118);
  for (const y of [4, 124])
    for (const x of [5, 42, 118, 155]) {
      c.fillStyle = "#bec8b9";
      c.beginPath();
      c.arc(x, y, 2.6, 0, 2 * Math.PI);
      c.fill();
      c.fillStyle = "#181927";
      c.fillRect(x - 1.3, y - 1.3, 2.6, 2.6);
    }
  c.restore();
}
