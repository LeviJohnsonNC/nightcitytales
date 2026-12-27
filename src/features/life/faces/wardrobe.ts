import drawn from "@/data/cast/people-drawn.json";
import type { Appearance } from "@/features/play/people/appearance";
import type { Colors } from "@/features/play/people/peoplePaint";
import { venuePeople } from "./identity";

// Nearest existing parts to the two paintings. The sheets also put generic
// chrome on unmodified eyes and hands. Tone those materials back into the
// skin and hair. Keep the silver hand on the left of the courier's poncho.
type Outfit = Pick<Appearance, "wear" | "head" | "build"> & {
  skin: number;
  hair: string;
  cloth: Colors;
  hat?: Colors;
};

const wardrobe: Record<(typeof venuePeople)[number]["id"], Outfit> = {
  gio: {
    wear: "bartender",
    head: "messybeard",
    build: "m",
    skin: 3,
    hair: "#261b1b",
    cloth: { top: "#fff8ee", extra: "#26212a", bottom: "#24202c", trim: "#a4bcc2" },
  },
  tavi: {
    wear: "courier",
    head: "messy",
    build: "w",
    skin: 2,
    hair: "#292028",
    cloth: {
      top: "#39313a",
      inner: "#282027",
      trim: "#644834",
      leather: "#845936",
      bottom: "#272331",
    },
  },
  lenora: {
    wear: "suit",
    head: "swept",
    build: "w",
    skin: 1,
    hair: "#966044",
    cloth: { top: "#382430", inner: "#8a7378", trim: "#805f47", bottom: "#372431" },
  },
  merle: {
    wear: "nomad",
    head: "braid",
    build: "w",
    skin: 2,
    hair: "#ded7ce",
    cloth: {
      top: "#383136",
      inner: "#231e26",
      trim: "#755f57",
      bottom: "#322d31",
      extra: "#2f2526",
      leather: "#443534",
    },
  },
  olin: {
    // The open, sleeveless vest keeps the bowling shirt silhouette.
    wear: "punk",
    head: "messybeard",
    build: "m",
    skin: 4,
    hair: "#251719",
    cloth: {
      top: "#8d3034",
      leather: "#e5bd8c",
      inner: "#802320",
      extra: "#88252a",
      bottom: "#36272b",
      trim: "#993940",
    },
  },
  winnie: {
    wear: "tank",
    head: "undercut",
    build: "w",
    skin: 3,
    hair: "#302125",
    cloth: {
      top: "#d19a40",
      bottom: "#403034",
      trim: "#42242f",
      leather: "#493634",
      metal: "#463539",
    },
  },
  zuzu: {
    wear: "courier",
    head: "undercut",
    build: "w",
    skin: 5,
    hair: "#341d22",
    cloth: { top: "#e6a83c", inner: "#251920", trim: "#f5cc70", bottom: "#251e28" },
  },
  harlan: {
    wear: "poncho",
    head: "messybeard",
    build: "m",
    skin: 3,
    hair: "#342b2b",
    cloth: {
      top: "#646253",
      inner: "#2b2830",
      trim: "#8a7768",
      bottom: "#333139",
      metal: "#b5c6cf",
    },
  },
  inez: {
    wear: "cook",
    head: "glasses",
    build: "w",
    skin: 4,
    hair: "#40353b",
    cloth: { top: "#464334", extra: "#e4d1bc", trim: "#9d4d46", bottom: "#393032" },
    hat: { metal: "#b276be", dark: "#542856" },
  },
  ayu: {
    wear: "worker",
    head: "brim",
    build: "w",
    skin: 3,
    hair: "#30241b",
    cloth: { top: "#655f4f", inner: "#dbd8c5", trim: "#c5e3e3", bottom: "#655f4f" },
    hat: { extra: "#d9b877", trim: "#986852" },
  },
};

export function regularDrawing(id: keyof typeof wardrobe, size: number): Appearance {
  const { skin, hair, wear, head, build, cloth, hat } = wardrobe[id];
  const tone = drawn.skin[skin]!;
  return {
    wear,
    head,
    build,
    size,
    colors: { skin: tone, hair, glow: "#836854", metal: tone, ...cloth },
    hat: { glow: "#4d3432", metal: tone, ...hat },
  };
}
