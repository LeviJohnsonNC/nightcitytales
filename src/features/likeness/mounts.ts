import { add, along, at, mul, type Frame } from "../play/people/frames";
import type { Bones } from "../play/people/bones";
import type { Equipment, Mount } from "./equipment";

/** Reuse the actual weapon mesh and rotate its grip onto a belt or sling.
 * The muzzle points down. Leave space for the stock above the shoulder. */
export function mountFrame(bones: Bones, site: Mount, kit: Equipment): Frame {
  const { chest: c, pelvis: p } = bones;
  const back = kit.bag ? 0.308 : kit.deck ? 0.255 : kit.body ? 0.222 : 0.173;
  switch (site) {
    case "hip":
      return along(at(p, [0.194, 0, 0.121]), add(mul(p.z, -1), mul(p.y, -0.21)), p.y);
    case "sheath":
      return along(at(p, [-0.19, -0.084, 0.158]), add(mul(p.z, -1), mul(p.y, -0.46)), mul(p.y, -1));
    case "sling":
      return along(at(c, [0.07, -back, 0.035]), add(mul(c.z, -1), mul(c.x, -0.38)), mul(c.x, -1));
  }
}
