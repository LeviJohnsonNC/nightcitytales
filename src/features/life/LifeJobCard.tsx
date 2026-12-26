/** The job they are on, in Life's main column: what to bring back and to whom, by when,
 * and what they have found out so far. When it is over it is the way to the wrap-up.
 * Every line is the engine's; what the Game Master has yet to show them is not here. */
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { Ready } from "@/engine/homeRoom";
import { readyDoes } from "@/features/home/homeWords";
import { jobCard } from "./lifeJob";
import { GoThere } from "./GoThere";

export type JobOnScreen = NonNullable<ReturnType<typeof jobCard>>;

const OVER: Record<
  NonNullable<JobOnScreen["over"]>,
  { says: (j: JobOnScreen) => string; button: string }
> = {
  delivered: { says: (j) => `${j.broker} has ${j.the}. That is the job done.`, button: "Get paid" },
  sold: {
    says: (j) => `You sold ${j.the}. ${j.broker} will hear about it.`,
    button: "Close the job",
  },
  gone: { says: (j) => `${j.broker} is not getting ${j.the}.`, button: "Close the job" },
  quit: { says: () => "You dropped it.", button: "Close the job" },
  late: {
    says: () => "Time ran out. The client has made other arrangements.",
    button: "Close the job",
  },
};

const label = "font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground";

export function LifeJobCard({
  job,
  ready,
  busy,
  onTravel,
  onClose,
}: {
  /** What they got ready at home and have not used. */
  ready?: Ready | null;
  job: JobOnScreen;
  busy: boolean;
  onTravel: (placeKey: string) => void;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(true);
  if (job.over) {
    const { says, button } = OVER[job.over];
    return (
      <section
        aria-labelledby="life-job"
        className="flex flex-wrap items-center justify-between gap-3 border border-neon-pink bg-neon-pink/5 p-4"
      >
        <div>
          <h3 id="life-job" className="text-base font-bold">
            {job.title}
          </h3>
          <p className="text-sm">{says(job)}</p>
        </div>
        <Button size="sm" disabled={busy} onClick={onClose}>
          {button}
        </Button>
      </section>
    );
  }
  return (
    <section aria-labelledby="life-job" className="border border-neon-pink/60 bg-neon-pink/5">
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-start justify-between gap-3 p-4 text-left"
            aria-label={`${job.title}: the job you are on`}
          >
            <span className="min-w-0 flex-1">
              <span className={label}>The job</span>
              <span className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span id="life-job" className="text-base font-bold">
                  {job.title}
                </span>
                <span className="num font-mono text-sm font-bold text-neon-pink">{job.pays}eb</span>
                {job.by && <span className="text-xs text-amber-400">{job.by}</span>}
              </span>
            </span>
            <ChevronDown
              aria-hidden
              className={`mt-0.5 h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-3 px-4 pb-4 text-sm">
          <p>{job.goal}</p>
          {job.go && <GoThere places={[job.go]} busy={busy} onTravel={onTravel} />}
          {ready && (
            <p>
              <span className={label}>You got ready</span>
              <span className="mt-1 block">
                {ready.label}. {readyDoes(ready)}
              </span>
            </p>
          )}
          {job.told.map((line) => (
            <p key={line} className="text-accent">
              {line}
            </p>
          ))}
          {job.inTheWay.length > 0 && (
            <div>
              <p className={label}>In your way</p>
              <ul className="mt-1 space-y-2">
                {job.inTheWay.map(({ part, what, knack }) => (
                  <li key={part}>
                    {what}
                    {knack && <span className="block text-accent">{knack}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {job.mood && <p className="text-muted-foreground">{job.mood}</p>}
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
