import { parseArgs } from "node:util";
import { writeFileSync } from "node:fs";
import {
  campaignLog,
  formatCampaignLog,
  LOG_TYPES,
  type LogRange,
} from "../src/features/campaign/campaignLog";
import type { LogRow } from "../src/lib/backend/logPages";
import { fetchCampaignLog, readLedgerFile } from "./ledgerSource";

const usage =
  "bun run campaign:log --campaign ID [--last N | --day N] [--format txt|jsonl] [--file rows.json] [--out path]";

async function main() {
  const { values } = parseArgs({
    options: {
      campaign: { type: "string" },
      last: { type: "string" },
      day: { type: "string" },
      format: { type: "string", default: "txt" },
      file: { type: "string" },
      out: { type: "string" },
      help: { type: "boolean" },
    },
  });
  if (values.help) return console.log(usage);
  const { campaign, last, day, format, file, out } = values;
  if (
    !campaign ||
    (last !== undefined && day !== undefined) ||
    (format !== "txt" && format !== "jsonl")
  )
    throw new Error(usage);
  let range: LogRange = "all";
  if (day !== undefined || last !== undefined) {
    const n = Number(day ?? last);
    if (!Number.isSafeInteger(n) || n < (day === undefined ? 1 : 0)) throw new Error(usage);
    range = day === undefined ? { last: n } : { day: n };
  }
  const rows =
    file === undefined
      ? await fetchCampaignLog(campaign, LOG_TYPES, last === undefined ? undefined : Number(last))
      : (readLedgerFile(file) as LogRow[])
          .filter((r) => r.campaign_id === campaign)
          .sort((a, b) => a.seq - b.seq);
  if (rows.some((r) => !Number.isSafeInteger(r.seq)))
    throw new Error("Export campaign_events with seq.");
  const entries = campaignLog(rows, range);
  if (!entries.length) throw new Error("No visible interactions for this campaign and range.");
  const text = formatCampaignLog(entries, format) + "\n";
  if (out !== undefined) writeFileSync(out, text, { flag: "wx", mode: 0o600 });
  else process.stdout.write(text);
}

main().catch((error) => {
  console.error(error instanceof SyntaxError ? "Invalid ledger JSON." : error.message);
  process.exitCode = 1;
});
