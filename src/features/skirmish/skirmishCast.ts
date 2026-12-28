/** Who everybody in a fight is: what they are called, and what they look like. The people of
 * the test fights are written down here; anybody else is dressed by `lifeCast.ts`.
 *
 * Each has an outline and a color nobody else on the floor has, because telling who is who
 * at a glance is half of playing well. */
import {
  grenadeOf,
  gunIn,
  specOf,
  stillToCome,
  type CharacterId,
  type Fighter,
  type GrenadeId,
  type PersonId,
  type Skirmish,
} from "@/engine/skirmish";
import { kindOf, kindOfBlade } from "./heldKinds";
import { storedPart } from "../likeness/equipment";
import type { Appearance } from "@/features/play/people/appearance";
import { FIGURE_PARTS, type FigurePart, type HeldKind } from "@/features/play/people/figureParts";
import type { Manner } from "./figures/moves";

export type Who = Pick<Fighter, "id" | "role" | "as" | "name">;
/** Everybody there is a drawing of. */
export type CastId = CharacterId | PersonId;
/** Clothes nobody wears who does not move (`tools/art/people/wardrobe.ts`). */
type Wear = Appearance["wear"] | "breacher" | "hauler" | "sawbones";
export type Look = Omit<Appearance, "wear"> & { wear: Wear; signature?: CastId };
export type Part = {
  name: string;
  /** What they are for, in a line. */
  does: string;
  voice: "low" | "high";
  manner: Manner;
  look: Look;
  /** On their other arm the whole time, or on their back. */
  carries?: FigurePart;
  /** What it is, where it is nobody. */
  thing?: FigurePart;
};
const look = (
  wear: Wear,
  build: Appearance["build"],
  head: string,
  size: number,
  colors: Appearance["colors"],
  hat: Appearance["hat"] = {},
): Look => ({ wear, build, head, size, colors, hat });

// Carry the actor id on the look so dressing, cloning and background
// loading preserve the face independently of this table's object identity.
function named(cast: Record<CastId, Part>) {
  for (const id of Object.keys(cast) as CastId[]) cast[id].look.signature = id;
  return cast;
}
export const CAST = named({
  // Ten people to be.
  solo: {
    name: "Vex",
    does: "Paid to walk in first. Hits hardest when nobody can hide.",
    voice: "low",
    manner: "runner",
    // Only the named skirmish Solo has this signature outfit. Campaign
    // players keep their own identity, wardrobe and installed hardware.
    look: {
      ...look("runner", "m", "shades", 1.02, {
        top: "#30282a",
        inner: "#232228",
        bottom: "#292528",
        shoes: "#252025",
        leather: "#412a26",
        trim: "#b53622",
        glow: "#49dfff",
        metal: "#a9b5c6",
        skin: "#a66b50",
        hair: "#241a18",
      }),
    },
  },
  netrunner: {
    name: "Null",
    does: "Doesn't need to shoot you to ruin your gun.",
    voice: "high",
    manner: "runner",
    look: look("runner", "w", "undercut", 1, {
      top: "#2b93a8",
      inner: "#3b3d4c",
      bottom: "#4a5272",
      shoes: "#3a3333",
      leather: "#6b482c",
      trim: "#5ff0ff",
      glow: "#ff4fb4",
      metal: "#a5b0c4",
      skin: "#c99468",
      hair: "#ff5aa8",
    }),
  },
  tech: {
    name: "Rivet",
    does: "Brings something with three legs and no manners.",
    voice: "high",
    manner: "heavy",
    look: look("tech", "w", "goggles", 0.98, {
      top: "#e8a51c",
      inner: "#3a3f49",
      bottom: "#d2921a",
      shoes: "#3b2a20",
      leather: "#5a3a22",
      extra: "#3f4c58",
      trim: "#ff6a1e",
      glow: "#7dff5e",
      metal: "#b9c2cc",
      skin: "#e2b08c",
      hair: "#b8431f",
    }),
  },
  medtech: {
    name: "Suture",
    does: "Knows exactly how much it takes. And a little more.",
    voice: "low",
    manner: "runner",
    look: look("medic", "m", "glasses", 1.01, {
      top: "#eef1f3",
      inner: "#7d1f28",
      bottom: "#4d5a63",
      shoes: "#2c3136",
      leather: "#b3202c",
      extra: "#d6212f",
      trim: "#ff3b45",
      glow: "#59ffd0",
      metal: "#aebac4",
      skin: "#d9a784",
      hair: "#26201f",
    }),
  },
  rockerboy: {
    name: "Howl",
    does: "Louder than anything you brought.",
    voice: "low",
    manner: "rusher",
    look: look("rocker", "m", "long", 1.03, {
      top: "#5b1f7c",
      inner: "#111217",
      bottom: "#22222b",
      shoes: "#1c1a20",
      leather: "#6a2590",
      extra: "#f03fd0",
      trim: "#ff3fe0",
      glow: "#ff3fe0",
      metal: "#c6ccd8",
      skin: "#efc6a6",
      hair: "#f4e7a8",
    }),
  },
  media: {
    name: "Flash",
    does: "Puts everybody in the light, and keeps filming.",
    voice: "high",
    manner: "ghost",
    look: look("media", "w", "afro", 1, {
      top: "#3fae5a",
      inner: "#f2f3ea",
      bottom: "#3c4453",
      shoes: "#e9ecef",
      leather: "#2a2d33",
      extra: "#20242b",
      trim: "#c8ff4a",
      glow: "#c8ff4a",
      metal: "#9fb0b6",
      skin: "#6f4630",
      hair: "#2a1713",
    }),
  },
  lawman: {
    name: "Harker",
    does: "Has a badge, a radio, and two people outside.",
    voice: "low",
    manner: "suit",
    look: look(
      "longcoat",
      "m",
      "brim",
      1.04,
      {
        top: "#b08a52",
        inner: "#2a3244",
        bottom: "#39404e",
        shoes: "#2a211c",
        leather: "#5a3f27",
        trim: "#3f86ff",
        glow: "#3f86ff",
        metal: "#b0b8c4",
        skin: "#c48f6b",
        hair: "#5a5148",
      },
      { extra: "#7b5c33" },
    ),
  },
  exec: {
    name: "Sterling",
    does: "Would rather pay. Has other things up both sleeves.",
    voice: "high",
    manner: "suit",
    look: look("suit", "w", "bun", 1.01, {
      top: "#1d2b5c",
      inner: "#f0ead8",
      extra: "#d8aa3a",
      bottom: "#1a2650",
      shoes: "#15161c",
      leather: "#1a1c26",
      trim: "#f3c14a",
      glow: "#f3c14a",
      metal: "#d7b25c",
      skin: "#f0cdb2",
      hair: "#14131a",
    }),
  },
  fixer: {
    name: "Penny",
    does: "Never goes anywhere without leaving something there first.",
    voice: "high",
    manner: "ghost",
    look: look("furcoat", "w", "shades", 1, {
      top: "#0f7f6c",
      inner: "#17181d",
      extra: "#e8efe6",
      bottom: "#1f2229",
      shoes: "#17181d",
      leather: "#c9a13c",
      trim: "#ffd35e",
      glow: "#36ffc6",
      metal: "#e0b64e",
      skin: "#9a6748",
      hair: "#e8503a",
    }),
  },
  nomad: {
    name: "Diesel",
    does: "The car is family. So is what it does to a room.",
    voice: "low",
    manner: "heavy",
    look: look(
      "nomad",
      "m",
      "bandana",
      1.04,
      {
        top: "#8a5a34",
        inner: "#d9cdb2",
        extra: "#e0672a",
        bottom: "#56604f",
        shoes: "#3b2c21",
        leather: "#5f3d25",
        trim: "#ff8f3a",
        glow: "#ff8f3a",
        metal: "#a59b8c",
        skin: "#a9724d",
        hair: "#2d221c",
      },
      { extra: "#23262d" },
    ),
  },
  // And who is waiting for them. The club's own first.
  saint: {
    name: "Saint",
    does: "Rusher. Wants to be next to you.",
    voice: "low",
    manner: "rusher",
    look: look("ganger", "m", "mohawk", 1.02, {
      leather: "#b3262c",
      inner: "#454653",
      bottom: "#3d4254",
      shoes: "#2d2727",
      trim: "#f0b030",
      glow: "#ffb21e",
      metal: "#a8b2c0",
      skin: "#e6b896",
      hair: "#f2c230",
    }),
  },
  deacon: {
    name: "Deacon",
    does: "Rusher. More metal than man, and coming.",
    voice: "low",
    manner: "rusher",
    look: look("chromer", "m", "baldbeard", 1.04, {
      top: "#7c2a18",
      inner: "#33323a",
      bottom: "#51463c",
      shoes: "#26221f",
      leather: "#7c2a18",
      trim: "#ff5a1e",
      glow: "#ff3b1e",
      metal: "#c9b29a",
      skin: "#b98763",
      hair: "#1f1816",
    }),
  },
  bulwark: {
    name: "Bulwark",
    does: "Gunner. Pins you behind whatever you hide behind.",
    voice: "low",
    manner: "heavy",
    look: look(
      "merc",
      "m",
      "riot",
      1.06,
      {
        top: "#5c6a4b",
        trim: "#ff8a1e",
        inner: "#3c4238",
        bottom: "#4b5340",
        shoes: "#2c2a27",
        leather: "#4c4537",
        glow: "#ff8a1e",
        metal: "#9aa58c",
        skin: "#966546",
        hair: "#241c1a",
      },
      { extra: "#59654c" },
    ),
  },
  wisp: {
    name: "Wisp",
    does: "Flanker. Goes round your cover.",
    voice: "high",
    manner: "ghost",
    look: look(
      "longcoat",
      "w",
      "visor",
      0.98,
      {
        top: "#6b43a8",
        inner: "#2c2540",
        bottom: "#3a3357",
        shoes: "#241f33",
        leather: "#3f3558",
        glow: "#b98cff",
        trim: "#b98cff",
        metal: "#b4b0cc",
        skin: "#7b513a",
        hair: "#d8dde6",
      },
      { extra: "#2c2540" },
    ),
  },
  lund: {
    name: "Mr. Lund",
    does: "Handler. Close, armored, in no hurry.",
    voice: "low",
    manner: "suit",
    look: look("suit", "m", "shades", 1.03, {
      top: "#d9dde4",
      trim: "#f4f6fa",
      inner: "#23262e",
      extra: "#c8182c",
      bottom: "#c3c8d2",
      shoes: "#23262e",
      leather: "#23262e",
      glow: "#ff2a3c",
      metal: "#aeb8c4",
      skin: "#d8a37d",
      hair: "#1f1c1f",
    }),
  },
  mercy: {
    name: "Mercy",
    does: "Medic. Puts the others back on their feet.",
    voice: "high",
    manner: "ghost",
    look: look("sawbones", "w", "scrubcap", 0.99, {
      top: "#e0568c",
      inner: "#2a2230",
      bottom: "#4a3a4e",
      shoes: "#e9ecef",
      leather: "#8f1620",
      extra: "#e0568c",
      trim: "#54ff9a",
      glow: "#54ff9a",
      metal: "#b6bfca",
      skin: "#8a5a3c",
      hair: "#2a1713",
    }),
  },
  // The tower's.
  aegis: {
    name: "Aegis",
    does: "Shield. Nothing gets in from the front.",
    voice: "low",
    manner: "shield",
    carries: "held-shield",
    look: look(
      "breacher",
      "m",
      "riot",
      1.05,
      {
        top: "#2f5f9c",
        inner: "#1b2433",
        bottom: "#26344c",
        shoes: "#16191f",
        leather: "#1f2733",
        trim: "#dfe8f2",
        glow: "#4fe3ff",
        metal: "#aab8ca",
        skin: "#c48f6b",
        hair: "#1f1c1f",
      },
      { extra: "#24487a" },
    ),
  },
  trooper: {
    name: "Kessler",
    does: "Gunner. Salaried, insured, and a good shot.",
    voice: "low",
    manner: "heavy",
    look: look(
      "merc",
      "m",
      "helmet",
      1.03,
      {
        top: "#77818f",
        inner: "#262b33",
        bottom: "#454e5c",
        shoes: "#1b1d22",
        leather: "#2c323c",
        trim: "#d8ff3e",
        glow: "#d8ff3e",
        metal: "#c3ccd6",
        skin: "#e2b08c",
        hair: "#2a2422",
      },
      { extra: "#8d97a5" },
    ),
  },
  oracle: {
    name: "Oracle",
    does: "Netrunner. Stays at the back, and goes for your chrome.",
    voice: "high",
    manner: "ghost",
    look: look(
      "robe",
      "w",
      "hoodmask",
      1,
      {
        top: "#1d1a26",
        inner: "#0f0e14",
        bottom: "#17151f",
        shoes: "#0f0e14",
        leather: "#2a2436",
        trim: "#8c1f7a",
        glow: "#ff3df2",
        metal: "#b9a9d0",
        skin: "#efc6a6",
        hair: "#e9edf2",
      },
      { extra: "#231f2e" },
    ),
  },
  magpie: {
    name: "Magpie",
    does: "Drone. Flies over whatever you hide behind.",
    voice: "high",
    manner: "heavy",
    thing: "thing-hunter",
    look: look("merc", "m", "riot", 1, {
      top: "#e9eef3",
      extra: "#2b3038",
      trim: "#ff3b30",
      glow: "#ff2a22",
      metal: "#9aa6b4",
      leather: "#2b3038",
    }),
  },
  // And whoever collects on you in the yard.
  vesper: {
    name: "Vesper",
    does: "Sniper. First a red line, then the shot.",
    voice: "high",
    manner: "ghost",
    look: look(
      "poncho",
      "w",
      "hood",
      1.01,
      {
        top: "#cdbb95",
        inner: "#3a342b",
        bottom: "#5b5343",
        shoes: "#2f2820",
        leather: "#4a3a28",
        trim: "#a5342b",
        glow: "#ff3a2e",
        metal: "#a59b8c",
        skin: "#6f4630",
        hair: "#1c1514",
      },
      { extra: "#b7a47d" },
    ),
  },
  ox: {
    name: "Ox",
    does: "Heavy. Slow, and nothing you hide behind lasts.",
    voice: "low",
    manner: "heavy",
    look: look(
      "hauler",
      "m",
      "welder",
      1.09,
      {
        top: "#d99a17",
        inner: "#2a2620",
        bottom: "#4b4438",
        shoes: "#211d19",
        leather: "#5a4a35",
        extra: "#33363b",
        trim: "#1d1d20",
        glow: "#ff6a1a",
        metal: "#9b9488",
        skin: "#b98763",
        hair: "#1f1816",
      },
      { extra: "#e0a81f" },
    ),
  },
  hound: {
    name: "Hound",
    does: "Rusher. Gets paid by the head.",
    voice: "low",
    manner: "rusher",
    look: look("punk", "m", "locs", 1.03, {
      top: "#2456c8",
      inner: "#1c1d25",
      bottom: "#2c3145",
      shoes: "#1a1a1f",
      leather: "#2456c8",
      trim: "#e8ff3a",
      glow: "#b7ff2a",
      metal: "#b4bfcc",
      skin: "#7b513a",
      hair: "#d9f23c",
    }),
  },
  kiln: {
    name: "Kiln",
    does: "Burner. Wants to be close, and there is a tank on their back.",
    voice: "low",
    manner: "heavy",
    carries: "held-tank",
    look: look(
      "firefighter",
      "m",
      "welder",
      1.04,
      {
        top: "#2a2628",
        inner: "#6b1a12",
        bottom: "#1f1c1e",
        shoes: "#141213",
        leather: "#7a3b1a",
        extra: "#e8481c",
        trim: "#ffb400",
        glow: "#ff7a1a",
        metal: "#8a8480",
        skin: "#a8705a",
        hair: "#1a1412",
      },
      { extra: "#d8c9a8", glow: "#ffb02e" },
    ),
  },
  coyote: {
    name: "Coyote",
    does: "Flanker. Goes round your cover.",
    voice: "high",
    manner: "ghost",
    look: look(
      "nomad",
      "w",
      "cap",
      0.99,
      {
        top: "#1f8f8a",
        inner: "#e8d9b4",
        bottom: "#5a4636",
        shoes: "#33261d",
        leather: "#6b4a2c",
        extra: "#ff7a35",
        trim: "#ff7a35",
        glow: "#ff7a35",
        metal: "#b0a898",
        skin: "#d9a784",
        hair: "#a8431f",
      },
      { extra: "#ff7a35" },
    ),
  },
  doc: {
    name: "Doc Amari",
    does: "Medic. Keeps the others earning.",
    voice: "low",
    manner: "ghost",
    look: look(
      "medic",
      "m",
      "hoodmask",
      1,
      {
        top: "#46543a",
        inner: "#2a2e26",
        bottom: "#3b3f36",
        shoes: "#22231f",
        leather: "#c9ccbf",
        extra: "#e7eadf",
        trim: "#4dff8d",
        glow: "#4dff8d",
        metal: "#a9b2a2",
        skin: "#c99468",
        hair: "#26201f",
      },
      { extra: "#39452f" },
    ),
  },
  // Who comes when a Lawman calls.
  boyd: {
    name: "Officer Boyd",
    does: "NCPD. On your side tonight.",
    voice: "low",
    manner: "heavy",
    look: look(
      "cop",
      "m",
      "peaked",
      1.02,
      {
        top: "#2b4a86",
        inner: "#1c2233",
        bottom: "#26304a",
        shoes: "#17181c",
        leather: "#1c1d24",
        extra: "#ffd23f",
        trim: "#4fa0ff",
        glow: "#4fa0ff",
        metal: "#aab6c6",
        skin: "#d9a27c",
        hair: "#3a2a22",
      },
      { extra: "#223c70" },
    ),
  },
  reyes: {
    name: "Officer Reyes",
    does: "NCPD. On your side tonight.",
    voice: "high",
    manner: "heavy",
    look: look(
      "cop",
      "w",
      "helmet",
      1,
      {
        top: "#2b4a86",
        inner: "#1c2233",
        bottom: "#26304a",
        shoes: "#17181c",
        leather: "#1c1d24",
        extra: "#ffd23f",
        trim: "#4fa0ff",
        glow: "#4fa0ff",
        metal: "#aab6c6",
        skin: "#7b513a",
        hair: "#1c1514",
      },
      { extra: "#e6ebf2" },
    ),
  },
  // The ones a fight can be about, and the ones who came along.
  zero: {
    name: "Zero",
    does: "Courier. Not here to fight. Here to leave.",
    voice: "high",
    manner: "runner",
    look: look("runner", "m", "goggles", 0.99, {
      top: "#f0632b",
      inner: "#1b1d24",
      bottom: "#23262f",
      shoes: "#e8ecef",
      leather: "#c94a1a",
      extra: "#15171c",
      trim: "#ffe14d",
      glow: "#ffe14d",
      metal: "#b9c2cc",
      skin: "#d6a07c",
      hair: "#f5f0c8",
    }),
  },
  noor: {
    name: "Noor",
    does: "Saw something. Has to get out of here alive.",
    voice: "high",
    manner: "suit",
    look: look("office", "w", "bob", 0.97, {
      top: "#f4d35e",
      inner: "#ffffff",
      bottom: "#6b4f8a",
      shoes: "#3a2c4a",
      leather: "#8a6bb0",
      extra: "#f7e7a6",
      trim: "#7ce0ff",
      glow: "#7ce0ff",
      metal: "#c3cad3",
      skin: "#a8714c",
      hair: "#1b1420",
    }),
  },
  ash: {
    name: "Ash",
    does: "With you. A rifle, and the patience for it.",
    voice: "high",
    manner: "runner",
    look: look("merc", "w", "braid", 1, {
      top: "#e6e9ec",
      inner: "#3b4048",
      bottom: "#4a515c",
      shoes: "#24272d",
      leather: "#c2452d",
      extra: "#aeb6bf",
      trim: "#37ffb0",
      glow: "#37ffb0",
      metal: "#b5bec8",
      skin: "#7b4a30",
      hair: "#d8452e",
    }),
  },
  rook: {
    name: "Rook",
    does: "With you. A shotgun, and fists made for a door.",
    voice: "low",
    manner: "heavy",
    look: look("bouncer", "m", "mohawk", 1.07, {
      top: "#c7f03a",
      inner: "#14161a",
      bottom: "#2a2e35",
      shoes: "#191b1f",
      leather: "#3b3f47",
      extra: "#dff58a",
      trim: "#37ffb0",
      glow: "#37ffb0",
      metal: "#cfd6de",
      skin: "#5a3826",
      hair: "#37ffb0",
    }),
  },
  sparrow: {
    name: "Sparrow",
    does: "With you. Good with a lock, and with anything that has a plug.",
    voice: "high",
    manner: "runner",
    look: look("tech", "w", "messy", 0.97, {
      top: "#37b8a0",
      inner: "#1e2329",
      bottom: "#39424d",
      shoes: "#20262c",
      leather: "#2a7f70",
      extra: "#f2f5f6",
      trim: "#37ffb0",
      glow: "#ffd84a",
      metal: "#a9b5c6",
      skin: "#e8bfa0",
      hair: "#f4f4ff",
    }),
  },
  jax: {
    name: "Jax",
    does: "Not themselves. Whoever is running them is.",
    voice: "low",
    manner: "rusher",
    look: look("tank", "m", "buzz", 1.01, {
      top: "#d8d2ff",
      inner: "#7a6cff",
      bottom: "#3b3560",
      shoes: "#1f1c30",
      leather: "#8f86d8",
      extra: "#b9aeff",
      trim: "#a08cff",
      glow: "#c9b8ff",
      metal: "#c4c9d6",
      skin: "#c9a28a",
      hair: "#2a2440",
    }),
  },
  lena: {
    name: "Lena",
    does: "Not themselves. Whoever is running them is.",
    voice: "high",
    manner: "rusher",
    look: look("clubber", "w", "long", 0.99, {
      top: "#b7a6ff",
      inner: "#ece6ff",
      bottom: "#544a86",
      shoes: "#241f38",
      leather: "#8f7fe0",
      extra: "#e3dbff",
      trim: "#a08cff",
      glow: "#c9b8ff",
      metal: "#c4c9d6",
      skin: "#b98567",
      hair: "#ffffff",
    }),
  },
  tomas: {
    name: "Tomas",
    does: "Not themselves. Whoever is running them has given them a gun.",
    voice: "low",
    manner: "suit",
    look: look("evening", "m", "swept", 1.02, {
      top: "#8f83c9",
      inner: "#f5f2ff",
      bottom: "#2f2a4c",
      shoes: "#191627",
      leather: "#6d61ad",
      extra: "#cfc6f5",
      trim: "#a08cff",
      glow: "#c9b8ff",
      metal: "#c4c9d6",
      skin: "#8a5c44",
      hair: "#15121c",
    }),
  },
  meathook: {
    name: "Meathook",
    does: "More chrome than anybody should have. Nobody home.",
    voice: "low",
    manner: "rusher",
    look: look("chromer", "m", "jaw", 1.16, {
      top: "#8f1420",
      inner: "#1d1418",
      bottom: "#2c2024",
      shoes: "#120d0f",
      leather: "#5e0d16",
      extra: "#d63a2a",
      trim: "#ff2222",
      glow: "#ff2222",
      metal: "#d9dde2",
      skin: "#8d7a72",
      hair: "#1a1114",
    }),
  },
  maestro: {
    name: "The Maestro",
    does: "Runs the room, and everybody in it.",
    voice: "low",
    manner: "suit",
    look: look("furcoat", "m", "visor", 1.06, {
      top: "#f7f7ff",
      inner: "#1a1030",
      bottom: "#20163a",
      shoes: "#0f0a1c",
      leather: "#dcd6ff",
      extra: "#ff3da5",
      trim: "#ff3da5",
      glow: "#ff3da5",
      metal: "#c9cede",
      skin: "#d8b199",
      hair: "#f7f7ff",
    }),
  },
});
/** Who somebody in a fight is drawn as. `who` is what the player is. */
export type Casting = (f: Who, who: CharacterId) => Part;
/** The people above: the ones a test fight has. */
export const partOf: Casting = (f, who) => CAST[f.as ?? who];
export const nameOf = (f: Who) =>
  f.role === "you"
    ? "You"
    : f.role === "turret"
      ? "Your turret"
      : (f.name ?? partOf(f, "solo").name);
/** Whether there is nobody in there. */
export const isThing = (f: Pick<Fighter, "role">) => f.role === "turret" || f.role === "drone";
/** The small picture of each of the ten, out of `tools/scenes/skirmish-faces.mjs`. */
export const faceOf = (who: CharacterId) =>
  `${import.meta.env.BASE_URL}images/people/skirmish/${who}.webp`;
export { kindOf, kindOfBlade } from "./heldKinds";
export const heldBy = (f: Fighter): HeldKind | null => {
  const gun = gunIn(f);
  return isThing(f) ? null : gun ? kindOf(gun) : f.blade ? kindOfBlade(f.blade) : null;
};
const KNOWN: ReadonlySet<string> = new Set(FIGURE_PARTS);
/** Which figures somebody is put together from: what they wear, their head, and what is in
 * their hands. Anything there is no figure of is drawn as the nearest thing there is one of,
 * because a fight nobody can see is worse than a wrong hat. */
export function figureOf({ wear, head, build, kit }: Look, kind: HeldKind | null) {
  const one = (name: string, other: FigurePart) => (KNOWN.has(name) ? (name as FigurePart) : other);
  return {
    body: one(`body-${kit?.layer ?? wear}-${build}`, `body-merc-${build}`),
    head: one(`head-${head}-${build}`, build === "w" ? "head-undercut-w" : "head-shades-m"),
    held: kind && one(`held-${kind}`, "held-heavyPistol"),
  };
}
const partsOf = (
  { thing, carries, look }: Part,
  kinds: readonly (HeldKind | null)[],
): FigurePart[] => {
  if (thing) return [thing];
  return (kinds.length ? kinds : [null]).flatMap((kind) => {
    const { body, head, held } = figureOf(look, kind);
    return [
      body,
      head,
      ...(look.kit?.weapons.map(storedPart) ?? []),
      ...(held ? [held] : []),
      ...(carries ? [carries] : []),
    ];
  });
};
/** What only one Role ever puts on the floor. */
const THINGS: Partial<Record<CharacterId, readonly FigurePart[]>> = {
  tech: ["thing-turret"],
  media: ["thing-drone"],
  fixer: ["held-launcher"],
  nomad: ["thing-car"],
  lawman: (["boyd", "reyes"] as const).flatMap((id) =>
    partsOf(CAST[id], [kindOf(specOf("officer").gun!)]),
  ),
};
/** Everything anybody in this fight could be wearing or holding, whoever may turn up later
 * included, so that nobody stands at the door waiting for it. */
export function wardrobeOf(
  state: Skirmish,
  cast: Casting = partOf,
  looks?: Set<Look>,
): FigurePart[] {
  if (state.who === "lawman")
    for (const officer of [CAST.boyd, CAST.reyes]) looks?.add(officer.look);
  const parts = [...Object.values(state.fighters), ...stillToCome(state)]
    .filter((f) => f.role !== "turret" && f.role !== "officer")
    .flatMap((f) => {
      const part = cast(f, state.who);
      if (!part.thing) looks?.add(part.look);
      return partsOf(part, [
        ...f.guns.map(kindOf),
        ...(f.blade ? [kindOfBlade(f.blade)] : []),
        ...(f.id === "you" ? (state.arms ?? []).map((a) => kindOfBlade(a.blade)) : []),
        ...(f.id === "you" && state.fitted.includes("wolvers") ? (["claws"] as const) : []),
      ]);
    });
  const tube =
    state.launcher || Object.keys(state.grenades).some((k) => grenadeOf(k as GrenadeId).flat);
  const theirs: FigurePart[] = [
    ...(state.ward === undefined ? [] : (["held-shield"] as const)),
    ...(tube ? (["held-launcher"] as const) : []),
  ];
  return [...new Set([...(THINGS[state.who] ?? []), ...theirs, ...parts])];
}
