import { add, type V } from "@/features/play/people/frames";
import { type Finish, Sculpt, TAU, lerp, smooth, bell, spow, type Vertex } from "./mesh";
import { spline } from "./weft";
import { panels } from "./headliners";
import { brimmed, officer } from "./serviceHats";
import { racer } from "./racer";
import { beanie } from "./knits";
import { headWrap } from "./wraps";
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
  id === "leathercap"
    ? "hat"
    : id === "hardhat" || id === "firehat" || id === "kevlarcap"
      ? "tactical"
      : "canvas";
const body = (id: Hat, a: number, t: number, lift = 0): Vertex => {
  const c = Math.cos(a),
    s = Math.sin(a);
  const soft = id === "chef";
  const helmet = ["firehat", "hardhat", "kevlarcap"].includes(id);
  const edge =
    1712 + (id === "chef" ? 4 : 0) - 11 * (1 - c) - (helmet ? 12 : 17) * smooth(0.64, -0.18, c);
  const top = soft ? 1879 : helmet ? 1803 : 1793;
  const theta = lerp(0.008, 1.675, t);
  const radius = Math.sin(theta);
  const rise = id === "chef" ? 1 - t : 0.97 * Math.cos(theta) + 0.069;
  const z = lerp(edge, top, rise) + Math.max(0, Math.cos(theta)) * lift;
  const pleat = (soft ? 16 : 1.12) * Math.cos(12 * a + 1.74 * t) * bell(t - 0.42, 0.31);
  const rim = 2.1 * smooth(0.68, 0.74, t) + 3 * bell(t - 0.77, 0.027) - 3 * bell(1 - t, 0.032);
  const bulk = helmet ? 9 : id === "chef" ? 32 * bell(t - 0.4, 0.36) : 2;
  const r = radius * (84 + rim + lift + bulk + pleat);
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
function brim(m: Sculpt, id: Hat) {
  const shell = (a: number, t: number): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const over = id === "firehat" ? 43 : 10;
    const h = id === "firehat" ? 28 * Math.min(0, c) : 0;
    const x = spow(s, 0.88) * (56 + t * (over + 34));
    const y = spow(c, 0.89) * (76 + t * (30 + over + Math.max(0, c) * 24)) - 8;
    return {
      p: [x, y, lerp(1718, 1714 + h, t) - 16 * (1 - c) * (1 - t) + 3 * t * t],
      uv: [1288 + 122 * s, 246 + 242 * t],
    };
  };
  m.ring(fabric(id), 48, 9, shell, true);
  m.tube("ink", 7, 43, (t) => shell(t * TAU, 1).p, 3.5);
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
  if (id === "firehat" || id === "hardhat") {
    const y = 102;
    m.stud("frame", [0, y - 9, 1741], [28, 11, 26]);
    m.stud("brass", [0, y, 1741], [21, 5, 22]);
    m.stud("ink", [0, y + 5, 1743], [16, 3, 15]);
    m.tube("led", 7, 6, (t) => [lerp(-10, 10, t), y + 8, 1744], 2.5);
  }
}
function cap(m: Sculpt, id: Hat) {
  m.part = id;
  if (id === "cap") return racer(m);
  if (id === "beanie") return beanie(m);
  if (id === "brim") return brimmed(m);
  if (id === "peaked") return officer(m);
  if (id === "bandana" || id === "scrubcap" || id === "headscarf") return headWrap(m, id);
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
  if (["hardhat", "firehat"].includes(id)) reinforced(m, id);
  if (id === "chef") {
    band(m, id, 0.971, "hatEdge", 2.12, 4);
    band(m, id, 0.734, "hatEdge", 1.61, 1.89);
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
