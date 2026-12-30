/**
 * How somebody comes to trust the player, and what they do for them once they do.
 *
 * This is not a second dial beside disposition, which says how somebody feels tonight and goes
 * down as well as up. A moment is something that happened between the two of them, read off
 * rows that are there for reasons of their own, and it counts once. A step is how many
 * different ones there have been, so it is never handed out and never taken back. If things go
 * bad between them, what the step opened is shut until they are put right.
 *
 * House rule (`people-closer.json`). Pure.
 */
import data from "@/data/rules/people-closer.json";
import type { CastRole } from "./cast";
import type { GoodAt } from "./yourPeople";

export const MOMENTS = ["trouble", "word", "secret", "evening", "fight", "job", "night"] as const;
export type Moment = (typeof MOMENTS)[number];
export const isMoment = (m: unknown): m is Moment => MOMENTS.some((x) => x === m);

export const STEPS = ["know", "trust", "bleed", "family"] as const;
export type CloserStep = (typeof STEPS)[number];
export const isStep = (s: unknown): s is CloserStep => STEPS.some((x) => x === s);

export const FAVOURS = ["patch", "look", "come", "call", "chair", "cover", "evening"] as const;
export type FavourKind = (typeof FAVOURS)[number];
export const isFavourKind = (w: unknown): w is FavourKind => FAVOURS.some((x) => x === w);

const fill = (text: string, name: string) => text.replaceAll("{name}", name);

/** How far the player can get with somebody: one of the six by their role, or `met` for
 * whoever they ran into. Null for nobody they can get closer to. */
export const furthestWith = (role: string | null | undefined): CloserStep | null =>
  role === "met"
    ? (data.met as CloserStep)
    : role && data.roles.includes(role)
      ? STEPS.at(-1)!
      : null;

/** Whoever wanted the player dead, once they have come round to them, which is one step, taken
 * in one night (`engine/theirs/foeNight.ts`), and as far as it goes. */
export const CAME_ROUND = data.enemy as CloserStep;

/** The day somebody's own story is certain to have started by, or null for whoever waits on
 * the dice. */
export const troubleFrom = (role: CastRole): number | null =>
  (data.trouble.from as Partial<Record<CastRole, number>>)[role] ?? null;

/** Which step that many different moments come to, for somebody who goes as far as `most`. */
export function stepFor(moments: readonly Moment[], most: CloserStep = "family"): CloserStep {
  const night = moments.includes("night");
  const had = new Set(moments.filter((m) => m !== "night"));
  const { needs, without } = data.steps.bleed;
  const step: CloserStep =
    had.size >= (had.has("trouble") ? needs : without)
      ? night
        ? "family"
        : "bleed"
      : had.size >= data.steps.trust.needs
        ? "trust"
        : "know";
  return rank(step) <= rank(most) ? step : most;
}
const rank = (step: CloserStep) => STEPS.indexOf(step);
/** Whether they have come at least that far. */
export const cameTo = (step: CloserStep, to: CloserStep) => rank(step) >= rank(to);
export const furthest = (a: CloserStep, b: CloserStep): CloserStep => (rank(a) >= rank(b) ? a : b);

export const stepName = (step: CloserStep): string => data.steps[step].name;
/** What the player reads when somebody first shows it. */
export const stepSays = (step: CloserStep, name: string): string =>
  step === "know" ? "" : fill(data.steps[step].says, name);
/** The step as the Game Master is told it, and what they are asked to show the first time. */
export const stepForGm = (step: CloserStep): { is: string; cue: string } | null =>
  step === "know" ? null : { is: data.steps[step].gm, cue: data.steps[step].cue };

export const momentSays = (moment: Moment, name: string): string =>
  fill(data.moments[moment].did, name);

/** Too cold for anything the two of them have to be any use. */
export const wentCold = (disposition: number): boolean => disposition < 0;

/** The one thing most worth doing next about somebody, out of what could be done now. Null
 * once there is nothing further to get to, so nobody is teased with a step that is not there. */
export function hintFor(input: {
  name: string;
  disposition: number;
  step: CloserStep;
  had: readonly Moment[];
  /** Whether they have trouble the player has not got into yet. */
  inTrouble: boolean;
  /** What the player has told them they would do and has not, as `matterLine` has it. */
  promised: string | null;
  /** They would come if the player asked them over. */
  wouldVisit: boolean;
  /** As far as the two of them can get. */
  most?: CloserStep;
  /** Whether there is a night of their own still to come. */
  nights?: boolean;
  /** Somebody met by chance has no story of their own, and nothing on file to find out. */
  met?: boolean;
}): string | null {
  const { name, disposition, step, had, inTrouble, promised, wouldVisit, met } = input;
  if (wentCold(disposition)) return data.cold;
  if (cameTo(step, input.most ?? "family")) return null;
  if (cameTo(step, "bleed")) return input.nights ? fill(data.moments.night.hint, name) : null;
  const open = (m: Moment) => !had.includes(m);
  const { moments } = data;
  if (inTrouble && open("trouble")) return fill(moments.trouble.hint, name);
  if (promised && open("word")) return `${promised}.`;
  const next = (["secret", "evening", "word", "job", "fight"] as const).find(
    (m) => open(m) && (m !== "secret" || !met) && (m !== "evening" || wouldVisit),
  );
  return next ? fill(moments[next].hint, name) : null;
}

/** When somebody asks the player along on a night of their own. */
export const THEIR_NIGHTS = data.nights;
/** What the player has for good from somebody who is family, by who that is to them. */
export const staysSays = (role: string | null | undefined, name: string): string | null =>
  role && role in data.stays && role !== "note" ? fill(data.stays[role as "friend"], name) : null;

/** Days in a bed for somebody who went down beside the player. */
export const daysLaidUp = (saved: boolean): number =>
  saved ? data.laidUp.saved : data.laidUp.floor;

/** What somebody does for the player once they trust them. */
export type Favour = {
  what: FavourKind;
  name: string;
  says: string;
  minutes: number;
  gm: string;
};
export const FAVOUR_EVERY: number = data.favours.every;
/** How far one of a fixer's calls sets somebody back. */
export const CALL_SEGMENTS: number = data.favours.roles.fixer.segments;
/** How long whoever is asking goes away for. */
export const COVER_DAYS: number = data.favours.roles.landlord.days;
/** The Humanity in one evening with somebody who knew them before. */
export const EVENING_HUMANITY: number = data.favours.roles.old_flame.humanity;
/** By who they are to the player where that has a thing of its own, and otherwise by what they
 * are good at. */
export function favourFor(goodAt: GoodAt, name: string, role?: string | null): Favour {
  const { note: _, ...roles } = data.favours.roles;
  const own = role && role in roles ? roles[role as keyof typeof roles] : null;
  const { what, minutes, gm, ...from } = own ?? data.favours[goodAt];
  return {
    ...{ what: what as FavourKind, minutes, gm },
    name: fill(from.name, name),
    says: fill(from.says, name),
  };
}
/** Days until they would do it again, or nought when they would now. */
export const favourWait = (last: number | null, day: number): number =>
  last === null ? 0 : Math.max(0, last + FAVOUR_EVERY - day);
