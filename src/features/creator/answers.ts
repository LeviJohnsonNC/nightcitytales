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
  originOf,
  presetsFor,
  pronounsFor,
  readNight,
  readTenDice,
  seededRng,
  spentOnSayings,
  STAT_ORDER,
  statsThrown,
  suggestedStats,
  validateCompletePackageStats,
  wantOf,
  type MannerId,
  type NightSoFar,
  type Sex,
  type StatBlock,
  type TenDice,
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
export type You = {
  way: string | null;
  outfit: string | null;
  manner: MannerId | null;
  from: string | null;
  want: string | null;
  /** How badly the enemy they picked wants them. Who that is goes in the cast plan. */
  danger: number;
  payer: string | null;
  supplier: string | null;
  numbers: Numbers | null;
  sayings: string[];
  night: NightSoFar | null;
  /** What the player made of a line about them, and the line they made it of. */
  lines: Record<string, Rewritten>;
};
/** Both ways of getting ten numbers, and which one they are using. */
export type Numbers = {
  by: "points" | "dice";
  /** Null while nobody has moved a point: then it is what the work asks for. */
  points: StatBlock | null;
  dice: TenDice | null;
};
/** `text` is null for a line that was struck out. */
export type Rewritten = { was: string; text: string | null };

const words = (raw: unknown): string | null => (typeof raw === "string" ? raw : null);
const fields = (raw: unknown): Record<string, unknown> =>
  raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

function readNumbers(raw: unknown): Numbers | null {
  const { by, points, dice } = fields(raw);
  if (by !== "points" && by !== "dice") return null;
  const block = fields(points) as StatBlock;
  const whole = STAT_ORDER.every((stat) => Number.isInteger(block[stat]));
  const { pointsRemaining, violations } = whole
    ? validateCompletePackageStats(block)
    : { pointsRemaining: -1, violations: [] };
  // Points still in hand are fine. Points nobody has are not.
  const legal = pointsRemaining >= 0 && violations.length <= (pointsRemaining > 0 ? 1 : 0);
  return { by, points: legal ? block : null, dice: readTenDice(dice) };
}

export function readYou(general: General): You {
  const v = fields(general[YOU_KEY]);
  return {
    way: words(v["way"]),
    outfit: OUTFITS.find((o) => o.id === v["outfit"])?.id ?? null,
    manner: MANNERS.find((m) => m.id === v["manner"])?.id ?? null,
    from: originOf(words(v["from"]))?.id ?? null,
    want: wantOf(words(v["want"]))?.id ?? null,
    danger: Number.isInteger(v["danger"]) ? (v["danger"] as number) : 0,
    payer: words(v["payer"]),
    supplier: words(v["supplier"]),
    numbers: readNumbers(v["numbers"]),
    sayings: Array.isArray(v["sayings"]) ? v["sayings"].filter((s) => typeof s === "string") : [],
    night: readNight(v["night"]),
    lines: fields(v["lines"]) as You["lines"],
  };
}
export const youOf = (state: ChargenState): You => readYou(state.lifepath.general);

/** File something they said, and whatever rows of the old Lifepath it stands for. */
export const saying = (
  state: ChargenState,
  more: Partial<You>,
  entries?: object,
  filed?: object,
): Patch => {
  const general = state.lifepath.general;
  return {
    lifepath: {
      ...state.lifepath,
      general: {
        ...general,
        ...filed,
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
  presetsFor(state.roleId).find((p) => p.id === youOf(state).way) ?? null;

export function workAs(state: ChargenState, way: string): Patch {
  const preset = presetsFor(state.roleId).find((p) => p.id === way);
  // Picking it again must not undo what has been done to it since.
  if (!state.roleId || !preset || youOf(state).way === way) return {};
  const patch = saying(state, { way });
  return {
    ...patch,
    skills: spentOnSayings({
      roleId: state.roleId,
      way: preset,
      picks: youOf(state).sayings,
      current: state.skills,
    }),
    ...numbered({ ...state, ...patch }),
  };
}

/** The points as they stand: where the player put them, or where this work wants them. */
export const pointsNow = (state: ChargenState): StatBlock =>
  youOf(state).numbers?.points ?? suggestedStats(state.roleId!, wayOf(state)?.focus ?? []);

/** Their STATs, out of whichever way they are using. The same dice read differently on another
 * Role's table, so this is worked out again whenever the work changes. */
export function numbered(state: ChargenState, change?: Partial<Numbers>): Patch {
  const before = youOf(state).numbers;
  if (!before && !change) return {};
  const numbers = { by: "points", points: null, dice: null, ...before, ...change } as Numbers;
  const patch = saying(state, { numbers });
  const stats =
    numbers.by === "points"
      ? pointsNow({ ...state, ...patch })
      : numbers.dice
        ? statsThrown(state.roleId!, numbers.dice)
        : {};
  return { ...patch, stats };
}

/** What they have on: what they picked while they can have it, or what the Role came in. */
export function outfitNow(state: ChargenState): string {
  const { outfit } = youOf(state);
  const kept = outfit && outfitTerms(outfit, state.roleId).kind !== "locked";
  return kept ? outfit : firstOutfit(state.roleId);
}
export const mannerNow = (state: ChargenState): MannerId => youOf(state).manner ?? MANNERS[0]!.id;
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
