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
  closed,
  project,
  scale,
}: {
  rect: Rect;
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
  return (
    <g
      className={`combat-security-door ${closed ? "is-closed" : "is-open"}`}
      pointerEvents="none"
      aria-hidden="true"
    >
      <polygon points={points(corners)} />
      <text x={at.x} y={at.y - 8 * scale} textAnchor="middle" style={{ fontSize: 12 * scale }}>
        {OFFICE_SECURITY_DOOR.label}
      </text>
    </g>
  );
}
