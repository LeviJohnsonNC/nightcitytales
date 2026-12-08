import { useState } from "react";
import {
  GARAGE_REPAIR_ROUNDS,
  samePoint,
  tileOf,
  type Arena,
  type GarageCommand,
  type GarageHoldoutLayout,
  type Point,
} from "@/engine";
import type { garageActions, VisibleGaragePlan } from "../garageCombat";
import { points, squareCorners } from "./boardGeometry";

export function GarageControls({
  objective,
  plans,
  inspected,
  onInspect,
  onCommand,
  error,
  onDismiss,
}: {
  objective: NonNullable<ReturnType<typeof garageActions>>;
  plans: VisibleGaragePlan[];
  inspected?: string | undefined;
  onInspect: (id: string) => void;
  onCommand?: ((command: GarageCommand) => void) | undefined;
  error?: string | undefined;
  onDismiss?: (() => void) | undefined;
}) {
  const [confirm, setConfirm] = useState<GarageCommand | null>(null);
  const canBoard = !objective.refusal("escaped");
  const canWithdraw = !objective.refusal("withdrew");
  const canConfirm = confirm && !objective.refusal(confirm);
  return (
    <section className="combat-manifest" aria-label="Garage objective">
      <div className="combat-manifest-status" aria-live="polite">
        <strong>{objective.ready ? "Engine running" : "Hold the repair bay"}</strong>
        {objective.ready ? (
          <span>Go to a marked boarding square and leave with Inez.</span>
        ) : (
          <>
            <span>
              {objective.rounds} / {GARAGE_REPAIR_ROUNDS} clear rounds
            </span>
            <span className={objective.contested ? "combat-manifest-alert" : undefined}>
              {objective.contested
                ? "Bay contested · Repair stalls if a raider stays"
                : "Bay clear · Repair advances at the end of the round"}
            </span>
          </>
        )}
      </div>
      {plans.map((plan) => (
        <button
          key={plan.id}
          type="button"
          className="combat-garage-plan"
          aria-pressed={inspected === plan.id}
          onClick={() => onInspect(plan.id)}
          title="Inspect the enemy’s planned movement and firing lane"
        >
          <span>{plan.name}</span>
          <small>{plan.label}</small>
        </button>
      ))}
      {onCommand && canBoard && (
        <button type="button" onClick={() => setConfirm("escaped")}>
          Board the car
        </button>
      )}
      {onCommand && canWithdraw && (
        <button type="button" onClick={() => setConfirm("withdrew")}>
          Withdraw
        </button>
      )}
      {onCommand && canConfirm && (
        <div className="combat-manifest-message">
          <span>
            {confirm === "escaped"
              ? "Drive out with Inez?"
              : "Leave Inez behind and forfeit the fee?"}
          </span>
          <button
            type="button"
            onClick={() => {
              setConfirm(null);
              onCommand(confirm);
            }}
          >
            {confirm === "escaped" ? "Confirm extraction" : "Confirm withdrawal"}
          </button>
          <button type="button" onClick={() => setConfirm(null)}>
            Cancel
          </button>
        </div>
      )}
      {error && (
        <div className="combat-manifest-message" role="alert">
          {error}{" "}
          <button type="button" onClick={onDismiss}>
            Dismiss
          </button>
        </div>
      )}
    </section>
  );
}

export function GarageMap({
  layout,
  ready,
  contested,
  occupied,
  arena,
  project,
  scale,
}: {
  layout: GarageHoldoutLayout;
  ready: boolean;
  contested: boolean;
  occupied: Point[];
  arena: Arena;
  project: (point: Point) => Point;
  scale: number;
}) {
  const groups = [
    ready
      ? { kind: "exit", squares: layout.board, anchor: layout.board[0]!, label: "Board the car" }
      : {
          kind: contested ? "bay-contested" : "rack",
          squares: layout.bay,
          anchor: layout.mechanic,
          label: "Repair bay",
        },
    { kind: "street", squares: layout.retreat, anchor: layout.retreat[0]!, label: "Street exit" },
  ];
  return (
    <g pointerEvents="none" className="combat-manifest-map" aria-hidden="true">
      {groups.map(({ kind, squares, anchor, label }) => {
        const { x, y } = project(anchor);
        return (
          <g key={label}>
            {squares.map((at) => (
              <polygon
                key={`${at.x},${at.y}`}
                className={`is-${kind === "exit" && occupied.some((point) => samePoint(point, at)) ? "occupied" : kind}`}
                points={points(squareCorners(tileOf(arena, at)).map(project))}
              />
            ))}
            <text x={x} y={y + 12 * scale} textAnchor="middle" style={{ fontSize: 13 * scale }}>
              {label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export function GarageIntentLegend({ plan }: { plan: VisibleGaragePlan }) {
  const moves = plan.path.length > 1;
  return (
    <ul className="combat-garage-legend" aria-label="Enemy plan legend">
      {moves && (
        <li>
          <i className="is-route" aria-hidden="true" /> Route this turn
        </li>
      )}
      <li>
        <i className="is-stop" aria-hidden="true" /> {moves ? "Planned stop" : "Current position"}
      </li>
      {plan.lane.length > 0 && (
        <li>
          <i className="is-lane" aria-hidden="true" /> Covered squares
        </li>
      )}
    </ul>
  );
}

export function GarageIntentMap({
  plan,
  arena,
  project,
  scale,
}: {
  plan: VisibleGaragePlan;
  arena: Arena;
  project: (point: Point) => Point;
  scale: number;
}) {
  const stop = plan.path.at(-1) ?? plan.at;
  const from = project(stop);
  return (
    <g className="combat-garage-intent" pointerEvents="none" aria-hidden="true">
      {plan.path.length > 1 && (
        <polyline className="combat-garage-intent-route" points={points(plan.path.map(project))} />
      )}
      {plan.lane.map((at) => {
        const to = project(at);
        return (
          <g key={`${at.x},${at.y}`}>
            <line
              className="combat-garage-intent-line"
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
            />
            <polygon
              className="combat-garage-intent-square"
              points={points(squareCorners(tileOf(arena, at)).map(project))}
            />
          </g>
        );
      })}
      <circle className="combat-garage-intent-stop" cx={from.x} cy={from.y} r={6 * scale} />
    </g>
  );
}
