import type { CastId, Look } from "@/features/skirmish/skirmishCast";
import type { Likeness } from "@/engine/likeness";
import type { Plate } from "./design";

// Individual casting for the established troupe. Costumes, movement, names
// and affiliations still come from CAST. Never guess a player's identity
// from the color of their equipment or from the role they selected.
type Details = Partial<
  Pick<
    Likeness,
    | "eyes"
    | "brow"
    | "beard"
    | "scar"
    | "nose"
    | "ink"
    | "metal"
    | "age"
    | "makeup"
    | "freckles"
    | "iris"
  >
>;
type Reference = readonly [plate: Plate, face: Likeness["face"], details?: Details];
const signatures: Record<CastId, Reference | null> = {
  solo: ["vex", "square"],
  netrunner: ["nia", "heart", { metal: "both", makeup: "liner", iris: "#559a91", ink: "circuit" }],
  tech: ["ada", "oval", { freckles: true, metal: "earrings", nose: "crooked", scar: "cheek" }],
  medtech: ["kai", "long", { eyes: "narrow", beard: "stubble" }],
  rockerboy: ["ari", "angular", { metal: "both", makeup: "liner", iris: "#91acbf", scar: "brow" }],
  media: ["kaia", "round", { eyes: "wide", metal: "earrings", makeup: "crimson" }],
  lawman: ["oscar", "square", { age: "weathered", scar: "brow", brow: "heavy", iris: "#5c939b" }],
  exec: ["ren", "angular", { brow: "arched", makeup: "plum", metal: "earrings" }],
  fixer: ["vera", "long", { age: "mature", metal: "earrings", makeup: "crimson" }],
  nomad: ["koa", "square", { nose: "wide", scar: "cheek", brow: "heavy", age: "mature" }],
  saint: [
    "sol",
    "angular",
    { brow: "heavy", ink: "teardrop", metal: "septum", scar: "brow", iris: "#94ac75" },
  ],
  deacon: ["koa", "round", { age: "weathered", nose: "wide", brow: "heavy" }],
  bulwark: ["jax", "square"],
  wisp: ["kaia", "heart", { metal: "earrings", ink: "circuit", makeup: "plum" }],
  lund: ["park", "long", { age: "mature", nose: "narrow" }],
  mercy: ["raya", "square", { age: "mature", makeup: "liner", brow: "arched" }],
  aegis: ["sol", "long"],
  trooper: ["ari", "oval", { scar: "cheek", iris: "#748b93" }],
  oracle: ["dane", "angular", { brow: "arched", makeup: "liner", iris: "#ad71ca" }],
  magpie: null,
  vesper: ["raya", "oval", { nose: "wide", age: "mature", eyes: "hooded" }],
  ox: ["koa", "square"],
  hound: ["jax", "angular", { metal: "both", ink: "sleeves", scar: "cheek" }],
  kiln: ["park", "square"],
  coyote: ["nia", "round", { freckles: true, iris: "#7e9964", metal: "earrings" }],
  doc: ["oscar", "long", { age: "weathered", brow: "heavy" }],
  boyd: ["park", "square", { age: "mature", eyes: "narrow" }],
  reyes: ["kaia", "oval", { brow: "heavy", scar: "cheek" }],
  zero: ["ari", "long", { metal: "earrings", ink: "circuit" }],
  noor: ["nia", "angular", { brow: "arched" }],
  ash: ["kaia", "square", { nose: "wide", metal: "earrings", makeup: "liner" }],
  rook: ["jax", "round", { nose: "wide", ink: "sleeves", beard: "stubble" }],
  sparrow: ["ada", "heart", { eyes: "wide", makeup: "liner", metal: "septum", iris: "#468798" }],
  jax: ["kai", "oval", { metal: "earrings", brow: "fine" }],
  lena: ["dane", "long", { makeup: "plum", metal: "both", iris: "#8a7fab" }],
  tomas: ["sol", "oval", { eyes: "hooded", beard: "stubble" }],
  meathook: ["koa", "square", { nose: "wide", scar: "cheek", brow: "heavy", age: "mature" }],
  maestro: ["oscar", "angular", { age: "mature", metal: "earrings", beard: "goatee" }],
};
export function role(look: Look) {
  return look.signature ? signatures[look.signature] : undefined;
}
