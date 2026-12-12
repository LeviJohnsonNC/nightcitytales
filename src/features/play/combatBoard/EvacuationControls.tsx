import { useState } from "react";
import { AudioLines, Check, LogOut, Radio, Route, Signpost, Split, X } from "lucide-react";
import {
  SIGNALS,
  tileOf,
  type EvacuationCommand,
  type Signal,
  type ManifestRouteKind,
  type manifestRoutes,
} from "@/engine";
import type { evacuationActions } from "../evacuationCombat";
import type { crewRoute } from "../crewRoute";
import type { BoardArena, Project } from "./boardTypes";
import { points, squareCorners } from "./boardGeometry";
import "./evacuation.css";

const colors = ["#6affdb", "#ffbb6c", "#d2a7ff"];
type Readout = {
  action: NonNullable<ReturnType<typeof evacuationActions>>;
  selected: Signal;
  plans: ReturnType<typeof crewRoute>[];
};
type Commands = {
  routes: ReturnType<typeof manifestRoutes> | null;
  onRoute: (kind: ManifestRouteKind) => void;
  choose: (choice: Signal | null) => void;
  onCommand: ((command: EvacuationCommand) => void) | undefined;
  error: string | undefined;
  dismiss: (() => void) | undefined;
};

export function EvacuationControls({
  action,
  selected,
  plans,
  routes,
  onRoute,
  choose,
  onCommand,
  error,
  dismiss,
}: Readout & Commands) {
  const [confirm, setConfirm] = useState(false);
  const { crew, layout, exit, active, allSafe } = action;
  const name = (signal: Signal) =>
    signal === "split" ? "Split routes" : layout.exits[signal === "primary" ? 0 : 1]!.label;
  const refusal = action.refusal(selected);
  const walk = (kind: ManifestRouteKind, label: string) => (
    <button
      key={kind}
      type="button"
      aria-label={"Preview route to " + label}
      disabled={!routes?.[kind]?.next}
      onClick={() => onRoute(kind)}
    >
      <Route size={13} />
      {label}
    </button>
  );
  return (
    <section className="evac" aria-label="Last Call evacuation">
      <div className="evac-count">
        <strong>
          <AudioLines size={18} /> Last Call
        </strong>
        <span aria-live="polite">
          {crew.filter((c) => c.safe).length} / {crew.length} safe
        </span>
        <small>
          {allSafe ? "Your turn to leave" : active ? "Live · " + name(active) : "Awaiting signal"}
        </small>
      </div>
      <div className="evac-crew">
        {crew.map(({ id, name, safe }, i) => {
          const plan = plans[i];
          return (
            <div key={id} style={{ color: colors[i] }}>
              <b>
                {safe ? "✓ " : "● "}
                {name}
              </b>
              <span>
                {safe
                  ? "Safe · R" + safe.round + " · " + safe.via
                  : !plan
                    ? "Route blocked"
                    : plan.label +
                      " · " +
                      (plan.arrives
                        ? "out next move"
                        : plan.exposed
                          ? "open stop"
                          : "screened stop")}
              </span>
            </div>
          );
        })}
      </div>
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
            {selected === active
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
            {active ? "Redirect crew" : "Send signal"}
            <small>{refusal ?? "1 Action"}</small>
          </span>
        </button>
      )}
      <div className="evac-walk">
        {exit ? (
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
            {allSafe ? "Everyone’s out. Move to either pickup." : "Your Move · preview a route"}
          </small>
        )}
        <div>
          {!allSafe && walk("pickup", layout.station)}
          {layout.exits.map((item, i) => walk(i === 0 ? "exit" : "service", item.label))}
        </div>
      </div>
      {error && (
        <button className="risk" type="button" onClick={dismiss}>
          <span role="alert">{error}</span>
          <X size={16} />
        </button>
      )}
    </section>
  );
}

/** Crew forecasts have a solid first move and dashed continuation. They never reserve a square. */
export function EvacuationMap({
  action,
  arena,
  project,
  scale,
  plans,
  selected,
}: Readout & {
  arena: BoardArena;
  project: Project;
  scale: number;
}) {
  const { layout, allSafe } = action;
  const marks = [
    ...layout.exits.map((e, i) => ({
      ...e,
      color: allSafe || selected === "split" || selected === SIGNALS[i] ? "#73ffe1" : "#c3d3df",
    })),
    ...(allSafe ? [] : [{ squares: layout.controls, label: layout.station, color: "#ffd78a" }]),
  ];
  return (
    <g pointerEvents="none" aria-hidden="true">
      {marks.map(({ squares, label, color }) => (
        <g key={label}>
          {squares.map((p) => (
            <polygon
              key={p.x + "-" + p.y}
              points={points(squareCorners(tileOf(arena, p)).map(project))}
              fill={color}
              fillOpacity={0.18}
              stroke={color}
              strokeWidth={1.5 * scale}
            />
          ))}
        </g>
      ))}
      {plans.map((plan, i) => {
        if (!plan) return null;
        const stop = project(plan.stop);
        const full = points(plan.full.map(project));
        return (
          <g key={i} fill="none" stroke={colors[i]} strokeLinejoin="round" strokeLinecap="round">
            <polyline points={full} stroke="#081723" opacity={0.78} strokeWidth={5 * scale} />
            <polyline
              points={full}
              strokeDasharray={4 * scale + " " + 6 * scale}
              strokeWidth={2 * scale}
            />
            <polyline points={points(plan.path.map(project))} strokeWidth={2.5 * scale} />
            <circle cx={stop.x} cy={stop.y} r={4 * scale} strokeWidth={2 * scale} fill="#071620" />
          </g>
        );
      })}
      {marks.map(({ squares, label, color }, i) => {
        const p = project(squares[Math.floor(squares.length / 2)]!);
        const width = label.length * 7 + 20;
        return (
          <g key={label} transform={"translate(" + p.x + " " + p.y + ") scale(" + scale + ")"}>
            <path d={i === 1 ? "M0 0v16" : "M0 0v-16"} stroke={color} strokeWidth="1.5" />
            <g transform={i === 1 ? "translate(0 25)" : "translate(0 -25)"}>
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
  );
}
