/** Everything a fight throws about: flashes, rounds in the air, sparks, blood, brass and
 * smoke. All of it is in metres, so a casing falls as far as a casing falls, and what lands
 * stays there for the rest of the fight. */
import type Phaser from "phaser";
import type { Point } from "@/engine";
import type { StageBoard } from "@/features/play/courtyard/boardStage";
import type { battlefieldProjection } from "@/features/play/battlefieldProjection";

type Spot = Point & { z: number };
type Bit = Spot & {
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  color: number;
  /** What it does when it reaches the floor, and how it is drawn on the way. */
  kind: "blood" | "spark" | "casing" | "chip";
};
type Mark = Point & { r: number; color: number; alpha: number; flat: number; turn: number };
type Puff = Spot & {
  age: number;
  life: number;
  from: number;
  to: number;
  color: number;
  alpha: number;
  /** Burning: it lights what is behind it instead of covering it. */
  hot?: boolean;
  turn: number;
};
type Line = { a: Spot; b: Spot; age: number; life: number; width: number; color: number };
type Glow = Spot & {
  r: number;
  color: number;
  age: number;
  life: number;
  alpha: number;
  floor: boolean;
};

const GRAVITY = 9.8;
export const COLORS = {
  blood: 0xa31621,
  flash: 0xffd9a0,
  spark: 0xffc36b,
  brass: 0xd8a84a,
  smoke: 0x9aa0ad,
  scorch: 0x0a0808,
} as const;

export class Effects {
  private readonly floor: Phaser.GameObjects.Graphics;
  private readonly over: Phaser.GameObjects.Graphics;
  private readonly bright: Phaser.GameObjects.Graphics;
  private readonly lamps: Phaser.GameObjects.Image[] = [];
  private readonly clouds: Phaser.GameObjects.Image[] = [];
  private bits: Bit[] = [];
  private marks: Mark[] = [];
  private puffs: Puff[] = [];
  private lines: Line[] = [];
  private glows: Glow[] = [];
  /** Never the same spray twice, and never anything the rules look at. */
  private readonly random = Math.random;

  constructor(
    private readonly board: StageBoard,
    private readonly map: ReturnType<typeof battlefieldProjection>,
    private readonly calm: () => boolean,
  ) {
    const { scene, depth } = board;
    this.floor = scene.add.graphics().setDepth(depth.floor - 1);
    this.over = scene.add.graphics().setDepth(depth.over);
    this.bright = scene.add
      .graphics()
      .setDepth(depth.over + 1)
      .setBlendMode("ADD");
    if (!scene.textures.exists("skirmish-glow")) {
      const made = scene.textures.createCanvas("skirmish-glow", 256, 256)!;
      const light = made.context.createRadialGradient(128, 128, 0, 128, 128, 128);
      light.addColorStop(0, "rgba(255,255,255,1)");
      light.addColorStop(0.22, "rgba(255,255,255,0.52)");
      light.addColorStop(0.55, "rgba(255,255,255,0.13)");
      light.addColorStop(1, "rgba(255,255,255,0)");
      made.context.fillStyle = light;
      made.context.fillRect(0, 0, 256, 256);
      made.refresh();
    }
    if (!scene.textures.exists("skirmish-cloud")) {
      // A dozen soft lumps, so that no two edges of it are the same.
      const made = scene.textures.createCanvas("skirmish-cloud", 192, 192)!;
      for (let i = 0; i < 14; i++) {
        const way = i * 2.4,
          far = i ? 16 + ((i * 37) % 30) : 0;
        const [x, y, r] = [
          96 + Math.cos(way) * far,
          96 + Math.sin(way) * far,
          34 + ((i * 53) % 20),
        ];
        const lump = made.context.createRadialGradient(x, y, 0, x, y, r);
        lump.addColorStop(0, "rgba(255,255,255,0.4)");
        lump.addColorStop(0.5, "rgba(255,255,255,0.2)");
        lump.addColorStop(1, "rgba(255,255,255,0)");
        made.context.fillStyle = lump;
        made.context.fillRect(0, 0, 192, 192);
      }
      made.refresh();
    }
  }
  private puff(p: Omit<Puff, "turn">) {
    this.puffs.push({ ...p, turn: this.random() * 360 });
  }
  private at(s: Spot): Point {
    const p = this.map.project(s);
    return { x: p.x, y: p.y - s.z * this.map.pixelsPerMetre };
  }
  private spread(by: number) {
    return (this.random() - 0.5) * 2 * by;
  }

  glow(at: Spot, r: number, color: number, life: number, alpha = 1, floor = false) {
    this.glows.push({ ...at, r, color, life, alpha, floor, age: 0 });
  }
  /** A gun going off, from the end of the barrel along where it points. */
  muzzle(at: Spot, toward: Point, big: number) {
    const [dx, dy] = unit(at, toward);
    this.glow(at, 1.1 * big, COLORS.flash, 70);
    this.glow({ ...at, z: 0 }, 3.4 * big, 0xff9a48, 95, 0.5, true);
    this.lines.push({
      a: at,
      b: { x: at.x + dx * 0.55 * big, y: at.y + dy * 0.55 * big, z: at.z },
      age: 0,
      life: 55,
      width: 0.17 * big,
      color: 0xfff1c9,
    });
    for (let i = 0; i < 3; i++)
      this.puff({
        x: at.x + dx * (0.2 + i * 0.16),
        y: at.y + dy * (0.2 + i * 0.16),
        z: at.z,
        age: -i * 18,
        life: 420 + i * 90,
        from: 0.05,
        to: 0.24 * big,
        color: COLORS.smoke,
        alpha: 0.4,
      });
  }
  casing(at: Spot, side: Point) {
    this.bits.push({
      ...at,
      vx: side.x * 1.6 + this.spread(0.5),
      vy: side.y * 1.6 + this.spread(0.5),
      vz: 2.4 + this.random(),
      age: 0,
      life: 4000,
      size: 0.045,
      color: COLORS.brass,
      kind: "casing",
    });
  }
  /** One round, drawn as the streak it leaves. */
  tracer(a: Spot, b: Spot, color: number, life: number, width = 0.05) {
    this.lines.push({ a, b, age: 0, life, width, color });
  }
  blood(at: Spot, toward: Point, much: number) {
    const n = Math.round(7 + much * 15);
    for (let i = 0; i < n; i++) {
      const speed = 1 + this.random() * (2.2 + much * 2.4);
      this.bits.push({
        ...at,
        vx: toward.x * speed + this.spread(0.9),
        vy: toward.y * speed + this.spread(0.9),
        vz: 0.4 + this.random() * 2.4,
        age: 0,
        life: 2600,
        size: 0.03 + this.random() * 0.055,
        color: COLORS.blood,
        kind: "blood",
      });
    }
    this.puff({
      ...at,
      age: 0,
      life: 230,
      from: 0.08,
      to: 0.3 + much * 0.3,
      color: 0xb0202c,
      alpha: 0.85,
    });
  }
  pool(at: Point) {
    for (let i = 0; i < 5; i++)
      this.marks.push({
        x: at.x + this.spread(0.3),
        y: at.y + this.spread(0.3),
        r: 0.16 + this.random() * 0.24,
        color: 0x6d0e16,
        alpha: 0.62,
        flat: 0.56,
        turn: this.random() * 3,
      });
  }
  /** What comes off something that has been hit instead of somebody. */
  chips(at: Spot, color: number, n: number, hard: boolean) {
    for (let i = 0; i < n; i++) {
      const speed = 1 + this.random() * 3;
      const way = this.random() * Math.PI * 2;
      this.bits.push({
        ...at,
        vx: Math.cos(way) * speed,
        vy: Math.sin(way) * speed,
        vz: 1 + this.random() * 3,
        age: 0,
        life: hard ? 380 : 2400,
        size: hard ? 0.03 : 0.04 + this.random() * 0.06,
        color,
        kind: hard ? "spark" : "chip",
      });
    }
    if (hard) this.glow(at, 0.5, COLORS.spark, 90, 0.9);
    this.puff({
      ...at,
      age: 0,
      life: 480,
      from: 0.1,
      to: 0.55,
      color: COLORS.smoke,
      alpha: 0.45,
    });
  }
  blast(at: Point, radius: number) {
    const middle = { ...at, z: 0.35 };
    this.glow(middle, radius * 1.9, 0xfff0d0, 150);
    this.glow({ ...at, z: 0 }, radius * 3.6, 0xff7a2c, 620, 0.85, true);
    this.glow({ ...at, z: 0.9 }, radius * 1.5, 0xff6a1c, 480, 0.8);
    const cloud = (n: number, wide: number, make: (i: number) => Partial<Puff>) => {
      for (let i = 0; i < n; i++) {
        const way = this.random() * Math.PI * 2,
          far = this.random() ** 0.7 * radius * wide;
        this.puff({
          x: at.x + Math.cos(way) * far,
          y: at.y + Math.sin(way) * far,
          z: 0.2 + this.random() * 1.6,
          age: 0,
          life: 400,
          from: 0.5,
          to: 1.4,
          color: 0xffffff,
          alpha: 1,
          ...make(i),
        });
      }
    };
    // Smoke first, so the fire is in front of it.
    cloud(15, 0.85, (i) => ({
      age: -60 - this.random() * 160,
      life: 800 + this.random() * 1000,
      from: 0.7,
      to: 1.7 + this.random() * 1.1,
      color: i % 3 ? 0x2a2529 : 0x5b4a42,
      alpha: 0.4,
    }));
    cloud(16, 0.5, (i) => ({
      age: -this.random() * 70,
      life: 260 + this.random() * 260,
      from: 0.5,
      to: 1.3 + this.random() * 0.7,
      color: [0xffd27a, 0xff8a2a, 0xe8481a][i % 3]!,
      alpha: 1,
      hot: true,
    }));
    this.chips(middle, 0xffb45c, 34, true);
    this.chips(middle, 0x4a4148, 26, false);
    for (let i = 0; i < 16; i++) {
      const way = this.random() * Math.PI * 2,
        far = this.random() ** 0.6 * radius * 0.75;
      this.marks.push({
        x: at.x + Math.cos(way) * far,
        y: at.y + Math.sin(way) * far,
        r: 0.4 + this.random() * 0.6,
        color: COLORS.scorch,
        alpha: 0.2,
        flat: 0.56,
        turn: way,
      });
    }
  }
  dust(at: Point, much = 1) {
    for (let i = 0; i < 5; i++)
      this.puff({
        x: at.x + this.spread(0.45),
        y: at.y + this.spread(0.45),
        z: 0.08,
        age: -i * 14,
        life: 520,
        from: 0.12,
        to: 0.5 * much,
        color: 0x8b8791,
        alpha: 0.34,
      });
  }

  step(ms: number) {
    const s = ms / 1000;
    this.bits = this.bits.filter((b) => {
      b.age += ms;
      b.vz -= GRAVITY * s;
      b.x += b.vx * s;
      b.y += b.vy * s;
      b.z += b.vz * s;
      if (b.z <= 0 && b.vz < 0) {
        if (b.kind === "blood") {
          this.marks.push({
            x: b.x,
            y: b.y,
            r: b.size * (1.5 + this.random() * 1.6),
            color: 0x7a1019,
            alpha: 0.7,
            flat: 0.52,
            turn: 0,
          });
          return false;
        }
        if (b.kind === "spark") return false;
        b.z = 0;
        b.vz = Math.abs(b.vz) > 1.4 ? -b.vz * 0.34 : 0;
        b.vx *= 0.42;
        b.vy *= 0.42;
        if (!b.vz) {
          this.marks.push({
            x: b.x,
            y: b.y,
            r: b.size,
            color: b.color,
            alpha: 0.95,
            flat: 0.5,
            turn: this.random() * 3,
          });
          return false;
        }
      }
      return b.age < b.life;
    });
    // The oldest marks go first: a long fight must not slow the board down.
    if (this.marks.length > 420) this.marks.splice(0, this.marks.length - 420);
    const older = <T extends { age: number; life: number }>(list: T[]) =>
      list.filter((x) => (x.age += ms) < x.life);
    this.puffs = older(this.puffs);
    this.lines = older(this.lines);
    this.glows = older(this.glows);
  }

  draw() {
    const { pixelsPerMetre: m } = this.map;
    this.floor.clear();
    for (const k of this.marks) {
      const p = this.map.project(k);
      this.floor
        .fillStyle(k.color, k.alpha)
        .fillEllipse(p.x, p.y, k.r * 2 * m, k.r * 2 * m * k.flat);
    }
    this.over.clear();
    this.bright.clear();
    for (const b of this.bits) {
      const at = this.at(b);
      if (b.kind === "spark") {
        const back = this.at({
          x: b.x - b.vx * 0.035,
          y: b.y - b.vy * 0.035,
          z: b.z - b.vz * 0.035,
        });
        this.bright
          .lineStyle(b.size * m, b.color, 1 - b.age / b.life)
          .lineBetween(back.x, back.y, at.x, at.y);
      } else this.over.fillStyle(b.color, 0.95).fillCircle(at.x, at.y, b.size * m);
    }
    for (const l of this.lines) {
      const t = l.age / l.life;
      const a = this.at(l.a),
        b = this.at(l.b);
      // The tail burns off first, so it reads as going somewhere.
      const tail = Math.min(1, t * 1.25);
      const head = Math.min(1, l.life > 100 ? t * 1.6 + 0.12 : 1);
      const from = { x: a.x + (b.x - a.x) * tail, y: a.y + (b.y - a.y) * tail };
      const to = { x: a.x + (b.x - a.x) * head, y: a.y + (b.y - a.y) * head };
      this.bright.lineStyle(l.width * 3 * m, l.color, 0.22 * (1 - t));
      this.bright.lineBetween(from.x, from.y, to.x, to.y);
      this.bright.lineStyle(l.width * m, 0xffffff, 1 - t * 0.6);
      this.bright.lineBetween(from.x, from.y, to.x, to.y);
    }
    const { scene, depth } = this.board;
    while (this.clouds.length < this.puffs.length)
      this.clouds.push(scene.add.image(0, 0, "skirmish-cloud").setDepth(depth.over));
    for (const [i, cloud] of this.clouds.entries()) {
      const p = this.puffs[i];
      cloud.setVisible(!!p && p.age >= 0);
      if (!p || p.age < 0) continue;
      const t = p.age / p.life,
        at = this.at({ ...p, z: p.z + t * 0.6 });
      const r = (p.from + (p.to - p.from) * (1 - (1 - t) ** 2)) * m;
      cloud
        .setPosition(at.x, at.y)
        .setDisplaySize(r * 2.7, r * 2.7)
        .setAngle(p.turn + t * 30)
        .setTint(p.color)
        .setBlendMode(p.hot ? "ADD" : "NORMAL")
        .setDepth(depth.over + (p.hot ? 1 : 0))
        .setAlpha(p.alpha * (1 - t) ** 1.2);
    }
    while (this.lamps.length < this.glows.length)
      this.lamps.push(scene.add.image(0, 0, "skirmish-glow").setBlendMode("ADD"));
    for (const [i, lamp] of this.lamps.entries()) {
      const g = this.glows[i];
      lamp.setVisible(!!g);
      if (!g) continue;
      const at = this.at(g);
      const fade = (1 - g.age / g.life) ** 1.3;
      lamp
        .setPosition(at.x, at.y)
        .setDisplaySize(g.r * 2 * m, g.r * 2 * m * (g.floor ? 0.56 : 1))
        .setTint(g.color)
        .setAlpha(g.alpha * fade * (this.calm() ? 0.45 : 1))
        .setDepth(g.floor ? depth.floor : depth.over + 2);
    }
  }
}
export function unit(a: Point, b: Point): [number, number] {
  const far = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return [(b.x - a.x) / far, (b.y - a.y) / far];
}
