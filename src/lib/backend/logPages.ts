import type { CampaignEvent } from "./types";

export type LogRow = Pick<
  CampaignEvent,
  "campaign_id" | "id" | "seq" | "created_at" | "type" | "summary" | "data"
>;
export const LOG_COLUMNS = "campaign_id,id,seq,created_at,type,summary,data";
export const LOG_PAGE_SIZE = 500;

// Read backwards from a stable upper bound, even if the player keeps playing.
// Pages are oldest first. A gateway may return fewer than the requested number of rows.
export async function readLogPages(
  campaign: string,
  page: (before?: number) => Promise<LogRow[]>,
  last?: number,
) {
  let inputs = 0;
  const rows: LogRow[] = [];
  let before: number | undefined;
  for (;;) {
    const batch = await page(before);
    if (!batch.length) return rows.reverse();
    for (let i = batch.length - 1; i >= 0; i--) {
      const row = batch[i]!;
      if (
        row.campaign_id !== campaign ||
        !Number.isSafeInteger(row.seq) ||
        (before !== undefined && row.seq >= before)
      )
        throw new Error("Unexpected campaign or sequence in log page.");
      if (row.type === "player_input" && row.summary) inputs++;
      rows.push(row);
      before = row.seq;
    }
    // Each input starts a new interaction. Keep an extra one and its whole
    // page for context. Let the formatter count NET and button turns too.
    if (last !== undefined && inputs > last) return rows.reverse();
  }
}
