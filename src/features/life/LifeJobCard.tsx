/** The job they are on, in Life's main column: what to bring back and to whom, by when,
 * and what they have found out so far. When it is over it is the way to the wrap-up.
 * Every line is the engine's; what the Game Master has yet to show them is not here. */
import type { Ready } from "@/engine/homeRoom";
import { jobCard } from "./lifeJob";
import { JobLabel, JobOver, JobReady, JobShell } from "./JobShell";

export type JobOnScreen = NonNullable<ReturnType<typeof jobCard>>;

const OVER: Record<
  NonNullable<JobOnScreen["over"]>,
  { says: (j: JobOnScreen) => string; button: string }
> = {
  delivered: { says: (j) => `Delivery confirmed · ${j.pays}eb due`, button: "Get paid" },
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

export function LifeJobCard({
  job,
  ready,
  busy,
  holding = false,
  onTravel,
  onClose,
  onDecide,
}: {
  /** What they got ready at home and have not used. */
  ready?: Ready | null;
  holding?: boolean;
  job: JobOnScreen;
  busy: boolean;
  onTravel: (placeKey: string) => void;
  onClose: () => void;
  onDecide?: (choice: "leave" | "deliver") => void;
}) {
  if (job.over) {
    const { says, button } = OVER[job.over];
    return (
      <JobOver title={job.title} says={says(job)} button={button} busy={busy} onClose={onClose} />
    );
  }
  return (
    <JobShell
      {...job}
      busy={busy}
      holding={holding}
      onLeave={onDecide && (() => onDecide("leave"))}
      onTravel={onTravel}
      action={
        job.meeting?.here && onDecide ? (
          <button
            type="button"
            className="job-go"
            disabled={busy}
            onClick={() => onDecide("deliver")}
          >
            Hand {job.the} to {job.broker}
          </button>
        ) : undefined
      }
      destinations={job.go ? [job.go] : []}
    >
      <p>{job.goal}</p>
      {ready && <JobReady ready={ready} />}
      {job.told.map((line) => (
        <p key={line} className="text-accent">
          {line}
        </p>
      ))}
      {job.inTheWay.length > 0 && (
        <div>
          <JobLabel>{job.lastSeen ? "Last seen at the site" : "In your way"}</JobLabel>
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
    </JobShell>
  );
}
