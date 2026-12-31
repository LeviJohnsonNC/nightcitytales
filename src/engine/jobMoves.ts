/** What has happened on a job the Game Master of Life runs, one row at a time.
 *
 * A job keeps no table. Every step of it is a `job_moved` row on the ledger, and this
 * folds them into where it stands. What the job is made of is `openJob.ts`, which the
 * ledger must not import, so the words the two share are here. Pure. */

/** The three things between the player and what they came for: getting to the room it is
 * kept in, getting past whoever is keeping it, and getting it loose. */
export const JOB_PARTS = ["way", "eyes", "hold"] as const;
export type JobPart = (typeof JOB_PARTS)[number];
export const isJobPart = (v: unknown): v is JobPart => JOB_PARTS.includes(v as JobPart);

export const JOB_ENDINGS = ["delivered", "sold", "gone", "quit"] as const;
export type JobEnding = (typeof JOB_ENDINGS)[number];

/** What became of the thing in one scene, as the Game Master may say it. */
export const JOB_THINGS = ["none", "taken", "handed_over", "sold", "gone"] as const;
export type JobThing = (typeof JOB_THINGS)[number];

/** What they got out of whoever offered it, before they took it. */
export const JOB_TOLD = ["patron", "risk"] as const;
export type JobTold = (typeof JOB_TOLD)[number];

export type JobMove = {
  missionId: string;
  day: number;
  told?: JobTold[];
  /** What they are past now, and what they have found the easy way by. */
  past?: JobPart[];
  learned?: JobPart[];
  /** A condition witnessed, without the answer for getting past it. */
  saw?: JobPart[];
  /** How much more the site has noticed. */
  alarm?: number;
  /** Something went wrong and nobody noticed, which only happens once a job (`wipe_the_tape`). */
  wiped?: true;
  /** Guards who are out of it: dead, down or run off. */
  out?: string[];
  taken?: true;
  /** They went down at the site, and whatever they had on them went back where it was. */
  lost?: true;
  /** What went wrong once they had it no longer hangs over them. */
  settled?: true;
  ended?: JobEnding;
};

export type JobState = {
  startedOn: number;
  past: JobPart[];
  learned: JobPart[];
  alarm: number;
  out: string[];
  inHand: boolean;
  settled: boolean;
  ended: JobEnding | null;
};

const add = <T>(list: readonly T[], more: readonly T[] | undefined): T[] => [
  ...new Set([...list, ...(more ?? [])]),
];

/** Where a job stands, from every row it has. `most` is as alarmed as anybody gets, and a
 * place forgets one step of it each night. */
export function foldJob(moves: readonly JobMove[], today: number, most: number): JobState {
  const state: JobState = {
    startedOn: moves[0]?.day ?? today,
    past: [],
    learned: [],
    alarm: 0,
    out: [],
    inHand: false,
    settled: false,
    ended: null,
  };
  let day = state.startedOn;
  const sleepOnIt = (to: number) => {
    if (to <= day) return;
    state.alarm = Math.max(0, state.alarm - (to - day));
    // Whatever drew the guards off, they are back at it by the morning.
    state.past = state.past.filter((part) => part !== "eyes");
    day = to;
  };
  for (const move of moves) {
    sleepOnIt(move.day);
    const before = state.alarm;
    state.alarm = Math.max(0, Math.min(most, state.alarm + (move.alarm ?? 0)));
    // Nobody is past the guards once every one of them is looking.
    if (state.alarm === most && before < most) state.past = state.past.filter((p) => p !== "eyes");
    state.past = add(state.past, move.past);
    state.learned = add(state.learned, move.learned);
    state.out = add(state.out, move.out);
    if (move.taken) state.inHand = true;
    if (move.lost) {
      state.inHand = false;
      state.past = [];
    }
    if (move.settled) state.settled = true;
    state.ended ??= move.ended ?? null;
  }
  sleepOnIt(today);
  return state;
}
