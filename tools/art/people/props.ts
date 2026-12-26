/** What is not a person and still moves in a fight: a gun on legs, something that hovers,
 * and a car. Built and drawn the way people are, so they stand in the same light. Each part
 * that moves by itself hangs on a bone of its own (`figures/thing.ts` says which).
 *
 * Metres: x to its right, y the way it points, z up from the floor. */
import { MADE } from "@/features/play/people/peopleSheet";
import type { Bone } from "@/features/play/people/bones";
import { AXLES, CAR_WHEEL, FANS, ROTORS, TURRET_NECK } from "@/features/skirmish/figures/thing";
import { WORLD, box, ell, group, limb, puck, type Group, type V } from "./sdf";

const M = MADE;
const b = (c: V, h: V, m: number, r = 0.01) => box(WORLD, c, h, r, m);
export type Moving = readonly [Bone, Group[]];

/** Three legs, a drum, and two barrels with an eye between them. */
export function turret(): Moving[] {
  const n = TURRET_NECK;
  const leg = (a: number): Group => {
    const [x, y] = [Math.sin(a), Math.cos(a)];
    return group(0.01, [
      limb([x * 0.05, y * 0.05, n[2] - 0.1], [x * 0.24, y * 0.24, 0.3], 0.028, 0.024, M.metal),
      limb([x * 0.24, y * 0.24, 0.3], [x * 0.36, y * 0.36, 0.03], 0.022, 0.016, M.dark),
      ell(WORLD, [x * 0.37, y * 0.37, 0.018], [0.05, 0.05, 0.02], M.dark),
    ]);
  };
  const barrel = (s: number) =>
    group(0, [
      limb([s * 0.075, 0.12, n[2] + 0.13], [s * 0.075, 0.56, n[2] + 0.13], 0.02, 0.02, M.metal),
      limb([s * 0.075, 0.5, n[2] + 0.13], [s * 0.075, 0.6, n[2] + 0.13], 0.03, 0.03, M.dark),
      limb([s * 0.075, 0.16, n[2] + 0.13], [s * 0.075, 0.3, n[2] + 0.13], 0.031, 0.031, M.dark),
    ]);
  return [
    [
      "pelvis",
      [
        ...[0.3, 0.3 + (Math.PI * 2) / 3, 0.3 + (Math.PI * 4) / 3].map(leg),
        group(0, [puckUp([0, 0, n[2] - 0.08], 0.085, 0.06, M.dark)]),
        group(0, [puckUp([0, 0, n[2] - 0.02], 0.06, 0.03, M.glow)]),
      ],
    ],
    [
      "chest",
      [
        group(0, [
          b([0, 0, n[2] + 0.12], [0.13, 0.17, 0.085], M.top, 0.03),
          b([0, -0.17, n[2] + 0.12], [0.085, 0.06, 0.055], M.dark, 0.015),
        ]),
        group(0, [b([0, 0.02, n[2] + 0.215], [0.05, 0.12, 0.018], M.metal, 0.01)]),
        group(0, [b([0.134, 0, n[2] + 0.12], [0.008, 0.1, 0.03], M.trim, 0.005)]),
        group(0, [b([-0.134, 0, n[2] + 0.12], [0.008, 0.1, 0.03], M.trim, 0.005)]),
        group(0, [puckAhead([0, 0.17, n[2] + 0.17], 0.036, 0.02, M.dark)]),
        group(0, [ell(WORLD, [0, 0.192, n[2] + 0.17], [0.024, 0.012, 0.024], M.glow)]),
        // What it is fed out of.
        group(0, [puckAhead([-0.2, -0.03, n[2] + 0.07], 0.085, 0.05, M.leather)]),
        group(0.02, [
          limb([-0.2, 0.0, n[2] + 0.15], [-0.1, 0.04, n[2] + 0.17], 0.026, 0.026, M.dark),
        ]),
      ],
    ],
    ["armR", [barrel(1)]],
    ["armL", [barrel(-1)]],
  ];
}
const puckUp = (c: V, r: number, h: number, m: number) =>
  puck({ ...WORLD, x: [0, 0, 1], y: [0, 1, 0], z: [-1, 0, 0] }, spun(c), r, h, 0.01, m);
const spun = (c: V): V => [c[2], c[1], -c[0]];
const puckAhead = (c: V, r: number, h: number, m: number) =>
  puck({ ...WORLD, x: [0, 1, 0], y: [-1, 0, 0], z: [0, 0, 1] }, [c[1], -c[0], c[2]], r, h, 0.01, m);

/** A camera that flies: four fans in rings, a lamp under it and a dish of a light. */
export function drone(): Moving[] {
  const ring = ([x, y]: readonly [number, number]): Group =>
    group(
      0.006,
      Array.from({ length: 14 }, (_, i) => {
        const [a, c] = [(i / 14) * Math.PI * 2, ((i + 1) / 14) * Math.PI * 2];
        const at = (t: number): V => [x + Math.cos(t) * 0.155, y + Math.sin(t) * 0.155, 0.02];
        return limb(at(a), at(c), 0.017, 0.017, i % 7 ? M.dark : M.glow);
      }),
    );
  const blades = ([x, y]: readonly [number, number]): Group =>
    group(0, [
      b([x, y, 0.026], [0.13, 0.012, 0.004], M.metal, 0.003),
      b([x, y, 0.026], [0.012, 0.13, 0.004], M.metal, 0.003),
      ell(WORLD, [x, y, 0.022], [0.026, 0.026, 0.024], M.dark),
    ]);
  return [
    [
      "pelvis",
      [
        group(0.03, [
          ell(WORLD, [0, 0, 0], [0.12, 0.2, 0.065], M.top),
          b([0, -0.02, 0.05], [0.05, 0.12, 0.02], M.dark, 0.015),
        ]),
        ...ROTORS.map(({ at: [x, y] }) =>
          group(0, [
            limb([x * 0.2, y * 0.2, 0], [x * 0.72, y * 0.72, 0.012], 0.02, 0.016, M.metal),
          ]),
        ),
        ...ROTORS.map(({ at }) => ring(at)),
        group(0, [b([0, 0, 0.066], [0.026, 0.09, 0.01], M.trim, 0.006)]),
        // The eye, and what everybody is lit by.
        group(0.01, [
          ell(WORLD, [0, 0.13, -0.075], [0.06, 0.06, 0.06], M.dark),
          limb([0, 0.06, -0.05], [0, 0.12, -0.07], 0.03, 0.03, M.metal),
        ]),
        group(0, [ell(WORLD, [0, 0.17, -0.1], [0.036, 0.03, 0.036], M.glow)]),
        group(0, [limb([0.03, -0.15, 0.03], [0.05, -0.24, 0.2], 0.006, 0.003, M.dark)]),
      ],
    ],
    ...ROTORS.map(({ bone, at }): Moving => [bone, [blades(at)]]),
  ];
}

/** One that was not sent to film anybody: a wedge of armor on four fans, with an eye in the
 * front of it and a gun slung underneath. */
export function hunter(): Moving[] {
  const size = 0.235;
  const ring = ([x, y]: readonly [number, number]): Group[] => [
    group(
      0.006,
      Array.from({ length: 16 }, (_, i) => {
        const at = (t: number): V => {
          const a = (t / 16) * Math.PI * 2;
          return [x + Math.cos(a) * size, y + Math.sin(a) * size, 0.03];
        };
        return limb(at(i), at(i + 1), 0.024, 0.024, M.dark);
      }),
    ),
    // Lit on the outside of it, so that it can be told which way round it is.
    group(0, [
      limb(
        [x + Math.sign(x) * (size + 0.012), y - 0.09, 0.05],
        [x + Math.sign(x) * (size + 0.012), y + 0.09, 0.05],
        0.014,
        0.014,
        M.glow,
      ),
    ]),
  ];
  const blades = ([x, y]: readonly [number, number]): Group =>
    group(0, [
      b([x, y, 0.036], [0.2, 0.017, 0.005], M.metal, 0.003),
      b([x, y, 0.036], [0.017, 0.2, 0.005], M.metal, 0.003),
      ell(WORLD, [x, y, 0.03], [0.036, 0.036, 0.034], M.dark),
    ]);
  const nose = (y: number, z: number, tip: number) => ({
    ...WORLD,
    y: [0, Math.cos(tip), -Math.sin(tip)] as V,
    z: [0, Math.sin(tip), Math.cos(tip)] as V,
    o: [0, y, z] as V,
  });
  return [
    [
      "pelvis",
      [
        group(0.02, [
          b([0, -0.06, 0.0], [0.13, 0.3, 0.075], M.top, 0.04),
          box(nose(0.26, 0.0, 0.32), [0, 0, 0], [0.105, 0.17, 0.05], 0.03, M.top),
        ]),
        group(0, [b([0, -0.1, 0.082], [0.075, 0.2, 0.02], M.extra, 0.012)]),
        group(0, [b([0, -0.12, 0.105], [0.018, 0.17, 0.008], M.trim, 0.005)]),
        // Two fins at the back.
        ...[1, -1].map((s) =>
          group(0, [
            box(
              { ...WORLD, x: [0.94, 0, s * -0.34], z: [s * 0.34, 0, 0.94] },
              [s * 0.05, -0.36, 0.13],
              [0.008, 0.085, 0.1],
              0.006,
              M.trim,
            ),
          ]),
        ),
        ...FANS.map(({ at: [x, y] }) =>
          group(0.006, [
            limb([x * 0.24, y * 0.45, 0], [x * 0.5, y * 0.8, 0.018], 0.034, 0.024, M.metal),
          ]),
        ),
        ...FANS.flatMap(({ at }) => ring(at)),
        group(0, [
          limb([0.05, -0.33, 0.05], [0.08, -0.46, 0.3], 0.007, 0.003, M.dark),
          limb([-0.05, -0.33, 0.05], [-0.08, -0.46, 0.3], 0.007, 0.003, M.dark),
        ]),
      ],
    ],
    // The visor housing swivels with either set of lights. The pivot stays
    // inside the nose even at full deflection.
    [
      "head",
      [
        group(0, [
          b([0, 0.398, -0.016], [0.18, 0.091, 0.085], M.dark, 0.035),
          b([0, 0.396, 0.063], [0.155, 0.062, 0.016], M.metal, 0.012),
          ...[-1, 1].map((s) =>
            b([0.155 * s, 0.406, 0.023], [0.026, 0.056, 0.047], M.extra, 0.014),
          ),
        ]),
      ],
    ],
    ["foreR", [group(0, [ell(WORLD, [0, 0.482, 0.025], [0.078, 0.058, 0.069], M.glow)])]],
    [
      "foreL",
      [
        group(
          0,
          [-1, 1].map((s) => b([s * 0.088, 0.483, 0.045], [0.063, 0.05, 0.03], M.glow, 0.008)),
        ),
      ],
    ],
    [
      "grip",
      [
        group(0.004, [
          b([0, 0.0, -0.15], [0.045, 0.15, 0.045], M.dark, 0.012),
          limb([0, 0.12, -0.155], [0, 0.58, -0.155], 0.021, 0.021, M.metal),
          limb([0, 0.52, -0.155], [0, 0.63, -0.155], 0.033, 0.033, M.dark),
          b([0.075, -0.02, -0.17], [0.035, 0.075, 0.065], M.extra, 0.012),
        ]),
        group(0, [limb([0, -0.02, -0.09], [0, -0.02, -0.03], 0.03, 0.03, M.metal)]),
      ],
    ],
    ...FANS.map(({ bone, at }): Moving => [bone, [blades(at)]]),
  ];
}

/** Something that has crossed a desert and come through a wall. */
export function car(): Moving[] {
  const side = (s: number): Group[] => [
    // Sills, arches and the bars down the side.
    group(0.03, [
      limb([s * 0.93, -1.05, 0.36], [s * 0.93, 1.0, 0.36], 0.055, 0.055, M.metal),
      limb([s * 0.93, 1.0, 0.36], [s * 0.86, 1.12, 0.6], 0.045, 0.04, M.metal),
      limb([s * 0.93, -1.05, 0.36], [s * 0.88, -1.12, 0.6], 0.045, 0.04, M.metal),
    ]),
    // A door in another color, off another car.
    group(0, [b([s * 0.865, -0.08, 0.72], [0.02, 0.5, 0.2], M.extra, 0.02)]),
    group(0, [b([s * 0.88, 0.16, 0.8], [0.02, 0.09, 0.015], M.metal, 0.01)]),
    group(0, [b([s * 0.87, 0.05, 0.545], [0.02, 1.2, 0.016], M.glow, 0.008)]),
    // Glass.
    group(0, [b([s * 0.7, -0.32, 1.16], [0.03, 0.52, 0.14], M.dark, 0.02)]),
    // What it sees with.
    group(0, [ell(WORLD, [s * 0.62, 2.03, 0.72], [0.13, 0.05, 0.085], M.dark)]),
    group(0, [ell(WORLD, [s * 0.62, 2.06, 0.72], [0.095, 0.045, 0.06], M.glow)]),
    group(0, [b([s * 0.6, -2.06, 0.8], [0.18, 0.03, 0.035], M.lip, 0.015)]),
    // Up the side and over the back.
    group(0.02, [
      limb([s * 0.86, -0.95, 0.9], [s * 0.72, -0.78, 1.42], 0.03, 0.03, M.metal),
      limb([s * 0.8, 0.78, 0.92], [s * 0.68, 0.3, 1.42], 0.03, 0.03, M.metal),
      limb([s * 0.72, -0.78, 1.42], [s * 0.68, 0.3, 1.42], 0.03, 0.03, M.metal),
    ]),
    group(0, [limb([s * 0.5, -1.95, 0.62], [s * 0.5, -2.2, 0.6], 0.055, 0.06, M.metal)]),
  ];
  const wheel = ([x, y]: readonly [number, number]): Group[] => {
    const s = Math.sign(x);
    return [
      group(0, [puck(WORLD, [x, y, CAR_WHEEL], CAR_WHEEL, 0.15, 0.05, M.shoes)]),
      // Blocks of tread, so that you can see it go round.
      group(
        0,
        Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return box(
            { ...WORLD, y: [0, Math.cos(a), Math.sin(a)], z: [0, -Math.sin(a), Math.cos(a)] },
            turnedBack([x, y, CAR_WHEEL], a, CAR_WHEEL + 0.004),
            [0.13, 0.02, 0.045],
            0.01,
            M.shoes,
          );
        }),
      ),
      group(0, [puck(WORLD, [x + s * 0.1, y, CAR_WHEEL], 0.235, 0.06, 0.02, M.metal)]),
      group(0, [
        ...[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI;
          const [c, d] = [Math.cos(a) * 0.19, Math.sin(a) * 0.19];
          return limb(
            [x + s * 0.165, y - c, CAR_WHEEL - d],
            [x + s * 0.165, y + c, CAR_WHEEL + d],
            0.03,
            0.03,
            M.dark,
          );
        }),
        ell(WORLD, [x + s * 0.17, y, CAR_WHEEL], [0.04, 0.06, 0.06], M.trim),
      ]),
    ];
  };
  return [
    [
      "pelvis",
      [
        // The tub, with room cut for the wheels.
        group(0.05, [
          b([0, -0.05, 0.62], [0.83, 1.9, 0.2], M.top, 0.09),
          b([0, 1.28, 0.78], [0.66, 0.68, 0.12], M.top, 0.09),
          b([0, -1.35, 0.86], [0.74, 0.58, 0.13], M.top, 0.08),
          ...AXLES.map(({ at: [x, y] }) => ({
            ...puck(WORLD, [Math.sign(x) * 0.95, y, CAR_WHEEL + 0.03], 0.5, 0.34, 0.04, M.dark),
            cut: true,
          })),
        ]),
        // Black arches bolted on over them.
        ...AXLES.map(({ at: [x, y] }) =>
          group(
            0.015,
            Array.from({ length: 8 }, (_, i) => {
              const at = (t: number): V => {
                const a = Math.PI * (0.06 + 0.88 * t);
                return [
                  Math.sign(x) * 0.86,
                  y + Math.cos(a) * 0.5,
                  CAR_WHEEL + 0.03 + Math.sin(a) * 0.5,
                ];
              };
              return limb(at(i / 8), at((i + 1) / 8), 0.05, 0.05, M.dark);
            }),
          ),
        ),
        // The cab.
        group(0.06, [
          b([0, -0.3, 1.08], [0.68, 0.72, 0.2], M.top, 0.12),
          b([0, -0.28, 1.3], [0.62, 0.5, 0.07], M.top, 0.05),
        ]),
        group(0, [
          box(
            { ...WORLD, y: [0, 0.62, -0.785], z: [0, 0.785, 0.62] },
            [0, 0.44 * 0.62 - 1.14 * 0.785, 0.44 * 0.785 + 1.14 * 0.62],
            [0.58, 0.21, 0.03],
            0.02,
            M.dark,
          ),
        ]),
        // Plate over the glass, with a slot in it.
        group(0, [b([0, 1.3, 0.915], [0.2, 0.42, 0.035], M.dark, 0.02)]),
        group(0, [b([0.42, 1.25, 0.905], [0.05, 0.62, 0.008], M.trim, 0.005)]),
        // Its teeth.
        group(0.02, [
          limb([-0.8, 2.1, 0.5], [0.8, 2.1, 0.5], 0.075, 0.075, M.metal),
          limb([-0.55, 2.13, 0.86], [0.55, 2.13, 0.86], 0.045, 0.045, M.metal),
          limb([-0.55, 2.1, 0.5], [-0.55, 2.13, 0.86], 0.045, 0.045, M.metal),
          limb([0.55, 2.1, 0.5], [0.55, 2.13, 0.86], 0.045, 0.045, M.metal),
          limb([-0.8, 2.1, 0.5], [-0.78, 1.85, 0.5], 0.06, 0.06, M.metal),
          limb([0.8, 2.1, 0.5], [0.78, 1.85, 0.5], 0.06, 0.06, M.metal),
        ]),
        ...[-0.3, 0, 0.3].map((x) =>
          group(0, [limb([x, 2.16, 0.4], [x * 1.05, 2.3, 0.62], 0.035, 0.012, M.metal)]),
        ),
        // Lamps on the roof, and what is tied on behind them.
        group(0, [limb([-0.6, 0.18, 1.44], [0.6, 0.18, 1.44], 0.03, 0.03, M.dark)]),
        ...[-0.45, -0.15, 0.15, 0.45].flatMap((x) => [
          group(0, [ell(WORLD, [x, 0.2, 1.52], [0.095, 0.06, 0.085], M.dark)]),
          group(0, [ell(WORLD, [x, 0.245, 1.52], [0.07, 0.03, 0.062], M.glow)]),
        ]),
        group(0.03, [
          b([-0.18, -0.45, 1.47], [0.34, 0.24, 0.1], M.leather, 0.07),
          limb([0.32, -0.7, 1.45], [0.32, -0.2, 1.45], 0.1, 0.1, M.bottom),
        ]),
        group(0, [puckUp([0.1, -1.4, 1.07], 0.32, 0.085, M.shoes)]),
        group(0, [puckUp([0.1, -1.4, 1.13], 0.17, 0.05, M.metal)]),
        group(0, [limb([-0.66, -1.75, 0.9], [-0.7, -1.95, 2.15], 0.012, 0.006, M.dark)]),
        group(0, [b([-0.62, -1.93, 1.98], [0.006, 0.11, 0.08], M.trim, 0.004)]),
        ...side(1),
        ...side(-1),
      ],
    ],
    ...AXLES.map(({ bone, at }): Moving => [bone, wheel(at)]),
  ];
}
/** Where on a frame turned by `a` something `out` from the middle of a wheel is. */
const turnedBack = ([x, y, z]: V, a: number, out: number): V => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [x, y * c + z * s + out, -y * s + z * c];
};
