/**
 * Who is standing there, in words, for whoever paints the picture.
 *
 * The figure is sent along as a picture too, but the words have to be enough on their own:
 * a service that will not take a picture, or a device that could not draw one, still paints
 * the person who was made and not somebody like them.
 */
import {
  getCyberware,
  getFashion,
  HAIRCUTS,
  itemName,
  mannerOf,
  outfitOf,
  outfitPieces,
  wornArmor,
} from "@/engine";
import type { Likeness } from "@/engine/likeness";
import {
  humanityRead,
  VISIBLE_CYBERWARE,
  type PortraitFacts,
  type PortraitMoment,
} from "@/features/chargen/portraitPrompt";
import { genderFromPronouns } from "@/features/chargen/selfDescription";
import type { ChargenState } from "@/features/chargen/store";
import { SKIN, SWATCHES } from "@/features/likeness/describe";
import { ageNow, mannerNow, outfitNow, wayOf } from "./answers";
import { faceAt } from "./past";
import { ROLE_NAME } from "./roleCards";
import { belongings, chromeNow, weigh } from "./street";

/** One for each of `SKIN`, darkest first. */
const SKIN_SAYS = [
  "very deep brown, almost black",
  "deep brown",
  "rich dark brown",
  "brown",
  "medium brown",
  "warm light brown",
  "tan",
  "golden beige",
  "light, warm beige",
  "fair",
  "pale",
  "very pale",
];

const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const apart = (a: string, b: string) => {
  const other = rgb(b);
  return rgb(a).reduce((sum, v, i) => sum + (v - other[i]!) ** 2, 0);
};
const nearest = (hex: string, colors: readonly string[]) =>
  colors.reduce((best, c, i) => (apart(hex, c) < apart(hex, colors[best]!) ? i : best), 0);

export const colorSays = (hex: string): string =>
  Object.keys(SWATCHES)[nearest(hex, Object.values(SWATCHES))]!;
export const skinSays = (hex: string): string => SKIN_SAYS[nearest(hex, SKIN)]!;

const BEARD: Record<Likeness["beard"], string | null> = {
  none: null,
  stubble: "a few days of stubble",
  goatee: "a goatee",
  mustache: "a mustache",
  full: "a full beard",
};
const INK: Record<Likeness["ink"], string | null> = {
  none: null,
  teardrop: "a small tattoo under one eye",
  circuit: "circuit-line tattoos on the face",
  sleeves: "tattoo sleeves down both arms",
};
const METAL: Record<Likeness["metal"], string | null> = {
  none: null,
  earrings: "metal earrings",
  septum: "a septum ring",
  both: "metal earrings and a septum ring",
};
const MAKEUP: Record<Likeness["makeup"], string | null> = {
  none: null,
  liner: "heavy black eyeliner",
  crimson: "crimson lipstick",
  plum: "dark plum lipstick",
};
const OPTICS: Record<Likeness["optics"], string> = {
  natural: "eyes",
  luminous: "eyes that glow faintly",
  cybernetic: "cybernetic eyes, visibly machined",
  mirrorshades: "eyes behind mirrored shades",
};
const EYES: Record<Likeness["eyes"], string> = {
  almond: "almond-shaped ",
  hooded: "hooded ",
  wide: "wide-set ",
  narrow: "narrow ",
};
const BUILD: Record<Likeness["build"], string> = {
  lean: "lean and wiry",
  regular: "average build",
  athletic: "athletic",
  broad: "broad and heavy-set",
};

export function faceSays(face: Likeness): { label: string; value: string }[] {
  const cut = HAIRCUTS.find((c) => c.id === face.hair)!.name.toLowerCase();
  const hair =
    face.hair === "bald"
      ? "bald, a clean-shaven head"
      : [
          `${colorSays(face.color)}, cut as: ${cut}`,
          face.length !== "standard" && `worn ${face.length} than usual`,
          face.accent && `with ${colorSays(face.accent)} streaks`,
        ]
          .filter(Boolean)
          .join(", ");
  const marks = [
    BEARD[face.beard],
    face.scar === "brow" && "a scar through one eyebrow",
    face.scar === "cheek" && "a scar across one cheek",
    INK[face.ink],
    METAL[face.metal],
    MAKEUP[face.makeup],
    face.freckles && "freckles",
  ].filter(Boolean);
  return [
    { label: "Skin", value: skinSays(face.skin) },
    { label: "Hair", value: hair },
    {
      label: "Face",
      value: `${face.face} face, ${face.brow} eyebrows, ${EYES[face.eyes]}${colorSays(face.iris)} ${OPTICS[face.optics]}, ${face.nose} nose`,
    },
    { label: "Marks", value: marks.length ? marks.join("; ") : "none" },
  ];
}

/** As much of it as the picture service will read. */
const MOST_CHROME = 20;
/** What the last picture has in it that the first two were taken too early for. */
function geared(
  state: ChargenState,
): Pick<PortraitFacts, "chrome" | "armor" | "weapon" | "humanity"> {
  const { loadout, slots } = belongings(state);
  const seen = [...new Set(chromeNow(state).map((l) => l.itemId))]
    .map(getCyberware)
    .filter((c) => VISIBLE_CYBERWARE.has(c.category));
  const armor = Object.entries(wornArmor(loadout)).map(
    ([where, l]) =>
      `${itemName("armor", l.itemId)}, ${where === "shield" ? "on one arm" : `worn on the ${where}`}`,
  );
  const held = slots.find((s) => s.id === "hands")?.in;
  return {
    chrome: seen.map((c) => c.name).slice(0, MOST_CHROME),
    armor,
    weapon: held?.name.toLowerCase() ?? null,
    humanity: humanityRead(weigh(state).toll.humanityLost),
  };
}

/** Everything the painter is told. Nothing here is a guess: it is all what the player picked. */
export function sitterFacts(state: ChargenState, moment: PortraitMoment): PortraitFacts {
  const face = faceAt(state, moment);
  const way = wayOf(state);
  const manner = mannerOf(mannerNow(state));
  const outfit = outfitNow(state);
  return {
    handle: state.handle.trim(),
    pronouns: state.pronouns,
    gender: genderFromPronouns(state.pronouns),
    age: ageNow(state),
    role: ROLE_NAME[state.roleId ?? ""] ?? null,
    roleAbility: null,
    facts: [
      ...faceSays(face),
      ...(way
        ? [{ label: "How they work", value: `${way.name}. ${way.pitch}`.slice(0, 300) }]
        : []),
      ...(manner ? [{ label: "How they carry themselves", value: manner.says }] : []),
    ],
    build: BUILD[face.build],
    wardrobe: [
      `${outfitOf(outfit)!.name} style, head to toe`,
      ...outfitPieces(outfit).map((piece) => getFashion(piece).name),
    ],
    ...(moment === "file"
      ? geared(state)
      : { chrome: [], armor: [], weapon: null, humanity: null }),
    home: null,
    setting: [],
    selfDescription: "",
    moment,
  };
}
