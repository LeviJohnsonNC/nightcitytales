/** What the floor says while the player is making up their mind: how far they can go, what
 * is worth hiding behind when they get there, and what everybody else is about to do. */
import type Phaser from "phaser";
import { centreOf, coverDestroyed, type Point, type Tile } from "@/engine";
import {
  SKIRMISH,
  isPanel,
  type Plan,
  type ShieldLevel,
  type Side,
  type Skirmish,
} from "@/engine/skirmish";
import type { battlefieldProjection } from "@/features/play/battlefieldProjection";
import { squaresOutline } from "./outline";

type Shielded = { side: Side; level: Exclude<ShieldLevel, "none"> };
export type PlanView = {
  /** Whoever is being told what to do. */
  by: string;
  /** Squares a single action reaches, and the ones it takes the whole turn to get to. */
  near: Tile[];
  far: Tile[];
  /** Quiet while a gun or a grenade is up. */
  quiet: boolean;
  going: { path: Tile[]; actions: number; shields: Shielded[]; open: string[] } | null;
  plans: Plan[];
  /** Powered cabinets still present in this room. */
  powered: string[];
  /** Whose plan the player is looking at. */
  focus: string | null;
  /** From the player to whoever they are pointing at, where there is a shot. */
  line: { from: Point; to: Point; clear: boolean } | null;
  target: { id: string; shields: Shielded[]; clear: boolean } | null;
  blast: { at: Tile; radius: number; ok: boolean } | null;
  /** What is hidden in the room, for whoever hid it. */
  stash: Tile | null;
  /** Where they still think the player is, and everywhere somebody would see otherwise. */
  ghost: Tile | null;
  eyes: Tile[];
  /** Where whatever is being pointed could go, which of those it is over, and everything it
   * would cross to get there. */
  spots: Tile[];
  spot: Tile | null;
  lane: Tile[] | null;
  /** What would come of using something: where, on whom, and what else it would take. */
  rig: {
    tiles: Tile[];
    pieces: string[];
    people: string[];
    ok: boolean;
    /** Where it would be shot from. */
    from: Tile | null;
    /** Pushed over, rather than shot. */
    dir: boolean;
  } | null;
  /** What is burning and will go up, and whether that is before the player's next turn. */
  fuses: { id: string; pieces: string[]; tiles: Tile[]; now: boolean }[];
  /** Where fire would go, and everybody besides whoever it is pointed at who would have some of
   * what comes out. */
  spray: Tile[];
  caught: string[];
};
/** How far a hatched line drops for each metre along, to come out slanting on the screen. */
const SLANT = 0.268;
const FIRE = 0xff8a34;
const GAS = 0xd2ca4e,
  SMOKE = 0xb4b8c2;
type Pen = Phaser.GameObjects.Graphics;
export type PlanFloor = { paint: Pen; over: Pen; map: ReturnType<typeof battlefieldProjection> };

/** Only a melee attack the forecast actually puts on the player. A gunner
 * moving closer is also called "close", but has no strike to show. */
export const meleeRisk = (plan: Plan) =>
  plan.targetId === "you" && (plan.kind === "strike" || plan.kind === "bash");

const MELEE = 0xff9946;
const CYAN = 0x5ff0ff,
  AMBER = 0xffbe5c,
  RED = 0xff4d4d,
  VENOM = 0xff5df5,
  VIOLET = 0xa78bff,
  GREEN = 0x5dffa0,
  STEEL = 0xa9b4c4,
  INK = 0x04090d;

export function drawPlan(
  { paint, over, map }: PlanFloor,
  view: PlanView | null,
  state: Skirmish,
  /** Pixels of the screen to a metre, so that a line is as thick at any distance. */
  scale: number,
  now: number,
  /** The end of the gun, and what it is on, once it is up. */
  sights: readonly [Point & { z: number }, Point & { z: number }] | null = null,
) {
  paint.clear();
  over.clear();
  const px = map.pixelsPerMetre / scale;
  const at = (p: Point, up = 0): Point => {
    const q = map.project(p);
    return { x: q.x, y: q.y - up * map.pixelsPerMetre };
  };
  const shape = (pen: Pen, points: Point[], color: number, fill: number, line: number, w = 1.4) => {
    if (fill) {
      pen.fillStyle(color, fill).beginPath();
      points.forEach((p, i) => (i ? pen.lineTo(p.x, p.y) : pen.moveTo(p.x, p.y)));
      pen.closePath().fillPath();
    }
    if (line) {
      pen.lineStyle(w * px, color, line).beginPath();
      points.forEach((p, i) => (i ? pen.lineTo(p.x, p.y) : pen.moveTo(p.x, p.y)));
      pen.closePath().strokePath();
    }
  };
  // The scenery atlas is immutable. A barricade can appear or be shot
  // apart at any moment, including the first frame of a resumed fight.
  for (const panel of state.arena.cover ?? []) {
    if (!isPanel(panel.id)) continue;
    const { x, y } = panel.rect;
    const point = (a: number, b: number, z: number) => at({ x: x + a, y: y + b }, z);
    const top = (x1: number, x2: number, y1: number, y2: number, h: number, color: number) =>
      shape(
        paint,
        [point(x1, y1, h), point(x2, y1, h), point(x2, y2, h), point(x1, y2, h)],
        color,
        1,
        0,
      );
    if (coverDestroyed(panel, state.cover)) {
      top(0.2, 1.8, 0.6, 1.36, 0.02, 0x394349);
      top(0.2, 0.8, 0.63, 0.73, 0.03, 0xa66d32);
      continue;
    }
    for (const leg of [0.22, 1.62]) top(leg, leg + 0.16, 0.34, 1.67, 0.04, 0x84989b);
    const strip = (l: number, r: number, b: number, t: number, color: number) =>
      shape(
        paint,
        [point(l, 1.15, b), point(r, 1.15, b), point(r, 1.15, t), point(l, 1.15, t)],
        color,
        1,
        0,
      );
    strip(0.08, 1.92, 0.05, 1.08, 0x0d1824);
    strip(0.14, 1.86, 0.12, 0.96, 0x15636c);
    strip(0.13, 1.87, 0.85, 0.99, 0xffae39);
    strip(0.28, 0.68, 0.27, 0.71, 0xf9e6c2);
    for (const height of [0.35, 0.52, 0.69]) strip(0.85, 1.65, height, height + 0.04, 0xa5dfda);
    top(0.08, 1.92, 0.85, 1.15, 1.08, 0x7dded5);
    if (state.cover[panel.id]) strip(1.18, 1.36, 0.4, 0.64, INK);
  }
  const square = (t: Tile, inset = 0.06) => {
    const [x, y] = [t.col * 2 + inset, t.row * 2 + inset];
    const w = 2 - inset * 2;
    return [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + w },
      { x, y: y + w },
    ].map((p) => at(p));
  };
  const dashes = (pen: Pen, points: Point[], color: number, alpha: number, w: number, flow = 0) => {
    const [on, off] = [0.42, 0.3];
    let left = -((flow * 1.1) % (on + off));
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      const long = Math.hypot(b.x - a.x, b.y - a.y);
      const spot = (d: number) =>
        at({ x: a.x + ((b.x - a.x) * d) / long, y: a.y + ((b.y - a.y) * d) / long });
      while (left < long) {
        const [from, to] = [Math.max(0, left), Math.min(long, left + on)];
        if (to > from) {
          const [p, q] = [spot(from), spot(to)];
          pen.lineStyle((w + 2) * px, INK, alpha * 0.5).lineBetween(p.x, p.y, q.x, q.y);
          pen.lineStyle(w * px, color, alpha).lineBetween(p.x, p.y, q.x, q.y);
        }
        left += on + off;
      }
      left -= long;
    }
  };
  const ring = (pen: Pen, p: Point, r: number, color: number, alpha: number, w = 2) => {
    const q = at(p),
      m = map.pixelsPerMetre;
    pen.lineStyle(w * px, color, alpha).strokeEllipse(q.x, q.y, r * 2.449 * m, r * 1.414 * m);
  };
  /** Something to hide behind, stood up on the edge of the square it covers. */
  const shield = (t: Tile, s: Shielded, color: number, alpha: number) => {
    const c = centreOf(t);
    const [ox, oy] = [s.side.col * 0.92, s.side.row * 0.92];
    const [wx, wy] = [s.side.row ? 0.78 : 0, s.side.col ? 0.78 : 0];
    const high = s.level === "full" ? 1.75 : 0.85;
    const [a, b] = [
      { x: c.x + ox - wx, y: c.y + oy - wy },
      { x: c.x + ox + wx, y: c.y + oy + wy },
    ];
    shape(over, [at(a, 0.05), at(b, 0.05), at(b, high), at(a, high)], color, alpha * 0.3, alpha, 2);
  };

  const loud = view?.quiet ? 0.35 : 1;
  const breath = 0.5 + 0.5 * Math.sin(now / 420);
  /** The four corners of something standing about, and the middle of it. */
  const foot = (id: string) => {
    const piece = state.arena.cover?.find((c) => c.id === id);
    if (!piece) return null;
    const { x, y, width, height } = piece.rect;
    return [
      { x, y },
      { x: x + width, y },
      { x: x + width, y: y + height },
      { x, y: y + height },
    ].map((p) => at(p));
  };
  const middleOf = (id: string) => {
    const rect = state.arena.cover?.find((c) => c.id === id)?.rect;
    return rect && { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  };
  /** Whatever this is about, where it can be pointed at. */
  const aim = (state: Skirmish, view: PlanView) => {
    const { goal } = state;
    if (goal?.now !== "on" || state.outcome) return;
    const pin = (p: Point, up: number, color: number) => {
      const top = at(p, up + breath * 0.12);
      const w = 0.2 * map.pixelsPerMetre;
      over
        .fillStyle(INK, 0.85)
        .fillTriangle(
          ...([top.x - w * 1.35, top.y - w * 1.55, top.x + w * 1.35, top.y - w * 1.55] as const),
          ...([top.x, top.y + w * 0.35] as const),
        );
      over
        .fillStyle(color, 1)
        .fillTriangle(
          ...([top.x - w, top.y - w * 1.3, top.x + w, top.y - w * 1.3, top.x, top.y] as const),
        );
    };
    if (goal.work) {
      const corners = foot(goal.work.coverId);
      const middle = middleOf(goal.work.coverId);
      if (corners && middle) {
        shape(paint, corners, GREEN, 0.2 + breath * 0.14, 1, 2.8);
        ring(paint, middle, 1.5 + breath * 0.14, GREEN, 0.7, 2.2);
        pin(middle, 1.75, GREEN);
      }
    }
    if (goal.kind === "out" && state.exit) {
      for (const t of state.exit.tiles)
        shape(paint, square(t), GREEN, 0.18 + breath * 0.12, 0.9, 2.2);
      const [first] = state.exit.tiles;
      if (first) pin(centreOf(first), 1.9, GREEN);
    }
    if (goal.kind === "catch") {
      shape(paint, square(state.door), AMBER, 0.16 + breath * 0.12, 0.95, 2.4);
      const who = state.fighters[goal.who ?? ""];
      if (who && !who.down)
        ring(paint, centreOf(who.tile), 0.72, AMBER, view.quiet ? 0.5 : 0.95, 3);
    }
  };
  /** Squares nobody should be on: hatched, with a hard edge round all of them together. */
  const danger = (tiles: readonly Tile[], color: number, alpha: number) => {
    for (const t of tiles) {
      shape(paint, square(t, 0), color, (0.1 + breath * 0.07) * alpha, 0);
      // Slanting across the screen, and running on from one square to the next.
      const [x, y] = [t.col * 2, t.row * 2];
      paint.lineStyle(1.4 * px, color, 0.4 * alpha);
      for (let c = Math.ceil((y + SLANT * x) / 0.8) * 0.8; c < y + 2 + SLANT * (x + 2); c += 0.8) {
        const from = Math.max(x, (c - y - 2) / SLANT),
          to = Math.min(x + 2, (c - y) / SLANT);
        const [a, b] = [at({ x: from, y: c - SLANT * from }), at({ x: to, y: c - SLANT * to })];
        paint.lineBetween(a.x, a.y, b.x, b.y);
      }
    }
    for (const [a, b] of squaresOutline([...tiles])) {
      const [p, q] = [at(a), at(b)];
      paint.lineStyle(2.2 * px, color, (0.65 + breath * 0.35) * alpha);
      paint.lineBetween(p.x, p.y, q.x, q.y);
    }
  };
  // What is about to come down on the floor, for as long as it is about to, whoever's turn it is.
  for (const o of state.omens ?? []) {
    const by = state.fighters[o.by];
    if (!by || by.down) continue;
    danger(o.tiles, RED, 1);
    const c = centreOf(o.at);
    const beat = 1 - ((now / 900) % 1);
    ring(paint, c, 0.35, RED, 0.95, 2.6);
    ring(paint, c, 0.35 + beat * 2.1, RED, 0.85 * (1 - beat * 0.7), 2.4);
    if (o.what === "leap") {
      // Up, over, and down on it.
      const from = centreOf(by.tile);
      const high = 1.6 + Math.hypot(c.x - from.x, c.y - from.y) * 0.1;
      const arc = Array.from({ length: 25 }, (_, i) => {
        const t = i / 24;
        return at(
          { x: from.x + (c.x - from.x) * t, y: from.y + (c.y - from.y) * t },
          4 * high * t * (1 - t),
        );
      });
      const shift = Math.floor(now / 90) % 3;
      arc.slice(1).forEach((q, i) => {
        if ((i + 3 - shift) % 3 === 2) return;
        over.lineStyle(2.4 * px, RED, 0.75).lineBetween(arc[i]!.x, arc[i]!.y, q.x, q.y);
      });
    }
  }
  if (!view) return;
  aim(state, view);

  for (const [tiles, color, fill, line] of [
    [view.far, AMBER, 0.035, 0.4],
    [view.near, CYAN, 0.075, 0.75],
  ] as const) {
    for (const t of tiles) shape(paint, square(t, 0), color, fill * loud, 0);
    const all = color === AMBER ? [...view.near, ...view.far] : tiles;
    for (const [a, b] of squaresOutline(all)) {
      const [p, q] = [at(a), at(b)];
      paint.lineStyle(1.6 * px, color, line * loud).lineBetween(p.x, p.y, q.x, q.y);
    }
  }

  // Out of sight: where that would end, and where they are all looking instead.
  for (const t of view.eyes) shape(paint, square(t, 0.16), RED, 0.13 * loud, 0.32 * loud, 1.2);
  if (view.ghost) {
    const c = centreOf(view.ghost);
    ring(paint, c, 0.62, VIOLET, 0.8, 2.4);
    ring(paint, c, 0.2 + ((now / 1500) % 1) * 0.9, VIOLET, 0.7 * (1 - ((now / 1500) % 1)), 2);
  }

  // Where nobody wants to put a foot.
  for (const [a, b] of squaresOutline(state.fires.map((f) => f.tile))) {
    const [p, q] = [at(a), at(b)];
    paint.lineStyle(2 * px, FIRE, 0.55 + breath * 0.3).lineBetween(p.x, p.y, q.x, q.y);
  }
  // Where nothing can be seen through, and where nobody can see.
  for (const { kind, tiles } of state.clouds)
    for (const [a, b] of squaresOutline(tiles)) {
      const [p, q] = [at(a), at(b)];
      const [color, alpha] = kind === "gas" ? [GAS, 0.55 + breath * 0.3] : [SMOKE, 0.5];
      paint.lineStyle(1.6 * px, color, alpha).lineBetween(p.x, p.y, q.x, q.y);
    }
  for (const fuse of view.fuses) danger(fuse.tiles, fuse.now ? RED : AMBER, 0.9);

  // The side of somebody that nothing gets through, for as long as they hold it up.
  for (const f of Object.values(state.fighters)) {
    if (!f.facing || f.down || f.role !== "shield" || f.staggered || f.trouble === "dropped")
      continue;
    const c = centreOf(f.tile);
    const mid = Math.atan2(f.facing.row, f.facing.col);
    const half = (SKIRMISH.tricks.shield.degrees * Math.PI) / 180;
    const arc = (r: number) =>
      Array.from({ length: 17 }, (_, i) => {
        const a = mid - half + (half * 2 * i) / 16;
        return at({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r });
      });
    const [near, far] = [arc(0.95), arc(1.55)];
    shape(paint, [...near, ...[...far].reverse()], CYAN, 0.2 * loud, 0);
    paint.lineStyle(2.4 * px, CYAN, 0.9 * loud).beginPath();
    far.forEach((p, i) => (i ? paint.lineTo(p.x, p.y) : paint.moveTo(p.x, p.y)));
    paint.strokePath();
  }

  // What they mean to do. Whoever the player is looking at is drawn out in full.
  const you = state.fighters[view.by] ?? state.fighters["you"]!;
  const mine = view.going ? view.going.path.at(-1)! : you.tile;
  // The player's four corners are a different silhouette from a destination
  // or an attack circle. Keep a dark keyline against the lighted floor.
  if (!view.quiet && !view.rig) {
    const pad = square(you.tile, 0.22);
    shape(paint, pad, CYAN, 0.13, 0);
    for (const [i, p] of pad.entries()) {
      const toward = (q: Point) => ({ x: p.x + (q.x - p.x) * 0.32, y: p.y + (q.y - p.y) * 0.32 });
      const a = toward(pad[(i + 3) % 4]!),
        b = toward(pad[(i + 1) % 4]!);
      for (const [w, c] of [
        [5, INK],
        [2.4, CYAN],
      ] as const)
        paint
          .lineStyle(w * px, c, 0.96)
          .beginPath()
          .moveTo(a.x, a.y)
          .lineTo(p.x, p.y)
          .lineTo(b.x, b.y)
          .strokePath();
    }
    // A stencil on the cabinet, distinct from the amber action button above
    // it. It says the unit still has power, never that anybody is in range.
    for (const id of view.powered) {
      const middle = middleOf(id);
      if (!middle) continue;
      const p = at(middle, 1.4);
      const u = Math.min(1.2, scale / 25) * px;
      const mark = (x: number, y: number) => ({ x: p.x + x * u, y: p.y + y * u });
      shape(over, [mark(0, -11), mark(10, 0), mark(0, 11), mark(-10, 0)], INK, 0.9, 0);
      shape(
        over,
        [mark(3, -8), mark(-5, 1), mark(-1, 1), mark(-3, 8), mark(5, -1), mark(1, -1)],
        0xc6b8ff,
        1,
        0,
      );
    }
  }
  for (const plan of view.plans) {
    const looked = view.focus === plan.id;
    const melee = meleeRisk(plan);
    const color =
      state.fighters[plan.id]!.side === "you"
        ? CYAN
        : plan.kind === "flee"
          ? state.fighters[plan.id]!.runs
            ? AMBER
            : STEEL
          : plan.kind === "search"
            ? VIOLET
            : state.fighters[plan.id]!.turned
              ? CYAN
              : melee
                ? MELEE
                : RED;
    const after = plan.targetId === view.by ? mine : state.fighters[plan.targetId]!.tile;
    const alpha = (looked ? 1 : view.focus ? 0.18 : 0.5) * (view.quiet && !looked ? 0.4 : 1);
    const end = plan.path.at(-1)!;
    // A sight line and the target's approach can run on top of each
    // other. Keep the sight line alone while the gun is raised.
    if (plan.path.length > 1 && !(sights && looked)) {
      const path = plan.path.map(centreOf);
      const strength = melee && !view.quiet && !view.focus ? 0.95 : alpha;
      dashes(paint, path, color, strength, looked || melee ? 3 : 2, now / 900);
      const last = path.at(-1)!;
      if (melee) {
        // Point down the final segment of the planned path. Never draw a
        // straight shortcut through the cover the fighter has to run round.
        const a = at(path.at(-2)!),
          b = at(last);
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const dx = Math.cos(angle) * px,
          dy = Math.sin(angle) * px;
        const tip = (back: number, side: number) => ({
          x: b.x - back * dx - side * dy,
          y: b.y - back * dy + side * dx,
        });
        for (const k of [0, 8]) {
          const l = tip(k + 6, 7),
            m = tip(k, 0),
            r = tip(k + 6, -7);
          for (const [w, c] of [
            [6, INK],
            [3, color],
          ] as const)
            paint
              .lineStyle(w * px, c, strength)
              .beginPath()
              .moveTo(l.x, l.y)
              .lineTo(m.x, m.y)
              .lineTo(r.x, r.y)
              .strokePath();
        }
      } else {
        ring(paint, last, 0.42, color, alpha, looked ? 3 : 2);
        ring(paint, last, 0.18, color, alpha, 2);
      }
    }
    if (plan.area) {
      // Everywhere what they mean to use would reach.
      danger(plan.area, RED, alpha);
      if (plan.kind === "wreck") {
        const [a, b] = [centreOf(end), middleOf(plan.thing!)];
        if (b) dashes(over, [a, b], RED, alpha * 0.9, looked ? 2.6 : 1.8, now / 420);
      }
    }
    if (plan.breaks) {
      // This will not be here to hide behind.
      const corners = foot(plan.breaks);
      if (corners) {
        shape(paint, corners, RED, 0.2 + breath * 0.16, 0.9 * alpha + 0.1, 2.4);
        const [p, q, r, s] = corners as [Point, Point, Point, Point];
        over.lineStyle(2.2 * px, RED, (0.4 + breath * 0.4) * alpha + 0.15);
        over.lineBetween(p.x, p.y, r.x, r.y).lineBetween(q.x, q.y, s.x, s.y);
      }
    }
    const locked =
      state.arena.key === "skirmish:yard" && state.fighters[plan.id]?.marks === plan.targetId;
    if (!locked && (plan.kind === "mark" || plan.kind === "breach")) {
      // Neither of these does anything yet that a chance could be put on.
      const color = plan.kind === "mark" ? RED : VENOM;
      dashes(
        over,
        [centreOf(end), centreOf(after)],
        color,
        alpha * 0.85,
        looked ? 2.4 : 1.6,
        now / 420,
      );
      ring(paint, centreOf(after), 0.55 + breath * 0.12, color, alpha, 2);
    }
    if (plan.kind === "raise" || plan.kind === "mend") {
      dashes(paint, [centreOf(end), centreOf(after)], GREEN, alpha * 0.9, 2, now / 600);
      ring(paint, centreOf(after), 0.5 + breath * 0.16, GREEN, 0.4 + alpha * 0.6, 2.6);
    }
    if (!locked && plan.odds && !view.target && !view.line && (looked || !view.focus)) {
      const [a, b] = [at(centreOf(end), 1.2), at(centreOf(after), 1.1)];
      over.lineStyle((looked ? 2.4 : 1.2) * px, color, alpha * (0.3 + breath * 0.35));
      over.lineBetween(a.x, a.y, b.x, b.y);
    }
  }

  if (view.going) {
    const { path, actions, shields, open } = view.going;
    const end = path.at(-1)!;
    const color = actions > 1 ? AMBER : CYAN;
    shape(paint, square(end), color, 0.2 + breath * 0.08, 1, 2.4);
    const line = path.map(centreOf).map((p) => at(p));
    for (const [w, c, a] of [
      [6, INK, 0.45],
      [2.8, color, 1],
    ] as const) {
      paint.lineStyle(w * px, c, a).beginPath();
      line.forEach((p, i) => (i ? paint.lineTo(p.x, p.y) : paint.moveTo(p.x, p.y)));
      paint.strokePath();
    }
    for (const s of shields) shield(end, s, CYAN, 0.95);
    // Whoever would have a clean shot at them there.
    for (const id of open) {
      const [a, b] = [at(centreOf(state.fighters[id]!.tile), 1.2), at(centreOf(end), 1)];
      over.lineStyle(2 * px, RED, 0.45 + breath * 0.4).lineBetween(a.x, a.y, b.x, b.y);
    }
  }
  if (view.target) {
    const foe = state.fighters[view.target.id]!;
    ring(paint, centreOf(foe.tile), 0.62, view.target.clear ? AMBER : CYAN, 1, 3);
    ring(paint, centreOf(foe.tile), 0.5 + breath * 0.18, view.target.clear ? AMBER : CYAN, 0.5, 2);
    for (const s of view.target.shields) shield(foe.tile, s, STEEL, 0.85);
  }
  if (view.line) {
    const { from, to } = view.line;
    const [p, q] = sights ?? [
      { ...from, z: 1.3 },
      { ...to, z: 1.2 },
    ];
    const [a, b] = [at(p, p.z), at(q, q.z)];
    const color = view.line.clear ? AMBER : CYAN;
    over.lineStyle(5 * px, INK, 0.35).lineBetween(a.x, a.y, b.x, b.y);
    over.lineStyle(1.8 * px, color, sights ? 0.9 : 0.6).lineBetween(a.x, a.y, b.x, b.y);
    // Running along it, the way it would go.
    const t = (now / 520) % 1;
    const spot = (k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    const [m, n] = [spot(t), spot(Math.min(1, t + 0.09))];
    over.lineStyle(3.2 * px, 0xffffff, 0.8 * (1 - t * 0.4)).lineBetween(m.x, m.y, n.x, n.y);
  }
  if (view.spray.length) danger(view.spray, FIRE, 0.95);
  for (const id of view.caught) {
    const theirs = state.fighters[id]!.side === "them";
    ring(paint, centreOf(state.fighters[id]!.tile), 0.6, theirs ? AMBER : RED, 1, 3);
  }
  if (view.rig) {
    const { tiles, pieces, people, ok, from, dir } = view.rig;
    const color = ok ? AMBER : STEEL;
    danger(tiles, color, ok ? 1 : 0.5);
    for (const id of pieces) {
      const corners = foot(id);
      if (corners) shape(paint, corners, color, 0.26 + breath * 0.12, 1, 2.6);
    }
    for (const id of people) {
      const mine = id === "you" || state.fighters[id]!.side !== "them";
      ring(paint, centreOf(state.fighters[id]!.tile), 0.6, mine ? RED : color, 1, 3);
    }
    const to = middleOf(pieces[0]!);
    if (ok && to && from) {
      const [a, b] = [at(centreOf(from), 1.3), at(to, 0.7)];
      over.lineStyle(5 * px, INK, 0.35).lineBetween(a.x, a.y, b.x, b.y);
      over.lineStyle(1.8 * px, AMBER, 0.7).lineBetween(a.x, a.y, b.x, b.y);
    } else if (ok && dir && to)
      for (const [i, id] of pieces.slice(0, tiles.length).entries()) {
        const [a, b] = [middleOf(id), centreOf(tiles[i]!)];
        if (a) dashes(over, [a, b], AMBER, 1, 3, now / 260);
      }
  }
  if (view.stash) {
    const c = centreOf(view.stash);
    for (const [r, alpha] of [
      [0.5, 0.9],
      [0.75 + breath * 0.3, 0.6 * (1 - breath)],
    ] as const)
      ring(over, c, r, AMBER, alpha, 2.4);
    const top = at(c, 1.5 + breath * 0.12);
    const w = 0.17 * map.pixelsPerMetre;
    over.fillStyle(AMBER, 0.95).beginPath();
    over.moveTo(top.x - w, top.y - w * 1.3).lineTo(top.x + w, top.y - w * 1.3);
    over.lineTo(top.x, top.y).closePath().fillPath();
  }
  for (const t of view.spots) shape(paint, square(t), AMBER, 0.07 + breath * 0.03, 0.5, 1.2);
  if (view.lane) {
    const [first, last] = [view.lane[0]!, view.lane.at(-1)!];
    const y = first.row * 2;
    const lane = [
      { x: last.col * 2, y: y + 0.1 },
      { x: state.arena.extent.width, y: y + 0.1 },
      { x: state.arena.extent.width, y: y + 1.9 },
      { x: last.col * 2, y: y + 1.9 },
    ].map((p) => at(p));
    shape(paint, lane, RED, 0.16 + breath * 0.06, 0.95, 2.4);
    const mid = y + 1;
    dashes(
      paint,
      [
        { x: state.arena.extent.width, y: mid },
        { x: last.col * 2 + 0.4, y: mid },
      ],
      RED,
      0.95,
      3,
      now / 300,
    );
  }
  if (view.spot && !view.lane) {
    const ok = view.spots.some((t) => t.col === view.spot!.col && t.row === view.spot!.row);
    shape(paint, square(view.spot), ok ? AMBER : RED, 0.25, 1, 2.6);
  }
  if (view.blast) {
    const { at: tile, radius, ok } = view.blast;
    const q = at(centreOf(tile)),
      m = map.pixelsPerMetre;
    const color = ok ? AMBER : RED;
    paint.fillStyle(color, 0.13 + breath * 0.05);
    paint.fillEllipse(q.x, q.y, radius * 2.449 * m, radius * 1.414 * m);
    ring(paint, centreOf(tile), radius, color, 0.95, 2.6);
    ring(paint, centreOf(tile), 0.2, color, 0.95, 2.6);
  }
}
