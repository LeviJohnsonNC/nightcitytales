import { add, type V } from "@/features/play/people/frames";
import { TURRET_NECK } from "@/features/skirmish/figures/thing";
import { type Sculpt, TAU } from "./mesh";
import { panel, drum, socket, shroud, hoop } from "./chassis";
import { spline } from "./weft";

/** The Tech's tripod folds at three elbows. Keep the stance and the
 * pivot of the old appliance. The chest slews, the legs do not. */
export function turret(m: Sculpt) {
  const n = TURRET_NECK[2] * 1000;
  m.joint = "pelvis";
  for (let i = 0; i < 3; i++) {
    const angle = 0.3 + (TAU * i) / 3;
    const s = Math.sin(angle),
      c = Math.cos(angle);
    const p = (r: number, z: number, w = 0): V => [s * r + c * w, c * r - s * w, z];
    drum(m, "frame", p(54, 526), p(218, 308), 51, 36, 24);
    drum(m, "chassis", p(86, 496), p(188, 368), 55, 46, 24);
    drum(m, "decal", p(164, 397), p(174, 384), 50, 49);
    drum(m, "graphite", p(220, 317), p(345, 75), 37, 26, 24);
    drum(m, "nickel", p(300, 163), p(366, 32), 20);
    drum(m, "frame", p(210, 322, -49), p(210, 322, 49), 51, 51, 24);
    for (const sign of [-1, 1]) {
      drum(m, "nickel", p(210, 322, sign * 43), p(210, 322, sign * 54), 29);
      drum(m, "graphite", p(210, 322, sign * 54), p(210, 322, sign * 57), 16, 16, 6);
      drum(m, "prop", p(79, 488, sign * 31), p(156, 295, sign * 30), 12);
      drum(m, "nickel", p(156, 295, sign * 30), p(233, 205, sign * 22), 7);
      drum(m, "graphite", p(233, 205, sign * 22), p(265, 228, sign * 19), 11);
    }
    m.tube(
      "rubber",
      8,
      14,
      spline(p(45, 488), p(141, 397), p(144, 288), p(211, 251), p(242, 257)),
      9,
    );
    drum(m, "graphite", p(315, 127), p(338, 91), 32, 29);
    drum(m, "decal", p(318, 121), p(323, 112), 34, 33);
    drum(m, "rubber", p(370, 1), p(370, 18), 59, 55, 24);
    drum(m, "graphite", p(370, 16), p(370, 44), 52, 33, 24);
    drum(m, "prop", p(370, 43), p(370, 64), 24, 23);
    for (const side of [-1, 1]) m.stud("nickel", p(370, 25, side * 43), [5, 5, 3], {}, 8);
  }
  const at = (h: number): V => [0, 0, n + h];
  drum(m, "graphite", at(-160), at(-48), 78, 107, 28);
  drum(m, "chassis", at(-98), at(-56), 113, 112, 28);
  drum(m, "prop", at(-56), at(29), 91, 87, 28);
  hoop(m, "decal", at(-36), 93, 5);
  hoop(m, "diode", at(-15), 94, 8, 6);

  m.joint = "chest";
  drum(m, "frame", at(4), at(46), 115, 126, 28);
  panel(m, "graphite", [0, -14, n + 101], [304, 392, 174], 32);
  panel(m, "chassis", [0, -9, n + 129], [325, 351, 163], 24, -26);
  panel(m, "graphite", [0, 121, n + 115], [306, 152, 113], 24);
  panel(m, "turbine", [0, 8, n + 196], [173, 214, 49], 9, -16);
  panel(m, "chassis", [0, 41, n + 214], [156, 215, 42], 13, -12);
  panel(m, "graphite", [0, -146, n + 198], [193, 130, 50], 14);
  for (let i = 0; i < 6; i++) panel(m, "prop", [0, -196 + i * 18, n + 222], [162, 9, 11], 2);
  panel(m, "graphite", [0, -206, n + 114], [218, 94, 129], 20);
  for (let i = 0; i < 5; i++) panel(m, "frame", [0, -254, n + 73 + i * 20], [164, 13, 11], 3);
  panel(m, "diode", [0, -263, n + 135], [94, 6, 6], 2);
  for (const s of [-1, 1]) {
    panel(m, "graphite", [s * 157, -14, n + 131], [29, 246, 117], 8, -16);
    panel(m, "chassis", [s * 174, 3, n + 134], [18, 157, 93], 6, -14);
    panel(m, "decal", [s * 183, 19, n + 128], [5, 151, 24], 2, -13);
    panel(m, "stencil", [s * 184, -38, n + 149], [3, 54, 18], 1);
    for (let i = 0; i < 4; i++)
      panel(m, "graphite", [s * 165, -94 - i * 17, n + 152], [19, 11, 43], 4, 6);
    for (const y of [-121, 123]) m.stud("nickel", [s * 158, y, n + 83], [9, 7, 7], {}, 7);
    panel(m, "decal", [s * 103, 151, n + 181], [85, 54, 38], 9);
    panel(m, "diode", [s * 100, 183, n + 178], [60, 14, 9], 3);
    drum(m, "frame", [s * 75, 169, n + 130], [s * 75, 214, n + 130], 51, 46, 23);
    drum(m, "nickel", [s * 75, 212, n + 130], [s * 75, 222, n + 130], 43, 41, 23);
  }
  socket(m, 0, 210, n + 177, 49);
  m.stud("diode", [0, 223, n + 177], [20, 8, 20], {}, 19);
  m.stud("nickel", [-6, 230, n + 184], [5, 2, 5]);
  // Side magazine and conduit back into the rotating receiver.
  const hub: V = [-214, -40, n + 71];
  drum(m, "turbine", add(hub, [0, -93, 0]), add(hub, [0, 93, 0]), 95, 95, 24);
  for (const s of [-1, 1]) {
    drum(m, "chassis", add(hub, [0, s * 88, 0]), add(hub, [0, s * 102, 0]), 101, 97, 25);
    drum(m, "graphite", add(hub, [0, s * 99, 0]), add(hub, [0, s * 109, 0]), 79, 76, 24);
    drum(m, "decal", add(hub, [0, s * 107, 0]), add(hub, [0, s * 112, 0]), 38, 34);
    drum(m, "frame", add(hub, [0, s * 110, 0]), add(hub, [0, s * 114, 0]), 24);
  }
  m.tube(
    "frame",
    12,
    18,
    spline([-236, 16, n + 147], [-235, 37, n + 214], [-196, 49, n + 228], [-107, 39, n + 159]),
    16,
  );
  for (const s of [-1, 1]) {
    m.joint = s > 0 ? "armR" : "armL";
    shroud(m, s * 75, n + 130, 600);
  }
}
