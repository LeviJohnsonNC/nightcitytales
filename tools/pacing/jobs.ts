/**
 * bun run tools/pacing/jobs.ts /path/to/local-campaign-events.json
 * One JSON array of campaign event rows. Only totals are printed.
 * "Offered" counts a persisted invitation, not a human reading it.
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
    console.table(jobMix(rows));
  } catch {
    console.error("Could not read a JSON array of campaign events.");
    process.exitCode = 1;
  }
}
