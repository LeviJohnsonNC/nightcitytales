import { Feed, Relay, Fracture } from "./Signal";
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  Box,
  Cable,
  Check,
  Eye,
  FileLock2,
  HeartPulse,
  History,
  LockKeyhole,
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

function Vitals({ run }: { run: Run }) {
  const limit = cutoff(run);
  const actions = actionsFor(run.setup.rank);
  return (
    <div
      className="nr-vitals nr-mono"
      data-danger={!limit ? "off" : run.turn === limit ? "red" : run.turn > 1 ? "amber" : "normal"}
    >
      <div>
        <HeartPulse />
        <b>{run.hp} HP</b>
        {run.armor && <Shield aria-label="Armor active" />}
        {run.worm && <Worm aria-label="Worm active" />}
      </div>
      <div>
        <b>
          Turn {run.turn}
          {limit ? " / " + limit : ""}
        </b>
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
  const available = options(run);
  const moves = available.filter((a) => a !== "pull");
  if (run.floor === "aisle" && run.sword) moves.unshift("sword");
  return (
    <div className="nr-commands">
      {moves.map((a) => {
        const [Icon, label] = command[a];
        const chance = odds(run, a);
        const exit = a === "out";
        const spent = a === "sword" && run.sword;
        const primary = remaining(run) === 1 ? exit : a === available[0];
        return (
          <button
            key={a}
            disabled={spent}
            onClick={() => act(a)}
            className={"nr-move" + (primary ? " nr-primary" : "") + (exit ? " nr-exit" : "")}
          >
            <span className="nr-move-art">
              <Icon />
              {!spent && chance !== null && <b>{chance}%</b>}
            </span>
            <span className="nr-move-copy">
              <b>{a === "open" && run.live?.kind === "stadium" ? "Open gate" : label}</b>
              <small>
                {costOf(a) === 0 && "Free · "}
                {spent ? "Recharges next turn" : hint(run, a)}
              </small>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Network({ run, act, log, paused }: { log: () => void; paused: boolean } & Play) {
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
        {(run.floor === "vault" || run.floor === "archive") && (
          <svg
            aria-hidden="true"
            className={
              "nr-scan-ring " + (run.floor === "archive" ? "nr-copy" : run.worm ? "nr-worm" : "")
            }
            viewBox="0 0 320 320"
            fill="none"
            stroke="currentColor"
          >
            <circle cx="160" cy="160" r="146" strokeDasharray="88 14 2 5 2 5 18 96" />
            <circle cx="160" cy="160" r="139" strokeDasharray="2 7" strokeWidth="5" />
            <circle cx="160" cy="160" r="131" strokeDasharray="26 180" strokeWidth="3" />
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} transform={"rotate(" + i * 30 + " 160 160)"} d="M154 5h12m-6 0v13" />
            ))}
          </svg>
        )}
        {run.floor === "aisle" && (
          <Hunter
            paused={paused}
            hit={last.hit ? run.history.length : 0}
            ready={run.left === 1}
            strike={last.damage ? run.history.length : 0}
          />
        )}
        {run.floor === "node" && <Relay run={run} paused={paused} />}
        <div className="nr-frame" />
        {last.hit > 0 && (
          <b key={run.history.length} className="nr-damage-pop">
            −{last.hit} REZ
          </b>
        )}
        {!!last.hit && !run.rez && <Fracture />}
        <RouteMap run={run} />
        <Feed run={run} />
        {run.floor === "aisle" && (
          <div className="nr-rez">
            <span>
              <Skull /> Black ICE <b>{run.rez} REZ</b>
            </span>
            <div
              role="progressbar"
              aria-label="Hunter REZ"
              aria-valuenow={run.rez}
              aria-valuemax={rules.hunter.rez}
              className="nr-segments"
            >
              {Array.from({ length: rules.hunter.rez }, (_, i) => (
                <i key={i} data-lit={i < run.rez} />
              ))}
            </div>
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
