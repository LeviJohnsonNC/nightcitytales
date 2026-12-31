import { defaultRng } from "../dice";
import type { RNG } from "../types";
import { odds, practiceRun, type Run } from "./afterHours";
import { perform } from "./turn";

export type Program = "sword" | "worm" | "armor";

/** Isolate the moment this chip matters. Spend the last action starting
 * Armor to let Hunter respond, or prime Worm before testing the password. */
function exercise(rank: number, program: Program) {
  const run = practiceRun(rank);
  if (program === "worm") {
    const vault: Run = { ...run, floor: "vault" };
    return { before: perform(vault, "worm"), move: "backdoor" as const };
  }
  const before: Run = { ...run, floor: "aisle", left: program === "armor" ? 1 : run.left };
  return { before, move: program };
}

export function testOdds(rank: number, program: Program) {
  const { before, move } = exercise(rank, program);
  return odds(before, move === "armor" ? "bite" : move);
}

export function testProgram(rank: number, program: Program, rng: RNG = defaultRng) {
  const { before, move } = exercise(rank, program);
  const after = perform(before, move, rng);
  const log = after.history.at(-1)!;
  return { program, log, check: log.checks[0]!, rez: after.rez, hp: after.hp };
}
