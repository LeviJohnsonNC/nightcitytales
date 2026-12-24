/** What a room like this has underfoot before anybody starts: cracks, spilled drink, old blood,
 * cable and broken glass. Painted once, and laid under everything.
 *
 * It is dirt and nothing else. No rule reads it, and the same room is always dirty the same way. */
import type Phaser from "phaser";
import { seededRng, type Arena, type Point } from "@/engine";

/** Pixels of it to one of the board's own units: somebody may be looked at from very close. */
const FINE = 2.6;
type Pen = CanvasRenderingContext2D;
type Project = (at: Point) => Point;
/** How bright the floor is at a spot, red, green and blue. */
type Light = (at: Point) => readonly number[];

/** Laid flat before it is painted rather than after, so it is drawn as the floor is: square on. */
export function layGrime(scene: Phaser.Scene, arena: Arena, project: Project, light: Light) {
  const key = `skirmish-grime-${arena.key}`;
  const { width, height } = arena.extent;
  const [o, x, y] = [project({ x: 0, y: 0 }), project({ x: 1, y: 0 }), project({ x: 0, y: 1 })];
  const [ax, ay, bx, by] = [x.x - o.x, x.y - o.y, y.x - o.x, y.y - o.y];
  const left = o.x + Math.min(0, ax * width) + Math.min(0, bx * height);
  const top = o.y + Math.min(0, ay * width) + Math.min(0, by * height);
  if (!scene.textures.exists(key)) {
    const made = scene.textures.createCanvas(
      key,
      Math.ceil((Math.abs(ax) * width + Math.abs(bx) * height) * FINE),
      Math.ceil((Math.abs(ay) * width + Math.abs(by) * height) * FINE),
    )!;
    const pen = made.context;
    const flat = new DOMMatrix([ax, ay, bx, by, o.x - left, o.y - top].map((v) => v * FINE));
    pen.setTransform(flat);
    paint(pen, arena);
    pen.resetTransform();
    shade(pen, arena, flat.inverse(), light);
    made.refresh();
  }
  return scene.add
    .image(left, top, key)
    .setOrigin(0)
    .setScale(1 / FINE);
}

/** As the lamps find it: rubbish in a dark corner is dark rubbish. */
function shade(pen: Pen, arena: Arena, back: DOMMatrix, light: Light) {
  const [width, height] = [Math.ceil(arena.extent.width), Math.ceil(arena.extent.height)];
  const { canvas } = pen;
  const room = Array.from({ length: width * height }, (_, i) =>
    light({ x: (i % width) + 0.5, y: Math.floor(i / width) + 0.5 }).map((v) =>
      Math.min(1, v * 1.15),
    ),
  );
  const made = pen.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = made;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const [u, v] = [(i / 4) % canvas.width, Math.floor(i / 4 / canvas.width)];
    const x = Math.floor(back.a * u + back.c * v + back.e);
    const y = Math.floor(back.b * u + back.d * v + back.f);
    const lit =
      room[Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))]!;
    for (let c = 0; c < 3; c++) data[i + c] = data[i + c]! * lit[c]!;
  }
  pen.putImageData(made, 0, 0);
}

function paint(pen: Pen, arena: Arena) {
  const { width, height } = arena.extent;
  const roll = seededRng(4021);
  const near = (a: number, b: number) => a + roll() * (b - a);
  const pick = <T>(from: readonly T[]) => from[Math.floor(roll() * from.length)]!;
  const solid = [
    ...(arena.cover ?? []).map((c) => c.rect),
    ...(arena.environment?.structures ?? []).map((s) => s.rect),
  ];
  const under = (p: Point) =>
    p.x < 2 ||
    p.y < 2 ||
    p.x > width - 2 ||
    p.y > height - 2 ||
    solid.some((r) => p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height);
  const open = (): Point => {
    for (let i = 0; i < 40; i++) {
      const p = { x: near(2, width - 2), y: near(2, height - 2) };
      if (!under(p)) return p;
    }
    return { x: width / 2, y: height / 2 };
  };
  // All of it in metres of the room.
  pen.lineCap = "round";
  pen.lineJoin = "round";

  const smudge = (p: Point, r: number, color: string, alpha: number, long = 1) => {
    pen.save();
    pen.translate(p.x, p.y);
    pen.rotate(roll() * 7);
    pen.scale(long, 1);
    const g = pen.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(${color},${alpha})`);
    g.addColorStop(0.55, `rgba(${color},${alpha * 0.62})`);
    g.addColorStop(1, `rgba(${color},0)`);
    pen.fillStyle = g;
    pen.fillRect(-r, -r, r * 2, r * 2);
    pen.restore();
  };
  /** Something ragged, closed. */
  const patch = (p: Point, r: number, rough: number) => {
    const n = 22;
    const waves = [2, 3, 5, 9].map((k) => ({ k, a: (near(0.4, 1) * rough) / k, p: roll() * 7 }));
    pen.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2;
      const far = r * (1 + waves.reduce((s, w) => s + w.a * Math.sin(t * w.k + w.p), 0));
      const at = [p.x + Math.cos(t) * far, p.y + Math.sin(t) * far] as const;
      if (i) pen.lineTo(...at);
      else pen.moveTo(...at);
    }
    pen.closePath();
  };

  // Filth, worst where nobody mops: round the feet of things and along the walls.
  for (const r of solid) {
    const round = 2 * (r.width + r.height);
    for (let i = 0; i < round * 1.1; i++) {
      const side = roll() * round;
      const p =
        side < r.width
          ? { x: r.x + side, y: r.y }
          : side < r.width * 2
            ? { x: r.x + side - r.width, y: r.y + r.height }
            : side < r.width * 2 + r.height
              ? { x: r.x, y: r.y + side - r.width * 2 }
              : { x: r.x + r.width, y: r.y + side - r.width * 2 - r.height };
      smudge(p, near(0.35, 0.95), "7,6,6", near(0.1, 0.26), near(1, 1.7));
    }
  }
  for (let i = 0; i < 70; i++)
    smudge(
      open(),
      near(0.5, 1.9),
      pick(["9,8,7", "22,14,9", "10,14,12"]),
      near(0.1, 0.28),
      near(1, 2.2),
    );

  // Spills, dried from the outside in.
  for (let i = 0; i < 26; i++) {
    const [p, r] = [open(), near(0.16, 0.7)];
    const color = pick(["30,18,8", "12,20,18", "26,8,10", "14,12,12"]);
    patch(p, r, 0.42);
    pen.fillStyle = `rgba(${color},${near(0.18, 0.38)})`;
    pen.fill();
    pen.strokeStyle = `rgba(${color},${near(0.4, 0.62)})`;
    pen.lineWidth = near(0.012, 0.03);
    pen.stroke();
  }
  // Somebody else's fight, and nobody scrubbed very hard.
  for (let i = 0; i < 7; i++) {
    const p = open();
    const way = roll() * 7;
    for (let k = 0; k < 9; k++) {
      const far = k * near(0.05, 0.16);
      patch(
        { x: p.x + Math.cos(way) * far, y: p.y + Math.sin(way) * far },
        near(0.05, 0.3) / (1 + k * 0.3),
        0.5,
      );
      pen.fillStyle = `rgba(48,14,10,${near(0.28, 0.5)})`;
      pen.fill();
    }
  }
  // Boots and flight cases.
  for (let i = 0; i < 150; i++) {
    const [p, way, long] = [open(), roll() * 7, near(0.12, 0.9)];
    pen.strokeStyle = roll() < 0.75 ? `rgba(4,4,5,${near(0.14, 0.36)})` : "rgba(190,180,170,0.1)";
    pen.lineWidth = near(0.008, 0.045);
    pen.beginPath();
    pen.moveTo(p.x, p.y);
    const [ex, ey] = [p.x + Math.cos(way) * long, p.y + Math.sin(way) * long];
    pen.quadraticCurveTo(
      (p.x + ex) / 2 + near(-0.15, 0.15),
      (p.y + ey) / 2 + near(-0.15, 0.15),
      ex,
      ey,
    );
    pen.stroke();
  }
  // Cracks: dark, with the lit lip of the break along one side of them.
  const crack = (from: Point, way: number, long: number, wide: number) => {
    const line: Point[] = [from];
    let [at, turn] = [from, way];
    for (let gone = 0; gone < long;) {
      const step = near(0.08, 0.3);
      turn += near(-0.6, 0.6);
      at = { x: at.x + Math.cos(turn) * step, y: at.y + Math.sin(turn) * step };
      line.push(at);
      gone += step;
      if (roll() < 0.13 && long > 0.8) crack(at, turn + pick([-0.9, 0.9]), long * 0.4, wide * 0.6);
    }
    for (const [off, color] of [
      [0.014, "rgba(214,200,190,0.16)"],
      [0, "rgba(2,2,3,0.72)"],
    ] as const) {
      pen.strokeStyle = color;
      line.slice(1).forEach((p, i) => {
        pen.lineWidth = wide * (1 - (i / line.length) * 0.8);
        pen.beginPath();
        pen.moveTo(line[i]!.x + off, line[i]!.y - off);
        pen.lineTo(p.x + off, p.y - off);
        pen.stroke();
      });
    }
  };
  for (let i = 0; i < 17; i++) crack(open(), roll() * 7, near(1.2, 4), near(0.018, 0.045));

  // Cable, run by somebody in a hurry, from whatever makes noise to the nearest wall.
  const loud = (arena.environment?.props ?? [])
    .filter((p) => p.art === "speaker" || p.art === "dj" || p.art === "server")
    .map((p) => arena.cover!.find((c) => c.id === p.coverId)!.rect);
  for (const r of loud) {
    const from = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    const to =
      from.y < height / 2 ? { x: from.x + near(-2, 2), y: 1.9 } : { x: width - 1.9, y: from.y };
    const bend = { x: (from.x + to.x) / 2 + near(-1.8, 1.8), y: (from.y + to.y) / 2 };
    for (const [w, color, off] of [
      [0.075, "rgba(0,0,0,0.4)", -0.03],
      [0.045, "#0b0b0d", 0],
      [0.012, "rgba(150,150,160,0.35)", 0.012],
    ] as const) {
      pen.strokeStyle = color;
      pen.lineWidth = w;
      pen.beginPath();
      pen.moveTo(from.x, from.y + off);
      pen.quadraticCurveTo(bend.x, bend.y + off, to.x, to.y + off);
      pen.stroke();
    }
  }

  // Rubbish.
  const litter: ((p: Point) => void)[] = [
    // A flyer, trodden on.
    () => {
      const [w, h] = [near(0.16, 0.24), near(0.22, 0.3)];
      pen.fillStyle = pick(["#5c554c", "#6b5b4a", "#53282a", "#3c4a48"]);
      pen.fillRect(-w / 2, -h / 2, w, h);
      pen.fillStyle = "rgba(10,8,8,0.55)";
      pen.fillRect(-w * 0.36, h * 0.12, w * 0.72, h * 0.2);
      for (let k = 0; k < 3; k++) pen.fillRect(-w * 0.36, -h * (0.05 + k * 0.12), w * 0.6, 0.012);
    },
    // A bottle on its side.
    () => {
      pen.fillStyle = pick(["#1e3a2c", "#3b2410", "#2a3238"]);
      pen.fillRect(-0.12, -0.04, 0.17, 0.08);
      pen.fillRect(0.04, -0.016, 0.1, 0.032);
      pen.fillStyle = "rgba(230,240,235,0.45)";
      pen.fillRect(-0.1, 0.012, 0.13, 0.012);
    },
    // A can, stamped on.
    () => {
      pen.fillStyle = pick(["#7c2a26", "#6d6a66", "#2c5660"]);
      pen.beginPath();
      pen.ellipse(0, 0, 0.065, 0.045, 0, 0, 7);
      pen.fill();
      pen.fillStyle = "rgba(220,215,210,0.5)";
      pen.beginPath();
      pen.ellipse(-0.045, 0, 0.018, 0.04, 0, 0, 7);
      pen.fill();
    },
    // A glass somebody dropped.
    () => {
      for (let k = 0; k < 16; k++) {
        const [x, y, r] = [near(-0.26, 0.26), near(-0.26, 0.26), near(0.01, 0.035)];
        pen.fillStyle = `rgba(214,236,240,${near(0.25, 0.75)})`;
        pen.beginPath();
        pen.moveTo(x, y + r);
        pen.lineTo(x + r, y - r * near(0.2, 1));
        pen.lineTo(x - r * near(0.2, 1), y - r);
        pen.fill();
      }
    },
    // Ends of cigarettes, and what came off the ceiling.
    () => {
      for (let k = 0; k < 7; k++) {
        pen.fillStyle = pick(["#9c8f7c", "#6e665c", "#2b2a2b", "#403c3b"]);
        pen.fillRect(near(-0.3, 0.3), near(-0.3, 0.3), near(0.015, 0.06), near(0.012, 0.045));
      }
    },
  ];
  for (let i = 0; i < 74; i++) {
    const p = open();
    const what = litter[i % litter.length]!;
    pen.save();
    pen.translate(p.x + 0.02, p.y - 0.03);
    pen.rotate(roll() * 7);
    pen.shadowColor = "rgba(0,0,0,0.7)";
    pen.shadowBlur = 3;
    what(p);
    pen.restore();
  }
}
