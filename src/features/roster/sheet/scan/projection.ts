import type { Likeness } from "@/engine/likeness";
import type { Implant } from "../saved";
import type { Injury } from "@/engine/skirmish";

// All positions are in millimetres in the atlas frame. Positive x is the
// subject's left, y points up, the nose points down positive z.
export type Point = [number, number, number];
export type Site = { at: Point; yaw: number; span: number };
export type Camera = { target: Point; yaw: number; span: number };
export type Size = { width: number; height: number };
export type Marker = { id: string; itemId: string; category: string; name: string; site: Site };
const tau = 2 * Math.PI;
export const turn = (yaw: number) => yaw - tau * Math.round(yaw / tau);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Same transforms for skin, bones and the implant pick points. */
export function shape(look: Likeness) {
  const broad = { lean: 0.91, regular: 1, athletic: 1.04, broad: 1.13 }[look.build];
  const curved = look.frame === "curved";
  const twist = (y: number) => -0.66 * clamp((y - 1440) / 110, 0, 1);
  const width = (y: number) => {
    const shoulder = clamp(1 - Math.abs(y - 1300) / 260, 0, 1);
    const hip = clamp(1 - Math.abs(y - 925) / 200, 0, 1);
    return (
      (1 + (broad - 1) * clamp((1580 - y) / 240, 0, 1)) *
      (curved ? 1 - 0.13 * shoulder + 0.085 * hip : 1)
    );
  };
  return ([x, y, z]: Point): Point => {
    const angle = twist(y);
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const dx = x * width(y);
    return [c * dx - s * (z + 20), y, s * dx + c * (z + 20) - 20];
  };
}

// Anatomical anchors are illustrative. Never use them for game rules or to
// infer a piece of cyberware that isn't actually installed.
function mount(id: string, category: string, left: boolean, leg: boolean): Site {
  const side = left ? 1 : -1;
  const rear = (at: Point, span = 365, yaw = 0) => ({ at, span, yaw });
  const front = (at: Point, span = 360) => rear(at, span, Math.PI + 0.66);
  const ear = () => rear([side * 82, 1588, -17], 285, -side * 1.57 + 0.66);
  const wrist = () => rear([side * 260, 883, 2], 335, -side * 0.64);
  const hand = () => rear([side * 276, 808, 49], 300, Math.PI + side * 0.3);
  switch (id) {
    case "neural_link":
      return rear([0, 1491, -78], 335, -0.42);
    case "kerenzikov":
    case "sandevistan":
      return rear([0, 1347, -113], 430);
    case "techhair":
      return rear([0, 1712, -6], 325, -0.95);
    case "skinwatch":
    case "biomonitor":
    case "interface_plugs":
      return wrist();
    case "chipware_socket":
    case "braindance_recorder":
    case "emp_threading":
      return ear();
    case "audiovox":
    case "cybersnake":
      return front([0, 1488, 32]);
    case "nasal_filters":
    case "olfactory_boost":
    case "vampyres":
      return front([0, 1564, 83]);
    case "gills":
      return rear([side * 49, 1492, -8], 280, -side * 1.7);
    case "mr_studd":
    case "midnight_lady":
    case "contraceptive_implant":
      return rear([0, 931, 25], 590, Math.PI);
    case "cyberleg":
    case "jump_booster":
      return rear([side * 92, 347, -38], 630, -side * 0.8);
    case "shoulder_cam":
    case "artificial_shoulder_mount":
      return rear([side * 171, 1407, -36], 440, -side * 0.8);
    case "cyberarm":
    case "quick_change_mount":
      return rear([side * 183, 1310, -22], 480, -side * 0.93);
    case "multioptic_mount":
    case "shift_tacts":
      return front([0, 1606, 65], 320);
    case "sensor_array":
      return rear([0, 1610, -114]);
    case "subdermal_grip":
    case "wolvers":
    case "scratchers":
    case "rippers":
    case "big_knucks":
    case "slice_n_dice":
      return hand();
    case "hidden_holster":
    case "subdermal_pocket":
      return rear([side * 124, 968, -7], 500, -side * 1.57);
    case "light_tattoo":
      return rear([side * 114, 1324, -113], 455);
  }
  switch (category) {
    case "cyberlimbs":
      if (id.includes("foot")) return rear([side * 83, 52, 58], 315, -side * 1.84);
      if (id.includes("hand")) return hand();
      return leg
        ? rear([side * 109, 602, 23], 530, Math.PI - side * 0.55)
        : rear([side * 243, 986, -22], 370, -side * 0.9);
    case "cyberaudio":
      return ear();
    case "cyberoptics":
      return front([side * 32, 1593, 62], 265);
    case "neuralware":
      return rear([0, 1542, -82], 365, -0.85);
    case "borgware":
      return rear([0, 1150, -74], 675);
    default:
      return rear([side * 45, 1265, 97], 565, Math.PI + 0.35);
  }
}

/** Injury flags name a region, never a side. Center the eye view and
 * use a representative limb without attributing damage to any implant. */
export function injuryMarker(part: Injury, name: string, look: Likeness): Marker {
  const sites: Record<Injury, Site> = {
    arm: { at: [220, 1168, 0], yaw: -0.52, span: 540 },
    leg: { at: [92, 481, 0], yaw: -0.6, span: 670 },
    eye: { at: [0, 1594, 68], yaw: Math.PI + 0.66, span: 320 },
  };
  const site = sites[part];
  return {
    id: "injury",
    itemId: part,
    category: "injury",
    name,
    site: { ...site, at: shape(look)(site.at) },
  };
}

export function markersFor(items: Implant[], look: Likeness): Marker[] {
  const fit = shape(look);
  return items.map((entry) => {
    const parent = items.find((i) => i.id === entry.foundational_for);
    const site = mount(
      entry.item_id,
      entry.item.category,
      entry.side !== "right",
      parent?.item_id === "cyberleg",
    );
    const name = entry.side ? `${entry.item.name} · ${entry.side}` : entry.item.name;
    return {
      id: entry.id,
      itemId: entry.item_id,
      category: entry.item.category,
      name,
      site: { ...site, at: fit(site.at) },
    };
  });
}

export function wideCamera(markers: Marker[]): Camera {
  const low = Math.min(710, ...markers.map((m) => m.site.at[1]));
  return { yaw: -0.48, span: low < 710 ? 1870 : 1160, target: [0, low < 710 ? 886 : 1220, 0] };
}
export function inspection(site: Site): Camera {
  return { target: site.at, yaw: site.yaw, span: site.span };
}
export function interpolate(from: Camera, to: Camera, t: number): Camera {
  const mix = (a: number, b: number) => a + t * (b - a);
  return {
    yaw: from.yaw + turn(to.yaw - from.yaw) * t,
    span: mix(from.span, to.span),
    target: [
      mix(from.target[0], to.target[0]),
      mix(from.target[1], to.target[1]),
      mix(from.target[2], to.target[2]),
    ],
  };
}

export function projection({ width, height }: Size, { target, yaw, span }: Camera) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const scale = Math.min(height, width / 0.71) / span;
  const [x, y, z] = target;
  const dx = c * x - s * z;
  const dz = s * x + c * z;
  const sx = (2 * scale) / width,
    sy = (2 * scale) / height;
  const matrix = new Float32Array([
    -c * sx,
    0,
    s / 900,
    0,
    0,
    sy,
    0,
    0,
    s * sx,
    0,
    c / 900,
    0,
    dx * sx,
    -y * sy,
    -dz / 900,
    1,
  ]);
  const point = ([px, py, pz]: Point) => ({
    x: width / 2 + scale * (-c * px + s * pz + dx),
    y: height / 2 - scale * (py - y),
  });
  return { matrix, point, scale, c, s };
}
export type View = ReturnType<typeof projection>;

/** Distribute callouts across two rails. The list in the toolbar remains
 * available even when a dense cluster can't fit in this particular viewport. */
export function labelsFor(
  markers: Marker[],
  selected: string | undefined,
  view: View,
  { width, height }: Size,
) {
  const placed = markers
    .map((m) => ({ ...m, ...view.point(m.site.at) }))
    .filter((p) => p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height)
    .sort((a, b) => Number(b.id === selected) - Number(a.id === selected) || a.y - b.y);
  const occupied: number[][] = [[], []];
  const pins: { x: number; y: number }[] = [];
  const gap = width < 480 ? 44 : 49;
  return placed.flatMap((m) => {
    // A socket and its options can occupy exactly the same point. Leave one
    // target here; zooming separates nearby sites and the menu lists them all.
    if (pins.some((p) => Math.hypot(p.x - m.x, p.y - m.y) < 20)) return [];
    const left = m.x < width * 0.39;
    const desired = m.y - (m.y < height * 0.42 ? height * 0.066 : height * 0.041);
    for (let n = 0; n < 7; n++) {
      const y = clamp(desired + Math.ceil(n / 2) * (n % 2 === 0 ? gap : -gap), 26, height - 26);
      for (const rail of [left ? 0 : 1, left ? 1 : 0]) {
        const track = occupied[rail]!;
        if (track.some((other) => Math.abs(other - y) < gap - 0.01)) continue;
        track.push(y);
        pins.push(m);
        return [{ ...m, left: rail === 0, labelY: y }];
      }
    }
    return [];
  });
}
