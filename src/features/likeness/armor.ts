/** Rigid kit fitted directly to the same rest pose as the player's clothes.
 * All dimensions are millimetres. Each closed panel has a bevel to catch
 * strips of light as the character turns. */
import type { V } from "../play/people/frames";
import type { Made } from "../play/people/peopleSheet";
import { REST, bonesOf, type Bone } from "../play/people/bones";
import { skeleton } from "../play/people/skeleton";
import type { Colors } from "../play/people/peoplePaint";
import { Sculpt, tau } from "./sculpt";
import { ARMOR_STYLE, type Equipment, type ArmorId } from "./equipment";

export function shellColors(kit: Equipment): Colors {
  const armor = kit.body && ARMOR_STYLE[kit.body.id];
  const hat = kit.head && ARMOR_STYLE[kit.head.id];
  return {
    top: armor?.surface ?? "#353746",
    inner: "#242533",
    bottom: hat?.surface ?? "#373b50",
    trim: armor?.edge ?? "#b0986c",
    shoes: hat?.edge ?? "#748698",
    white: "#e0dbcc",
    glow: armor?.light ?? "#5af9ff",
    extra: kit.bag === "medtech_bag" ? "#c52e37" : kit.bag === "tech_bag" ? "#be7733" : "#444958",
    dark: "#10121a",
    leather: "#352931",
    metal: "#8491a0",
  };
}

const protection: Record<ArmorId, number> = {
  leathers: 0,
  kevlar: 1,
  bodyweight_suit: 1,
  light_armorjack: 2,
  medium_armorjack: 3,
  heavy_armorjack: 4,
  flak: 5,
  metalgear: 6,
};

export class Forge extends Sculpt {
  // An octagonal cross section with round-over at both ends.
  panel(material: Made, center: V, half: V, slope = 0, taper = 0) {
    const levels = [
      [-1, 0.03],
      [-0.99, 0.84],
      [-0.78, 1],
      [0.78, 1],
      [0.99, 0.84],
      [1, 0.03],
    ] as const;
    const ring = [
      [0.83, 1],
      [1, 0.68],
      [1, -0.68],
      [0.83, -1],
      [-0.83, -1],
      [-1, -0.68],
      [-1, 0.68],
      [-0.83, 1],
    ] as const;
    this.sheet(material, 8, 5, (u, v) => {
      const [z, k] = levels[Math.round(v * 5)]!;
      const [a, d] = ring[Math.round(u * 8)]!;
      return [
        center[0] + half[0] * a * k * (1 + taper * z),
        center[1] + half[1] * d * k,
        center[2] + half[2] * z + slope * a * k,
      ];
    });
  }

  band(material: Made, rx: number, ry: number, z: number, h: number, dy = 0, taper = 0) {
    this.sheet(material, 28, 4, (u, v) => {
      const r = (v === 0 || v === 1 ? 0.91 : 1) + (v - 0.5) * taper;
      return [rx * r * Math.sin(tau * u), ry * r * Math.cos(tau * u) + dy, z + 2 * h * (v - 0.5)];
    });
  }
}

function helmet(b: Forge, kit: Equipment) {
  const { head, mask, glasses } = kit;
  b.attach("head");
  if (head) {
    const tier = protection[head.id],
      hard = tier >= 2,
      heavy = tier >= 4;
    const rim = (t: number, v: number, lift = 0): V => {
      const c = Math.cos(t),
        side = Math.sin(t);
      const brow = 1.22 + (1 - c) * 0.53 + 0.29 * side * side;
      const a = (1 - v) * brow;
      return [
        (94 + tier * 3 + lift) * side * Math.sin(a),
        -5 + (114 + 3 * tier + lift) * c * Math.sin(a),
        14 + (124 + 3 * tier + lift) * Math.cos(a),
      ];
    };
    b.sheet("bottom", 38, 15, (u, v) => rim(u * tau, v));
    const rimLine = (mat: Made, start: number, end: number, v: number, width: number) =>
      b.strand(
        mat,
        Array.from({ length: 29 }, (_, i) => rim(start + ((end - start) * i) / 28, v, 0)),
        width,
        1,
        6,
      );
    rimLine("dark", 0, tau, 0, 7);
    rimLine("shoes", 0, tau, 0.064, 3);
    if (hard) {
      b.panel("bottom", [0, 99 + 2 * tier, 54], [80, 22, 12], 0, -0.06);
      b.panel("dark", [0, 114 + 2 * tier, 48], [77, 9, 5]);
      b.panel("glow", [0, 123 + 2 * tier, 48], [20, 2, 1.6]);
      b.panel("metal", [0, -119 - 3 * tier, 15], [48, 10, 22]);
      b.panel("glow", [0, -129 - 3 * tier, 16], [27, 2, 3]);
    }
    for (const s of [-1, 1]) {
      const d = 95 + 3 * tier;
      if (hard) {
        const rail = [
          [31, 92, 94],
          [32, 43, 130],
          [32, -24, 139],
          [32, -88, 105],
          [32, -114, 47],
        ];
        b.strand(
          "shoes",
          rail.map(([x, y, z]) => [x! * s, y!, z! + tier * 3] as V),
          tier === 6 ? 11 : 6,
        );
        b.panel("bottom", [d * s, -3, -4], [16, 52, 44], 0, 0.08);
        b.panel("shoes", [(d + 15) * s, 0, -3], [5, 34, 29]);
        b.panel("dark", [(d + 21) * s, 1, -3], [2, 27, 19]);
        b.panel("glow", [(d + 24) * s, 0, -3], [1, 16, 3]);
      } else
        b.strand(
          "leather",
          [
            [s * 78, 48, 42],
            [s * 78, 39, -29],
            [s * 47, 53, -89],
            [0, 66, -113],
          ],
          4,
        );
      if (heavy) {
        b.strand(
          "bottom",
          [
            [d * s, 8, 4],
            [s * 93, 57, -50],
            [s * 64, 91, -78],
            [s * 28, 103, -83],
          ],
          [18, 17, 20, 12],
          0.88,
        );
        b.strand(
          "shoes",
          [
            [d * s, 13, 2],
            [s * 102, 59, -44],
            [s * 70, 102, -75],
          ],
          [4, 6, 4],
        );
      }
    }
    if (tier === 5) b.band("shoes", 116, 134, 46, 13, -5, -0.02);
    if (tier === 6) {
      b.panel("dark", [0, 112, 2], [93, 12, 33]);
      b.panel("shoes", [0, 124, 3], [87, 6, 23]);
      b.panel("dark", [0, 130, 5], [82, 1.8, 12]);
      b.panel("glow", [0, 132, 6], [70, 1.6, 3.5]);
    }
  }
  if (mask || head?.id === "metalgear") {
    b.panel("dark", [0, 111, -62], [48, 25, 39], 0, 0.26);
    for (const s of [-1, 1]) b.panel("metal", [43 * s, 108, -59], [15, 14, 21], -4 * s);
    for (let i = -1; i <= 1; i++) b.panel("metal", [0, 139, -61 + 9 * i], [26, 2, 2]);
  }
  if (glasses === "virtuality_goggles" && head?.id !== "metalgear") {
    b.panel("dark", [0, 115, 1], [78, 9, 24]);
    b.panel("glow", [0, 125, 0], [67, 2, 4]);
  }
}

function torso(b: Forge, kit: Equipment) {
  if (!kit.body) return;
  const id = kit.body.id;
  const tier = protection[id],
    suit = id === "bodyweight_suit",
    hard = tier >= 3;
  const x = (kit.woman ? 146 : 166) + tier * 5;
  const depth = (kit.woman ? 122 : 120) + tier * 5;
  b.attach("chest");
  if (id === "leathers") {
    for (const s of [-1, 1]) {
      b.strand(
        "trim",
        [
          [s * 36, 145, 91],
          [s * 79, 143, -34],
          [s * 88, 121, -188],
        ],
        [4, 5, 3],
      );
      for (let i = 0; i < 4; i++)
        b.panel("leather", [s * 117, 102, 37 - i * 22], [34, 15, 9], 4 * s);
    }
    b.panel("top", [0, -128, -23], [111, 12, 101], 0, 0.22);
    for (let j = 0; j < 3; j++)
      for (const s of [-1, 1]) b.panel("trim", [s * 36, -142, -45 + 24 * j], [36, 4, 5], s * 16);
    return;
  }
  if (suit) {
    for (const s of [-1, 1]) {
      for (const d of [-1, 1]) {
        const cord: V[] = [
          [s * 101, 80 * d, 120],
          [s * 106, 114 * d, 33],
          [s * 64, 129 * d, -74],
          [s * 82, 108 * d, -207],
        ];
        b.strand("top", cord, 17);
        b.strand(
          "glow",
          cord.map(([a, y, z]) => [a, y + 15 * d, z] as V),
          2.8,
        );
      }
    }
    b.panel("dark", [0, -122, -12], [65, 21, 127], 0, 0.16);
    for (let i = 0; i < 6; i++) b.panel("trim", [0, -144, 75 - i * 34], [55 - i * 4, 7, 13]);
    b.panel("glow", [0, -153, -10], [4, 2, 87]);
    b.panel("top", [0, 127, 30], [50, 12, 43], 0, 0.24);
    b.panel("glow", [0, 140, 40], [21, 2, 3]);
    return;
  }
  // Flexible weave under a separate carrier and curved ceramic plates.
  b.band("inner", x + 2, depth, -70, 182, 0, 0.13);
  b.band("top", x + 7, depth + 6, -65, 155, 0, 0.18);
  const front = depth + 8;
  for (const s of [-1, 1]) {
    const a = (x - 64) * s;
    b.strand(
      "dark",
      [
        [a, front, 12],
        [a, 99, 119],
        [a, 2, 169],
        [a, -96, 122],
        [a, -front, 5],
      ],
      23,
      0.66,
      8,
    );
    b.panel("metal", [a, front + 12, 57], [22, 9, 18]);
    b.panel("dark", [a, front + 20, 57], [15, 3, 10]);
    b.panel("trim", [a, front + 24, 64], [14, 2, 3]);
  }
  for (const d of [1, -1]) {
    const y = d * front;
    b.panel("inner", [0, y, -58], [x - 48, 14, 122], 0, 0.14);
    if (hard) {
      for (const s of [-1, 1]) {
        const w = (x - 35) * 0.5;
        b.panel("top", [s * (w + 5), y + 14 * d, 0], [w, 20, 66], s * 15, -0.04);
        b.panel("trim", [s * (w + 4), y + 34 * d, -34], [w - 3, 3, 7], s * 14);
        for (let i = 0; i < 3; i++)
          b.panel("dark", [s * (w + 25), y + 36 * d, 38 - i * 11], [19, 3, 3], s * 4);
        b.panel("metal", [s * (w + 4), y + 36 * d, -12], [5, 3, 5]);
      }
    } else {
      for (let i = 0; i < (tier === 1 ? 6 : 3); i++)
        b.panel(
          "top",
          [0, y + 14 * d, 20 - i * (tier === 1 ? 33 : 53)],
          [x - 58, 10, tier === 1 ? 13 : 23],
        );
    }
    b.panel("glow", [0, y + 28 * d, 23], [32, 3, 3]);
    for (let i = 0; i < 3; i++)
      b.panel(
        tier === 5 ? "leather" : "top",
        [0, y + 12 * d, -105 - i * 41],
        [x - 35 - i * 6, 14, 18],
      );
  }
  if (tier >= 4) {
    b.band("top", x - 30, depth - 14, 107, tier === 5 ? 50 : 29, -16, -0.12);
    for (let i = -1; i <= 1; i++) {
      b.panel("dark", [i * 67, front + 33, -149], [30, 22, 48]);
      b.panel("trim", [i * 67, front + 55, -122], [27, 3, 9]);
    }
  }
  if (tier === 6) {
    b.panel("metal", [0, front + 40, 3], [25, 11, 70], 0, 0.34);
    b.panel("glow", [0, front + 52, 3], [6, 1, 35]);
  }
}

function limbs(b: Forge, kit: Equipment) {
  const bones = bonesOf(skeleton(REST, { woman: kit.woman }));
  const bind = (bone: Bone) => b.attach(bone, bones[bone].o);
  const tier = kit.body ? protection[kit.body.id] : -1;
  for (const s of [-1, 1]) {
    const right = s === 1;
    bind(right ? "armR" : "armL");
    if (tier >= 2) {
      const reach = 13 + tier * 8;
      b.panel("top", [s * 41, 0, 0], [reach + 20, 81 + tier * 4, 51 + tier * 4], -s * 32);
      b.panel("trim", [s * (65 + reach), 0, -11], [9, 72, 19], -s * 6);
      if (tier >= 4) {
        b.panel("top", [s * 98, -13, -72], [42, 84, 37], -s * 25);
        b.panel("glow", [s * 124, 40, -76], [15, 32, 5], -s * 8);
      }
    }
    if (tier >= 4) {
      bind(right ? "shinR" : "shinL");
      b.panel("dark", [0, 38, -23], [72, 47, 79]);
      b.panel("top", [0, 84, -18], [58, 16, 59], 0, 0.12);
      b.panel("trim", [0, 101, -11], [35, 3, 5]);
      if (tier === 6) {
        b.panel("top", [6 * s, 46, -198], [56, 35, 125], 0, 0.16);
        b.panel("metal", [7 * s, 82, -195], [9, 3, 93]);
        bind(right ? "foreR" : "foreL");
        b.strand(
          "top",
          [
            [20 * s, -8, -13],
            [82 * s, 34, -66],
            [136 * s, 66, -130],
          ],
          [71, 77, 50],
          0.92,
          10,
        );
        b.strand(
          "trim",
          [
            [56 * s, -8, 42],
            [112 * s, 27, -12],
            [165 * s, 69, -87],
          ],
          9,
        );
      }
    }
  }
}

function accessories(b: Forge, kit: Equipment, fitted: boolean) {
  const { weapons, deck, tools, radio, bag } = kit;
  const sling = weapons.some((w) => w.mount === "sling");
  b.attach("pelvis");
  if (!fitted && (weapons.length || tools || bag || deck || kit.body)) {
    b.band("leather", 180, 131, 64, 31);
    b.panel("metal", [0, 132, 64], [40, 10, 23]);
    b.panel("dark", [0, 144, 64], [22, 3, 14]);
    b.panel("glow", [0, 148, 64], [13, 1, 2]);
  }
  if (weapons.some((w) => w.mount === "hip")) {
    b.panel("dark", [178, 19, 25], [24, 56, 59], 0, 0.1);
    b.panel("leather", [196, 11, -8], [21, 54, 68], 0, 0.12);
    b.panel("metal", [215, 4, 12], [5, 49, 10]);
  }
  if (tools || deck) {
    b.panel("dark", [-165, 53, 17], [36, 74, 74]);
    for (let i = -1; i <= 1; i++) b.panel("metal", [-197, 46 + i * 36, 37], [10, 11, 50]);
    b.panel("trim", [-207, 49, 13], [4, 57, 9]);
  }
  b.attach("chest");
  if (!fitted && (sling || bag)) {
    const y = kit.body ? (protection[kit.body.id] >= 4 ? 223 : 174) : 140;
    b.strand(
      "dark",
      [
        [-98, -120, 50],
        [-102, -19, 163],
        [-101, 103, 122],
        [-65, y, 43],
        [70, y, -117],
        [136, 88, -218],
      ],
      21,
      0.41,
      8,
    );
    b.panel("metal", [-73, y + 11, 54], [23, 7, 20], 9);
    b.panel("dark", [-73, y + 18, 54], [15, 4, 12], 7);
  }
  if (radio) {
    b.panel("dark", [-135, 122, 30], [26, 26, 48]);
    b.panel("glow", [-135, 150, 53], [16, 2, 4]);
    b.strand(
      "dark",
      [
        [-142, 120, 73],
        [-161, 112, 146],
      ],
      4,
    );
  }
  if (bag) {
    const x = sling ? -83 : 0;
    const y = kit.body ? -204 : -158;
    b.panel("dark", [x, y, -54], [sling ? 87 : 126, 58, 146], 0, 0.04);
    b.panel("extra", [x, y - 51, -54], [sling ? 82 : 117, 23, 133], 0, 0.06);
    b.panel("inner", [x, y - 76, -93], [sling ? 70 : 99, 20, 57]);
    b.panel("metal", [x, y - 96, -62], [52, 3, 5]);
    if (bag === "medtech_bag") {
      b.panel("white", [x, y - 75, 11], [41, 2, 12]);
      b.panel("white", [x, y - 75, 11], [12, 2, 41]);
    } else for (let i = -1; i <= 1; i++) b.panel("dark", [x, y - 75, 9 + i * 21], [51, 3, 5], 11);
    for (const s of [-1, 1]) b.panel("trim", [x + s * (sling ? 64 : 92), y - 77, 41], [7, 5, 50]);
  }
  if (kit.shield) {
    // A carried shield rests on the back at home. Combat already straps
    // the live shield to the forearm and removes it when it breaks.
    const y = bag || deck || sling ? -354 : kit.body ? -245 : -172;
    b.panel("inner", [0, y, -170], [253, 25, 487], 0, 0.09);
    b.panel("top", [0, y - 21, -166], [231, 10, 445], 0, 0.09);
    for (const side of [-1, 1]) {
      b.panel("metal", [239 * side, y - 15, -142], [10, 23, 459], 0, 0.11);
      for (let i = 0; i < 3; i++)
        b.panel("trim", [132 * side, y - 35, -188 - i * 42], [78, 6, 12], 43 * side);
    }
    b.panel("dark", [0, y - 31, 150], [174, 15, 57]);
    b.panel("glow", [0, y - 48, 147], [149, 2, 9]);
  }
  if (deck) {
    const x = bag ? 105 : 0,
      y = kit.body ? -210 : -158;
    b.panel("dark", [x, y, -34], [62, 24, 110]);
    b.panel("metal", [x, y - 23, -34], [54, 7, 96]);
    for (let i = 0; i < 5; i++) b.panel("dark", [x, y - 30, 23 - i * 23], [42, 2, 7]);
    b.panel("glow", [x, y - 32, -93], [32, 2, 5]);
  }
}

export function armorMesh(kit: Equipment, fitted = false) {
  const b = new Forge();
  if (!fitted) {
    helmet(b, kit);
    torso(b, kit);
    limbs(b, kit);
  }
  accessories(b, kit, fitted);
  return b.finish();
}
