/**
 * What each scene writes on the character.
 *
 * Pure: a draft in, the change to it out. The answers the old wizard never asked for
 * (the way you work, the outfit, the way you carry yourself) ride in the general
 * Lifepath under one key, the way the cast plan and the identity do, because it is
 * jsonb and needs no migration. Whatever the old tables would have held is filled in
 * beside them, so everything that reads those goes on working.
 */
import {
  AGE_FIRST,
  firstHead,
  firstOutfit,
  HAIR_COLORS,
  lookEntries,
  MANNERS,
  OUTFITS,
  outfitTerms,
  presetEntries,
  presetsFor,
  pronounsFor,
  seededRng,
  type MannerId,
  type Sex,
} from "@/engine";
import { readLikeness, type Likeness } from "@/engine/likeness";
import { readGeneralLifepath } from "@/features/chargen/lifepathState";
import type { ChargenState } from "@/features/chargen/store";
import { SKIN, SWATCHES } from "@/features/likeness/describe";
import { startingFace } from "@/features/likeness/profile";

type Patch = Partial<ChargenState>;
type General = Record<string, unknown>;

/** The key in the general Lifepath that carries the new answers. */
export const YOU_KEY = "you";
/** Null is "not asked, or not answered yet", never "none". */
export type You = { way: string | null; outfit: string | null; manner: MannerId | null };

export function readYou(general: General): You {
  const raw = general[YOU_KEY];
  const v = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    way: typeof v["way"] === "string" ? v["way"] : null,
    outfit: OUTFITS.find((o) => o.id === v["outfit"])?.id ?? null,
    manner: MANNERS.find((m) => m.id === v["manner"])?.id ?? null,
  };
}

const saying = (state: ChargenState, more: Partial<You>, entries?: object): Patch => {
  const general = state.lifepath.general;
  return {
    lifepath: {
      ...state.lifepath,
      general: {
        ...general,
        [YOU_KEY]: { ...readYou(general), ...more },
        ...(entries && { entries: { ...readGeneralLifepath(general).entries, ...entries } }),
      },
    },
  };
};

/** The palest three wash out under the lights in here. They are there to pick, not to be dealt. */
const FIRST_SKINS = SKIN.slice(0, -3);

/** The face somebody walks in with. The game's own starting face, in their own skin and hair. */
export function firstFace(state: ChargenState): Likeness {
  const face = startingFace(state);
  const seed = state.castPlan?.seed ?? 0;
  const { cut, color, face: traits } = firstHead(seed, face.frame);
  return {
    ...face,
    ...traits,
    skin: FIRST_SKINS[Math.floor(seededRng(seed)() * FIRST_SKINS.length)]!,
    hair: cut,
    // An age that has turned somebody's hair already has.
    ...(face.age !== "weathered" && { color: swatch(color) }),
  };
}

export const sitWith = (state: ChargenState, fixer: string): Patch =>
  state.castPlan
    ? { castPlan: { ...state.castPlan, picks: { ...state.castPlan.picks, fixer } } }
    : {};

/** Who walked in. They/them follows from nonbinary, the way the rest of the game already
 * reads it. A face somebody has already worked on keeps everything but what these change. */
export function walkIn(state: ChargenState, who: { sex?: Sex; age?: number }): Patch {
  const patch: Patch = { ...who, ...(who.sex && { pronouns: pronounsFor(who.sex) }) };
  const face = readLikeness(state.likeness);
  if (!face) return patch;
  const { frame, height, age } = firstFace({ ...state, ...patch });
  return {
    ...patch,
    likeness: { ...face, age, ...(who.sex !== state.sex && who.sex && { frame, height }) },
  };
}

export const ageNow = (state: ChargenState): number => state.age ?? AGE_FIRST;

/** The three ways are one Role's, so a new Role takes the old one with it. */
export const forgetWay = (state: ChargenState): Patch => saying(state, { way: null });

export const wayOf = (state: ChargenState) =>
  presetsFor(state.roleId).find((p) => p.id === readYou(state.lifepath.general).way) ?? null;

export function workAs(state: ChargenState, way: string): Patch {
  const preset = presetsFor(state.roleId).find((p) => p.id === way);
  if (!state.roleId || !preset) return {};
  return {
    ...saying(state, { way }),
    skills: presetEntries({
      method: "complete_package",
      roleId: state.roleId,
      preset,
      current: state.skills,
    }),
  };
}

/** What they have on: what they picked while they can have it, or what the Role came in. */
export function outfitNow(state: ChargenState): string {
  const { outfit } = readYou(state.lifepath.general);
  const kept = outfit && outfitTerms(outfit, state.roleId).kind !== "locked";
  return kept ? outfit : firstOutfit(state.roleId);
}
export const mannerNow = (state: ChargenState): MannerId =>
  readYou(state.lifepath.general).manner ?? MANNERS[0]!.id;
export const faceNow = (state: ChargenState): Likeness =>
  readLikeness(state.likeness ?? firstFace(state)) ?? firstFace(state);

export const swatch = (name: string): string => SWATCHES[name as keyof typeof SWATCHES];
const DYES = new Set(HAIR_COLORS.dyes.map(swatch));

/** Change how they look, and file the whole of it in the book's own tables. */
export function lookLike(
  state: ChargenState,
  change: { outfit?: string; manner?: MannerId; face?: Partial<Likeness> } = {},
): Patch {
  const outfit = change.outfit ?? outfitNow(state);
  const manner = change.manner ?? mannerNow(state);
  const face = { ...faceNow(state), ...change.face };
  return {
    likeness: face,
    ...saying(
      state,
      { outfit, manner },
      lookEntries({ outfit, manner, hair: face, dyed: DYES.has(face.color) }),
    ),
  };
}

/** Who is standing there, so a picture of somebody else is known for one. */
export const lookBasis = (state: ChargenState): string =>
  JSON.stringify([state.sex, ageNow(state), outfitNow(state), mannerNow(state), faceNow(state)]);
