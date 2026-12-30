import type { Likeness } from "@/engine/likeness";
import type { Equipment, ArmorId } from "../equipment";
import { HIP } from "../mounts";

// Back and left breast at the strap, measured on the cut in millimetres.
// A hard case stays rigid even as the shirt changes shape underneath it.
type Depth = readonly [number, number];
const skins: Record<Equipment["layer"], Depth> = {
  street: [150, 126],
  formal: [141, 116],
  moto: [162, 132],
  hoodie: [184, 120],
  clubber: [129, 95],
  ribbed: [130, 96],
  duster: [149, 119],
  field: [154, 127],
  shell: [135, 107],
};
const plates: Partial<Record<ArmorId, Depth>> = {
  kevlar: [151, 128],
  light_armorjack: [159, 143],
  medium_armorjack: [162, 145],
  heavy_armorjack: [182, 168],
  metalgear: [183, 168],
  flak: [168, 163],
};
export const buildBulk: Record<Likeness["build"], number> = {
  lean: -0.12,
  regular: 0,
  athletic: 0.12,
  broad: 0.19,
};

const depth = (kit: Equipment) => (kit.body && plates[kit.body.id]) ?? skins[kit.layer];

// A hand on the breast strap and the radio clipped to it share one surface.
export function strapDepthMm(kit: Equipment, bulk: number) {
  return Math.round(depth(kit)[1] * (1 + bulk)) + (kit.woman ? 14 : 0);
}

const bags = {
  tech_bag: ["backpack", 122, 319],
  medtech_bag: ["medbag", 110, 269],
  carryall: ["bag", 110, 253],
} as const;

export function loadout(kit: Equipment | undefined, parts: Set<string>, bulk: number) {
  if (!kit) return;
  const [back] = depth(kit);
  let rear = Math.round(back * (1 + bulk));
  const hip = HIP + Math.round(145 * bulk);
  const docks = new Map<string, Float32Array>();
  function dock(name: string, x = 0, y = 0, z = 0) {
    parts.add(name);
    docks.set(name, new Float32Array([x, y, z, 1]));
  }
  const sling = kit.weapons.some((w) => w.mount === "sling");
  if (kit.bag) {
    const [name, inner, outer] = bags[kit.bag];
    // Sink the cushion a little into the jacket. Small bags sit lower.
    const depth = rear - inner - (kit.bag === "tech_bag" ? 22 : kit.bag === "carryall" ? 41 : 34);
    if (kit.bag === "carryall" && (sling || kit.shield)) dock(name, -55, -depth, 104);
    else dock(name, 0, -depth);
    rear = outer + depth;
  }
  if (kit.shield) {
    // The shield's grip folds in against the pack when stowed.
    dock("backShield", 0, 204 - (rear + 37));
    rear += 64;
  }
  if (sling) dock("railClip", 0, 160 - rear);
  if (kit.weapons.some((w) => w.mount === "sheath"))
    dock(kit.shield ? "wideLoop" : "bladeLoop", HIP - hip);
  if (kit.weapons.some((w) => w.mount === "hip")) dock("hipRig", hip - HIP);
  const belt = Math.round(95 * bulk);
  if (kit.tools) dock("toolbelt", -belt, belt);
  if (kit.scanner)
    dock(
      "scanner",
      -belt + (kit.tools ? -37 : 0),
      belt + (kit.tools ? 34 : 0),
      kit.tools ? 111 : 0,
    );
  if (kit.deck) dock("deck", belt, belt);
  if (kit.radio) dock("comms", kit.woman ? 10 : 0, strapDepthMm(kit, bulk) - 127);
  return { docks, hip, rear };
}
