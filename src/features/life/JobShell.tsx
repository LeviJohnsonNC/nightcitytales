/** What every job's card in Life's main column has: its title and fee, a deadline, a way to
 * fold it up, and one line with a button once it is over. */
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { Ready } from "@/engine/homeRoom";
import { readyDoes } from "@/features/home/homeWords";

export const JobLabel = ({ children }: { children: ReactNode }) => (
  <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
    {children}
  </span>
);

export function JobOver({
  title,
  says,
  button,
  busy,
  onClose,
}: {
  title: string;
  says: string;
  button: string;
  busy: boolean;
  onClose: () => void;
}) {
  return (
    <section
      aria-labelledby="life-job"
      className="flex flex-wrap items-center justify-between gap-3 border border-neon-pink bg-neon-pink/5 p-4"
    >
      <div>
        <h3 id="life-job" className="text-base font-bold">
          {title}
        </h3>
        <p className="text-sm">{says}</p>
      </div>
      <Button size="sm" disabled={busy} onClick={onClose}>
        {button}
      </Button>
    </section>
  );
}

/** What they got ready at home and have not used. */
export const JobReady = ({ ready }: { ready: Ready }) => (
  <p>
    <JobLabel>You got ready</JobLabel>
    <span className="mt-1 block">
      {ready.label}. {readyDoes(ready)}
    </span>
  </p>
);

export function JobShell({
  title,
  pays,
  by,
  children,
}: {
  title: string;
  pays: number;
  by: string | null;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section aria-labelledby="life-job" className="border border-neon-pink/60 bg-neon-pink/5">
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-start justify-between gap-3 p-4 text-left"
            aria-label={`${title}: the job you are on`}
          >
            <span className="min-w-0 flex-1">
              <JobLabel>The job</JobLabel>
              <span className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span id="life-job" className="text-base font-bold">
                  {title}
                </span>
                {pays > 0 && (
                  <span className="num font-mono text-sm font-bold text-neon-pink">{pays}eb</span>
                )}
                {by && <span className="text-xs text-amber-400">{by}</span>}
              </span>
            </span>
            <ChevronDown
              aria-hidden
              className={`mt-0.5 h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-3 px-4 pb-4 text-sm">{children}</CollapsibleContent>
      </Collapsible>
    </section>
  );
}
