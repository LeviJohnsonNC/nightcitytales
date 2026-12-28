import { findNpc } from "@/features/cast/npcDirectory";
import { lookForProfile, type PersonLook } from "@/engine/personLook";
import type { Appearance } from "./appearance";

// The gallery has seven actual sitters for the four original force profiles.
// A second rendering of somebody's dossier is not a second casting. Everyone
// beyond the painted lineup still gets a distinct, seeded model.
type Study = Pick<Appearance, "build" | "wear" | "head" | "colors"> & {
  profile: string;
  number: number;
};
export const opponents = {
  "street-thug": {
    profile: "street_thug",
    number: 1,
    build: "m",
    wear: "casual",
    head: "messy",
    colors: {
      skin: "#b37c55",
      hair: "#281b1a",
      top: "#576780",
      inner: "#322e32",
      trim: "#908677",
      glow: "#62ebfb",
    },
  },
  "street-thug-1": {
    profile: "street_thug",
    number: 1,
    build: "m",
    wear: "casual",
    head: "fade",
    colors: {
      skin: "#d8a37d",
      hair: "#4c3c34",
      top: "#393438",
      inner: "#3b3636",
      trim: "#958880",
      glow: "#ca6744",
    },
  },
  "street-thug-2": {
    profile: "street_thug",
    number: 2,
    build: "w",
    wear: "ganger",
    head: "undercut",
    colors: {
      skin: "#c99468",
      hair: "#281b22",
      top: "#3e3536",
      inner: "#713f43",
      trim: "#b9896c",
      glow: "#cb554e",
    },
  },
  ganger: {
    profile: "ganger",
    number: 1,
    build: "w",
    wear: "ganger",
    head: "long",
    colors: {
      skin: "#c99468",
      hair: "#3e2829",
      top: "#a22835",
      inner: "#322b35",
      trim: "#9f7149",
      glow: "#f1505b",
    },
  },
  scavver: {
    profile: "scavver",
    number: 1,
    build: "m",
    wear: "scavver",
    head: "bald",
    colors: {
      skin: "#af8161",
      hair: "#514139",
      top: "#596366",
      inner: "#282a2b",
      trim: "#488987",
      glow: "#36f4da",
    },
  },
  "scavver-2": {
    profile: "scavver",
    number: 2,
    build: "w",
    wear: "scavver",
    head: "short",
    colors: {
      skin: "#bd845c",
      hair: "#35231e",
      top: "#657059",
      inner: "#2c292d",
      trim: "#9d8c69",
      glow: "#f0a340",
    },
  },
  "boostergang-chromer": {
    profile: "booster",
    number: 1,
    build: "m",
    wear: "chromer",
    head: "jaw",
    colors: {
      skin: "#b37c55",
      hair: "#221d25",
      top: "#392d38",
      inner: "#382b31",
      trim: "#978597",
      glow: "#65daff",
    },
  },
} as const satisfies Record<string, Study>;
export type Opponent = keyof typeof opponents;
export function paintedOpponent(key: string, name: string, look: PersonLook) {
  // The solo scavver and ganger also sit for the first member of
  // their respective crews. Larger crews use the remaining seeded faces.
  const numbered = /^(.+) 1$/.exec(name.trim());
  const id = (findNpc(name) ?? (numbered ? findNpc(numbered[1]!) : null))?.id;
  if (!id || !Object.hasOwn(opponents, id)) return;
  const { profile, number, ...drawing } = opponents[id as Opponent];
  // A custom character can share a dossier name. Match buildForce's key
  // and number, and defer to every explicit detail in an authored look.
  if (key !== profile + "_" + number || look.as !== lookForProfile(profile)) return;
  if (Object.entries(look).some(([k, v]) => k !== "as" && v !== undefined)) return;
  return { ...drawing, id };
}
