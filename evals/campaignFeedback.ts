import { createWriteStream } from "node:fs";
import { once } from "node:events";
import { finished } from "node:stream/promises";
import { parseArgs } from "node:util";

const usage = "bun run campaign:feedback [--since YYYY-MM-DD] [--out feedback.jsonl]";
const columns =
  "id,submitted_at,campaign_id,game_day,place_key,game_revision,interaction_seq,message,interaction_excerpt";

async function main() {
  const { values } = parseArgs({
    options: { since: { type: "string" }, out: { type: "string" }, help: { type: "boolean" } },
  });
  if (values.help) return console.log(usage);
  if (values.since !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(values.since))
    throw new Error(usage);

  const url = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY locally.");

  const endpoint = new URL("/rest/v1/campaign_feedback", url);
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  async function read<T>(params: URLSearchParams): Promise<T> {
    endpoint.search = params.toString();
    const response = await fetch(endpoint, { headers });
    if (!response.ok) throw new Error(`Feedback export returned HTTP ${response.status}.`);
    return (await response.json()) as T;
  }

  const [last] = await read<{ id: number }[]>(
    new URLSearchParams({ select: "id", order: "id.desc", limit: "1" }),
  );
  const file = values.out ? createWriteStream(values.out, { flags: "wx", mode: 0o600 }) : null;
  const output = file ?? process.stdout;
  if (file) await once(file, "open");

  try {
    let cursor = 0;
    while (last && cursor < last.id) {
      const params = new URLSearchParams({ select: columns, order: "id.asc", limit: "500" });
      params.append("id", `gt.${cursor}`);
      params.append("id", `lte.${last.id}`);
      if (values.since) params.set("submitted_at", `gte.${values.since}T00:00:00Z`);
      const rows = await read<({ id: number } & Record<string, unknown>)[]>(params);
      if (!rows.length) break;
      for (const row of rows) {
        const line = JSON.stringify({ schema_version: 1, ...row }) + "\n";
        if (!output.write(line)) await once(output, "drain");
      }
      cursor = rows.at(-1)!.id;
    }
    if (file) {
      file.end();
      await finished(file);
    }
  } finally {
    file?.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Could not export campaign feedback.");
  process.exitCode = 1;
});
