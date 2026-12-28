import { DoorClosed, DoorOpen } from "lucide-react";
import { WAREHOUSE_SHUTTER_HEIGHT, type ManifestLayout, type Point } from "@/engine";
import type { RollRecord } from "../checkPrompt";
import { points } from "./boardGeometry";

export function ShutterButton({
  open,
  busy,
  result,
  onInspect,
}: {
  open: boolean;
  busy: boolean;
  result: RollRecord | undefined;
  onInspect: () => void;
}) {
  const Icon = open ? DoorOpen : DoorClosed;
  return (
    <button type="button" onClick={onInspect} disabled={busy}>
      <Icon size={15} />
      <span className="combat-manifest-approach">
        {open ? "Loading shutter open" : "Shutter control"}
        {result && (
          <small role="status">
            {result.total} vs DV {result.dv} · {open ? "Opened" : "Still shut"}
          </small>
        )}
      </span>
    </button>
  );
}

export function ShutterMap({
  shutter,
  open,
  project,
  pixelsPerMetre,
  ui,
  onInspect,
}: {
  shutter: NonNullable<ManifestLayout["shutter"]>;
  open: boolean;
  project: (point: Point) => Point;
  pixelsPerMetre: number;
  ui: number;
  onInspect?: (() => void) | undefined;
}) {
  const { rect, panel } = shutter;
  const depth = rect.y + rect.height / 2;
  const a = project({ x: rect.x, y: depth });
  const b = project({ x: rect.x + rect.width, y: depth });
  const control = project(panel);
  const height = pixelsPerMetre * WAREHOUSE_SHUTTER_HEIGHT;
  const left = { x: a.x, y: a.y - height };
  const right = { x: b.x, y: b.y - height };
  return (
    <g className="combat-shutter-map">
      <g pointerEvents="none" aria-hidden="true">
        {!open && (
          <>
            <polygon className="combat-shutter-slab" points={points([left, right, b, a])} />
            {[0.2, 0.4, 0.6, 0.8].map((fraction) => (
              <line
                key={fraction}
                className="combat-shutter-rib"
                x1={a.x}
                y1={a.y - height * fraction}
                x2={b.x}
                y2={b.y - height * fraction}
              />
            ))}
          </>
        )}
        <polyline
          className={open ? "combat-shutter-frame is-open" : "combat-shutter-frame"}
          points={points([a, left, right, b])}
        />
        <text
          x={(a.x + b.x) / 2}
          y={(left.y + right.y) / 2 - 8 * ui}
          style={{ fontSize: 13 * ui }}
          textAnchor="middle"
        >
          {open ? "Shutter open" : "Loading shutter"}
        </text>
      </g>
      {!open && (
        <g
          className="combat-shutter-panel"
          {...(onInspect
            ? { role: "button", tabIndex: 0, "aria-label": "Inspect shutter control" }
            : { "aria-hidden": true })}
          onClick={
            onInspect
              ? (event) => {
                  event.stopPropagation();
                  onInspect();
                }
              : undefined
          }
          onKeyDown={
            onInspect
              ? (event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.stopPropagation();
                  event.preventDefault();
                  onInspect();
                }
              : undefined
          }
        >
          <rect
            x={control.x - 10 * ui}
            y={control.y - 10 * ui}
            width={20 * ui}
            height={20 * ui}
            rx={3 * ui}
          />
          <text
            x={control.x}
            y={control.y + 4 * ui}
            textAnchor="middle"
            style={{ fontSize: 12 * ui }}
          >
            ↟
          </text>
          <title>Shutter control</title>
        </g>
      )}
    </g>
  );
}
