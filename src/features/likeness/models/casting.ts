import type { CastId, Look } from "@/features/skirmish/skirmishCast";
import type { Likeness } from "@/engine/likeness";
import type { Plate } from "./design";

// Individual casting for the established troupe. Costumes, movement, names
// and affiliations still come from CAST. Never guess a player's identity
// from the color of their equipment or from the role they selected.
export type Details = Partial<
  Pick<
    Likeness,
    | "hair"
    | "length"
    | "build"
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
> & {
  /** Proportion of pale whiskers in a portrait's otherwise dark beard. */
  salt?: number;
};
export type Reference = readonly [plate: Plate, face: Likeness["face"], details?: Details];
const signatures: Record<CastId, Reference | null> = {
  solo: ["vex", "square"],
  netrunner: ["nia", "heart", { metal: "both", makeup: "liner", iris: "#559a91", ink: "circuit" }],
  tech: ["ada", "oval", { freckles: true, metal: "earrings", nose: "crooked", scar: "cheek" }],
  medtech: ["kai", "long", { eyes: "narrow", beard: "stubble" }],
  rockerboy: ["ari", "angular", { metal: "both", makeup: "liner", iris: "#91acbf", scar: "brow" }],
  media: ["kaia", "round", { eyes: "wide", metal: "earrings", makeup: "crimson" }],
  lawman: [
    "oscar",
    "square",
    { eyes: "hooded", age: "weathered", scar: "brow", brow: "heavy", iris: "#5c939b" },
  ],
  exec: ["ren", "angular", { brow: "arched", makeup: "plum", metal: "earrings" }],
  fixer: ["vera", "long", { eyes: "hooded", age: "mature", metal: "earrings", makeup: "crimson" }],
  nomad: [
    "canyon",
    "square",
    { eyes: "hooded", nose: "wide", scar: "cheek", brow: "heavy", age: "mature" },
  ],
  saint: [
    "sol",
    "angular",
    { brow: "heavy", ink: "teardrop", metal: "septum", scar: "brow", iris: "#94ac75" },
  ],
  deacon: ["rusk", "round", { age: "weathered", nose: "wide", brow: "heavy", salt: 0.84 }],
  bulwark: ["jax", "square"],
  wisp: ["iris", "heart", { metal: "earrings", ink: "circuit", makeup: "plum" }],
  lund: ["park", "long", { age: "mature", nose: "narrow" }],
  mercy: ["sage", "square", { age: "mature", makeup: "liner", brow: "arched" }],
  aegis: ["sol", "long"],
  trooper: ["cy", "oval", { scar: "cheek", iris: "#748b93" }],
  oracle: ["snow", "angular", { brow: "arched", makeup: "liner", iris: "#ad71ca" }],
  magpie: null,
  vesper: ["raya", "oval", { nose: "wide", age: "mature", eyes: "hooded" }],
  ox: ["koa", "square"],
  hound: ["jax", "angular", { iris: "#658980", metal: "both", ink: "sleeves", scar: "cheek" }],
  kiln: ["park", "square"],
  coyote: ["mari", "round", { freckles: true, iris: "#7e9964", metal: "earrings" }],
  doc: ["sable", "long", { age: "weathered", brow: "heavy" }],
  boyd: ["vann", "square", { age: "mature", eyes: "narrow" }],
  reyes: ["maya", "oval", { brow: "heavy", scar: "cheek" }],
  zero: ["cross", "long", { iris: "#658980", metal: "earrings", ink: "circuit" }],
  noor: ["indigo", "angular", { brow: "arched" }],
  ash: ["zuri", "square", { nose: "wide", metal: "earrings", makeup: "liner" }],
  rook: ["koa", "round", { nose: "wide", ink: "sleeves", beard: "stubble" }],
  sparrow: ["lilac", "heart", { eyes: "wide", makeup: "liner", metal: "septum", iris: "#468798" }],
  jax: ["neel", "oval", { metal: "earrings", brow: "fine" }],
  lena: ["dane", "long", { makeup: "plum", metal: "both", iris: "#8a7fab" }],
  tomas: ["rio", "oval", { eyes: "hooded", beard: "stubble" }],
  meathook: ["morrow", "square", { nose: "wide", scar: "cheek", brow: "heavy", age: "mature" }],
  maestro: ["marc", "angular", { age: "mature", metal: "earrings", beard: "goatee" }],
};
export function role(look: Look) {
  return look.signature ? signatures[look.signature] : undefined;
}
