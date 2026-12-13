/**
 * The job briefing: who hired the Edgerunner, what they're being paid, and what
 * this beat is about. Everything here comes straight from the authored mission
 * data — no invented rules or facts.
 */
import { useState } from "react";
import { agreedMissionFee, lastCallSite, type Beat, type Mission } from "@/engine";

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
      {children}
    </p>
  );
}

export function JobCard({
  mission,
  beat,
  agreedPayout,
}: {
  mission: Mission;
  beat: Beat;
  agreedPayout: number | null;
}) {
  const [open, setOpen] = useState(true);
  const reward = mission.reward;
  const siteCombat = mission.retrieval || mission.extraction;
  const subtitle = siteCombat ? mission.offer?.placeName : mission.subtitle;
  const paymentCondition = lastCallSite(mission.id)
    ? "total when you and all three workers get out"
    : mission.extraction
      ? "on safe extraction"
      : mission.investigation || mission.retrieval
        ? "on delivery"
        : null;
  // Never render gmBrief: it holds the twists the player has not uncovered yet.
  const known = beat.playerBrief ?? beat.readAloud;

  return (
    <section className="border border-border bg-card p-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-baseline justify-between gap-2 text-left"
      >
        <span>
          <Label>The Job</Label>
          <span className="block text-base font-bold">{mission.title}</span>
        </span>
        <span className="font-mono text-xs text-muted-foreground">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-3 text-sm">
          {subtitle && <p className="italic text-muted-foreground">{subtitle}</p>}
          {!siteCombat && mission.patron && (
            <div>
              <Label>Patron</Label>
              <p className="text-muted-foreground">{mission.patron}</p>
            </div>
          )}
          {paymentCondition ? (
            <div>
              <Label>Agreed fee</Label>
              <p className="text-muted-foreground">
                <span className="num font-semibold text-foreground">
                  {agreedMissionFee(mission, agreedPayout).toLocaleString("en-CA")} eb
                </span>{" "}
                {paymentCondition}
              </p>
            </div>
          ) : (
            reward && (
              <div>
                <Label>Pay</Label>
                <p className="text-muted-foreground">
                  <span className="num font-semibold text-foreground">
                    {reward.eurobucksPerHead}eb
                  </span>{" "}
                  per head
                  {reward.upfront !== undefined ? ` · ${reward.upfront}eb up front` : ""}
                </p>
                {reward.notes && (
                  <p className="mt-1 text-xs text-muted-foreground">{reward.notes}</p>
                )}
              </div>
            )
          )}
          {known && (
            <div>
              <Label>What you know</Label>
              <p className="text-muted-foreground">{known}</p>
            </div>
          )}

          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">Adventure source</summary>
            <p className="mt-1">{mission.source}</p>
          </details>
        </div>
      )}
    </section>
  );
}
