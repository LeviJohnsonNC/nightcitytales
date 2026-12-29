import { type Acting, type Features, head, set } from "./acting";
import { arc, bell, type Joint, type Light, type Surface, type Take } from "./stage";
import { supported } from "./neck";

type Pass = (x: number, y: number, t: number) => Light;
export type Sitting = {
  source: string;
  seconds: number;
  face: Features;
  finishHead?: (skull: Surface) => Surface;
  // Upper outline down to the stationary parts of the setting.
  shape: string;
  body: (t: number) => Joint;
  perform: (t: number) => Omit<Acting, "neck">;
  // The neck follows the jaw under the chin and the collar at the root.
  throat: [number, number];
  // Support points for this pose, such as a wrist resting on a bar.
  weight: (x: number, y: number) => number;
  back?: Surface;
  lining?: Partial<Pick<Surface, "plate" | "reveal" | "clearance" | "underpaint" | "depth">>;
  bounce?: Pass;
  foreground?: Surface[];
};

/** For the closer, quieter framings, preserve the whole original setting
 * except directly behind the moving contour. A wrist on a table and a
 * head on that wrist can have different support points. */
export function sitting(spec: Sitting) {
  const {
    source,
    seconds,
    face,
    finishHead,
    shape,
    body,
    perform,
    throat,
    weight,
    back,
    lining,
    bounce,
    foreground = [],
  } = spec;
  const skull = head(face, (t) => ({ ...perform(t), neck: body(t) }));
  const [centre, base] = throat;
  const span = Math.hypot(face.eyes[1][0] - face.eyes[0][0], face.eyes[1][1] - face.eyes[0][1]);
  const take: Take = {
    source: "public/images/" + source + ".webp",
    seconds,
    surfaces: [
      back ?? set(),
      {
        name: "posture",
        path: shape,
        depth: (x, y) => 5 + 20 * arc((x - centre) / 148) + 6 * bell(y - base - 32, 77),
        ...lining,
        rig(t) {
          const pose = body(t);
          return {
            move: (p) => pose(p, weight(p[0], p[1])),
            light: bounce ? ([x, y]) => bounce(x, y, t) : undefined,
          };
        },
      },
      finishHead ? finishHead(skull) : skull,
      ...foreground,
    ],
  };
  return { ...supported(take, [centre, face.jaw, base, span]), sitting: spec };
}

export const plate = (name: string) => "tools/faces-of-night-city/plates/" + name + ".webp";
