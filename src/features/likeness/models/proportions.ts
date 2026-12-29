import type { Likeness } from "@/engine/likeness";
import type { Plate } from "./plates";

// The photographs have bone structure of their own. Apply the difference
// from the measured face so an angular portrait does not get a second
// angular jaw. A change of dye, costume, name or role cannot enter here.
const original: Record<Plate, Likeness["face"]> = {
  aiko: "round",
  shen: "oval",
  alba: "square",
  jules: "long",
  alto: "long",
  serge: "round",
  pia: "round",
  elias: "oval",
  sita: "oval",
  onyx: "round",
  nuri: "oval",
  sage: "square",
  snow: "angular",
  sable: "long",
  iris: "heart",
  cross: "long",
  marc: "angular",
  lilac: "heart",
  zuri: "square",
  neel: "oval",
  rio: "oval",
  mari: "round",
  indigo: "angular",
  vann: "square",
  cy: "angular",
  rusk: "round",
  canyon: "square",
  morrow: "square",
  maya: "oval",
  park: "long",
  ari: "angular",
  koa: "square",
  raya: "oval",
  nia: "heart",
  dane: "long",
  vex: "square",
  sol: "angular",
  jax: "square",
  kai: "long",
  oscar: "square",
  kaia: "angular",
  ren: "angular",
  vera: "long",
  ada: "oval",
};

// Relative jaw width, cheek width, malar projection (mm), lower-face length.
const silhouettes = {
  oval: [0, 0, 0, 0],
  angular: [-0.027, 0.021, 1.6, 0.007],
  square: [0.057, 0.006, 0.27, -0.012],
  round: [0.035, 0.039, 1.2, -0.043],
  heart: [-0.056, 0.029, 1.04, -0.028],
  long: [-0.027, -0.019, -0.72, 0.048],
} as const;

export function proportions(id: Plate, f: Likeness) {
  const base = silhouettes[original[id]];
  const shape = new Float32Array(silhouettes[f.face].map((v, i) => v - base[i]!));
  // The fitted wings on the broad noses (15–17 mm) and the original
  // Nomad are already at full width before the player chooses a nose.
  const wide = [
    "canyon",
    "morrow",
    "rusk",
    "zuri",
    "raya",
    "koa",
    "onyx",
    "serge",
    "rio",
    "jax",
    "sage",
  ].includes(id);
  const hooded = id === "canyon" || id === "oscar" || id === "vera";
  const brow = { natural: 0, fine: -1, heavy: 1, arched: 0.55 }[f.brow];
  const relief = new Float32Array([
    { straight: 0, wide: 0.153, narrow: -0.124, crooked: 0.031 }[f.nose] - (wide ? 0.153 : 0),
    f.nose === "crooked" ? 2.94 : 0,
    brow -
      (id === "ren"
        ? 0.55
        : id === "canyon" || id === "oscar" || id === "rusk" || id === "sol" || id === "morrow"
          ? 1
          : 0),
    { almond: 0, narrow: -0.176, wide: 0.16, hooded: -0.087 }[f.eyes] -
      (hooded ? -0.087 : id === "kai" ? -0.176 : 0),
  ]);
  const personalized = shape.some(Boolean) || relief.some(Boolean);
  return { shape, relief, brow, personalized };
}
