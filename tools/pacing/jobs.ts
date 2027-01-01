/**
 * bun run tools/pacing/jobs.ts /path/to/local-campaign-events.json [seen.json]
 * One JSON array of campaign event rows. Only totals are printed.
 * "Observed" uses an optional local array of hook_offered sequence numbers.
 * "Settled" includes every committed closeout, including withdrawal.
 * No live reads, writes or model requests.
 */
import { readFileSync } from "node:fs";
import { jobMix } from "@/features/dev/jobMix";
const file = process.argv[2];
if (!file) {
  console.error("Supply a local campaign event JSON file.");
  process.exitCode = 1;
} else {
  try {
    const rows: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (!Array.isArray(rows)) throw new Error();
    const notes = process.argv[3];
    const observed: unknown = notes ? JSON.parse(readFileSync(notes, "utf8")) : undefined;
    if (observed !== undefined && !Array.isArray(observed)) throw new Error();
    console.table(jobMix(rows, observed));
  } catch {
    console.error(
      "Check the JSON event array and optional list of observed hook_offered sequence numbers.",
    );
    process.exitCode = 1;
  }
}
