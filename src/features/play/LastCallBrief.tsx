import { ArrowRight, AudioLines, CircleCheck, Radio, Signpost } from "lucide-react";
import { LAST_CALL_CREW, type EvacuationResult, type LastCallSite } from "@/engine";
import { rescueRadioLine } from "@/engine/evacuation";
import { Button } from "@/components/ui/button";

export function LastCallBrief({
  site,
  report,
  busy,
  error,
  onContinue,
}: {
  site: LastCallSite;
  report: EvacuationResult | null;
  busy: boolean;
  error: string | undefined;
  onContinue: () => void;
}) {
  const radio = report && rescueRadioLine(report);
  const survivors = report?.crew.filter((person) => person.safe) ?? [];
  const rescued = report?.outcome === "escaped";
  return (
    <main className="mx-auto grid min-h-dvh max-w-3xl content-center gap-6 px-5 py-10">
      <header className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.16em] text-teal-300">
        <AudioLines /> Night Shift Mutual{" "}
        <span className="text-muted-foreground">
          {" "}
          / {report ? "Field report" : "Distress call"}
        </span>
      </header>
      <section className="relative isolate overflow-hidden rounded-xl border border-teal-200/20 bg-[#091820] text-slate-100">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#224b58,transparent_57%)]"
        />
        <svg
          className="absolute right-0 top-0 -z-10 h-48 opacity-30"
          viewBox="0 0 300 150"
          fill="none"
          stroke="#5dfbdb"
          aria-hidden="true"
        >
          {Array.from({ length: 60 }, (_, i) => {
            const h = 4 + Math.abs(Math.sin(i * 0.34) * Math.cos(i * 0.79)) * 68;
            return <path key={i} d={"M" + 5 * i + " " + (75 - h) + "v" + 2 * h} strokeWidth={2} />;
          })}
        </svg>
        <div className="grid gap-5 p-6 sm:p-9">
          <p className="text-xs uppercase tracking-widest text-teal-200">
            {site.venue} · {site.name} · North Heywood
          </p>
          <h1 className="font-display text-5xl sm:text-6xl">
            {report ? (rescued ? "Everyone’s out" : "End of shift") : "Last Call"}
          </h1>
          <p className="max-w-lg text-base">
            {report
              ? (report.leftVia ? "You left via " + report.leftVia + ". " : "") +
                (rescued
                  ? "The crew made it. Collect from the fixer."
                  : survivors.length
                    ? survivors.map((person) => person.name).join(" and ") +
                      " made it out. The fixer only pays for the whole shift."
                    : "Nobody from the shift made it out. No fee.")
              : site.call}
          </p>
          {radio && (
            <p className="flex max-w-xl items-center gap-3 border-l-2 border-amber-300 pl-3 text-sm text-amber-100">
              <AudioLines className="shrink-0" aria-hidden="true" />
              {radio}
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-3">
            {LAST_CALL_CREW.map(({ id, name }) => {
              const safe = report?.crew.find((person) => person.id === id)?.safe;
              return (
                <div
                  key={id}
                  className="flex items-center gap-3 rounded border border-white/15 bg-slate-950/60 p-3"
                >
                  {safe ? (
                    <CircleCheck className="text-teal-200" />
                  ) : (
                    <Radio className="text-amber-200" />
                  )}
                  <div>
                    <strong>{name}</strong>
                    <p className="text-xs text-slate-300">
                      {safe
                        ? safe.via + " · R" + safe.round
                        : report
                          ? "Left behind"
                          : "On the channel"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          {!report && (
            <>
              <div className="flex gap-3">
                <Signpost className="shrink-0 text-teal-300" />
                <div>
                  <b>{site.exits.join(" / ")}</b>
                  <p className="text-sm text-slate-300">{site.hint}</p>
                </div>
              </div>
              <p>
                One Action on private radio sends everyone to a pickup. They move on their own
                turns. At the {site.station} you can split the crew between the nearest open routes.
                Get all three out, then leave by either pickup to earn the fee.
              </p>
              <p className="border-l-2 border-amber-300 pl-3 text-sm text-amber-100">
                The lookout can spot the runners and call the enforcer to cut them off. Change
                pickups or try a false lead. The {site.channel} at the {site.station} still works.
              </p>
            </>
          )}
        </div>
      </section>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <Button size="lg" disabled={busy} onClick={onContinue}>
        {report ? (rescued ? "Report the rescue" : "Report the withdrawal") : "Enter " + site.name}
        <ArrowRight />
      </Button>
    </main>
  );
}
