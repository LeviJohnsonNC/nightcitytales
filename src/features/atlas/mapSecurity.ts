import { cityCells, GRID_HEIGHT, GRID_WIDTH } from "@/engine/cityGrid";
import { DISTRICTS, isCombatZone, type District } from "@/engine/geography";
import { effectiveRungs } from "@/engine/placeIntel";
import { districtProfile } from "@/engine/places";
import type { PlaceState } from "@/engine/placeState";

import { placeOnMap } from "./mapWarp";
import { MAP_HEIGHT, MAP_WIDTH, type View } from "./scene/camera";

// Public atlas designations, not a risk score. New Westbrook has both NCPD
// coverage and a combat zone designation, so the latter takes precedence.
export const coverage = {
  city: { label: "NCPD", color: "#40dcff" },
  local: { label: "Other security", color: "#b095ff" },
  nominal: { label: "NCPD in theory", color: "#ffc54a" },
  combat: { label: "Combat zone", color: "#ff527e" },
};

export type Coverage = (typeof coverage)[keyof typeof coverage];
export function coverageOf(district: District) {
  if (isCombatZone(district.key)) return coverage.combat;
  if (district.security === "NCPD (in theory)") return coverage.nominal;
  return district.security === "NCPD" ? coverage.city : coverage.local;
}

export function districtSecurity(
  district: District,
  places: Record<string, PlaceState>,
  localExpert: number,
) {
  // Knowledge about the whole district can come from any one of its venues.
  // Several first visits do not add up to familiarity with a single address.
  const best = Math.max(0, ...district.locations.map(({ key }) => places[key]?.visits ?? 0));
  const known = effectiveRungs(best, localExpert);
  const profile = districtProfile(district.key);
  const provider = district.security || "No listed provider";
  const title = profile?.combatZone ? "Combat zone · " + provider : provider;
  const text = [];
  if (profile && known.includes("law")) text.push("Response · " + profile.response.label);
  if (district.gangs.length && known.includes("who"))
    text.push("Turf · " + district.gangs.join(", "));
  return { title, detail: text.join(" / ") };
}

// The model's decorative surfaces drift away from the actual atlas around
// the docks and the island. Project the same warped *engine* grid on both
// maps. Build its pixels only while Security is requested, never on camera
// motion. No model, image download, or WebGL context is needed for this.
export const fieldWidth = GRID_WIDTH * 2;
export const fieldHeight = GRID_HEIGHT * 2;

// Cache district ownership separately from the ink. A search can change
// the palette several times per second without warping the city again.
let footprint: Uint8Array | undefined;
function districtPixels() {
  const field = new Uint8Array(fieldWidth * fieldHeight);
  const ids = new Map(DISTRICTS.map((d, i) => [d.key, i + 1]));
  for (const { x, y, district } of cityCells()) {
    const id = ids.get(district);
    if (!id) continue;
    const pos = placeOnMap(x, y);
    const u = Math.round((pos.left * fieldWidth) / 100);
    const v = Math.round((pos.top * fieldHeight) / 100);
    // Cover the varying local scale of the warp.
    for (let j = v - 1; j <= v + 1; j++) {
      for (let i = u - 1; i <= u + 1; i++) {
        if (i < 0 || j < 0 || i >= fieldWidth || j >= fieldHeight) continue;
        field[j * fieldWidth + i] = id;
      }
    }
  }
  return field;
}

export function securityField(districts?: ReadonlySet<string>) {
  const pixels = (footprint ??= districtPixels());
  const colors = [
    0,
    ...DISTRICTS.map((d) =>
      !districts || districts.has(d.key) ? parseInt(coverageOf(d).color.slice(1), 16) : 0,
    ),
  ];
  const field = new Uint8ClampedArray(pixels.length * 4);
  for (let i = 0; i < pixels.length; i++) {
    const color = colors[pixels[i]!];
    if (!color) continue;
    const offset = i * 4;
    field[offset] = color >> 16;
    field[offset + 1] = (color >> 8) & 255;
    field[offset + 2] = color & 255;
    // Narrow diagonal gaps leave the street grid legible on the print.
    field[offset + 3] = ((i % fieldWidth) + Math.floor(i / fieldWidth)) % 8 < 2 ? 124 : 255;
  }
  return field;
}

/** Convert the camera's projection to a CSS plane. In homogeneous space
 * each pixel step is linear, even with part of the city behind the eye. */
export function fieldMatrix(view: View) {
  const x = view.center[0],
    z = view.center[2];
  const dx = MAP_WIDTH / fieldWidth,
    dz = MAP_HEIGHT / fieldHeight;
  const origin = view.project({ x, z });
  function step(a: number, b: number) {
    const p = view.project({ x: x + a, z: z + b });
    return [
      p.x * p.depth - origin.x * origin.depth,
      p.y * p.depth - origin.y * origin.depth,
      0,
      p.depth - origin.depth,
    ];
  }
  const across = step(dx, 0),
    down = step(0, dz);
  const offset = [origin.x * origin.depth, origin.y * origin.depth, 0, origin.depth].map(
    (o, i) => o - (fieldWidth / 2 + x / dx) * across[i]! - (fieldHeight / 2 + z / dz) * down[i]!,
  );
  return [...across, ...down, 0, 0, 1, 0, ...offset];
}
