import {
  add,
  arc,
  bell,
  ease,
  joint,
  spot,
  type Joint,
  type Light,
  type Surface,
  type Vec,
} from "./stage";

type Eye = [x: number, y: number, half: number];
export type Features = {
  eyes: [Eye, Eye];
  jaw: number;
  head: string;
  centre?: [number, number];
  /** Additional geometry worn on the head, e.g. a projecting hat brim. */
  profile?: (x: number, y: number, depth: number) => number;
  fringe?: Surface["fringe"];
  croppedHair?: boolean;
  blinks: number[];
  /** Edge of a physical frame in front of a moving eye. */
  occluded?: (x: number, y: number) => boolean;
  // Position of nose tip and high cheek in this particular sitting.
  nose?: [number, number];
  lip?: [number, number];
};

export type Acting = {
  neck?: Joint;
  turn: Vec;
  shift?: Vec;
  free?: (p: Vec) => number;
  gaze?: number;
  glance?: number;
  mouth?: number;
  lid?: number;
  light?: (p: Vec, q: Vec) => Light;
};

export function blink(t: number, beats: number[]) {
  return Math.max(
    0,
    ...beats.map((peak) => ease(peak - 0.086, peak, t) * ease(peak + 0.138, peak + 0.026, t)),
  );
}

/** The lid closes over the painted eye. Use the skin and brush marks just
 * above the lash line, with a crease and a narrow contact shadow. */
function lids(
  pixels: Buffer,
  w: number,
  eyes: Eye[],
  amount: number,
  tilt: number,
  gaze: number,
  glance: number,
  occluded?: Features["occluded"],
) {
  // Both horizontal shifts and looking up can sample rows we have
  // already painted. Keep the sphere independent of the lid pass.
  const sphere = glance || gaze ? Buffer.from(pixels) : pixels;
  for (const [cx, cy, half] of eyes) {
    const scale = half * 2;
    const color: Light = [0, 0, 0];
    // Match the lid to the local cheek and temple, including reflected light.
    for (let j = 0; j < 6; j++)
      for (let i = -4; i <= 4; i++) {
        const idx =
          (Math.round(cy * 2 + scale * (1.11 + j * 0.069)) * w +
            Math.round(cx * 2 + (i * scale) / 6)) *
          3;
        for (let c = 0; c < 3; c++) color[c] += pixels[idx + c] / 54;
      }
    const co = Math.cos(tilt),
      si = Math.sin(tilt);
    const at = (x: number, y: number) => 3 * (Math.round(y - 0.5) * w + Math.round(x - 0.5));
    // Paint from below, away from the samples above the eye.
    for (let j = Math.ceil(scale * 0.8); j >= -scale * 0.8; j--)
      for (let i = Math.floor(-scale * 1.2); i <= scale * 1.2; i++) {
        const u = (i * co + j * si) / scale;
        const v = (j * co - i * si) / scale;
        if (Math.abs(u) > 1.1 || occluded?.(cx + i / 2, cy + j / 2)) continue;
        const curve = Math.max(0, 1 - u * u);
        const open = -0.51 * curve - 0.08;
        const lower = 0.28 * curve + 0.09;
        const line = open + (lower - open) * amount;
        const strength =
          ease(0, 0.14, amount) *
          ease(1.1, 0.69, Math.abs(u)) *
          ease(open - 0.22, open + 0.07, v) *
          ease(line + 0.16, line - 0.01, v);
        const dest = at(cx * 2 + i, cy * 2 + j);
        const theta = gaze * 0.34;
        const rise = scale * (v * (1 - Math.cos(theta)) + Math.sin(theta) * arc(Math.hypot(u, v)));
        // Inverse projection on the sphere, clipped to the sclera below.
        const angle = (glance * Math.PI) / 180;
        const across =
          scale * (u * (1 - Math.cos(angle)) + Math.sin(angle) * arc(Math.hypot(u, v)));
        const iris = at(cx * 2 + i - across * co, cy * 2 + j - rise - across * si);
        const exposed =
          ease(0.9, 0.56, Math.abs(u)) *
          ease(lower + 0.05, lower - 0.05, v) *
          ease(open, open + 0.1, v);
        const albedo = at(cx * 2 + i, cy * 2 + 1.36 * scale + j * 0.63);
        const crease = at(cx * 2 + i, cy * 2 + i * si - scale * (0.54 * curve + 0.12 - 0.18 * v));
        const shade =
          0.75 +
          0.24 * bell(v - line + 0.29, 0.25) -
          0.71 * bell(v - line + 0.055, 0.107 - 0.045 * ease(15, 30, scale)) -
          0.22 * bell(v - open, 0.13);
        for (let c = 0; c < 3; c++) {
          const k = dest + c;
          const natural = pixels[k] * (1 - exposed) + sphere[iris + c] * exposed;
          const fine = ease(15, 30, scale);
          const ridge = 0.74 + 0.18 * bell(v + 0.05, 0.18) - 0.09 * bell(v + 0.29, 0.028);
          const pigment = 0.2 * pixels[albedo + c] + 0.8 * color[c];
          const texture =
            (0.48 * pixels[crease + c] + 0.42 * pixels[albedo + c] + 0.1 * color[c]) *
            (ridge +
              0.058 * ((Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1) +
              0.027 * Math.sin(i * 0.71 + j * 0.45));
          const skin = (pigment * (1 - fine) + texture * fine) * shade;
          pixels[k] = Math.min(255, Math.max(0, natural * (1 - strength) + strength * skin));
        }
      }
  }
}

/** Local axes follow the line through the eyes, including the sitter's own
 * asymmetry. The brow, nose bridge, sockets, cheekbones and chin are at
 * different depths. Rotations originate just in front of the ears. */
export function head(f: Features, act: (time: number) => Acting): Surface {
  const [[lx, ly], [rx, ry]] = f.eyes;
  const d = Math.hypot(rx - lx, ry - ly);
  const a = Math.atan2(ry - ly, rx - lx),
    co = Math.cos(a),
    si = Math.sin(a);
  const x0 = (lx + rx) / 2,
    y0 = (ly + ry) / 2;
  const [nx, ny] = f.nose ?? [x0 - 0.53 * d * si, y0 + 0.66 * d * co];
  const [ox, oy] = f.centre ?? [x0 - 0.46 * d, y0 + 0.07 * d];
  const eye = (x: number, y: number) =>
    spot(x, y, lx, ly, 0.4 * d, 0.2 * d) + spot(x, y, rx, ry, 0.4 * d, 0.2 * d);
  return {
    name: "head",
    path: f.head,
    fringe: f.fringe,
    step: 1,
    depth(x, y) {
      const u = ((x - x0) * co + (y - y0) * si) / d,
        v = ((y - y0) * co - (x - x0) * si) / d;
      const cranium = arc(Math.hypot((x - ox) / (1.72 * d), (y - oy) / (2.25 * d)));
      const plane = arc(Math.hypot(u / 1.4, v / 2.1));
      const nasal =
        0.32 * spot(x, y, nx, ny, 0.25 * d, 0.28 * d) +
        0.21 * spot(x, y, nx, ny - d * 0.33, 0.17 * d, 0.58 * d);
      const cheek = 0.16 * spot(Math.abs(u), v, 0.72, 0.45, 0.45, 0.35);
      const chin = 0.26 * spot(u, v, 0, 1.42, 0.56, 0.47);
      const z = 54 + d * (0.94 * cranium + 0.5 * plane + nasal + cheek + chin - 0.1 * eye(x, y));
      return f.profile?.(x, y, z) ?? z;
    },
    rig(t) {
      const { neck, turn, shift, mouth = 0, lid = 0, gaze = 0, glance = 0, free, light } = act(t);
      // The skull rocks at the base of the ears, behind the face plane.
      // Move that joint with the shoulders. Applying the pitch in camera
      // space after a leaning torso would give the jaw a second lever.
      const [pitch, yaw, roll] = turn;
      const hinge: Vec = [ox, oy + 0.38 * d, 54 + 0.48 * d];
      const swivel = joint(
        hinge,
        [9 * Math.tanh(pitch / 11), 10 * Math.tanh(yaw / 11), 6 * Math.tanh(roll / 7.5)],
        shift,
      );
      // The portrait's face and coat sit on separate depth layers.
      // Keep that rendering separation out of the length of the neck:
      // carry the pivot with the same point on the shoulder layer.
      const pin = neck?.([hinge[0], hinge[1], 25]);
      const carried = neck?.(hinge);
      const anchor = pin && carried ? add(pin, carried, -1) : undefined;
      const blinked = Math.max(blink(t, f.blinks), lid);
      return {
        move(p) {
          let next = p;
          if (f.lip && mouth) {
            const [x, y] = f.lip;
            const muscle = mouth * spot(p[0], p[1], x, y, d * 0.29, d * 0.39);
            next = add(p, [d * 0.037, -d * 0.059, d * 0.015], muscle);
          }
          const q = swivel(next);
          const hit = neck ? neck(q) : q;
          if (anchor) {
            hit[0] += anchor[0];
            hit[1] += anchor[1];
          }
          if (f.croppedHair && p[1] < 16 && hit[1] > p[1])
            hit[1] = p[1] + (hit[1] - p[1]) * ease(0, 16, p[1]);
          return free ? add(p, [hit[0] - p[0], hit[1] - p[1], hit[2] - p[2]], free(p)) : hit;
        },
        light,
        detail:
          blinked > 0.01 || gaze || glance
            ? (pixels, width) => lids(pixels, width, f.eyes, blinked, a, gaze, glance, f.occluded)
            : undefined,
      };
    },
  };
}

export function set(
  plate?: string,
  light?: (x: number, y: number, seconds: number) => Light,
): Surface {
  return {
    name: "set",
    plate,
    depth: () => -200,
    step: 5,
    rig: (t) => ({ light: light ? ([x, y]) => light(x, y, t) : undefined }),
  };
}
export function chest(
  path: string,
  cx: number,
  shoulder: number,
  move: (t: number) => Joint,
  light?: (x: number, y: number, t: number) => Light,
): Surface {
  return {
    name: "chest",
    path,
    depth: (x, y) => 3 + 22 * arc((x - cx) / 118) + 7 * bell(y - shoulder - 58, 66),
    rig: (t) => {
      const pose = move(t);
      return {
        move: (p) => pose(p, ease(336, shoulder + 18, p[1])),
        light: light ? ([x, y]) => light(x, y, t) : undefined,
      };
    },
  };
}
