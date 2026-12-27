import { BASE_FACE, TRAITS, type Likeness } from "@/engine/likeness";
import { sculptFeatures } from "@/features/likeness/head";
import { headOf, type HeadName } from "../wardrobe";
import type { Hair, Head } from "../figure";
import type { HairDetail } from "@/features/likeness/hair";
import { Form } from "./form";
import { headgear } from "./headgear";
import { implants } from "./implants";
import { shaded } from "./occlusion";

const style: Record<Hair, Likeness["hair"]> = {
  bald: "bald",
  buzz: "buzz",
  short: "crop",
  swept: "undercut",
  messy: "curls",
  fade: "fade",
  mohawk: "mohawk",
  bob: "bob",
  long: "long",
  ponytail: "ponytail",
  bun: "bun",
  afro: "afro",
  locs: "braids",
  braid: "braids",
  undercut: "undercut",
  thinning: "buzz",
};
// Distinct faces for frequently seen presets. Derive the remaining bone
// structures from stable asset names, independent of palette, time or outfit.
const profile: Partial<Record<HeadName, Partial<Likeness>>> = {
  patch: { face: "square", eyes: "narrow", brow: "heavy", nose: "crooked", age: "mature" },
  undercut: { face: "heart", eyes: "almond", nose: "narrow", brow: "arched" },
  goggles: { face: "round", eyes: "wide", brow: "natural", nose: "straight" },
  glasses: { face: "long", eyes: "hooded", age: "mature" },
  long: { face: "angular", nose: "straight", eyes: "narrow", brow: "fine" },
  afro: { face: "oval", nose: "wide", eyes: "almond", brow: "natural" },
  brim: { face: "angular", eyes: "hooded", nose: "crooked", age: "weathered" },
  bun: { face: "long", brow: "arched", eyes: "almond", age: "mature" },
  shades: { face: "angular", brow: "natural", nose: "straight", eyes: "narrow" },
  bandana: { face: "square", brow: "heavy", nose: "wide", age: "mature" },
  thinning: { age: "weathered", face: "long" },
};

function features(name: HeadName, s: Head): Likeness {
  const seed = [...name].reduce((a, c) => (a * 17 + c.charCodeAt(0)) % 65521, s.woman ? 5 : 13);
  const pick = <T>(items: readonly T[], step: number) =>
    items[Math.floor(seed / step) % items.length]!;
  return {
    ...BASE_FACE,
    frame: s.woman ? "curved" : "straight",
    face: pick(TRAITS.face, 1),
    nose: pick(TRAITS.nose, 7),
    brow: pick(TRAITS.brow, 31),
    eyes: pick(TRAITS.eyes, 127),
    age: pick(["smooth", "smooth", "mature"] as const, 443),
    ...profile[name],
    hair: style[s.hair],
    beard: s.beard === "moustache" ? "mustache" : (s.beard ?? "none"),
    length:
      s.hair === "short" || s.hair === "messy"
        ? "shorter"
        : s.hair === "locs"
          ? "longer"
          : "standard",
    optics: s.chrome === "eyes" ? "luminous" : "natural",
    makeup:
      s.woman && (name === "shades" || name === "undercut" || name === "long") ? "liner" : "none",
  };
}

export function headMesh(name: HeadName, woman: boolean) {
  const spec = headOf(name, woman);
  const b = new Form({ top: "tee", woman });
  b.fix("head");
  b.attach("head");
  const covered = !!spec.hat && !["visor", "bandana"].includes(spec.hat);
  const detail: HairDetail =
    name === "shades" && woman
      ? "fringe"
      : spec.hair === "swept"
        ? "swept"
        : spec.hair === "locs"
          ? "locs"
          : spec.hair === "thinning"
            ? "receding"
            : "regular";
  const on = sculptFeatures(b, features(name, spec), covered, undefined, detail);
  // Feature 7 denotes rigid fittings on a baked head. Keep the outfit's
  // palette on hats while the skin, eyebrows and eyes use face pigments.
  b.flex(7);
  implants(b, spec, on);
  headgear(b, spec);
  return shaded(b.finish(), 29, 44);
}
