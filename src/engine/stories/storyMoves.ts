/** What has happened on a story job, one row at a time.
 *
 * Nothing about a story is kept but this: each thing that came of what the player did is a
 * `story_moved` row on the ledger, and `storyNow.ts` works out the rest from the story
 * itself. The ledger reads these, so this file knows nothing about any story. Pure. */

import type { GoalEnd } from "./fightPlan";

export type StoryMove = {
  missionId: string;
  day: number;
  /** Steps taken, and steps that were tried and went wrong. */
  did?: string[];
  missed?: string[];
  /** Which approach the player already tried. Absent on older rolls. */
  via?: string;
  /** Whatever else that made so. */
  sets?: string[];
  /** Things that have happened to them. */
  seen?: string[];
  /** Whom they have come across. */
  met?: string[];
  /** Steps somebody has pointed them at. */
  hinted?: string[];
  /** "calm" is one that never came to blows. */
  fight?: { id: string; ending: "won" | "left" | "lost" | "calm"; goal?: GoalEnd };
  /** A caller who will join them only once they meet here. */
  meetAt?: string;
  /** Who the player has with them from here on, or that they have been carried home. */
  crew?: { id: string; name: string; gone?: true };
  dead?: string[];
  /** Down or run off, and out of this for good. */
  out?: string[];
  ended?: string;
  /** Something went wrong and nobody noticed, which only happens once a job (`wipe_the_tape`). */
  wiped?: true;
};

const LISTS = ["did", "missed", "sets", "seen", "met", "hinted", "dead", "out"] as const;
const FOUGHT = ["won", "left", "lost", "calm"] as const;

/** A row off the ledger, held to its shape. Null for anything else. */
export function readStoryMove(value: unknown): StoryMove | null {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const { missionId, day, ended } = v;
  if (typeof missionId !== "string" || typeof day !== "number") return null;
  const move: StoryMove = { missionId, day };
  for (const key of LISTS) {
    const list = v[key];
    const ids = Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
    if (ids.length) move[key] = ids;
  }
  const fight = (v["fight"] ?? {}) as Record<string, unknown>;
  const ending = FOUGHT.find((e) => e === fight["ending"]);
  const goal = (fight["goal"] ?? {}) as Record<string, unknown>;
  const now = (["met", "missed"] as const).find((g) => g === goal["now"]);
  if (typeof fight["id"] === "string" && ending)
    move.fight = {
      id: fight["id"],
      ending,
      ...(now && {
        goal: {
          now,
          ...(goal["broke"] === true && { broke: true as const }),
          ...(goal["hurt"] === true && { hurt: true as const }),
        },
      }),
    };
  if (typeof v["via"] === "string" && v["via"]) move.via = v["via"];
  if (typeof v["meetAt"] === "string" && v["meetAt"]) move.meetAt = v["meetAt"];
  const crew = (v["crew"] ?? {}) as Record<string, unknown>;
  if (typeof crew["id"] === "string" && typeof crew["name"] === "string")
    move.crew = {
      id: crew["id"],
      name: crew["name"],
      ...(crew["gone"] === true && { gone: true as const }),
    };
  if (typeof ended === "string" && ended) move.ended = ended;
  if (v["wiped"] === true) move.wiped = true;
  return move;
}
