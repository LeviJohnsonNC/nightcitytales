import { DoorClosed, DoorOpen } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { OFFICE_SECURITY_DOOR, type Point, type Rect } from "@/engine";
import type { officeSecurityDoorPreview } from "../officeSecurityDoor";
import { points } from "./boardGeometry";

export function SecurityDoorButton({
  closed,
  busy,
  onInspect,
}: {
  closed: boolean;
  busy: boolean;
  onInspect: () => void;
}) {
  const Icon = closed ? DoorClosed : DoorOpen;
  return (
    <button type="button" disabled={busy} onClick={onInspect}>
      <Icon size={15} /> {OFFICE_SECURITY_DOOR.label} · {closed ? "Closed" : "Open"}
    </button>
  );
}

const distance = (cost: number | null) => (cost === null ? "No route" : `${cost} sq`);
const exposure = (lines: number) => (lines ? "Exposed" : "Screened");

export function SecurityDoorDialog({
  preview,
  busy,
  stale,
  error,
  onClose,
  onConfirm,
}: {
  preview: NonNullable<ReturnType<typeof officeSecurityDoorPreview>>;
  busy: boolean;
  stale: boolean;
  error: Error | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const closing = preview.command === "close";
  const command = closing ? "Close security door" : "Open security door";
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="combat-dialog">
        <DialogTitle>{command}</DialogTitle>
        <DialogDescription>
          {closing
            ? "Costs 1 Action. The closed door blocks movement and sightlines through the doorway."
            : "Costs 1 Action. Opening the door clears the passage."}
        </DialogDescription>
        <div className="combat-terrain-action">
          {preview.subjects.map(({ id, name, routes, exposure: sight }) => (
            <div className="combat-door-routes" key={id}>
              <strong>{name}</strong>
              {sight && (
                <span>
                  Guard sightline · {exposure(sight.before)} → {exposure(sight.after)}
                </span>
              )}
              {routes.map(({ label, before, after }) => (
                <span key={label}>
                  {label} · {distance(before)} → {distance(after)}
                </span>
              ))}
            </div>
          ))}
          {(error || stale || preview.refusal) && (
            <span role="status">
              {error?.message ??
                (stale ? "The battlefield changed. Inspect the door again." : preview.refusal)}
            </span>
          )}
          <button type="button" disabled={busy || stale || !!preview.refusal} onClick={onConfirm}>
            {busy ? "Resolving…" : `${command} · 1 Action`}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function SecurityDoorMap({
  rect,
  offset,
  onInspect,
  closed,
  project,
  scale,
}: {
  rect: Rect;
  offset?: Point | null | undefined;
  onInspect?: (() => void) | undefined;
  closed: boolean;
  project: (point: Point) => Point;
  scale: number;
}) {
  const { x, y, width, height } = rect;
  const corners = [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ].map(project);
  const at = project({ x: x + width / 2, y: y + height / 2 });
  const Icon = closed ? DoorClosed : DoorOpen;
  return (
    <g className={`combat-security-door ${closed ? "is-closed" : "is-open"}`}>
      <polygon pointerEvents="none" aria-hidden="true" points={points(corners)} />
      {offset && (
        <line
          x1={at.x}
          y1={at.y}
          x2={at.x + offset.x * scale}
          y2={at.y + offset.y * scale}
          stroke={closed ? "#ffcf72" : "#8ce6dd"}
          strokeWidth={scale}
          strokeDasharray={3 * scale}
          pointerEvents="none"
        />
      )}
      {offset === null ? null : onInspect ? (
        <g
          role="button"
          tabIndex={0}
          className="dispatch-pin"
          aria-label="Inspect security door"
          style={{ color: closed ? "#ffcf72" : "#8ce6dd" }}
          transform={`translate(${at.x + (offset?.x ?? 0) * scale},${at.y + (offset?.y ?? -24) * scale}) scale(${scale})`}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onInspect();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.stopPropagation();
              e.preventDefault();
              onInspect();
            }
          }}
        >
          <rect className="dispatch-tag" x="-43" y="-14" width="86" height="28" rx="4" />
          <Icon x={-35} y={-8} width={16} height={16} aria-hidden />
          <text x={9} y={4} textAnchor="middle">
            {closed ? "Closed" : "Open"}
          </text>
          <title>{OFFICE_SECURITY_DOOR.label}</title>
        </g>
      ) : (
        <text
          aria-hidden="true"
          x={at.x + (offset?.x ?? 0) * scale}
          y={at.y + (offset?.y ?? -8) * scale}
          textAnchor="middle"
          style={{ fontSize: 12 * scale }}
        >
          {OFFICE_SECURITY_DOOR.label}
        </text>
      )}
    </g>
  );
}
