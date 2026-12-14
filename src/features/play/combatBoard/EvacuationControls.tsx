import { useId, useState } from "react";
import {
  Eye,
  RadioTower,
  ChevronDown,
  AudioLines,
  LogOut,
  Radio,
  Route,
  Signpost,
  Split,
  X,
} from "lucide-react";
import {
  SIGNALS,
  onSquare,
  tileOf,
  type EvacuationCommand,
  type Point,
  type Signal,
  type ManifestRouteKind,
  type manifestRoutes,
} from "@/engine";
import type { evacuationActions } from "../evacuationCombat";
import type { crewRoute } from "../crewRoute";
import type { pickupForecast } from "../pickupForecast";
import type { BoardArena, Project, BoardSize, BoardActor } from "./boardTypes";
import { pinOffset, pinBox, type Box } from "../calloutPlacement";
import { points, squareCorners } from "./boardGeometry";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { crewColors as colors, pickupReply } from "../crewAppearance";
import type { MovementOverlay } from "./useMovementOverlay";
import { routeReason } from "./routeReason";
import "./evacuation.css";

type Readout = {
  action: NonNullable<ReturnType<typeof evacuationActions>>;
  selected: Signal;
  plans: ReturnType<typeof crewRoute>[];
};
type Commands = {
  pursuit?: ReturnType<typeof pickupForecast>;
  waiting: boolean;
  canMove: boolean;
  routes: ReturnType<typeof manifestRoutes> | null;
  onRoute: (kind: ManifestRouteKind) => void;
  choose: (choice: Signal | null) => void;
  onDecoy: (() => void) | undefined;
  onCommand: ((command: EvacuationCommand) => void) | undefined;
  error: string | undefined;
  dismiss: (() => void) | undefined;
};

export function EvacuationControls({
  pursuit,
  action,
  selected,
  plans,
  routes,
  waiting,
  canMove,
  onRoute,
  choose,
  onCommand,
  onDecoy,
  error,
  dismiss,
}: Readout & Commands) {
  const [confirm, setConfirm] = useState(false);
  const { crew, layout, exit, active, allSafe, order, data, enforcer } = action;
  const arrivals = crew
    .flatMap(({ id, name, safe }, i) => (safe ? [{ id, name, ...safe, color: colors[i] }] : []))
    .sort((a, b) => a.round - b.round);
  const total = arrivals.length + " / " + crew.length + " safe";
  const decoy = data.evacuationDecoy;
  const danger = order && order.phase !== "spent" && order.source === "lookout";
  const falseLead = order?.source === "decoy" && order.phase === "warned";
  const atRelay = onSquare(layout.controls, data.position);
  const spotted = plans.some((p) => p?.lookoutRisk);
  const threatened =
    danger && (order.target === selected || (selected === "split" && plans.some((p) => p?.race)));
  const other = selected === active ? "Crew on a different route" : "Previewing a detour";
  const counter = decoy ? "Change pickup" : "Redirect or bluff";
  const name = (signal: Signal) =>
    signal === "split" ? "Split routes" : layout.exits[signal === "primary" ? 0 : 1]!.label;
  const refusal = action.refusal(selected);
  const noRoute = !plans.some(Boolean);
  const crewId = useId();
  const [rosterOpen, setRosterOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const walk = (kind: ManifestRouteKind, label: string) => {
    const reason = routeReason(routes, kind, waiting, canMove);
    return (
      <button
        key={kind}
        type="button"
        aria-label={"Preview route to " + label}
        disabled={!!reason}
        aria-description={reason ?? undefined}
        title={reason ?? undefined}
        onClick={() => onRoute(kind)}
      >
        <Route size={13} />
        <span>
          {label}
          {reason && <span className="evac-reason">{reason}</span>}
        </span>
      </button>
    );
  };
  return (
    <>
      {!allSafe && (enforcer || decoy) && (
        <div className="evac-air" data-tone={danger ? "danger" : falseLead ? "bait" : "clear"}>
          <span role="status">
            <RadioTower size={14} aria-hidden="true" />
            {danger ? (
              order.phase === "contesting" ? (
                <>
                  <b>{order.label} held</b> · {threatened ? counter : other}
                </>
              ) : (
                <>
                  <b>Enforcer → {order.label}</b>
                  {pursuit && " · " + pursuit} · {threatened ? counter : other}
                </>
              )
            ) : falseLead ? (
              <>
                <b>Decoy → {order.label}</b> · Enforcer diverted
              </>
            ) : decoy ? (
              decoy.success ? (
                "Enforcer took the bait · Search over"
              ) : (
                "Bluff failed · They know the trick"
              )
            ) : order ? (
              "Intercept over · Check the routes"
            ) : spotted ? (
              "Lookout may spot the crew"
            ) : (
              "Crew radio · Private channel"
            )}
          </span>
          {enforcer && !decoy && (
            <button
              type="button"
              onClick={onDecoy}
              disabled={!onDecoy}
              aria-label="Plant a false lead"
            >
              <AudioLines size={15} />
              False lead{!atRelay && <span> · {layout.station}</span>}
            </button>
          )}
        </div>
      )}
      <section
        className={"evac" + (moving || allSafe ? " walking" : "")}
        aria-label="Last Call evacuation"
      >
        <div className="evac-count">
          <strong>
            <AudioLines size={18} /> Last Call
          </strong>
          <span aria-live="polite">
            {arrivals.length === 0 ? (
              total
            ) : (
              <Dialog>
                <DialogTrigger
                  type="button"
                  className="evac-replies"
                  aria-label={total + " · Read crew replies"}
                >
                  {total} <Radio size={14} />
                </DialogTrigger>
                <DialogContent className="combat-dialog">
                  <DialogTitle>Last Call · Crew replies</DialogTitle>
                  <DialogDescription>Private channel · {total}</DialogDescription>
                  <div className="combat-dialog-body space-y-4">
                    {arrivals.map(({ id, name, round, via, color }) => (
                      <div key={id} className="border-l-2 pl-3" style={{ borderColor: color }}>
                        <strong style={{ color }}>{name}</strong>{" "}
                        <small>
                          · Round {round} · {via}
                        </small>
                        <p>“{pickupReply(id)}”</p>
                      </div>
                    ))}
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </span>
          <small>
            {allSafe ? "Your turn to leave" : active ? "Live · " + name(active) : "Awaiting signal"}
          </small>
        </div>
        <button
          className="evac-roster"
          aria-controls={crewId}
          aria-expanded={rosterOpen}
          onClick={() => setRosterOpen(!rosterOpen)}
          type="button"
        >
          Crew <ChevronDown size={13} />
        </button>
        <div id={crewId} className="evac-crew" data-open={rosterOpen}>
          {crew.map(({ id, name, safe }, i) => {
            const plan = plans[i];
            return (
              <div key={id} style={{ color: colors[i] }}>
                <b>
                  {safe ? "✓ " : "● "}
                  {name}
                </b>
                {plan?.lookoutRisk && (
                  <Eye className="evac-eye" size={13} aria-label="Lookout can see this route" />
                )}
                <span>
                  {safe
                    ? "Safe · R" + safe.round + " · " + safe.via
                    : !plan
                      ? order?.phase === "contesting" && order.target === selected
                        ? order.label + " held · redirect"
                        : "Route blocked"
                      : plan.label +
                        " · " +
                        (plan.race === "enforcer first"
                          ? "enforcer acts first"
                          : (plan.race ??
                            (plan.arrives
                              ? "can get out"
                              : plan.exposed
                                ? "open stop"
                                : "screened stop")))}
                </span>
              </div>
            );
          })}
        </div>
        {!allSafe && (
          <button
            className="evac-toggle"
            aria-pressed={moving}
            type="button"
            onClick={() => setMoving(!moving)}
          >
            {moving ? <Radio size={15} /> : <Route size={15} />}
            {moving ? "Crew radio" : "Your Move"}
          </button>
        )}
        {!allSafe && (
          <div className="evac-direction">
            <div role="group" aria-label="Preview crew routes">
              {SIGNALS.map((signal) => (
                <button
                  type="button"
                  key={signal}
                  aria-pressed={selected === signal}
                  onClick={() => {
                    choose(signal);
                    setConfirm(false);
                  }}
                >
                  {signal === "split" ? <Split size={13} /> : <Signpost size={13} />}
                  {name(signal)}
                </button>
              ))}
            </div>
            <small>
              {order?.phase === "contesting" && selected === order.target
                ? "Pickup held · switch routes"
                : noRoute
                  ? "Route blocked · clear the way or change pickup"
                  : selected === active
                    ? "Live routes · choose another signal to redirect"
                    : selected === "split"
                      ? "Preview · nearest open pickup for each person"
                      : "Preview · everyone heads to " + name(selected)}
            </small>
          </div>
        )}
        {!allSafe && (
          <button
            className="evac-send"
            type="button"
            disabled={!!refusal || !onCommand}
            onClick={() => {
              choose(null);
              onCommand?.(selected);
            }}
          >
            <Radio size={18} />
            <span>
              {selected === active ? "On air" : active ? "Redirect crew" : "Send signal"}
              {selected !== active && <small>{refusal ?? "1 Action"}</small>}
            </span>
          </button>
        )}
        <div className={"evac-walk" + (exit ? " at-exit" : "")}>
          {action.walkOut ? (
            <div className="evac-depart">
              <button
                className="ready"
                type="button"
                disabled={!onCommand}
                onClick={() => onCommand?.("walk-out")}
              >
                <LogOut size={14} /> Walk out via {action.walkOut.label}
              </button>
            </div>
          ) : exit ? (
            <div className="evac-depart">
              {confirm && !allSafe && (
                <button type="button" onClick={() => setConfirm(false)}>
                  Stay
                </button>
              )}
              <button
                className={allSafe ? "ready" : "risk"}
                type="button"
                disabled={!action.canLeave || !onCommand}
                onClick={() => {
                  if (allSafe || confirm) onCommand?.("depart");
                  else setConfirm(true);
                }}
              >
                <LogOut size={14} />
                {allSafe
                  ? "Leave via " + exit.label
                  : confirm
                    ? "Confirm · lose fee"
                    : "Leave crew behind"}
              </button>
            </div>
          ) : (
            <small>
              {waiting
                ? "Waiting for control"
                : !canMove
                  ? "Move available next turn"
                  : allSafe
                    ? routes?.exit?.next || routes?.service?.next
                      ? "Crew safe · choose an open pickup"
                      : "Crew safe · wait for a path or reposition"
                    : "Your Move · preview a route"}
            </small>
          )}
          {action.walkOut ? (
            <small>Area clear · finish the rescue</small>
          ) : (
            <div>
              {!allSafe && walk("pickup", layout.station)}
              {layout.exits.map((item, i) => walk(i === 0 ? "exit" : "service", item.label))}
            </div>
          )}
        </div>
        {error && (
          <button className="risk evac-alert" type="button" onClick={dismiss}>
            <span role="alert">{error}</span>
            <X size={16} />
          </button>
        )}
      </section>
    </>
  );
}

/** Crew forecasts have a solid first move and dashed continuation. They never reserve a square. */
export function EvacuationMap({
  blocked,
  onStop,
  movement,
  unitTop,
  action,
  arena,
  project,
  scale,
  boardSize,
  reserved,
  toScreen,
  actors,
  stop,
  plans,
  selected,
}: Readout & {
  onStop: ((p: Point) => void) | undefined;
  blocked: ReturnType<typeof manifestRoutes>["blocked"] | undefined;
  unitTop: number;
  movement: MovementOverlay;
  arena: BoardArena;
  project: Project;
  scale: number;
  boardSize: BoardSize;
  reserved: readonly Box[];
  toScreen: Project;
  actors: BoardActor[];
  stop: Point | null;
}) {
  const mask = useId().replaceAll(":", "");
  const { layout, allSafe, order } = action;
  const marked = order && order.phase !== "spent" && !allSafe ? order : null;
  const marks = [
    ...layout.exits.map((e, i) => ({
      ...e,
      warning: marked?.target === SIGNALS[i] ? marked : null,
      color:
        marked?.target === SIGNALS[i]
          ? marked?.source === "decoy"
            ? "#ffd187"
            : "#ff826f"
          : allSafe || selected === "split" || selected === SIGNALS[i]
            ? "#73ffe1"
            : "#c3d3df",
    })),
    ...(allSafe
      ? []
      : [{ squares: layout.controls, label: layout.station, color: "#ffd78a", warning: null }]),
  ];
  // Keep pins legible at phone scale, especially where two pickups share a wall.
  const avoid = actors
    .filter((a) => !a.actor.defeated)
    .map((a) => {
      const p = toScreen(project(a.data.position));
      const height = unitTop / scale;
      return pinBox({ x: p.x, y: p.y - height / 2 }, Math.max(32, 32 / scale), height + 20);
    });
  avoid.push(...reserved);
  if (stop) avoid.push(pinBox(toScreen(project(stop)), 18, 18));
  // Routes to both pickups can share the same last reachable square.
  // Give that square one control above the actor mask, even where a figure
  // projects in front of it. The dashed floor line remains decorative.
  const stops: { at: Point; path: Point[]; exits: string[] }[] = [];
  if (allSafe && !action.walkOut && !stop && !movement) {
    [blocked?.exit, blocked?.service].forEach((obstacle, i) => {
      if (!obstacle || obstacle.path.length < 2) return;
      const at = obstacle.path.at(-1)!;
      const exit = layout.exits[i]!.label;
      const shared = stops.find((s) => s.at.x === at.x && s.at.y === at.y);
      if (shared) shared.exits.push(exit);
      else {
        stops.push({ at, path: obstacle.path, exits: [exit] });
        avoid.push(pinBox(toScreen(project(at)), 28, 28));
      }
    });
  }
  const pins = marks.flatMap(({ squares, label: name, color, warning }) => {
    const arrived = action.crew.filter((person) => person.safe?.via === name).length;
    const label =
      (warning
        ? warning.source === "decoy"
          ? "◇ "
          : warning.phase === "contesting"
            ? "× "
            : "! "
        : "") +
      name +
      (arrived ? " · " + arrived + " safe" : "");
    const p = project(squares[Math.floor(squares.length / 2)]!);
    const anchor = toScreen(p);
    const width = label.length * 7 + 20;
    const offset = pinOffset(anchor, width, boardSize, avoid);
    if (!offset) return [];
    avoid.push(pinBox({ x: anchor.x + offset.x, y: anchor.y + offset.y }, width));
    return [{ p, width, label, color, offset }];
  });
  return (
    <>
      <g pointerEvents="none" aria-hidden="true">
        {/* Routes run along the floor. Let the figures in front of them show
          through, including the moving figure before it reaches its stop. */}
        <defs>
          <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="1100" height="680">
            <rect width="1100" height="680" fill="white" />
            {actors.map(({ actor, data }) => {
              if (actor.defeated) return null;
              const p = project(data.position);
              const moving = movement?.actorId === actor.id;
              return (
                <g
                  key={actor.id}
                  ref={moving ? movement.cutout : undefined}
                  transform={moving ? undefined : `translate(${p.x} ${p.y})`}
                >
                  <rect
                    x={-unitTop * 0.26}
                    y={-unitTop}
                    width={unitTop * 0.52}
                    height={unitTop}
                    rx={unitTop * 0.22}
                    fill="black"
                  />
                </g>
              );
            })}
          </mask>
        </defs>
        <g mask={`url(#${mask})`}>
          {marks.map(({ squares, label, color, warning }) => (
            <g key={label}>
              {squares.map((p) => (
                <polygon
                  key={p.x + "-" + p.y}
                  points={points(squareCorners(tileOf(arena, p)).map(project))}
                  fill={color}
                  className={warning ? "evac-beacon" : undefined}
                  fillOpacity={warning ? 0.4 : 0.18}
                  stroke={color}
                  strokeDasharray={warning && warning.phase !== "contesting" ? "6 3" : undefined}
                  strokeWidth={1.5 * scale}
                />
              ))}
            </g>
          ))}
          {stops.map(({ at, path }) => (
            <polyline
              key={at.x + "-" + at.y}
              points={points(path.map(project))}
              fill="none"
              stroke="#ffd187"
              strokeWidth={2 * scale}
              strokeDasharray={4 * scale + " " + 4 * scale}
            />
          ))}
          {action.walkOut && !stop && !movement && (
            <polyline
              data-route="walk-out"
              points={points(action.walkOut.path.map(project))}
              fill="none"
              stroke="#73ffe1"
              strokeWidth={2.5 * scale}
              strokeDasharray={5 * scale + " " + 4 * scale}
            />
          )}
          {plans.map((plan, i) => {
            if (!plan) return null;
            const stop = project(plan.stop);
            const full = points(plan.full.map(project));
            return (
              <g
                key={i}
                fill="none"
                stroke={colors[i]}
                strokeLinejoin="round"
                strokeLinecap="round"
              >
                <polyline points={full} stroke="#081723" opacity={0.78} strokeWidth={5 * scale} />
                <polyline
                  points={full}
                  strokeDasharray={4 * scale + " " + 6 * scale}
                  strokeWidth={2 * scale}
                />
                <polyline points={points(plan.path.map(project))} strokeWidth={2.5 * scale} />
                <circle
                  cx={stop.x}
                  cy={stop.y}
                  r={4 * scale}
                  strokeWidth={2 * scale}
                  fill="#071620"
                />
              </g>
            );
          })}
        </g>
        {pins.map(({ p, width, label, color, offset }) => {
          return (
            <g key={label} transform={"translate(" + p.x + " " + p.y + ") scale(" + scale + ")"}>
              <line x2={offset.x} y2={offset.y} stroke={color} strokeWidth="1.5" />
              <g className="evac-pin" transform={"translate(" + offset.x + " " + offset.y + ")"}>
                <rect
                  x={-width / 2}
                  y={-10}
                  width={width}
                  height={20}
                  rx={3}
                  stroke={color}
                  fill="#071720"
                />
                <text fill={color} fontSize={11} fontWeight={700} textAnchor="middle" y={4}>
                  {label}
                </text>
              </g>
            </g>
          );
        })}
      </g>
      {stops.map(({ at, exits }) => {
        const p = project(at);
        return (
          <g
            key={at.x + "-" + at.y}
            transform={"translate(" + p.x + " " + p.y + ") scale(" + scale + ")"}
            data-route="blocked"
            pointerEvents={onStop ? "all" : "none"}
            role={onStop ? "button" : undefined}
            aria-label={
              onStop
                ? "Preview move to last reachable square. Blocked route to " + exits.join(" and ")
                : undefined
            }
            tabIndex={onStop ? 0 : undefined}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.focus({ preventScroll: true });
              onStop?.(at);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.stopPropagation();
              e.preventDefault();
              if (!e.repeat) onStop?.(at);
            }}
          >
            <rect x={-14} y={-14} width={28} height={28} fill="transparent" rx={10} />
            <circle r={6} fill="#ffd187" stroke="#161515" strokeWidth={2} />
          </g>
        );
      })}
    </>
  );
}
