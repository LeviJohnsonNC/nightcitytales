import { Cable, DoorOpen, RadioTower } from "lucide-react";
import { actionsFor, jobAt, rules } from "@/engine/netrun/afterHours";
import { crossingResult, type Reader } from "./netReader";
import "./netAccess.css";

export function NetAccess({
  reader,
  busy,
  approach,
  cross,
}: {
  reader: Reader;
  busy: boolean;
  approach: () => void;
  cross: () => void;
}) {
  const { run, missing, crossed, side } = reader;
  const stadium = run.live?.kind === "stadium";
  const { door, lead, alarm, mood } = jobAt(run);
  const status = run.exit ? "Link closed" : missing.length ? "Kit required" : "In range";
  return (
    <aside className="life-net" aria-label="NET access">
      <div className="life-net-label">
        <RadioTower size={16} aria-hidden="true" />
        Interface <span>{status}</span>
      </div>
      <h3>{run.live?.file.room}</h3>
      {run.exit ? (
        <>
          <p>
            {stadium ? "Service gate" : "Door"} {door ? "open" : "locked"}.{" "}
            <span className={alarm ? "life-net-alert" : undefined}>{mood}</span>
          </p>
          {lead && <p>{lead}</p>}
          {stadium &&
            (crossed ? (
              <p>{crossingResult(run)}</p>
            ) : (
              door && (
                <>
                  <p>
                    {lead
                      ? "You know when to move."
                      : alarm
                        ? "Cross now and the crew will radio ahead."
                        : "The guards can see you from the booth."}
                  </p>
                  <button type="button" disabled={busy} onClick={cross}>
                    <DoorOpen size={18} aria-hidden="true" />
                    {lead ? "Slip through the gate" : "Cross the gate in sight"}
                  </button>
                </>
              )
            ))}
          <small>{stadium ? "Gate controls reset tomorrow." : run.history.at(-1)?.message}</small>
        </>
      ) : (
        <>
          <p>
            {stadium
              ? "A Steel Vaqueros reader at the south turnstiles. Open the gate or push deeper for the patrol schedule."
              : `A reader facing ${side}. Unlock the door or go deeper for guard intel.`}
          </p>
          {missing.length ? (
            <p>Bring {missing.join(", ")} to connect.</p>
          ) : (
            <>
              <small>
                {stadium ? "One link today" : "One link this job"} · {rules.cutoff} turns · Real HP
                at risk
              </small>
              <button type="button" disabled={busy} onClick={approach}>
                <Cable size={18} aria-hidden="true" />
                Approach reader
                <span>{actionsFor(run.setup.rank)} actions / turn</span>
              </button>
            </>
          )}
        </>
      )}
    </aside>
  );
}
