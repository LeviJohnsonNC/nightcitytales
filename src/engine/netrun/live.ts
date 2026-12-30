import { jobNow, type JobFile } from "../openJob";
import { placeScene, roomNames } from "../placeLayout";
import type { JobMove } from "../jobMoves";
import { seedFromJobId } from "../missions/generator";
import { newRun, options, rules, type Run } from "./afterHours";
import { perform } from "./turn";

/** A local reader can be approached from the accessible side of a real door.
 * Life tracks the site, not precise coordinates. Walking up is part of jacking in. */
export function readerAt(file: JobFile, moves: JobMove[], day: number, location: string | null) {
  if (file.placeKey !== location || !file.parts.way.reader) return null;
  const job = jobNow(file, moves, day);
  if (
    job.over ||
    job.inHand ||
    job.past.includes("way") ||
    job.past.includes("eyes") ||
    job.learned.includes("eyes")
  )
    return null;
  const names = roomNames(location);
  const doors = placeScene(location).layout.arena.environment?.interior?.connections ?? [];
  for (const door of doors) {
    const side =
      names[door.to] === file.room ? door.from : names[door.from] === file.room ? door.to : null;
    if (side && names[side]) return names[side];
  }
  return null;
}

export function runnerKit(items: string[], chrome: string[]) {
  const has = (id: string) => items.includes(id) || chrome.includes(id);
  const missing: string[] = [];
  if (!has("cyberdeck") && !chrome.includes("cyberarm_cyberdeck")) missing.push("a cyberdeck");
  if (!chrome.includes("interface_plugs")) missing.push("Interface Plugs");
  if (!has("virtuality_goggles") && !chrome.includes("virtuality"))
    missing.push("Virtuality Goggles");
  const programs = rules.loadout
    .filter((name) => items.includes("Program: " + name))
    .map((name) => name.toLowerCase());
  return { missing, programs };
}

// Only player inputs are stored. The engine reconstructs the dice cursor and
// all state from the same job prefix, even if the tab closed during a roll.
export type Trace = {
  version: 1;
  missionId: string;
  day: number;
  rank: number;
  hp: number;
  programs: string[];
  prefix: number;
  actions: string[];
  ended: boolean;
};

export function approach(
  file: JobFile,
  moves: JobMove[],
  day: number,
  rank: number,
  hp: number,
  programs: string[],
) {
  const seed = seedFromJobId(file.missionId);
  if (seed === null || hp < 1) throw new Error("Unavailable reader");
  return newRun(
    { seed: seed % (rules.lastSeed + 1), rank, pressure: true },
    { file, moves, day, hp, programs },
  );
}

export function traceOf(run: Run): Trace {
  if (!run.live) throw new Error("Practice run");
  const { file, day, hp, programs, moves } = run.live;
  return {
    version: 1,
    missionId: file.missionId,
    day,
    rank: run.setup.rank,
    hp,
    programs,
    prefix: moves.length,
    actions: run.history.map((e) => e.action),
    ended: !!run.exit,
  };
}

export function resumeRun(file: JobFile, moves: JobMove[], trace: Trace) {
  if (trace.missionId !== file.missionId || trace.prefix > moves.length) return null;
  let run = approach(
    file,
    moves.slice(0, trace.prefix),
    trace.day,
    trace.rank,
    trace.hp,
    trace.programs,
  );
  for (const input of trace.actions) {
    const action = options(run).find((a) => a === input);
    if (!action) return null;
    run = perform(run, action);
  }
  return !!run.exit === trace.ended && run.moves.length === moves.length ? run : null;
}
