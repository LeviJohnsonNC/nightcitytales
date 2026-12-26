/** Fittings painted into the two-metre sections. Nothing crosses the
 * join between halves of a vehicle. Damage still takes that half away. */
import type { Point } from "@/engine";
import { waybill, stencil } from "./cargoDetails";
import { pens, type OutdoorKit } from "./outdoorPropArt";

/** An anodised facing. Clip the reflection and fasteners to its four corners. */
export function panel(kit: OutdoorKit, o: Point, u: Point, v: Point, glass = false) {
  const c = kit.ctx;
  c.save();
  c.transform((u.x - o.x) / 96, (u.y - o.y) / 96, (v.x - o.x) / 72, (v.y - o.y) / 72, o.x, o.y);
  c.beginPath();
  c.rect(0, 0, 96, 72);
  c.clip();
  const g = c.createLinearGradient(0, 0, 94, 27);
  g.addColorStop(0, "#1015239c");
  g.addColorStop(0.22, "#ffe0aa25");
  g.addColorStop(0.3, "#c5dcff4a");
  g.addColorStop(0.4, "#99badd0e");
  g.addColorStop(0.84, "#13162755");
  g.addColorStop(1, "#030b16b6");
  c.fillStyle = g;
  c.fillRect(0, 0, 96, 72);
  for (let y = 7; y < 72; y += glass ? 6 : 14) {
    c.fillStyle = glass ? "#10233332" : "#06112466";
    c.fillRect(0, y, 96, 1);
    c.fillStyle = "#dae6fd42";
    c.fillRect(0, y + 1, 96, 0.9);
  }
  if (glass) {
    c.transform(1, 0, -0.59, 1, 0, 0);
    c.fillStyle = "#bdefff48";
    c.fillRect(57, 0, 16, 72);
    c.fillRect(76, 0, 4, 72);
  } else {
    c.strokeStyle = "#152331bc";
    c.lineWidth = 3;
    c.strokeRect(0, 0, 96, 72);
    for (const x of [4, 92])
      for (const y of [4, 35, 68]) {
        c.fillStyle = "#10192b";
        c.fillRect(x - 1.5, y - 1.5, 3, 3);
        c.fillStyle = "#efdfbf";
        c.fillRect(x - 1.5, y - 1.5, 3, 1);
      }
  }
  c.restore();
}

/** Work lights, tied-down stores, taped windows and a battered steel bumper. */
export function vanTrim(kit: OutdoorKit, end: "cab" | "box", broken: boolean) {
  const { at, rotation, ctx } = kit;
  const { line, box, sheet, fill, disc, poly } = pens(kit);
  const cab = end === "cab";
  const f = 0.15;
  const hub = cab ? 0.62 : 0.6;
  sheet(f, () => {
    // Inboard brake disc and lug nuts, with a narrow tyre wall.
    disc(hub, 0.32, 0.258, "#31303a");
    disc(hub, 0.32, 0.235, "#0f141f");
    disc(hub, 0.32, 0.188, "#8f9a99");
    disc(hub, 0.32, 0.121, "#29333a");
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      disc(hub + 0.083 * Math.cos(a), 0.32 + 0.083 * Math.sin(a), 0.019, "#bbc3c1");
    }
    fill(0.1, 0.72, 0.92, 0.05, "#1a2830");
    fill(0.1, 0.77, 0.92, 0.016, "#91acb2");
    for (let j = 0; j < 3; j++) fill(0.9, 0.57 + 0.038 * j, 0.1, 0.021, "#141d2a");
    if (cab) {
      fill(0.18, 0.88, 0.78, 0.12, "#c96f36");
      fill(0.18, 1, 0.78, 0.055, "#d79850");
      fill(1.16, 0.52, 0.64, 0.24, "#12193760");
      stencil(ctx, 1.19, 0.55, 0.5, false);
      fill(1.22, 1.26, 0.53, 0.016, "#8ddad3");
      if (broken) fill(1.18, 1.43, 0.4, 0.06, "#080d11");
    } else {
      fill(0.16, 1.68, 0.96, 0.08, "#25313d");
      for (let i = 0; i < 5; i++) fill(0.37, 1.19 + i * 0.089, 0.61, 0.018, "#42232bc2");
      waybill(ctx, 1.31, 0.6, 0.318, true);
      fill(1.2, 1.23, 0.49, 0.028, "#e3ba7b");
    }
  });
  if (cab) {
    // Twin bonnet vents and the reflection of the sky in the windscreen.
    for (const y of [0.36, 1.14]) {
      box([0.26, 0.62], [y, y + 0.5], [1.06, 1.08], "#212e37");
      for (let k = 0; k < 5; k++)
        line(
          [at(0.29 + 0.07 * k, y + 0.02, 1.1), at(0.29 + 0.07 * k, y + 0.48, 1.1)],
          "#58717b",
          1.6,
        );
    }
    if (rotation === 90) {
      poly(
        [at(0.75, 0.2, 1.1), at(0.75, 1.8, 1.1), at(1.1, 1.8, 1.92), at(1.1, 0.2, 1.92)],
        "#233347",
      );
      panel(kit, at(0.75, 0.2, 1.1), at(0.75, 1.8, 1.1), at(1.1, 0.2, 1.92), true);
      for (const y of [0.46, 1.2])
        line([at(0.81, y, 1.22), at(0.93, y + 0.34, 1.47)], "#131621", 1.8);
      for (const z of [0.42, 0.51, 0.84, 0.93])
        line([at(0.135, 0.26, z), at(0.135, 1.74, z)], "#15222d", 3);
    }
    // The case is strapped through the rack.
    for (const y of [0.59, 1.35])
      line(
        [at(1.27, y, 1.98), at(1.28, y, 2.19), at(1.9, y, 2.19), at(1.92, y, 1.98)],
        "#302b29",
        3,
      );
    for (let i = 0; i < 4; i++)
      box(
        [1.12, 1.2],
        [0.3 + i * 0.39, 0.56 + i * 0.39],
        [1.98, 2.05],
        broken ? "#6d614d" : "#ffe0a4",
      );
    box([1.04, 1.17], [0.025, 0.12], [1.19, 1.32], "#1a2130");
  } else {
    if (rotation === 0) {
      panel(kit, at(1.92, 0.16, 0.3), at(1.92, 1.84, 0.3), at(1.92, 0.16, 1.96));
      for (const y of [0.28, 0.72]) line([at(1.95, y, 0.4), at(1.95, y, 1.94)], "#95a093", 3);
      for (let k = 0; k < 6; k++)
        line([at(1.95, 0.28, 0.56 + k * 0.248), at(1.95, 0.72, 0.56 + k * 0.248)], "#c4c5aa", 2.3);
      for (const y of [0.24, 1.62]) {
        line([at(1.94, y, 0.38), at(1.94, y, 0.75)], "#20232c", 8);
        line([at(1.94, y, 0.41), at(1.94, y, 0.72)], broken ? "#722724" : "#fb4536", 4);
      }
      for (let i = 0; i < 5; i++)
        line([at(1.94, 1, 1.3 + i * 0.068), at(1.94, 1.65, 1.3 + i * 0.068)], "#172332", 2);
      box([1.89, 1.99], [0.19, 1.76], [0.22, 0.35], "#242e39");
    }
    panel(kit, at(0.12, 0.4, 2.05), at(1.1, 0.4, 2.05), at(0.12, 1.6, 2.05), true);
    for (let i = 0; i < 5; i++)
      line([at(0.12, 0.4 + i * 0.3, 2.05), at(1.1, 0.4 + i * 0.3, 2.05)], "#89acc3", 1);
    for (const [x, y, z] of [
      [1.26, 0.5, 2.32],
      [1.26, 1, 2.22],
    ] as const) {
      box([x + 0.08, x + 0.25], [y + 0.17, y + 0.21], [z, z + 0.05], "#1b2930");
      line(
        [at(x + 0.25, y, z - 0.22), at(x + 0.25, y, z), at(x + 0.25, y + 0.38, z)],
        "#251c22",
        3.5,
      );
    }
    for (const y of [0.34, 1.63])
      line([at(0.05, y, 1.99), at(0.05, y, 2.12), at(1.86, y, 2.12), at(1.86, y, 2)], "#28313a", 4);
  }
}
