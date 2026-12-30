/**
 * How long the climb takes, in jobs — the pacing check ROADMAP.md owed.
 *
 *   bun run tools/pacing/climb.ts
 *
 * Pure arithmetic over the data files and the engine's own functions, so it cannot drift from
 * what the game does. A job is worth between the two figures `pointsFor` can give a finished one;
 * how many of the kinds that count happen on a real one is for a person at a table.
 */
import { COUNTED, markOf, pointsFor, skillRaiseCost } from "@/engine";

/** An ordinary Skill and one the sheet marks doubleCost. */
const ORDINARY = "concentration";
const DOUBLE = "autofire";
import jobTiers from "@/data/rules/job-tiers.json";

const SIZES = [0, 1, 2, 3].map((n) => pointsFor({ finished: true, kinds: COUNTED.slice(0, n) }));
const awards = (cost: number, size: number) => Math.ceil(cost / size);

function row(label: string, cost: number): string {
  return `${label.padEnd(34)}${String(cost).padStart(6)} IP   ${SIZES.map(
    (s) => `${String(awards(cost, s)).padStart(3)} @${s}`,
  ).join("  ")}`;
}

console.log("Awards needed (each award = a closed job)\n");
console.log(
  `${"".padEnd(34)}${"cost".padStart(6)}      ${SIZES.map((s) => `awards @${s}`).join("  ")}`,
);

console.log("\nSkills (20 IP x the new Level; doubleCost Skills twice that)");
for (const to of [1, 3, 5, 7, 10]) {
  console.log(row(`Skill ${to - 1} -> ${to}`, skillRaiseCost(ORDINARY, to)));
  console.log(row(`   ...a doubleCost Skill`, skillRaiseCost(DOUBLE, to)));
}

console.log("\nRole Ability (comes by itself, at the points earned in all)");
for (let rank = 5; rank <= 10; rank += 1) console.log(row(`Rank ${rank}`, markOf(rank)));

console.log("\nWork on offer (job-tiers.json) needs Reputation AND jobs finished:");
for (const t of jobTiers.tiers) {
  console.log(
    `  ${t.name.padEnd(14)} Reputation ${t.minReputation}+, ${t.minJobsFinished}+ jobs finished`,
  );
}
