import { add, type V } from "@/features/play/people/frames";
import { type Finish, Sculpt, TAU, lerp, smooth, bell, spow, type Vertex } from "./mesh";
import { spline } from "./weft";
import { panels } from "./headliners";
import { beanie } from "./knits";
import { sunhat } from "./sunhat";

type Hat =
  | "cap"
  | "beanie"
  | "brim"
  | "peaked"
  | "hardhat"
  | "firehat"
  | "chef"
  | "bandana"
  | "scrubcap"
  | "headscarf"
  | "leathercap"
  | "kevlarcap";
const fabric = (id: Hat): Finish =>
  id === "brim" || id === "leathercap"
    ? "hat"
    : id === "hardhat" || id === "firehat" || id === "kevlarcap"
      ? "tactical"
      : "canvas";
const body = (id: Hat, a: number, t: number, lift = 0): Vertex => {
  const c = Math.cos(a),
    s = Math.sin(a);
  const structured = id === "brim" || id === "peaked";
  const soft = id === "beanie" || id === "chef" || id === "scrubcap" || id === "headscarf";
  const helmet = ["firehat", "hardhat", "kevlarcap"].includes(id);
  const edge =
    1712 +
    (id === "beanie" ? -12 : id === "chef" ? 4 : 0) -
    11 * (1 - c) -
    (helmet ? 12 : 17) * smooth(0.64, -0.18, c);
  const top =
    id === "chef"
      ? 1879
      : soft
        ? 1804
        : structured
          ? 1802
          : helmet
            ? 1803
            : id === "bandana"
              ? 1794
              : 1793;
  const theta = lerp(0.008, 1.675, t);
  const radius = structured ? Math.pow(Math.sin(theta), 0.55) + 0.038 * t : Math.sin(theta);
  const peak = id === "peaked" ? 1 + 0.27 * bell(t - 0.44, 0.25) : 1;
  const rise = structured ? 1 - t * t : id === "chef" ? 1 - t : 0.97 * Math.cos(theta) + 0.069;
  const z =
    lerp(edge, top, rise) +
    Math.max(0, Math.cos(theta)) * lift +
    (id === "peaked" ? 24 * c * bell(t - 0.48, 0.27) : 0) -
    (id === "brim"
      ? 11 * bell(t, 0.33) + 8 * bell(Math.abs(s) - 0.49, 0.086) * bell(t - 0.28, 0.15)
      : 0);
  const pleat =
    (id === "chef" ? 16 : soft ? 5 : 1.12) * Math.cos(12 * a + 1.74 * t) * bell(t - 0.42, 0.31);
  const cuff = id === "beanie" || id === "scrubcap" || id === "bandana";
  const rim =
    (cuff ? 5.66 : 2.1) * smooth(0.68, 0.74, t) +
    3 * bell(t - 0.77, 0.027) -
    3 * bell(1 - t, 0.032);
  const bulk = helmet ? 9 : id === "chef" ? 32 * bell(t - 0.4, 0.36) : id === "beanie" ? 8 : 2;
  const r = radius * peak * (84 + rim + lift + bulk + pleat);
  return {
    p: [s * r, c * (r + 18 * radius) - 9 - 8 * Number(soft) * (1 - t), z],
    uv: [1260 + 142 * s, 265 + 426 * t + 37 * c],
    occlusion: 0.95 - 0.22 * bell(t - 0.68, 0.027),
  };
};
export const hardhat = (angle: number, t: number, lift = 0) => body("hardhat", angle, t, lift).p;

function band(m: Sculpt, id: Hat, t: number, finish: Finish, width: number, h = 1) {
  m.tube(
    finish,
    6,
    46,
    (u) => body(id, u * TAU, t, h).p,
    width,
    () => ({ uv: [1274, 336] }),
  );
}
function bill(m: Sculpt, id: Hat) {
  const peaked = id === "peaked";
  const path = (u: number, t: number): Vertex => {
    const x = u * 2 - 1;
    const reach = Math.sqrt(Math.max(0.05, 1 - x * x));
    const y = lerp(4 + reach * 69, 29 + reach * (peaked ? 117 : 126), t);
    return {
      p: [
        x * (76 + 7 * t),
        y,
        1722 - (peaked ? 15 : 19) * t - 19 * x * x + 3 * bell(t - 0.26, 0.31),
      ],
      uv: [1276 + 135 * x, 317 + 217 * t],
    };
  };
  m.patch(peaked ? "frame" : "hat", 29, 11, path);
  m.tube("rubber", 6, 28, (u) => path(u, 1).p, 3.87);
  m.tube("hatEdge", 6, 28, (u) => add(path(u, 0.886).p, [0, 0, 1]), 1.27);
  for (const u of [0, 1]) m.tube("ink", 6, 9, (t) => path(u, t).p, 3.4);
}
function brim(m: Sculpt, id: Hat) {
  const broad = id === "brim";
  const shell = (a: number, t: number): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const over = broad ? 75 : id === "firehat" ? 43 : 10;
    const h = broad ? 9 * s * s - 21 * Math.pow(c, 3) : id === "firehat" ? 28 * Math.min(0, c) : 0;
    const x = spow(s, 0.88) * (56 + t * (over + 34));
    const y = spow(c, 0.89) * (76 + t * (30 + over + Math.max(0, c) * 24)) - 8;
    return {
      p: [x, y, lerp(1718, 1714 + h, t) - 16 * (1 - c) * (1 - t) + 3 * t * t],
      uv: [1288 + 122 * s, 246 + 242 * t],
    };
  };
  m.ring(fabric(id), 48, 9, shell, true);
  m.tube("ink", 7, 43, (t) => shell(t * TAU, 1).p, 3.5);
  if (broad) {
    m.tube("brass", 6, 48, (t) => add(shell(t * TAU, 0.974).p, [0, 0, 2.7]), 1.03);
    band(m, id, 0.88, "ink", 9, 5);
    band(m, id, 0.88, "trim", 3, 13);
    m.stud("brass", [-88, 10, 1724], [5, 26, 8]);
  }
}
function reinforced(m: Sculpt, id: Hat) {
  for (const side of [-1, 1]) {
    const r = spline(
      [side * 34, 94, 1719],
      [side * 35, 71, 1769],
      [side * 36, 4, 1804],
      [side * 34, -83, 1772],
      [side * 36, -111, 1684],
    );
    m.tube("frame", 7, 32, r, 5.8);
    m.tube("hatEdge", 6, 32, (t) => add(r(t), [side * 3, 4 - 7 * t, 4.54]), 2.59);
    if (id === "peaked") continue;
    const cord = spline(
      [side * 85, 17, 1708],
      [side * 80, 42, 1643],
      [side * 52, 58, 1584],
      [side * 23, 75, 1551],
      [0, 75, 1542],
    );
    m.tube("rubber", 7, 16, cord, 4.81);
    m.stud("frame", [side * 78, 39, 1650], [6, 11, 15]);
  }
  if (id === "firehat" || id === "hardhat") brim(m, id);
  if (id === "firehat" || id === "peaked" || id === "hardhat") {
    const y = id === "peaked" ? 110 : 102;
    m.stud("frame", [0, y - 9, 1741], [28, 11, 26]);
    m.stud("brass", [0, y, 1741], [21, 5, 22]);
    m.stud("ink", [0, y + 5, 1743], [16, 3, 15]);
    m.tube("led", 7, 6, (t) => [lerp(-10, 10, t), y + 8, 1744], 2.5);
  }
}
function tie(m: Sculpt, id: Hat) {
  m.stud("hat", [-20, -115, 1686], [27, 28, 24], { uv: [1234, 426] });
  for (const side of [-1, 1]) {
    const width = id === "headscarf" ? 53 : 20;
    const fall = id === "headscarf" ? 194 : 76;
    m.patch("canvas", 9, 18, (u, t) => ({
      p: [
        -20 + side * t * 36 + (u - 0.5) * width,
        -113 - 37 * t - 4 * Math.sin(5 * u + 4 * t),
        1693 - fall * t * (1 + 0.14 * side),
      ],
      uv: [1271 + 87 * u, 326 + 197 * t],
      flex: [10, 0, 3 * t, 7 * t],
    }));
  }
}
function cap(m: Sculpt, id: Hat) {
  m.part = id;
  if (id === "beanie") return beanie(m);
  m.ring(fabric(id), 42, 19, (a, t) => body(id, a, t), false);
  m.ring("pilot", 39, 4, (a, t) => {
    const [x, y, z] = body(id, a, 1).p;
    return { p: [x * (1 - t * 0.36), y * (1 - t * 0.31), z + 9 * t], uv: [1227, 458] };
  });
  band(m, id, 0.965, "ink", 2.1, 1);
  if (id === "kevlarcap" || id === "leathercap") {
    panels(m, id, (a, t, h) => body(id, a, t, h).p);
    return;
  }
  if (id === "cap" || id === "peaked") bill(m, id);
  if (id === "brim") brim(m, id);
  if (["hardhat", "firehat", "peaked"].includes(id)) reinforced(m, id);
  if (["bandana", "headscarf", "scrubcap"].includes(id)) tie(m, id);
  if (id === "bandana" || id === "chef" || id === "scrubcap" || id === "peaked") {
    band(m, id, 0.971, "hatEdge", 2.12, 4);
    band(m, id, 0.734, "hatEdge", 1.61, 1.89);
  }
  if (id === "cap") {
    m.stud("ink", [0, -13, 1794], [7, 7, 6]);
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) * TAU) / 6;
      m.tube("ink", 5, 15, (t) => body(id, a, t, 1).p, 0.98);
    }
    band(m, id, 0.76, "hatEdge", 1.3, 3);
    const tag = body(id, 0.63, 0.868, 4).p;
    m.stud("frame", tag, [14, 8, 11]);
    m.stud("led", add(tag, [6, 7, 0]), [7, 2, 2]);
  }
  if (id === "headscarf") {
    m.patch("canvas", 38, 17, (u, t) => {
      const a = lerp(1.28 - 0.52 * t, TAU - 1.28 + 0.52 * t, u);
      return {
        p: [
          Math.sin(a) * (97 + 22 * t),
          Math.cos(a) * (123 + 12 * t) - 14,
          1698 - 215 * t + 15 * Math.sin(4 * a),
        ],
        uv: [1223 + 148 * Math.sin(a), 331 + 317 * t],
      };
    });
  }
}
export function millinery(m: Sculpt) {
  m.joint = "head";
  m.detail = false;
  m.cast = true;
  for (const id of [
    "cap",
    "beanie",
    "brim",
    "peaked",
    "hardhat",
    "firehat",
    "chef",
    "bandana",
    "scrubcap",
    "headscarf",
    "leathercap",
    "kevlarcap",
  ] as const)
    cap(m, id);
  sunhat(m);
}
