import { add, mul, unit, type V } from "@/features/play/people/frames";
import type { Tableau } from "./actors";
import { beat, ease, type Moment } from "./score";

/** Left orbit and temple, in millimetres in Krail's head frame. The
 * camera can see the knurling and wire sheaths from both sides. */
export function implant(
  lathe: (
    p: V,
    axis: V,
    profile: [number, number][],
    color: number,
    mode: number,
    n: number,
  ) => void,
  pipe: (a: V, b: V, r: number, color: number, mode: number, n: number) => void,
  casing: number,
  emitter: number,
  lens: number,
) {
  const blued = 0x242029,
    burnt = 0x65585b,
    copper = 0x8f503b,
    ruby = 0xff0912,
    iron = 0x423f4c;
  const forward = unit([-0.263, 1, 0.073]);
  function thread(points: V[], radius: number, colour: number, lit = false) {
    for (let i = 1; i < points.length; i++)
      pipe(points[i - 1]!, points[i]!, radius, colour, lit ? emitter : casing, 10);
  }
  function plate(centre: V, r: number, n: V, lit = false) {
    lathe(
      centre,
      n,
      [
        [-0.62 * r, 0.74 * r],
        [-0.16 * r, r],
        [0.032 * r, r],
        [0.106 * r, 0.913 * r],
        [0.111 * r, 0],
      ],
      blued,
      casing,
      10,
    );
    lathe(
      centre,
      n,
      [
        [0.082 * r, 0.85 * r],
        [0.22 * r, 0.726 * r],
        [0.224 * r, 0.52 * r],
        [0.15 * r, 0.426 * r],
        [0.152 * r, 0],
      ],
      burnt,
      casing,
      10,
    );
    lathe(
      centre,
      n,
      [
        [0.223 * r, 0.517 * r],
        [0.29 * r, 0.445 * r],
        [0.293 * r, 0],
      ],
      lit ? ruby : blued,
      lit ? emitter : casing,
      8,
    );
  }
  function screw(p: V, axis: V, width: number) {
    lathe(
      p,
      axis,
      [
        [-0.94, width],
        [0, width],
        [0.267, width * 0.81],
        [0.28, 0],
      ],
      iron,
      casing,
      12,
    );
    lathe(
      p,
      axis,
      [
        [0.296, 0.59 * width],
        [0.4, 0.47 * width],
        [0.411, 0],
      ],
      0x0d0a12,
      casing,
      6,
    );
  }
  // Socket, hood, retaining ring and an independently powered iris.
  const pupil: V = [-29, 86.1, 0.4];
  lathe(
    pupil,
    forward,
    [
      [-28, 13],
      [-18, 21.6],
      [-8, 22.4],
      [-1.51, 20.96],
      [-0.34, 20.96],
      [0.04, 19.8],
      [2, 17.6],
      [2, 0],
    ],
    blued,
    casing,
    12,
  );
  lathe(
    pupil,
    forward,
    [
      [-5, 21.4],
      [-2.7, 21.3],
      [-2.4, 18],
    ],
    iron,
    casing,
    12,
  );
  lathe(
    pupil,
    forward,
    [
      [0.48, 16.8],
      [3, 16.2],
      [4, 14.9],
      [4, 14.1],
      [3.62, 13.6],
    ],
    burnt,
    casing,
    32,
  );
  lathe(
    pupil,
    forward,
    [
      [2, 14.2],
      [3.85, 13.4],
      [4.11, 13.1],
      [4.11, 12.5],
      [3.54, 12.3],
    ],
    ruby,
    emitter,
    32,
  );
  lathe(
    pupil,
    forward,
    [
      [2.02, 12.2],
      [3.4, 11.9],
      [3.44, 0],
    ],
    blued,
    casing,
    32,
  );
  lathe(
    pupil,
    forward,
    [
      [3.46, 10.81],
      [5.18, 8.1],
      [5.91, 3.8],
      [6.1, 0],
    ],
    ruby,
    lens,
    40,
  );
  // Two machined lips standing proud of the iris. A shallow bevel
  // catches the key all the way round the inner black gasket.
  lathe(
    pupil,
    forward,
    [
      [0.73, 18.41],
      [1.42, 18.29],
      [1.72, 17.7],
      [1.69, 17.24],
      [1.16, 17.11],
    ],
    iron,
    casing,
    48,
  );
  lathe(
    pupil,
    forward,
    [
      [3.62, 12.35],
      [4.16, 12.12],
      [4.18, 11.47],
      [3.59, 11.27],
    ],
    0x28222c,
    casing,
    48,
  );
  // Slotted retaining lugs and a phase of tiny machine screws break
  // the outline, especially against the white side of the bar.
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * Math.PI) / 6;
    const r = 18.71 * Math.cos(a);
    const seat: V = [
      -29 + r * 0.965,
      87.21 + r * 0.254 - 0.075 * 18.71 * Math.sin(a),
      0.4 + 18.71 * Math.sin(a),
    ];
    if (i % 3 === 0) plate(seat, 2.38, forward);
    else screw(add(seat, mul(forward, 0.41)), forward, 1.29);
  }
  const temple = unit([-0.821, 0.57, 0.051]);
  lathe(
    [-54, 48, -2.3],
    temple,
    [
      [-14, 14.8],
      [-5, 21],
      [1, 21],
      [5, 17],
      [5, 0],
    ],
    iron,
    casing,
    8,
  );
  lathe(
    [-54, 48, -2.3],
    temple,
    [
      [3, 17.1],
      [5.8, 17.1],
      [6.4, 16],
      [6.49, 0],
    ],
    blued,
    casing,
    8,
  );
  // A recessed orange service dial and strain reliefs sit on one
  // continuous bridge between the housing and the temple.
  const hinge: V = [-57.9, 56.1, 2.7];
  const hub = unit([-0.68, 0.75, 0.095]);
  lathe(
    hinge,
    hub,
    [
      [-16, 14.7],
      [-3.8, 14.4],
      [-1.28, 12.33],
      [-0.68, 10.96],
      [-0.5, 0],
    ],
    0x272026,
    casing,
    8,
  );
  plate(hinge, 10.9, hub, true);
  for (const z of [-8.7, 9.2]) screw([-62.3, 46.1, z], temple, 1.88);
  // Ribbed coupler between the rail and the three leads over his ear.
  const bridge = unit([-1, 0.28, 0.18]);
  lathe(
    [-66.5, 30, 13],
    bridge,
    [
      [-6, 12.7],
      [0, 13.7],
      [2.3, 12],
      [2.3, 0],
    ],
    blued,
    casing,
    7,
  );
  plate([-68.15, 30.6, 13.2], 8.8, bridge);
  screw([-70.6, 31.3, 13.6], bridge, 2.6);
  for (const h of [0, 1, 2]) {
    thread(
      [
        [-67.9, 31.3, 13.1 + h * 2.96],
        [-69, 24.4, 19 + h * 3.2],
        [-68, 20, 25 + h * 3.9],
      ],
      1.96,
      iron,
    );
  }
  for (const h of [-1, 1]) {
    thread(
      [
        [-45, 72, 12 * h],
        [-52, 51, 16 * h],
        [-63, 35, 19 * h],
        [-68, 21, 15 * h],
      ],
      3.1,
      blued,
    );
    thread(
      [
        [-44, 75, 14 * h],
        [-55, 57, 18 * h],
        [-62, 42, 19 * h],
      ],
      1.24,
      copper,
    );
    thread(
      [
        [-31, 78, 19 * h],
        [-21, 85, 20 * h],
        [-16, 87, 15 * h],
      ],
      1.17,
      burnt,
    );
  }
  thread(
    [
      [-42, 72, -13],
      [-48, 63, -22],
      [-61, 42, -24],
      [-66, 24, -23],
      [-66, 16, -14],
    ],
    2.5,
    blued,
  );
  thread(
    [
      [-38, 78, -14],
      [-46, 67, -22],
      [-60, 46, -24],
      [-64, 35, -24],
    ],
    0.63,
    ruby,
    true,
  );
  for (let i = 0; i < 3; i++) {
    const h = i * 3.9;
    thread(
      [
        [-65.67, 32, 15.3 + h],
        [-68, 20, 25 + h],
        [-71, -11, 28 + h],
        [-62, -44, 17 + h],
        [-46, -66, -5 + h],
        [-36, -65, -44 + h],
        [-24, -48, -70 + h],
      ],
      1.68,
      i === 1 ? copper : blued,
    );
  }
  for (const h of [-1, 1]) {
    const spine: V[] = [
      [-43, 77, 9 * h],
      [-54, 66, 10.8 * h],
      [-60.2, 54, 11 * h],
      [-65, 40, 11.94 * h],
      [-67, 25, 12 * h],
    ];
    thread(spine, 2.41, 0x27252d);
    thread(
      spine.map(([x, y, z]) => [x - 1.79, y + 1.42, z + 0.81 * h]),
      0.52,
      iron,
    );
  }
  // Flush anchors follow the measured curve of the brow.
  for (const p of [
    [-35, 76.2, 25.6],
    [-41, 71.5, 31.4],
  ] as V[]) {
    const axis = unit([-0.6, 0.85, 0.42]);
    plate(p, 2.43, axis);
    screw(add(p, mul(axis, 0.59)), axis, 1.31);
  }
}
export function socket({ krail }: Tableau) {
  const { head } = krail.sitter.bones;
  const basis = (v: V) => krail.world(mul(v, 0.001)).map((x, i) => x - krail.origin[i]!);
  return [...basis(head.x), 0, ...basis(head.y), 0, ...basis(head.z), 0, ...krail.world(head.o), 1];
}
export function aperture({ clip, t }: Moment) {
  switch (clip) {
    case "enter":
      return (
        0.28 + 0.71 * beat(t, 3.62, 4.985, 0.16, 0.31) + 0.43 * beat(t, 5.42, 5.69, 0.09, 0.23)
      );
    case "win":
      return 0.37 - 0.32 * ease(0.74, 1.42, t);
    case "split":
      return 0.48 + 0.41 * beat(t, 1.6, 3.96, 0.13, 0.47);
    case "warn":
      return 0.35 + 0.37 * ease(0.21, 1.06, t);
    default:
      return 0.39 + 0.6 * ease(0.42, 0.78, t);
  }
}
