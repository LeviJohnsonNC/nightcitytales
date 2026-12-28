import type { Equipment } from "../equipment";
import type { Look } from "@/features/skirmish/skirmishCast";

/** A dye target measured from each plate, specular response, sleeve and trouser cut.
 * The city cast and the nine loadout layers use the same clothing system. */
export const MATERIALS = {
  worker: [0.262, 0.032, "long", "cargo"],
  duster: [0.214, 0.059, "long", "plain"],
  moto: [0.21, 0.055, "rolled", "cargo"],
  street: [0.154, 0.059, "long", "cargo"],
  field: [0.239, 0.093, "long", "cargo"],
  formal: [0.166, 0.038, "long", "pressed"],
  ribbed: [0.204, 0.019, "bare", "plain"],
  clubber: [0.195, 0.164, "bare", "slim"],
  hoodie: [0.224, 0.025, "long", "plain"],
  shell: [0.202, 0.119, "long", "slim"],
} as const;
type Pattern = keyof typeof MATERIALS;
export type Wear = Look["wear"] | Equipment["layer"];
const cuts = {
  street: "street",
  runner: "street",
  courier: "street",
  media: "street",
  casual: "street",
  field: "field",
  merc: "field",
  guard: "field",
  breacher: "field",
  cop: "field",
  formal: "formal",
  office: "formal",
  suit: "formal",
  bartender: "formal",
  evening: "formal",
  moto: "moto",
  nomad: "moto",
  longcoat: "duster",
  furcoat: "duster",
  duster: "duster",
  rocker: "moto",
  clubber: "clubber",
  chromer: "shell",
  shell: "shell",
  ribbed: "ribbed",
  tank: "ribbed",
  tee: "ribbed",
  bouncer: "ribbed",
  ganger: "ribbed",
  punk: "ribbed",
  hoodie: "hoodie",
  scavver: "hoodie",
  poncho: "hoodie",
  robe: "hoodie",
  rough: "hoodie",
  worker: "worker",
  hivis: "worker",
  tech: "worker",
  cook: "street",
  shopkeeper: "street",
  hauler: "field",
  nurse: "street",
  doctor: "formal",
  sawbones: "field",
  medic: "field",
  firefighter: "field",
} as const satisfies Record<Wear, Pattern>;

export function garment(
  wear: Wear,
  signature: Look["signature"],
  parts: Set<string>,
  metalL: boolean,
  metalR: boolean,
) {
  const cut: Pattern = signature === "solo" ? "moto" : cuts[wear];
  const [middle, gloss, length, trousers] = MATERIALS[cut];
  parts.add(trousers === "cargo" ? "pants" : trousers);
  if (trousers === "cargo") parts.add("satchel");
  for (const side of ["L", "R"] as const) {
    parts.add((trousers === "pressed" ? "shoes" : "boots") + side);
    parts.add("calf-" + trousers + side);
    const metal = side === "L" ? metalL : metalR;
    if (!metal && length === "rolled") parts.add("fore" + side);
    if (!metal && length !== "long") parts.add("wrist" + side);
  }
  if (cut === "duster") {
    parts.add("tails");
    parts.add(wear === "furcoat" ? "fur" : "stand");
  }
  if (cut === "moto") {
    for (const name of ["rider", "sleeves", "belt"]) parts.add(name);
  } else {
    parts.add("coat-" + cut);
    if (length === "bare" || cut === "shell") parts.add("belt");
    for (const side of ["L", "R"] as const) {
      const metal = side === "L" ? metalL : metalR;
      if (length === "bare") parts.add((metal ? "bionic" : "bare") + side);
      else {
        parts.add("upper-" + cut + side);
        if (!metal) parts.add("cuff-" + cut + side);
      }
    }
  }
  return {
    trousers,
    cloth: cut === "moto" ? "hide" : cut,
    fabric: new Float32Array([middle, gloss, Number(length === "bare"), Number(cut === "formal")]),
  };
}
