/** The floors of a named place. Each is laid on the saved room it belongs to, at world
 * scale, and stays quiet enough for the movement squares drawn on top of it. */
import type { Point, Rect, SceneZone } from "@/engine";
import { mix, shade, veil, type FloorFinish, type PlaceLook } from "./placeLook";
import { fillMaterial, groundBasis, type MaterialSet } from "./surfaceMaterials";

type Project = (p: Point) => Point;
const pick = (a: number, b: number) => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Which of a place's floors a saved room takes. */
export function floorFor(look: PlaceLook, zone: Pick<SceneZone, "id" | "kind">): FloorFinish {
  const { main, lounge, back, dance, stage, work } = look.floor;
  if (zone.kind === "seating") return lounge;
  if (zone.kind === "dance") return dance ?? main;
  if (zone.kind === "performance") return stage ?? lounge;
  if (zone.kind === "workspace" || zone.kind === "meeting") return work ?? main;
  // The store room behind the bar is nobody's idea of the place.
  if ((zone.kind === "service" && zone.id !== "bar") || zone.kind === "workbay")
    return back ?? { finish: "concrete", color: mix(main.color, "#4c5052", 0.65) };
  return main;
}

/** What years of nobody cleaning leave on a floor. */
export function paintRoomWear(
  ctx: CanvasRenderingContext2D,
  project: Project,
  zones: readonly SceneZone[],
  state: "kept" | "worn" | "filthy" | "ruined",
  seed: number,
) {
  const stains = { kept: 0, worn: 1, filthy: 5, ruined: 6 }[state];
  const { origin, u, v } = groundBasis(project);
  for (const [k, { rect: r }] of zones.filter((z) => z.kind !== "doorway").entries()) {
    const n = (i: number) => pick(seed + k * 31, i);
    ctx.save();
    ctx.transform(u.x, u.y, v.x, v.y, origin.x, origin.y);
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.width, r.height);
    ctx.clip();
    for (let i = 0; i < stains; i++) {
      const x = r.x + n(i * 5) * r.width;
      const y = r.y + n(i * 5 + 1) * r.height;
      // A few overlapping spills, so that it is nobody's perfect circle.
      for (let j = 0; j < 4; j++) {
        ctx.beginPath();
        ctx.ellipse(
          x + (n(i * 5 + j * 7 + 2) - 0.5) * 0.8,
          y + (n(i * 5 + j * 7 + 3) - 0.5) * 0.8,
          0.2 + n(i + j * 11) * 0.45,
          0.15 + n(i + j * 13) * 0.35,
          n(i + j) * 3,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = "rgba(24,18,10,.17)";
        ctx.fill();
      }
    }
    // Plaster off the walls, where they have started to go.
    for (let i = 0; state === "ruined" && i < 26; i++) {
      const along = n(i + 90);
      const size = 0.05 + n(i + 130) * 0.13;
      const [x, y] =
        i % 2
          ? [r.x + along * r.width, r.y + r.height - 0.15 - n(i + 170) * 0.7]
          : [r.x + 0.1 + n(i + 170) * 0.7, r.y + along * r.height];
      ctx.fillStyle = "rgba(0,0,0,.4)";
      ctx.fillRect(x + 0.03, y + 0.03, size, size * 0.8);
      ctx.fillStyle = i % 3 ? "#8b867a" : "#6f6a60";
      ctx.fillRect(x, y, size, size * 0.8);
    }
    ctx.restore();
  }
}

/** Fine grout, brass inserts and seams still belong to the room painter. */
export function floorGrain(finish: FloorFinish["finish"]) {
  switch (finish) {
    case "marble":
    case "mosaic":
      return "veined";
    case "rink":
    case "boards":
      return "ash";
    case "plate":
      return "tread";
    case "tile":
    case "check":
    case "lit":
    case "concrete":
    case "flags":
      return "aggregate";
    case "carpet":
    case "tatami":
      return undefined;
  }
}

export function paintRoomFloor(
  ctx: CanvasRenderingContext2D,
  project: Project,
  r: Rect,
  floor: FloorFinish,
  look: PlaceLook,
  materials: MaterialSet,
) {
  const { finish, color } = floor;
  const second = floor.second ?? shade(color, 0.7);
  const soft = finish === "carpet" || finish === "tatami";
  const timber = finish === "boards" || finish === "rink";
  const corners = [
    { x: r.x, y: r.y },
    { x: r.x + r.width, y: r.y },
    { x: r.x + r.width, y: r.y + r.height },
    { x: r.x, y: r.y + r.height },
  ].map(project);
  const basis = groundBasis(project);
  const grain = floorGrain(finish);
  const key = grain && materials[grain] ? grain : null;
  // Sealed tile only catches a trace of grain. Rough pours, oiled boards
  // and veined stone still read distinctly at the full-room zoom.
  const grainStrength =
    finish === "tile" || finish === "check" || finish === "lit"
      ? 0.24
      : timber
        ? 0.55
        : finish === "concrete"
          ? 0.63
          : 0.72;
  const oldStrength = finish === "marble" || finish === "lit" ? 0.16 : soft ? 0.28 : 0.4;
  if (
    !fillMaterial(ctx, materials, corners, {
      key:
        key ??
        (finish === "plate"
          ? "painted-metal"
          : soft || timber
            ? "painted-render"
            : "facade-concrete"),
      basis: key === "ash" && r.height > r.width ? { ...basis, u: basis.v, v: basis.u } : basis,
      target: color,
      strength: key ? grainStrength : oldStrength,
    })
  ) {
    ctx.beginPath();
    corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  const { origin, u, v } = basis;
  ctx.save();
  ctx.transform(u.x, u.y, v.x, v.y, origin.x, origin.y);
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
  const fill = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  /** Laid from world zero, so a pattern runs on through a doorway. */
  const grid = (
    size: number,
    draw: (x: number, y: number, i: number, j: number) => void,
    deep = size,
  ) => {
    for (let i = Math.floor(r.x / size); i * size < r.x + r.width; i++)
      for (let j = Math.floor(r.y / deep); j * deep < r.y + r.height; j++)
        draw(i * size, j * deep, i, j);
  };
  const joints = (size: number, c = "#080a1238", w = 0.018) =>
    grid(size, (x, y) => {
      fill(x, y, size, w, c);
      fill(x, y, w, size, c);
    });
  switch (finish) {
    case "boards":
    case "rink": {
      const wide = finish === "rink" ? 0.16 : 0.24;
      const along = r.height > r.width;
      const length = along ? r.height : r.width,
        across = along ? r.width : r.height;
      ctx.save();
      if (along) ctx.transform(0, 1, 1, 0, r.x, r.y);
      else ctx.translate(r.x, r.y);
      // In a home each painted metre arrives separately. Lay the boards
      // from a common datum across all the metres, even after a repaint.
      const ox = along ? r.y : r.x,
        oy = along ? r.x : r.y;
      ctx.translate(-ox, -oy);
      for (let row = Math.floor(oy / wide); row * wide < oy + across; row++) {
        const offset = pick(row, 3) * 2.4;
        const first = Math.floor((ox + offset) / 2.4) * 2.4 - offset;
        for (let x = first; x < ox + length; x += 2.4) {
          const n = pick(row, Math.round(x * 5));
          fill(
            x,
            row * wide,
            2.4,
            wide,
            n > 0.5 ? veil("#fff0d2", (n - 0.5) * 0.17) : veil("#0a0604", (0.5 - n) * 0.5),
          );
          fill(x, row * wide, 0.016, wide, "#0a060470");
          fill(x + 0.017, row * wide, 0.009, wide, "#ffeaba30");
          if (finish === "boards") {
            // A knot, with the grain curling back around it.
            if (n > 0.78) {
              ctx.save();
              ctx.translate(x + 0.32 + n * 1.05, row * wide + wide * 0.61);
              ctx.scale(2.65, 1);
              for (const radius of [0.014, 0.024, 0.041]) {
                ctx.beginPath();
                ctx.arc(0, 0, radius, 0.35, 6.17);
                ctx.lineWidth = radius === 0.014 ? 0.02 : 0.005;
                ctx.strokeStyle = "#14080648";
                ctx.stroke();
              }
              ctx.restore();
            }
            for (const dy of [0.055, wide - 0.055]) {
              fill(x + 0.048, row * wide + dy, 0.019, 0.018, "#190d0960");
              fill(x + 0.048, row * wide + dy, 0.012, 0.006, "#fff2d558");
            }
          }
          if (finish === "boards")
            for (let k = 0; k < 2; k++)
              fill(
                x + 0.2 + pick(k, row) * 1.4,
                row * wide + 0.06 + k * 0.08,
                0.5,
                0.009,
                "#0a06042b",
              );
        }
        fill(ox, row * wide, length, 0.014, "#0a060466");
        fill(ox, row * wide + 0.015, length, 0.009, "#ffefd027");
      }
      ctx.translate(ox, oy);
      if (finish === "rink") {
        // The track: two worn lines round the floor, inside its own edge.
        for (const [inset, c, w] of [
          [0.7, second, 0.1],
          [Math.min(length, across) * 0.36, "#f4ecd8", 0.06],
        ] as const) {
          ctx.beginPath();
          const x = inset,
            y = inset,
            w2 = length - inset * 2,
            h2 = across - inset * 2,
            round = Math.min(w2, h2) / 2;
          if (h2 <= 0 || w2 <= 0) continue;
          ctx.moveTo(x + round, y);
          ctx.arcTo(x + w2, y, x + w2, y + h2, round);
          ctx.arcTo(x + w2, y + h2, x, y + h2, round);
          ctx.arcTo(x, y + h2, x, y, round);
          ctx.arcTo(x, y, x + w2, y, round);
          ctx.closePath();
          ctx.strokeStyle = veil(c, 0.62);
          ctx.lineWidth = w;
          ctx.stroke();
        }
      }
      ctx.restore();
      break;
    }
    case "tile":
      grid(0.5, (x, y, i, j) => {
        const n = pick(i, j);
        fill(
          x,
          y,
          0.5,
          0.5,
          n > 0.5 ? veil("#ffffff", (n - 0.5) * 0.1) : veil("#05070c", (0.5 - n) * 0.2),
        );
      });
      joints(0.5);
      grid(0.5, (x, y) => {
        fill(x + 0.019, y + 0.019, 0.48, 0.009, "#faf9ff40");
        fill(x + 0.019, y + 0.019, 0.009, 0.48, "#faf9ff29");
      });
      break;
    case "check":
      grid(0.5, (x, y, i, j) => {
        if ((i + j) % 2) fill(x, y, 0.5, 0.5, veil(second, 0.8));
        if (pick(i, j) > 0.88) fill(x + 0.06, y + 0.08, 0.3, 0.2, "#0906051f");
      });
      joints(0.5, "#08060530", 0.012);
      break;
    case "marble":
      if (!key)
        grid(2, (x, y, i, j) => {
          for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            const at = pick(i * 3 + k, j) * 2;
            ctx.moveTo(x + at, y);
            ctx.bezierCurveTo(
              x + at - 0.5,
              y + 0.7,
              x + at + 0.6,
              y + 1.1,
              x + at - 0.2 + k * 0.3,
              y + 2,
            );
            ctx.strokeStyle = veil(k ? second : mix(color, "#ffffff", 0.6), k ? 0.3 : 0.24);
            ctx.lineWidth = 0.02 + pick(k, i) * 0.03;
            ctx.stroke();
          }
        });
      grid(1, (x, y, i, j) => {
        // A small dark key-stone at every meeting of four slabs.
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        fill(-0.09, -0.09, 0.18, 0.18, veil(second, 0.62));
        ctx.restore();
        if ((i + j) % 2) fill(x, y, 1, 1, "#0000000f");
      });
      joints(1, "#08080e2e", 0.012);
      break;
    case "mosaic":
      grid(0.6, (x, y, i, j) => {
        ctx.save();
        ctx.translate(x + 0.3, y + 0.3);
        ctx.rotate(Math.PI / 4);
        fill(-0.17, -0.17, 0.34, 0.34, veil(second, 0.66));
        fill(-0.1, -0.1, 0.2, 0.2, veil(mix(color, "#fff2d8", 0.3), 0.7));
        fill(-0.045, -0.045, 0.09, 0.09, veil((i + j) % 2 ? look.walls.trim : second, 0.72));
        ctx.restore();
      });
      joints(0.6, "#0a080633", 0.016);
      break;
    case "flags":
      grid(1.1, (x, y, i, j) => {
        const cut = 0.35 + pick(i, j) * 0.4;
        for (const [a, w] of [
          [0, cut],
          [cut, 1.1 - cut],
        ] as const) {
          const n = pick(i * 2 + a, j);
          fill(
            x + a + 0.02,
            y + 0.02,
            w - 0.04,
            1.06,
            n > 0.5 ? veil("#ffffff", (n - 0.5) * 0.14) : veil("#000000", (0.5 - n) * 0.3),
          );
          fill(x + a, y, 0.03, 1.1, "#05060a66");
        }
        fill(x, y, 1.1, 0.03, "#05060a66");
      });
      break;
    case "plate":
      if (!key)
        grid(0.22, (x, y, i, j) => {
          ctx.save();
          ctx.translate(x + 0.11, y + 0.11);
          ctx.rotate((i + j) % 2 ? Math.PI / 4 : -Math.PI / 4);
          fill(-0.06, -0.012, 0.12, 0.024, "#e2e8ea26");
          fill(-0.06, 0.012, 0.12, 0.014, "#00000033");
          ctx.restore();
        });
      grid(2.2, (x, y, i, j) => {
        const n = pick(i, j);
        fill(x, y, 2.2, 2.2, n < 0.32 ? "#05142c1a" : n > 0.8 ? "#e3994e13" : "#02111a08");
        fill(x + 0.025, y + 0.025, 2.15, 0.016, "#e9edff4e");
        fill(x + 0.025, y + 0.025, 0.018, 2.15, "#f2f9ff28");
        fill(x, y + 2.125, 2.2, 0.063, "#120b1044");
        for (const a of [0.095, 2.11]) {
          for (const b of [0.09, 1.1, 2.11]) {
            for (const [dy, size, ink] of [
              [0, 0.052, "#131420a6"],
              [0.007, 0.037, "#fff5de70"],
              [-0.003, 0.024, "#151a23dd"],
            ] as const) {
              ctx.fillStyle = ink;
              ctx.beginPath();
              ctx.arc(x + a, y + b + dy, size, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        for (let k = 0; k < 7; k++) {
          const u = pick(i + k + 7, j);
          fill(x + 0.18 + u * 1.7, y + 0.03, 0.01 + u * 0.028, 0.02 + u * u * 0.18, "#4f251956");
        }
      });
      joints(2.2, "#05080ca0", 0.032);
      break;
    case "tatami":
      grid(
        0.95,
        (x, y, i, j) => {
          fill(x, y, 0.95, 1.9, (i + j) % 2 ? "#ffffff0d" : "#0000000f");
          for (let k = 0.08; k < 0.95; k += 0.09) fill(x + k, y, 0.012, 1.9, "#2c2a1220");
          fill(x, y, 0.045, 1.9, "#2a2418a0");
          fill(x, y, 0.95, 0.02, "#2a24186b");
        },
        1.9,
      );
      break;
    case "carpet": {
      const pale = mix(color, "#fff0dc", 0.25);
      grid(0.8, (x, y, i, j) => {
        if ((i + j) % 2) return;
        ctx.save();
        ctx.translate(x + 0.4, y + 0.4);
        ctx.rotate(Math.PI / 4);
        fill(-0.1, -0.1, 0.2, 0.2, veil(pale, 0.1));
        ctx.restore();
      });
      for (const [inset, c, a] of [
        [0.22, look.walls.trim, 0.24],
        [0.34, pale, 0.13],
      ] as const) {
        ctx.strokeStyle = veil(c, a);
        ctx.lineWidth = 0.05;
        ctx.strokeRect(r.x + inset, r.y + inset, r.width - inset * 2, r.height - inset * 2);
      }
      break;
    }
    case "lit": {
      const [a, b] = look.stage ?? [look.walls.trim, look.door];
      ctx.save();
      ctx.translate(r.x + r.width / 2, r.y + r.height / 2);
      ctx.rotate(Math.PI / 4);
      const reach = Math.max(r.width, r.height);
      for (let i = -reach; i <= reach; i++)
        for (let j = -reach; j <= reach; j++) {
          const n = Math.cos(3 * i + 24 * j);
          fill(
            i * 0.84,
            j * 0.84,
            0.79,
            0.79,
            n > 0.55 ? veil(a, 0.24) : n < -0.42 ? "#0508144d" : veil(b, 0.15),
          );
        }
      ctx.restore();
      edgeLights(r, a, b, fill, ctx);
      break;
    }
    case "concrete":
      joints(2.6, "#07090c4a", 0.025);
      for (let i = 0; i < Math.ceil((r.width * r.height) / 9); i++) {
        const x = r.x + pick(i, 1) * r.width,
          y = r.y + pick(i, 2) * r.height;
        ctx.beginPath();
        ctx.ellipse(x, y, 0.3 + pick(i, 3) * 0.5, 0.2 + pick(i, 4) * 0.3, i, 0, Math.PI * 2);
        ctx.fillStyle = i % 3 ? "#0a090817" : "#fff4e00c";
        ctx.fill();
      }
      break;
  }
  // Dry wear, registered to the floor like every other interior.
  const marks = Math.min(100, Math.ceil(r.width * r.height * 1.8) + 3);
  for (let i = 0; i < marks; i++) {
    const x = r.x + pick(17 * i + r.x, r.y) * r.width,
      y = r.y + pick(19 * i + r.y, 1 + r.x) * r.height;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((pick(i, x) - 0.5) * 1.8);
    const n = pick(x, y);
    fill(0, 0, 0.13 + n * 0.43, 0.015, i % 3 ? "#08080f20" : "#fff0dc16");
    if (!soft && n > 0.65) {
      fill(0.02, 0.015, n * 0.26, 0.009, "#fffadb34");
      fill(0.18, 0.035, n * 0.14, 0.01, "#0a05052b");
    }
    ctx.restore();
  }
  ctx.restore();
}

/** Light set into the two long sides of a floor made to dance on. */
function edgeLights(
  r: Rect,
  a: string,
  b: string,
  fill: (x: number, y: number, w: number, h: number, c: string) => void,
  ctx: CanvasRenderingContext2D,
) {
  const tall = r.height > r.width;
  const length = tall ? r.height : r.width,
    width = tall ? r.width : r.height;
  ctx.save();
  ctx.translate(r.x, r.y);
  if (tall) ctx.transform(0, 1, 1, 0, 0, 0);
  for (const side of [0, 1]) {
    ctx.save();
    if (side) ctx.transform(1, 0, 0, -1, 0, width);
    const tint = side ? b : a;
    const glow = ctx.createLinearGradient(0, 0.25, 0, 1.8);
    glow.addColorStop(0, veil(tint, 0.38));
    glow.addColorStop(1, veil(tint, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0.25, length, 1.55);
    fill(0, 0.14, length, 0.17, "#0b0b18");
    for (let i = 0; i < length; i += 2) {
      fill(i + 0.08, 0.18, 1.84, 0.085, tint);
      fill(i + 0.08, 0.18, 1.84, 0.025, "#edeef5");
    }
    ctx.restore();
  }
  ctx.restore();
}

/** A rug under the seating, clear of the walls. */
export function paintRug(
  ctx: CanvasRenderingContext2D,
  project: Project,
  r: Rect,
  look: PlaceLook,
) {
  if (!look.rug || r.width < 4 || r.height < 4) return;
  const { origin, u, v } = groundBasis(project);
  const box = { x: r.x + 0.8, y: r.y + 0.8, width: r.width - 1.6, height: r.height - 1.6 };
  ctx.save();
  ctx.transform(u.x, u.y, v.x, v.y, origin.x, origin.y);
  const band = (inset: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(box.x + inset, box.y + inset, box.width - inset * 2, box.height - inset * 2);
  };
  const gold = shade(look.walls.trim, 0.72);
  band(0, shade(look.rug, 0.62));
  band(0.12, gold);
  band(0.18, shade(look.rug, 0.78));
  band(0.5, gold);
  band(0.55, look.rug);
  ctx.beginPath();
  ctx.rect(box.x + 0.55, box.y + 0.55, box.width - 1.1, box.height - 1.1);
  ctx.clip();
  for (let x = box.x + 0.9; x < box.x + box.width; x += 0.9)
    for (let y = box.y + 0.9; y < box.y + box.height; y += 0.9) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = veil(gold, 0.5);
      ctx.fillRect(-0.16, -0.16, 0.32, 0.32);
      ctx.fillStyle = shade(look.rug, 0.6);
      ctx.fillRect(-0.09, -0.09, 0.18, 0.18);
      ctx.restore();
    }
  ctx.restore();
}

/** Where people stand at a counter: a worn runner for customers, a rubber mat for staff. */
export function paintWorkFloor(
  ctx: CanvasRenderingContext2D,
  project: Project,
  zone: SceneZone,
  look: PlaceLook,
) {
  const r = zone.rect;
  const { origin, u, v } = groundBasis(project);
  ctx.save();
  ctx.transform(u.x, u.y, v.x, v.y, origin.x, origin.y);
  if (zone.floorUse === "staff") {
    ctx.fillStyle = "#14171ca8";
    ctx.fillRect(r.x + 0.2, r.y + 0.35, r.width - 0.4, r.height - 0.7);
    ctx.fillStyle = "#3b414780";
    for (let x = r.x + 0.3; x < r.x + r.width - 0.25; x += 0.18)
      ctx.fillRect(x, r.y + 0.42, 0.05, r.height - 0.84);
  } else {
    ctx.strokeStyle = veil(look.walls.trim, 0.2);
    ctx.lineWidth = 0.05;
    ctx.strokeRect(r.x + 0.12, r.y + 0.12, r.width - 0.24, r.height - 0.24);
  }
  ctx.restore();
}
