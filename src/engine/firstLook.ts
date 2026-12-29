/**
 * The first things a character is asked, and the dice for each.
 *
 * What they are called, how old they are, how their hair is cut and how they carry
 * themselves. A drawn cut and a manner each file a row of the book's own Lifepath
 * tables, so everything that already reads those tables goes on working; a roll goes
 * the other way, on the book's table, and is drawn as the nearest thing to it.
 *
 * House rule (`first-look.json`). Nothing here moves a die, a DV or a price in play.
 */
import data from "@/data/rules/first-look.json";
import { rollDice, rollDie, seededRng } from "./dice";
import { AGE_MAX, AGE_MIN, SEXES, type Sex } from "./identity";
import { CUTS, type Likeness } from "./likeness";
import {
  chooseLifepathEntry,
  getLifepathTable,
  rollLifepathTable,
  type LifepathEntryRecord,
  type LifepathTableEntry,
} from "./lifepath";
import { OUTFITS, outfitTerms } from "./outfits";
import { buildRollResult, type RollResult } from "./rollLog";
import type { RNG } from "./types";

export type CutId = (typeof CUTS)[number];
export type MannerId = "steady" | "loose" | "restless" | "watchful";
export type Manner = { id: MannerId; name: string; says: string };

/** One question answered by dice: what came up, and what it means. */
export type Thrown<T> = { value: T; sides: number; rolls: number[]; result: RollResult };

export const HANDLES: readonly string[] = data.handles;
export const AGE_FIRST: number = data.age.default;
export const MANNERS = data.manners as (Manner & { files: string; rolled: string[] })[];
export const HAIRCUTS = data.hair.cuts as { id: CutId; name: string; files: string }[];

/** The dice there are pictures of. */
const DICE = [6, 8, 10];
/** A die over however many there happen to be: a d6 over three, a d8 over four, a d10 over five. */
export const throwAmong = <T>(list: readonly T[], rng: RNG): Thrown<T> =>
  throwOver(list, DICE.find((sides) => sides % list.length === 0) ?? list.length, rng);

/** A die over a short list: a d6 over three things, a d10 over ten. */
export function throwOver<T>(list: readonly T[], sides: number, rng: RNG): Thrown<T> {
  if (sides % list.length !== 0) throw new Error(`d${sides} does not divide over ${list.length}`);
  const face = rollDie(sides, rng);
  return {
    value: list[Math.floor((face - 1) / (sides / list.length))]!,
    sides,
    rolls: [face],
    result: buildRollResult({ dice: `1d${sides}`, rolls: [face] }),
  };
}

export const throwHandle = (rng: RNG): Thrown<string> => throwOver(HANDLES, 10, rng);
export const throwGender = (rng: RNG): Thrown<Sex> => throwOver(SEXES, 6, rng);

export function throwAge(rng: RNG): Thrown<number> {
  const { dice, from } = data.age;
  const rolls = rollDice(dice, 10, rng);
  const [first = 0, ...rest] = rolls;
  const result = buildRollResult({
    dice: `${dice}d10`,
    rolls: [first],
    modifiers: [
      ...rest.map((value) => ({ label: "second die", value })),
      { label: "from", value: from },
    ],
  });
  return { value: ageHeld(result.total), sides: 10, rolls, result: { ...result, rolls } };
}

/** An age nudged by hand, held inside what the file accepts. */
export const ageHeld = (age: number): number => Math.min(AGE_MAX, Math.max(AGE_MIN, age));

const TABLE = {
  clothes: "clothing_style",
  hair: "hairstyle",
  manner: "personality",
  never: "affectation",
} as const;

const thrownOn = <T>(
  roll: { entry: LifepathEntryRecord; table: LifepathTableEntry; result: RollResult },
  value: T,
) => ({ value, sides: 10, rolls: roll.result.rolls, result: roll.result, entry: roll.entry });

/** The row of the Clothing Style table an outfit is, and back. */
export const outfitFiles = (id: string): string => {
  const name = OUTFITS.find((o) => o.id === id)?.name ?? "";
  const rows = getLifepathTable(TABLE.clothes).entries.map((e) => e.value);
  return rows.find((row) => row === name || row.startsWith(`${name} (`)) ?? rows[0]!;
};
const outfitRolled = (row: string): string =>
  OUTFITS.find((o) => outfitFiles(o.id) === row)?.id ?? OUTFITS[0]!.id;

/** Clothes by the book's own table. One nobody could pay for yet is thrown again. */
export function throwOutfit(rng: RNG, roleId: string | null) {
  for (;;) {
    const roll = rollLifepathTable(TABLE.clothes, rng);
    const id = outfitRolled(roll.entry.value);
    if (outfitTerms(id, roleId).kind !== "locked") return thrownOn(roll, id);
  }
}

export type HairRolled = { hair: CutId; color?: string; accent?: string };
export function throwHair(rng: RNG) {
  const roll = rollLifepathTable(TABLE.hair, rng);
  const drawn = (data.hair.rolled as Record<string, HairRolled>)[roll.entry.value];
  return thrownOn(roll, drawn ?? { hair: CUTS[0] });
}

export function throwManner(rng: RNG) {
  const roll = rollLifepathTable(TABLE.manner, rng);
  const manner = MANNERS.find((m) => m.rolled.includes(roll.entry.value)) ?? MANNERS[0]!;
  return thrownOn(roll, manner.id);
}

export const mannerOf = (id: string | null | undefined): Manner | null =>
  MANNERS.find((m) => m.id === id) ?? null;

/** Colors by name: the ones people are born with, and the ones out of a bottle. */
export const HAIR_COLORS: { natural: readonly string[]; dyes: readonly string[] } = data.hair;

type FaceTraits = Pick<
  Likeness,
  "face" | "nose" | "brow" | "eyes" | "scar" | "ink" | "metal" | "makeup" | "optics" | "freckles"
>;
/** Ten whole faces to start from, on whatever skin and hair somebody has. */
export const FACES = data.faces as { id: string; name: string; traits: FaceTraits }[];
export const throwFace = (rng: RNG): Thrown<(typeof FACES)[number]> => throwOver(FACES, 10, rng);
/** Which of them somebody is wearing, or null once it has been worked on by hand. */
export const faceWorn = (face: FaceTraits) =>
  FACES.find(({ traits }) =>
    (Object.keys(traits) as (keyof FaceTraits)[]).every((key) => traits[key] === face[key]),
  ) ?? null;

/** What somebody walks in with, before anybody has touched it: the same every time they do. */
export function firstHead(seed: number, frame: Likeness["frame"]) {
  const rng = seededRng((seed ^ 0x7a1c) >>> 0);
  const from = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)]!;
  return {
    cut: from(data.hair.first[frame] as CutId[]),
    color: from(HAIR_COLORS.natural),
    face: from(FACES).traits,
  };
}

/** What they are never without: whatever is already on their face, so nobody has to be asked. */
function neverWithout(face: Pick<Likeness, "ink" | "metal" | "scar" | "optics">): string {
  const { worn, otherwise } = data.never_without;
  const on = worn.find(({ trait, is }) => is.includes(face[trait as keyof typeof face]));
  return on?.files ?? otherwise;
}

/** The rows the look is filed under, in the book's own tables. */
export function lookEntries(look: {
  outfit: string;
  manner: MannerId;
  face: Pick<Likeness, "hair" | "accent" | "ink" | "metal" | "scar" | "optics">;
  dyed: boolean;
}): Record<string, LifepathEntryRecord> {
  const manner = MANNERS.find((m) => m.id === look.manner) ?? MANNERS[0]!;
  const cut = HAIRCUTS.find((c) => c.id === look.face.hair) ?? HAIRCUTS[0]!;
  const hair =
    cut.id === "bald"
      ? cut.files
      : look.face.accent
        ? data.hair.streaked
        : look.dyed
          ? data.hair.dyed
          : cut.files;
  return {
    [TABLE.clothes]: chooseLifepathEntry(TABLE.clothes, outfitFiles(look.outfit)),
    [TABLE.hair]: chooseLifepathEntry(TABLE.hair, hair),
    [TABLE.manner]: chooseLifepathEntry(TABLE.manner, manner.files),
    [TABLE.never]: chooseLifepathEntry(TABLE.never, neverWithout(look.face)),
  };
}
