/**
 * Declaring how you played, and what the table said it was worth.
 *
 * One card for both kinds of award — a job closing in Aftermath, and a stretch
 * of life between jobs — because the act is the same: the player names their
 * two playstyles, the GM picks printed tiers, the engine computes the number.
 * Presentational only; the caller owns the mutation.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { IP_PLAYSTYLES, type IpPlaystyle } from "@/engine";
import type { IpTally, Playstyles } from "@/features/campaign/ipAward";

export function IpTallyCard({
  heading,
  awarded = null,
  tally,
  busy,
  error,
  defaults,
  onTally,
  onDismiss,
}: {
  /** What is being judged, in a line: "declare how you played". */
  heading: string;
  /** I.P. already paid for this, shown instead of the pickers. */
  awarded?: number | null;
  tally: IpTally | null;
  busy: boolean;
  error: Error | null;
  /** What the player declared last time, so they are not asked from scratch. */
  defaults?: Playstyles | null;
  onTally: (playstyles: Playstyles) => void;
  onDismiss?: () => void;
}) {
  const [primary, setPrimary] = useState<IpPlaystyle>(defaults?.primary ?? "warrior");
  const [secondary, setSecondary] = useState<IpPlaystyle>(defaults?.secondary ?? "roleplayer");

  if (awarded !== null && !tally) {
    return (
      <p className="num text-sm">
        Improvement Points: <span className="font-bold">{awarded} IP</span> (already awarded)
      </p>
    );
  }

  if (tally) {
    return (
      <div className="space-y-1 border border-accent/50 bg-accent/5 p-3 text-sm">
        <p className="num">
          Improvement Points: <span className="font-bold">+{tally.award.ip} IP</span>{" "}
          <span className="text-muted-foreground">
            ({tally.award.source} column{tally.award.fromStandout ? ", standout" : ""})
          </span>
        </p>
        <p>{tally.judgement.reason}</p>
        <details className="space-y-2 text-muted-foreground">
          <summary className="cursor-pointer text-foreground">How you earned this IP</summary>
          <p>
            {tally.base.source === "group"
              ? "Finishing the Job uses the GM’s group rating."
              : "The higher of your two playstyle ratings sets the base."}{" "}
            A standout replaces it only if it earns more.
          </p>
          <dl className="num grid grid-cols-[1fr_auto] gap-x-2">
            <dt>Base · {tally.base.source}</dt>
            <dd>{tally.base.ip} IP</dd>
            {tally.standout && (
              <>
                <dt>Standout · {tally.standout.source}</dt>
                <dd>{tally.standout.ip} IP</dd>
              </>
            )}
          </dl>
          <p>Rulebook wording for the awarded tier</p>
          <p className="italic">{tally.award.descriptor}</p>
        </details>
        {tally.award.fromStandout && tally.judgement.standout && (
          <p className="text-muted-foreground">Standout: {tally.judgement.standout.reason}</p>
        )}
        <div className="flex items-center justify-between gap-2">
          <p className="num text-muted-foreground">Banked: {tally.total} IP</p>
          {onDismiss && (
            <Button size="sm" variant="ghost" onClick={onDismiss}>
              Done
            </Button>
          )}
        </div>
      </div>
    );
  }

  const Picker = ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: IpPlaystyle;
    onChange: (v: IpPlaystyle) => void;
  }) => (
    <label className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
      {label}
      <select
        className="border border-border bg-background px-2 py-1 text-sm text-foreground"
        value={value}
        onChange={(e) => onChange(e.target.value as IpPlaystyle)}
      >
        {IP_PLAYSTYLES.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="space-y-2 border border-border p-3">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        Improvement Points — {heading}
      </p>
      <div className="flex flex-wrap gap-3">
        <Picker label="Primary" value={primary} onChange={setPrimary} />
        <Picker label="Secondary" value={secondary} onChange={setSecondary} />
        <Button size="sm" disabled={busy} onClick={() => onTally({ primary, secondary })}>
          {busy ? "Tallying…" : "Tally IP"}
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
    </div>
  );
}
