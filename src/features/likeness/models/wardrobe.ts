import { outfit, type Outfit } from "@/features/play/people/costumes";
import type { Equipment } from "../equipment";
import type { Look } from "@/features/skirmish/skirmishCast";

/** A dye target measured from each plate, specular response, sleeve and trouser cut.
 * The city cast and the nine loadout layers use the same clothing system. */
export const MATERIALS = {
  racer: [0.241, 0.041, "bare", "plain"],
  apron: [0.396, 0.024, "short", "plain"],
  cardigan: [0.139, 0.017, "long", "plain"],
  host: [0.134, 0.045, "rolled", "pressed"],
  salvage: [0.179, 0.043, "rolled", "plain"],
  lapel: [0.146, 0.049, "long", "pressed"],
  jersey: [0.184, 0.031, "short", "plain"],
  triage: [0.232, 0.051, "short", "plain"],
  issue: [0.187, 0.032, "long", "pressed"],
  tailcoat: [0.188, 0.064, "rolled", "pressed"],
  pulse: [0.165, 0.201, "long", "slim"],
  splice: [0.208, 0.164, "bare", "cargo"],
  veil: [0.235, 0.034, "long", "cargo"],
  satin: [0.157, 0.158, "bare", "slim"],
  smock: [0.611, 0.028, "long", "plain"],
  outlaw: [0.159, 0.111, "bare", "cargo"],
  worker: [0.262, 0.032, "long", "cargo"],
  duster: [0.214, 0.059, "long", "plain"],
  moto: [0.21, 0.055, "rolled", "cargo"],
  street: [0.154, 0.059, "long", "cargo"],
  field: [0.239, 0.093, "long", "cargo"],
  formal: [0.166, 0.038, "long", "pressed"],
  ribbed: [0.204, 0.019, "bare", "plain"],
  clubber: [0.195, 0.052, "bare", "slim"],
  hoodie: [0.224, 0.025, "long", "plain"],
  shell: [0.202, 0.119, "long", "slim"],
} as const;
export type Pattern = keyof typeof MATERIALS;
// The baker folds these collars over an inner lining. Keep the matching
// shadow inside the same four neck openings when the head turns.
export function hasStand(cut: Pattern) {
  return cut === "clubber" || cut === "field" || cut === "shell" || cut === "splice";
}
// Pattern-specific pigment masks in the cloth shader. Most pieces use
// the ordinary fabric, thread and hardware mapping.
const pigments: Partial<Record<Pattern, number>> = {
  host: 1,
  racer: 1,
  apron: 2,
  cardigan: 3,
  lapel: 4,
  salvage: 5,
  street: 6,
  formal: 7,
  worker: 8,
  issue: 9,
  outlaw: 10,
  duster: 11,
  ribbed: 12,
  clubber: 13,
  hoodie: 14,
};
export type Wear = Look["wear"] | Equipment["layer"];
export const cuts = {
  street: "street",
  runner: "street",
  courier: "street",
  media: "street",
  casual: "street",
  field: "field",
  merc: "field",
  guard: "issue",
  breacher: "field",
  cop: "field",
  formal: "formal",
  office: "issue",
  suit: "formal",
  bartender: "tailcoat",
  evening: "formal",
  moto: "moto",
  nomad: "moto",
  longcoat: "duster",
  furcoat: "duster",
  duster: "duster",
  rocker: "moto",
  clubber: "clubber",
  chromer: "splice",
  shell: "shell",
  ribbed: "ribbed",
  tank: "ribbed",
  tee: "jersey",
  bouncer: "jersey",
  ganger: "outlaw",
  punk: "outlaw",
  hoodie: "hoodie",
  scavver: "hoodie",
  poncho: "veil",
  robe: "veil",
  rough: "duster",
  worker: "worker",
  hivis: "worker",
  tech: "worker",
  cook: "tailcoat",
  shopkeeper: "tailcoat",
  hauler: "field",
  nurse: "triage",
  doctor: "smock",
  sawbones: "triage",
  medic: "field",
  firefighter: "field",
} as const satisfies Record<Wear, Pattern>;

export function garment(
  wear: Wear,
  signature: Look["signature"],
  parts: Set<string>,
  metalL: boolean,
  metalR: boolean,
  {
    costume,
    special,
    kit,
  }: {
    costume?: Outfit | undefined;
    special?: Pattern | undefined;
    kit?: Equipment | undefined;
  } = {},
) {
  const cut: Pattern =
    special ??
    (signature === "solo"
      ? "moto"
      : costume?.top === "bomber" && wear === "clubber"
        ? "pulse"
        : costume?.top === "dress"
          ? "satin"
          : cuts[wear]);
  const [middle, gloss, length, standard] = MATERIALS[cut];
  // Only borrow leg and shoe cuts for a player's kit. A stock costume
  // can imply a cyberlimb, insignia or an accessory the player never owned.
  const lower = kit ? outfit(kit.layer, kit.woman) : costume;
  const integrated = kit?.body?.id === "metalgear" || kit?.body?.id === "bodyweight_suit";
  const trousers =
    (!integrated && kit?.bottoms) ||
    (lower?.legs === "cargo"
      ? "cargo"
      : lower?.legs === "slim" || lower?.legs === "tights" || lower?.legs === "skirt"
        ? "slim"
        : lower?.legs === "trousers" && standard === "cargo"
          ? "plain"
          : standard);
  const shoes =
    (!integrated && kit?.footwear) ||
    (lower ? (lower.shoes ?? "boots") : standard === "pressed" ? "shoes" : "boots");
  const lit = !integrated && kit?.footwear ? kit.glowsoles : lower?.extras?.includes("glowsoles");
  const rolled = length === "rolled" || (cut === "worker" && costume?.sleeve === "rolled");
  parts.add(trousers === "cargo" ? "pants" : trousers);
  if (trousers === "cargo") {
    // A drop pouch competes with the carrier on that same thigh.
    if (!kit?.weapons.some((w) => w.mount === "hip")) parts.add("satchelR");
    if (!kit?.weapons.some((w) => w.mount === "sheath") && !costume?.extras?.includes("holster"))
      parts.add("satchelL");
  }
  for (const side of ["L", "R"] as const) {
    parts.add(shoes + side);
    if (lit) parts.add("light-" + shoes + side);
    parts.add("calf-" + trousers + side);
    const metal = side === "L" ? metalL : metalR;
    if (!metal && rolled) parts.add("fore" + side);
    if (!metal && (rolled || length !== "long")) parts.add("wrist" + side);
  }
  if (cut === "smock" || wear === "robe") parts.add("tails");
  if (cut === "duster") {
    parts.add("tails");
    parts.add(wear === "furcoat" ? "fur" : "stand");
  }
  if (cut === "moto") {
    for (const name of ["rider", "sleeves", "belt"]) parts.add(name);
  } else {
    parts.add("coat-" + cut);
    if (cut === "formal" && !costume?.extras?.includes("scarf")) parts.add("collar-formal");
    if (
      (length === "bare" && cut !== "satin") ||
      cut === "shell" ||
      cut === "jersey" ||
      cut === "issue"
    )
      parts.add("belt");
    for (const side of ["L", "R"] as const) {
      const metal = side === "L" ? metalL : metalR;
      if (length === "bare" || length === "short") {
        const arm = metal ? "bionic" : "bare";
        parts.add(arm + side);
        if (length === "bare") parts.add(arm + "-shoulder" + side);
      }
      if (length !== "bare") {
        parts.add("upper-" + cut + side);
        if (cut === "worker" && rolled) parts.add("fold-" + cut + side);
        if (!metal && !rolled && length === "long") parts.add("cuff-" + cut + side);
      }
    }
  }
  return {
    trousers,
    shoes,
    highCollar: hasStand(cut),
    cloth: cut === "moto" ? "hide" : cut,
    fabric: new Float32Array([middle, gloss, Number(length === "bare"), pigments[cut] ?? 0]),
  };
}
