import { useState, type ReactNode } from "react";
import { tileOf, type Arena, type ExtractionCommand, type Point } from "@/engine";
import type { extractionActions } from "../extractionCombat";
import { points, squareCorners } from "./boardGeometry";

type Objective = NonNullable<ReturnType<typeof extractionActions>>;

export function ExtractionControls({
  objective,
  onCommand,
  securityDoor,
  error,
  onDismiss,
}: {
  objective: Objective;
  onCommand?: ((command: ExtractionCommand) => void) | undefined;
  securityDoor?: ReactNode;
  error?: string | undefined;
  onDismiss?: (() => void) | undefined;
}) {
  const [confirm, setConfirm] = useState(false);
  const { contact, escort, standing, exit, canLeaveTogether, adjacent } = objective;
  const command = escort.escortFollowing ? "wait" : "follow";
  const canWithdraw = !objective.refusal("leave-alone");
  return (
    <section className="combat-manifest" aria-label="Extraction objective">
      <div className="combat-manifest-status" aria-live="polite">
        <strong>Get {contact.name} out alive</strong>
        <span>
          {contact.hp > 0 ? `${contact.hp}/${contact.hpMax} HP` : "Down"} ·{" "}
          {standing ? (escort.escortFollowing ? "Following" : "Waiting") : "Unable to move"}
        </span>
        <span>
          {canLeaveTogether
            ? `Ready to leave through ${exit?.label}.`
            : standing && escort.escortFollowing
              ? `${contact.name} follows on their turn. Leave together from a marked exit.`
              : standing && !adjacent
                ? `Move beside ${contact.name} to ask them to follow.`
                : null}
        </span>
      </div>
      {securityDoor}
      {onCommand && !objective.refusal(command) && (
        <button type="button" onClick={() => onCommand(command)}>
          {command === "follow" ? "Follow me" : "Wait here"}
        </button>
      )}
      {onCommand && !objective.refusal("leave-together") && (
        <button type="button" onClick={() => onCommand("leave-together")}>
          Leave together
        </button>
      )}
      {onCommand &&
        canWithdraw &&
        (confirm ? (
          <div className="combat-manifest-message">
            <span>Leave {contact.name} behind and forfeit the fee?</span>
            <button
              type="button"
              onClick={() => {
                setConfirm(false);
                onCommand("leave-alone");
              }}
            >
              Confirm withdrawal
            </button>
            <button type="button" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirm(true)}>
            Leave alone
          </button>
        ))}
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

export function ExtractionMap({
  objective,
  arena,
  project,
  scale,
  path,
}: {
  objective: Objective;
  arena: Arena;
  project: (point: Point) => Point;
  scale: number;
  path?: Point[] | undefined;
}) {
  const stop = path && path.length > 1 ? project(path.at(-1)!) : null;
  const contact = project(objective.escort.position);
  return (
    <g className="combat-manifest-map" pointerEvents="none" aria-hidden="true">
      {objective.layout.exits.map(({ label, squares }) => {
        const at = project(squares[0]!);
        return (
          <g key={label}>
            {squares.map((square) => (
              <polygon
                key={`${square.x},${square.y}`}
                points={points(squareCorners(tileOf(arena, square)).map(project))}
              />
            ))}
            <text
              x={at.x}
              y={at.y - 7 * scale}
              textAnchor="middle"
              style={{ fontSize: 13 * scale }}
            >
              {label}
            </text>
          </g>
        );
      })}
      <polygon
        className="is-rack"
        points={points(squareCorners(tileOf(arena, objective.escort.position)).map(project))}
      />
      <text
        x={contact.x}
        y={contact.y + 16 * scale}
        textAnchor="middle"
        style={{ fontSize: 13 * scale }}
      >
        {objective.contact.name}
      </text>
      {stop && path && (
        <g className="combat-extraction-route">
          <polyline points={points(path.map(project))} />
          <circle cx={stop.x} cy={stop.y} r={5 * scale} />
        </g>
      )}
    </g>
  );
}
