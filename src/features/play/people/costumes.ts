/** What every outfit and every head is made of. Their colours, and who wears them, are
 * `src/data/cast/people-looks.json`: these are only shapes. */
export type Hair =
  | "bald"
  | "buzz"
  | "short"
  | "swept"
  | "messy"
  | "fade"
  | "mohawk"
  | "bob"
  | "long"
  | "ponytail"
  | "bun"
  | "afro"
  | "locs"
  | "braid"
  | "undercut"
  | "thinning";
export type Top =
  | "tee"
  | "tank"
  | "shirt"
  | "jacket"
  | "bomber"
  | "hoodie"
  | "coat"
  | "scrubs"
  | "coverall"
  | "waistcoat"
  | "suit"
  | "dress"
  | "robe"
  | "vest"
  | "plate"
  | "cardigan"
  | "poncho"
  | "crop";
export type Extra =
  | "apron"
  | "toolbelt"
  | "stripes"
  | "badge"
  | "stethoscope"
  | "tie"
  | "scarf"
  | "bag"
  | "backpack"
  | "kneepads"
  | "pauldrons"
  | "chromeArm"
  | "chromeArms"
  | "gloves"
  | "collar"
  | "fur"
  | "chain"
  | "cross"
  | "camera"
  | "holster"
  | "studs"
  | "cape"
  | "medbag"
  | "beltbuckle"
  | "cables"
  | "insignia"
  // What makes it Night City, on anybody.
  | "piping"
  | "chromeHand"
  | "chromeLeg"
  | "neckport"
  | "wristscreen"
  | "glowsoles"
  | "harness"
  | "spine";
export type Outfit = {
  woman?: boolean;
  /** The player's jacket has a single surface for tailoring and screen printing. */
  patterned?: boolean;
  /** 1 is ordinary. */
  build?: number;
  belly?: number;
  top: Top;
  sleeve?: "none" | "short" | "rolled" | "long";
  legs?: "trousers" | "cargo" | "slim" | "skirt" | "shorts" | "longskirt" | "tights";
  shoes?: "boots" | "trainers" | "shoes" | "heels" | "platforms";
  extras?: readonly Extra[];
};
export type Head = {
  woman?: boolean;
  hair: Hair;
  beard?: "stubble" | "full" | "goatee" | "moustache";
  hat?:
    | "cap"
    | "beanie"
    | "hardhat"
    | "brim"
    | "helmet"
    | "visor"
    | "hood"
    | "bandana"
    | "peaked"
    | "firehat"
    | "chef"
    | "scrubcap"
    | "headscarf";
  face?: "shades" | "goggles" | "mask" | "glasses" | "optics" | "respirator" | "patch";
  /** What has been put in: a plate at the temple, a jaw, lit eyes, seams down the cheek. */
  chrome?: "temple" | "jaw" | "eyes" | "seams" | "antenna";
};

type Pair<T> = { both: T; man?: Partial<T>; woman?: Partial<T> };

export const OUTFITS = {
  casual: {
    both: { top: "jacket", shoes: "trainers", extras: ["piping", "chromeHand", "neckport"] },
    woman: { legs: "slim" },
  },
  hoodie: {
    both: {
      top: "hoodie",
      shoes: "trainers",
      legs: "slim",
      extras: ["piping", "glowsoles", "wristscreen"],
    },
  },
  tee: {
    both: {
      top: "tee",
      sleeve: "short",
      shoes: "trainers",
      extras: ["chromeArm", "neckport", "beltbuckle"],
    },
  },
  tank: {
    both: {
      top: "tank",
      sleeve: "none",
      legs: "cargo",
      extras: ["harness", "chromeHand", "spine"],
    },
    man: { build: 1.12 },
  },
  worker: {
    both: {
      top: "coverall",
      sleeve: "rolled",
      extras: ["toolbelt", "chromeArm", "wristscreen", "neckport"],
    },
  },
  hivis: {
    both: {
      top: "coverall",
      sleeve: "long",
      extras: ["stripes", "toolbelt", "gloves", "harness", "spine"],
    },
    man: { build: 1.08 },
  },
  nurse: {
    both: {
      top: "scrubs",
      sleeve: "short",
      shoes: "trainers",
      extras: ["badge", "piping", "chromeHand", "wristscreen", "neckport", "glowsoles"],
    },
  },
  doctor: {
    both: {
      top: "coat",
      shoes: "shoes",
      extras: ["badge", "piping", "chromeHand", "neckport", "stethoscope"],
    },
  },
  medic: {
    both: {
      top: "bomber",
      legs: "cargo",
      extras: ["cross", "medbag", "stripes", "spine", "wristscreen"],
    },
  },
  cook: {
    both: {
      top: "shirt",
      sleeve: "rolled",
      shoes: "shoes",
      extras: ["apron", "chromeArm", "neckport"],
    },
  },
  bartender: {
    both: {
      top: "waistcoat",
      sleeve: "rolled",
      shoes: "shoes",
      extras: ["neckport", "chromeHand", "beltbuckle"],
    },
    woman: { legs: "slim" },
  },
  office: {
    both: { top: "shirt", shoes: "shoes", extras: ["tie", "badge", "neckport", "wristscreen"] },
    woman: {
      legs: "skirt",
      shoes: "heels",
      extras: ["badge", "neckport", "wristscreen", "chromeLeg"],
    },
  },
  suit: {
    both: { top: "suit", shoes: "shoes", extras: ["tie", "piping", "neckport", "chromeHand"] },
    woman: { shoes: "heels", legs: "slim", extras: ["collar", "piping", "neckport", "chromeHand"] },
  },
  guard: {
    both: {
      top: "shirt",
      legs: "cargo",
      extras: ["badge", "insignia", "holster", "harness", "wristscreen", "gloves"],
    },
  },
  cop: {
    both: {
      top: "plate",
      legs: "cargo",
      extras: ["badge", "insignia", "holster", "kneepads", "gloves", "piping", "spine"],
    },
    man: { build: 1.08 },
  },
  merc: {
    both: {
      top: "plate",
      legs: "cargo",
      extras: ["pauldrons", "kneepads", "gloves", "holster", "spine"],
    },
    man: { build: 1.14 },
  },
  firefighter: {
    both: { top: "coat", legs: "cargo", extras: ["stripes", "gloves", "piping", "spine"] },
    man: { build: 1.1 },
  },
  ganger: {
    both: {
      top: "vest",
      sleeve: "none",
      legs: "cargo",
      extras: ["chain", "holster", "chromeArm", "spine"],
    },
    man: { build: 1.08 },
    woman: { legs: "slim" },
  },
  punk: {
    both: {
      top: "vest",
      sleeve: "none",
      legs: "slim",
      extras: ["studs", "chain", "beltbuckle", "chromeHand", "neckport"],
    },
    woman: {
      legs: "skirt",
      shoes: "platforms",
      extras: ["studs", "chain", "chromeLeg", "neckport", "glowsoles"],
    },
  },
  chromer: {
    both: {
      top: "tank",
      sleeve: "none",
      legs: "cargo",
      extras: ["chromeArms", "studs", "cables", "chromeLeg", "spine", "neckport"],
    },
    man: { build: 1.2 },
  },
  nomad: {
    both: {
      top: "jacket",
      legs: "cargo",
      extras: ["scarf", "kneepads", "bag", "chromeHand", "wristscreen"],
    },
  },
  tech: {
    both: {
      top: "coverall",
      sleeve: "rolled",
      extras: ["apron", "toolbelt", "chromeArms", "wristscreen"],
    },
  },
  clubber: {
    both: {
      top: "bomber",
      legs: "slim",
      shoes: "platforms",
      extras: ["chain", "piping", "glowsoles", "neckport"],
    },
    woman: { top: "crop", sleeve: "none", extras: ["chain", "chromeArm", "glowsoles", "neckport"] },
  },
  robe: { both: { top: "robe", shoes: "shoes", extras: ["cape", "piping", "chromeHand"] } },
  rough: { both: { top: "coat", extras: ["scarf", "bag", "chromeHand"] } },
  poncho: { both: { top: "poncho", legs: "cargo", extras: ["bag", "chromeHand", "kneepads"] } },
  bouncer: {
    both: {
      top: "tee",
      sleeve: "short",
      shoes: "boots",
      extras: ["chain", "beltbuckle", "chromeArms", "harness"],
    },
    man: { build: 1.3, belly: 0.02 },
    woman: { build: 1.12 },
  },
  rocker: {
    both: {
      top: "jacket",
      legs: "slim",
      extras: ["studs", "collar", "chain", "beltbuckle", "piping", "chromeHand"],
    },
  },
  media: {
    both: {
      top: "jacket",
      sleeve: "long",
      shoes: "trainers",
      extras: ["camera", "wristscreen", "neckport"],
    },
  },
  shopkeeper: {
    both: { top: "cardigan", shoes: "shoes", extras: ["apron", "chromeHand", "neckport"] },
    man: { build: 1.1, belly: 0.03 },
  },
  longcoat: { both: { top: "coat", extras: ["collar", "piping", "chromeHand", "spine"] } },
  furcoat: {
    both: { top: "coat", shoes: "shoes", extras: ["fur", "chain", "chromeHand", "piping"] },
    man: { build: 1.1 },
    woman: { shoes: "heels", legs: "slim" },
  },
  evening: {
    both: { top: "suit", shoes: "shoes", extras: ["scarf", "piping", "chromeHand"] },
    woman: {
      top: "dress",
      sleeve: "none",
      legs: "tights",
      shoes: "heels",
      extras: ["chain", "piping", "chromeArm", "neckport"],
    },
  },
  courier: {
    both: {
      top: "bomber",
      legs: "slim",
      shoes: "trainers",
      extras: ["bag", "kneepads", "piping", "glowsoles", "wristscreen"],
    },
  },
  scavver: {
    both: {
      top: "hoodie",
      legs: "cargo",
      extras: ["backpack", "gloves", "kneepads", "chromeLeg", "harness"],
    },
  },
  runner: {
    both: {
      top: "jacket",
      legs: "cargo",
      extras: ["collar", "holster", "kneepads", "piping", "chromeHand", "spine"],
    },
    woman: { legs: "slim" },
  },
} as const satisfies Record<string, Pair<Outfit>>;
/** Worn only by people who move (`bakeMesh.ts`), so there are no drawn sheets of these. */
const FIGHTING = {
  // The player's own wardrobe has no built-in prostheses, badges or carried kit.
  // Armor and equipment attach independently to these moving layers.
  field: { both: { top: "coverall", sleeve: "long", legs: "cargo", extras: ["gloves", "piping"] } },
  street: {
    both: {
      patterned: true,
      top: "jacket",
      legs: "trousers",
      shoes: "trainers",
      extras: ["piping", "glowsoles"],
    },
    woman: { legs: "slim" },
  },
  formal: {
    both: { patterned: true, top: "suit", shoes: "shoes", extras: ["tie", "piping"] },
    woman: { legs: "slim", extras: ["piping"] },
  },
  ribbed: { both: { top: "tank", sleeve: "none", legs: "cargo", extras: ["beltbuckle"] } },
  shell: {
    both: { top: "coverall", sleeve: "long", legs: "slim", extras: ["gloves", "glowsoles"] },
  },
  // Player coat. All visible implants come from the live kit.
  duster: { both: { patterned: true, top: "coat", sleeve: "long", legs: "cargo" } },
  moto: {
    both: {
      patterned: true,
      top: "jacket",
      sleeve: "long",
      legs: "cargo",
      extras: ["piping", "gloves"],
    },
  },
  /** Behind a shield, and wide enough to need one. */
  breacher: {
    both: {
      top: "plate",
      legs: "cargo",
      build: 1.2,
      extras: ["pauldrons", "kneepads", "gloves", "piping", "spine", "collar"],
    },
  },
  /** Carries a gun that was meant for a truck. */
  hauler: {
    both: {
      top: "plate",
      legs: "cargo",
      build: 1.38,
      belly: 0.02,
      extras: [
        "pauldrons",
        "kneepads",
        "chromeArms",
        "cables",
        "backpack",
        "harness",
        "stripes",
        "beltbuckle",
      ],
    },
  },
  /** Takes out whatever needs taking out, on whatever there is to lie down on. */
  sawbones: {
    both: {
      top: "scrubs",
      sleeve: "short",
      legs: "cargo",
      extras: ["apron", "gloves", "medbag", "neckport", "spine", "wristscreen", "harness"],
    },
  },
} as const satisfies Record<string, Pair<Outfit>>;

export const HEADS = {
  bald: { both: { hair: "bald", chrome: "temple" }, man: { beard: "stubble" } },
  baldbeard: { both: { hair: "bald", chrome: "eyes" }, man: { beard: "full" } },
  buzz: { both: { hair: "buzz", chrome: "seams" } },
  buzzbeard: { both: { hair: "buzz", chrome: "temple" }, man: { beard: "full" } },
  short: { both: { hair: "short", chrome: "temple" } },
  shortbeard: { both: { hair: "short", chrome: "eyes" }, man: { beard: "full" } },
  swept: { both: { hair: "swept", chrome: "seams" } },
  sweptstubble: { both: { hair: "swept", chrome: "temple" }, man: { beard: "stubble" } },
  messy: { both: { hair: "messy", chrome: "seams" } },
  messybeard: { both: { hair: "messy", chrome: "eyes" }, man: { beard: "goatee" } },
  fade: { both: { hair: "fade", chrome: "eyes" } },
  fadebeard: { both: { hair: "fade", chrome: "temple" }, man: { beard: "full" } },
  mohawk: { both: { hair: "mohawk", chrome: "jaw" } },
  undercut: { both: { hair: "undercut", chrome: "temple" } },
  bob: { both: { hair: "bob", chrome: "eyes" } },
  long: { both: { hair: "long", chrome: "seams" } },
  longbeard: { both: { hair: "long", chrome: "temple" }, man: { beard: "full" } },
  ponytail: { both: { hair: "ponytail", chrome: "temple" } },
  bun: { both: { hair: "bun", chrome: "seams" } },
  braid: { both: { hair: "braid", chrome: "eyes" } },
  afro: { both: { hair: "afro", chrome: "seams" } },
  locs: { both: { hair: "locs", chrome: "eyes" } },
  thinning: { both: { hair: "thinning", chrome: "temple" }, man: { beard: "moustache" } },
  jaw: { both: { hair: "buzz", chrome: "jaw" }, woman: { hair: "undercut" } },
  shades: { both: { hair: "swept", face: "shades", chrome: "antenna" }, woman: { hair: "bob" } },
  baldshades: {
    both: { hair: "bald", face: "shades", chrome: "antenna" },
    man: { beard: "goatee" },
  },
  glasses: { both: { hair: "short", face: "glasses", chrome: "temple" }, woman: { hair: "bun" } },
  goggles: {
    both: { hair: "messy", face: "goggles", chrome: "seams" },
    woman: { hair: "ponytail" },
  },
  optics: { both: { hair: "buzz", face: "optics", chrome: "jaw" }, woman: { hair: "mohawk" } },
  patch: { both: { hair: "short", face: "patch", chrome: "temple" }, woman: { hair: "swept" } },
  cap: { both: { hair: "short", hat: "cap", chrome: "seams" }, woman: { hair: "ponytail" } },
  beanie: {
    both: { hair: "short", hat: "beanie", chrome: "eyes" },
    man: { beard: "stubble" },
    woman: { hair: "long" },
  },
  hardhat: {
    both: { hair: "short", hat: "hardhat", chrome: "antenna" },
    woman: { hair: "ponytail" },
  },
  firehat: { both: { hair: "short", hat: "firehat" }, woman: { hair: "bun" } },
  brim: {
    both: { hair: "short", hat: "brim", chrome: "eyes" },
    man: { beard: "stubble" },
    woman: { hair: "braid" },
  },
  peaked: { both: { hair: "short", hat: "peaked", chrome: "antenna" }, woman: { hair: "bun" } },
  chef: { both: { hair: "short", hat: "chef", chrome: "eyes" }, woman: { hair: "bun" } },
  scrubcap: {
    both: { hair: "short", hat: "scrubcap", face: "mask", chrome: "eyes" },
    woman: { hair: "bun" },
  },
  headscarf: { both: { hair: "short", hat: "headscarf", chrome: "seams" } },
  helmet: { both: { hair: "bald", hat: "helmet" } },
  riot: { both: { hair: "bald", hat: "helmet", face: "respirator" } },
  hood: { both: { hair: "short", hat: "hood", chrome: "eyes" } },
  hoodmask: { both: { hair: "short", hat: "hood", face: "respirator", chrome: "eyes" } },
  bandana: {
    both: { hair: "long", hat: "bandana", chrome: "seams" },
    man: { hair: "short", beard: "goatee" },
  },
  visor: { both: { hair: "swept", hat: "visor" }, woman: { hair: "bob" } },
} as const satisfies Record<string, Pair<Head>>;
const FIGHTING_HEADS = {
  /** Nothing of a face to see at all. */
  welder: { both: { hair: "bald", hat: "hardhat", face: "respirator", chrome: "eyes" } },
} as const satisfies Record<string, Pair<Head>>;
/** Everything there is a shape of, drawn or moving. */
export const [WORN, TOPPED] = [
  { ...OUTFITS, ...FIGHTING },
  { ...HEADS, ...FIGHTING_HEADS },
];
export type OutfitName = keyof typeof WORN;
export type HeadName = keyof typeof TOPPED;

const one = <T>(pair: Pair<T>, woman: boolean): T => ({
  ...pair.both,
  ...(woman ? pair.woman : pair.man),
  woman,
});
export const outfit = (id: OutfitName, woman: boolean): Outfit => one<Outfit>(WORN[id], woman);
export const headOf = (id: HeadName, woman: boolean): Head => one<Head>(TOPPED[id], woman);
