import { useMemo } from "react";
import { dispatcherTurn } from "../dispatchRoute";
import { DoorOpen, FileCheck2, FileText, LogOut, Route, Shield, Waypoints, X } from "lucide-react";
import {
  evidencePosition,
  tileOf,
  type EvidenceCommand,
  type ManifestRouteKind,
  type manifestRoutes,
} from "@/engine";
import {
  dispatchOpening,
  alibiThrough,
  dispatchAudience,
  dispatchExitLabel,
  type DispatchMove,
} from "@/engine/dispatch";
import { fileStatus, trickNames } from "./dispatchCopy";
import { evidenceRouteLabels, type evidenceActions } from "../evidenceCombat";
import type { BoardArena, Project } from "./boardTypes";
import type { dispatchPins } from "./dispatchPins";
import { points, squareCorners } from "./boardGeometry";
import { routeReason } from "./routeReason";
import "./evidence.css";

type Props = {
  action: NonNullable<ReturnType<typeof evidenceActions>>;
  canMove: boolean;
  routes: ReturnType<typeof manifestRoutes> | null;
  onRoute: (route: ManifestRouteKind) => void;
};

export function EvidenceControls({
  action,
  spotted,
  returning,
  busy,
  canMove,
  routes,
  selected,
  onRoute,
  onCommand,
  onDoor,
  onDispatch,
  nextDispatch,
  pitch,
  error,
  dismiss,
}: Props & {
  spotted: string[];
  returning?: boolean;
  busy: boolean;
  selected: ManifestRouteKind | undefined;
  onCommand: ((command: EvidenceCommand) => void) | undefined;
  onDoor: (() => void) | undefined;
  onDispatch?: (() => void) | undefined;
  nextDispatch?: DispatchMove | undefined;
  pitch?: { names: string[]; cost: number; preview: () => void } | null;
  error: string | undefined;
  dismiss: (() => void) | undefined;
}) {
  const { at, taken, layout, data, refusal, office, handoff, dispatcher } = action;
  const courier = dispatcher?.name ?? "Dispatcher";
  const waiting = handoff && !data.dispatch?.escaped;
  const routeNow = useMemo(
    () => (waiting && dispatcher ? dispatcherTurn(action.live, dispatcher.id) : null),
    [action.live, dispatcher, waiting],
  );
  if (returning)
    return (
      <section className="dispatch-objective is-secured" aria-label="Evidence objective">
        <div className="dispatch-status">
          <FileCheck2 aria-hidden size={22} />
          <span>
            <strong>File recovered</strong>
            <small>Inside the office</small>
          </span>
        </div>
      </section>
    );
  const opening = office && dispatchOpening(office.state, office.round);
  const distracted = opening && office?.guards.filter((g) => opening.guards.includes(g.id)).length;
  const original = office && fileStatus(office, courier);
  const alibi = office?.guards
    .map((g) => alibiThrough(office.state, office.round, g.id))
    .find(Boolean);
  const intel =
    office?.state.read?.success && !taken
      ? dispatchAudience(office, "handoff")
          .map((a) => a.name)
          .join(", ")
      : null;
  const plan = data.dispatch?.handoff;
  const label = handoff
    ? waiting
      ? courier + " has the file"
      : "File outside"
    : taken
      ? "File secured"
      : "Signed file";
  const { exit, atDesk, atDoor } = evidencePosition(layout, at);
  const Icon = taken ? FileCheck2 : FileText;
  const closed = !!data.officeSecurityDoorClosed;
  const chime =
    data.dispatch?.chime?.success &&
    !Object.values(action.live.data).some((row) => row.dispatchResponded?.includes("chime"));
  const preview = (key: ManifestRouteKind) => {
    const route = routes?.[key];
    const reason = routeReason(routes, key, busy, canMove);
    const RouteIcon = key === "screened" ? Shield : key === "door" ? DoorOpen : Route;
    return (
      <button
        type="button"
        key={key}
        disabled={!!reason}
        aria-pressed={selected === key}
        onClick={() => onRoute(key)}
      >
        <RouteIcon size={16} aria-hidden />
        <span>
          {evidenceRouteLabels[key]}
          <small>
            {reason || !route ? (
              reason
            ) : (
              <>
                {route.cost} sq · {route.stopExposed ? <em>Exposed</em> : "Screened"}
                {!route.arrivesThisMove && " at stop"}
              </>
            )}
          </small>
        </span>
      </button>
    );
  };
  return (
    <section
      className={`dispatch-objective ${taken ? "is-secured" : ""}`}
      aria-label="Evidence objective"
    >
      <div className="dispatch-status" aria-live="polite">
        <Icon aria-hidden size={22} />
        <span>
          <strong>
            {label}
            {chime && " · Chime armed"}
          </strong>
          <small>
            {handoff ? (
              waiting && plan?.exit ? (
                routeNow?.playerInWay ? (
                  <em>Step aside to let them out</em>
                ) : routeNow && !routeNow.escaped && routeNow.path.length === 1 ? (
                  <em>Both routes blocked</em>
                ) : (
                  "Trying " + (routeNow?.destination ?? dispatchExitLabel(plan.exit))
                )
              ) : (
                original
              )
            ) : data.dispatch?.sign?.success ? (
              "Signed out · crew knows you carry it"
            ) : taken ? (
              spotted.length ? (
                `Spotted by ${spotted.join(", ")}`
              ) : (
                "Leave or finish the fight"
              )
            ) : alibi && !plan ? (
              "Alibi through R" + alibi
            ) : opening && distracted && !plan ? (
              `${distracted} ${distracted === 1 ? "guard" : "guards"} busy through R${opening.through}`
            ) : intel !== null ? (
              "Watching · " + (intel || "No guard")
            ) : (
              original || (atDesk ? "At the desk" : "Reach the transfer desk")
            )}
          </small>
        </span>
      </div>
      {onDispatch && (
        <button type="button" className="dispatch-switch" disabled={busy} onClick={onDispatch}>
          <Waypoints size={17} aria-hidden />
          <span>
            {nextDispatch ? "Next step" : "The Switch"}
            <small>{nextDispatch ? trickNames[nextDispatch] : "Plan a tactic"}</small>
          </span>
        </button>
      )}
      {pitch && (
        <button className="dispatch-pitch" type="button" onClick={pitch.preview} disabled={busy}>
          <Route size={16} />
          <span>
            Find a spot
            <small>
              {pitch.names.join(" + ")} · {pitch.cost} sq
            </small>
          </span>
        </button>
      )}
      {taken ? (
        exit && !waiting ? (
          <button
            className="dispatch-commit"
            type="button"
            disabled={!!refusal("escape") || !onCommand}
            onClick={() => onCommand?.("escape")}
          >
            <LogOut size={17} />
            <span>
              {handoff ? "Meet outside" : "Leave with the file"}
              <small>{exit} · Free</small>
            </span>
          </button>
        ) : (
          <>
            {preview("exit")}
            {preview("service")}
          </>
        )
      ) : atDesk ? (
        <button
          className="dispatch-commit"
          type="button"
          disabled={!!refusal("secure") || !onCommand}
          onClick={() => onCommand?.("secure")}
        >
          <FileText size={16} />
          <span>
            Secure the evidence<small>{refusal("secure") || "1 Action"}</small>
          </span>
        </button>
      ) : (
        <>
          {preview("pickup")}
          {routes?.screened && preview("screened")}
        </>
      )}
      {!atDoor && preview("door")}
      <button type="button" disabled={busy || !onDoor} onClick={onDoor}>
        <DoorOpen size={16} />
        <span>
          Security door<small>{closed ? "Closed" : "Open"} · Inspect</small>
        </span>
      </button>
      {error && (
        <button type="button" onClick={dismiss}>
          <span role="alert">{error}</span>
          <X size={16} />
        </button>
      )}
    </section>
  );
}

/** Pins only preview a walk. Pickup, leaving and opening a door all need an explicit command. */
export function EvidenceMap({
  action,
  arena,
  markers,
  project,
  scale,
  canMove,
  routes,
  onRoute,
}: Props & {
  arena: BoardArena;
  markers: ReturnType<typeof dispatchPins>["markers"];
  project: Project;
  scale: number;
}) {
  const { taken } = action;
  return (
    <g className="dispatch-map">
      {markers.map(({ key, at, squares, offset }) => {
        const p = project(at);
        const enabled = canMove && !!routes?.[key]?.next;
        const Icon = taken ? LogOut : FileText;
        const label = taken ? evidenceRouteLabels[key] : "Signed file";
        return (
          <g key={key} style={{ color: taken ? "#65eee0" : "#ffcf72" }}>
            {squares.map((point) => (
              <polygon
                key={point.x + "-" + point.y}
                pointerEvents="none"
                points={points(squareCorners(tileOf(arena, point)).map(project))}
              />
            ))}
            {offset && (
              <g transform={`translate(${p.x},${p.y}) scale(${scale})`}>
                <line
                  x2={offset.x}
                  y2={offset.y}
                  stroke="currentColor"
                  strokeDasharray="3 2"
                  pointerEvents="none"
                />
                <circle r="3" fill="currentColor" pointerEvents="none" />
                <g
                  transform={`translate(${offset.x},${offset.y})`}
                  className="dispatch-pin"
                  role="button"
                  aria-label={`Preview route to ${label}`}
                  aria-disabled={!enabled}
                  tabIndex={enabled ? 0 : -1}
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerMove={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (enabled) onRoute(key);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      e.stopPropagation();
                      if (enabled) onRoute(key);
                    }
                  }}
                >
                  <path className="dispatch-tag" d="M-63 -14H56L63 -7V14H-56L-63 7Z" />
                  <Icon x={-55} y={-8} width={16} height={16} aria-hidden />
                  <text x={9} y={4} textAnchor="middle">
                    {label}
                  </text>
                </g>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}
