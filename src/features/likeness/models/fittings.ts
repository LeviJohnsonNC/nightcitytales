import type { Outfit, Extra } from "@/features/play/people/costumes";
import type { Resident } from "./residents";
import type { Pattern } from "./wardrobe";

// The sheet book predates the illustrated regulars. A vest could only
// come with spikes and a cook always received a metal arm. Keep just
// what the artwork actually calls for, without changing inventory.
type Fitting = { top?: Pattern; extras?: readonly Extra[]; eyewear?: readonly string[] };
const fittings: Partial<Record<Resident, Fitting>> = {
  "street-thug": { top: "salvage", extras: ["chain", "gloves"], eyewear: ["opticL", "eyeL"] },
  "street-thug-1": { top: "street", extras: ["gloves", "holster", "chain"] },
  "street-thug-2": { top: "outlaw", extras: ["chain", "gloves", "holster"] },
  ganger: { top: "racer", extras: ["chain", "holster", "wristscreen"] },
  scavver: {
    top: "salvage",
    extras: ["toolbelt", "chromeHand", "kneepads"],
    eyewear: ["opticL", "eyeL"],
  },
  "scavver-2": { top: "worker", extras: ["chromeHand", "toolbelt", "backpack"] },
  "street@u8": { eyewear: ["lifted"], extras: ["stripes", "toolbelt", "gloves", "harness"] },
  "dr-halvor-ness": { eyewear: ["rounds"] },
  "home@t7": { eyewear: ["catEars"] },
  "the-quartermaster": { extras: ["gloves"], eyewear: ["hood", "respirator", "shades"] },
  "wakako-okada": { eyewear: ["glasses"] },
  olin: { top: "racer", extras: ["chain"] },
  gio: { top: "host", extras: [] },
  merle: { extras: ["kneepads"] },
  tavi: { top: "salvage", extras: ["bag", "wristscreen"] },
  lenora: { top: "lapel", extras: [] },
  winnie: { extras: ["kneepads"] },
  zuzu: { extras: ["kneepads"] },
  harlan: { extras: ["bag", "chromeHand", "kneepads"] },
  inez: { top: "apron", extras: ["apron"] },
  ayu: { extras: ["toolbelt"] },

  "marcus-tally-oyelaran": { top: "salvage", extras: ["chain"] },
  "dinh-bao-tran": { top: "salvage" },
  "rosalind-achebe": { top: "lapel" },
  "emeka-duarte": { top: "salvage", extras: ["chain"] },
  "sal-ozturk": { top: "salvage" },
  "teodora-teo-vasquez": { top: "salvage" },
  "priya-raghunathan": { top: "lapel" },
  "beniamino-benny-sarto": { top: "salvage" },
  "song-ha-eun": { top: "lapel" },
  "odalys-kimura": { top: "cardigan" },
  "ma-tsatsu": { top: "cardigan", extras: [] },
  "guadalupe-mama-welles": { top: "cardigan", extras: [] },
  "bern-halloran": { extras: ["chromeArm", "kneepads"] },
  "emil-kovac": { eyewear: ["lifted"], top: "salvage", extras: ["toolbelt", "wristscreen"] },
  "odalys-ferrer": { top: "lapel", extras: [] },
  "toshiro-bell": { eyewear: ["glasses"], top: "lapel", extras: [] },
  "street@o3": { top: "cardigan", extras: [] },
  "street@h4": { top: "apron", extras: ["apron"] },
  "street@j1": { top: "salvage", extras: [] },
  "street@w1": { top: "salvage", extras: ["toolbelt", "wristscreen"] },
  "gun_shop@w1": { top: "salvage" },
  "street@x5": { top: "salvage" },
  "gun_shop@t2": { top: "salvage" },
  "gun_shop@s4": { top: "salvage" },
  "armorer@a13": { top: "host", extras: [] },
  "street@c2": { top: "cardigan", extras: [] },
  "street@b14": { top: "apron", extras: ["apron"] },
  "gun_shop@e7": { eyewear: ["glasses"], top: "host", extras: [] },
  "armorer@q5": { top: "salvage", extras: ["toolbelt"] },
  "gun_shop@l5": { eyewear: ["glasses"], top: "salvage", extras: [] },
};
export function fittedCostume(look: Outfit, portrait: string) {
  const { top, extras, eyewear } = fittings[portrait as Resident] ?? {};
  return { top, eyewear, costume: extras ? { ...look, extras } : look };
}
