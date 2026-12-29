/**
 * Which of the player's own people know each other, and what one of them hears about the
 * player from another.
 *
 * Who they are to each other comes out of the campaign's own number, so nothing about it is
 * stored but what has been heard. It moves only how somebody feels about the player, by one,
 * once for each thing there was to hear. House rule (`people-ties.json`). Pure.
 */
import data from "@/data/rules/people-ties.json";
import type { CastRole } from "./cast";
import { seededRng } from "./dice";

export const HEARD = ["bleed", "family", "turned", "dead", "mended"] as const;
export type Heard = (typeof HEARD)[number];
export const isHeard = (h: unknown): h is Heard => HEARD.some((x) => x === h);

/** Two of the six, and what there is between them. */
export type Tie = {
  between: readonly [CastRole, CastRole];
  /** Bad blood, and not the other thing. */
  bad: boolean;
  why: string;
};
export const TIED = data.roles as CastRole[];

const hash = (text: string) => {
  let n = 2166136261;
  for (const c of text) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
};
/** The same ones every time it is asked, for the same campaign. */
export function tiesOf(seed: string): Tie[] {
  const rng = seededRng(hash(`${seed}/ties`));
  const draw = <T>(from: T[]) => from.splice(Math.floor(rng() * from.length), 1)[0]!;
  const pairs = TIED.flatMap((a, i) => TIED.slice(i + 1).map((b) => [a, b] as const));
  const [close, bad] = [[...data.why.close], [...data.why.bad]];
  return Array.from({ length: data.close + data.bad }, (_, i) => ({
    between: draw(pairs),
    bad: i >= data.close,
    why: draw(i >= data.close ? bad : close),
  }));
}

const fill = (text: string, a: string, b: string) =>
  text.replaceAll("{a}", a).replaceAll("{b}", b).trim();
export type Between = { bad: boolean; mended: boolean; why: string };
/** What there is between `b`, whose page it is on, and `a`. */
export const tieSays = ({ bad, mended, why }: Between, a: string, b: string): string =>
  fill(data.says[mended ? "mended" : bad ? "bad" : "close"].replace("{why}", why), a, b);
/** What would put it right. */
export const mendHint = (a: string, b: string): string => fill(data.hint, a, b);

/** What `b` heard, when it was about the player and `a`. */
export const heardSays = (what: Heard, bad: boolean, a: string, b: string): string =>
  fill(data.word[what][bad ? "bad" : "close"], a, b);

/** What hearing that does to how somebody feels, who may be past it either way already. */
export function heardMoves(what: Heard, bad: boolean, disposition: number): number {
  const by = data.heard[what][bad ? "bad" : "close"];
  const to =
    by > 0
      ? Math.max(disposition, Math.min(data.upTo, disposition + by))
      : by < 0
        ? Math.min(disposition, Math.max(data.downTo, disposition + by))
        : disposition;
  return to - disposition;
}
