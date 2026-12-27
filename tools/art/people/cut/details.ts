/** Physical details are part of the cut. Front closures are curved to the
 * chest, pockets sit against the belt, straps continue over the shoulders.
 * No permanent weapons or implants are added to a player's dress layers. */
import { Form, type V, type Side, sideList, torso, sin, cos, tau, add } from "./form";
import { carrier } from "./carrier";
import { hem } from "./jacket";

type Surface = (angle: number, z: number, offset?: number, core?: boolean) => V;
function pockets(b: Form, skin: Surface) {
  const { spec, stuff, build } = b;
  const uniform = spec.top === "plate";
  if (["robe", "poncho", "dress"].includes(spec.top)) return;
  b.fix("pelvis");
  const over =
    spec.top === "coat" || spec.top === "suit" || spec.top === "bomber" || spec.top === "hoodie";
  const drape = over ? 21 : 0;
  const atWaist = (a: number, height: number, r = 0): V => {
    const width = ((b.curved ? 169 : 174) + drape) * (1 + 0.6 * (build - 1));
    return [
      (width + r + 3) * sin(a),
      (126 + drape * 0.68 + r + 61 * (build - 1)) * cos(a),
      height + 8 * sin(a + 0.61),
    ];
  };
  const height = spec.top === "crop" ? 976 : 987;
  b.sheet("inner", 32, 4, (u, t) => atWaist(u * tau, height + 51 * t, t === 0 || t === 1 ? -8 : 6));
  b.sheet(
    "leather",
    32,
    2,
    (u, t) => atWaist(u * tau, height + 8 + t * 29, 8),
    true,
    uniform ? 0.78 : 0.67,
  );
  for (const s of sideList) {
    for (const a of [0.42, 0.79, 1.51, 2.5]) {
      b.sheet("bottom", 3, 3, (u, t) =>
        atWaist(s * a + (u - 0.5) * 0.142, height - 4 + t * 58, 11),
      );
      b.bead("metal", atWaist(s * a, height + 36, 13), [3, 3, 3], 5);
    }
  }
  const center = height + 28;
  for (const [mat, y, x, d, h] of [
    ["dark", 136, 44, 6, 25],
    ["metal", 141, 38, 6, 22],
    ["inner", 147, 28, 3, 13],
    ["trim", 151, 13, 2, 3],
  ] as const)
    b.plate(mat, [5, y + drape * 0.68 + (build - 1) * 61, center], [x, d, h], 3);
  const pouch = (s: Side, big: boolean) => {
    const x = s * (b.curved ? 167 : 183) * (1 + 0.48 * (build - 1));
    const z = big ? 906 : 947;
    const y = big ? 19 : 60;
    b.plate("dark", [x, y, z], [35, 62, big ? 94 : 64], 13);
    b.plate("leather", [x + s * 26, y, z], [21, 55, big ? 76 : 52], 8);
    b.plate("inner", [x + s * 38, y, z + 27], [11, 59, 28], 5);
    b.plate("metal", [x + s * 50, y, z + 12], [5, 13, 11], 2);
    b.plate("trim", [x + s * 37, y + 56, z], [6, 3, 39], 2);
    if (big)
      for (const a of [0, 1, 2])
        b.plate("trim", [x + s * 34, y + 58, z + 58 - 10 * a], [9, 3, 2], 1);
  };
  if (stuff.has("holster") || stuff.has("toolbelt")) pouch(1, false);
  if (stuff.has("medbag") || stuff.has("toolbelt") || stuff.has("bag")) pouch(-1, true);
  if (stuff.has("toolbelt"))
    for (const s of sideList) {
      for (let j = 0; j < 2; j++) {
        const a = 0.5 + j * 0.38;
        b.plate("dark", atWaist(a * s, 993, 21), [25, 19, 51], 6);
        b.plate("metal", atWaist(a * s, 1039, 22), [17, 13, 8], 3);
      }
    }
  if (stuff.has("apron")) {
    b.fix(hem);
    const apron = (u: number, t: number, extra = 0) =>
      skin((u - 0.5) * (2.7 - t * 1.21), 681 + 641 * t, 24 + extra + 12 * sin(Math.PI * t));
    b.sheet("extra", 18, 18, (u, t) => apron(u, t), false);
    b.line("leather", 15, (t) => apron(t, 0.034, 2), 3);
    b.line("inner", 12, (t) => apron(t, 0.41, 3), 6);
    b.sheet("inner", 9, 4, (u, t) => apron(0.29 + u * 0.42, 0.25 + t * 0.13, 7), false);
    b.line("metal", 10, (t) => apron(0.29 + t * 0.42, 0.38, 9), 2);
  }
}

function webbing(b: Form, skin: Surface) {
  const { stuff } = b,
    carrier = stuff.has("harness"),
    bag = stuff.has("bag");
  b.fix(torso);
  if (stuff.has("backpack")) {
    b.plate("inner", [0, -155, 1317], [153, 65, 211], 35);
    b.plate("leather", [0, -207, 1317], [141, 54, 174], 23);
    b.plate("top", [0, -222, 1414], [144, 51, 77], 20);
    for (const s of sideList) {
      b.plate("inner", [84 * s, -262, 1310], [21, 18, 151], 5);
      b.plate("metal", [84 * s, -274, 1285], [22, 11, 26], 5);
    }
  }
  if (carrier || stuff.has("backpack") || bag) {
    for (const s of sideList) {
      if (bag && s === -1) continue;
      const strap = (u: number, t: number, back: boolean, r = 0) => {
        const a = (t * 0.95 + (1 - t) * (bag ? -0.92 : 0.57)) * s + 0.135 * (2 * u - 1);
        return skin(back ? Math.PI + a : a, 984 + t * 517, 10 + r);
      };
      for (const back of [false, true]) {
        b.sheet("inner", 3, 20, (u, t) => strap(u, t, back), false);
        for (const d of [0, 1]) b.line("leather", 20, (t) => strap(d, t, back), 2.5, 5, 0.79);
        b.sheet("metal", 3, 3, (u, t) => strap(u, 0.57 + t * 0.06, back, 3), false);
        b.line("dark", 4, (t) => strap(t, 0.605, back, 6), 5);
      }
    }
  }
  if (stuff.has("spine") || stuff.has("neckport")) {
    for (let i = 0; i < (stuff.has("spine") ? 8 : 2); i++) {
      const z = 1515 - 44 * i;
      b.plate("dark", skin(Math.PI, z, 3), [32, 12, 22], 6);
      b.plate("metal", skin(Math.PI, z, 14), [23, 7, 16], 5);
      b.plate(i % 2 ? "inner" : "glow", skin(Math.PI, z, 22), [15, 2, 3], 1);
    }
  }
  if (stuff.has("cables")) {
    for (const s of sideList)
      for (let k = 0; k < 3; k++) {
        b.line(
          k === 2 ? "metal" : "inner",
          16,
          (t) => [
            s * (92 + 112 * sin(t * Math.PI) + k * 16),
            -87 - 92 * sin(t * Math.PI),
            1103 + 373 * t,
          ],
          8,
        );
      }
  }
  if (stuff.has("cape")) {
    b.fix(hem);
    b.sheet(
      "inner",
      28,
      28,
      (u, v) => skin(1.72 + u * (tau - 3.44), 384 + 1090 * v, 37 + 13 * sin(38 * u)),
      false,
    );
  }
}

export function details(b: Form, skin: Surface) {
  const { spec, stuff } = b;
  pockets(b, skin);
  webbing(b, skin);
  b.fix(torso);
  if (spec.top === "plate") carrier(b);
  if (stuff.has("camera")) {
    b.plate("inner", [2, 147, 1173], [87, 39, 52], 9);
    b.plate("metal", [48, 168, 1208], [19, 23, 16], 4);
    b.bead("dark", [-19, 182, 1173], [42, 53, 41], 12);
    b.bead("glow", [-19, 232, 1173], [8, 4, 8], 7);
    for (const s of sideList)
      b.pipe(
        "inner",
        [
          [72 * s, -32, 1522],
          [98 * s, 94, 1431],
          [85 * s, 152, 1245],
          [72 * s, 173, 1207],
        ],
        6,
      );
  }
  if (stuff.has("stethoscope")) {
    b.pipe(
      "inner",
      [
        [-68, 6, 1504],
        [-95, 134, 1420],
        [-94, 134, 1264],
        [-66, 149, 1249],
        [-38, 148, 1260],
        [6, 142, 1305],
        [80, 121, 1469],
        [73, 12, 1535],
      ],
      7,
    );
    b.bead("metal", [36, 139, 1353], [24, 10, 26], 10);
  }
  if (stuff.has("studs")) {
    for (const s of sideList)
      for (let i = 0; i < 7; i++)
        b.bead("metal", skin(s * (0.61 + i * 0.094), 1424 + 9 * i, 8), [6, 7, 9], 5);
  }
  if (stuff.has("badge") || stuff.has("cross")) {
    const [x, y, z] = skin(-0.66, 1350, 6);
    const c: V = [x, spec.top === "plate" ? 183 : y + 9, z];
    if (stuff.has("cross")) {
      b.plate("trim", c, [12, 9, 36], 4);
      b.plate("trim", c, [33, 9, 11], 4);
    } else {
      b.plate("dark", c, [33, 11, 41], 5);
      b.plate("extra", add(c, [0, 10, 0]), [29, 3, 34], 2);
      b.plate("metal", add(c, [0, 12, 7]), [17, 3, 19], 2);
      b.plate("trim", add(c, [0, 13, -21]), [18, 3, 4], 2);
    }
  }
  if (stuff.has("tie")) {
    b.sheet(
      "extra",
      6,
      8,
      (u, v) => skin((u - 0.5) * (0.34 - 0.14 * v), 1136 + v * 342, -4),
      false,
    );
    b.plate("trim", [0, 109, 1303], [21, 3, 5], 3);
    b.bead("extra", [0, 70, 1471], [19, 17, 26]);
  }
  if (spec.top === "hoodie") {
    b.bead("top", [0, -114, 1410], [157, 93, 137], 17);
    for (const s of sideList)
      b.pipe(
        "inner",
        [
          [45 * s, 100, 1486],
          [51 * s, 128, 1390],
          [63 * s, 125, 1297],
        ],
        4,
      );
  }
}
