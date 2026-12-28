import { add, along, at, mul, type Frame } from "../play/people/frames";
import type { Bones } from "../play/people/bones";
import type { FigurePart } from "../play/people/figureParts";
import type { Equipment, Mount } from "./equipment";

/** Outer face of the pack / shield and centre of the sidearm socket,
 * in bind millimetres. The rig has already taken torso breadth into account. */
export type Rack = { rear: number; hip: number };
export const HIP = 211;
// The broad back plate overhangs the belt. Splay the blade out past
// its lower edge, keeping the suspension loop fixed to the same hip.
export const sheathFrame = (p: Frame, shield = false, x = HIP) =>
  along(
    at(p, [-x * 0.001, -0.058, 0.158]),
    add(add(mul(p.z, -1), mul(p.y, shield ? -0.24 : -0.41)), mul(p.x, shield ? -0.37 : -0.074)),
    mul(p.y, -1),
  );
export const holsterFrame = (p: Frame, x = HIP) =>
  along(at(p, [x * 0.001, 0.018, 0.121]), add(mul(p.z, -1), mul(p.y, -0.21)), p.y);

const halfWidth: Partial<Record<FigurePart, number>> = {
  "held-gatling": 73,
  "held-flame": 55,
  "held-launcher": 61,
  "held-rail": 58,
  "held-bow": 20,
};

/** Use the actual prop and place its grip on the belt or sling. The
 * rifle lies broadside. String and bow tips follow the spine. */
export function mountFrame(
  bones: Bones,
  site: Mount,
  kit: Equipment,
  rack?: Rack,
  part?: FigurePart,
): Frame {
  const { chest: c, pelvis: p } = bones;
  switch (site) {
    case "hip":
      return rack
        ? holsterFrame(p, rack.hip)
        : along(at(p, [0.194, 0, 0.121]), add(mul(p.z, -1), mul(p.y, -0.21)), p.y);
    case "sheath":
      if (rack) return sheathFrame(p, kit.shield, rack.hip);
      return along(at(p, [-0.19, -0.084, 0.158]), add(mul(p.z, -1), mul(p.y, -0.46)), mul(p.y, -1));
    case "sling": {
      // The rest chest origin sits 12 mm behind the bind origin.
      const back =
        rack && part
          ? (rack.rear + (halfWidth[part] ?? 29) - 12) * 0.001
          : kit.bag
            ? 0.308
            : kit.deck
              ? 0.255
              : kit.body
                ? 0.222
                : 0.173;
      if (rack && part === "held-bow")
        return along(at(c, [0.245, -back, -0.12]), add(mul(c.x, -1), mul(c.z, -0.17)), c.z);
      return along(at(c, [0.07, -back, 0.035]), add(mul(c.z, -1), mul(c.x, -0.38)), mul(c.x, -1));
    }
  }
}
