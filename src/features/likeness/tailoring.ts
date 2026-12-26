/** The details that change a silhouette. These follow the same bones as
 * the garment. Nothing here adds a weapon, armor plate or implant. */
import { PLACE } from "../play/people/meshFile";
import { BONES, REST, bonesOf } from "../play/people/bones";
import { skeleton } from "../play/people/skeleton";
import type { V } from "../play/people/frames";
import { fingers } from "./fingers";
import { Forge } from "./armor";
import { tau } from "./sculpt";
import type { Equipment } from "./equipment";

type Cut = Pick<Equipment, "layer" | "woman" | "body">;

function collar(b: Forge, { body, layer, woman }: Cut) {
  b.attach("chest");
  const racer = layer === "moto",
    long = layer === "duster",
    formal = layer === "formal";
  const sleeveless = layer === "ribbed" || layer === "clubber";
  if (sleeveless) {
    // Small chain curving over the clavicles. One asymmetric enamel charm.
    const chain: V[] = [
      [-44, -34, 177],
      [-67, 14, 183],
      [-63, 77, 156],
      [-39, 108, 111],
      [7, 120, 77],
      [55, 99, 126],
      [65, 68, 165],
      [62, 12, 183],
      [39, -34, 173],
    ];
    b.flex(7, ([, , z]) => [Math.max(0, Math.min(1, (168 - z) / 90)), 0, 0]);
    b.strand("metal", chain, 2.8, 1, 6);
    b.panel("dark", [7, 121, 61], [12, 4, 20], -3);
    b.panel("metal", [7, 124, 64], [10, 2, 15], -3);
    b.panel("glow", [7, 127, 66], [6, 1, 2], -2);
    b.flex(0);
    return;
  }
  // Keep the chin free when they look down into the gun. Ballistic kit
  // has its own tall edge, a folded neck gasket fits inside it.
  b.band("leather", 77, 73, 160, 32, 2, -0.08);
  b.band("dark", 74, 72, 188, 6, 2);
  b.band("trim", 75, 73, 183, 2, 2);
  if (body && !racer) {
    for (const d of [-1, 1]) {
      b.panel("leather", [d * 54, 56, 158], [20, 18, 21], d * 7);
      b.panel("trim", [d * 55, 75, 168], [13, 2, 3], d * 6);
    }
    return;
  }

  // A lined, flared stand. Return across the top, down the inside and
  // beneath the hem so the lining reads correctly from above and behind.
  const height = long ? 125 : racer ? 116 : formal ? 79 : 94;
  const w = woman ? 109 : 118;
  const cut = formal ? 0.33 : long ? 0.5 : 0.43;
  const edge = (u: number, t: number, offset: number): V => {
    const a = cut + (tau - 2 * cut) * u;
    const c = Math.cos(a),
      s = Math.sin(a);
    const rim = t * (height + 12 - c * (long ? 34 : 24));
    return [
      s * (w - 4 + t * 17 + offset),
      c * (114 + t * 13 + offset) - 8,
      103 + rim - 26 * Math.max(c, 0) - 9 * Math.abs(s),
    ];
  };
  const folds = [
    [0, 3],
    [0.14, 7],
    [0.78, 8],
    [0.95, 6],
    [1, 3],
    [1, -8],
    [0.97, -12],
    [0, -12],
    [0, 3],
  ] as const;
  b.sheet(
    long ? "leather" : "top",
    32,
    8,
    (u, v) => {
      const [t, r] = folds[Math.round(v * 8)]!;
      return edge(u, t, r);
    },
    false,
  );
  b.sheet("dark", 32, 2, (u, v) => edge(1 - u, 0.95 * v, -13), false);
  b.sheet("trim", 32, 1, (u, v) => edge(1 - u, 0.81 + v * 0.036, -13.7), false);
  b.sheet("dark", 32, 1, (u, v) => edge(u, 0.59 + v * 0.33, 10), false);
  b.sheet(formal ? "trim" : "glow", 32, 1, (u, v) => edge(u, 0.77 + v * 0.068, 11), false);
  for (const d of [-1, 1]) {
    const end = d > 0 ? 0 : 1;
    const path = [0, 0.5, 1].map((t) => edge(end, t, -1));
    b.strand("dark", path, [14, 12, 10], 0.8);
    const [x, y, z] = edge(end, 0.78, 12);
    b.panel("metal", [x, y, z], [8, 4, 12], d * 4);
    b.panel("glow", [x, y + 5, z], [5, 2, 7], d * 3);
    if (racer || long) {
      // Back yoke fasteners and light windows.
      for (let k = 0; k < 3; k++) {
        const [x, y, z] = edge(0.5 + d * (0.136 + k * 0.026), 0.39, 12);
        b.panel("dark", [x, y, z], [8, 7, 12], 3 * d);
        b.sheet(
          "trim",
          1,
          1,
          (u, v) => [x + (0.5 - u) * 12, y - 8, z + 12 * (v - 0.5) + 6 * d * (0.5 - u)],
          false,
        );
      }
    }
  }
}

function waist(b: Forge, { body, layer, woman }: Cut) {
  if (body || layer === "duster") return;
  const vest = layer === "ribbed" || layer === "clubber";
  const w = vest ? (woman ? 143 : 138) : woman ? 166 : 184,
    h = vest ? 116 : 140;
  b.attach("pelvis");
  const strap = (u: number, v: number, r: number): V => {
    const a = u * tau;
    return [
      (w + r) * Math.sin(a),
      (h + r) * Math.cos(a),
      80 + v * 42 + (vest ? 10 : 14) * Math.sin(a) - 7 * Math.cos(a),
    ];
  };
  b.sheet("leather", 36, 4, (u, v) => strap(u, v, v === 0 || v === 1 ? -16 : 3));
  b.sheet("dark", 36, 1, (u, v) => strap(u, 0.32 + v * 0.51, 5));
  const x = vest ? 20 : 0;
  b.panel("dark", [x, h + 4, 95], [48, 11, 26], 5);
  b.panel("metal", [x, h + 16, 95], [41, 5, 20], 5);
  b.panel("inner", [x, h + 21, 95], [30, 3, 13], 4);
  b.panel("glow", [x - 3, h + 25, 95], [19, 1, 3], 3);
  for (const d of [-1, 1]) {
    const [px, py, pz] = strap(0.076 * d, 0.5, 0);
    b.panel("dark", [px, py, pz], [14, 14, 31]);
    b.sheet("trim", 1, 1, (u, v) => [px + 22 * (u - 0.5), py + 16, pz + 6 + v * 8], false);
  }
  // Suspended woven tag. The hips carry the loop and the free end
  // rides the front hem spring instead of sticking to the thigh.
  if (layer === "formal") return;
  b.attach("hemFL");
  const tab = (u: number, v: number, d = 0): V => [
    (vest ? -116 : -138) - 18 * u + 18 * v + 10 * Math.sin(v * 3.14),
    (vest ? 102 : 121) + 15 * v - 6 * u + d,
    31 - 192 * v - 9 * u,
  ];
  b.sheet("dark", 2, 6, (u, v) => tab(u, v), false);
  b.sheet("trim", 2, 6, (u, v) => tab(u * 0.77 + 0.11, v * 0.93, 1), false);
  for (let j = 0; j < 4; j++)
    b.sheet("dark", 1, 1, (u, v) => tab(u, 0.6 + j * 0.068 + v * 0.032, 2), false);
  b.panel("metal", [vest ? -115 : -137, vest ? 104 : 123, 19], [15, 6, 9], 5);
}

function kicks(b: Forge, cut: Cut) {
  const bind = bonesOf(skeleton(REST, { woman: cut.woman }));
  const tailored = cut.layer === "formal";
  // Heel, sole and laces follow the foot. Straps above the bend
  // follow the shin so they stay put even in a full crouch.
  for (const s of [-1, 1]) {
    const foot = s === 1 ? "footR" : "footL";
    const shin = s === 1 ? "shinR" : "shinL";
    b.attach(foot, bind[foot].o);
    const at = (x: number, y: number, z: number): V => [(x + y * 0.12) * s, y - x * 0.12, z];
    const width = tailored ? 48 : 58;
    b.panel("dark", at(0, 44, -63), [width, 127, 16]);
    b.panel("shoes", at(0, 96, -40), [width - 4, 72, 26], 0, -0.14);
    b.panel("leather", at(0, -21, -25), [width, 56, 37], 0, 0.09);
    b.panel("trim", at(0, 169, -53), [width - 11, 3, 4]);
    b.panel("glow", at(2, -79, -38), [width - 15, 4, 5]);
    if (tailored) {
      b.attach(shin, bind[foot].o);
      b.band("bottom", 57, 56, 29, 27, 7, -0.06);
      b.band("dark", 59, 58, 16, 7, 5);
      b.panel("metal", [s * 56, 16, 22], [5, 13, 6], s * 2);
      continue;
    }
    b.panel("glow", at(56, 55, -56), [5, 72, 3]);
    b.panel("shoes", at(0, 35, 0), [53, 55, 31]);
    for (let i = 0; i < 4; i++) {
      b.panel(
        i === 2 ? "trim" : "inner",
        at(0, 97 - i * 15, -7 + i * 11),
        [42, 7, 5],
        (i % 2 ? 6 : -6) * s,
      );
    }
    b.attach(shin, bind[foot].o);
    b.sheet("leather", 16, 5, (u, v) => {
      const x = Math.sin(u * tau),
        y = Math.cos(u * tau);
      const r = 56 + v * 14;
      return [x * r - s * v * 10, y * r + 31 * v, 4 + 140 * v + 11 * y];
    });
    for (const dz of [65, 110]) {
      b.band("dark", 72, 71, dz, 13, dz * 0.19);
      b.panel("metal", [s * 36, dz * 0.2 + 57, dz], [14, 13, 10], s * 2);
      b.panel("trim", [s * 38, dz * 0.2 + 71, dz], [9, 2, 4]);
    }
    b.band("trim", 68, 69, 130, 3, 25);
  }
}
export function tailoringMesh(cut: Cut) {
  const b = new Forge();
  collar(b, cut);
  waist(b, cut);
  kicks(b, cut);
  const bind = bonesOf(skeleton(REST, { woman: cut.woman }));
  const covering = ["moto", "field", "shell"].includes(cut.layer) ? "leather" : "skin";
  fingers(b, bind.handR, 1, covering);
  fingers(b, bind.handL, -1, covering);
  // The detail head is narrower under the jaw than the stock heads.
  // Blend the throat between the chest and jaw so a head turn never
  // exposes an open edge, even above a low vest.
  const sides = 28,
    rows = 9;
  b.attach("chest", [0, 0, 0]);
  b.sheet("skin", sides, rows, (u, t) => {
    const a = u * tau;
    const low = Math.max(0, 1 - t * 1.74);
    const jaw = (cut.woman ? 44 : 50) + 7 * t ** 4;
    const muscle = 4 * Math.exp(-(((Math.abs(Math.sin(a)) - 0.43 - 0.55 * t) / 0.24) ** 2));
    const radius = jaw + muscle + 4 * Math.cos(t * 6.28);
    const neckX = radius + 75 * low ** 1.39;
    const neckY = radius + 31 * low ** 1.32;
    return [neckX * Math.sin(a), -22 + 13 * t + neckY * Math.cos(a), 1454 + 162 * t];
  });
  const mesh = b.finish();
  const head = BONES.indexOf("head");
  for (let i = mesh.corners - sides * (rows + 1); i < mesh.corners; i++) {
    const z = mesh.place[i * 3 + 2]! / PLACE;
    const t = Math.max(0, Math.min(1, (z - 1.506) / 0.094));
    const weight = Math.round(255 * t * t * (3 - 2 * t));
    mesh.bones[4 * i + 1] = head;
    mesh.pull[4 * i + 1] = weight;
    mesh.pull[4 * i] = 255 - weight;
  }
  return mesh;
}
