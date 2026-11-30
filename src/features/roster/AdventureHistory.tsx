import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { listRoster, type RosterEntry } from "@/lib/backend";
import { recentOutcomes, rosterActivity, ROSTER_RECAP_EVENTS } from "./rosterActivity";

export function AdventureHistory({
  entry,
  onClose,
}: {
  entry: RosterEntry | null;
  onClose: () => void;
}) {
  const { data, error, isPending } = useQuery({
    queryKey: ["roster", "history", entry?.character_id],
    queryFn: () => listRoster(ROSTER_RECAP_EVENTS, entry!.character_id),
    enabled: entry !== null,
  });

  return (
    <Dialog open={entry !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[80dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Past adventures</DialogTitle>
          <DialogDescription>
            {entry?.name}&apos;s previous runs and their recent events.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error.message}
          </p>
        ) : isPending ? (
          <p role="status" className="text-sm text-text-muted">
            Loading past adventures…
          </p>
        ) : (
          <ul className="space-y-3">
            {data
              .filter((run) => run.campaign_id)
              .map((run) => {
                const activity = rosterActivity(run);
                const events = recentOutcomes(run.recent_events);
                return (
                  <li key={run.campaign_id}>
                    <details className="rounded-sm border border-hairline p-3">
                      <summary className="cursor-pointer text-sm font-semibold">
                        {run.campaign_status === "lost" ? "Ended" : "Archived"} adventure
                        {run.started_at &&
                          ` · Started ${new Date(run.started_at).toLocaleDateString()}`}
                      </summary>
                      <p className="mt-2 text-xs text-text-muted">
                        {[run.day && `Day ${run.day}`, activity.location]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {events.length ? (
                        <ul className="mt-2 space-y-1 text-sm text-text-muted">
                          {events.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-sm text-text-muted">No recorded events to show.</p>
                      )}
                    </details>
                  </li>
                );
              })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
