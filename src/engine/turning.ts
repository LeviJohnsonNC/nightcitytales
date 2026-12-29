/**
 * Somebody who trusted the player going over to the other side.
 *
 * It is never sprung on anybody. It takes feelings at the bottom and something the player did
 * to put them there, then a warning in so many words, then days in which it can be answered.
 * Answered means they feel less badly, however that was managed. This says which of those it
 * is time for, and never changes how anybody feels.
 *
 * House rule (`turning` in `people-closer.json`). Pure.
 */
import data from "@/data/rules/people-closer.json";

const T = data.turning;
export const CAUSES = ["word", "harm", "caught"] as const;
export type CauseKind = (typeof CAUSES)[number];
/** Something the player did, and the day of it. */
export type Cause = { kind: CauseKind; day: number };

/** Where somebody is with it. `over` is the last day it was put right: nothing from before
 * that is held against anybody again. */
export type Turning =
  | { at: "warned"; why: CauseKind; day: number; by: number }
  | { at: "turned"; why: CauseKind; day: number }
  | { at: "over"; day: number };

/** What is new about it today, or null when nothing is. */
export function nextTurning(input: {
  now: Turning | null;
  /** They had come to trust the player, once. */
  trusted: boolean;
  disposition: number;
  causes: readonly Cause[];
  day: number;
}): Turning | null {
  const { now, trusted, disposition, causes, day } = input;
  if (now?.at === "turned") return disposition >= T.back ? { at: "over", day } : null;
  const bad = disposition <= T.bottom;
  if (now?.at === "warned") {
    if (!bad) return { at: "over", day };
    return day >= now.by ? { at: "turned", why: now.why, day } : null;
  }
  const since = now?.day ?? -1;
  const [last] = causes.filter((c) => c.day > since).sort((a, b) => b.day - a.day);
  return trusted && bad && last ? { at: "warned", why: last.kind, day, by: day + T.days } : null;
}

export function readTurning(raw: unknown): Turning | null {
  const { at, why, day, by } = (raw ?? {}) as Record<string, unknown>;
  if (typeof day !== "number") return null;
  if (at === "over") return { at, day };
  const cause = CAUSES.find((c) => c === why);
  if (!cause) return null;
  if (at === "turned") return { at, why: cause, day };
  return at === "warned" && typeof by === "number" ? { at, why: cause, day, by } : null;
}

export const turningDue: number = T.due;
/** It in words, for the player. */
export function turningSays(turning: Turning, name: string): { title: string; says: string } {
  const fill = (text: string) =>
    text
      .replaceAll("{cause}", turning.at === "over" ? "" : T.causes[turning.why])
      .replaceAll("{by}", turning.at === "warned" ? String(turning.by) : "")
      .replaceAll("{name}", name);
  if (turning.at === "over") return { title: fill(T.mended.says), says: fill(T.mended.says) };
  const { title, says } = turning.at === "warned" ? T.warned : T.turned;
  return { title: fill(title), says: fill(says) };
}
