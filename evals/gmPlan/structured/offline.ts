// Run only this module. No need for credentials or a model provider.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { run, summarize } from "./compare";

const directory = process.argv[2];
if (!directory) throw Error("Provide a fresh directory for the offline report.");
const rows = run();
const summary = summarize(rows);
mkdirSync(directory, { mode: 0o700 });
writeFileSync(join(directory, "summary.json"), JSON.stringify(summary, null, 2) + "\n", {
  flag: "wx",
  mode: 0o600,
});
writeFileSync(
  join(directory, "observations.jsonl"),
  rows.map((r) => JSON.stringify(r)).join("\n") + "\n",
  { flag: "wx", mode: 0o600 },
);
for (const line of summary.filter((s) => s.setting === "all")) console.log(JSON.stringify(line));
// A completed experiment can contain negative findings. Distinguish an
// adoption failure from an error in execution.
if (rows.some((r) => r.failures.length)) {
  console.log("Adoption blocked. Inspect the failed observations.");
  process.exitCode = 2;
}
