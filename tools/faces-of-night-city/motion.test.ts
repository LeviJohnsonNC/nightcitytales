import { readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { loops } from "../creator/fixerLoops";
import { fps } from "./encode";
import type { SupportedTake } from "./neck";
import type { Surface, Vec } from "./stage";
import { takes } from "./takes";

const files = (folder: string) =>
  readdirSync("public/images/" + folder)
    .filter((f) => f.endsWith(".webm"))
    .sort();

it("covers the shipped performances and both crops of each fixer", () => {
  expect(files("faces-of-night-city")).toEqual(
    Object.keys(takes)
      .map((k) => k + ".webm")
      .sort(),
  );
  expect(files("creator")).toEqual(
    Object.keys(loops)
      .flatMap((k) => ["fixer-" + k + ".webm", "fixer-" + k + "-face.webm"])
      .sort(),
  );
});

function at(surface: Surface, time: number) {
  const { move } = surface.rig(time);
  return (x: number, y: number) => {
    const p: Vec = [x, y, surface.depth(x, y)];
    return move ? move(p) : p;
  };
}

const distance = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function deformation(take: SupportedTake) {
  const [x, jaw, collar, width] = take.neck;
  const i = take.surfaces.findIndex((s) => s.name === "head");
  const span = collar - jaw;
  let stretch = 0,
    lengthChange = 0;
  for (let k = 0; k < Math.ceil(take.seconds * fps); k++) {
    const neck = at(take.surfaces[i - 1]!, k / fps);
    const face = at(take.surfaces[i]!, k / fps);
    lengthChange = Math.max(
      lengthChange,
      Math.abs(distance(face(x, jaw), neck(x, collar)) / span - 1),
    );
    // Follow the paint down both sides of the throat and the centre.
    // The endpoints alone miss local pinching under the jaw.
    for (const u of [x - 0.38 * width, x, x + 0.38 * width]) {
      const step = span / 12;
      let previous = neck(u, jaw);
      for (let j = 1; j <= 12; j++) {
        const point = neck(u, jaw + j * step);
        stretch = Math.max(stretch, Math.abs(distance(previous, point) / step - 1));
        previous = point;
      }
    }
  }
  return { stretch, lengthChange };
}

it("keeps the throat anchored across each turn and lean", () => {
  for (const [id, take] of [...Object.entries(takes), ...Object.entries(loops)]) {
    const { stretch, lengthChange } = deformation(take);
    expect(stretch, id).toBeLessThan(0.13);
    expect(lengthChange, id).toBeLessThan(0.15);
  }
});

it.each(Object.entries(loops))(
  "%s moves through the cut with matching position, velocity, light and detail",
  (_, take) => {
    const end = take.seconds;
    expect(Number.isInteger(end * fps)).toBe(true);
    const dt = 0.0001;
    let travel = 0,
      seam = 0,
      speedChange = 0;
    for (const s of take.surfaces) {
      const first = s.rig(0);
      const last = s.rig(end);
      const past = at(s, end - dt),
        future = at(s, dt);
      const start = at(s, 0),
        finish = at(s, end);
      for (let y = 8; y < 682; y += 28)
        for (let x = 8; x < 512; x += 28) {
          const p: Vec = [x, y, s.depth(x, y)];
          const a = start(x, y),
            b = finish(x, y),
            before = past(x, y),
            after = future(x, y);
          const l = first.light?.(p, a) ?? [0, 0, 0],
            r = last.light?.(p, b) ?? [0, 0, 0];
          for (const k of [0, 1, 2] as const) {
            seam = Math.max(seam, Math.abs(a[k] - b[k]), Math.abs(l[k] - r[k]));
            speedChange = Math.max(
              speedChange,
              Math.abs(after[k] - a[k] - (b[k] - before[k])) / dt,
            );
          }
          if (s.name === "head") travel = Math.max(travel, distance(before, after) / (2 * dt));
        }
      if (first.detail || last.detail) {
        const a = Buffer.alloc(1024 * 1366 * 3, 128),
          b = Buffer.from(a);
        first.detail?.(a, 1024);
        last.detail?.(b, 1024);
        expect(a.equals(b), s.name).toBe(true);
      }
    }
    expect(seam).toBeLessThan(1e-7);
    expect(speedChange).toBeLessThan(0.01);
    expect(travel).toBeGreaterThan(0.1);
  },
);
