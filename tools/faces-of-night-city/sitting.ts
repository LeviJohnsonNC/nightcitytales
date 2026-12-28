import { type Acting, type Features, head, set } from "./acting";
import { add, arc, bell, ease, type Joint, type Light, type Surface, type Take } from "./stage";

type Pass = (x: number, y: number, t: number) => Light;
type Sitting = {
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
  lining?: Pick<Surface, "plate" | "reveal" | "clearance" | "underpaint">;
  bounce?: Pass;
  foreground?: Surface[];
};

/** For the closer, quieter framings, preserve the whole original setting
 * except directly behind the moving contour. A wrist on a table and a
 * head on that wrist can have different support points. */
export function sitting({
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
}: Sitting): Take {
  const skull = head(face, (t) => ({ ...perform(t), neck: body(t) }));
  const [centre, base] = throat;
  const span = Math.abs(face.eyes[1][0] - face.eyes[0][0]);
  return {
    source: "public/images/" + source + ".webp",
    seconds,
    surfaces: [
      back ?? set(),
      {
        name: "posture",
        ...lining,
        path: shape,
        depth: (x, y) => 5 + 20 * arc((x - centre) / 148) + 6 * bell(y - base - 32, 77),
        rig(t) {
          const pose = body(t),
            cranium = skull.rig(t).move!;
          return {
            move(p) {
              const [x, y] = p;
              const seated = pose(p, weight(x, y));
              const throat =
                ease(span * 1.7, span * 0.81, Math.abs(x - centre)) * ease(base, face.jaw - 6, y);
              if (!throat) return seated;
              const q = cranium([x, y, skull.depth(x, y)]);
              return add(seated, [q[0] - seated[0], q[1] - seated[1], 0], throat);
            },
            light: bounce ? ([x, y]) => bounce(x, y, t) : undefined,
          };
        },
      },
      finishHead ? finishHead(skull) : skull,
      ...foreground,
    ],
  };
}

export const plate = (name: string) => "tools/faces-of-night-city/plates/" + name + ".webp";
