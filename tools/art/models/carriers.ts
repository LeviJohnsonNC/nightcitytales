import { REST, bonesOf } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import { at, mul, type Frame } from "@/features/play/people/frames";
import { carried } from "../people/figure";
import { Sculpt, lerp, smooth } from "./mesh";

const local = (frame: Frame) => (x: number, y: number, z: number) =>
  mul(at(frame, [x * 0.001, y * 0.001, z * 0.001]), 1000);
export function carriers(m: Sculpt) {
  const chest = local(bonesOf(skeleton(REST, { woman: false, build: 1 })).chest);
  m.part = "held-tank";
  m.joint = "chest";
  m.cast = true;
  for (const s of [-1, 1]) {
    const c = (x: number, y: number, z: number) => chest(s * 91 + x, y - 239, z);
    m.ring("prop", 34, 28, (a, t) => {
      const r = 78 * (0.13 + 0.87 * smooth(0, 0.11, Math.min(1 - t, t)));
      return {
        p: c(r * Math.sin(a), -r * Math.cos(a), -239 + t * 488),
        uv: [228 + 104 * Math.sin(a), 212 - 107 * t],
      };
    });
    for (const y of [-177, -126, 110, 189]) {
      m.ring("prop", 34, 6, (a, t) => ({
        p: c(84 * Math.sin(a), -84 * Math.cos(a), y + 27 * t),
        uv: [910 + 241 * (0.5 + 0.5 * Math.sin(a)), 89 + 70 * t],
      }));
      m.tube("frame", 16, 3, (t) => c(0, 0, y + 27 + t * 8), 84);
    }
    m.tube("nickel", 16, 4, (t) => c(0, 0, 214 + 73 * t), 29);
    m.tube("brass", 16, 4, (t) => c(0, 0, 249 + 26 * t), 32);
    m.tube("glow", 8, 7, (t) => c(0, -80, -68 + 140 * t), 4.5);
    m.stud("frame", c(0, 0, 289), [34, 32, 24]);
    m.tube(
      "rubber",
      12,
      15,
      (t) =>
        c(
          s * 136 * Math.sin(t * 1.79),
          157 * t * t,
          284 + 61 * Math.sin(t * Math.PI) - 233 * t * t,
        ),
      17,
    );
  }
  m.part = "held-shield";
  // Use the same reference frame as the compact carrier, including the
  // angle of the wrist. The shield still moves with the left forearm.
  m.joint = "foreL";
  barrier(m, local(carried(REST)));
  m.part = "backShield";
  m.joint = "chest";
  barrier(m, (x, y, z) => [-x * 0.74, -204 - y * 0.76, 1169 + z * 0.76], true);
}

function barrier(m: Sculpt, f: ReturnType<typeof local>, stowed = false) {
  const edge = (x: number) => Math.max(0, Math.abs(x) - 166) * 0.456;
  const h = (x: number) => 621 - Math.max(0, Math.abs(x) - 216) * 0.76;
  const atShield = (x: number, y: number, z: number) => f(x, y - edge(x), z);
  for (const s of [-1, 1]) {
    for (const face of [-1, 1]) {
      m.patch(
        "barrier",
        21,
        24,
        (u, v) => {
          const x = s * 340 * u;
          return { p: atShield(x, face * 18, (2 * v - 1) * h(x)), uv: [u * 340, v * 1242] };
        },
        false,
        s === face,
      );
      for (const e of [-1, 1])
        m.tube("frame", 10, 16, (t) => atShield(s * t * 340, face * 15, e * (h(t * 340) - 5)), 10);
    }
    m.patch(
      "barrier",
      15,
      13,
      (u, v) => ({
        p: atShield(s * (156 + 172 * u), 23, (2 * v - 1) * 399),
        uv: [166 + u * 161, 221 + 798 * v],
      }),
      false,
      s === 1,
    );
    for (const y of [-383, 274]) {
      m.patch(
        "prop",
        11,
        7,
        (u, v) => ({
          p: atShield(s * (172 + 143 * u), 28, y + 109 * v),
          uv: [334 - u * 223, 205 - v * 98],
        }),
        false,
        s === 1,
      );
    }
    m.patch(
      "prop",
      5,
      20,
      (u, v) => ({
        p: atShield(s * 340, lerp(-19, 19, u), h(340) * (2 * v - 1)),
        uv: [1205 + 160 * v, 102 + 22 * u],
      }),
      false,
      s < 0,
    );
    m.tube("frame", 16, 16, (t) => atShield(s * 340, 0, (2 * t - 1) * h(340)), 23);
    m.tube("glow", 8, 9, (t) => atShield(s * 338, 24, (2 * t - 1) * (h(340) - 31)), 4);
    m.tube("glow", 8, 8, (t) => atShield(s * 335 * t, 24, h(t * 335) - 27), 4);
    for (const z of [-521, -325, -98, 88, 323, 521])
      m.stud("nickel", atShield(s * 170, 25, z), [9, 7, 9]);
    for (const z of [-283, -208])
      m.tube("brass", 7, 8, (t) => atShield(s * 96 * t, 24, z - 62 * t), 8);
  }
  for (const z of [-534, -407, 172, 359, 556]) {
    m.tube("frame", 10, 12, (t) => atShield(594 * t - 297, 24, z), 12);
    m.tube("nickel", 6, 9, (t) => atShield(592 * t - 296, 36, z), 2.7);
  }
  const panel = (width: number, height: number, y: number, finish: "rubber" | "lens" | "glow") =>
    m.patch(
      finish,
      18,
      8,
      (u, v) => ({ p: atShield(width * (2 * u - 1), y, 460 + height * (2 * v - 1)) }),
      false,
      true,
    );
  panel(145, 62, 21, "rubber");
  panel(125, 46, 26, "glow");
  panel(118, 40, 30, "lens");
  for (const s of [-1, 1])
    m.tube(
      "frame",
      12,
      13,
      (t) => atShield(s * 99, -19 - (stowed ? 16 : 64) * Math.sin(t * Math.PI), -176 + 342 * t),
      19,
    );
  m.patch(
    "prop",
    17,
    14,
    (u, v) => ({
      p: atShield((2 * u - 1) * 131, 26 + 4 * Math.sin(Math.PI * u), -63 + 92 * v),
      uv: [546 + 226 * u, 12 + 42 * v],
    }),
    false,
    true,
  );
}
