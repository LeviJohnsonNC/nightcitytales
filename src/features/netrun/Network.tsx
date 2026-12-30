import {
  Activity,
  AlertTriangle,
  ArrowDown,
  Box,
  Cable,
  Check,
  DoorClosed,
  DoorOpen,
  Eye,
  FileLock2,
  HeartPulse,
  History,
  LockKeyhole,
  Radio,
  Shield,
  Skull,
  Timer,
  Worm,
} from "lucide-react";
import {
  actionsFor,
  brainRange,
  costOf,
  cutoff,
  encountered,
  floors,
  jobAt,
  odds,
  options,
  remaining,
  rules,
  type Action,
  type Run,
  type Floor,
} from "@/engine/netrun/afterHours";
import { Hunter } from "./Hunter";
import { command, floorName, guidance, hint, objective } from "./commands";

type Play = { run: Run; act: (a: Action) => void };
const icons = [LockKeyhole, Box, Skull, FileLock2];

function RouteMap({ run }: { run: Run }) {
  const current = floors.indexOf(run.floor as Floor);
  return (
    <ol className="nr-route" aria-label="NET floors">
      {floors.map((floor, i) => {
        const hidden = !run.mapped && i > current && i > 1;
        const Icon = i < current ? Check : hidden ? Eye : icons[i]!;
        return (
          <li
            key={floor}
            aria-label={hidden ? "Unknown" : floorName[floor]}
            aria-current={i === current ? "step" : undefined}
            className={i < current ? "nr-past" : ""}
          >
            <span>
              <Icon />
            </span>
            <b>0{i + 1}</b>
            <em>{hidden ? "Unknown" : floorName[floor]}</em>
          </li>
        );
      })}
    </ol>
  );
}

function Feed({ run }: { run: Run }) {
  const job = jobAt(run);
  return (
    <div className="nr-feed">
      <div className="nr-camera" key={String(job.door)}>
        <img
          src={
            job.door
              ? "/images/life-jobs-v1/h4-service-512.webp"
              : "/images/life-jobs-v1/h4-reception-512.webp"
          }
          alt=""
        />
        <span className="nr-mono">
          <Radio />
          {job.door ? "Stockroom" : "Shop feed"}
        </span>
      </div>
      <p className={job.door ? "nr-good" : ""}>
        {job.door ? <DoorOpen /> : <DoorClosed />}Door {job.door ? "open" : "locked"}
      </p>
      <p className={job.alarm ? "nr-danger" : ""}>
        <Eye />
        Guards {job.alarm ? "uneasy" : "quiet"}
      </p>
    </div>
  );
}

function Vitals({ run }: { run: Run }) {
  const limit = cutoff(run);
  const actions = actionsFor(run.setup.rank);
  return (
    <div className="nr-vitals nr-mono">
      <div>
        <HeartPulse />
        <b>{run.hp} HP</b>
        {run.armor && <Shield aria-label="Armor active" />}
        {run.worm && <Worm aria-label="Worm active" />}
      </div>
      <div>
        Turn {run.turn}
        {limit ? " / " + limit : ""}
        <span className="nr-pips" role="img" aria-label={run.left + " actions left this turn"}>
          {Array.from({ length: actions }, (_, i) => (
            <i key={i} className={i < run.left ? "nr-lit" : ""} />
          ))}
        </span>
      </div>
      <div className={remaining(run) === 1 ? "nr-danger" : ""}>
        <Timer />
        {limit ? remaining(run) + " to cut" : "No cut"}
      </div>
    </div>
  );
}

function Threat({ run }: { run: Run }) {
  const left = remaining(run);
  if (left === 1)
    return (
      <strong className="nr-danger">
        <AlertTriangle />
        Last action! Jack out or{" "}
        {options(run).includes("divert") ? "divert power to avoid cutoff." : "trip the alarm."}
        {encountered(run) ? " Live ICE bites on cutoff." : ""}
      </strong>
    );
  if (run.floor === "aisle")
    return (
      <strong className={run.left === 1 ? "nr-danger" : ""}>
        <Activity />
        Bite {run.left === 1 ? "this action" : "at turn end"} · {odds(run, "bite")}% ·{" "}
        {brainRange(run)} HP
      </strong>
    );
  if (run.floor === "archive" && encountered(run))
    return (
      <strong>
        <AlertTriangle />
        Live ICE · {brainRange(run)} HP on unsafe exit
      </strong>
    );
  return null;
}

function Commands({ run, act }: Play) {
  return (
    <div className="nr-commands">
      {options(run)
        .filter((a) => a !== "pull")
        .map((a, i) => {
          const [Icon, label] = command[a];
          const chance = odds(run, a);
          const exit = a === "out";
          const primary = remaining(run) === 1 ? exit : i === 0;
          return (
            <button
              key={a}
              onClick={() => act(a)}
              className={"nr-move" + (primary ? " nr-primary" : "") + (exit ? " nr-exit" : "")}
            >
              <span className="nr-move-art">
                <Icon />
                {chance !== null && <b>{chance}%</b>}
              </span>
              <span className="nr-move-copy">
                <b>{label}</b>
                <small>
                  {costOf(a) === 0 && "Free · "}
                  {hint(run, a)}
                </small>
              </span>
            </button>
          );
        })}
    </div>
  );
}

export function Network({ run, act, log }: { log: () => void } & Play) {
  const last = run.history[run.history.length - 1]!;
  return (
    <>
      <Vitals run={run} />
      <div className="nr-space" tabIndex={-1}>
        <img
          className="nr-layer"
          key={run.floor}
          src={"/images/netrun/" + run.floor + ".webp"}
          alt=""
        />
        {run.floor === "aisle" && (
          <Hunter ready={run.left === 1} strike={last.damage ? run.history.length : 0} />
        )}
        <div className="nr-frame" />
        <RouteMap run={run} />
        <Feed run={run} />
        {run.floor === "aisle" && (
          <div className="nr-rez">
            <span>
              <Skull /> Black ICE <b>{run.rez} REZ</b>
            </span>
            <progress aria-label="Hunter REZ" value={run.rez} max={rules.hunter.rez} />
          </div>
        )}
        <div className="nr-caption">
          <div>
            <h1>{objective(run)}</h1>
            <p>{guidance(run)}</p>
          </div>
          <Threat run={run} />
        </div>
      </div>
      <div className="nr-console">
        <div className="nr-event">
          <button
            className={last.damage || last.missed ? "nr-danger" : "nr-good"}
            onClick={log}
            aria-label={"Open roll log. " + last.message}
          >
            <History />
            {last.message}
          </button>
          <button className="nr-pull" onClick={() => act("pull")}>
            <Cable />
            Pull cable
          </button>
        </div>
        <Commands run={run} act={act} />
        <div className="nr-legend nr-mono">
          <span>Interface {run.setup.rank}</span>
          <span>1 action per command unless free</span>
          <span>
            <ArrowDown /> {run.left} left this turn
          </span>
        </div>
      </div>
    </>
  );
}
