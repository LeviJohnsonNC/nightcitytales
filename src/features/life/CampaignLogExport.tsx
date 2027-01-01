import { useState } from "react";
import { listLatestCampaignEventsOfTypes } from "@/lib/backend";
import { LOG_PAGE_SIZE, readLogPages } from "@/lib/backend/logPages";

export function CampaignLogExport({ campaign, day }: { campaign: string; day: number }) {
  const [range, setRange] = useState("recent");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function download() {
    setBusy(true);
    setMessage("");
    try {
      const { campaignLog, formatCampaignLog, LOG_TYPES } = await import("../campaign/campaignLog");
      const last = range === "recent" ? 20 : undefined;
      const rows = await readLogPages(
        campaign,
        (before) => listLatestCampaignEventsOfTypes(campaign, LOG_TYPES, LOG_PAGE_SIZE, before),
        last,
      );
      const log = campaignLog(rows, last ? { last } : range === "day" ? { day } : "all");
      if (!log.length) return setMessage("No saved interactions in this range.");
      const url = URL.createObjectURL(
        new Blob([formatCampaignLog(log) + "\n"], { type: "text/plain;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "campaign-log-" + (range === "day" ? "day-" + day : range) + ".txt";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setMessage("Download started.");
    } catch {
      setMessage("Couldn’t load the log. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="my-4">
      <summary className="cursor-pointer py-2">Export campaign log</summary>
      <p className="mb-3 text-sm text-muted-foreground">
        Includes your words, GM replies and game results. Review the text file before sharing it.
      </p>
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Log range"
          className="min-h-11 max-w-full rounded border bg-background px-2 text-sm"
          disabled={busy}
          value={range}
          onChange={(event) => {
            setRange(event.target.value);
            setMessage("");
          }}
        >
          <option value="recent">Last 20 interactions</option>
          <option value="day">Current day · {day}</option>
          <option value="all">Entire campaign</option>
        </select>
        <button
          type="button"
          className="min-h-11 rounded border border-accent px-3 text-sm text-accent"
          disabled={busy}
          onClick={download}
        >
          {busy ? "Preparing…" : "Download TXT"}
        </button>
      </div>
      <p role="status" className="mt-2 text-sm">
        {message}
      </p>
    </details>
  );
}
