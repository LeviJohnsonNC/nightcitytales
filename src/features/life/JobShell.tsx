/** Keep the present decision in the scene. All other earned details stay
 * in a native modal, in the same document, with the scene still in place. */
import { useRef, type MouseEvent, type ReactNode } from "react";
import { FolderOpen, Navigation, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { JobOnScreen } from "./LifeJobCard";
import type { StoryOnScreen } from "./StoryCard";
import type { GoPlace } from "./GoThere";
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
    <section aria-labelledby="life-job" className="job-strip job-over">
      <div>
        <h3 id="life-job" className="text-base font-bold">
          {title}
        </h3>
        <p className="text-sm">{says}</p>
      </div>
      <Button size="sm" className="min-h-11" disabled={busy} onClick={onClose}>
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

type FileProps = {
  title: string;
  objective: string;
  broker: string;
  pays: number;
  by: string | null;
  deadline: string | null;
  children: ReactNode;
  busy: boolean;
  /** Hide shortcuts while another decision is outstanding. */
  holding?: boolean;
  destinations: GoPlace[];
  meetingAt?: string;
  onTravel: (key: string) => void;
  action?: ReactNode;
  onLeave?: (() => void) | undefined;
  onFile?: (open: boolean) => void;
};

export function JobShell({
  title,
  objective,
  broker,
  pays,
  by,
  deadline,
  busy,
  holding,
  destinations,
  meetingAt,
  onTravel,
  action,
  children,
  onLeave,
  onFile,
}: FileProps) {
  const file = useRef<HTMLDialogElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const showing = pays ? "Job file" : "Promise";
  const go = meetingAt
    ? destinations.find((p) => p.placeKey === meetingAt)
    : destinations.length === 1
      ? destinations[0]
      : null;
  const openFile = (event: MouseEvent<HTMLButtonElement>) => {
    if (!file.current) return;
    // Native dialogs restore the last focused element. Keep the right opener
    // even on browsers that don't focus a button when it is tapped.
    event.currentTarget.focus({ preventScroll: true });
    file.current.showModal();
    onFile?.(true);
    file.current.scrollTop = 0;
    if (pages.current) pages.current.scrollTop = 0;
  };
  return (
    <section className="job-strip" aria-labelledby="life-job">
      <div className="job-heading">
        <div>
          <h3 id="life-job">{objective}</h3>
          <p className="job-terms">
            {pays ? <span>{pays}eb</span> : !objective.includes(broker) && <span>{broker}</span>}
            {deadline && <span>{deadline}</span>}
          </p>
        </div>
        <button type="button" className="job-file-button" aria-haspopup="dialog" onClick={openFile}>
          <FolderOpen size={17} aria-hidden /> {showing}
        </button>
      </div>
      {!holding &&
        (action ??
          (go ? (
            <button
              type="button"
              className="job-go"
              disabled={busy}
              onClick={() => onTravel(go.placeKey)}
            >
              <Navigation aria-hidden size={17} />
              <span>Go to {go.name}</span>
              <span>{go.minutes} min</span>
            </button>
          ) : destinations.length > 1 ? (
            <button type="button" className="job-go" aria-haspopup="dialog" onClick={openFile}>
              <Navigation aria-hidden size={17} /> <span>Choose a destination</span>
              <span>{destinations.length} places</span>
            </button>
          ) : null))}
      <dialog
        ref={file}
        onClose={() => onFile?.(false)}
        className="job-file"
        aria-labelledby="job-file-title"
      >
        <header>
          <div>
            <JobLabel>{showing}</JobLabel>
            <h2 id="job-file-title">{title}</h2>
          </div>
          <button type="button" aria-label="Close file" onClick={() => file.current?.close()}>
            <X size={21} aria-hidden />
          </button>
        </header>
        <div ref={pages} className="job-pages">
          <div>
            <p className="job-terms">
              <strong>{broker}</strong>
              {pays > 0 && <span>{pays}eb</span>}
            </p>
            {by && <p>{by}</p>}
          </div>
          {destinations.length > 0 && (
            <ul className="job-routes" aria-label="Destinations">
              {destinations.map((place) => (
                <li key={place.placeKey}>
                  <button
                    type="button"
                    disabled={busy || holding}
                    aria-label={`Go to ${place.name}, ${place.minutes} minutes`}
                    onClick={() => {
                      file.current?.close();
                      onTravel(place.placeKey);
                    }}
                  >
                    <span>
                      <strong>{place.name}</strong>
                      {place.detail && <span>{place.detail}</span>}
                    </span>
                    <span>Go · {place.minutes} min</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {children}
          {onLeave && !holding && (
            <details className="job-leave">
              <summary>{pays ? "Walk away from the job" : "Break your promise"}</summary>
              <p>
                {pays
                  ? `You’ll give up the fee. ${broker} will know you walked away.`
                  : `${broker} will have to go on without you.`}{" "}
                You can’t undo this.
              </p>
              <button
                type="button"
                className="job-go"
                disabled={busy}
                onClick={() => {
                  file.current?.close();
                  onLeave();
                }}
              >
                Confirm and walk away
              </button>
            </details>
          )}
        </div>
      </dialog>
    </section>
  );
}

/** After a real break, recall one change and one concern from the file.
 * Keep the decision itself free of extra reading when it is time to roll. */
export function JobReminder({
  change,
  job,
  story,
}: {
  change: string | undefined;
  job: JobOnScreen | null;
  story: StoryOnScreen | null;
}) {
  const obstacle = job?.inTheWay[0];
  const risk =
    story?.warning ??
    story?.pointers[0] ??
    (job?.onAlert
      ? job.mood
      : obstacle
        ? (job?.lastSeen ? "Last seen at the site · " : "") + obstacle.what
        : null);
  const note = change ?? story?.knows[0] ?? story?.here[0];
  const lines = [note, risk && !note?.includes(risk) ? risk : null].filter(Boolean);
  if (!lines.length) return null;
  return (
    <details className="job-reminder" open={lines.join(" ").length <= 200}>
      <summary>Where you left off</summary>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </details>
  );
}
